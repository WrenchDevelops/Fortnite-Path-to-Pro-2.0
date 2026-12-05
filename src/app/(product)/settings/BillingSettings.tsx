'use client';

import { useEffect, useState } from 'react';
import { BadgeCheck, Check, Crown, LibraryBig, ShieldCheck, Sparkles, UsersRound } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { currentUser } from '../../../lib/account/client';
import { categories, type CategorySlug } from '../../../lib/categories';
import { premiumMembership } from '../../../lib/premium-membership';
import { siteAsset } from '../../../lib/site-assets';
import { NativeBillingPanel } from '../../../components/billing/NativeBillingPanel';
import { TrioSettings } from './TrioSettings';

const courseArtwork: Record<Exclude<CategorySlug, 'coaching'>, string> = { beginner: siteAsset('/masterclasses/beginner.png'), intermediate: siteAsset('/masterclasses/intermediate.png'), advanced: siteAsset('/masterclasses/advanced.png'), fighting: siteAsset('/discover/fighting.png') };
const benefitIcons = [Check, BadgeCheck, Sparkles];

export function BillingSettings({ title, section }: { title: string; section: 'memberships' | 'payment-methods' }) {
  const [activeCourses, setActiveCourses] = useState<CategorySlug[]>([]);
  const [membershipReady, setMembershipReady] = useState(false);

  useEffect(() => {
    if (section !== 'memberships') return;
    let cancelled = false;
    void (async () => {
      try {
        const user = currentUser();
        if (!user) return;
        const response = await fetch('/api/account/subscription', { headers: { Authorization: `Bearer ${await user.getIdToken()}` }, cache: 'no-store' });
        if (!response.ok) return;
        const data = await response.json() as { courses?: unknown };
        if (!cancelled && Array.isArray(data.courses)) {
          const allowed = new Set<string>(categories.map((category) => category.slug));
          setActiveCourses(data.courses.filter((course): course is CategorySlug => typeof course === 'string' && allowed.has(course)));
        }
      } finally { if (!cancelled) setMembershipReady(true); }
    })();
    return () => { cancelled = true; };
  }, [section]);

  const premiumActive = activeCourses.includes('coaching');
  const ownedCourses = activeCourses.filter((course): course is Exclude<CategorySlug, 'coaching'> => course !== 'coaching');
  if (section === 'payment-methods') return <NativeBillingPanel />;

  return <div className="settings-empty billing-settings">
    <header className="billing-settings__header"><div><h2>{title}</h2><p>Manage subscriptions, purchased content, and shared access from one place.</p></div><Button type="button" onClick={() => document.getElementById('native-billing')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>Manage billing</Button></header>
    <div className="billing-settings__sections">
      <section className={`membership-tier ${premiumActive ? 'is-active' : ''}`} aria-labelledby="membership-tier-title"><div className="membership-tier__glow" aria-hidden="true" /><div className="membership-tier__copy"><div className="membership-tier__eyebrow"><Crown size={15} aria-hidden="true" /> Current membership tier</div><h3 id="membership-tier-title">{premiumActive ? 'Path to Pro Premium' : 'Free player'}</h3><p>{premiumActive ? 'Your Premium benefits are active across your profile, discovery, and masterclass checkout.' : 'You have everything you need to explore Path to Pro. Upgrade when you want more ways to stand out.'}</p><div className="membership-tier__meta"><span><span className="membership-status-dot" aria-hidden="true" />{premiumActive ? 'Active membership' : 'No active membership'}</span><span>{premiumActive ? 'Managed below' : 'Upgrade any time'}</span></div></div><div className="membership-tier__actions">{!premiumActive && <Button href="/premium">Explore Premium</Button>}<span className="membership-tier__renewal"><ShieldCheck size={15} aria-hidden="true" /><span><strong>Billing lives on this page</strong>{premiumActive ? 'Cancel or resume below' : 'Secure payments stay in Path to Pro'}</span></span></div></section>
      <section className="membership-section" aria-labelledby="membership-library-title"><div className="membership-section__heading"><div><h3 id="membership-library-title">Owned masterclasses</h3><p>Purchased and active masterclass access lives in your learning library.</p></div><LibraryBig size={22} aria-hidden="true" /></div>{!membershipReady ? <div className="membership-library__empty" role="status">Checking your learning library…</div> : ownedCourses.length ? <div className="membership-library">{ownedCourses.map((slug) => { const category = categories.find((item) => item.slug === slug); return <a className="membership-course" href={`/learn/${slug}`} key={slug}><img src={courseArtwork[slug]} alt="" /><span><strong>{category?.label} masterclass</strong><small>Active access · Continue learning</small></span></a>; })}</div> : <div className="membership-library__empty"><span className="membership-library__empty-icon"><LibraryBig size={20} aria-hidden="true" /></span><div><strong>No purchased masterclasses yet</strong><p>Browse the masterclasses to find the next part of your competitive progression.</p></div><Button href="/discover" variant="secondary" size="small">Browse masterclasses</Button></div>}</section>
      <section className="membership-section membership-benefits" aria-labelledby="membership-benefits-title"><div className="membership-section__heading"><div><h3 id="membership-benefits-title">Premium benefits</h3><p>Premium enhances your presence without gating competitive progression.</p></div><ShieldCheck size={22} aria-hidden="true" /></div><div className="membership-benefits__list">{premiumMembership.benefits.slice(0, 3).map((benefit, index) => { const Icon = benefitIcons[index]; return <div className="membership-benefit" key={benefit.id}><span className="membership-benefit__icon"><Icon size={17} aria-hidden="true" /></span><span><strong>{benefit.title}</strong><small>{benefit.description}</small></span></div>; })}</div></section>
      <section className="membership-section membership-shared" aria-labelledby="membership-shared-title"><div className="membership-section__heading"><div><h3 id="membership-shared-title">Access shared through a trio</h3><p>Shared masterclass access is tied to your active trio and stays separate from personal purchases.</p></div><UsersRound size={22} aria-hidden="true" /></div><TrioSettings /></section>
    </div>
    <NativeBillingPanel />
  </div>;
}
