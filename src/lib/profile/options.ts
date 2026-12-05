export const roles = ['IGL', 'Fragger', 'Support'] as const;
export const regions = ['Europe — EU', 'North America East — NAE', 'North America West — NAW', 'Brazil — BR', 'Asia — ASIA', 'Oceania — OCE', 'Middle East — ME'] as const;

/** Epic renamed NA Central to NA East. Stored profiles keep working under the current name. */
export function canonicalRegion(value: unknown) {
  if (typeof value !== 'string') return '';
  if (value === 'North America Central — NAC') return 'North America East — NAE';
  return value;
}
export const skills = ['Aim', 'Mechanics', 'Game Sense'] as const;
export const platforms = ['PC', 'PlayStation', 'Xbox'] as const;
export const inputs = ['Keyboard and mouse', 'Controller'] as const;
export const playstyles = ['Aggressive', 'Safe', "I don't mind"] as const;
export const languages = ['English', 'Spanish', 'Portuguese', 'French', 'German', 'Italian', 'Polish', 'Dutch', 'Turkish', 'Arabic', 'Russian', 'Japanese', 'Korean', 'Chinese'] as const;
export const OTHER_LANGUAGE = 'Other';

/** Keep custom language labels safe and distinct from the built-in choices. */
export function sanitizeOtherLanguages(value: unknown, preferredLanguage = '') {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value
    .filter((item): item is string => typeof item === 'string')
    .map(item => item.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 40))
    .filter(item => item && item !== 'None' && item !== OTHER_LANGUAGE && item !== preferredLanguage && !seen.has(item) && seen.add(item))
    .slice(0, 10);
}
export const playtimeLabels = ['Under 1 hour', ...Array.from({ length: 11 }, (_, i) => `${i + 1} ${i === 0 ? 'hour' : 'hours'}`), '12+ hours'];
export const pingLabels = [...Array.from({ length: 15 }, (_, i) => `${i * 5} ms`), '75+ ms'];
export const MIN_BIRTH_YEAR = 1996;
export const MAX_BIRTH_YEAR = 2014;
export const birthYearError = 'Enter a year from 1996 to 2014.';
export const PR_MAX = 100_000;
/** Players may change their submitted PR at most once every 14 days. */
export const PR_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000;
/** Shown wherever players submit or update their self-reported PR. */
export const POWER_RANKING_INTEGRITY_WARNING = 'Intentionally falsifying your PR will result in a permanent Trio Finder ban.';

export function invalidBirthYear(value: string) {
  return !/^\d+$/.test(value) || Number(value) < MIN_BIRTH_YEAR || Number(value) > MAX_BIRTH_YEAR;
}

/** Numeric PR for sorting and filters. Accepts commas and a trailing + for 100,000+. */
export function parsePowerRanking(value: unknown): number | null {
  const raw = typeof value === 'string' ? value.trim().replace(/,/g, '').replace(/\+$/, '') : typeof value === 'number' ? String(value) : '';
  if (!/^\d+$/.test(raw)) return null;
  const result = Number(raw);
  return Number.isSafeInteger(result) && result >= 0 ? result : null;
}

export function formatPowerRanking(value: number): string {
  const clamped = Math.max(0, Math.min(PR_MAX, Math.round(value)));
  const formatted = clamped.toLocaleString('en-US');
  return clamped >= PR_MAX ? `${formatted}+` : formatted;
}

/** True when two PR strings represent different submitted values. */
export function powerRankingChanged(current: unknown, next: unknown) {
  const left = parsePowerRanking(current);
  const right = parsePowerRanking(next);
  if (left === null && right === null) {
    const a = typeof current === 'string' ? current.trim() : '';
    const b = typeof next === 'string' ? next.trim() : '';
    return a !== b;
  }
  return left !== right;
}

/** Milliseconds for a stored PR update time (ISO string, epoch, Date, or Firestore timestamp). */
export function powerRankingUpdatedAtMillis(updatedAt: unknown): number | null {
  if (typeof updatedAt === 'number' && Number.isFinite(updatedAt) && updatedAt > 0) {
    return updatedAt < 10_000_000_000 ? updatedAt * 1000 : updatedAt;
  }
  if (typeof updatedAt === 'string') {
    const parsed = Date.parse(updatedAt);
    return Number.isNaN(parsed) ? null : parsed;
  }
  if (updatedAt instanceof Date) {
    const time = updatedAt.getTime();
    return Number.isNaN(time) ? null : time;
  }
  if (updatedAt && typeof updatedAt === 'object') {
    const record = updatedAt as { toDate?: () => Date; seconds?: number; _seconds?: number };
    if (typeof record.toDate === 'function') {
      const date = record.toDate();
      const time = date instanceof Date ? date.getTime() : NaN;
      return Number.isNaN(time) ? null : time;
    }
    const seconds = typeof record.seconds === 'number' ? record.seconds : record._seconds;
    if (typeof seconds === 'number' && Number.isFinite(seconds)) return seconds * 1000;
  }
  return null;
}

/** Timestamp when the next PR change is allowed, or null when an update is available now. */
export function powerRankingNextAvailableAt(updatedAt: unknown, now = Date.now()) {
  const millis = powerRankingUpdatedAtMillis(updatedAt);
  if (millis === null) return null;
  const next = millis + PR_COOLDOWN_MS;
  return next > now ? next : null;
}

export function formatPowerRankingAvailability(nextAvailableAt: number) {
  return new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(nextAvailableAt));
}

export function powerRankingCooldownMessage(nextAvailableAt: number) {
  return `You can update your PR again on ${formatPowerRankingAvailability(nextAvailableAt)}.`;
}

/** True when a submitted PR's 14-day cooldown has ended and an update prompt is due. */
export function shouldPromptPowerRankingUpdate(
  account: { powerRanking?: unknown; powerRankingUpdatedAt?: unknown; onboardingComplete?: boolean },
  now = Date.now(),
) {
  if (account.onboardingComplete === false) return false;
  if (parsePowerRanking(account.powerRanking) === null) return false;
  const updatedAt = powerRankingUpdatedAtMillis(account.powerRankingUpdatedAt);
  if (updatedAt === null) return false;
  return powerRankingNextAvailableAt(updatedAt, now) === null;
}

export function powerRankingUpdatedAtIso(updatedAt: unknown) {
  const millis = powerRankingUpdatedAtMillis(updatedAt);
  return millis === null ? '' : new Date(millis).toISOString();
}
