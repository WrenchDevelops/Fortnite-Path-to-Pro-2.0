'use client';
import { Dialog } from 'radix-ui';
import { Check, Copy, Share2, UserRound, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CountryFlag } from '../profile/CountryFlag';
import { detectCountry } from '../../lib/profile/country';
import { Button } from '../ui/Button';
import type { LocalProfile } from '../../lib/profile/local-profile';
import { getAuth } from 'firebase/auth';
import { getFirebaseWebApp } from '../../lib/firebase-client';
import { siteAsset } from '../../lib/site-assets';
import './sharing.css';

export function ShareProfile({ profile, publicView = false }: { profile: LocalProfile; publicView?: boolean }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('');
  const [available, setAvailable] = useState(false);
  const [checking, setChecking] = useState(false);
  const [native, setNative] = useState(false);
  const [sharedProfile, setSharedProfile] = useState(profile);
  const url = `https://path-to-pro-six.vercel.app/@${encodeURIComponent(profile.username.toLowerCase())}`;
  const name = sharedProfile.displayName || sharedProfile.username;
  useEffect(() => { setNative(typeof navigator.share === 'function'); }, []);
  useEffect(() => {
    if (!open) return;
    if (publicView) { setSharedProfile(profile); setStatus(''); setChecking(false); setAvailable(true); return; }
    const controller = new AbortController();
    setChecking(true); setStatus(''); setAvailable(false); setSharedProfile(profile);
    // The device-local preview may be unsigned or stale. Only share the signed-in account's profile.
    void (async () => {
      const auth = getAuth(getFirebaseWebApp());
      await auth.authStateReady();
      if (!auth.currentUser) { setStatus('Sign in and complete your profile before sharing.'); return; }
      const accountResponse = await fetch('/api/account', { headers: { Authorization: `Bearer ${await auth.currentUser.getIdToken()}` }, signal: controller.signal, cache: 'no-store' });
      const account = accountResponse.ok ? await accountResponse.json() as LocalProfile & { onboardingComplete?: boolean } : null;
      if (!account || account.onboardingComplete !== true || account.username?.toLowerCase() !== profile.username.toLowerCase()) { setStatus('Save your completed profile to your account before sharing.'); return; }
      setSharedProfile(account);
      const response = await fetch(`/profile/${encodeURIComponent(profile.username.toLowerCase())}`, { signal: controller.signal, cache: 'no-store' });
      setAvailable(response.ok);
      if (!response.ok) setStatus(response.status === 404 ? 'Your public profile is not available yet.' : 'Could not check your public profile. Try again.');
    })().catch(() => { if (!controller.signal.aborted) setStatus('Could not check your public profile. Try again.'); }).finally(() => { if (!controller.signal.aborted) setChecking(false); });
    return () => controller.abort();
  }, [open, profile.username, publicView]);
  async function copy() {
    try { await navigator.clipboard.writeText(url); setStatus('Link copied'); }
    catch { setStatus('Could not copy the link. Select it and copy it manually.'); }
  }
  async function share() {
    try { await navigator.share({ title: `${name} | Path to Pro`, url }); }
    catch (error) { if (!(error instanceof Error && error.name === 'AbortError')) setStatus('Could not open sharing. Try copying the link.'); }
  }
  const avatar = <div className="share-avatar"><div className="share-avatar__picture">{sharedProfile.avatar ? <img src={sharedProfile.avatar} alt=""/> : <UserRound aria-hidden="true"/>}</div><img className="share-avatar__ring" src={siteAsset('/profile-avatar-ring.png')} alt=""/><CountryFlag code={sharedProfile.country || (publicView ? '' : detectCountry())} /></div>;
  return <Dialog.Root open={open} onOpenChange={setOpen}><Dialog.Trigger asChild><button type="button" className="profile-share" aria-label="Share profile" title="Share profile"><Share2 aria-hidden="true" /></button></Dialog.Trigger><Dialog.Portal><Dialog.Overlay className="share-overlay"/><Dialog.Content className="share-dialog"><div className="share-dialog__heading"><div><Dialog.Title>Share profile</Dialog.Title><Dialog.Description>Give players a look at your profile.</Dialog.Description></div><Dialog.Close className="share-dialog__close" aria-label="Close"><X aria-hidden="true"/></Dialog.Close></div><div className="share-person">{avatar}<div><strong>{name}</strong><span>@{sharedProfile.username}</span></div></div><label className="share-link">Public profile link<input readOnly value={url} onFocus={event => event.currentTarget.select()}/></label><div className="share-actions"><Button disabled={!available || checking} onClick={copy} success={status === 'Link copied'} leadingIcon={status === 'Link copied' ? <Check/> : <Copy/>}>{status === 'Link copied' ? 'Copied' : 'Copy link'}</Button>{native && <Button variant="secondary" disabled={!available || checking} onClick={share} leadingIcon={<Share2/>}>Share</Button>}</div><p className="share-status" role="status">{checking ? 'Checking profile…' : status}</p><div className="share-previews"><h3>Link previews</h3><div className="share-preview"><span>Discord</span><div className="share-discord"><div><strong>{name}</strong><p>{[sharedProfile.region, sharedProfile.mainRole, sharedProfile.strongSuit].filter(Boolean).join(' · ') || 'Fortnite player'}</p><small>View Profile</small></div>{sharedProfile.avatar ? <img src={sharedProfile.avatar} alt=""/> : <UserRound aria-hidden="true"/>}</div></div><div className="share-preview"><span>Other platforms</span><div className="share-universal">{avatar}<div><strong>Fortnite Path to Pro</strong><p>{name}</p><small>{[sharedProfile.region, sharedProfile.mainRole].filter(Boolean).join(' · ') || 'Fortnite player'}</small></div></div></div></div></Dialog.Content></Dialog.Portal></Dialog.Root>;
}
