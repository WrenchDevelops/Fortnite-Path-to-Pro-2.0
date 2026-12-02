import { test, expect } from '@playwright/test';
import {
  competitiveOnboardingGaps,
  competitiveOnboardingReady,
  competitiveOnboardingRequirementError,
  resumeOnboardingStepIndex,
} from '../src/lib/profile/competitive-onboarding';

const tracker = 'https://fortnitetracker.com/profile/kbm/Player';
const complete = {
  username: 'Player',
  region: 'Europe — EU',
  mainRole: 'IGL',
  age: '2005',
  powerRanking: '12,000',
  trackerUrl: tracker,
};

test('competitive onboarding requires region, role, age, PR, and tracker', () => {
  expect(competitiveOnboardingReady(complete)).toBe(true);
  expect(competitiveOnboardingReady({ ...complete, region: '' })).toBe(false);
  expect(competitiveOnboardingReady({ ...complete, mainRole: '' })).toBe(false);
  expect(competitiveOnboardingReady({ ...complete, age: '' })).toBe(false);
  expect(competitiveOnboardingReady({ ...complete, powerRanking: '' })).toBe(false);
  expect(competitiveOnboardingReady({ ...complete, trackerUrl: '' })).toBe(false);
  expect(competitiveOnboardingGaps({ ...complete, region: '', age: '' })).toEqual(['region', 'age']);
  expect(competitiveOnboardingRequirementError({ ...complete, mainRole: '' })).toContain('primary role');
});

test('resume onboarding at first missing mandatory step', () => {
  const steps = [
    { key: 'username' },
    { key: 'avatar' },
    { key: 'region' },
    { key: 'mainRole' },
    { key: 'powerRanking' },
    { key: 'trackerUrl' },
    { key: 'age' },
  ] as const;
  expect(resumeOnboardingStepIndex(steps, { username: 'Legacy', region: 'Europe — EU', mainRole: 'IGL', powerRanking: '1,000', trackerUrl: tracker })).toBe(6);
  expect(resumeOnboardingStepIndex(steps, complete)).toBe(1);
});