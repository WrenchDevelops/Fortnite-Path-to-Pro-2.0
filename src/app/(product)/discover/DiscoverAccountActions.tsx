'use client';

import { AccountLink } from '../../../components/shell/AccountLink';
import { Button } from '../../../components/ui/Button';
import { useAccountSession } from '../../../lib/account/use-account';

export function DiscoverAccountActions() {
  const { user, ready } = useAccountSession();
  if (!ready) return <div className="discover__actions discover__actions--loading" aria-label="Loading account" role="status"><span className="discover-account-skeleton__avatar" /><span className="discover-account-skeleton__name" /></div>;
  if (!user) {
    return <div className="discover__actions">
      <Button variant="secondary" href="/login">Login</Button>
      <Button href="/login?mode=create">Sign up</Button>
    </div>;
  }
  return <div className="discover__actions"><AccountLink /></div>;
}
