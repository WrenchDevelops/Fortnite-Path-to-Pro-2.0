'use client';

import { Play } from 'lucide-react';
import { useState } from 'react';
import { masterclassTrailers } from '../../../lib/masterclass-catalog';
import { siteAsset } from '../../../lib/site-assets';

const trailerId = masterclassTrailers.beginner;

export function DiscoveryTrailer() {
  const [playing, setPlaying] = useState(false);

  return (
    <>
      <div className="discover-trailer__player">
        {playing ? (
          <iframe
            ref={(player) => player?.focus()}
            src={`https://www.youtube-nocookie.com/embed/${trailerId}?autoplay=1&playsinline=1&rel=0`}
            title="Official Path to Pro masterclass trailer"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : (
          <button type="button" className="discover-trailer__play" aria-label="Play the official masterclass trailer" onClick={() => setPlaying(true)}>
            <img src={siteAsset('/discover/path-to-pro-video-thumbnail.png')} alt="" width={1280} height={720} fetchPriority="high" />
            <span className="discover-trailer__icon"><Play size={24} fill="currentColor" aria-hidden="true" /></span>
          </button>
        )}
      </div>
    </>
  );
}
