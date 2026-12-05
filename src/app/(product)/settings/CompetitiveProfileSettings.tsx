'use client';

import { useEffect, useRef, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { AnimatedSection } from '../../../components/motion/SettingsMotion';
import { Checkbox, ToggleSwitch } from '../../../components/ui/Choice';
import { Input } from '../../../components/ui/Input';
import { Select } from '../../../components/ui/Select';
import { PrSlider } from '../../../components/profile/PrSlider';
import { cacheProfile, currentUser, saveAccount, syncAccountFromServer } from '../../../lib/account/client';
import { readProfile, type LocalProfile } from '../../../lib/profile/local-profile';
import { countries, detectCountry } from '../../../lib/profile/country';
import { fortniteTrackerError, fortniteTrackerUrl } from '../../../lib/profile/banner';
import { birthYearError, invalidBirthYear, languages, MAX_BIRTH_YEAR, MIN_BIRTH_YEAR, OTHER_LANGUAGE, pingLabels, playtimeLabels, platforms, inputs, playstyles, regions, roles, skills, powerRankingCooldownMessage, powerRankingNextAvailableAt } from '../../../lib/profile/options';
import { useReportSettingsDirty } from './settings-shell';

const empty: LocalProfile = { username: '', displayName: '', about: '', avatar: '' };

export function CompetitiveProfileSettings() {
  const [profile, setProfile] = useState<LocalProfile>(empty);
  const [saved, setSaved] = useState<LocalProfile>(empty);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [otherLanguageEnabled, setOtherLanguageEnabled] = useState(false);
  const [otherLanguageDraft, setOtherLanguageDraft] = useState('');
  const saveSeq = useRef(0);
  const reportDirty = useReportSettingsDirty();
  const dirty = JSON.stringify(profile) !== JSON.stringify(saved);

  useEffect(() => {
    const initial = readProfile() || empty;
    setProfile(initial); setSaved(initial); setLoaded(true);
    const initialOtherLanguage = initial.otherLanguages?.find(language => !languages.includes(language as typeof languages[number])) || '';
    setOtherLanguageDraft(initialOtherLanguage);
    setOtherLanguageEnabled(Boolean(initialOtherLanguage));
    if (!currentUser()) return;
    let cancelled = false;
    void syncAccountFromServer().then(account => {
      if (!cancelled && account) {
        const accountOtherLanguage = account.otherLanguages?.find(language => !languages.includes(language as typeof languages[number])) || '';
        setProfile(account); setSaved(account);
        setOtherLanguageDraft(accountOtherLanguage);
        setOtherLanguageEnabled(Boolean(accountOtherLanguage));
      }
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => { reportDirty(dirty); return () => reportDirty(false); }, [dirty, reportDirty]);

  useEffect(() => {
    if (!loaded || !dirty) return;
    const timer = window.setTimeout(() => {
      const seq = ++saveSeq.current;
      const changes = Object.fromEntries(Object.entries(profile).filter(([key, value]) => value !== saved[key as keyof LocalProfile])) as Partial<LocalProfile>;
      if (changes.trackerUrl !== undefined) {
        const tracker = fortniteTrackerUrl(changes.trackerUrl || '');
        if (changes.trackerUrl && fortniteTrackerError(changes.trackerUrl)) { setError(fortniteTrackerError(changes.trackerUrl)); return; }
        changes.trackerUrl = tracker || '';
      }
      setError('');
      void (async () => {
        try {
          const next = currentUser() ? await saveAccount(changes) : { ...profile, ...changes };
          if (seq !== saveSeq.current) return;
          if (!currentUser()) cacheProfile(next);
          setProfile(next); setSaved(next);
        } catch (reason) { if (seq === saveSeq.current) setError(reason instanceof Error ? reason.message : 'Could not save your competitive profile.'); }
      })();
    }, 700);
    return () => window.clearTimeout(timer);
  }, [dirty, loaded, profile, saved]);

  function update(changes: Partial<LocalProfile>) { setProfile(current => ({ ...current, ...changes })); }
  const secondary = profile.secondaryRoles || [];
  const spoken = (profile.otherLanguages || []).filter(language => language !== 'None' && language !== profile.preferredLanguage);
  const builtInSpoken = spoken.filter(language => languages.includes(language as typeof languages[number]));
  const customLanguage = spoken.find(language => !languages.includes(language as typeof languages[number])) || otherLanguageDraft.trim();
  const withCustomLanguage = (nextBuiltInLanguages: string[]) => customLanguage ? [...nextBuiltInLanguages, customLanguage] : nextBuiltInLanguages;
  const ageError = profile.age && invalidBirthYear(profile.age) ? birthYearError : undefined;
  const prNextAvailableAt = powerRankingNextAvailableAt(profile.powerRankingUpdatedAt);
  const prLocked = prNextAvailableAt !== null;
  const country = profile.country || detectCountry();

  return <div className="competitive-profile-settings">
    <AnimatedSection heading><div className="settings-intro"><div><h2>Competitive profile</h2><p>Keep the details teammates use to find and play with you.</p></div><span className="settings-auto-save" role="status">Changes save automatically</span></div></AnimatedSection>
    <AnimatedSection heading><h3>Competitive details</h3></AnimatedSection>
    <AnimatedSection className="settings-surface settings-fields competitive-fields">
      <div><Select label="Country" value={country} onValueChange={value => update({ country: value })}><option value="">Not selected</option>{countries.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}</Select><p className="settings-help">Shown as a flag on your profile.</p></div>
      <div className="settings-pr-field"><PrSlider id="settings-pr-input" value={profile.powerRanking || ''} disabled={prLocked} aria-describedby="settings-pr-help" onChange={value => update({ powerRanking: value })} /><p id="settings-pr-help" className="settings-help" role="status" aria-live="polite">{prLocked && prNextAvailableAt ? powerRankingCooldownMessage(prNextAvailableAt) : 'You can update your PR once every 14 days.'}</p></div>
      <div><Input label="Fortnite Tracker profile URL" type="url" inputMode="url" autoCapitalize="off" spellCheck={false} value={profile.trackerUrl || ''} placeholder="https://fortnitetracker.com/fortnite/profile/epic/YourName" error={error && profile.trackerUrl ? error : undefined} onChange={event => update({ trackerUrl: event.target.value })} /><p className="settings-help">Paste your public profile link so teammates can verify your PR.</p></div>
      <div className="settings-field-grid"><Select label="Competitive region" value={profile.region || ''} onValueChange={value => update({ region: value })}><option value="">Not selected</option>{regions.map(value => <option key={value}>{value}</option>)}</Select><Select label="Main role" value={profile.mainRole || ''} onValueChange={value => update({ mainRole: value, secondaryRoles: secondary.filter(role => role !== value && role !== 'None') })}><option value="">Not selected</option>{roles.map(value => <option key={value}>{value}</option>)}</Select></div>
      <fieldset className="competitive-roles"><legend>Secondary roles</legend><p className="settings-help">Choose any other roles you play.</p><div>{roles.map(role => <Checkbox key={role} label={role} checked={secondary.includes(role)} disabled={profile.mainRole === role} onChange={event => update({ secondaryRoles: event.target.checked ? [...secondary.filter(value => value !== 'None'), role] : secondary.filter(value => value !== role && value !== 'None') })} />)}</div></fieldset>
      <div className="settings-field-grid"><Select label="Strongest skill" value={profile.strongSuit || ''} onValueChange={value => update({ strongSuit: value })}><option value="">Not selected</option>{skills.map(value => <option key={value}>{value}</option>)}</Select><Select label="Daily playtime" value={profile.playtime || ''} onValueChange={value => update({ playtime: value })}><option value="">Not selected</option>{playtimeLabels.map(value => <option key={value}>{value}</option>)}</Select></div>
      <div className="settings-field-grid"><Select label="Platform" value={profile.platform || ''} onValueChange={value => update({ platform: value })}><option value="">Not selected</option>{platforms.map(value => <option key={value}>{value}</option>)}</Select><Select label="Input" value={profile.input || ''} onValueChange={value => update({ input: value })}><option value="">Not selected</option>{inputs.map(value => <option key={value}>{value}</option>)}</Select></div>
      <div className="settings-field-grid"><Select label="Playstyle" value={profile.playstyle || ''} onValueChange={value => update({ playstyle: value })}><option value="">Not selected</option>{playstyles.map(value => <option key={value}>{value}</option>)}</Select><Select label="Tournament ping" value={profile.ping || ''} onValueChange={value => update({ ping: value })}><option value="">Not selected</option>{pingLabels.map(value => <option key={value}>{value}</option>)}</Select></div>
      <div><Select label="Preferred language" value={profile.preferredLanguage || ''} onValueChange={value => update({ preferredLanguage: value, otherLanguages: spoken.filter(language => language !== value) })}><option value="">Not selected</option>{languages.map(value => <option key={value}>{value}</option>)}</Select><p className="settings-help">The language you want to speak with teammates.</p></div>
      <fieldset className="competitive-roles"><legend>Other languages</legend><p className="settings-help">Languages you can also speak.</p><div className="competitive-languages"><div className="competitive-languages__options">{languages.filter(language => language !== profile.preferredLanguage).map(language => <Checkbox key={language} label={language} checked={builtInSpoken.includes(language)} onChange={event => update({ otherLanguages: event.target.checked ? withCustomLanguage([...builtInSpoken, language]) : withCustomLanguage(builtInSpoken.filter(value => value !== language)) })} />)}<Checkbox label={OTHER_LANGUAGE} checked={otherLanguageEnabled} onChange={event => { const enabled = event.target.checked; setOtherLanguageEnabled(enabled); if (!enabled) { setOtherLanguageDraft(''); update({ otherLanguages: builtInSpoken, otherLanguage: '' }); } }} /></div>{otherLanguageEnabled && <div className="competitive-languages__custom"><Input label="Other language" placeholder="e.g. Swedish" maxLength={40} value={otherLanguageDraft} onChange={event => { const value = event.target.value; setOtherLanguageDraft(value); update({ otherLanguages: value.trim() ? [...builtInSpoken, value.trim()] : builtInSpoken, otherLanguage: value }); }} /><p className="settings-help">Add the language you speak with teammates.</p></div>}</div></fieldset>
      <div><Select label="Birth year" value={profile.age || ''} error={ageError} aria-describedby="age-help" onValueChange={value => update({ age: value })}><option value="">Not selected</option>{Array.from({ length: MAX_BIRTH_YEAR - MIN_BIRTH_YEAR + 1 }, (_, index) => String(MAX_BIRTH_YEAR - index)).map(year => <option key={year} value={year}>{year}</option>)}</Select><p id="age-help" className="settings-help">Shown only in your private profile preview.</p></div>
    </AnimatedSection>
    <AnimatedSection heading><h3>Teammate availability</h3></AnimatedSection>
    <AnimatedSection className="settings-surface privacy-safety__choice"><div><strong>Looking for teammates</strong><p>Show players that you’re open to joining a team or trio.</p></div><ToggleSwitch label="Looking for teammates" checked={profile.lookingForTrio === true} onChange={event => update({ lookingForTrio: event.currentTarget.checked })} /></AnimatedSection>
    {error && !profile.trackerUrl && <p className="settings-error" role="alert">{error}</p>}
  </div>;
}
