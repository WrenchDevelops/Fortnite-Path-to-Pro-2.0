'use client';

import { useEffect, useMemo, useState } from 'react';
import { Search, ShieldOff, UserRound } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { AnimatedSection, SkeletonCrossfade } from '../../../components/motion/SettingsMotion';
import { blockedAccounts, chatAction, type BlockedAccount } from '../../../lib/chat/client';

function formatBlockedDate(value: number | null) {
  if (!value) return 'Date unavailable';
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value));
}

export function BlockedAccounts() {
  const [accounts, setAccounts] = useState<BlockedAccount[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    void blockedAccounts().then((next) => { if (active) setAccounts(next); }).catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : 'Could not load blocked accounts.'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return accounts;
    return accounts.filter((account) => `${account.displayName} ${account.username}`.toLowerCase().includes(normalized));
  }, [accounts, query]);

  async function unblock(account: BlockedAccount) {
    setBusy(account.username); setError('');
    try {
      await chatAction('unblock', { username: account.username });
      setAccounts((current) => current.filter((item) => item.username !== account.username));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : `Could not unblock ${account.username}.`);
    } finally { setBusy(null); }
  }

  return (
    <div className="blocked-accounts">
      <AnimatedSection heading>
        <div className="settings-intro">
          <div>
            <h2>Blocked accounts</h2>
            <p>Players you’ve blocked can’t message you or appear in player discovery.</p>
          </div>
          <span className="blocked-accounts__count" aria-label={`${accounts.length} blocked players`}>{accounts.length} {accounts.length === 1 ? 'player' : 'players'}</span>
        </div>
      </AnimatedSection>

      <AnimatedSection>
        <div className="blocked-accounts__search">
          <Input id="blocked-player-search" label="Search blocked players" placeholder="Search by username" value={query} onChange={(event) => setQuery(event.target.value)} icon={<Search aria-hidden="true" />} />
        </div>
      </AnimatedSection>

      <AnimatedSection>
        <SkeletonCrossfade loading={loading} skeleton={<div className="settings-skeleton settings-skeleton--rows" aria-busy="true"><p className="sr-only" role="status">Loading blocked accounts…</p><span /><span /></div>}>
          {error && <p className="settings-error" role="alert">{error}</p>}
          {!error && filtered.length === 0 ? (
            <div className="blocked-accounts__empty">
              <span className="blocked-accounts__empty-icon"><ShieldOff size={22} aria-hidden="true" /></span>
              <div>
                <h3>{accounts.length === 0 ? 'No blocked players' : 'No matches found'}</h3>
                <p>{accounts.length === 0 ? 'Players you block will appear here.' : 'Try a different username.'}</p>
              </div>
            </div>
          ) : (
            <div className="blocked-accounts__list" aria-label="Blocked players">
              {filtered.map((account) => (
                <div className="blocked-accounts__row" key={account.username}>
                  <div className="blocked-accounts__identity">
                    <span className="blocked-accounts__avatar">{account.avatar ? <img src={account.avatar} alt="" /> : <UserRound size={20} aria-hidden="true" />}</span>
                    <div><strong>{account.displayName}</strong><span>@{account.username}</span></div>
                  </div>
                  <div className="blocked-accounts__meta"><span>Blocked {formatBlockedDate(account.blockedAt)}</span><Button type="button" size="small" variant="secondary" loading={busy === account.username} disabled={busy !== null} onClick={() => void unblock(account)}>Unblock</Button></div>
                </div>
              ))}
            </div>
          )}
        </SkeletonCrossfade>
      </AnimatedSection>
    </div>
  );
}
