import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getAuth } from 'firebase-admin/auth';
import { getFirebaseAdminApp } from '../../../../../../lib/firebase-admin';
import { callbackUrl, cookieOptions, credentials, failure, origin, provider, stateCookie, stateMatches, tokenCookie } from '../../../../../../lib/account/social-server';
export const dynamic = 'force-dynamic';
export async function GET(request: Request, context: {params: Promise<{provider: string}>}) {
 let base: string; try { base = origin(request); } catch { return new Response('Invalid origin', {status:400}); }
 const id = provider((await context.params).provider); if (!id) return new Response('Unknown provider', {status:404});
 const url = new URL(request.url); const stored = (await cookies()).get(stateCookie)?.value;
 const parts = stored?.split('.');
 if (parts?.[0] !== id || !stateMatches(parts?.[1], url.searchParams.get('state')) || !url.searchParams.get('code') || url.searchParams.has('error')) return failure(base);
 try {
  const {clientId, secret} = credentials(id);
  const endpoint = id === 'discord' ? 'https://discord.com/api/oauth2/token' : 'https://id.twitch.tv/oauth2/token';
  const tokenResponse = await fetch(endpoint, {method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'}, body: new URLSearchParams({client_id:clientId, client_secret:secret, grant_type:'authorization_code', code:url.searchParams.get('code')!, redirect_uri:callbackUrl(base,id)}), cache:'no-store'});
  if (!tokenResponse.ok) throw new Error('Token exchange failed');
  const token = await tokenResponse.json() as {access_token?: string}; if (!token.access_token) throw new Error('Missing access token');
  const profileResponse = await fetch(id === 'discord' ? 'https://discord.com/api/users/@me' : 'https://api.twitch.tv/helix/users', {headers: {Authorization:`Bearer ${token.access_token}`, ...(id === 'twitch' ? {'Client-Id':clientId} : {})}, cache:'no-store'});
  if (!profileResponse.ok) throw new Error('Profile request failed');
  const payload = await profileResponse.json() as {id?: string; data?: {id?: string}[]};
  const subject = id === 'discord' ? payload.id : payload.data?.[0]?.id;
  if (!subject || !/^\d{1,32}$/.test(subject)) throw new Error('Invalid identity');
  const customToken = await getAuth(getFirebaseAdminApp()).createCustomToken(`${id}:${subject}`);
  const response = NextResponse.redirect(`${base}/login?social=complete`);
  response.cookies.set(stateCookie, '', {...cookieOptions, maxAge:0});
  response.cookies.set(tokenCookie, customToken, {...cookieOptions, maxAge:60});
  response.headers.set('Cache-Control','no-store'); response.headers.set('Referrer-Policy','no-referrer');
  return response;
 } catch { return failure(base); }
}
