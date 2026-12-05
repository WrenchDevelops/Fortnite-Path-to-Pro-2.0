'use client';

import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useAccountSession } from '../../lib/account/use-account';
import { DiscoverySearchOverlay, DiscoverySearchProvider, useDiscoverySearch } from '../search/discovery-search';
import { AppSidebar, type Drawer } from './AppSidebar';
import { CartPanel } from './CartPanel';
import { CartProvider } from './use-cart';
import { CheckoutHandoff, CheckoutProvider, useCheckout } from './checkout';
import { Inbox } from '../inbox/Inbox';
import { useInbox } from '../../lib/chat/use-inbox';

export function AppShell({ children, compact = false }: { children: ReactNode; compact?: boolean }) {
  return <DiscoverySearchProvider><CartProvider><CheckoutProvider><AppShellFrame compact={compact}>{children}</AppShellFrame></CheckoutProvider></CartProvider></DiscoverySearchProvider>;
}

function AppShellFrame({ children, compact = false }: { children: ReactNode; compact?: boolean }) {
  const { open: searchOpen } = useDiscoverySearch();
  const checkout = useCheckout();
  const [drawer, setDrawer] = useState<Drawer | null>(null);
  const [lastDrawer, setLastDrawer] = useState<Drawer>('cart');
  const [switching, setSwitching] = useState(false);
  const { user, profile, ready, profileReady } = useAccountSession();
  const inbox = useInbox(user?.uid);
  const onboardingRedirect = useRef(false);
  const [selection, setSelection] = useState('');
  const [selectionVersion, setSelectionVersion] = useState(0);
  const buttons = { cart: useRef<HTMLButtonElement>(null), chat: useRef<HTMLButtonElement>(null), notifications: useRef<HTMLButtonElement>(null) };
  const closeRef = useRef<HTMLButtonElement>(null);
  const previousDrawer = useRef<Drawer | null>(null);
  const drawerRef = useRef<Drawer | null>(null);
  drawerRef.current = drawer;

  useEffect(() => {
    if (!user) setDrawer(current => current === 'chat' || current === 'notifications' ? null : current);
  }, [user]);
  useEffect(() => {
    if (!ready || !profileReady || !user || profile?.onboardingComplete === true || onboardingRedirect.current) return;
    onboardingRedirect.current = true;
    // Hard navigation avoids racing the App Router during product-shell hydration.
    window.location.replace('/onboarding');
  }, [ready, profileReady, user, profile?.onboardingComplete]);
  useEffect(() => {
    if (checkout.active) setDrawer(null);
  }, [checkout.active]);
  useEffect(() => {
    if (drawer) closeRef.current?.focus();
    else if (previousDrawer.current) buttons[previousDrawer.current].current?.focus();
    previousDrawer.current = drawer;
  }, [drawer]); // refs are stable
  useEffect(() => {
    if (!drawer || searchOpen || checkout.active) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setDrawer(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawer, searchOpen, checkout.active]);
  useEffect(() => {
    const openInbox = (event: Event) => {
      const detail = (event as CustomEvent<{ id?: string; tab?: string }>).detail;
      if (!user) return;
      setSelection(detail?.id || ''); setSelectionVersion(version => version + 1); setSwitching(false); setLastDrawer(detail?.tab === 'notifications' ? 'notifications' : 'chat'); setDrawer(detail?.tab === 'notifications' ? 'notifications' : 'chat');
    };
    window.addEventListener('open-inbox', openInbox);
    const openCartDrawer = () => {
      setSwitching(drawerRef.current !== null && drawerRef.current !== 'cart');
      setLastDrawer('cart');
      setDrawer('cart');
    };
    window.addEventListener('open-cart', openCartDrawer);
    return () => {
      window.removeEventListener('open-inbox', openInbox);
      window.removeEventListener('open-cart', openCartDrawer);
    };
  }, [user]);
  function toggle(next: Drawer) {
    setSelection('');
    setSwitching(drawer !== null && drawer !== next);
    setLastDrawer(next);
    setDrawer(current => current === next ? null : next);
  }

  return <>
    <div className={['app-shell', drawer && 'app-shell--cart', compact && 'app-shell--compact', checkout.active && 'app-shell--checkout'].filter(Boolean).join(' ')} inert={searchOpen ? true : undefined}>
      <a className="app-skip type-link" href="#main">Skip to content</a>
      <AppSidebar drawer={drawer} signedIn={!!user} authReady={ready} avatar={user ? (profile?.avatar || user.photoURL || undefined) : undefined} buttons={buttons} onToggle={toggle} chatCount={inbox.messageCount + inbox.requestCount} notificationCount={inbox.notificationCount} />
      {lastDrawer === 'cart' ? <CartPanel key="cart" switching={switching} open={drawer === 'cart'} closeRef={closeRef} onClose={() => setDrawer(null)} /> : user ? <Inbox key={lastDrawer} uid={user.uid} data={inbox} kind={lastDrawer} switching={switching} open={drawer === lastDrawer} closeRef={closeRef} onClose={() => setDrawer(null)} initialConversation={selection} selectionVersion={selectionVersion} /> : null}
      <main className="app-main" id="main" tabIndex={-1} inert={checkout.active ? true : undefined}>{children}</main>
      {checkout.active && <CheckoutHandoff />}
    </div>
    <DiscoverySearchOverlay />
  </>;
}

