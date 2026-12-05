'use client';
import { accountAuthHeaders } from '../account/client';

export async function chatAction(action: string, data: Record<string, unknown> = {}) {
  const response = await fetch('/api/chat', { method: 'POST', headers: { ...(await accountAuthHeaders()), 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...data }) });
  const result = await response.json() as { error?: string; result?: unknown };
  if (!response.ok) throw new Error(result.error || 'Chat is temporarily unavailable.');
  return result.result;
}

/** Upload a screenshot for a player report; returns the private storage key. */
export async function uploadReportEvidence(file: File) {
  const body = new FormData();
  body.set('file', file);
  const response = await fetch('/api/chat/report-evidence', { method: 'POST', headers: await accountAuthHeaders(), body });
  const result = await response.json() as { error?: string; key?: string };
  if (!response.ok) throw new Error(result.error || 'Could not upload evidence.');
  if (!result.key) throw new Error('Could not upload evidence.');
  return result.key;
}

export async function chatStatus(username: string) {
  const response = await fetch(`/api/chat?username=${encodeURIComponent(username)}`, { headers: await accountAuthHeaders(), cache: 'no-store' });
  const result = await response.json() as { error?: string; status?: string; requestId?: string; conversationId?: string; blockedByMe?: boolean };
  if (!response.ok) throw new Error(result.error || 'Could not check chat status.');
  return result;
}

export type BlockedAccount = {
  username: string;
  displayName: string;
  avatar: string;
  blockedAt: number | null;
};

export async function blockedAccounts() {
  const response = await fetch('/api/chat/blocked', { headers: await accountAuthHeaders(), cache: 'no-store' });
  const result = await response.json() as { error?: string; accounts?: BlockedAccount[] };
  if (!response.ok) throw new Error(result.error || 'Could not load blocked accounts.');
  return result.accounts || [];
}
