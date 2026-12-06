#!/usr/bin/env python3
"""Import the verified portal screenshots into the website (December 2, 2026).

The owner's handoff path in mtheboss360-a11y/our-wellness-portal is
docs/screenshots/managed-network/{owner-network,owner-routes,runner}.png (or .webp), at a portal commit the owner relays.
Only those three files, from that commit, may fill the portal gallery: never the old dashboard, never a mockup.

    python3 -I tools/import-portal-shots.py --portal ../our-wellness-portal --commit <40-hex sha>
    python3 -I tools/import-portal-shots.py --refill     (re-render the slots from the lock file; images untouched)

What it does:
1. Reads each file with `git show <commit>:<path>` (it fetches origin first if the commit is not present).
2. Writes responsive copies to assets/img/managed-<name>-<width>.{avif,webp,jpg}: 800, 1280 and 1920 wide for a
   wide screen, 390 and 780 wide for a phone screen, never wider than the source.
3. Fills the slots between <!-- slot:managed-...:start --> and <!-- slot:managed-...:end --> in portals.html: one
   slot per screen (December 6, 2026: each slot holds only the image, which is not a link, because the images are
   already large enough; the steps beside it are written in portals.html), and the runner phone in
   the hero when the runner screen is a phone screen. It uses the alt text in tools/portal-shots.json and
   refuses to run while any alt text there is empty: write each one after looking at the image.
4. Records the commit, paths, sizes and sha256 of each source in tools/portal-shots.lock.json.
Run the tests afterwards (tests/site.test.mjs checks the gallery against the lock file).
"""
import argparse, hashlib, io, json, re, subprocess, sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
NAMES = ['owner-network', 'owner-routes', 'runner']
SLOT_FOR = {'owner-network': 'managed-owner-network', 'owner-routes': 'managed-owner-routes', 'runner': 'managed-runner'}
FAN_SLOT = 'managed-runner-fan'
SIZES = '(min-width:1000px) 640px, calc(100vw - 40px)'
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


def sizes_for(portals, slot):
    """The sizes value for one slot. A cropped screen (its .wt-device has --cw below 1, written in portals.html) is drawn
    1/--cw times wider than its frame, so the browser needs a wider file than an uncropped screen does."""
    start = portals.index(f'<!-- slot:{slot}:start')
    device = portals.rfind('<div class="wt-device', 0, start)
    m = re.match(r'<div class="wt-device[^"]*"(?: style="([^"]*)")?>', portals[device:]) if device >= 0 else None
    cw = re.search(r'--cw:\s*([\d.]+)', (m.group(1) or '') if m else '')
    cw = float(cw.group(1)) if cw else 1.0
    if not 0 < cw < 1:
        return SIZES
    return f'(min-width:1000px) {round(640 / cw)}px, calc((100vw - 40px) / {cw:g})'


def made_from_lock(im):
    """The (width, height) pairs written for one image, read back from its lock entry."""
    widths = sorted({int(re.search(r'-(\d+)\.(?:avif|webp|jpg)$', f).group(1)) for f in im['files']})
    return [(w, round(im['height'] * w / im['width'])) for w in widths]


def render(portals, lock, meta, made):
    """Fill every slot in portals.html: each screen's image (not a link: nothing on the site opens a larger copy) and the hero fan."""
    esc = lambda t: t.replace('&', '&amp;').replace('"', '&quot;').replace('<', '&lt;')
    portrait = lambda n: lock['images'][n]['height'] > lock['images'][n]['width']

    def photo(n):
        m = meta[n]
        return f'<span class="managed-photo">{picture(n, made[n], esc(m["alt"]), sizes_for(portals, SLOT_FOR[n]))}</span>'

    for n in NAMES:
        portals = fill(portals, SLOT_FOR[n], f'\n          {photo(n)}')
    fan = (f'\n      <div class="pr-phone pr-fan-3">{picture("runner", made["runner"], "", "min(200px, 30vw)", lazy=False)}</div>' if portrait('runner') else '')
    return fill(portals, FAN_SLOT, fan)


def refill():
    lock = json.loads((ROOT / 'tools' / 'portal-shots.lock.json').read_text())
    meta = json.loads((ROOT / 'tools' / 'portal-shots.json').read_text())
    made = {n: made_from_lock(lock['images'][n]) for n in NAMES}
    (ROOT / 'portals.html').write_text(render((ROOT / 'portals.html').read_text(), lock, meta, made))
    print('Re-rendered the /portals slots from the lock file.')


def main():
    if sys.argv[1:] == ['--refill']:
        return refill()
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
    (ROOT / 'portals.html').write_text(render((ROOT / 'portals.html').read_text(), lock, meta, made))
    (ROOT / 'tools' / 'portal-shots.lock.json').write_text(json.dumps(lock, indent=2) + '\n')
    print(json.dumps({n: [lock['images'][n]['width'], lock['images'][n]['height'], lock['images'][n]['path']] for n in NAMES}, indent=2))
    print('Filled the /portals slots. Now run the tests.')


if __name__ == '__main__':
    sys.exit(main())
