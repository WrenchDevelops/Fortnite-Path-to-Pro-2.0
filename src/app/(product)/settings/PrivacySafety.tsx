'use client';

import { useEffect, useState } from 'react';
import { ExternalLink, ShieldCheck } from 'lucide-react';
import { AnimatedSection } from '../../../components/motion/SettingsMotion';
import { Button } from '../../../components/ui/Button';
import { Select } from '../../../components/ui/Select';
import { ToggleSwitch } from '../../../components/ui/Choice';

type PrivacyPreferences = {
  messageRequests: string;
  trioInvitations: string;
  showOnlineStatus: boolean;
  showRecentActivity: boolean;
  appearInTrioFinder: boolean;
};

const STORAGE_KEY = 'path-to-pro-privacy-preferences';
const defaults: PrivacyPreferences = {
  messageRequests: 'everyone',
  trioInvitations: 'everyone',
  showOnlineStatus: true,
  showRecentActivity: true,
  appearInTrioFinder: true,
};

export function PrivacySafety() {
  const [preferences, setPreferences] = useState<PrivacyPreferences>(defaults);
  const [hydrated, setHydrated] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored) setPreferences({ ...defaults, ...JSON.parse(stored) as Partial<PrivacyPreferences> });
    } catch {
      // Preferences stay at their safe defaults when local storage is unavailable.
    } finally { setHydrated(true); }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
      setSaved(true);
      const timer = window.setTimeout(() => setSaved(false), 1800);
      return () => window.clearTimeout(timer);
    } catch {
      setSaved(false);
      return undefined;
    }
  }, [hydrated, preferences]);

  function update<K extends keyof PrivacyPreferences>(key: K, value: PrivacyPreferences[K]) {
    setPreferences((current) => ({ ...current, [key]: value }));
  }

  return (
    <div className="privacy-safety">
      <AnimatedSection heading>
        <div className="settings-intro">
          <div>
            <h2>Privacy &amp; safety</h2>
            <p>Choose who can reach you and what activity you share with other players.</p>
          </div>
          <span className="privacy-safety__status" role="status" aria-live="polite">{saved ? 'Saved' : 'Changes save automatically'}</span>
        </div>
      </AnimatedSection>

      <AnimatedSection>
        <section className="settings-surface privacy-safety__section" aria-labelledby="privacy-contact-heading">
          <div className="privacy-safety__section-heading">
            <div>
              <h3 id="privacy-contact-heading">Who can contact you</h3>
              <p>Control who can start a conversation or invite you to play.</p>
            </div>
            <ShieldCheck size={22} aria-hidden="true" />
          </div>
          <div className="privacy-safety__fields">
            <Select label="Who can send message requests" value={preferences.messageRequests} onValueChange={(value) => update('messageRequests', value)}>
              <option value="everyone">Everyone</option>
              <option value="following">Players I follow</option>
              <option value="no-one">No one</option>
            </Select>
            <Select label="Who can send trio invitations" value={preferences.trioInvitations} onValueChange={(value) => update('trioInvitations', value)}>
              <option value="everyone">Everyone</option>
              <option value="following">Players I follow</option>
              <option value="no-one">No one</option>
            </Select>
          </div>
        </section>
      </AnimatedSection>

      <AnimatedSection>
        <section className="settings-surface privacy-safety__section" aria-labelledby="privacy-activity-heading">
          <div className="privacy-safety__section-heading">
            <div>
              <h3 id="privacy-activity-heading">Activity visibility</h3>
              <p>Manage the signals other players can see while you use Path to Pro.</p>
            </div>
          </div>
          <div className="privacy-safety__choices">
            <div className="privacy-safety__choice">
              <div><strong>Show online status</strong><p>Let others know when you’re online.</p></div>
              <ToggleSwitch label="Show online status" checked={preferences.showOnlineStatus} onChange={(event) => update('showOnlineStatus', event.currentTarget.checked)} />
            </div>
            <div className="privacy-safety__choice">
              <div><strong>Show recent activity</strong><p>Show the latest course or player activity on your profile.</p></div>
              <ToggleSwitch label="Show recent activity" checked={preferences.showRecentActivity} onChange={(event) => update('showRecentActivity', event.currentTarget.checked)} />
            </div>
            <div className="privacy-safety__choice">
              <div><strong>Appear in Trio Finder discovery</strong><p>Let players discover your profile when they’re looking for a trio.</p></div>
              <ToggleSwitch label="Appear in Trio Finder discovery" checked={preferences.appearInTrioFinder} onChange={(event) => update('appearInTrioFinder', event.currentTarget.checked)} />
            </div>
          </div>
          <p className="privacy-safety__notice">Public profiles remain public, regardless of your discovery preferences.</p>
        </section>
      </AnimatedSection>

      <AnimatedSection>
        <section className="settings-surface privacy-safety__section privacy-safety__data" aria-labelledby="privacy-data-heading">
          <div>
            <h3 id="privacy-data-heading">Personal data management</h3>
            <p>Review how Path to Pro handles your information, or request a copy of your personal data.</p>
          </div>
          <Button href="/privacy" variant="secondary" trailingIcon={<ExternalLink />}>Review privacy policy</Button>
        </section>
      </AnimatedSection>
    </div>
  );
}
