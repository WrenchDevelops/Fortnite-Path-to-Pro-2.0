export const MAX_PROFILE_LINKS = 4;
export const MAX_PROFILE_LINK_LENGTH = 2048;

/** Accept only navigable web URLs; never render executable or credential-bearing links. */
export function profileLink(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > MAX_PROFILE_LINK_LENGTH) return null;
  try {
    const url = new URL(value.trim());
    if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username || url.password) return null;
    return url.href;
  } catch { return null; }
}

export function profileLinkLabel(value: string): string {
  try { return new URL(value).hostname.replace(/^www\./, ''); } catch { return 'Website'; }
}
