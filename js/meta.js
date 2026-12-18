// Saves, achievements, cosmetics. Storage keys are prefixed with the game id.
export const KEY = 'sinkhole.save';

export const ACH = [
  { id: 'first', name: 'First Bite', desc: 'Swallow anything at all.' },
  { id: 'car', name: 'Fender Bender', desc: 'Swallow a car.' },
  { id: 'bus', name: 'Last Stop', desc: 'Swallow a bus.' },
  { id: 'house', name: 'Home Wrecker', desc: 'Swallow a house.' },
  { id: 'tower', name: 'Skyline Snack', desc: 'Swallow a skyscraper.' },
  { id: 'rival', name: 'Hole Eats Hole', desc: 'Swallow a rival hole.' },
  { id: 'serial', name: 'Serial Sinker', desc: 'Swallow 5 rivals in one round.' },
  { id: 'kingslayer', name: 'Kingslayer', desc: 'Swallow the hole that was in 1st place.' },
  { id: 'leader', name: 'Top of the Pile', desc: 'Take the #1 spot on the leaderboard.' },
  { id: 'win', name: 'Biggest at the Bell', desc: 'Win a timed round.' },
  { id: 'winHard', name: 'Bell on Hard', desc: 'Win a timed round on Hard.' },
  { id: 'size10', name: 'Big Dig', desc: 'Grow to 10 m across.' },
  { id: 'size25', name: 'Crater', desc: 'Grow to 25 m across.' },
  { id: 'size50', name: 'Mega Pit', desc: 'Grow to 50 m across.' },
  { id: 'size100', name: 'Century Pit', desc: 'Grow to 100 m across.' },
  { id: 'size200', name: 'Landslide', desc: 'Grow to 200 m across.' },
  { id: 'fill', name: 'Wall to Wall', desc: 'Grow until your hole touches all four edges of the map at once.' },
  { id: 'decoy', name: 'Decoy', desc: 'Lead a road crew chasing you over a rival, so it patches them instead.' },
  { id: 'trees', name: 'Deforestation', desc: 'Swallow 25 trees in one round.' },
  { id: 'jam', name: 'Traffic Jam', desc: 'Swallow 10 cars or vans within 10 seconds.' },
  { id: 'getaway', name: 'Clean Getaway', desc: 'Finish a timed round in the top 3 without being patched.' },
  { id: 'endless5', name: 'Bottomless', desc: 'Survive 5 minutes in Endless.' },
  { id: 'thousand', name: 'Grand Appetite', desc: 'Swallow 1,000 things in total.' },
  { id: 'crane', name: 'Heavy Lifting', desc: 'Swallow a dock crane in the Harbour.' },
  { id: 'lighthouse', name: 'Lights Out', desc: 'Swallow the Harbour lighthouse.' },
  { id: 'ship', name: 'Abandon Ship', desc: 'Swallow a cargo ship in the Harbour dry docks.' },
  { id: 'combo50', name: 'Chain Reaction', desc: 'Chain 50 swallows, each within 1.2 s of the last.' },
  { id: 'castle', name: 'Storm the Castle', desc: 'Swallow the fairy-tale castle at the heart of the Funfair.' },
  { id: 'ferris', name: 'Big Wheel Keeps on Sinking', desc: 'Swallow a Ferris wheel.' },
  { id: 'daily', name: 'Daily Digger', desc: 'Finish a Daily round.' },
  { id: 'streak3', name: 'Three-Day Dig', desc: 'Play the Daily three days in a row.' },
  { id: 'airliner', name: 'Cleared for Descent', desc: 'Swallow an airliner at the Airport.' },
  { id: 'atc', name: 'Tower, Do You Copy?', desc: 'Swallow the Airport control tower.' },
  { id: 'teamwin', name: 'Team Effort', desc: 'Win a Teams round.' },
  { id: 'carry', name: 'Carry the Team', desc: 'Win a Teams round as your team\'s top scorer.' },
  { id: 'rushwin', name: 'Rush Hour', desc: 'Win a Rush round.' },
  { id: 'redline', name: 'Redline', desc: 'Push your Rush chain all the way to ×2.' },
];

// rim cosmetics
export const COS = [
  { id: 'crimson', name: 'Crimson', color: '#c8323c', glow: false },
  { id: 'concrete', name: 'Concrete', color: '#d6d3cc', glow: false },
  { id: 'hazard', name: 'Hazard', color: '#ffcc00', glow: false, ach: 'car' },
  { id: 'lava', name: 'Lava', color: '#ff5a1a', glow: true, pulse: true, ach: 'house' },
  { id: 'neon', name: 'Neon', color: '#22e8ff', glow: true, ach: 'rival' },
  { id: 'toxic', name: 'Toxic', color: '#7dff3a', glow: true, pulse: true, ach: 'trees' },
  { id: 'cone', name: 'Work Zone', color: '#ff7a1a', glow: false, ach: 'decoy' },
  { id: 'void', name: 'Void', color: '#9b5cff', glow: true, pulse: true, ach: 'tower' },
  { id: 'gold', name: 'Royal Gold', color: '#ffc83a', glow: true, ach: 'win' },
  { id: 'ice', name: 'Ice', color: '#a8e8ff', glow: true, ach: 'endless5' },
  { id: 'seaglass', name: 'Sea Glass', color: '#3fd9c0', glow: true, ach: 'crane' },
  { id: 'beacon', name: 'Beacon', color: '#ffe08a', glow: true, pulse: true, ach: 'lighthouse' },
  { id: 'deepsea', name: 'Deep Sea', color: '#1e6bff', glow: true, pulse: true, ach: 'ship' },
  { id: 'candy', name: 'Candy', color: '#ff5fd2', glow: true, ach: 'combo50' },
  { id: 'mint', name: 'Mint Ticket', color: '#3dffa2', glow: true, pulse: true, ach: 'castle' },
  { id: 'sunrise', name: 'Sunrise', color: '#ff9a3c', glow: true, pulse: true, ach: 'streak3' },
  { id: 'afterburner', name: 'Afterburner', color: '#ff3d6e', glow: true, pulse: true, ach: 'airliner' },
  { id: 'copper', name: 'Copper', color: '#e0874a', glow: true, ach: 'teamwin' },
  { id: 'captain', name: 'Captain', color: '#4fe0ff', glow: true, pulse: true, ach: 'carry' },
  { id: 'nitro', name: 'Nitro', color: '#38f0ff', glow: true, pulse: true, ach: 'rushwin' },
  { id: 'redline', name: 'Redline', color: '#ff2a2a', glow: true, ach: 'redline' },
  { id: 'eclipse', name: 'Eclipse', color: '#fff4c2', glow: true, pulse: true, ach: 'fill' },
  { id: 'ghost', name: 'Ghost', color: '#ffffff', glow: true, pulse: true, ach: 'thousand' },
  { id: 'rainbow', name: 'Rainbow', color: '#ffffff', glow: true, rainbow: true, ach: 'winHard' },
];

function defaults() {
  return {
    ver: 1, ach: {}, cos: 'crimson', mode: 'timed', diff: 'normal', map: 'city', muted: false, name: '',
    stats: { eaten: 0, rivals: 0, rounds: 0, wins: 0, teamWins: 0, patched: 0, bestSize: 0, timePlayed: 0 },
    best: {}, // "mode:diff" -> { size, rank, time }
    hintSeen: false,
    daily: { date: '', best: 0, rank: 0, tries: 0, streak: 0, last: '' },
  };
}

export function load() {
  const d = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return d;
    const s = JSON.parse(raw);
    // forward-compatible merge so old saves keep loading
    return { ...d, ...s, stats: { ...d.stats, ...(s.stats || {}) }, ach: { ...(s.ach || {}) }, best: { ...(s.best || {}) }, daily: { ...d.daily, ...(s.daily || {}) } };
  } catch (e) { return d; }
}

export function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* private mode */ } }

export const cosUnlocked = (s, c) => !c.ach || !!s.ach[c.ach];

// ---------- Daily: one seeded city per calendar day, same for everyone ----------
export const DAILY_CONDS = [
  { id: 'clear', name: 'Clear day', desc: 'An ordinary day in town.' },
  { id: 'rush', name: 'Rush hour', desc: 'Twice the traffic on every road.', traffic: 2 },
  { id: 'roadworks', name: 'Roadworks', desc: 'Road crews come twice as often, up to four at once.', diffOver: { crewEvery: 11, crewMax: 4 } },
  { id: 'giants', name: 'Big rivals', desc: 'Rivals start the round already grown.', bigRivals: true },
  { id: 'packed', name: 'Packed', desc: '34 holes share the map.', diffOver: { bots: 33 } },
];
export function dayKey(d = new Date()) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
export function prevDayKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d - 1));
}
export function dailySpec(key = dayKey()) {
  let h = 2166136261;
  for (const ch of 'sinkhole-daily:' + key) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  h >>>= 0;
  const num = Math.floor(Date.UTC(...key.split('-').map((v, i) => i === 1 ? v - 1 : +v)) / 864e5) - 20803; // 2026-12-17 = Daily #1
  return { key, seed: h % 1e9, map: num <= 1 ? ((h >>> 3) & 1 ? 'harbour' : 'city') : num <= 2 ? ['city', 'harbour', 'fair'][(h >>> 3) % 3] : num <= 3 ? ['city', 'harbour', 'fair', 'airport'][(h >>> 3) % 4] : ['city', 'harbour', 'fair', 'airport', 'ski'][(h >>> 3) % 5], cond: DAILY_CONDS[(h >>> 7) % DAILY_CONDS.length], num };
}
