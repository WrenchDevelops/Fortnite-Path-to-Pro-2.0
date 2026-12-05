'use client';

import { useEffect, useState } from 'react';
import { Bell, BookOpen, Mail, Megaphone, MessageCircle, MessagesSquare, UsersRound } from 'lucide-react';
import { ToggleSwitch } from '../../../components/ui/Choice';
import { AnimatedSection, StaggeredContent } from '../../../components/motion/SettingsMotion';
import { currentUser } from '../../../lib/account/client';

type NotificationKey = 'messageRequests' | 'newMessages' | 'trioInvitations' | 'trioActivity' | 'masterclassLessons' | 'productAnnouncements';
type Preferences = Record<NotificationKey, boolean> & { email: boolean; inApp: boolean };

const storageKey = 'path-to-pro-notification-preferences';

const defaultPreferences: Preferences = {
  messageRequests: true,
  newMessages: true,
  trioInvitations: true,
  trioActivity: true,
  masterclassLessons: true,
  productAnnouncements: false,
  email: true,
  inApp: true,
};

const activityRows: { key: NotificationKey; label: string; description: string; icon: typeof Bell }[] = [
  { key: 'messageRequests', label: 'Message requests', description: 'When another player wants to start a conversation.', icon: MessageCircle },
  { key: 'newMessages', label: 'New messages', description: 'When you receive a new chat message.', icon: MessagesSquare },
  { key: 'trioInvitations', label: 'Trio invitations', description: 'When someone invites you to join their trio.', icon: UsersRound },
  { key: 'trioActivity', label: 'Trio activity', description: 'Updates from the trios you are part of.', icon: UsersRound },
  { key: 'masterclassLessons', label: 'New masterclass lessons', description: 'When a new lesson is available in your masterclasses.', icon: BookOpen },
  { key: 'productAnnouncements', label: 'Product announcements', description: 'News about Path to Pro features and updates.', icon: Megaphone },
];

function readPreferences(): Preferences {
  if (typeof window === 'undefined') return defaultPreferences;
  try {
    const saved = JSON.parse(window.localStorage.getItem(storageKey) || '{}') as Partial<Preferences>;
    return { ...defaultPreferences, ...saved };
  } catch {
    return defaultPreferences;
  }
}

export function NotificationsSettings() {
  const [preferences, setPreferences] = useState<Preferences>(defaultPreferences);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState(false);

  useEffect(() => {
    setPreferences(readPreferences());
    const user = currentUser();
    if (user) void user.getIdToken().then(token => fetch('/api/email/preferences', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })).then(response => response.ok ? response.json() as Promise<Partial<Preferences>> : null).then(value => { if (value) setPreferences(current => ({ ...current, ...value })); }).catch(() => undefined);
  }, []);

  function updatePreference(key: keyof Preferences, value: boolean) {
    setPreferences((current) => {
      const next = { ...current, [key]: value };
      window.localStorage.setItem(storageKey, JSON.stringify(next));
      return next;
    });
    setSaved(false);
    setSaveError(false);
    const user = currentUser();
    if (user) {
      void user.getIdToken().then(token => fetch('/api/email/preferences', { method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ [key]: value }) })).then(response => {
        if (!response.ok) throw new Error('Could not save preferences.');
        setSaved(true);
      }).catch(() => setSaveError(true));
    } else setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  }

  return (
    <StaggeredContent>
      <div className="settings-intro notifications-settings__intro">
        <AnimatedSection heading>
          <h2>Notifications</h2>
          <p>Choose which updates you want to receive from Path to Pro.</p>
        </AnimatedSection>
        {saved && <p className="notifications-settings__saved" role="status">Preferences saved</p>}
        {saveError && <p className="notifications-settings__saved notifications-settings__error" role="alert">Could not sync preferences. Try again.</p>}
      </div>

      <AnimatedSection className="notifications-settings__section">
        <div className="notifications-settings__section-heading">
          <div>
            <h3>Activity</h3>
            <p>Stay up to date with messages, trios, and your learning progress.</p>
          </div>
          <Bell aria-hidden="true" />
        </div>
        <div className="notifications-settings__list">
          {activityRows.map(({ key, label, description, icon: Icon }) => (
            <div className="notifications-settings__row" key={key}>
              <span className="notifications-settings__icon" aria-hidden="true"><Icon size={20} /></span>
              <span className="notifications-settings__copy"><strong>{label}</strong><span>{description}</span></span>
              <ToggleSwitch id={`notification-${key}`} label={`Enable ${label.toLowerCase()}`} checked={preferences[key]} onChange={(event) => updatePreference(key, event.currentTarget.checked)} />
            </div>
          ))}
        </div>
      </AnimatedSection>

      <AnimatedSection className="notifications-settings__section">
        <div className="notifications-settings__section-heading">
          <div>
            <h3>Email and in-app notification preferences</h3>
            <p>Choose where your enabled notifications appear.</p>
          </div>
          <Mail aria-hidden="true" />
        </div>
        <div className="notifications-settings__list">
          <div className="notifications-settings__row">
            <span className="notifications-settings__icon" aria-hidden="true"><Mail size={20} /></span>
            <span className="notifications-settings__copy"><strong>Email notifications</strong><span>Receive updates at the email address on your account.</span></span>
            <ToggleSwitch id="notification-email" label="Enable email notifications" checked={preferences.email} onChange={(event) => updatePreference('email', event.currentTarget.checked)} />
          </div>
          <div className="notifications-settings__row">
            <span className="notifications-settings__icon" aria-hidden="true"><Bell size={20} /></span>
            <span className="notifications-settings__copy"><strong>In-app notifications</strong><span>Show enabled updates in your Path to Pro notifications panel.</span></span>
            <ToggleSwitch id="notification-in-app" label="Enable in-app notifications" checked={preferences.inApp} onChange={(event) => updatePreference('inApp', event.currentTarget.checked)} />
          </div>
        </div>
      </AnimatedSection>
    </StaggeredContent>
  );
}
