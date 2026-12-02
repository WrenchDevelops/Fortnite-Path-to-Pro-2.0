function svg(viewBox: string, body: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" preserveAspectRatio="xMinYMid slice" aria-hidden="true">${body}</svg>`;
}

function star(cx: number, cy: number, radius: number, fill: string, points = 5) {
  const coords: string[] = [];
  for (let index = 0; index < points * 2; index += 1) {
    const size = index % 2 === 0 ? radius : radius * 0.38;
    const angle = -Math.PI / 2 + (index * Math.PI) / points;
    coords.push(`${(cx + Math.cos(angle) * size).toFixed(2)},${(cy + Math.sin(angle) * size).toFixed(2)}`);
  }
  return `<polygon points="${coords.join(' ')}" fill="${fill}"/>`;
}

function bands(colors: string[], width: number, height: number, vertical = false) {
  return colors.map((color, index) => {
    if (vertical) {
      const size = width / colors.length;
      return `<rect x="${(index * size).toFixed(2)}" width="${(size + 0.4).toFixed(2)}" height="${height}" fill="${color}"/>`;
    }
    const size = height / colors.length;
    return `<rect y="${(index * size).toFixed(2)}" width="${width}" height="${(size + 0.4).toFixed(2)}" fill="${color}"/>`;
  }).join('');
}

function tricolor(colors: string[], vertical = false) {
  return svg(vertical ? '0 0 3 2' : '0 0 3 2', bands(colors, 3, 2, vertical));
}

function unionJack() {
  return `<g><rect width="60" height="30" fill="#012169"/><path d="M0 0 L60 30 M60 0 L0 30" stroke="#fff" stroke-width="6"/><path d="M0 0 L60 30 M60 0 L0 30" stroke="#C8102E" stroke-width="2"/><path d="M30 0 V30 M0 15 H60" stroke="#fff" stroke-width="10"/><path d="M30 0 V30 M0 15 H60" stroke="#C8102E" stroke-width="6"/></g>`;
}

function unitedStates() {
  const stripe = 100 / 13;
  const rows = Array.from({ length: 13 }, (_, index) => `<rect y="${(index * stripe).toFixed(3)}" width="190" height="${(stripe + 0.15).toFixed(3)}" fill="${index % 2 ? '#fff' : '#B22234'}"/>`).join('');
  const cantonWidth = 76;
  const cantonHeight = stripe * 7;
  const dx = cantonWidth / 12;
  const dy = cantonHeight / 10;
  const stars = Array.from({ length: 9 }, (_, row) => Array.from({ length: row % 2 ? 5 : 6 }, (_, column) => star(dx * (row % 2 ? 2 + column * 2 : 1 + column * 2), dy * (row + 1), dy * 0.3, '#fff')).join('')).join('');
  return svg('0 0 190 100', `${rows}<rect width="${cantonWidth}" height="${cantonHeight.toFixed(3)}" fill="#3C3B6E"/>${stars}`);
}

function canada() {
  const leaf = 'M50 8 L61 22 L78 16 L72 33 L90 36 L74 46 L82 64 L64 54 L58 72 L50 58 L42 72 L36 54 L18 64 L26 46 L10 36 L28 33 L22 16 L39 22 Z M46 70 H54 V96 H46 Z';
  return svg('0 0 120 60', `<rect width="120" height="60" fill="#fff"/><rect width="30" height="60" fill="#FF0000"/><rect x="90" width="30" height="60" fill="#FF0000"/><g transform="translate(60 32) scale(0.42) translate(-50 -52)" fill="#FF0000"><path d="${leaf}"/></g>`);
}

function australia() {
  return svg('0 0 120 60', `<rect width="120" height="60" fill="#012169"/><svg width="60" height="30" viewBox="0 0 60 30">${unionJack()}</svg>${star(30, 46, 4.5, '#fff', 7)}${star(90, 16, 3, '#fff', 7)}${star(106, 30, 3, '#fff', 7)}${star(98, 48, 3.4, '#fff', 7)}${star(82, 40, 2.4, '#fff', 5)}`);
}

function newZealand() {
  const marked = (cx: number, cy: number) => `${star(cx, cy, 4, '#fff')}${star(cx, cy, 2.7, '#CC142B')}`;
  return svg('0 0 120 60', `<rect width="120" height="60" fill="#012169"/><svg width="60" height="30" viewBox="0 0 60 30">${unionJack()}</svg>${marked(88, 15)}${marked(106, 32)}${marked(92, 48)}${marked(76, 34)}`);
}

function greece() {
  const rows = Array.from({ length: 9 }, (_, index) => `<rect y="${index * 2}" width="27" height="2.05" fill="${index % 2 ? '#fff' : '#0D5EAF'}"/>`).join('');
  return svg('0 0 27 18', `${rows}<rect width="10" height="10" fill="#0D5EAF"/><rect x="4" width="2" height="10" fill="#fff"/><rect y="4" width="10" height="2" fill="#fff"/>`);
}

function india() {
  const spokes = Array.from({ length: 24 }, (_, index) => {
    const angle = (index / 24) * Math.PI * 2;
    return `<line x1="45" y1="30" x2="${(45 + Math.cos(angle) * 7).toFixed(2)}" y2="${(30 + Math.sin(angle) * 7).toFixed(2)}" stroke="#030080" stroke-width="0.6"/>`;
  }).join('');
  return svg('0 0 90 60', `${bands(['#FF9933', '#fff', '#138808'], 90, 60)}${spokes}<circle cx="45" cy="30" r="7" fill="none" stroke="#030080" stroke-width="0.9"/><circle cx="45" cy="30" r="1.3" fill="#030080"/>`);
}

function argentina() {
  const rays = Array.from({ length: 16 }, (_, index) => {
    const angle = (index / 16) * Math.PI * 2;
    return `<line x1="75" y1="45" x2="${(75 + Math.cos(angle) * 7).toFixed(2)}" y2="${(45 + Math.sin(angle) * 7).toFixed(2)}" stroke="#F6B40E" stroke-width="1.3"/>`;
  }).join('');
  return svg('0 0 150 90', `${bands(['#74ACDF', '#fff', '#74ACDF'], 150, 90)}${rays}<circle cx="75" cy="45" r="4" fill="#F6B40E"/>`);
}

const flags: Record<string, string> = {
  US: unitedStates(),
  CA: canada(),
  MX: svg('0 0 120 70', `${bands(['#006847', '#fff', '#CE1126'], 120, 70, true)}<circle cx="60" cy="35" r="7" fill="#6B3A12"/><ellipse cx="60" cy="34" rx="4" ry="6" fill="#2E7D32"/>`),
  BR: svg('0 0 200 140', `<rect width="200" height="140" fill="#009B3A"/><polygon points="100,12 186,70 100,128 14,70" fill="#FEDD00"/><circle cx="100" cy="70" r="32" fill="#002776"/><path d="M70 76 Q100 56 130 76" fill="none" stroke="#fff" stroke-width="5"/>`),
  AR: argentina(),
  CL: svg('0 0 150 100', `<rect width="150" height="50" fill="#fff"/><rect y="50" width="150" height="50" fill="#D52B1E"/><rect width="50" height="50" fill="#0039A6"/>${star(25, 25, 8, '#fff')}`),
  CO: svg('0 0 150 100', `<rect width="150" height="50" fill="#FCD116"/><rect y="50" width="150" height="25" fill="#003893"/><rect y="75" width="150" height="25" fill="#CE1126"/>`),
  PE: svg('0 0 3 2', bands(['#D91023', '#fff', '#D91023'], 3, 2, true)),
  GB: svg('0 0 60 30', unionJack()),
  IE: svg('0 0 3 2', bands(['#169B62', '#fff', '#FF883E'], 3, 2, true)),
  FR: tricolor(['#0055A4', '#fff', '#EF4135'], true),
  DE: tricolor(['#000', '#DD0000', '#FFCE00']),
  ES: svg('0 0 3 2', `<rect width="3" height="2" fill="#AA151B"/><rect y="0.5" width="3" height="1" fill="#F1BF00"/>`),
  IT: svg('0 0 3 2', bands(['#009246', '#fff', '#CE2B37'], 3, 2, true)),
  NL: tricolor(['#AE1C28', '#fff', '#21468B']),
  BE: svg('0 0 3 2', bands(['#000', '#FAE042', '#ED2939'], 3, 2, true)),
  PT: svg('0 0 3 2', `<rect width="1.2" height="2" fill="#046A38"/><rect x="1.2" width="1.8" height="2" fill="#DA020E"/><circle cx="1.2" cy="1" r="0.38" fill="none" stroke="#FFE000" stroke-width="0.08"/><circle cx="1.2" cy="1" r="0.14" fill="#FFE000"/>`),
  PL: svg('0 0 8 5', `<rect width="8" height="2.5" fill="#fff"/><rect y="2.5" width="8" height="2.5" fill="#DC143C"/>`),
  SE: svg('0 0 16 10', `<rect width="16" height="10" fill="#006AA7"/><rect x="5" width="2" height="10" fill="#FECC00"/><rect y="4" width="16" height="2" fill="#FECC00"/>`),
  NO: svg('0 0 22 16', `<rect width="22" height="16" fill="#BA0C2F"/><rect x="6" width="4" height="16" fill="#fff"/><rect y="6" width="22" height="4" fill="#fff"/><rect x="7" width="2" height="16" fill="#00205B"/><rect y="7" width="22" height="2" fill="#00205B"/>`),
  DK: svg('0 0 37 28', `<rect width="37" height="28" fill="#C60C30"/><rect x="12" width="4" height="28" fill="#fff"/><rect y="12" width="37" height="4" fill="#fff"/>`),
  FI: svg('0 0 18 11', `<rect width="18" height="11" fill="#fff"/><rect x="5" width="3" height="11" fill="#003580"/><rect y="4" width="18" height="3" fill="#003580"/>`),
  AT: tricolor(['#ED2939', '#fff', '#ED2939']),
  CH: svg('0 0 32 32', `<rect width="32" height="32" fill="#DA291C"/><rect x="13" y="6" width="6" height="20" fill="#fff"/><rect x="6" y="13" width="20" height="6" fill="#fff"/>`),
  CZ: svg('0 0 3 2', `<rect width="3" height="1" fill="#fff"/><rect y="1" width="3" height="1" fill="#D7141A"/><polygon points="0,0 1.5,1 0,2" fill="#11457E"/>`),
  GR: greece(),
  TR: svg('0 0 120 80', `<rect width="120" height="80" fill="#E30A17"/><circle cx="45" cy="40" r="18" fill="#fff"/><circle cx="52" cy="40" r="14.5" fill="#E30A17"/>${star(74, 40, 8, '#fff')}`),
  UA: svg('0 0 3 2', `<rect width="3" height="1" fill="#005BBB"/><rect y="1" width="3" height="1" fill="#FFD500"/>`),
  RU: tricolor(['#fff', '#0039A6', '#D52B1E']),
  AE: svg('0 0 3 2', `<rect width="3" height="0.67" fill="#00732F"/><rect y="0.67" width="3" height="0.66" fill="#fff"/><rect y="1.33" width="3" height="0.67" fill="#000"/><rect width="0.75" height="2" fill="#FF0000"/>`),
  SA: svg('0 0 3 2', `<rect width="3" height="2" fill="#006C35"/><path d="M0.55 1.25 H2.25 L2.45 1.15 L2.25 1.35 H0.55 Z" fill="#fff"/><rect x="2.2" y="1.05" width="0.12" height="0.32" fill="#fff"/>`),
  AU: australia(),
  NZ: newZealand(),
  JP: svg('0 0 3 2', `<rect width="3" height="2" fill="#fff"/><circle cx="1.5" cy="1" r="0.55" fill="#BC002D"/>`),
  KR: svg('0 0 3 2', `<rect width="3" height="2" fill="#fff"/><g transform="translate(1.5 1)"><circle r="0.36" fill="#CD2E3A"/><path d="M0 -0.36 a0.36 0.36 0 0 1 0 0.72 a0.18 0.18 0 0 1 0 -0.36 a0.18 0.18 0 0 0 0 -0.36" fill="#0047A0"/></g>`),
  CN: svg('0 0 3 2', `<rect width="3" height="2" fill="#DE2910"/>${star(0.55, 0.42, 0.2, '#FFDE00')}${star(1.05, 0.16, 0.07, '#FFDE00')}${star(1.22, 0.36, 0.07, '#FFDE00')}${star(1.22, 0.6, 0.07, '#FFDE00')}${star(1.05, 0.78, 0.07, '#FFDE00')}`),
  IN: india(),
  PH: svg('0 0 2 1', `<rect width="2" height="0.5" fill="#0038A8"/><rect y="0.5" width="2" height="0.5" fill="#CE1126"/><polygon points="0,0 0.9,0.5 0,1" fill="#fff"/>${star(0.22, 0.18, 0.06, '#FCD116')}${star(0.22, 0.82, 0.06, '#FCD116')}${star(0.48, 0.5, 0.06, '#FCD116')}<circle cx="0.22" cy="0.5" r="0.07" fill="#FCD116"/>`),
  SG: svg('0 0 3 2', `<rect width="3" height="1" fill="#EF3340"/><rect y="1" width="3" height="1" fill="#fff"/><circle cx="0.72" cy="0.52" r="0.26" fill="#fff"/><circle cx="0.84" cy="0.52" r="0.22" fill="#EF3340"/>${star(1.18, 0.32, 0.06, '#fff')}${star(1.34, 0.48, 0.06, '#fff')}${star(1.26, 0.68, 0.06, '#fff')}${star(1.04, 0.68, 0.06, '#fff')}${star(0.96, 0.48, 0.06, '#fff')}`),
};

export function flagMarkup(code: string) {
  return flags[code] ?? '';
}
