import { expect, test } from '@playwright/test';
import { fortniteTrackerUrl } from '../src/lib/profile/banner';
import {
  formatPowerRanking,
  parsePowerRanking,
  powerRankingChanged,
  powerRankingNextAvailableAt,
  PR_COOLDOWN_MS,
  shouldPromptPowerRankingUpdate,
} from '../src/lib/profile/options';
import { playerSearchFields } from '../src/lib/search/player-index';
import { trioFinderCompletionHref, trioFinderReady } from '../src/lib/profile/trio-readiness';

test('Fortnite Tracker links accept https fortnitetracker.com URLs that include /profile/', () => {
  expect(fortniteTrackerUrl('https://fortnitetracker.com/profile/kbm/Wrench')).toBe('https://fortnitetracker.com/profile/kbm/Wrench');
  expect(fortniteTrackerUrl('https://www.fortnitetracker.com/profile/kbm/Wrench?utm=1')).toBe('https://fortnitetracker.com/profile/kbm/Wrench');
  expect(fortniteTrackerUrl('https://fortnitetracker.com/profile/kbm/Foo%20Bar')).toBe('https://fortnitetracker.com/profile/kbm/Foo%20Bar');
  expect(fortniteTrackerUrl('https://fortnitetracker.com/fortnite/profile/epic/HexWrench%E3%83%83/epic-events/overview')).toBe(
    'https://fortnitetracker.com/fortnite/profile/epic/HexWrench%E3%83%83/epic-events/overview',
  );
  expect(fortniteTrackerUrl('https://fortnitetracker.com/profile/kbm/Wrench/overview')).toBe(
    'https://fortnitetracker.com/profile/kbm/Wrench/overview',
  );
  expect(fortniteTrackerUrl('http://fortnitetracker.com/profile/kbm/Wrench')).toBeNull();
  expect(fortniteTrackerUrl('https://fortnitetracker.com.evil.test/profile/kbm/Wrench')).toBeNull();
  expect(fortniteTrackerUrl('https://user:pass@fortnitetracker.com/profile/kbm/Wrench')).toBeNull();
  expect(fortniteTrackerUrl('https://fortnitetracker.com/leaderboards')).toBeNull();
  expect(fortniteTrackerUrl('https://fortnitetracker.com/profile')).toBeNull();
  expect(fortniteTrackerUrl('https://fortnitetracker.com/profiler/kbm/Wrench')).toBeNull();
});

test('PR cooldown clock and reminder gating stay consistent', () => {
  const updatedAt = Date.parse('2026-11-20T12:00:00.000Z');
  const lockedAt = updatedAt + PR_COOLDOWN_MS - 1;
  const unlockedAt = updatedAt + PR_COOLDOWN_MS;
  expect(powerRankingNextAvailableAt(updatedAt, lockedAt)).toBe(updatedAt + PR_COOLDOWN_MS);
  expect(powerRankingNextAvailableAt(updatedAt, unlockedAt)).toBeNull();
  expect(shouldPromptPowerRankingUpdate({
    onboardingComplete: true,
    powerRanking: '2,500',
    powerRankingUpdatedAt: updatedAt,
  }, unlockedAt)).toBe(true);
  expect(shouldPromptPowerRankingUpdate({
    onboardingComplete: true,
    powerRanking: '2,500',
    powerRankingUpdatedAt: updatedAt,
  }, lockedAt)).toBe(false);
  expect(shouldPromptPowerRankingUpdate({
    onboardingComplete: false,
    powerRanking: '2,500',
    powerRankingUpdatedAt: updatedAt,
  }, unlockedAt)).toBe(false);
  expect(powerRankingChanged('1,500', '1500')).toBe(false);
  expect(powerRankingChanged('1,500', '2,500')).toBe(true);
  expect(formatPowerRanking(100_500)).toBe('100,000+');
  expect(parsePowerRanking('100,000+')).toBe(100_000);
});

test('Trio Finder filtering requires PR plus tracker and routes gaps to settings', () => {
  const ready = {
    username: 'Alpha',
    displayName: 'Alpha',
    powerRanking: '2,000',
    trackerUrl: 'https://fortnitetracker.com/profile/kbm/Alpha',
  };
  expect(trioFinderReady(ready)).toBe(true);
  expect(playerSearchFields(ready, { onboardingComplete: true, discoverable: true }).searchPublic).toBe(true);
  expect(playerSearchFields({ username: 'Alpha', powerRanking: '2,000' }, { onboardingComplete: true, discoverable: true }).searchPublic).toBe(false);
  expect(playerSearchFields(ready, { onboardingComplete: true, discoverable: true, searchHidden: true }).searchPublic).toBe(false);
  expect(trioFinderCompletionHref({ powerRanking: '', trackerUrl: ready.trackerUrl })).toBe('/settings/about');
  expect(trioFinderCompletionHref({ powerRanking: '500', trackerUrl: '' })).toBe('/settings/connected-accounts#fortnite-tracker');
});
