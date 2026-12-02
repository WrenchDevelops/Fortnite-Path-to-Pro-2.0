'use client';
import { useEffect, useState } from 'react';
import { ArrowLeft, BadgeCheck, BarChart3, EyeOff, Globe, Layers, Medal, Pencil, Trophy, UserRound } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { PremiumBadge } from '../../../components/premium/PremiumBadge';
import { ShareProfile } from '../../../components/sharing/ShareProfile';
import { RequestChat } from '../../../components/inbox/RequestChat';
import { ProfileDetails } from '../../../components/profile/ProfileDetails';
import { CountryFlag } from '../../../components/profile/CountryFlag';
import { detectCountry } from '../../../lib/profile/country';
import { canonicalRegion } from '../../../lib/profile/options';
import { readProfile, type LocalProfile, usernameError } from '../../../lib/profile/local-profile';
import { fortniteTrackerUrl, profileBannerSrc } from '../../../lib/profile/banner';
import { MAX_PROFILE_LINKS, profileLink, profileLinkLabel } from '../../../lib/profile/links';

function formatPrUpdatedAt(iso: string) {
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return '';
  return new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(parsed));
}

export function ProfileScreen({ handle, initialProfile, publicView = false }: { handle: string; initialProfile?: LocalProfile; publicView?: boolean }) {
  const [localProfile, setProfile] = useState<LocalProfile | null>(null);
  const [localLoaded, setLoaded] = useState(false);
  const profile = publicView ? initialProfile || null : localProfile;
  const loaded = publicView || localLoaded;
  useEffect(() => {
    if (publicView) return;
    const data = readProfile();
    if (handle.startsWith('@') && data?.username && !usernameError(data.username) && data.username.toLowerCase() === handle.slice(1).toLowerCase()) setProfile(data);
    setLoaded(true);
  }, [handle, publicView]);
  const tracker = fortniteTrackerUrl(profile?.trackerUrl || '');
  const links = Array.isArray(profile?.links) ? profile.links.map(profileLink).filter((link): link is string => link !== null).slice(0, MAX_PROFILE_LINKS) : [];
  const stats = profile ? [
    { label: 'Region', value: canonicalRegion(profile.region), Icon: Globe },
    { label: 'Role', value: profile.mainRole, Icon: Layers },
    { label: 'PR', value: profile.powerRanking, updatedAt: publicView ? profile.powerRankingUpdatedAt : undefined, Icon: Medal },
    { label: 'Earnings', value: profile.competitiveEarnings, Icon: Trophy },
  ] : [];
  const rows: [string, string | undefined][] = profile ? [
    ...(!publicView ? [['Birth year', profile.age] as [string, string | undefined]] : []),
    ['Other roles', profile.secondaryRoles?.filter(role => role !== 'None').join(', ')],
    ['Strength', profile.strongSuit],
    ['Platform', profile.platform],
    ['Input', profile.input],
    ['Playstyle', profile.playstyle],
    ['Tournament ping', profile.ping],
    ['Preferred language', profile.preferredLanguage],
    ['Other languages', profile.otherLanguages?.filter(language => language !== 'None').join(', ')],
    ['Daily playtime', profile.playtime],
    ['Looking for trio', typeof profile.lookingForTrio === 'boolean' ? (profile.lookingForTrio ? 'Yes' : 'No') : undefined],
  ] : [];
  return <section className="app-page-frame profile-page"><div className="profile-page__inner">{!loaded ? <p>Loading profile…</p> : !profile ? <div className="profile-unavailable"><h1>Profile unavailable</h1><p>{publicView ? 'This profile could not be found.' : 'This editable preview is only available on the device where it was saved.'}</p><Button href={publicView ? "/discover" : "/settings/about"} variant="secondary">{publicView ? "Explore Path to Pro" : "Go to settings"}</Button></div> : <>
    <div className="profile-top"><a href={publicView ? "/discover" : "/settings/about"}><ArrowLeft size={16}/> {publicView ? "Discovery" : "Settings"}</a>{!publicView && <p className="profile-preview-badge"><EyeOff aria-hidden="true"/><span><strong>Private preview</strong><span className="profile-preview-badge__detail">Your editable preview on this device</span></span></p>}</div>
    <div className="profile-hero" style={{ backgroundImage: `linear-gradient(0deg, rgba(7,7,10,.88), rgba(7,7,10,.05) 80%), url("${profileBannerSrc(profile.banner)}")` }}>
      <div className="profile-hero__content"><div className="profile-avatar"><div className="profile-avatar__picture">{profile.avatar ? <img src={profile.avatar} alt=""/> : <UserRound size={52} aria-hidden="true"/>}</div><img className="profile-avatar__ring" src="/profile-avatar-ring.png" alt="" /><CountryFlag code={profile.country || (publicView ? "" : detectCountry())} /></div><div className="profile-identity"><h1>{profile.displayName || profile.username}{profile.premium ? <PremiumBadge size="medium" /> : null}</h1><p>@{profile.username}</p>{profile.lookingForTrio && <span className="profile-looking">Looking for a trio</span>}</div><div className="profile-hero__actions">{publicView && tracker && <Button href={tracker} target="_blank" rel="noopener noreferrer" variant="secondary" leadingIcon={<BadgeCheck />} aria-label="Fact-check PR on Fortnite Tracker (opens in a new tab)">Fact-check PR</Button>}{publicView && <RequestChat username={profile.username}/>}<div className="profile-links__items" aria-label="Social and website links">{links.map((url, index) => { const host = profileLinkLabel(url); return <a key={`${url}-${index}`} href={url} target="_blank" rel="noopener noreferrer" aria-label={`${host} (opens in a new tab)`} title={host}><img src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`} alt="" onError={event => { event.currentTarget.hidden = true; event.currentTarget.nextElementSibling?.removeAttribute('hidden'); }}/><span hidden><Globe aria-hidden="true"/></span></a>; })}{tracker && <a href={tracker} target="_blank" rel="noopener noreferrer" aria-label="Fortnite Tracker profile (opens in a new tab)" title="Fortnite Tracker"><img src="https://www.google.com/s2/favicons?domain=fortnitetracker.com&sz=64" alt="" onError={event => { event.currentTarget.hidden = true; event.currentTarget.nextElementSibling?.removeAttribute('hidden'); }}/><span hidden><BarChart3 aria-hidden="true"/></span></a>}<ShareProfile profile={profile} publicView={publicView}/></div></div></div>
    </div>
    <dl className="profile-stats">{stats.map(({ label, value, updatedAt, Icon }) => {
      const updatedLabel = label === 'PR' && value && updatedAt ? formatPrUpdatedAt(updatedAt) : '';
      return <div key={label}><Icon aria-hidden="true"/><div><dd>{value || 'Not provided'}</dd><dt>{label}{updatedLabel ? <time className="profile-stats__updated" dateTime={updatedAt}>{`Updated ${updatedLabel}`}</time> : null}</dt></div></div>;
    })}</dl>
    <div className="profile-body"><section className="profile-performance" aria-labelledby="performance-title"><div className="profile-card-header"><div className="profile-card-title"><BarChart3 aria-hidden="true"/><div><h2 id="performance-title">Performance</h2><p>PR by season · Example data</p></div></div><span className="profile-season">All seasons</span></div><div className="profile-chart" role="img" aria-label="Example PR by season: 600, 900, 1,500, 1,100, 1,500 and 1,800 points. This is mock data."><svg viewBox="0 0 640 190" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="pr-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--color-accent)" stopOpacity=".32"/><stop offset="1" stopColor="var(--color-accent)" stopOpacity="0"/></linearGradient></defs><g className="profile-chart__grid"><path d="M44 20H620 M44 55H620 M44 90H620 M44 125H620 M44 160H620"/><path d="M44 20V160 M159 20V160 M274 20V160 M389 20V160 M504 20V160 M620 20V160"/></g><path d="M44 118 C100 115 112 102 159 97 S234 54 274 55 S350 88 389 83 S462 60 504 55 S575 44 620 34 L620 160 L44 160 Z" fill="url(#pr-fill)"/><path className="profile-chart__line" d="M44 118 C100 115 112 102 159 97 S234 54 274 55 S350 88 389 83 S462 60 504 55 S575 44 620 34"/><circle cx="620" cy="34" r="5" fill="var(--color-accent)"/><g className="profile-chart__labels"><text x="0" y="24">2k</text><text x="0" y="59">1.5k</text><text x="0" y="94">1k</text><text x="0" y="129">500</text><text x="0" y="164">0</text><text x="44" y="184" textAnchor="middle">S1</text><text x="159" y="184" textAnchor="middle">S2</text><text x="274" y="184" textAnchor="middle">S3</text><text x="389" y="184" textAnchor="middle">S4</text><text x="504" y="184" textAnchor="middle">S5</text><text x="620" y="184" textAnchor="middle">S6</text></g></svg></div></section><ProfileDetails rows={rows} tracker={tracker}/><section className="profile-about"><div className="profile-card-header"><div className="profile-card-title"><Pencil aria-hidden="true"/><h2>About me</h2></div>{!publicView && <Button href="/settings/about" variant="secondary" leadingIcon={<Pencil/>}>Edit</Button>}</div><p>{profile.about || 'No introduction added yet.'}</p></section></div>
  </>}</div></section>;
}

