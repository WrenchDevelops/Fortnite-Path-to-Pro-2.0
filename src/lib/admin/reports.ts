import 'server-only';

import { getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../firebase-admin';
import { readAccount } from '../account/server';
import { reportCategoryLabel, type AdminReport, type ReportStatus } from '../chat/reports';
import { fortniteTrackerUrl } from '../profile/banner';
import { playerSearchFields } from '../search/player-index';
import { AdminError } from './auth';

export type { AdminReport };

function db() {
  return getFirestore(getFirebaseAdminApp());
}

function text(value: unknown, max = 120) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

async function personLabel(uid: string) {
  try {
    const account = await readAccount(uid);
    if (account?.username) {
      return {
        uid,
        username: account.username,
        displayName: account.displayName || account.username,
        powerRanking: text(account.powerRanking, 80),
        trackerUrl: fortniteTrackerUrl(account.trackerUrl || '') || '',
        trioFinderRestricted: account.trioFinderRestricted === true,
        profileHref: `/@${encodeURIComponent(account.username.toLowerCase())}`,
      };
    }
  } catch { /* Fall through to a generic label. */ }
  const snap = await db().collection('users').doc(uid).get();
  const data = snap.data() || {};
  const username = text(data.username, 20);
  return {
    uid,
    username: username || 'unknown',
    displayName: text(data.displayName, 40) || username || 'Unknown player',
    powerRanking: text(data.powerRanking, 80),
    trackerUrl: fortniteTrackerUrl(text(data.trackerUrl, 300)) || '',
    trioFinderRestricted: data.searchHidden === true,
    profileHref: username ? `/@${encodeURIComponent(username.toLowerCase())}` : '',
  };
}

/** Permanently hide a confirmed PR fraud offender from Trio Finder. Purchases stay intact. */
export async function restrictFromTrioFinder(uid: string, adminUid: string, reportId: string) {
  const ref = db().collection('users').doc(uid);
  await db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new AdminError('Reported player account was not found.', 404);
    const current = (snap.data() || {}) as Record<string, unknown>;
    const search = playerSearchFields({
      username: text(current.username, 20),
      displayName: text(current.displayName, 40),
      region: text(current.region, 80),
      mainRole: text(current.mainRole, 40),
      secondaryRoles: Array.isArray(current.secondaryRoles) ? current.secondaryRoles.filter((role): role is string => typeof role === 'string') : [],
      strongSuit: text(current.strongSuit, 40),
      powerRanking: text(current.powerRanking, 80),
      competitiveEarnings: text(current.competitiveEarnings, 80),
      trackerUrl: fortniteTrackerUrl(text(current.trackerUrl, 300)) || '',
      lookingForTrio: false,
      discoverable: false,
    }, {
      onboardingComplete: current.onboardingComplete === true,
      profileVisibility: typeof current.profileVisibility === 'string' ? current.profileVisibility : 'public',
      discoverable: false,
      searchHidden: true,
    });
    tx.set(ref, {
      ...current,
      ...search,
      searchHidden: true,
      discoverable: false,
      lookingForTrio: false,
      searchHiddenReason: 'pr_fraud',
      searchHiddenAt: Date.now(),
      searchHiddenBy: adminUid,
      searchHiddenReportId: reportId,
      updatedAt: Date.now(),
    }, { merge: true });
  });
}

/** List recent player reports for admin review, newest first. */
export async function listAdminReports(status: ReportStatus | 'all' = 'open', category: string | 'all' = 'all') {
  const collection = db().collection('chatReports');
  const snapshot = status === 'all'
    ? await collection.orderBy('createdAt', 'desc').limit(100).get()
    : await collection.where('status', '==', status).limit(100).get();
  const rows = await Promise.all(snapshot.docs.map(async (doc) => {
    const data = doc.data();
    const reportCategory = typeof data.category === 'string' ? data.category : 'other';
    const [reporter, reported] = await Promise.all([
      personLabel(typeof data.reporterId === 'string' ? data.reporterId : ''),
      personLabel(typeof data.reportedId === 'string' ? data.reportedId : ''),
    ]);
    return {
      id: doc.id,
      category: reportCategory,
      categoryLabel: reportCategoryLabel(reportCategory),
      reason: typeof data.reason === 'string' ? data.reason : '',
      evidenceKeys: Array.isArray(data.evidenceKeys) ? data.evidenceKeys.filter((key): key is string => typeof key === 'string') : [],
      evidenceUrl: typeof data.evidenceUrl === 'string' ? data.evidenceUrl : '',
      status: (data.status === 'resolved' || data.status === 'dismissed' ? data.status : 'open') as ReportStatus,
      createdAt: typeof data.createdAt === 'number' ? data.createdAt : 0,
      resolution: typeof data.resolution === 'string' ? data.resolution : '',
      reporter: { uid: reporter.uid, username: reporter.username, displayName: reporter.displayName },
      reported: {
        uid: reported.uid,
        username: reported.username,
        displayName: reported.displayName,
        powerRanking: reported.powerRanking,
        trackerUrl: reported.trackerUrl,
        trioFinderRestricted: reported.trioFinderRestricted,
        profileHref: reported.profileHref,
      },
    } satisfies AdminReport;
  }));
  return rows
    .filter((row) => category === 'all' || row.category === category)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function updateAdminReport(adminUid: string, id: unknown, status: unknown, action: unknown = '') {
  if (typeof id !== 'string' || !id.trim()) throw new AdminError('Report not found.', 404);

  const ref = db().collection('chatReports').doc(id);
  const snapshot = await ref.get();
  if (!snapshot.exists) throw new AdminError('Report not found.', 404);
  const data = snapshot.data() || {};
  const reportedId = typeof data.reportedId === 'string' ? data.reportedId : '';
  const category = typeof data.category === 'string' ? data.category : 'other';

  if (action === 'restrict') {
    if (category !== 'inaccurate_pr') throw new AdminError('Only inaccurate PR reports can permanently restrict Trio Finder.', 400);
    if (!reportedId) throw new AdminError('Reported player account was not found.', 404);
    await restrictFromTrioFinder(reportedId, adminUid, id);
    await ref.update({
      status: 'resolved',
      resolution: 'trio_finder_restricted',
      reviewedAt: Date.now(),
      resolvedAt: Date.now(),
      resolvedBy: adminUid,
    });
    return { id, status: 'resolved' as const, resolution: 'trio_finder_restricted' };
  }

  if (status !== 'open' && status !== 'resolved' && status !== 'dismissed') {
    throw new AdminError('Choose a valid review status.', 400);
  }
  await ref.update({
    status,
    resolution: status === 'dismissed' ? 'no_action' : status === 'resolved' ? 'reviewed' : '',
    reviewedAt: Date.now(),
    ...(status === 'open' ? {} : { resolvedAt: Date.now(), resolvedBy: adminUid }),
  });
  return { id, status };
}
