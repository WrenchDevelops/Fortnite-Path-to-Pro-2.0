import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { publicProfile, readPublicAvatar } from '../../../../lib/sharing/public-profile';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(_request: Request, { params }: { params: Promise<{ username: string }> }) {
  try {
    const profile = await publicProfile((await params).username);
    if (!profile) return new Response('Profile unavailable', { status: 404, headers: { 'Cache-Control': 'no-store' } });
    const avatar = await readPublicAvatar(profile.avatar);
    const bytes = avatar?.bytes ?? await readFile(path.join(process.cwd(), 'public/profile-avatar-ring.png'));
    return new Response(new Uint8Array(bytes), { headers: { 'Content-Type': avatar?.type || 'image/png', 'Cache-Control': 'public, max-age=0, s-maxage=60', 'X-Content-Type-Options': 'nosniff' } });
  } catch (error) {
    console.error('Profile avatar unavailable', error);
    return new Response('Profile temporarily unavailable.', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
