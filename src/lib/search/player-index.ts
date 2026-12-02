import type { LocalProfile } from '../profile/local-profile';
import { trioFinderReady } from '../profile/trio-readiness';
import { regionTokens, roleAliases, skillAliases, normalizeSearchText } from './player-terms';

export type PlayerIndexOptions = {
  onboardingComplete: boolean;
  profileVisibility?: string;
  discoverable?: boolean;
  searchHidden?: boolean;
};

export type PlayerSearchFields = {
  searchPublic: boolean;
  searchName: string;
  searchTokens: string[];
};

const tokenLimit = 40;

function addToken(tokens: Set<string>, value: string) {
  const token = normalizeSearchText(value).replace(/ /g, '');
  if (tokens.size >= tokenLimit || token.length < 2 || token.length > 40) return;
  tokens.add(token);
}

function addWords(tokens: Set<string>, value: string) {
  for (const word of normalizeSearchText(value).split(' ')) addToken(tokens, word);
}

function addPrefixes(tokens: Set<string>, value: string) {
  for (const word of normalizeSearchText(value).split(' ')) {
    const end = Math.min(word.length, 12);
    for (let size = 2; size < end; size += 1) addToken(tokens, word.slice(0, size));
  }
}

function compactStat(value: string) {
  const compact = value.toLowerCase().replace(/[^a-z0-9]/g, '');
  return compact;
}

/** Normalized fields stored on the account so search never downloads the user collection to the browser. */
export function playerSearchFields(profile: LocalProfile, options: PlayerIndexOptions): PlayerSearchFields {
  const hidden = !options.onboardingComplete || !profile.username || options.profileVisibility === 'private' || options.discoverable !== true || options.searchHidden === true || !trioFinderReady(profile);
  const name = normalizeSearchText(profile.displayName || profile.username || '').slice(0, 80);
  if (hidden) return { searchPublic: false, searchName: name, searchTokens: [] };
  const tokens = new Set<string>();
  addWords(tokens, profile.displayName || '');
  addWords(tokens, profile.username || '');
  for (const region of regionTokens(profile.region || '')) addToken(tokens, region);
  for (const role of [profile.mainRole, ...(profile.secondaryRoles || [])]) {
    const token = roleAliases.find((item) => item.role === role)?.token;
    if (token) addToken(tokens, token);
  }
  const skill = skillAliases.find((item) => item.skill === profile.strongSuit)?.token;
  if (skill) addToken(tokens, skill);
  if (profile.powerRanking) {
    addWords(tokens, profile.powerRanking);
    addToken(tokens, compactStat(profile.powerRanking));
    addToken(tokens, 'pr');
  }
  if (profile.competitiveEarnings) {
    addWords(tokens, profile.competitiveEarnings);
    addToken(tokens, compactStat(profile.competitiveEarnings));
  }
  if (profile.lookingForTrio) addToken(tokens, 'lft');
  addPrefixes(tokens, `${profile.displayName || ''} ${profile.username || ''}`);
  return { searchPublic: true, searchName: name, searchTokens: [...tokens] };
}
