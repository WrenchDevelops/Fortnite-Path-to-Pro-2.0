'use client';

import { useCallback, useEffect, useRef, useState, type ClipboardEvent, type DragEvent } from 'react';
import { Check, Copy, ExternalLink, ImagePlus } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { profileBannerPosition, profileBannerSrc } from '../../../lib/profile/banner';
import { AnimatedSection, AnimatedStatusIcon, SaveFeedback } from '../../../components/motion/SettingsMotion';
import { accountAuthHeaders, currentUser, dataUrlToFile, saveAccount, syncAccountFromServer, uploadAvatar, uploadBanner } from '../../../lib/account/client';
import { PROFILE_KEY, readOwnerId, readProfile, usernameError, type LocalProfile } from '../../../lib/profile/local-profile';
import { birthYearError, invalidBirthYear, powerRankingChanged, powerRankingCooldownMessage, powerRankingNextAvailableAt } from '../../../lib/profile/options';
import { AvatarPicker } from '../../onboarding/AvatarPicker';
import { PersonalInfo } from './PersonalInfo';
import { ProfileLinksSettings } from './ProfileLinksSettings';
import { useReportSettingsDirty } from './settings-shell';

const empty: LocalProfile = { username: '', displayName: '', about: '', avatar: '' };
const BANNER_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const BANNER_MAX = 5 * 1024 * 1024;

function normalize(data: LocalProfile): LocalProfile {
  return { ...data, displayName: data.displayName ?? data.username ?? '', about: data.about ?? '', avatar: data.avatar ?? '', bannerPosition: profileBannerPosition(data.bannerPosition), trackerUrl: data.trackerUrl ?? '', powerRanking: data.powerRanking ?? '' };
}

export function AboutSettings() {
  const [profile, setProfile] = useState<LocalProfile>(empty);
  const [saved, setSaved] = useState<LocalProfile>(empty);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [bannerError, setBannerError] = useState('');
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [toastVersion, setToastVersion] = useState(0);
  const [toastMessage, setToastMessage] = useState('');
  const [usernameStatus, setUsernameStatus] = useState('');
  const saveSeq = useRef(0);
  const claimRevision = useRef(0);
  const bannerInput = useRef<HTMLInputElement>(null);
  const bannerZone = useRef<HTMLDivElement>(null);
  const bannerHot = useRef(false);
  const [bannerDragging, setBannerDragging] = useState(false);
  const profileName = useRef(profile.username);
  profileName.current = profile.username;
  const reportDirty = useReportSettingsDirty();
  const dirty = JSON.stringify(profile) !== JSON.stringify(saved);

  useEffect(() => {
    const initial = normalize(readProfile() || empty);
    setProfile(initial);
    setSaved(initial);
    setLoaded(true);
    if (!currentUser()) return;
    let cancel = false;
    void syncAccountFromServer().then((account) => {
      if (cancel || !account) return;
      const next = normalize(account);
      setProfile(next);
      setSaved(next);
    });
    return () => { cancel = true; };
  }, []);

  useEffect(() => {
    function syncTracker() {
      const latest = readProfile();
      const trackerUrl = latest?.trackerUrl || '';
      const powerRankingUpdatedAt = latest?.powerRankingUpdatedAt;
      setProfile((current) => {
        const next = {
          ...current,
          trackerUrl,
          ...(powerRankingUpdatedAt && current.powerRankingUpdatedAt !== powerRankingUpdatedAt ? { powerRankingUpdatedAt } : {}),
        };
        return next.trackerUrl === current.trackerUrl && next.powerRankingUpdatedAt === current.powerRankingUpdatedAt ? current : next;
      });
      setSaved((current) => {
        const next = {
          ...current,
          trackerUrl,
          ...(powerRankingUpdatedAt && current.powerRankingUpdatedAt !== powerRankingUpdatedAt ? { powerRankingUpdatedAt } : {}),
        };
        return next.trackerUrl === current.trackerUrl && next.powerRankingUpdatedAt === current.powerRankingUpdatedAt ? current : next;
      });
    }
    window.addEventListener('profile-updated', syncTracker);
    return () => window.removeEventListener('profile-updated', syncTracker);
  }, []);

  useEffect(() => {
    reportDirty(dirty);
    return () => reportDirty(false);
  }, [dirty, reportDirty]);

  const persist = useCallback(async (explicit = false) => {
    if (!loaded) return;
    const seq = ++saveSeq.current;
    const invalidAge = !!profile.age && invalidBirthYear(profile.age);
    const invalidName = !profile.displayName?.trim();
    let username = saved.username;
    let availability = '';
    if (profile.username !== saved.username) {
      const problem = usernameError(profile.username);
      if (problem) availability = problem;
      else if (!currentUser()) {
        try {
          const response = await fetch(`/api/profile-username?username=${encodeURIComponent(profile.username)}`, { cache: 'no-store' });
          const result = await response.json() as { available?: boolean; reason?: string };
          if (seq !== saveSeq.current) return;
          if (response.ok && result.available === true) username = profile.username;
          else if (response.ok && result.available === false) availability = 'This username is already taken.';
          else availability = 'Username availability could not be checked, so this change was not saved.';
        } catch {
          if (seq !== saveSeq.current) return;
          availability = 'Username availability could not be checked, so this change was not saved.';
        }
      }
      else {
        try {
          const response = await fetch('/api/profile-username', { method: 'POST', headers: { ...(await accountAuthHeaders()), 'Content-Type': 'application/json' }, body: JSON.stringify({ username: profile.username, ownerId: readOwnerId(), revision: ++claimRevision.current }) });
          const result = await response.json() as { ok?: boolean; reason?: string };
          if (seq !== saveSeq.current || result.reason === 'stale') return;
          if (result.ok) username = profile.username;
          else if (result.reason === 'taken') availability = 'This username is already taken.';
          else availability = 'Username availability could not be checked, so this change was not saved.';
        } catch {
          if (seq !== saveSeq.current) return;
          availability = 'Username availability could not be checked, so this change was not saved.';
        }
      }
    }
    if (seq !== saveSeq.current) return;
    const trackerUrl = readProfile()?.trackerUrl || saved.trackerUrl || '';
    const prLockedUntil = powerRankingNextAvailableAt(saved.powerRankingUpdatedAt);
    const prBlocked = powerRankingChanged(saved.powerRanking, profile.powerRanking) && prLockedUntil !== null;
    const next = {
      ...profile,
      username,
      trackerUrl,
      powerRanking: prBlocked ? saved.powerRanking : profile.powerRanking,
      powerRankingUpdatedAt: saved.powerRankingUpdatedAt,
      ...(invalidAge ? { age: saved.age } : {}),
      ...(invalidName ? { displayName: saved.displayName } : {}),
    };
    const blocked = username !== profile.username || invalidAge || invalidName || prBlocked;
    let stored: LocalProfile = next;
    if (currentUser() && stored.avatar?.startsWith('data:')) {
      try { stored = { ...stored, avatar: await uploadAvatar(dataUrlToFile(stored.avatar)) }; }
      catch (reason) {
        if (seq === saveSeq.current) setError(reason instanceof Error && reason.message ? reason.message : 'Could not save your picture. Try again.');
        return;
      }
    }
    if (seq !== saveSeq.current) return;
    if (currentUser() && stored.banner?.startsWith('data:')) {
      try { stored = { ...stored, banner: await uploadBanner(dataUrlToFile(stored.banner, 'profile-banner.png')) }; }
      catch (reason) {
        if (seq === saveSeq.current) {
          setBannerError(reason instanceof Error && reason.message ? reason.message : 'Could not save your banner. Try again.');
          setError(reason instanceof Error && reason.message ? reason.message : 'Could not save your banner. Try again.');
        }
        return;
      }
    }
    if (seq !== saveSeq.current) return;
    if (!currentUser() && powerRankingChanged(saved.powerRanking, stored.powerRanking)) {
      stored = { ...stored, powerRankingUpdatedAt: new Date().toISOString() };
    }
    if (JSON.stringify(stored) !== JSON.stringify(saved)) {
      try {
        if (currentUser()) {
          const account = await saveAccount(stored);
          stored = normalize(account);
        }
        localStorage.setItem(PROFILE_KEY, JSON.stringify(stored));
        window.dispatchEvent(new Event('profile-updated'));
        setSaved(stored);
        setProfile((current) => ({
          ...current,
          avatar: stored.avatar,
          banner: stored.banner,
          powerRanking: stored.powerRanking,
          powerRankingUpdatedAt: stored.powerRankingUpdatedAt,
        }));
        setToastMessage(blocked ? 'Other changes saved.' : 'Changes saved.');
        setToastVersion((version) => version + 1);
        setMessage('');
        setBannerError('');
        if (profile.username !== saved.username) setUsernameStatus(availability);
        setError(explicit
          ? (availability || (invalidName ? 'Enter a display name.' : invalidAge ? birthYearError : prBlocked && prLockedUntil ? powerRankingCooldownMessage(prLockedUntil) : ''))
          : (prBlocked && prLockedUntil ? powerRankingCooldownMessage(prLockedUntil) : ''));
      } catch (reason) {
        const message = currentUser() && reason instanceof Error ? reason.message : 'Could not save on this device. Try a smaller picture or free up storage.';
        if (seq === saveSeq.current) {
          setError(message);
          if (powerRankingChanged(saved.powerRanking, profile.powerRanking)) {
            setProfile((current) => ({ ...current, powerRanking: saved.powerRanking, powerRankingUpdatedAt: saved.powerRankingUpdatedAt }));
          }
        }
      }
    } else {
      if (profile.username !== saved.username) setUsernameStatus(availability);
      if (prBlocked && prLockedUntil) {
        setProfile((current) => current.powerRanking === saved.powerRanking ? current : { ...current, powerRanking: saved.powerRanking });
        setError(powerRankingCooldownMessage(prLockedUntil));
      } else if (explicit) setError(availability || (invalidName ? 'Enter a display name.' : invalidAge ? birthYearError : ''));
    }
  }, [loaded, profile, saved]);

  useEffect(() => {
    if (!loaded || !currentUser() || usernameError(saved.username)) return;
    const revision = ++claimRevision.current;
    let cancel = false;
    void (async () => {
      try {
        const response = await fetch('/api/profile-username', { method: 'POST', headers: { ...(await accountAuthHeaders()), 'Content-Type': 'application/json' }, body: JSON.stringify({ username: saved.username, ownerId: readOwnerId(), revision }) });
        const result = await response.json() as { reason?: string };
        if (!cancel && result.reason === 'taken' && profileName.current === saved.username) setUsernameStatus('This username is already taken.');
      } catch { /* A later edit checks again before it can be saved. */ }
    })();
    return () => { cancel = true; };
  }, [loaded, saved.username]);

  useEffect(() => {
    if (!loaded || !dirty) return;
    const timer = window.setTimeout(() => { void persist(); }, 1000);
    return () => window.clearTimeout(timer);
  }, [loaded, dirty, persist]);

  useEffect(() => {
    if (!toastVersion) return;
    const timer = window.setTimeout(() => setToastVersion(0), 3500);
    return () => window.clearTimeout(timer);
  }, [toastVersion]);

  function save(event: React.FormEvent) {
    event.preventDefault();
    void persist(true);
  }

  async function copy() {
    const url = `https://path-to-pro-six.vercel.app/@${profile.username.toLowerCase()}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setMessage('Could not copy the link. You can select it above.');
    }
  }

  function selectBanner(file?: File) {
    if (!file) return;
    if (!BANNER_TYPES.includes(file.type) || file.size > BANNER_MAX) {
      setBannerError('Choose a PNG, JPG, or WebP image under 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setProfile((current) => ({ ...current, banner: String(reader.result) }));
      setBannerError('');
      setMessage('');
      setError('');
    };
    reader.onerror = () => setBannerError('This image could not be opened. Choose another banner.');
    reader.readAsDataURL(file);
  }
  const selectBannerRef = useRef(selectBanner);
  selectBannerRef.current = selectBanner;

  function dropBanner(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setBannerDragging(false);
    selectBanner(event.dataTransfer.files[0]);
  }

  function imageFromClipboard(data: DataTransfer | null) {
    const items = data?.items;
    if (!items) return null;
    for (const item of items) {
      if (!item.type.startsWith('image/')) continue;
      return item.getAsFile();
    }
    return null;
  }

  function pasteBanner(event: ClipboardEvent<HTMLElement>) {
    const file = imageFromClipboard(event.clipboardData);
    if (!file) return;
    event.preventDefault();
    selectBanner(file);
  }

  useEffect(() => {
    function onWindowPaste(event: globalThis.ClipboardEvent) {
      if (!bannerHot.current && document.activeElement !== bannerZone.current) return;
      const file = imageFromClipboard(event.clipboardData);
      if (!file) return;
      event.preventDefault();
      selectBannerRef.current(file);
    }
    window.addEventListener('paste', onWindowPaste);
    return () => window.removeEventListener('paste', onWindowPaste);
  }, []);

  const url = `https://path-to-pro-six.vercel.app/@${profile.username.toLowerCase()}`;
  const bannerSrc = profileBannerSrc(profile.banner);
  const hasCustomBanner = Boolean(profile.banner);
  const bannerPosition = profileBannerPosition(profile.bannerPosition);
  const [bannerX, bannerY] = bannerPosition.split(/\s+/).map((value) => Number.parseInt(value, 10));

  return (
    <form onSubmit={save} noValidate>
      <AnimatedSection heading>
        <div className="settings-intro settings-profile-intro">
          <div><h2>Your profile</h2><p>Manage how you appear to other players.</p></div>
          <Button href={usernameError(saved.username) ? '/settings/about' : `/@${saved.username.toLowerCase()}?preview=1`} variant="secondary" leadingIcon={<ExternalLink />}>View profile</Button>
        </div>
      </AnimatedSection>
      <AnimatedSection>
        <p className="settings-local-note">Changes save automatically. A username is saved only when nobody else is using it.</p>
      </AnimatedSection>
      <AnimatedSection heading><h3>Profile picture</h3></AnimatedSection>
      <AnimatedSection>
        <div className="settings-surface settings-avatar">
          <AvatarPicker
            variant="settings"
            avatarUrl={profile.avatar || undefined}
            onConfirm={(file) => {
              const reader = new FileReader();
              reader.onload = () => { setProfile((current) => ({ ...current, avatar: String(reader.result) })); setMessage(''); };
              reader.readAsDataURL(file);
            }}
            onRemove={() => { setProfile((current) => ({ ...current, avatar: '' })); setMessage(''); }}
            onError={setUploadError}
          />
        </div>
        {uploadError && <p className="settings-error" role="alert">{uploadError}</p>}
      </AnimatedSection>
      <AnimatedSection heading><h3>Profile banner</h3></AnimatedSection>
      <AnimatedSection className="settings-surface settings-banner">
        <AvatarPicker variant="banner" avatarUrl={hasCustomBanner ? bannerSrc : undefined} onConfirm={(file) => { const reader = new FileReader(); reader.onload = () => { setProfile((current) => ({ ...current, banner: String(reader.result), bannerPosition: '50% 50%' })); setMessage(''); }; reader.readAsDataURL(file); }} onRemove={() => setProfile((current) => ({ ...current, banner: '', bannerPosition: '50% 50%' }))} onError={setBannerError} />
        {hasCustomBanner && <div className="settings-banner__actions">
          <label className="settings-banner__position">Horizontal position <input type="range" min="0" max="100" value={bannerX} onChange={(event) => setProfile((current) => ({ ...current, bannerPosition: `${event.target.value}% ${bannerY}%` }))} /></label>
          <label className="settings-banner__position">Vertical position <input type="range" min="0" max="100" value={bannerY} onChange={(event) => setProfile((current) => ({ ...current, bannerPosition: `${bannerX}% ${event.target.value}%` }))} /></label>
          <Button type="button" variant="ghost" onClick={() => { setProfile((current) => ({ ...current, banner: '', bannerPosition: '50% 50%' })); setBannerError(''); setMessage(''); setError(''); }}>Restore default</Button>
        </div>}
        {/*
        <div
          ref={bannerZone}
          role="button"
          tabIndex={0}
          className={`settings-banner__dropzone${hasCustomBanner ? ' has-banner' : ''}${bannerDragging ? ' is-dragging' : ''}`}
          style={hasCustomBanner ? { backgroundImage: `url("${bannerSrc}")`, backgroundPosition: bannerPosition } : undefined}
          aria-label={hasCustomBanner ? 'Replace profile banner. Drop, paste, or choose an image.' : 'Upload profile banner. Drop, paste, or choose an image.'}
          onClick={() => bannerInput.current?.click()}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              bannerInput.current?.click();
            }
          }}
          onMouseEnter={() => { bannerHot.current = true; }}
          onMouseLeave={() => { bannerHot.current = false; }}
          onFocus={() => { bannerHot.current = true; }}
          onBlur={() => { bannerHot.current = false; }}
          onDragEnter={(event) => { event.preventDefault(); setBannerDragging(true); }}
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setBannerDragging(false); }}
          onDrop={dropBanner}
          onPaste={pasteBanner}
        >
          <span className={`settings-banner__dropzone-content${hasCustomBanner ? ' is-hidden' : ''}`}>
            <ImagePlus aria-hidden="true" />
            <span className="settings-banner__dropzone-title">{bannerDragging ? 'Drop banner to upload' : 'Drop, paste, or browse'}</span>
            <span className="settings-banner__dropzone-hint">JPG, PNG or WebP · Up to 5 MB</span>
          </span>
          {hasCustomBanner && <span className="settings-banner__dropzone-overlay" aria-hidden="true">{bannerDragging ? 'Drop to replace' : 'Drop, paste, or click to replace'}</span>}
        </div>
        {hasCustomBanner && (
          <div className="settings-banner__actions">
            <label className="settings-banner__position">Horizontal position <input type="range" min="0" max="100" value={bannerX} onChange={(event) => setProfile((current) => ({ ...current, bannerPosition: `${event.target.value}% ${bannerY}%` }))} /></label>
            <label className="settings-banner__position">Vertical position <input type="range" min="0" max="100" value={bannerY} onChange={(event) => setProfile((current) => ({ ...current, bannerPosition: `${bannerX}% ${event.target.value}%` }))} /></label>
            <Button type="button" variant="ghost" onClick={() => { setProfile((current) => ({ ...current, banner: '', bannerPosition: '50% 50%' })); setBannerError(''); setMessage(''); setError(''); }}>Restore default</Button>
          </div>
        )}
        <input
          ref={bannerInput}
          className="sr-only"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => { selectBanner(event.target.files?.[0]); event.target.value = ''; }}
        />
        {bannerError && <p className="settings-error" role="alert">{bannerError}</p>}
        */}
      </AnimatedSection>
      <PersonalInfo profile={profile} usernameStatus={usernameStatus} update={(changes) => { setProfile((previous) => ({ ...previous, ...changes })); setMessage(''); setError(''); if ('username' in changes) setUsernameStatus(''); }} />
      <ProfileLinksSettings links={profile.links || []} onChange={links => { setProfile(previous => ({ ...previous, links })); setError(''); }} />
      <AnimatedSection>
        <div className="settings-profile-link">
          <div><span>Profile URL preview</span><code>{url}</code></div>
          <Button variant="secondary" size="small" onClick={copy} disabled={!!usernameError(profile.username)} leadingIcon={<AnimatedStatusIcon status={copied ? 'success' : 'idle'} idle={<Copy />} success={<Check />} />}>{copied ? 'Copied' : 'Copy link'}</Button>
        </div>
      </AnimatedSection>
      <AnimatedSection>
        {error && <p className="settings-error" role="alert">{error}</p>}
        <SaveFeedback dirty={dirty} message={message} toast={toastMessage} toastKey={toastVersion} />
      </AnimatedSection>
    </form>
  );
}
