import 'server-only';
import { getFirestore, FieldValue, type QueryDocumentSnapshot } from 'firebase-admin/firestore';
import { getFirebaseAdminApp } from '../firebase-admin';

export type IndexMatch = {
  slug: string;
  lessonId: string;
  timestamp: number | null;
  semantic: number;
  keyword: number;
  kind: string;
  score: number;
  reason: string;
};
const queries = new Map<string, { expires: number; value: Promise<number[]> }>();
const stop = new Set('a an and are at be become better can could do for how i improve in is it me more my no of on or the to what where win with your'.split(' '));
const concepts = [
  ['endgame', 'end', 'late', 'final'],
  ['positioning', 'position', 'rotation', 'rotations', 'rotate', 'rotating'],
  ['fight', 'fights', 'fighting', 'combat'],
  ['aim', 'accuracy', 'shooting'],
  ['build', 'building', 'piece', 'editing', 'edit'],
  ['surge', 'threshold', 'damage'],
  ['angle', 'angles', 'peek', 'peeks', 'peak', 'peaks', 'peeking', 'peaking'],
  ['right', 'rh', 'offhand', 'advantage', 'advantaged', 'wide', 'swing', 'swinging'],
];
const topicHints: { keys: string[]; phrases: RegExp[]; related: string[]; label: string }[] = [
  {
    keys: ['angle', 'angles', 'peek', 'peeks', 'peak', 'peaks', 'peeking', 'peaking'],
    phrases: [
      /right[-\s]?hand\s+pea[kc]s?\b/i,
      /\bpea[kc](?:ing)?\s+angles?\b/i,
      /\bbetter\s+angles?\b/i,
      /\bthis\s+angle\b/i,
      /\bholding\s+(?:an?\s+)?angles?\b/i,
      /\badvantaged?\s+pea[kc]s?\b/i,
      /\bwide\s+pea[kc]s?\b/i,
      /\bfighting\s+angles?\b/i,
      /\bswitch(?:ing)?\s+angles?\b/i,
    ],
    related: ['peek', 'peeks', 'peak', 'peaks', 'angle', 'angles', 'advantage', 'advantaged', 'wide', 'swing', 'position', 'positioning'],
    label: 'fighting angles and peeks',
  },
  {
    keys: ['rotation', 'rotations', 'rotate', 'rotating', 'endgame', 'end', 'late', 'final'],
    phrases: [/final\s+zone/i, /late\s+game/i, /end\s*game/i],
    related: ['rotation', 'rotations', 'zone', 'endgame', 'position', 'positioning', 'move', 'safety'],
    label: 'endgame movement and positioning',
  },
  {
    keys: ['surge', 'storm'],
    phrases: [/storm\s+surge/i, /surge\s+threshold/i],
    related: ['storm', 'surge', 'threshold', 'damage', 'zone'],
    label: 'storm surge and zone damage',
  },
];
function hasWord(text: string, token: string) {
  return new RegExp(`(?:^|[^a-z0-9])${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:[^a-z0-9]|$)`, 'i').test(text);
}
export function words(text: string) { return [...new Set((text.toLowerCase().match(/[a-z0-9]+/g) || []).filter(word => word.length > 1 && !stop.has(word)))]; }
function trigrams(word: string) { return word.length < 4 ? [] : Array.from({ length: word.length - 2 }, (_, i) => word.slice(i, i + 3)); }
function matchWord(a: string, b: string) {
  if (a === b || (a.length >= 5 && b.startsWith(a))) return 1;
  if (concepts.some(group => group.includes(a) && group.includes(b))) return .7;
  const x = new Set(trigrams(a)), y = new Set(trigrams(b));
  if (!x.size || !y.size || Math.abs(a.length - b.length) > 2) return 0;
  return [...x].filter(part => y.has(part)).length / Math.max(x.size, y.size) >= .5 ? .65 : 0;
}
export function lexicalScore(query: string[], content: string) {
  const target = words(content);
  if (!query.length || !target.length) return 0;
  return query.reduce((total, term) => total + Math.max(0, ...target.map(word => matchWord(term, word))), 0) / query.length;
}
function topicContext(terms: string[], text: string) {
  const lower = text.toLowerCase();
  const hints = topicHints.filter(hint => terms.some(term => hint.keys.includes(term)));
  if (!hints.length) {
    const relatedHits = terms.filter(term => hasWord(lower, term)).length;
    return { score: relatedHits ? Math.min(1, relatedHits / terms.length) : 0, label: '' };
  }
  let best = { score: 0, label: '' };
  for (const hint of hints) {
    const phrase = hint.phrases.some(pattern => pattern.test(text));
    const queryAnchor = terms.some(term => hint.keys.includes(term) && hasWord(lower, term));
    const related = hint.related.filter(token => hasWord(lower, token)).length;
    // Incidental words like "right here" must not count as angle/peek evidence.
    const score = Math.min(1, (phrase ? .75 : 0) + (queryAnchor ? .2 : 0) + related * .06);
    const label = phrase || (queryAnchor && related >= 2) ? hint.label : '';
    if (score > best.score) best = { score, label };
  }
  return best;
}
function reasonFor(terms: string[], kind: string, keyword: number, topicLabel: string, titleScore: number) {
  if (titleScore >= .6) return 'Matches your search in the lesson title';
  if (topicLabel) return `Covers ${topicLabel}`;
  if (kind === 'transcript' && keyword >= .6) return 'Covers this topic in the video';
  if (kind === 'note' && keyword >= .6) return 'Covers this topic in the lesson notes';
  if (keyword >= .6) return 'Directly matches your search';
  if (terms.length) return 'Related to your search';
  return 'Related lesson';
}
function segmentScore(input: { kind: string; semantic: number; keyword: number; topic: number; titleScore: number }) {
  const kindBoost = input.kind === 'title' ? .12 : input.kind === 'transcript' ? .08 : input.kind === 'note' ? .04 : 0;
  const titleBoost = input.titleScore >= .6 ? .18 : input.titleScore * .08;
  // Prefer direct lexical / topic evidence over loose semantic neighbors.
  return input.keyword * .42 + input.topic * .36 + input.semantic * .12 + kindBoost + titleBoost;
}
async function queryVector(text: string) {
  const key = text.trim().toLowerCase();
  const cached = queries.get(key);
  if (cached && cached.expires > Date.now()) return cached.value;
  if (queries.size >= 128) queries.delete(queries.keys().next().value!);
  const value = import('../../../scripts/search-embeddings.mjs').then(({ embed }) => embed([key])).then(rows => rows[0]);
  queries.set(key, { expires: Date.now() + 5 * 60_000, value });
  try { return await value; } catch (error) { queries.delete(key); throw error; }
}
function splitIndexedText(text: string) {
  const idx = text.indexOf('. ');
  if (idx < 0) return { head: text, body: text };
  return { head: text.slice(0, idx), body: text.slice(idx + 2) };
}
function parse(doc: QueryDocumentSnapshot, semantic: number, keyword: number, terms: string[]): IndexMatch | null {
  const data = doc.data();
  if (typeof data.slug !== 'string' || typeof data.lessonId !== 'string') return null;
  const text = String(data.searchText || '');
  const { head, body } = splitIndexedText(text);
  const kind = typeof data.kind === 'string' ? data.kind : 'transcript';
  // Score the lesson body so the course-title prefix does not match every lesson.
  const topic = topicContext(terms, body);
  const titleScore = lexicalScore(terms, head);
  const score = segmentScore({ kind, semantic, keyword, topic: topic.score, titleScore: titleScore * .5 });
  return {
    slug: data.slug,
    lessonId: data.lessonId,
    timestamp: typeof data.timestamp === 'number' && data.timestamp >= 0 ? data.timestamp : null,
    semantic,
    keyword,
    kind,
    score,
    reason: reasonFor(terms, kind, keyword, topic.label, titleScore),
  };
}
export type IndexResult = { matches: IndexMatch[]; degraded: boolean };
const results = new Map<string, { expires: number; value: Promise<IndexResult> }>();
export async function indexMatches(text: string): Promise<IndexResult> {
  const key = text.trim().toLowerCase();
  const existing = results.get(key);
  if (existing && existing.expires > Date.now()) return existing.value;
  if (results.size >= 128) results.delete(results.keys().next().value!);
  const value = fetchIndexMatches(text);
  results.set(key, { expires: Date.now() + 30_000, value });
  try { const result = await value; if (result.degraded) results.delete(key); return result; } catch (error) { results.delete(key); throw error; }
}
function relevantEnough(match: IndexMatch, terms: string[]) {
  if (match.score < .48) return false;
  // Drop loose semantic neighbors that never mention the query topic directly.
  if (match.keyword < .55 && match.semantic < .5) return false;
  if (match.keyword < .6 && match.semantic < .45 && !match.reason.startsWith('Covers ')) return false;
  // For precise tactical queries, require a direct word or strong topical phrase.
  if (terms.some(term => ['angle', 'angles', 'peek', 'peeks', 'peak', 'peaks'].includes(term))) {
    if (match.keyword < .6 && !match.reason.startsWith('Covers ')) return false;
  }
  return true;
}
async function fetchIndexMatches(text: string): Promise<IndexResult> {
  const terms = words(text);
  if (!terms.length) return { matches: [], degraded: false };
  const col = getFirestore(getFirebaseAdminApp()).collection('masterclassSearchSegments');
  const anchors = [...new Set(terms.flatMap(word => [`w:${word}`, ...trigrams(word).map(part => `g:${part}`), ...concepts.filter(group => group.includes(word)).flatMap(group => group.map(alias => `w:${alias}`))]))].slice(0, 30);
  const [vectorResult, keywordResult, statusResult] = await Promise.allSettled([
    queryVector(text).then(vector => col.findNearest({ vectorField: 'embedding', queryVector: FieldValue.vector(vector), limit: 80, distanceMeasure: 'COSINE', distanceResultField: 'distance', distanceThreshold: .58 }).get()),
    col.where('searchTokens', 'array-contains-any', anchors).limit(300).get(),
    col.firestore.collection('searchSystem').doc('index-status').get(),
  ]);
  const vectors = vectorResult.status === 'fulfilled' ? vectorResult.value.docs : [];
  const keywords = keywordResult.status === 'fulfilled' ? keywordResult.value.docs : [];
  const degraded = vectorResult.status === 'rejected' || keywordResult.status === 'rejected' || statusResult.status === 'rejected' || (statusResult.status === 'fulfilled' && statusResult.value.get('state') !== 'ready');
  if (vectorResult.status === 'rejected') console.error('Vector search failed:', vectorResult.reason instanceof Error ? vectorResult.reason.message : 'Unknown error');
  if (keywordResult.status === 'rejected') console.error('Keyword search failed:', keywordResult.reason instanceof Error ? keywordResult.reason.message : 'Unknown error');
  const segments = new Map<string, IndexMatch>();
  for (const doc of vectors) {
    const distance = doc.get('distance');
    if (typeof distance !== 'number') continue;
    const { body } = splitIndexedText(String(doc.get('searchText') || ''));
    const match = parse(doc, 1 - distance, lexicalScore(terms, body), terms);
    if (!match || !relevantEnough(match, terms)) continue;
    const previous = segments.get(doc.id);
    if (!previous || match.score > previous.score) segments.set(doc.id, match);
  }
  for (const doc of keywords) {
    const { body } = splitIndexedText(String(doc.get('searchText') || ''));
    const keyword = lexicalScore(terms, body);
    if (keyword < .6) continue;
    const previous = segments.get(doc.id);
    const match = parse(doc, previous?.semantic || 0, Math.max(keyword, previous?.keyword || 0), terms);
    if (!match || !relevantEnough(match, terms)) continue;
    if (!previous || match.score > previous.score) segments.set(doc.id, match);
  }
  // One result per lesson: keep the strongest segment and its timestamp.
  const byLesson = new Map<string, IndexMatch>();
  for (const match of segments.values()) {
    const key = `${match.slug}:${match.lessonId}`;
    const previous = byLesson.get(key);
    if (!previous || match.score > previous.score) byLesson.set(key, match);
  }
  return { matches: [...byLesson.values()].sort((a, b) => b.score - a.score || b.keyword - a.keyword || b.semantic - a.semantic), degraded };
}
