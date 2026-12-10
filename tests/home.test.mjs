// Public sales pages. The site offers a conversation, and the portal owns the operating plan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { read, text, attr, tags, byId, mainOf, links, PAGES } from './html.mjs';

// The homepage headline and the line right under it, in the owner's words (December 7, 2026).
const HEADLINE = 'Your mini billboards inside 20 local businesses. We manage the relationships for you.';
const GUARANTEE = 'You pay nothing until all 20 businesses agree to display your sign.';

const home = read('index.html');
const social = read('social-media.html');
const field = read('field-team.html');
const directory = read('services.html');
const interview = read('owner-interview.html');
const monthly = read('monthly-videos.html');
const offer = (html) => text(mainOf(html));
const destinations = (html) => links(html).map((link) => link.href);

// The 20 kinds of host business on the example map (December 5, 2026): businesses a dental, med spa or clinic
// owner's patients already visit. No salon.
const HOSTS = ['General dentist', 'Specialty dentist', 'Med spa', 'Pediatric clinic', 'Family doctor', 'Fertility clinic', 'OB-GYN', 'Pharmacy', 'Urgent care', 'Chiropractor',
  'Physical therapy', 'Eye doctor', 'Dermatology', 'Sleep clinic', 'ENT clinic', 'Daycare', 'Senior living', 'Gym', 'Pilates studio', 'Coffee shop'];

test('the hero headline is the mini billboards line, with the pay-nothing line right under it, beside an example area map: 20 named hosts within 10 miles (December 7, 2026)', () => {
  const hero = byId(home, 'home-hero');
  assert.equal(text(byId(hero, 'hero-h')), HEADLINE);
  assert.match(hero, /<h1 id="hero-h"><span>Your mini billboards<\/span> <em>inside 20 local businesses\.<\/em> <span>We manage the relationships for you\.<\/span><\/h1>/, 'the existing headline styling: a first line, a gold phrase, then the rest');
  const copy = /<div class="hero-copy">([\s\S]*?)<\/div>/.exec(hero)[1];
  assert.match(copy, /<\/h1>\s*<p class="hero-guarantee">/, 'the pay-nothing line sits directly under the headline');
  assert.deepEqual([...copy.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map((m) => text(m[1])), [GUARANTEE, 'Local referral partnerships created, tracked and maintained for you.'], 'the pay-nothing line, then the referral partnership line');
  assert.match(readFileSync(new URL('../assets/site.css', import.meta.url), 'utf8'), /\.hero-map \.hero-copy \.hero-guarantee, \.hero-map \.hero-copy \.hero-referral \{/, 'the pay-nothing line reuses the referral line style');
  assert.doesNotMatch(hero, /relevant in your community/, 'the community line came out');
  /* December 6, 2026, the owner's ask: no call button and no film links in the hero (the closing band keeps the call) */
  assert.deepEqual(links(hero), [], 'no links in the hero');
  assert.doesNotMatch(hero, /Request a 15-minute call|hero-film|class="actions"/);

  // The artwork is a map of an example area, not a diagram: roads with names, towns, a forest preserve, a 10-mile ring.
  const figure = /<figure class="hood-map">[\s\S]*?<\/figure>/.exec(hero)[0];
  const svg = /<svg class="hood-art"[^>]*>/.exec(figure)[0];
  assert.equal(attr(svg, 'aria-hidden'), 'true', 'the drawing is decoration; the caption and the list carry the meaning');
  const labels = [...figure.matchAll(/<g class="m-label">([\s\S]*?)<\/g>/g)].flatMap((m) => [...m[1].matchAll(/<text[^>]*>([^<]+)<\/text>/g)].map((t) => t[1]));
  assert.ok(labels.filter((name) => /\b(St|Rd)$/.test(name)).length >= 3, 'subtle road labels');
  assert.ok(labels.includes('Forest preserve') && labels.includes('Tollway'));
  assert.match(figure, /class="m-towns"/);
  assert.match(figure, /<circle class="m-ring" cx="500" cy="450" r="400"/, 'the ring: 400 map units is 10 miles at 40 to the mile');
  assert.match(figure, /<span class="hood-ring"[^>]*>10 miles<\/span>/);
  assert.doesNotMatch(hero, /story-lines|story-gold|story-branch|orb-canvas|service-orb/, 'no line diagram over the map');
  // The caption is for screen readers only and says the map is illustrative; nothing above or on the map repeats it
  // in words (the legend and the "Example area" eyebrow came out on December 6, 2026).
  const cap = /<figcaption([^>]*)>([\s\S]*?)<\/figcaption>/.exec(figure);
  assert.equal(attr(cap[0], 'class'), 'sc-vh', 'the caption is visually hidden');
  assert.match(text(cap[2]), /^Illustrative map: your business in the middle and 20 host businesses within 10 miles of it, listed under the map\./);
  assert.doesNotMatch(hero, /hood-key|hood-cap|Example area/, 'no legend above the map and no eyebrow on it');

  // Your business: one deep green pin in the middle of the map.
  const you = /<span class="hood-you" style="left:(\d+(?:\.\d+)?)%;top:(\d+(?:\.\d+)?)%"[^>]*>/.exec(figure);
  assert.ok(Math.abs(you[1] - 50) <= 0.5 && Math.abs(you[2] - 50) <= 0.5, 'in the middle of the ring');
  assert.equal(text(/<span class="hood-you"[^>]*>([\s\S]*?<\/svg>)<\/span>/.exec(figure)[1]), '', 'the pin alone, with no visible label beside it');
  assert.doesNotMatch(figure, /hood-you-name/);

  // 20 hosts, each a kind of business, each pin carrying its name; every one inside the ring. No numbers on the pins
  // (December 6, 2026, the owner's ask): narrow maps show plain pins and the names in the list under the map.
  const hosts = [...figure.matchAll(/<span class="hood-host" data-host="([a-z]+)" data-side="(left|right)" style="left:([\d.]+)%;top:([\d.]+)%"><span class="hood-host-mark"><svg [^>]*><path [^>]*\/><\/svg><span class="hood-host-n">()<\/span><\/span><span class="hood-host-name">([^<]+)<\/span><\/span>/g)];
  assert.equal(hosts.length, 20, '20 host businesses on the map');
  assert.match(/<div class="hood-hosts"[^>]*>/.exec(figure)[0], /aria-hidden="true"/, 'the pins repeat the list, so screen readers hear the list once');
  assert.equal(new Set(hosts.map((m) => m[1])).size, 20);
  const inRing = (left, top) => Math.hypot((left - 50) * 10, (top - 50) * 9) < 400;
  const names = hosts.map(([, key, , l, t, n, name]) => {
    assert.ok(inRing(+l, +t), key + ' is within 10 miles');
    return [n, name];
  });
  assert.doesNotMatch(/<div class="hood-hosts"[\s\S]*?<\/div>/.exec(figure)[0].replace(/<[^>]*>/g, ''), /\d/, 'no numbers on the pins');
  assert.deepEqual([...names.map(([, name]) => name)].sort(), [...HOSTS].sort(), 'the 20 kinds of business');
  const tops = hosts.map((m) => +m[4]);
  assert.deepEqual(tops, [...tops].sort((a, b) => a - b), 'listed from the top of the map down');
  for (const want of ['Med spa', 'Pediatric clinic', 'Family doctor', 'Fertility clinic']) assert.ok(HOSTS.includes(want));
  assert.doesNotMatch(hero, /salon/i);
  assert.doesNotMatch(hero, /<button|aria-pressed|hood-card|miles away|Example host/, 'no buttons and no card: every host is on the map at once');

  // The list under the map: the same 20 names in the same order (shown on phones, where the pins have no names).
  const list = /<ul class="hood-list" aria-label="The 20 host businesses on the map">([\s\S]*?)<\/ul>/.exec(hero);
  assert.ok(list, 'the list follows the map');
  assert.ok(hero.indexOf('class="hood-map"') < hero.indexOf('class="hood-list"'));
  assert.deepEqual([...list[1].matchAll(/<li>([^<]+)<\/li>/g)].map((m) => m[1]), names.map(([, name]) => name));

  // The general dentist and the specialty dentist are joined by one line, labeled as referral partners.
  assert.equal((figure.match(/<path class="m-link"/g) || []).length, 1, 'one connection on the map, no other lines between pins');
  const at = (key) => hosts.find((m) => m[1] === key).slice(3, 5).map(Number);
  const link = /<path class="m-link" d="M([\d.]+),([\d.]+)Q[\d.]+,[\d.]+ ([\d.]+),([\d.]+)"/.exec(figure);
  assert.deepEqual([+link[1] / 10, +link[2] / 9, +link[3] / 10, +link[4] / 9].map((n) => Math.round(n * 10) / 10), [...at('dentist'), ...at('specialty')], 'the line runs from the general dentist pin to the specialty dentist pin');
  assert.match(figure, /<span class="hood-link"[^>]*>Referral partners<\/span>/);
  assert.match(text(cap[2]), /A line joins the general dentist and the specialty dentist, which are referral partners\.$/);

  // No script: the map is static.
  assert.doesNotMatch(home, /home-map\.js/);
  assert.throws(() => read('assets/home-map.js'), 'the old map script is gone');

  // Why a host's staff would mention you, right in the hero (December 6, 2026): the stands we design with you, and the
  // relationship we build with the staff (a monthly visit with treats). Treats are never tied to referrals.
  const how = /<div class="hero-how">([\s\S]*?)<\/div>\s*<div class="hood">/.exec(hero);
  assert.ok(how, 'two cards between the words and the map');
  assert.ok(hero.indexOf('class="hero-copy"') < hero.indexOf('class="hero-how"') && hero.indexOf('class="hero-how"') < hero.indexOf('class="hood"'));
  const cards = [...how[1].matchAll(/<figure class="hero-card (hero-\w+)">([\s\S]*?)<\/figure>/g)];
  assert.deepEqual(cards.map((m) => m[1]), ['hero-stand', 'hero-visit']);
  assert.deepEqual(cards.map((m) => text(/<figcaption>([\s\S]*?)<\/figcaption>/.exec(m[2])[1])), [
    'We work with you to design your stands. Customers tap or scan to ask you for a call.',
    'We build the relationships. Every month we visit each business that hosts your stand, with treats for the staff.',
  ]);
  const standImg = tags(cards[0][2], 'img')[0];
  assert.equal(attr(standImg, 'src'), '/assets/img/stand-pair-480.jpg');
  assert.match(attr(standImg, 'alt'), /^Two acrylic stands .*Glow Aesthetics Med Spa.*Tap here circle and a QR code/);
  const visitImg = tags(cards[1][2], 'img')[0];
  assert.equal(attr(visitImg, 'src'), '/assets/img/visit-chat-480.jpg');
  assert.deepEqual([attr(visitImg, 'width'), attr(visitImg, 'height')], ['480', '479']);
  assert.match(attr(visitImg, 'alt'), /coffees.*staff members at their front desk/);
  for (const f of ['stand-pair-320.avif', 'stand-pair-480.avif', 'stand-pair-720.avif', 'stand-pair-320.webp', 'stand-pair-480.webp', 'stand-pair-720.webp', 'visit-chat-480.avif', 'visit-chat-768.avif', 'visit-chat-480.webp', 'visit-chat-768.webp']) {
    assert.match(how[1], new RegExp('/assets/img/' + f.replace('.', '\\.') + ' '));
    assert.ok(readFileSync(new URL('../assets/img/' + f, import.meta.url)).length > 5000, f);
  }
  assert.doesNotMatch(offer(home), /invoice|billed at|field stops|allowance|software only|\$\s?\d/i);
  assert.doesNotMatch(offer(home), /western suburbs|chicago|illinois|dupage/i, 'no regional callout on the page');
  assert.doesNotMatch(offer(home), /\bsample\b/i);
});

test('after the hero: design your stands, boots on the ground, everything is tracked, the portals, our services (December 6, 2026)', () => {
  const main = mainOf(home);
  const order = ['home-hero', 'design', 'placement', 'tracked', 'dashboard', 'services', 'book'].map((id) => main.indexOf(`id="${id}"`));
  assert.ok(order.every((i) => i > 0), 'every section is there');
  assert.deepEqual(order, [...order].sort((x, y) => x - y), 'in this order');
  assert.doesNotMatch(main, /id="filming"|We film you, too|One request, two screens|proof-receipt|fd-callback-row/, 'the filming section and the two-screen section came out');

  const design = byId(home, 'design');
  assert.equal(text(byId(design, 'design-h')), 'We work with you to design your stands.');
  assert.deepEqual([...design.matchAll(/<li><strong>([^<]+)<\/strong>/g)].map((m) => m[1]), ['Your name and logo.', 'A tap circle and a QR code.', 'Your services, in your words.']);
  assert.match(text(design), /Nothing goes on a stand until you approve it\./);
  const photo = /<figure class="design-photo">[\s\S]*?<\/figure>/.exec(design)[0];
  assert.equal(attr(tags(photo, 'img')[0], 'src'), '/assets/img/med-spa-referral-1312.jpg');
  assert.equal(text(/<figcaption>([\s\S]*?)<\/figcaption>/.exec(photo)[1]), "Glow Aesthetics Med Spa's stands at Glendale Heights Family Dental.");

  const placement = byId(home, 'placement');
  assert.equal(text(byId(placement, 'placement-h')), 'Boots on the ground for your local business.');
  assert.equal(text(/<p class="placement-lead">([\s\S]*?)<\/p>/.exec(placement)[1]), 'We place your stand in nearby businesses your customers already visit. We come back every month to check it.');
  assert.deepEqual([...placement.matchAll(/<li><strong>([^<]+)<\/strong>/g)].map((m) => m[1]), ['We visit.', 'They host your stand.', 'We come back.']);
  assert.match(text(placement), /How many say yes varies\./);
  assert.ok(destinations(placement).includes('/field-team'));
  assert.equal(attr(tags(placement, 'img')[0], 'src'), '/assets/img/team-visit-768.jpg');
  assert.doesNotMatch(byId(home, 'home-hero'), /med-spa-referral|display-medspa|fd-callback-row/, 'the hero shows the stands up close; the photo on the counter stays in the design section');
});

test('the supplied dental shoot (720 x 686) is the social media photo, the preview and the Services shoot', () => {
  const png = readFileSync(new URL('../assets/img/dental-social-shoot-source.png', import.meta.url));
  assert.equal(png.readUInt32BE(16), 720);
  assert.equal(png.readUInt32BE(20), 686);
  const jpg720 = readFileSync(new URL('../assets/img/dental-social-shoot-720.jpg', import.meta.url));
  const sof = jpg720.indexOf(Buffer.from([0xff, 0xc2])) > 0 ? jpg720.indexOf(Buffer.from([0xff, 0xc2])) : jpg720.indexOf(Buffer.from([0xff, 0xc0]));
  assert.deepEqual([jpg720.readUInt16BE(sof + 7), jpg720.readUInt16BE(sof + 5)], [720, 686], 'the 720 version keeps the original proportions');
  for (const page of [directory, social, monthly]) {
    const pic = tags(mainOf(page), 'img').find((tag) => attr(tag, 'src') === '/assets/img/dental-social-shoot-720.jpg');
    assert.ok(pic);
    assert.doesNotMatch(mainOf(page), /social-media-shoot-|acme-dentistry-shoot-/, 'the earlier shoot photos are replaced');
  }
});

test('the Services page puts three direct choices before the shoot photo and partnership add-ons', () => {
  const main = mainOf(directory);
  assert.equal(text(byId(main, 'services-h')), 'Our services');
  assert.ok(destinations(home).includes('/services'), 'Services is one click from Home (the header since the December 2026 redesign)');
  const options = /<ul class="service-options"[^>]*>([\s\S]*?)<\/ul>/.exec(main)[1];
  assert.deepEqual(destinations(options), ['/field-team', '/owner-interview', '/monthly-videos']);
  assert.match(text(byId(options, 'partnership-summary')), /20 nearby businesses.*every month/);
  assert.match(text(byId(options, 'interview-summary')), /relaxed YouTube interview/i);
  assert.match(text(byId(options, 'videos-summary')), /15 short videos.*every other day/);
  assert.ok(main.indexOf('class="service-options"') < main.indexOf('class="service-photo"'));
  const addons = /<aside class="pr-addons"[\s\S]*?<\/aside>/.exec(main)[0];
  assert.deepEqual(destinations(addons), ['/online-search-network', '/review-tags', '/website-design']);
  assert.ok(destinations(byId(home, 'book')).includes('tel:+13312716851'));
});

test('the dental front-desk stand is the only sign shown and the shoot photo has no location caption', () => {
  for (const { file } of PAGES) {
    assert.doesNotMatch(read(file), /\/assets\/img\/(display-(?:salon|bakery)|referral-stands|review-stand-ai|review-tag[.-]|visit-tap-)/, file);
  }
  for (const page of [home, field, read('referral-network.html')]) assert.match(page, /display-medspa-/);
  // the share image too: cropped from the same Glow Aesthetics photo, never the earlier blank acrylic stand
  for (const { file } of PAGES) {
    const html = read(file);
    assert.doesNotMatch(html, /og-local-pr/, file);
    assert.match(html, /<meta property="og:image" content="https:\/\/ouroptimization\.com\/assets\/img\/og-referral-stand\.jpg">/, file);
  }
  const og = readFileSync(new URL('../assets/img/og-referral-stand.jpg', import.meta.url));
  const ogSof = og.indexOf(Buffer.from([0xff, 0xc2])) > 0 ? og.indexOf(Buffer.from([0xff, 0xc2])) : og.indexOf(Buffer.from([0xff, 0xc0]));
  assert.deepEqual([og.readUInt16BE(ogSof + 7), og.readUInt16BE(ogSof + 5)], [1200, 630]);
  const figure = [...mainOf(directory).matchAll(/<figure\b[^>]*>[\s\S]*?<\/figure>/g)].find(match => match[0].includes('dental-social-shoot-720.jpg'));
  assert.ok(figure);
  assert.doesNotMatch(figure[0], /<figcaption\b/i);
  // Home names the videos in its services list and no longer shows the shoot (December 6, 2026).
  assert.doesNotMatch(mainOf(home), /film-card|dental-social-shoot/);
  for (const page of [home, directory]) assert.doesNotMatch(offer(page), /on location at acme dentistry/i);
});

test('the local referral partnership page explains the visits, stands and monthly follow-up', () => {
  assert.match(text(byId(field, 'treats')), /20 nearby businesses.*coffee/i);
  assert.match(text(byId(field, 'stand')), /tap it or scan its QR code/i);
  assert.match(text(byId(field, 'monthly')), /goal is 20 businesses.*monthly/i);
});

test('the monthly promotional video page gives the filming and publishing cadence', () => {
  const clipDetails = offer(monthly);
  assert.match(clipDetails, /Monthly social media videos/);
  assert.match(clipDetails, /2 to 3 hours/i);
  assert.match(clipDetails, /15 short videos/i);
  assert.match(clipDetails, /one day/i);
  assert.match(clipDetails, /one every other day/i);
  assert.match(clipDetails, /TikTok.*YouTube Shorts/i);
  assert.doesNotMatch(clipDetails, /guarantee|\$\s?\d/i);
});

test('the interview and monthly package have distinct booking topics and share a video directory', () => {
  assert.match(offer(interview), /Meet the Owner interview.*relaxed, filmed conversation/i);
  assert.match(mainOf(interview), /23K followers on TikTok/);
  assert.doesNotMatch(mainOf(social), /23K followers|aria-label="Video options"/);
  assert.match(mainOf(social), /Professional-grade social media videos/);
  assert.match(mainOf(social), /direct and film in 4K on-site, then edit and post the videos for you/);
  assert.ok(destinations(mainOf(interview)).includes('/contact?about=owner-interview'));
  assert.ok(destinations(mainOf(monthly)).includes('/contact?about=monthly-videos'));
  assert.ok(destinations(mainOf(social)).includes('/owner-interview'));
  assert.ok(destinations(mainOf(social)).includes('/monthly-videos'));
  assert.ok(destinations(mainOf(social)).includes('/field-team'));
  for (const [page, filename] of [
    [directory, 'dental-social-shoot-720.jpg'],
    [interview, 'acme-interview-rod.jpg'], [social, 'dental-social-shoot-720.jpg'],
    [monthly, 'dental-social-shoot-720.jpg']
  ]) {
    const pic = tags(mainOf(page), 'img').find(tag => attr(tag, 'src') === '/assets/img/' + filename);
    assert.ok(pic, filename);
    assert.ok(attr(pic, 'alt'));
  }
});

test('video portfolio uses the requested hero and separates the anonymous dashboard from the shoot', () => {
  const interviewMain = mainOf(interview);
  const socialMain = mainOf(social);
  assert.match(interviewMain, /class="pr-portfolio-hero"[\s\S]*?src="\/assets\/img\/acme-interview-rod\.jpg"/);
  assert.match(interviewMain, /acme-interview-candid\.jpg/);
  assert.match(interviewMain, /acme-interview-mir-clear\.jpg/);
  assert.doesNotMatch(interviewMain, /acme-interview-mir\.jpg/);
  assert.doesNotMatch(socialMain, /acme-set-rod\.jpg/);
  assert.match(socialMain, /cl-bts-eat\.mp4/);
  const photo = tags(socialMain, 'img').find(tag => attr(tag, 'src') === '/assets/img/acme-social-dashboard-summary.jpg');
  assert.match(attr(photo, 'alt'), /19,914,054 views, 97,595 followers, and a net gain of 44,093 followers/);
  assert.equal(text(byId(socialMain, 'client-dashboard-h')), "A current client's social media dashboard");
  assert.match(socialMain, /separate client, not ACME Dentistry/);
});

test('the homepage lists the three services and the add-ons, each a direct link (December 6, 2026)', () => {
  const svc = byId(home, 'services');
  assert.equal(text(byId(svc, 'services-h')), 'Our services');
  const cards = /<ul class="svc-cards"[^>]*>([\s\S]*?)<\/ul>/.exec(svc)[1];
  assert.deepEqual(destinations(cards), ['/field-team', '/owner-interview', '/monthly-videos']);
  assert.deepEqual([...cards.matchAll(/<span class="svc-name">([^<]+)<\/span>/g)].map((m) => m[1]), ['Local referral partnerships', 'Meet the Owner interview', 'Monthly social media videos']);
  assert.match(text(cards), /15 short videos.*every other day/);
  const addons = /<p class="svc-addons">[\s\S]*?<\/p>/.exec(svc)[0];
  assert.deepEqual(destinations(addons), ['/online-search-network', '/review-tags', '/website-design']);
});

test('the homepage shows the path from a tap to your front desk, then the three portals (fictional names, no Demo labels)', () => {
  assert.ok(destinations(mainOf(home)).includes('/industries'));
  const profiles = destinations(mainOf(read('industries.html'))).filter((href) => href.startsWith('/industries/'));
  assert.deepEqual(profiles.slice().sort(), PAGES.filter((p) => p.industry).map((p) => p.url).sort());

  const tracked = byId(home, 'tracked');
  assert.equal(text(byId(tracked, 'tracked-h')), 'Everything is tracked.');
  const steps = [...tracked.matchAll(/<li class="flow-step (flow-\w+)">([\s\S]*?)<\/li>/g)];
  assert.deepEqual(steps.map((m) => m[1]), ['flow-tap', 'flow-form', 'flow-desk'], 'the stand, the form, the front desk');
  assert.deepEqual(steps.map((m) => attr(tags(m[2], 'img')[0], 'src')), ['/assets/img/stand-tap-300.jpg', '/assets/img/fd-form-phone-390.jpg', '/assets/img/fd-callbacks-desktop-910.jpg']);
  assert.deepEqual(steps.map((m) => /<strong>([^<]+)<\/strong>/.exec(m[2])[1]), ['A customer taps your stand.', 'They ask you for a call.', 'Your front desk calls them back.']);
  assert.match(text(tracked), /It asks no health questions and books nothing\./);
  // December 6, 2026, the owner's ask: the flow is static (no moving dot, no pulsing ring on the stand) and the front desk is
  // a large screen on a monitor stand, with no reception counter; the same on /portals
  const portalsPage = readFileSync(new URL('../portals.html', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../assets/site.css', import.meta.url), 'utf8');
  for (const src of [home, portalsPage]) assert.doesNotMatch(src, /flow-tap-ring|flow-counter/);
  assert.doesNotMatch(css, /\.flow::after|\.flow-tap-ring|\.flow-counter|@keyframes flow-/);
  assert.doesNotMatch(/\.flow\b[^{]*\{[^}]*\}/.exec(css)[0], /animation/);
  for (const tag of tags(tracked, 'img').filter((t) => /\/fd-/.test(attr(t, 'src')))) assert.match(attr(tag, 'alt'), /Fictional names\.$/);
  for (const f of ['stand-tap-300.avif', 'stand-tap-600.avif', 'stand-tap-300.webp', 'stand-tap-600.webp', 'stand-tap-300.jpg', 'stand-tap-600.jpg']) {
    assert.ok(readFileSync(new URL('../assets/img/' + f, import.meta.url)).length > 3000, f);
  }

  const portals = byId(home, 'dashboard');
  assert.equal(text(byId(portals, 'portals-h')), 'Three portals. Everyone sees their part.');
  assert.deepEqual([...portals.matchAll(/<a class="portal-card" href="([^"]+)"/g)].map((m) => m[1]), ['/portals#owner', '/portals#front-desk', '/portals#runner']);
  for (const tag of tags(portals, 'img')) assert.match(attr(tag, 'alt'), /Fictional names\.$/);
  assert.ok(destinations(portals).includes('/portals'));
  assert.doesNotMatch(portals, /portal-more|managed-network\//, 'the earlier dashboard gallery is gone');
  assert.doesNotMatch(text(mainOf(home)), /\bdemo\b/i, 'nothing on Home says Demo (the owner\'s ask, December 6, 2026)');
});

test('no text on the site is underlined, and links in sentences keep a colour and weight of their own', () => {
  const css = read('assets/site.css');
  assert.doesNotMatch(css, /text-decoration(?:-line)?\s*:[^;}]*underline/i, 'no underline rule');
  assert.doesNotMatch(css, /text-underline-offset|text-decoration-thickness/i);
  for (const { file } of PAGES) assert.doesNotMatch(read(file), /<u[\s>]|text-decoration\s*:\s*underline/i, file);
  assert.match(css, /:is\(#main, main\) :is\(p, dd, figcaption, td\) a:not\(\[class\]\) \{ color: #7d6028; font-weight: 650; \}/);
});
