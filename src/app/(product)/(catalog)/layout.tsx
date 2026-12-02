import type { ReactNode } from 'react';
import { CatalogBreadcrumbProvider } from '../../../components/shell/catalog-breadcrumb';
import { TopNav } from '../../../components/shell/TopNav';
import './catalog.css';

export default function CatalogLayout({ children }: { children: ReactNode }) {
  return (
    <CatalogBreadcrumbProvider>
      <section className="app-page-frame catalog">
        <TopNav />
        <div className="catalog__body">{children}</div>
      </section>
    </CatalogBreadcrumbProvider>
  );
}
