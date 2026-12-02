'use client';

import { ArrowRight, Search } from 'lucide-react';
import { useDiscoverySearch } from '../../../components/search/discovery-search';

const image = (path: string, width: number) =>
  `https://img.metafy.gg?image=${encodeURIComponent(path)}&width=${width}&fit=scale-down&gravity=center&quality=80&format=webp`;

const games = [
  ['Riftbound', 'e3564a22-67e7-4446-b12d-b27bad06ac7d', 'artwork/adba5412fb6bdc1127655f5e3857a52c.jpg', 'logo_main/ac3b03815d8391a032b1c6e3457becbc.jpg'],
  ['Yu-Gi-Oh! TRADING CARD GAME', 'e865cd7f-066b-479f-8f8e-0a8897e0fcd9', 'artwork/2e028848bdbe0182a299d073956d745a.jpeg', 'logo_main/41649d8e1eea4a92e37bc96aeae31b04.jpg'],
  ['One Piece Card Game', 'a32e0e52-6dd9-42b0-a031-f672e578ca78', 'artwork/c05baf238592c5ec2016788a6fe0282c.jpeg', 'logo_main/c6846451fe4bc20457ef49b0e4fb068f.jpg'],
  ['Pokémon TCG', '14dfb3b1-ac9a-4466-9160-9a5204142432', 'artwork/cc66ec41e1a8720c2c38088cc45902ec.jpg', 'logo_main/cad346d10dd8fa2a63876a6cc4e3d51d.jpg'],
  ['Magic: The Gathering', '8c4060b4-af1f-43a6-8eb8-cb4f2a19d513', 'artwork/490cb57624ea3ffc4caee109efc820b3.jpg', 'logo_main/c761e1c0b1ff18eae85f036dcf3c298f.jpg'],
  ['Flesh and Blood', '38191352-98c9-4b85-9c1e-fc9d804f5ed9', 'artwork/7031f0fac5b0395239778f3c5a86108a.jpg', 'logo_main/af5036e371f8e9745260a3672496b375.jpg'],
  ['Lorcana TCG', '0b519f80-5c73-471e-a86e-53ccbdb2048c', 'artwork/ab929ecf0ef720936eaaaf9047a6f90b.jpg', 'logo_main/fbd3e7a056e60eaabac0306ca247cfac.png'],
  ['Cyberpunk TCG', '4a1119f0-bb59-48d4-be04-540057957e4b', 'artwork/8c45d092e2c12737b4446c3b43ce8ed7.jpg', 'logo_main/4087cadefb559496f40b689856ac62e0.jpg'],
  ['League of Legends', '085b7b22-cdf1-43f2-b0b0-58bba0b68f33', 'artwork/6f7a04179e1f8bc1b125dc3dc0fd09cd.jpg', 'logo_main/f0b88a4f0039d40baf44808b62f9730e.jpg'],
  ['Rocket League', '91124152-5e22-469c-bc15-21180d912919', 'artwork/9167b7c5302584539e596c3f586c95e9.jpg', 'logo_main/1b6e7b225ec361653de60312f8c82daf.png'],
  ['Gundam Card Game', 'a7d0fba9-c0cc-49ee-9a8f-9ca19738bc06', 'artwork/7c8c0796399962fe9bb8c35ce9c637f4.jpg', 'logo_main/d886983e96f1e23a5d911939e7d9ef16.jpg'],
].map(([name, id, art, mark]) => ({
  name,
  art: image(`/uploads/store/game/${id}/${art}`, 768),
  logo: image(`/uploads/store/game/${id}/${mark}`, 64),
}));

export function GamePicker() {
  const { openSearch } = useDiscoverySearch();
  return (
    <div className="game-grid">
      {games.map((game) => (
        <button key={game.name} type="button" className="game-card" onClick={() => openSearch(game.name)}>
          <img className="game-card__art" src={game.art} alt="" />
          <span className="game-card__shade" aria-hidden="true" />
          <span className="game-card__label">
            <img className="game-card__logo" src={game.logo} alt="" />
            <span>{game.name}</span>
          </span>
        </button>
      ))}
      <button type="button" className="game-card game-card--find" onClick={() => openSearch()}>
        <span className="game-card__find">
          <Search size={18} aria-hidden="true" />
          <span>Find your game…</span>
          <ArrowRight size={16} aria-hidden="true" />
        </span>
      </button>
    </div>
  );
}
