const allowedHosts = new Set(['fortnitepathtopro.com', 'www.fortnitepathtopro.com']);

export function isCheckoutUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && allowedHosts.has(url.hostname);
  } catch {
    return false;
  }
}

let locked = false;

export async function requestCheckout(slugs: string[]) {
  if (locked) return null;
  locked = true;
  try {
    const response = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slugs }),
    });
    const body = await response.json().catch(() => null) as { url?: unknown; message?: unknown } | null;
    const message = typeof body?.message === 'string' ? body.message : 'Checkout could not be started. Try again.';
    if (!response.ok || typeof body?.url !== 'string' || !isCheckoutUrl(body.url)) {
      locked = false;
      throw new Error(message);
    }
    return body.url;
  } catch (error) {
    locked = false;
    if (error instanceof Error && error.message.startsWith('Checkout')) throw error;
    throw new Error('Checkout could not be started. Try again.');
  }
}
