'use client';
import { useEffect, useState } from 'react';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { getFirebaseWebApp } from '../../../lib/firebase-client';
import { Input } from '../../../components/ui/Input';
import { Textarea } from '../../../components/ui/Textarea';
import { Select } from '../../../components/ui/Select';
import { Checkbox } from '../../../components/ui/Choice';
import { PrSlider } from '../../../components/profile/PrSlider';
import { AnimatedSection, SkeletonCrossfade, useDeferredPending } from '../../../components/motion/SettingsMotion';
import { usernameError, type LocalProfile } from '../../../lib/profile/local-profile';
import { countries, detectCountry } from '../../../lib/profile/country';
import { roles, regions, skills, platforms, inputs, playstyles, languages, pingLabels, playtimeLabels, MIN_BIRTH_YEAR, MAX_BIRTH_YEAR, birthYearError, invalidBirthYear, powerRankingCooldownMessage, powerRankingNextAvailableAt } from '../../../lib/profile/options';

type Props = { profile: LocalProfile; usernameStatus?: string; update: (changes: Partial<LocalProfile>) => void };
export function PersonalInfo({profile, usernameStatus, update}: Props) {
 const [email, setEmail] = useState<string | null | undefined>(undefined);
 useEffect(() => { try { return onAuthStateChanged(getAuth(getFirebaseWebApp()), user => setEmail(user?.email || null), () => setEmail(null)); } catch { setEmail(null); } }, []);
 const [detectedCountry, setDetectedCountry] = useState('');
 useEffect(() => { setDetectedCountry(detectCountry()); }, []);
 const secondary = profile.secondaryRoles || [];
 const spoken = (profile.otherLanguages || []).filter(language => language !== 'None' && language !== profile.preferredLanguage);
 const ageError = profile.age && invalidBirthYear(profile.age) ? birthYearError : undefined;
 const emailPending = email === undefined;
 const showEmailSkeleton = useDeferredPending(emailPending);
 const prNextAvailableAt = powerRankingNextAvailableAt(profile.powerRankingUpdatedAt);
 const prLocked = prNextAvailableAt !== null;
 const prHelp = prLocked && prNextAvailableAt
  ? powerRankingCooldownMessage(prNextAvailableAt)
  : 'You can update your PR once every 14 days.';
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
  <AnimatedSection heading><h3>Competitive details</h3></AnimatedSection>
  <AnimatedSection className="settings-surface settings-fields competitive-fields">
   <div><Select label="Country" value={profile.country || detectedCountry} onValueChange={value => update({country:value})}><option value="">Not selected</option>{countries.map(country => <option key={country.code} value={country.code}>{country.name}</option>)}</Select><p className="settings-help">Shown as a flag on the bottom-right of your profile picture.</p></div>
   <div className="settings-pr-field">
    <PrSlider id="settings-pr-input" value={profile.powerRanking || ''} disabled={prLocked} aria-describedby="settings-pr-help" onChange={value => update({powerRanking:value})} />
    <p id="settings-pr-help" className="settings-help" role="status" aria-live="polite">{prHelp}</p>
   </div>
   <div className="settings-field-grid"><Select label="Competitive region" value={profile.region || ''} onValueChange={value => update({region:value})}><option value="">Not selected</option>{regions.map(value => <option key={value}>{value}</option>)}</Select><Select label="Main role" value={profile.mainRole || ''} onValueChange={value => update({mainRole:value, secondaryRoles:secondary.filter(role => role !== value && role !== 'None')})}><option value="">Not selected</option>{roles.map(value => <option key={value}>{value}</option>)}</Select></div>
   <fieldset className="competitive-roles"><legend>Secondary roles</legend><p className="settings-help">Choose any other roles you play.</p><div>{roles.map(role => <Checkbox key={role} label={role} checked={secondary.includes(role)} disabled={profile.mainRole === role} onChange={e => update({secondaryRoles:e.target.checked ? [...secondary.filter(value => value !== 'None'),role] : secondary.filter(value => value !== role && value !== 'None')})}/>)}</div></fieldset>
   <div className="settings-field-grid"><Select label="Strongest skill" value={profile.strongSuit || ''} onValueChange={value => update({strongSuit:value})}><option value="">Not selected</option>{skills.map(value => <option key={value}>{value}</option>)}</Select><Select label="Daily playtime" value={profile.playtime || ''} onValueChange={value => update({playtime:value})}><option value="">Not selected</option>{playtimeLabels.map(value => <option key={value}>{value}</option>)}</Select></div>
   <div className="settings-field-grid"><Select label="Platform" value={profile.platform || ''} onValueChange={value => update({platform:value})}><option value="">Not selected</option>{platforms.map(value => <option key={value}>{value}</option>)}</Select><Select label="Input" value={profile.input || ''} onValueChange={value => update({input:value})}><option value="">Not selected</option>{inputs.map(value => <option key={value}>{value}</option>)}</Select></div>
   <div className="settings-field-grid"><Select label="Playstyle" value={profile.playstyle || ''} onValueChange={value => update({playstyle:value})}><option value="">Not selected</option>{playstyles.map(value => <option key={value}>{value}</option>)}</Select><Select label="Tournament ping" value={profile.ping || ''} onValueChange={value => update({ping:value})}><option value="">Not selected</option>{pingLabels.map(value => <option key={value}>{value}</option>)}</Select></div>
   <div><Select label="Preferred language" value={profile.preferredLanguage || ''} onValueChange={value => update({preferredLanguage:value, otherLanguages:spoken.filter(language => language !== value)})}><option value="">Not selected</option>{languages.map(value => <option key={value}>{value}</option>)}</Select><p className="settings-help">The language you want to speak with teammates.</p></div>
   <fieldset className="competitive-roles"><legend>Other languages</legend><p className="settings-help">Languages you can also speak.</p><div>{languages.filter(language => language !== profile.preferredLanguage).map(language => <Checkbox key={language} label={language} checked={spoken.includes(language)} onChange={e => update({otherLanguages:e.target.checked ? [...spoken, language] : spoken.filter(value => value !== language)})}/>)}</div></fieldset>
   <div><Select label="Birth year" value={profile.age || ''} error={ageError} aria-describedby="age-help" onValueChange={value => update({age:value})}><option value="">Not selected</option>{Array.from({length: MAX_BIRTH_YEAR - MIN_BIRTH_YEAR + 1}, (_, index) => String(MAX_BIRTH_YEAR - index)).map(year => <option key={year} value={year}>{year}</option>)}</Select><p id="age-help" className="settings-help">Shown only in your private profile preview on this device.</p></div>
  </AnimatedSection>
 </>;
}


