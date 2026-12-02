const base = process.env.SEARCH_VERIFY_BASE_URL || 'http://127.0.0.1:5173';
const cases = [
  ['Rotating', /endgame|offspawn|rotat/i],
  ['Storm surge', /storm|surge|vod review/i],
  ['Piece control', /edit|fight|vod review/i],
  ['How to win more fights', /fight/i],
  ['How to survive endgame with no materials', /endgame/i],
  ['How to become a better IGL', /igl/i],
];
let failed = false;
for (const [query, expected] of cases) {
  const response = await fetch(`${base}/api/search?category=masterclass&q=${encodeURIComponent(query)}`);
  const data = await response.json();
  const group = data.groups?.find(group => group.category === 'masterclass');
  const hits = group?.hits || [];
  const ok = response.ok && !group?.error && hits.some(hit => expected.test(hit.title));
  const safe = hits.every(hit => typeof hit.href === 'string' && hit.href.startsWith('/') && !('transcript' in hit) && !('url' in hit) && !('body' in hit));
  console.log(JSON.stringify({ query, ok: ok && safe, count: hits.length, firstTitles: hits.slice(0, 3).map(hit => hit.title), error: group?.error || null }));
  if (!ok || !safe) failed = true;
}
if (failed) process.exitCode = 1;
