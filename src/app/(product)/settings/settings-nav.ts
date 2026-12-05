import { Folder, SlidersHorizontal, UserRound, type LucideIcon } from 'lucide-react';

export const settingsGroups: { name: string; icon: LucideIcon; items: [string, string][] }[] = [
  { name: 'Profile', icon: UserRound, items: [['about', 'About'], ['competitive-profile', 'Competitive profile']] },
  { name: 'Account', icon: Folder, items: [['connected-accounts', 'Sign-in accounts'], ['memberships', 'Memberships'], ['payment-methods', 'Payment methods'], ['security', 'Security']] },
  { name: 'Preferences', icon: SlidersHorizontal, items: [['notifications', 'Notifications'], ['privacy-safety', 'Privacy & safety'], ['blocked-accounts', 'Blocked accounts']] },
];

export const settingsSectionOrder = settingsGroups.flatMap((group) => group.items.map(([key]) => key));

export function settingsTitle(section: string) {
  return settingsGroups.flatMap((group) => group.items).find(([key]) => key === section)?.[1] || 'Settings';
}

export function settingsGroupFor(section: string) {
  return settingsGroups.find((group) => group.items.some(([key]) => key === section)) ?? settingsGroups[0];
}
