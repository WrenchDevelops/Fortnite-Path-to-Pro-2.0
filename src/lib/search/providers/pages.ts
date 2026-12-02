import 'server-only';
import { settingsGroups } from '../../../app/(product)/settings/settings-nav';
import type { SearchHit } from '../types';

const pages = [
  { title: 'Discovery', href: '/discover', detail: 'Explore masterclasses and coaching' },
  { title: 'Players', href: '/players', detail: 'Find players and teammates' },
  { title: 'Account', href: '/account', detail: 'Manage your account' },
  { title: 'Settings', href: '/settings', detail: 'Manage profile, account and preferences' },
  { title: 'Premium', href: '/premium', detail: 'Explore membership benefits' },
  { title: 'Shop', href: '/shop', detail: 'Browse masterclasses' },
  { title: 'Cart', href: '/cart', detail: 'Review purchases' },
  ...settingsGroups.flatMap(group => group.items.map(([slug, title]) => ({ title, href: `/settings/${slug}`, detail: `${group.name} settings` }))),
];
export function searchPages(query: string): SearchHit[] {
  const terms = query.toLowerCase().match(/[a-z0-9]+/g) || [];
  if (!terms.length) return [];
  return pages.filter(page => terms.every(term => `${page.title} ${page.detail}`.toLowerCase().includes(term)))
    .map(page => ({ id: `page:${page.href}`, category: 'pages', title: page.title, href: page.href, image: null, images: [], detail: page.detail, actions: [] }));
}
