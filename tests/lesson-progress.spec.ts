import { expect, test } from '@playwright/test';
import { armedAfterUncomplete, evaluateAutoComplete } from '../src/lib/lesson-auto-complete';
import { parseProgress } from '../src/lib/lesson-progress';

test('evaluateAutoComplete marks complete at 90% and rearms below 80%', () => {
  expect(evaluateAutoComplete({ position: 89, duration: 100, armed: true, completed: false })).toEqual({
    nextArmed: true,
    shouldComplete: false,
    ratio: 0.89,
  });

  expect(evaluateAutoComplete({ position: 90, duration: 100, armed: true, completed: false })).toEqual({
    nextArmed: false,
    shouldComplete: true,
    ratio: 0.9,
  });

  expect(evaluateAutoComplete({ position: 95, duration: 100, armed: false, completed: false })).toEqual({
    nextArmed: false,
    shouldComplete: false,
    ratio: 0.95,
  });

  expect(evaluateAutoComplete({ position: 79, duration: 100, armed: false, completed: false })).toEqual({
    nextArmed: true,
    shouldComplete: false,
    ratio: 0.79,
  });

  expect(evaluateAutoComplete({ position: 95, duration: 100, armed: true, completed: true })).toEqual({
    nextArmed: true,
    shouldComplete: false,
    ratio: 0.95,
  });

  expect(evaluateAutoComplete({ position: 100, duration: 0, armed: true, completed: false })).toEqual({
    nextArmed: true,
    shouldComplete: false,
    ratio: 0,
  });
});

test('armedAfterUncomplete stays disarmed when the playhead is still past the threshold', () => {
  expect(armedAfterUncomplete(95, 100)).toBe(false);
  expect(armedAfterUncomplete(80, 100)).toBe(true);
  expect(armedAfterUncomplete(0, 0)).toBe(true);
});

test('parseProgress keeps valid completed lesson ids', () => {
  const progress = parseProgress({
    completedLessons: ['lesson-1', '', 'bad id', 12, 'ok_2'],
    bookmarkedLessons: ['lesson-1'],
    lastLessonId: 'lesson-1',
    playback: {
      'lesson-1': { position: 42.25, duration: 120, updatedAt: 10 },
      bad: { position: -1, duration: 10, updatedAt: 1 },
    },
  });

  expect(progress.completedLessonIds).toEqual(['lesson-1', 'ok_2']);
  expect(progress.bookmarkedLessonIds).toEqual(['lesson-1']);
  expect(progress.lastLessonId).toBe('lesson-1');
  expect(progress.playback['lesson-1']).toEqual({ position: 42.25, duration: 120, updatedAt: 10 });
  expect(progress.playback.bad).toBeUndefined();
  expect(parseProgress(null)).toEqual({
    completedLessonIds: [],
    bookmarkedLessonIds: [],
    lastLessonId: null,
    playback: {},
    notes: [],
  });
});
