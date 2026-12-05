'use client';

import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, Crosshair, Crown, Handshake, Globe2, CircleSlash2, Monitor, Gamepad2, Joystick, Keyboard, Swords, Shield, Minus } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { siteAsset } from '../../lib/site-assets';
import { AuthCard, AuthErrorToast, AuthPage } from '../../components/auth/AuthStage';
import { authEase } from '../../components/auth/auth-motion';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { PlayerProfileCard } from '../../components/profile/PlayerProfileCard';
import { PrSlider } from '../../components/profile/PrSlider';
import { AvatarPicker } from './AvatarPicker';
import { acceptTrioInvite, accountAuthHeaders, currentUser, readTrioInvite, saveAccount, uploadAvatar, type AccountUpdate } from '../../lib/account/client';
import { PROFILE_KEY, readOwnerId, readProfile, usernameError, type LocalProfile } from '../../lib/profile/local-profile';
import { getAuth } from 'firebase/auth';
import { getFirebaseWebApp } from '../../lib/firebase-client';
import { detectCountry } from '../../lib/profile/country';
import { fortniteTrackerError, fortniteTrackerLinkHint, fortniteTrackerUrl } from '../../lib/profile/banner';
import { competitiveOnboardingReady, competitiveOnboardingRequirementError, resumeOnboardingStepIndex } from '../../lib/profile/competitive-onboarding';
import { roles, regions, platforms, inputs, playstyles, languages, OTHER_LANGUAGE, sanitizeOtherLanguages, playtimeLabels, pingLabels, MIN_BIRTH_YEAR, MAX_BIRTH_YEAR, birthYearError, canonicalRegion, invalidBirthYear, parsePowerRanking } from '../../lib/profile/options';

type Role = typeof roles[number];
type Answers = { username: string; region: string; mainRole: Role | ''; secondaryRoles: string[]; strongSuit: string; powerRanking: string; trackerUrl: string; platform: string; input: string; playstyle: string; ping: string; preferredLanguage: string; otherLanguages: string[]; otherLanguage: string; playtime: string; age: string };
const initialAnswers: Answers = { username: '', region: '', mainRole: '', secondaryRoles: [], strongSuit: '', powerRanking: '', trackerUrl: '', platform: '', input: '', playstyle: '', ping: '', preferredLanguage: '', otherLanguages: [], otherLanguage: '', playtime: '', age: '' };
const steps = [
  { key: 'username', title: 'What should we call you?', copy: "Write your name on the map. That's how other players will know you on Path to Pro, and you can change it later." },
  { key: 'avatar', title: 'Profile picture', copy: 'Help teammates recognize you.' },
  { key: 'region', title: 'Where do you compete?', copy: 'Choose the region where you usually compete.', options: regions },
  { key: 'mainRole', title: "What's your main role?", copy: 'Choose the role you play best when your trio drops in.', options: roles },
  { key: 'secondaryRoles', title: 'What other roles can you play?', copy: 'Pick all that fit, or choose none.', options: [...roles, 'None'] },
  { key: 'powerRanking', title: "What's your PR?", copy: 'Enter your power ranking from 0 to 100,000+.' },
  { key: 'trackerUrl', title: 'Link your Fortnite Tracker', copy: 'Paste your public Fortnite Tracker profile link so teammates can verify your PR.' },
  { key: 'platform', title: 'What do you play on?', copy: 'Choose the platform you compete on.', options: platforms },
  { key: 'input', title: 'What input do you use?', copy: 'Tell teammates how you take your fights.', options: inputs },
  { key: 'playstyle', title: 'How would you describe your playstyle?', copy: 'Aggressive, safe, or either one works.', options: playstyles },
  { key: 'ping', title: "What's your usual ping in tournaments?", copy: 'Slide from 0 to 75+ milliseconds.' },
  { key: 'preferredLanguage', title: "What's your preferred language to speak?", copy: 'The language you want to call with teammates.', options: languages },
  { key: 'otherLanguages', title: 'What other languages can you speak?', copy: 'Pick all that fit, or choose none.', options: [...languages, OTHER_LANGUAGE, 'None'] },
  { key: 'playtime', title: 'How many hours do you play a day?', copy: 'Give us a sense of your usual time in game.' },
  { key: 'age', title: 'What year were you born?', copy: 'Scroll to select a year from 1996 to 2014.' },
] as const;
const noSkipSteps = new Set(['username', 'region', 'mainRole', 'powerRanking', 'trackerUrl', 'age']);
const icons: Record<string, ReactNode> = { IGL: <Crown />, Fragger: <Crosshair />, Support: <Handshake />, None: <CircleSlash2 />, PC: <Monitor />, PlayStation: <Gamepad2 />, Xbox: <Joystick />, 'Keyboard and mouse': <Keyboard />, Controller: <Gamepad2 />, Aggressive: <Swords />, Safe: <Shield />, "I don't mind": <Minus /> };

function answerStepValid(key: (typeof steps)[number]['key'], answers: Answers, uploadError: string) {
  switch (key) {
    case 'username':
      return !usernameError(answers.username);
    case 'avatar':
      return !uploadError;
    case 'region':
      return regions.includes(answers.region as (typeof regions)[number]);
    case 'mainRole':
      return roles.includes(answers.mainRole as Role);
    case 'powerRanking':
      return parsePowerRanking(answers.powerRanking) !== null;
    case 'trackerUrl':
      return !!fortniteTrackerUrl(answers.trackerUrl);
    case 'age':
      return answers.age !== '' && !invalidBirthYear(answers.age);
    case 'otherLanguages':
      return !answers.otherLanguages.includes(OTHER_LANGUAGE) || Boolean(answers.otherLanguage.trim());
    default:
      return true;
  }
}


function Progress({ step }: { step: number }) {
  const reduced = useReducedMotion() === true;
  return <div className="onboarding-progress" role="progressbar" aria-label="Profile setup progress" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={step + 1} aria-valuetext={`Step ${step + 1} of ${steps.length}`}>
    {steps.map((item, index) => <span className="onboarding-progress__segment" key={item.key}><motion.span animate={{ scaleX: index <= step ? 1 : 0 }} transition={{ duration: reduced ? 0 : 0.24, ease: authEase }} /></span>)}
  </div>;
}

function AnswerOption({ label, selected, multiple, onChange }: { label: string; selected: boolean; multiple: boolean; onChange: () => void }) {
  const reduced = useReducedMotion() === true;
  return <label className={`onboarding-option${selected ? ' is-selected' : ''}`} data-answer={label}>
    <input type={multiple ? 'checkbox' : 'radio'} name={multiple ? undefined : 'answer'} checked={selected} onChange={onChange} />
    <span className="onboarding-option__icon" aria-hidden="true">{icons[label] || <Globe2 />}</span>
    <span>{label}</span><span className="onboarding-option__check" aria-hidden="true">{selected && <motion.svg viewBox="0 0 20 20" width="16" height="16" fill="none" initial={reduced ? false : { opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: reduced ? 0 : 0.18, ease: authEase }}><motion.path d="M5 10.2 8.4 13.5 15 6.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" initial={reduced ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: reduced ? 0 : 0.2, ease: authEase }} /></motion.svg>}</span>
  </label>;
}

function RoleSelection({ options, selected, multiple, onChange, compact = false, scroll = false, children }: { options: readonly string[]; selected: string[]; multiple: boolean; onChange: (value: string) => void; compact?: boolean; scroll?: boolean; children?: ReactNode }) {
  return <div className={`onboarding-options${compact ? ' onboarding-options--compact' : ''}${scroll ? ' onboarding-options--scroll' : ''}`}>{options.map((option) => <motion.div key={option} variants={{ hidden: { opacity: 0, y: 5 }, show: { opacity: 1, y: 0 } }}><AnswerOption label={option} selected={selected.includes(option)} multiple={multiple} onChange={() => onChange(option)} /></motion.div>)}{children}</div>;
}


function MarkedSlider({ label, value, labels, ends, empty, onChange }: { label: string; value: string; labels: readonly string[]; ends: readonly [string, string]; empty: string; onChange: (value: string) => void }) {
  const reduced = useReducedMotion() === true;
  const index = Math.max(0, labels.indexOf(value));
  return <div className="playtime-picker">
    <div className="playtime-picker__value" aria-live="polite"><AnimatePresence mode="wait"><motion.span key={value || empty} initial={reduced ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduced ? 0 : -6 }} transition={{ duration: reduced ? 0 : .12 }}>{value || empty}</motion.span></AnimatePresence></div>
    <input aria-label={label} aria-valuetext={value || 'Not selected'} type="range" min="0" max={labels.length - 1} step="1" value={index} onChange={event => onChange(labels[Number(event.target.value)])} onPointerDown={() => { if (!value) onChange(labels[index]); }} onKeyDown={event => { if (!value && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) onChange(labels[index]); }} />
    <div className="playtime-picker__ticks" aria-hidden="true">{labels.map(item => <span key={item} />)}</div><div className="playtime-picker__ends"><span>{ends[0]}</span><span>{ends[1]}</span></div>
  </div>;
}

const YEAR_STEP = 44;

function YearWheel({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion() === true;
  const drag = useRef<{ startY: number; startTop: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };
  const [dragging, setDragging] = useState(false);
  const years = Array.from({ length: MAX_BIRTH_YEAR - MIN_BIRTH_YEAR + 1 }, (_, i) => i + MIN_BIRTH_YEAR);
  const move = (year: number) => {
    const next = Math.max(MIN_BIRTH_YEAR, Math.min(MAX_BIRTH_YEAR, year));
    onChange(String(next));
    ref.current?.scrollTo({ top: (next - MIN_BIRTH_YEAR) * YEAR_STEP, behavior: reduced ? 'instant' : 'smooth' });
  };
  useEffect(() => {
    if (value && ref.current) ref.current.scrollTop = (Number(value) - MIN_BIRTH_YEAR) * YEAR_STEP;
  }, []); // Restore the selected detent on return.
  useEffect(() => {
    const wheel = ref.current;
    if (!wheel) return;
    let gestureTimer: ReturnType<typeof setTimeout> | undefined;
    let inGesture = false;
    const onWheel = (event: WheelEvent) => {
      if (!event.deltaY) return;
      event.preventDefault();
      if (!inGesture) {
        const current = latest.current.value ? Number(latest.current.value) : Math.round(wheel.scrollTop / YEAR_STEP) + MIN_BIRTH_YEAR;
        const next = Math.max(MIN_BIRTH_YEAR, Math.min(MAX_BIRTH_YEAR, current + Math.sign(event.deltaY)));
        latest.current.onChange(String(next));
        wheel.scrollTo({ top: (next - MIN_BIRTH_YEAR) * YEAR_STEP, behavior: reduced ? 'instant' : 'smooth' });
      }
      inGesture = true;
      clearTimeout(gestureTimer);
      gestureTimer = setTimeout(() => { inGesture = false; }, 120);
    };
    wheel.addEventListener('wheel', onWheel, { passive: false });
    return () => { wheel.removeEventListener('wheel', onWheel); clearTimeout(gestureTimer); };
  }, [reduced]);
  return <div className="age-picker">
    <div className="age-wheel-wrap">
      <div className="age-wheel__highlight" aria-hidden="true" />
      <div ref={ref} className={`age-wheel${dragging ? ' is-dragging' : ''}`} role="listbox" aria-label="Birth year" aria-activedescendant={value ? `year-${value}` : undefined} tabIndex={0}
        onPointerDown={event => {
          if (event.pointerType === 'mouse' && event.button === 0) {
            suppressClick.current = false;
            drag.current = { startY: event.clientY, startTop: event.currentTarget.scrollTop, moved: false };
          }
        }}
        onPointerMove={event => {
          const current = drag.current;
          if (!current || event.pointerType !== 'mouse') return;
          if (!current.moved && Math.abs(event.clientY - current.startY) > 4) {
            current.moved = true;
            suppressClick.current = true;
            event.currentTarget.setPointerCapture(event.pointerId);
            setDragging(true);
          }
          if (current.moved) event.currentTarget.scrollTop = current.startTop + current.startY - event.clientY;
        }}
        onPointerUp={event => {
          const current = drag.current;
          drag.current = null;
          if (!current?.moved) return;
          setDragging(false);
          move(Math.round(event.currentTarget.scrollTop / YEAR_STEP) + MIN_BIRTH_YEAR);
        }}
        onPointerCancel={() => { drag.current = null; setDragging(false); }}
        onClickCapture={event => {
          if (suppressClick.current) { event.preventDefault(); event.stopPropagation(); suppressClick.current = false; }
        }}
        onKeyDown={event => {
          if (['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
            event.preventDefault();
            move(event.key === 'Home' ? MIN_BIRTH_YEAR : event.key === 'End' ? MAX_BIRTH_YEAR : (Number(value) || MIN_BIRTH_YEAR) + (event.key === 'ArrowUp' ? -1 : 1));
          }
        }}
        onScroll={event => {
          const year = Math.max(MIN_BIRTH_YEAR, Math.min(MAX_BIRTH_YEAR, Math.round(event.currentTarget.scrollTop / YEAR_STEP) + MIN_BIRTH_YEAR));
          onChange(String(year));
        }}>
        {years.map(year => <button id={`year-${year}`} role="option" aria-selected={value === String(year)} tabIndex={-1} type="button" key={year} className={value === String(year) ? 'is-selected' : ''} onClick={() => move(year)}>{year}</button>)}
      </div>
    </div>
  </div>;
}

function StepHeading({ title, id, focus }: { title: string; id: string; focus: boolean }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (focus) ref.current?.focus(); }, [focus]);
  return <h1 className="onboarding-page__title" id={id} ref={ref} tabIndex={-1}>{title}</h1>;
}

function StepTransition({ step, direction, children }: { step: number; direction: number; children: ReactNode }) {
  const reduced = useReducedMotion() === true;
  return <AnimatePresence mode="wait" initial={false} custom={direction}>
    <motion.div key={step} custom={direction} initial={reduced ? { opacity: 0 } : { opacity: 0, x: direction * 20 }} animate={{ opacity: 1, x: 0 }} exit={reduced ? { opacity: 0 } : { opacity: 0, x: direction * -20 }} transition={{ duration: reduced ? 0 : 0.2, ease: authEase }}>
      <motion.div variants={{ hidden: {}, show: { transition: { staggerChildren: reduced ? 0 : 0.025 } } }} initial={reduced ? false : 'hidden'} animate="show">{children}</motion.div>
    </motion.div>
  </AnimatePresence>;
}

export function OnboardingScreen() {
  const titleId = useId();
  const errorId = useId();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [answers, setAnswers] = useState<Answers>(initialAnswers);
  const [touched, setTouched] = useState(false);
  const usernameRef = useRef('');
  const requestId = useRef(0);
  const serverAnswersRef = useRef<Partial<Answers>>({});
  useEffect(() => {
    let active = true;
    void (async () => {
      try { await getAuth(getFirebaseWebApp()).authStateReady(); } catch { return; }
      if (!currentUser()) return;
      const { syncAccountFromServer } = await import('../../lib/account/client');
      const profile = await syncAccountFromServer();
      if (!active || !profile) return;
      setAnswers((previous) => {
        const next = { ...previous };
        const fromServer: Partial<Answers> = {};
        for (const key of Object.keys(initialAnswers) as (keyof Answers)[]) {
          const value = profile[key as keyof typeof profile];
          const existing = next[key];
          const untouched = Array.isArray(existing) ? existing.length === 0 : !existing;
          if (untouched && value !== undefined && value !== null && value !== '') {
            (next as Record<string, unknown>)[key] = value;
            (fromServer as Record<string, unknown>)[key] = value;
          }
        }
        serverAnswersRef.current = fromServer;
        usernameRef.current = next.username;
        setStep(resumeOnboardingStepIndex(steps, next));
        return next;
      });
      if (profile.avatar?.startsWith('https://')) setInitialAvatar(profile.avatar);
    })();
    return () => { active = false; };
  }, []);
  const [revealed, setRevealed] = useState(false);
  const [avatar, setAvatar] = useState<File | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string>();
  const [initialAvatar, setInitialAvatar] = useState<string>();
  const [uploadError, setUploadError] = useState('');
  const [savedToAccount, setSavedToAccount] = useState(false);
  const [trioInvite, setTrioInvite] = useState<string | null>(null);
  const [availability, setAvailability] = useState<{ name: string; state: 'checking' | 'available' | 'taken' | 'unavailable' } | null>(null);
  const [checkingSubmit, setCheckingSubmit] = useState(false);
  const [prConfirmationOpen, setPrConfirmationOpen] = useState(false);
  useEffect(() => {
    const queryInvite = new URLSearchParams(window.location.search).get('invite');
    setTrioInvite(queryInvite || readTrioInvite());
  }, []);
  useEffect(() => {
    if (!prConfirmationOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPrConfirmationOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [prConfirmationOpen]);
  async function checkUsername(name: string, signal?: AbortSignal) {
    try { await getAuth(getFirebaseWebApp()).authStateReady(); } catch { /* A device-only preview can still check availability. */ }
    const headers = currentUser() ? await accountAuthHeaders() : {};
    const response = await fetch(`/api/profile-username?username=${encodeURIComponent(name)}`, { headers, signal, cache: 'no-store' });
    if (!response.ok) throw new Error('Username availability could not be checked. Try again.');
    const result = await response.json() as { available?: boolean };
    if (typeof result.available !== 'boolean') throw new Error('Username availability could not be checked. Try again.');
    return result.available;
  }
  useEffect(() => {
    const name = answers.username;
    if (step !== 0 || usernameError(name)) { setAvailability(null); return; }
    const controller = new AbortController();
    const id = ++requestId.current;
    setAvailability({ name, state: 'checking' });
    const timer = window.setTimeout(() => {
      void checkUsername(name, controller.signal).then(available => {
        if (requestId.current === id && !controller.signal.aborted) setAvailability({ name, state: available ? 'available' : 'taken' });
      }).catch(() => {
        if (requestId.current === id && !controller.signal.aborted) setAvailability({ name, state: 'unavailable' });
      });
    }, 350);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [answers.username, step]);
  useEffect(() => {
    if (!avatar) { setAvatarUrl(undefined); return; }
    const url = URL.createObjectURL(avatar);
    setAvatarUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [avatar]);
  const reduced = useReducedMotion() === true;
  const current = steps[step];
  const valid = answerStepValid(current.key, answers, uploadError);
  const otherLanguageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (current.key !== 'otherLanguages' || !answers.otherLanguages.includes(OTHER_LANGUAGE)) return;
    const frame = window.requestAnimationFrame(() => otherLanguageRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' }));
    return () => window.cancelAnimationFrame(frame);
  }, [answers.otherLanguages, current.key, reduced]);

  function choose(value: string) {
    setAnswers((previous) => {
      if (current.key === 'mainRole') return { ...previous, mainRole: value as Role, secondaryRoles: previous.secondaryRoles.filter((role) => role !== value) };
      if (current.key === 'preferredLanguage') return { ...previous, preferredLanguage: value, otherLanguages: previous.otherLanguages.filter((language) => language !== value) };
      if (current.key === 'secondaryRoles' || current.key === 'otherLanguages') {
        const currentValues = previous[current.key];
        const next = value === 'None'
          ? (currentValues.includes('None') ? [] : ['None'])
          : currentValues.includes(value)
            ? currentValues.filter((item) => item !== value)
            : [...currentValues.filter((item) => item !== 'None'), value];
        return { ...previous, [current.key]: next, ...(current.key === 'otherLanguages' && !next.includes(OTHER_LANGUAGE) ? { otherLanguage: '' } : {}) };
      }
      return { ...previous, [current.key]: value };
    });
    setTouched(false);
  }
  async function reserveUsername(username: string) {
    const response = await fetch('/api/profile-username', { method: 'POST', headers: { ...(await accountAuthHeaders()), 'Content-Type': 'application/json' }, body: JSON.stringify({ username, ownerId: readOwnerId(), revision: 1 }) });
    const result = await response.json().catch(() => null) as { ok?: boolean; reason?: string } | null;
    if (result?.ok) return;
    if (result?.reason === 'taken') throw new Error('This username is already taken.');
    throw new Error('Username availability could not be checked. Try again.');
  }
  async function persistAnswers(next: Answers) {
    const normalizedNext = { ...next, otherLanguages: sanitizeOtherLanguages(next.otherLanguages.map(language => language === OTHER_LANGUAGE ? next.otherLanguage : language), next.preferredLanguage) };
    const user = currentUser();
    if (user) await reserveUsername(next.username);
    const picture = !avatar ? undefined : user ? await uploadAvatar(avatar) : await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(new Error('Could not read picture')); reader.readAsDataURL(avatar); });
    const prior = readProfile() || ({} as Partial<LocalProfile>);
    const trackerUrl = fortniteTrackerUrl(next.trackerUrl) || fortniteTrackerUrl(prior.trackerUrl) || '';
    // Keep existing non-empty answers when a step is left blank so re-onboarding does not wipe data.
    const stored: Record<string, unknown> = { ...prior };
    for (const [key, value] of Object.entries({ ...normalizedNext, trackerUrl, region: canonicalRegion(next.region) || next.region })) {
      if (Array.isArray(value)) stored[key] = value;
      else if (typeof value === 'string') {
        if (value.trim()) stored[key] = value;
        else {
          const existing = prior[key as keyof typeof prior];
          stored[key] = typeof existing === 'string' && existing.trim() ? existing : '';
        }
      }
    }
    if (prior.country) stored.country = prior.country;
    if (picture) stored.avatar = picture;
    if (user) {
      stored.displayName = prior.displayName || next.username;
      stored.discoverable = true;
    }
    try { localStorage.setItem(PROFILE_KEY, JSON.stringify(stored)); }
    catch { throw new Error('Could not save on this device. Try a smaller picture or free up storage.'); }
    window.dispatchEvent(new Event('profile-updated'));
    if (!user) return;
    const forCompletion = {
      username: String(stored.username || ''),
      region: canonicalRegion(String(stored.region || '')) || String(stored.region || ''),
      mainRole: String(stored.mainRole || ''),
      age: String(stored.age || ''),
      powerRanking: String(stored.powerRanking || ''),
      trackerUrl,
    };
    if (!competitiveOnboardingReady(forCompletion)) {
      throw new Error(competitiveOnboardingRequirementError(forCompletion) || 'Complete required profile fields to finish onboarding.');
    }
    await saveAccount({ ...(stored as AccountUpdate), onboardingComplete: true });
    if (trioInvite) await acceptTrioInvite(trioInvite);
    setSavedToAccount(true);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (checkingSubmit) return;
    if (!valid) { setTouched(true); return; }
    setTouched(false);
    let next = answers;
    if (current.key === 'username') {
      const name = answers.username;
      const id = ++requestId.current;
      setAvailability({ name, state: 'checking' }); setCheckingSubmit(true);
      try {
        const available = await checkUsername(name);
        if (usernameRef.current !== name || id !== requestId.current) return;
        setAvailability({ name, state: available ? 'available' : 'taken' });
        if (!available) return;
      } catch {
        if (usernameRef.current === name && id === requestId.current) setAvailability({ name, state: 'unavailable' });
        return;
      } finally { setCheckingSubmit(false); }
    }
    if (current.key === 'trackerUrl') {
      const trackerUrl = fortniteTrackerUrl(answers.trackerUrl);
      if (!trackerUrl) { setTouched(true); return; }
      next = { ...answers, trackerUrl };
      setAnswers(next);
    }
    if (current.key === 'powerRanking') {
      setPrConfirmationOpen(true);
      return;
    }
    if (step === steps.length - 1) { try { await persistAnswers(next); setRevealed(true); } catch (reason) { handleSaveError(reason); } return; }
    setDirection(1); setStep(step + 1);
  }
  function acceptPr() {
    setPrConfirmationOpen(false);
    setDirection(1);
    setStep(step + 1);
  }
  function changePr() {
    setPrConfirmationOpen(false);
    window.setTimeout(() => document.getElementById('onboarding-power-ranking')?.focus(), 0);
  }
  function cleared(previous: Answers): Answers {
    if (noSkipSteps.has(current.key) || current.key === 'avatar') return previous;
    const existing = serverAnswersRef.current[current.key as keyof Answers];
    const hasExisting = Array.isArray(existing) ? existing.length > 0 : Boolean(existing);
    // Preserve profile values that already exist for returning players; clear only blank new answers.
    if (hasExisting) return previous;
    if (current.key === 'secondaryRoles' || current.key === 'otherLanguages') return { ...previous, [current.key]: [], ...(current.key === 'otherLanguages' ? { otherLanguage: '' } : {}) };
    return { ...previous, [current.key]: '' };
  }
  async function skip() {
    setUploadError(''); setTouched(false);
    const next = cleared(answers);
    if (current.key === 'avatar') setAvatar(null);
    else setAnswers(next);
    if (step === steps.length - 1) { try { await persistAnswers(next); setRevealed(true); } catch (reason) { handleSaveError(reason); } }
    else { setDirection(1); setStep(step + 1); }
  }
  function back() { setUploadError(''); setTouched(false); setDirection(-1); setStep(step - 1); }
  function handleSaveError(reason: unknown) {
    const message = reason instanceof Error && reason.message ? reason.message : 'Could not save on this device. Try again.';
    if (message === 'This username is already taken.') { setUploadError(''); setDirection(-1); setStep(0); setAvailability({ name: answers.username, state: 'taken' }); }
    else setUploadError(message);
  }
  const options = 'options' in current ? current.options.filter((option) => current.key === 'secondaryRoles' ? option !== answers.mainRole : current.key === 'otherLanguages' ? option === 'None' || option === OTHER_LANGUAGE || option !== answers.preferredLanguage : true) : [];
  const selected = current.key === 'mainRole' ? [answers.mainRole] : current.key === 'secondaryRoles' ? answers.secondaryRoles : current.key === 'otherLanguages' ? answers.otherLanguages : current.key === 'region' ? [answers.region] : current.key === 'platform' ? [answers.platform] : current.key === 'input' ? [answers.input] : current.key === 'playstyle' ? [answers.playstyle] : current.key === 'preferredLanguage' ? [answers.preferredLanguage] : [answers.playtime];
  const trackerProblem = current.key === 'trackerUrl' ? (answers.trackerUrl.trim() ? fortniteTrackerError(answers.trackerUrl) || fortniteTrackerLinkHint : 'Paste your Fortnite Tracker profile link to continue.') : '';
  const error = uploadError || (touched && !valid ? current.key === 'username' ? usernameError(answers.username) : current.key === 'powerRanking' ? 'Enter your PR to continue.' : current.key === 'trackerUrl' ? trackerProblem : current.key === 'age' ? birthYearError : current.key === 'otherLanguages' ? 'Type the language you speak.' : 'Choose an option to continue.' : undefined);
  const availabilityState = availability?.name === answers.username ? availability.state : null;
  const usernameFeedback = answers.username && usernameError(answers.username) ? usernameError(answers.username) : availabilityState === 'checking' ? 'Checking availability…' : availabilityState === 'available' ? 'Username available.' : availabilityState === 'taken' ? 'This username is already taken.' : availabilityState === 'unavailable' ? 'Could not check availability. Try again.' : '';
  const savedOtherLanguages = sanitizeOtherLanguages(answers.otherLanguages.map(language => language === OTHER_LANGUAGE ? answers.otherLanguage : language), answers.preferredLanguage);
  const revealProfile = { username: answers.username, mainRole: answers.mainRole, secondaryRoles: answers.secondaryRoles.filter((role) => role !== 'None'), region: answers.region, country: detectCountry(), strongSuit: answers.strongSuit, powerRanking: answers.powerRanking, platform: answers.platform, input: answers.input, playstyle: answers.playstyle, ping: answers.ping, preferredLanguage: answers.preferredLanguage, otherLanguages: savedOtherLanguages, playtime: answers.playtime, avatarUrl: avatarUrl || initialAvatar };

  return <AuthPage className={`onboarding-page${revealed ? ' onboarding-page--revealed' : ''}`}>
    <AnimatePresence mode="wait">
      {!revealed ? <motion.div key="setup" className="onboarding-page__stage" exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.2 }}>
        <AuthCard titleId={titleId} art={{ src: siteAsset('/assets/containers/onboarding.png'), alt: 'Sunflower mascot checking a map next to a trail sign', background: siteAsset('/assets/containers/login-sky.jpg') }}>
          <form className="login-page__form onboarding-form" onSubmit={submit} autoComplete="off" noValidate>
            <div className="onboarding-form__top"><button className="onboarding-back" type="button" onClick={back} disabled={step === 0} aria-label="Go back to previous question"><ArrowLeft size={18} /> Back</button><span>{step + 1} / {steps.length}</span></div>
            <Progress step={step} />
            <div className={`onboarding-form__content${current.key === 'avatar' ? ' onboarding-form__content--avatar' : ''}`}><StepTransition step={step} direction={direction}>
              <motion.div variants={{ hidden: { opacity: 0, y: 5 }, show: { opacity: 1, y: 0 } }}><StepHeading title={current.title} id={titleId} focus={step > 0} /><p className="onboarding-page__copy">{current.copy}</p></motion.div>
              {current.key === 'username' ? <><Input className="login-page__field" label="Username" name="username" placeholder="Username" autoComplete="username" autoCapitalize="off" spellCheck={false} value={answers.username} maxLength={20} aria-invalid={!!error || availabilityState === 'taken' || undefined} aria-describedby={`${errorId}-username`} onChange={(event) => { usernameRef.current = event.target.value; ++requestId.current; setAvailability(null); setTouched(false); setAnswers(previous => ({ ...previous, username: event.target.value })); }} /><p id={`${errorId}-username`} className={`onboarding-username-status${availabilityState === 'taken' || availabilityState === 'unavailable' || (answers.username && usernameError(answers.username)) ? ' is-error' : availabilityState === 'available' ? ' is-available' : ''}`} role="status" aria-live="polite">{usernameFeedback}</p></> : current.key === 'avatar' ? <AvatarPicker avatarUrl={avatarUrl || initialAvatar} onConfirm={setAvatar} onError={setUploadError} /> : current.key === 'trackerUrl' ? <><Input className="login-page__field" label="Fortnite Tracker profile URL" name="Fortnite Tracker profile URL" type="url" inputMode="url" autoCapitalize="off" spellCheck={false} value={answers.trackerUrl} placeholder="https://fortnitetracker.com/fortnite/profile/epic/YourName" aria-invalid={!!error || undefined} aria-describedby={`${errorId}-tracker`} onChange={(event) => { setTouched(false); setAnswers(previous => ({ ...previous, trackerUrl: event.target.value })); }} /><p id={`${errorId}-tracker`} className="onboarding-username-status" role="status">Paste a fortnitetracker.com link that includes /profile/.</p></> : current.key === 'age' ? <YearWheel value={answers.age} onChange={(value) => setAnswers(previous => ({ ...previous, age: value }))} /> : current.key === 'powerRanking' ? <PrSlider id="onboarding-power-ranking" className="login-page__field" value={answers.powerRanking} onChange={(value) => { setTouched(false); setAnswers(previous => ({ ...previous, powerRanking: value })); }} /> : current.key === 'playtime' ? <MarkedSlider label="Daily playtime" value={answers.playtime} labels={playtimeLabels} ends={['Under 1', '12+ hours']} empty="Choose your hours" onChange={(value) => setAnswers(previous => ({ ...previous, playtime: value }))} /> : current.key === 'ping' ? <MarkedSlider label="Tournament ping" value={answers.ping} labels={pingLabels} ends={['0 ms', '75+ ms']} empty="Choose your ping" onChange={(value) => setAnswers(previous => ({ ...previous, ping: value }))} /> : <fieldset className="onboarding-fieldset" aria-describedby={error ? errorId : undefined}><legend className="sr-only">{current.title}</legend><RoleSelection options={options} selected={selected} multiple={current.key === 'secondaryRoles' || current.key === 'otherLanguages'} onChange={choose} compact={current.key === 'region' || current.key === 'preferredLanguage' || current.key === 'otherLanguages'} scroll={current.key === 'preferredLanguage' || current.key === 'otherLanguages'}>{current.key === 'otherLanguages' && answers.otherLanguages.includes(OTHER_LANGUAGE) && <AnimatePresence initial={false}><motion.div ref={otherLanguageRef} className="onboarding-other-language" initial={reduced ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={reduced ? { height: 0, opacity: 0 } : { height: 0, opacity: 0 }} transition={{ duration: reduced ? 0 : .2, ease: authEase }}><Input className="onboarding-other-language__field" label="Other language" name="otherLanguage" placeholder="Type a language" maxLength={40} value={answers.otherLanguage} aria-invalid={touched && !answers.otherLanguage.trim() || undefined} onChange={(event) => { setTouched(false); setAnswers(previous => ({ ...previous, otherLanguage: event.target.value })); }} /></motion.div></AnimatePresence>}</RoleSelection></fieldset>}
            </StepTransition></div>
            <div className="onboarding-actions">
              <div className="onboarding-actions__continue"><Button type="submit" size="large" className="onboarding-page__submit" disabled={current.key === 'username' && (checkingSubmit || availabilityState === 'checking' || availabilityState === 'taken')}>Continue</Button></div>
              {!noSkipSteps.has(current.key) && <Button type="button" size="large" variant="secondary" className="avatar-upload__skip" onClick={skip}>Skip for now</Button>}
            </div>
          </form>
        </AuthCard>
      </motion.div> : <motion.section key="reveal" className="profile-reveal" aria-labelledby="profile-reveal-title" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduced ? 0 : 0.2 }}>
        <div className="profile-reveal__scene"><motion.div className="profile-reveal__ripple" aria-hidden="true" initial={reduced ? false : { opacity: 0, scale: 0.55 }} animate={reduced ? { opacity: 0.35 } : { opacity: [0, 0.55, 0], scale: [0.55, 1, 1.3] }} transition={{ duration: 0.7, delay: 0.18 }} />
          <motion.div className="profile-reveal__card" initial={reduced ? false : { opacity: 0, y: -150, rotateX: 16, rotateZ: -9, scale: 1.45 }} animate={{ opacity: 1, y: 0, rotateX: 0, rotateZ: 0, scale: 1 }} transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 310, damping: 22, mass: 0.85 }}><PlayerProfileCard profile={revealProfile} previewAge={answers.age} /></motion.div>
        </div>
        <motion.div className="profile-reveal__footer" initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, delay: reduced ? 0 : 0.65 }}><h1 id="profile-reveal-title">Your player card is ready.</h1><p>{trioInvite && savedToAccount ? 'Your profile is saved and your trio invitation is accepted.' : savedToAccount ? 'Your profile is saved to your account.' : 'Your profile is saved on this device as a preview.'}</p><Button href={trioInvite && savedToAccount ? '/trio' : '/discover'} size="large">{trioInvite && savedToAccount ? 'Open your trio' : 'Continue to Discover'}</Button><button type="button" className="profile-reveal__edit" onClick={() => { setRevealed(false); setDirection(-1); }}>Back to your answers</button></motion.div>
      </motion.section>}
    </AnimatePresence>
    <AnimatePresence>
      {prConfirmationOpen && <motion.div className="onboarding-confirmation" role="presentation" initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={reduced ? { opacity: 0 } : { opacity: 0 }}>
        <motion.div className="onboarding-confirmation__panel" role="dialog" aria-modal="true" aria-labelledby="onboarding-confirmation-title" aria-describedby="onboarding-confirmation-copy" initial={reduced ? false : { opacity: 0, y: 12, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }} onKeyDown={(event) => {
          if (event.key !== 'Tab') return;
          const buttons = Array.from(event.currentTarget.querySelectorAll('button'));
          if (buttons.length < 2) return;
          const first = buttons[0];
          const last = buttons[buttons.length - 1];
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }}>
          <h2 id="onboarding-confirmation-title">Confirm your PR</h2>
          <div className="onboarding-confirmation__score" aria-label={`${answers.powerRanking} PR`}><strong>{answers.powerRanking}</strong><span>PR</span></div>
          <p id="onboarding-confirmation-copy">This number will appear on your player profile so teammates can compare PR accurately.</p>
          <div className="onboarding-confirmation__actions">
            <Button type="button" variant="secondary" size="large" onClick={changePr}>Edit PR</Button>
            <Button type="button" size="large" autoFocus onClick={acceptPr}>Confirm PR</Button>
          </div>
        </motion.div>
      </motion.div>}
    </AnimatePresence>
    <AuthErrorToast id={errorId} message={error} />
  </AuthPage>;
}




