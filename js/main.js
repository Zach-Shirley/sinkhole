import { Sim, TYPES, T, ROUND_TIME, DIFFS, HALF, FIT_RATIO, START_R, RUSH_GAP, rushMult, SOFT_R } from './sim.js';
import { Renderer } from './render.js';
import { Audio } from './audio.js';
import { ACH, COS, load, save, cosUnlocked, dailySpec, dayKey, prevDayKey } from './meta.js';

const $ = (id) => document.getElementById(id);
const S = load();
const audio = new Audio();
// ?mute forces silence for this visit without touching the saved setting (used for testing)
const forceMute = new URLSearchParams(location.search).has('mute');
audio.setMuted(!!S.muted || forceMute);

const gl = $('gl'), h2 = $('hud2d');
const ctx2 = h2.getContext('2d');
let R;
try { R = new Renderer(gl); } catch (e) {
  document.body.innerHTML = '<div style="padding:40px;text-align:center;color:#fff">This game needs WebGL, which this browser has turned off.</div>';
  throw e;
}

let sim = null, state = 'menu', round = null, round_present = new Set();
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

// ---------- layout ----------
function resize() {
  const w = innerWidth, h = innerHeight;
  R.resize(w, h);
  const pr = Math.min(devicePixelRatio || 1, 2);
  h2.width = w * pr; h2.height = h * pr;
  ctx2.setTransform(pr, 0, 0, pr, 0, 0);
}
addEventListener('resize', resize);
resize();

// ---------- input ----------
const input = { dx: 0, dz: 0, mag: 0, dash: false };
const keys = new Set();
let mouse = null, joy = null;
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'escape' && !$('sheet').classList.contains('hidden')) { $('sheet').classList.add('hidden'); e.preventDefault(); return; }
  if ((k === 'escape' || k === 'p') && (state === 'play' || state === 'pause')) { togglePause(); e.preventDefault(); return; }
  if (k === 'm') { toggleMute(); return; }
  if (k === 'enter' && (state === 'menu' || state === 'over')) { startRound(); return; }
  if (k === ' ' || k === 'shift') { input.dash = true; e.preventDefault(); }
  keys.add(k);
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
gl.addEventListener('pointerdown', (e) => {
  audio.init();
  if (e.pointerType === 'mouse') { mouse = { x: e.clientX, y: e.clientY }; return; }
  joy = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY };
});
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') { mouse = { x: e.clientX, y: e.clientY }; return; }
  if (joy && e.pointerId === joy.id) {
    joy.x = e.clientX; joy.y = e.clientY;
    // drag the origin along so long drags stay responsive
    const dx = joy.x - joy.ox, dy = joy.y - joy.oy, l = Math.hypot(dx, dy), max = 70;
    if (l > max) { joy.ox = joy.x - dx / l * max; joy.oy = joy.y - dy / l * max; }
  }
});
const endJoy = (e) => { if (joy && e.pointerId === joy.id) joy = null; };
addEventListener('pointerup', endJoy); addEventListener('pointercancel', endJoy);
gl.addEventListener('contextmenu', (e) => e.preventDefault());
gl.addEventListener('mousedown', (e) => { if (e.button === 2 || e.button === 1) input.dash = true; });

const tmpP = { x: 0, y: 0, z: 0 };
function readInput() {
  let kx = 0, ky = 0;
  if (keys.has('a') || keys.has('arrowleft')) kx -= 1;
  if (keys.has('d') || keys.has('arrowright')) kx += 1;
  if (keys.has('w') || keys.has('arrowup')) ky -= 1;
  if (keys.has('s') || keys.has('arrowdown')) ky += 1;
  if (kx || ky) { input.dx = kx; input.dz = ky; input.mag = 1; return; }
  if (joy) {
    const dx = joy.x - joy.ox, dy = joy.y - joy.oy, l = Math.hypot(dx, dy);
    if (l < 6) { input.mag = 0; return; }
    input.dx = dx / l; input.dz = dy / l; input.mag = Math.min(1, l / 55);
    return;
  }
  if (mouse && !isTouch) {
    const p = sim.player;
    R.project(p.x, 0, p.z, tmpP);
    const dx = mouse.x - tmpP.x, dy = mouse.y - tmpP.y, l = Math.hypot(dx, dy);
    const dead = 10;
    if (l < dead) { input.mag = 0; return; }
    input.dx = dx / l; input.dz = dy / l; input.mag = Math.min(1, (l - dead) / 110);
    return;
  }
  input.mag = 0;
}

// ---------- UI wiring ----------
function setSeg(id, val) { for (const b of $(id).children) b.classList.toggle('on', b.dataset.v === val); }
function bindSeg(id, key) {
  for (const b of $(id).children) b.addEventListener('click', () => { audio.init(); audio.click(); S[key] = b.dataset.v; save(S); setSeg(id, S[key]); refreshMenu(); });
}
bindSeg('segMode', 'mode'); bindSeg('segDiff', 'diff'); bindSeg('segMap', 'map');
for (const b of [...$('segMap').children, ...$('segMode').children]) b.addEventListener('click', () => attract());
$('btnPlay').addEventListener('click', () => { audio.init(); startRound(); });
$('btnAgain').addEventListener('click', () => { audio.init(); startRound(); });
$('btnCopy').addEventListener('click', () => {
  const done = () => { $('btnCopy').textContent = 'Copied'; };
  try { navigator.clipboard.writeText(round.shareText).then(done, () => { $('btnCopy').textContent = round.shareText; }); } catch (e) { $('btnCopy').textContent = round.shareText; }
});
$('btnRestart').addEventListener('click', () => startRound());
$('btnResume').addEventListener('click', () => togglePause());
$('btnPause').addEventListener('click', () => togglePause());
$('btnQuit').addEventListener('click', () => toMenu());
$('btnOverMenu').addEventListener('click', () => toMenu());
$('btnMute').addEventListener('click', () => toggleMute());
$('btnMuteMenu').addEventListener('click', () => { audio.init(); toggleMute(); });
$('btnDash').addEventListener('pointerdown', (e) => { e.stopPropagation(); input.dash = true; });
$('btnStyle').addEventListener('click', () => openSheet('style'));
$('btnAwards').addEventListener('click', () => openSheet('awards'));
$('btnHow').addEventListener('click', () => openSheet('how'));
$('btnSheetClose').addEventListener('click', () => $('sheet').classList.add('hidden'));
$('sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') $('sheet').classList.add('hidden'); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') togglePause(); });

function toggleMute() {
  S.muted = !S.muted; save(S); audio.setMuted(S.muted || forceMute);
  $('btnMute').textContent = S.muted || forceMute ? '🔇' : '🔊';
  $('btnMuteMenu').textContent = 'Sound: ' + (S.muted ? 'off' : 'on') + (forceMute ? ' (muted by link)' : '');
}
$('btnMute').textContent = S.muted || forceMute ? '🔇' : '🔊';
$('btnMuteMenu').textContent = 'Sound: ' + (S.muted ? 'off' : 'on') + (forceMute ? ' (muted by link)' : '');

// size thresholds for the 'next thing you can swallow' hint
const TIERS = ['bench', 'stall', 'tree', 'forklift', 'car', 'van', 'lighthouse', 'atc', 'droptower', 'container', 'fountain', 'stairs', 'boat', 'fuel', 'carousel', 'heli', 'crane', 'bus', 'jet', 'house', 'shop', 'apt', 'warehouse', 'office', 'silo', 'tower', 'hangar', 'coaster', 'aterm', 'ship', 'terminal', 'airliner', 'ferris', 'castle']
  .filter((k) => T[k] !== undefined)
  .map((k) => { const t = TYPES[T[k]]; return { id: t.id, label: t.label, r: t.fit / FIT_RATIO + 0.02 }; }).sort((a, b) => a.r - b.r);
// city keeps the original keys so old saves' bests still show
const bestKey = (mode, diff, map) => mode + ':' + diff + (map === 'city' ? '' : ':' + map);
const MAP_NAME = { city: 'City', harbour: 'Harbour', fair: 'Funfair', airport: 'Airport', ski: 'Ski Town' };
const fmtSize = (r) => (r * 2).toFixed(r * 2 < 10 ? 1 : 0) + ' m';
const fmtTime = (t) => { t = Math.max(0, Math.ceil(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };

function refreshMenu() {
  setSeg('segMode', S.mode); setSeg('segDiff', S.diff); setSeg('segMap', S.map);
  const daily = S.mode === 'daily';
  $('segMap').classList.toggle('hidden', daily); $('segDiff').classList.toggle('hidden', daily);
  $('dailyCard').classList.toggle('hidden', !daily);
  if (daily) {
    const d = dailySpec(), dd = S.daily.date === d.key ? S.daily : null;
    $('dailyCard').innerHTML = `<b>Daily #${d.num}</b> · ${MAP_NAME[d.map]} · Normal · 2:30<br>
      <span class="cond">${d.cond.name}</span> — ${d.cond.desc}<br>
      Same city and rivals for everyone today. ${dd ? `Today's best: <b>${fmtSize(dd.best / 2)}</b>, #${dd.rank} (${dd.tries} ${dd.tries === 1 ? 'try' : 'tries'})` : 'Not played yet today.'}
      ${S.daily.streak > 1 && (S.daily.last === d.key || S.daily.last === prevDayKey(d.key)) ? ` · 🔥 ${S.daily.streak}-day streak` : ''}`;
  }
  const got = ACH.filter((a) => S.ach[a.id]).length;
  $('awardCount').textContent = `${got}/${ACH.length}`;
  const b = S.best[bestKey(S.mode, S.diff, S.map)];
  if (daily) { $('bestLine').textContent = 'A new city every day at midnight.'; return; }
  if (S.mode === 'teams') {
    $('bestLine').textContent = b ? `Best (${MAP_NAME[S.map]}, ${S.diff}): ${(b.pts || 0).toLocaleString()} pts for your team · ${S.stats.teamWins || 0} team win${S.stats.teamWins === 1 ? '' : 's'}`
      : `Three teams of ${{ easy: 'five', normal: 'six', hard: 'eight' }[S.diff]}. Teammates can't swallow each other; every bite scores for your side.`;
    return;
  }
  if (S.mode === 'rush' && !b) { $('bestLine').textContent = '90 seconds. Swallow things in quick succession to build a chain: up to ×2 on everything you eat.'; return; }
  $('bestLine').textContent = b ? (S.mode !== 'endless'
    ? `${S.mode === 'rush' ? 'Rush best' : 'Best'} (${MAP_NAME[S.map]}, ${S.diff}): ${fmtSize(b.size / 2)} · best finish #${b.rank}`
    : `Best (${MAP_NAME[S.map]}, ${S.diff}): ${fmtSize(b.size / 2)} · survived ${fmtTime(b.time)}`) : 'Tip: anything smaller than your hole falls in.';
}

function openSheet(kind) {
  audio.init(); audio.click();
  const body = $('sheetBody');
  $('sheet').classList.remove('hidden');
  if (kind === 'style') {
    $('sheetTitle').textContent = 'Rim style';
    body.innerHTML = '<div class="grid">' + COS.map((c) => {
      const un = cosUnlocked(S, c);
      const a = c.ach && ACH.find((x) => x.id === c.ach);
      return `<button class="cos ${S.cos === c.id ? 'on' : ''} ${un ? '' : 'locked'} ${c.glow ? 'glow' : ''} ${c.rainbow ? 'rainbow' : ''}" data-id="${c.id}" style="--c:${c.color}">
        <div class="sw"></div>${c.name}<small>${un ? (S.cos === c.id ? 'Equipped' : 'Tap to equip') : '🔒 ' + a.name}</small></button>`;
    }).join('') + '</div>';
    for (const b of body.querySelectorAll('.cos')) b.addEventListener('click', () => {
      const c = COS.find((x) => x.id === b.dataset.id);
      if (!cosUnlocked(S, c)) { toast(`Unlock with <b>${ACH.find((x) => x.id === c.ach).name}</b>`, ACH.find((x) => x.id === c.ach).desc); return; }
      S.cos = c.id; save(S); audio.click(); openSheet('style');
    });
  } else if (kind === 'awards') {
    $('sheetTitle').textContent = `Awards ${ACH.filter((a) => S.ach[a.id]).length}/${ACH.length}`;
    body.innerHTML = ACH.map((a) => {
      const c = COS.find((x) => x.ach === a.id);
      return `<div class="ach ${S.ach[a.id] ? 'got' : ''}"><div class="ic">${S.ach[a.id] ? '★' : '🔒'}</div><div class="tx"><b>${a.name}${S.ach[a.id] ? '' : ' <span class="lk">Locked</span>'}</b>${a.desc}${c ? `<div class="rw">Unlocks rim: ${c.name}</div>` : ''}</div></div>`;
    }).join('') + `<p style="color:var(--mute);font-size:13px">Lifetime: ${S.stats.eaten.toLocaleString()} things swallowed · ${S.stats.rivals} rivals · ${S.stats.wins} wins in ${S.stats.rounds} rounds</p>`;
  } else {
    $('sheetTitle').textContent = 'How to play';
    body.innerHTML = `<div class="how">
      <p><b>Steer the hole.</b> ${isTouch ? 'Drag anywhere on the screen.' : 'Point with the mouse, or use WASD / arrow keys.'}</p>
      <p><b>Swallow.</b> Anything that fits inside your hole tips in and falls. Each thing you swallow makes you bigger: cones and people first, then cars, buses, houses, towers.</p>
      <p><b>Hole eats hole.</b> A hole clearly bigger than yours can swallow you whole. Get bigger, then hunt them.</p>
      <p><b>Dash.</b> ${isTouch ? 'The DASH button' : 'Space, Shift or right-click'} gives a burst of speed for a sliver of your size.</p>
      <p><b>Road crews.</b> The city sends repair trucks after whoever is in 1st place. A truck patches the first hole it reaches and shrinks it by a fifth. Lead it over a rival and they get patched instead.</p>
      <p><b>Maps.</b> City has a downtown of skyscrapers. Harbour has an old town, a market square, warehouses, boatyards and container docks with cranes and a lighthouse on the quay. Funfair has game stalls, teacups, carousels, drop towers, roller coasters, Ferris wheels and a castle in the middle. Airport has suitcases, baggage carts, helicopters, business jets, hangars, a control tower, terminals and airliners at the gates and taxiing down the runway.</p>
      <p><b>Modes.</b> Round: biggest hole at the bell wins; if you're swallowed you respawn small. Rush: a 1:30 round where food regrows fast and quick chains of swallows multiply what you gain, up to ×2 (the bar shows how long until your chain breaks). Endless: one life, see how big you get. There is no size limit: a hole that grows until it touches all four edges of the map at once swallows the town and wins. Daily: one 2:30 round on today's city, with the same rivals and a condition of the day (rush hour, roadworks, big rivals…) for everyone; it changes at midnight.</p>
      <p>${isTouch ? '' : 'P or Esc pauses, M mutes.'}</p></div>`;
  }
}

// ---------- toasts ----------
function toast(title, sub, feed = false) {
  const d = document.createElement('div');
  d.className = 'toast' + (feed ? ' feed' : '');
  d.innerHTML = sub ? `<b>${title}</b>${sub}` : title;
  const box = $('toasts');
  box.appendChild(d);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => d.remove(), feed ? 2100 : 3300);
}

// ---------- achievements ----------
function unlock(id) {
  if (S.ach[id]) return;
  S.ach[id] = Date.now(); save(S);
  const a = ACH.find((x) => x.id === id);
  const c = COS.find((x) => x.ach === id);
  round.unlocks.push(id);
  audio.unlock();
  toast('🏆 ' + a.name, c ? `New rim unlocked: ${c.name}` : a.desc);
}

// ---------- round flow ----------
function startRound() {
  $('menu').classList.add('hidden'); $('over').classList.add('hidden'); $('pause').classList.add('hidden'); $('sheet').classList.add('hidden');
  $('hud').classList.remove('hidden');
  $('toasts').innerHTML = '';
  const cos = COS.find((c) => c.id === S.cos && cosUnlocked(S, c)) || COS[0];
  const daily = S.mode === 'daily' ? dailySpec() : null;
  sim = daily
    ? new Sim({ mode: 'timed', diff: 'normal', map: daily.map, seed: daily.seed, rim: cos.color, traffic: daily.cond.traffic, diffOver: daily.cond.diffOver, bigRivals: daily.cond.bigRivals })
    : new Sim({ mode: S.mode === 'teams' || S.mode === 'rush' ? 'timed' : S.mode, teams: S.mode === 'teams', rush: S.mode === 'rush', diff: S.diff, map: S.map, rim: cos.color });
  const myTeam = sim.teams ? sim.teams[0] : null;
  round_present = new Set(sim.objects.map((o) => o.type));
  R.setSim(sim);
  R.zoom = 1;
  round = { cos: myTeam ? { id: 'team', color: myTeam.color, glow: true } : cos, teams: !!myTeam, combo: 0, lastEat: -9, bestCombo: 0, pops: [], trees: 0, carTimes: [], unlocks: [], startStats: { ...S.stats }, patched: 0, daily, wasLeader: false, leaderT: 0, crewOnMe: false, saved: false, eatenBy: null };
  state = 'play';
  $('btnDash').classList.toggle('hidden', !isTouch);
  $('timer').classList.toggle('low', false);
  $('timer').classList.toggle('up', sim.mode !== 'timed');
  $('chain').classList.toggle('hidden', !sim.rush);
  hudRectsT = 0;
  $('timer').innerHTML = sim.mode === 'timed' ? fmtTime(sim.timeLeft) : '<small>ALIVE</small>0:00';
  const hint = $('hint');
  if (myTeam) hint.innerHTML = `You're on <b style="color:${myTeam.color}">${myTeam.name}</b>. Swallow anything smaller, and rival-coloured holes — your team shares every bite.`;
  else if (sim.rush) hint.innerHTML = 'Rush: 90 seconds. Keep swallowing without a break to build your chain, up to <b>×2</b> on everything you eat.';
  else hint.innerHTML = isTouch ? 'Drag anywhere to steer · swallow anything smaller than your hole' : 'Point the mouse (or WASD) to steer · swallow anything smaller than your hole';
  hint.classList.remove('hidden');
  round.hintT = S.hintSeen ? 4 : 7;
  S.hintSeen = true; save(S);
  last = performance.now(); acc = 0;
}

function togglePause() {
  if (state === 'play') { state = 'pause'; $('pause').classList.remove('hidden'); }
  else if (state === 'pause') { state = 'play'; $('pause').classList.add('hidden'); last = performance.now(); }
}

function toMenu() {
  state = 'menu';
  $('pause').classList.add('hidden'); $('over').classList.add('hidden'); $('hud').classList.add('hidden');
  $('menu').classList.remove('hidden');
  refreshMenu();
}

// under the size pill: the next thing that will fit, or once nothing is left to unlock, how close you are to filling the map
function nextLine(p, next) {
  if (!p.alive) return '';
  if (p.r > SOFT_R * 0.9) {
    // the circle must reach all four edges, so it is the edge farthest from the centre that counts
    const need = HALF + Math.max(Math.abs(p.x), Math.abs(p.z));
    const pct = Math.min(99, Math.floor(100 * p.r / need));
    return `wall to wall: ${pct}%` + (Math.max(Math.abs(p.x), Math.abs(p.z)) > HALF * 0.25 ? (innerWidth < 520 ? ' · go central' : ' · head for the middle') : '');
  }
  return next ? `next: ${next.label} at ${fmtSize(next.r)}` : '';
}

function endRound() {
  state = 'over';
  const p = sim.player;
  sim.updateBoard();
  const rank = p.alive ? sim.rankOf(p) : sim.board.length + 1;
  const timed = sim.mode === 'timed';
  // swallowed right before the bell: you'd respawn at start size, so count that, not an empty hole
  const size = timed ? (p.alive ? p.r : START_R) * 2 : p.peak * 2;
  S.stats.rounds++;
  const teams = round.teams, place = teams ? sim.teamRank(0) : 0, myT = teams ? sim.teams[0] : null;
  const mates = teams ? sim.holes.filter((h) => h.team === 0) : [];
  if (teams) {
    if (place === 1) { S.stats.teamWins = (S.stats.teamWins || 0) + 1; unlock('teamwin'); if (mates.every((h) => h.pts <= p.pts)) unlock('carry'); }
  } else {
    if (timed && rank === 1) { S.stats.wins++; unlock('win'); if (sim.diffKey === 'hard') unlock('winHard'); if (sim.rush) unlock('rushwin'); }
    if (timed && rank <= 3 && round.patched === 0) unlock('getaway');
  }
  const surv = sim.t;
  let newBest = false;
  if (round.daily) {
    const d = round.daily, D = S.daily;
    if (D.date !== d.key) { D.date = d.key; D.best = 0; D.rank = 0; D.tries = 0; }
    D.tries++;
    if (size > D.best) { D.best = size; newBest = size > START_R * 2 + 0.05; }
    if (!D.rank || rank < D.rank) D.rank = rank;
    if (D.last !== d.key) { D.streak = D.last === prevDayKey(d.key) ? D.streak + 1 : 1; D.last = d.key; }
    unlock('daily');
    if (D.streak >= 3) unlock('streak3');
  } else {
    const key = bestKey(teams ? 'teams' : sim.rush ? 'rush' : sim.mode, sim.diffKey, sim.map);
    const prev = S.best[key];
    if (teams) {
      const pts = Math.round(p.pts);
      if (!prev || pts > (prev.pts || 0)) newBest = pts > 0;
      S.best[key] = { size: Math.max(size, prev?.size || 0), pts: Math.max(pts, prev?.pts || 0), place: Math.min(place, prev?.place || 9) };
    } else {
    if ((!prev || size > prev.size) && size > START_R * 2 + 0.05) { newBest = true; }
    S.best[key] = {
      size: Math.max(size, prev?.size || 0),
      rank: Math.min(timed ? rank : 99, prev?.rank || 99),
      time: Math.max(timed ? 0 : surv, prev?.time || 0),
    };
    }
  }
  S.stats.bestSize = Math.max(S.stats.bestSize, p.peak * 2);
  save(S);
  audio.bell();
  $('hud').classList.add('hidden');
  $('over').classList.remove('hidden');
  const filled = sim.endReason === 'fill' ? sim.filler : null;
  if (filled && !teams) {
    $('overTitle').textContent = filled === p ? '🌍 Wall to wall! You swallowed the whole town' : `${filled.name} swallowed the whole town`;
    $('overSub').textContent = filled === p ? `Your hole reached all four edges of the map after ${fmtTime(surv)}.` : `It reached all four edges of the map at ${fmtSize(filled.r)}.`;
  } else if (teams) {
    const win = sim.teamBoard[0];
    $('overTitle').textContent = place === 1 ? `🏆 ${myT.name} team wins!` : `${myT.name} team finished ${place === 2 ? '2nd' : '3rd'}`;
    $('overSub').textContent = `${myT.name} banked ${Math.round(myT.score).toLocaleString()} pts` + (place === 1 ? `, ahead of ${sim.teamBoard[1].name} (${Math.round(sim.teamBoard[1].score).toLocaleString()}).` : `; ${win.name} won with ${Math.round(win.score).toLocaleString()}.`);
  } else if (timed) {
    $('overTitle').textContent = rank === 1 ? '🏆 Biggest at the bell!' : `Time! You finished #${rank}`;
    const top = sim.board[0];
    $('overSub').textContent = rank === 1 ? `Out of ${sim.holes.length} holes on ${sim.diffKey}.` : `${top.name} won at ${fmtSize(top.r)}.`;
    if (round.daily) $('overSub').textContent = `Daily #${round.daily.num} · ${round.daily.cond.name} · ` + $('overSub').textContent + ` Today's best: ${fmtSize(S.daily.best / 2)}.`;
  } else {
    $('overTitle').textContent = 'Swallowed!';
    $('overSub').textContent = `${round.eatenBy || 'A bigger hole'} got you after ${fmtTime(surv)}.`;
  }
  const eaten = S.stats.eaten - round.startStats.eaten, rivals = S.stats.rivals - round.startStats.rivals;
  $('overStats').innerHTML = teams ? `
    <div><b>${Math.round(p.pts).toLocaleString()}</b>your points${newBest ? ' · best!' : ''}</div>
    <div><b>${Math.round(100 * p.pts / Math.max(1, myT.score))}%</b>of your team's haul</div>
    <div><b>#${[...mates].sort((a, b) => b.pts - a.pts).indexOf(p) + 1}</b>on your team</div>
    <div><b>${eaten}</b>things swallowed</div>
    <div><b>${rivals}</b>rivals swallowed</div>
    <div><b>${fmtSize(size / 2)}</b>final size</div>` : `
    <div><b>${fmtSize(size / 2)}</b>${timed ? 'final size' : 'peak size'}${newBest ? ' · best!' : ''}</div>
    <div><b>${eaten}</b>things swallowed</div>
    <div><b>${rivals}</b>rivals swallowed</div>
    <div><b>${timed ? '#' + rank : fmtTime(surv)}</b>${timed ? 'final rank' : 'survived'}</div>
    <div><b>×${round.bestCombo}</b>${sim.rush ? `best chain (×${rushMult(round.bestCombo).toFixed(1)})` : 'best combo'}</div>
    <div><b>${round.patched}</b>times patched</div>`;
  $('toasts').innerHTML = '';
  $('btnCopy').classList.toggle('hidden', !round.daily);
  $('btnCopy').textContent = 'Copy result';
  round.shareText = round.daily ? `Sinkhole.io Daily #${round.daily.num} (${MAP_NAME[round.daily.map]}, ${round.daily.cond.name}): ${fmtSize(size / 2)}, #${rank} of ${sim.holes.length}` : '';
  $('overUnlocks').innerHTML = round.unlocks.length ? `<div class="un">🏆 ${round.unlocks.length} new award${round.unlocks.length > 1 ? 's' : ''}: ` + round.unlocks.map((id) => {
    const a = ACH.find((x) => x.id === id), c = COS.find((x) => x.ach === id);
    return `<b>${a.name}</b>${c ? ` <span class="rim">(${c.name} rim)</span>` : ''}`;
  }).join(', ') + '</div>' : '';
}

// ---------- events → audio, stats, achievements ----------
function handleEvents() {
  const p = sim.player;
  const touched = R.syncEvents(sim.events);
  for (const e of sim.events) {
    if (e.k === 'fall' && e.hole === p) {
      audio.gulp(e.obj.fit);
    } else if (e.k === 'eat' && e.hole === p) {
      const t = TYPES[e.obj.type];
      S.stats.eaten++;
      unlock('first');
      if (t.key === 'car' || t.key === 'van') {
        if (t.key === 'car') unlock('car');
        round.carTimes.push(sim.t); round.carTimes = round.carTimes.filter((x) => sim.t - x < 10);
        if (round.carTimes.length >= 10) unlock('jam');
      }
      if (t.key === 'bus') unlock('bus');
      if (t.key === 'house') unlock('house');
      if (t.key === 'tower') unlock('tower');
      if (t.key === 'crane') unlock('crane');
      if (t.key === 'lighthouse') unlock('lighthouse');
      if (t.key === 'ship') unlock('ship');
      if (t.key === 'castle') unlock('castle');
      if (t.key === 'ferris') unlock('ferris');
      if (t.key === 'airliner') unlock('airliner');
      if (t.key === 'atc') unlock('atc');
      if (t.key === 'tree' && ++round.trees >= 25) unlock('trees');
      if (S.stats.eaten >= 1000) unlock('thousand');
      if (e.obj.fit > 4) { audio.crunch(); R.shake = Math.min(1.2, R.shake + e.obj.fit * 0.06); }
      // combo: swallows less than 1.2 s apart
      round.combo = sim.rush ? p.chain : sim.t - round.lastEat < 1.2 ? round.combo + 1 : 1;
      round.lastEat = sim.t;
      round.bestCombo = Math.max(round.bestCombo, round.combo);
      if (round.combo >= 50) unlock('combo50');
      if (e.obj.fit > 2.2) pop(t.label.toUpperCase() + '!', e.obj.fit > 5 ? '#ffd166' : '#ffffff', 1 + Math.min(1, e.obj.fit / 10));
      else if (round.combo > 0 && round.combo % 10 === 0) pop(`COMBO ×${round.combo}`, '#ff8a95', 1.1);
    } else if (e.k === 'fill') {
      if (e.hole === p) { unlock('fill'); pop('WALL TO WALL!', '#fff4c2', 1.8); }
    } else if (e.k === 'redline') {
      if (e.hole === p) { unlock('redline'); pop('REDLINE ×2', '#ff4a4a', 1.4); }
    } else if (e.k === 'holeEat') {
      if (e.hole === p) {
        S.stats.rivals++; audio.holeEat(); R.shake = Math.min(1.2, R.shake + 0.5);
        unlock('rival');
        if (p.kills >= 5) unlock('serial');
        if (e.wasLeader) unlock('kingslayer');
        toast(`You swallowed <b>${esc(e.victim.name)}</b>`, '', true);
      } else if (e.victim === p) {
        audio.death(); round.eatenBy = e.hole.name;
        if (sim.mode === 'timed') toast(`Swallowed by <b>${esc(e.hole.name)}</b>`, 'Respawning small…');
      }
    } else if (e.k === 'crew') {
      if (e.crew.target === p) { audio.siren(); }
    } else if (e.k === 'patch') {
      if (e.hole === p) { round.patched++; S.stats.patched++; audio.patch(); R.shake = Math.min(1.2, R.shake + 0.4); toast('🚧 Patched! The road crew shrank you', '', true); }
      else if (e.target === p) { unlock('decoy'); toast(`🚧 The crew patched <b>${esc(e.hole.name)}</b> instead!`, '', true); }
    } else if (e.k === 'dash' && e.hole === p) audio.dash();
    else if (e.k === 'end') { /* handled in loop */ }
  }
  sim.events.length = 0;
  return touched;
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function checkProgress(dt) {
  const p = sim.player;
  if (!p.alive) return;
  const d = p.r * 2;
  if (d >= 10) unlock('size10');
  if (d >= 25) unlock('size25');
  if (d >= 50) unlock('size50');
  if (d >= 100) unlock('size100');
  if (d >= 200) unlock('size200');
  if (sim.leader === p && sim.t > 5) unlock('leader');
  if (sim.mode === 'endless' && sim.t >= 300) unlock('endless5');
}

// ---------- HUD ----------
let boardT = 0;
function updateHud(dt) {
  const p = sim.player;
  // once, the first time you pass the old 92 m limit: say what you are growing toward now
  if (p.alive && p.r > SOFT_R && !round.wallTold) { round.wallTold = true; toast('🌍 No size limit', 'Touch all four edges of the map at once to swallow the town.'); }
  if (sim.rush) {
    const ch = $('chain'), m = sim.chainOf(p), left = Math.max(0, RUSH_GAP - (sim.t - (p.chainT ?? -9))) / RUSH_GAP;
    ch.querySelector('b').textContent = '×' + m.toFixed(1);
    ch.style.setProperty('--t', m > 1 ? left : 0);
    ch.style.setProperty('--cc', m >= 2 ? '#ff4a4a' : m >= 1.5 ? '#ff9a3c' : '#ffd166');
    ch.classList.toggle('full', m >= 2);
  }
  if (sim.mode === 'timed') { $('timer').textContent = fmtTime(sim.timeLeft); $('timer').classList.toggle('low', sim.timeLeft <= 10); }
  else $('timer').innerHTML = '<small>ALIVE</small>' + fmtTime(sim.t);
  boardT -= dt;
  if (boardT <= 0) {
    boardT = 0.3;
    const b = sim.board;
    const myRank = b.indexOf(p);
    if (round.teams) {
      const tb = [...sim.teams].sort((x, y) => y.score - x.score);
      const rows = tb.map((t, i) => `<div class="r ${t.idx === 0 ? 'me' : ''}"><span>${i + 1}.</span><span class="n"><i class="tdot" style="background:${t.color}"></i>${t.name}${i === 0 ? ' 👑' : ''}</span><span class="s">${Math.round(t.score).toLocaleString()}</span></div>`);
      rows.push(`<div class="sep"></div><div class="r me"><span></span><span class="n">${esc(p.name)}</span><span class="s">${Math.round(p.pts).toLocaleString()} pts</span></div>`);
      $('board').innerHTML = rows.join('');
      $('sizeTxt').textContent = p.alive ? fmtSize(p.r) : '—';
      const next = TIERS.find((t) => t.r > p.r && round_present.has(t.id));
      $('nextTxt').textContent = nextLine(p, next);
      const pl = tb.findIndex((t) => t.idx === 0) + 1;
      $('rankTxt').textContent = `${sim.teams[0].name} ${pl === 1 ? '1st' : pl === 2 ? '2nd' : '3rd'}`;
    } else {
    const rows = b.slice(0, 5).map((h, i) => `<div class="r ${h === p ? 'me' : ''}"><span>${i + 1}.</span><span class="n">${i === 0 ? '👑 ' : ''}${esc(h.name)}</span><span class="s">${fmtSize(h.r)}</span></div>`);
    if (myRank >= 5) rows.push(`<div class="sep"></div><div class="r me"><span>${myRank + 1}.</span><span class="n">${esc(p.name)}</span><span class="s">${fmtSize(p.r)}</span></div>`);
    if (myRank < 0) rows.push(`<div class="sep"></div><div class="r me"><span>–</span><span class="n">${esc(p.name)}</span><span class="s">respawning</span></div>`);
    $('board').innerHTML = rows.join('');
    $('sizeTxt').textContent = p.alive ? fmtSize(p.r) : '—';
    const next = TIERS.find((t) => t.r > p.r && round_present.has(t.id));
    $('nextTxt').textContent = nextLine(p, next);
    $('rankTxt').textContent = myRank >= 0 ? `#${myRank + 1} of ${b.length}` : '';
    }
  }
  const chasing = sim.crews.some((c) => c.target === p && c.state === 'chase');
  $('crewWarn').classList.toggle('hidden', !chasing);
  $('btnDash').classList.toggle('cd', p.dashCd > 0 || p.r < 1.9);
  if (round.hintT > 0) { round.hintT -= dt; if (round.hintT <= 0) $('hint').classList.add('hidden'); }
  const rs = $('respawn');
  if (!p.alive && sim.mode === 'timed') { rs.classList.remove('hidden'); rs.textContent = `Respawning in ${Math.max(0, p.respawnT).toFixed(1)}…`; }
  else rs.classList.add('hidden');
}

// labels + crew arrows on the 2D layer
const lp = { x: 0, y: 0, z: 0 };
function pop(text, color, scale = 1) {
  if (!round) return;
  round.pops.push({ text, color, scale, t: 0, dx: (Math.random() - 0.5) * 40 });
  if (round.pops.length > 5) round.pops.shift();
}

function minimapRect(w, h) {
  const size = w < 520 ? 92 : 128, pad = 10;
  return { size, pad, x0: pad, y0: h - size - pad - (w < 520 ? 70 : 0) };
}
function drawMinimap(w, h) {
  const { size, x0, y0 } = minimapRect(w, h);
  ctx2.save();
  ctx2.globalAlpha = 0.85;
  ctx2.fillStyle = 'rgba(22,10,14,0.7)'; ctx2.strokeStyle = 'rgba(255,120,130,0.3)'; ctx2.lineWidth = 1;
  ctx2.beginPath(); ctx2.roundRect(x0, y0, size, size, 12); ctx2.fill(); ctx2.stroke();
  const m = (v) => (v + HALF) / (2 * HALF) * (size - 12) + 6;
  const p = sim.player;
  for (const ho of sim.holes) {
    if (!ho.alive || ho === p) continue;
    const rr = Math.max(1.6, ho.r / (2 * HALF) * size * 1.6);
    ctx2.fillStyle = ho.r > p.r * 1.15 ? '#ff6b6b' : p.r > ho.r * 1.15 ? '#9be38a' : '#e8e0d0';
    if (sim.leader === ho) ctx2.fillStyle = '#ffd166';
    ctx2.beginPath(); ctx2.arc(x0 + m(ho.x), y0 + m(ho.z), rr, 0, 6.283); ctx2.fill();
  }
  ctx2.fillStyle = '#ff9f43';
  for (const c of sim.crews) ctx2.fillRect(x0 + m(c.x) - 2.5, y0 + m(c.z) - 2.5, 5, 5);
  if (p.alive) {
    ctx2.strokeStyle = '#fff'; ctx2.lineWidth = 2; ctx2.fillStyle = '#d63a46';
    // small holes are drawn 1.6x so they show; a big one at true scale and see-through, so rivals inside it stay visible
    const pr = p.r < 20 ? p.r * 1.6 : p.r + 12;
    ctx2.beginPath(); ctx2.arc(x0 + m(p.x), y0 + m(p.z), Math.max(3, pr / (2 * HALF) * size), 0, 6.283);
    ctx2.globalAlpha = p.r > 20 ? 0.45 : 0.85; ctx2.fill(); ctx2.globalAlpha = 0.85; ctx2.stroke();
  }
  ctx2.restore();
}

function drawPops(dt) {
  const p = sim.player;
  if (!p.alive) { round.pops.length = 0; return; }
  R.project(p.x, 0, p.z, lp);
  round.pops = round.pops.filter((q) => (q.t += dt) < 1.1);
  round.pops.forEach((q, i) => {
    const k = q.t / 1.1;
    ctx2.globalAlpha = 1 - k * k;
    ctx2.font = `900 ${Math.round(20 * q.scale * (1 + 0.25 * Math.max(0, 1 - q.t * 6)))}px system-ui, sans-serif`;
    const y = lp.y - 40 - k * 50 - (round.pops.length - 1 - i) * 24;
    ctx2.lineWidth = 4; ctx2.strokeStyle = 'rgba(10,4,6,0.8)';
    ctx2.strokeText(q.text, lp.x + q.dx, y); ctx2.fillStyle = q.color; ctx2.fillText(q.text, lp.x + q.dx, y);
  });
  ctx2.globalAlpha = 1;
}

let lastLabelT = performance.now();
let hudRects = [], hudRectsT = 0;
function drawLabels() {
  const nowT = performance.now(), ldt = Math.min(0.1, (nowT - lastLabelT) / 1000); lastLabelT = nowT;
  const w = innerWidth, h = innerHeight;
  ctx2.clearRect(0, 0, w, h);
  const show = state === 'play' || state === 'pause';
  if (h2.style.visibility !== (show ? 'visible' : 'hidden')) h2.style.visibility = show ? 'visible' : 'hidden';
  if (!show) return;
  ctx2.textAlign = 'center'; ctx2.textBaseline = 'middle';
  const p = sim.player;
  // HUD panels (board, timer, chain meter, buttons, size pill, hints, minimap): names that slide under them fade right down
  if (!(nowT < hudRectsT)) {
    hudRectsT = nowT + 300;
    hudRects = ['board', 'timer', 'chain', 'topbtns', 'sizebar', 'hint', 'crewWarn', 'btnDash', 'respawn'].map((id) => $(id)).filter((e) => e.offsetParent && !e.classList.contains('hidden')).map((e) => e.getBoundingClientRect());
    const mm = minimapRect(w, h); hudRects.push({ left: mm.x0, right: mm.x0 + mm.size, top: mm.y0, bottom: mm.y0 + mm.size });
  }
  for (const ho of sim.holes) {
    if (!ho.alive) continue;
    R.project(ho.x, 0, ho.z - ho.r * 1.1, lp);
    if (lp.z > 1 || lp.x < -60 || lp.x > w + 60 || lp.y < -30 || lp.y > h + 30) continue;
    const big = ho.r > p.r * 1.15, small = p.r > ho.r * 1.15;
    const fs = Math.max(11, Math.min(18, 11 + ho.r * 0.4));
    ctx2.font = `800 ${fs}px system-ui, sans-serif`;
    const label = (sim.leader === ho ? '👑 ' : '') + (ho.player ? 'You' : ho.name);
    const tw = ctx2.measureText(label).width / 2, ty = lp.y - 6;
    ctx2.globalAlpha = hudRects.some((b) => lp.x + tw > b.left && lp.x - tw < b.right && ty + fs / 2 > b.top && ty - fs / 2 < b.bottom) ? 0.18 : 1;
    ctx2.lineWidth = 3.5; ctx2.strokeStyle = 'rgba(10,4,6,0.75)';
    ctx2.strokeText(label, lp.x, ty);
    ctx2.fillStyle = ho.player ? '#ffd6da' : big ? '#ff8a8a' : small ? '#b6f5a8' : '#ffffff';
    ctx2.fillText(label, lp.x, ty);
    ctx2.globalAlpha = 1;
  }
  // offscreen crew arrows
  for (const c of sim.crews) {
    R.project(c.x, 0, c.z, lp);
    const on = lp.z < 1 && lp.x > 0 && lp.x < w && lp.y > 0 && lp.y < h;
    if (on) continue;
    R.project(p.x, 0, p.z, tmpP);
    let dx = lp.x - tmpP.x, dy = lp.y - tmpP.y;
    if (lp.z > 1) { dx = -dx; dy = -dy; }
    const a = Math.atan2(dy, dx);
    const m = 34;
    const ex = Math.max(m, Math.min(w - m, w / 2 + Math.cos(a) * w)), ey = Math.max(m + 40, Math.min(h - m - 60, h / 2 + Math.sin(a) * h));
    ctx2.save(); ctx2.translate(ex, ey); ctx2.rotate(a);
    ctx2.fillStyle = c.target === p ? '#ff7a1a' : 'rgba(255,170,90,0.6)';
    ctx2.beginPath(); ctx2.moveTo(16, 0); ctx2.lineTo(-8, -11); ctx2.lineTo(-8, 11); ctx2.closePath(); ctx2.fill();
    ctx2.restore();
    ctx2.font = '16px system-ui'; ctx2.fillText('🚧', ex - Math.cos(a) * 22, ey - Math.sin(a) * 22);
  }
  drawMinimap(w, h);
  if (round) drawPops(state === 'play' ? ldt : 0);
  // joystick
  if (joy && state === 'play') {
    ctx2.strokeStyle = 'rgba(255,255,255,0.35)'; ctx2.lineWidth = 3;
    ctx2.beginPath(); ctx2.arc(joy.ox, joy.oy, 55, 0, Math.PI * 2); ctx2.stroke();
    ctx2.fillStyle = 'rgba(214,58,70,0.55)';
    const dx = joy.x - joy.ox, dy = joy.y - joy.oy, l = Math.min(55, Math.hypot(dx, dy)), a = Math.atan2(dy, dx);
    ctx2.beginPath(); ctx2.arc(joy.ox + Math.cos(a) * l, joy.oy + Math.sin(a) * l, 22, 0, Math.PI * 2); ctx2.fill();
  }
}

// ---------- loop ----------
let last = performance.now(), acc = 0, time = 0;
const STEP = 1 / 60;
const perf = { frames: 0, sum: 0, worst: 0, list: [], js: [] };
function frame(now) {
  requestAnimationFrame(frame);
  const j0 = performance.now();
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  time += dt;
  if (state === 'play') {
    readInput();
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 6) {
      sim.step(STEP, input);
      input.dash = false;
      acc -= STEP; n++;
      handleEvents();
      if (sim.over) break;
    }
    if (acc > STEP * 6) acc = 0;
    checkProgress(dt);
    S.stats.timePlayed += dt;
    updateHud(dt);
    if (sim.over) { endRound(); }
  }
  if (sim) {
    R.render(state === 'play' ? dt : 0, sim, round ? round.cos : null, time);
    perf.frames++; perf.sum += dt; perf.list.push(dt * 1000); if (perf.list.length > 300) perf.list.shift();
    perf.avg = perf.avg ? perf.avg * 0.95 + dt * 50 : dt * 1000;
    if (state === 'play' && !document.hidden && perf.list.length > 60) R.adapt(perf.avg);
  }
  drawLabels();
  perf.js.push(performance.now() - j0); if (perf.js.length > 300) perf.js.shift();
}

// attract mode behind the menu: a bot-only city
function attract() {
  const d = S.mode === 'daily' ? dailySpec() : null;
  sim = new Sim({ mode: 'endless', diff: 'normal', map: d ? d.map : S.map, seed: d ? d.seed : undefined, traffic: d?.cond.traffic, autopilot: 0.7 });
  R.setSim(sim);
  R.zoom = 1.6;
  round = null;
}
setInterval(() => { if (state === 'menu' && sim) { for (let i = 0; i < 2; i++) sim.step(1 / 60, input); sim.events.length = 0; if (sim.over) attract(); } }, 33);

// save stats periodically
setInterval(() => { if (state === 'play') save(S); }, 5000);

refreshMenu();
attract();
requestAnimationFrame(frame);

// test hook
window.__sink = {
  get sim() { return sim; }, get state() { return state; }, R, S, startRound, toMenu, input,
  perf, jsMs() { const l = [...perf.js].sort((a, b) => a - b); return { p50: l[l.length >> 1], p95: l[Math.floor(l.length * 0.95)] }; },
  fps() { const l = perf.list; return l.length ? 1000 / (l.reduce((a, b) => a + b, 0) / l.length) : 0; },
};
