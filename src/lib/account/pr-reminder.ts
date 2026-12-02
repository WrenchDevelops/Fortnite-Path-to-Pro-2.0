import 'server-only';

import { getFirestore } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../firebase-admin';
import {
  powerRankingUpdatedAtMillis,
  shouldPromptPowerRankingUpdate,
} from '../profile/options';

/** Stable inbox doc id so each cooldown cycle creates at most one reminder. */
export const PR_UPDATE_REMINDER_ID = 'pr-update-reminder';
export const PR_UPDATE_REMINDER_TEXT =
  'Your 14-day PR cooldown ended. Update your power ranking to keep your profile current.';

type ReminderAccount = {
  powerRanking?: unknown;
  powerRankingUpdatedAt?: unknown;
  onboardingComplete?: boolean;
};

/**
 * On next visit after the cooldown expires, write one inbox prompt.
 * Dedupes with a stable doc id keyed to the PR update that started the cycle.
 */
export async function ensurePowerRankingUpdateReminder(uid: string, account: ReminderAccount, now = Date.now()) {
  if (!shouldPromptPowerRankingUpdate(account, now)) return false;
  const forUpdatedAt = powerRankingUpdatedAtMillis(account.powerRankingUpdatedAt);
  if (forUpdatedAt === null) return false;

  const ref = getFirestore(getFirebaseAdminApp())
    .collection('communicationInboxes')
    .doc(uid)
    .collection('notifications')
    .doc(PR_UPDATE_REMINDER_ID);
  const existing = await ref.get();
  if (existing.exists && Number(existing.get('forUpdatedAt')) === forUpdatedAt) return false;

  await ref.set({
    text: PR_UPDATE_REMINDER_TEXT,
    createdAt: now,
    read: false,
    kind: 'pr-update',
    forUpdatedAt,
  });
  return true;
}

/** Remove the expiry prompt after a successful PR change so a later cycle can notify again. */
export async function clearPowerRankingUpdateReminder(uid: string) {
  await getFirestore(getFirebaseAdminApp())
    .collection('communicationInboxes')
    .doc(uid)
    .collection('notifications')
    .doc(PR_UPDATE_REMINDER_ID)
    .delete()
    .catch(() => undefined);
}
