import { ArrowLeft } from 'lucide-react';
import { Button } from '../../../../components/ui/Button';
import { TrioSettings } from '../../settings/TrioSettings';

export default function ManageTrioPage() {
  return <div className="app-page-frame trio-page trio-manage-page"><div className="trio-page__scroll">
    <div className="trio-manage-page__content">
      <Button href="/trio" variant="ghost" leadingIcon={<ArrowLeft size={17} />}>Back to My trio</Button>
      <header className="trio-manage-page__header"><p className="trio-eyebrow">Team settings</p><h1>Manage your trio</h1><p>Invite players, share a friend link, and keep your roster up to date.</p></header>
      <TrioSettings />
    </div>
  </div></div>;
}
