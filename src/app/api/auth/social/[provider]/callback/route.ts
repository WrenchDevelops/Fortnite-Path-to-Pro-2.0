import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getAuth } from 'firebase-admin/auth';
import { getFirebaseAdminApp } from '../../../../../../lib/firebase-admin';
import { callbackUrl, connectCookie, cookieOptions, credentials, failure, origin, pkceCookie, provider, readConnectionIntent, stateCookie, stateMatches, tokenCookie, type SocialProvider } from '../../../../../../lib/account/social-server';
export const dynamic = 'force-dynamic';

function tokenEndpoint(id: SocialProvider) {
  if (id === 'discord') return 'https://discord.com/api/oauth2/token';
  if (id === 'twitch') return 'https://id.twitch.tv/oauth2/token';
  if (id === 'x') return 'https://api.x.com/2/oauth2/token';
  return 'https://api.epicgames.dev/epic/oauth/v2/token';
}

export async function GET(request: Request, context: {params: Promise<{provider: string}>}) {
 let base: string; try { base = origin(request); } catch { return new Response('Invalid origin', {status:400}); }
 const id = provider((await context.params).provider); if (!id) return new Response('Unknown provider', {status:404});
 const url = new URL(request.url); const jar = await cookies();
 const stored = jar.get(stateCookie)?.value;
 const parts = stored?.split('.');
 if (parts?.[0] !== id || !stateMatches(parts?.[1], url.searchParams.get('state')) || !url.searchParams.get('code') || url.searchParams.has('error')) return failure(base);
 const connectionUid = readConnectionIntent(jar.get(connectCookie)?.value, id, parts[1]!);
 const verifier = jar.get(pkceCookie)?.value;
 if (id === 'x' && !verifier) return failure(base, connectionUid ? `${base}/settings/connected-accounts?social=error` : undefined);
 try {
  const {clientId, secret, deploymentId} = credentials(id);
  const tokenHeaders: HeadersInit = {'Content-Type':'application/x-www-form-urlencoded'};
  let tokenBody: URLSearchParams;
  if (id === 'epic') {
    tokenHeaders.Authorization = `Basic ${Buffer.from(`${clientId}:${secret}`).toString('base64')}`;
    tokenBody = new URLSearchParams({grant_type:'authorization_code', code:url.searchParams.get('code')!, redirect_uri:callbackUrl(base,id), scope:'basic_profile', deployment_id:deploymentId!});
  } else if (id === 'x') {
    tokenHeaders.Authorization = `Basic ${Buffer.from(`${clientId}:${secret}`).toString('base64')}`;
    tokenBody = new URLSearchParams({grant_type:'authorization_code', code:url.searchParams.get('code')!, redirect_uri:callbackUrl(base,id), code_verifier:verifier!});
  } else {
    tokenBody = new URLSearchParams({client_id:clientId, client_secret:secret, grant_type:'authorization_code', code:url.searchParams.get('code')!, redirect_uri:callbackUrl(base,id)});
  }
  const tokenResponse = await fetch(tokenEndpoint(id), {method:'POST', headers:tokenHeaders, body: tokenBody, cache:'no-store'});
  if (!tokenResponse.ok) throw new Error('Token exchange failed');
  const token = await tokenResponse.json() as {access_token?: string; account_id?: string}; if (!token.access_token) throw new Error('Missing access token');
  let subject = token.account_id;
  let displayName = '';
  if (id === 'x') {
   const profileResponse = await fetch('https://api.x.com/2/users/me?user.fields=username,name', {headers: {Authorization:`Bearer ${token.access_token}`}, cache:'no-store'});
   if (!profileResponse.ok) throw new Error('Profile request failed');
   const payload = await profileResponse.json() as {data?: {id?: string; username?: string; name?: string}};
   subject = payload.data?.id;
   displayName = payload.data?.username || payload.data?.name || '';
  } else if (id !== 'epic') {
   const profileResponse = await fetch(id === 'discord' ? 'https://discord.com/api/users/@me' : 'https://api.twitch.tv/helix/users', {headers: {Authorization:`Bearer ${token.access_token}`, ...(id === 'twitch' ? {'Client-Id':clientId} : {})}, cache:'no-store'});
   if (!profileResponse.ok) throw new Error('Profile request failed');
   const payload = await profileResponse.json() as {id?: string; display_name?: string; login?: string; data?: {id?: string; display_name?: string; login?: string}[]};
   subject = id === 'discord' ? payload.id : payload.data?.[0]?.id;
   displayName = id === 'discord' ? '' : payload.data?.[0]?.display_name || payload.data?.[0]?.login || '';
  }
  const subjectPattern = id === 'epic' ? /^[A-Za-z0-9_-]{1,128}$/ : /^\d{1,32}$/;
  if (!subject || !subjectPattern.test(subject)) throw new Error('Invalid identity');
  if (connectionUid) {
   const {getFirestore} = await import('firebase-admin/firestore');
   const db = getFirestore(getFirebaseAdminApp());
   const duplicate = await db.collection('users').where(`connections.${id}.id`, '==', subject).limit(1).get();
   if (duplicate.docs.some((doc) => doc.id !== connectionUid)) throw new Error('That account is already connected to another Path to Pro account.');
   await db.collection('users').doc(connectionUid).set({connections: {[id]: {id: subject, ...(displayName ? {displayName} : {}), connectedAt: Date.now()}}, updatedAt: Date.now()}, {merge: true});
  }
  const customToken = connectionUid ? '' : await getAuth(getFirebaseAdminApp()).createCustomToken(`${id}:${subject}`);
  const response = NextResponse.redirect(connectionUid ? `${base}/settings/connected-accounts?social=connected` : `${base}/login?social=complete&provider=${id}`);
  response.cookies.set(stateCookie, '', {...cookieOptions, maxAge:0});
  response.cookies.set(connectCookie, '', {...cookieOptions, maxAge:0});
  response.cookies.set(pkceCookie, '', {...cookieOptions, maxAge:0});
  if (customToken) response.cookies.set(tokenCookie, customToken, {...cookieOptions, maxAge:60});
  response.headers.set('Cache-Control','no-store'); response.headers.set('Referrer-Policy','no-referrer');
  return response;
 } catch { return failure(base, connectionUid ? `${base}/settings/connected-accounts?social=error` : undefined); }
}
