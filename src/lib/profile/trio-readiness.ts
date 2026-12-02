import { fortniteTrackerUrl } from './banner';
import { parsePowerRanking } from './options';

export type TrioReadinessProfile = {
  powerRanking?: string | null;
  trackerUrl?: string | null;
};

export type TrioFinderGap = 'pr' | 'tracker';

/** True when the player has submitted a parseable power ranking. */
export function hasSubmittedPr(profile: TrioReadinessProfile) {
  return parsePowerRanking(profile.powerRanking) !== null;
}

/** True when the profile has a valid Fortnite Tracker profile link. */
export function hasValidFortniteTracker(profile: TrioReadinessProfile) {
  return Boolean(fortniteTrackerUrl(profile.trackerUrl));
}

/** Trio Finder participation requires both a submitted PR and a valid tracker link. */
export function trioFinderReady(profile: TrioReadinessProfile) {
  return hasSubmittedPr(profile) && hasValidFortniteTracker(profile);
}

export function trioFinderGaps(profile: TrioReadinessProfile): TrioFinderGap[] {
  const gaps: TrioFinderGap[] = [];
  if (!hasSubmittedPr(profile)) gaps.push('pr');
  if (!hasValidFortniteTracker(profile)) gaps.push('tracker');
  return gaps;
}

export function trioFinderRequirementError(profile: TrioReadinessProfile) {
  const gaps = trioFinderGaps(profile);
  if (!gaps.length) return '';
  if (gaps.length === 2) {
    return 'Submit your PR and add a valid Fortnite Tracker link before joining Trio Finder.';
  }
  if (gaps[0] === 'pr') return 'Submit your PR before joining Trio Finder.';
  return 'Add a valid Fortnite Tracker link before joining Trio Finder.';
}

export function trioFinderGuideCopy(profile: TrioReadinessProfile) {
  const gaps = trioFinderGaps(profile);
  if (!gaps.length) return '';
  if (gaps.length === 2) {
    return 'Trio Finder needs your PR and a valid Fortnite Tracker link before other players can find you.';
  }
  if (gaps[0] === 'pr') {
    return 'Trio Finder needs your submitted PR before other players can find you.';
  }
  return 'Trio Finder needs a valid Fortnite Tracker link before other players can find you.';
}

/** Send incomplete profiles to the place they can finish the missing requirement. */
export function trioFinderCompletionHref(profile: TrioReadinessProfile) {
  const gaps = trioFinderGaps(profile);
  if (gaps.includes('pr') && !gaps.includes('tracker')) return '/settings/about';
  return '/settings/connected-accounts#fortnite-tracker';
}

export function trioFinderCompletionLabel(profile: TrioReadinessProfile) {
  const gaps = trioFinderGaps(profile);
  if (gaps.length === 2) return 'Add PR and Tracker link';
  if (gaps[0] === 'pr') return 'Submit your PR';
  return 'Add Fortnite Tracker link';
}
