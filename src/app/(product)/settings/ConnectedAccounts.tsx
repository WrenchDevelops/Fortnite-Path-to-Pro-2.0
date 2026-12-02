'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { AnimatedSection, SkeletonCrossfade } from '../../../components/motion/SettingsMotion';
import { settingsEase } from '../../../components/motion/settings-motion';
import { authMessage, cacheProfile, currentUser, linkSignInProvider, saveAccount } from '../../../lib/account/client';
import { useAccountSession } from '../../../lib/account/use-account';
import { fortniteTrackerError, fortniteTrackerUrl } from '../../../lib/profile/banner';
import { readProfile, type LocalProfile } from '../../../lib/profile/local-profile';
import { hasSubmittedPr, trioFinderGuideCopy } from '../../../lib/profile/trio-readiness';
import { useReportSettingsDirty } from './settings-shell';

const providers = [
  { id: 'google', firebaseId: 'google.com', name: 'Google' },
  { id: 'x', firebaseId: 'twitter.com', name: 'X' },
] as const;

const emptyProfile: LocalProfile = { username: '', displayName: '', about: '', avatar: '' };

export function ConnectedAccounts() {
  const { user, ready } = useAccountSession();
  const reduced = useReducedMotion() === true;
  const reportDirty = useReportSettingsDirty();
  const [busy, setBusy] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [draft, setDraft] = useState('');
  const [savedUrl, setSavedUrl] = useState('');
  const [trackerError, setTrackerError] = useState('');
  const [trackerBusy, setTrackerBusy] = useState(false);
  const [powerRanking, setPowerRanking] = useState('');
  const saveSeq = useRef(0);
  const dirty = draft !== savedUrl;

  useEffect(() => {
    const profile = readProfile();
    const tracker = fortniteTrackerUrl(profile?.trackerUrl || '') || '';
    setDraft(tracker);
    setSavedUrl(tracker);
    setPowerRanking(profile?.powerRanking || '');
    setLoaded(true);
  }, []);

  useEffect(() => {
    reportDirty(dirty || trackerBusy);
    return () => reportDirty(false);
  }, [dirty, trackerBusy, reportDirty]);

  const persistTracker = useCallback(async (value: string, explicit = false) => {
    const seq = ++saveSeq.current;
    const problem = fortniteTrackerError(value);
    if (problem) {
      setTrackerError(problem);
      return;
    }
    const nextUrl = fortniteTrackerUrl(value) || '';
    if (nextUrl === savedUrl) {
      setDraft(nextUrl);
      setTrackerError('');
      return;
    }
    setTrackerBusy(true);
    setTrackerError('');
    setError('');
    try {
      const profile = { ...(readProfile() || emptyProfile), trackerUrl: nextUrl };
      cacheProfile(profile);
      setDraft(nextUrl);
      setSavedUrl(nextUrl);
      setMessage(nextUrl ? 'Fortnite Tracker connected.' : 'Fortnite Tracker removed.');
      setRevision((current) => current + 1);
      if (currentUser()) {
        try {
          const synced = await saveAccount({ trackerUrl: nextUrl });
          // Keep local-only banner/avatar data URLs that the account API cannot store.
          if ((profile.banner?.startsWith('data:') && synced.banner !== profile.banner) || (profile.avatar?.startsWith('data:') && synced.avatar !== profile.avatar)) {
            cacheProfile({
              ...synced,
              trackerUrl: nextUrl,
              ...(profile.banner?.startsWith('data:') ? { banner: profile.banner } : {}),
              ...(profile.avatar?.startsWith('data:') ? { avatar: profile.avatar } : {}),
            });
          }
        } catch (reason) {
          if (seq !== saveSeq.current) return;
          setError(reason instanceof Error && reason.message ? reason.message : 'Could not sync Fortnite Tracker to your account.');
        }
      }
    } catch (reason) {
      if (seq !== saveSeq.current) return;
      setError(reason instanceof Error && reason.message ? reason.message : 'Could not save Fortnite Tracker.');
      if (explicit) setTrackerError(fortniteTrackerError(value));
    } finally {
      if (seq === saveSeq.current) setTrackerBusy(false);
    }
  }, [savedUrl]);

  useEffect(() => {
    if (!loaded || !dirty || trackerBusy) return;
    const timer = window.setTimeout(() => {
      if (draft.trim() && fortniteTrackerError(draft)) {
        setTrackerError(fortniteTrackerError(draft));
        return;
      }
      void persistTracker(draft);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [loaded, dirty, draft, trackerBusy, persistTracker]);

  async function connect(id: 'google' | 'x', name: string) {
    setBusy(id); setError(''); setMessage('');
    try {
      await linkSignInProvider(id);
      setRevision((value) => value + 1);
      setMessage(`${name} connected.`);
    } catch (reason) { setError(authMessage(reason)); }
    finally { setBusy(null); }
  }

  async function disconnectTracker() {
    setDraft('');
    await persistTracker('', true);
  }

  const connected = Boolean(savedUrl);
  const trioGuide = !connected
    ? trioFinderGuideCopy({ powerRanking, trackerUrl: savedUrl || draft })
    : '';

  return (
    <div className="connected-accounts" data-revision={revision}>
      <AnimatedSection heading>
        <div className="settings-intro">
          <h2>Connected accounts</h2>
          <p>Link sign-in methods and your public Fortnite Tracker profile.</p>
        </div>
      </AnimatedSection>
      <AnimatedSection>
        <SkeletonCrossfade
          loading={!ready || !loaded}
          skeleton={<div className="settings-skeleton settings-skeleton--rows" aria-busy="true"><p className="sr-only" role="status">Loading account…</p><span /><span /><span /></div>}
        >
          <div className="connected-accounts__list">
            <div className="connected-accounts__row connected-accounts__row--tracker">
              <div className="connected-accounts__tracker">
                <div className="connected-accounts__tracker-heading">
                  <div>
                    <h3>Fortnite Tracker</h3>
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.p
                        key={connected ? 'connected' : 'available'}
                        initial={reduced ? false : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                        transition={{ duration: reduced ? 0 : 0.18, ease: settingsEase }}
                      >
                        {connected ? 'Connected' : 'Not connected'}
                      </motion.p>
                    </AnimatePresence>
                  </div>
                  <AnimatePresence initial={false}>
                    {connected && (
                      <motion.div
                        key="disconnect"
                        initial={reduced ? false : { opacity: 0, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                        transition={{ duration: reduced ? 0 : 0.16, ease: settingsEase }}
                      >
                        <Button variant="secondary" size="small" loading={trackerBusy} disabled={trackerBusy || busy !== null} onClick={() => void disconnectTracker()}>Disconnect</Button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                <Input
                  id="fortnite-tracker"
                  label="Fortnite Tracker profile URL"
                  type="url"
                  inputMode="url"
                  autoCapitalize="off"
                  spellCheck={false}
                  value={draft}
                  placeholder="https://fortnitetracker.com/fortnite/profile/epic/YourName"
                  error={trackerError || undefined}
                  aria-describedby="fortnite-tracker-help"
                  onChange={(event) => {
                    setDraft(event.target.value);
                    setTrackerError('');
                    setMessage('');
                    setError('');
                  }}
                  onBlur={() => {
                    if (draft.trim() && fortniteTrackerError(draft)) setTrackerError(fortniteTrackerError(draft));
                  }}
                />
                <p id="fortnite-tracker-help" className="settings-help">Paste your public Fortnite Tracker profile link. Valid links save automatically.</p>
                {trioGuide && (
                  <p className="settings-help" role="status">
                    {trioGuide}
                    {!hasSubmittedPr({ powerRanking }) ? ' Finish your PR under About if it is still missing.' : ''}
                  </p>
                )}
              </div>
            </div>

            {!user ? <p className="connected-accounts__sign-in">Sign in to connect Google or X.</p> : providers.map((provider) => {
              const linked = user.providerData.some((item) => item.providerId === provider.firebaseId);
              return (
                <div className="connected-accounts__row" key={provider.id}>
                  <div>
                    <h3>{provider.name}</h3>
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.p
                        key={linked ? 'connected' : 'available'}
                        initial={reduced ? false : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                        transition={{ duration: reduced ? 0 : 0.18, ease: settingsEase }}
                      >
                        {linked ? 'Connected' : 'Not connected'}
                      </motion.p>
                    </AnimatePresence>
                  </div>
                  <AnimatePresence initial={false}>
                    {!linked && (
                      <motion.div
                        key="connect"
                        initial={reduced ? false : { opacity: 0, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                        transition={{ duration: reduced ? 0 : 0.16, ease: settingsEase }}
                      >
                        <Button variant="secondary" size="small" loading={busy === provider.id} disabled={busy !== null || trackerBusy} onClick={() => void connect(provider.id, provider.name)}>Connect {provider.name}</Button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </SkeletonCrossfade>
      </AnimatedSection>
      <AnimatePresence initial={false}>
        {message && (
          <motion.p className="connected-accounts__message" role="status" initial={reduced ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.18, ease: settingsEase }}>{message}</motion.p>
        )}
      </AnimatePresence>
      {error && <p className="settings-error" role="alert">{error}</p>}
    </div>
  );
}
