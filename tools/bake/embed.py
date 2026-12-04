# Put tools/bake/baked.json (written by bake.js) into the game.
#   python3 embed.py            atlas pages go to assets/atlas/*.webp and index.html only lists them (the default:
#                               the page opens at once and fetches the pages it needs)
#   python3 embed.py --inline   the pages are embedded in index.html as data URLs: one self-contained file, but large
import base64, glob, hashlib, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
P = os.path.join(ROOT, 'index.html')
s = open(P).read(); o = json.load(open(os.path.join(HERE, 'baked.json')))
out = {k: o[k] for k in ('ss', 'sizes', 'frames')}
if '--inline' in sys.argv:
    out['pages'], out['lights'], out['snow'] = o['pages'], o['lights'], o.get('snow', [])
else:
    d = os.path.join(ROOT, 'assets', 'atlas'); os.makedirs(d, exist_ok=True)
    for f in glob.glob(os.path.join(d, '*.webp')): os.remove(f)
    total = 0
    for key, tag in (('pages', 'd'), ('lights', 'l'), ('snow', 's')):
        names = []
        for i, url in enumerate(o.get(key, [])):
            raw = base64.b64decode(url.split(',', 1)[1]); total += len(raw)
            name = '%s%02d-%s.webp' % (tag, i, hashlib.sha1(raw).hexdigest()[:8])   # the hash keeps a stale cached page from being used with new frames
            open(os.path.join(d, name), 'wb').write(raw); names.append('assets/atlas/' + name)
        out[key] = names
    print('wrote', len(o['pages']) * 3, 'files,', round(total / 1e6, 2), 'MB, to assets/atlas')
blob = json.dumps(out, separators=(',', ':'))
s, n = re.subn(r'window\.BAKED = .*?;\n</script>', lambda m: 'window.BAKED = ' + blob + ';\n</script>', s, count=1, flags=re.S)
assert n == 1; open(P, 'w').write(s); print('embedded', len(s), 'bytes of index.html')
