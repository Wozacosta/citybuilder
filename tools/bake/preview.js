// Preview harness: node preview.js <filter[,filter]> [outDir] [perSheet]
// Bakes the matching recipes through preview.html (a copy of bake.html) and writes labelled contact sheets
// (day over grey, mask over black) outside the repo. Never writes baked.json or out_*.png.
const run = require('./serve'), fs = require('fs'), path = require('path');
const only = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2].split(',') : null;
const out = process.argv[3] || '/private/tmp/claude-501/-Users-samyrabah-montarou--t3-projects-citybuilder/1a13cd6e-11ec-43cb-aa52-6e6039e416c0/scratchpad/previews/';
const per = +(process.argv[4] || 24);
fs.mkdirSync(out, { recursive: true });
const tag = (process.argv[2] || 'all').replace(/[^\w]+/g, '_');
run('preview.html', async p => {
  const info = await p.evaluate(async l => { const o = await bake(l); window.FR = o.frames; return { size: o.size, stats: window.STATS }; }, only);
  const bad = info.stats.filter(s => s.bb && (s.bb[0] < -0.53 || s.bb[1] > 0.53 || s.bb[2] < -0.53 || s.bb[3] > 0.53));
  const byLv = {}; for (const s of info.stats) (byLv[s.key.split(':')[0]] ||= []).push(s);
  for (const lv in byLv) { const a = byLv[lv], hs = a.filter(s => s.bb).map(s => s.bb[4]); console.log(lv, 'n', a.length, 'h', Math.min(...hs), '..', Math.max(...hs), 'max ms', Math.max(...a.map(s => s.ms)), 'max tris', Math.max(...a.map(s => s.tris || 0))); }
  if (process.env.V) for (const s of info.stats) console.log(s.key, s.kind, 'h', s.bb && s.bb[4], 'ms', s.ms, 'tris', s.tris, 'smoke', s.smoke, 'lights', s.lights);
  for (const s of bad) console.log('OUT OF TILE', s.key, s.kind, s.bb.join(' '));
  console.log('atlas', info.size.join('x'));
  const n = info.stats.length;
  for (let i = 0, k = 0; i < n; i += per, k++) {
    const urls = await p.evaluate((i, per) => {
      const st = window.STATS.slice(i, i + per), idx = {}, cells = [];
      for (const s of window.STATS.slice(0, i)) { const lv = s.key.split(':')[0]; idx[lv] = (idx[lv] || 0) + 1; }
      let up = 0, dn = 0;
      for (const s of st) { const lv = s.key.split(':')[0], f = window.FR[lv][idx[lv] = (idx[lv] || 0), idx[lv]++]; cells.push([s, f]); up = Math.max(up, f[5] * 2); dn = Math.max(dn, f[3] - f[5] * 2); }
      const sc = up > 700 ? 0.55 : up > 420 ? 0.8 : up > 200 ? 1 : 1.5, cw = Math.round(175 * sc), ch = Math.round((up + dn) * sc) + 16, cols = Math.min(st.length, Math.max(6, Math.floor(1600 / cw))), rows = Math.ceil(st.length / cols);
      const mk = (bg, src, fg) => { const c = document.createElement('canvas'); c.width = cols * cw; c.height = rows * ch; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.font = '10px sans-serif'; g.fillStyle = fg;
        cells.forEach(([s, f], j) => { const x = (j % cols) * cw, y = Math.floor(j / cols) * ch; g.drawImage(src, f[0], f[1], f[2], f[3], x + cw / 2 - f[4] * 2 * sc, y + (up - f[5] * 2) * sc, f[2] * sc, f[3] * sc); g.fillText(s.key + ' ' + s.kind, x + 3, y + ch - 4); }); return c.toDataURL('image/png'); };
      return [mk('#6b7a5e', window.ATLAS, '#fff'), mk('#000', window.MASK, '#8f8')];
    }, i, per);
    const nm = tag + (n > per ? '_' + k : '');
    fs.writeFileSync(path.join(out, nm + '_day.png'), Buffer.from(urls[0].split(',')[1], 'base64'));
    fs.writeFileSync(path.join(out, nm + '_mask.png'), Buffer.from(urls[1].split(',')[1], 'base64'));
    console.log('wrote', path.join(out, nm + '_day.png'));
  }
});
