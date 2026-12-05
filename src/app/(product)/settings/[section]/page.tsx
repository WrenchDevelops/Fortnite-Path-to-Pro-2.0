import { AboutSettings } from '../AboutSettings';
import { ConnectedAccounts } from '../ConnectedAccounts';
import { SettingsPlaceholder } from '../SettingsPlaceholder';
import { settingsTitle } from '../settings-nav';
import { BillingSettings } from '../BillingSettings';
import { BlockedAccounts } from '../BlockedAccounts';
import { PrivacySafety } from '../PrivacySafety';
import { NotificationsSettings } from '../NotificationsSettings';
import { CompetitiveProfileSettings } from '../CompetitiveProfileSettings';
import { SecuritySettings } from '../SecuritySettings';

export default async function Page({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (section === 'about') return <AboutSettings />;
  if (section === 'competitive-profile') return <CompetitiveProfileSettings />;
  if (section === 'connected-accounts') return <ConnectedAccounts />;
  if (section === 'memberships' || section === 'payment-methods') return <BillingSettings title={settingsTitle(section)} section={section} />;
  if (section === 'blocked-accounts') return <BlockedAccounts />;
  if (section === 'privacy-safety') return <PrivacySafety />;
  if (section === 'notifications') return <NotificationsSettings />;
  if (section === 'security') return <SecuritySettings />;
  return <SettingsPlaceholder title={settingsTitle(section)} />;
}
