'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { AnimatedSection, SettingsToast, SkeletonCrossfade } from '../../../components/motion/SettingsMotion';
import { settingsEase } from '../../../components/motion/settings-motion';
import { authMessage, cacheProfile, connectSocialProvider, currentUser, linkSignInProvider, reconnectSignInProvider, saveAccount, type ExternalProviderId } from '../../../lib/account/client';
import { useAccountSession } from '../../../lib/account/use-account';
import { fortniteTrackerError, fortniteTrackerUrl } from '../../../lib/profile/banner';
import { readProfile, type LocalProfile } from '../../../lib/profile/local-profile';
import { BarChart3 } from 'lucide-react';
import { siteAsset } from '../../../lib/site-assets';
import { useReportSettingsDirty } from './settings-shell';

function ProviderMark({ id }: { id: string }) {
  if (id === 'tracker') return <img src={siteAsset('/logos/fortnite-tracker.png')} alt="" />;
  if (id === 'discord') return <img src={siteAsset('/assets/discord-logo.png')} alt="" />;
  if (id === 'twitch') return <img src={siteAsset('/assets/twitch-logo.png')} alt="" />;
  if (id === 'epic') return <img src={siteAsset('/logos/epic-games.svg')} alt="" />;
  if (id === 'google') return <svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z"/><path fill="#34A853" d="M24 44c5.5 0 10.2-1.8 13.6-4.9L31 34c-1.8 1.2-4.2 2-7 2-5.3 0-9.8-3.6-11.4-8.5H5.8v5.3A20.5 20.5 0 0 0 24 44Z"/><path fill="#FBBC05" d="M12.6 27.5a12.2 12.2 0 0 1 0-7V15H5.8a20.5 20.5 0 0 0 0 18Z"/><path fill="#EA4335" d="M24 12.1c3 0 5.6 1 7.7 3.1l5.8-5.8C34 6.1 29.5 4 24 4A20.5 20.5 0 0 0 5.8 15l6.8 5.5C14.2 15.7 18.7 12.1 24 12.1Z"/></svg>;
  if (id === 'x') return <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3L12 14.7 5.7 22H2.5l7.3-8.4L1.8 2h6.5l4.5 6.7L18.9 2Zm-1.1 18h1.7L7.3 3.9H5.5L17.8 20Z"/></svg>;
  return <BarChart3 aria-hidden="true" />;
}

const googleProvider = { id: 'google' as const, firebaseId: 'google.com', name: 'Google' };

const externalProviders = [
  { id: 'discord', name: 'Discord', description: 'Connect your Discord account for community access and identity.' },
  { id: 'x', name: 'Twitter', description: 'Connect your Twitter account for creator and social identity.' },
  { id: 'twitch', name: 'Twitch', description: 'Connect your Twitch account for creator and streaming features.' },
  { id: 'epic', name: 'Epic Games', description: 'Connect your Epic account for Fortnite identity and competitive features.' },
] as const;

type ExternalConnection = { id?: string; displayName?: string };

export function ConnectedAccounts() {
  const { user, ready } = useAccountSession();
  const reduced = useReducedMotion() === true;
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const reportDirty = useReportSettingsDirty();
  const [loaded, setLoaded] = useState(false);
  const [draft, setDraft] = useState('');
  const [savedUrl, setSavedUrl] = useState('');
  const [trackerError, setTrackerError] = useState('');
  const [trackerBusy, setTrackerBusy] = useState(false);
  const [connections, setConnections] = useState<Record<string, ExternalConnection>>({});
  const [toastKey, setToastKey] = useState(0);
  const saveSeq = useRef(0);
  const dirty = draft !== savedUrl;

  useEffect(() => {
    if (message || error) setToastKey((key) => key + 1);
  }, [message, error]);

  useEffect(() => {
    const tracker = fortniteTrackerUrl(readProfile()?.trackerUrl || '') || '';
    setDraft(tracker); setSavedUrl(tracker); setLoaded(true);
  }, []);

  useEffect(() => { reportDirty(dirty || trackerBusy); return () => reportDirty(false); }, [dirty, trackerBusy, reportDirty]);

  useEffect(() => {
    if (!ready || !user) return;
    let active = true;
    void user.getIdToken().then(token => fetch('/api/account/connections', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })).then(response => response.ok ? response.json() as Promise<Record<string, ExternalConnection>> : {}).then(value => { if (active) setConnections(value || {}); }).catch(() => undefined);
    return () => { active = false; };
  }, [ready, user]);

  useEffect(() => {
    const url = new URL(window.location.href);
    const result = url.searchParams.get('social');
    if (result !== 'connected' && result !== 'error') return;
    url.searchParams.delete('social');
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    if (result === 'connected') setMessage('Account connected.');
    else setError('Could not connect that account. Check the provider and try again.');
  }, []);

  const persistTracker = useCallback(async (value: string, explicit = false) => {
    const seq = ++saveSeq.current;
    const problem = fortniteTrackerError(value);
    if (problem) { setTrackerError(problem); return; }
    const nextUrl = fortniteTrackerUrl(value) || '';
    if (nextUrl === savedUrl) { setDraft(nextUrl); setTrackerError(''); return; }
    setTrackerBusy(true); setTrackerError(''); setError('');
    try {
      const current = readProfile() as LocalProfile | null;
      const next = { ...(current || { username: '', displayName: '', about: '', avatar: '' }), trackerUrl: nextUrl };
      if (currentUser()) await saveAccount({ trackerUrl: nextUrl }); else cacheProfile(next);
      if (seq !== saveSeq.current) return;
      setDraft(nextUrl); setSavedUrl(nextUrl);
      setMessage(nextUrl ? 'Fortnite Tracker connected.' : 'Fortnite Tracker removed.');
    } catch (reason) {
      if (seq === saveSeq.current) { setError(reason instanceof Error ? reason.message : 'Could not save Fortnite Tracker.'); if (explicit) setTrackerError(fortniteTrackerError(value)); }
    } finally { if (seq === saveSeq.current) setTrackerBusy(false); }
  }, [savedUrl]);

  useEffect(() => {
    if (!loaded || !dirty || trackerBusy) return;
    const timer = window.setTimeout(() => void persistTracker(draft), 700);
    return () => window.clearTimeout(timer);
  }, [loaded, dirty, draft, trackerBusy, persistTracker]);

  async function connectGoogle() {
    setBusy('google'); setError(''); setMessage('');
    try {
      await linkSignInProvider('google');
      setMessage('Google connected.');
    } catch (reason) { setError(authMessage(reason)); }
    finally { setBusy(null); }
  }

  async function reconnectGoogle() {
    setBusy('google'); setError(''); setMessage('');
    try { await reconnectSignInProvider('google'); setMessage('Google reconnected.'); }
    catch (reason) { setError(authMessage(reason)); }
    finally { setBusy(null); }
  }

  async function connectExternal(id: ExternalProviderId, name: string) {
    setBusy(id); setError(''); setMessage('');
    try { await connectSocialProvider(id); }
    catch (reason) { setError(authMessage(reason)); setBusy(null); }
  }

  function externalRow(provider: typeof externalProviders[number]) {
    const linked = Boolean(connections[provider.id]?.id);
    return (
      <div className="connected-accounts__row" key={provider.id}>
        <div className="connected-accounts__identity">
          <span className={`connected-accounts__mark connected-accounts__mark--${provider.id}`}><ProviderMark id={provider.id} /></span>
          <div><h3>{provider.name}</h3><p>{linked ? (connections[provider.id]?.displayName ? `Connected as ${connections[provider.id]?.displayName}` : 'Connected') : provider.description}</p></div>
        </div>
        {linked ? <Button variant="secondary" size="small" loading={busy === provider.id} disabled={busy !== null} onClick={() => void connectExternal(provider.id, provider.name)}>Reconnect</Button> : user ? <Button variant="secondary" size="small" loading={busy === provider.id} disabled={busy !== null} onClick={() => void connectExternal(provider.id, provider.name)}>Connect {provider.name}</Button> : <span className="connected-accounts__coming-soon">Sign in required</span>}
      </div>
    );
  }

  const googleLinked = Boolean(user?.providerData.some((item) => item.providerId === googleProvider.firebaseId));

  return (
    <div className="connected-accounts">
      <AnimatedSection heading>
        <div className="settings-intro">
          <div><h2>Connected accounts</h2>{fortniteTrackerUrl(draft) && <p className="connected-accounts__message" role="status">Connected</p>}</div>
          <p>Link the sign-in methods you use with Path to Pro.</p>
        </div>
      </AnimatedSection>
      <AnimatedSection>
        <SkeletonCrossfade
          loading={!ready}
          skeleton={<div className="settings-skeleton settings-skeleton--rows" aria-busy="true"><p className="sr-only" role="status">Loading account…</p><span /><span /><span /></div>}
        >
          <div className="connected-accounts__list">
            <div className="connected-accounts__row connected-accounts__row--tracker">
              <div className="connected-accounts__tracker">
                <div className="connected-accounts__tracker-heading">
                  <div className="connected-accounts__identity"><span className="connected-accounts__mark connected-accounts__mark--tracker"><ProviderMark id="tracker" /></span><div><h3>Fortnite Tracker</h3><p>{fortniteTrackerUrl(draft) ? 'Connected' : 'Not connected'}</p></div></div>
                  {fortniteTrackerUrl(draft) && <Button variant="secondary" size="small" loading={trackerBusy} disabled={trackerBusy || busy !== null} onClick={() => { setDraft(''); void persistTracker('', true); }}>Disconnect</Button>}
                </div>
                <Input id="fortnite-tracker" label="Fortnite Tracker profile URL" type="url" inputMode="url" autoCapitalize="off" spellCheck={false} value={draft} placeholder="https://fortnitetracker.com/fortnite/profile/epic/YourName" error={trackerError || undefined} onChange={event => { const value = event.target.value; setDraft(value); setTrackerError(''); setMessage(''); setError(''); const normalized = fortniteTrackerUrl(value); if (normalized && !currentUser()) { const current = readProfile() as LocalProfile | null; cacheProfile({ ...(current || { username: '', displayName: '', about: '', avatar: '' }), trackerUrl: normalized }); setSavedUrl(normalized); } }} onBlur={() => { if (draft.trim() && fortniteTrackerError(draft)) setTrackerError(fortniteTrackerError(draft)); }} />
                <p className="settings-help">Paste your public Fortnite Tracker profile link. Valid links save automatically.</p>
              </div>
            </div>
            {user && (
              <div className="connected-accounts__row">
                <div className="connected-accounts__identity">
                  <span className={`connected-accounts__mark connected-accounts__mark--${googleProvider.id}`}><ProviderMark id={googleProvider.id} /></span>
                  <div>
                    <h3>{googleProvider.name}</h3>
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.p
                        key={googleLinked ? 'connected' : 'available'}
                        initial={reduced ? false : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                        transition={{ duration: reduced ? 0 : 0.18, ease: settingsEase }}
                      >
                        {googleLinked ? 'Connected' : 'Not connected'}
                      </motion.p>
                    </AnimatePresence>
                  </div>
                </div>
                <AnimatePresence initial={false}>
                  <motion.div
                    key={googleLinked ? 'reconnect' : 'connect'}
                    initial={reduced ? false : { opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                    transition={{ duration: reduced ? 0 : 0.16, ease: settingsEase }}
                  >
                    <Button variant="secondary" size="small" loading={busy === 'google'} disabled={busy !== null} onClick={() => void (googleLinked ? reconnectGoogle() : connectGoogle())}>{googleLinked ? 'Reconnect' : 'Connect Google'}</Button>
                  </motion.div>
                </AnimatePresence>
              </div>
            )}
            {externalRow(externalProviders[0])}
            {externalRow(externalProviders[1])}
            {externalRow(externalProviders[2])}
            {externalRow(externalProviders[3])}
          </div>
        </SkeletonCrossfade>
      </AnimatedSection>
      <SettingsToast message={error || message} tone={error ? 'error' : 'success'} toastKey={toastKey} />
    </div>
  );
}
