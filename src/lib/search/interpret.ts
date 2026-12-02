import { regionAliases, roleAliases, skillAliases, normalizeSearchText } from './player-terms';

export type InterpretedPlayerQuery = {
  region: string;
  role: string;
  skill: string;
  tokens: string[];
};

const regionPhrases = regionAliases
  .flatMap((item) => item.phrases.map((phrase) => ({ phrase, region: item.region, token: item.token })))
  .sort((a, b) => b.phrase.length - a.phrase.length);

const skillPhrases = skillAliases
  .flatMap((item) => item.phrases.map((phrase) => ({ phrase, skill: item.skill, token: item.token })))
  .sort((a, b) => b.phrase.length - a.phrase.length);

function consume(text: string, phrase: string) {
  const padded = ` ${text} `;
  const needle = ` ${phrase} `;
  const index = padded.indexOf(needle);
  if (index < 0) return null;
  const next = `${text.slice(0, index)} ${text.slice(index + phrase.length)}`.replace(/\s+/g, ' ').trim();
  return next;
}

/** Turns "NA Central Fragger" or "EU IGL" into the tokens stored on public profiles. */
export function interpretPlayerQuery(raw: string): InterpretedPlayerQuery {
  let text = normalizeSearchText(raw);
  const tokens: string[] = [];
  let region = '';
  let role = '';
  let skill = '';
  for (const item of regionPhrases) {
    if (region) break;
    const next = consume(text, item.phrase);
    if (next == null) continue;
    region = item.region;
    tokens.push(item.token);
    text = next;
  }
  for (const item of skillPhrases) {
    if (skill) break;
    const next = consume(text, item.phrase);
    if (next == null) continue;
    skill = item.skill;
    tokens.push(item.token);
    text = next;
  }
  for (const item of roleAliases) {
    if (role) break;
    const next = consume(text, item.token);
    if (next == null) continue;
    role = item.role;
    tokens.push(item.token);
    text = next;
  }
  for (const word of text.split(' ')) {
    if (word.length >= 2) tokens.push(word);
  }
  return { region, role, skill, tokens: [...new Set(tokens)] };
}

export function playerMatches(tokens: readonly string[], query: InterpretedPlayerQuery) {
  if (!query.tokens.length) return true;
  const available = new Set(tokens);
  return query.tokens.every((token) => available.has(token));
}
