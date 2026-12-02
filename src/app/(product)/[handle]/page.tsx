import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { publicProfile, profileUrl, profileAssetUrl } from '../../../lib/sharing/public-profile';
import { ProfileScreen } from './profile-screen';

export const dynamic = 'force-dynamic';
export const viewport: Viewport = { themeColor: '#FCD23E' };
const loadProfile = cache(publicProfile);
type Props = { params: Promise<{ handle: string }>; searchParams: Promise<{ preview?: string }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const handle = decodeURIComponent((await params).handle);
  if ((await searchParams).preview === '1' || !handle.startsWith('@')) return { robots: { index: false, follow: false } };
  const profile = await loadProfile(handle.slice(1));
  if (!profile) return { title: 'Profile unavailable', robots: { index: false, follow: false } };
  const url = profileUrl(profile.username);
  const image = `${profileAssetUrl(profile.username)}/image`;
  const title = `${profile.displayName} | Path to Pro`;
  const description = [profile.region, profile.mainRole, profile.strongSuit].filter(Boolean).join(' · ') || 'Fortnite player on Path to Pro.';
  return { title: { absolute: title }, description, openGraph: { title, description, url, type: 'profile', siteName: 'Fortnite Path to Pro', images: [{ url: image, width: 1200, height: 630 }] }, twitter: { card: 'summary_large_image', title, description, images: [image] } };
}

export default async function Page({ params, searchParams }: Props) {
  const handle = decodeURIComponent((await params).handle);
  if (!handle.startsWith('@')) notFound();
  if ((await searchParams).preview === '1') return <ProfileScreen handle={handle} />;
  const profile = await loadProfile(handle.slice(1));
  if (!profile) return <ProfileScreen handle={handle} publicView />;
  const assets = profileAssetUrl(profile.username);
  const safeProfile = { ...profile, avatar: profile.avatar ? `${assets}/avatar` : '' };
  return <><link rel="discord:component-embed" type="application/json" href={`${assets}/discord`} /><ProfileScreen handle={handle} publicView initialProfile={safeProfile} /></>;
}
