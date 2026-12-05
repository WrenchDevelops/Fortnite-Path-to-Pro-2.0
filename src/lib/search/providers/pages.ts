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
  { title: 'Beginner Masterclass', href: '/beginner', detail: 'Beginner Fortnite course and lessons' },
  { title: 'Intermediate Masterclass', href: '/intermediate', detail: 'Intermediate Fortnite course and lessons' },
  { title: 'Advanced Masterclass', href: '/advanced', detail: 'Advanced Fortnite course and lessons' },
  { title: 'Fighting Masterclass', href: '/fighting', detail: 'Fighting, combat and piece control training' },
  { title: 'Coaching with Deckzee', href: '/coaching', detail: 'One on one Fortnite coaching' },
  { title: 'Learn', href: '/learn', detail: 'Masterclass lessons and learning' },
  { title: 'Trio Finder', href: '/trio', detail: 'Find and manage a competitive trio' },
  ...settingsGroups.flatMap(group => group.items.map(([slug, title]) => ({ title, href: `/settings/${slug}`, detail: `${group.name} settings` }))),
];
export function searchPages(query: string): SearchHit[] {
  const terms = query.toLowerCase().match(/[a-z0-9]+/g) || [];
  if (!terms.length) return [];
  return pages.filter(page => {
    const words = `${page.title} ${page.detail}`.toLowerCase().match(/[a-z0-9]+/g) || [];
    return terms.every(term => words.some(word => {
      const exact = word === term;
      const oneCharacterTypo = term.length >= 5 && word.length >= term.length - 1 && word.startsWith(term.slice(0, -1));
      return exact || oneCharacterTypo;
    }));
  })
    .map(page => ({ id: `page:${page.href}`, category: 'pages', title: page.title, href: page.href, image: null, images: [], detail: page.detail, actions: [] }));
}
