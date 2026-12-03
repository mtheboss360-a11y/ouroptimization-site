#!/usr/bin/env python3
"""Import the verified portal screenshots into the website (December 2, 2026).

The owner's handoff path in mtheboss360-a11y/our-wellness-portal is
docs/screenshots/managed-network/{owner-network,owner-routes,runner}.png (or .webp), at a portal commit the owner relays.
Only those three files, from that commit, may fill the portal gallery: never the old dashboard, never a mockup.

    python3 -I tools/import-portal-shots.py --portal ../our-wellness-portal --commit <40-hex sha>

What it does:
1. Reads each file with `git show <commit>:<path>` (it fetches origin first if the commit is not present).
2. Writes responsive copies to assets/img/managed-<name>-<width>.{avif,webp,jpg}: 800, 1280 and 1920 wide for a
   wide screen, 390 and 780 wide for a phone screen, never wider than the source.
3. Fills the slots between <!-- slot:managed-...:start --> and <!-- slot:managed-...:end --> in index.html (the home
   page gallery) and portals.html (the owner and runner sections, and the runner phone in the hero when the runner
   screen is a phone screen), using the alt text and captions in tools/portal-shots.json. It refuses to run while
   any alt text there is empty: write each one after looking at the image.
4. Records the commit, paths, sizes and sha256 of each source in tools/portal-shots.lock.json.
Run the tests afterwards (tests/site.test.mjs checks the gallery against the lock file).
"""
import argparse, hashlib, io, json, re, subprocess, sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
NAMES = ['owner-network', 'owner-routes', 'runner']
SRC_DIR = 'docs/screenshots/managed-network'
IMG = ROOT / 'assets' / 'img'


def git(portal, *args, binary=False):
    r = subprocess.run(['git', '-C', str(portal), *args], capture_output=True)
    if r.returncode != 0:
        raise RuntimeError(r.stderr.decode(errors='replace').strip())
    return r.stdout if binary else r.stdout.decode()


def read_source(portal, commit, name):
    for ext in ('png', 'webp'):
        path = f'{SRC_DIR}/{name}.{ext}'
        try:
            return path, git(portal, 'show', f'{commit}:{path}', binary=True)
        except RuntimeError:
            continue
    raise SystemExit(f'{name}: neither {SRC_DIR}/{name}.png nor .webp exists at {commit}')


def widths_for(w, h):
    wanted = [800, 1280, 1920] if w >= h else [390, 780]
    out = [x for x in wanted if x <= w]
    return out or [w]


def write_variants(name, im):
    im = im.convert('RGB')
    w, h = im.size
    made = []
    for width in widths_for(w, h):
        height = round(h * width / w)
        r = im if width == w else im.resize((width, height), Image.LANCZOS)
        for ext, kw in (('avif', {'quality': 62}), ('webp', {'quality': 82, 'method': 6}), ('jpg', {'quality': 84, 'optimize': True, 'progressive': True})):
            r.save(IMG / f'managed-{name}-{width}.{ext}', 'JPEG' if ext == 'jpg' else ext.upper(), **kw)
        made.append((width, height))
    return made


def picture(name, made, alt, sizes, lazy=True):
    def srcset(ext):
        return ', '.join(f'/assets/img/managed-{name}-{w}.{ext} {w}w' for w, _ in made)
    main_w, main_h = next(((w, h) for w, h in made if w in (1280, 780)), made[-1])
    loading = ' loading="lazy"' if lazy else ''
    return (f'<picture><source type="image/avif" srcset="{srcset("avif")}" sizes="{sizes}">'
            f'<source type="image/webp" srcset="{srcset("webp")}" sizes="{sizes}">'
            f'<img src="/assets/img/managed-{name}-{main_w}.jpg" srcset="{srcset("jpg")}" sizes="{sizes}" width="{main_w}" height="{main_h}" alt="{alt}"{loading} decoding="async"></picture>')


def fill(html, slot, body):
    pat = re.compile(r'(<!-- slot:%s:start[^>]*-->)[\s\S]*?(\s*<!-- slot:%s:end -->)' % (re.escape(slot), re.escape(slot)))
    if not pat.search(html):
        raise SystemExit(f'slot {slot} is missing')
    return pat.sub(lambda m: m.group(1) + body + m.group(2), html, count=1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--portal', required=True, help='path to a clone of mtheboss360-a11y/our-wellness-portal')
    ap.add_argument('--commit', required=True, help='the verified portal commit (40 hex characters)')
    a = ap.parse_args()
    if not re.fullmatch(r'[0-9a-f]{40}', a.commit):
        raise SystemExit('give the full 40-character commit')
    meta = json.loads((ROOT / 'tools' / 'portal-shots.json').read_text())
    for n in NAMES:
        if not meta[n].get('alt', '').strip():
            raise SystemExit(f'{n}: write its alt text in tools/portal-shots.json first (look at the image)')
    try:
        git(a.portal, 'cat-file', '-e', f'{a.commit}^{{commit}}')
    except RuntimeError:
        git(a.portal, 'fetch', '-q', 'origin')
    lock = {'portal_repo': 'mtheboss360-a11y/our-wellness-portal', 'commit': a.commit, 'images': {}}
    made = {}
    for n in NAMES:
        path, data = read_source(a.portal, a.commit, n)
        im = Image.open(io.BytesIO(data))
        made[n] = write_variants(n, im)
        original = IMG / 'managed-network' / Path(path).name
        original.parent.mkdir(parents=True, exist_ok=True)
        original.write_bytes(data)
        lock['images'][n] = {'path': path, 'sha256': hashlib.sha256(data).hexdigest(), 'width': im.width, 'height': im.height,
                             'original': original.relative_to(ROOT).as_posix(),
                             'files': [f'assets/img/managed-{n}-{w}.{e}' for w, _ in made[n] for e in ('avif', 'webp', 'jpg')]}
    esc = lambda t: t.replace('&', '&amp;').replace('"', '&quot;').replace('<', '&lt;')
    portrait = lambda n: lock['images'][n]['height'] > lock['images'][n]['width']

    def figure(n, cls, sizes):
        m = meta[n]
        original = lock['images'][n]['original']
        return (f'<figure class="{cls}"><span class="pgal-who">{m["who"]}</span>'
                f'<a class="managed-photo" href="/{original}" aria-label="Open full-size {esc(m["label"])}">{picture(n, made[n], esc(m["alt"]), sizes)}</a>'
                f'<figcaption><strong>{m["title"]}</strong> {m["caption"]}</figcaption></figure>')

    home = (ROOT / 'index.html').read_text()
    # Show the network immediately, with the two supporting screenshots in a native disclosure.
    home_sizes = '(min-width:1180px) 660px, (min-width:820px) 58vw, calc(100vw - 40px)'
    home_figures = {
        name: figure(name, "pgal-shot pgal-phone" if portrait(name) else "pgal-shot", home_sizes)
        for name in NAMES
    }
    gallery = (
        f'\n        {home_figures["owner-network"]}\n'
        '        <details class="portal-more">\n'
        '          <summary>See the routes and runner schedule</summary>\n'
        f'          <div>{home_figures["owner-routes"]}{home_figures["runner"]}</div>\n'
        '        </details>'
    )
    home = fill(home, 'managed-gallery', gallery)
    (ROOT / 'index.html').write_text(home)

    portals = (ROOT / 'portals.html').read_text()
    portals = fill(portals, 'managed-owner', ''.join(f'\n      {figure(n, "pr-shot" + (" pr-shot-phone" if portrait(n) else ""), "(min-width:1000px) 560px, calc(100vw - 40px)")}' for n in ('owner-network', 'owner-routes')))
    portals = fill(portals, 'managed-runner', f'\n      {figure("runner", "pr-shot" + (" pr-shot-phone" if portrait("runner") else ""), "(min-width:1000px) 560px, calc(100vw - 40px)")}')
    fan = (f'\n      <div class="pr-phone pr-fan-3">{picture("runner", made["runner"], "", "min(200px, 30vw)", lazy=False)}</div>' if portrait('runner') else '')
    portals = fill(portals, 'managed-runner-fan', fan)
    (ROOT / 'portals.html').write_text(portals)

    (ROOT / 'tools' / 'portal-shots.lock.json').write_text(json.dumps(lock, indent=2) + '\n')
    print(json.dumps({n: [lock['images'][n]['width'], lock['images'][n]['height'], lock['images'][n]['path']] for n in NAMES}, indent=2))
    print('Filled the home page gallery and the /portals slots. Now run the tests.')


if __name__ == '__main__':
    sys.exit(main())
