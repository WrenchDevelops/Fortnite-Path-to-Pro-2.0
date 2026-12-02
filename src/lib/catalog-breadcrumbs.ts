import { categories, type Category, type CategorySlug } from './categories';
import { siteAsset } from './site-assets';

export type CatalogBreadcrumbIcon = { kind: 'discovery' } | { kind: 'mark'; src: string };

export type CatalogBreadcrumbItem = {
  label: string;
  href: string | null;
  icon: CatalogBreadcrumbIcon | null;
};

const categoryMarks: Record<CategorySlug, string> = {
  beginner: siteAsset('/masterclasses/beginner.png'),
  intermediate: siteAsset('/masterclasses/intermediate.png'),
  advanced: siteAsset('/masterclasses/advanced.png'),
  fighting: siteAsset('/discover/fighting.png'),
  coaching: siteAsset('/creators/deckzee.png'),
};

function categoryIcon(slug: CategorySlug): CatalogBreadcrumbIcon {
  return { kind: 'mark', src: categoryMarks[slug] };
}

function titleCaseSegment(segment: string) {
  return segment
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function matchCategory(pathname: string): Category | null {
  return categories.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`)) ?? null;
}

/** Build catalog breadcrumb parents from the active route. The final page label may come from page context. */
export function catalogBreadcrumbTrail(pathname: string, pageLabel?: string | null): CatalogBreadcrumbItem[] {
  const discovery: CatalogBreadcrumbItem = { label: 'Discovery', href: '/discover', icon: { kind: 'discovery' } };
  const category = matchCategory(pathname);

  if (!category) {
    return [{ ...discovery, href: pathname === '/discover' ? null : discovery.href }];
  }

  const items: CatalogBreadcrumbItem[] = [discovery];
  const rest = pathname.slice(category.href.length);
  const nested = rest
    .split('/')
    .filter(Boolean)
    .map((segment) => titleCaseSegment(decodeURIComponent(segment)));

  if (nested.length === 0 && !pageLabel) {
    items.push({ label: category.label, href: null, icon: categoryIcon(category.slug) });
    return items;
  }

  items.push({ label: category.label, href: category.href, icon: categoryIcon(category.slug) });

  if (pageLabel) {
    items.push({ label: pageLabel, href: null, icon: null });
    return items;
  }

  nested.forEach((label, index) => {
    const isLast = index === nested.length - 1;
    const href = isLast ? null : `${category.href}/${rest.split('/').filter(Boolean).slice(0, index + 1).join('/')}`;
    items.push({ label, href, icon: null });
  });

  return items;
}