// Sinkhole.io — Three.js renderer. Holes are real: the ground is stencil-masked, so swallowed things drop into a pit.
import * as THREE from './vendor/three.min.js';
import { TYPES, T, SIZE, HALF, N, BLOCK, ROAD, SW, roadCenter, blockOrigin, pitDepth, SOFT_R } from './sim.js';

const C = (hex) => new THREE.Color(hex);

// ---------- geometry helpers ----------
function colored(geo, hex) {
  geo = geo.index ? geo.toNonIndexed() : geo;
  const c = C(hex), n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return geo;
}
function merge(geos) {
  let count = 0;
  for (const g of geos) count += g.attributes.position.count;
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), col = new Float32Array(count * 3), uv = new Float32Array(count * 2);
  let o = 0;
  for (const g of geos) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    col.set(g.attributes.color.array, o * 3);
    uv.set(g.attributes.uv.array, o * 2);
    o += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}
function box(w, h, d, x, y, z, hex) {
  const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y + h / 2, z); return colored(g, hex);
}
function cyl(rt, rb, h, x, y, z, hex, seg = 8) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg); g.translate(x, y + h / 2, z); return colored(g, hex);
}
function ball(r, x, y, z, hex, detail = 0) {
  const g = new THREE.IcosahedronGeometry(r, detail); g.translate(x, y, z); return colored(g, hex);
}
// wall box with window UVs scaled to real size (tile = 3 x 3.5 m); top face mapped to a blank texel
function walls(w, h, d, hex, tileW = 3, tileH = 3.5) {
  const g = colored(new THREE.BoxGeometry(w, h, d), hex);
  g.translate(0, h / 2, 0);
  const uv = g.attributes.uv, n = uv.count, pos = g.attributes.position, nor = g.attributes.normal;
  for (let i = 0; i < n; i++) {
    const nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i);
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (Math.abs(ny) > 0.5) uv.setXY(i, 0.02, 0.02);
    else if (Math.abs(nx) > 0.5) uv.setXY(i, (z + d / 2) / tileW, (y - 0.4) / tileH);
    else uv.setXY(i, (x + w / 2) / tileW, (y - 0.4) / tileH);
  }
  return g;
}

function windowTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#5d6f85'; g.fillRect(12, 14, 40, 36);
  g.fillStyle = '#8fa6c2'; g.fillRect(12, 14, 40, 10);
  g.fillStyle = '#e8e2d6'; g.fillRect(30, 14, 4, 36);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Each type: { tint: geometry tinted per instance (optional), base: geometry with fixed colors, tex: use window map on tint, palette }
function buildTypes() {
  const D = {};
  D.cone = { base: merge([box(0.45, 0.06, 0.45, 0, 0, 0, '#333'), cyl(0.02, 0.2, 0.7, 0, 0.05, 0, '#ff6a1a', 6), cyl(0.12, 0.15, 0.12, 0, 0.3, 0, '#f4f4f4', 6)]) };
  D.hydrant = { base: merge([cyl(0.16, 0.18, 0.65, 0, 0, 0, '#d2242b', 6), cyl(0.15, 0.17, 0.15, 0, 0.65, 0, '#d2242b', 6), box(0.45, 0.1, 0.1, 0, 0.4, 0, '#b71e24')]) };
  D.person = {
    tint: merge([box(0.5, 0.65, 0.32, 0, 0.75, 0, '#ffffff')]),
    base: merge([box(0.2, 0.75, 0.25, -0.12, 0, 0, '#2f3a4e'), box(0.2, 0.75, 0.25, 0.12, 0, 0, '#2f3a4e'), box(0.3, 0.32, 0.3, 0, 1.42, 0, '#e8b48a')]),
    palette: ['#e5484d', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#f8fafc', '#14b8a6', '#ec4899', '#facc15'],
  };
  D.bin = { base: merge([cyl(0.28, 0.24, 0.9, 0, 0, 0, '#3f6b4a', 7), cyl(0.31, 0.31, 0.1, 0, 0.9, 0, '#2b4a33', 7)]) };
  D.lamp = { base: merge([box(0.16, 4.8, 0.16, 0, 0, 0, '#3a3f46'), box(0.9, 0.12, 0.25, 0.35, 4.75, 0, '#3a3f46'), box(0.4, 0.08, 0.2, 0.65, 4.68, 0, '#fff3c4')]) };
  D.bush = { tint: merge([ball(0.62, 0, 0.55, 0, '#ffffff', 0), ball(0.4, 0.35, 0.45, 0.2, '#ffffff', 0)]), palette: ['#4f8f3a', '#5c9c44', '#467f34'] };
  D.bench = { base: merge([box(1.8, 0.1, 0.5, 0, 0.42, 0, '#9a6a3c'), box(1.8, 0.4, 0.08, 0, 0.5, -0.24, '#9a6a3c'), box(0.08, 0.42, 0.45, -0.75, 0, 0, '#2b2b2b'), box(0.08, 0.42, 0.45, 0.75, 0, 0, '#2b2b2b')]) };
  D.tree = {
    tint: merge([ball(1.3, 0, 3.4, 0, '#ffffff', 0), ball(0.85, 0.5, 4.3, -0.2, '#ffffff', 0)]),
    base: merge([cyl(0.18, 0.26, 2.6, 0, 0, 0, '#6b4a2f', 6)]),
    palette: ['#3f8a3a', '#4c9a3f', '#5ba448', '#3a7d4a', '#6aa83a'],
  };
  D.kiosk = { tint: merge([box(2.4, 2.2, 2.4, 0, 0, 0, '#ffffff')]), base: merge([box(2.8, 0.25, 2.8, 0, 2.2, 0, '#e9e4d8'), box(1.6, 0.9, 0.05, 0, 1.0, 1.21, '#2c3e50')]), palette: ['#e5484d', '#f59e0b', '#3b82f6', '#14b8a6'] };
  // re-center wheels after rotation
  const wheel = (x, z) => box(0.28, 0.62, 0.62, x, 0.02, z, '#1d1d1d');
  D.car = {
    tint: merge([box(1.9, 0.6, 4.2, 0, 0.3, 0, '#ffffff'), box(1.65, 0.12, 2.0, 0, 1.43, -0.15, '#ffffff')]),
    base: merge([box(1.7, 0.53, 2.05, 0, 0.9, -0.15, '#26313f'), wheel(0.86, 1.35), wheel(-0.86, 1.35), wheel(0.86, -1.35), wheel(-0.86, -1.35), box(1.5, 0.12, 0.05, 0, 0.5, 2.1, '#fff6cc')]),
    palette: ['#e5484d', '#3b82f6', '#f8fafc', '#1f2937', '#f59e0b', '#22c55e', '#94a3b8', '#7c3aed', '#0ea5e9', '#b91c1c'],
  };
  D.van = {
    tint: merge([box(2.1, 1.9, 5.0, 0, 0.35, 0, '#ffffff')]),
    base: merge([box(1.95, 0.6, 0.06, 0, 1.4, 2.5, '#26313f'), wheel(0.95, 1.7), wheel(-0.95, 1.7), wheel(0.95, -1.7), wheel(-0.95, -1.7)]),
    palette: ['#f8fafc', '#e2e8f0', '#fde68a', '#93c5fd', '#fca5a5'],
  };
  D.fountain = { base: merge([cyl(2.5, 2.5, 0.6, 0, 0, 0, '#c9c3b5', 20), cyl(2.2, 2.2, 0.05, 0, 0.6, 0, '#5fb3d9', 20), cyl(0.3, 0.45, 1.6, 0, 0.6, 0, '#c9c3b5', 10), cyl(0.9, 0.5, 0.25, 0, 1.9, 0, '#c9c3b5', 12)]) };
  D.bus = {
    tint: merge([box(2.6, 2.8, 10.5, 0, 0.4, 0, '#ffffff')]),
    base: merge([box(2.62, 0.8, 9.8, 0, 1.8, -0.2, '#26313f'), box(2.4, 0.1, 9.8, 0, 3.2, 0, '#dfe6ee'), wheel(1.2, 3.6), wheel(-1.2, 3.6), wheel(1.2, -3.6), wheel(-1.2, -3.6)]),
    palette: ['#f2b705', '#e5484d', '#3b82f6', '#16a34a'],
  };
  D.house = {
    tint: walls(7, 4, 7, '#ffffff', 3.5, 4),
    base: (() => {
      const roof = new THREE.ConeGeometry(5.6, 2.6, 4, 1); roof.rotateY(Math.PI / 4); roof.translate(0, 4 + 1.3, 0);
      return merge([colored(roof, '#8b3a2e'), box(1.2, 2.1, 0.1, 0, 0, 3.52, '#5a3b26'), box(0.8, 1.6, 0.8, 2, 4.4, 1.5, '#7a3328')]);
    })(),
    tex: true,
    palette: ['#f1e3c8', '#e7d2b0', '#d9e4ec', '#f3d6cf', '#dfe9d2', '#f5f0e6'],
    roofPalette: true,
  };
  D.shop = {
    tint: walls(10, 4.6, 9, '#ffffff', 3.3, 4.6),
    base: merge([box(10.3, 0.4, 9.3, 0, 4.6, 0, '#5b5f66'), box(10.2, 0.25, 1.5, 0, 2.8, 4.9, '#c8323c'), box(1.8, 1.2, 1.2, 2.5, 5, -1, '#9aa3ad')]),
    tex: true, palette: ['#f4efe6', '#e8dccb', '#d7e1e8', '#efe2d9'],
  };
  D.apt = {
    tint: walls(10, 15, 10, '#ffffff'),
    base: merge([box(10.3, 0.5, 10.3, 0, 15, 0, '#6b6f76'), box(2.5, 1.6, 2.5, -2, 15.5, 2, '#8b939c')]),
    tex: true, palette: ['#d9b8a0', '#c9a48a', '#e2d1bd', '#b9c4cf', '#d8c3a5'],
  };
  D.office = {
    tint: walls(11.5, 28, 11.5, '#ffffff', 2.6, 3.4),
    base: merge([box(11.8, 0.6, 11.8, 0, 28, 0, '#4b5563'), box(4, 2.5, 4, 0, 28.6, 0, '#6b7280')]),
    tex: true, palette: ['#c7d2dd', '#b8c6d4', '#d4d9de', '#a9bccd'],
  };
  D.tower = {
    tint: merge([walls(15, 36, 15, '#ffffff', 2.6, 3.4), (() => { const g = walls(11, 8, 11, '#ffffff', 2.6, 3.4); g.translate(0, 36, 0); return g; })()]),
    base: merge([box(11.4, 0.5, 11.4, 0, 44, 0, '#4b5563'), cyl(0.15, 0.25, 6, 0, 44.5, 0, '#9ca3af', 6)]),
    tex: true, palette: ['#9fb6cc', '#b6c4d2', '#c9cfd6', '#8faac2'],
  };
  // ---- harbour ----
  D.crate = { base: merge([box(1.1, 1.1, 1.1, 0, 0, 0, '#a87a46'), box(1.14, 0.12, 1.14, 0, 0.5, 0, '#7a5530'), box(1.14, 0.1, 1.14, 0, 1.0, 0, '#7a5530')]) };
  D.barrel = { tint: merge([cyl(0.35, 0.35, 1.0, 0, 0, 0, '#ffffff', 8)]), base: merge([cyl(0.37, 0.37, 0.07, 0, 0.2, 0, '#333', 8), cyl(0.37, 0.37, 0.07, 0, 0.75, 0, '#333', 8)]),
    palette: ['#2f6fb5', '#c0392b', '#3a8f4a', '#d4a017', '#7f8c8d'] };
  D.forklift = {
    tint: merge([box(1.2, 1.0, 1.7, 0, 0.35, -0.2, '#ffffff'), box(1.1, 0.5, 0.6, 0, 1.35, -0.75, '#ffffff')]),
    base: merge([box(0.1, 1.3, 0.1, -0.5, 1.3, -0.5, '#222'), box(0.1, 1.3, 0.1, 0.5, 1.3, -0.5, '#222'), box(1.1, 0.08, 1.0, 0, 2.55, -0.2, '#333'),
      box(0.15, 2.1, 0.15, -0.35, 0.1, 0.75, '#333'), box(0.15, 2.1, 0.15, 0.35, 0.1, 0.75, '#333'), box(0.12, 0.06, 0.9, -0.3, 0.12, 1.2, '#555'), box(0.12, 0.06, 0.9, 0.3, 0.12, 1.2, '#555'),
      wheel(0.6, 0.35), wheel(-0.6, 0.35), wheel(0.6, -0.8), wheel(-0.6, -0.8)]),
    palette: ['#f2b705', '#e67e22', '#d35400'] };
  D.container = {
    tint: merge([box(2.5, 2.6, 6, 0, 0, 0, '#ffffff'), box(2.56, 0.12, 6.06, 0, 0.4, 0, '#cccccc'), box(2.56, 0.12, 6.06, 0, 1.3, 0, '#cccccc'), box(2.56, 0.12, 6.06, 0, 2.2, 0, '#cccccc')]),
    base: merge([box(2.2, 2.3, 0.05, 0, 0.15, 3.01, '#3a3a3a')]),
    palette: ['#c0392b', '#2e86c1', '#27ae60', '#e67e22', '#8e44ad', '#7f8c8d', '#d4ac0d', '#16a085'] };
  D.boat = {
    tint: (() => { const hull = box(2.2, 1.3, 5.6, 0, 0.9, -0.4, '#ffffff'); const bow = new THREE.ConeGeometry(1.1, 1.6, 4, 1); bow.rotateX(Math.PI / 2); bow.rotateZ(Math.PI / 4); bow.scale(1, 0.8, 1); bow.translate(0, 1.55, 3.1); return merge([hull, colored(bow, '#ffffff')]); })(),
    base: merge([box(1.4, 0.9, 1.8, 0, 2.2, -0.8, '#f4f4f4'), box(1.2, 0.35, 0.05, 0, 2.55, 0.11, '#2c3e50'), box(1.6, 0.3, 6.4, 0, 0.3, -0.2, '#3a3f46'), wheel(0.9, -1), wheel(-0.9, -1), wheel(0.9, -2.2), wheel(-0.9, -2.2)]),
    palette: ['#f4f4f4', '#1f4e79', '#c0392b', '#2e86c1', '#16a085'] };
  D.lighthouse = { base: merge([
    cyl(2.2, 2.4, 1.2, 0, 0, 0, '#8d8a80', 12),
    ...[0, 1, 2, 3, 4].map((k) => cyl(1.75 - (k + 1) * 0.12, 1.75 - k * 0.12, 2.6, 0, 1.2 + k * 2.6, 0, k % 2 ? '#c0392b' : '#f4f4f4', 12)),
    cyl(1.3, 1.3, 0.3, 0, 14.2, 0, '#333', 12), cyl(0.9, 0.9, 1.6, 0, 14.5, 0, '#ffe08a', 10), (() => { const g = new THREE.ConeGeometry(1.2, 1.4, 12); g.translate(0, 16.8, 0); return colored(g, '#c0392b'); })()]) };
  D.crane = {
    tint: merge([box(0.7, 17, 0.7, -3.4, 0, -2.4, '#ffffff'), box(0.7, 17, 0.7, 3.4, 0, -2.4, '#ffffff'), box(0.7, 17, 0.7, -3.4, 0, 2.4, '#ffffff'), box(0.7, 17, 0.7, 3.4, 0, 2.4, '#ffffff'),
      box(7.6, 0.6, 0.6, 0, 6, -2.4, '#ffffff'), box(7.6, 0.6, 0.6, 0, 6, 2.4, '#ffffff'), box(8.2, 1.6, 1.4, 0, 17, -0.8, '#ffffff'), box(1.6, 1.4, 16, 0, 18.6, 3, '#ffffff')]),
    base: merge([box(2.2, 1.8, 2.2, 0, 15.2, -0.8, '#f4f4f4'), box(1.6, 0.7, 0.05, 0, 15.9, 0.32, '#2c3e50'), box(0.08, 8, 0.08, 0, 10.6, 6, '#222'), box(1.4, 0.3, 1.4, 0, 10.4, 6, '#444'),
      box(1.4, 0.4, 7, -3.4, 0, 0, '#333'), box(1.4, 0.4, 7, 3.4, 0, 0, '#333')]),
    palette: ['#e0a526', '#2e86c1', '#c0392b'] };
  D.warehouse = {
    tint: walls(11, 6, 10, '#ffffff', 5.5, 6),
    base: merge([box(11.4, 0.5, 10.4, 0, 6, 0, '#7d858c'), box(4.5, 4.5, 0.1, 0, 0, 5.02, '#3d4349'), box(1.2, 0.2, 9, -3, 6.5, 0, '#a9c4d6'), box(1.2, 0.2, 9, 3, 6.5, 0, '#a9c4d6')]),
    tex: true, palette: ['#b9a58f', '#9fa8b0', '#a8564a', '#c2b59b'] };
  D.silo = {
    base: merge([
      ...[[-3, -3], [3, -3], [-3, 3], [3, 3]].map(([x, z]) => cyl(2.8, 2.8, 18, x, 0, z, '#d9d4c8', 14)),
      ...[[-3, -3], [3, -3], [-3, 3], [3, 3]].map(([x, z]) => { const g = new THREE.ConeGeometry(2.85, 2, 14); g.translate(x, 19, z); return colored(g, '#b8b2a5'); }),
      box(2, 4, 2, 0, 18, 0, '#8d8a80'), box(1.2, 1.2, 14, 0, 20.5, -9, '#6b6f76')]) };
  D.terminal = {
    tint: walls(20, 8, 14, '#ffffff', 2.5, 4),
    base: merge([box(21, 0.6, 15, 0, 8, 0, '#e9e4d8'), box(16, 2.5, 10, 0, 8.6, 0, '#cfd8de'), box(21, 0.3, 4, 0, 3.6, 8.8, '#e9e4d8'),
      box(0.3, 3.6, 0.3, -10, 0, 10.6, '#555'), box(0.3, 3.6, 0.3, 10, 0, 10.6, '#555'), box(8, 1.4, 0.2, 0, 6, 7.05, '#1f4e79'), cyl(0.12, 0.12, 5, 9, 11, -5, '#666', 6)]),
    tex: true, palette: ['#cfe3ee', '#d8e4d0'] };
  D.ship = {
    tint: (() => {
      const hull = box(7, 4.2, 18, 0, 0, -2.5, '#ffffff');
      const bow = new THREE.CylinderGeometry(3.5, 3.5, 4.2, 12, 1, false, -Math.PI / 2, Math.PI); bow.translate(0, 2.1, 6.5); bow.scale(1, 1, 1.4); bow.translate(0, 0, -2.6);
      return merge([hull, colored(bow, '#ffffff')]);
    })(),
    base: merge([box(7.06, 1.2, 18.06, 0, 0, -2.5, '#8e1b26'), box(6, 5, 4.5, 0, 4.2, -9, '#f4f4f4'), box(5.2, 0.8, 0.05, 0, 7.6, -6.74, '#2c3e50'), cyl(0.8, 0.9, 3.5, 0, 9.2, -10, '#c8323c', 10),
      box(2.4, 2.4, 5.5, -1.4, 4.2, -2.5, '#2e86c1'), box(2.4, 2.4, 5.5, 1.4, 4.2, -2.5, '#e67e22'), box(2.4, 2.4, 5.5, -1.4, 6.6, -2.5, '#27ae60'),
      box(2.4, 2.4, 5.5, -1.4, 4.2, 3.3, '#c0392b'), box(2.4, 2.4, 5.5, 1.4, 4.2, 3.3, '#7f8c8d'), box(2.4, 2.4, 5.5, 1.4, 6.6, 3.3, '#d4ac0d'),
      box(8.5, 0.5, 2, 0, 0, -6, '#5b5f66'), box(8.5, 0.5, 2, 0, 0, 2, '#5b5f66')]),
    palette: ['#1f2f45', '#264d3a', '#3b3f46', '#203a5c'] };

  // ---- funfair ----
  // a beam between two points (box section)
  const strut = (x0, y0, z0, x1, y1, z1, t, hex) => {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, len = Math.hypot(dx, dy, dz);
    const g = new THREE.BoxGeometry(t, len, t);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len));
    g.applyQuaternion(q); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return colored(g, hex);
  };
  const cone = (r, h, x, y, z, hex, seg = 12) => { const g = new THREE.ConeGeometry(r, h, seg); g.translate(x, y + h / 2, z); return colored(g, hex); };
  D.cart = {
    tint: merge([box(1.3, 1.0, 2.0, 0, 0.35, 0, '#ffffff'), box(1.5, 0.15, 2.2, 0, 2.15, 0, '#ffffff')]),
    base: merge([...[[-0.6, -0.95], [0.6, -0.95], [-0.6, 0.95], [0.6, 0.95]].map(([x, z]) => box(0.06, 0.8, 0.06, x, 1.35, z, '#ddd')), box(0.25, 0.42, 0.42, 0.66, 0, 0.6, '#1d1d1d'), box(0.25, 0.42, 0.42, -0.66, 0, 0.6, '#1d1d1d'), box(1.2, 0.08, 0.6, 0, 1.36, 0, '#f4f4f4')]),
    palette: ['#ff6fa8', '#ffd23f', '#4cc9f0', '#7bd389', '#ff9f1c'] };
  D.teacup = {
    tint: merge([cyl(1.05, 0.7, 0.95, 0, 0.3, 0, '#ffffff', 8)]),
    base: merge([cyl(1.1, 1.1, 0.2, 0, 0, 0, '#f4f4f4', 8), cyl(0.9, 0.9, 0.04, 0, 1.25, 0, '#5a3b26', 8), box(0.2, 0.55, 0.15, 1.1, 0.55, 0, '#f4f4f4')]),
    palette: ['#ff8fab', '#a0c4ff', '#caffbf', '#ffd6a5', '#bdb2ff', '#fdffb6'] };
  D.stall = {
    tint: merge([box(3.4, 0.3, 2.8, 0, 2.7, 0, '#ffffff')]),
    base: merge([box(3.2, 2.3, 2.4, 0, 0, -0.1, '#f4efe6'), ...[-1.2, 0, 1.2].map((x) => box(0.45, 0.32, 2.84, x, 2.7, 0, '#f8f8f8'))]),
    palette: ['#e5484d', '#3b82f6', '#16a34a', '#a855f7', '#f59e0b'] };
  D.droptower = {
    tint: merge([box(4.6, 1.3, 4.6, 0, 9, 0, '#ffffff'), box(3, 1.2, 3, 0, 32.5, 0, '#ffffff')]),
    base: merge([box(7, 0.8, 7, 0, 0, 0, '#8d8a80'), box(2, 32, 2, 0, 0.8, 0, '#d9d4c8'), box(0.25, 32, 0.25, 1.1, 0.8, 1.1, '#555'), box(0.25, 32, 0.25, -1.1, 0.8, -1.1, '#555'),
      ...[[-2.4, 0], [2.4, 0], [0, -2.4], [0, 2.4]].map(([x, z]) => box(0.9, 0.9, 0.9, x, 8.4, z, '#f4f4f4')), cone(1.2, 2, 0, 33.7, 0, '#e5484d', 8)]),
    palette: ['#e5484d', '#7c3aed', '#0ea5e9', '#f59e0b'] };
  D.carousel = {
    tint: merge([cone(5.2, 2.2, 0, 5.3, 0, '#ffffff', 16), cyl(4.9, 4.9, 0.7, 0, 4.6, 0, '#ffffff', 16)]),
    base: merge([cyl(4.7, 4.7, 0.6, 0, 0, 0, '#e9e4d8', 16), cyl(0.7, 0.7, 4.6, 0, 0.6, 0, '#f4d06f', 10), ball(0.5, 0, 7.6, 0, '#ffd23f'),
      ...Array.from({ length: 8 }, (_, k) => { const a = k / 8 * Math.PI * 2, x = Math.cos(a) * 3.5, z = Math.sin(a) * 3.5;
        return merge([cyl(0.06, 0.06, 4, x, 0.6, z, '#f4d06f', 4), box(0.45, 0.8, 1.4, x, 1.6 + (k % 2) * 0.5, z, k % 2 ? '#f4f4f4' : '#6b4a2f')]); })]),
    palette: ['#e5484d', '#3b82f6', '#ec4899', '#16a34a'] };
  D.coaster = (() => {
    // out-and-back: two rails along z with hills, on white pillars, with a train on the first hill
    const prof = (z) => 3 + 8.5 * Math.max(0, Math.sin((z + 11) / 22 * Math.PI)) * (0.55 + 0.45 * Math.cos((z + 11) / 22 * Math.PI * 2 + 0.6));
    const base = [], tint = [];
    for (const x of [-2.3, 2.3]) {
      for (let z = -11; z < 11; z += 2) tint.push(strut(x, prof(z) - 0.25, z, x, prof(z + 2) - 0.25, z + 2, 0.55, '#ffffff'));
      for (let z = -10; z <= 10; z += 4) base.push(box(0.35, prof(z) - 0.3, 0.35, x, 0, z, '#f4f4f4'));
    }
    base.push(box(7.6, 0.3, 1.2, 0, prof(-10) - 0.4, -10, '#f4f4f4'));
    for (let k = 0; k < 3; k++) { const z = -7 + k * 1.5; base.push(box(1.3, 0.8, 1.3, -2.3, prof(z), z, '#e5484d')); }
    return { tint: merge(tint), base: merge(base), palette: ['#7c3aed', '#0ea5e9', '#16a34a', '#f59e0b', '#e5484d'] };
  })();
  D.ferris = (() => {
    const R0 = 11.2, hy = 13.3, base = [], tint = [];
    for (const x of [-0.9, 0.9]) {
      const tor = new THREE.TorusGeometry(R0, 0.22, 5, 32); tor.rotateY(Math.PI / 2); tor.translate(x, hy, 0); tint.push(colored(tor, '#ffffff'));
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; base.push(strut(x, hy, 0, x, hy + Math.sin(a) * R0, Math.cos(a) * R0, 0.12, '#e9e4d8')); }
    }
    for (const [x, z] of [[-2.6, -6], [-2.6, 6], [2.6, -6], [2.6, 6]]) base.push(strut(x, 0, z, Math.sign(x) * 1.1, hy, 0, 0.45, '#d9d4c8'));
    base.push(box(3, 0.6, 1.2, 0, hy - 0.3, 0, '#8d8a80'), box(6, 0.5, 14, 0, 0, 0, '#8d8a80'));
    const gp = ['#e5484d', '#3b82f6', '#facc15', '#16a34a', '#ec4899', '#f59e0b'];
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2 + 0.26; base.push(box(1.5, 1.4, 1.3, 0, hy + Math.sin(a) * R0 - 1.5, Math.cos(a) * R0, gp[k % gp.length])); }
    return { tint: merge(tint), base: merge(base), palette: ['#f4f4f4', '#ffd23f', '#4cc9f0'] };
  })();
  D.castle = {
    tint: merge([walls(16, 10, 12, '#ffffff', 4, 5), (() => { const g = walls(8, 9, 6, '#ffffff', 4, 4.5); g.translate(0, 10, -1); return g; })()]),
    base: merge([
      ...[[-8, -6], [8, -6], [-8, 6], [8, 6]].flatMap(([x, z]) => [cyl(2, 2, 14, x, 0, z, '#efe7f5', 12), cone(2.5, 4, x, 14, z, '#3b5bdb', 12)]),
      cyl(1.8, 1.8, 6, 0, 19, -1, '#efe7f5', 12), cone(2.3, 5, 0, 25, -1, '#3b5bdb', 12),
      ...[-2.5, 2.5].flatMap((x) => [cyl(1.1, 1.1, 5, x, 19, -1, '#efe7f5', 10), cone(1.4, 3, x, 24, -1, '#ec4899', 10)]),
      box(4, 5, 0.3, 0, 0, 6.02, '#5a3b26'), box(16.4, 0.6, 12.4, 0, 10, 0, '#d6cde0'), box(0.08, 3, 0.08, 0, 30, -1, '#333'), box(1.4, 0.8, 0.05, 0.7, 32, -1, '#e5484d')]),
    tex: true, palette: ['#f3e8ff', '#fde2e4', '#e0f2fe'] };

  // ---- airport ----
  const zcyl = (r, len, x, y, z, hex, seg = 10) => { const g = new THREE.CylinderGeometry(r, r, len, seg); g.rotateX(Math.PI / 2); g.translate(x, y, z); return colored(g, hex); };
  const nose = (r, len, x, y, z, hex, dir = 1) => { const g = new THREE.ConeGeometry(r, len, 10); g.rotateX(dir * Math.PI / 2); g.translate(x, y, z); return colored(g, hex); };
  const tyre = (x, z, s = 0.5) => box(0.3, s, s, x, 0, z, '#1d1d1d');
  D.bag = { tint: merge([box(0.42, 0.52, 0.68, 0, 0.06, 0, '#ffffff')]), base: merge([box(0.06, 0.12, 0.3, 0, 0.58, 0, '#222')]),
    palette: ['#1f2937', '#b91c1c', '#2563eb', '#16a34a', '#f59e0b', '#7c3aed', '#64748b'] };
  D.bcart = { tint: merge([box(1.1, 0.5, 0.9, 0, 0.62, -0.6, '#ffffff'), box(1.0, 0.45, 0.8, 0.05, 0.62, 0.55, '#ffffff')]),
    base: merge([box(1.4, 0.22, 2.6, 0, 0.4, 0, '#5b6068'), box(0.08, 0.7, 2.6, -0.66, 0.6, 0, '#9aa0a6'), tyre(0.6, 0.9, 0.42), tyre(-0.6, 0.9, 0.42), tyre(0.6, -0.9, 0.42), tyre(-0.6, -0.9, 0.42)]),
    palette: ['#1f2937', '#b91c1c', '#2563eb', '#f59e0b', '#16a34a'] };
  D.tug = { tint: merge([box(1.5, 0.75, 2.4, 0, 0.3, 0, '#ffffff')]),
    base: merge([box(1.3, 0.08, 1.0, 0, 1.45, -0.5, '#2b2b2b'), box(0.08, 0.4, 0.08, 0.6, 1.05, -0.05, '#2b2b2b'), box(0.08, 0.4, 0.08, -0.6, 1.05, -0.05, '#2b2b2b'), box(1.1, 0.3, 0.6, 0, 1.05, -0.8, '#26313f'),
      tyre(0.7, 0.8), tyre(-0.7, 0.8), tyre(0.7, -0.8), tyre(-0.7, -0.8)]),
    palette: ['#f2c94c', '#e67e22', '#f4f4f4', '#2e86c1'] };
  D.stairs = { tint: merge([box(2.2, 0.9, 5.5, 0, 0.3, 0, '#ffffff')]),
    base: merge([strut(0, 1.2, -2.2, 0, 3.3, 2.0, 1.4, '#d9d4c8'), box(1.6, 0.15, 1.4, 0, 3.3, 2.0, '#d9d4c8'), strut(0.75, 2.0, -2.2, 0.75, 3.9, 2.6, 0.08, '#555'), strut(-0.75, 2.0, -2.2, -0.75, 3.9, 2.6, 0.08, '#555'),
      box(1.9, 0.5, 1.4, 0, 1.2, -2.0, '#26313f'), tyre(1, 1.8), tyre(-1, 1.8), tyre(1, -1.8), tyre(-1, -1.8)]),
    palette: ['#f4f4f4', '#f2c94c', '#2e86c1'] };
  D.fuel = { tint: merge([box(2.3, 1.6, 1.9, 0, 0.5, 3.0, '#ffffff')]),
    base: merge([zcyl(1.15, 5.6, 0, 2.0, -0.9, '#e9e9e9', 12), box(2.4, 0.4, 7.8, 0, 0.5, 0, '#3a3f46'), box(2.1, 0.55, 0.06, 0, 1.45, 3.96, '#26313f'), box(2.32, 0.18, 5.4, 0, 2.0, -0.9, '#d2242b'),
      tyre(1.1, 2.8, 0.8), tyre(-1.1, 2.8, 0.8), tyre(1.1, -2.2, 0.8), tyre(-1.1, -2.2, 0.8), tyre(1.1, -3.2, 0.8), tyre(-1.1, -3.2, 0.8)]),
    palette: ['#d2242b', '#f4f4f4', '#2563eb'] };
  D.heli = { tint: merge([box(2.2, 1.9, 4.2, 0, 0.6, 0.8, '#ffffff'), box(0.45, 0.5, 4.8, 0, 1.6, -3.6, '#ffffff'), box(0.15, 1.3, 0.9, 0, 1.8, -5.6, '#ffffff')]),
    base: merge([box(1.9, 0.9, 1.0, 0, 1.4, 2.45, '#26313f'), box(0.3, 0.5, 0.3, 0, 2.5, 0.6, '#444'), box(10.5, 0.08, 0.35, 0, 3.05, 0.6, '#333'), box(0.35, 0.08, 10.5, 0, 3.08, 0.6, '#333'),
      box(0.12, 0.12, 4.4, 0.95, 0, 0.8, '#555'), box(0.12, 0.12, 4.4, -0.95, 0, 0.8, '#555'), box(0.1, 0.6, 0.1, 0.95, 0.1, 1.8, '#555'), box(0.1, 0.6, 0.1, -0.95, 0.1, 1.8, '#555'), box(0.1, 0.6, 0.1, 0.95, 0.1, -0.2, '#555'), box(0.1, 0.6, 0.1, -0.95, 0.1, -0.2, '#555')]),
    palette: ['#d2242b', '#1f2937', '#f2c94c', '#f4f4f4', '#2563eb'] };
  D.jet = { tint: merge([box(0.25, 1.9, 1.5, 0, 2.0, -4.6, '#ffffff'), box(0.06, 0.25, 7.5, 1.0, 1.75, 0, '#ffffff'), box(0.06, 0.25, 7.5, -1.0, 1.75, 0, '#ffffff')]),
    base: merge([zcyl(1.0, 8.6, 0, 1.6, -0.6, '#f4f4f4', 10), nose(1.0, 2.2, 0, 1.6, 4.6, '#f4f4f4'), box(9, 0.18, 2.2, 0, 1.15, -0.6, '#e9e9e9'), box(3.4, 0.15, 1.1, 0, 3.7, -5.0, '#e9e9e9'),
      zcyl(0.45, 1.8, 1.4, 2.0, -3.0, '#cfd3d8'), zcyl(0.45, 1.8, -1.4, 2.0, -3.0, '#cfd3d8'), box(1.6, 0.35, 0.8, 0, 2.15, 2.9, '#26313f'), box(0.12, 0.9, 0.12, 0, 0, 3.3, '#333'), box(0.12, 0.9, 0.12, 1.1, 0, -1.2, '#333'), box(0.12, 0.9, 0.12, -1.1, 0, -1.2, '#333')]),
    palette: ['#1f4e79', '#b91c1c', '#111827', '#c9a227'] };
  D.airliner = { tint: merge([box(0.45, 4.2, 3.8, 0, 3.8, -10.0, '#ffffff'), box(0.08, 0.45, 18, 1.92, 2.4, 0.5, '#ffffff'), box(0.08, 0.45, 18, -1.92, 2.4, 0.5, '#ffffff'), zcyl(0.95, 3.0, 5.5, 1.3, 1.0, '#ffffff'), zcyl(0.95, 3.0, -5.5, 1.3, 1.0, '#ffffff')]),
    base: merge([zcyl(1.9, 19, 0, 2.6, -0.5, '#f4f4f4', 14), nose(1.9, 3.2, 0, 2.6, 10.6, '#f4f4f4'), nose(1.9, 3.0, 0, 2.6, -11.5, '#f4f4f4', -1),
      strut(-11, 1.7, -3.5, 0, 1.9, 1.5, 0.4, '#e3e3e3'), strut(11, 1.7, -3.5, 0, 1.9, 1.5, 0.4, '#e3e3e3'), box(4.0, 0.35, 4.5, 0, 1.75, -0.6, '#e3e3e3'),
      box(8.5, 0.25, 2.2, 0, 4.0, -10.6, '#e3e3e3'), box(0.08, 0.3, 15, 1.93, 3.0, 0.5, '#2c3e50'), box(0.08, 0.3, 15, -1.93, 3.0, 0.5, '#2c3e50'), box(2.4, 0.5, 0.9, 0, 3.4, 10.0, '#26313f'),
      box(0.2, 0.8, 0.2, 0, 0, 8.5, '#333'), box(0.25, 0.8, 0.25, 1.4, 0, -1.5, '#333'), box(0.25, 0.8, 0.25, -1.4, 0, -1.5, '#333')]),
    palette: ['#1f4e79', '#c8323c', '#0f766e', '#7c3aed', '#f59e0b', '#111827'] };
  D.atc = { tint: merge([cyl(1.5, 1.8, 23, 0, 1.5, 0, '#ffffff', 10)]),
    base: merge([box(6, 1.5, 6, 0, 0, 0, '#b8b2a5'), cyl(2.6, 1.6, 1.2, 0, 24.5, 0, '#d9d4c8', 10), cyl(3.0, 2.6, 3.2, 0, 25.7, 0, '#3d6a8c', 10), cyl(3.3, 3.3, 0.6, 0, 28.9, 0, '#e9e4d8', 10), box(0.1, 1.4, 0.1, 0.8, 29.5, 0, '#333'), ball(0.3, 0.8, 30.9, 0, '#e5484d')]),
    palette: ['#e9e4d8', '#d6d3cc', '#f4f4f4'] };
  D.hangar = { tint: (() => { const g = new THREE.CylinderGeometry(10, 10, 15, 18, 1, false, Math.PI / 2, Math.PI); g.rotateX(Math.PI / 2); g.scale(1, 1.1, 1); return colored(g, '#ffffff'); })(),
    base: merge([box(14, 8, 0.2, 0, 0, 7.45, '#3d4349'), box(0.12, 8, 0.25, -3.5, 0, 7.55, '#7d858c'), box(0.12, 8, 0.25, 3.5, 0, 7.55, '#7d858c'), box(20.4, 0.4, 15.4, 0, 0, 0, '#8d8a80')]),
    palette: ['#b9c2c9', '#9fb3c8', '#c7c0b0', '#8fa39a'] };
  D.aterm = { tint: walls(22, 7, 15, '#ffffff', 2.5, 3.5),
    base: merge([box(22.6, 0.5, 15.6, 0, 7, 0, '#e9e4d8'), box(15, 2.6, 9, 0, 7.5, -1, '#9fc3d8'), box(15.4, 0.3, 9.4, 0, 10.1, -1, '#e9e4d8'), box(22, 0.3, 3.5, 0, 3.4, 9.2, '#e9e4d8'),
      box(0.3, 3.4, 0.3, -10.5, 0, 10.7, '#555'), box(0.3, 3.4, 0.3, 10.5, 0, 10.7, '#555'), box(9, 1.2, 0.2, 0, 5.6, 7.56, '#0f766e')]),
    tex: true, palette: ['#dfe9f0', '#e6e2d8'] };

  // ---- ski town ----
  // four-sided roof stretched to a w x d footprint, with a snow cap
  const roof = (w, d, h, y, hex, snow = true) => {
    const out = [];
    const g = new THREE.ConeGeometry(Math.SQRT1_2, h, 4, 1); g.rotateY(Math.PI / 4); g.scale(w + 1.2, 1, d + 1.2); g.translate(0, y + h / 2, 0); out.push(colored(g, hex));
    if (snow) { const c = new THREE.ConeGeometry(Math.SQRT1_2, h * 0.55, 4, 1); c.rotateY(Math.PI / 4); c.scale((w + 1.2) * 0.58, 1, (d + 1.2) * 0.58); c.translate(0, y + h * 0.45 + h * 0.275 + 0.05, 0); out.push(colored(c, '#f7fbff')); }
    return out;
  };
  D.snowman = { base: merge([ball(0.45, 0, 0.42, 0, '#f7fbff', 1), ball(0.33, 0, 1.0, 0, '#f7fbff', 1), ball(0.24, 0, 1.42, 0, '#f7fbff', 1), cone(0.05, 0.3, 0, 1.4, 0.2, '#f08a24', 5),
    cyl(0.17, 0.17, 0.22, 0, 1.6, 0, '#222', 8), cyl(0.26, 0.26, 0.03, 0, 1.6, 0, '#222', 8)]), tint: merge([box(0.5, 0.1, 0.5, 0, 1.18, 0, '#ffffff')]), palette: ['#d2242b', '#2563eb', '#16a34a', '#f59e0b'] };
  D.skier = { tint: merge([box(0.48, 0.62, 0.32, 0, 0.78, 0, '#ffffff'), box(0.32, 0.12, 0.32, 0, 1.72, 0, '#ffffff')]),
    base: merge([box(0.2, 0.7, 0.26, -0.12, 0.08, 0, '#2f3a4e'), box(0.2, 0.7, 0.26, 0.12, 0.08, 0, '#2f3a4e'), box(0.3, 0.3, 0.3, 0, 1.42, 0, '#e8b48a'), box(0.3, 0.08, 0.1, 0, 1.5, 0.14, '#222'),
      box(0.1, 0.05, 1.7, -0.13, 0, 0, '#e5484d'), box(0.1, 0.05, 1.7, 0.13, 0, 0, '#e5484d'), strut(-0.35, 0, -0.3, -0.3, 1.0, 0.1, 0.04, '#888'), strut(0.35, 0, -0.3, 0.3, 1.0, 0.1, 0.04, '#888')]),
    palette: ['#e5484d', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#14b8a6', '#ec4899', '#111827'] };
  D.sled = { tint: merge([box(0.62, 0.16, 1.3, 0, 0.22, 0, '#ffffff'), box(0.62, 0.2, 0.12, 0, 0.3, 0.62, '#ffffff')]),
    base: merge([box(0.06, 0.08, 1.4, -0.26, 0, 0, '#555'), box(0.06, 0.08, 1.4, 0.26, 0, 0, '#555'), box(0.06, 0.22, 0.06, -0.26, 0.05, -0.4, '#555'), box(0.06, 0.22, 0.06, 0.26, 0.05, -0.4, '#555')]),
    palette: ['#d2242b', '#2563eb', '#16a34a', '#9a6a3c'] };
  D.snowmobile = { tint: merge([box(1.0, 0.55, 1.6, 0, 0.35, 0.4, '#ffffff'), box(0.9, 0.35, 0.8, 0, 0.35, 1.3, '#ffffff')]),
    base: merge([box(0.6, 0.3, 1.0, 0, 0.9, -0.2, '#1d1d1d'), box(1.0, 0.35, 1.3, 0, 0.1, -0.7, '#2b2b2b'), box(0.12, 0.06, 1.0, 0.45, 0, 1.0, '#555'), box(0.12, 0.06, 1.0, -0.45, 0, 1.0, '#555'), box(0.8, 0.35, 0.05, 0, 0.95, 0.9, '#9fc3d8')]),
    palette: ['#d2242b', '#f2c94c', '#2563eb', '#16a34a', '#111827'] };
  D.pine = { tint: merge([cone(1.3, 2.6, 0, 1.0, 0, '#ffffff', 7), cone(1.0, 2.3, 0, 2.8, 0, '#ffffff', 7), cone(0.7, 2.1, 0, 4.4, 0, '#ffffff', 7)]),
    base: merge([cyl(0.16, 0.22, 1.2, 0, 0, 0, '#6b4a2f', 6), cone(0.62, 0.9, 0, 2.75, 0, '#f7fbff', 7), cone(0.4, 0.75, 0, 4.35, 0, '#f7fbff', 7), cone(0.25, 0.75, 0, 5.85, 0, '#f7fbff', 7)]),
    palette: ['#2f5d3a', '#356b41', '#2a5233', '#3d7347'] };
  D.gondola = { tint: merge([box(2.2, 1.9, 2.2, 0, 0.1, 0, '#ffffff')]),
    base: merge([box(2.24, 0.8, 2.24, 0, 0.95, 0, '#26313f'), box(2.0, 0.2, 2.0, 0, 2.0, 0, '#d9d4c8'), box(0.12, 0.6, 0.12, 0, 2.2, 0, '#555'), box(0.6, 0.1, 0.3, 0, 2.5, 0, '#555')]),
    palette: ['#d2242b', '#f2c94c', '#2563eb', '#f4f4f4', '#16a34a'] };
  D.groomer = { tint: merge([box(2.4, 1.3, 2.4, 0, 1.2, 0.6, '#ffffff'), box(3.0, 0.4, 0.4, 0, 0.3, 2.55, '#ffffff')]),
    base: merge([box(0.8, 1.0, 5.0, 1.15, 0, -0.2, '#1d1d1d'), box(0.8, 1.0, 5.0, -1.15, 0, -0.2, '#1d1d1d'), box(2.2, 0.8, 1.6, 0, 1.0, -1.6, '#3a3f46'), box(2.2, 0.75, 0.06, 0, 1.8, 1.82, '#26313f'), box(0.4, 0.2, 0.2, 0.6, 2.5, 0.6, '#f59e0b')]),
    palette: ['#d2242b', '#f2c94c', '#f4f4f4'] };
  D.chalet = { tint: walls(8, 4.2, 7, '#ffffff', 3, 4.2),
    base: merge([...roof(8, 7, 3.6, 4.2, '#5a3b26'), box(8.6, 0.25, 1.4, 0, 2.8, 4.1, '#7a5536'), box(8.6, 0.8, 0.08, 0, 3.05, 4.8, '#7a5536'), box(1.3, 2.2, 0.1, 0, 0, 3.52, '#4a3020'), box(0.7, 2.2, 0.7, 2.6, 6.3, -1.4, '#8a8580')]),
    tex: true, palette: ['#b98a5e', '#a8784c', '#c99b6d', '#d8c3a5', '#9c6b43'] };
  D.liftstation = { tint: walls(11, 5.5, 8, '#ffffff', 3, 4),
    base: merge([...roof(11, 8, 3, 5.5, '#3a3f46'), cyl(2.2, 2.2, 0.5, 0, 2.6, 4.8, '#9aa0a6', 16), box(1.2, 9, 1.2, -3.5, 0, 4.5, '#6b7280'), box(1.2, 9, 1.2, 3.5, 0, 4.5, '#6b7280'), box(8.4, 0.6, 1.2, 0, 8.4, 4.5, '#6b7280'), box(6, 0.4, 2, 0, 0, 6, '#d9d4c8')]),
    tex: true, palette: ['#d6cfc2', '#c9b79c', '#e6e2d8'] };
  D.lodge = { tint: merge([walls(20, 8, 13, '#ffffff', 3, 4)]),
    base: merge([...roof(20, 13, 6, 8, '#4a3020'), box(20.6, 0.4, 3, 0, 3.6, 7.6, '#7a5536'), box(20.6, 1.0, 0.12, 0, 4, 9.05, '#7a5536'), box(1.6, 8, 1.6, 7.5, 8, -2, '#8a8580'), box(4, 3, 0.12, 0, 0, 6.53, '#3d6a8c'),
      ...[-9, -3, 3, 9].map((x) => box(0.3, 3.6, 0.3, x, 0, 8.9, '#5a3b26'))]),
    tex: true, palette: ['#b98a5e', '#a8784c', '#c9b79c'] };
  D.skijump = (() => {
    // in-run on trestles down the south slope, take-off lip, judges' tower at the top
    const prof = (z) => z < 6 ? 3 + 17 * Math.pow((6 - z) / 18, 1.3) : 3 - (z - 6) * 0.4;
    const base = [], tint = [];
    for (let z = -12; z < 10; z += 2) tint.push(strut(0, prof(z), z, 0, prof(z + 2), z + 2, 2.6, '#ffffff'));
    for (let z = -11; z <= 6; z += 3) { base.push(box(0.4, prof(z), 0.4, -1.2, 0, z, '#6b7280'), box(0.4, prof(z), 0.4, 1.2, 0, z, '#6b7280')); }
    for (let z = -12; z < 10; z += 2) base.push(strut(-1.45, prof(z) + 0.5, z, -1.45, prof(z + 2) + 0.5, z + 2, 0.12, '#d2242b'), strut(1.45, prof(z) + 0.5, z, 1.45, prof(z + 2) + 0.5, z + 2, 0.12, '#d2242b'));
    base.push(box(4, 3, 4, 0, 20, -12, '#d9d4c8'), box(4.4, 0.4, 4.4, 0, 23, -12, '#3a3f46'), box(0.1, 2.5, 0.1, 0, 23.4, -12, '#333'), box(1.2, 0.7, 0.05, 0.6, 25.2, -12, '#2563eb'));
    return { tint: merge(tint), base: merge(base), palette: ['#f4f4f4', '#e9f2fb'] };
  })();
  // Ski Town wears snow: shared town types get a snow cap on the roof (looks only; sizes are unchanged)
  const SNOW = '#f7fbff';
  const cap = (w, d, y, t = 0.3) => box(w, t, d, 0, y, 0, SNOW);
  const caps = {
    shop: [cap(10.1, 9.1, 5.0)], apt: [cap(10.1, 10.1, 15.5)], office: [cap(11.6, 11.6, 28.6)], tower: [cap(11.2, 11.2, 44.5)],
    kiosk: [cap(2.7, 2.7, 2.45)], car: [cap(1.55, 1.9, 1.55, 0.18)], van: [cap(1.95, 4.6, 2.25, 0.2)], bus: [cap(2.3, 9.6, 3.3, 0.22)],
    fountain: [cyl(2.2, 2.2, 0.12, 0, 0.6, 0, SNOW, 20)], bench: [box(1.7, 0.1, 0.45, 0, 0.52, 0, SNOW)],
    house: [(() => { const g = new THREE.ConeGeometry(3.2, 1.5, 4, 1); g.rotateY(Math.PI / 4); g.translate(0, 4 + 1.85, 0); return colored(g, SNOW); })()],
  };
  for (const k in caps) D['ski_' + k] = { ...D[k], base: merge([...(D[k].base ? [D[k].base] : []), ...caps[k]]) };
  D.ski_tree = { ...D.tree, base: merge([D.tree.base, ball(0.9, 0.1, 4.0, 0, SNOW, 0), ball(0.55, 0.5, 4.8, -0.2, SNOW, 0)]) };
  return D;
}

// Dissolves (screen-door dither) fragments near the camera->hole line. Mirrors scratch/occl4.mjs cutA().
// uCutT = (hole x, hole z, hole r); r 0 turns it off. Instances flagged aKeep=1 (falling in) are never cut.
// a per-build view of a shared type geometry with its own per-instance aKeep flag
function withKeep(g, keep) {
  const v = new THREE.BufferGeometry();
  v.index = g.index;
  for (const k in g.attributes) v.setAttribute(k, g.attributes[k]);
  v.setAttribute('aKeep', keep);
  v.boundingSphere = g.boundingSphere; v.userData.view = true;
  return v;
}

function addCutaway(mat, U) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aKeep;\nvarying vec3 vCutW;\nvarying float vCutK;')
      .replace('#include <project_vertex>', `#include <project_vertex>
  { mat4 cm = modelMatrix;
  #ifdef USE_INSTANCING
    cm = modelMatrix * instanceMatrix;
  #endif
    vCutW = (cm * vec4(transformed, 1.0)).xyz; vCutK = aKeep; }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uCutCam;\nuniform vec3 uCutT;\nvarying vec3 vCutW;\nvarying float vCutK;')
      .replace('void main() {', `void main() {
  if (uCutT.z > 0.0 && vCutK < 0.5) {
    float r = uCutT.z;
    vec3 tg = vec3(uCutT.x, 0.0, uCutT.y);
    vec3 u = normalize(tg - uCutCam);
    vec3 q = vCutW - uCutCam;
    float tq = dot(q, u);
    float d = length(q - tq * u);
    // widens toward the camera (a cone), so a rooftop right under the camera clears the whole screen edge
    float Rc = r * 1.15 + 2.5 + 0.3 * max(0.0, distance(uCutCam, tg) - tq);
    float Rr = r + 0.6 + (Rc - r - 0.6) * smoothstep(1.0, 10.0, vCutW.y);
    // low parts stay (cars, people near the line), except anything standing right over the hole itself
    float over = 1.0 - smoothstep(r * 0.9, r + 0.6, length(vCutW.xz - tg.xz));
    float a = (1.0 - smoothstep(Rr * 0.75, Rr, d)) * max(smoothstep(0.9, 1.6, vCutW.y) * smoothstep(-r, 1.0 - r, vCutW.z - tg.z), over);
    float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    if (a > ign * 0.96 + 0.02) discard;
  }`);
  };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' });
    this.prMax = Math.min(window.devicePixelRatio || 1, 2);
    this.pr = Math.min(this.prMax, 1.5);
    this.renderer.setPixelRatio(this.pr);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.bg = C('#9fc3d8');
    this.scene.background = this.bg;
    this.scene.fog = new THREE.Fog(this.bg, 120, 420);
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.5, 2400);
    const hemi = new THREE.HemisphereLight('#eaf2ff', '#6e5d4c', 1.35);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight('#fff4e0', 1.9);
    sun.position.set(-0.55, 1, 0.35);
    this.scene.add(sun);
    this.winTex = windowTexture();
    this.defs = buildTypes();
    this.matBase = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.matTint = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.matTex = new THREE.MeshLambertMaterial({ vertexColors: true, map: this.winTex });
    // cutaway: anything between the camera and your hole dissolves, so towers never hide it or fill the screen
    this.cutU = { uCutCam: { value: new THREE.Vector3() }, uCutT: { value: new THREE.Vector3(0, 0, 0) } };
    for (const m of [this.matBase, this.matTint, this.matTex]) addCutaway(m, this.cutU);
    this.cityGroup = null;
    this.tmpM = new THREE.Matrix4(); this.tmpQ = new THREE.Quaternion(); this.tmpQ2 = new THREE.Quaternion();
    this.tmpV = new THREE.Vector3(); this.tmpS = new THREE.Vector3(); this.tmpAx = new THREE.Vector3();
    this.camPos = new THREE.Vector3(0, 40, 30); this.camLook = new THREE.Vector3();
    this.zoom = 1;
    this.tall = [];
    this.buildHoleMeshes();
    this.buildCrewMeshes();
    this.buildPuffs();
    this.shake = 0;
  }

  // called from the loop with a smoothed frame time; steps resolution down (or back up) to hold ~60 fps
  adapt(avgMs) {
    const now = performance.now();
    if (this._adaptT && now - this._adaptT < 2500) return;
    let pr = this.pr;
    if (avgMs > 21 && pr > 0.75) pr = Math.max(0.75, pr - 0.25);
    else if (avgMs < 15 && pr < Math.min(this.prMax, 1.5)) pr = Math.min(this.prMax, pr + 0.25);
    this._adaptT = now;
    if (pr !== this.pr) { this.pr = pr; this.renderer.setPixelRatio(pr); this.renderer.setSize(this.w, this.h, false); }
  }

  resize(w, h) {
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.w = w; this.h = h;
  }

  // ---------- holes ----------
  buildHoleMeshes() {
    const cap = 64;
    const discMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    discMat.stencilWrite = true; discMat.stencilRef = 1;
    discMat.stencilFunc = THREE.AlwaysStencilFunc; discMat.stencilZPass = THREE.ReplaceStencilOp;
    const disc = new THREE.CircleGeometry(1, 48); disc.rotateX(-Math.PI / 2);
    this.discs = new THREE.InstancedMesh(disc, discMat, cap);
    this.discs.renderOrder = -3; this.discs.frustumCulled = false;
    this.scene.add(this.discs);

    // pit: open cylinder (top at 0, bottom at -1) + bottom cap, vertical gradient
    const cylG = new THREE.CylinderGeometry(1, 1, 1, 40, 4, true).toNonIndexed(); cylG.translate(0, -0.5, 0);
    const capG = new THREE.CircleGeometry(1, 40).toNonIndexed(); capG.rotateX(-Math.PI / 2); capG.translate(0, -1, 0);
    const grad = (g) => {
      const n = g.attributes.position.count, arr = new Float32Array(n * 3);
      const top = C('#5a4330'), bot = C('#07060a');
      for (let i = 0; i < n; i++) {
        const y = -g.attributes.position.getY(i); // 0..1
        const k = Math.pow(Math.min(1, y * 1.6), 0.6);
        arr[i * 3] = top.r + (bot.r - top.r) * k; arr[i * 3 + 1] = top.g + (bot.g - top.g) * k; arr[i * 3 + 2] = top.b + (bot.b - top.b) * k;
      }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      return g;
    };
    const pitG = merge([grad(cylG), grad(capG)]);
    this.pits = new THREE.InstancedMesh(pitG, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), cap);
    this.pits.frustumCulled = false;
    this.scene.add(this.pits);

    const ring = new THREE.RingGeometry(0.985, 1.09, 56); ring.rotateX(-Math.PI / 2); ring.translate(0, 0.04, 0);
    this.rims = new THREE.InstancedMesh(ring, new THREE.MeshBasicMaterial({ color: '#ffffff' }), cap);
    this.rims.frustumCulled = false;
    this.scene.add(this.rims);
    // x-ray rims: drawn through buildings so a hole behind a tower is still visible
    const xr = new THREE.RingGeometry(0.96, 1.1, 56); xr.rotateX(-Math.PI / 2);
    this.xrims = new THREE.InstancedMesh(xr, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.4, depthTest: false, depthWrite: false }), cap);
    this.xrims.frustumCulled = false; this.xrims.renderOrder = 10;
    this.scene.add(this.xrims);
    // soft outer glow for the player's cosmetic
    const glowG = new THREE.RingGeometry(1.0, 1.35, 56); glowG.rotateX(-Math.PI / 2); glowG.translate(0, 0.03, 0);
    const n = glowG.attributes.position.count, al = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const x = glowG.attributes.position.getX(i), z = glowG.attributes.position.getZ(i);
      const r = Math.hypot(x, z); const k = Math.max(0, 1 - (r - 1) / 0.35);
      al[i * 3] = al[i * 3 + 1] = al[i * 3 + 2] = k;
    }
    glowG.setAttribute('color', new THREE.BufferAttribute(al, 3));
    this.glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: '#ff3040' });
    this.glow = new THREE.Mesh(glowG, this.glowMat);
    this.glow.renderOrder = 2;
    this.scene.add(this.glow);
    this.holeColor = new THREE.Color();
  }

  buildPuffs() {
    const g = new THREE.IcosahedronGeometry(1, 1);
    this.puffMax = 240;
    this.puffMesh = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: '#efe8dc', transparent: true, opacity: 0.55, depthWrite: false }), this.puffMax);
    this.puffMesh.frustumCulled = false; this.puffMesh.count = 0;
    this.scene.add(this.puffMesh);
    this.puffs = [];
  }

  // dust burst around a point; size scales the cloud
  dust(x, z, size, n, color) {
    for (let i = 0; i < n; i++) {
      if (this.puffs.length >= this.puffMax) this.puffs.shift();
      const a = Math.random() * Math.PI * 2, r = size * (0.6 + Math.random() * 0.5);
      const sp = 1.5 + Math.random() * 2.5 + size * 0.3;
      this.puffs.push({ x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, y: 0.3 + Math.random() * size * 0.4, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp,
        vy: 1 + Math.random() * 2, life: 0, max: 0.9 + Math.random() * 0.8, s: 0.3 + Math.random() * 0.35 + size * 0.07 });
    }
  }

  // dust kicked up along a hole's rim (never over the open pit)
  rimDust(h, ang, spread, size, n) {
    for (let i = 0; i < n; i++) {
      if (this.puffs.length >= this.puffMax) this.puffs.shift();
      const a = ang + (Math.random() - 0.5) * 2 * spread, rr = h.r + 0.4 + Math.random() * (0.6 + size * 0.15);
      const sp = 1.2 + Math.random() * 2 + size * 0.2;
      this.puffs.push({ x: h.x + Math.cos(a) * rr, z: h.z + Math.sin(a) * rr, y: 0.2 + Math.random() * 0.6, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp,
        vy: 1 + Math.random() * 2, life: 0, max: 0.8 + Math.random() * 0.7, s: 0.3 + Math.random() * 0.35 + size * 0.07 });
    }
  }

  updatePuffs(dt) {
    const M = this.tmpM;
    let k = 0;
    this.puffs = this.puffs.filter((p) => (p.life += dt) < p.max);
    for (const p of this.puffs) {
      p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt;
      p.vx *= 1 - dt * 2.5; p.vz *= 1 - dt * 2.5; p.vy *= 1 - dt * 1.5;
      const t = p.life / p.max;
      let sc = p.s * (0.6 + 1.2 * t) * (1 - t * t);
      // hide any puff that drifts over an open hole
      for (const h of this.sim.holes) { if (h.r > 0.5 && (h.x - p.x) ** 2 + (h.z - p.z) ** 2 < (h.r + sc * 0.5) ** 2) { sc = 0; break; } }
      M.makeScale(sc, sc * 0.8, sc); M.setPosition(p.x, p.y, p.z);
      this.puffMesh.setMatrixAt(k++, M);
    }
    this.puffMesh.count = k;
    this.puffMesh.instanceMatrix.needsUpdate = true;
  }

  buildCrewMeshes() {
    const wheel = (x, z) => { const g = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 8); g.rotateZ(Math.PI / 2); g.translate(x, 0.4, z); return colored(g, '#1d1d1d'); };
    const body = merge([
      box(2.3, 1.6, 2.2, 0, 0.45, 2.1, '#ff7a1a'), box(2.1, 0.7, 0.06, 0, 1.25, 3.21, '#26313f'),
      box(2.4, 0.5, 4.2, 0, 0.45, -1.2, '#ff7a1a'), box(2.2, 0.5, 3.8, 0, 0.95, -1.2, '#9aa3ad'),
      box(2.2, 0.08, 3.8, 0, 1.45, -1.2, '#c4c9cf'),
      box(2.4, 0.06, 0.4, 0, 0.75, 3.2, '#111'), box(0.12, 0.6, 4.2, 1.21, 0.5, -1.2, '#ffd23a'), box(0.12, 0.6, 4.2, -1.21, 0.5, -1.2, '#ffd23a'),
      wheel(1.1, 2.1), wheel(-1.1, 2.1), wheel(1.15, -1.8), wheel(-1.15, -1.8),
    ]);
    this.crewMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.lightA = new THREE.MeshBasicMaterial({ color: '#ffb000' });
    this.lightB = new THREE.MeshBasicMaterial({ color: '#552200' });
    const la = new THREE.BoxGeometry(0.7, 0.25, 0.4); la.translate(-0.5, 2.2, 2.2);
    const lb = new THREE.BoxGeometry(0.7, 0.25, 0.4); lb.translate(0.5, 2.2, 2.2);
    this.crewPool = [];
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(body, this.crewMat));
      const a = new THREE.Mesh(la, this.lightA), b = new THREE.Mesh(lb, this.lightB);
      g.add(a); g.add(b); g.userData = { a, b };
      g.visible = false; g.scale.setScalar(1.25);
      this.scene.add(g);
      this.crewPool.push(g);
    }
  }

  // ---------- city ----------
  setSim(sim) {
    this.sim = sim;
    if (this.cityGroup) {
      this.scene.remove(this.cityGroup);
      this.cityGroup.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && (o.userData.own || o.geometry.userData.view)) o.geometry.dispose(); });
    }
    const G = new THREE.Group();
    this.cityGroup = G;
    G.add(this.buildGround(sim));
    // instanced meshes per type
    const byType = TYPES.map(() => []);
    for (const o of sim.objects) byType[o.type].push(o);
    this.meshes = [];
    this.tall = sim.objects.filter((o) => TYPES[o.type].h > 12);
    this.slot = new Int32Array(sim.objects.length);
    const col = new THREE.Color();
    TYPES.forEach((t, ti) => {
      const list = byType[ti];
      const def = (sim.map === 'ski' && this.defs['ski_' + t.key]) || this.defs[t.key];
      const parts = [];
      if (!list.length) { this.meshes.push(parts); return; }
      const keep = new THREE.InstancedBufferAttribute(new Float32Array(list.length), 1);
      keep.setUsage(THREE.DynamicDrawUsage);
      if (def.base) parts.push(new THREE.InstancedMesh(withKeep(def.base, keep), this.matBase, list.length));
      if (def.tint) {
        const m = new THREE.InstancedMesh(withKeep(def.tint, keep), def.tex ? this.matTex : this.matTint, list.length);
        list.forEach((o, i) => { col.set(def.palette[o.tint % def.palette.length]); m.setColorAt(i, col); });
        parts.push(m);
      }
      parts.keep = keep;
      for (const p of parts) { p.frustumCulled = false; G.add(p); }
      list.forEach((o, i) => { this.slot[o.id] = i; });
      this.meshes.push(parts);
    });
    // contact shadows: one instanced quad per object
    this.shadowMesh = this.buildShadows(sim.objects.length);
    G.add(this.shadowMesh);
    for (const o of sim.objects) this.updateObj(o);
    for (const parts of this.meshes) for (const p of parts) p.instanceMatrix.needsUpdate = true;
    this.shadowMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(G);
    this.camPos.set(sim.player.x, 40, sim.player.z + 30);
  }

  buildShadows(n) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const g = cv.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 4, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(cv);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.32, depthWrite: false, color: '#1a1020' });
    mat.stencilWrite = true; mat.stencilRef = 1; mat.stencilFunc = THREE.NotEqualStencilFunc;
    mat.stencilFail = THREE.KeepStencilOp; mat.stencilZFail = THREE.KeepStencilOp; mat.stencilZPass = THREE.KeepStencilOp;
    const q = new THREE.PlaneGeometry(1, 1); q.rotateX(-Math.PI / 2); q.translate(0, 0.06, 0);
    const m = new THREE.InstancedMesh(q, mat, n);
    m.frustumCulled = false; m.renderOrder = 1;
    return m;
  }

  buildGround(sim) {
    // flat painter's-order geometry; stencil-masked so holes cut through it
    const quads = [];
    const Q = (x0, z0, x1, z1, hex) => quads.push([x0, z0, x1, z1, C(hex)]);
    const O = 600;
    Q(-O, -O, O, O, '#6f8f52');
    Q(-HALF - 3, -HALF - 3, HALF + 3, HALF + 3, '#8d8a80');
    Q(-HALF, -HALF, HALF, HALF, '#50545b');
    if (sim.map === 'fair') Q(-HALF - 3, -HALF - 3, HALF + 3, HALF + 3, '#d8c7a4');
    const ski = sim.map === 'ski';
    if (ski) { Q(-O, -O, O, O, '#f4f7fa'); Q(-HALF - 3, -HALF - 3, HALF + 3, HALF + 3, '#e8eef3'); Q(-HALF, -HALF, HALF, HALF, '#5d6268'); }
    const air = sim.map === 'airport';
    if (sim.map === 'harbour') {
      // the sea along the south edge, with a stone quay
      Q(-O, HALF + 3, O, O, '#2c6f8e');
      Q(-HALF - 3, HALF, HALF + 3, HALF + 3, '#77736b');
      for (let k = 0; k < 40; k++) { const x = -O + Math.random() * 2 * O, z = HALF + 12 + Math.random() * 200; Q(x, z, x + 6 + Math.random() * 10, z + 0.4, '#4a8fb0'); }
    }
    const kindCol = { residential: '#86b45e', commercial: '#b5aea2', downtown: '#c8c1b4', park: '#74ab52', parking: '#5a5e65',
      docks: '#a19e96', drydock: '#6d777d', terminal: '#c9c3b8', warehouse: '#97938b', boatyard: '#9aa0a3', market: '#cdb99a',
      castle: '#cfd9c0', plaza: '#e3d2b0', ferris: '#cbbfa8', coaster: '#9fbf7a', carousel: '#e3c9b0', droptower: '#c9bfae', midway: '#e0c8a0', picnic: '#79b058', resort: '#b9c7a8',
      runway: '#3d4146', gate: '#8a8e93', apron: '#8a8e93', aterm: '#c9c3b8', hangar: '#8f9296', atc: '#86b45e', heliport: '#6d7c6a', hotel: '#b9c7a8', cargo: '#97938b',
      piste: '#fbfdff', skijump: '#fbfdff', lodge: '#eef2f6', liftbase: '#eef2f6', chalets: '#f3f6f9', village: '#e6ebf0', rink: '#f3f6f9', forest: '#f1f5f8' };
    for (const b of sim.blocks) {
      Q(b.x0 - (ski ? 0.7 : 0), b.z0 - (ski ? 0.7 : 0), b.x0 + BLOCK + (ski ? 0.7 : 0), b.z0 + BLOCK + (ski ? 0.7 : 0), ski ? '#f7fafc' : '#bdb7ac');
      Q(b.x0 + 0.25, b.z0 + 0.25, b.x0 + BLOCK - 0.25, b.z0 + BLOCK - 0.25, ski ? '#e3e9ee' : '#c9c3b8');
      const ix = b.x0 + SW, iz = b.z0 + SW, L = BLOCK - 2 * SW;
      Q(ix, iz, ix + L, iz + L, ski && (b.kind === 'hotel' || b.kind === 'park') ? '#eef2f6' : kindCol[b.kind]);
      if (b.kind === 'piste' || b.kind === 'skijump') {
        // open snow right to the kerb, with groomed corduroy lines and a few ski tracks
        Q(b.x0, b.z0, b.x0 + BLOCK, b.z0 + BLOCK, kindCol[b.kind]);
        for (let k = 1; k < 10; k++) Q(b.x0, b.z0 + k * 3 - 0.08, b.x0 + BLOCK, b.z0 + k * 3 + 0.08, '#cfdbe6');
      } else if (b.kind === 'rink') {
        Q(ix + 2, iz + 2, ix + L - 2, iz + L - 2, '#9fc9e0'); Q(ix + 2.6, iz + 2.6, ix + L - 2.6, iz + L - 2.6, '#c9e6f2');
        Q(ix + L / 2 - 0.1, iz + 2.6, ix + L / 2 + 0.1, iz + L - 2.6, '#e5484d');
      }
      if (b.kind === 'residential') {
        // driveways + lot lines
        Q(ix + L / 2 - 0.15, iz, ix + L / 2 + 0.15, iz + L, '#77a352');
        Q(ix, iz + L / 2 - 0.15, ix + L, iz + L / 2 + 0.15, '#77a352');
      } else if (b.kind === 'park') {
        Q(ix + L / 2 - 1, iz, ix + L / 2 + 1, iz + L, '#d8cba8');
        Q(ix, iz + L / 2 - 1, ix + L, iz + L / 2 + 1, '#d8cba8');
      } else if (b.kind === 'parking') {
        for (let row = 0; row < 3; row++) for (let k = 0; k <= 7; k++) {
          const x = ix + k * 3.55, z = iz + 1 + row * 9.2;
          Q(x - 0.06, z, x + 0.06, z + 4.6, '#e8e8e8');
        }
      } else if (b.kind === 'docks') {
        for (let k = 0; k < 3; k++) Q(ix, iz + 1.4 + k * 7, ix + L, iz + 1.6 + k * 7, '#e3c04a');
        Q(ix + 0.5, iz + 17.2, ix + L - 0.5, iz + 17.45, '#e3c04a'); Q(ix + 0.5, iz + 23.6, ix + L - 0.5, iz + 23.85, '#e3c04a');
      } else if (b.kind === 'midway' || b.kind === 'plaza') {
        // striped carnival paving
        for (let k = 0; k < 10; k++) if (k % 2) Q(ix + k * L / 10, iz, ix + (k + 1) * L / 10, iz + L, b.kind === 'plaza' ? '#dcc8a3' : '#d6bd94');
      } else if (b.kind === 'castle') {
        Q(ix + 1, iz + 1, ix + L - 1, iz + L - 1, '#7fb0d9'); Q(ix + 2.2, iz + 2.2, ix + L - 2.2, iz + L - 2.2, '#cfd9c0');
        Q(ix + L / 2 - 2, iz + L / 2, ix + L / 2 + 2, iz + L, '#e3d2b0');
      } else if (b.kind === 'market') {
        for (let k = 1; k < 8; k++) { Q(ix + k * L / 8 - 0.04, iz, ix + k * L / 8 + 0.04, iz + L, '#b9a586'); Q(ix, iz + k * L / 8 - 0.04, ix + L, iz + k * L / 8 + 0.04, '#b9a586'); }
      } else if (b.kind === 'gate' || b.kind === 'apron') {
        Q(ix + L / 2 - 0.15, iz, ix + L / 2 + 0.15, iz + L, '#f2c94c');
        if (b.kind === 'apron') { Q(ix, iz + L / 2 - 0.15, ix + L, iz + L / 2 + 0.15, '#f2c94c'); }
        else Q(ix + 3, iz + 1.5, ix + L - 3, iz + 1.8, '#f2c94c');
      } else if (b.kind === 'heliport') {
        for (const cx of [ix + 7, ix + L - 7]) {
          const cz = iz + L / 2;
          Q(cx - 6, cz - 6, cx + 6, cz + 6, '#3f4a44'); Q(cx - 5.6, cz - 5.6, cx + 5.6, cz + 5.6, '#4c5751');
          Q(cx - 2.4, cz - 3, cx - 1.6, cz + 3, '#f4f4f4'); Q(cx + 1.6, cz - 3, cx + 2.4, cz + 3, '#f4f4f4'); Q(cx - 1.6, cz - 0.4, cx + 1.6, cz + 0.4, '#f4f4f4');
        }
      } else if (b.kind === 'downtown') {
        for (let k = 1; k < 5; k++) { Q(ix + k * L / 5 - 0.05, iz, ix + k * L / 5 + 0.05, iz + L, '#b9b2a5'); Q(ix, iz + k * L / 5 - 0.05, ix + L, iz + k * L / 5 + 0.05, '#b9b2a5'); }
      }
    }
    if (air) {
      // one continuous runway across the south row, with centreline, edge lines and threshold bars
      const z0 = blockOrigin(7) - 2, z1 = HALF, zc = blockOrigin(7) + BLOCK / 2;
      Q(-HALF, z0, HALF, z1, '#3d4146');
      Q(-HALF, z0 + 0.8, HALF, z0 + 1.1, '#f4f4f4'); Q(-HALF, z1 - 1.1, HALF, z1 - 0.8, '#f4f4f4');
      for (let x = -HALF + 26; x < HALF - 26; x += 12) Q(x, zc - 0.3, x + 6, zc + 0.3, '#f4f4f4');
      for (const xe of [-HALF + 4, HALF - 20]) for (let q = 0; q < 8; q++) { const z = zc - 11 + q * 3; Q(xe, z, xe + 16, z + 1.4, '#f4f4f4'); }
    }
    // lane markings
    for (let k = 0; k <= N; k++) {
      const c = roadCenter(k);
      for (let j = 0; j < N; j++) {
        const s0 = -HALF + ROAD + j * (BLOCK + ROAD);
        const vOk = !(air && j === 7), hOk = !(air && k === 8);
        for (let s = s0 + 1.5; s < s0 + BLOCK - 1.5; s += 4) {
          if (vOk) Q(c - 0.12, s, c + 0.12, s + 2, '#f2c94c');
          if (hOk) Q(s, c - 0.12, s + 2, c + 0.12, '#f2c94c');
        }
        // crosswalks
        for (let q = 0; q < 6; q++) {
          const off = -ROAD / 2 + 1.2 + q * 1.4;
          if (vOk && !(air && j === 6)) { Q(c + off, s0 + 0.4, c + off + 0.7, s0 + 2.0, '#e9e9e9'); Q(c + off, s0 + BLOCK - 2.0, c + off + 0.7, s0 + BLOCK - 0.4, '#e9e9e9'); }
          if (hOk && !(air && k === 7)) { Q(s0 + 0.4, c + off, s0 + 2.0, c + off + 0.7, '#e9e9e9'); Q(s0 + BLOCK - 2.0, c + off, s0 + BLOCK - 0.4, c + off + 0.7, '#e9e9e9'); }
        }
      }
    }
    const n = quads.length;
    const pos = new Float32Array(n * 18), col = new Float32Array(n * 18), nor = new Float32Array(n * 18);
    let p = 0;
    for (const [x0, z0, x1, z1, c] of quads) {
      const v = [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]];
      for (const [x, z] of v) {
        pos[p] = x; pos[p + 1] = 0; pos[p + 2] = z;
        col[p] = c.r; col[p + 1] = c.g; col[p + 2] = c.b;
        nor[p] = 0; nor[p + 1] = 1; nor[p + 2] = 0;
        p += 3;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, depthFunc: THREE.AlwaysDepth });
    mat.stencilWrite = true; mat.stencilRef = 1; mat.stencilFunc = THREE.NotEqualStencilFunc;
    mat.stencilFail = THREE.KeepStencilOp; mat.stencilZFail = THREE.KeepStencilOp; mat.stencilZPass = THREE.KeepStencilOp;
    const mesh = new THREE.Mesh(g, mat);
    mesh.renderOrder = -2; mesh.frustumCulled = false; mesh.userData.own = true;
    return mesh;
  }

  updateObj(o) {
    const parts = this.meshes[o.type]; if (!parts.length) return;
    const i = this.slot[o.id];
    const M = this.tmpM;
    const sm = this.shadowMesh;
    const t = TYPES[o.type];
    if (o.state === 2) {
      M.makeScale(0, 0, 0);
      for (const p of parts) p.setMatrixAt(i, M);
      sm.setMatrixAt(o.id, M);
      return;
    }
    const kf = o.state === 1 ? 1 : 0;
    if (parts.keep.array[i] !== kf) { parts.keep.array[i] = kf; parts.keep.needsUpdate = true; }
    const q = this.tmpQ.setFromAxisAngle(this.tmpV.set(0, 1, 0), o.rot);
    let s = 1, y = 0;
    if (o.state === 1) {
      this.tmpAx.set(o.tax, 0, o.taz);
      this.tmpQ2.setFromAxisAngle(this.tmpAx, o.tilt);
      q.premultiply(this.tmpQ2);
      y = o.y;
    } else if (o.state === 3) s = o.grow < 1 ? 0.2 + 0.8 * (1 - Math.pow(1 - o.grow, 3)) * (1 + 0.15 * Math.sin(o.grow * Math.PI)) : 1;
    this.tmpS.set(s, s, s);
    M.compose(this.tmpV.set(o.x, y, o.z), q, this.tmpS);
    for (const p of parts) p.setMatrixAt(i, M);
    // shadow (hidden while falling)
    if (o.state === 1) M.makeScale(0, 0, 0);
    else {
      const len = t.h * 0.35;
      const sw = Math.max(t.w, t.d) * 1.25 * s + 0.4;
      this.tmpQ.identity();
      this.tmpS.set(sw + len * 0.55, 1, sw + len * 0.35);
      M.compose(this.tmpV.set(o.x + len * 0.28, 0, o.z - len * 0.18), this.tmpQ, this.tmpS);
    }
    sm.setMatrixAt(o.id, M);
  }

  syncEvents(events) {
    let touched = false;
    for (const e of events) {
      if (e.k === 'gone' || e.k === 'regrow' || e.k === 'fall') { this.updateObj(e.obj); touched = true; }
      if (e.k === 'fall' && e.obj.fit > 2.6) this.rimDust(e.hole, Math.atan2(e.obj.z - e.hole.z, e.obj.x - e.hole.x), 0.9, e.obj.fit, Math.min(14, 3 + e.obj.fit));
      if (e.k === 'patch') this.rimDust(e.hole, 0, Math.PI, 1.5, 16);
      if (e.k === 'holeEat') this.rimDust(e.hole, Math.atan2(e.victim.z - e.hole.z, e.victim.x - e.hole.x), 1.2, e.victim.r * 0.5, 10);
    }
    return touched;
  }

  // ---------- per frame ----------
  render(dt, sim, cosmetic, time) {
    // falling + regrowing objects
    for (const o of sim.falling) this.updateObj(o);
    if (sim.regrowing) for (const o of sim.regrowing) this.updateObj(o);
    if (sim._justGrown) { for (const o of sim._justGrown) this.updateObj(o); sim._justGrown.length = 0; }
    if (sim.movers) for (const o of sim.movers) if (o.state === 0) this.updateObj(o);
    this.updatePuffs(dt);
    for (const parts of this.meshes) for (const p of parts) p.instanceMatrix.needsUpdate = true;
    this.shadowMesh.instanceMatrix.needsUpdate = true;

    // holes
    let k = 0;
    const M = this.tmpM, col = this.holeColor;
    for (const h of sim.holes) {
      if (h.r <= 0.01 || (!h.alive && h.dying <= 0)) continue;
      const r = h.r;
      M.makeScale(r, 1, r); M.setPosition(h.x, 0, h.z);
      this.discs.setMatrixAt(k, M);
      this.rims.setMatrixAt(k, M);
      this.xrims.setMatrixAt(k, M);
      M.makeScale(r * 0.999, pitDepth(r), r * 0.999); M.setPosition(h.x, 0, h.z);
      this.pits.setMatrixAt(k, M);
      if (h.player) this.cosmeticColor(cosmetic, time, col); else col.set(h.rim);
      if (h.spawnT > 0 && Math.floor(time * 8) % 2) col.multiplyScalar(0.4);
      this.rims.setColorAt(k, col);
      this.xrims.setColorAt(k, col);
      k++;
    }
    this.discs.count = this.pits.count = this.rims.count = this.xrims.count = k;
    this.discs.instanceMatrix.needsUpdate = this.pits.instanceMatrix.needsUpdate = this.rims.instanceMatrix.needsUpdate = this.xrims.instanceMatrix.needsUpdate = true;
    if (this.rims.instanceColor) this.rims.instanceColor.needsUpdate = true;
    if (this.xrims.instanceColor) this.xrims.instanceColor.needsUpdate = true;

    const p = sim.player;
    const glowOn = p.alive && cosmetic && cosmetic.glow;
    this.glow.visible = !!glowOn;
    if (glowOn) {
      this.glow.position.set(p.x, 0, p.z); this.glow.scale.set(p.r, 1, p.r);
      this.cosmeticColor(cosmetic, time, this.glowMat.color);
      this.glowMat.opacity = 0.55 + 0.25 * Math.sin(time * 4);
    }

    // crews
    const flash = Math.floor(time * 6) % 2 === 0;
    this.lightA.color.set(flash ? '#ffb000' : '#552200');
    this.lightB.color.set(flash ? '#552200' : '#ffb000');
    this.crewPool.forEach((g, i) => {
      const c = sim.crews[i];
      g.visible = !!c;
      if (c) {
        g.position.set(c.x, 0.05, c.z);
        const target = Math.atan2(c.hx, c.hz);
        let cur = g.rotation.y, d = target - cur;
        while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
        g.rotation.y = cur + d * Math.min(1, dt * 10);
      }
    });

    // camera
    const view = p.alive || p.dying > 0 ? p : (p.eater || p);
    const r = Math.max(1.5, p.alive ? p.r : 2);
    const aspect = this.camera.aspect || 1;
    const portrait = Math.max(1, Math.pow(0.95 / aspect, 0.75));
    // past SOFT_R the camera pulls back more slowly, so a map-sized hole still frames the whole town
    const dist = (20 + Math.min(r, SOFT_R) * 6 + Math.max(0, r - SOFT_R) * 2.2) * portrait * this.zoom;
    const pitch = 1.15; // ~66 degrees
    const tx = view.x, tz = view.z;
    const want = this.tmpV.set(tx, Math.sin(pitch) * dist, tz + Math.cos(pitch) * dist);
    // never park the camera inside a tall building: rise above whatever stands under it
    let top = 0;
    for (const o of this.tall) {
      if (o.state !== 0) continue;
      const t = TYPES[o.type], e = Math.max(t.w, t.d) / 2 + 4;
      if (Math.abs(o.x - want.x) < e && Math.abs(o.z - want.z) < e && t.h > top) top = t.h;
    }
    if (top + 6 > want.y) want.y = top + 6;
    const k2 = Math.min(1, dt * 6);
    this.camPos.lerp(want, k2);
    this.camLook.x += (tx - this.camLook.x) * Math.min(1, dt * 8);
    this.camLook.z += (tz - this.camLook.z) * Math.min(1, dt * 8);
    this.camera.position.copy(this.camPos);
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 2.5);
      const s = this.shake * 0.6;
      this.camera.position.x += (Math.random() - 0.5) * s; this.camera.position.z += (Math.random() - 0.5) * s;
    }
    this.camera.lookAt(this.camLook.x, 0, this.camLook.z);
    this.cutU.uCutCam.value.copy(this.camera.position);
    this.cutU.uCutT.value.set(this.camLook.x, this.camLook.z, (view.alive || view.dying > 0) ? Math.max(1.5, view.r) : 0);
    this.scene.fog.near = dist * 1.4; this.scene.fog.far = dist * 4.5 + 150;
    this.renderer.render(this.scene, this.camera);
  }

  cosmeticColor(cos, time, out) {
    if (!cos) return out.set('#c8323c');
    if (cos.rainbow) return out.setHSL((time * 0.25) % 1, 0.85, 0.58);
    if (cos.pulse) { out.set(cos.color); const k = 0.75 + 0.25 * Math.sin(time * 5); return out.multiplyScalar(k); }
    return out.set(cos.color);
  }

  project(x, y, z, out) {
    const v = this.tmpV.set(x, y, z).project(this.camera);
    out.x = (v.x * 0.5 + 0.5) * this.w; out.y = (-v.y * 0.5 + 0.5) * this.h; out.z = v.z;
    return out;
  }
}
