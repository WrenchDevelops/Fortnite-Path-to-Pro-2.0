import { publicProfile, profileUrl, profileAssetUrl, publicOrigin } from '../../../../lib/sharing/public-profile';
import { discordEmbed, safeInlineJson } from '../../../../lib/sharing/embed';
import { siteAsset } from '../../../../lib/site-assets';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export async function GET(_request: Request, { params }: { params: Promise<{ username: string }> }) {
  try {
    const profile = await publicProfile((await params).username);
    if (!profile) return new Response('Profile unavailable', { status: 404 });
    const json = safeInlineJson(discordEmbed(profile, profileUrl(profile.username), profile.avatar ? `${profileAssetUrl(profile.username)}/avatar` : siteAsset('/profile-avatar-ring.png')));
    if (Buffer.byteLength(json) > 3000) return new Response('Preview unavailable', { status: 500 });
    return new Response(json, { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=60', 'X-Content-Type-Options': 'nosniff' } });
  } catch (error) {
    console.error('Profile preview unavailable', error);
    return new Response('Preview temporarily unavailable', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
