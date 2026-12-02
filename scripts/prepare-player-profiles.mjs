import env from '@next/env';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

env.loadEnvConfig(process.cwd());
const apply = process.argv.includes('--apply');
// An explicit production implementation requires review and is intentionally absent.
if (apply && (process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8089' || process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9099' || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID !== 'demo-path-to-pro')) {
  throw new Error('Writes are supported only against the isolated demo-path-to-pro emulators.');
}
const app = initializeApp({ credential: applicationDefault(), projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID });
const db = getFirestore(app);
const auth = getAuth(app);
const fields = ['username','displayName','avatar','country','about','banner','age','region','mainRole','secondaryRoles','strongSuit','platform','input','playstyle','ping','preferredLanguage','otherLanguages','playtime','powerRanking','competitiveEarnings','trackerUrl','links'];
const present = value => typeof value === 'string' ? !!value.trim() : Array.isArray(value) && value.length > 0;
const clean = value => typeof value === 'string' ? value.trim().slice(0, 500) : value;
function discordAvatar(data) {
  const { discordId, discordAvatar } = data;
  if (typeof discordId !== 'string' || !/^\d{5,22}$/.test(discordId) || typeof discordAvatar !== 'string' || !/^(a_)?[a-f0-9]{32}$/.test(discordAvatar)) return '';
  return `https://cdn.discordapp.com/avatars/${discordId}/${discordAvatar}.png`;
}
let token, total = 0, existing = 0, created = 0, proposed = 0;
const available = Object.fromEntries(fields.map(field => [field, 0]));
do {
  const page = await auth.listUsers(200, token);
  const refs = page.users.flatMap(user => [db.doc(`users/${user.uid}`), db.doc(`accounts/${user.uid}`), db.doc(`playerPrivateProfiles/${user.uid}`)]);
  const snapshots = refs.length ? await db.getAll(...refs) : [];
  let batch = db.batch(), batchSize = 0;
  for (let i = 0; i < page.users.length; i++) {
    const user = page.users[i], current = snapshots[i*3].data() || {}, legacy = snapshots[i*3+1].data() || {}, target = snapshots[i*3+2];
    const source = { ...legacy, ...current };
    const profile = {};
    for (const field of fields) {
      const value = present(current[field]) ? current[field] : legacy[field];
      if (present(value)) profile[field] = clean(value);
    }
    if (present(current.discordTag)) profile.discordUsername = clean(current.discordTag);
    if (present(current.epicDisplayName)) profile.epicDisplayName = clean(current.epicDisplayName);
    if (typeof source.lookingForTrio === 'boolean') profile.lookingForTrio = source.lookingForTrio;
    if (!profile.displayName) profile.displayName = clean(current.epicDisplayName || current.discordTag || user.displayName || '') || undefined;
    if (!profile.avatar) profile.avatar = discordAvatar(current) || undefined;
    for (const key of Object.keys(profile)) if (profile[key] === undefined) delete profile[key];
    for (const field of fields) if (present(profile[field])) available[field]++;
    total++;
    if (target.exists) { existing++; continue; }
    proposed++;
    if (apply) {
      // create() fails rather than overwriting a profile created during the scan.
      // Existing Auth users must complete new-website onboarding; keep profile hints only.
      batch.create(target.ref, { ...profile, discoveryConsent: false, onboardingComplete: false, websiteOnboardingComplete: false, schemaVersion: 1 });
      batchSize++;
      if (batchSize === 200) { await batch.commit(); created += batchSize; batch = db.batch(); batchSize = 0; }
    }
  }
  if (batchSize) { await batch.commit(); created += batchSize; }
  token = page.pageToken;
} while (token);
console.log(JSON.stringify({ mode: apply ? 'emulator-write' : 'dry-run', total, existing, proposed, created, available }, null, 2));
