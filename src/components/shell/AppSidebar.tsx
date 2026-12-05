'use client';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, Compass, CornerRightDown, MessageSquare, Search, ShoppingCart, User, UsersRound } from 'lucide-react';
import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import { siteAsset } from '../../lib/site-assets';
import { categories, type CategorySlug } from '../../lib/categories';
import { getFirebaseWebApp } from '../../lib/firebase-client';
import { useDiscoverySearch } from '../search/discovery-search';
import { AccountMenu } from './AccountMenu';
import { useCart } from './use-cart';

export type Drawer = 'cart' | 'chat' | 'notifications';
type Destination = { href: string; label: string; icon: ReactNode };
function RailLink({ href, label, icon, current }: Destination & { current: boolean }) {
 return <li><Link className="app-rail__link" href={href} aria-current={current ? 'page' : undefined}><span className="app-rail__icon" aria-hidden="true">{icon}</span><span className="app-rail__label">{label}</span></Link></li>;
}
export function AppSidebar({drawer, signedIn, authReady, avatar, buttons, onToggle, chatCount = 0, notificationCount = 0}: {drawer: Drawer | null; signedIn: boolean; authReady: boolean; avatar?: string; buttons: Record<Drawer, RefObject<HTMLButtonElement | null>>; onToggle: (drawer: Drawer) => void; chatCount?: number; notificationCount?: number}) {
 const pathname = usePathname();
 const { open, openSearch } = useDiscoverySearch();
 const { courses: subscriptions, ready: coursesReady } = useSubscriptions(signedIn);
 const cartCount = useCart().lines.length;
 const current = (href: string) => pathname === href || (href === '/account' && pathname.startsWith('/settings'));
 const viewing = courseOnPath(pathname);
 const visiting = viewing && authReady && coursesReady && !subscriptions.includes(viewing) ? viewing : null;
 const controls: {key:Drawer; label:string; icon:ReactNode}[] = [
  ...(signedIn ? [{key:'chat' as const, label:'Chat', icon:<MessageSquare className="icon"/>}, {key:'notifications' as const, label:'Notifications', icon:<Bell className="icon"/>}] : []),
  {key:'cart', label:'Cart', icon:<ShoppingCart className="icon"/>},
 ];
 return <aside className="app-rail"><Link className="app-brand" href="/discover"><Image className="app-brand__mark" src={siteAsset('/assets/path-to-pro-logo.png')} alt="" width={36} height={36} priority/><span className="app-brand__text"><span className="app-brand__name">Path to Pro</span><span className="app-brand__version">2.0</span></span></Link><nav className="app-rail__nav" aria-label="Primary"><ul className="app-rail__list">
  <RailLink href="/discover" label="Discovery" icon={<Compass className="icon"/>} current={current('/discover')}/>
  {visiting ? <CourseChild slug={visiting} pathname={pathname} /> : null}
  {signedIn && !coursesReady ? <CourseRailSkeleton /> : subscriptions.map((slug) => <OwnedCourse key={slug} slug={slug} pathname={pathname} />)}
  {signedIn && <RailLink href="/trio" label="My trio" icon={<UsersRound className="icon"/>} current={current('/trio')}/>} 
  <li className="app-rail__spacer" aria-hidden="true"/>
  <li><button className="app-rail__link" type="button" aria-expanded={open} aria-keyshortcuts="Control+K Meta+K" aria-current={current('/search') ? 'page' : undefined} onClick={() => openSearch()}><span className="app-rail__icon" aria-hidden="true"><Search className="icon"/></span><span className="app-rail__label">Search</span></button></li>
  {controls.map(item => { const count = item.key === 'chat' ? chatCount : item.key === 'notifications' ? notificationCount : cartCount; const name = item.key === 'cart' ? (count ? `Cart, ${count} ${count === 1 ? 'item' : 'items'}` : 'Cart') : (count ? `${item.label}, ${count} unread` : item.label); return <li key={item.key}><button ref={buttons[item.key]} className="app-rail__link" type="button" aria-label={name} aria-expanded={drawer === item.key} aria-controls={`${item.key}-panel`} onClick={() => onToggle(item.key)}><span className="app-rail__icon inbox-nav-icon" aria-hidden="true">{item.icon}{count > 0 && <span className="inbox-nav-count">{count > 99 ? '99+' : count}</span>}</span><span className="app-rail__label">{item.label}</span></button></li>; })}
  {!authReady ? <li className="app-rail__loading-account" aria-hidden="true"><span className="app-rail__link"><span className="app-rail__icon"><span className="app-rail__avatar app-rail__avatar--skeleton" /></span><span className="app-rail__label">Account</span></span></li> : signedIn ? <li><AccountMenu avatar={avatar} current={current('/account')} /></li> : <RailLink href="/account" label="Account" icon={<span className="app-rail__avatar"><User className="icon"/></span>} current={current('/account')}/>}
 </ul></nav></aside>;
}

function CourseRailSkeleton() {
 return <>
  {Array.from({ length: 3 }, (_, index) => <li className="app-rail__owned app-rail__loading-course" key={index} aria-hidden="true"><span className="app-rail__link"><span className="app-rail__icon"><span className="app-rail__owned-mark app-rail__owned-mark--skeleton" /></span><span className="app-rail__label"><span className="app-rail__text-skeleton" /></span></span></li>)}
 </>;
}

const courseShortcut: Record<CategorySlug, { label: string; href: string; mark: string }> = {
  beginner: { label: 'Beginner', href: '/learn/beginner', mark: siteAsset('/masterclasses/beginner.png') },
  intermediate: { label: 'Intermediate', href: '/learn/intermediate', mark: siteAsset('/masterclasses/intermediate.png') },
  advanced: { label: 'Advanced', href: '/learn/advanced', mark: siteAsset('/masterclasses/advanced.png') },
  fighting: { label: 'Fighting', href: '/learn/fighting', mark: siteAsset('/discover/fighting.png') },
  coaching: { label: 'Coaching', href: '/coaching', mark: siteAsset('/creators/deckzee.png') },
};

const courseSlugs = new Set<string>(categories.map((category) => category.slug));

function courseOnPath(pathname: string): CategorySlug | null {
  for (const category of categories) {
    const learn = `/learn/${category.slug}`;
    if (pathname === category.href || pathname.startsWith(`${category.href}/`) || pathname === learn || pathname.startsWith(`${learn}/`)) return category.slug;
  }
  return null;
}

function courseIsCurrent(pathname: string, slug: CategorySlug) {
  const catalog = categories.find((category) => category.slug === slug)?.href ?? '';
  return [courseShortcut[slug].href, catalog].some((href) => pathname === href || pathname.startsWith(`${href}/`));
}

function CourseChild({ slug, pathname }: { slug: CategorySlug; pathname: string }) {
  const destination = courseShortcut[slug];
  return (
    <li className="app-rail__child">
      <Link className="app-rail__link app-rail__link--subscribed" href={destination.href} aria-current={courseIsCurrent(pathname, slug) ? 'page' : undefined}>
        <span className="app-rail__child-arrow" aria-hidden="true"><CornerRightDown className="icon" /></span>
        <img className="app-rail__child-mark" src={destination.mark} alt="" width={20} height={20} />
        <span className="app-rail__label">{destination.label}</span>
      </Link>
    </li>
  );
}

function OwnedCourse({ slug, pathname }: { slug: CategorySlug; pathname: string }) {
  const destination = courseShortcut[slug];
  return (
    <li className="app-rail__owned">
      <Link className="app-rail__link app-rail__link--owned" href={destination.href} aria-current={courseIsCurrent(pathname, slug) ? 'page' : undefined}>
        <span className="app-rail__icon" aria-hidden="true"><img className="app-rail__owned-mark" src={destination.mark} alt="" width={36} height={36} /></span>
        <span className="app-rail__label">{destination.label}</span>
      </Link>
    </li>
  );
}

function useSubscriptions(signedIn: boolean) {
  const [state, setState] = useState<{ signedIn: boolean; courses: CategorySlug[] }>({ signedIn: false, courses: [] });
  const courses = state.signedIn === signedIn ? state.courses : [];
  const ready = state.signedIn === signedIn;

  useEffect(() => {
    if (!signedIn) {
      setState({ signedIn: false, courses: [] });
      return;
    }
    const controller = new AbortController();
    let stop = () => {};
    async function load(token: string) {
      try {
        const response = await fetch('/api/account/subscription', {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!response.ok) {
          setState({ signedIn: true, courses: [] });
          return;
        }
        const body = await response.json() as { courses?: unknown };
        const next = Array.isArray(body.courses) ? body.courses.filter((slug): slug is CategorySlug => typeof slug === 'string' && courseSlugs.has(slug)) : [];
        setState({ signedIn: true, courses: categories.filter((category) => next.includes(category.slug)).map((category) => category.slug) });
      } catch {
        if (!controller.signal.aborted) setState({ signedIn: true, courses: [] });
      }
    }
    try {
      stop = onAuthStateChanged(getAuth(getFirebaseWebApp()), (user) => {
        if (!user) {
          setState({ signedIn: false, courses: [] });
          return;
        }
        void user.getIdToken().then((token) => load(token)).catch(() => setState({ signedIn: true, courses: [] }));
      });
    } catch {
      setState({ signedIn: true, courses: [] });
    }
    return () => {
      controller.abort();
      stop();
    };
  }, [signedIn]);

  return { courses, ready };
}
