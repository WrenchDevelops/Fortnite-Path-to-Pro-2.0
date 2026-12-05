'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronRight, KeyRound, Laptop, LockKeyhole, Mail, ShieldCheck, Smartphone, Trash2 } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { AnimatedSection, StaggeredContent } from '../../../components/motion/SettingsMotion';
import { useAccountSession } from '../../../lib/account/use-account';
import { sendPasswordReset, signOutAccount } from '../../../lib/account/client';
import { useRouter } from 'next/navigation';

export function SecuritySettings() {
  const { user, ready } = useAccountSession();
  const router = useRouter();
  const [passwordStatus, setPasswordStatus] = useState('');
  const [sessionStatus, setSessionStatus] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteStatus, setDeleteStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const email = user?.email || 'No email address available';

  useEffect(() => {
    if (!deleteOpen) return;
    dialogRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDeleteOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [deleteOpen]);

  async function resetPassword() {
    if (!user?.email || busy) return;
    setBusy(true);
    setPasswordStatus('');
    try {
      await sendPasswordReset(user.email);
      setPasswordStatus(`Password reset instructions sent to ${user.email}.`);
    } catch {
      setPasswordStatus('Could not send a reset email. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  async function signOutEverywhere() {
    if (busy) return;
    setBusy(true);
    setSessionStatus('');
    try {
      await signOutAccount();
      router.replace('/login');
    } catch {
      setSessionStatus('Could not sign out. Check your connection and try again.');
      setBusy(false);
    }
  }

  function requestDeletion() {
    setDeleteOpen(false);
    setDeleteStatus('Account deletion requests are not available in this build yet. Contact support to continue.');
  }

  return (
    <StaggeredContent className="security-settings">
      <div className="settings-intro">
        <AnimatedSection heading>
          <h2>Security</h2>
          <p>Protect your account and control where you’re signed in.</p>
        </AnimatedSection>
      </div>

      <AnimatedSection className="security-settings__section">
        <div className="security-settings__section-heading">
          <div>
            <h3>Email address</h3>
            <p>Your email is used for sign-in and account recovery.</p>
          </div>
          <Mail aria-hidden="true" />
        </div>
        <div className="security-settings__row security-settings__email-row">
          <span className="security-settings__icon" aria-hidden="true"><Mail size={20} /></span>
          <div className="security-settings__copy">
            <strong>{ready ? email : 'Loading email address…'}</strong>
            <span>{user?.emailVerified ? 'Verified email address' : 'Verify your email to keep your account secure.'}</span>
          </div>
          <span className={`security-settings__status${user?.emailVerified ? ' is-success' : ''}`}>
            {user?.emailVerified ? <><Check size={14} aria-hidden="true" /> Verified</> : 'Unverified'}
          </span>
        </div>
      </AnimatedSection>

      <AnimatedSection className="security-settings__section">
        <div className="security-settings__section-heading">
          <div>
            <h3>Password management</h3>
            <p>Send a secure link to your email to choose a new password.</p>
          </div>
          <KeyRound aria-hidden="true" />
        </div>
        <div className="security-settings__action-row">
          <div className="security-settings__copy"><strong>Reset your password</strong><span>We’ll send instructions to your account email.</span></div>
          <Button variant="secondary" trailingIcon={<ChevronRight />} loading={busy} onClick={() => void resetPassword()}>Send reset link</Button>
        </div>
        {passwordStatus && <p className="security-settings__feedback" role="status">{passwordStatus}</p>}
      </AnimatedSection>

      <AnimatedSection className="security-settings__section">
        <div className="security-settings__section-heading">
          <div>
            <h3>Two-factor authentication</h3>
            <p>Add another layer of protection when you sign in.</p>
          </div>
          <ShieldCheck aria-hidden="true" />
        </div>
        <div className="security-settings__action-row">
          <div className="security-settings__copy"><strong>Authenticator app</strong><span>Two-factor authentication is not enabled for this account.</span></div>
          <Button variant="secondary" aria-disabled="true" disabled>Coming soon</Button>
        </div>
      </AnimatedSection>

      <AnimatedSection className="security-settings__section">
        <div className="security-settings__section-heading">
          <div>
            <h3>Active sessions and devices</h3>
            <p>Review devices that have recently accessed your account.</p>
          </div>
          <Laptop aria-hidden="true" />
        </div>
        <div className="security-settings__device-list">
          <div className="security-settings__device">
            <span className="security-settings__icon" aria-hidden="true"><Laptop size={20} /></span>
            <div className="security-settings__copy"><strong>Current device</strong><span>This browser · Active now</span></div>
            <span className="security-settings__status is-success"><span className="security-settings__dot" aria-hidden="true" /> Current</span>
          </div>
          <div className="security-settings__device security-settings__device--muted">
            <span className="security-settings__icon" aria-hidden="true"><Smartphone size={20} /></span>
            <div className="security-settings__copy"><strong>Other sessions</strong><span>Session details will appear here as you sign in on more devices.</span></div>
          </div>
        </div>
        <div className="security-settings__action-row security-settings__action-row--borderless">
          <div className="security-settings__copy"><strong>Sign out of this device</strong><span>End this browser session and return to the sign-in screen.</span></div>
          <Button variant="outline" onClick={() => void signOutEverywhere()}>Sign out</Button>
        </div>
        {sessionStatus && <p className="security-settings__feedback security-settings__feedback--error" role="alert">{sessionStatus}</p>}
      </AnimatedSection>

      <AnimatedSection className="security-settings__section security-settings__section--danger">
        <div className="security-settings__section-heading">
          <div><h3>Delete account</h3><p>Permanently remove your account, profile, and associated data.</p></div>
          <Trash2 aria-hidden="true" />
        </div>
        <div className="security-settings__action-row">
          <div className="security-settings__copy"><strong>This action cannot be undone.</strong><span>Make sure you have exported anything you want to keep before continuing.</span></div>
          <Button variant="destructive" onClick={() => setDeleteOpen(true)}>Delete account</Button>
        </div>
        {deleteStatus && <p className="security-settings__feedback" role="status">{deleteStatus}</p>}
      </AnimatedSection>

      {deleteOpen && <div className="security-settings__dialog-backdrop" role="presentation" onMouseDown={() => setDeleteOpen(false)}>
        <div ref={dialogRef} className="security-settings__dialog" role="dialog" aria-modal="true" aria-labelledby="delete-account-title" aria-describedby="delete-account-description" tabIndex={-1} onMouseDown={(event) => event.stopPropagation()}>
          <h3 id="delete-account-title">Delete your account?</h3>
          <p id="delete-account-description">This will permanently remove your Path to Pro account. This action cannot be undone.</p>
          <div className="security-settings__dialog-actions"><Button variant="ghost" onClick={() => setDeleteOpen(false)}>Cancel</Button><Button variant="destructive" onClick={requestDeletion}>Continue</Button></div>
        </div>
      </div>}
    </StaggeredContent>
  );
}
