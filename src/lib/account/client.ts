'use client';

import { createUserWithEmailAndPassword, getAdditionalUserInfo, getAuth, GoogleAuthProvider, linkWithPopup, reauthenticateWithPopup, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signInWithCustomToken, signOut, type User } from 'firebase/auth';
import { getFirebaseWebApp } from '../firebase-client';
import { OWNER_KEY, PROFILE_KEY, readOwnerId, writeOwnerId, type LocalProfile } from '../profile/local-profile';

export type AccountUpdate = Partial<LocalProfile> & { onboardingComplete?: boolean };
export type ProviderId = 'google' | 'discord' | 'twitch' | 'epic' | 'x';
export type ExternalProviderId = 'discord' | 'twitch' | 'epic' | 'x';
const TRIO_INVITE_KEY = 'path-to-pro:trio-invite';
const LAST_OAUTH_PROVIDER_KEY = 'path-to-pro:last-oauth-provider';
const oauthProviderIds = ['google', 'discord', 'twitch', 'epic', 'x'] as const satisfies readonly ProviderId[];

export function readLastOAuthProvider(): ProviderId | null {
  try {
    const value = localStorage.getItem(LAST_OAUTH_PROVIDER_KEY);
    return oauthProviderIds.includes(value as ProviderId) ? value as ProviderId : null;
  } catch { return null; }
}

function rememberLastOAuthProvider(id: ProviderId) {
  try { localStorage.setItem(LAST_OAUTH_PROVIDER_KEY, id); } catch { /* storage is optional */ }
}

function validTrioInvite(value: string | null | undefined) {
  return Boolean(value && /^[A-Za-z0-9_-]{32,128}$/.test(value));
}

export function rememberTrioInvite(token: string | null | undefined) {
  if (!validTrioInvite(token)) return;
  try { sessionStorage.setItem(TRIO_INVITE_KEY, token!); } catch { /* storage is optional */ }
}

export function readTrioInvite() {
  try {
    const value = sessionStorage.getItem(TRIO_INVITE_KEY);
    return validTrioInvite(value) ? value : null;
  } catch { return null; }
}

export function clearTrioInvite() {
  try { sessionStorage.removeItem(TRIO_INVITE_KEY); } catch { /* storage is optional */ }
}

const messages: Record<string, string> = {
  'auth/invalid-credential': 'That email and password do not match an account.',
  'auth/wrong-password': 'That email and password do not match an account.',
  'auth/user-not-found': 'That email and password do not match an account.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/email-already-in-use': 'An account with this email already exists. Log in instead.',
  'auth/weak-password': 'Use at least eight characters.',
  'auth/too-many-requests': 'Too many attempts. Wait a moment and try again.',
  'auth/popup-closed-by-user': 'The sign-in window was closed before it finished.',
  'auth/popup-blocked': 'Allow pop-ups to continue with that provider.',
  'auth/operation-not-allowed': 'That sign-in method is not available yet.',
  'auth/account-exists-with-different-credential': 'An account already exists for that email. Log in with the original method.',
  'auth/credential-already-in-use': 'That account is already connected to another Path to Pro account.',
  'auth/provider-already-linked': 'This sign-in method is already connected.',
  'auth/unauthorized-domain': 'This site is not authorized for sign-in yet.',
  'auth/network-request-failed': 'Could not reach the sign-in service. Check your connection and try again.',
};

export function currentUser() {
  try { return getAuth(getFirebaseWebApp()).currentUser; } catch { return null; }
}

export function authMessage(error: unknown) {
  const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
  if (code === 'auth/cancelled-popup-request') return '';
  if (!code && error instanceof Error && error.message) return error.message;
  return messages[code] || 'Could not sign in. Try again.';
}

/** The server record, not the identity provider's new-user flag, decides onboarding. */
export async function onboardingDestination(invite = readTrioInvite()): Promise<string> {
  const response = await fetch('/api/account', { headers: { Authorization: `Bearer ${await requiredToken()}` }, cache: 'no-store' });
  if (response.status === 404) return invite ? `/onboarding?invite=${encodeURIComponent(invite)}` : '/onboarding';
  if (!response.ok) throw new Error('Could not check your account. Please try again.');
  const account = await response.json() as {onboardingComplete?: unknown};
  if (account.onboardingComplete === true) return invite ? `/trio/invite?token=${encodeURIComponent(invite)}` : '/discover';
  return invite ? `/onboarding?invite=${encodeURIComponent(invite)}` : '/onboarding';
}

export async function acceptTrioInvite(token: string) {
  const response = await fetch('/api/payments/trio-invite', { method: 'POST', headers: { ...(await accountAuthHeaders()), 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) });
  const data = await response.json().catch(() => null) as { trioId?: string; message?: string } | null;
  if (!response.ok) throw new Error(data?.message || 'This invitation is no longer available.');
  clearTrioInvite();
  return data;
}

export async function signInWithEmail(email: string, password: string) {
  const result = await signInWithEmailAndPassword(auth(), email.trim(), password);
  await syncAccountFromServer();
  return result.user;
}

export async function createAccount(email: string, password: string) {
  const result = await createUserWithEmailAndPassword(auth(), email.trim(), password);
  await saveAccount({ onboardingComplete: false }).catch(() => undefined);
  await notifyAccountCreated(result.user);
  return result.user;
}

async function notifyAccountCreated(user: User) {
  try { await fetch('/api/email/account-created', { method: 'POST', headers: { Authorization: `Bearer ${await user.getIdToken()}` } }); } catch { /* account creation does not depend on email delivery */ }
}

export async function sendPasswordReset(email: string) {
  await sendPasswordResetEmail(auth(), email.trim());
}

export async function signOutAccount() {
  let hadUser = false;
  try {
    const firebase = auth();
    await firebase.authStateReady();
    hadUser = Boolean(firebase.currentUser);
    await signOut(firebase);
  } catch (error) {
    const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
    if (code.startsWith('auth/')) throw error;
  }
  if (!hadUser) return;
  localStorage.removeItem(PROFILE_KEY);
  localStorage.removeItem(OWNER_KEY);
  window.dispatchEvent(new Event('profile-updated'));
}

export async function signInWithProvider(id: ProviderId) {
  if (id === 'discord' || id === 'twitch' || id === 'x') {
    window.location.assign(`/api/auth/social/${id}`);
    return new Promise<never>(() => {});
  }
  const result = await signInWithPopup(auth(), new GoogleAuthProvider());
  rememberLastOAuthProvider(id);
  const created = getAdditionalUserInfo(result)?.isNewUser === true;
  if (created) { await saveAccount({ onboardingComplete: false, displayName: result.user.displayName || '' }).catch(() => undefined); await notifyAccountCreated(result.user); }
  else await syncAccountFromServer();
  return { created };
}

export async function finishSocialSignIn(id: ExternalProviderId) {
  const response = await fetch('/api/auth/social/finish', {method:'POST', cache:'no-store'});
  const payload = await response.json() as {token?: string; error?: string};
  if (!response.ok || !payload.token) throw new Error(payload.error || 'Could not complete sign-in. Please try again.');
  const result = await signInWithCustomToken(auth(), payload.token);
  rememberLastOAuthProvider(id);
  const created = getAdditionalUserInfo(result)?.isNewUser === true;
  if (created) { await saveAccount({onboardingComplete:false}).catch(() => undefined); await notifyAccountCreated(result.user); }
  else await syncAccountFromServer();
  return {created};
}

export async function linkSignInProvider(id: 'google') {
  const user = currentUser();
  if (!user) throw new Error('Sign in before connecting an account.');
  await linkWithPopup(user, new GoogleAuthProvider());
  await user.reload();
}

export async function reconnectSignInProvider(id: 'google') {
  const user = currentUser();
  if (!user) throw new Error('Sign in before reconnecting an account.');
  await reauthenticateWithPopup(user, new GoogleAuthProvider());
  await user.reload();
}

export async function connectSocialProvider(id: ExternalProviderId) {
  const user = currentUser();
  if (!user) throw new Error('Sign in before connecting an account.');
  const response = await fetch(`/api/auth/social/${id}`, {method: 'POST', headers: {Authorization: `Bearer ${await user.getIdToken()}`}, cache: 'no-store'});
  const payload = await response.json().catch(() => null) as {url?: string; error?: string} | null;
  if (!response.ok || !payload?.url) throw new Error(payload?.error || 'Could not start the account connection.');
  window.location.assign(payload.url);
  return new Promise<never>(() => {});
}

export async function saveAccount(profile: AccountUpdate) {
  const payload: AccountUpdate = { ...profile };
  if (typeof payload.avatar === 'string' && payload.avatar.startsWith('data:')) delete payload.avatar;
  if (typeof payload.banner === 'string' && payload.banner.startsWith('data:')) delete payload.banner;
  // The server owns the PR cooldown clock.
  delete payload.powerRankingUpdatedAt;
  const response = await fetch('/api/account', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${await requiredToken()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...payload, ownerId: readOwnerId() }),
  });
  if (!response.ok) throw await responseError(response, 'Could not save your account.');
  return remember(await response.json() as LocalProfile & { ownerId?: string });
}

/** Headers for server endpoints that operate on the signed-in user's data. */
export async function accountAuthHeaders() {
  return { Authorization: `Bearer ${await requiredToken()}` };
}

export async function uploadAvatar(file: File) {
  const body = new FormData();
  body.set('file', file);
  const response = await fetch('/api/avatar', { method: 'POST', headers: { Authorization: `Bearer ${await requiredToken()}` }, body });
  if (!response.ok) throw await responseError(response, 'Could not save your picture.');
  const payload = await response.json() as { url?: string };
  if (!payload.url) throw new Error('Could not save your picture.');
  return payload.url;
}

export async function uploadBanner(file: File) {
  const body = new FormData();
  body.set('file', file);
  const response = await fetch('/api/banner', { method: 'POST', headers: { Authorization: `Bearer ${await requiredToken()}` }, body });
  if (!response.ok) throw await responseError(response, 'Could not save your banner.');
  const payload = await response.json() as { url?: string };
  if (!payload.url) throw new Error('Could not save your banner.');
  return payload.url;
}

export function dataUrlToFile(dataUrl: string, name = 'profile-picture.png') {
  const [meta, data] = dataUrl.split(',');
  const type = /data:(.*?);/.exec(meta)?.[1] || 'image/png';
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new File([bytes], name, { type });
}

let syncing: { uid: string; promise: Promise<LocalProfile | null> } | null = null;

export function syncAccountFromServer() {
  const user = currentUser();
  if (!user) return Promise.resolve(null);
  if (syncing?.uid === user.uid) return syncing.promise;
  const promise = pullAccount(user).finally(() => { if (syncing?.promise === promise) syncing = null; });
  syncing = { uid: user.uid, promise };
  return promise;
}

export function cacheProfile(profile: LocalProfile) {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  window.dispatchEvent(new Event('profile-updated'));
}

async function pullAccount(user: User) {
  const token = await idToken(user);
  if (!token) return null;
  const response = await fetch('/api/account', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
  if (response.status === 404) {
    localStorage.removeItem(PROFILE_KEY);
    window.dispatchEvent(new Event('profile-updated'));
    return null;
  }
  if (!response.ok) return null;
  return remember(await response.json() as LocalProfile & { ownerId?: string });
}

function remember(payload: LocalProfile & { ownerId?: string }) {
  if (payload.ownerId) writeOwnerId(payload.ownerId);
  const profile = { ...payload };
  delete profile.ownerId;
  cacheProfile(profile);
  return profile;
}

async function requiredToken() {
  const user = currentUser();
  const token = user ? await idToken(user) : '';
  if (!token) throw new Error('You need to be signed in.');
  return token;
}

async function idToken(user: User) {
  const cached = (user as User & { stsTokenManager?: { accessToken?: string } }).stsTokenManager?.accessToken || '';
  if (cached && cached.split('.').length !== 3) return '';
  try {
    const token = await user.getIdToken();
    return token.split('.').length === 3 ? token : '';
  } catch {
    return '';
  }
}

function auth() {
  return getAuth(getFirebaseWebApp());
}

async function responseError(response: Response, fallback: string) {
  const payload = await response.json().catch(() => null);
  const message = payload && typeof payload === 'object' && 'error' in payload && typeof payload.error === 'string' ? payload.error : fallback;
  return new Error(message);
}
