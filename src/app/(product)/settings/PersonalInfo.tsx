'use client';
import { useEffect, useState } from 'react';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { getFirebaseWebApp } from '../../../lib/firebase-client';
import { Input } from '../../../components/ui/Input';
import { Textarea } from '../../../components/ui/Textarea';
import { AnimatedSection, SkeletonCrossfade, useDeferredPending } from '../../../components/motion/SettingsMotion';
import { usernameError, type LocalProfile } from '../../../lib/profile/local-profile';

type Props = { profile: LocalProfile; usernameStatus?: string; update: (changes: Partial<LocalProfile>) => void };
export function PersonalInfo({profile, usernameStatus, update}: Props) {
 const [email, setEmail] = useState<string | null | undefined>(undefined);
 useEffect(() => { try { return onAuthStateChanged(getAuth(getFirebaseWebApp()), user => setEmail(user?.email || null), () => setEmail(null)); } catch { setEmail(null); } }, []);
 const emailPending = email === undefined;
 const showEmailSkeleton = useDeferredPending(emailPending);
 return <>
  <AnimatedSection heading><h3>Personal info</h3></AnimatedSection>
  <AnimatedSection className="settings-surface settings-fields personal-info">
   {email === null || (emailPending && !showEmailSkeleton) ? null : <SkeletonCrossfade loading={emailPending} skeleton={<div className="settings-skeleton" aria-hidden="true"><span /><span /></div>}>{email ? <div><Input label="Email address" value={email} readOnly aria-describedby="email-help"/><p id="email-help" className="settings-help">Your sign-in email is managed by your account.</p></div> : null}</SkeletonCrossfade>}
   <div className="settings-field-grid">
    <div><Input label="Display name" value={profile.displayName || ''} maxLength={40} aria-describedby="display-name-help" onChange={e => update({displayName:e.target.value})}/><p id="display-name-help" className="settings-help">This is how your name appears on your profile.</p></div>
    <div><Input className="personal-info__username" label="Username" value={profile.username} icon={<span className="personal-info__prefix"><span>fortnitepathtopro.com/</span>@</span>} autoCapitalize="off" spellCheck={false} maxLength={20} error={(profile.username ? usernameError(profile.username) : '') || usernameStatus || undefined} aria-describedby="username-help" onChange={e => update({username:e.target.value})}/><p id="username-help" className="settings-help">Changing your username changes your profile URL. It is saved when nobody else is using it.</p></div>
   </div>
   <div><Textarea label="About me" rows={6} maxLength={500} placeholder="Tell us about you" value={profile.about || ''} aria-describedby="about-help" onChange={e => update({about:e.target.value})}/><p id="about-help" className="settings-help">Shown on your profile preview.</p></div>
  </AnimatedSection>
 </>;
}


