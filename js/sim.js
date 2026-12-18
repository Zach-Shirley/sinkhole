// Sinkhole.io — pure game logic (no DOM). Runs in the browser and in node for balance sims.

export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- City layout ----
export const N = 8, BLOCK = 30, ROAD = 10, SW = 2.5;
export const SIZE = N * BLOCK + (N + 1) * ROAD; // 330
export const HALF = SIZE / 2;
export const blockOrigin = (i) => -HALF + ROAD + i * (BLOCK + ROAD);
export const roadCenter = (k) => -HALF + ROAD / 2 + k * (BLOCK + ROAD);

// w = width (x), d = depth (z), h = height. fit = half diagonal of footprint.
export const TYPES = [
  { key: 'cone', w: 0.45, d: 0.45, h: 0.75, label: 'cone' },
  { key: 'hydrant', w: 0.45, d: 0.45, h: 0.8, label: 'hydrant' },
  { key: 'person', w: 0.55, d: 0.4, h: 1.75, label: 'person' },
  { key: 'bin', w: 0.6, d: 0.6, h: 1.0, label: 'trash can' },
  { key: 'lamp', w: 0.35, d: 0.35, h: 5, label: 'street lamp' },
  { key: 'bush', w: 1.2, d: 1.2, h: 1.0, label: 'bush' },
  { key: 'bench', w: 1.8, d: 0.6, h: 0.9, label: 'bench' },
  { key: 'tree', w: 2.2, d: 2.2, h: 5.2, label: 'tree' },
  { key: 'kiosk', w: 2.6, d: 2.6, h: 2.8, label: 'kiosk' },
  { key: 'car', w: 1.9, d: 4.2, h: 1.45, label: 'car' },
  { key: 'van', w: 2.1, d: 5.0, h: 2.3, label: 'van' },
  { key: 'fountain', w: 5, d: 5, h: 2.2, label: 'fountain' },
  { key: 'bus', w: 2.6, d: 10.5, h: 3.2, label: 'bus' },
  { key: 'house', w: 8, d: 8, h: 6, label: 'house' },
  { key: 'shop', w: 10, d: 9, h: 5, label: 'shop' },
  { key: 'apt', w: 10, d: 10, h: 15, label: 'apartment block' },
  { key: 'office', w: 11.5, d: 11.5, h: 28, label: 'office tower' },
  { key: 'tower', w: 15, d: 15, h: 44, label: 'skyscraper' },
  // harbour district
  { key: 'crate', w: 1.1, d: 1.1, h: 1.1, label: 'crate' },
  { key: 'barrel', w: 0.7, d: 0.7, h: 1.0, label: 'barrel' },
  { key: 'forklift', w: 1.3, d: 2.4, h: 2.2, label: 'forklift' },
  { key: 'container', w: 2.5, d: 6, h: 2.6, label: 'shipping container' },
  { key: 'boat', w: 2.4, d: 7, h: 2.8, label: 'boat' },
  { key: 'lighthouse', w: 4.5, d: 4.5, h: 18, label: 'lighthouse' },
  { key: 'crane', w: 8, d: 6, h: 24, label: 'dock crane' },
  { key: 'warehouse', w: 11, d: 10, h: 7, label: 'warehouse' },
  { key: 'silo', w: 12, d: 12, h: 22, label: 'grain silo', vm: 1.6 },
  { key: 'terminal', w: 20, d: 14, h: 10, label: 'ferry terminal', vm: 2.2 },
  { key: 'ship', w: 7, d: 23, h: 9, label: 'cargo ship', vm: 2.8 },
  // funfair
  { key: 'cart', w: 1.4, d: 2.2, h: 2.3, label: 'snack cart' },
  { key: 'teacup', w: 2.2, d: 2.2, h: 1.5, label: 'teacup ride' },
  { key: 'stall', w: 3.2, d: 2.6, h: 3, label: 'game stall' },
  { key: 'droptower', w: 7, d: 7, h: 34, label: 'drop tower' },
  { key: 'carousel', w: 9.5, d: 9.5, h: 7.5, label: 'carousel', vm: 1.4 },
  { key: 'coaster', w: 8, d: 22, h: 12, label: 'roller coaster', vm: 2.2 },
  { key: 'ferris', w: 6, d: 24, h: 26, label: 'Ferris wheel', vm: 2.4 },
  { key: 'castle', w: 20, d: 16, h: 24, label: 'fairy-tale castle', vm: 1.8 },
  // airport
  { key: 'bag', w: 0.45, d: 0.7, h: 0.65, label: 'suitcase' },
  { key: 'bcart', w: 1.4, d: 2.6, h: 1.3, label: 'baggage cart' },
  { key: 'tug', w: 1.5, d: 2.4, h: 1.5, label: 'baggage tug' },
  { key: 'stairs', w: 2.2, d: 5.5, h: 3.6, label: 'boarding stairs' },
  { key: 'fuel', w: 2.5, d: 8, h: 3.2, label: 'fuel truck' },
  { key: 'heli', w: 2.6, d: 11, h: 3.4, label: 'helicopter' },
  { key: 'jet', w: 9, d: 11, h: 3.6, label: 'business jet', vm: 1.2 },
  { key: 'atc', w: 6, d: 6, h: 30, label: 'control tower', vm: 1.8 },
  { key: 'hangar', w: 20, d: 15, h: 11, label: 'hangar', vm: 1.5 },
  { key: 'aterm', w: 22, d: 15, h: 10, label: 'airport terminal', vm: 1.6 },
  { key: 'airliner', w: 22, d: 24, h: 8, label: 'airliner', vm: 1.6 },
  // ski town
  { key: 'snowman', w: 0.9, d: 0.9, h: 1.7, label: 'snowman' },
  { key: 'skier', w: 0.5, d: 1.7, h: 1.75, label: 'skier' },
  { key: 'sled', w: 0.7, d: 1.4, h: 0.5, label: 'sled' },
  { key: 'snowmobile', w: 1.2, d: 2.8, h: 1.3, label: 'snowmobile' },
  { key: 'pine', w: 2.4, d: 2.4, h: 7, label: 'pine tree', vm: 1.3 },
  { key: 'gondola', w: 2.4, d: 2.4, h: 2.6, label: 'gondola cabin' },
  { key: 'groomer', w: 3.2, d: 5.5, h: 3, label: 'piste groomer' },
  { key: 'chalet', w: 9, d: 8, h: 8, label: 'chalet', vm: 1.3 },
  { key: 'liftstation', w: 12, d: 10, h: 9, label: 'lift station', vm: 1.4 },
  { key: 'lodge', w: 20, d: 15, h: 14, label: 'ski lodge', vm: 1.7 },
  { key: 'skijump', w: 8, d: 24, h: 22, label: 'ski jump', vm: 2.4 },
];
export const T = {};
TYPES.forEach((t, i) => {
  t.id = i; T[t.key] = i;
  t.fit = 0.5 * Math.hypot(t.w, t.d);
  t.val = Math.max(0.28, 0.3 * Math.pow(t.w * t.d, 0.85) * Math.pow(1 + t.h / 8, 0.4)) * (t.vm || 1);
});

export const FIT_RATIO = 0.95; // object fits if fit < r * FIT_RATIO
export const START_R = 1.5;
// Growth: up to SOFT_R the radius follows area (r ~ area^0.5). Past it there is no cap any more: the radius
// grows faster (r ~ area^(GROW_EXP/2)), so a hole that keeps eating can swell to 200 m and beyond and
// fill the town wall to wall, which wins the round (see FILL).
export const SOFT_R = 46;
export const GROW_EXP = 1.5;
export const MAX_R = 1e4;
export const a2r = (area) => { const a = Math.sqrt(area / Math.PI); return a <= SOFT_R ? a : SOFT_R * Math.pow(a / SOFT_R, GROW_EXP); };
export const r2a = (r) => { const a = r <= SOFT_R ? r : SOFT_R * Math.pow(r / SOFT_R, 1 / GROW_EXP); return Math.PI * a * a; };
// regrowth waits while a hole sits on the spot, but only out to this distance from the hole's centre,
// so a huge hole still gets fresh things popping up (and falling in) across most of its mouth
export const REGROW_BLOCK_R = 16;
export const CELL = 8;
const GN = Math.ceil(SIZE / CELL);

const BOT_NAMES = ['Crater Kid', 'Gulpzilla', 'Pothole Pete', 'Deep Dish', 'Big Drain', 'Mr. Manhole', 'Sinkerella',
  'Dropzone', 'Abyss', 'The Pit', 'Swallow', 'Muncho', 'Bottomless', 'Void Boi', 'Chasm', 'Gobbler', 'Dirt Nap',
  'Tunnel Vision', 'Sinky', 'Grave Digger', 'Black Hole Sun', 'Mole Patrol', 'Hungry Road', 'Cave-In', 'Quarry',
  'Mud Pie', 'Burrow', 'Gaping Gus', 'Hollow Ella', 'Crust Buster', 'Rubble', 'Bedrock', 'Underpass', 'Basement',
  'Ditch Witch', 'Trench', 'Gully', 'Wormhole', 'Pocket Void', 'Slurp', 'Nom Nom', 'Gravel Gertie', 'Puddle',
  'Shaft', 'Fissure', 'Rift', 'Caldera', 'Geyser', 'Dent', 'Cavity', 'Notch', 'Scoop', 'Sinkhole Sam', 'Low Key',
  'Downstairs', 'Big Dig', 'Bore', 'Crumble', 'Hole Lotta Love', 'Pit Stop'];
const BOT_RIMS = ['#8d99a6', '#a88a6a', '#7f9c7a', '#9b7fa0', '#6f8fb0', '#b07a6f', '#a3a06a', '#6fa3a0', '#b08fa0', '#7a7f9c'];

export const DIFFS = {
  easy: { bots: 16, skill: [0.15, 0.5], aggr: 0.25, crewEvery: 30, crewMax: 1, crewSpeed: 11 },
  normal: { bots: 20, skill: [0.3, 0.7], aggr: 0.45, crewEvery: 22, crewMax: 2, crewSpeed: 12.5 },
  hard: { bots: 36, skill: [0.5, 0.95], aggr: 0.48, crewEvery: 15, crewMax: 3, crewSpeed: 14 },
};
// per-map tuning: Harbour Normal ran a little harder than City Normal (Endless bot-player medians ~165 s vs ~200 s, 120 seeds each)
export const MAPS = ['city', 'harbour', 'fair', 'airport', 'ski'];
// Ski Town Normal ran harder for a top player (0.95 autopilot won 21% of Rounds v City 31%); a 0.62 skill cap in Round (and Teams, Daily) brings it to ~31%; Rush and Endless keep the full field
export const MAP_TUNE = { harbour: { normal: { aggr: 0.42 } }, ski: { normal: { roundSkill: [0.3, 0.62] } } };
export const ROUND_TIME = 150;
// Teams mode: three sides; teammates can't swallow each other, every bite banks points for the side
// sides of 5 / 6 / 8: small enough that one player moves the team score
export const TEAM_BOTS = { easy: 14, normal: 17, hard: 23 };
export const TEAMS = [
  { id: 'red', name: 'Red', color: '#ff4a4a' },
  { id: 'blue', name: 'Blue', color: '#3d8bff' },
  { id: 'gold', name: 'Gold', color: '#ffc21a' },
];
// Rush: a short round where food regrows fast and quick chains of swallows multiply the gain, for every hole
export const RUSH_TIME = 90, RUSH_GAP = 1.0, RUSH_FULL = 30, RUSH_REGROW = 0.4;
export const rushMult = (chain) => 1 + Math.min(1, Math.max(0, chain - 1) / RUSH_FULL);
export const GRACE = 15, SMALL_R = 4, SMALL_BONUS = 1.2;

export const speedOf = (r) => 10 + 0.7 * Math.sqrt(r);
export const pitDepth = (r) => 3 + Math.min(r, 46) * 2.2 + Math.max(0, r - 46) * 0.8;

export class Sim {
  constructor(opts = {}) {
    this.mode = opts.mode || 'timed';
    this.map = MAPS.includes(opts.map) ? opts.map : 'city';
    this.diffKey = opts.diff || 'normal';
    this.diff = { ...DIFFS[this.diffKey], ...(MAP_TUNE[this.map]?.[this.diffKey] || {}), ...(opts.diffOver || {}) };
    if (this.diff.roundSkill && this.mode === 'timed' && !opts.rush && !opts.diffOver?.skill) this.diff.skill = this.diff.roundSkill;
    this.traffic = opts.traffic || 1;
    this.seed = opts.seed ?? ((Math.random() * 1e9) | 0);
    this.rand = makeRng(this.seed);
    this.t = 0;
    this.rush = !!opts.rush && this.mode === 'timed';
    this.timeLeft = this.mode === 'timed' ? (this.rush ? RUSH_TIME : ROUND_TIME) : Infinity;
    this.over = false;
    this.events = [];
    this.objects = [];
    this.falling = [];
    this.gone = [];
    this.holes = [];
    this.crews = [];
    this.crewTimer = 30;
    this.nextHoleId = 1;
    this.nextCrewId = 1;
    this.usedNames = new Set();
    this.grid = Array.from({ length: GN * GN }, () => []);
    this.genCity();
    if (opts.teams) {
      const order = [0, 1, 2].sort(() => this.rand() - 0.5);
      this.teams = order.map((k, i) => ({ ...TEAMS[k], idx: i, score: 0 }));
    } else this.teams = null;
    this.player = this.addHole({ name: opts.name || 'You', player: true, rim: this.teams ? this.teams[0].color : (opts.rim || '#c8323c') });
    if (this.teams) this.player.team = 0;
    this.placeSafe(this.player, true);
    if (opts.autopilot) { this.autopilot = true; this.player.skill = opts.autopilot; this.player.aggr = 0.6; }
    const nb = opts.bots ?? (this.teams ? TEAM_BOTS[this.diffKey] : this.diff.bots);
    for (let i = 0; i < nb; i++) {
      const b = this.addBot();
      if (this.teams) { b.team = (i + 1) % 3; b.rim = this.teams[b.team].color; }
      if (this.mode === 'endless' || opts.bigRivals) {
        const roll = this.rand();
        const r = roll < 0.6 ? START_R + this.rand() * 1.2 : roll < 0.9 ? 2.5 + this.rand() * 1.5 : 4 + this.rand() * 2;
        this.setR(b, r);
      }
      this.placeSafe(b);
    }
    this.leader = null;
    this.board = [];
    this.boardT = 0;
    this.updateBoard();
  }

  // ---------- city ----------
  cellOf(x, z) {
    const cx = Math.min(GN - 1, Math.max(0, ((x + HALF) / CELL) | 0));
    const cz = Math.min(GN - 1, Math.max(0, ((z + HALF) / CELL) | 0));
    return cz * GN + cx;
  }

  place(type, x, z, rot = 0, check = false, tint) {
    const t = TYPES[type];
    if (check) {
      const r = t.fit;
      const c0x = Math.max(0, ((x - r - 12 + HALF) / CELL) | 0), c1x = Math.min(GN - 1, ((x + r + 12 + HALF) / CELL) | 0);
      const c0z = Math.max(0, ((z - r - 12 + HALF) / CELL) | 0), c1z = Math.min(GN - 1, ((z + r + 12 + HALF) / CELL) | 0);
      for (let cz = c0z; cz <= c1z; cz++) for (let cx = c0x; cx <= c1x; cx++) {
        for (const o of this.grid[cz * GN + cx]) {
          const ot = TYPES[o.type];
          const lim = (ot.fit + r) * 0.78;
          if (Math.abs(o.x - x) < lim && Math.abs(o.z - z) < lim) return null;
        }
      }
    }
    const o = {
      id: this.objects.length, type, x, z, rot, hx: x, hz: z,
      fit: t.fit, val: t.val, h: t.h,
      state: 0, // 0 standing, 1 falling, 2 gone, 3 regrowing
      tint: tint ?? ((this.rand() * 1e6) | 0),
      y: 0, vy: 0, tilt: 0, tax: 0, taz: 0, ox: 0, oz: 0, ft: 0, owner: null, counted: false, respawnAt: 0, grow: 1, spin: 0,
    };
    this.objects.push(o);
    o.cell = this.cellOf(x, z);
    this.grid[o.cell].push(o);
    return o;
  }

  genCity() {
    const R = this.rand;
    const P = (type, x, z, rot, check) => this.place(type, x, z, rot ?? 0, check);
    this.blocks = [];
    const rq = () => (R() * 4 | 0) * Math.PI / 2;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const d = Math.max(Math.abs(i - 3.5), Math.abs(j - 3.5));
      let kind = d < 1 ? 'downtown' : d < 2 ? 'commercial' : 'residential';
      if (d >= 1) { const r = R(); if (r < 0.13) kind = 'park'; else if (r < 0.22) kind = 'parking'; }
      if (this.map === 'harbour') {
        // old town in the north, warehouses and boatyards, then the docks along the south quay
        const r = R();
        if (j === 7 && i % 2 === 1) kind = 'drydock';
        else if (j === 6 && i === 4) kind = 'terminal';
        else if (j >= 6) kind = 'docks';
        else if (j === 5) kind = r < 0.55 ? 'warehouse' : 'boatyard';
        else if (j >= 3 && i >= 3 && i <= 4) kind = 'market';
        else kind = r < 0.14 ? 'park' : r < 0.6 ? 'residential' : 'commercial';
        if (kind === 'commercial' && R() < 0.6) kind = 'residential';
      } else if (this.map === 'fair') {
        // castle at the heart, rides around it, midway stalls and a hotel or two on the outside, car parks on the rim
        const r = R();
        if (i === 3 && j === 3) kind = 'castle';
        else if (d < 1) kind = 'plaza';
        else if ((i === 2 && j === 2) || (i === 5 && j === 5) || (i === 5 && j === 2)) kind = 'ferris';
        else if (d < 2) kind = r < 0.35 ? 'coaster' : r < 0.7 ? 'carousel' : 'droptower';
        else if (d >= 3 && r < 0.3) kind = 'parking';
        else kind = r < 0.6 ? 'midway' : r < 0.76 ? 'picnic' : r < 0.82 ? 'coaster' : 'resort';
      } else if (this.map === 'airport') {
        // runway along the south edge, gates and aprons, the terminal row, then cargo, hotels and car parks to the north
        const r = R();
        if (j === 7) kind = 'runway';
        else if (j === 6) kind = i % 2 === 0 ? 'gate' : 'apron';
        else if (j === 5) kind = i === 0 || i === 7 ? 'hangar' : 'aterm';
        else if (j === 4 && i === 3) kind = 'atc';
        else if (j >= 3) kind = r < 0.35 ? 'cargo' : r < 0.5 ? 'heliport' : r < 0.7 ? 'hangar' : r < 0.85 ? 'hotel' : 'parking';
        else kind = r < 0.45 ? 'parking' : r < 0.65 ? 'hotel' : r < 0.8 ? 'park' : r < 0.9 ? 'commercial' : 'residential';
      } else if (this.map === 'ski') {
        // the mountain in the north: pistes, a ski jump, lift stations and lodges at the foot; the village below
        const r = R();
        if (j === 0 && i === 3) kind = 'skijump';
        else if (j === 0 && (i === 1 || i === 6)) kind = 'liftbase';
        else if (j <= 1) kind = 'piste';
        else if (j === 2) kind = i === 3 || i === 4 ? 'lodge' : i === 1 || i === 6 ? 'liftbase' : 'piste';
        else if (j <= 5) kind = r < 0.45 ? 'chalets' : r < 0.65 ? 'village' : r < 0.78 ? 'rink' : r < 0.9 ? 'parking' : 'forest';
        else kind = r < 0.45 ? 'chalets' : r < 0.72 ? 'hotel' : r < 0.86 ? 'parking' : 'forest';
      }
      const x0 = blockOrigin(i), z0 = blockOrigin(j);
      this.blocks.push({ i, j, x0, z0, kind });
    }
    // big structures first so small things fill around them
    for (const b of this.blocks) {
      const ix = b.x0 + SW, iz = b.z0 + SW, L = BLOCK - 2 * SW; // interior 25
      const lot = L / 2;
      const lc = (a) => a * lot + lot / 2;
      if (b.kind === 'residential') {
        for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) {
          const cx = ix + lc(a), cz = iz + lc(c);
          if (R() < 0.92) P(T.house, cx + (R() - 0.5) * 1.5, cz + (R() - 0.5) * 1.5, rq());
        }
      } else if (b.kind === 'commercial') {
        for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) {
          const cx = ix + lc(a), cz = iz + lc(c);
          const r = R();
          if (r < 0.4) P(T.shop, cx, cz, (R() * 2 | 0) * Math.PI / 2);
          else if (r < 0.78) P(T.apt, cx, cz, 0);
          else P(T.kiosk, cx, cz, 0);
        }
      } else if (b.kind === 'downtown') {
        if (R() < 0.55) P(T.tower, ix + L / 2, iz + L / 2, 0);
        else for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) {
          const r = R();
          P(r < 0.6 ? T.office : r < 0.85 ? T.apt : T.kiosk, ix + lc(a), iz + lc(c), 0);
        }
      } else if (b.kind === 'park') {
        if (R() < 0.7) P(T.fountain, ix + L / 2, iz + L / 2, 0);
      } else if (b.kind === 'parking') {
        for (let row = 0; row < 3; row++) for (let k = 0; k < 7; k++) {
          if (R() < 0.72) P(R() < 0.85 ? T.car : T.van, ix + 1.8 + k * 3.55, iz + 3.2 + row * 9.2, R() < 0.5 ? 0 : Math.PI);
        }
      } else if (b.kind === 'docks') {
        for (let row = 0; row < 2; row++) for (let k = 0; k < 7; k++) {
          if (R() < 0.8) P(T.container, ix + 1.7 + k * 3.6, iz + 3.5 + row * 7, 0);
        }
        if (b.j === 7 && b.i === 0) P(T.lighthouse, ix + L / 2, iz + 20, 0);
        else if (R() < 0.75) P(T.crane, ix + L / 2 + (R() - 0.5) * 8, iz + 20.5, 0);
      } else if (b.kind === 'drydock') {
        P(T.ship, ix + L / 2, iz + L / 2, Math.PI / 2 * (R() < 0.5 ? 1 : -1));
      } else if (b.kind === 'terminal') {
        P(T.terminal, ix + L / 2, iz + 9, 0);
      } else if (b.kind === 'warehouse') {
        P(R() < 0.3 ? T.silo : T.warehouse, ix + 6, iz + L / 2, 0); P(T.warehouse, ix + L - 6, iz + L / 2, 0);
      } else if (b.kind === 'boatyard') {
        for (let row = 0; row < 3; row++) for (let k = 0; k < 5; k++) {
          if (R() < 0.75) P(T.boat, ix + 2.5 + k * 5, iz + 4 + row * 8.5, R() < 0.5 ? 0 : Math.PI);
        }
      } else if (b.kind === 'castle') {
        P(T.castle, ix + L / 2, iz + L / 2, 0);
      } else if (b.kind === 'ferris') {
        P(T.ferris, ix + L / 2, iz + L / 2, R() < 0.5 ? 0 : Math.PI / 2);
      } else if (b.kind === 'coaster') {
        P(T.coaster, ix + 7, iz + L / 2, 0); if (R() < 0.6) P(T.coaster, ix + L - 7, iz + L / 2, Math.PI);
      } else if (b.kind === 'carousel') {
        P(T.carousel, ix + 7, iz + 7, 0);
        for (let a = 0; a < 3; a++) for (let c = 0; c < 3; c++) P(T.teacup, ix + 14 + a * 3.6, iz + 14 + c * 3.6, R() * 6.28);
      } else if (b.kind === 'droptower') {
        P(T.droptower, ix + L / 2, iz + L / 2, 0);
        for (let k = 0; k < 4; k++) P(T.stall, ix + 3 + k * 6.3, iz + 3, 0);
      } else if (b.kind === 'plaza') {
        P(T.fountain, ix + L / 2, iz + L / 2, 0);
        for (let k = 0; k < 4; k++) { P(T.stall, ix + 3 + k * 6.3, iz + 2.5, 0); P(T.stall, ix + 3 + k * 6.3, iz + L - 2.5, Math.PI); }
      } else if (b.kind === 'midway') {
        for (let row = 0; row < 3; row++) for (let k = 0; k < 6; k++) if (R() < 0.6) P(T.stall, ix + 2.4 + k * 4.05, iz + 3 + row * 9.2, row === 1 ? Math.PI : 0);
      } else if (b.kind === 'resort') {
        P(T.apt, ix + 7, iz + 7, 0); P(R() < 0.5 ? T.shop : T.apt, ix + L - 7, iz + L - 7, 0);
      } else if (b.kind === 'gate') {
        P(T.airliner, ix + L / 2, iz + L / 2, Math.PI);
      } else if (b.kind === 'aterm') {
        P(T.aterm, ix + L / 2, iz + 9, 0);
      } else if (b.kind === 'hangar') {
        P(T.hangar, ix + L / 2, iz + 8, 0); P(T.jet, ix + L / 2 + (R() - 0.5) * 6, iz + 20, Math.PI);
      } else if (b.kind === 'atc') {
        P(T.atc, ix + L / 2, iz + L / 2, 0);
      } else if (b.kind === 'heliport') {
        P(T.heli, ix + 7, iz + L / 2, 0); if (R() < 0.7) P(T.heli, ix + L - 7, iz + L / 2, 0);
      } else if (b.kind === 'hotel') {
        P(T.apt, ix + 7, iz + 7, 0); P(R() < 0.5 ? T.office : T.apt, ix + L - 7, iz + L - 7, 0);
      } else if (b.kind === 'apron') {
        P(T.fuel, ix + 5, iz + L / 2, 0); P(T.stairs, ix + 12, iz + 6, 0); if (R() < 0.5) P(T.jet, ix + 17, iz + 16, Math.PI);
      } else if (b.kind === 'cargo') {
        for (let row = 0; row < 2; row++) for (let k = 0; k < 7; k++) if (R() < 0.7) P(T.container, ix + 1.7 + k * 3.6, iz + 3.5 + row * 7, 0);
      } else if (b.kind === 'skijump') {
        P(T.skijump, ix + L / 2, iz + L / 2, 0);
      } else if (b.kind === 'lodge') {
        P(T.lodge, ix + L / 2, iz + 9, 0);
      } else if (b.kind === 'liftbase') {
        P(T.liftstation, ix + L / 2, iz + 7, 0);
        for (let k = 0; k < 4; k++) P(T.gondola, ix + 3 + k * 6.2, iz + 19, 0);
      } else if (b.kind === 'chalets') {
        for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) if (R() < 0.9) P(T.chalet, ix + lc(a) + (R() - 0.5) * 1.5, iz + lc(c) + (R() - 0.5) * 1.5, rq());
      } else if (b.kind === 'village') {
        for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) { const r = R(); P(r < 0.4 ? T.shop : r < 0.7 ? T.chalet : r < 0.85 ? T.apt : T.kiosk, ix + lc(a), iz + lc(c), 0); }
      } else if (b.kind === 'rink') {
        P(T.fountain, ix + L / 2, iz + L / 2, 0);
      } else if (b.kind === 'market') {
        for (let a = 0; a < 3; a++) for (let c = 0; c < 3; c++) if (a !== 1 || c !== 1) P(T.kiosk, ix + 4 + a * 8.5, iz + 4 + c * 8.5, 0);
        P(T.fountain, ix + L / 2, iz + L / 2, 0);
      }
    }
    // roads: parked cars, buses, cones
    const air = this.map === 'airport';
    for (let k = 0; k <= N; k++) {
      const c = roadCenter(k);
      for (let j = 0; j < N; j++) {
        const s0 = blockOrigin(j), s1 = s0 + BLOCK;
        for (const vertical of [true, false]) {
          // keep the runway and its edge roads clear
          if (air && (vertical ? j === 7 : k >= 7)) continue;
          for (const side of [-1, 1]) {
            for (let s = s0 + 3; s < s1 - 3; s += 6.2) {
              if (R() < 0.33) {
                const ty = R() < 0.85 ? T.car : T.van;
                const off = c + side * 3.7, along = s + 1;
                if (vertical) P(ty, off, along, side > 0 ? 0 : Math.PI, true);
                else P(ty, along, off, side > 0 ? Math.PI / 2 : -Math.PI / 2, true);
              }
            }
          }
          if (R() < 0.12) {
            const along = s0 + 5 + R() * (BLOCK - 10), off = c + (R() < 0.5 ? -1.6 : 1.6);
            if (vertical) P(T.bus, off, along, 0, true); else P(T.bus, along, off, Math.PI / 2, true);
          }
          if (R() < 0.18) {
            const along = s0 + 4 + R() * (BLOCK - 8), off = c + (R() - 0.5) * 6;
            for (let q = 0; q < 5; q++) {
              const a = along + (q - 2) * 1.3, o2 = off + (R() - 0.5) * 0.6;
              if (vertical) P(T.cone, o2, a, 0, true); else P(T.cone, a, o2, 0, true);
            }
          }
        }
      }
    }
    // moving traffic: right-hand lanes, wrap around the map edge
    if (air) {
      // two airliners taxi the runway, half a lap apart
      const rz = blockOrigin(7) + BLOCK / 2;
      // each keeps to its own half of the runway and turns around at the ends, so they never meet
      for (const [x, a0, a1] of [[-HALF * 0.5, -HALF + 14, -14], [HALF * 0.5, 14, HALF - 14]]) {
        const o = P(T.airliner, x, rz, Math.PI / 2, false);
        if (o) { this.addMover(o, 'x', 5, a0, a1, false); o.mover.turnT = 4; }
      }
    }
    for (let k = 0; k <= N; k++) {
      const c = roadCenter(k);
      for (const vertical of [true, false]) {
        if (air && !vertical && k >= 7) continue;
        const n = Math.round((1 + (R() * 2.2 | 0)) * this.traffic);
        for (let q = 0; q < n; q++) {
          const dir = R() < 0.5 ? 1 : -1;
          const lane = c + dir * 1.8 * (vertical ? 1 : -1);
          // at the airport north-south traffic stops short of the runway and U-turns at the taxiway
          const zEnd = air && vertical ? roadCenter(7) : HALF;
          const along = -HALF + R() * (zEnd + HALF);
          const ty = R() < 0.12 ? T.bus : R() < 0.85 ? T.car : T.van;
          const x = vertical ? lane : along, z = vertical ? along : lane;
          const rot = vertical ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2);
          let o = P(ty, x, z, rot, true);
          // rush hour: extra cars retry a few spots instead of giving up on the first overlap
          for (let tries = 0; !o && q > 0 && this.traffic > 1 && tries < 6; tries++) {
            const al = -HALF + R() * (zEnd + HALF);
            o = P(ty, vertical ? lane : al, vertical ? al : lane, rot, true);
          }
          if (o && air && vertical) { this.addMover(o, 'z', dir * (6 + R() * 3), -HALF + 3, zEnd, false); o.mover.mid = c; }
          else if (o) this.addMover(o, vertical ? 'z' : 'x', dir * (6 + R() * 3), -HALF - 4, HALF + 4, true);
        }
      }
    }
    // block fill: sidewalks + lot details
    for (const b of this.blocks) {
      const ix = b.x0 + SW, iz = b.z0 + SW, L = BLOCK - 2 * SW;
      if (b.kind === 'runway') continue; // open tarmac: no sidewalk, lamps or walkers
      if (b.kind === 'piste' || b.kind === 'skijump') {
        // open snow: skiers traverse the slope, a groomer works it, sledders and snowmen at the edges
        for (let q = 0; q < 7; q++) {
          const o = P(T.skier, ix + 1 + R() * (L - 2), iz + 1 + R() * (L - 2), 0, true);
          if (o && R() < 0.8) this.addMover(o, 'x', (R() < 0.5 ? -1 : 1) * (3 + R() * 3), b.x0 + 1, b.x0 + BLOCK - 1, false);
        }
        const rndP = (n, type, m = 1) => { for (let q = 0; q < n; q++) P(type, ix + m + R() * (L - 2 * m), iz + m + R() * (L - 2 * m), R() * 6.28, true); };
        if (b.kind === 'piste') { rndP(8, T.pine, 1.3); rndP(3, T.sled); rndP(2, T.snowman); if (R() < 0.8) rndP(1, T.groomer, 3); rndP(R() < 0.6 ? 2 : 1, T.snowmobile, 2); }
        else { rndP(4, T.skier); rndP(4, T.pine, 1.3); }
        continue;
      }
      const ski = this.map === 'ski';
      // sidewalk ring items
      for (let e = 0; e < 4; e++) {
        for (let s = 2; s < BLOCK - 1; s += 7.5) {
          const pt = (off) => e === 0 ? [b.x0 + s, b.z0 + off] : e === 1 ? [b.x0 + s, b.z0 + BLOCK - off] : e === 2 ? [b.x0 + off, b.z0 + s] : [b.x0 + BLOCK - off, b.z0 + s];
          const [lx, lz] = pt(0.7);
          if (s < 3 || R() < 0.2) P(T.lamp, lx, lz, 0, true);
          const roll = R();
          const [px, pz] = pt(1.4 + R() * 0.6);
          if (roll < 0.12) P(ski && roll < 0.07 ? T.snowman : T.hydrant, px, pz, 0, true);
          else if (roll < 0.22) P(T.bin, px, pz, 0, true);
          else if (roll < 0.32) P(T.bench, px, pz, e < 2 ? 0 : Math.PI / 2, true);
        }
        const people = 2 + (R() * 3 | 0);
        for (let q = 0; q < people; q++) {
          const s = 1 + R() * (BLOCK - 2), off = 0.6 + R() * 1.6;
          const [px, pz] = e === 0 ? [b.x0 + s, b.z0 + off] : e === 1 ? [b.x0 + s, b.z0 + BLOCK - off] : e === 2 ? [b.x0 + off, b.z0 + s] : [b.x0 + BLOCK - off, b.z0 + s];
          const o = P(T.person, px, pz, R() * 6.28, true);
          if (o && R() < 0.55) {
            const along = e < 2 ? 'x' : 'z', a0 = (along === 'x' ? b.x0 : b.z0) + 0.8;
            this.addMover(o, along, (R() < 0.5 ? -1 : 1) * (1.1 + R() * 0.8), a0, a0 + BLOCK - 1.6, false);
          }
        }
      }
      const rnd = (n, type, margin = 1) => {
        for (let q = 0; q < n; q++) P(type, ix + margin + R() * (L - 2 * margin), iz + margin + R() * (L - 2 * margin), R() * 6.28, true);
      };
      if (b.kind === 'residential') { rnd(4, T.tree, 1.3); rnd(5, T.bush); rnd(2, T.car, 2); rnd(3, T.person); rnd(1, T.bin); }
      else if (b.kind === 'commercial') { rnd(3, T.tree, 1.3); rnd(5, T.person); rnd(2, T.bench); rnd(2, T.bin); rnd(2, T.bush); }
      else if (b.kind === 'downtown') {
        for (const [a, c] of [[1.5, 1.5], [L - 1.5, 1.5], [1.5, L - 1.5], [L - 1.5, L - 1.5]]) P(T.tree, ix + a, iz + c, 0, true);
        rnd(8, T.person); rnd(3, T.bench); rnd(2, T.bin); rnd(2, T.kiosk, 2);
      } else if (b.kind === 'park') { rnd(16, T.tree, 1.3); rnd(7, T.bench); rnd(10, T.person); rnd(8, T.bush); rnd(3, T.bin); rnd(1, T.kiosk, 2); }
      else if (b.kind === 'parking') { rnd(4, T.person); rnd(4, T.cone); }
      else if (b.kind === 'docks') { rnd(10, T.crate); rnd(8, T.barrel); rnd(2, T.forklift, 2); rnd(4, T.person); rnd(3, T.cone); }
      else if (b.kind === 'warehouse') { rnd(12, T.crate); rnd(6, T.barrel); rnd(3, T.forklift, 2); rnd(3, T.person); rnd(2, T.van, 3); }
      else if (b.kind === 'drydock') { rnd(6, T.crate); rnd(6, T.barrel); rnd(5, T.person); rnd(2, T.forklift, 2); }
      else if (b.kind === 'terminal') { rnd(14, T.person); rnd(3, T.bench); rnd(2, T.bin); rnd(2, T.kiosk, 2); rnd(3, T.car, 2); }
      else if (b.kind === 'castle') { rnd(8, T.person); rnd(4, T.cart, 1.5); rnd(4, T.bush); }
      else if (b.kind === 'plaza') { rnd(8, T.person); rnd(3, T.cart, 1.5); rnd(3, T.bench); rnd(2, T.bin); }
      else if (b.kind === 'ferris' || b.kind === 'coaster' || b.kind === 'droptower') { rnd(5, T.person); rnd(2, T.cart, 1.5); rnd(2, T.bin); rnd(3, T.bush); }
      else if (b.kind === 'carousel') { rnd(6, T.person); rnd(2, T.cart, 1.5); rnd(2, T.bench); }
      else if (b.kind === 'midway') { rnd(5, T.person); rnd(3, T.cart, 1.5); rnd(2, T.bin); }
      else if (b.kind === 'picnic') { rnd(12, T.tree, 1.3); rnd(6, T.bench); rnd(6, T.person); rnd(6, T.bush); rnd(2, T.cart, 1.5); }
      else if (b.kind === 'resort') { rnd(4, T.tree, 1.3); rnd(4, T.person); rnd(2, T.car, 2); rnd(3, T.bush); }
      else if (b.kind === 'boatyard') { rnd(6, T.barrel); rnd(4, T.crate); rnd(4, T.person); rnd(1, T.forklift, 2); }
      else if (b.kind === 'runway') { /* kept clear for the taxiing airliners */ }
      else if (b.kind === 'gate') { rnd(4, T.bcart, 2); rnd(2, T.tug, 2); rnd(1, T.stairs, 3); rnd(6, T.bag); rnd(3, T.person); rnd(4, T.cone); }
      else if (b.kind === 'apron') { rnd(6, T.bcart, 2); rnd(3, T.tug, 2); rnd(10, T.bag); rnd(4, T.person); rnd(5, T.cone); }
      else if (b.kind === 'aterm') { rnd(16, T.person); rnd(14, T.bag); rnd(3, T.bench); rnd(2, T.bin); rnd(3, T.car, 2); rnd(1, T.bus, 4); }
      else if (b.kind === 'hangar') { rnd(3, T.tug, 2); rnd(4, T.barrel); rnd(4, T.crate); rnd(3, T.person); rnd(1, T.forklift, 2); }
      else if (b.kind === 'atc') { rnd(4, T.tree, 1.3); rnd(4, T.person); rnd(2, T.car, 2); rnd(4, T.bush); }
      else if (b.kind === 'heliport') { rnd(3, T.person); rnd(3, T.cone); rnd(2, T.barrel); }
      else if (b.kind === 'hotel') { rnd(4, ski ? T.pine : T.tree, 1.3); rnd(6, T.person); rnd(6, T.bag); rnd(3, T.car, 2); rnd(3, T.bush); }
      else if (b.kind === 'cargo') { rnd(8, T.crate); rnd(4, T.forklift, 2); rnd(3, T.bcart, 2); rnd(3, T.person); rnd(1, T.van, 3); }
      else if (b.kind === 'lodge') { rnd(12, T.person); rnd(6, T.skier); rnd(3, T.bench); rnd(3, T.snowman); rnd(2, T.snowmobile, 2); rnd(3, T.pine, 1.3); }
      else if (b.kind === 'liftbase') { rnd(8, T.skier); rnd(6, T.person); rnd(2, T.snowmobile, 2); rnd(2, T.bench); rnd(2, T.pine, 1.3); }
      else if (b.kind === 'chalets') { rnd(5, T.pine, 1.3); rnd(2, T.snowman); rnd(2, T.sled); rnd(2, T.car, 2); rnd(3, T.person); rnd(1, T.snowmobile, 2); }
      else if (b.kind === 'village') { rnd(3, T.pine, 1.3); rnd(6, T.person); rnd(2, T.skier); rnd(2, T.bench); rnd(2, T.bin); rnd(1, T.kiosk, 2); }
      else if (b.kind === 'rink') { rnd(14, T.person); rnd(3, T.bench); rnd(3, T.snowman); rnd(2, T.kiosk, 2); rnd(4, T.pine, 1.3); }
      else if (b.kind === 'forest') { rnd(18, T.pine, 1.3); rnd(3, T.snowman); rnd(3, T.sled); rnd(4, T.person); }
      else if (b.kind === 'market') { rnd(16, T.person); rnd(6, T.crate); rnd(4, T.barrel); rnd(4, T.bench); rnd(3, T.bin); rnd(2, T.tree, 1.3); }
    }
  }

  addMover(o, axis, v, a0, a1, wrap) {
    o.mover = { axis, v, a0, a1, wrap };
    this.movers = this.movers || [];
    this.movers.push(o);
  }

  moveCell(o) {
    const c = this.cellOf(o.x, o.z);
    if (c === o.cell) return;
    const arr = this.grid[o.cell], i = arr.indexOf(o);
    if (i >= 0) { arr[i] = arr[arr.length - 1]; arr.pop(); }
    o.cell = c; this.grid[c].push(o);
  }

  updateMovers(dt) {
    if (!this.movers) return;
    for (const o of this.movers) {
      if (o.state !== 0) continue;
      const m = o.mover;
      if (m.turn > 0) {
        // pivoting in place at the end of its run (airliners)
        m.turn = Math.max(0, m.turn - dt);
        o.rot = m.rot0 + Math.PI * (1 - m.turn / m.turnT);
        if (m.turn === 0) o.rot = m.axis === 'x' ? (m.v > 0 ? Math.PI / 2 : -Math.PI / 2) : (m.v > 0 ? 0 : Math.PI);
        continue;
      }
      let p = (m.axis === 'x' ? o.x : o.z) + m.v * dt;
      if (m.wrap) {
        if (p > m.a1) p = m.a0; else if (p < m.a0) p = m.a1;
        // slow down behind a hole that is too big to cross? no: cars happily drive into holes
      } else if (p > m.a1 || p < m.a0) {
        m.v = -m.v; p = Math.max(m.a0, Math.min(m.a1, p));
        if (m.turnT) { m.turn = m.turnT; m.rot0 = o.rot; }
        else o.rot = m.axis === 'x' ? (m.v > 0 ? Math.PI / 2 : -Math.PI / 2) : (m.v > 0 ? 0 : Math.PI);
        // road traffic U-turns into the opposite lane
        if (m.mid !== undefined) { if (m.axis === 'z') o.x = 2 * m.mid - o.x; else o.z = 2 * m.mid - o.z; }
      }
      if (!m.wrap && o.rotSet !== true) { o.rot = m.axis === 'x' ? (m.v > 0 ? Math.PI / 2 : -Math.PI / 2) : (m.v > 0 ? 0 : Math.PI); o.rotSet = true; }
      if (m.axis === 'x') o.x = p; else o.z = p;
      this.moveCell(o);
    }
  }

  // ---------- holes ----------
  setR(h, r) { h.r = r; h.area = r2a(r); h.peak = Math.max(h.peak || 0, r); }
  targetR(h) { return Math.min(MAX_R, a2r(h.area)); }

  addHole({ name, player = false, rim = '#8d99a6', skill = 0.5, aggr = 0.4 }) {
    const h = {
      id: this.nextHoleId++, name, player, rim, skill, aggr,
      x: 0, z: 0, vx: 0, vz: 0, r: START_R, area: Math.PI * START_R * START_R, peak: START_R,
      alive: true, dying: 0, eater: null, respawnT: 0, spawnT: 0,
      think: 0, tx: 0, tz: 0, goal: 'food', prey: null, wob: this.rand() * 10,
      dashT: 0, dashCd: 0, eaten: 0, kills: 0, patched: 0, bornAt: this.t, team: -1, pts: 0,
    };
    this.holes.push(h);
    return h;
  }

  pickName() {
    for (let k = 0; k < 20; k++) {
      const n = BOT_NAMES[(this.rand() * BOT_NAMES.length) | 0];
      if (!this.usedNames.has(n)) { this.usedNames.add(n); return n; }
    }
    return BOT_NAMES[(this.rand() * BOT_NAMES.length) | 0] + ' ' + ((this.rand() * 90 + 10) | 0);
  }

  addBot() {
    const [a, b] = this.diff.skill;
    const s = a + (b - a) * this.rand();
    const h = this.addHole({
      name: this.pickName(), rim: BOT_RIMS[(this.rand() * BOT_RIMS.length) | 0], skill: s,
      aggr: Math.min(1, this.diff.aggr * (0.6 + this.rand() * 0.8)),
    });
    return h;
  }

  tallNear(x, z, rad) {
    const c0x = Math.max(0, ((x - rad - 12 + HALF) / CELL) | 0), c1x = Math.min(GN - 1, ((x + rad + 12 + HALF) / CELL) | 0);
    const c0z = Math.max(0, ((z - rad - 12 + HALF) / CELL) | 0), c1z = Math.min(GN - 1, ((z + rad + 12 + HALF) / CELL) | 0);
    for (let cz = c0z; cz <= c1z; cz++) for (let cx = c0x; cx <= c1x; cx++) for (const o of this.grid[cz * GN + cx]) {
      if (o.state === 0 && o.h > 3.5 && Math.hypot(o.x - x, o.z - z) < o.fit + rad) return true;
    }
    return false;
  }

  placeSafe(h, center = false) {
    let best = null, bestScore = -Infinity;
    for (let k = 0; k < 30; k++) {
      const x = center && k < 10 ? (this.rand() - 0.5) * 120 : (this.rand() - 0.5) * (SIZE - 20);
      const z = center && k < 10 ? (this.rand() - 0.5) * 120 : (this.rand() - 0.5) * (SIZE - 20);
      let score = 1e9;
      for (const o of this.holes) {
        if (o === h || !o.alive) continue;
        const d = Math.hypot(o.x - x, o.z - z) - o.r - h.r;
        const weight = o.r > h.r ? d : d + 15;
        if (weight < score) score = weight;
      }
      // don't drop a fresh hole under a roof where nobody can see it
      if (this.tallNear(x, z, h.r + 4)) score = Math.min(score, 0) - 60;
      if (score > 25) { best = [x, z]; break; }
      if (score > bestScore) { bestScore = score; best = [x, z]; }
    }
    h.x = best[0]; h.z = best[1]; h.tx = h.x; h.tz = h.z;
    h.vx = h.vz = 0; h.spawnT = 3;
  }

  respawn(h) {
    h.alive = true; h.dying = 0; h.eater = null; h.chain = 0; h.chainT = -9;
    this.setR(h, START_R); h.peak = START_R;
    if (!h.player) {
      this.usedNames.delete(h.name);
      h.name = this.pickName();
      const [a, b] = this.diff.skill;
      if (!h.fixedSkill) h.skill = a + (b - a) * this.rand();
      if (this.mode === 'endless' && this.rand() < 0.35) this.setR(h, 2 + this.rand() * 3);
    }
    h.eaten = 0; h.kills = 0; h.bornAt = this.t; h.patched = 0;
    this.placeSafe(h);
    this.events.push({ k: 'respawn', hole: h });
  }

  // ---------- main step ----------
  step(dt, input) {
    if (this.over) return;
    this.t += dt;
    if (this.mode === 'timed') {
      this.timeLeft -= dt;
      if (this.timeLeft <= 0) { this.timeLeft = 0; this.finish('time'); return; }
    }
    for (const h of this.holes) {
      if (!h.alive) {
        if (h.dying > 0) {
          h.dying -= dt;
          const e = h.eater;
          if (e) { h.x += (e.x - h.x) * Math.min(1, dt * 8); h.z += (e.z - h.z) * Math.min(1, dt * 8); }
          h.r = Math.max(0, h.r - dt * (h.r * 4 + 2));
          if (h.dying <= 0) h.r = 0;
          continue;
        }
        h.respawnT -= dt;
        if (h.respawnT <= 0) {
          if (h.player && this.mode === 'endless') continue;
          this.respawn(h);
        }
        continue;
      }
      if (h.spawnT > 0) h.spawnT -= dt;
      if (h.player && !this.autopilot) this.steerPlayer(h, input || {}, dt); else this.steerBot(h, dt);
      // move
      const sp = speedOf(h.r) * (h.dashT > 0 ? 1.8 : 1);
      h.x += h.vx * dt; h.z += h.vz * dt;
      const lim = HALF - 1;
      h.x = Math.max(-lim, Math.min(lim, h.x)); h.z = Math.max(-lim, Math.min(lim, h.z));
      if (h.dashT > 0) h.dashT -= dt;
      if (h.dashCd > 0) h.dashCd -= dt;
      h._sp = sp;
      // grow smoothly
      const tr = this.targetR(h);
      h.r += (tr - h.r) * Math.min(1, dt * 5);
      if (h.r > h.peak) h.peak = h.r;
      this.swallowObjects(h);
    }
    this.holeFights();
    // a hole that reaches all four edges of the map at once has swallowed the town: it wins
    for (const h of this.holes) {
      if (h.alive && h.x - h.r <= -HALF && h.x + h.r >= HALF && h.z - h.r <= -HALF && h.z + h.r >= HALF) {
        this.filler = h; this.events.push({ k: 'fill', hole: h }); this.finish('fill'); return;
      }
    }
    this.updateFalling(dt);
    this.updateCrews(dt);
    this.regrow(dt);
    this.updateMovers(dt);
    this.boardT -= dt;
    if (this.boardT <= 0) { this.boardT = 0.25; this.updateBoard(); }
  }

  applyMove(h, dx, dz, mag, dt) {
    const sp = speedOf(h.r) * (h.dashT > 0 ? 1.8 : 1);
    const tvx = dx * sp * mag, tvz = dz * sp * mag;
    const k = Math.min(1, dt * (h.dashT > 0 ? 12 : 7));
    h.vx += (tvx - h.vx) * k; h.vz += (tvz - h.vz) * k;
  }

  tryDash(h) {
    if (h.dashCd > 0 || h.r < 1.9) return false;
    h.dashT = 0.55; h.dashCd = 3.5; h.area *= 0.97;
    this.events.push({ k: 'dash', hole: h });
    return true;
  }

  steerPlayer(h, input, dt) {
    const mag = Math.min(1, input.mag || 0);
    let dx = input.dx || 0, dz = input.dz || 0;
    const l = Math.hypot(dx, dz) || 1;
    this.applyMove(h, dx / l, dz / l, mag, dt);
    if (input.dash) this.tryDash(h);
  }

  steerBot(h, dt) {
    h.think -= dt;
    if (h.think <= 0) {
      h.think = (0.75 - 0.5 * h.skill) + this.rand() * 0.2;
      this.botThink(h);
    }
    if (h.goal === 'chase' && h.prey && h.prey.alive) {
      h.tx = h.prey.x + h.prey.vx * 0.4; h.tz = h.prey.z + h.prey.vz * 0.4;
    }
    let dx = h.tx - h.x, dz = h.tz - h.z;
    const d = Math.hypot(dx, dz);
    h.wob += dt;
    const wob = Math.sin(h.wob * 1.7) * (0.35 - 0.25 * h.skill);
    const cs = Math.cos(wob), sn = Math.sin(wob);
    const rx = dx * cs - dz * sn, rz = dx * sn + dz * cs;
    // careless holes ease off as they reach their food; sharp ones keep full speed through it
    const mag = h.goal === 'food' ? Math.min(1, d / 3 + 0.25 + 0.75 * h.skill * h.skill) : 1;
    if (d > 0.2) this.applyMove(h, rx / d, rz / d, mag, dt); else this.applyMove(h, 0, 0, 0, dt);
  }

  botThink(h) {
    const s = h.skill;
    const sense = 10 + 16 * s + h.r * 2.5;
    let fx = 0, fz = 0, threat = false, closeThreat = false, dashNow = false, away = null;
    let prey = null, preyScore = 0;
    for (const o of this.holes) {
      if (o === h || !o.alive || this.mates(o, h)) continue;
      const d = Math.hypot(o.x - h.x, o.z - h.z);
      if (o.r > h.r * 1.12) {
        const gap = d - o.r - h.r;
        // careless holes notice a bigger one late; sharp ones keep a wide berth
        // a sharp hole only gives way to a bigger one that is coming for it or about to touch it
        const hunting = o.goal === 'chase' && o.prey === h;
        const coming = hunting || o.player || gap < 3 + 4 * s + speedOf(o.r) * 0.8;
        if (s > 0.6 && !coming) continue;
        if (gap < sense * (0.25 + 0.5 * s) && this.rand() < 0.3 + 0.7 * s) {
          const w = 1 / Math.max(1, gap + 2);
          fx += (h.x - o.x) / (d || 1) * w; fz += (h.z - o.z) / (d || 1) * w;
          threat = true; if (gap < 4) dashNow = true; if (gap < 4 + speedOf(o.r) * (hunting ? 1 : 0.6)) closeThreat = true;
        }
      } else if (h.r > o.r * 1.18 && d < sense * 1.3 && o.spawnT <= 0) {
        // sharp hunters weigh how quickly they can close the gap (bigger holes are faster)
        // and skip crumbs: a sharp hole won't chase a hole worth less than a fifth of its own size
        if (o.area < h.area * 0.2 * s * s) continue;
        const close = Math.max(0.5, speedOf(h.r) - speedOf(o.r) * 0.8);
        const sc = o.area / (d + 5) * (1 - s * s) + s * s * o.area / (2 + d / close);
        if (sc > preyScore) { preyScore = sc; prey = o; }
      }
    }
    for (const c of this.crews) {
      const d = Math.hypot(c.x - h.x, c.z - h.z);
      if (d < h.r + 10 + 8 * s && this.rand() < 0.3 + 0.7 * s) {
        const w = 1 / Math.max(1, d - h.r);
        fx += (h.x - c.x) / (d || 1) * w * 1.5; fz += (h.z - c.z) / (d || 1) * w * 1.5;
        threat = true;
      }
    }
    if (threat) {
      // steer away from walls too
      const wall = HALF - 20;
      if (h.x > wall) fx -= 0.3; if (h.x < -wall) fx += 0.3;
      if (h.z > wall) fz -= 0.3; if (h.z < -wall) fz += 0.3;
      const l = Math.hypot(fx, fz) || 1;
      // a sharp hole keeps eating while it backs off: it only picks food on the far side of the threat
      if (!closeThreat && s > 0.5 ) { away = [fx / l, fz / l]; }
      else {
      h.goal = 'flee'; h.prey = null;
      h.tx = h.x + fx / l * 25; h.tz = h.z + fz / l * 25;
      if (dashNow && s > 0.55) this.tryDash(h);
      return;
      }
    }
    // grace period: nobody goes hole-hunting in the first 15 s, so a new player can find their feet
    // skill also means seizing a good chance: a sharp hole hunts more often
    // in Rush a sharp hole won't break a live chain to chase, unless the catch is right beside it
    const live = this.rush && this.t - (h.chainT ?? -9) < RUSH_GAP && (h.chain || 0) >= 3;
    if (prey && live && s > 0.6 && Math.hypot(prey.x - h.x, prey.z - h.z) > h.r + 3) prey = null;
    if (prey && !away && this.t >= GRACE && this.rand() < h.aggr + 0.3 * s * s - 0.05) {
      h.goal = 'chase'; h.prey = prey;
      const d = Math.hypot(prey.x - h.x, prey.z - h.z);
      if (d < h.r + 6 && s > 0.6 && h.r > prey.r * 1.3) this.tryDash(h);
      return;
    }
    // food
    h.goal = 'food'; h.prey = null;
    const R = Math.min(sense, 40 + 30 * s);
    const c0x = Math.max(0, ((h.x - R + HALF) / CELL) | 0), c1x = Math.min(GN - 1, ((h.x + R + HALF) / CELL) | 0);
    const c0z = Math.max(0, ((h.z - R + HALF) / CELL) | 0), c1z = Math.min(GN - 1, ((h.z + R + HALF) / CELL) | 0);
    const lim = h.r * FIT_RATIO;
    let best = null, bestS = 0;
    const noise = 1 - s;
    // route choice: a sharp hole heads for the richest patch (sum of what fits in each grid cell),
    // a careless one for whatever single thing looks best. In Rush it also stays within reach of
    // its live chain.
    const chainLeft = this.rush ? RUSH_GAP - (this.t - (h.chainT ?? -9)) : 0;
    const reach = chainLeft > 0 ? speedOf(h.r) * chainLeft + h.r : Infinity;
    const cw = s * s;
    for (let cz = c0z; cz <= c1z; cz++) for (let cx = c0x; cx <= c1x; cx++) {
      let cellV = 0, cb = null, cbS = 0;
      for (const o of this.grid[cz * GN + cx]) {
        if (o.state !== 0 || o.fit >= lim) continue;
        const d = Math.hypot(o.x - h.x, o.z - h.z);
        cellV += o.val;
        let sc = o.val / (d + 3);
        if (noise > 0) sc *= 1 - noise * 0.7 * this.rand();
        if (d > reach) sc *= 1 - 0.8 * s;
        // stick with the current target rather than dithering between near-equal ones
        if (o === h.food) sc *= 1 + 0.6 * s;
        if (away && (o.x - h.x) * away[0] + (o.z - h.z) * away[1] < 0.3 * d) sc *= 0.05;
        if (sc > cbS) { cbS = sc; cb = o; }
      }
      if (!cb) continue;
      const dc = Math.hypot(cb.x - h.x, cb.z - h.z);
      let sc = cbS * (1 - cw) + cw * cellV / (dc + 6) * (dc > reach ? 1 - 0.8 * s : 1);
      if (sc > bestS) { bestS = sc; best = cb; }
    }
    h.food = best;
    if (best) { h.tx = best.x; h.tz = best.z; }
    else if (away) { h.goal = 'flee'; h.tx = h.x + away[0] * 25; h.tz = h.z + away[1] * 25; }
    else {
      // wander toward the middle-ish
      h.tx = h.x + (this.rand() - 0.5) * 60 - h.x * 0.2;
      h.tz = h.z + (this.rand() - 0.5) * 60 - h.z * 0.2;
    }
    const lim2 = HALF - 3;
    h.tx = Math.max(-lim2, Math.min(lim2, h.tx)); h.tz = Math.max(-lim2, Math.min(lim2, h.tz));
  }

  swallowObjects(h) {
    const r = h.r, lim = r * FIT_RATIO;
    const c0x = Math.max(0, ((h.x - r + HALF) / CELL) | 0), c1x = Math.min(GN - 1, ((h.x + r + HALF) / CELL) | 0);
    const c0z = Math.max(0, ((h.z - r + HALF) / CELL) | 0), c1z = Math.min(GN - 1, ((h.z + r + HALF) / CELL) | 0);
    for (let cz = c0z; cz <= c1z; cz++) for (let cx = c0x; cx <= c1x; cx++) {
      for (const o of this.grid[cz * GN + cx]) {
        if (o.state !== 0 || o.fit >= lim) continue;
        const dx = o.x - h.x, dz = o.z - h.z;
        const reach = r - o.fit * 0.35;
        if (dx * dx + dz * dz < reach * reach) this.startFall(o, h);
      }
    }
  }

  startFall(o, h) {
    o.state = 1; o.owner = h; o.ox = o.x - h.x; o.oz = o.z - h.z;
    o.y = 0; o.vy = 0; o.tilt = 0; o.ft = 0; o.counted = false;
    const l = Math.hypot(o.ox, o.oz);
    // tilt so the top tips toward the hole centre
    if (l > 0.01) { o.tax = -o.oz / l; o.taz = o.ox / l; } else { const a = this.rand() * 6.28; o.tax = Math.cos(a); o.taz = Math.sin(a); }
    o.spin = (this.rand() - 0.5) * 2;
    this.falling.push(o);
    this.events.push({ k: 'fall', obj: o, hole: h });
  }

  updateFalling(dt) {
    const keep = [];
    for (const o of this.falling) {
      const h = o.owner;
      o.ft += dt;
      const shrink = Math.exp(-3.2 * dt);
      o.ox *= shrink; o.oz *= shrink;
      const maxL = Math.max(0, h.r - o.fit * 0.6);
      const l = Math.hypot(o.ox, o.oz);
      if (l > maxL && l > 0) { o.ox *= maxL / l; o.oz *= maxL / l; }
      if (h.alive || h.dying > 0) { o.x = h.x + o.ox; o.z = h.z + o.oz; }
      const g = 26 + h.r * 2.5;
      o.vy += g * dt; o.y -= o.vy * dt;
      o.tilt = Math.min(1.35, o.tilt + dt * 3.2 / (1 + o.h * 0.06));
      if (!o.counted && o.y < -o.h * 0.5) {
        o.counted = true;
        if (h.alive) {
          this.eatObj(h, o);
        }
      }
      if (o.y < -(o.h + pitDepth(h.r) * 0.9) || o.ft > 3) {
        if (!o.counted && h.alive) this.eatObj(h, o);
        o.state = 2; o.owner = null;
        const f = o.fit;
        // regrow sooner when the city is thin, so long Endless runs keep food around
        this.goneCount = (this.goneCount || 0) + 1;
        const thin = this.goneCount / this.objects.length > 0.4 ? 0.5 : 1;
        o.respawnAt = this.t + thin * (this.rush ? RUSH_REGROW : 1) * (f < 1 ? 10 + this.rand() * 8 : f < 4 ? 20 + this.rand() * 15 : 45 + this.rand() * 30);
        // object goes back to its home spot when it regrows
        o.x = o.hx; o.z = o.hz; this.moveCell(o);
        const m = o.mover;
        if (m && !m.wrap) {
          // back home: face the way its home lane runs, and finish any half-done turn
          if (m.mid !== undefined) m.v = Math.abs(m.v) * (m.axis === 'z' ? Math.sign(o.x - m.mid) : -Math.sign(o.z - m.mid));
          m.turn = 0;
          o.rot = m.axis === 'x' ? (m.v > 0 ? Math.PI / 2 : -Math.PI / 2) : (m.v > 0 ? 0 : Math.PI);
        }
        this.gone.push(o);
        this.events.push({ k: 'gone', obj: o });
      } else keep.push(o);
    }
    this.falling = keep;
  }

  regrow(dt) {
    this._regrowT = (this._regrowT || 0) - dt;
    if (this.regrowing && this.regrowing.length) {
      this.regrowing = this.regrowing.filter((o) => { if (o.state !== 3) return false; o.grow = Math.min(1, o.grow + dt * 2.5); if (o.grow >= 1) { o.state = 0; (this._justGrown = this._justGrown || []).push(o); return false; } return true; });
    }
    if (this._regrowT > 0) return;
    this._regrowT = 1;
    const keep = [];
    for (const o of this.gone) {
      if (this.t < o.respawnAt) { keep.push(o); continue; }
      let clear = true;
      for (const h of this.holes) {
        if (!h.alive) continue;
        const d = Math.hypot(h.x - o.x, h.z - o.z);
        if (d < Math.min(h.r, REGROW_BLOCK_R) + o.fit + 3) { clear = false; break; }
      }
      if (!clear) { o.respawnAt = this.t + 2; keep.push(o); continue; }
      o.state = 3; o.grow = 0; o.y = 0; o.vy = 0; o.tilt = 0; this.goneCount--;
      (this.regrowing = this.regrowing || []).push(o);
      this.events.push({ k: 'regrow', obj: o });
    }
    this.gone = keep;
  }

  holeFights() {
    const hs = this.holes;
    for (let i = 0; i < hs.length; i++) {
      const a = hs[i]; if (!a.alive) continue;
      for (let j = i + 1; j < hs.length; j++) {
        const b = hs[j]; if (!b.alive || this.mates(a, b)) continue;
        let big = a, small = b;
        if (b.r > a.r) { big = b; small = a; }
        if (big.r < small.r * 1.15 || small.spawnT > 0) continue;
        const d = Math.hypot(big.x - small.x, big.z - small.z);
        if (d < big.r - small.r * 0.45) {
          this.killHole(small, big);
          if (!a.alive) break;
        }
      }
    }
  }

  // the player's hole grows a little faster while it is small (start and after a respawn)
  gain(h, o) { return h.player && h.r < SMALL_R ? o.val * SMALL_BONUS : o.val; }

  eatObj(h, o) {
    let g = this.gain(h, o);
    if (this.rush) {
      h.chain = this.t - (h.chainT ?? -9) < RUSH_GAP ? (h.chain || 0) + 1 : 1;
      h.chainT = this.t;
      if (h.chain > (h.bestChain || 0)) h.bestChain = h.chain;
      if (h.chain === RUSH_FULL + 1) this.events.push({ k: 'redline', hole: h });
      g *= rushMult(h.chain);
    }
    this.bank(h, g); h.eaten++;
    this.events.push({ k: 'eat', obj: o, hole: h });
  }

  // live chain multiplier (drops back to x1 once the gap runs out)
  chainOf(h) { return this.rush && this.t - (h.chainT ?? -9) < RUSH_GAP ? rushMult(h.chain || 0) : 1; }

  bank(h, amt) {
    h.area += amt; h.pts += amt;
    if (this.teams && h.team >= 0) this.teams[h.team].score += amt;
  }

  mates(a, b) { return this.teams !== null && a.team === b.team; }

  killHole(small, big) {
    const wasLeader = this.leader === small;
    small.alive = false; small.dying = 0.45; small.eater = big;
    small.respawnT = 3 + this.rand() * 4;
    if (small.player) small.respawnT = 2.5;
    this.bank(big, small.area * 0.4 + 2);
    big.kills++;
    for (const o of this.falling) if (o.owner === small) o.owner = big;
    this.events.push({ k: 'holeEat', hole: big, victim: small, wasLeader });
    if (small.player && this.mode === 'endless') {
      this.finish('eaten');
    }
  }

  // ---------- road crews ----------
  updateCrews(dt) {
    if (this.t > 20) this.crewTimer -= dt;
    if (this.crewTimer <= 0) {
      this.crewTimer = this.diff.crewEvery * (0.8 + this.rand() * 0.4);
      if (this.crews.length < this.diff.crewMax) this.spawnCrew();
    }
    const keep = [];
    for (const c of this.crews) {
      c.life -= dt; c.immune -= dt;
      let tgt = c.target;
      if (c.state === 'chase' && (!tgt || !tgt.alive || tgt.r > SOFT_R)) {
        const nb = this.board.find((h) => h.alive && h.r <= SOFT_R);
        tgt = c.target = nb && nb.r >= 3.5 ? nb : null;
        if (!tgt) c.state = 'leave';
      }
      if (c.life <= 0 && c.state === 'chase') c.state = 'leave';
      let tx, tz;
      if (c.state === 'chase') { tx = tgt.x; tz = tgt.z; }
      else { tx = c.exitX; tz = c.exitZ; }
      const dist = Math.hypot(tx - c.x, tz - c.z);
      const sp = this.diff.crewSpeed * (c.state === 'leave' ? 1.1 : 1);
      if (c.state === 'chase' && dist < tgt.r + 14) {
        // final approach: straight at the hole
        c.onRoad = false;
        c.hx = (tx - c.x) / (dist || 1); c.hz = (tz - c.z) / (dist || 1);
        c.x += c.hx * sp * dt; c.z += c.hz * sp * dt;
      } else {
        if (!c.onRoad) this.snapCrewToRoad(c);
        this.driveRoad(c, tx, tz, sp * dt);
      }
      // patch any hole it rolls over
      if (c.state === 'chase' && c.immune <= 0) {
        for (const h of this.holes) {
          if (!h.alive || h.r > SOFT_R) continue;
          const d = Math.hypot(h.x - c.x, h.z - c.z);
          if (d < h.r + 0.8) {
            const before = h.area;
            h.area = Math.max(Math.PI * START_R * START_R, h.area * 0.8);
            h.r = Math.min(h.r, this.targetR(h) + 0.4);
            h.patched++;
            this.events.push({ k: 'patch', crew: c, hole: h, target: c.target, lost: before - h.area });
            c.state = 'leave';
            break;
          }
        }
      }
      if (c.state === 'leave' && (Math.abs(c.x) > HALF + 4 || Math.abs(c.z) > HALF + 4 || dist < 2)) {
        this.events.push({ k: 'crewGone', crew: c });
        continue;
      }
      keep.push(c);
    }
    this.crews = keep;
  }

  spawnCrew() {
    // crews go after the biggest hole they can still patch; past SOFT_R (92 m across) a hole is beyond them
    const tgt = this.board.find((h) => h.alive && h.r <= SOFT_R) || null;
    if (!tgt || !tgt.alive || tgt.r < 3.5) return;
    // start on a road at the map edge far from target
    let best = null, bd = -1;
    for (let k = 0; k < 8; k++) {
      const idx = (this.rand() * (N + 1)) | 0;
      const side = (this.rand() * 4) | 0;
      const c = roadCenter(idx), e = HALF + 2;
      const p = side === 0 ? [c, -e, 0, 1] : side === 1 ? [c, e, 0, -1] : side === 2 ? [-e, c, 1, 0] : [e, c, -1, 0];
      const d = Math.hypot(p[0] - tgt.x, p[1] - tgt.z);
      if (d > 70 && d < 200) { best = p; break; }
      if (d > bd) { bd = d; best = p; }
    }
    const [x, z, hx, hz] = best;
    const c = {
      id: this.nextCrewId++, x, z, hx, hz, axis: hx !== 0 ? 'x' : 'z', dir: hx !== 0 ? hx : hz,
      onRoad: true, state: 'chase', target: tgt, life: 26, immune: 1, exitX: x, exitZ: z,
    };
    this.crews.push(c);
    this.events.push({ k: 'crew', crew: c });
  }

  snapCrewToRoad(c) {
    // jump to nearest road line
    const near = (v) => { const k = Math.round((v - roadCenter(0)) / (BLOCK + ROAD)); return roadCenter(Math.max(0, Math.min(N, k))); };
    const nx = near(c.x), nz = near(c.z);
    if (Math.abs(nx - c.x) < Math.abs(nz - c.z)) { c.x = nx; c.axis = 'z'; c.dir = c.hz >= 0 ? 1 : -1; }
    else { c.z = nz; c.axis = 'x'; c.dir = c.hx >= 0 ? 1 : -1; }
    c.onRoad = true;
  }

  driveRoad(c, tx, tz, step) {
    const P = BLOCK + ROAD;
    let left = step, guard = 0;
    while (left > 1e-6 && guard++ < 6) {
      const pos = c.axis === 'x' ? c.x : c.z;
      // next intersection along motion
      const kf = (pos - roadCenter(0)) / P;
      let nk = c.dir > 0 ? Math.floor(kf + 1e-6) + 1 : Math.ceil(kf - 1e-6) - 1;
      const next = roadCenter(nk);
      const dist = Math.abs(next - pos);
      const outside = nk < 0 || nk > N;
      if (dist > left || outside) {
        if (c.axis === 'x') c.x += c.dir * left; else c.z += c.dir * left;
        left = 0;
      } else {
        if (c.axis === 'x') c.x = next; else c.z = next;
        left -= dist;
        const dx = tx - c.x, dz = tz - c.z;
        if (Math.abs(dx) > Math.abs(dz)) { c.axis = 'x'; c.dir = dx >= 0 ? 1 : -1; }
        else { c.axis = 'z'; c.dir = dz >= 0 ? 1 : -1; }
        // entering the map: don't immediately turn back out
      }
    }
    c.hx = c.axis === 'x' ? c.dir : 0; c.hz = c.axis === 'z' ? c.dir : 0;
  }

  // ---------- board / end ----------
  updateBoard() {
    this.board = this.holes.filter((h) => h.alive).sort((a, b) => b.area - a.area);
    this.leader = this.board[0] || null;
    if (this.teams) this.teamBoard = [...this.teams].sort((a, b) => b.score - a.score);
  }

  teamRank(idx) { this.updateBoard(); return this.teamBoard.findIndex((t) => t.idx === idx) + 1; }

  rankOf(h) {
    this.updateBoard();
    const i = this.board.indexOf(h);
    return i < 0 ? this.board.length + 1 : i + 1;
  }

  finish(reason) {
    if (this.over) return;
    this.over = true;
    this.updateBoard();
    this.endReason = reason;
    this.events.push({ k: 'end', reason });
  }
}
