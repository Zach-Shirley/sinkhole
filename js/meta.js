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
  { id: 'ghost', name: 'Ghost', color: '#ffffff', glow: true, pulse: true, ach: 'thousand' },
  { id: 'rainbow', name: 'Rainbow', color: '#ffffff', glow: true, rainbow: true, ach: 'winHard' },
];

function defaults() {
  return {
    ver: 1, ach: {}, cos: 'crimson', mode: 'timed', diff: 'normal', map: 'city', muted: false, name: '',
    stats: { eaten: 0, rivals: 0, rounds: 0, wins: 0, patched: 0, bestSize: 0, timePlayed: 0 },
    best: {}, // "mode:diff" -> { size, rank, time }
    hintSeen: false,
  };
}

export function load() {
  const d = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return d;
    const s = JSON.parse(raw);
    // forward-compatible merge so old saves keep loading
    return { ...d, ...s, stats: { ...d.stats, ...(s.stats || {}) }, ach: { ...(s.ach || {}) }, best: { ...(s.best || {}) } };
  } catch (e) { return d; }
}

export function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* private mode */ } }

export const cosUnlocked = (s, c) => !c.ach || !!s.ach[c.ach];
