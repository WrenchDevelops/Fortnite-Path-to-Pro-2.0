'use client';

import { ArrowRight, Check, Eye, EyeOff } from 'lucide-react';
import type { FormEvent, ReactNode } from 'react';
import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { siteAsset } from '../../lib/site-assets';
import { Button } from '../../components/ui/Button';
import { Input, PasswordInput } from '../../components/ui/Input';
import { AuthCard, AuthErrorToast, AuthForm, AuthItem, AuthPage, AuthPress, AuthTap } from '../../components/auth/AuthStage';
import { authMessage, createAccount, finishSocialSignIn, onboardingDestination, readLastOAuthProvider, rememberTrioInvite, sendPasswordReset, signInWithEmail, signInWithProvider, type ExternalProviderId, type ProviderId } from '../../lib/account/client';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { getFirebaseWebApp } from '../../lib/firebase-client';
import { DiscordMark, GoogleMark, TwitchMark, XMark } from './ProviderMarks';

const providers = [
  { id: 'google', name: 'Google', Mark: GoogleMark },
  { id: 'discord', name: 'Discord', Mark: DiscordMark },
  { id: 'twitch', name: 'Twitch', Mark: TwitchMark },
  { id: 'x', name: 'Twitter', Mark: XMark },
] as const;

type Mode = 'login' | 'create';
type Phase = 'idle' | 'loading' | 'success';
type FieldName = 'email' | 'password' | 'confirm';

function fieldError(email: string, password: string, confirm: string, mode: Mode): { field: FieldName; message: string } | null {
  if (!email.trim()) return { field: 'email', message: 'You must fill in your email address.' };
  if (!email.includes('@')) return { field: 'email', message: 'Enter a valid email address.' };
  if (!password) return { field: 'password', message: 'You must fill in your password.' };
  if (password.length < 8) return { field: 'password', message: 'Use at least eight characters.' };
  if (mode === 'create' && password !== confirm) return { field: 'confirm', message: 'Passwords need to match.' };
  return null;
}

export function LoginScreen({ initialMode = 'login', initialInvite, embedded = false }: { initialMode?: Mode; initialInvite?: string; embedded?: boolean }) {
  const title = useId();
  const router = useRouter();
  const phaseRef = useRef<Phase>('idle');
  const [mode, setMode] = useState<Mode>(initialMode);
  const [phase, setPhase] = useState<Phase>('idle');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<{ field: FieldName | null; message: string } | null>(null);
  const [status, setStatus] = useState('');
  const [lastUsedProvider, setLastUsedProvider] = useState<ProviderId | null>(null);

  useEffect(() => { rememberTrioInvite(initialInvite); }, [initialInvite]);

  useEffect(() => { setLastUsedProvider(readLastOAuthProvider()); }, []);

  function setPhaseNow(next: Phase) {
    phaseRef.current = next;
    setPhase(next);
  }

  useEffect(() => {
    if (embedded) return;
    const url = new URL(window.location.href);
    const result = url.searchParams.get('social');
    if (!result) return;
    const socialProvider = url.searchParams.get('provider');
    url.searchParams.delete('social');
    url.searchParams.delete('provider');
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    if (result === 'error') { setError({field:null, message:'Could not sign in with that provider. Please try again.'}); return; }
    if (result !== 'complete') return;
    phaseRef.current = 'loading'; setPhase('loading');
    const validSocialProviders: ExternalProviderId[] = ['discord', 'twitch', 'epic', 'x'];
    if (!validSocialProviders.includes(socialProvider as ExternalProviderId)) {
      phaseRef.current = 'idle'; setPhase('idle'); setError({field:null, message:'Could not identify the sign-in provider. Please try again.'}); return;
    }
    void finishSocialSignIn(socialProvider as ExternalProviderId).then(() => { setLastUsedProvider(socialProvider as ProviderId); return onboardingDestination(); }).then(destination => { phaseRef.current = 'success'; setPhase('success'); router.replace(destination); }).catch(reason => { phaseRef.current = 'idle'; setPhase('idle'); setError({field:null, message:authMessage(reason)}); });
  }, [embedded, router]);

  useEffect(() => {
    if (embedded) return;
    try {
      return onAuthStateChanged(getAuth(getFirebaseWebApp()), (user) => {
        if (!user || phaseRef.current !== 'idle') return;
        phaseRef.current = 'loading'; setPhase('loading');
        void onboardingDestination().then(destination => router.replace(destination)).catch(reason => { phaseRef.current = 'idle'; setPhase('idle'); setError({field:null, message:authMessage(reason)}); });
      });
    } catch { /* Sign-in stays on this page when Firebase is not configured. */ }
  }, [embedded, initialMode, router]);

  function clearError() {
    setError(null);
    setStatus('');
  }

  function switchMode(next: Mode) {
    setMode(next);
    setPassword('');
    setConfirm('');
    clearError();
  }

  async function go(destination: string) {
    setPhaseNow('success');
    window.setTimeout(() => router.push(destination), 450);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (phase !== 'idle') return;
    const problem = fieldError(email, password, confirm, mode);
    if (problem) {
      setError(problem);
      setStatus('');
      return;
    }
    setError(null);
    setStatus('');
    setPhaseNow('loading');
    try {
      if (mode === 'create') {
        await createAccount(email, password);
        await go(await onboardingDestination());
      } else {
        await signInWithEmail(email, password);
        await go(await onboardingDestination());
      }
    } catch (reason) {
      setPhaseNow('idle');
      const message = authMessage(reason);
      if (message) setError({ field: null, message });
    }
  }

  async function provider(id: ProviderId) {
    if (phase !== 'idle') return;
    setError(null);
    setStatus('');
    setPhaseNow('loading');
    try {
      await signInWithProvider(id);
      setLastUsedProvider(id);
      await go(await onboardingDestination());
    } catch (reason) {
      setPhaseNow('idle');
      const message = authMessage(reason);
      if (message) setError({ field: null, message });
    }
  }

  async function resetPassword(event: FormEvent<HTMLAnchorElement>) {
    event.preventDefault();
    const problem = fieldError(email, 'placeholder-password', '', 'login');
    if (problem?.field === 'email') {
      setError(problem);
      setStatus('');
      return;
    }
    setError(null);
    try {
      await sendPasswordReset(email);
      setStatus('Password reset email sent.');
    } catch (reason) {
      const message = authMessage(reason);
      if (message) setError({ field: 'email', message });
    }
  }

  const creating = mode === 'create';

  return (
    <AuthPage embedded={embedded}>
      <AuthCard
        titleId={title}
        art={{
          src: siteAsset('/assets/containers/login.png'),
          video: 'https://assets.fortnitepathtopro.com/fp2p2.0/sunflower-animation-butterfly-restored.webm',
          alt: 'Path to Pro sunflower mascot on a floating island',
          background: siteAsset('/assets/containers/login-sky.jpg'),
        }}
      >
        <AuthForm onSubmit={submit} onChange={clearError} noValidate autoComplete="off">
          <AuthItem>
            <h1 className="type-page" id={title}>{creating ? 'Create account' : 'Login'}</h1>
          </AuthItem>
          <AuthItem>
            <div className="login-page__providers" role="group" aria-label="Continue with a provider">
              {providers.map(({ id, name, Mark }) => (
                <ProviderButton key={id} id={id} name={name} Mark={Mark} disabled={phase !== 'idle'} lastUsed={lastUsedProvider === id} onSelect={() => void provider(id)} />
              ))}
            </div>
          </AuthItem>
          <hr className="login-page__divider" />
          <AuthItem>
            <div className="login-page__fields">
              <Input
                className="login-page__field"
                label="Email Address"
                type="email"
                name="email"
                placeholder="Email Address"
                autoComplete="email"
                value={email}
                aria-invalid={error?.field === 'email' || undefined}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
              <PasswordInput
                className="login-page__field"
                label="Password"
                name="password"
                placeholder="Password"
                autoComplete={creating ? 'new-password' : 'current-password'}
                value={password}
                maskedIcon={<EyeOff />}
                revealedIcon={<Eye />}
                aria-invalid={error?.field === 'password' || undefined}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              {creating ? <PasswordInput
                className="login-page__field"
                label="Confirm password"
                name="confirm"
                placeholder="Confirm password"
                autoComplete="new-password"
                value={confirm}
                maskedIcon={<EyeOff />}
                revealedIcon={<Eye />}
                aria-invalid={error?.field === 'confirm' || undefined}
                onChange={(event) => setConfirm(event.target.value)}
                required
              /> : null}
            </div>
            {creating ? null : <p className="login-page__forgot">
              <a className="type-link login-page__link" href="#password-reset" onClick={resetPassword}>Forgot Password?</a>
            </p>}
          </AuthItem>
          <AuthPress>
            <Button
              type="submit"
              size="large"
              className="login-page__submit"
              loading={phase === 'loading'}
              data-success={phase === 'success' || undefined}
              trailingIcon={phase === 'success' ? <Check /> : <ArrowRight />}
            >
              {creating ? 'Create account' : 'Login'}
            </Button>
          </AuthPress>
          <AuthItem>
            <p className="login-page__signup">
              {creating ? 'Already have an account? ' : 'Don\'t have an account? '}
              <button className="type-link login-page__link" type="button" onClick={() => switchMode(creating ? 'login' : 'create')}>
                {creating ? 'Log in' : 'Create one'}
              </button>
            </p>
          </AuthItem>
          <p className="login-page__status type-caption" role="status">
            {phase === 'success' ? (creating ? 'Account created.' : 'Signed in.') : status}
          </p>
        </AuthForm>
      </AuthCard>
      <AuthErrorToast message={error?.message} />
    </AuthPage>
  );
}

function ProviderButton({
  id, name, Mark, disabled, lastUsed, onSelect,
}: {
  id: ProviderId;
  name: string;
  Mark: () => ReactNode;
  disabled: boolean;
  lastUsed: boolean;
  onSelect: () => void;
}) {
  return (
    <AuthTap
      className="login-page__provider"
      data-provider={id}
      disabled={disabled}
      aria-label={`Continue with ${name}${lastUsed ? ', last used' : ''}`}
      onClick={onSelect}
    >
      <Mark />
      {lastUsed ? <span className="login-page__last-used">Last used</span> : null}
    </AuthTap>
  );
}
