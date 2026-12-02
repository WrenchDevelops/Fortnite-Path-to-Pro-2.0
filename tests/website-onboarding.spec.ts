import { test, expect } from '@playwright/test';
import { isWebsiteOnboardingComplete } from '../src/lib/account/onboarding';
import { competitiveOnboardingReady } from '../src/lib/profile/competitive-onboarding';
import { trioFinderReady } from '../src/lib/profile/trio-readiness';

test('website onboarding requires both Firebase completion flags', () => {
  expect(isWebsiteOnboardingComplete({ onboardingComplete: true })).toBe(false);
  expect(isWebsiteOnboardingComplete({ websiteOnboardingComplete: true })).toBe(false);
  expect(isWebsiteOnboardingComplete({ onboardingComplete: true, websiteOnboardingComplete: false })).toBe(false);
  expect(isWebsiteOnboardingComplete({ onboardingComplete: true, websiteOnboardingComplete: true })).toBe(true);
});

test('finishing onboarding still requires PR and Fortnite Tracker', () => {
  expect(trioFinderReady({ powerRanking: '12,000', trackerUrl: '' })).toBe(false);
  expect(trioFinderReady({ powerRanking: '', trackerUrl: 'https://fortnitetracker.com/profile/kbm/Player' })).toBe(false);
  expect(trioFinderReady({
    powerRanking: '12,000',
    trackerUrl: 'https://fortnitetracker.com/profile/kbm/Player',
  })).toBe(true);
});

test('competitive onboarding completion checks every mandatory profile field', () => {
  const trackerUrl = 'https://fortnitetracker.com/profile/kbm/Player';
  const base = {
    username: 'Player',
    region: 'Europe — EU',
    mainRole: 'IGL',
    age: '2005',
    powerRanking: '12,000',
    trackerUrl,
  };
  expect(competitiveOnboardingReady(base)).toBe(true);
  expect(competitiveOnboardingReady({ ...base, region: '' })).toBe(false);
  expect(competitiveOnboardingReady({ ...base, mainRole: '' })).toBe(false);
  expect(competitiveOnboardingReady({ ...base, age: '' })).toBe(false);
});
