import 'server-only';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';

export type SocialProvider = 'discord' | 'twitch';
export const stateCookie = 'ptp_social_state';
export const tokenCookie = 'ptp_social_token';
export const cookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/', maxAge: 600 };
export function provider(value: string): SocialProvider | null { return value === 'discord' || value === 'twitch' ? value : null; }
export function origin(request: Request) {
 const host = request.headers.get('host') || '';
 const hosts = ['path-to-pro-six.vercel.app', 'fortnitepathtopro.com', 'www.fortnitepathtopro.com'];
 if (hosts.includes(host)) return `https://${host}`;
 if (process.env.NODE_ENV !== 'production' && /^(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(host)) return `http://${host}`;
 throw new Error('Unsupported sign-in origin');
}
export function credentials(id: SocialProvider) {
 const clientId = process.env[id === 'discord' ? 'DISCORD_CLIENT_ID' : 'TWITCH_CLIENT_ID'];
 const secret = process.env[id === 'discord' ? 'DISCORD_CLIENT_SECRET' : 'TWITCH_CLIENT_SECRET'];
 if (!clientId || !secret) throw new Error('Provider is not configured');
 return {clientId, secret};
}
export function callbackUrl(base: string, id: SocialProvider) { return `${base}/api/auth/social/${id}/callback`; }
export function createState() { return randomBytes(32).toString('base64url'); }
export function stateMatches(expected: string | undefined, actual: string | null) {
 if (!expected || !actual) return false;
 const a = Buffer.from(expected); const b = Buffer.from(actual);
 return a.length === b.length && timingSafeEqual(a, b);
}
export function failure(base: string) {
 const response = NextResponse.redirect(`${base}/login?social=error`);
 response.cookies.set(stateCookie, '', {...cookieOptions, maxAge: 0});
 response.cookies.set(tokenCookie, '', {...cookieOptions, maxAge: 0});
 response.headers.set('Cache-Control', 'no-store');
 return response;
}
