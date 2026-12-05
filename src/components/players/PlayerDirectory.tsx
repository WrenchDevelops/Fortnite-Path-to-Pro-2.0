'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowDownUp, ArrowRight, BadgeCheck, BarChart3, Check, ChevronDown, Crosshair, MapPin, Search, SlidersHorizontal, Sparkles, UserPlus, UserRound, X } from 'lucide-react';
import { Popover } from 'radix-ui';
import { useAccountSession } from '../../lib/account/use-account';
import { fortniteTrackerUrl } from '../../lib/profile/banner';
import { formatPowerRanking, regions, roles } from '../../lib/profile/options';
import { trioFinderCompletionHref, trioFinderCompletionLabel, trioFinderGuideCopy, trioFinderReady } from '../../lib/profile/trio-readiness';
import { regionLabel } from '../../lib/search/player-terms';
import { type TrioTier } from '../../lib/players/permissions';
import { chatAction } from '../../lib/chat/client';
import { Button } from '../ui/Button';
import { PremiumBadge } from '../premium/PremiumBadge';
import { useDiscoverySearch } from '../search/discovery-search';
import './players.css';

type Player = { id?: string; username: string; displayName: string; avatar: string; tier: TrioTier | null; region: string; role: string; pr: number | null; trackerUrl?: string; profileLink?: string; secondaryName?: string };
type Result = { status: 'ready'; viewerTier: TrioTier | null; players: Player[]; nextCursor?: string | null; preview?: boolean; total?: number } | { status: 'locked' | 'signed-out' | 'unavailable' | 'empty' };
const tiers: TrioTier[] = ['beginner','intermediate','advanced','premium','fighting'];
const label: Record<TrioTier,string> = { beginner:'Beginner', intermediate:'Intermediate', advanced:'Advanced', premium:'Premium', fighting:'Fighting Masterclass' };
function TrackerIcon() {
  return <>
    <img src="https://www.google.com/s2/favicons?domain=fortnitetracker.com&sz=64" alt="" width={16} height={16} onError={(event) => { event.currentTarget.hidden = true; event.currentTarget.nextElementSibling?.removeAttribute('hidden'); }} />
    <span hidden><BarChart3 aria-hidden="true" /></span>
  </>;
}
function Skeleton() { return <div className="players-grid" aria-label="Loading players" role="status">{Array.from({length:8}, (_,i) => <div className="player-card player-card--skeleton" key={i} aria-hidden="true"><span className="player-card__main"><span className="player-card__avatar player-shimmer"/><span className="player-card__body"><span className="player-shimmer player-skeleton-name"/><span className="player-shimmer player-skeleton-meta"/><span className="player-shimmer player-skeleton-badge"/></span></span><span className="player-card__aside"><span className="player-shimmer player-skeleton-pr"/></span></div>)}</div>; }
function PreviewAvatar({ id, user }: { id: string; user: NonNullable<ReturnType<typeof useAccountSession>['user']> }) {
  const [src,setSrc]=useState('');
  useEffect(() => {
    const controller=new AbortController(); let objectUrl='';
    void user.getIdToken().then(token=>fetch(`/api/players/admin/avatar?id=${encodeURIComponent(id)}`,{headers:{Authorization:`Bearer ${token}`},signal:controller.signal})).then(response=>response.ok?response.blob():null).then(blob=>{if(blob&&!controller.signal.aborted){objectUrl=URL.createObjectURL(blob);setSrc(objectUrl);}}).catch(()=>{});
    return ()=>{controller.abort();if(objectUrl)URL.revokeObjectURL(objectUrl);};
  },[id,user]);
  return src ? <img src={src} alt=""/> : <UserRound aria-hidden="true"/>;
}

function TrioFinderPaywall({ signedOut }: { signedOut: boolean }) {
  return <section className="trio-paywall" aria-labelledby="trio-paywall-title">
    <div className="trio-paywall__mark" aria-hidden="true"><Sparkles /></div>
    <div className="trio-paywall__copy">
      <p className="trio-paywall__eyebrow">Trio Finder</p>
      <h2 id="trio-paywall-title">Build your next winning trio</h2>
      <p>{signedOut ? 'Sign in to finish onboarding, be discoverable, and receive invitations from other players.' : 'Your profile can still be discovered and receive invitations. Upgrade to browse the directory, search, filter, and invite players.'}</p>
      <div className="trio-paywall__benefits">
        {['Browse every discoverable player', 'Search by region, role, tier, and PR', 'Send direct trio invitations'].map(item => <span key={item}><Check aria-hidden="true" />{item}</span>)}
      </div>
      <div className="trio-paywall__actions">
        <Button href={signedOut ? '/login' : '/beginner'} size="large" trailingIcon={<ArrowRight aria-hidden="true" />}>{signedOut ? 'Sign in to get started' : 'Explore masterclasses'}</Button>
        {!signedOut && <Button href="/premium" variant="secondary" size="large">See Premium</Button>}
      </div>
      {!signedOut && <p className="trio-paywall__note">Free players can complete onboarding, appear in discovery, and receive invites.</p>}
    </div>
  </section>;
}

function InviteButton({ username, state, onState }: { username: string; state?: string; onState: (value: string) => void }) {
  async function invite() {
    if (state === 'sending' || state === 'sent') return;
    onState('sending');
    try { await chatAction('trio-invite', { username }); onState('sent'); }
    catch (error) { onState(error instanceof Error ? error.message : 'Could not send invite.'); }
  }
  if (state === 'sent') return <span className="player-card__invite-note"><Check aria-hidden="true" />Invite sent</span>;
  if (state && state !== 'sending') return <span className="player-card__invite-error" role="alert">{state}</span>;
  return <Button type="button" size="small" variant="secondary" loading={state === 'sending'} leadingIcon={<UserPlus />} onClick={invite}>Invite to trio</Button>;
}

export function PlayerDirectory() {
  const { user, profile, ready } = useAccountSession();
  const [isAdmin,setIsAdmin] = useState(false);
  const [preview,setPreview] = useState(false);
  useEffect(()=>{
    if (!user) {setIsAdmin(false);setPreview(false);return;}
    const controller=new AbortController();
    void user.getIdToken().then(token=>fetch('/api/players/admin?check=1',{headers:{Authorization:`Bearer ${token}`},cache:'no-store',signal:controller.signal})).then(response=>{if(!controller.signal.aborted){setIsAdmin(response.ok);if(response.ok){setPreview(true);setSort('complete');}}}).catch(()=>{});
    return ()=>controller.abort();
  },[user]);
  const trioReady = profile ? trioFinderReady(profile) : false;
  const trioRestricted = profile?.trioFinderRestricted === true;
  const { open: globalSearchOpen } = useDiscoverySearch();
  const searchRef = useRef<HTMLInputElement>(null);
  const [isMac, setIsMac] = useState(false);
  useEffect(() => { setIsMac(/Mac|iPhone|iPad|iPod/i.test(navigator.platform)); }, []);
  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k' || globalSearchOpen) return;
      const input = searchRef.current;
      if (!input || input.closest('[inert]') || document.querySelector('[role="dialog"][data-state="open"]')) return;
      if (window.matchMedia('(max-width: 1023px)').matches && document.querySelector('.app-shell--cart')) return;
      event.preventDefault();
      input.focus();
    };
    window.addEventListener('keydown', onShortcut, true);
    return () => window.removeEventListener('keydown', onShortcut, true);
  }, [globalSearchOpen]);
  const [result,setResult] = useState<Result | null>(null);
  const [query,setQuery] = useState(''); const [region,setRegion] = useState(''); const [role,setRole] = useState(''); const [tier,setTier] = useState(''); const [min,setMin] = useState(''); const [max,setMax] = useState(''); const [sort,setSort] = useState('highest');
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [inviteStates, setInviteStates] = useState<Record<string, string>>({});
  const filters = new URLSearchParams({ q:query.trim(), region, role, tier, min, max, sort }).toString();
  useEffect(() => {
    if (!ready) return;
    if (!user) { setResult({status:'signed-out'}); return; }
    const controller = new AbortController();
    setResult(null); setLoadError(''); setLoadingMore(false);
    const timer = window.setTimeout(() => {
      user.getIdToken().then(token => fetch(`${preview ? '/api/players/admin' : '/api/players'}?${filters}`, {headers:{Authorization:`Bearer ${token}`},cache:'no-store',signal:controller.signal})).then(async response => { if (!response.ok) throw new Error(); return response.json(); }).then(setResult).catch(() => { if (!controller.signal.aborted) setResult({status:'unavailable'}); });
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [ready,user,filters,preview]);
  async function loadMore() {
    if (!user || result?.status !== 'ready' || !result.nextCursor || loadingMore) return;
    const previous = result, requestedFilters = filters; setLoadingMore(true); setLoadError('');
    try {
      const token=await user.getIdToken();
      const response=await fetch(`${preview ? '/api/players/admin' : '/api/players'}?${requestedFilters}&cursor=${encodeURIComponent(previous.nextCursor!)}`,{headers:{Authorization:`Bearer ${token}`},cache:'no-store'});
      if (!response.ok) throw new Error();
      const next=await response.json() as Result;
      setResult(current => current === previous && next.status === 'ready' ? {...next,players:[...previous.players,...next.players]} : current);
    } catch { setLoadError('Could not load more players. Try again.'); }
    finally { setLoadingMore(false); }
  }
  const players = result?.status === 'ready' ? result.players : [];
  const locked = result?.status === 'locked' || result?.status === 'signed-out';
  const needsSetup = !profile || profile.onboardingComplete !== true || trioRestricted || !trioReady;
  const setupCopy = !profile || profile.onboardingComplete !== true
    ? 'Complete your profile to appear in player discovery.'
    : trioRestricted
      ? 'Your Trio Finder access has been permanently restricted. Purchased masterclasses stay available.'
      : trioFinderGuideCopy(profile);
  const setupAction = !profile || profile.onboardingComplete !== true
    ? <Button href="/onboarding" variant="secondary" size="small">Complete profile</Button>
    : trioRestricted
      ? null
      : <Button href={trioFinderCompletionHref(profile)} variant="secondary" size="small">{trioFinderCompletionLabel(profile)}</Button>;
  return <div className="app-page-frame players-page"><div className="players-scroll"><h1>Players</h1>{isAdmin && <div className="players-consent"><Button type="button" variant="secondary" size="small" aria-pressed={preview} onClick={()=>{setPreview(!preview);setSort(!preview ? 'complete' : 'highest');setTier('');}}>{preview ? 'Exit admin preview' : 'Admin preview'}</Button><Button href="/admin/reports?category=inaccurate_pr" variant="ghost" size="small">PR fraud reports</Button>{preview && <span>Private administrator preview</span>}</div>}{!preview && user && ready && needsSetup && <div className="players-consent"><p>{setupCopy}</p>{setupAction}</div>}{locked ? <TrioFinderPaywall signedOut={result?.status === 'signed-out'} /> : result?.status === 'empty' ? <p className="players-message" role="status">No players are available for discovery yet.</p> : <><div className="players-filters">
  <label className="players-search"><Search aria-hidden="true"/><span className="sr-only">Search players</span><input ref={searchRef} type="search" aria-keyshortcuts="Control+K Meta+K" placeholder="Search players..." value={query} onChange={e=>setQuery(e.target.value)}/><span className="players-search__shortcut" aria-hidden="true"><kbd>{isMac ? 'Cmd' : 'Ctrl'}</kbd><kbd>K</kbd></span></label>
  <div className="players-filter-actions" aria-label="Player filters">
    <label className="players-icon-select" data-active={!!region || undefined} title={region ? `Region: ${regionLabel(region)}` : 'Filter by region'}><MapPin aria-hidden="true"/><ChevronDown className="players-icon-chevron" aria-hidden="true"/><span className="sr-only">Region</span><select value={region} onChange={e=>setRegion(e.target.value)}><option value="">All regions</option>{regions.map(x=><option key={x} value={x}>{regionLabel(x)}</option>)}</select></label>
    <label className="players-icon-select" data-active={!!role || undefined} title={role ? `Role: ${role}` : 'Filter by role'}><Crosshair aria-hidden="true"/><ChevronDown className="players-icon-chevron" aria-hidden="true"/><span className="sr-only">Role</span><select value={role} onChange={e=>setRole(e.target.value)}><option value="">All roles</option>{roles.map(x=><option key={x}>{x}</option>)}</select></label>
    <label className="players-icon-select" data-active={!!tier || undefined} title={tier ? `Tier: ${tier === 'unverified' ? 'Membership unverified' : label[tier as TrioTier]}` : 'Filter by tier'}><BadgeCheck aria-hidden="true"/><ChevronDown className="players-icon-chevron" aria-hidden="true"/><span className="sr-only">Subscription</span><select value={tier} onChange={e=>setTier(e.target.value)}><option value="">All tiers</option>{preview ? <option value="unverified">Membership unverified</option> : tiers.filter(x=>result?.status === 'ready' && result.viewerTier !== null).map(x=><option key={x} value={x}>{label[x]}</option>)}</select></label>
    <Popover.Root><Popover.Trigger asChild><Button variant="icon-only" aria-label="Filter by PR" size="medium" className="players-filter-button" title="Filter by PR" data-active={!!min || !!max || undefined} leadingIcon={<SlidersHorizontal/>}/></Popover.Trigger><Popover.Portal><Popover.Content className="players-pr-popover" sideOffset={8} align="end" collisionPadding={16}><p className="players-pr-title">Power ranking</p><div className="players-pr-fields"><label>Minimum PR<input type="number" min="0" placeholder="Min" value={min} onChange={e=>setMin(e.target.value)}/></label><label>Maximum PR<input type="number" min="0" placeholder="Max" value={max} onChange={e=>setMax(e.target.value)}/></label></div><Popover.Close asChild><Button variant="secondary" size="small">Done</Button></Popover.Close></Popover.Content></Popover.Portal></Popover.Root>
    <label className="players-icon-select" data-active={(preview ? sort !== 'complete' : sort !== 'highest') || undefined} title={sort === 'complete' ? 'Sort: most complete' : sort === 'highest' ? 'Sort: PR descending' : 'Sort: PR ascending'}><ArrowDownUp aria-hidden="true"/><ChevronDown className="players-icon-chevron" aria-hidden="true"/><span className="sr-only">Sort players</span><select value={sort} onChange={e=>setSort(e.target.value)}>{preview && <option value="complete">Most complete</option>}<option value="highest">PR descending</option><option value="lowest">PR ascending</option></select></label>
  </div>
  {(region || role || tier || min || max || (preview ? sort !== 'complete' : sort !== 'highest')) && <div className="players-active-filters" aria-label="Active filters"><span>{[region && regionLabel(region), role, tier && (tier === 'unverified' ? 'Membership unverified' : label[tier as TrioTier]), (min || max) && `PR ${min || '0'}-${max || 'any'}`, sort === 'lowest' && 'PR ascending', preview && sort === 'highest' && 'PR descending'].filter(Boolean).join(' | ')}</span><button type="button" onClick={()=>{setRegion('');setRole('');setTier('');setMin('');setMax('');setSort(preview ? 'complete' : 'highest');}} aria-label="Clear filters" title="Clear filters"><X aria-hidden="true"/></button></div>}
</div>{!result ? <Skeleton/> : result.status === 'unavailable' ? <p className="players-message" role="alert">Player discovery is unavailable right now. Please try again later.</p> : <><p className="players-count" aria-live="polite">{result.status === 'ready' && result.preview ? `${players.length} of ${result.total} players` : `${players.length} ${players.length === 1 ? 'player' : 'players'}`}</p>{players.length ? <div className="players-grid">{players.map(player=>{
  const premium = player.tier === 'premium';
  const href = preview ? player.profileLink : `/@${encodeURIComponent(player.username)}`;
  const tracker = fortniteTrackerUrl(player.trackerUrl || '');
  const prValue = player.pr === null ? '—' : formatPowerRanking(player.pr);
  const prAnnouncement = player.pr === null ? 'Power ranking unavailable' : `Power ranking ${prValue}`;
  const className = `player-card${premium ? ' player-card--premium' : ''}`;
  const identity = <>
    <span className="player-card__avatar">{preview && player.avatar && player.id && user ? <PreviewAvatar id={player.id} user={user}/> : player.avatar && !preview ? <img src={player.avatar} alt=""/> : <UserRound aria-hidden="true"/>}</span>
    <span className="player-card__body">
      <strong>{player.displayName}{premium && <PremiumBadge />}</strong>
      {preview && player.secondaryName && <span className="player-card__meta">{player.secondaryName}</span>}
      <span className="player-card__meta">{[player.role,regionLabel(player.region)].filter(Boolean).join(' · ') || 'Profile details unavailable'}</span>
      <span className="player-card__badge" aria-label={player.tier ? undefined : 'Membership unverified'}>{player.tier ? label[player.tier] : 'Unverified'}</span>
    </span>
  </>;
  const aside = <span className="player-card__aside">
    <span className="player-card__pr" aria-label={prAnnouncement}>
      <strong className="player-card__pr-value">{prValue}</strong>
      <span className="player-card__pr-label">PR</span>
    </span>
    {tracker && <a className="player-card__tracker" href={tracker} target="_blank" rel="noopener noreferrer" aria-label={`Open ${player.displayName}'s Fortnite Tracker (opens in a new tab)`} title="Fortnite Tracker"><TrackerIcon /></a>}
  </span>;
  return <article className={className} key={player.id || player.username}>{href ? <a className="player-card__main" href={href}>{identity}</a> : <div className="player-card__main">{identity}</div>}<div className="player-card__actions">{!preview && user && <InviteButton username={player.username} state={inviteStates[player.username]} onState={value => setInviteStates(current => ({ ...current, [player.username]: value }))}/>}</div>{aside}</article>;
})}</div> : <p className="players-message">{result.status === 'ready' && result.nextCursor ? 'No matches in this batch.' : 'No players found.'}</p>}{result.status === 'ready' && result.nextCursor && <div className="players-load-more"><Button type="button" variant="secondary" disabled={loadingMore} onClick={loadMore}>{loadingMore ? 'Loading...' : 'Load more'}</Button></div>}{loadError && <p className="players-message" role="alert">{loadError}</p>}</>}</>}</div></div>;
}
