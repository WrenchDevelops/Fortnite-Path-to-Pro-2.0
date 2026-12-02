import { AboutSettings } from '../AboutSettings';
import { ConnectedAccounts } from '../ConnectedAccounts';
import { SettingsPlaceholder } from '../SettingsPlaceholder';
import { settingsTitle } from '../settings-nav';
import { BillingSettings } from '../BillingSettings';

export default async function Page({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (section === 'about') return <AboutSettings />;
  if (section === 'connected-accounts') return <ConnectedAccounts />;
  if (section === 'memberships' || section === 'payment-methods') return <BillingSettings title={settingsTitle(section)} />;
  return <SettingsPlaceholder title={settingsTitle(section)} />;
}
