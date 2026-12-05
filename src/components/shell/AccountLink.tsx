'use client';

import { User } from 'lucide-react';
import Link from 'next/link';
import { useAccountSession } from '../../lib/account/use-account';
import './account-link.css';

export function AccountLink() {
  const { user, profile, ready } = useAccountSession();
  if (!user) return null;
  const name = profile?.displayName || profile?.username || 'Account';
  const href = '/settings';
  const avatar = profile?.avatar || user.photoURL || '';
  return (
    <Link className="account-link" href={href}>
      <span className="account-link__avatar">{avatar ? <img src={avatar} alt="" /> : <User className="icon" aria-hidden="true" />}</span>
      <span className={`account-link__name${!ready ? ' account-link__name--loading' : ''}`}>{ready ? name : 'Loading account'}</span>
    </Link>
  );
}
