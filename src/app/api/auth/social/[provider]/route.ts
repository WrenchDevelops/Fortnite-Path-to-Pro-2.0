import { NextResponse } from 'next/server';
import { callbackUrl, cookieOptions, createState, credentials, failure, origin, provider, stateCookie } from '../../../../../lib/account/social-server';
export const dynamic = 'force-dynamic';
export async function GET(request: Request, context: {params: Promise<{provider: string}>}) {
 let base: string;
 try { base = origin(request); } catch { return new Response('Invalid origin', {status: 400}); }
 const id = provider((await context.params).provider);
 if (!id) return new Response('Unknown provider', {status: 404});
 try {
  const {clientId} = credentials(id); const state = createState();
  const url = new URL(id === 'discord' ? 'https://discord.com/oauth2/authorize' : 'https://id.twitch.tv/oauth2/authorize');
  url.search = new URLSearchParams({client_id: clientId, redirect_uri: callbackUrl(base,id), response_type:'code', scope: id === 'discord' ? 'identify' : 'user:read:email', state}).toString();
  const response = NextResponse.redirect(url);
  response.cookies.set(stateCookie, `${id}.${state}`, cookieOptions);
  response.headers.set('Cache-Control','no-store');
  return response;
 } catch { return failure(base); }
}
