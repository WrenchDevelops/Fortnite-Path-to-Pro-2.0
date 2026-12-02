import type { PublicProfile } from './public-profile';

export function discordEmbed(profile: PublicProfile, url: string, avatarUrl: string) {
  // Discord renders markdown; prevent profile names from introducing links or mentions.
  const plain = (value: string) => value.replace(/[\\`*_{}\[\]()<>!#|~@]/g, '').slice(0, 80);
  const details = [profile.region, profile.mainRole, profile.strongSuit].filter(Boolean).map(plain).join(' · ');
  return { component: { type: 17, accent_color: 0xfcd23e, components: [
    { type: 9, components: [{ type: 10, content: `## ${plain(profile.displayName)}\n${details || 'Fortnite player'}` }], accessory: { type: 11, media: { url: avatarUrl } } },
    { type: 14 }, { type: 1, components: [{ type: 2, style: 5, label: 'View Profile', url }] },
  ] } };
}

export function safeInlineJson(value: unknown) {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}
