import { ArrowRight, Home, Menu, Palette, Shapes } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '../components/ui/Button';
import { NavItem } from '../components/ui/NavItem';
import { NavBrand, NavDivider, NavigationBar } from '../components/ui/NavigationBar';
import logoUrl from '../assets/path-to-pro-logo.png';
import { toolkitPath, toolkitRoot } from './shared';

type ToolkitLink = {
  slug: string;
  label: string;
  navigationLabel?: string;
  description: string;
  Icon: LucideIcon;
};

export type ToolkitGroup = {
  label: string;
  pages: readonly ToolkitLink[];
};

export function ToolkitBrand() {
  return (
    <NavBrand mark={<img className="kit-brand-logo" src={logoUrl.src} alt="" width={logoUrl.width} height={logoUrl.height} />}>
      Path to Pro
    </NavBrand>
  );
}

function BrandLink() {
  return (
    <a href={toolkitRoot} className="kit-site__brand" aria-label="Path to Pro toolkit overview">
      <ToolkitBrand />
    </a>
  );
}

const referenceSlugs = new Set(['icons', 'geometry', 'navigation']);

const productPages = [
  { href: '/login', label: 'Login' },
  { href: '/onboarding', label: 'Onboarding' },
  { href: '/discover', label: 'Discovery' },
  { href: '/shop', label: 'Cart' },
] as const;

function PageLinks({ groups, current }: { groups: readonly ToolkitGroup[]; current: string }) {
  const referencePages = groups.flatMap(({ pages }) => pages).filter(({ slug }) => referenceSlugs.has(slug));

  function renderLink({ slug, label, navigationLabel, Icon }: ToolkitLink) {
    return (
      <NavItem key={slug} href={toolkitPath(slug)} icon={<Icon />} aria-label={navigationLabel ? label : undefined}
        aria-current={slug === current ? 'page' : undefined}>
        {navigationLabel ?? label}
      </NavItem>
    );
  }

  return (
    <NavigationBar
      className="kit-site__side-nav"
      aria-label="Toolkit pages"
      orientation="vertical"
      actions={<div className="kit-site__reference-links" role="group" aria-label="Reference pages">
        {referencePages.map(renderLink)}
      </div>}
    >
      <NavItem href={toolkitRoot} icon={<Home />} aria-current={current === '' ? 'page' : undefined}>Overview</NavItem>
      {groups.map(({ label, pages }) => (
        <div className="kit-site__link-group" role="group" aria-label={label} key={label}>
          <p className="type-caption" aria-hidden="true">{label}</p>
          {pages.filter(({ slug }) => !referenceSlugs.has(slug)).map(renderLink)}
        </div>
      ))}
    </NavigationBar>
  );
}

export function ToolkitShell({ groups, current, children }: {
  groups: readonly ToolkitGroup[]; current: string; children: ReactNode;
}) {
  return (
    <div className="kit-site">
      <a className="kit-site__skip type-link" href="#kit-main">Skip to content</a>
      <aside className="kit-site__sidebar" aria-label="Toolkit sidebar">
        <BrandLink />
        <PageLinks groups={groups} current={current} />
      </aside>
      <div className="kit-site__body">
        <header className="kit-site__topbar">
          <div className="kit-site__topbar-inner">
            <div className="kit-site__mobile-brand"><BrandLink /></div>
            <NavigationBar className="kit-site__top-nav" aria-label="Toolkit and product pages">
              <NavItem href={toolkitRoot} aria-current={current === '' ? 'page' : undefined}>Overview</NavItem>
              {groups.map(({ label, pages }) => {
                const landing = pages[0].slug;
                const inGroup = pages.some(({ slug }) => slug === current);

                return (
                  <NavItem key={label} href={toolkitPath(landing)} data-current-group={inGroup || undefined}
                    aria-current={current === landing ? 'page' : undefined}>
                    {label}
                  </NavItem>
                );
              })}
              <NavDivider />
              {productPages.map(({ href, label }) => (
                <NavItem key={href} href={href}>{label}</NavItem>
              ))}
            </NavigationBar>
          </div>
        </header>
        <main className="kit" id="kit-main" tabIndex={-1}>{children}</main>
      </div>
      <NavigationBar className="kit-site__bottom-nav" aria-label="Compact toolkit navigation">
        <NavItem href={toolkitRoot} iconOnly icon={<Home />} aria-label="Overview" title="Overview"
          aria-current={current === '' ? 'page' : undefined} />
        {groups.map(({ label, pages }, index) => {
          const landing = pages[0].slug;
          const Icon = index === 0 ? Palette : Shapes;

          return (
            <NavItem key={label} href={toolkitPath(landing)} iconOnly icon={<Icon />} aria-label={label} title={label}
              aria-current={current === landing ? 'page' : undefined}
              data-current-group={pages.some(({ slug }) => slug === current) || undefined} />
          );
        })}
        <Button className="kit-site__page-picker" variant="icon-only" aria-label="Toolkit pages"
          title="Toolkit pages" popoverTarget="toolkit-page-picker" leadingIcon={<Menu />} />
      </NavigationBar>
      <div className="kit-site__mobile-pages" id="toolkit-page-picker" popover="auto">
        <PageLinks groups={groups} current={current} />
      </div>
    </div>
  );
}

export function ToolkitOverview({ groups }: { groups: readonly ToolkitGroup[] }) {
  return (
    <>
      <header className="kit-header">
        <h1 className="type-display">Design toolkit</h1>
        <p className="type-body">Browse the Path to Pro foundations and try the components in your browser.</p>
      </header>
      <div className="kit-directory">
        {groups.map(({ label, pages }) => (
          <section className="kit-directory__group" key={label} aria-label={label}>
            <h2 className="type-section">{label}</h2>
            <ul>
              {pages.map(({ slug, label: pageLabel, description, Icon }) => (
                <li key={slug}>
                  <NavItem className="kit-directory__link" href={toolkitPath(slug)} icon={<Icon />}>
                    <span className="kit-directory__copy">
                      <span className="type-label">{pageLabel}</span>
                      <span className="type-caption">{description}</span>
                    </span>
                    <ArrowRight className="icon icon--small" aria-hidden="true" />
                  </NavItem>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
