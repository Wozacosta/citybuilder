// Procedural buildings: one generator per kind, every one varied by a seed.
// Units: 1 = one tile, +Y up; the visible faces are +X and +Z. Facades are canvas textures with a
// matching night mask (white = windows, colour = neon), the way the mansion blocks work.
import * as THREE from 'three';

function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const pickr = (r, a) => a[Math.floor(r() * a.length)];
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.8, metalness: o.m ?? 0, emissive: o.e ? c : 0x000000, emissiveIntensity: o.ei ?? 0.5 });
function add(g, geo, mat, x = 0, y = 0, z = 0, glow) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (glow) m.userData.glow = glow; g.add(m); return m; }
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const BLACK = new THREE.MeshBasicMaterial({ color: 0 });
function rod(g, a, b, rad, mat, glow) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, d.length(), 6), mat);
  m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  if (glow) m.userData.glow = glow; g.add(m); return m;
}
function smoke(g, x, y, z) { const o = new THREE.Object3D(); o.position.set(x, y, z); o.userData.smoke = true; g.add(o); }   // a chimney top that puffs
function light(g, x, y, z) { const o = new THREE.Object3D(); o.position.set(x, y, z); o.userData.light = true; g.add(o); }

// ---------------------------------------------------------------- palettes
const RIVIERA = ['#f3e2c0', '#f0c9a4', '#eab4ae', '#e4b96e', '#f4d9a6', '#e9a58d', '#f6ead6', '#d9c3a0', '#f2cfb8', '#e7cf87', '#f1d7c4', '#e8c3a0'];
const PASTEL = ['#bfe0d0', '#bcd3ea', '#f1c7c7', '#efe2b0', '#d7cdea', '#c9e4b8', '#f3d3b0', '#cfe3e8', '#e8e8e8', '#f4ead9', '#d9e6f2', '#f0d9e2'];
const HKWALL = ['#d8d2c4', '#cfc6b4', '#c7cfd4', '#e2d9c6', '#bfc8c0', '#d9c8b8', '#c9c2d0', '#e6e0d2'];
const GLASS = ['#6f9ac4', '#5f9e9a', '#a88c6a', '#9aa7b4', '#6c8f7a', '#3f5470', '#c7a76a', '#7f8fb0', '#4f7f96', '#8fb4c9'];
const FRAME = ['#e8e8e4', '#2d3138', '#b9bcc0', '#d8d0c0', '#5a6068'];
const SHUT = ['#3f7a5a', '#3b6fa0', '#7a8a96', '#5b8f8a', '#a0583b', '#476a8a'];
const NEON = ['#ff3d6e', '#35e0ff', '#ffd23d', '#7dff6a', '#ff7b2e', '#c46bff', '#ff4d4d', '#4d9bff'];
const CURT = ['#2f3a46', '#3d4a3f', '#4a3c34', '#26303a', '#5a6470', '#6f7f8c', '#3b3f52', '#56606c'];
const ROOFC = ['#c8643c', '#b85a3a', '#d07a4a', '#a8553a', '#c46a4a'];
const SLATE = ['#5d6470', '#6a6f78', '#4f5865'];
const BRICK = ['#b5654a', '#a8553f', '#c27a5a', '#9a5a48', '#c9a27a', '#8f4f3f', '#b98a6a'];
const DOORS = ['#3f7a5a', '#3b6fa0', '#a0362e', '#2d3138', '#d4a017', '#6a4a8a'];
const ACCENT = ['#e06a6a', '#5a8fd9', '#e0a030', '#3aa58a', '#b05ad9', '#e07a3a'];
const UMB = ['#e04a4a', '#f2f2ee', '#3d7bd9', '#e8c547'];
const LUXW = ['#f4f1ea', '#efe6d4', '#e9e4da', '#f2e6d8', '#e4e8ea', '#f6ead6'];
const PANELS = [['#e06a5a', '#f2c04a', '#f4f1ea'], ['#5a8fd9', '#bcd3ea', '#f4f1ea'], ['#3aa58a', '#c9e4b8', '#efe2b0'], ['#e8894a', '#f3d3b0', '#7a8a96'], ['#d9477a', '#f1c7c7', '#e8e8e8'], ['#4f7f96', '#e8c547', '#f4f1ea']];
const CARS = ['#d9473c', '#3d7bd9', '#f2f2ee', '#2d3138', '#e8c547', '#9aa0a8', '#3aa58a'];
const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16), c = s => Math.max(0, Math.min(255, Math.round((n >> s & 255) * f))); return `rgb(${c(16)},${c(8)},${c(0)})`; };

// ---------------------------------------------------------------- facade textures
// style: glass | ribbon | punched | belle | deco | brick | panel | stream | curtain | fins | brut | deck | corr | timber | arch | shop. o: colours and options. Returns day + mask textures.
function facade(style, wU, hU, o, r) {
  const C = o.px || 8;   // pixels per bay
  const fh = o.fh || (style === 'belle' ? 0.11 : 0.09), cols = Math.max(2, Math.round(wU * (o.cpu || 12))), rows = Math.max(1, Math.round(hU / fh));
  const W = cols * C, H = rows * C, pod = Math.min(rows, o.pod || 0);
  const day = document.createElement('canvas'), mask = document.createElement('canvas'); day.width = mask.width = W; day.height = mask.height = H;
  const d = day.getContext('2d'), m = mask.getContext('2d');
  m.fillStyle = '#000'; m.fillRect(0, 0, W, H);
  const win = (x, y, w, h, col, mc = '#fff') => { d.fillStyle = col; d.fillRect(x, y, w, h); m.fillStyle = mc; m.fillRect(x, y, w, h); };
  const top = rows - pod;   // rows above the podium
  if (style === 'glass') {
    const g0 = o.glass;
    d.fillStyle = g0; d.fillRect(0, 0, W, H);
    for (let y = 0; y < top; y++) {
      const mech = o.band && y % o.band === o.band - 1;
      for (let x = 0; x < cols; x++) {
        if (mech) { d.fillStyle = o.frame; d.fillRect(x * C, y * C, C, C); continue; }
        const f = 0.9 + r() * 0.22 + (1 - y / rows) * 0.12 - (x / cols) * 0.06;   // sky reflection: lighter high up
        win(x * C, y * C, C, C - 1, shade(g0, f));
      }
      d.fillStyle = shade(o.frame, 0.95); d.fillRect(0, y * C + C - 1, W, 1);
    }
    d.fillStyle = shade(o.frame, 1); for (let x = 0; x <= cols; x++) d.fillRect(x * C, 0, 1, top * C);
    // a soft diagonal sheen
    const gr = d.createLinearGradient(0, 0, W, H); gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.08)');
    d.fillStyle = gr; d.fillRect(0, 0, W, top * C);
  } else if (style === 'ribbon') {
    d.fillStyle = o.base; d.fillRect(0, 0, W, H);
    for (let y = 0; y < top; y++) {
      win(0, y * C + 1, W, 4, shade(o.glass || '#4a5a6a', 0.95 + r() * 0.15));
      d.fillStyle = shade(o.base, 0.8); for (let x = 0; x <= cols; x++) d.fillRect(x * C, y * C + 1, 1, 4);
    }
  } else if (style === 'deco') {
    d.fillStyle = o.base; d.fillRect(0, 0, W, H);
    for (let y = 0; y < top; y++) for (let x = 0; x < cols; x++) {
      if (x % 3 === 0) { d.fillStyle = shade(o.base, 1.08); d.fillRect(x * C, y * C, 3, C); continue; }   // piers
      win(x * C + 1, y * C + 1, C - 2, C - 3, shade(o.glass || '#3d4652', 0.9 + r() * 0.2));
      d.fillStyle = shade(o.base, 0.78); d.fillRect(x * C + 1, y * C + C - 2, C - 2, 1);
    }
  } else if (style === 'belle') {
    d.fillStyle = o.base; d.fillRect(0, 0, W, H);
    for (let y = 0; y < top; y++) {
      d.fillStyle = shade(o.base, 1.1); d.fillRect(0, y * C, W, 1);   // cornice
      for (let x = 0; x < cols; x++) {
        win(x * C + 3, y * C + 2, 2, 5, CURT[(r() * 3) | 0]);
        d.fillStyle = o.shut; d.fillRect(x * C + 1, y * C + 2, 2, 5); d.fillRect(x * C + 5, y * C + 2, 2, 5);
        if (o.bal && y % 2 === 1) { d.fillStyle = '#2d2f33'; d.fillRect(x * C + 1, y * C + 6, 6, 1); }
      }
    }
    if (o.rust) { d.fillStyle = shade(o.base, 0.88); d.fillRect(0, (top - 1) * C, W, C); }
  } else if (style === 'brick') {   // brick courses, sash windows under pale lintels
    d.fillStyle = o.base; d.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 2) { d.fillStyle = `rgba(0,0,0,${0.04 + r() * 0.06})`; d.fillRect(0, y, W, 1); }
    for (let y = 0; y < top; y++) for (let x = 0; x < cols; x++) {
      if (o.blank && r() < o.blank) continue;
      win(x * C + 2, y * C + 2, 4, 4, CURT[(r() * CURT.length) | 0]);
      d.fillStyle = o.trim || '#e6dccb'; d.fillRect(x * C + 1, y * C + 1, 6, 1); d.fillStyle = shade(o.base, 0.7); d.fillRect(x * C + 1, y * C + 6, 6, 1);
    }
  } else if (style === 'panel') {   // window band over a coloured balcony panel
    d.fillStyle = o.base; d.fillRect(0, 0, W, H);
    const pc = o.cols, sh = o.shift ?? ((r() * 3) | 0);
    for (let y = 0; y < top; y++) for (let x = 0; x < cols; x++) {
      win(x * C, y * C + 1, C - 1, 4, CURT[(r() * CURT.length) | 0]);
      d.fillStyle = sh === 2 ? pickr(r, pc) : pc[(x + y * sh) % pc.length]; d.fillRect(x * C, y * C + 5, C - 1, 3);
    }
  } else if (style === 'stream') {   // streamline moderne: long window ribbons over speed stripes
    d.fillStyle = o.base; d.fillRect(0, 0, W, H);
    for (let y = 0; y < top; y++) {
      win(0, y * C + 2, W, 3, shade(o.glass || '#3f4f5f', 0.9 + r() * 0.2));
      d.fillStyle = o.base; for (let x = 0; x <= cols; x += 2) d.fillRect(x * C, y * C + 2, 1, 3);
      d.fillStyle = o.accent; d.fillRect(0, y * C + 6, W, 1);
    }
  } else if (style === 'curtain') {   // floor-to-ceiling flats: glass bays behind pale slab edges, a few drawn curtains
    d.fillStyle = o.frame; d.fillRect(0, 0, W, H);
    const bay = o.bay || 3;
    for (let y = 0; y < top; y++) for (let x = 0; x < cols; x++) {
      const e = x % bay === 0 ? 1 : 0, col = r() < 0.07 ? pickr(r, ['#e9e2d0', '#d9d2c4', '#cfd6dc']) : shade(o.glass, 0.9 + r() * 0.16 + (1 - y / rows) * 0.12);
      win(x * C + e, y * C + 2, C - e, C - 2, col);
    }
  } else if (style === 'fins') {   // glass behind close vertical fins
    d.fillStyle = o.glass; d.fillRect(0, 0, W, H);
    for (let y = 0; y < top; y++) { for (let x = 0; x < cols; x++) win(x * C, y * C, C, C - 1, shade(o.glass, 0.85 + r() * 0.25 + (1 - y / rows) * 0.12)); d.fillStyle = shade(o.glass, 0.55); d.fillRect(0, y * C + C - 1, W, 1); }
    d.fillStyle = o.frame; for (let x = 0; x <= cols; x++) d.fillRect(x * C - 1, 0, 3, top * C);
  } else if (style === 'brut') {   // deep concrete grid
    d.fillStyle = o.base; d.fillRect(0, 0, W, H);
    for (let i = 0; i < cols; i++) { d.fillStyle = `rgba(40,34,28,${0.03 + r() * 0.05})`; d.fillRect(r() * W, 0, 1 + r() * 3, H * (0.3 + r() * 0.6)); }
    for (let y = 0; y < top; y++) for (let x = 0; x < cols; x++) {
      if (o.core && x % o.core === o.core - 1) continue;
      d.fillStyle = shade(o.base, 0.6); d.fillRect(x * C + 1, y * C + 1, C - 2, C - 2);
      win(x * C + 2, y * C + 3, C - 3, C - 4, shade(o.glass || '#39424d', 0.85 + r() * 0.3));
    }
  } else if (style === 'deck') {   // open parking decks, dimly lit, cars showing over the parapets
    d.fillStyle = o.base; d.fillRect(0, 0, W, H);
    for (let y = 0; y < top; y++) {
      win(0, y * C + 2, W, 4, '#2a2e33', '#6a6252');
      for (let x = 0; x < cols; x++) { if (r() < 0.45) { d.fillStyle = pickr(r, CARS); d.fillRect(x * C + 1, y * C + 4, 5, 2); } if (x % 3 === 0) { d.fillStyle = o.base; d.fillRect(x * C, y * C + 2, 2, 4); } }
      if (o.accent) { d.fillStyle = o.accent; d.fillRect(0, y * C + 7, W, 1); }
    }
  } else if (style === 'corr') {   // corrugated siding with a clerestory strip and roller doors
    d.fillStyle = o.base; d.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 2) { d.fillStyle = 'rgba(0,0,0,0.07)'; d.fillRect(x, 0, 1, H); }
    if (o.accent) { d.fillStyle = o.accent; d.fillRect(0, Math.min(H - 2, C + 1), W, 2); }
    if (!o.blind) for (let x = 0; x < cols; x++) if (!(o.gap && x % o.gap === 0)) win(x * C + 1, 2, C - 2, 3, shade(o.glass || '#4a5a6a', 0.9 + r() * 0.2));
    if (o.door) for (let x = 1; x < cols; x += o.door) { d.fillStyle = o.doorCol || '#5a5f66'; d.fillRect(x * C, H - C + 1, C, C - 1); d.fillStyle = 'rgba(255,255,255,0.12)'; for (let y = H - C + 2; y < H; y += 2) d.fillRect(x * C, y, C, 1); }
  } else if (style === 'timber') {   // planks, small shuttered windows with flower boxes
    d.fillStyle = o.base; d.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 2) { d.fillStyle = `rgba(0,0,0,${0.04 + r() * 0.1})`; d.fillRect(x, 0, 1, H); }
    for (let y = 0; y < top; y++) for (let x = 0; x < cols; x++) {
      if ((x + (o.off || 0)) % 2) continue;
      win(x * C + 2, y * C + 2, 4, 4, CURT[(r() * 3) | 0]);
      if (o.shut) { d.fillStyle = o.shut; d.fillRect(x * C + 1, y * C + 2, 1, 4); d.fillRect(x * C + 6, y * C + 2, 1, 4); }
      if (o.box) { d.fillStyle = o.box; d.fillRect(x * C + 2, y * C + 6, 4, 1); }
    }
  } else if (style === 'arch') {   // arcade: arched bays at street level (use px: 16), shuttered windows above
    d.fillStyle = o.base; d.fillRect(0, 0, W, H);
    const ar = o.arcRows || 1;
    for (let y = 0; y < top; y++) for (let x = 0; x < cols; x++) {
      const X = x * C, Y = y * C;
      if (y >= top - ar) {
        const col = o.lit ? pickr(r, ['#ffd98a', '#ffe9c4', '#bfe4ff']) : shade(o.glass || '#3a3f47', 0.9 + r() * 0.3), rr = C * 0.34;
        for (const c of [d, m]) { c.fillStyle = c === d ? col : (o.lit ? '#fff' : '#555'); c.beginPath(); c.arc(X + C / 2, Y + C * 0.45, rr, Math.PI, 0); c.fill(); c.fillRect(X + C / 2 - rr, Y + C * 0.45, rr * 2, C * 0.55); }
      } else {
        win(X + C * 0.34, Y + C * 0.25, C * 0.32, C * 0.5, CURT[(r() * CURT.length) | 0]);
        if (o.shut) { d.fillStyle = o.shut; d.fillRect(X + C * 0.2, Y + C * 0.25, C * 0.14, C * 0.5); d.fillRect(X + C * 0.66, Y + C * 0.25, C * 0.14, C * 0.5); }
      }
    }
  } else {   // punched: residential windows with curtains, AC units and balcony rails
    d.fillStyle = o.base; d.fillRect(0, 0, W, H);
    for (let i = 0; i < cols * 2 * (o.grime || 0); i++) { d.fillStyle = `rgba(40,34,28,${0.04 + r() * 0.08})`; d.fillRect(r() * W, r() * H * 0.4, 1 + r() * 2, H * (0.2 + r() * 0.6)); }
    for (let y = 0; y < top; y++) for (let x = 0; x < cols; x++) {
      if (o.stripe && x % o.stripe === 0) { d.fillStyle = o.accent; d.fillRect(x * C, y * C, C, C); continue; }
      const ww = o.wide ? 6 : 4, wx = x * C + (C - ww) / 2;
      win(wx, y * C + 2, ww, 4, CURT[(r() * CURT.length) | 0]);
      if (o.shut) { d.fillStyle = o.shut; d.fillRect(wx - 1, y * C + 2, 1, 4); d.fillRect(wx + ww, y * C + 2, 1, 4); }
      if (o.bal) { d.fillStyle = o.rail || '#f2f2ee'; d.fillRect(x * C, y * C + 6, C, 1); d.fillStyle = shade(o.base, 0.7); d.fillRect(x * C, y * C + 7, C, 1); }
      if (o.ac && r() < o.ac) { d.fillStyle = '#e4e2da'; d.fillRect(wx + ww - 2, y * C + 6, 3, 2); }
      if (o.laundry && r() < o.laundry) { d.fillStyle = pickr(r, ['#e04a4a', '#3d7bd9', '#e8c547', '#f2f2f2', '#7ac47a']); d.fillRect(wx, y * C + 5, ww, 1); }
    }
  }
  if (pod) {   // shopfronts, lit at night, with signboards above
    const pt = top * C;
    d.fillStyle = o.podCol || '#4b4f57'; d.fillRect(0, pt, W, H - pt);
    for (let y = top; y < rows; y++) for (let x = 0; x < cols; x += 2) {
      win(x * C + 1, y * C + 3, C * 2 - 2, C - 3, pickr(r, ['#ffd98a', '#bfe4ff', '#ffe9c4', '#f6f2e8']));
      const sc = pickr(r, NEON); d.fillStyle = sc; d.fillRect(x * C + 1, y * C + 1, C * 2 - 2, 2); m.fillStyle = sc; m.fillRect(x * C + 1, y * C + 1, C * 2 - 2, 2);
    }
  }
  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  return { day: tex(day), mask: tex(mask) };
}
const dayMat = (t, o = {}) => new THREE.MeshStandardMaterial({ map: t, roughness: o.r ?? 0.75, metalness: o.m ?? 0 });
const maskMat = t => new THREE.MeshBasicMaterial({ map: t });

// a box with facades on all four sides (the two we see differ from the two we don't only by width)
function fbox(g, w, h, d, x, y, z, style, o, r, roof = '#8d8b86') {
  const fx = facade(style, d, h, o, r), fz = facade(style, w, h, o, r), rm = std(roof), gl = style === 'glass' ? { r: 0.35, m: 0.25 } : {};
  const m = add(g, box(w, h, d), [dayMat(fx.day, gl), dayMat(fx.day, gl), rm, rm, dayMat(fz.day, gl), dayMat(fz.day, gl)], x, y + h / 2, z);
  m.userData.maskMat = [maskMat(fx.mask), maskMat(fx.mask), BLACK, BLACK, maskMat(fz.mask), maskMat(fz.mask)];
  return m;
}
// a prism (cylinder with n sides) wrapped in one facade; rt/rb are corner radii
function fprism(g, rt, rb, h, n, x, y, z, style, o, r, roof = '#8d8b86', rot) {
  const per = n * 2 * Math.max(rt, rb) * Math.sin(Math.PI / n), f = facade(style, per, h, o, r), rm = std(roof), gl = style === 'glass' ? { r: 0.35, m: 0.25 } : {};
  const m = add(g, new THREE.CylinderGeometry(rt, rb, h, n), [dayMat(f.day, gl), rm, rm], x, y + h / 2, z);
  m.rotation.y = rot ?? (n === 4 ? Math.PI / 4 : n === 8 ? Math.PI / 8 : 0);
  m.userData.maskMat = [maskMat(f.mask), BLACK, BLACK];
  return m;
}

// ---------------------------------------------------------------- details
const TREEC = ['#4f8f45', '#5a9a4c', '#457f3c'];
const tree = (g, x, z, s = 1, y = 0, r) => { add(g, new THREE.CylinderGeometry(0.008 * s, 0.01 * s, 0.07 * s, 5), std('#6b5240'), x, y + 0.035 * s, z); add(g, new THREE.SphereGeometry(0.06 * s, 8, 6), std(r ? pickr(r, TREEC) : TREEC[Math.abs(Math.round(x * 131 + z * 71 + y * 37)) % 3]), x, y + 0.1 * s, z); };
const cypress = (g, x, z, h = 0.22, y = 0) => add(g, new THREE.ConeGeometry(0.03, h, 6), std('#3f6b3a'), x, y + h / 2, z);
function palm(g, x, z, h = 0.24, y = 0) {
  rod(g, [x, y, z], [x + 0.02, y + h, z], 0.007, std('#8a6e52'));
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; rod(g, [x + 0.02, y + h, z], [x + 0.02 + Math.cos(a) * 0.07, y + h - 0.03, z + Math.sin(a) * 0.07], 0.008, std('#4f9a4a')); }
}
function frustumGeo(w, d, tw, td, h) {   // a rectangle w x d rising to a rectangle tw x td
  const a = [[-w / 2, 0, -d / 2], [w / 2, 0, -d / 2], [w / 2, 0, d / 2], [-w / 2, 0, d / 2]], b = [[-tw / 2, h, -td / 2], [tw / 2, h, -td / 2], [tw / 2, h, td / 2], [-tw / 2, h, td / 2]], v = [];
  const quad = (p, q, s, t) => v.push(...p, ...q, ...s, ...p, ...s, ...t);
  for (let k = 0; k < 4; k++) quad(a[k], b[k], b[(k + 1) % 4], a[(k + 1) % 4]);
  quad(b[0], b[3], b[2], b[1]); quad(a[0], a[1], a[2], a[3]);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.computeVertexNormals(); return geo;
}
function hipRoof(g, w, d, h, x, y, z, col) { return add(g, frustumGeo(w, d, Math.max(w - d, 0) + 0.002, Math.max(d - w, 0) + 0.002, h), std(col, { r: 0.9 }), x, y, z); }
function mansard(g, w, d, h, x, y, z, col) {   // a sloped roof cut flat on top
  const i = 0.2 * Math.min(w, d); return add(g, frustumGeo(w, d, w - i, d - i, h), std(col, { r: 0.6 }), x, y, z);
}
function rooftop(g, w, d, y, r, n = 6) {   // water tanks, AC units, huts, antennas
  const hut = std('#a39d92'), tank = std(pickr(r, ['#5c7f9a', '#8a8f96', '#b9b3a6'])), acM = std('#d6d4cc'), ant = std('#5a5f66');
  if (r() < 0.8) add(g, box(w * 0.3, 0.07, d * 0.28), hut, (r() - 0.5) * w * 0.4, y + 0.035, (r() - 0.5) * d * 0.4);
  for (let k = 0; k < n; k++) {
    const x = (r() - 0.5) * w * 0.75, z = (r() - 0.5) * d * 0.75, t = r();
    if (t < 0.35) add(g, new THREE.CylinderGeometry(0.035, 0.035, 0.07, 10), tank, x, y + 0.035, z);
    else if (t < 0.8) add(g, box(0.05, 0.03, 0.04), acM, x, y + 0.015, z);
    else rod(g, [x, y, z], [x, y + 0.08 + r() * 0.12, z], 0.004, ant);
  }
}
function crown(g, kind, s, y, r, col) {   // the top of a tower: s = half width
  const steel = std('#c9ced6', { m: 0.6, r: 0.35 });
  if (kind === 'spire') { rod(g, [0, y, 0], [0, y + 0.5 + r() * 0.5, 0], 0.012, steel); light(g, 0, y + 0.7 + r() * 0.3, 0); }
  else if (kind === 'mast') { add(g, box(s * 0.9, 0.12, s * 0.9), std('#9aa0a8'), 0, y + 0.06, 0); rod(g, [0, y + 0.12, 0], [0, y + 0.5, 0], 0.008, steel); light(g, 0, y + 0.5, 0); }
  else if (kind === 'lantern') {   // glass box lit from inside
    add(g, box(s * 1.2, 0.2, s * 1.2), std(col, { e: 1, ei: 0.35 }), 0, y + 0.1, 0, col);
    add(g, box(s * 1.3, 0.02, s * 1.3), steel, 0, y + 0.21, 0); light(g, 0, y + 0.24, 0);
  } else if (kind === 'pyramid') {
    const p = add(g, new THREE.ConeGeometry(s * 0.95, s * 1.6, 4), std(col, { e: 1, ei: 0.3, m: 0.3, r: 0.3 }), 0, y + s * 0.8, 0, col); p.rotation.y = Math.PI / 4; light(g, 0, y + s * 1.7, 0);
  } else if (kind === 'ring') {
    const t = add(g, new THREE.TorusGeometry(s * 1.05, 0.014, 6, 32), std(col, { e: 1, ei: 0.5 }), 0, y - 0.05, 0, col); t.rotation.x = Math.PI / 2;
    rod(g, [0, y, 0], [0, y + 0.3, 0], 0.01, steel); light(g, 0, y + 0.3, 0);
  } else if (kind === 'heli') {
    add(g, new THREE.CylinderGeometry(s * 0.9, s * 0.9, 0.02, 24), std('#3d434c'), 0, y + 0.01, 0);
    const h = add(g, new THREE.TorusGeometry(s * 0.55, 0.01, 4, 24), std('#f2f2ee'), 0, y + 0.025, 0); h.rotation.x = Math.PI / 2;
    add(g, box(0.03, 0.005, s * 0.6), std('#f2f2ee'), -s * 0.18, y + 0.025, 0); add(g, box(0.03, 0.005, s * 0.6), std('#f2f2ee'), s * 0.18, y + 0.025, 0); add(g, box(s * 0.36, 0.005, 0.03), std('#f2f2ee'), 0, y + 0.025, 0);
    light(g, s * 0.8, y + 0.03, 0);
  } else if (kind === 'fins') {
    for (let k = -2; k <= 2; k++) add(g, box(0.012, 0.25 + (2 - Math.abs(k)) * 0.08, s * 1.6), steel, k * s * 0.38, y + 0.15, 0);
    light(g, 0, y + 0.45, 0);
  } else if (kind === 'dome') {
    const mc = pickr(r, ['#7aa39a', '#b8914a', '#c9ced6', col]), lt = mc === col;
    add(g, new THREE.CylinderGeometry(s * 0.95, s * 0.95, 0.05, 20), std('#e8e4da'), 0, y + 0.025, 0);
    add(g, new THREE.SphereGeometry(s * 0.9, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), std(mc, lt ? { e: 1, ei: 0.3 } : { m: 0.4, r: 0.35 }), 0, y + 0.05, 0, lt ? col : undefined);
    rod(g, [0, y + 0.05 + s * 0.9, 0], [0, y + 0.2 + s * 0.9, 0], 0.007, steel); light(g, 0, y + 0.2 + s * 0.9, 0);
  } else if (kind === 'tiara') {   // a ring of lit blades, tallest at the back
    const n = 14, lm = std(col, { e: 1, ei: 0.4 });
    for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, h = 0.1 + 0.3 * (0.5 - 0.5 * Math.cos(a - Math.PI / 4)) ** 1.5; rod(g, [Math.cos(a) * s * 0.95, y, Math.sin(a) * s * 0.95], [Math.cos(a) * s * 1.05, y + h, Math.sin(a) * s * 1.05], 0.009, lm, col); }
    light(g, -s * 0.7, y + 0.4, -s * 0.7);
  } else if (kind === 'slant') {   // a glass wedge, sloping toward the viewer
    extr(g, [[-s, 0], [s, 0], [-s, s * 1.05]], s * 2, std(col, { e: 1, ei: 0.3, m: 0.3, r: 0.3 }), std(col, { e: 1, ei: 0.3, m: 0.3, r: 0.3 }), 0, y, 0, false, col); light(g, -s, y + s * 1.05, 0);
  } else if (kind === 'garden') {
    hedge(g, 0, s - 0.02, s * 2, 0.03, 0.03, y); hedge(g, s - 0.02, 0, 0.03, s * 2, 0.03, y);
    tree(g, -s * 0.4, -s * 0.3, 0.9, y, r); tree(g, s * 0.3, -s * 0.4, 0.7, y, r); tree(g, -s * 0.3, s * 0.4, 0.7, y, r); umbrella(g, s * 0.4, s * 0.3, pickr(r, UMB), y);
    add(g, box(s * 0.7, 0.008, s * 0.5), std('#c9b28a'), s * 0.1, y + 0.08, s * 0.1); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rod(g, [s * 0.1 + a * s * 0.3, y, s * 0.1 + b * s * 0.2], [s * 0.1 + a * s * 0.3, y + 0.08, s * 0.1 + b * s * 0.2], 0.004, std('#f2f2ee'));
  } else if (kind === 'dmast') {
    add(g, box(s * 1.2, 0.1, s * 0.8), std('#9aa0a8'), 0, y + 0.05, 0);
    rod(g, [-s * 0.35, y + 0.1, 0], [-s * 0.35, y + 0.62, 0], 0.008, steel); rod(g, [s * 0.35, y + 0.1, 0], [s * 0.35, y + 0.42, 0], 0.008, steel); light(g, -s * 0.35, y + 0.62, 0); light(g, s * 0.35, y + 0.42, 0);
  } else if (kind === 'halo') {   // a neon ring floating over the roof
    const t = add(g, new THREE.TorusGeometry(s * 1.15, 0.016, 6, 32), std(col, { e: 1, ei: 0.6 }), 0, y + 0.14, 0, col); t.rotation.x = Math.PI / 2;
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; rod(g, [Math.cos(a) * s * 0.8, y, Math.sin(a) * s * 0.8], [Math.cos(a) * s * 1.15, y + 0.14, Math.sin(a) * s * 1.15], 0.005, steel); }
    add(g, box(s * 0.8, 0.06, s * 0.8), std('#9aa0a8'), 0, y + 0.03, 0); light(g, 0, y + 0.1, 0);
  } else rooftop(g, s * 2, s * 2, y, r, 5);
}
function blades(g, w, d, y0, n, r) {   // vertical neon signs over the street, on the two faces we see
  for (let k = 0; k < n; k++) {
    const col = pickr(r, NEON), onX = k % 2 === 0, t = (r() - 0.5) * (onX ? d : w) * 0.8, sh = 0.12 + r() * 0.2, y = y0 + sh / 2 + r() * 0.15;
    add(g, box(onX ? 0.09 : 0.014, sh, onX ? 0.014 : 0.09), std(col, { e: 1, ei: 0.55 }), onX ? w / 2 + 0.05 : t, y, onX ? t : d / 2 + 0.05, col);
  }
}
function billboard(g, x, y, z, w, h, col, faceX) {
  add(g, box(faceX ? 0.015 : w, h, faceX ? w : 0.015), std(col, { e: 1, ei: 0.45 }), x, y + h / 2, z, col);
  rod(g, [x - (faceX ? 0.02 : w * 0.3), y - 0.05, z - (faceX ? w * 0.3 : 0.02)], [x - (faceX ? 0.02 : w * 0.3), y, z - (faceX ? w * 0.3 : 0.02)], 0.005, std('#5a5f66'));
}
function awning(g, x, z, w, y, col, faceX) { const a = add(g, box(faceX ? 0.06 : w, 0.012, faceX ? w : 0.06), std(col), x, y, z); a.rotation[faceX ? 'z' : 'x'] = faceX ? -0.35 : 0.35; }
function balconies(g, w, d, y0, y1, fh, col, cx = 0, cz = 0) {   // slab lines on the two faces we see
  const m = std(col);
  for (let y = y0 + fh; y < y1 - 0.02; y += fh) {
    add(g, box(w * 0.9, 0.008, 0.035), m, cx, y, cz + d / 2 + 0.017);
    add(g, box(0.035, 0.008, d * 0.9), m, cx + w / 2 + 0.017, y, cz);
  }
}
function pool(g, x, z, w, d) { add(g, box(w + 0.04, 0.012, d + 0.04), std('#e9e4d8'), x, 0.006, z); add(g, box(w, 0.014, d), std('#4fb6d8', { r: 0.2 }), x, 0.008, z); }
function umbrella(g, x, z, col, y = 0) { rod(g, [x, y, z], [x, y + 0.07, z], 0.003, std('#ddd')); add(g, new THREE.ConeGeometry(0.04, 0.02, 8), std(col), x, y + 0.075, z); }

// an extruded profile (pts in [across, up]) running len along Z, or along X when alongX; caps and sides take their own colour
function extr(g, pts, len, cap, side, x, y, z, alongX, glow) {
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), { depth: len, bevelEnabled: false, curveSegments: 10 }); geo.translate(0, 0, -len / 2);
  const mt = (c, o) => typeof c === 'string' ? std(c, o) : c, m = add(g, geo, [mt(cap), mt(side, { r: 0.9 })], x, y, z, glow); if (alongX) m.rotation.y = Math.PI / 2; return m;
}
// pitched roof: w across the ridge, d along it (ridge along Z unless alongX); the gable ends take the wall colour
const gable = (g, w, d, h, x, y, z, roof, wall, alongX, ov = 0.02) => extr(g, [[-w / 2 - ov, 0], [w / 2 + ov, 0], [0, h * (1 + 2 * ov / w)]], d + ov * 2, wall || roof, roof, x, y, z, alongX);
function vault(g, w, len, h, x, y, z, roof, wall, alongX, glow) {   // barrel roof
  const pts = []; for (let k = 0; k <= 12; k++) { const a = Math.PI * k / 12; pts.push([Math.cos(a) * w / 2, Math.sin(a) * h]); }
  return extr(g, pts, len, wall || roof, roof, x, y, z, alongX, glow);
}
const hedge = (g, x, z, w, d, h = 0.035, y = 0, col = '#5f9a4f') => add(g, box(w, h, d), std(col, { r: 1 }), x, y + h / 2, z);
function flowers(g, r, x, z, w, d, n = 6, y = 0) { for (let k = 0; k < n; k++) add(g, new THREE.SphereGeometry(0.011, 5, 4), std(pickr(r, ['#e86a8a', '#f2d04a', '#f2f2ee', '#c46bff', '#ff7b2e'])), x + (r() - 0.5) * w, y + 0.01, z + (r() - 0.5) * d); }
const door = (g, x, z, col, faceX, h = 0.075, w = 0.04, y = 0) => add(g, box(faceX ? 0.006 : w, h, faceX ? w : 0.006), std(col), x, y + h / 2, z);
function pine(g, x, z, h = 0.26, y = 0) { add(g, new THREE.CylinderGeometry(0.008, 0.01, h * 0.3, 5), std('#6b5240'), x, y + h * 0.15, z); add(g, new THREE.ConeGeometry(0.055, h * 0.55, 7), std('#3a6b40'), x, y + h * 0.45, z); add(g, new THREE.ConeGeometry(0.04, h * 0.45, 7), std('#44784a'), x, y + h * 0.78, z); }
function car(g, x, z, col, alongX, y = 0) { add(g, box(alongX ? 0.085 : 0.042, 0.02, alongX ? 0.042 : 0.085), std(col, { r: 0.4 }), x, y + 0.016, z); add(g, box(alongX ? 0.045 : 0.036, 0.016, alongX ? 0.036 : 0.045), std('#2d3138', { r: 0.3 }), x, y + 0.033, z); }
function fireEscape(g, cx, cz, y0, y1, fh, w, faceX) {   // landings and zig-zag stairs on a face
  const m = std('#33373d'); let k = 0;
  for (let y = y0; y < y1 - 0.02; y += fh, k++) {
    add(g, box(faceX ? 0.04 : w, 0.006, faceX ? w : 0.04), m, cx + (faceX ? 0.02 : 0), y, cz + (faceX ? 0 : 0.02));
    add(g, box(faceX ? 0.004 : w, 0.004, faceX ? w : 0.004), m, cx + (faceX ? 0.04 : 0), y + 0.03, cz + (faceX ? 0 : 0.04));
    if (y + fh < y1 - 0.02) { const s = (k % 2 ? 1 : -1) * w * 0.4; rod(g, faceX ? [cx + 0.03, y, cz - s] : [cx - s, y, cz + 0.03], faceX ? [cx + 0.03, y + fh, cz + s] : [cx + s, y + fh, cz + 0.03], 0.004, m); }
  }
}
function waterTower(g, x, y, z, s = 1) {   // timber tank on legs
  const leg = std('#4a4038'); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rod(g, [x + a * 0.025 * s, y, z + b * 0.025 * s], [x + a * 0.02 * s, y + 0.06 * s, z + b * 0.02 * s], 0.004, leg);
  add(g, new THREE.CylinderGeometry(0.04 * s, 0.04 * s, 0.07 * s, 10), std('#8a6a4a'), x, y + 0.095 * s, z); add(g, new THREE.ConeGeometry(0.046 * s, 0.035 * s, 10), std('#5a4a42'), x, y + 0.147 * s, z);
}
const at = (g, x, z, y = 0) => { const s = new THREE.Group(); s.position.set(x, y, z); g.add(s); return s; };   // a sub-group, for helpers that build around the origin

// ---------------------------------------------------------------- kinds
const K = {};

// R1: Mediterranean villa, terracotta or roof terrace, pool, cypresses
K.villa = (g, r) => {
  const base = pickr(r, ['#f4efe4', '#f3e2c0', '#efd6b8', '#f2d0c4', '#f6f1e8', '#e8d4a8']), fh = 0.13, shut = pickr(r, SHUT);
  const w = 0.36 + r() * 0.12, d = 0.3 + r() * 0.1, h = fh * (1 + (r() < 0.7));
  fbox(g, w, h, d, -0.12, 0, -0.1, 'punched', { base, shut, fh, cpu: 9, wide: true }, r);
  if (r() < 0.65) hipRoof(g, w + 0.05, d + 0.05, 0.1, -0.12, h, -0.1, pickr(r, ['#c8643c', '#b85a3a', '#d07a4a']));
  else { add(g, box(w, 0.025, d), std('#f2f2ee'), -0.12, h + 0.012, -0.1); add(g, box(w * 0.4, 0.008, d * 0.5), std('#c9b28a'), -0.12 + w * 0.2, h + 0.06, -0.1); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rod(g, [-0.12 + w * 0.2 + a * w * 0.18, h, -0.1 + b * d * 0.22], [-0.12 + w * 0.2 + a * w * 0.18, h + 0.06, -0.1 + b * d * 0.22], 0.004, std('#f2f2ee')); }
  const ww = 0.18 + r() * 0.08;   // low wing
  fbox(g, ww, fh, 0.2, -0.12 + w / 2 + ww / 2 - 0.02, 0, 0.12, 'punched', { base, shut, fh, cpu: 9, wide: true }, r);
  if (r() < 0.5) hipRoof(g, ww + 0.04, 0.24, 0.07, -0.12 + w / 2 + ww / 2 - 0.02, fh, 0.12, '#c8643c');
  pool(g, 0.25, -0.26, 0.16, 0.12 + r() * 0.06);
  umbrella(g, 0.36, -0.08, pickr(r, ['#e04a4a', '#3d7bd9', '#f2f2ee']));
  for (let k = 0; k < 2 + (r() * 3 | 0); k++) cypress(g, -0.42 + k * 0.08, 0.4, 0.18 + r() * 0.1);
  if (r() < 0.6) palm(g, 0.38, 0.36); else tree(g, 0.36, 0.36, 1.2);
};
// R2: Monaco belle-epoque block with a mansard roof, shops at street level
K.belle = (g, r, o) => {
  const base = pickr(r, RIVIERA), fh = 0.11, floors = (o.floors || 5) + (r() * 2 | 0), h = floors * fh, w = 0.84, d = 0.78;
  fbox(g, w, h, d, 0, 0, 0, 'belle', { base, shut: pickr(r, SHUT), bal: true, pod: 1, fh, cpu: 11, podCol: '#5a4a3e' }, r);
  mansard(g, w, d, 0.14, 0, h, 0, pickr(r, ['#5d6470', '#6a6f78', '#4f5865']));
  for (let k = 0; k < 4; k++) add(g, box(0.05, 0.06, 0.04), std(base), -0.3 + k * 0.2, h + 0.06, d * 0.42);
  for (let k = 0; k < 3; k++) awning(g, -0.28 + k * 0.28, d / 2 + 0.03, 0.2, 0.08, pickr(r, ['#c0392b', '#2e6da4', '#2f7d5b', '#d4a017']), false);
  if (r() < 0.45) {   // corner rotunda with a dome
    const rr = 0.13; fprism(g, rr, rr, h + 0.08, 16, w / 2 - rr * 0.6, 0, d / 2 - rr * 0.6, 'belle', { base, shut: '#5b8f8a', fh, cpu: 11 }, r);
    const dm = add(g, new THREE.SphereGeometry(rr, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(pickr(r, ['#5d6470', '#7aa39a', '#b8914a']), { m: 0.3, r: 0.4 }), w / 2 - rr * 0.6, h + 0.08, d / 2 - rr * 0.6);
    rod(g, [w / 2 - rr * 0.6, h + 0.08 + rr, d / 2 - rr * 0.6], [w / 2 - rr * 0.6, h + 0.2 + rr, d / 2 - rr * 0.6], 0.006, std('#b8914a'));
  }
  for (let k = 0; k < 3; k++) add(g, box(0.04, 0.08, 0.04), std('#b8a898'), -0.3 + r() * 0.6, h + 0.12, -0.3 + r() * 0.3);
};
// R2/C1: Hong Kong tong lau shophouses with balconies, laundry and neon blades
K.tong = (g, r, o) => {
  const n = 2 + (r() < 0.4), w = 0.86 / n, d = 0.7, fh = 0.1;
  for (let k = 0; k < n; k++) {
    const floors = (o.floors || 5) + (r() * 3 | 0), h = floors * fh, x = -0.43 + w * (k + 0.5);
    fbox(g, w - 0.01, h, d, x, 0, 0, 'punched', { base: pickr(r, HKWALL.concat(PASTEL)), bal: true, ac: 0.35, laundry: 0.25, pod: 1, fh, cpu: 13, grime: 1, rail: '#cfd3d6' }, r);
    rooftop(g, w * 0.8, d * 0.8, h, r, 3);
    if (r() < 0.5) add(g, box(w * 0.7, 0.06, d * 0.4), std('#9a9286'), x, h + 0.03, -0.1);
  }
  blades(g, 0.86, d, 0.12, 3 + (r() * 3 | 0), r);
};
// R2: small riviera apartment house with shutters and terraces
K.riviera = (g, r, o) => {
  const base = pickr(r, RIVIERA.concat(PASTEL)), fh = 0.11, floors = (o.floors || 4) + (r() * 2 | 0), h = floors * fh, w = 0.7, d = 0.62;
  fbox(g, w, h, d, -0.05, 0, -0.06, 'punched', { base, shut: pickr(r, SHUT), fh, cpu: 10, wide: true }, r);
  balconies(g, w, d, 0, h, fh, '#f4f2ec', -0.05, -0.06);
  add(g, box(w, 0.03, d), std('#f2f2ee'), -0.05, h + 0.015, -0.06);
  for (let k = 0; k < 3; k++) umbrella(g, -0.3 + k * 0.2, -0.06 + (k % 2 ? 0.12 : -0.08), pickr(r, ['#e04a4a', '#f2f2ee', '#3d7bd9', '#e8c547']), h + 0.03);
  tree(g, 0.38, 0.38, 1.1); cypress(g, -0.42, 0.4, 0.2);
};
// R3: 1970s Monaco terraces stepping back, planters on every tier
K.terraces = (g, r, o) => {
  const base = pickr(r, ['#f4f1ea', '#efe6d4', '#f2e6d8', '#e9e4da']), fh = 0.1, tiers = o.tiers || 4, per = 2 + (r() < 0.5);
  let y = 0, d = 0.86;
  for (let t = 0; t < tiers; t++) {
    const h = per * fh, z = -(0.86 - d) / 2;
    fbox(g, 0.86, h, d, 0, y, z, 'ribbon', { base, glass: '#5a6a7a', fh }, r);
    add(g, box(0.86, 0.035, 0.04), std('#5f9a4f'), 0, y + h + 0.017, z + d / 2 - 0.02);   // planter hedge
    if (t && r() < 0.7) umbrella(g, -0.3 + r() * 0.6, z + d / 2 - 0.1, pickr(r, ['#e04a4a', '#f2f2ee', '#3d7bd9']), y + h);
    y += h; d -= 0.14;
  }
  rooftop(g, 0.8, d, y, r, 3);
};
// R3/R4: Hong Kong public housing on a cross (or trident) plan
K.cross = (g, r, o) => {
  const H = o.h + r() * (o.hv || 0.4), base = pickr(r, PASTEL), accent = pickr(r, ['#e06a6a', '#5a8fd9', '#e0a030', '#3aa58a', '#b05ad9']);
  const opt = { base, bal: false, ac: 0.4, laundry: 0.3, stripe: 5, accent, fh: 0.085, cpu: 13, grime: 0.6 };
  if (o.tri) {
    for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3 + Math.PI / 4, m = fbox(g, 0.46, H, 0.2, Math.cos(a) * 0.2, 0, -Math.sin(a) * 0.2, 'punched', opt, r); m.rotation.y = a; }
    fbox(g, 0.22, H + 0.06, 0.22, 0, 0, 0, 'punched', { ...opt, stripe: 0 }, r);
  } else {
    fbox(g, 0.86, H, 0.22, 0, 0, 0, 'punched', opt, r); fbox(g, 0.22, H, 0.86, 0, 0, 0, 'punched', opt, r);
    fbox(g, 0.26, H + 0.08, 0.26, 0, 0, 0, 'punched', { ...opt, stripe: 0 }, r);
  }
  add(g, box(0.2, 0.06, 0.2), std(accent), 0, H + 0.11, 0);   // water tank with the estate colour
  rooftop(g, 0.5, 0.5, H, r, 4);
};
// R4/R5: Hong Kong pencil tower(s) on a shopping podium
K.podTower = (g, r, o) => {
  const pod = 0.16 + r() * 0.1, twin = o.twin, H = o.h + r() * (o.hv || 0.6), base = pickr(r, o.glassy ? HKWALL : PASTEL.concat(HKWALL));
  fbox(g, 0.94, pod, 0.94, 0, 0, 0, 'ribbon', { base: '#4b4f57', glass: '#ffe2b0', pod: 2, fh: pod / 2.2 }, r, '#9aa49a');
  blades(g, 0.94, 0.94, 0.02, 4, r);
  if (r() < 0.6) billboard(g, 0.47, pod, -0.1, 0.4, 0.14, pickr(r, NEON), true);
  const s = twin ? 0.34 : 0.5 + r() * 0.1, spots = twin ? [[-0.2, -0.2], [0.22, 0.22]] : [[0, 0]];
  const cr = pickr(r, ['roof', 'mast', 'lantern', 'heli', 'fins']);
  spots.forEach(([x, z], k) => {
    const h = H * (k ? 0.88 : 1);
    if (o.glassy) fbox(g, s, h, s, x, pod, z, 'glass', { glass: pickr(r, GLASS), frame: pickr(r, FRAME), band: 12, fh: 0.09, cpu: 12 }, r);
    else { fbox(g, s, h, s, x, pod, z, 'punched', { base, bal: r() < 0.6, ac: 0.3, fh: 0.085, cpu: 13, wide: r() < 0.5 }, r); }
    if (o.garden) {   // sky gardens: a recessed floor with trees every third of the way up
      for (const f of [0.38, 0.7]) { const y = pod + h * f; add(g, box(s + 0.01, 0.07, s + 0.01), std('#3e4a4f'), x, y, z); for (let q = 0; q < 3; q++) tree(g, x + s / 2 - 0.02, z - s / 3 + q * s / 3, 0.7, y - 0.035); }
    }
    const sub = new THREE.Group(); sub.position.set(x, 0, z); crown(sub, cr, s / 2, pod + h, r, pickr(r, ['#ffe9a8', '#bfe4ff', '#ffd0e0'])); g.add(sub);
  });
  if (twin && r() < 0.6) fbox(g, 0.42, 0.08, 0.12, 0, pod + H * 0.6, 0, 'glass', { glass: '#8fb4c9', frame: '#e8e8e4', fh: 0.08 }, r).rotation.y = -Math.PI / 4;
};
// C1: shop row with awnings and signs, or a street market under tarps
K.shops = (g, r, o) => {
  if (o.market) {   // market
    const tarps = ['#e04a4a', '#3d7bd9', '#e8c547', '#3aa58a', '#f2f2ee', '#ff7b2e'];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      const x = -0.33 + i * 0.22, z = -0.3 + j * 0.3; add(g, box(0.16, 0.05, 0.12), std('#b9a888'), x, 0.025, z);
      add(g, box(0.19, 0.01, 0.16), std(pickr(r, tarps)), x, 0.1, z); for (const [a, b] of [[-1, -1], [1, 1]]) rod(g, [x + a * 0.08, 0, z + b * 0.06], [x + a * 0.08, 0.1, z + b * 0.06], 0.003, std('#888'));
      if (r() < 0.4) add(g, box(0.02, 0.06, 0.02), std(pickr(r, NEON), { e: 1 }), x, 0.14, z, pickr(r, NEON));
    }
    return;
  }
  const n = 2 + (r() * 2 | 0), w = 0.84 / n;
  for (let k = 0; k < n; k++) {
    const h = 0.12 + r() * 0.12, x = -0.42 + w * (k + 0.5);
    fbox(g, w - 0.02, h, 0.5, x, 0, -0.18, 'ribbon', { base: pickr(r, RIVIERA.concat(PASTEL)), glass: '#e9dcc0', pod: 1, fh: h / (h > 0.18 ? 2 : 1) }, r);
    awning(g, x, 0.1, w - 0.06, 0.09, pickr(r, ['#c0392b', '#2e6da4', '#2f7d5b', '#d4a017', '#e06a8a']), false);
    billboard(g, x, h, -0.18, w * 0.7, 0.07, pickr(r, NEON), false);
  }
  for (let k = 0; k < 3; k++) umbrella(g, -0.3 + k * 0.3, 0.34, pickr(r, ['#e04a4a', '#f2f2ee', '#3d7bd9']));
};
// C2: department store with a giant screen, or a grand hotel with a dome
K.mall = (g, r) => {
  if (r() < 0.4) {
    const base = pickr(r, ['#f4efe4', '#f3e2c0', '#efe6d4']), h = 0.8 + r() * 0.2;
    fbox(g, 0.9, h, 0.86, 0, 0, 0, 'belle', { base, shut: '#5b8f8a', bal: true, pod: 1, fh: 0.11, cpu: 11, podCol: '#6a5a4a' }, r);
    mansard(g, 0.9, 0.86, 0.12, 0, h, 0, '#5d6470');
    add(g, new THREE.SphereGeometry(0.17, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), std(pickr(r, ['#7aa39a', '#b8914a', '#5d6470']), { m: 0.35, r: 0.4 }), 0, h + 0.1, 0);
    for (const x of [-0.3, 0.3]) { rod(g, [x, h + 0.12, 0.38], [x, h + 0.32, 0.38], 0.004, std('#ccc')); add(g, box(0.06, 0.04, 0.004), std(pickr(r, ['#d9473c', '#3d7bd9', '#f2f2ee'])), x + 0.03, h + 0.3, 0.38); }
    add(g, box(0.5, 0.03, 0.1), std('#c9a54a'), 0, 0.12, 0.47);   // canopy
    return;
  }
  const h = 0.5 + r() * 0.35, glass = pickr(r, GLASS);
  fbox(g, 0.92, h, 0.9, 0, 0, 0, r() < 0.5 ? 'ribbon' : 'glass', { base: pickr(r, ['#e8e4da', '#d6dbe2', '#c4ccd6']), glass, frame: '#e8e8e4', pod: 1, fh: 0.12, band: 0 }, r);
  const sc = pickr(r, NEON);
  add(g, box(0.012, h * 0.6, 0.5), std(sc, { e: 1, ei: 0.5 }), 0.467, h * 0.55, 0.1, sc);   // giant screen
  billboard(g, 0, h, 0, 0.5, 0.12, pickr(r, NEON), false);
  fprism(g, 0.14, 0.14, h + 0.06, 16, -0.32, 0, 0.32, 'glass', { glass: '#8fb4c9', frame: '#e8e8e4', fh: 0.08 }, r);
  rooftop(g, 0.6, 0.6, h, r, 5);
};
// C3–C5: glass and stone towers in many shapes
const towerOpt = (r, o) => ({ glass: pickr(r, GLASS), frame: pickr(r, FRAME), band: pickr(r, [0, 10, 14, 18]), fh: 0.09, cpu: 12, base: pickr(r, ['#e8e4da', '#d9d2c4', '#c8c3b8', '#e4e1da', '#b9b2a6']), ...o });
K.tower = (g, r, o) => {
  const H = o.h + r() * (o.hv || 0.6), sh = o.shape || pickr(r, ['box', 'setback', 'octa', 'taper', 'cyl', 'twist', 'deco', 'blade', 'twin', 'diagrid']);
  const op = towerOpt(r, {}), style = sh === 'deco' ? 'deco' : r() < 0.15 ? 'ribbon' : 'glass', cr = o.crown || pickr(r, ['spire', 'lantern', 'pyramid', 'ring', 'heli', 'mast', 'fins', 'roof']);
  const lit = pickr(r, ['#ffe9a8', '#bfe4ff', '#ffd0e0', '#c8ffd8', '#ffffff']);
  const pod = o.podium === false ? 0 : 0.1 + r() * 0.12;
  if (pod) { fbox(g, 0.94, pod, 0.94, 0, 0, 0, 'ribbon', { base: '#3d424b', glass: '#ffe2b0', pod: 1, fh: pod }, r, '#8a948a'); for (let k = 0; k < 4; k++) tree(g, -0.4 + k * 0.27, 0.42, 0.7, pod); }
  let top = pod + H, s = 0.34; const steel = std('#c9ced6', { m: 0.6, r: 0.35 });
  if (sh === 'box') { s = 0.3 + r() * 0.08; fbox(g, s * 2, H, s * 2 * (0.75 + r() * 0.25), 0, pod, 0, style, op, r); }
  else if (sh === 'setback' || sh === 'deco') {
    let y = pod, w = 0.74; const n = 3 + (r() < 0.5);
    for (let k = 0; k < n; k++) { const h = H * [0.42, 0.28, 0.18, 0.12][k] * (n === 3 ? 1.1 : 1); fbox(g, w, h, w, 0, y, 0, style, op, r); y += h; w *= 0.78; }
    top = y; s = w / 2 / 0.78;
  } else if (sh === 'octa') { s = 0.36; fprism(g, s, s, H, 8, 0, pod, 0, style, op, r); }
  else if (sh === 'taper') { s = 0.3; fprism(g, 0.22 * Math.SQRT2, 0.42 * Math.SQRT2, H, 4, 0, pod, 0, 'glass', op, r); s = 0.22; }
  else if (sh === 'cyl') {
    s = 0.33; fprism(g, s, s, H, 28, 0, pod, 0, 'glass', op, r);
    const fin = std('#e8ecef', { m: 0.3 }); for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; add(g, box(0.012, H, 0.04), fin, Math.cos(a) * (s + 0.01), pod + H / 2, Math.sin(a) * (s + 0.01)).rotation.y = -a; }
  } else if (sh === 'twist') {
    const n = 18, h = H / n, w = 0.56;
    for (let k = 0; k < n; k++) { const m = fbox(g, w, h, w, 0, pod + k * h, 0, 'glass', { ...op, band: 0 }, r); m.rotation.y = k / n * Math.PI / 2 * (r() < 0.02 ? 0 : 1); }
    s = 0.28;
  } else if (sh === 'blade') {
    fbox(g, 0.82, H, 0.3, 0, pod, -0.1, style, op, r);
    fbox(g, 0.5, H * 0.7, 0.24, 0.08, pod, 0.2, style, { ...op, glass: pickr(r, GLASS) }, r); s = 0.25;
  } else if (sh === 'twin') {
    for (const [x, z, f] of [[-0.2, -0.2, 1], [0.21, 0.21, 0.92]]) { fprism(g, 0.17, 0.2, H * f, 8, x, pod, z, 'glass', op, r); const c = new THREE.Group(); c.position.set(x, 0, z); crown(c, 'spire', 0.12, pod + H * f, r, lit); g.add(c); }
    const b = fbox(g, 0.5, 0.06, 0.08, 0, pod + H * 0.5, 0, 'glass', { ...op, band: 0 }, r); b.rotation.y = -Math.PI / 4;
    return;
  } else if (sh === 'diagrid') {
    s = 0.32; fbox(g, s * 2, H, s * 2, 0, pod, 0, 'glass', { ...op, band: 0 }, r);
    const steel = std('#e8ecef', { m: 0.4, r: 0.4 }), n = Math.max(3, Math.round(H / 0.45)), step = H / n;
    for (let k = 0; k < n; k++) { const y0 = pod + k * step, y1 = y0 + step, e = s + 0.006;
      rod(g, [e, y0, -s], [e, y1, s], 0.007, steel); rod(g, [e, y0, s], [e, y1, -s], 0.007, steel);
      rod(g, [-s, y0, e], [s, y1, e], 0.007, steel); rod(g, [s, y0, e], [-s, y1, e], 0.007, steel); }
  } else if (sh === 'chisel') {   // a box sliced by one sloping glass roof
    const w = 0.6, d = 0.52, hb = H * (0.74 + r() * 0.1), ht = H - hb, toZ = r() < 0.5, gm = () => std(op.glass, { m: 0.3, r: 0.3 });
    fbox(g, toZ ? d : w, hb, toZ ? w : d, 0, pod, 0, style, op, r);
    extr(g, toZ ? [[-w / 2, 0], [w / 2, 0], [w / 2, ht]] : [[-w / 2, 0], [w / 2, 0], [-w / 2, ht]], d, gm(), gm(), 0, pod + hb, 0, toZ, '#7f7f7f');
    const ax = toZ ? 0 : -w / 2, az = toZ ? -w / 2 : 0, wh = std('#e8ecef', { m: 0.3 });
    for (const sg of [-1, 1]) rod(g, toZ ? [sg * d / 2, pod + hb, w / 2] : [w / 2, pod + hb, sg * d / 2], toZ ? [sg * d / 2, pod + H, -w / 2] : [-w / 2, pod + H, sg * d / 2], 0.008, wh);
    rod(g, [ax, pod + H, az], [ax, pod + H + 0.3, az], 0.008, wh); light(g, ax, pod + H + 0.3, az); return;
  } else if (sh === 'tri') {   // triangular plan, the prow toward the viewer
    const tp = r() < 0.4 ? 0.36 : 0.5; fprism(g, tp, 0.5, H, 3, 0, pod, 0, r() < 0.5 ? 'fins' : 'glass', op, r, undefined, Math.PI / 4);
    rod(g, [0.354, pod, 0.354], [tp * 0.708, pod + H + 0.06, tp * 0.708], 0.01, std('#e8ecef', { m: 0.3 })); s = tp * 0.4;
  } else if (sh === 'hexa') {   // hexagonal shaft, sometimes with a narrower upper stage
    const two = r() < 0.5, h1 = two ? H * (0.55 + r() * 0.15) : H; fprism(g, 0.4, 0.4, h1, 6, 0, pod, 0, style, op, r); s = 0.3;
    if (two) { add(g, new THREE.CylinderGeometry(0.41, 0.41, 0.03, 6), std('#e8ecef'), 0, pod + h1, 0); fprism(g, 0.3, 0.3, H - h1, 6, 0, pod + h1, 0, style, op, r); s = 0.22; }
    else { const fin = std('#e8ecef', { m: 0.3 }); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; add(g, box(0.02, H + 0.05, 0.02), fin, Math.sin(a) * 0.4, pod + (H + 0.05) / 2, Math.cos(a) * 0.4); } }
  } else if (sh === 'stack') {   // shifted glass boxes
    const n = Math.max(3, Math.round(H / 0.75)), bh = H / n; let y = pod, ox = 0, oz = 0;
    for (let k = 0; k < n; k++) {
      const w = 0.5 + r() * 0.12, d = 0.5 + r() * 0.12; ox = (k % 2 ? 1 : -1) * (0.03 + r() * 0.06); oz = ((k >> 1) % 2 ? 1 : -1) * (0.03 + r() * 0.06);
      if (k) add(g, box(0.4, 0.035, 0.4), std('#30343a'), 0, y - 0.0175, 0);
      fbox(g, w, bh - 0.035, d, ox, y, oz, 'glass', { ...op, band: 0, glass: r() < 0.5 ? op.glass : pickr(r, GLASS) }, r); y += bh;
    }
    top = y - 0.035; s = 0.22; g = at(g, ox, oz);
  } else if (sh === 'tubes') {   // nine bundled tubes dropping away in steps
    const q = 0.21, P = pickr(r, [[[0.5, 0.72, 0.5], [0.72, 1, 0.86], [0.5, 0.86, 0.62]], [[0.8, 0.8, 0.5], [0.8, 1, 0.66], [0.5, 0.66, 0.4]], [[0.62, 0.86, 0.62], [0.86, 1, 0.74], [0.45, 0.74, 0.45]]]);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) fbox(g, q, H * P[i][j], q, (i - 1) * q, pod, (j - 1) * q, style === 'deco' ? 'glass' : style, op, r, '#6f747a');
    s = q / 2;
  } else if (sh === 'shard') {   // glass tapering to a point, a second splinter beside it
    fprism(g, 0.03, 0.4 * Math.SQRT2, H, 4, 0, pod, 0, 'glass', { ...op, band: 0 }, r);
    fprism(g, 0.02, 0.22 * Math.SQRT2, H * (0.5 + r() * 0.2), 4, 0.2, pod, -0.2, 'glass', { ...op, band: 0, glass: pickr(r, GLASS) }, r);
    rod(g, [0, pod + H, 0], [0, pod + H + 0.35, 0], 0.008, steel); light(g, 0, pod + H + 0.35, 0); return;
  } else if (sh === 'gate') {   // two legs and a bridging block: an arch you can see through
    const lw = 0.26 + r() * 0.04, d = 0.5, bh = Math.max(0.2, H * (0.2 + r() * 0.1)), gw = 0.9 - lw * 2;
    for (const sg of [-1, 1]) fbox(g, lw, H - bh, d, sg * (0.45 - lw / 2), pod, 0, style, op, r);
    fbox(g, 0.9, bh, d, 0, pod + H - bh, 0, style, op, r);
    if (H > 1.8) fbox(g, gw + 0.02, 0.08, d * 0.5, 0, pod + (H - bh) * 0.5, 0, 'glass', { ...op, band: 0 }, r);
    add(g, box(gw, 0.012, d), std(lit, { e: 1, ei: 0.4 }), 0, pod + H - bh - 0.006, 0, lit); s = 0.2;
  } else if (sh === 'pagoda') {   // flaring tiers divided by eaves
    const n = Math.max(3, Math.round(H / 0.42)), th = H / n, ec = pickr(r, ['#c9a54a', '#3f8f7a', '#b3262e', '#e8ecef']); let hw = 0.31;
    for (let k = 0; k < n; k++) { fprism(g, (hw + 0.035) * Math.SQRT2, hw * Math.SQRT2, th - 0.025, 4, 0, pod + k * th, 0, 'glass', { ...op, band: 0 }, r); add(g, box(hw * 2 + 0.13, 0.025, hw * 2 + 0.13), std(ec, { m: 0.3, r: 0.4 }), 0, pod + (k + 1) * th - 0.0125, 0, k === n - 1 ? lit : undefined); hw *= 0.95; }
    s = hw * 0.8;
  } else if (sh === 'needle') {   // deco shaft, quick setbacks, a long needle
    const w = 0.54, hs = H * 0.72; fbox(g, w, hs, w, 0, pod, 0, 'deco', op, r);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(g, box(0.05, hs + 0.04, 0.05), std(op.base), a * w / 2, pod + (hs + 0.04) / 2, b * w / 2);
    let y = pod + hs, ww = w * 0.8; for (let k = 0; k < 4; k++) { const hh = (H - hs) * [0.36, 0.28, 0.2, 0.16][k]; fbox(g, ww, hh, ww, 0, y, 0, 'deco', op, r); y += hh; ww *= 0.72; }
    const cn = add(g, new THREE.ConeGeometry(ww * 0.8, 0.22, 4), std(lit, { e: 1, ei: 0.35, m: 0.3, r: 0.3 }), 0, y + 0.11, 0, lit); cn.rotation.y = Math.PI / 4;
    rod(g, [0, y + 0.2, 0], [0, y + 0.75 + r() * 0.2, 0], 0.008, steel); light(g, 0, y + 0.8, 0); return;
  } else if (sh === 'ellipse') {   // elliptical plan, the broad side to the viewer
    const m = fprism(g, 0.43, 0.43, H, 28, 0, pod, 0, r() < 0.5 ? 'fins' : 'glass', { ...op, cpu: 9 }, r); m.scale.z = 0.56; m.rotation.y = Math.PI / 4;
    for (let y = pod + 0.6; y < top - 0.2; y += 0.6 + r() * 0.3) { const b = add(g, new THREE.CylinderGeometry(0.44, 0.44, 0.025, 28), std('#e8ecef'), 0, y, 0); b.scale.z = 0.56; b.rotation.y = Math.PI / 4; }
    s = 0.18;
  } else if (sh === 'braced') {   // tapering shaft inside giant cross braces
    const b = 0.36, t = 0.25, n = Math.max(2, Math.round(H / 0.62)), stp = H / n, bm = std(pickr(r, ['#e8ecef', '#2d3138', '#c9ced6']), { m: 0.4, r: 0.4 }), hw = y => b + (t - b) * (y - pod) / H + 0.008;
    fprism(g, t * Math.SQRT2, b * Math.SQRT2, H, 4, 0, pod, 0, 'glass', { ...op, band: 0 }, r);
    for (let k = 0; k < n; k++) { const y0 = pod + k * stp, y1 = y0 + stp, e0 = hw(y0), e1 = hw(y1);
      rod(g, [e0, y0, -e0], [e1, y1, e1], 0.011, bm); rod(g, [e0, y0, e0], [e1, y1, -e1], 0.011, bm); rod(g, [e1, y1, -e1], [e1, y1, e1], 0.011, bm);
      rod(g, [-e0, y0, e0], [e1, y1, e1], 0.011, bm); rod(g, [e0, y0, e0], [-e1, y1, e1], 0.011, bm); rod(g, [-e1, y1, e1], [e1, y1, e1], 0.011, bm); }
    for (const [a, c] of [[1, 1], [1, -1], [-1, 1]]) rod(g, [a * hw(pod), pod, c * hw(pod)], [a * hw(top), top, c * hw(top)], 0.013, bm);
    s = t;
  } else if (sh === 'skydeck') {   // slim shaft carrying a cantilevered observation deck
    s = 0.2 + r() * 0.03; fbox(g, s * 2, H, s * 2, 0, pod, 0, style, op, r);
    const dy = pod + H * (0.7 + r() * 0.12), rd = s + 0.14, rnd = r() < 0.6, geo = (rr, h) => rnd ? new THREE.CylinderGeometry(rr, rr, h, 24) : box(rr * 1.8, h, rr * 1.8);
    add(g, geo(rd, 0.02), std('#e8ecef'), 0, dy, 0); add(g, geo(rd - 0.015, 0.08), std(lit, { e: 1, ei: 0.35 }), 0, dy + 0.05, 0, lit); add(g, geo(rd + 0.01, 0.02), std('#e8ecef'), 0, dy + 0.1, 0);
    add(g, rnd ? new THREE.CylinderGeometry(rd, s * 0.9, 0.1, 24) : frustumGeo(s * 1.8, s * 1.8, rd * 1.8, rd * 1.8, 0.1), std('#9aa0a8'), 0, rnd ? dy - 0.06 : dy - 0.11, 0);
  } else if (sh === 'bridge') {   // twin slabs joined by a high sky bridge with a garden on it
    const w = 0.28, d = 0.52, hs = r() < 0.5 ? [1, 0.9] : [0.9, 1], by = pod + H * (0.66 + r() * 0.12);
    [-1, 1].forEach((sg, k) => { fbox(g, w, H * hs[k], d, sg * 0.3, pod, 0, style, op, r); crown(at(g, sg * 0.3, 0), k ? 'mast' : 'roof', 0.12, pod + H * hs[k], r, lit); });
    fbox(g, 0.34, 0.14, d * 0.7, 0, by, 0, 'glass', { ...op, band: 0 }, r, '#8fa88a'); for (let k = 0; k < 3; k++) tree(g, -0.08 + k * 0.08, (k % 2 ? 1 : -1) * 0.08, 0.6, by + 0.14, r);
    add(g, box(0.34, 0.012, d * 0.7 + 0.01), std(lit, { e: 1, ei: 0.4 }), 0, by - 0.006, 0, lit); return;
  }
  crown(g, cr, s, top, r, lit);
};
// I: data centre, logistics shed, container yard
K.works = (g, r, o) => {
  const k = o.v ?? (r() * 3 | 0);
  if (k === 0) {
    fbox(g, 0.8, 0.22, 0.6, 0, 0, -0.1, 'ribbon', { base: '#d6dbe2', glass: '#3d4a5a', fh: 0.22 }, r);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { add(g, new THREE.CylinderGeometry(0.05, 0.05, 0.04, 12), std('#9aa0a8'), -0.28 + i * 0.19, 0.24, -0.25 + j * 0.25); }
    add(g, box(0.3, 0.14, 0.14), std('#c9ced6'), 0.2, 0.07, 0.33); light(g, -0.38, 0.3, -0.38);
  } else if (k === 1) {
    fbox(g, 0.88, 0.24, 0.56, 0, 0, -0.16, 'ribbon', { base: pickr(r, ['#c9b99a', '#b9c2c9', '#d6b877']), glass: '#5a6a7a', fh: 0.24 }, r, '#9aa0a8');
    for (let i = 0; i < 5; i++) add(g, box(0.1, 0.12, 0.01), std('#5a5f66'), -0.34 + i * 0.17, 0.06, 0.125);
    for (let i = 0; i < 2; i++) { const x = -0.2 + i * 0.4; add(g, box(0.1, 0.09, 0.26), std(pickr(r, ['#e8e4da', '#d9534f', '#3b8fd9'])), x, 0.045, 0.32); add(g, box(0.1, 0.07, 0.07), std('#3a3f47'), x, 0.035, 0.47); }
  } else {
    const cols = ['#d9534f', '#3b8fd9', '#e0a030', '#3aa58a', '#e8e4da', '#7a5cc0'];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) for (let l = 0; l < 1 + (r() * 3 | 0); l++) add(g, box(0.22, 0.07, 0.09), std(pickr(r, cols)), -0.25 + i * 0.25, 0.035 + l * 0.07, -0.33 + j * 0.2);
    const y = std('#e0a030'); rod(g, [-0.42, 0, 0.42], [-0.42, 0.32, 0.42], 0.012, y); rod(g, [0.42, 0, 0.42], [0.42, 0.32, 0.42], 0.012, y); rod(g, [-0.42, 0.32, 0.42], [0.42, 0.32, 0.42], 0.012, y);
  }
};

// ================================================================ more residential styles
// R1: gabled cottage in a garden
K.cottage = (g, r, o) => {
  const base = pickr(r, RIVIERA.concat(['#f6f1e8', '#e9eef0', '#dfe9e2'])), roof = pickr(r, ROOFC.concat(SLATE)), shut = pickr(r, SHUT), fh = 0.115;
  const w = 0.3 + r() * 0.08, d = 0.38 + r() * 0.1, h = fh * (r() < 0.3 ? 2 : 1) + 0.02, x = -0.14, z = -0.1, op = { base, shut, fh, cpu: 9, wide: true };
  fbox(g, w, h, d, x, 0, z, 'punched', op, r);
  const rh = 0.12 + r() * 0.05; gable(g, w, d, rh, x, h, z, roof, base);
  add(g, box(0.035, 0.035, 0.004), std('#3d4652'), x, h + rh * 0.35, z + d / 2 + 0.022, '#ffe9c4');   // attic window
  if (r() < 0.55) { const ww = 0.2 + r() * 0.06, wd = 0.2, wx = x + w / 2 + ww / 2 - 0.01; fbox(g, ww, fh, wd, wx, 0, z + 0.04, 'punched', op, r); gable(g, wd, ww, 0.085, wx, fh, z + 0.04, roof, base, true); }
  else { add(g, box(0.15, 0.012, 0.16), std(roof), x + w / 2 + 0.07, fh * 0.85, z + 0.05); for (const b of [-1, 1]) rod(g, [x + w / 2 + 0.135, 0, z + 0.05 + b * 0.07], [x + w / 2 + 0.135, fh * 0.85, z + 0.05 + b * 0.07], 0.005, std('#f2f2ee')); add(g, box(0.15, 0.012, 0.16), std('#b98a5e'), x + w / 2 + 0.07, 0.006, z + 0.05); }
  add(g, box(0.04, 0.13, 0.04), std('#b8a898'), x - w * 0.22, h + 0.1, z - d * 0.2); if (o.smoke) smoke(g, x - w * 0.22, h + 0.165, z - d * 0.2);
  door(g, x + w * 0.2, z + d / 2 + 0.003, pickr(r, DOORS));
  add(g, box(0.05, 0.004, 0.3), std('#d8cdb8'), x + w * 0.2, 0.002, z + d / 2 + 0.15);   // path
  hedge(g, 0.14, 0.45, 0.6, 0.03, 0.03); hedge(g, 0.45, 0.2, 0.03, 0.5, 0.03);
  flowers(g, r, 0.2, 0.3, 0.3, 0.16, 7); if (r() < 0.5) add(g, box(0.12, 0.006, 0.22), std('#7a5a3e'), 0.3, 0.003, -0.28), flowers(g, r, 0.3, -0.28, 0.1, 0.2, 5);
  tree(g, 0.34, 0.1 + r() * 0.2, 1.1 + r() * 0.3, 0, r); if (r() < 0.6) tree(g, -0.38, 0.38, 1, 0, r);
};
// R1: modern cubist villa, white boxes, big glass, a cantilever over the terrace
K.cubist = (g, r) => {
  const white = pickr(r, ['#f6f4ee', '#efece4', '#e8e6e0', '#f2ede2']), acc = pickr(r, ['#3a3f47', '#8a6e52', '#c9a27a', '#5a6a6a', '#b5654a']), gl = pickr(r, ['#5f8fa8', '#4f7f96', '#6c8f8a', '#7f9fb4']), fh = 0.13;
  fbox(g, 0.42, fh, 0.36, -0.16, 0, -0.14, 'glass', { glass: gl, frame: '#2d3138', fh, cpu: 7 }, r, white);
  add(g, box(0.014, fh, 0.36), std(acc), -0.16 + 0.217, fh / 2, -0.14).visible = r() < 0.5;   // a timber or stone blade wall
  const alongX = r() < 0.5, uw = alongX ? 0.62 + r() * 0.08 : 0.34, ud = alongX ? 0.3 : 0.6 + r() * 0.08, ux = alongX ? 0.05 : -0.12, uz = alongX ? -0.14 : 0.06;
  add(g, box(uw + 0.02, 0.014, ud + 0.02), std(white), ux, fh + 0.007, uz);
  fbox(g, uw, fh, ud, ux, fh + 0.014, uz, 'ribbon', { base: white, glass: gl, fh, cpu: 6 }, r, '#e4e0d6');
  add(g, box(uw + 0.02, 0.014, ud + 0.02), std(white), ux, fh * 2 + 0.021, uz);
  const px = alongX ? ux + uw / 2 - 0.03 : ux + uw / 2 - 0.03, pz = alongX ? uz + ud / 2 - 0.03 : uz + ud / 2 - 0.03;
  rod(g, [px, 0, pz], [px, fh, pz], 0.007, std('#2d3138')); if (!alongX) rod(g, [ux - uw / 2 + 0.03, 0, pz], [ux - uw / 2 + 0.03, fh, pz], 0.007, std('#2d3138'));
  if (r() < 0.5) { add(g, box(0.16, 0.008, 0.14), std(acc), ux - uw * 0.15, fh * 2 + 0.1, uz); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rod(g, [ux - uw * 0.15 + a * 0.07, fh * 2, uz + b * 0.06], [ux - uw * 0.15 + a * 0.07, fh * 2 + 0.1, uz + b * 0.06], 0.004, std('#2d3138')); }
  else hedge(g, ux, uz, uw * 0.5, ud * 0.4, 0.02, fh * 2 + 0.028);
  add(g, box(alongX ? 0.5 : 0.3, 0.01, alongX ? 0.3 : 0.5), std('#b98a5e'), alongX ? 0.12 : 0.28, 0.005, alongX ? 0.22 : 0.08);   // deck
  if (alongX) pool(g, 0.14, 0.24, 0.34, 0.12); else pool(g, 0.3, 0.08, 0.12, 0.34);
  umbrella(g, alongX ? 0.38 : 0.3, alongX ? 0.36 : -0.2, pickr(r, UMB));
  hedge(g, -0.44, 0.1, 0.03, 0.6, 0.05); tree(g, -0.36, 0.38, 1.1, 0, r); if (r() < 0.5) palm(g, 0.4, -0.38, 0.22); else cypress(g, 0.4, -0.38, 0.2);
};
// R1: a row of beach bungalows on decks
K.bungalows = (g, r) => {
  const walls = ['#f2f2ee', '#bfe0d0', '#f1c7c7', '#bcd3ea', '#efe2b0', '#f3d3b0', '#d7cdea'], roofs = ['#e04a4a', '#3d7bd9', '#3aa58a', '#e8c547', '#ff7b2e', '#f2f2ee', '#d9477a'];
  const alongX = r() < 0.5, n = 3, i0 = (r() * 7) | 0;
  for (let k = 0; k < n; k++) {
    const p = -0.3 + k * 0.3, x = alongX ? p : -0.22, z = alongX ? -0.22 : p, w = alongX ? 0.22 : 0.3, d = alongX ? 0.3 : 0.22, h = 0.1 + r() * 0.03, col = walls[(i0 + k * 2) % 7], rc = roofs[(i0 + k * 3) % 7];
    add(g, box(w + (alongX ? 0.02 : 0.14), 0.025, d + (alongX ? 0.14 : 0.02)), std('#b98a5e'), x + (alongX ? 0 : 0.06), 0.0125, z + (alongX ? 0.06 : 0));
    fbox(g, w, h, d, x, 0.025, z, 'timber', { base: col, shut: '#f2f2ee', fh: h, cpu: 14, off: k % 2 }, r);
    gable(g, alongX ? w : d, alongX ? d : w, 0.07 + r() * 0.02, x, 0.025 + h, z, rc, col, !alongX, 0.025);
    door(g, alongX ? x - 0.05 : x + w / 2 + 0.003, alongX ? z + d / 2 + 0.003 : z - 0.05, rc, !alongX, 0.07, 0.035, 0.025);
    for (const s of [-1, 1]) rod(g, alongX ? [x + s * w * 0.45, 0.025, z + d / 2 + 0.11] : [x + w / 2 + 0.11, 0.025, z + s * d * 0.45], alongX ? [x + s * w * 0.45, 0.06, z + d / 2 + 0.11] : [x + w / 2 + 0.11, 0.06, z + s * d * 0.45], 0.004, std('#f2f2ee'));
  }
  for (let k = 0; k < 3; k++) { const p = -0.3 + k * 0.3 + (r() - 0.5) * 0.1; umbrella(g, alongX ? p : 0.3 + r() * 0.1, alongX ? 0.3 + r() * 0.1 : p, pickr(r, roofs)); }
  for (let k = 0; k < 2; k++) { const b = add(g, box(0.02, 0.12, 0.006), std(pickr(r, roofs)), alongX ? -0.42 + k * 0.05 : 0.1 + k * 0.05, 0.06, alongX ? 0.12 : -0.42); b.rotation.z = 0.25; }   // surfboards
  palm(g, alongX ? 0.4 : 0.38, alongX ? 0.4 : 0.42, 0.24 + r() * 0.06); if (r() < 0.6) palm(g, alongX ? -0.4 : 0.42, alongX ? 0.38 : -0.4, 0.2);
};
// R1: a terrace of narrow town houses, each its own colour
K.townhouses = (g, r, o) => {
  const n = 3 + (r() < 0.5), w = 0.88 / n, fh = 0.105, d = 0.4, z = -0.2, brick = o.brick ?? r() < 0.3;
  for (let k = 0; k < n; k++) {
    const x = -0.44 + w * (k + 0.5), floors = 2 + (r() < 0.35), h = floors * fh, base = brick ? pickr(r, BRICK) : pickr(r, RIVIERA.concat(PASTEL)), dd = d - (k % 2) * 0.03, t = r();
    fbox(g, w - 0.004, h, dd, x, 0, z - (d - dd) / 2, brick ? 'brick' : 'punched', { base, shut: pickr(r, SHUT), fh, cpu: 11, trim: '#efe6d4' }, r);
    const zc = z - (d - dd) / 2;
    if (floors === 2 && t < 0.5) gable(g, w - 0.004, dd, 0.08, x, h, zc, pickr(r, ROOFC), base, false, 0.004);
    else if (floors === 2) gable(g, dd, w - 0.004, 0.07, x, h, zc, pickr(r, ROOFC.concat(SLATE)), base, true, 0.004);
    else add(g, box(w, 0.016, dd + 0.012), std('#f2f2ee'), x, h + 0.008, zc);
    door(g, x - w * 0.2, zc + dd / 2 + 0.003, pickr(r, DOORS));
    add(g, box(w * 0.36, 0.014, 0.03), std('#b9b3a6'), x - w * 0.2, 0.007, zc + dd / 2 + 0.018);
    hedge(g, x + w * 0.18, 0.08, w * 0.5, 0.05, 0.03); if (r() < 0.5) flowers(g, r, x + w * 0.18, 0.08, w * 0.4, 0.04, 3, 0.03);
    if (r() < 0.4) add(g, box(0.035, 0.07, 0.035), std('#b8a898'), x + w * 0.3, h + 0.05, zc - 0.08);
  }
  add(g, box(0.9, 0.028, 0.008), std('#f2f2ee'), 0, 0.014, 0.13);
  for (let k = 0; k < 2 + (r() * 2 | 0); k++) tree(g, -0.36 + k * 0.3 + r() * 0.06, 0.36, 0.9 + r() * 0.4, 0, r);
  car(g, 0.3, 0.3, pickr(r, CARS), true);
};
// R1: hillside chalet, stone below and timber above, under a broad roof
K.chalet = (g, r, o) => {
  const stone = pickr(r, ['#b9b2a6', '#a8a39a', '#c4bdb0']), wood = pickr(r, ['#a8774e', '#8f6240', '#b98a5e', '#7d5638']), roof = pickr(r, ['#5a4a42', '#4f5865', '#6a4a3a', '#3f4750', '#8a4a3a']);
  const w = 0.44 + r() * 0.08, d = 0.4 + r() * 0.06, x = -0.1, z = -0.1, alongX = r() < 0.5, dark = shade(wood, 0.7);
  fbox(g, w, 0.09, d, x, 0, z, 'brick', { base: stone, fh: 0.09, cpu: 8, trim: '#d8d2c6', blank: 0.5 }, r);
  fbox(g, w + 0.02, 0.12, d + 0.02, x, 0.09, z, 'timber', { base: wood, shut: pickr(r, ['#3f7a5a', '#a0362e', '#f2f2ee']), box: '#d9473c', fh: 0.12, cpu: 9 }, r);
  const rh = 0.14 + r() * 0.04; gable(g, alongX ? d + 0.02 : w + 0.02, alongX ? w + 0.02 : d + 0.02, rh, x, 0.21, z, roof, wood, alongX, 0.05);
  if (alongX) { add(g, box(0.05, 0.008, d * 0.8), std(dark), x + w / 2 + 0.035, 0.092, z); add(g, box(0.005, 0.028, d * 0.8), std(dark), x + w / 2 + 0.058, 0.108, z); add(g, box(0.004, 0.04, 0.04), std('#3d4652'), x + w / 2 + 0.062, 0.26, z, '#ffe9c4'); }
  else { add(g, box(w * 0.8, 0.008, 0.05), std(dark), x, 0.092, z + d / 2 + 0.035); add(g, box(w * 0.8, 0.028, 0.005), std(dark), x, 0.108, z + d / 2 + 0.058); add(g, box(0.04, 0.04, 0.004), std('#3d4652'), x, 0.26, z + d / 2 + 0.062, '#ffe9c4'); }
  const cx = x - (alongX ? 0.1 : w * 0.25), cz = z - (alongX ? d * 0.25 : 0.1); add(g, box(0.045, 0.2, 0.045), std(stone), cx, 0.3, cz); if (o.smoke !== false) smoke(g, cx, 0.4, cz);
  add(g, box(0.1, 0.04, 0.035), std('#8a6a4a'), x + w / 2 - 0.06, 0.02, z + d / 2 + 0.1);   // woodpile
  for (let k = 0; k < 3; k++) add(g, new THREE.DodecahedronGeometry(0.025 + r() * 0.025), std('#9a968e', { r: 1 }), 0.25 + r() * 0.2, 0.012, 0.2 + r() * 0.22);
  pine(g, -0.4, 0.4, 0.26 + r() * 0.08); pine(g, 0.4, -0.36, 0.3 + r() * 0.08); if (r() < 0.7) pine(g, 0.36, 0.1, 0.22); if (r() < 0.5) pine(g, -0.42, -0.4, 0.34);
};
// R1: courtyard house, two wings and a loggia around a patio with palms
K.patio = (g, r) => {
  const base = pickr(r, ['#f4efe4', '#f3e2c0', '#efd6b8', '#f2d0c4', '#e8d4a8', '#f6ead6', '#eab4ae']), roof = pickr(r, ROOFC), fh = 0.12, op = { base, shut: pickr(r, SHUT), fh, cpu: 9, wide: true };
  const h1 = fh * (r() < 0.5 ? 2 : 1), flat = r() < 0.3;
  fbox(g, 0.86, h1, 0.26, 0, 0, -0.3, 'punched', op, r, '#e9e2d2'); fbox(g, 0.26, fh, 0.58, -0.3, 0, 0.12, 'punched', op, r, '#e9e2d2');
  if (flat) { add(g, box(0.88, 0.018, 0.28), std('#f2f2ee'), 0, h1 + 0.009, -0.3); add(g, box(0.28, 0.018, 0.6), std('#f2f2ee'), -0.3, fh + 0.009, 0.12); umbrella(g, 0.2, -0.3, pickr(r, UMB), h1 + 0.018); }
  else { hipRoof(g, 0.9, 0.3, 0.08, 0, h1, -0.3, roof); hipRoof(g, 0.3, 0.62, 0.075, -0.3, fh, 0.12, roof); }
  fbox(g, 0.52, fh * 0.8, 0.07, 0.13, 0, -0.135, 'arch', { base, px: 16, fh: fh * 0.8, cpu: 10 }, r, roof);   // loggia
  add(g, box(0.56, 0.006, 0.54), std('#e6dcc6'), 0.13, 0.003, 0.16);
  if (r() < 0.6) pool(g, 0.16, 0.16, 0.22, 0.14); else { add(g, new THREE.CylinderGeometry(0.07, 0.075, 0.025, 14), std('#d8d2c6'), 0.14, 0.012, 0.16); add(g, new THREE.CylinderGeometry(0.06, 0.06, 0.004, 14), std('#4fb6d8', { r: 0.2 }), 0.14, 0.027, 0.16); rod(g, [0.14, 0.02, 0.16], [0.14, 0.06, 0.16], 0.006, std('#d8d2c6')); }
  add(g, box(0.36, 0.04, 0.014), std(base), 0.02, 0.02, 0.44); add(g, box(0.014, 0.04, 0.5), std(base), 0.44, 0.02, 0.1); add(g, box(0.1, 0.04, 0.014), std(base), 0.39, 0.02, 0.44);
  palm(g, 0.36, 0.34, 0.22 + r() * 0.06); palm(g, 0.38, -0.06, 0.18 + r() * 0.06); if (r() < 0.6) palm(g, -0.08, 0.36, 0.2);
  for (let k = 0; k < 3; k++) { const x = -0.08 + r() * 0.4, z = -0.02 + r() * 0.06; add(g, new THREE.CylinderGeometry(0.014, 0.01, 0.02, 6), std('#b85a3a'), x, 0.01, z); add(g, new THREE.SphereGeometry(0.016, 6, 5), std('#5f9a4f'), x, 0.03, z); }
};

// R2: U-shaped block around a planted court
K.ucourt = (g, r, o) => {
  const base = pickr(r, RIVIERA.concat(PASTEL)), fh = 0.105, floors = (o.floors || 4) + (r() * 2 | 0), h = floors * fh, style = r() < 0.5 ? 'belle' : 'punched';
  const op = { base, shut: pickr(r, SHUT), bal: true, fh, cpu: 11, rail: '#3a3d42', wide: r() < 0.5 }, roof = pickr(r, ROOFC.concat(SLATE)), flat = r() < 0.35;
  for (const [w, d, x, z, hh] of [[0.88, 0.26, 0, -0.31, h], [0.26, 0.64, -0.31, 0.12, h - (r() < 0.5 ? fh : 0)], [0.26, 0.64, 0.31, 0.12, h - fh * (1 + (r() * 2 | 0))]]) {
    fbox(g, w, hh, d, x, 0, z, style, op, r, '#b9b3a6');
    if (flat) add(g, box(w + 0.012, 0.016, d + 0.012), std('#f2f2ee'), x, hh + 0.008, z); else hipRoof(g, w + 0.03, d + 0.03, 0.09, x, hh, z, roof);
    if (flat && r() < 0.6) umbrella(g, x, z, pickr(r, UMB), hh + 0.016);
  }
  add(g, box(0.34, 0.006, 0.6), std('#e6dcc6'), 0, 0.003, 0.14);
  tree(g, 0, 0.05, 1.5 + r() * 0.5, 0, r); tree(g, 0, 0.3, 1.1, 0, r);
  hedge(g, -0.1, 0.44, 0.12, 0.025, 0.035); hedge(g, 0.1, 0.44, 0.12, 0.025, 0.035);
  add(g, box(0.07, 0.012, 0.025), std('#8a6a4a'), 0.08, 0.02, 0.18);   // bench
};
// R2: streamline flats with a rounded corner
K.streamline = (g, r, o) => {
  const base = pickr(r, ['#f6f4ee', '#f4ead9', '#d9ece4', '#f6dcd6', '#e4ecf4', '#f7efc9']), accent = pickr(r, ['#2f8f8a', '#e0685a', '#2f4f7a', '#e0a030', '#3aa58a', '#d9477a']);
  const fh = 0.1, floors = (o.floors || 4) + (r() * 3 | 0), h = floors * fh, a = 0.42, R = 0.2 + r() * 0.1, op = { base, accent, glass: '#3f4f5f', fh, cpu: 11, pod: o.pod || r() < 0.4 ? 1 : 0, podCol: '#3a4048' }, rc = '#d9d4c8';
  fbox(g, 2 * a - R, h, 2 * a, -R / 2, 0, 0, 'stream', op, r, rc); fbox(g, R, h, 2 * a - R, a - R / 2, 0, -R / 2, 'stream', op, r, rc); fprism(g, R, R, h, 24, a - R, 0, a - R, 'stream', op, r, rc);
  const wh = std('#f6f4ee');   // roof lip following the curve
  add(g, box(2 * a - R + 0.02, 0.018, 2 * a + 0.04), wh, -R / 2 - 0.01, h + 0.009, 0); add(g, box(R + 0.02, 0.018, 2 * a - R + 0.02), wh, a - R / 2 + 0.01, h + 0.009, -R / 2 - 0.01); add(g, new THREE.CylinderGeometry(R + 0.02, R + 0.02, 0.018, 24), wh, a - R, h + 0.009, a - R);
  const rm = std(pickr(r, ['#b9b3a6', '#a8a39a', '#c4b8a4', '#9aa49a']), { r: 1 }); add(g, box(2 * a - R - 0.02, 0.006, 2 * a - 0.02), rm, -R / 2, h + 0.02, 0); add(g, box(R, 0.006, 2 * a - R - 0.02), rm, a - R / 2 - 0.01, h + 0.02, -R / 2); add(g, new THREE.CylinderGeometry(R - 0.01, R - 0.01, 0.006, 24), rm, a - R, h + 0.02, a - R);
  fprism(g, R * 0.62, R * 0.62, 0.09, 20, a - R, h + 0.018, a - R, 'stream', { ...op, pod: 0, fh: 0.09 }, r, rc); add(g, new THREE.CylinderGeometry(R * 0.7, R * 0.7, 0.012, 20), wh, a - R, h + 0.114, a - R);
  const nc = pickr(r, NEON), f = add(g, box(0.012, 0.2 + r() * 0.1, 0.06), std(nc, { e: 1, ei: 0.5 }), a - R, h + 0.22, a - R, nc); f.rotation.y = -Math.PI / 4;
  rod(g, [-0.25, h, -0.2], [-0.25, h + 0.22, -0.2], 0.004, std('#ccc')); add(g, box(0.06, 0.035, 0.004), std(accent), -0.22, h + 0.2, -0.2);
  rooftop(at(g, -0.15, -0.1), 0.4, 0.4, h + 0.018, r, 3);
};
// R2: brick walk-ups with fire escapes and rooftop water tanks
K.walkup = (g, r, o) => {
  const n = 2 + (r() < 0.35), w = 0.88 / n, fh = 0.105, d = 0.62, z = -0.1; let hl = 0;
  for (let k = 0; k < n; k++) {
    const floors = (o.floors || 4) + (r() * 3 | 0), h = floors * fh, x = -0.44 + w * (k + 0.5), base = pickr(r, BRICK); hl = h;
    fbox(g, w - 0.006, h, d, x, 0, z, 'brick', { base, trim: '#e6dccb', fh, cpu: 11, pod: r() < 0.5 ? 1 : 0, podCol: '#3d3a38' }, r, '#6f6a64');
    add(g, box(w, 0.022, d + 0.024), std(pickr(r, ['#d8cdb8', '#e6dccb', '#8f8578'])), x, h + 0.011, z);
    fireEscape(g, x + w * 0.1, z + d / 2, fh, h, fh, w * 0.5, false);
    if (r() < 0.6) waterTower(g, x - w * 0.15, h + 0.022, z - 0.12); else rooftop(at(g, x, z), w * 0.8, d * 0.7, h + 0.022, r, 3);
    add(g, box(w * 0.25, 0.02, 0.05), std('#b9b3a6'), x - w * 0.3, 0.01, z + d / 2 + 0.025);   // stoop
  }
  fireEscape(g, 0.437, z - 0.05, fh, hl, fh, 0.22, true);
  tree(g, -0.3, 0.38, 1, 0, r); if (r() < 0.6) tree(g, 0.2, 0.4, 0.9, 0, r);
  if (r() < 0.5) awning(g, -0.44 + w * 0.5, z + d / 2 + 0.03, w * 0.6, 0.09, pickr(r, ['#c0392b', '#2e6da4', '#2f7d5b']), false);
};
// R2: flats raised on stilts over the parking, outside stair
K.stilts = (g, r, o) => {
  const base = pickr(r, PASTEL.concat(['#f4f1ea', '#efe6d4'])), fh = 0.1, floors = (o.floors || 3) + (r() * 2 | 0), py = 0.11, h = floors * fh, w = 0.86, d = 0.48, z = -0.16, pan = r() < 0.5, col = std('#d8d4ca');
  for (let i = 0; i < 5; i++) for (const zz of [z - d / 2 + 0.03, z + d / 2 - 0.03]) add(g, box(0.03, py, 0.03), col, -0.4 + i * 0.2, py / 2, zz);
  add(g, box(0.16, py, 0.2), std('#8f8a82'), -0.3, py / 2, z);
  for (let k = 0; k < 3; k++) if (r() < 0.75) car(g, -0.1 + k * 0.2, z + 0.06, pickr(r, CARS), false);
  add(g, box(w + 0.02, 0.016, d + 0.02), std('#eeeae0'), 0, py + 0.008, z);
  fbox(g, w, h, d, 0, py + 0.016, z, pan ? 'panel' : 'punched', pan ? { base, cols: pickr(r, PANELS), fh, cpu: 12 } : { base, shut: pickr(r, SHUT), wide: true, fh, cpu: 11 }, r, '#b9b3a6');
  balconies(g, w, d, py + 0.016, py + h, fh, '#f4f2ec', 0, z);
  const sx = 0.3, st = std('#c9c3b6'); for (let k = 0; k < 5; k++) add(g, box(0.1, (k + 1) * py / 5, 0.035), st, sx, (k + 1) * py / 10, z + d / 2 + 0.2 - k * 0.037);   // stair up to the deck
  const top = py + 0.016 + h;
  if (r() < 0.5) { const m = add(g, box(w + 0.04, 0.012, d + 0.06), std(pickr(r, ['#e8e4da', '#7a8a96', '#c8643c'])), 0, top + 0.035, z); m.rotation.x = 0.1; for (let k = 0; k < 3; k++) add(g, box(0.16, 0.004, 0.1), std('#2f4f7a', { r: 0.3, m: 0.3 }), -0.25 + k * 0.25, top + 0.046 - 0.01, z + 0.1).rotation.x = 0.1; }
  else { add(g, box(w + 0.012, 0.016, d + 0.012), std('#f2f2ee'), 0, top + 0.008, z); rooftop(at(g, 0, z), w * 0.8, d * 0.7, top + 0.016, r, 3); }
  hedge(g, -0.15, 0.42, 0.5, 0.04, 0.035); tree(g, -0.38, 0.3, 1, 0, r); tree(g, 0.1, 0.34, 0.9, 0, r);
};
// R2: low slab with coloured balcony panels and a stair tower
K.panelslab = (g, r, o) => {
  const base = pickr(r, ['#f4f1ea', '#e8e4da', '#efe6d4', '#dfe4e8']), fh = 0.1, floors = (o.floors || 5) + (r() * 3 | 0), h = floors * fh, pal = pickr(r, PANELS), w = 0.72, d = 0.4, z = -0.18, x = -0.07;
  fbox(g, w, h, d, x, 0, z, 'panel', { base, cols: pal, fh, cpu: 12 }, r); balconies(g, w, d, 0, h, fh, '#f4f2ec', x, z);
  add(g, box(0.14, h + 0.09, d * 0.8), std(pal[0]), 0.36, (h + 0.09) / 2, z); add(g, box(0.004, h * 0.9, 0.03), std('#3d4652'), 0.432, h * 0.5, z, '#ffe9c4'); add(g, box(0.05, h * 0.9, 0.004), std('#3d4652'), 0.36, h * 0.5, z + d * 0.4 + 0.002, '#ffe9c4');
  rooftop(at(g, x, z), w * 0.8, d * 0.7, h, r, 4);
  add(g, box(0.6, 0.008, 0.34), std('#7fae5a', { r: 1 }), -0.1, 0.004, 0.24);
  for (let k = 0; k < 3; k++) tree(g, -0.36 + k * 0.24 + r() * 0.05, 0.3 + r() * 0.1, 0.9 + r() * 0.4, 0, r);
  const pc = pickr(r, NEON); rod(g, [0.3, 0, 0.22], [0.3, 0.07, 0.22], 0.004, std(pc)); rod(g, [0.36, 0, 0.22], [0.36, 0.07, 0.22], 0.004, std(pc)); rod(g, [0.3, 0.07, 0.22], [0.36, 0.07, 0.22], 0.004, std(pc)); add(g, box(0.02, 0.004, 0.1), std('#e8c547'), 0.33, 0.035, 0.27).rotation.x = -0.6;   // slide
};
// R2/R3: corner block with a turret under a witch's-hat roof
K.turret = (g, r, o) => {
  const brick = r() < 0.4, base = brick ? pickr(r, BRICK) : pickr(r, RIVIERA), fh = 0.11, floors = (o.floors || 4) + (r() * 2 | 0), h = floors * fh, w = 0.8, d = 0.76, x = -0.03, z = -0.04, rc = pickr(r, SLATE.concat(['#7aa39a', '#8a4a3a']));
  const op = { base, shut: pickr(r, SHUT), bal: true, trim: '#efe6d4', pod: 1, fh, cpu: 11, podCol: '#4a4038' }, style = brick ? 'brick' : 'belle';
  fbox(g, w, h, d, x, 0, z, style, op, r); mansard(g, w, d, 0.12, x, h, z, rc);
  for (let k = 0; k < 3; k++) { add(g, box(0.05, 0.06, 0.04), std(base), x - 0.26 + k * 0.2, h + 0.055, z + d * 0.43); add(g, box(0.04, 0.06, 0.05), std(base), x + w * 0.43, h + 0.055, z - 0.26 + k * 0.2); }
  const rr = 0.12 + r() * 0.03, tx = x + w / 2 - rr * 0.45, tz = z + d / 2 - rr * 0.45, th = h + 0.13 + r() * 0.08, ch = 0.2 + r() * 0.08;
  fprism(g, rr, rr, th, 14, tx, 0, tz, style, { ...op, cpu: 12 }, r);
  add(g, new THREE.ConeGeometry(rr * 1.18, ch, 14), std(rc, { m: 0.2, r: 0.5 }), tx, th + ch / 2, tz); rod(g, [tx, th + ch, tz], [tx, th + ch + 0.06, tz], 0.005, std('#b8914a'));
  if (r() < 0.4) { const r2 = rr * 0.7, x2 = x - w / 2 + r2 * 0.5; fprism(g, r2, r2, h + 0.1, 12, x2, 0, tz, style, { ...op, cpu: 12 }, r); add(g, new THREE.ConeGeometry(r2 * 1.2, 0.16, 12), std(rc, { m: 0.2, r: 0.5 }), x2, h + 0.18, tz); }
  for (let k = 0; k < 2; k++) add(g, box(0.04, 0.09, 0.04), std('#b8a898'), x - 0.25 + r() * 0.3, h + 0.13, z - 0.25 + r() * 0.2);
  for (let k = 0; k < 2; k++) awning(g, x - 0.22 + k * 0.28, z + d / 2 + 0.03, 0.2, 0.08, pickr(r, ['#c0392b', '#2e6da4', '#2f7d5b', '#d4a017']), false);
};

// R3: long slab block (or two), access tower, playground
K.slab = (g, r, o) => {
  const H = (o.h || 0.95) + r() * (o.hv ?? 0.3), fh = 0.09, base = pickr(r, HKWALL.concat(PASTEL)), accent = pickr(r, ACCENT), pan = r() < 0.4;
  const op = pan ? { base, cols: pickr(r, PANELS), fh, cpu: 13 } : { base, bal: true, ac: 0.3, laundry: 0.2, fh, cpu: 13, grime: 0.5, rail: '#dfe2e4' }, style = pan ? 'panel' : 'punched';
  const one = (z, h, d) => { fbox(g, 0.9, h, d, 0, 0, z, style, op, r); add(g, box(0.012, h, d - 0.04), std(accent), 0.456, h / 2, z); rooftop(at(g, 0, z), 0.8, d, h, r, 4); add(g, box(0.16, 0.05, 0.12), std(accent), -0.25, h + 0.025, z); };
  if (o.dbl) { one(-0.31, H, 0.26); one(0.2, H * (0.5 + r() * 0.2), 0.26); tree(g, -0.3, -0.06, 1, 0, r); tree(g, 0.1, -0.06, 1, 0, r); tree(g, 0.3, 0.42, 0.8, 0, r); }
  else {
    one(-0.22, H, 0.34);
    const tx = -0.1 + r() * 0.3; add(g, box(0.13, H + 0.1, 0.12), std(shade(base, 0.9)), tx, (H + 0.1) / 2, 0.03); add(g, box(0.05, H * 0.92, 0.004), std('#3d4652'), tx, H * 0.5, 0.092, '#ffe9c4');
    add(g, box(0.36, 0.006, 0.26), std(pickr(r, ['#3f8f6a', '#b5654a', '#4f7fa8'])), -0.22, 0.003, 0.28); add(g, box(0.36, 0.007, 0.006), std('#f2f2ee'), -0.22, 0.004, 0.28); rod(g, [-0.4, 0, 0.28], [-0.4, 0.07, 0.28], 0.004, std('#ddd')); add(g, box(0.004, 0.025, 0.035), std('#f2f2ee'), -0.397, 0.07, 0.28);
    for (let k = 0; k < 3; k++) tree(g, 0.12 + k * 0.13, 0.3 + r() * 0.12, 0.9 + r() * 0.3, 0, r);
  }
};
// R3: staggered blocks stepping across the tile
K.stagger = (g, r, o) => {
  const H = (o.h || 0.9) + r() * (o.hv ?? 0.4), n = 3 + (r() < 0.5), fh = 0.09, s = n === 3 ? 0.36 : 0.3, up = r() < 0.5, cols = PASTEL.concat(HKWALL), c0 = (r() * cols.length) | 0, accent = pickr(r, ACCENT), same = r() < 0.4;
  for (let k = 0; k < n; k++) {
    const t = k / (n - 1), q = 0.44 - s / 2, x = -q + t * 2 * q, z = q - t * 2 * q, f = 0.62 + 0.38 * (up ? t : 1 - t) + (r() - 0.5) * 0.1, h = Math.max(4, Math.round(H * f / fh)) * fh, base = cols[(c0 + (same ? 0 : k * 3)) % cols.length];
    fbox(g, s, h, s, x, 0, z, 'punched', { base, bal: true, ac: 0.3, laundry: 0.2, stripe: 4, accent, fh, cpu: 13, grime: 0.5, rail: '#dfe2e4' }, r);
    add(g, box(s * 0.4, 0.05, s * 0.4), std(accent), x, h + 0.025, z); rooftop(at(g, x, z), s, s, h, r, 2);
  }
  add(g, box(0.4, 0.006, 0.4), std('#7fae5a', { r: 1 }), 0.24, 0.003, 0.24); tree(g, 0.3, 0.3, 1.3, 0, r); tree(g, 0.14, 0.4, 0.9, 0, r); tree(g, 0.4, 0.12, 0.9, 0, r);
};
// R3: stepped ziggurat of garden terraces
K.ziggurat = (g, r, o) => {
  const base = pickr(r, ['#f4f1ea', '#efe6d4', '#f2e6d8', '#e9e4da', '#f3e2c0', '#eab4ae', '#e4b96e']), fh = 0.095, tiers = o.tiers || 5, rib = r() < 0.5, step = (0.9 - 0.34) / (tiers - 1);
  let y = 0, s = 0.9;
  for (let t = 0; t < tiers; t++) {
    const h = fh * (t === 0 && r() < 0.5 ? 3 : 2);
    fbox(g, s, h, s, 0, y, 0, rib ? 'ribbon' : 'punched', rib ? { base, glass: '#5a6a7a', fh } : { base, wide: true, shut: '#7a8a96', fh, cpu: 11 }, r, '#d8d2c4');
    y += h; hedge(g, 0, s / 2 - 0.02, s, 0.035, 0.03, y); hedge(g, s / 2 - 0.02, 0, 0.035, s, 0.03, y);
    if (t < tiers - 1) { tree(g, s / 2 - 0.06, s / 2 - 0.06, 0.6, y, r); if (r() < 0.6) umbrella(g, s / 2 - 0.07, (r() - 0.5) * s * 0.5, pickr(r, UMB), y); if (r() < 0.6) tree(g, (r() - 0.5) * s * 0.5, s / 2 - 0.06, 0.5, y, r); }
    s -= step;
  }
  s += step; add(g, box(s * 0.5, 0.008, s * 0.5), std('#c9b28a'), 0, y + 0.07, 0); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rod(g, [a * s * 0.22, y, b * s * 0.22], [a * s * 0.22, y + 0.07, b * s * 0.22], 0.004, std('#f2f2ee'));
};
// R3: crescent block curving round a garden
K.crescent = (g, r, o) => {
  const H = (o.h || 0.9) + r() * (o.hv ?? 0.3), fh = 0.1, base = pickr(r, RIVIERA.concat(['#f4f1ea', '#f6ead6'])), n = 7, R = 0.72, cx = 0.4, cz = 0.4, dp = 0.2, a0 = Math.PI + 0.08, seg = (Math.PI / 2 - 0.16) / n, ws = 2 * R * Math.tan(seg / 2) + 0.03;
  const style = r() < 0.5 ? 'belle' : 'punched', op = { base, shut: pickr(r, SHUT), bal: true, fh, cpu: 12, rail: '#3a3d42', wide: true }, dip = r() < 0.5, rc = pickr(r, SLATE.concat(ROOFC));
  for (let k = 0; k < n; k++) {
    const a = a0 + (k + 0.5) * seg, x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R, e = Math.abs(k - 3), h = Math.round((H - (dip ? (3 - e) : e) * fh * 0.7) / fh) * fh;
    fbox(g, ws, h, dp, x, 0, z, style, op, r, '#b9b3a6').rotation.y = -(a + Math.PI / 2);
    add(g, box(ws + 0.004, 0.03, dp + 0.02), std(rc), x, h + 0.015, z).rotation.y = -(a + Math.PI / 2);
    if (k % 2) add(g, box(0.035, 0.07, 0.035), std('#b8a898'), x, h + 0.06, z);
  }
  add(g, new THREE.CylinderGeometry(0.27, 0.27, 0.008, 24), std('#7fae5a', { r: 1 }), 0.19, 0.004, 0.19);
  add(g, new THREE.CylinderGeometry(0.06, 0.065, 0.02, 14), std('#d8d2c6'), 0.19, 0.012, 0.19); add(g, new THREE.CylinderGeometry(0.05, 0.05, 0.004, 14), std('#4fb6d8', { r: 0.2 }), 0.19, 0.024, 0.19);
  palm(g, 0.36, 0.1, 0.22); palm(g, 0.1, 0.36, 0.2); tree(g, 0.36, 0.36, 1, 0, r); flowers(g, r, 0.19, 0.19, 0.3, 0.3, 8);
};
// R3: brutalist block on pilotis with a detached lift tower
K.pilotis = (g, r, o) => {
  const H = (o.h || 0.8) + r() * (o.hv ?? 0.35), py = 0.14, base = pickr(r, ['#cfc9bd', '#c4c0b6', '#d6cfc0', '#bdb9b0', '#d9c8b8']), accent = pickr(r, ACCENT), w = 0.86, d = 0.42, z = -0.14, fh = 0.09, con = std(base);
  for (let i = 0; i < 4; i++) { const x = -0.33 + i * 0.22; for (const s of [-1, 1]) rod(g, [x, 0, z], [x + s * 0.07, py, z + s * 0.12], 0.016, con); }
  fbox(g, w, H, d, 0, py, z, 'brut', { base, glass: '#39424d', fh, cpu: 12 }, r, '#a8a39a');
  add(g, box(0.1, H, 0.014), std(accent), -0.2 + r() * 0.2, py + H / 2, z + d / 2 + 0.007); add(g, box(0.014, H, 0.1), std(accent), w / 2 + 0.007, py + H / 2, z);
  const lx = 0.34, lz = z + d / 2 + 0.14; add(g, box(0.12, py + H + 0.12, 0.12), con, lx, (py + H + 0.12) / 2, lz); add(g, box(0.03, (py + H) * 0.9, 0.004), std('#3d4652'), lx, (py + H) * 0.5, lz + 0.062, '#ffe9c4');
  for (let y = py + fh * 2; y < py + H; y += fh * 3) add(g, box(0.06, 0.03, 0.1), con, lx, y, z + d / 2 + 0.04);
  const top = py + H; vault(g, 0.14, 0.22, 0.06, -0.2, top, z, base, base, r() < 0.5); for (let k = 0; k < 3; k++) add(g, new THREE.CylinderGeometry(0.02, 0.028, 0.08 + r() * 0.05, 8), con, 0.05 + k * 0.12, top + 0.05, z + (r() - 0.5) * 0.2);
  for (let k = 0; k < 2; k++) car(g, -0.3 + k * 0.3 + r() * 0.1, z, pickr(r, CARS), true);
  tree(g, -0.36, 0.36, 1.2, 0, r); tree(g, -0.1, 0.4, 0.9, 0, r); hedge(g, -0.2, 0.2, 0.4, 0.04, 0.03);
};
// R3: perimeter block round a garden court, gateway to the street
K.perimeter = (g, r, o) => {
  const H = (o.h || 0.85) + r() * (o.hv ?? 0.3), fh = 0.105, style = pickr(r, ['belle', 'punched', 'brick']), base = style === 'brick' ? pickr(r, BRICK) : pickr(r, RIVIERA.concat(PASTEL)), rc = pickr(r, SLATE.concat(ROOFC));
  const hb = Math.round(H / fh) * fh, hf = hb - fh * (2 + (r() * 2 | 0)), op = { base, shut: pickr(r, SHUT), bal: true, trim: '#efe6d4', fh, cpu: 11, rail: '#3a3d42' }, flat = r() < 0.4;
  const wing = (w, d, x, z, h, y = 0) => { fbox(g, w, h, d, x, y, z, style, op, r, '#b9b3a6'); if (flat) add(g, box(w + 0.012, 0.016, d + 0.012), std('#f2f2ee'), x, y + h + 0.008, z); else mansard(g, w + 0.01, d + 0.01, 0.07, x, y + h, z, rc); };
  wing(0.9, 0.24, 0, -0.33, hb); wing(0.24, 0.66, -0.33, 0.12, hb); wing(0.24, 0.66, 0.33, 0.12, hf);
  wing(0.14, 0.24, -0.14, 0.33, hf); wing(0.14, 0.24, 0.14, 0.33, hf); wing(0.16, 0.24, 0, 0.33, hf - 0.22, 0.22);   // gateway
  const ct = (x, z, h) => { fbox(g, 0.26, h, 0.26, x, 0, z, style, op, r); hipRoof(g, 0.29, 0.29, 0.12, x, h, z, rc); };
  ct(0.33, 0.33, hf + 0.1); if (r() < 0.6) ct(-0.33, -0.33, hb + 0.1);
  tree(g, 0, 0.02, 2.2, 0, r); cypress(g, 0.12, -0.1, 0.3); cypress(g, -0.12, -0.1, 0.34);
  if (flat) { umbrella(g, 0.33, 0, pickr(r, UMB), hf + 0.016); hedge(g, 0.33, -0.1, 0.16, 0.1, 0.03, hf + 0.016); }
};

// R4/R5: residential towers in many shapes. lux = glassy Riviera flats, else Hong Kong estates
K.resi = (g, r, o) => {
  const H = o.h + r() * (o.hv ?? 0.6), sh = o.shape, lux = o.lux ?? r() < 0.45, fh = 0.088;
  const base = pickr(r, lux ? LUXW : PASTEL.concat(HKWALL)), accent = pickr(r, ACCENT), lit = pickr(r, ['#ffe9a8', '#bfe4ff', '#ffd0e0', '#c8ffd8']);
  const skin = (x = {}) => lux ? ['curtain', { glass: pickr(r, GLASS), frame: base, fh, cpu: 12, ...x }] : ['punched', { base, bal: r() < 0.6, ac: 0.3, laundry: 0.12, fh, cpu: 13, grime: 0.4, wide: r() < 0.4, stripe: pickr(r, [0, 0, 5, 6]), accent, rail: '#dfe2e4', ...x }];
  const blk = (w, h, d, x, y, z, sk = skin()) => fbox(g, w, h, d, x, y, z, sk[0], sk[1], r, '#9a968e');
  const pod = o.pod === false ? 0 : 0.12 + r() * 0.1, wh = std('#f4f2ec');
  if (pod) {
    fbox(g, 0.94, pod, 0.94, 0, 0, 0, 'ribbon', { base: lux ? '#5a5650' : '#4b4f57', glass: '#ffe2b0', pod: lux ? 1 : 2, fh: pod / (lux ? 1.2 : 2.2) }, r, lux ? '#8fa88a' : '#9aa49a');
    if (lux) for (let k = 0; k < 4; k++) { tree(g, -0.4 + k * 0.27, 0.42, 0.7, pod, r); tree(g, 0.42, -0.4 + k * 0.27, 0.7, pod, r); } else blades(g, 0.85, 0.85, 0.02, 3, r);
  }
  let top = pod + H, s = 0.24, cx = 0, cz = 0, cr = o.crown || pickr(r, lux ? ['garden', 'lantern', 'dome', 'halo', 'slant', 'tiara'] : ['roof', 'mast', 'dmast', 'heli', 'fins', 'lantern']);
  if (sh === 'needle') {   // ultra-slender
    s = 0.13 + r() * 0.025; blk(s * 2, H, s * 2, 0, pod, 0);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(g, box(0.022, H + 0.1, 0.022), wh, a * s, pod + (H + 0.1) / 2, b * s);
    for (let y = pod + 0.9; y < top - 0.3; y += 0.9 + r() * 0.3) add(g, box(s * 2 + 0.02, 0.035, s * 2 + 0.02), std('#5d6470'), 0, y, 0);
    for (const b of [-1, 1]) { add(g, box(s * 2, 0.012, 0.012), wh, 0, top + 0.094, b * s); add(g, box(0.012, 0.012, s * 2), wh, b * s, top + 0.094, 0); }
    if (!o.crown) cr = pickr(r, ['spire', 'lantern', 'mast']); s *= 0.8;
  } else if (sh === 'stack') {   // offset boxes with garden gaps
    const n = Math.max(3, Math.round(H / 0.7)), bh = H / n; let y = pod, px = 0, pz = 0;
    for (let k = 0; k < n; k++) {
      const w = 0.5 + r() * 0.1, d = 0.5 + r() * 0.1, ox = (k % 2 ? 1 : -1) * (0.04 + r() * 0.05), oz = ((k >> 1) % 2 ? 1 : -1) * (0.04 + r() * 0.05);
      if (k) { add(g, box(0.4, 0.035, 0.4), std('#3a3f47'), 0, y - 0.0175, 0); if (ox < px) tree(g, px + 0.22, pz, 0.6, y - 0.035, r); if (oz < pz) tree(g, px, pz + 0.22, 0.6, y - 0.035, r); }
      blk(w, bh - 0.035, d, ox, y, oz); y += bh; px = ox; pz = oz;
    }
    top = y - 0.035; cx = px; cz = pz; s = 0.22;
  } else if (sh === 'tubes') {   // bundled tubes of different heights, the tallest at the back
    const q = 0.3, mid = r() < 0.5 ? [0.84, 0.7] : [0.7, 0.84], round = o.round ?? (lux && r() < 0.5);
    for (const [a, b, f] of [[-1, -1, 1], [-1, 1, mid[0]], [1, -1, mid[1]], [1, 1, 0.5 + r() * 0.1]]) {
      const h = H * f, x = a * q * 0.51, z = b * q * 0.51, sk = skin();
      if (round) fprism(g, q * 0.56, q * 0.56, h, 20, x, pod, z, sk[0], sk[1], r); else blk(q, h, q, x, pod, z, sk);
      if (f < 1) { if (r() < 0.6) { hedge(g, x, z, q * 0.6, q * 0.6, 0.02, pod + h); tree(g, x, z, 0.7, pod + h, r); } else rooftop(at(g, x, z), q, q, pod + h, r, 2); }
    }
    cx = cz = -q * 0.51; s = q * 0.5;
  } else if (sh === 'wavy') {   // rippling balcony plates round a glass core
    const sk = lux ? skin() : ['curtain', { glass: pickr(r, GLASS), frame: base, fh, cpu: 12 }]; blk(0.46, H, 0.46, 0, pod, 0, sk);
    const ph = r() * 6, fq = 0.3 + r() * 0.35, geo = box(1, 0.014, 1), tw = r() < 0.5 ? 0.14 : 0;
    for (let y = pod + fh, k = 0; y < top; y += fh, k++) { const a = Math.sin(k * fq + ph), b = Math.cos(k * fq * 1.3 + ph), m = add(g, geo, wh, a * 0.015, y, b * 0.015); m.scale.set(0.54 + a * 0.05, 1, 0.54 + b * 0.05); m.rotation.y = a * tw; }
    s = 0.24;
  } else if (sh === 'forest') {   // vertical forest: staggered balconies carrying trees
    fbox(g, 0.5, H, 0.5, 0, pod, 0, 'punched', { base: pickr(r, ['#4a4f55', '#5a5650', '#3f4a4f', '#6a6258', '#e9e4da', '#d8d2c4']), wide: true, fh, cpu: 12 }, r);
    for (let y = pod + fh * 2, k = 0; y < top - 0.06; y += fh * 2, k++) for (let j = 0; j < 2; j++) {
      const t = ((k + j * 2) % 4) * 0.11 - 0.165;
      add(g, box(0.15, 0.014, 0.07), wh, t, y, 0.28); tree(g, t + (r() - 0.5) * 0.06, 0.285, 0.5 + r() * 0.25, y, r);
      add(g, box(0.07, 0.014, 0.15), wh, 0.28, y, -t); tree(g, 0.285, -t + (r() - 0.5) * 0.06, 0.5 + r() * 0.25, y, r);
    }
    cr = o.crown || 'garden'; s = 0.25;
  } else if (sh === 'bridges') {   // three slim towers tied by sky bridges
    const hs = r() < 0.5 ? [0.84, 1, 0.92] : [0.92, 1, 0.8], q = 0.31, w = 0.22;
    [[-q, q], [0, 0], [q, -q]].forEach(([x, z], k) => { blk(w, H * hs[k], w, x, pod, z); if (k !== 1) { rooftop(at(g, x, z), w, w, pod + H * hs[k], r, 2); light(g, x, pod + H * hs[k] + 0.05, z); } });
    for (const f of [0.42 + r() * 0.1, 0.72]) for (const sg of [-1, 1]) fbox(g, 0.24, 0.07, 0.09, sg * q / 2, pod + H * f, -sg * q / 2, 'glass', { glass: '#8fb4c9', frame: '#e8e8e4', fh: 0.07 }, r, '#e8e8e4').rotation.y = Math.PI / 4;
    s = w / 2;
  } else if (sh === 'gate') {   // a slab with a hole through it for the dragon to pass
    const w = 0.9, d = 0.36, z = -0.08, sk = skin(), holes = H > 3.3 ? 2 : 1; let y = pod;
    for (let k = 0; k < holes; k++) {
      const hw = 0.26 + r() * 0.12, hx = holes === 2 ? (k ? 0.18 : -0.18) : (r() - 0.5) * 0.2, y1 = y + (pod + H - y) * (holes === 2 && !k ? 0.22 : 0.4) , y2 = y1 + Math.min(0.8, H * 0.22) + r() * 0.15, lw = w / 2 + hx - hw / 2, rw = w / 2 - hx - hw / 2;
      blk(w, y1 - y, d, 0, y, z, sk); blk(lw, y2 - y1, d, -w / 2 + lw / 2, y1, z, sk); blk(rw, y2 - y1, d, w / 2 - rw / 2, y1, z, sk);
      add(g, box(hw, 0.014, d), std(accent), hx, y1 + 0.007, z); add(g, box(hw, 0.014, d), std(accent), hx, y2 - 0.007, z); for (const sg of [-1, 1]) add(g, box(0.014, y2 - y1, d), std(accent), hx + sg * (hw / 2 - 0.007), (y1 + y2) / 2, z);
      tree(g, hx - 0.04, z + 0.08, 0.8, y1 + 0.014, r); tree(g, hx + 0.05, z - 0.05, 0.6, y1 + 0.014, r); y = y2;
    }
    blk(w, pod + H - y, d, 0, y, z, sk); cz = z; s = 0.17; if (!o.crown && cr === 'dome') cr = 'garden';
  } else if (sh === 'sail') {   // curved sail profile against a mast
    const d = 0.34, z = -0.04, n = Math.max(9, Math.round(H / 0.17)), bh = H / n, x0 = -0.44, sk = lux ? skin() : ['curtain', { glass: pickr(r, GLASS), frame: '#f4f2ec', fh, cpu: 12 }], wf = t => 0.13 + 0.74 * Math.sin(Math.PI * (0.3 + 0.7 * t)); let pw = 0;
    for (let k = 0; k < n; k++) { const w = wf((k + 0.5) / n); blk(w, bh, d, x0 + w / 2, pod + k * bh, z, sk); if (k) rod(g, [x0 + pw, pod + (k - 0.5) * bh, z + d / 2], [x0 + w, pod + (k + 0.5) * bh, z + d / 2], 0.009, wh); pw = w; }
    add(g, box(0.03, H + 0.25, 0.03), wh, x0 + 0.015, pod + (H + 0.25) / 2, z + d / 2 - 0.015); rod(g, [x0 + 0.015, top + 0.25, z + d / 2 - 0.015], [x0 + 0.015, top + 0.6, z + d / 2 - 0.015], 0.007, std('#c9ced6', { m: 0.6, r: 0.35 })); light(g, x0 + 0.015, top + 0.6, z + d / 2 - 0.015);
    return;
  } else { blk(0.5, H, 0.5, 0, pod, 0); }
  crown(at(g, cx, cz), cr, s, top, r, lit);
};

// ================================================================ more commercial styles
const AWN = ['#c0392b', '#2e6da4', '#2f7d5b', '#d4a017', '#e06a8a'], WARM = '#ffd98a';
const warm = () => std('#ffe9c4', { e: 1, ei: 0.4 });
const lamp = (g, x, z, h, col, y = 0) => { rod(g, [x, y, z], [x, y + h, z], 0.004, std('#5a5f66')); add(g, new THREE.SphereGeometry(0.012, 6, 5), std(col, { e: 1 }), x, y + h, z, col); };
function lanterns(g, a, b, n, r, cols = NEON) {   // a string of lights between two points
  rod(g, a, b, 0.002, std('#444'));
  for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, c = pickr(r, cols); add(g, new THREE.SphereGeometry(0.011, 6, 5), std(c, { e: 1 }), a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 0.012, a[2] + (b[2] - a[2]) * t, c); }
}
// C1: food kiosks and a truck round a few tables
K.kiosks = (g, r) => {
  const spots = [[-0.28, -0.28], [0.12, -0.3], [-0.3, 0.1], [0.3, 0.02]], cols = PASTEL.concat(RIVIERA), n = 3 + (r() < 0.5);
  for (let k = 0; k < n; k++) {
    const [x, z] = spots[k], t = r(), col = pickr(r, cols), nc = pickr(r, NEON), ac = pickr(r, AWN);
    if (t < 0.35) {
      add(g, new THREE.CylinderGeometry(0.085, 0.085, 0.09, 12), std(col), x, 0.045, z); add(g, new THREE.CylinderGeometry(0.087, 0.087, 0.035, 12), warm(), x, 0.062, z, WARM);
      add(g, new THREE.ConeGeometry(0.13, 0.08, 12), std(ac), x, 0.13, z); add(g, new THREE.SphereGeometry(0.018, 8, 6), std(nc, { e: 1 }), x, 0.18, z, nc);
    } else if (t < 0.7) {
      add(g, box(0.19, 0.11, 0.15), std(col), x, 0.055, z); add(g, box(0.14, 0.04, 0.004), warm(), x, 0.07, z + 0.077, WARM); add(g, box(0.004, 0.04, 0.1), warm(), x + 0.097, 0.07, z, WARM);
      awning(g, x, z + 0.105, 0.19, 0.105, ac, false); add(g, box(0.2, 0.012, 0.16), std('#f2f2ee'), x, 0.116, z); billboard(g, x, 0.122, z, 0.15, 0.05, nc, false);
    } else {
      add(g, box(0.2, 0.09, 0.1), std(col), x, 0.07, z); add(g, box(0.06, 0.065, 0.1), std('#f2f2ee'), x + 0.13, 0.0575, z); add(g, box(0.004, 0.03, 0.08), std('#3d4652'), x + 0.161, 0.07, z);
      for (const wx of [-0.06, 0.12]) add(g, new THREE.CylinderGeometry(0.02, 0.02, 0.104, 10), std('#2d3138'), x + wx, 0.02, z).rotation.x = Math.PI / 2;
      add(g, box(0.12, 0.035, 0.004), warm(), x - 0.02, 0.08, z + 0.052, WARM); awning(g, x - 0.02, z + 0.08, 0.14, 0.105, ac, false);
    }
  }
  for (let k = 0; k < 4; k++) umbrella(g, -0.08 + k * 0.14 + r() * 0.05, 0.24 + (k % 2) * 0.12 + r() * 0.04, pickr(r, UMB));
  const P = [[-0.44, 0.17, 0.44], [0.44, 0.17, 0.44], [0.44, 0.17, -0.44]]; for (const p of P) rod(g, [p[0], 0, p[2]], p, 0.004, std('#5a5f66'));
  lanterns(g, P[0], P[1], 7, r); lanterns(g, P[1], P[2], 7, r); if (r() < 0.5) tree(g, 0.36, -0.36, 1, 0, r);
};
// C1: corner cafe, awnings on both streets, tables on the terrace
K.cafe = (g, r) => {
  const base = pickr(r, RIVIERA.concat(PASTEL)), two = r() < 0.5, fh = 0.12, h = fh * (two ? 2 : 1) + 0.02, w = 0.5 + r() * 0.08, d = 0.44 + r() * 0.08, x = -0.45 + w / 2, z = -0.45 + d / 2, ac = pickr(r, AWN), nc = pickr(r, NEON);
  fbox(g, w, h, d, x, 0, z, two ? 'belle' : 'ribbon', { base, shut: pickr(r, SHUT), glass: '#e9dcc0', pod: 1, fh: two ? fh + 0.01 : h, cpu: 10, podCol: '#4a4038' }, r, '#c9c3b6');
  add(g, box(w + 0.02, 0.016, d + 0.02), std('#f2f2ee'), x, h + 0.008, z);
  for (let k = 0; k < 3; k++) { awning(g, x - w / 2 + w * (k + 0.5) / 3, z + d / 2 + 0.03, w / 3 - 0.02, 0.1, ac, false); awning(g, x + w / 2 + 0.03, z - d / 2 + d * (k + 0.5) / 3, d / 3 - 0.02, 0.1, ac, true); }
  if (r() < 0.5) billboard(g, x, h + 0.016, z + d / 2 - 0.03, w * 0.6, 0.06, nc, false); else add(g, box(0.012, 0.14, 0.06), std(nc, { e: 1, ei: 0.55 }), x + w / 2 + 0.03, h + 0.02, z + d / 2 - 0.05, nc);
  if (two) { hedge(g, x, z + d / 2 - 0.02, w, 0.03, 0.025, h + 0.016); for (let k = 0; k < 2; k++) umbrella(g, x - 0.12 + k * 0.22, z, pickr(r, UMB), h + 0.016); } else rooftop(at(g, x, z), w * 0.7, d * 0.7, h + 0.016, r, 3);
  const dk = std(pickr(r, ['#b98a5e', '#d8cdb8', '#c9a27a'])); add(g, box(0.9, 0.008, 0.9 - d - 0.06), dk, 0, 0.004, 0.45 - (0.9 - d - 0.06) / 2); add(g, box(0.9 - w - 0.06, 0.008, d + 0.06), dk, 0.45 - (0.9 - w - 0.06) / 2, 0.004, -0.45 + (d + 0.06) / 2);
  const uc = r() < 0.6 ? [pickr(r, UMB)] : UMB;
  for (let k = 0; k < 5; k++) umbrella(g, -0.36 + k * 0.17, z + d / 2 + 0.16 + (k % 2) * 0.12, pickr(r, uc));
  for (let k = 0; k < 2; k++) umbrella(g, x + w / 2 + 0.16, -0.36 + k * 0.2, pickr(r, uc));
  hedge(g, -0.2, 0.455, 0.4, 0.025, 0.03); hedge(g, 0.455, -0.15, 0.025, 0.4, 0.03); lamp(g, 0.42, 0.42, 0.13, '#ffe9a8');
};
// C1: neighbourhood cinema with a lit marquee
K.cinema = (g, r) => {
  const base = pickr(r, ['#f1c7c7', '#f4ead9', '#bfe0d0', '#e9a58d', '#d7cdea', '#f7efc9', '#bcd3ea']), nc = pickr(r, NEON), nc2 = pickr(r, NEON), h = 0.2 + r() * 0.07, w = 0.8, d = 0.64, z = -0.11, f = z + d / 2;
  add(g, box(w, h, d), std(base), 0, h / 2, z); add(g, box(w * 0.7, 0.045, 0.05), std(base), 0, h + 0.022, f - 0.025); add(g, box(w * 0.4, 0.045, 0.05), std(base), 0, h + 0.067, f - 0.025);
  for (const y of [h * 0.62, h * 0.8]) add(g, box(w + 0.008, 0.01, d + 0.008), std(nc, { e: 1 }), 0, y, z, nc);
  add(g, box(0.5, 0.04, 0.13), std('#f6f2e8', { e: 1, ei: 0.3 }), 0, 0.115, f + 0.065, '#ffe9a8'); add(g, box(0.51, 0.012, 0.14), std(nc2, { e: 1 }), 0, 0.14, f + 0.065, nc2);
  add(g, box(0.36, 0.085, 0.004), std(WARM, { e: 1, ei: 0.4 }), 0, 0.045, f + 0.002, WARM);
  for (const x of [-0.32, 0.32]) { const pc = pickr(r, NEON); add(g, box(0.09, 0.1, 0.004), std(pc, { e: 1, ei: 0.3 }), x, 0.075, f + 0.002, pc); }
  for (let k = 0; k < 3; k++) { const pc = pickr(r, NEON); add(g, box(0.004, 0.09, 0.11), std(pc, { e: 1, ei: 0.3 }), w / 2 + 0.002, 0.08, z - 0.2 + k * 0.2, pc); }
  add(g, box(0.02, 0.2 + r() * 0.06, 0.07), std(nc, { e: 1, ei: 0.55 }), w / 2 - 0.08, h + 0.08, f + 0.04, nc);
  rooftop(at(g, 0, z - 0.08), w * 0.7, d * 0.5, h, r, 3);
  tree(g, -0.38, 0.38, 0.9, 0, r); lamp(g, 0.36, 0.4, 0.12, '#ffe9a8');
};
// C1: arcaded gallery of shops, sometimes with a clock tower
K.arcade = (g, r) => {
  const base = pickr(r, RIVIERA), rc = pickr(r, ROOFC), fh = 0.13, two = r() < 0.55, L = r() < 0.6, h = fh * (two ? 2 : 1), flat = r() < 0.35, op = { base, px: 16, fh, cpu: 9, lit: true, shut: pickr(r, SHUT) };
  const wing = (w, d, x, z) => { fbox(g, w, h, d, x, 0, z, 'arch', op, r, '#d8cdb8'); if (flat) add(g, box(w + 0.014, 0.02, d + 0.014), std('#f2f2ee'), x, h + 0.01, z); else hipRoof(g, w + 0.04, d + 0.04, 0.07, x, h, z, rc); };
  wing(0.88, 0.32, 0, -0.27); if (L) wing(0.32, 0.58, -0.28, 0.15);
  if (r() < 0.6) { const tx = L ? -0.28 : 0.3, th = h + 0.13; fbox(g, 0.15, th, 0.15, tx, 0, -0.27, 'punched', { base, fh: th, cpu: 7, shut: op.shut }, r); hipRoof(g, 0.18, 0.18, 0.09, tx, th, -0.27, rc); add(g, new THREE.CylinderGeometry(0.04, 0.04, 0.006, 14), std('#f6f2e8', { e: 1, ei: 0.3 }), tx, th - 0.06, -0.192, '#ffe9c4').rotation.x = Math.PI / 2; }
  const px = L ? 0.16 : 0, pz = 0.2;
  if (r() < 0.5) { add(g, new THREE.CylinderGeometry(0.08, 0.085, 0.025, 14), std('#d8d2c6'), px, 0.012, pz); add(g, new THREE.CylinderGeometry(0.068, 0.068, 0.004, 14), std('#4fb6d8', { r: 0.2 }), px, 0.027, pz); rod(g, [px, 0.02, pz], [px, 0.07, pz], 0.007, std('#d8d2c6')); } else for (let k = 0; k < 3; k++) umbrella(g, px - 0.12 + k * 0.13, pz + (k % 2) * 0.1, pickr(r, UMB));
  palm(g, 0.38, 0.38, 0.2 + r() * 0.06); if (r() < 0.6) palm(g, L ? 0.4 : -0.38, L ? -0.02 : 0.38, 0.18); lamp(g, 0.1, 0.42, 0.12, '#ffe9a8'); lamp(g, 0.42, 0.1, 0.12, '#ffe9a8');
};
// C1: petrol station, canopy over the pumps, a small shop
K.petrol = (g, r) => {
  const cc = pickr(r, ['#d9473c', '#2e6da4', '#2f7d5b', '#e0a030', '#7a4fb0']), nc = pickr(r, NEON), cw = 0.58, cd = 0.4, cx = 0.1, cz = 0.14, ch = 0.2;
  add(g, box(cw, 0.03, cd), std('#f2f2ee'), cx, ch, cz); add(g, box(cw + 0.01, 0.018, cd + 0.01), std(cc, { e: 1, ei: 0.25 }), cx, ch, cz, cc);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(g, box(0.02, ch, 0.02), std('#e8e8e4'), cx + a * cw * 0.36, ch / 2, cz + b * cd * 0.25);
  for (const b of [-1, 1]) { add(g, box(cw * 0.8, 0.014, 0.05), std('#b9b3a6'), cx, 0.007, cz + b * cd * 0.25); for (const a of [-1, 1]) { add(g, box(0.03, 0.06, 0.026), std(cc), cx + a * 0.1, 0.044, cz + b * cd * 0.25); add(g, box(0.02, 0.016, 0.028), std('#ffffff', { e: 1 }), cx + a * 0.1, 0.06, cz + b * cd * 0.25, '#bfe4ff'); } }
  car(g, cx - 0.05 + r() * 0.1, cz, pickr(r, CARS), true); if (r() < 0.6) car(g, cx + 0.05, cz + cd * 0.5 + 0.02, pickr(r, CARS), true);
  fbox(g, 0.5, 0.13, 0.22, -0.18, 0, -0.32, 'ribbon', { base: '#f2f2ee', glass: '#ffe2b0', pod: 1, fh: 0.13 }, r); add(g, box(0.52, 0.03, 0.24), std(cc), -0.18, 0.145, -0.32); billboard(g, -0.18, 0.16, -0.32, 0.26, 0.06, nc, false);
  add(g, box(0.08, 0.3, 0.02), std('#f2f2ee'), 0.4, 0.15, 0.44); add(g, box(0.07, 0.07, 0.024), std(cc, { e: 1, ei: 0.4 }), 0.4, 0.25, 0.44, cc); for (let k = 0; k < 3; k++) add(g, box(0.06, 0.03, 0.024), std('#2d3138', { e: 1 }), 0.4, 0.18 - k * 0.04, 0.44, k % 2 ? '#7dff6a' : '#ffd23d');
  tree(g, 0.36, -0.36, 1, 0, r); hedge(g, -0.44, 0.1, 0.03, 0.5, 0.03); add(g, box(0.07, 0.05, 0.05), std('#8a8f96'), -0.34, 0.025, 0.1);
};
// C1: glass pavilion shops under floating roofs
K.pavilion = (g, r) => {
  const n = 2 + (r() < 0.6), spots = [[-0.2, -0.2], [0.22, 0.04], [-0.16, 0.28]], hex = r() < 0.5, green = r() < 0.4;
  for (let k = 0; k < n; k++) {
    const [x, z] = spots[k], rad = (k === 0 ? 0.18 : 0.13) + r() * 0.03, h = 0.12 + r() * 0.05 + (k === 0 ? 0.04 : 0), nc = pickr(r, NEON), sg = hex ? 6 : 22;
    fprism(g, rad, rad, h, sg, x, 0, z, 'glass', { glass: pickr(r, GLASS), frame: '#f2f2ee', fh: h / (h > 0.16 ? 2 : 1), cpu: 7 }, r);
    add(g, new THREE.CylinderGeometry(rad + 0.05, rad + 0.05, 0.016, sg), std('#f6f4ee'), x, h + 0.008, z);
    add(g, new THREE.CylinderGeometry(rad + 0.052, rad + 0.052, 0.006, sg), std(nc, { e: 1 }), x, h + 0.004, z, nc);
    if (green) add(g, new THREE.CylinderGeometry(rad * 0.9, rad * 0.9, 0.012, sg), std('#6aa558', { r: 1 }), x, h + 0.02, z); else add(g, new THREE.ConeGeometry(rad * 0.7, 0.05, sg), std('#e4e0d6'), x, h + 0.04, z);
  }
  add(g, new THREE.CylinderGeometry(0.1, 0.1, 0.006, 20), std('#d8cdb8'), 0.26, 0.003, 0.32); umbrella(g, 0.2, 0.32, pickr(r, UMB)); umbrella(g, 0.32, 0.26, pickr(r, UMB)); umbrella(g, 0.3, -0.34, pickr(r, UMB));
  palm(g, 0.4, 0.42, 0.2); tree(g, -0.4, 0.42, 0.8, 0, r); hedge(g, 0.1, -0.44, 0.5, 0.03, 0.03); lamp(g, 0.44, 0.1, 0.12, '#ffe9a8'); lamp(g, 0, 0.44, 0.12, '#ffe9a8');
};
// C1: noodle bar under a giant neon sign
K.noodle = (g, r, o) => {
  const col = pickr(r, ['#a0362e', '#2f4f7a', '#3d3a38', '#2f7d5b', '#8a4a3a', '#5a3d6a']), nc = pickr(r, NEON), nc2 = pickr(r, NEON.filter(c => c !== nc)), w = 0.56, d = 0.36, h = 0.12, x = -0.13, z = -0.22, f = z + d / 2;
  add(g, box(w, h, d), std(col), x, h / 2, z); add(g, box(w + 0.03, 0.012, d + 0.05), std('#8a8f96'), x, h + 0.006, z + 0.01);
  add(g, box(w * 0.85, 0.05, 0.004), warm(), x, 0.075, f + 0.002, WARM); add(g, box(0.004, 0.05, d * 0.75), warm(), x + w / 2 + 0.002, 0.075, z, WARM);
  for (let k = 0; k < 5; k++) add(g, box(0.07, 0.024, 0.006), std(k % 2 ? '#f2f2ee' : nc2), x - w * 0.34 + k * w * 0.17, 0.103, f + 0.006);
  add(g, box(w * 0.85, 0.008, 0.045), std('#b98a5e'), x, 0.048, f + 0.024); for (let k = 0; k < 5; k++) add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.03, 8), std('#d9473c'), x - w * 0.34 + k * w * 0.17, 0.015, f + 0.075);
  const vx = x - w * 0.3, vz = z - d * 0.2; add(g, new THREE.CylinderGeometry(0.02, 0.02, 0.1, 8), std('#9aa0a8', { m: 0.4 }), vx, h + 0.05, vz); if (o.smoke !== false) smoke(g, vx, h + 0.1, vz);
  const sy = h + 0.07, sh = 0.17 + r() * 0.05, sw = 0.46; for (const a of [-1, 1]) rod(g, [x + a * sw * 0.4, h, f - 0.06], [x + a * sw * 0.4, sy + sh, f - 0.06], 0.006, std('#5a5f66'));
  add(g, box(sw + 0.02, sh + 0.02, 0.014), std('#2d3138'), x, sy + sh / 2, f - 0.05); add(g, box(sw, sh, 0.008), std(nc, { e: 1, ei: 0.5 }), x, sy + sh / 2, f - 0.04, nc);
  for (let k = 0; k < 3; k++) add(g, box(sh * 0.55, sh * 0.6, 0.006), std(nc2, { e: 1, ei: 0.6 }), x - sw * 0.3 + k * sw * 0.3, sy + sh / 2, f - 0.034, nc2);
  add(g, box(0.012, 0.2, 0.07), std(nc2, { e: 1, ei: 0.55 }), x + w / 2 + 0.03, h + 0.07, z, nc2);
  const P = [[x - w / 2, h, f + 0.02], [-0.42, 0.14, 0.42], [0.42, 0.14, 0.42], [x + w / 2, h, f + 0.02]]; rod(g, [-0.42, 0, 0.42], P[1], 0.004, std('#5a5f66')); rod(g, [0.42, 0, 0.42], P[2], 0.004, std('#5a5f66'));
  const red = ['#ff4d4d', '#ff7b2e', '#ffd23d']; lanterns(g, P[0], P[1], 5, r, red); lanterns(g, P[1], P[2], 7, r, red); lanterns(g, P[2], P[3], 5, r, red);
  for (let k = 0; k < 3; k++) { const tx = -0.2 + k * 0.24, tz = 0.24 + (k % 2) * 0.1; add(g, new THREE.CylinderGeometry(0.035, 0.035, 0.006, 10), std('#e8e4da'), tx, 0.04, tz); rod(g, [tx, 0, tz], [tx, 0.04, tz], 0.005, std('#888')); }
  add(g, box(0.06, 0.05, 0.06), std('#3b8fd9'), 0.36, 0.025, -0.3); add(g, box(0.06, 0.05, 0.06), std('#e0a030'), 0.36, 0.075, -0.3);
};

// C2: vaulted market hall
K.markethall = (g, r) => {
  const brick = r() < 0.35, base = brick ? pickr(r, BRICK) : pickr(r, ['#e8d4a8', '#f3e2c0', '#d9c3a0', '#f4efe4', '#efd6b8']), rc = pickr(r, ['#7aa39a', '#5d6470', '#8fb4c9', '#a8553a', '#6c8f7a']), alongX = r() < 0.5, L = 0.86, W = 0.54 + r() * 0.08, wh = 0.22 + r() * 0.08, vh = 0.2 + r() * 0.1, c = -0.1;
  const x = alongX ? 0 : c, z = alongX ? c : 0;
  fbox(g, alongX ? L : W, wh, alongX ? W : L, x, 0, z, 'arch', { base, px: 16, fh: wh, cpu: 7, lit: true }, r);
  vault(g, W, L, vh, x, wh, z, std(rc, { m: 0.3, r: 0.5 }), base, alongX);
  add(g, box(alongX ? L * 0.92 : 0.07, 0.014, alongX ? 0.07 : L * 0.92), std('#cfe8f4', { e: 1, ei: 0.2 }), x, wh + vh, z, '#ffe9c4');   // ridge skylight
  for (const s of [-1, 1]) add(g, box(alongX ? L * 0.92 : 0.03, 0.01, alongX ? 0.03 : L * 0.92), std('#cfe8f4', { e: 1, ei: 0.2 }), x + (alongX ? 0 : s * W * 0.25), wh + vh * 0.87, z + (alongX ? s * W * 0.25 : 0), '#ffe9c4');
  vault(g, W * 0.62, 0.008, vh * 0.66, alongX ? L / 2 + 0.003 : x, wh + 0.01, alongX ? z : L / 2 + 0.003, std('#ffe9c4', { e: 1, ei: 0.35 }), std('#f2f2ee'), alongX, '#ffe9c4');   // fan window
  const tarps = ['#e04a4a', '#3d7bd9', '#e8c547', '#3aa58a', '#f2f2ee', '#ff7b2e'];
  for (let k = 0; k < 4; k++) { const p = -0.33 + k * 0.22, sx = alongX ? p : c + W / 2 + 0.12, sz = alongX ? c + W / 2 + 0.12 : p; add(g, box(alongX ? 0.15 : 0.1, 0.045, alongX ? 0.1 : 0.15), std('#b9a888'), sx, 0.022, sz); add(g, box(alongX ? 0.18 : 0.14, 0.01, alongX ? 0.14 : 0.18), std(pickr(r, tarps)), sx, 0.095, sz); for (const a of [-1, 1]) rod(g, [sx + a * 0.06, 0, sz + a * 0.05], [sx + a * 0.06, 0.095, sz + a * 0.05], 0.003, std('#888')); }
  for (let k = 0; k < 3; k++) add(g, box(0.05, 0.04, 0.05), std(pickr(r, ['#b98a5e', '#3b8fd9', '#3aa58a'])), alongX ? 0.38 - k * 0.06 : 0.36, 0.02, alongX ? 0.4 : 0.4 - k * 0.06);
};
// C2: seafront hotel slab with a roof sign and a pool terrace
K.hotel = (g, r, o) => {
  const base = pickr(r, RIVIERA.concat(['#f6f4ee', '#f4ead9'])), fh = 0.1, floors = (o.floors || 6) + (r() * 3 | 0), h = floors * fh, w = 0.86, d = 0.36, z = -0.24, nc = pickr(r, NEON), lux = r() < 0.5, f = z + d / 2;
  fbox(g, w, h, d, 0, 0, z, lux ? 'curtain' : 'punched', lux ? { glass: pickr(r, GLASS), frame: base, fh, cpu: 12, pod: 1 } : { base, bal: true, wide: true, shut: pickr(r, SHUT), fh, cpu: 12, pod: 1, rail: '#f2f2ee' }, r);
  balconies(g, w, d, fh, h, fh, '#f4f2ec', 0, z); add(g, box(w + 0.02, 0.02, d + 0.02), std('#f2f2ee'), 0, h + 0.01, z);
  const n = 4 + (r() * 3 | 0), lw = 0.1; add(g, box(n * lw + 0.02, 0.008, 0.008), std('#5a5f66'), 0, h + 0.05, f - 0.045); for (const a of [-1, 1]) rod(g, [a * n * lw * 0.4, h + 0.02, f - 0.045], [a * n * lw * 0.4, h + 0.16, f - 0.045], 0.005, std('#5a5f66'));
  for (let k = 0; k < n; k++) add(g, box(lw * 0.72, 0.1, 0.012), std(nc, { e: 1, ei: 0.55 }), (k - (n - 1) / 2) * lw, h + 0.11, f - 0.035, nc);
  add(g, box(0.3, 0.02, 0.14), std('#c9a54a'), 0.2, 0.11, f + 0.07); for (const a of [-1, 1]) rod(g, [0.2 + a * 0.13, 0, f + 0.13], [0.2 + a * 0.13, 0.11, f + 0.13], 0.005, std('#c9a54a')); add(g, box(0.2, 0.08, 0.004), std(WARM, { e: 1, ei: 0.4 }), 0.2, 0.04, f + 0.002, WARM);
  add(g, box(0.5, 0.01, 0.34), std('#d8cdb8'), -0.2, 0.005, 0.24); pool(g, -0.2, 0.26, 0.3, 0.14); for (let k = 0; k < 3; k++) umbrella(g, -0.38 + k * 0.17, 0.1, pickr(r, UMB));
  palm(g, 0.38, 0.38, 0.24); palm(g, 0.14, 0.4, 0.2); hedge(g, -0.2, 0.455, 0.5, 0.025, 0.03);
  rooftop(at(g, -0.1, z - 0.05), w * 0.6, d * 0.5, h + 0.02, r, 3);
  for (const a of [-1, 1]) { rod(g, [a * 0.4, h + 0.02, z - 0.1], [a * 0.4, h + 0.2, z - 0.1], 0.004, std('#ccc')); add(g, box(0.05, 0.03, 0.004), std(pickr(r, ['#d9473c', '#3d7bd9', '#f2f2ee'])), a * 0.4 + 0.025, h + 0.185, z - 0.1); }
};
// C2: multi-storey car park with a spiral ramp
K.carpark = (g, r, o) => {
  const base = pickr(r, ['#d8d4ca', '#cfc9bd', '#e4e0d6', '#c4c8cc']), accent = pickr(r, ACCENT), fh = 0.11, lv = (o.levels || 4) + (r() * 3 | 0), h = lv * fh, w = 0.64, d = 0.86, x = -0.12, op = { base, accent, fh, cpu: 10 };
  fbox(g, w, h, d, x, 0, 0, 'deck', op, r, '#8f8f8c');
  for (const [a, b, c, e] of [[w, 0.02, 0, d / 2 - 0.01], [w, 0.02, 0, -d / 2 + 0.01], [0.02, d, w / 2 - 0.01, 0], [0.02, d, -w / 2 + 0.01, 0]]) add(g, box(a, 0.03, b), std(base), x + c, h + 0.015, e);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) if (i !== 1 && r() < 0.55) car(g, x - 0.2 + i * 0.2, -0.32 + j * 0.16, pickr(r, CARS), true, h);
  lamp(g, x, -0.2, 0.1, '#ffe9a8', h); lamp(g, x, 0.2, 0.1, '#ffe9a8', h);
  fprism(g, 0.16, 0.16, h, 18, 0.3, 0, 0.26, 'deck', op, r, '#8f8f8c'); add(g, new THREE.CylinderGeometry(0.06, 0.06, h + 0.04, 12), std(base), 0.3, (h + 0.04) / 2, 0.26);
  const ch = h + 0.12; add(g, box(0.17, ch, 0.17), std(accent), 0.3, ch / 2, -0.24); add(g, box(0.004, 0.09, 0.09), std('#2e6da4', { e: 1 }), 0.387, ch - 0.07, -0.24, '#4d9bff'); add(g, box(0.09, 0.09, 0.004), std('#2e6da4', { e: 1 }), 0.3, ch - 0.07, -0.153, '#4d9bff');
  add(g, box(0.004, ch * 0.7, 0.03), std('#3d4652'), 0.387, ch * 0.4, -0.24, '#ffe9c4');
  tree(g, 0.36, 0, 0.9, 0, r);
};
// C2: theatre with a columned portico and a fly tower
K.theatre = (g, r) => {
  const base = pickr(r, ['#f4efe4', '#f3e2c0', '#efe6d4', '#f2d0c4', '#e9e4da', '#eab4ae']), rc = pickr(r, ['#7aa39a', '#5d6470', '#b8914a', '#8a4a3a']), w = 0.74, hh = 0.34 + r() * 0.08, wh = std('#f6f4ee'), dome = r() < 0.5, ft = hh + 0.24 + r() * 0.12;
  fbox(g, w, hh, 0.5, 0, 0, -0.02, 'arch', { base, px: 16, fh: hh / 2, cpu: 8, lit: true }, r, '#b9b3a6'); add(g, box(w + 0.03, 0.025, 0.53), wh, 0, hh + 0.0125, -0.02);
  if (dome) { const dm = add(g, new THREE.SphereGeometry(0.22, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), std(rc, { m: 0.35, r: 0.4 }), 0, hh + 0.025, 0.02); dm.scale.y = 0.75; rod(g, [0, hh + 0.19, 0.02], [0, hh + 0.27, 0.02], 0.006, std('#b8914a')); }
  else mansard(g, w * 0.9, 0.44, 0.09, 0, hh + 0.025, -0.02, rc);
  add(g, box(w * 0.86, ft, 0.2), std(base), 0, ft / 2, -0.36); add(g, box(w * 0.86 + 0.02, 0.025, 0.22), wh, 0, ft + 0.0125, -0.36);
  const ph = hh * 0.8; for (let k = 0; k < 6; k++) add(g, new THREE.CylinderGeometry(0.014, 0.017, ph, 8), wh, -0.25 + k * 0.1, ph / 2 + 0.02, 0.31);
  add(g, box(0.6, 0.03, 0.1), wh, 0, ph + 0.035, 0.28); gable(g, 0.6, 0.1, 0.09, 0, ph + 0.05, 0.28, '#f6f4ee', '#f6f4ee', false, 0);
  add(g, box(0.62, 0.02, 0.2), std('#d8d2c6'), 0, 0.01, 0.32); add(g, box(0.66, 0.01, 0.26), std('#d8d2c6'), 0, 0.005, 0.33);
  add(g, box(0.3, 0.1, 0.004), std(WARM, { e: 1, ei: 0.4 }), 0, 0.07, 0.232, WARM); const bc = pickr(r, ['#b3262e', '#2e4f8a', '#7a2f6a']); for (const a of [-0.2, 0.2]) add(g, box(0.05, 0.16, 0.004), std(bc), a, hh * 0.5, 0.233);
  for (let k = 0; k < 2; k++) { const pc = pickr(r, NEON); add(g, box(0.004, 0.1, 0.08), std(pc, { e: 1, ei: 0.3 }), w / 2 + 0.002, 0.09, -0.12 + k * 0.2, pc); }
  lamp(g, -0.36, 0.42, 0.1, '#ffe9a8'); lamp(g, 0.36, 0.42, 0.1, '#ffe9a8'); cypress(g, 0.42, 0.2, 0.2); cypress(g, -0.42, 0.2, 0.2);
};
// C2: department store round a glazed atrium, corner entrance drum
K.deptstore = (g, r, o) => {
  const base = pickr(r, ['#f4efe4', '#e8e4da', '#f3e2c0', '#d6dbe2', '#efe6d4', '#eab4ae']), fh = 0.12, floors = (o.floors || 4) + (r() * 2 | 0), h = floors * fh, style = pickr(r, ['deco', 'fins', 'belle']), nc = pickr(r, NEON), gm = () => std('#cfe8f4', { e: 1, ei: 0.25, m: 0.2, r: 0.3 });
  fbox(g, 0.9, h, 0.86, 0, 0, 0, style, { base, glass: style === 'fins' ? pickr(r, GLASS) : '#3d4652', frame: '#f2f2ee', shut: '#7a8a96', pod: 1, fh, cpu: 11, podCol: '#3a3d42' }, r, '#a8a39a');
  add(g, box(0.93, 0.025, 0.89), std('#f2f2ee'), 0, h + 0.0125, 0);
  if (r() < 0.5) { add(g, new THREE.CylinderGeometry(0.25, 0.25, 0.04, 20), std('#e8e4da'), -0.05, h + 0.045, -0.05); add(g, new THREE.SphereGeometry(0.23, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), gm(), -0.05, h + 0.065, -0.05, '#ffe9c4').scale.y = 0.8; rod(g, [-0.05, h + 0.24, -0.05], [-0.05, h + 0.33, -0.05], 0.006, std('#c9ced6')); }
  else vault(g, 0.32, 0.7, 0.15, -0.05, h + 0.025, -0.02, gm(), gm(), r() < 0.5, '#ffe9c4');
  const dx = 0.36, dz = 0.34, dh = h + 0.07; fprism(g, 0.13, 0.13, dh, 16, dx, 0, dz, 'glass', { glass: '#8fb4c9', frame: '#f2f2ee', fh: 0.1, cpu: 10 }, r);
  add(g, new THREE.CylinderGeometry(0.14, 0.14, 0.012, 16), std(nc, { e: 1 }), dx, dh + 0.006, dz, nc); add(g, new THREE.ConeGeometry(0.12, 0.07, 16), std('#e8e4da'), dx, dh + 0.047, dz);
  for (let k = 0; k < 3; k++) { awning(g, -0.32 + k * 0.22, 0.46, 0.18, 0.1, pickr(r, AWN), false); awning(g, 0.48, -0.32 + k * 0.22, 0.18, 0.1, pickr(r, AWN), true); }
  add(g, box(0.014, h * 0.5, 0.08), std(nc, { e: 1, ei: 0.55 }), 0.47, h * 0.62, -0.3, nc);
  for (const [a, b] of [[-0.4, -0.38], [-0.4, 0.38], [0.4, -0.38]]) { rod(g, [a, h + 0.025, b], [a, h + 0.2, b], 0.004, std('#ccc')); add(g, box(0.05, 0.03, 0.004), std(pickr(r, ['#d9473c', '#3d7bd9', '#f2f2ee', '#e8c547'])), a + 0.025, h + 0.185, b); }
};
// C2: car showroom, glass hall under a floating roof, a sign disc on a mast
K.showroom = (g, r) => {
  const gl = pickr(r, GLASS), nc = pickr(r, NEON), w = 0.68, d = 0.54, h1 = 0.24 + r() * 0.08, x = -0.09, z = -0.13, steel = std('#c9ced6', { m: 0.6, r: 0.35 }), oh = 0.15 + r() * 0.1;
  fbox(g, w, h1, d, x, 0, z, 'glass', { glass: gl, frame: '#f2f2ee', fh: h1 / 2, cpu: 5, band: 0 }, r);
  add(g, box(w + 0.1, 0.03, d + 0.1), std('#f6f4ee'), x, h1 + 0.015, z); add(g, box(w + 0.104, 0.008, d + 0.104), std(nc, { e: 1 }), x, h1 + 0.008, z, nc);
  fbox(g, w * 0.7, oh, d * 0.7, x - 0.06, h1 + 0.03, z - 0.05, 'ribbon', { base: '#e8e8e4', glass: '#3d4a5a', fh: oh / Math.round(oh / 0.1) }, r, '#b9bcc0'); rooftop(at(g, x - 0.06, z - 0.05), w * 0.5, d * 0.5, h1 + 0.03 + oh, r, 2);
  const mx = x + w * 0.36, mz = z + d * 0.3, sy = h1 + 0.03, mh = 0.26 + r() * 0.12; rod(g, [mx, sy, mz], [mx, sy + mh, mz], 0.009, steel);
  const dk = add(g, new THREE.CylinderGeometry(0.1, 0.1, 0.024, 22), std(nc, { e: 1, ei: 0.5 }), mx, sy + mh + 0.09, mz, nc); dk.rotation.set(0, -Math.PI / 4, Math.PI / 2);
  const d2 = add(g, new THREE.CylinderGeometry(0.055, 0.055, 0.03, 16), std('#ffffff', { e: 1, ei: 0.5 }), mx, sy + mh + 0.09, mz, '#ffffff'); d2.rotation.set(0, -Math.PI / 4, Math.PI / 2);
  for (let k = 0; k < 3; k++) { const cx = -0.3 + k * 0.24, cz = 0.3 + (k % 2) * 0.06; add(g, new THREE.CylinderGeometry(0.07, 0.075, 0.012, 16), std('#e8e4da'), cx, 0.006, cz); const c = at(g, cx, cz, 0.012); c.rotation.y = 0.5 + k; car(c, 0, 0, pickr(r, CARS), true); }
  car(g, 0.36, -0.1, pickr(r, CARS), false); car(g, 0.36, 0.08, pickr(r, CARS), false);
  const P = [[-0.44, 0.14, 0.44], [0.44, 0.14, 0.44]]; for (const p of P) rod(g, [p[0], 0, p[2]], p, 0.004, std('#5a5f66')); lanterns(g, P[0], P[1], 8, r, ['#ffffff', nc]);
};

// ================================================================ more industrial styles
const IND = ['#d6dbe2', '#c9b99a', '#b9c2c9', '#d6b877', '#e4e0d8', '#c4ccd6', '#dfe6da', '#a9b8c4'];
const metal = (c = '#c9ced6') => std(c, { m: 0.5, r: 0.4 });
function stackC(g, x, z, h, rb, col, puff = true, y = 0) {   // tapering chimney with warning bands, smoking
  add(g, new THREE.CylinderGeometry(rb * 0.62, rb, h, 12), std(col), x, y + h / 2, z);
  for (const [t, c] of [[0.97, '#d9473c'], [0.9, '#f2f2ee'], [0.83, '#d9473c']]) add(g, new THREE.CylinderGeometry(rb * (1.02 - 0.38 * t), rb * (1.02 - 0.38 * (t - 0.06)), h * 0.06, 12), std(c), x, y + h * (t - 0.03), z);
  if (puff) smoke(g, x, y + h, z); light(g, x + rb * 0.6, y + h * 0.98, z);
}
function tankV(g, x, z, rad, h, col, y = 0) {   // storage tank with a shallow dome and a stair
  add(g, new THREE.CylinderGeometry(rad * 1.12, rad * 1.12, 0.008, 16), std('#b9b3a6'), x, y + 0.004, z);
  add(g, new THREE.CylinderGeometry(rad, rad, h, 18), std(col, { r: 0.5, m: 0.15 }), x, y + h / 2, z); add(g, new THREE.SphereGeometry(rad, 18, 6, 0, Math.PI * 2, 0, Math.PI / 2), std(col, { r: 0.5, m: 0.15 }), x, y + h, z).scale.y = 0.25;
  add(g, new THREE.CylinderGeometry(rad * 1.01, rad * 1.01, 0.012, 18), std(shade(col, 0.75)), x, y + h * 0.6, z);
  rod(g, [x + rad * 0.72, y, z + rad * 0.72], [x + rad * 1.0, y + h, z - rad * 0.1], 0.004, std('#5a5f66'));
}
function sphereTank(g, x, z, rad, col) { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rod(g, [x + a * rad * 0.6, 0, z + b * rad * 0.6], [x + a * rad * 0.6, rad * 1.2, z + b * rad * 0.6], 0.006, std('#8a8f96')); add(g, new THREE.SphereGeometry(rad, 16, 12), std(col, { r: 0.45, m: 0.15 }), x, rad * 1.3, z); add(g, new THREE.CylinderGeometry(rad * 1.02, rad * 1.02, 0.008, 16), std('#5a5f66'), x, rad * 1.3, z); }
function silo(g, x, z, rad, h, col, y0 = 0, cap = '#9aa0a8') {
  if (y0) { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rod(g, [x + a * rad * 0.7, 0, z + b * rad * 0.7], [x + a * rad * 0.7, y0 + 0.02, z + b * rad * 0.7], 0.005, std('#5a5f66')); add(g, new THREE.CylinderGeometry(rad, rad * 0.25, y0 * 0.7, 12), std(col), x, y0 * 0.65, z); }
  add(g, new THREE.CylinderGeometry(rad, rad, h, 14), std(col, { r: 0.6 }), x, y0 + h / 2, z); add(g, new THREE.ConeGeometry(rad * 1.02, rad * 0.5, 14), std(cap), x, y0 + h + rad * 0.25, z);
}
function truck(g, x, z, col, alongX, box2 = '#f2f2ee') { const s = at(g, x, z); if (!alongX) s.rotation.y = -Math.PI / 2; add(s, box(0.13, 0.065, 0.06), std(box2), -0.02, 0.05, 0); add(s, box(0.04, 0.045, 0.058), std(col), 0.07, 0.04, 0); add(s, box(0.17, 0.014, 0.05), std('#2d3138'), 0, 0.012, 0); }
const heap = (g, x, z, rad, col, h = rad * 0.6) => add(g, new THREE.ConeGeometry(rad, h, 9), std(col, { r: 1 }), x, h / 2, z);
function conveyor(g, a, b, col = '#8a8f96') { rod(g, a, b, 0.012, std(col)); rod(g, [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], 0.005, std('#5a5f66')); }
function pylon(g, x, z, h) {   // lattice mast with three cross-arms
  const m = std('#8a8f96', { m: 0.4 }), b = 0.05; for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rod(g, [x + a * b, 0, z + c * b], [x + a * 0.008, h, z + c * 0.008], 0.004, m);
  for (let k = 0; k < 4; k++) { const t0 = k / 4, t1 = (k + 1) / 4, w0 = b * (1 - t0 * 0.84), w1 = b * (1 - t1 * 0.84); rod(g, [x - w0, h * t0, z + w0], [x + w1, h * t1, z + w1], 0.003, m); rod(g, [x + w0, h * t0, z - w0], [x + w1, h * t1, z + w1], 0.003, m); }
  for (const [t, l] of [[0.72, 0.1], [0.84, 0.08], [0.95, 0.06]]) { rod(g, [x - l, h * t, z + l], [x + l, h * t, z - l], 0.004, m); for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(0.005, 0.005, 0.025, 6), std('#e8e4da'), x + s * l, h * t - 0.012, z - s * l); }
  light(g, x, h, z);
}
// I1/I2: sawtooth-roof factory, north lights glowing
K.sawtooth = (g, r, o) => {
  const brick = r() < 0.5, base = brick ? pickr(r, BRICK) : pickr(r, IND), w = 0.84, d = 0.48 + r() * 0.12, h = 0.15 + r() * 0.07, z = -0.44 + d / 2, n = 4 + (r() * 2 | 0), tw = w / n, th = 0.07 + r() * 0.03, rc = pickr(r, ['#7d8590', '#8a8f96', '#a8553a', '#6c7f8a']);
  fbox(g, w, h, d, 0, 0, z, brick ? 'brick' : 'corr', brick ? { base, fh: h / 2, cpu: 9, trim: '#d8cdb8' } : { base, fh: h, cpu: 9, door: 4, accent: pickr(r, ACCENT) }, r);
  for (let k = 0; k < n; k++) { const x0 = -w / 2 + k * tw; extr(g, [[0, 0], [tw, 0], [tw, th]], d, base, rc, x0, h, z); add(g, box(0.004, th * 0.7, d * 0.94), std('#cfe8f4', { e: 1, ei: 0.2 }), x0 + tw + 0.002, h + th * 0.5, z, '#ffe9c4'); }
  if (o.stack) { const sh = 0.5 + r() * 0.35; add(g, box(0.07, 0.06, 0.07), std(base), -0.36, 0.03, z + d / 2 + 0.06); stackC(g, -0.36, z + d / 2 + 0.06, sh, 0.035, brick ? base : '#b5654a'); }
  else tankV(g, -0.34, z + d / 2 + 0.1, 0.06, 0.1, '#d6dbe2');
  truck(g, 0.2, 0.3, pickr(r, CARS), true); for (let k = 0; k < 4; k++) add(g, box(0.05, 0.03 + (k % 2) * 0.03, 0.05), std(pickr(r, ['#b98a5e', '#c9a27a', '#3b8fd9'])), -0.1 + k * 0.06, 0.03, z + d / 2 + 0.06);
  add(g, box(0.05, 0.035, 0.03), std('#e0a030'), 0.0, 0.02, 0.32); add(g, box(0.004, 0.06, 0.03), std('#2d3138'), 0.028, 0.03, 0.32);   // forklift
};
// I2/I3: grain or cement silos with an elevator tower
K.silos = (g, r, o) => {
  const big = o.big, per = big ? 3 : 2, rad = big ? 0.085 : 0.08, h = (big ? 0.55 : 0.36) + r() * 0.15, col = pickr(r, ['#d8d4ca', '#c9ced6', '#e4e0d8', '#cfc6b4', '#bfc8c0']), ac = pickr(r, ACCENT), st = rad * 2.1;
  for (let i = 0; i < per; i++) for (let j = 0; j < 2; j++) { const x = -0.36 + i * st, z = -0.36 + j * st; silo(g, x, z, rad, h, col); add(g, new THREE.CylinderGeometry(rad * 1.01, rad * 1.01, 0.03, 14), std(ac), x, h * 0.85, z); }
  const ex = -0.36 + per * st - rad * 0.3, eh = h + 0.2; add(g, box(0.1, eh, 0.12), std(shade(col, 0.92)), ex, eh / 2, -0.36 + st / 2); add(g, box(0.12, 0.04, 0.14), std(ac), ex, eh + 0.02, -0.36 + st / 2); light(g, ex, eh + 0.05, -0.36 + st / 2);
  add(g, box(per * st, 0.035, 0.05), std('#8a8f96'), -0.36 + (per - 1) * st / 2, h + rad * 0.5, -0.36 + st / 2);
  conveyor(g, [0.3, 0.03, 0.3], [ex, eh * 0.8, -0.36 + st / 2 + 0.06]);
  fbox(g, 0.36, 0.14, 0.26, -0.22, 0, 0.28, 'corr', { base: pickr(r, IND), fh: 0.14, cpu: 9, door: 3 }, r, '#8a8f96'); heap(g, 0.3, 0.32, 0.08, pickr(r, ['#e0c070', '#c9c3b6', '#d8b878'])); truck(g, 0.24, 0.08, pickr(r, CARS), false);
};
// I2/I3: tank farm with a pipe rack
K.tankfarm = (g, r, o) => {
  const sph = o.sph, cols = ['#f2f2ee', '#d6dbe2', '#c9ced6', '#e8dcc6', '#bfe0d0', '#f1c7c7', '#bcd3ea'], hk = o.big ? 1.6 : 1, one = r() < 0.5 ? pickr(r, cols) : null;
  for (const [x, z, rad] of [[-0.24, -0.24, 0.17], [0.2, -0.28, 0.13], [-0.28, 0.12, 0.11], [0.1, 0.02, 0.1], [0.34, -0.02, 0.07]]) {
    const c = one || pickr(r, cols); if (sph && rad < 0.14) sphereTank(g, x, z, rad * 0.9, c); else tankV(g, x, z, rad, (0.12 + r() * 0.14) * hk, c);
    rod(g, [x, 0.02, z + rad], [x, 0.02, 0.34], 0.006, metal());
  }
  const pc = ['#e0a030', '#c9ced6', '#d9473c', '#c9ced6']; for (let k = 0; k < 4; k++) rod(g, [-0.44, 0.07 + (k >> 1) * 0.02, 0.34 + (k % 2) * 0.025], [0.44, 0.07 + (k >> 1) * 0.02, 0.34 + (k % 2) * 0.025], 0.007, metal(pc[k]));
  for (let k = 0; k < 5; k++) { const x = -0.4 + k * 0.2; for (const zz of [0.325, 0.38]) rod(g, [x, 0, zz], [x, 0.1, zz], 0.004, std('#5a5f66')); rod(g, [x, 0.1, 0.325], [x, 0.1, 0.38], 0.004, std('#5a5f66')); }
  add(g, box(0.12, 0.08, 0.1), std(pickr(r, IND)), 0.34, 0.04, 0.2); lamp(g, 0.42, 0.44, 0.14, '#ffe9a8'); lamp(g, -0.42, 0.44, 0.14, '#ffe9a8');
};
// I2/I3: boiler house under tall striped chimneys
K.chimneyplant = (g, r, o) => {
  const big = o.big, brick = r() < 0.6, base = brick ? pickr(r, BRICK) : pickr(r, IND), h = 0.26 + r() * 0.1 + (big ? 0.08 : 0), op = brick ? { base, fh: h / 3, cpu: 8, trim: '#d8cdb8', blank: 0.3 } : { base, fh: h, cpu: 8, accent: pickr(r, ACCENT) };
  fbox(g, 0.5, h, 0.44, -0.18, 0, -0.2, brick ? 'brick' : 'corr', op, r, '#7d7a74'); fbox(g, 0.3, h * 0.55, 0.3, 0.22, 0, -0.27, brick ? 'brick' : 'corr', op, r, '#7d7a74');
  for (let k = 0; k < 3; k++) { add(g, box(0.05, h * 0.5, 0.004), std('#ff9a4a', { e: 1, ei: 0.5 }), -0.34 + k * 0.16, h * 0.45, 0.022, '#ff9a4a'); add(g, box(0.07, 0.03, 0.1), std('#8a8f96'), -0.34 + k * 0.16, h + 0.015, -0.2); }
  const n = 1 + (r() * 2 | 0) + (big ? 1 : 0), sc = pickr(r, ['#b5654a', '#d8d4ca', '#c9c3b6', '#9a5a48']);
  for (let k = 0; k < n; k++) { const x = 0.34 - k * 0.15, z = 0.02 + (k % 2) * 0.1, sh = (big ? 0.85 : 0.6) + r() * 0.3; stackC(g, x, z, sh, 0.045 + (big ? 0.01 : 0), sc); rod(g, [x, 0.08, z], [x, 0.08, -0.12], 0.012, metal()); }
  heap(g, -0.26, 0.3, 0.12, '#3a3d42'); heap(g, -0.08, 0.36, 0.07, '#3a3d42'); conveyor(g, [-0.26, 0.06, 0.26], [-0.2, h * 0.8, 0.03]);
  truck(g, 0.26, 0.36, pickr(r, CARS), true, '#5a5f66');
};
// I1/I2: brewery, brick hall with a stepped gable and a row of tanks
K.brewery = (g, r, o) => {
  const base = pickr(r, BRICK), h = 0.24 + r() * 0.06, w = 0.42, d = 0.52, x = -0.22, z = -0.16, tc = pickr(r, ['#c98a5a', '#c9ced6', '#d9b06a', '#e8ecef']), nc = pickr(r, NEON);
  fbox(g, w, h, d, x, 0, z, 'brick', { base, fh: h / 2, cpu: 9, trim: '#e6dccb' }, r); gable(g, w, d, 0.11, x, h, z, pickr(r, SLATE.concat(ROOFC)), base, false, 0.006);
  for (let k = 0; k < 3; k++) add(g, box(w * (1 - k * 0.3), 0.05, 0.03), std(base), x, h + 0.025 + k * 0.05, z + d / 2 + 0.002);
  add(g, new THREE.CylinderGeometry(0.045, 0.045, 0.008, 14), std(nc, { e: 1, ei: 0.5 }), x, h * 0.78, z + d / 2 + 0.02, nc).rotation.x = Math.PI / 2; door(g, x, z + d / 2 + 0.003, '#4a4038', false, 0.09, 0.08);
  const n = 3 + (r() < 0.5); for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) { const tx = 0.08 + k * 0.105, tz = -0.34 + j * 0.13, th = 0.2 + r() * 0.1; add(g, new THREE.CylinderGeometry(0.05, 0.05, th, 12), metal(tc), tx, 0.04 + th / 2, tz); add(g, new THREE.ConeGeometry(0.05, 0.04, 12), metal(tc), tx, 0.06 + th, tz); add(g, new THREE.CylinderGeometry(0.05, 0.015, 0.04, 12), metal(tc), tx, 0.02, tz); }
  rod(g, [0.08, 0.14, -0.2], [0.08 + (n - 1) * 0.105, 0.14, -0.2], 0.006, metal()); rod(g, [0.0, 0.14, -0.2], [0.08, 0.14, -0.2], 0.006, metal());
  if (o.stack) stackC(g, -0.38, 0.2, 0.45 + r() * 0.2, 0.03, base); else { add(g, box(0.04, 0.1, 0.04), std(base), x - 0.1, h + 0.1, z - 0.1); smoke(g, x - 0.1, h + 0.15, z - 0.1); }
  for (let k = 0; k < 7; k++) add(g, new THREE.CylinderGeometry(0.018, 0.018, 0.035, 8), std('#8a6a4a'), 0.12 + (k % 4) * 0.04, 0.0175 + (k > 3 ? 0.035 : 0), 0.1 + (k > 3 ? 0.005 : 0));
  for (let k = 0; k < 3; k++) add(g, box(0.05, 0.04, 0.05), std(pickr(r, ['#e0a030', '#3aa58a', '#d9473c'])), 0.36, 0.02 + k * 0.04, 0.1); truck(g, 0.2, 0.34, pickr(r, CARS), true);
};
// I1: recycling yard, sorted heaps, skips, a baler shed and a grab
K.recycling = (g, r) => {
  const sc = pickr(r, IND), ac = pickr(r, ['#3aa58a', '#3b8fd9', '#e0a030']);
  add(g, box(0.5, 0.2, 0.02), std(sc), -0.18, 0.1, -0.43); add(g, box(0.02, 0.2, 0.3), std(sc), -0.42, 0.1, -0.28); const rf = add(g, box(0.54, 0.012, 0.36), std(ac), -0.18, 0.22, -0.27); rf.rotation.x = 0.12; for (const x of [-0.42, 0.06]) rod(g, [x, 0, -0.12], [x, 0.2, -0.12], 0.006, std('#5a5f66'));
  add(g, box(0.14, 0.1, 0.1), std('#3f7a5a'), -0.28, 0.05, -0.3); for (let k = 0; k < 6; k++) add(g, box(0.06, 0.05, 0.06), std(pickr(r, ['#b9a888', '#8fb4c9', '#c9ced6', '#d9c3a0'])), -0.1 + (k % 3) * 0.065, 0.025 + (k > 2 ? 0.05 : 0), -0.32);
  heap(g, -0.28, 0.14, 0.11, '#9aa0a8'); heap(g, -0.06, 0.3, 0.1, '#6aa558'); heap(g, -0.32, 0.36, 0.08, '#b98a5e'); if (r() < 0.6) heap(g, 0.1, 0.1, 0.08, '#5f8fa8');
  for (let k = 0; k < 3; k++) { const c = pickr(r, ['#d9473c', '#3b8fd9', '#e0a030', '#3aa58a']), x = 0.34, z = -0.34 + k * 0.17; add(g, frustumGeo(0.13, 0.09, 0.17, 0.11, 0.06), std(c), x, 0, z); add(g, box(0.15, 0.004, 0.09), std(pickr(r, ['#5a5f66', '#8a6a4a', '#9aa0a8'])), x, 0.058, z); }
  const y = std('#e0a030'); add(g, box(0.09, 0.05, 0.07), y, 0.2, 0.045, 0.3); add(g, box(0.1, 0.02, 0.08), std('#2d3138'), 0.2, 0.01, 0.3); rod(g, [0.2, 0.07, 0.3], [0.1, 0.2, 0.26], 0.008, y); rod(g, [0.1, 0.2, 0.26], [0.0, 0.14, 0.24], 0.006, y); add(g, new THREE.ConeGeometry(0.02, 0.03, 5), std('#2d3138'), 0.0, 0.125, 0.24).rotation.x = Math.PI;
  add(g, box(0.9, 0.05, 0.004), std('#9aa0a8'), 0, 0.025, 0.46); add(g, box(0.004, 0.05, 0.5), std('#9aa0a8'), 0.46, 0.025, 0.2);
};
// I3: cooling towers over a turbine hall
K.cooling = (g, r) => {
  const two = r() < 0.6, col = pickr(r, ['#d8d4ca', '#cfc9bd', '#e4e0d8', '#c9ced6']), mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.9, side: THREE.DoubleSide });
  const tower = (x, z, R, h) => { const p = []; for (let k = 0; k <= 12; k++) { const t = k / 12; p.push(new THREE.Vector2(R * Math.sqrt(0.36 + 1.3 * (t - 0.68) ** 2), h * t)); } add(g, new THREE.LatheGeometry(p, 24), mat, x, 0, z); add(g, new THREE.CylinderGeometry(R * 0.66, R * 0.66, 0.01, 20), std('#3a3d42'), x, h * 0.93, z); for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; add(g, box(0.012, 0.05, 0.012), std('#3a3d42'), x + Math.cos(a) * R * 0.97, 0.025, z + Math.sin(a) * R * 0.97); } smoke(g, x, h, z); light(g, x + R * 0.7, h, z); };
  if (two) { tower(-0.22, -0.2, 0.21, 0.7 + r() * 0.2); tower(0.2, -0.24, 0.18, 0.6 + r() * 0.15); } else tower(-0.1, -0.16, 0.27, 0.8 + r() * 0.25);
  fbox(g, 0.5, 0.16, 0.2, -0.12, 0, 0.3, 'corr', { base: pickr(r, IND), fh: 0.16, cpu: 9, accent: pickr(r, ACCENT) }, r, '#8a8f96'); for (let k = 0; k < 3; k++) add(g, new THREE.CylinderGeometry(0.03, 0.03, 0.03, 10), std('#9aa0a8'), -0.28 + k * 0.16, 0.175, 0.3);
  pylon(g, 0.36, 0.34, 0.45 + r() * 0.15); for (let k = 0; k < 2; k++) { add(g, box(0.08, 0.07, 0.06), std('#8a8f96'), 0.22 + k * 0.12, 0.035, 0.12); add(g, new THREE.CylinderGeometry(0.006, 0.006, 0.03, 6), std('#e8e4da'), 0.22 + k * 0.12, 0.085, 0.12); }
  rod(g, [-0.1, 0.03, 0.2], [-0.1, 0.03, -0.02], 0.012, metal());
};
// I3: container quay under a ship-to-shore crane
K.portcrane = (g, r) => {
  const cols = ['#d9534f', '#3b8fd9', '#e0a030', '#3aa58a', '#e8e4da', '#7a5cc0', '#c46a3a'], cc = pickr(r, ['#d9473c', '#2e6da4', '#e0a030', '#e07a3a', '#3aa58a']), m = std(cc, { r: 0.6 });
  for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) for (let l = 0; l < 1 + (r() * 4 | 0); l++) add(g, box(0.2, 0.065, 0.085), std(pickr(r, cols)), -0.33 + i * 0.22, 0.0325 + l * 0.065, -0.38 + j * 0.1);
  for (let j = 0; j < 3; j++) for (let l = 0; l < 1 + (r() * 2 | 0); l++) add(g, box(0.085, 0.065, 0.2), std(pickr(r, cols)), -0.38 + j * 0.1, 0.0325 + l * 0.065, 0.2);
  const x0 = 0.14, x1 = 0.4, z0 = -0.12, z1 = 0.22, hy = 0.5 + r() * 0.1, by = hy + 0.04;
  for (const x of [x0, x1]) for (const z of [z0, z1]) add(g, box(0.03, hy, 0.03), m, x, hy / 2, z); for (const z of [z0, z1]) { add(g, box(x1 - x0, 0.03, 0.03), m, (x0 + x1) / 2, hy, z); add(g, box(x1 - x0, 0.025, 0.025), m, (x0 + x1) / 2, hy * 0.45, z); } for (const x of [x0, x1]) rod(g, [x, hy * 0.45, z0], [x, hy, z1], 0.008, m);
  const bx = (x0 + x1) / 2; add(g, box(0.05, 0.04, 0.94), m, bx, by, 0.02); add(g, box(0.1, 0.07, 0.14), std('#e8e4da'), bx, by + 0.055, z0 - 0.08);
  const ay = by + 0.3; for (const x of [x0 + 0.04, x1 - 0.04]) rod(g, [x, hy, z1], [bx, ay, z1 - 0.06], 0.009, m); rod(g, [bx, ay, z1 - 0.06], [bx, by, 0.47], 0.005, m); rod(g, [bx, ay, z1 - 0.06], [bx, by, -0.43], 0.005, m); light(g, bx, ay, z1 - 0.06);
  const tz = 0.3 + r() * 0.1; add(g, box(0.06, 0.03, 0.06), std('#2d3138'), bx, by - 0.035, tz); add(g, box(0.035, 0.03, 0.035), std('#bfe4ff', { e: 1 }), bx + 0.03, by - 0.04, tz - 0.06, '#bfe4ff');
  const cy = 0.16 + r() * 0.2; for (const a of [-1, 1]) rod(g, [bx + a * 0.02, by - 0.05, tz], [bx + a * 0.02, cy + 0.065, tz], 0.002, std('#333')); add(g, box(0.085, 0.065, 0.2), std(pickr(r, cols)), bx, cy + 0.0325, tz);
  truck(g, 0.02, 0.4, pickr(r, CARS), true, pickr(r, cols)); lamp(g, -0.44, 0.44, 0.3, '#ffe9a8'); lamp(g, 0.02, -0.1, 0.3, '#ffe9a8');
};
// I1/I2: substation, transformers under busbar gantries, a pylon
K.substation = (g, r) => {
  const m = std('#8a8f96', { m: 0.4 }), ins = std('#e8e4da');
  add(g, box(0.86, 0.006, 0.7), std('#b9b3a6', { r: 1 }), 0, 0.003, 0.06);
  const n = 2 + (r() < 0.5); for (let k = 0; k < n; k++) { const x = -0.3 + k * 0.24, z = 0.2; add(g, box(0.13, 0.1, 0.09), std(pickr(r, ['#7d8590', '#8a8f96', '#6c7f8a'])), x, 0.05, z); for (let j = 0; j < 5; j++) add(g, box(0.004, 0.08, 0.11), std('#5a5f66'), x - 0.05 + j * 0.025, 0.05, z); for (let j = 0; j < 3; j++) add(g, new THREE.CylinderGeometry(0.007, 0.009, 0.04, 6), ins, x - 0.04 + j * 0.04, 0.12, z); add(g, new THREE.CylinderGeometry(0.02, 0.02, 0.07, 8), std('#9aa0a8'), x + 0.04, 0.12, z - 0.06).rotation.z = Math.PI / 2; }
  for (const z of [-0.08, 0.02]) { const gh = 0.22 + (z < 0 ? 0.06 : 0); for (const x of [-0.4, 0.3]) rod(g, [x, 0, z], [x, gh, z], 0.006, m); rod(g, [-0.4, gh, z], [0.3, gh, z], 0.006, m); for (let j = 0; j < 6; j++) add(g, new THREE.CylinderGeometry(0.006, 0.006, 0.035, 6), ins, -0.33 + j * 0.115, gh - 0.02, z); }
  for (let j = 0; j < 3; j++) rod(g, [-0.33 + j * 0.23, 0.26, -0.08], [-0.33 + j * 0.23, 0.2, 0.02], 0.002, std('#333'));
  pylon(g, -0.3, -0.32, 0.6 + r() * 0.2); for (let j = 0; j < 3; j++) rod(g, [-0.3, 0.5, -0.32], [-0.33 + j * 0.23, 0.27, -0.08], 0.002, std('#333'));
  fbox(g, 0.22, 0.11, 0.16, 0.28, 0, -0.32, 'ribbon', { base: pickr(r, IND), glass: '#3d4a5a', fh: 0.11 }, r); add(g, box(0.04, 0.04, 0.004), std('#e8c547'), 0.28, 0.06, -0.238);
  add(g, box(0.9, 0.05, 0.004), std('#9aa0a8'), 0, 0.025, 0.44); add(g, box(0.004, 0.05, 0.86), std('#9aa0a8'), 0.44, 0.025, 0); lamp(g, 0.4, 0.4, 0.16, '#ffe9a8');
};
// I1: glasshouse farm under pink grow lights
K.greenhouse = (g, r) => {
  const n = 2 + (r() < 0.5), w = n === 2 ? 0.3 : 0.24, d = 0.54 + r() * 0.08, h = 0.1 + r() * 0.03, gc = pickr(r, ['#ff7bd0', '#ffe9c4', '#ffb0e0', '#c8ffd8']), z = -0.44 + d / 2, gm = () => new THREE.MeshStandardMaterial({ color: '#cfe8e0', roughness: 0.2, metalness: 0.2, transparent: true, opacity: 0.85 });
  for (let k = 0; k < n; k++) { const x = -0.44 + w * (k + 0.5) + k * 0.01; fbox(g, w, h, d, x, 0, z, 'glass', { glass: '#a9d4c8', frame: '#f2f2ee', fh: h, cpu: 12, band: 0 }, r); extr(g, [[-w / 2, 0], [w / 2, 0], [0, 0.07]], d, gm(), gm(), x, h, z, false, gc); add(g, box(0.012, 0.012, d + 0.01), std('#f2f2ee'), x, h + 0.07, z); }
  const x0 = -0.44 + n * (w + 0.01) + 0.02, sw = 0.44 - x0;
  if (sw > 0.12) { fbox(g, sw, 0.13, 0.26, x0 + sw / 2, 0, -0.3, 'corr', { base: pickr(r, IND), fh: 0.13, cpu: 9, door: 2 }, r, '#8a8f96'); tankV(g, x0 + sw / 2, -0.02, 0.06, 0.12, '#5c7f9a'); }
  add(g, box(0.86, 0.006, 0.9 - d - 0.12), std('#8a6a4a', { r: 1 }), 0, 0.003, 0.45 - (0.9 - d - 0.12) / 2 - 0.02); const rows = Math.floor((0.9 - d - 0.14) / 0.045);
  for (let k = 0; k < rows; k++) add(g, box(0.8, 0.018, 0.022), std(pickr(r, ['#5f9a4f', '#6aa558', '#7fae5a', '#4f8f45'])), 0, 0.012, z + d / 2 + 0.1 + k * 0.045);
  for (let k = 0; k < 3; k++) add(g, box(0.045, 0.03, 0.045), std(pickr(r, ['#b98a5e', '#e0a030', '#d9473c'])), 0.38, 0.015 + k * 0.03, z + d / 2 + 0.05);
};
// I1/I2: cold store, a blind white box with loading docks and roof chillers
K.coldstore = (g, r) => {
  const ac = pickr(r, ['#3b8fd9', '#35b0c8', '#2f7d9a', '#5a8fd9', '#3aa58a']), h = 0.24 + r() * 0.1, w = 0.86, d = 0.48 + r() * 0.08, z = -0.44 + d / 2;
  fbox(g, w, h, d, 0, 0, z, 'corr', { base: pickr(r, ['#f2f4f6', '#e4ecf2', '#eef0ea']), blind: true, accent: ac, door: 2, doorCol: '#aab2ba', fh: h / 2, cpu: 8 }, r, '#d6dbe2');
  for (let k = 0; k < 3; k++) { const x = -0.26 + k * 0.24; add(g, box(0.14, 0.05, 0.1), std('#c9ced6'), x, h + 0.025, z); for (const a of [-1, 1]) add(g, new THREE.CylinderGeometry(0.025, 0.025, 0.006, 10), std('#3a3f47'), x + a * 0.035, h + 0.053, z); }
  rod(g, [-0.36, h + 0.02, z - 0.1], [0.36, h + 0.02, z - 0.1], 0.008, metal());
  add(g, box(w, 0.012, 0.1), std(ac), 0, 0.12, z + d / 2 + 0.05); add(g, box(0.12, 0.07, 0.006), std('#bfefff', { e: 1, ei: 0.5 }), 0.3, h - 0.06, z + d / 2 + 0.004, '#35e0ff'); add(g, box(0.006, 0.07, 0.12), std('#bfefff', { e: 1, ei: 0.5 }), w / 2 + 0.004, h - 0.06, z + 0.1, '#35e0ff');
  for (let k = 0; k < 2 + (r() < 0.5); k++) truck(g, -0.3 + k * 0.25, z + d / 2 + 0.16, pickr(r, CARS), false);
  for (let k = 0; k < 3; k++) add(g, box(0.045, 0.045, 0.045), std(pickr(r, ['#bfe4ff', '#f2f2ee', '#3b8fd9'])), 0.36, 0.0225 + (k > 1 ? 0.045 : 0), 0.34 + (k % 2) * 0.05);
};
// I3: refinery, columns, pipe racks and a flare
K.refinery = (g, r) => {
  const m = metal(), gl = pickr(r, ['#ffe9a8', '#ffd98a', '#bfe4ff']);
  const n = 3 + (r() < 0.5); for (let k = 0; k < n; k++) { const x = -0.36 + k * 0.15, z = -0.3 + (k % 2) * 0.12, h = 0.45 + r() * 0.45, rad = 0.03 + r() * 0.02; add(g, new THREE.CylinderGeometry(rad, rad, h, 12), metal(pickr(r, ['#c9ced6', '#d8d4ca', '#e8ecef'])), x, h / 2, z); add(g, new THREE.SphereGeometry(rad, 12, 6), m, x, h, z);
    for (let y = 0.18; y < h; y += 0.16) { add(g, new THREE.CylinderGeometry(rad + 0.02, rad + 0.02, 0.008, 12), std('#5a5f66'), x, y, z); add(g, new THREE.SphereGeometry(0.008, 5, 4), std(gl, { e: 1 }), x + rad + 0.02, y + 0.012, z + rad, gl); } rod(g, [x + rad + 0.01, 0, z], [x + rad + 0.01, h, z], 0.003, std('#5a5f66')); if (k === 0) light(g, x, h + rad, z); }
  for (const zz of [0.06, 0.12]) for (let k = 0; k < 5; k++) rod(g, [-0.42 + k * 0.2, 0, zz], [-0.42 + k * 0.2, 0.13, zz], 0.004, std('#5a5f66')); for (let k = 0; k < 5; k++) rod(g, [-0.42 + k * 0.2, 0.13, 0.06], [-0.42 + k * 0.2, 0.13, 0.12], 0.004, std('#5a5f66'));
  const pc = ['#c9ced6', '#e0a030', '#c9ced6', '#d9473c']; for (let k = 0; k < 4; k++) rod(g, [-0.44, 0.1 + (k >> 1) * 0.04, 0.07 + (k % 2) * 0.035], [0.4, 0.1 + (k >> 1) * 0.04, 0.07 + (k % 2) * 0.035], 0.007, metal(pc[k]));
  const v = add(g, new THREE.CapsuleGeometry(0.045, 0.2, 4, 10), metal('#e8ecef'), -0.2, 0.075, 0.3); v.rotation.z = Math.PI / 2; for (const a of [-1, 1]) add(g, box(0.02, 0.04, 0.08), std('#8a8f96'), -0.2 + a * 0.08, 0.02, 0.3);
  sphereTank(g, 0.12, 0.32, 0.08, pickr(r, ['#f2f2ee', '#d6dbe2', '#e8dcc6']));
  add(g, box(0.16, 0.16, 0.14), std(pickr(r, IND)), 0.3, 0.08, -0.3); stackC(g, 0.3, -0.3, 0.5 + r() * 0.2, 0.03, '#c9ced6', true, 0.16);
  const fh = 0.95 + r() * 0.25, fx = 0.4, fz = 0.38; rod(g, [fx, 0, fz], [fx, fh, fz], 0.007, m); for (const [a, b] of [[-1, 0], [0.5, -0.87], [0.5, 0.87]]) rod(g, [fx + a * 0.05, 0, fz + b * 0.05], [fx, fh * 0.6, fz], 0.003, m);
  add(g, new THREE.ConeGeometry(0.022, 0.08, 8), std('#ff9a3a', { e: 1, ei: 1 }), fx, fh + 0.04, fz, '#ff9a3a'); light(g, fx, fh * 0.9, fz);
};
// I1/I2: water works, round clarifiers, aeration basins, sometimes egg digesters
K.watertreat = (g, r, o) => {
  const con = std('#d8d4ca'), wc = pickr(r, ['#4fa6c8', '#5fb0a8', '#4f96b8', '#6a9a8a']);
  const clar = (x, z, R) => { add(g, new THREE.CylinderGeometry(R, R, 0.04, 22), con, x, 0.02, z); add(g, new THREE.CylinderGeometry(R - 0.015, R - 0.015, 0.006, 22), std(wc, { r: 0.2 }), x, 0.04, z); const b = add(g, box(R * 2, 0.012, 0.018), std('#8a8f96'), x, 0.052, z); b.rotation.y = r() * 3; add(g, new THREE.CylinderGeometry(0.018, 0.018, 0.03, 8), std('#5a5f66'), x, 0.055, z); };
  clar(-0.22, -0.2, 0.2); clar(0.22, -0.26, 0.15); if (r() < 0.5) clar(0.3, 0.06, 0.11);
  for (let k = 0; k < 2; k++) { const z = 0.22 + k * 0.14; add(g, box(0.5, 0.035, 0.11), con, -0.16, 0.0175, z); add(g, box(0.47, 0.006, 0.085), std(wc, { r: 0.2 }), -0.16, 0.036, z); for (let j = 0; j < 5; j++) add(g, box(0.02, 0.004, 0.07), std('#d8f0f4'), -0.34 + j * 0.09, 0.04, z); }
  if (o.egg) for (let k = 0; k < 2; k++) { const e = add(g, new THREE.SphereGeometry(0.09, 14, 10), std('#e8e4da', { r: 0.6 }), 0.24 + k * 0.01, 0.13, 0.2 + k * 0.19); e.scale.y = 1.4; add(g, new THREE.CylinderGeometry(0.03, 0.03, 0.03, 8), std('#8a8f96'), 0.24 + k * 0.01, 0.265, 0.2 + k * 0.19); }
  else { fbox(g, 0.2, 0.12, 0.18, 0.3, 0, 0.32, 'brick', { base: pickr(r, BRICK), fh: 0.12, cpu: 9 }, r, '#8a8f96'); tree(g, 0.14, 0.42, 0.9, 0, r); }
  rod(g, [-0.22, 0.02, 0], [-0.22, 0.02, 0.18], 0.01, metal()); rod(g, [0.22, 0.02, -0.11], [0.1, 0.02, 0.2], 0.01, metal());
};
// I3: gas holder, a drum inside its guide frame
K.gasholder = (g, r) => {
  const R = 0.3, cx = -0.08, cz = -0.08, H = 0.6 + r() * 0.25, fill = 0.45 + r() * 0.45, fc = pickr(r, ['#5a6a6a', '#8a4a3a', '#4f5865', '#3f6a5a', '#7a6a5a']), dc = pickr(r, ['#8fa39a', '#a8998a', '#9aa7b4', '#b9b3a6', '#7f9a8a']), m = std(fc, { m: 0.3, r: 0.6 }), n = 12;
  add(g, new THREE.CylinderGeometry(R + 0.03, R + 0.03, 0.03, 24), std('#9a968e'), cx, 0.015, cz);
  add(g, new THREE.CylinderGeometry(R, R, H * fill, 24), std(dc, { r: 0.6, m: 0.2 }), cx, 0.03 + H * fill / 2, cz); add(g, new THREE.SphereGeometry(R, 24, 6, 0, Math.PI * 2, 0, Math.PI / 2), std(dc, { r: 0.6, m: 0.2 }), cx, 0.03 + H * fill, cz).scale.y = 0.18;
  for (let y = 0.03 + 0.12; y < H * fill; y += 0.12) add(g, new THREE.CylinderGeometry(R + 0.003, R + 0.003, 0.008, 24), std(shade(dc, 0.8)), cx, y, cz);
  const P = k => [cx + Math.cos(k / n * Math.PI * 2) * (R + 0.03), cz + Math.sin(k / n * Math.PI * 2) * (R + 0.03)];
  for (let k = 0; k < n; k++) { const [x, z] = P(k), [x2, z2] = P(k + 1); rod(g, [x, 0, z], [x, H, z], 0.008, m); for (const t of [1, 0.66, 0.33]) rod(g, [x, H * t, z], [x2, H * t, z2], 0.005, m); rod(g, [x, H * 0.66, z], [x2, H, z2], 0.003, m); rod(g, [x2, H * 0.66, z2], [x, H, z], 0.003, m); }
  light(g, cx, H, cz + R); fbox(g, 0.18, 0.12, 0.14, 0.34, 0, 0.36, 'brick', { base: pickr(r, BRICK), fh: 0.12, cpu: 9 }, r, '#6f6a64'); rod(g, [0.26, 0.03, 0.36], [0.1, 0.03, 0.2], 0.012, metal());
  tankV(g, 0.36, 0.14, 0.06, 0.1, '#d6dbe2');
};
// I2: concrete batching plant
K.batching = (g, r) => {
  const tc = pickr(r, ['#e0a030', '#3b8fd9', '#3aa58a', '#d9473c', '#e8e4da']), sc = pickr(r, ['#d8d4ca', '#c9ced6', '#e4e0d8']);
  for (let k = 0; k < 2 + (r() < 0.5); k++) { const x = -0.36 + k * 0.13, h = 0.34 + r() * 0.14; silo(g, x, -0.34, 0.055, h, sc, 0.12, tc); rod(g, [x, 0.12 + h, -0.34], [0.12, 0.42, -0.2], 0.005, metal()); }
  const tx = 0.12, tz = -0.2, th = 0.3 + r() * 0.08; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(g, box(0.02, 0.14, 0.02), std('#5a5f66'), tx + a * 0.08, 0.07, tz + b * 0.08); add(g, box(0.2, th, 0.2), std(tc), tx, 0.14 + th / 2, tz); add(g, box(0.21, 0.03, 0.21), std('#f2f2ee'), tx, 0.14 + th * 0.7, tz); add(g, box(0.004, 0.05, 0.1), std('#3d4a5a'), tx + 0.102, 0.14 + th * 0.35, tz, '#ffe9c4'); add(g, box(0.22, 0.012, 0.22), std('#8a8f96'), tx, 0.146 + th, tz); light(g, tx, 0.16 + th, tz);
  conveyor(g, [-0.3, 0.05, 0.2], [tx - 0.06, 0.14 + th * 0.9, tz + 0.08], tc);
  const hc = ['#e0c070', '#9aa0a8', '#c9c3b6']; for (let k = 0; k < 3; k++) { const x = -0.34 + k * 0.17; heap(g, x, 0.32, 0.075, hc[k]); add(g, box(0.012, 0.09, 0.2), std('#b9b3a6'), x + 0.085, 0.045, 0.34); } add(g, box(0.012, 0.09, 0.2), std('#b9b3a6'), -0.425, 0.045, 0.34);
  const mt = (x, z) => { const s = at(g, x, z); add(s, box(0.17, 0.014, 0.05), std('#2d3138'), 0, 0.012, 0); add(s, box(0.04, 0.045, 0.058), std(tc), 0.07, 0.04, 0); const d = add(s, new THREE.CylinderGeometry(0.03, 0.022, 0.1, 10), std('#f2f2ee'), -0.02, 0.06, 0); d.rotation.z = Math.PI / 2 - 0.25; add(s, new THREE.CylinderGeometry(0.031, 0.029, 0.02, 10), std(tc), -0.02, 0.06, 0).rotation.z = Math.PI / 2 - 0.25; };
  mt(0.12, -0.2 + 0.0); mt(0.3, 0.3); add(g, box(0.14, 0.09, 0.1), std(pickr(r, IND)), 0.36, 0.045, -0.36);
};
// I3: shipyard, a hull on the slip beside the plate shed
K.shipyard = (g, r) => {
  const base = pickr(r, IND), ac = pickr(r, ACCENT), h = 0.22 + r() * 0.06, hc = pickr(r, ['#8a3a30', '#2f4f7a', '#3a3d42', '#2f6a5a']), y = std('#e0a030');
  fbox(g, 0.42, h, 0.62, -0.23, 0, -0.12, 'corr', { base, fh: h, cpu: 8, door: 3, accent: ac }, r); vault(g, 0.42, 0.62, 0.13, -0.23, h, -0.12, std(pickr(r, ['#7d8590', '#8a8f96', '#6c7f8a']), { m: 0.3, r: 0.5 }), base, false);
  add(g, box(0.3, 0.14, 0.004), std('#3a3d42'), -0.23, 0.07, 0.192); add(g, box(0.04, 0.03, 0.004), std('#bfe4ff', { e: 1, ei: 1 }), -0.2, 0.03, 0.195, '#bfe4ff');
  const sx = 0.22; add(g, box(0.3, 0.02, 0.9), std('#9a968e'), sx, 0.01, 0); for (let k = 0; k < 6; k++) add(g, box(0.26, 0.012, 0.02), std('#6b5240'), sx, 0.026, -0.36 + k * 0.14);
  const L = 0.6 + r() * 0.12; extr(g, [[-0.085, 0.13], [0.085, 0.13], [0.05, 0], [-0.05, 0]], L, std(hc), std(hc), sx, 0.03, -0.02); add(g, box(0.172, 0.03, L * 0.99), std(shade(hc, 0.6)), sx, 0.15, -0.02);
  const bow = add(g, new THREE.ConeGeometry(0.086, 0.14, 4), std(hc), sx, 0.1, -0.02 + L / 2 + 0.04); bow.rotation.x = Math.PI / 2; bow.rotation.z = Math.PI / 4; bow.scale.set(1, 1, 0.8);
  if (r() < 0.6) { add(g, box(0.12, 0.08, 0.12), std('#e8e4da'), sx, 0.2, -0.2); add(g, box(0.1, 0.04, 0.08), std('#e8e4da'), sx, 0.26, -0.2); add(g, box(0.004, 0.02, 0.06), std('#3d4a5a'), sx + 0.062, 0.215, -0.2, '#ffe9c4'); }
  for (let k = 0; k < 4; k++) { const z = -0.26 + k * 0.17; rod(g, [sx + 0.12, 0, z], [sx + 0.12, 0.2, z], 0.003, std('#888')); } rod(g, [sx + 0.12, 0.1, -0.26], [sx + 0.12, 0.1, 0.25], 0.003, std('#888')); rod(g, [sx + 0.12, 0.2, -0.26], [sx + 0.12, 0.2, 0.25], 0.003, std('#888'));
  const gy = 0.42 + r() * 0.1, gz = 0.05 + r() * 0.2; for (const a of [-1, 1]) { add(g, box(0.025, gy, 0.025), y, sx + a * 0.19, gy / 2, gz); add(g, box(0.03, 0.02, 0.1), y, sx + a * 0.19, 0.01, gz); } add(g, box(0.42, 0.035, 0.035), y, sx, gy, gz); add(g, box(0.05, 0.03, 0.05), std('#2d3138'), sx - 0.05, gy - 0.03, gz); rod(g, [sx - 0.05, gy - 0.04, gz], [sx - 0.05, 0.22, gz], 0.002, std('#333')); light(g, sx, gy + 0.02, gz);
  for (let k = 0; k < 4; k++) add(g, box(0.14, 0.008, 0.08), std('#7d8590', { m: 0.4 }), -0.3, 0.004 + k * 0.008, 0.34); add(g, new THREE.SphereGeometry(0.01, 5, 4), std('#bfe4ff', { e: 1, ei: 1 }), sx - 0.09, 0.08, 0.2, '#bfe4ff');
};

export function gen(o) { const r = rng(o.seed || 1), g = new THREE.Group(); K[o.kind](g, r, o); return g; }
