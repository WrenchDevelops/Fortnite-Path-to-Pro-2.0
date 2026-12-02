import { canonicalRegion, regions, roles, skills } from '../profile/options';

export const regionAliases: { region: (typeof regions)[number]; token: string; short: string; phrases: string[] }[] = [
  { region: 'Europe — EU', token: 'eu', short: 'EU', phrases: ['europe', 'eu'] },
  { region: 'North America East — NAE', token: 'nae', short: 'NAE', phrases: ['north america east', 'na east', 'nae'] },
  { region: 'North America East — NAE', token: 'nac', short: 'NAE', phrases: ['north america central', 'na central', 'nac'] },
  { region: 'North America West — NAW', token: 'naw', short: 'NAW', phrases: ['north america west', 'na west', 'naw'] },
  { region: 'Brazil — BR', token: 'br', short: 'BR', phrases: ['brazil', 'br'] },
  { region: 'Asia — ASIA', token: 'asia', short: 'ASIA', phrases: ['asia'] },
  { region: 'Oceania — OCE', token: 'oce', short: 'OCE', phrases: ['oceania', 'oce'] },
  { region: 'Middle East — ME', token: 'me', short: 'ME', phrases: ['middle east', 'me'] },
];

export const roleAliases: { role: (typeof roles)[number]; token: string }[] = [
  { role: 'IGL', token: 'igl' },
  { role: 'Fragger', token: 'fragger' },
  { role: 'Support', token: 'support' },
];

export const skillAliases: { skill: (typeof skills)[number]; token: string; phrases: string[] }[] = [
  { skill: 'Game Sense', token: 'gamesense', phrases: ['game sense', 'gamesense'] },
  { skill: 'Mechanics', token: 'mechanics', phrases: ['mechanics'] },
  { skill: 'Aim', token: 'aim', phrases: ['aim'] },
];

export function regionTokens(region: string) {
  const canonical = canonicalRegion(region);
  return regionAliases.filter((item) => item.region === canonical).map((item) => item.token);
}

export function regionToken(region: string) {
  return regionTokens(region)[0] ?? '';
}

export function regionLabel(region: string) {
  const canonical = canonicalRegion(region);
  return regionAliases.find((item) => item.region === canonical)?.short || canonical || region;
}

export function normalizeSearchText(value: string) {
  return value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9+]+/g, ' ').replace(/\s+/g, ' ').trim();
}
