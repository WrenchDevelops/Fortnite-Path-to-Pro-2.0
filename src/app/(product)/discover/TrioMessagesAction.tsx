'use client';

import { useAccountSession } from '../../../lib/account/use-account';
import { Button } from '../../../components/ui/Button';

export function TrioMessagesAction() {
  const { user, ready } = useAccountSession();
  if (ready && !user) return <Button href="/login" className="trio-step__action" size="large">Open messages</Button>;
  return <Button className="trio-step__action" size="large" disabled={!ready} onClick={() => window.dispatchEvent(new CustomEvent('open-inbox', { detail: { tab: 'messages' } }))}>Open messages</Button>;
}
