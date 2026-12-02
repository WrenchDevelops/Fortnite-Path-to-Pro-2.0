'use client';

import { Dialog } from 'radix-ui';
import { X } from 'lucide-react';
import { Button } from '../ui/Button';
import './profile-details.css';

export function ProfileDetails({ rows, tracker }: { rows: [string, string | undefined][]; tracker: string | null }) {
  const summary = rows.filter(([label]) => ['Other roles', 'Strength', 'Platform'].includes(label));
  const list = (items: typeof rows) => <dl>{items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || 'Not provided'}</dd></div>)}</dl>;
  return <section className="profile-personal"><h2>Personal profile</h2>{list(summary)}<Dialog.Root><Dialog.Trigger asChild><Button variant="secondary" className="profile-details__more">More details</Button></Dialog.Trigger><Dialog.Portal><Dialog.Overlay className="profile-details-overlay"/><Dialog.Content className="profile-details-dialog"><div className="profile-details-dialog__heading"><div><Dialog.Title>Personal profile</Dialog.Title><Dialog.Description>More about this player.</Dialog.Description></div><Dialog.Close className="profile-details-dialog__close" aria-label="Close"><X aria-hidden="true"/></Dialog.Close></div>{list(rows)}{tracker && <a className="profile-tracker" href={tracker} target="_blank" rel="noopener noreferrer">View Fortnite Tracker profile ↗</a>}</Dialog.Content></Dialog.Portal></Dialog.Root></section>;
}
