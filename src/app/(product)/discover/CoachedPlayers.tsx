'use client';

import { useEffect, useRef, useState } from 'react';
import { siteAsset } from '../../../lib/site-assets';

type Player = { name: string; portrait: string; profile: string };

export function CoachedPlayers({ players, achievements }: { players: readonly Player[]; achievements: readonly string[] }) {
  const [active, setActive] = useState(0);
  const [hovering, setHovering] = useState(false);
  const [focused, setFocused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function clearHoverTimer() { if (hoverTimer.current) clearTimeout(hoverTimer.current); hoverTimer.current = null; }
  function hoverPlayer(index: number) {
    if (index === active) { clearHoverTimer(); return; }
    clearHoverTimer();
    hoverTimer.current = setTimeout(() => setActive(index), 90);
  }
  useEffect(() => () => clearHoverTimer(), []);

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(preference.matches);
    update();
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (hovering || focused || reducedMotion || players.length < 2) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setActive(current => (current + 1) % players.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [hovering, focused, reducedMotion, players.length]);

  return (
    <div className="discover-coached__group" onMouseEnter={() => setHovering(true)} onMouseLeave={() => { clearHoverTimer(); setHovering(false); }} onFocus={() => setFocused(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
      <div className="discover-coached__players">
        {players.map(({ name, portrait, profile }, index) => (
          <a
            key={name}
            className="discover-coached__player"
            data-active={active === index}
            href={profile}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${name}, ${achievements[index]}`}
            onMouseEnter={() => hoverPlayer(index)}
            onFocus={() => { clearHoverTimer(); setActive(index); }}
          >
            <img src={siteAsset(`/discover/${portrait}.webp`)} alt="" width={68} height={68} loading="lazy" />
            <span className="discover-coached__details" aria-hidden="true">
              <strong>{name}</strong><span>{achievements[index]}</span>
            </span>
          </a>
        ))}
      </div>
      <div className="discover-coached__mobile-details" aria-hidden="true">
        {players.map((player, index) => <span className="discover-coached__mobile-detail" data-active={active === index} key={player.name}><strong>{player.name}</strong><span>{achievements[index]}</span></span>)}
      </div>
    </div>
  );
}
