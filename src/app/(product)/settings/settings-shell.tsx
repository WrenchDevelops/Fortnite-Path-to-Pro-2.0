'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import { ChevronDown, LogOut, Search, Settings, UserRound } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Button } from '../../../components/ui/Button';
import { signOutAccount } from '../../../lib/account/client';
import { Tooltip } from '../../../components/ui/Tooltip';
import { AnimatedNavigationHighlight, SettingsPageTransition } from '../../../components/motion/SettingsMotion';
import { settingsEase } from '../../../components/motion/settings-motion';
import { useDiscoverySearch } from '../../../components/search/discovery-search';
import { settingsGroupFor, settingsGroups, settingsSectionOrder, settingsTitle } from './settings-nav';

const reportDirtyContext = createContext<(dirty: boolean) => void>(() => {});

export function useReportSettingsDirty() {
  return useContext(reportDirtyContext);
}

export function SettingsShell({ children }: { children: ReactNode }) {
  const { openSearch } = useDiscoverySearch();
  const pathname = usePathname();
  const section = pathname.match(/\/settings\/([^/]+)/)?.[1] ?? 'about';
  const title = settingsTitle(section);
  const activeGroup = settingsGroupFor(section);
  const reduced = useReducedMotion() === true;
  const router = useRouter();
  const previousSection = useRef(section);
  const dirtyRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<Record<string, boolean>>({ Profile: true, Account: true, Preferences: true });
  const reportDirty = useCallback((dirty: boolean) => { dirtyRef.current = dirty; }, []);
  const direction: 1 | -1 = settingsSectionOrder.indexOf(section) >= settingsSectionOrder.indexOf(previousSection.current) ? 1 : -1;

  useEffect(() => {
    previousSection.current = section;
  }, [section]);

  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => { if (dirtyRef.current) event.preventDefault(); };
    const onLink = (event: MouseEvent) => {
      const anchor = (event.target as Element).closest('a[href]');
      if (dirtyRef.current && anchor && !window.confirm('Discard unsaved changes?')) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', handler);
    document.addEventListener('click', onLink, true);
    return () => {
      window.removeEventListener('beforeunload', handler);
      document.removeEventListener('click', onLink, true);
    };
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [section]);

  function openSection(next: string, control?: HTMLSelectElement) {
    if (next === section) return;
    if (dirtyRef.current && !window.confirm('Discard unsaved changes?')) {
      if (control) control.value = section;
      return;
    }
    router.push(`/settings/${next}`);
  }

  const page = (
    <SettingsPageTransition key={section} direction={direction}>
      {children}
    </SettingsPageTransition>
  );

  return (
    <MotionConfig reducedMotion="user">
      <reportDirtyContext.Provider value={reportDirty}>
        <div className="settings-layout">
          <aside className="settings-nav" aria-label="Settings navigation">
            <div className="settings-nav__title">Settings</div>
            <nav>
              {settingsGroups.map((group) => {
                const expanded = open[group.name];
                const Icon = group.icon;
                return (
                  <div className="settings-group" key={group.name}>
                    <button className="settings-group__toggle" type="button" aria-expanded={expanded} onClick={() => setOpen((current) => ({ ...current, [group.name]: !current[group.name] }))}>
                      <Icon size={17} aria-hidden="true" />
                      <span>{group.name}</span>
                      <motion.span className="settings-group__chevron" animate={{ rotate: expanded ? 180 : 0 }} transition={reduced ? { duration: 0 } : { duration: 0.2, ease: settingsEase }}>
                        <ChevronDown size={16} aria-hidden="true" />
                      </motion.span>
                    </button>
                    <div className={`settings-group__collapse${expanded ? ' is-open' : ''}`} inert={!expanded ? true : undefined}>
                      <div>
                        <ul>
                          {group.items.map(([key, label]) => {
                            const active = section === key;
                            return (
                              <li key={key}>
                                <Link href={`/settings/${key}`} aria-current={active ? 'page' : undefined}>
                                  {active && <AnimatedNavigationHighlight layoutId="settings-nav-highlight" className="settings-nav__highlight" />}
                                  <span>{label}</span>
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    </div>
                  </div>
                );
              })}
            </nav>
            <SettingsLogOut dirtyRef={dirtyRef} />
          </aside>
          <section className="settings-panel">
            <header className="settings-panel__header">
              <UserRound size={18} aria-hidden="true" />
              <div className="settings-panel__title">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.h1
                    key={title}
                    initial={{ y: 8, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -8, opacity: 0 }}
                    transition={{ duration: reduced ? 0 : 0.14, ease: settingsEase }}
                  >
                    {title}
                  </motion.h1>
                </AnimatePresence>
              </div>
            </header>
            <div className="settings-mobile">
              <div className="settings-mobile__bar">
                <div className="settings-mobile__title"><Settings size={18} aria-hidden="true" /><span>Settings</span></div>
                <Tooltip label="Search">
                  <button type="button" className="settings-mobile__search" aria-label="Search" aria-keyshortcuts="Control+K Meta+K" onClick={() => openSearch()}><Search size={20} aria-hidden="true" /></button>
                </Tooltip>
              </div>
              <nav className="settings-mobile__tabs" aria-label="Settings categories">
                {settingsGroups.map((group) => {
                  const current = group.name === activeGroup.name;
                  return (
                    <Link key={group.name} href={`/settings/${current ? section : group.items[0][0]}`} aria-current={current ? 'page' : undefined}>
                      {group.name}
                      {current && <AnimatedNavigationHighlight layoutId="settings-mobile-tab" className="settings-mobile__indicator" />}
                    </Link>
                  );
                })}
              </nav>
              <div className="settings-mobile__picker">
                <label className="sr-only" htmlFor="settings-section">Settings section</label>
                <select id="settings-section" value={activeGroup.items.some(([key]) => key === section) ? section : ''} onChange={(event) => openSection(event.currentTarget.value, event.currentTarget)}>
                  {activeGroup.items.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
                <ChevronDown size={18} aria-hidden="true" />
              </div>
              <SettingsLogOut dirtyRef={dirtyRef} />
            </div>
            <div className="settings-panel__scroll" ref={scrollRef}>
              <div className="settings-stage">
                <AnimatePresence mode="wait" initial={false}>{page}</AnimatePresence>
              </div>
            </div>
          </section>
        </div>
      </reportDirtyContext.Provider>
    </MotionConfig>
  );
}

function SettingsLogOut({ dirtyRef }: { dirtyRef: RefObject<boolean> }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function logOut() {
    if (pending) return;
    if (dirtyRef.current && !window.confirm('Discard unsaved changes?')) return;
    setPending(true);
    setError('');
    try {
      await signOutAccount();
      router.replace('/login');
    } catch {
      setError('Could not log out. Check your connection and try again.');
      setPending(false);
    }
  }

  return (
    <div className="settings-logout">
      <Button variant="destructive" leadingIcon={<LogOut />} loading={pending} onClick={() => void logOut()}>Log out</Button>
      {error && <p className="settings-error" role="alert">{error}</p>}
    </div>
  );
}
