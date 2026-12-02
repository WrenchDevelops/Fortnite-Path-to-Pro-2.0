import Link from 'next/link';
import { ChevronRight, Compass } from 'lucide-react';
import type { CatalogBreadcrumbIcon, CatalogBreadcrumbItem } from '../../lib/catalog-breadcrumbs';
import './top-nav.css';

export function CatalogBreadcrumb({ items }: { items: CatalogBreadcrumbItem[] }) {
  return (
    <nav className="catalog-crumb" aria-label="Breadcrumb">
      <ol className="catalog-crumb__list">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="catalog-crumb__item">
              {index > 0 ? <span className="catalog-crumb__sep" aria-hidden="true"><ChevronRight /></span> : null}
              {item.href ? (
                <Link className="catalog-crumb__link" href={item.href}>
                  <CrumbIcon icon={item.icon} />
                  <span className="catalog-crumb__label">{item.label}</span>
                </Link>
              ) : (
                <span className={isLast ? 'catalog-crumb__current' : 'catalog-crumb__link'} aria-current={isLast ? 'page' : undefined}>
                  <CrumbIcon icon={item.icon} />
                  <span className="catalog-crumb__label">{item.label}</span>
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function CrumbIcon({ icon }: { icon: CatalogBreadcrumbIcon | null }) {
  if (!icon) return null;
  if (icon.kind === 'discovery') return <Compass className="catalog-crumb__icon" aria-hidden="true" />;
  return <img className="catalog-crumb__mark" src={icon.src} alt="" width={28} height={28} />;
}
