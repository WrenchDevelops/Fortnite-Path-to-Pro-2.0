'use client';

import { User } from 'lucide-react';
import Link from 'next/link';
import { useAccountSession } from '../../lib/account/use-account';
import { usernameError } from '../../lib/profile/local-profile';
import './account-link.css';

export function AccountLink() {
  const { user, profile } = useAccountSession();
  if (!user) return null;
  const name = profile?.displayName || profile?.username || 'Account';
  const href = profile?.username && !usernameError(profile.username) ? `/@${profile.username.toLowerCase()}?preview=1` : '/account';
  const avatar = profile?.avatar || user.photoURL || '';
  return (
    <Link className="account-link" href={href}>
      <span className="account-link__avatar">{avatar ? <img src={avatar} alt="" /> : <User className="icon" aria-hidden="true" />}</span>
      <span className="account-link__name">{name}</span>
    </Link>
  );
}
