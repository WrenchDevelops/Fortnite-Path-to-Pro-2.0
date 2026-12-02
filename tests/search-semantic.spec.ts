import { expect, test } from '@playwright/test';
import { embed } from '../scripts/search-embeddings.mjs';

test('local embeddings are normalized and capture related meaning', async () => {
  const [query, related, unrelated] = await embed(['endgame positioning', 'where to rotate in the final circle', 'payment methods']);
  expect(query).toHaveLength(384);
  expect(Math.hypot(...query)).toBeCloseTo(1, 5);
  const dot = (a: number[], b: number[]) => a.reduce((sum, value, i) => sum + value * b[i], 0);
  expect(dot(query, related)).toBeGreaterThan(dot(query, unrelated) + .1);
});
