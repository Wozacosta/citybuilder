const run = require('./serve'), fs = require('fs');
const only = process.argv[2] ? process.argv[2].split(',') : null;
run('bake.html', async p => {
  const o = await p.evaluate(l => bake(l), only);
  // preview sheets: every page at half size, day over a grey ground and night over black
  for (const f of fs.readdirSync(__dirname)) if (/^out_.*\.png$/.test(f)) fs.unlinkSync(__dirname + '/' + f);
  for (let i = 0; i < o.pages.length; i++) for (const k of [0, 1]) {
    const url = await p.evaluate((i, k) => { const s = k ? nightOf(PREV[i][0], PREV[i][1]) : PREV[i][0], c = document.createElement('canvas'); c.width = s.width / 2; c.height = s.height / 2; const g = c.getContext('2d'); g.fillStyle = k ? '#111' : '#6b7a5e'; g.fillRect(0, 0, c.width, c.height); g.drawImage(s, 0, 0, c.width, c.height); return c.toDataURL('image/png'); }, i, k);
    fs.writeFileSync(`${__dirname}/out_${k ? 'night' : 'day'}_${String(i).padStart(2, '0')}.png`, Buffer.from(url.split(',')[1], 'base64'));
  }
  fs.writeFileSync(__dirname + '/baked.json', JSON.stringify(o));
  const kb = a => Math.round(a.reduce((n, s) => n + s.length, 0) * 0.75 / 1024);
  console.log('pages', o.pages.length, 'day kB', kb(o.pages), 'lights kB', kb(o.lights), 'snow kB', kb(o.snow));
});
