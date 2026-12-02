'use client';

import { useState, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { catalogBreadcrumbTrail } from '../../lib/catalog-breadcrumbs';
import { useAccountSession } from '../../lib/account/use-account';
import { Button } from '../ui/Button';
import { AccountLink } from './AccountLink';
import { AuthDialog, type AuthMode } from './AuthDialog';
import { CatalogBreadcrumb } from './CatalogBreadcrumb';
import { useCatalogBreadcrumbPageLabel } from './catalog-breadcrumb';
import './top-nav.css';

export function TopNav() {
  const pathname = usePathname();
  const pageLabel = useCatalogBreadcrumbPageLabel();
  const items = catalogBreadcrumbTrail(pathname, pageLabel);

  return (
    <header className="catalog-bar">
      <CatalogBreadcrumb items={items} />
      <CatalogAuth />
    </header>
  );
}

function CatalogAuth() {
  const { user, ready } = useAccountSession();
  const [mode, setMode] = useState<AuthMode | null>(null);
  const opener = useRef<HTMLButtonElement>(null);

  function close() {
    const target = opener.current;
    setMode(null);
    requestAnimationFrame(() => target?.focus());
  }

  return (
    <div className="catalog-bar__actions">
      {!ready ? <div className="catalog-bar__pending" aria-hidden="true" /> : user ? <AccountLink /> : (
        <>
          <Button
            variant="secondary"
            onClick={(event) => {
              opener.current = event.currentTarget;
              setMode('login');
            }}
          >
            Log in
          </Button>
          <Button
            onClick={(event) => {
              opener.current = event.currentTarget;
              setMode('create');
            }}
          >
            Sign up
          </Button>
        </>
      )}
      {mode ? <AuthDialog mode={mode} onClose={close} /> : null}
    </div>
  );
}