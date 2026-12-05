'use client';

import Image from 'next/image';
import { Crown, Crosshair, Handshake, UserRound, Globe2 } from 'lucide-react';
import { siteAsset } from '../../lib/site-assets';
import { canonicalRegion } from '../../lib/profile/options';
import { CountryFlag } from './CountryFlag';
import './player-profile-card.css';

export type PlayerProfile = {
  username: string;
  mainRole: string;
  region?: string;
  secondaryRoles: string[];
  strongSuit: string;
  powerRanking?: string;
  playtime: string;
  platform?: string;
  input?: string;
  playstyle?: string;
  ping?: string;
  preferredLanguage?: string;
  otherLanguages?: string[];
  avatarUrl?: string;
  country?: string;
  competitiveStats?: string;
};

/** Presentation-only: callers provide account data or explicitly temporary preview data. */
export function PlayerProfileCard({ profile, previewAge }: { profile: PlayerProfile; previewAge?: string }) {
  const RoleIcon = profile.mainRole === 'IGL' ? Crown : profile.mainRole === 'Fragger' ? Crosshair : Handshake;
  const region = canonicalRegion(profile.region);
  return (
    <article className="player-card" aria-label={`${profile.username}'s player profile`}>
      <div className="player-card__identity">
        <div className="player-card__avatar">
          <div className="player-card__photo">{profile.avatarUrl ? <img src={profile.avatarUrl} alt="" /> : <UserRound aria-hidden="true" />}</div>
          <CountryFlag code={profile.country} />
        </div>
        <div className="player-card__identity-copy">
          <h2>{profile.username}</h2>
          {region && <div className="player-card__region"><Globe2 aria-hidden="true" />{region}</div>}
          {profile.mainRole && <div className="player-card__role"><RoleIcon aria-hidden="true" /><strong>{profile.mainRole}</strong></div>}
          {profile.secondaryRoles.length > 0 && <p className="player-card__secondary">Also plays {profile.secondaryRoles.join(' · ')}</p>}
        </div>
        <div className="player-card__brand"><Image src={siteAsset('/assets/path-to-pro-logo.png')} alt="" width={24} height={24} /><span>Path to Pro</span></div>
      </div>
      <div className="player-card__details">
        {profile.strongSuit && <div className="player-card__detail"><span>Strong suit</span><strong>{profile.strongSuit}</strong></div>}
        {profile.powerRanking && <div className="player-card__detail"><span>PR</span><strong>{profile.powerRanking}</strong></div>}
        {profile.platform && <div className="player-card__detail"><span>Platform</span><strong>{profile.platform}</strong></div>}
        {profile.input && <div className="player-card__detail"><span>Input</span><strong>{profile.input}</strong></div>}
        {profile.playstyle && <div className="player-card__detail"><span>Playstyle</span><strong>{profile.playstyle}</strong></div>}
        {profile.ping && <div className="player-card__detail"><span>Tournament ping</span><strong>{profile.ping}</strong></div>}
        {profile.preferredLanguage && <div className="player-card__detail"><span>Language</span><strong>{profile.preferredLanguage}</strong></div>}
        {(profile.otherLanguages || []).length > 0 && <div className="player-card__detail"><span>Also speaks</span><strong>{profile.otherLanguages?.join(' · ')}</strong></div>}
        {profile.playtime && <div className="player-card__detail"><span>Daily playtime</span><strong>{profile.playtime}</strong></div>}
        {previewAge && <div className="player-card__detail"><span>Year</span><strong>{previewAge}</strong></div>}
      </div>
    </article>
  );
}
