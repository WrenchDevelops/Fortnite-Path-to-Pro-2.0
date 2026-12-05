import { test, expect } from '@playwright/test';

test('social callbacks reject missing or forged state and clear cookies', async ({ request }) => {
 test.setTimeout(90_000);
 for (const provider of ['discord', 'twitch', 'epic', 'x']) {
  const response = await request.get(`/api/auth/social/${provider}/callback?code=fake&state=wrong`, {maxRedirects:0, headers:{cookie:'ptp_social_state=discord.correct'}});
  expect(response.status()).toBe(307);
  expect(response.headers().location).toContain('/login?social=error');
  expect(response.headers()['set-cookie']).toContain('Max-Age=0');
 }
});

test('social token exchange rejects cross-origin requests', async ({ request }) => {
 const response = await request.post('/api/auth/social/finish', {headers:{origin:'https://example.com'}});
 expect(response.status()).toBe(403);
});
