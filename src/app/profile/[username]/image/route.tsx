import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { publicProfile, readPublicAvatar } from '../../../../lib/sharing/public-profile';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: { params: Promise<{ username: string }> }) {
  try {
    const profile = await publicProfile((await params).username);
    if (!profile) return new Response('Profile unavailable', { status: 404 });
    const root = process.cwd();
    const [ring, sora, inter] = await Promise.all([
      readFile(path.join(root, 'public/profile-avatar-ring.png')),
      readFile(path.join(root, 'src/assets/fonts/sora.ttf')),
      readFile(path.join(root, 'src/assets/fonts/inter.ttf')),
    ]);
    const photo = await readPublicAvatar(profile.avatar);
    const avatar = photo ? `data:${photo.type};base64,${photo.bytes.toString('base64')}` : '';
    const image = new ImageResponse(<div style={{ display: 'flex', width: '100%', height: '100%', background: '#0E0E11', color: '#fff', padding: '64px 80px', fontFamily: 'Inter', flexDirection: 'column' }}>
      <div style={{ display: 'flex', color: '#FCD23E', fontSize: 25, fontWeight: 700 }}>Fortnite Path to Pro</div>
      <div style={{ display: 'flex', alignItems: 'center', flex: 1, gap: 58 }}>
        <div style={{ display: 'flex', width: 300, height: 300, position: 'relative', flexShrink: 0 }}>
          <div style={{ display: 'flex', position: 'absolute', left: 27, right: 27, top: 48, bottom: 6, borderRadius: '50%', background: '#1E1E27', overflow: 'hidden', alignItems: 'center', justifyContent: 'center', color: '#9494A8', fontSize: 90 }}>{avatar ? <img src={avatar} width={246} height={246} style={{ objectFit: 'cover' }} /> : '●'}</div>
          <img src={`data:image/png;base64,${ring.toString('base64')}`} width={300} height={300} style={{ position: 'absolute', left: 0, top: 0 }} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}><div style={{ fontFamily: 'Sora', fontSize: 52, fontWeight: 700, lineHeight: 1.15, overflowWrap: 'anywhere' }}>{profile.displayName}</div><div style={{ display: 'flex', fontSize: 26, color: '#C0C0D1' }}>@{profile.username}</div><div style={{ display: 'flex', color: '#FCD23E', fontSize: 24, marginTop: 14 }}>{[profile.region, profile.mainRole].filter(Boolean).join('  ·  ') || 'Fortnite player'}</div></div>
      </div>
    </div>, { width: 1200, height: 630, fonts: [{ name: 'Sora', data: sora, weight: 700 }, { name: 'Inter', data: inter, weight: 400 }] });
    return new Response(await image.arrayBuffer(), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=0, s-maxage=60', 'X-Content-Type-Options': 'nosniff' } });
  } catch (error) {
    console.error('Profile image unavailable', error);
    return new Response('Profile temporarily unavailable.', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
