// The whole site: every page's head, header, footer and structured data; the words that must never appear;
// internal links, images and redirects; the sitemap; the forms. October 23, 2026: Local Impressions.
// December 2, 2026: the $600 managed plan (the owner's offer). Every page carries the plan's structured data and the
// slogan "Boots on the ground for your local business."; the old offer appears on no page but the attorney's terms; the
// price is $600 a month, with the owner's $7 and $96 only as a labelled example; the portal screenshots wait for the
// verified portal commit (the release gate at the end of this file).
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { read, PAGES, NAV, PORTAL, ORIGIN, FORBIDDEN, SLOGAN, OG_ALT, OLD_OFFER, OLD_SHOTS, FICTIONAL_SHOTS, SLOTS, slot, sentences, NEGATION, text, attr, tags, byId, mainOf, links, repoTextFiles, ROOT } from './html.mjs';

const page = Object.fromEntries(PAGES.map((p) => [p.file, read(p.file)]));
const headOf = (src) => src.slice(0, src.indexOf('</head>'));
const bodyOf = (src) => src.slice(src.indexOf('<body'));
const headerOf = (src) => /<header class="site-header"[\s\S]*?<\/header>/.exec(src)[0];
const footerOf = (src) => /<footer class="site-foot">[\s\S]*?<\/footer>/.exec(src)[0];
const meta = (src, key, name) => {
  const tag = tags(headOf(src), 'meta').find((t) => attr(t, key) === name);
  return tag ? attr(tag, 'content') : null;
};
const sha = (s) => createHash('sha256').update(s).digest('hex');
const toml = read('netlify.toml');
const REDIRECTS = [...toml.matchAll(/\[\[redirects\]\]([\s\S]*?)(?=\n\[\[|\n# |$)/g)].map((m) => {
  const b = m[1];
  const get = (k) => (new RegExp(`\\n\\s*${k}\\s*=\\s*"([^"]*)"`).exec(b) || [])[1];
  const status = Number((/\n\s*status\s*=\s*(\d+)/.exec(b) || [])[1]);
  return { from: get('from'), to: get('to'), status, force: /\n\s*force\s*=\s*true/.test(b), query: /\n\s*query\s*=/.test(b) };
}).filter((r) => r.from);
const fileForUrl = (url) => {
  const path = url.split('#')[0].split('?')[0];
  if (path === '/') return 'index.html';
  const clean = path.replace(/^\//, '');
  for (const c of [clean, clean + '.html', clean.replace(/\/$/, '') + '/index.html']) if (c && existsSync(new URL(c, ROOT))) return c;
  return null;
};
/* The pages that describe the managed plan, and so may show its $600 price. */
const PLAN_PAGES = new Set(['index.html', 'field-team.html', 'referral-network.html', 'faq.html', 'contact.html', ...PAGES.filter((p) => p.industry).map((p) => p.file)]);
const LEGAL = new Set(['terms.html', 'privacy.html']);

describe('every page: head', () => {
  const titles = new Map();
  const descs = new Map();
  for (const p of PAGES) {
    const src = page[p.file];
    test(`${p.file}: title, description, canonical, Open Graph, Twitter, icons and the stylesheet`, () => {
      assert.match(src, /^<!doctype html>\n<html lang="en"/);
      const title = text(/<title>([\s\S]*?)<\/title>/.exec(src)[1]);
      assert.ok(title.length >= 15 && title.length <= 70, `title length ${title.length}: ${title}`);
      if (!p.brandOnly) assert.match(title, /Local Impressions/); // the expo page keeps its own event title
      assert.ok(!titles.has(title), `title also used by ${titles.get(title)}`);
      titles.set(title, p.file);
      const desc = meta(src, 'name', 'description');
      assert.ok(desc && desc.length >= 70 && desc.length <= 175, `description length ${desc && desc.length}`);
      assert.ok(!descs.has(desc), `description also used by ${descs.get(desc)}`);
      descs.set(desc, p.file);
      if (p.noindex) {
        assert.equal(meta(src, 'name', 'robots'), 'noindex');
        assert.doesNotMatch(src, /rel="canonical"/);
      } else {
        assert.match(src, new RegExp(`<link rel="canonical" href="${ORIGIN}${p.url}">`));
        assert.equal(meta(src, 'property', 'og:url'), ORIGIN + p.url);
      }
      assert.equal(meta(src, 'property', 'og:type'), 'website');
      assert.equal(meta(src, 'property', 'og:site_name'), 'Local Impressions');
      assert.equal(meta(src, 'property', 'og:title'), meta(src, 'name', 'twitter:title'));
      assert.ok(meta(src, 'property', 'og:description'));
      assert.equal(meta(src, 'property', 'og:image'), `${ORIGIN}/assets/img/og-network.jpg?v=2`);
      assert.equal(meta(src, 'property', 'og:image:width'), '1200');
      assert.equal(meta(src, 'property', 'og:image:height'), '630');
      assert.ok(meta(src, 'property', 'og:image:alt'));
      assert.equal(meta(src, 'name', 'twitter:card'), 'summary_large_image');
      // the raw attribute holds single-escaped entities (&rsquo;); a double escape (&amp;rsquo;) would show as text in previews
      for (const t of tags(headOf(src), 'meta')) assert.doesNotMatch(attr(t, 'content') || '', /&amp;(?:[a-z]+|#\d+);/i, `${p.file}: double-escaped text in ${t.slice(0, 60)}`);
      assert.match(src, /<link rel="icon" href="\/assets\/owo-favicon\.ico"/);
      assert.match(src, /<link rel="apple-touch-icon" href="\/assets\/owo-apple-touch-icon\.png">/);
      assert.match(src, /<link rel="manifest" href="\/site\.webmanifest\?v=owc1">/);
      assert.match(src, /<link rel="stylesheet" href="\/assets\/site\.css">/);
      assert.match(src, /<script src="\/assets\/site\.js" defer><\/script>/);
      assert.equal((src.match(/<h1\b/g) || []).length, 1, 'one h1');
    });
    test(`${p.file}: LocalBusiness structured data (name, phone, service area, the slogan, the $600 offer)`, () => {
      const m = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(headOf(src));
      assert.ok(m, 'JSON-LD in the head');
      const d = JSON.parse(m[1]);
      assert.equal(d['@type'], 'LocalBusiness');
      assert.equal(d.name, 'Local Impressions');
      assert.equal(d.legalName, 'OUR Optimization LLC', 'the legal company identity');
      assert.deepEqual(d.alternateName, ['Our Local Network', 'Our Wellness Network']);
      assert.equal(d.telephone, '+1-331-271-6851');
      assert.equal(d.email, 'mustafa@ouroptimization.com');
      assert.deepEqual(d.areaServed, { '@type': 'Place', name: "Chicago's western suburbs, Illinois" }, 'the service area as on production (no town list)');
      assert.deepEqual([d.address.addressRegion, d.address.addressCountry], ['IL', 'US'], 'region and country only: no invented street address');
      assert.equal(d.url, ORIGIN + '/');
      assert.ok(existsSync(new URL(d.logo.replace(ORIGIN + '/', ''), ROOT)), 'the logo file exists');
      assert.equal(d.slogan, SLOGAN);
      /* December 2, 2026: the managed plan, $600 a month */
      assert.equal(d.makesOffer['@type'], 'Offer');
      assert.deepEqual(d.makesOffer.priceSpecification, { '@type': 'UnitPriceSpecification', price: 600, priceCurrency: 'USD', unitText: 'month' });
      assert.match(d.makesOffer.description, /Up to 30 field stops a month/);
      assert.match(d.makesOffer.description, /20 host businesses/);
      assert.doesNotMatch(JSON.stringify(d), /\btrial\b|guarantee|refund|Neighbou?rhood|Community plan|Our team visits/i, 'nothing of the old offer');
    });
  }
  test('og-network.jpg exists', () => assert.ok(existsSync(new URL('assets/img/og-network.jpg', ROOT))));
});

describe('every page: header and footer', () => {
  const home = headerOf(page['index.html']).replaceAll(' aria-current="page"', '');
  for (const p of PAGES) {
    const src = page[p.file];
    test(`${p.file}: the header`, () => {
      const h = headerOf(src);
      assert.match(h, /<a aria-label="Local Impressions home" class="brand" href="\/">/);
      assert.match(h, /<img src="\/assets\/img\/own-logo-360\.png" alt="Local Impressions" width="360" height="130">/);
      if (p.brandOnly) {
        /* November 23, 2026: the expo page keeps its logo-only header, plus the one Book a call button; no menu, no portal button */
        assert.doesNotMatch(h, /<nav|class="menu-btn"|btn-portal/);
        assert.match(h, /<\/picture><\/a>\s*<a class="btn btn-primary btn-head btn-book" href="\/contact">Book a call<\/a>\s*<\/div>\s*<\/header>/, 'Book a call right after the logo, as on every page');
        return;
      }
      assert.equal(h.replaceAll(' aria-current="page"', ''), home, 'the same header on every page');
      const nav = links(/<nav class="site-nav"[\s\S]*?<\/nav>/.exec(h)[0]);
      assert.deepEqual(nav.map((l) => [l.text, l.href]), [...NAV, ['Client Portal', PORTAL]], 'December 2, 2026: Pricing (/#pricing) after How it works');
      const current = nav.filter((l) => /aria-current="page"/.test(l.tag)).map((l) => l.href);
      assert.deepEqual(current, p.nav ? [NAV.find((n) => n[0] === p.nav)[1]] : []);
      /* November 23, 2026: Book a call is the header's main action on every page; Client Portal sits beside it */
      assert.match(h, /<a class="btn btn-primary btn-head btn-book" href="\/contact">Book a call<\/a>\s*<a class="btn btn-ghost btn-head btn-portal" href="https:\/\/www\.ournetworkportal\.com"><span class="bh-client">Client&nbsp;<\/span>Portal<\/a>/);
      assert.ok(h.indexOf('class="menu-btn"') < h.indexOf('<nav class="site-nav"'), 'the menu button comes before the menu it opens');
      /* phones: the portal's bottom tab bar, inside the header (November 14, 2026) */
      const bar = /<nav class="tabbar" aria-label="Shortcuts">[\s\S]*?<\/nav>/.exec(h);
      assert.ok(bar, 'the tab bar');
      assert.ok(h.indexOf('<nav class="site-nav"') < h.indexOf('<nav class="tabbar"'), 'after the main menu');
      assert.deepEqual(links(bar[0]).map((l) => [l.text, l.href]), NAV.slice(0, 4), 'the first four menu items, then More (Pricing sits under More on phones)');
      assert.match(bar[0], /<button class="tab tab-more" type="button" aria-expanded="false" aria-controls="site-nav">/, 'More opens the full menu');
      const tabNow = links(bar[0]).filter((l) => /aria-current="page"/.test(l.tag)).map((l) => l.href);
      const onBar = NAV.slice(0, 4).map((n) => n[1]);
      assert.deepEqual(tabNow, current.filter((c) => onBar.includes(c)), 'the tab for this page is marked, like the menu');
    });
    test(`${p.file}: the footer names the company, as on production`, () => {
      const f = text(footerOf(src));
      assert.equal(f, '© 2026 OUR Optimization LLC · Local Impressions is a service of OUR Optimization LLC. · Privacy Policy · Terms of Service', 'one legal line, no town list');
      assert.deepEqual(links(footerOf(src)).map((l) => l.href), ['/privacy', '/terms']);
    });
  }
  test('the private dinners page is retired (November 24, 2026): no served page links it or offers the dinner', () => {
    assert.ok(!existsSync(new URL('patient-network.html', ROOT)), 'the page is gone');
    assert.ok(!existsSync(new URL('assets/img/dinner-table.svg', ROOT)), 'its illustration is gone');
    for (const from of ['/patient-network', '/patient-network.html', '/patient-dinners', '/patient-dinners.html', '/events', '/events.html']) assert.ok(REDIRECTS.some((r) => r.from === from && r.to === '/' && r.status === 301), `${from} 301s to the home page`);
    assert.ok(!REDIRECTS.some((r) => r.to === '/patient-network' || r.to.startsWith('/patient-network#')), 'nothing redirects to the retired page');
    assert.doesNotMatch(read('sitemap.xml'), /patient-network/, 'not in the sitemap');
    assert.doesNotMatch(read('assets/site.js'), /'\/patient-network/, 'no old home anchor sends visitors to it');
    for (const p of PAGES) {
      if (LEGAL.has(p.file)) continue; // legal text: the owner and the attorney update it
      assert.doesNotMatch(bodyOf(page[p.file]), /patient-network|patient dinner/i, p.file);
    }
  });
  test('every page header has the Book a call button, once, the expo page included (November 23, 2026)', () => {
    for (const p of PAGES) {
      const h = headerOf(page[p.file]);
      assert.equal(h.split('<a class="btn btn-primary btn-head btn-book" href="/contact">Book a call</a>').length - 1, 1, p.file);
    }
  });
});

describe('words and claims', () => {
  test('none of the retired words appear in any file the site serves (the unshipped town line included)', () => {
    for (const f of repoTextFiles()) {
      if (f.startsWith('tests/')) continue;
      const src = read(f);
      for (const w of FORBIDDEN) assert.ok(!src.includes(w), `${f} contains "${w}"`);
    }
  });
  test('no em or en dashes and never the word "sample", anywhere in any page (head and comments included)', () => {
    for (const p of PAGES) {
      assert.doesNotMatch(page[p.file], /[–—]|&[mn]dash;|&#821[12];|&#x201[34];/i, p.file);
      assert.doesNotMatch(page[p.file], /sample/i, p.file);
    }
  });
  test('the phone number appears only on the home page, /contact and /thanks', () => {
    const allowed = new Set(['index.html', 'contact.html', 'thanks.html']);
    for (const p of PAGES) {
      const has = /331.?271.?6851/.test(bodyOf(page[p.file]));
      assert.equal(has, allowed.has(p.file), p.file);
    }
  });
  test('no testimonials, reviews, ratings or scores', () => {
    for (const p of PAGES) {
      const t = text(mainOf(page[p.file]));
      // the legal pages may name testimonial text among the materials a clinic hands us; no page shows one
      const legal = LEGAL.has(p.file);
      assert.doesNotMatch(t, legal ? /★|\b\d(\.\d)? out of 5\b|five[- ]star/i : /testimonial|★|\b\d(\.\d)? out of 5\b|five[- ]star/i, p.file);
      assert.doesNotMatch(page[p.file], /AggregateRating|"review"/, p.file);
    }
  });
});

describe('links, images and redirects', () => {
  test('every internal link opens a page, a file or a redirect, and every #anchor exists', () => {
    for (const p of PAGES) {
      for (const l of links(page[p.file])) {
        const h = l.href;
        if (!h || /^(https?:|mailto:|tel:)/.test(h)) continue;
        if (h.startsWith('#')) {
          if (h.length > 1) assert.ok(new RegExp(`\\sid="${h.slice(1)}"`).test(page[p.file]), `${p.file}: ${h}`);
          continue;
        }
        const path = h.split('#')[0].split('?')[0];
        const f = fileForUrl(path);
        const r = REDIRECTS.find((x) => x.from === path && !x.query);
        assert.ok(f || r, `${p.file}: ${h} goes nowhere`);
        const hash = h.includes('#') ? h.split('#')[1] : null;
        if (f && hash && f.endsWith('.html')) assert.ok(new RegExp(`\\sid="${hash}"`).test(read(f)), `${p.file}: ${h}, no #${hash} on ${f}`);
      }
    }
  });
  test('every anchor production linked to across pages still exists (old links keep landing on their section)', () => {
    /* every cross-page #anchor in production's pages, scripts and netlify.toml on December 2, 2026 */
    const KEEP = ['/#industries', '/#dashboard', '/referral-network#agreement', '/referral-network#dashboard', '/referral-network#levels', '/referral-network#nfc', '/referral-network#matching', '/referral-network#choosing', '/field-team#treats', '/faq#healthcare', '/faq#add-ons', '/contact#call'];
    for (const u of KEEP) {
      const [path, id] = u.split('#');
      const f = fileForUrl(path);
      assert.ok(f, `${u}: the page exists`);
      assert.ok(new RegExp(`\\sid="${id}"`).test(read(f)), `${u}: #${id} is gone from ${f}`);
    }
  });
  test('every redirect that ends in an #anchor lands on a section that exists', () => {
    const missing = [];
    for (const r of REDIRECTS.filter((x) => x.to && x.to.includes('#') && x.status !== 404)) {
      const [path, id] = r.to.split('#');
      const f = fileForUrl(path);
      assert.ok(f, `${r.from} -> ${r.to}: no such page`);
      if (!new RegExp(`\\sid="${id.split('?')[0]}"`).test(read(f))) missing.push(`${r.from} -> ${r.to}`);
    }
    assert.deepEqual(missing, [], 'these redirects land on an anchor the page no longer has');
  });
  test('every image, source and poster on every page exists, and every <img> has width and height', () => {
    for (const p of PAGES) {
      const src = page[p.file];
      const urls = [];
      for (const t of [...tags(src, 'img'), ...tags(src, 'source'), ...tags(src, 'video')]) {
        for (const a of ['src', 'srcset', 'poster']) {
          const v = attr(t, a);
          if (!v) continue;
          for (const part of v.split(',')) urls.push(part.trim().split(/\s+/)[0]);
        }
      }
      for (const t of tags(src, 'img')) assert.ok(attr(t, 'width') && attr(t, 'height'), `${p.file}: ${t.slice(0, 80)}`);
      for (const u of urls.filter((x) => x.startsWith('/'))) {
        if (u === '/assets/video/van-route.mp4') continue;
        assert.ok(existsSync(new URL(u.slice(1), ROOT)), `${p.file}: missing ${u}`);
      }
    }
  });
  test('/flyer-network and every older flyer path 301 straight to /referral-network (printed QR codes keep working)', () => {
    for (const from of ['/flyer-network', '/flyer-network.html', '/flyer-drops', '/flyer-drops.html', '/flyers', '/direct-mail']) {
      const r = REDIRECTS.find((x) => x.from === from);
      assert.ok(r, from);
      assert.deepEqual([r.to, r.status, r.force], ['/referral-network', 301, true], from);
    }
    assert.ok(!existsSync(new URL('flyer-network.html', ROOT)), 'the flyer page file is gone');
  });
  test('no redirect points at another redirect, and every target exists', () => {
    const froms = new Set(REDIRECTS.filter((r) => !r.query).map((r) => r.from));
    for (const r of REDIRECTS) {
      if (r.status === 404) continue;
      const to = r.to.split('#')[0].split('?')[0];
      assert.ok(!froms.has(to), `${r.from} -> ${r.to} chains`);
      assert.ok(fileForUrl(to) || to === '/', `${r.from} -> ${r.to}: no such page`);
    }
  });
  test('the sample contract page is gone (November 19, 2026): its old address and its .html go straight to /contact, and nothing links to it', () => {
    assert.ok(!existsSync(new URL('sample-contract.html', ROOT)));
    for (const from of ['/sample-contract', '/sample-contract.html']) {
      const r = REDIRECTS.find((x) => x.from === from);
      assert.ok(r, from);
      assert.deepEqual([r.to, r.status, r.force], ['/contact', 301, true], from);
    }
    for (const p of PAGES) assert.doesNotMatch(page[p.file], /href="\/sample-contract/, p.file);
    assert.doesNotMatch(read('sitemap.xml'), /sample-contract/);
  });
  test('only one trial guarantee anywhere: the 45-day sign-up guarantee is gone from every page, the terms and the privacy policy', () => {
    for (const p of PAGES) assert.doesNotMatch(text(bodyOf(page[p.file])), /45 days|fewer than 5 tracked|two trial guarantees|both guarantees|second trial guarantee|two written guarantees/i, p.file);
    for (const p of PAGES) assert.doesNotMatch(page[p.file], /two guarantees|two trial guarantees|two written guarantees/i, `${p.file}: no "two guarantees" anywhere, meta descriptions included`);
  });
  test('the URLs that must not change still exist', () => {
    for (const f of ['privacy.html', 'terms.html', 'review-tags.html', 'website-design.html', 'expo-vendors.html', 'online-search-network.html', 'portals.html', 'field-team.html', 'referral-network.html', 'faq.html', 'about.html', 'contact.html', 'thanks.html']) assert.ok(existsSync(new URL(f, ROOT)), f);
    assert.ok(REDIRECTS.some((r) => r.from === '/vendors' && r.to === '/expo-vendors'));
    for (const from of ['/boots-on-the-ground', '/boots-on-the-ground.html', '/growth-team', '/growth-team.html']) assert.ok(REDIRECTS.some((r) => r.from === from && r.to === '/field-team' && r.status === 301), from);
  });
  test('repository files that are not the site are not served', () => {
    for (const from of ['/tests/*', '/tools/*', '/README.md', '/netlify.toml', '/.claude/*']) {
      const r = REDIRECTS.find((x) => x.from === from);
      assert.ok(r && r.status === 404 && r.force, from);
    }
  });
});

describe('sitemap and robots', () => {
  const sm = read('sitemap.xml');
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  test('the sitemap lists every indexable page once, and nothing else (no /pricing: the price is on the home page)', () => {
    const want = PAGES.filter((p) => !p.noindex).map((p) => ORIGIN + p.url).sort();
    assert.deepEqual([...locs].sort(), want);
    assert.equal(new Set(locs).size, locs.length);
    assert.equal((sm.match(/<lastmod>2026-\d\d-\d\d<\/lastmod>/g) || []).length, locs.length, 'every page has a lastmod date');
    assert.doesNotMatch(sm, /pricing/);
  });
  test('robots.txt points at the sitemap', () => assert.match(read('robots.txt'), /Sitemap: https:\/\/ouroptimization\.com\/sitemap\.xml/));
});

describe('forms (Netlify detects them from the static HTML)', () => {
  test('dinner-call on /contact: the three topics, the honeypot and the patient information line', () => {
    const src = page['contact.html'];
    const form = /<form\b[^>]*name="dinner-call"[\s\S]*?<\/form>/.exec(src)[0];
    const open = /<form\b[^>]*>/.exec(form)[0];
    assert.equal(attr(open, 'method'), 'POST');
    assert.equal(attr(open, 'action'), '/thanks');
    assert.equal(attr(open, 'data-netlify'), 'true');
    assert.equal(attr(open, 'netlify-honeypot'), 'bot-field');
    assert.match(form, /<input type="hidden" name="form-name" value="dinner-call">/);
    assert.match(form, /name="bot-field"/);
    const radios = tags(form, 'input').filter((t) => attr(t, 'name') === 'dinner');
    assert.deepEqual(radios.map((t) => attr(t, 'value')), ['Referral routes', 'Online search / review tags / website', 'Not sure yet']);
    assert.match(text(form), /Please don't include any health or patient information\./);
    for (const name of ['name', 'clinic', 'phone', 'email', 'town', 'best_time', 'message']) assert.match(form, new RegExp(`name="${name}"`), name);
  });
  test('dinner-call on /contact is the production form; only the first choice\'s visible label changed (December 2, 2026: "The $600 managed plan", value still "Referral routes")', () => {
    const form = /<form\b[^>]*name="dinner-call"[\s\S]*?<\/form>/.exec(page['contact.html'])[0];
    assert.equal(sha(form.replace('required>The $600 managed plan</label>', 'required>Referral routes</label>')), '43c2c632065eb3cc66fc90973b5981fa6d5a025fbe40973a473065d52d6b6c0c', 'otherwise byte for byte production');
    assert.equal(sha(form), 'bfb095d6e821af5f21dc12a37122031c5c00df026bd9335fd231f9f51bd8a80c');
  });
  test('expo-vendor on /expo-vendors: the form and its script are byte-for-byte the live ones', () => {
    const src = page['expo-vendors.html'];
    const form = /<form\b[^>]*name="expo-vendor"[\s\S]*?<\/form>/.exec(src)[0];
    assert.equal(sha(form), '9b90cacb95089ed848f8039dc3a257ab6c739ecf227c67b1adf1f70cb98999d8');
    const inline = [...src.matchAll(/<script>[\s\S]*?<\/script>/g)].map((m) => m[0]).filter((s) => /expo/i.test(s) || /getElementById/.test(s));
    assert.ok(inline.some((s) => sha(s) === 'f530f0a4ae2fbdd10d37e2bdc9056f2e217ac406d57dfb18336d85a82cf213bf'), 'the inline form script is unchanged');
  });
  test('only these two forms exist on the site', () => {
    const names = PAGES.flatMap((p) => [...page[p.file].matchAll(/<form\b[^>]*name="([^"]+)"/g)].map((m) => m[1]));
    assert.deepEqual(names.sort(), ['dinner-call', 'expo-vendor']);
  });
});

describe('assets', () => {
  test('no draft van videos ship', () => {
    const vids = existsSync(new URL('assets/video/', ROOT)) ? readdirSync(new URL('assets/video/', ROOT)) : [];
    assert.deepEqual(vids.filter((f) => /^van-route.+\.mp4$/.test(f)), []);
  });
  test('the favicon set and the manifest carry the new name', () => {
    const m = JSON.parse(read('site.webmanifest'));
    assert.equal(m.name, 'Local Impressions');
    for (const f of ['favicon.ico', 'assets/owo-favicon.ico', 'assets/owo-icon-16.png', 'assets/owo-icon-32.png', 'assets/owo-icon-192.png', 'assets/owo-icon-512.png', 'assets/owo-apple-touch-icon.png', 'apple-touch-icon.png']) assert.ok(existsSync(new URL(f, ROOT)), f);
  });
});

/* November 20, 2026: the vertical-led site. The field team, Treats for Staff, the compliance wording, no sample labels,
   the placeholders the owner fills in, and the naming. These hold on every page, generated industry pages included.
   December 2, 2026: the price rules for the $600 managed plan replace "no pricing". */
describe('every page: the November 20, 2026 rules, and the price rules (December 2, 2026)', () => {
  const PLACEHOLDERS = []; /* November 21, 2026: no placeholder text anywhere */
  const HEALTHCARE = ['industries/med-spas.html', 'industries/dental.html', 'industries/chiropractic-physical-therapy.html'];
  const TODO = '<!-- TODO: attorney review of courtesy program before publishing healthcare pages -->';
  for (const p of PAGES) {
    const src = page[p.file];
    const t = text(bodyOf(src));
    test(`${p.file}: no staff courtesy, no old names, treats never tied to referrals`, () => {
      const withoutTodo = src.replaceAll(TODO, '');
      assert.doesNotMatch(withoutTodo, /courtesy|complimentary consultation/i, 'the staff courtesy program is gone');
      assert.doesNotMatch(src, /Organic Growth Team|Growth team|outsourced field sales team/i);
      if (p.file !== 'faq.html') assert.doesNotMatch(t, /whether or not (they|anyone) (ever )?(send|refer)/i, 'only the FAQ says the treats do not depend on referrals');
      assert.doesNotMatch(t, /HIPAA[- ]compliant/i, 'the HIPAA sentence waits for the owner (assets/site-config.js)');
      /* the coffee, donuts or breakfast are hospitality for the host's staff: a sentence that names them never ties them to
         referrals, sign-ups or results, unless it says they are not tied (the FAQ's "whether or not" line, "never tied to") */
      for (const s of sentences(bodyOf(src))) {
        if (!/coffee|donut|breakfast|treats?\b|refreshment|pastr|snack/i.test(s) || NEGATION.test(s) || s.endsWith('?')) continue;
        assert.doesNotMatch(s, /refer|sign-?up|reward|results?\b|per customer|commission|in exchange/i, `${p.file}: "${s}"`);
      }
    });
    test(`${p.file}: no unfinished placeholder text, visible or hidden (November 21, 2026)`, () => {
      for (const ph of t.match(/\[[A-Z][A-Z :,'-]+\]/g) || []) assert.ok(PLACEHOLDERS.includes(ph), ph);
      assert.doesNotMatch(src, /\[(STARTING PRICE|MINIMUM TERM|CAMPAIGN LENGTH|STOPS PER MONTH[^\]]*|FOUNDING [A-Z]+|CLIENT [A-Z, ]+|PLACEHOLDER|TOWN|INDUSTRY|STOPS|SIGN-UPS|BOOKINGS|CLIENT QUOTE)\]/);
    });
    test(`${p.file}: the old offer is gone (trial, plans, routes of 5, the two team levels, tap-to-schedule, the 30-day refund)`, () => {
      if (p.file === 'terms.html') return; /* the attorney's terms keep their own words */
      assert.doesNotMatch(src, /href="\/pricing|\?about=pricing/, 'no links to /pricing: the price is at /#pricing');
      const head = [text(/<title>([\s\S]*?)<\/title>/.exec(src)[1]), meta(src, 'name', 'description'), meta(src, 'property', 'og:description'), meta(src, 'name', 'twitter:description')].join(' ');
      for (const [where, s] of [['copy', t], ['head', head]]) {
        const m = OLD_OFFER.exec(s);
        assert.ok(!m, `${p.file} (${where}): "${m && s.slice(Math.max(0, m.index - 60), m.index + 60)}"`);
      }
    });
    test(`${p.file}: prices: $600 only where the plan is described; $7 and $96 only in a labelled example; no other amounts`, () => {
      if (p.file === 'terms.html') return; /* the legal terms keep how prices are agreed in writing */
      const head = [text(/<title>([\s\S]*?)<\/title>/.exec(src)[1]), meta(src, 'name', 'description'), meta(src, 'property', 'og:description'), meta(src, 'name', 'twitter:description')].join(' ');
      for (const [where, s] of [['copy', t], ['head', head]]) {
        for (const m of s.matchAll(/\$\s?(\d[\d,]*(?:\.\d+)?)/g)) {
          const amount = m[1];
          if (amount === '600') { assert.ok(PLAN_PAGES.has(p.file), `${p.file} (${where}): $600 on a page that does not describe the plan`); continue; }
          assert.ok(['7', '96', '738'].includes(amount), `${p.file} (${where}): $${amount} is not part of the offer`);
          const before = s.slice(0, m.index);
          const label = before.lastIndexOf('Example only:');
          assert.ok(label >= 0 && !/[.!?]/.test(before.slice(label + 'Example only:'.length)), `${p.file} (${where}): $${amount} outside a sentence labelled "Example only:"`);
        }
      }
    });
  }
  test('the old offer stays only in the attorney\'s terms, which keep their own words; the FAQ no longer states the 30-day guarantee', () => {
    const g = 'If we have not visited all 5 businesses and set up your codes within 30 days, your trial fee comes back. You keep the partner relationships either way.';
    assert.ok(text(page['terms.html']).includes(g), 'the terms keep the guarantee (legal text: the owner and the attorney update it)');
    const where = PAGES.filter((p) => p.file !== 'terms.html').filter((p) => text(page[p.file]).includes('within 30 days')).map((p) => p.file);
    assert.deepEqual(where, [], 'no page but the terms states it');
  });
  test('the program notes explain the current offer and preserve the original legal text', () => {
    const note = /<!-- managed-service-note:start -->[\s\S]*?<!-- managed-service-note:end -->\n/;
    const expected = {
      'terms.html': '4595f262f93c363ece2f5c6775bcfceed770c70d0fa3c634fbf907d3bc1149f3',
      'privacy.html': 'a569676b171f6571e870d9fd20a24e4b91c4fc2ca0419179db885f99f2373306',
    };
    for (const [file, digest] of Object.entries(expected)) {
      const body = mainOf(page[file]);
      assert.ok(note.test(body));
      assert.equal(sha(body.replace(note, '')), digest, file + ' retains the previously published text');
    }
    const terms = text(mainOf(page['terms.html']).match(note)[0]);
    assert.match(terms, /\$600 per month, billed at month-end/);
    assert.match(terms, /new stands supplied at your agreed price and refreshments at actual receipt cost/);
    assert.match(terms, /earlier agreements that include them/);
    assert.match(text(mainOf(page['privacy.html']).match(note)[0]), /Each new stand identifies its host business/);
  });
  test('the healthcare industry pages and the FAQ carry the attorney-review note and the state-rules line; the FAQ keeps its treats line', () => {
    for (const f of HEALTHCARE) {
      assert.ok(page[f].includes(TODO), f);
      assert.match(text(bodyOf(page[f])), /Partner programs for healthcare practices are reviewed for compliance with applicable state rules before launch\./, f);
      assert.match(page[f], /<p class="hipaa-line" data-flag="hipaaConfirmed" data-flag-text="hipaaText" hidden><span><\/span><\/p>/, f);
    }
    for (const p of PAGES.filter((x) => x.industry && !HEALTHCARE.includes(x.file))) assert.ok(!page[p.file].includes(TODO), `${p.file}: the note is for the healthcare pages`);
    const faq = page['faq.html'];
    assert.ok(faq.includes(TODO));
    assert.match(text(bodyOf(faq)), /Partner programs for healthcare practices are reviewed for compliance with applicable state rules before launch\./);
    assert.match(text(bodyOf(faq)), /Refreshments are for everyone on shift during introductions and monthly visits\. They are never tied to referrals\./);
    assert.match(faq, /<script src="\/assets\/site-config\.js" defer><\/script>\n<script src="\/assets\/site\.js" defer>/);
  });
  test('the industry pages: titles and descriptions name the towns; each page is in the menu-less list and the sitemap', () => {
    const towns = ['Oak Brook', 'Lombard', 'Elmhurst', 'Naperville', 'Downers Grove', 'Hinsdale'];
    for (const p of PAGES.filter((x) => x.industry)) {
      const d = meta(page[p.file], 'name', 'description');
      assert.ok(towns.filter((x) => d.includes(x)).length >= 2, `${p.file}: ${d}`);
      assert.ok(read('sitemap.xml').includes(`<loc>${ORIGIN}${p.url}</loc>`), p.url);
    }
  });
});

/* November 23, 2026: the FAQ answers every question; the add-ons and the industry pages, named as their own pages name
   them; "Level 1" and "Level 2" are gone; and How it works says how matching works without claims about software.
   December 2, 2026: the two levels gave way to two separate offers, the managed plan and software only. */
describe('November 23, 2026: every question answered, plain names, matching', () => {
  /* the words a visitor sees: an element marked hidden does not count as an answer */
  const visible = (s) => text(s.replace(/<([a-z0-9]+)\b[^>]*\shidden\b[^>]*>[\s\S]*?<\/\1>/gi, ' '));
  const questions = (src) => [...src.matchAll(/<details\b[^>]*>([\s\S]*?)<\/details>/g)].map((m) => {
    const q = /<summary>([\s\S]*?)<\/summary>([\s\S]*)$/.exec(m[1]);
    return { q: q ? text(q[1]) : '', rest: q ? q[2] : m[1] };
  });
  const faqQ = (summary) => questions(page['faq.html']).find((x) => x.q === summary);
  test('every FAQ question on every page has a real answer under it', () => {
    assert.ok(questions(page['faq.html']).length >= 15, 'the FAQ page has its questions');
    for (const p of PAGES) {
      for (const { q, rest } of questions(page[p.file])) {
        assert.match(q, /\?$/, `${p.file}: a question in the summary: "${q}"`);
        const ans = /^\s*<div class="answer">([\s\S]*)<\/div>\s*$/.exec(rest);
        assert.ok(ans, `${p.file}: "${q}" has an answer block right under it`);
        const a = visible(ans[1]);
        assert.ok(a.split(' ').length >= 4 && /\w[.?!]/.test(a), `${p.file}: "${q}" has an empty or unfinished answer: "${a}"`);
      }
    }
  });
  test('"Do you offer anything besides the visits?": the three add-on pages, each described in its own words', () => {
    const a = faqQ('Do you offer anything besides the visits?');
    assert.ok(a, 'the question is on the FAQ');
    assert.ok(byId(page['faq.html'], 'add-ons').includes('Do you offer anything besides the visits?'), 'it keeps id="add-ons" (/faq#add-ons)');
    assert.deepEqual(links(a.rest).map((l) => l.href), ['/review-tags', '/online-search-network', '/website-design']);
    const said = text(a.rest).toLowerCase();
    for (const [f, phrases] of [
      ['review-tags.html', ['counter stands, table tents, cards and stickers', 'in your logo and colors', 'one tap or scan opens your google review form']],
      ['online-search-network.html', ['google ads in your own account', 'pay google directly']],
      ['website-design.html', ['rebuilt around the customers you want', 'call or book on every page']]
    ]) {
      const own = (text(page[f]) + ' ' + meta(page[f], 'name', 'description')).toLowerCase();
      for (const w of phrases) {
        assert.ok(said.includes(w), `the FAQ says "${w}"`);
        assert.ok(own.includes(w), `${f} says "${w}" itself`);
      }
    }
  });
  test('"Is there a page for my kind of practice?": all eight industry pages, named as in tools/industries/*.json', () => {
    const a = faqQ('Is there a page for my kind of practice?');
    assert.ok(a, 'the question is on the FAQ');
    const got = links(a.rest).map((l) => [l.text, l.href]);
    const files = readdirSync(new URL('tools/industries/', ROOT)).filter((f) => f.endsWith('.json'));
    const want = files.map((f) => JSON.parse(read('tools/industries/' + f))).sort((x, y) => x.order - y.order).map((j) => [j.name, '/industries/' + j.slug]);
    assert.equal(want.length, 8);
    assert.deepEqual(got, want);
    for (const [, href] of got) assert.ok(PAGES.some((p) => p.url === href), href);
  });
  test('no page says "Level 1" or "Level 2"; How it works #levels holds the two separate offers: the managed plan and software only', () => {
    for (const p of PAGES) assert.doesNotMatch(page[p.file].replace(/<!--[\s\S]*?-->/g, ' '), /\bLevel [12]\b/i, p.file);
    const lv = byId(page['referral-network.html'], 'levels');
    const lt = text(lv);
    assert.match(lt, /Managed plan or software only\./);
    assert.match(lt, /Only the managed plan comes with our runner\./);
    assert.ok(links(lv).some((l) => l.href === '/contact?about=managed'), 'the managed plan books a call');
    assert.ok(links(lv).some((l) => l.href === '/contact?about=software-only'), 'software only is asked about on a call');
  });
  test('How it works: how matching works, in one short beat, and no claims about software', () => {
    const m = text(byId(page['referral-network.html'], 'matching'));
    assert.match(m, /Choosing 20 businesses near you\. Never a competitor\. Our team checks each business before the runner visits\. Tell us which ones to skip\./);
    assert.match(m, /We never match you with a business that competes with you\./);
    for (const p of PAGES) {
      if (p.file === 'terms.html') continue; /* the legal terms keep their own wording */
      assert.doesNotMatch(text(page[p.file]), /matching software|ranks the best fits|you may not know yet/i, p.file);
    }
    for (const id of ['matching', 'choosing', 'route', 'nfc', 'treats', 'month', 'dashboard', 'agreement', 'levels']) assert.match(page['referral-network.html'], new RegExp(`\\sid="${id}"`), `#${id} stays: other pages link here`);
  });
});

/* November 23, 2026 (integration): one share image for every page, so one description of it and one set of structured
   data; and the claims held to their sources. December 2, 2026: the share image carries the owner's line. */
describe('the share image, and only what the sources back', () => {
  const TERMS = text(read('terms.html'));
  const ldOf = (src) => /<script type="application\/ld\+json">[\s\S]*?<\/script>/.exec(headOf(src))[0];
  test('every page describes the share image as it is, and carries the home page\'s structured data (the slogan, the $600 offer)', () => {
    const alt = meta(page['index.html'], 'property', 'og:image:alt');
    assert.equal(alt, OG_ALT);
    for (const p of PAGES) {
      assert.equal(meta(page[p.file], 'property', 'og:image:alt'), alt, p.file);
      assert.equal(ldOf(page[p.file]), ldOf(page['index.html']), `${p.file}: the same LocalBusiness data as the home page`);
    }
  });
  test('About: the owner\'s story in his own facts (November 23, 2026), nothing added', () => {
    const st = text(byId(page['about.html'], 'story'));
    assert.match(st, /Our story It started with my mom.s clinic\./);
    assert.match(st, /I.m Mustafa Siddiqui\. My mom, Dr\. Farhana, runs a pediatric clinic\. I started out as her marketing team, and I ran the flyers for her business myself\./);
    assert.match(st, /While I did, her clinic grew from 380K in revenue to more than 800K\. I got to see what that meant for her\./);
    assert.match(st, /When you work with us, you work with me directly\./);
    assert.doesNotMatch(st, /families who found her|patients|\$\d/, 'no facts he did not give; the figures are revenue, written without a dollar sign');
  });
  test('the portals: names and numbers reach your portal and us (the terms); the runner carries your stands and the coffee', () => {
    const t = text(mainOf(page['portals.html']));
    assert.match(TERMS, /Sign-ups reach your client portal, and us/);
    assert.match(t, /Sign-ups reach your portal, and us\. In the portal, only you and your front desk see names and numbers\. Our team.s logins see counts, not names\./, 'the terms: sign-ups reach the portal and us; the portal code: admin logins see counts only');
    assert.doesNotMatch(t, /Only you and your front desk see names/, 'scoped to the portal, never absolute');
    assert.match(t, /What they are carrying: your stands, and coffee, donuts or breakfast\./);
    assert.match(t, /For whoever walks the route: our runner on the managed plan, or your own staff on software only\./);
    assert.match(t, /Taps, scans and form sign-ups for each host\. Bookings only when verified\./);
    assert.doesNotMatch(t, /treats and referral cards|flyers and staff cards|staff cards?\b|Pick up to five businesses/);
  });
  test('no promises the sources do not make: the treats on Field Team, the expo, the ads', () => {
    const ft = text(mainOf(page['field-team.html']));
    assert.match(ft, /Modest by design\. Never gift cards, cash, free services or anything of real value\./);
    assert.doesNotMatch(ft, /picked up that morning|fresh-baked/i);
    const expo = text(mainOf(page['expo-vendors.html']));
    assert.match(expo, /expecting and new parents meet local providers for their family\./);
    assert.doesNotMatch(expo, /next decade|future patients/i);
    assert.match(text(mainOf(page['online-search-network.html'])), /Your ads can be there when they do\./);
  });
});

/* December 2, 2026: the $600 managed plan, in the owner's facts, across the pages that describe it. */
describe('December 2, 2026: the managed plan across the site', () => {
  test('/pricing and /pricing.html 301 to the home page\'s #pricing; the menu links there', () => {
    assert.ok(!existsSync(new URL('pricing.html', ROOT)), 'no pricing page: the price is a section of the home page');
    for (const from of ['/pricing', '/pricing.html']) {
      const r = REDIRECTS.find((x) => x.from === from);
      assert.ok(r, from);
      assert.deepEqual([r.to, r.status, r.force], ['/#pricing', 301, true], from);
    }
    assert.match(page['index.html'], /<section\b[^>]*\sid="pricing"/);
    assert.deepEqual(NAV[4], ['Pricing', '/#pricing']);
  });
  test('how many hosts say yes, and how fast, varies: said on the pages that explain the visits, and no page promises a timeline', () => {
    for (const f of ['index.html', 'field-team.html', 'referral-network.html', 'faq.html', ...PAGES.filter((p) => p.industry).map((p) => p.file)]) {
      assert.match(text(mainOf(page[f])), /How many (say yes|businesses say yes), and how (fast|long it takes( to reach 20)?), varies\./, f);
    }
    for (const p of PAGES) {
      if (LEGAL.has(p.file)) continue;
      for (const s of sentences(bodyOf(page[p.file]))) {
        if (NEGATION.test(s) || s.endsWith('?')) continue; /* "We don't guarantee clients, bookings or a timeline." says what we do not promise */
        assert.doesNotMatch(s, /\b(within|in) (\d+|a few|two|three) (days|weeks|months)\b|guarantee|we promise|promise (you )?(clients|customers|bookings|results|a timeline)|placement timeline/i, `${p.file}: "${s}"`);
      }
    }
  });
  test('what the portal shows: taps, scans and form sign-ups for each host; bookings only when verified', () => {
    for (const f of ['index.html', 'field-team.html', 'referral-network.html', 'faq.html', 'portals.html', ...PAGES.filter((p) => p.industry).map((p) => p.file)]) {
      const t = text(mainOf(page[f]));
      assert.match(t, /[Tt]aps(,| and) scans/, `${f}: taps and scans`);
      assert.match(t, /[Bb]ookings?(,| only| shows only)? (only )?(when|once) (they are |it is )?verified/, `${f}: bookings only when verified`);
    }
  });
  test('plain copy: on the pages this release rewrote, every sentence is under 20 words', () => {
    for (const f of ['index.html', 'field-team.html', 'referral-network.html', 'faq.html', 'portals.html', 'contact.html', ...PAGES.filter((p) => p.industry).map((p) => p.file)]) {
      for (const s of sentences(mainOf(page[f]).replace(/<!--[\s\S]*?-->/g, ' ')).filter((x) => /[.?!]$/.test(x))) {
        const n = s.split(/\s+/).length;
        assert.ok(n < 20, `${f}: ${n} words: "${s}"`);
      }
    }
  });
  test('nobody is paid per referral or per customer, said on the pages that explain the plan', () => {
    for (const f of ['index.html', 'field-team.html', 'referral-network.html', 'faq.html', ...PAGES.filter((p) => p.industry).map((p) => p.file)]) {
      assert.match(text(mainOf(page[f])), /Nobody is paid per referral/, f);
    }
  });
  test('software only is a separate offer: no price, no runner, smaller than the managed plan', () => {
    for (const f of ['index.html', 'referral-network.html']) {
      const blocks = [...page[f].matchAll(/<div class="sw-only[^"]*">([\s\S]*?)<\/div>/g)].map((m) => m[1]);
      assert.equal(blocks.length, 1, `${f}: one software only block`);
      const b = blocks[0];
      assert.match(b, /<h3>Software only<\/h3>/, `${f}: a sub-heading, not a plan card`);
      assert.doesNotMatch(text(b), /\$\s?\d/, `${f}: no price is set for software only`);
      assert.match(text(b), /no runner/, `${f}: it has no runner`);
      assert.ok(links(b).some((l) => l.href === '/contact?about=software-only'), `${f}: ask about it on a call`);
      assert.doesNotMatch(b, /price-card|plan-price|lv-card/, `${f}: not styled as a plan`);
    }
    const faq = byId(page['faq.html'], 'software-only');
    assert.ok(faq, 'the FAQ answers it (#software-only)');
    assert.doesNotMatch(text(faq), /\$\s?\d/);
    assert.match(text(faq), /It has no runner and is not the managed plan\./);
  });
  test('no Franklin Park on any page (an unmerged change, not production)', () => {
    for (const p of PAGES) assert.doesNotMatch(page[p.file], /Franklin/i, p.file);
  });
});

/* December 2, 2026: the old dashboard screenshots came off every page. The new portal screenshots come only from the
   verified portal commit, through tools/import-portal-shots.py, which writes tools/portal-shots.lock.json. */
describe('portal screenshots', () => {
  test('no old dashboard screenshots on any page (portal2-*, the old owner overview, runner week and runner route)', () => {
    for (const p of PAGES) assert.doesNotMatch(page[p.file], OLD_SHOTS, p.file);
    for (const p of PAGES) assert.doesNotMatch(page[p.file], /data-ptour|class="ptour|own-stats|demo account/i, `${p.file}: the old portal tour and its demo figures are gone`);
  });
  test('/portals keeps the fictional front desk and form screens', () => {
    for (const n of FICTIONAL_SHOTS) assert.match(page['portals.html'], new RegExp(`/assets/img/${n}-\\d+\\.(jpg|webp|avif)`), n);
    for (const p of PAGES.filter((x) => x.file !== 'portals.html')) assert.doesNotMatch(page[p.file], /\/assets\/img\/portal3-/, `${p.file}: the portal3 screens live on /portals only`);
  });
  test('the gallery and portal page show the three verified captures and open the original files', () => {
    for (const [f, names] of Object.entries(SLOTS)) {
      for (const n of names) {
        assert.equal(page[f].split(`<!-- slot:${n}:start`).length - 1, 1, `${f}: one ${n} start marker`);
        assert.equal(page[f].split(`<!-- slot:${n}:end -->`).length - 1, 1, `${f}: one ${n} end marker`);
        assert.notEqual(slot(page[f], n), null, `${f}: ${n}`);
      }
    }
    assert.ok(slot(page['index.html'], 'managed-gallery') !== null && byId(page['index.html'], 'dashboard').includes('slot:managed-gallery:start'), 'the gallery sits in the home page\'s portal section');
    assert.ok(byId(page['portals.html'], 'owner').includes('slot:managed-owner:start'), '/portals #owner');
    assert.ok(byId(page['portals.html'], 'runner').includes('slot:managed-runner:start'), '/portals #runner');
    const managedOn = (f) => [...page[f].matchAll(/\/assets\/img\/managed-(?:network\/)?[\w.-]+/g)].map((m) => m[0]);
    const LOCK = new URL('tools/portal-shots.lock.json', ROOT);
    assert.ok(existsSync(LOCK), 'The public gallery must include the capture commit and the three source images.');
    const lock = JSON.parse(read('tools/portal-shots.lock.json'));
    assert.match(lock.commit, /^[0-9a-f]{40}$/, 'the full 40-character portal commit');
    assert.equal(lock.portal_repo, 'mtheboss360-a11y/our-wellness-portal');
    assert.deepEqual(Object.keys(lock.images).sort(), ['owner-network', 'owner-routes', 'runner']);
    const listed = new Set();
    for (const [n, im] of Object.entries(lock.images)) {
      assert.match(im.path, new RegExp(`^docs/screenshots/managed-network/${n}\\.(png|webp)$`), `${n}: from the handoff path`);
      assert.match(im.sha256, /^[0-9a-f]{64}$/, `${n}: sha256`);
      assert.ok(im.width > 0 && im.height > 0, `${n}: size`);
      const original = 'assets/img/managed-network/' + im.path.split('/').pop();
      assert.equal(im.original, original);
      assert.equal(sha(readFileSync(new URL(original, ROOT))), im.sha256, 'Original matches the portal capture');
      listed.add('/' + original);
      for (const file of ['index.html', 'portals.html']) assert.ok(page[file].includes('href="/' + original + '"'), file + ' links to ' + original);
      assert.ok(Array.isArray(im.files) && im.files.length >= 3, `${n}: its files`);
      for (const f of im.files) {
        assert.match(f, new RegExp(`^assets/img/managed-${n}-\\d+\\.(avif|webp|jpg)$`), f);
        assert.ok(existsSync(new URL(f, ROOT)), `${f} exists`);
        listed.add('/' + f);
      }
    }
    for (const p of PAGES) for (const u of managedOn(p.file)) assert.ok(listed.has(u), `${p.file}: ${u} is not in the lock file`);
    const images = (s) => {
      const urls = [];
      for (const t of [...tags(s, 'img'), ...tags(s, 'source')]) for (const a of ['src', 'srcset']) for (const part of (attr(t, a) || '').split(',').filter(Boolean)) urls.push(part.trim().split(/\s+/)[0]);
      return urls;
    };
    const filled = (f, n, names, { alt = true } = {}) => {
      const s = slot(page[f], n);
      const imgs = tags(s, 'img');
      assert.ok(imgs.length >= names.length, `${f}: ${n} is filled`);
      for (const u of images(s)) assert.ok(listed.has(u), `${f}: ${n} holds ${u}, which is not from the verified commit`);
      for (const name of names) assert.ok(images(s).some((u) => u.startsWith(`/assets/img/managed-${name}-`)), `${f}: ${n} shows ${name}`);
      for (const img of imgs) {
        if (alt) assert.ok((attr(img, 'alt') || '').trim().length > 0, `${f}: ${n}: every image has alt text`);
        assert.ok(attr(img, 'width') && attr(img, 'height'), `${f}: ${n}: width and height`);
      }
      return s;
    };
    const gallery = filled('index.html', 'managed-gallery', ['owner-network', 'owner-routes', 'runner']);
    const words = text(gallery.replace(/</g, ' <')); /* every tag a word boundary: <span>Owner</span><strong>Your network.</strong> */
    assert.match(words, /\bOwner\b/, 'the home gallery labels the owner');
    assert.match(words, /\bRunner\b/, 'the home gallery labels the runner');
    filled('portals.html', 'managed-owner', ['owner-network', 'owner-routes']);
    filled('portals.html', 'managed-runner', ['runner']);
    /* the hero fan's third phone: the runner screen when it is a phone screen (decorative, inside aria-hidden .pr-fan) */
    const portrait = lock.images.runner.height > lock.images.runner.width;
    if (portrait) {
      filled('portals.html', 'managed-runner-fan', ['runner'], { alt: false });
      assert.match(page['portals.html'], /<div class="pr-fan" aria-hidden="true">[\s\S]*?<!-- slot:managed-runner-fan:start/);
    } else {
      assert.equal(slot(page['portals.html'], 'managed-runner-fan').trim(), '', 'a wide runner screen does not go in the phone fan');
    }
  });
  test('the importer fills exactly these slots, from the handoff path, and writes the lock file the gate reads', () => {
    const py = read('tools/import-portal-shots.py');
    for (const n of Object.values(SLOTS).flat()) assert.ok(py.includes(`'${n}'`), n);
    assert.match(py, /SRC_DIR = 'docs\/screenshots\/managed-network'/);
    assert.match(py, /NAMES = \['owner-network', 'owner-routes', 'runner'\]/);
    assert.match(py, /portal-shots\.lock\.json/);
    assert.match(py, /\[0-9a-f\]\{40\}/, 'it refuses anything but the full commit');
    const meta = JSON.parse(read('tools/portal-shots.json'));
    assert.deepEqual(Object.keys(meta).sort(), ['owner-network', 'owner-routes', 'runner']);
    assert.deepEqual(['owner-network', 'owner-routes', 'runner'].map((n) => meta[n].who), ['Owner', 'Owner', 'Runner'], 'the gallery labels');
  });
});
