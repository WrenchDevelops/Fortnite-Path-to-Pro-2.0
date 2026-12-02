import { fortniteTrackerUrl } from './banner';
import { usernameError } from './local-profile';
import { canonicalRegion, invalidBirthYear, parsePowerRanking, regions, roles } from './options';

export type CompetitiveOnboardingProfile = {
  username?: string | null;
  region?: string | null;
  mainRole?: string | null;
  age?: string | null;
  powerRanking?: string | null;
  trackerUrl?: string | null;
};

export type CompetitiveOnboardingGap = 'username' | 'region' | 'mainRole' | 'age' | 'pr' | 'tracker';

export function hasCompetitiveRegion(profile: CompetitiveOnboardingProfile) {
  const region = canonicalRegion(profile.region);
  return regions.includes(region as (typeof regions)[number]);
}

export function hasCompetitiveMainRole(profile: CompetitiveOnboardingProfile) {
  return typeof profile.mainRole === 'string' && roles.includes(profile.mainRole as (typeof roles)[number]);
}

export function hasCompetitiveAge(profile: CompetitiveOnboardingProfile) {
  return typeof profile.age === 'string' && profile.age !== '' && !invalidBirthYear(profile.age);
}

export function hasCompetitiveUsername(profile: CompetitiveOnboardingProfile) {
  return typeof profile.username === 'string' && !usernameError(profile.username);
}

export function hasSubmittedPr(profile: CompetitiveOnboardingProfile) {
  return parsePowerRanking(profile.powerRanking) !== null;
}

export function hasValidFortniteTracker(profile: CompetitiveOnboardingProfile) {
  return Boolean(fortniteTrackerUrl(profile.trackerUrl));
}

/** Competitive player onboarding requires region, role, birth year, PR, and Fortnite Tracker. */
export function competitiveOnboardingReady(profile: CompetitiveOnboardingProfile) {
  return (
    hasCompetitiveUsername(profile)
    && hasCompetitiveRegion(profile)
    && hasCompetitiveMainRole(profile)
    && hasCompetitiveAge(profile)
    && hasSubmittedPr(profile)
    && hasValidFortniteTracker(profile)
  );
}

export function competitiveOnboardingGaps(profile: CompetitiveOnboardingProfile): CompetitiveOnboardingGap[] {
  const gaps: CompetitiveOnboardingGap[] = [];
  if (!hasCompetitiveUsername(profile)) gaps.push('username');
  if (!hasCompetitiveRegion(profile)) gaps.push('region');
  if (!hasCompetitiveMainRole(profile)) gaps.push('mainRole');
  if (!hasCompetitiveAge(profile)) gaps.push('age');
  if (!hasSubmittedPr(profile)) gaps.push('pr');
  if (!hasValidFortniteTracker(profile)) gaps.push('tracker');
  return gaps;
}

export function competitiveOnboardingRequirementError(profile: CompetitiveOnboardingProfile) {
  const gaps = competitiveOnboardingGaps(profile);
  if (!gaps.length) return '';
  const labels: Record<CompetitiveOnboardingGap, string> = {
    username: 'username',
    region: 'competitive region',
    mainRole: 'primary role',
    age: 'birth year',
    pr: 'PR',
    tracker: 'Fortnite Tracker link',
  };
  if (gaps.length === 1) return `Add your ${labels[gaps[0]]} to finish onboarding.`;
  if (gaps.length === 2) return `Add your ${labels[gaps[0]]} and ${labels[gaps[1]]} to finish onboarding.`;
  return 'Complete region, primary role, birth year, PR, and your Fortnite Tracker link to finish onboarding.';
}

const mandatoryStepKeys = new Set(['username', 'region', 'mainRole', 'powerRanking', 'trackerUrl', 'age']);

export function onboardingStepSatisfied(key: string, profile: CompetitiveOnboardingProfile) {
  if (!mandatoryStepKeys.has(key)) return true;
  switch (key) {
    case 'username':
      return hasCompetitiveUsername(profile);
    case 'region':
      return hasCompetitiveRegion(profile);
    case 'mainRole':
      return hasCompetitiveMainRole(profile);
    case 'powerRanking':
      return hasSubmittedPr(profile);
    case 'trackerUrl':
      return hasValidFortniteTracker(profile);
    case 'age':
      return hasCompetitiveAge(profile);
    default:
      return true;
  }
}

/** Jump returning players to the first unanswered mandatory step instead of restarting at username. */
export function resumeOnboardingStepIndex(steps: readonly { key: string }[], profile: CompetitiveOnboardingProfile) {
  for (let index = 0; index < steps.length; index++) {
    if (!onboardingStepSatisfied(steps[index].key, profile)) return index;
  }
  const avatarIndex = steps.findIndex((step) => step.key === 'avatar');
  return avatarIndex >= 0 ? avatarIndex : 0;
}