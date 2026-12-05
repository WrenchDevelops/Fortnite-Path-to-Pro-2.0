import { NextResponse } from 'next/server';
import { callbackUrl, codeChallenge, connectionIntent, connectCookie, cookieOptions, createCodeVerifier, createState, credentials, failure, origin, pkceCookie, provider, stateCookie, type SocialProvider } from '../../../../../lib/account/social-server';
import { userFromRequest } from '../../../../../lib/account/server';
export const dynamic = 'force-dynamic';

function authorizationUrl(id: SocialProvider) {
  if (id === 'discord') return 'https://discord.com/oauth2/authorize';
  if (id === 'twitch') return 'https://id.twitch.tv/oauth2/authorize';
  if (id === 'x') return 'https://x.com/i/oauth2/authorize';
  return 'https://www.epicgames.com/id/authorize';
}

function scope(id: SocialProvider) {
  if (id === 'discord') return 'identify';
  if (id === 'twitch') return 'user:read:email';
  // tweet.read is required by X alongside users.read for users/me.
  if (id === 'x') return 'tweet.read users.read offline.access';
  return 'basic_profile';
}

function buildAuthorizeSearch(id: SocialProvider, clientId: string, base: string, state: string, deploymentId?: string, verifier?: string) {
  const search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: callbackUrl(base, id),
    response_type: 'code',
    scope: scope(id),
    state,
  });
  if (deploymentId) search.set('deployment_id', deploymentId);
  if (id === 'x' && verifier) {
    search.set('code_challenge', codeChallenge(verifier));
    search.set('code_challenge_method', 'S256');
  }
  return search;
}

function secureCookieFlag() {
  return process.env.NODE_ENV === 'production' ? '; Secure' : '';
}

export async function GET(request: Request, context: {params: Promise<{provider: string}>}) {
 let base: string;
 try { base = origin(request); } catch { return new Response('Invalid origin', {status: 400}); }
 const id = provider((await context.params).provider);
 if (!id) return new Response('Unknown provider', {status: 404});
 if (id === 'epic') return new Response('Epic Games is available from Connected accounts.', {status: 410});
 try {
  const {clientId, deploymentId} = credentials(id); const state = createState();
  const verifier = id === 'x' ? createCodeVerifier() : undefined;
  const url = new URL(authorizationUrl(id));
  url.search = buildAuthorizeSearch(id, clientId, base, state, deploymentId, verifier).toString();
  const response = NextResponse.redirect(url);
  response.cookies.set(stateCookie, `${id}.${state}`, cookieOptions);
  if (verifier) response.cookies.set(pkceCookie, verifier, cookieOptions);
  response.headers.set('Cache-Control','no-store');
  return response;
 } catch { return failure(base); }
}

export async function POST(request: Request, context: {params: Promise<{provider: string}>}) {
 let base: string;
 try { base = origin(request); } catch { return new Response('Invalid origin', {status: 400}); }
 const id = provider((await context.params).provider);
 if (!id) return new Response('Unknown connection provider', {status: 404});
 const user = await userFromRequest(request);
 if (!user) return Response.json({error: 'Sign in before connecting an account.'}, {status: 401});
 try {
  const {clientId, deploymentId} = credentials(id); const state = createState();
  const verifier = id === 'x' ? createCodeVerifier() : undefined;
  const url = new URL(authorizationUrl(id));
  url.search = buildAuthorizeSearch(id, clientId, base, state, deploymentId, verifier).toString();
  const response = Response.json({url: url.toString()});
  response.headers.set('Cache-Control','no-store');
  response.headers.append('Set-Cookie', `${stateCookie}=${id}.${state}; Path=/; Max-Age=600; HttpOnly; SameSite=Lax${secureCookieFlag()}`);
  response.headers.append('Set-Cookie', `${connectCookie}=${connectionIntent(id, user.uid, state)}; Path=/; Max-Age=600; HttpOnly; SameSite=Lax${secureCookieFlag()}`);
  if (verifier) response.headers.append('Set-Cookie', `${pkceCookie}=${verifier}; Path=/; Max-Age=600; HttpOnly; SameSite=Lax${secureCookieFlag()}`);
  return response;
 } catch { return Response.json({error: 'This connection is not configured yet.'}, {status: 503}); }
}
