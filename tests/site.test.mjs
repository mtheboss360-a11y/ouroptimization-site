// The whole site: every page's head, header, footer and structured data; the words that must never appear;
// internal links, images and redirects; the sitemap; the forms. October 23, 2026: Local Impressions.
// December 2, 2026: the $600 managed plan (the owner's offer). Every page carries the plan's structured data and the
// slogan "Boots on the ground for your local business."; the old offer appears on no page but the attorney's terms; the
// price is $600 a month, with the owner's $7 and $96 only as a labelled example; the portal screenshots wait for the
// verified portal commit (the release gate at the end of this file).
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { read, PAGES, NAV, PORTAL, ORIGIN, FORBIDDEN, SLOGAN, OG_ALT, OLD_OFFER, OLD_SHOTS, FICTIONAL_SHOTS, SLOTS, slot, sentences, NEGATION, text, attr, tags, byId, mainOf, links, repoTextFiles, ROOT } from './html.mjs';

const page = Object.fromEntries(PAGES.map((p) => [p.file, read(p.file)]));
/* a sentence that names a treat for the host's staff; a "Coffee shop" map label (capital C, then the next label or
   nothing) is a kind of business, not a treat */
const namesTreat = (s) => /coffee|donut|breakfast|treats?\b|refreshment|pastr|snack/i.test(s.replace(/\bCoffee shop(?=\s*(?:[A-Z\d]|$))/g, ''));
test('the treats guard checks every "coffee shop" sentence except a map label', () => {
  for (const s of ['We buy each coffee shop gift cards for every referral it sends.', 'Coffee shop staff get a coffee shop voucher per customer they refer.',
    'Every coffee shops staff gets paid per customer referred.', 'We bring coffee for the staff.']) assert.ok(namesTreat(s), s);
  for (const s of ['Coffee shop Chiropractor Daycare', 'Pilates studio Coffee shop', 'Gym Coffee shop 20']) assert.ok(!namesTreat(s), s);
});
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
  for (const c of [clean, clean + '.html', clean.replace(/\/$/, '') + '/index.html']) if (c && statSync(new URL(c, ROOT), { throwIfNoEntry: false })?.isFile()) return c;
  return null;
};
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
      assert.equal(meta(src, 'property', 'og:image'), `${ORIGIN}/assets/img/og-referral-stand.jpg`);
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
    test(`${p.file}: LocalBusiness structured data (name, phone, service area, the PR positioning and services)`, () => {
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
      assert.equal(d.makesOffer[0].itemOffered.name, 'Local referral partnerships');
      assert.deepEqual(d.makesOffer.map((offer) => offer.itemOffered.url), [ORIGIN + '/field-team', ORIGIN + '/owner-interview', ORIGIN + '/monthly-videos']);
      assert.ok(d.makesOffer.every((offer) => offer['@type'] === 'Offer' && offer.itemOffered['@type'] === 'Service'));
      assert.match(d.makesOffer[1].itemOffered.description, /relaxed YouTube interview.*owner/i);
      assert.match(d.makesOffer[2].itemOffered.description, /15 short videos.*every other day/i);
      assert.doesNotMatch(JSON.stringify(d), /"price(?:Specification|Range|Currency)?":/i);
      assert.doesNotMatch(JSON.stringify(d), /\btrial\b|guarantee|refund|Neighbou?rhood plan|Community plan|Our team visits plan/i, 'nothing of the old offer');
    });
  }
  test('the PR share image exists', () => assert.ok(existsSync(new URL('assets/img/og-referral-stand.jpg', ROOT))));
});

describe('every page: header and footer', () => {
  const home = headerOf(page['index.html']).replace(/ aria-current="(?:true|page)"/g, '');
  for (const p of PAGES) {
    const src = page[p.file];
    test(`${p.file}: the header`, () => {
      const h = headerOf(src);
      assert.match(h, /<a aria-label="Local Impressions home" class="brand" href="\/">/);
      assert.match(h, /<img src="\/assets\/img\/own-logo-360\.png" alt="Local Impressions" width="360" height="130">/);
      if (p.brandOnly) {
        /* the expo page keeps its logo-only header: no menu, no portal button.
           December 6, 2026: Request a call left every header, so the expo header is the logo alone again. */
        assert.doesNotMatch(h, /<nav|class="menu-btn"|btn-portal|btn-book|head-hipaa/);
        assert.match(h, /<\/picture><\/a>\s*<\/div>\s*<\/header>/, 'the logo alone');
        return;
      }
      assert.equal(h.replace(/ aria-current="(?:true|page)"/g, ''), home, 'the same header on every page');
      const nav = links(/<nav class="site-nav"[\s\S]*?<\/nav>/.exec(h)[0]);
      assert.deepEqual(nav.map((l) => [l.text, l.href]), [...NAV, ['Client Portal', PORTAL]], 'the same service directory is reachable from every public page');
      const current = nav.filter((l) => /aria-current="(?:true|page)"/.test(l.tag)).map((l) => l.href);
      assert.deepEqual(current, p.nav ? [NAV.find((n) => n[0] === p.nav)[1]] : []);
      /* December 6, 2026 (the owner's direction): Client Portal is the header's one action, and right beside it the
         "HIPAA compliant" badge, whose words come from the site config. Request a call left the header. */
      assert.match(h, /<a class="btn btn-primary btn-head btn-portal" href="https:\/\/www\.ournetworkportal\.com"><span class="bh-client">Client&nbsp;<\/span>Portal<\/a>\s*<span class="head-hipaa" data-flag="hipaaConfirmed" data-flag-text="hipaaBadge" hidden><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">(?:<path d="[^"]+"\/>){2}<\/svg><span><\/span><\/span>\s*<nav class="tabbar"/);
      assert.ok(h.indexOf('class="menu-btn"') < h.indexOf('<nav class="site-nav"'), 'the menu button comes before the menu it opens');
      /* phones: the portal's bottom tab bar, inside the header (November 14, 2026) */
      const bar = /<nav class="tabbar" aria-label="Shortcuts">[\s\S]*?<\/nav>/.exec(h);
      assert.ok(bar, 'the tab bar');
      assert.ok(h.indexOf('<nav class="site-nav"') < h.indexOf('<nav class="tabbar"'), 'after the main menu');
      assert.deepEqual(links(bar[0]).map((l) => [l.text, l.href]), NAV.slice(0, 4), 'the four mobile shortcuts, then More');
      assert.match(bar[0], /<button class="tab tab-more" type="button" aria-expanded="false" aria-controls="site-nav">/, 'More opens the full menu');
      const tabNow = links(bar[0]).filter((l) => /aria-current="(?:true|page)"/.test(l.tag)).map((l) => l.href);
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
  test('no page header asks for a call (December 6, 2026); every page but the expo page shows Client Portal and the HIPAA compliant badge once', () => {
    for (const p of PAGES) {
      const h = headerOf(page[p.file]);
      assert.doesNotMatch(h, /btn-book|href="\/contact"/, p.file);
      assert.doesNotMatch(text(h), /Request a call|Book a call/, p.file);
      const want = p.brandOnly ? 0 : 1;
      assert.equal((h.match(/class="btn btn-primary btn-head btn-portal"/g) || []).length, want, p.file);
      assert.equal((h.match(/class="head-hipaa" data-flag="hipaaConfirmed" data-flag-text="hipaaBadge"/g) || []).length, want, p.file);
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
  test('directory and service URLs each resolve directly to their own document', () => {
    for (const path of ['/services', '/industries', '/owner-interview', '/monthly-videos']) {
      assert.equal(fileForUrl(path), path.slice(1) + '.html');
      assert.ok(!REDIRECTS.some((rule) => rule.from === path), path);
      assert.ok(REDIRECTS.some((rule) => rule.from === path + '.html' && rule.to === path && rule.status === 301));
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
  test('dinner-call on /contact: the service topics, the honeypot and the patient information line', () => {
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
    assert.deepEqual(radios.map((t) => attr(t, 'value')), ['Referral routes', 'YouTube owner interview', 'Social media videos', 'Local PR team', 'Online search / review tags / website', 'Not sure yet']);
    assert.match(text(form), /Please don't include any health or patient information\./);
    for (const name of ['name', 'clinic', 'phone', 'email', 'town', 'best_time', 'message']) assert.match(form, new RegExp(`name="${name}"`), name);
  });
  test('the PR, local visits and video topics post under the existing Netlify field', () => {
    const src = page['contact.html'];
    for (const choice of ['Local PR team', 'Referral routes', 'YouTube owner interview', 'Social media videos']) {
      assert.ok(src.includes('name="dinner" value="' + choice + '"'), choice);
    }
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
      /* the coffee, donuts or breakfast are hospitality for the host's staff: a sentence that names them never ties them to
         referrals, sign-ups or results, unless it says they are not tied (the FAQ's "whether or not" line, "never tied to").
         "Coffee shop" as a kind of host business, as a map label or a list item (followed by the next label, which starts
         with a capital, or by nothing), is not a treat (the home map, December 5, 2026; the pins lost their numbers on
         December 6); any other "coffee shop" sentence is still checked. The label match is case-sensitive on purpose:
         with the i flag, [A-Z] would also match lowercase and let every "coffee shop ..." sentence through. */
      for (const s of sentences(bodyOf(src))) {
        if (!namesTreat(s) || NEGATION.test(s) || s.endsWith('?')) continue;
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
    test(p.file + ': marketing pages and previews keep quote amounts private', () => {
      if (p.file === 'terms.html') return;
      const head = headOf(src);
      assert.doesNotMatch(text(mainOf(src)), /\$\s?\d/);
      for (const t of tags(head, 'meta')) assert.doesNotMatch(attr(t, 'content') || '', /\$\s?\d/);
      assert.doesNotMatch(src, /href="(?:\/pricing(?:\.html)?|\/?#pricing)"/i);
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
  test('only the portal tour, homepage portal section, healthcare pages and FAQ present the confirmed software statement; the header badge is on every page but the expo page', () => {
    const expected = [...HEALTHCARE, 'index.html', 'portals.html', 'faq.html'].sort();
    const actual = PAGES.filter(p => page[p.file].includes('data-flag-text="hipaaText"')).map(p => p.file).sort();
    assert.deepEqual(actual, expected);
    for (const file of expected) assert.equal((page[file].match(/data-flag-text="hipaaText"/g) || []).length, 1, file);
    for (const p of PAGES) {
      const html = page[p.file];
      if (!html.includes('data-flag="hipaaConfirmed"')) { assert.ok(p.brandOnly, `${p.file}: the header badge`); continue; }
      const scripts = tags(html, 'script').map(tag => attr(tag, 'src')).filter(Boolean);
      const configIndex = scripts.indexOf('/assets/site-config.js');
      assert.ok(configIndex >= 0 && configIndex < scripts.indexOf('/assets/site.js'), p.file + ' loads the config before applying its flags');
    }
    const config = read('assets/site-config.js');
    assert.match(config, /hipaaConfirmed: true/);
    assert.match(config, /hipaaText: 'HIPAA-compliant portal software for practices with verified live intake\.'/);
    assert.match(config, /hipaaBadge: 'HIPAA compliant'/, 'the owner asked for just these two words beside Client Portal (December 6, 2026)');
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
  test('the FAQ and industry questions each have an answer', () => {
    assert.ok(questions(page['faq.html']).length >= 6);
    for (const p of PAGES.filter((p) => p.file === 'faq.html' || p.industry)) {
      for (const { q, rest } of questions(page[p.file])) {
        assert.match(q, /\?$/, p.file + ': ' + q);
        assert.ok(visible(rest).split(/\s+/).length >= 4, q);
      }
    }
  });
  test('owners can reach the other services from the FAQ', () => {
    const hrefs = links(mainOf(page['faq.html'])).map((l) => l.href);
    for (const href of ['/social-media', '/review-tags', '/online-search-network', '/website-design']) assert.ok(hrefs.includes(href), href);
  });
  test('no page says "Level 1" or "Level 2"; How it works #levels holds the two separate offers: the managed plan and software only', () => {
    for (const p of PAGES) assert.doesNotMatch(page[p.file].replace(/<!--[\s\S]*?-->/g, ' '), /\bLevel [12]\b/i, p.file);
    const lv = byId(page['referral-network.html'], 'levels');
    assert.ok(lv, 'the legacy service-options anchor is preserved');
    assert.ok(links(page['referral-network.html']).some((l) => l.href.includes('/contact?about=')));
  });
  test('How it works: how matching works, in one short beat, and no claims about software', () => {
    const m = text(byId(page['referral-network.html'], 'matching'));
    assert.ok(m.length > 0, 'matching stays reachable');
    assert.match(text(mainOf(page['referral-network.html'])), /nearby|near you|local/i);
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
  const ldOf = (src) => /<script type="application\/ld\+json">[\s\S]*?<\/script>/.exec(headOf(src))[0];
  test('every page describes the share image as it is, and carries the home page\'s structured data (the PR positioning and services)', () => {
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
  test('the public portal tour uses fictional examples and tells the front desk how inquiries arrive', () => {
    const t = text(mainOf(page['portals.html']));
    assert.match(t, /fictional practice/);
    assert.match(t, /The request travels to your front desk with the name of the business that sent it\./);
    assert.match(t, /Hosts and route runners do not see customer names or numbers/);
    for (const id of ['owner', 'front-desk', 'runner']) assert.ok(byId(page['portals.html'], id));
  });
  test('no promises the sources do not make: the treats on Field Team, the expo, the ads', () => {
    const ft = text(mainOf(page['field-team.html']));
    assert.match(ft, /coffee/i);
    assert.doesNotMatch(ft, /picked up that morning|fresh-baked/i);
    const expo = text(mainOf(page['expo-vendors.html']));
    assert.match(expo, /expecting and new parents meet local providers for their family\./);
    assert.doesNotMatch(expo, /next decade|future patients/i);
    assert.match(text(mainOf(page['online-search-network.html'])), /Your ads can be there when they do\./);
  });
});

describe('public sales copy and legacy pricing links', () => {
  test('old price URLs lead to a conversation and stay out of the menu', () => {
    for (const from of ['/pricing', '/pricing.html']) {
      const r = REDIRECTS.find((x) => x.from === from);
      assert.ok(r, from);
      assert.deepEqual([r.to, r.status, r.force], ['/contact', 301, true], from);
    }
    assert.ok(NAV.every(([name]) => name !== 'Pricing'));
  });
  test('the current service keeps its terms and does not guarantee results or timing', () => {
    const terms = text(byId(page['terms.html'], 'tm-managed') || mainOf(page['terms.html']));
    assert.match(text(mainOf(page['terms.html'])), /goal of 20/i);
    assert.ok(terms.length > 0);
    for (const p of PAGES) {
      if (LEGAL.has(p.file)) continue;
      for (const sentence of sentences(mainOf(page[p.file]))) {
        if (NEGATION.test(sentence) || sentence.endsWith('?')) continue;
        assert.doesNotMatch(sentence, /guaranteed (clients|customers|bookings)|we promise (clients|customers|bookings)|20 hosts within/i, p.file);
      }
    }
  });
  test('the FAQ covers staff hospitality and the option to use software separately', () => {
    assert.ok(byId(page['faq.html'], 'software-only'));
    assert.match(text(mainOf(page['faq.html'])), /nobody is paid per referral|never.*per referral/i);
  });
});

/* December 2, 2026: the old dashboard screenshots came off every page. The new portal screenshots come only from the
   verified portal commit, through tools/import-portal-shots.py, which writes tools/portal-shots.lock.json. */
describe('portal screenshots', () => {
  test('no old dashboard screenshots on any page (portal2-*, every portal3-* screen, the old portal-* set)', () => {
    for (const p of PAGES) assert.doesNotMatch(page[p.file], OLD_SHOTS, p.file);
    for (const p of PAGES) assert.doesNotMatch(page[p.file], /data-ptour|class="ptour|own-stats|demo account/i, `${p.file}: the old portal tour and its demo figures are gone`);
  });
  test('/portals shows the current Front Desk and the callback form, fictional, and says what they do (December 5, 2026)', () => {
    const src = page['portals.html'];
    for (const n of FICTIONAL_SHOTS) assert.match(src, new RegExp(`/assets/img/${n}-\\d+\\.(jpg|webp|avif)`), n);
    for (const p of PAGES) assert.doesNotMatch(page[p.file], /\/assets\/img\/portal3-/, `${p.file}: the legacy portal3 screens are retired`);
    /* every front desk or form capture names what it shows and says the names are invented; only the hero fan's phones,
       inside the aria-hidden fan and shown again below, are decorative */
    const fan = /<div class="pr-fan" aria-hidden="true">([\s\S]*?)<!-- slot:managed-runner-fan:start/.exec(src)[1];
    const fd = (s) => tags(s, 'img').filter((t) => /^\/assets\/img\/fd-/.test(attr(t, 'src') || ''));
    assert.ok(fd(fan).length >= 2 && fd(fan).every((t) => attr(t, 'alt') === ''), 'the hero fan: the form and the Callbacks list, decorative');
    const shown = fd(mainOf(src).replace(fan, ''));
    assert.ok(shown.length >= 3, 'the form, Callbacks and Walk-ins below the hero');
    for (const t of shown) assert.match(attr(t, 'alt'), /^\S.{40,}Fictional names\.$/, attr(t, 'src'));
    /* the front desk has two tabs, Callbacks and Walk-ins: no statuses to set, no notes, no outcomes, no other tabs */
    const flow = byId(src, 'flow');
    const desk = byId(src, 'front-desk');
    assert.ok(flow && desk, '#flow and #front-desk');
    const words = text(flow + desk) + ' ' + [...shown, ...fd(fan)].map((t) => attr(t, 'alt')).join(' ');
    assert.match(text(desk), /two lists: Callbacks and Walk-ins\./);
    assert.match(text(desk), /marks it called/);
    assert.doesNotMatch(words, /outcome|\bnotes?\b|\bstatus|Contacted|Scheduled|Closed|Callback requests tab|inbox/i);
    /* December 6, 2026, the owner's ask: no Demo labels, and no numbered markers on the screens or beside the steps */
    for (const f of ['portals.html', 'index.html']) {
      assert.doesNotMatch(text(bodyOf(page[f])), /\bdemo\b/i, `${f}: nothing says Demo`);
      assert.doesNotMatch(page[f], /class="(?:wt-pin|design-pin|flow-demo|path-note|pr-demo)"|data-step=/, `${f}: no numbered pins or Demo chips`);
    }
    assert.match(text(mainOf(src)), /The screens below use a fictional practice\./, 'the page still says the screens are fictional');
    assert.doesNotMatch(text(desk), /fictional practice, hosts and customers/);
    for (const k of ['name', 'property']) assert.doesNotMatch(tags(headOf(src), 'meta').filter((t) => /description/.test(attr(t, k) || '')).map((t) => attr(t, 'content')).join(' '), /outcome|\bnotes?\b|\bstatus/i);
  });
  test('the portal page shows the three verified captures, and no image opens a larger copy', () => {
    for (const [f, names] of Object.entries(SLOTS)) {
      for (const n of names) {
        assert.equal(page[f].split(`<!-- slot:${n}:start`).length - 1, 1, `${f}: one ${n} start marker`);
        assert.equal(page[f].split(`<!-- slot:${n}:end -->`).length - 1, 1, `${f}: one ${n} end marker`);
        assert.notEqual(slot(page[f], n), null, `${f}: ${n}`);
      }
    }
    assert.doesNotMatch(page['index.html'], /slot:managed-gallery|portal-more/, 'Home shows the front desk path, not the owner and runner gallery (December 2026)');
    assert.ok(links(byId(page['index.html'], 'dashboard')).some((l) => l.href === '/portals'), 'Home links to the portal tour, where these screens are');
    for (const n of ['managed-owner-network', 'managed-owner-routes']) assert.ok(byId(page['portals.html'], 'owner').includes(`slot:${n}:start`), '/portals #owner: ' + n);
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
      assert.ok(!page['portals.html'].includes('href="/' + original + '"'), 'portals.html does not link to ' + original);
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
    /* each screen is its own slot holding only the image: not a link (December 6, 2026, the owner's ask: the images
       are already large enough, so none opens a larger copy) */
    for (const [n, name] of [['managed-owner-network', 'owner-network'], ['managed-owner-routes', 'owner-routes'], ['managed-runner', 'runner']]) {
      const s = filled('portals.html', n, [name]);
      assert.equal(tags(s, 'a').length, 0, `${n}: the image is not a link`);
      assert.match(s, /^\s*<span class="managed-photo"><picture>[\s\S]*<\/picture><\/span>\s*$/, `${n}: just the picture`);
      /* a cropped screen is drawn 1/--cw times its frame width, so its sizes value asks for a file that much wider */
      const device = page['portals.html'].slice(page['portals.html'].lastIndexOf('<div class="wt-device', page['portals.html'].indexOf(`<!-- slot:${n}:start`)));
      const cw = Number((/^<div class="wt-device[^"]*" style="[^"]*--cw:([\d.]+)/.exec(device) || [, 1])[1]);
      const want = cw < 1 ? `(min-width:1000px) ${Math.round(640 / cw)}px, calc((100vw - 40px) / ${cw})` : '(min-width:1000px) 640px, calc(100vw - 40px)';
      for (const t of [...tags(s, 'img'), ...tags(s, 'source')]) assert.equal(attr(t, 'sizes'), want, `${n}: sizes for --cw ${cw}`);
    }
    /* the hero fan's third phone: the runner screen when it is a phone screen (decorative, inside aria-hidden .pr-fan) */
    const portrait = lock.images.runner.height > lock.images.runner.width;
    if (portrait) {
      filled('portals.html', 'managed-runner-fan', ['runner'], { alt: false });
      assert.match(page['portals.html'], /<div class="pr-fan" aria-hidden="true">[\s\S]*?<!-- slot:managed-runner-fan:start/);
    } else {
      assert.equal(slot(page['portals.html'], 'managed-runner-fan').trim(), '', 'a wide runner screen does not go in the phone fan');
    }
  });
  test('no image on the site opens a larger copy: no link to an image file, no zoom cursor, no lightbox (December 6, 2026)', () => {
    const IMAGE = /\.(?:png|jpe?g|webp|avif|gif|svg)(?:[?#]|$)/i;
    for (const p of PAGES) {
      for (const l of links(page[p.file])) assert.doesNotMatch(l.href || '', IMAGE, `${p.file}: ${l.href} links to an image file`);
      assert.doesNotMatch(page[p.file], /<dialog\b|Open full-size|aria-label="(?:Enlarge|Zoom)/i, `${p.file}: no enlarge dialog or label`);
    }
    assert.doesNotMatch(read('assets/site.css'), /cursor\s*:\s*zoom-in/, 'no zoom-in cursor');
    assert.doesNotMatch(read('assets/site.js'), /showModal|lightbox|<dialog|zoom-in/i, 'no lightbox script');
    assert.doesNotMatch(read('tools/import-portal-shots.py'), /<a class="managed-photo"|Open full-size/, 'the importer does not add links back');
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
    for (const n of ['owner-network', 'owner-routes', 'runner']) {
      assert.ok(meta[n].label.trim(), `${n}: label`);
      assert.match(meta[n].alt, /^\S.{40,}Fictional names\.$/, `${n}: alt text says the names are invented`);
    }
  });
});
