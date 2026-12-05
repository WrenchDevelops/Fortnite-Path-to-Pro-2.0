'use client';

import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { siteAsset } from '../../lib/site-assets';
import { addCartLine, lineFromCourse } from '../../lib/cart/store';
import type { CoursePage } from '../../lib/masterclass-catalog';
import './checkout-handoff.css';

export type CheckoutSource = { kind: 'cart' } | { kind: 'course'; slug: string };

type CheckoutError = { source: CheckoutSource; message: string };

type CheckoutApi = {
  active: boolean;
  error: CheckoutError | null;
  start: (source: CheckoutSource, slugs: string[]) => void;
  finish: () => void;
};

const CheckoutContext = createContext<CheckoutApi | null>(null);

export function CheckoutProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [active, setActive] = useState(false);
  const activeRef = useRef(false);

  const finish = useCallback(() => {
    activeRef.current = false;
    setActive(false);
  }, []);

  const start = useCallback(() => {
    if (activeRef.current || pathname === '/checkout') return;
    activeRef.current = true;
    setActive(true);
    router.push('/checkout');
  }, [pathname, router]);

  return <CheckoutContext.Provider value={{ active, error: null, start, finish }}>{children}</CheckoutContext.Provider>;
}

export function useCheckout() {
  const checkout = useContext(CheckoutContext);
  if (!checkout) throw new Error('useCheckout must be used within CheckoutProvider');
  return checkout;
}

export function CheckoutHandoff() {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  return (
    <div className="checkout-handoff">
      <div className="checkout-handoff__stage" role="status" aria-live="polite">
        <div className="checkout-handoff__character">
        <Image className="checkout-handoff__art" src={siteAsset('/assets/checkout-bag.png')} alt="" width={1024} height={935} priority />
        </div>
        <h2 className="checkout-handoff__title" ref={heading} tabIndex={-1}>You’re heading to checkout.</h2>
        <p className="checkout-handoff__support">Getting everything ready for you...</p>
        <div className="checkout-handoff__track" role="progressbar" aria-label="Preparing checkout" aria-valuetext="Loading">
          <span className="checkout-handoff__fill" />
          <span className="checkout-handoff__fill checkout-handoff__fill--next" />
        </div>
      </div>
    </div>
  );
}

export function CheckoutOffer({ course, className, children }: { course: CoursePage; className?: string; children: ReactNode }) {
  const line = lineFromCourse(course, 'yearly');
  const checkout = useCheckout();
  return <button className={className} type="button" disabled={!line} onClick={() => { if (line) { addCartLine(line); checkout.start({ kind: 'course', slug: course.slug }, [course.slug]); } }}>{children}</button>;
}
