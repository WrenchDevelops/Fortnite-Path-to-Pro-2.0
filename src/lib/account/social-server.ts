import 'server-only';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';

export type SocialProvider = 'discord' | 'twitch' | 'epic' | 'x';
export const stateCookie = 'ptp_social_state';
export const tokenCookie = 'ptp_social_token';
export const connectCookie = 'ptp_social_connect';
export const pkceCookie = 'ptp_social_pkce';
export const cookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/', maxAge: 600 };
export function provider(value: string): SocialProvider | null { return value === 'discord' || value === 'twitch' || value === 'epic' || value === 'x' ? value : null; }
export function origin(request: Request) {
 const host = request.headers.get('host') || '';
 const hosts = ['path-to-pro-six.vercel.app', 'fortnitepathtopro.com', 'www.fortnitepathtopro.com'];
 if (hosts.includes(host)) return `https://${host}`;
 if (process.env.NODE_ENV !== 'production' && /^(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(host)) return `http://${host}`;
 throw new Error('Unsupported sign-in origin');
}
export function credentials(id: SocialProvider) {
 const key = id === 'discord' ? 'DISCORD' : id === 'twitch' ? 'TWITCH' : id === 'x' ? 'TWITTER' : 'EPIC';
 const clientId = process.env[`${key}_CLIENT_ID`];
 const secret = process.env[`${key}_CLIENT_SECRET`];
 const deploymentId = id === 'epic' ? process.env.EPIC_DEPLOYMENT_ID : undefined;
 if (!clientId || !secret || (id === 'epic' && !deploymentId)) throw new Error('Provider is not configured');
 return {clientId, secret, deploymentId};
}
export function callbackUrl(base: string, id: SocialProvider) { return `${base}/api/auth/social/${id}/callback`; }
export function createState() { return randomBytes(32).toString('base64url'); }
export function createCodeVerifier() { return randomBytes(32).toString('base64url'); }
export function codeChallenge(verifier: string) {
 return createHash('sha256').update(verifier).digest('base64url');
}
export function connectionIntent(id: SocialProvider, uid: string, state: string) {
 const payload = Buffer.from(JSON.stringify({id, uid, state}), 'utf8').toString('base64url');
 return `${payload}.${createHmac('sha256', stateSecret()).update(payload).digest('base64url')}`;
}
export function readConnectionIntent(value: string | undefined, id: SocialProvider, state: string) {
 if (!value) return null;
 const [payload, signature] = value.split('.');
 if (!payload || !signature) return null;
 const expected = createHmac('sha256', stateSecret()).update(payload).digest('base64url');
 const a = Buffer.from(signature); const b = Buffer.from(expected);
 if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
 try {
  const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {id?: string; uid?: string; state?: string};
  return parsed.id === id && parsed.state === state && typeof parsed.uid === 'string' && parsed.uid ? parsed.uid : null;
 } catch { return null; }
}
export function stateMatches(expected: string | undefined, actual: string | null) {
 if (!expected || !actual) return false;
 const a = Buffer.from(expected); const b = Buffer.from(actual);
 return a.length === b.length && timingSafeEqual(a, b);
}
export function failure(base: string, destination = `${base}/login?social=error`) {
 const response = NextResponse.redirect(destination);
 response.cookies.set(stateCookie, '', {...cookieOptions, maxAge: 0});
 response.cookies.set(tokenCookie, '', {...cookieOptions, maxAge: 0});
 response.cookies.set(pkceCookie, '', {...cookieOptions, maxAge: 0});
 response.cookies.set(connectCookie, '', {...cookieOptions, maxAge: 0});
 response.headers.set('Cache-Control', 'no-store');
 return response;
}

function stateSecret() {
 return process.env.SOCIAL_STATE_SECRET || process.env.FIREBASE_SERVICE_ACCOUNT_JSON || 'path-to-pro-social-state-development-secret';
}
