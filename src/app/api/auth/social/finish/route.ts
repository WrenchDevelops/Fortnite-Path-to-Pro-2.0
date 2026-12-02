import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { cookieOptions, origin, tokenCookie } from '../../../../../lib/account/social-server';
export const dynamic = 'force-dynamic';
export async function POST(request: Request) {
 let base: string; try { base = origin(request); } catch { return new Response(null,{status:400}); }
 if (request.headers.get('origin') !== base) return new Response(null,{status:403});
 const token = (await cookies()).get(tokenCookie)?.value;
 const response = NextResponse.json(token ? {token} : {error:'Sign-in expired. Please try again.'}, {status:token ? 200 : 400, headers:{'Cache-Control':'no-store'}});
 response.cookies.set(tokenCookie, '', {...cookieOptions, maxAge:0});
 return response;
}
