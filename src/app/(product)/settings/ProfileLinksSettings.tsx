'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { AnimatedSection } from '../../../components/motion/SettingsMotion';
import { MAX_PROFILE_LINKS, MAX_PROFILE_LINK_LENGTH, profileLink, profileLinkLabel } from '../../../lib/profile/links';

export function ProfileLinksSettings({ links, onChange }: { links: string[]; onChange: (links: string[]) => void }) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const full = links.length >= MAX_PROFILE_LINKS;
  function addLink() {
    const url = profileLink(draft);
    if (!url) { setError('Enter a valid URL starting with https:// or http://.'); return; }
    if (links.includes(url)) { setError('This link has already been added.'); return; }
    onChange([...links, url]);
    setDraft('');
    setError('');
  }
  return <>
    <AnimatedSection heading><h3 id="profile-links-heading">Links</h3></AnimatedSection>
    <AnimatedSection className="settings-surface profile-links-settings">
      <p id="profile-links-help" className="settings-help">Add up to four website or social links to your profile preview.</p>
      {links.length > 0 && <ul className="profile-links-settings__list" aria-labelledby="profile-links-heading">{links.map((url, index) => <li key={`${url}-${index}`}><div><strong>{profileLinkLabel(url)}</strong><span>{url}</span></div><Button variant="icon-only" size="small" aria-label={`Remove link ${index + 1}: ${profileLinkLabel(url)}`} leadingIcon={<Trash2/>} onClick={() => onChange(links.filter((_, item) => item !== index))}/></li>)}</ul>}
      {!full ? <div className="profile-links-settings__entry"><Input label="Website URL" type="url" inputMode="url" autoCapitalize="off" spellCheck={false} maxLength={MAX_PROFILE_LINK_LENGTH} value={draft} placeholder="https://example.com" error={error || undefined} aria-describedby="profile-links-help" onChange={event => { setDraft(event.target.value); setError(''); }} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); addLink(); } }} onBlur={() => { if (draft && !profileLink(draft)) setError('Enter a valid URL starting with https:// or http://.'); }}/><Button variant="secondary" leadingIcon={<Plus/>} onClick={addLink}>Add link</Button></div> : <p className="profile-links-settings__limit">You’ve added all four links.</p>}
    </AnimatedSection>
  </>;
}
