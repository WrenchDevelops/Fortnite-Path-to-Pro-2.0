'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Popover } from 'radix-ui';
import {
  ChevronDown,
  FileText,
  Headphones,
  LogOut,
  Newspaper,
  Settings,
  User,
} from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { signOutAccount } from '../../lib/account/client';
import { useAccountSession } from '../../lib/account/use-account';
import { DiscordMark, XMark } from '../../app/login/ProviderMarks';
import './account-menu.css';

const legalLinks = [
  { label: 'Privacy', href: '#privacy' },
  { label: 'Terms', href: '#terms' },
  { label: 'Refund Policy', href: '#refund-policy' },
] as const;

export function AccountMenu({
  avatar,
  current,
}: {
  avatar?: string;
  current: boolean;
}) {
  const router = useRouter();
  const { profile, user } = useAccountSession();
  const [open, setOpen] = useState(false);
  const [legalOpen, setLegalOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [compact, setCompact] = useState(false);
  const [menuWidth, setMenuWidth] = useState<number | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeTimer = useRef<number | null>(null);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 1023px)');
    const sync = () => setCompact(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const syncWidth = () => {
      const rail = triggerRef.current?.closest('.app-rail') as HTMLElement | null;
      const width = rail?.getBoundingClientRect().width ?? 0;
      // Only lock to the rail when it is expanded; icon-rail is too narrow for this menu.
      setMenuWidth(width >= 160 ? Math.round(width) : null);
    };

    syncWidth();
    window.addEventListener('resize', syncWidth);

    const rail = triggerRef.current?.closest('.app-rail');
    const observer = typeof ResizeObserver !== 'undefined' && rail
      ? new ResizeObserver(syncWidth)
      : null;
    if (rail && observer) observer.observe(rail);

    return () => {
      window.removeEventListener('resize', syncWidth);
      observer?.disconnect();
    };
  }, [compact, open]);

  useEffect(() => {
    if (!open) setLegalOpen(false);
  }, [open]);

  useEffect(() => () => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
  }, []);

  const name = profile?.displayName || profile?.username || user?.displayName || 'Account';
  const handle = profile?.username ? `@${profile.username}` : 'Complete your profile';

  function cancelClose() {
    if (closeTimer.current) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }

  function scheduleClose() {
    cancelClose();
    closeTimer.current = window.setTimeout(() => setOpen(false), 160);
  }

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOutAccount();
      setOpen(false);
      router.replace('/login');
    } catch {
      setSigningOut(false);
    }
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Anchor asChild>
        <button
          ref={triggerRef}
          className="app-rail__link"
          type="button"
          aria-label="Account menu"
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-current={current ? 'page' : undefined}
          onPointerEnter={() => {
            cancelClose();
            setOpen(true);
          }}
          onPointerLeave={scheduleClose}
          onPointerUp={(event) => {
            if (event.pointerType === 'mouse') return;
            cancelClose();
            setOpen((value) => !value);
          }}
        >
          <span className="app-rail__icon" aria-hidden="true">
            <span className="app-rail__avatar">
              {avatar ? <img src={avatar} alt="" /> : <User className="icon" />}
            </span>
          </span>
          <span className="app-rail__label">Account</span>
        </button>
      </Popover.Anchor>
      <Popover.Portal>
        <Popover.Content
          className="account-menu"
          side="top"
          align={compact ? 'end' : 'start'}
          sideOffset={10}
          alignOffset={0}
          collisionPadding={16}
          style={
            !compact && menuWidth
              ? ({ ['--account-menu-width']: `${menuWidth}px` } as CSSProperties)
              : undefined
          }
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onPointerEnter={cancelClose}
          onPointerLeave={scheduleClose}
        >
          <div className="account-menu__header">
            <span className="account-menu__avatar" aria-hidden="true">
              {avatar ? <img src={avatar} alt="" /> : <User className="icon" />}
            </span>
            <div className="account-menu__identity">
              <strong>{name}</strong>
              <span>{handle}</span>
            </div>
          </div>

          <div className="account-menu__section" role="group" aria-label="Account">
            <Link className="account-menu__item" href="/settings" onClick={() => setOpen(false)}>
              <Settings aria-hidden="true" />
              <span>Settings</span>
            </Link>
          </div>

          <div className="account-menu__section" role="group" aria-label="Help">
            <a className="account-menu__item" href="mailto:support@fortnitepathtopro.com">
              <Headphones aria-hidden="true" />
              <span>Support</span>
            </a>
            <a className="account-menu__item" href="#discord" onClick={(event) => event.preventDefault()}>
              <span className="account-menu__brand-icon" aria-hidden="true"><DiscordMark /></span>
              <span>Discord</span>
            </a>
            <a className="account-menu__item" href="#whats-new" onClick={(event) => event.preventDefault()}>
              <Newspaper className="account-menu__whats-new" aria-hidden="true" />
              <span>What&apos;s new</span>
            </a>
            <button
              className="account-menu__item account-menu__item--legal"
              type="button"
              aria-expanded={legalOpen}
              onClick={() => setLegalOpen((value) => !value)}
            >
              <FileText aria-hidden="true" />
              <span>Legal</span>
              <ChevronDown className="account-menu__chevron" data-open={legalOpen || undefined} aria-hidden="true" />
            </button>
            {legalOpen ? (
              <nav className="account-menu__legal" aria-label="Legal">
                {legalLinks.map((item) => (
                  <a
                    key={item.href}
                    className="account-menu__legal-link"
                    href={item.href}
                    onClick={(event) => event.preventDefault()}
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
            ) : null}
          </div>

          <div className="account-menu__section" role="group" aria-label="Session">
            <button
              className="account-menu__item"
              type="button"
              disabled={signingOut}
              onClick={() => void signOut()}
            >
              <LogOut aria-hidden="true" />
              <span>{signingOut ? 'Signing out…' : 'Sign Out'}</span>
            </button>
          </div>

          <div className="account-menu__credit">
            <span>Developed By</span>
            <a
              className="account-menu__credit-link"
              href="https://x.com/WrenchDevelops"
              target="_blank"
              rel="noreferrer"
            >
              <span className="account-menu__credit-mark" aria-hidden="true"><XMark /></span>
              <span>WrenchDevelops</span>
            </a>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
