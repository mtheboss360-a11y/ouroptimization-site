// Public sales pages. The site offers a conversation, and the portal owns the operating plan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { read, text, attr, tags, byId, mainOf, links, PAGES, SLOGAN } from './html.mjs';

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
const HOSTS = ['Regular dentist', 'Specialty dentist', 'Med spa', 'Pediatric clinic', 'Family doctor', 'Fertility clinic', 'OB-GYN', 'Pharmacy', 'Urgent care', 'Chiropractor',
  'Physical therapy', 'Eye doctor', 'Dermatology', 'Sleep clinic', 'ENT clinic', 'Daycare', 'Senior living', 'Gym', 'Pilates studio', 'Coffee shop'];

test('the hero keeps the live headline and sets it beside an example area map: 20 named hosts within 10 miles (December 5, 2026)', () => {
  const hero = byId(home, 'home-hero');
  assert.equal(text(byId(hero, 'hero-h')), SLOGAN);
  assert.match(hero, /<h1 id="hero-h"><span>Your local<\/span> <em>public relations<\/em> team\.<\/h1>/, 'the gold "public relations" line, as on the live site');
  const copy = /<div class="hero-copy">([\s\S]*?)<\/div>/.exec(hero)[1];
  assert.deepEqual([...copy.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map((m) => text(m[1])), ['Local referral partnerships created, tracked and maintained for you.'], 'only the referral partnership line under the headline');
  assert.doesNotMatch(hero, /relevant in your community/, 'the community line came out');
  assert.ok(links(hero).some((link) => link.text === 'Request a 15-minute call' && link.href === '/contact'), 'the callback request, not a booking');
  const film = /<p class="hero-film">[\s\S]*?<\/p>/.exec(hero)[0];
  assert.deepEqual(links(film).map((link) => link.href), ['/owner-interview', '/monthly-videos'], 'interviews and social videos as their own direct links');
  assert.equal(text(film), 'Meet the Owner interviews and social media videos.', 'the two links, with no "On video:" lead-in (December 6, 2026)');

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

  // 20 hosts, each a kind of business, each pin carrying its name and its number in the list; every one inside the ring.
  const hosts = [...figure.matchAll(/<span class="hood-host" data-host="([a-z]+)" data-side="(left|right)" style="left:([\d.]+)%;top:([\d.]+)%"><span class="hood-host-mark"><svg [^>]*><path [^>]*\/><\/svg><span class="hood-host-n">(\d+)<\/span><\/span><span class="hood-host-name">([^<]+)<\/span><\/span>/g)];
  assert.equal(hosts.length, 20, '20 host businesses on the map');
  assert.match(/<div class="hood-hosts"[^>]*>/.exec(figure)[0], /aria-hidden="true"/, 'the pins repeat the list, so screen readers hear the list once');
  assert.equal(new Set(hosts.map((m) => m[1])).size, 20);
  const inRing = (left, top) => Math.hypot((left - 50) * 10, (top - 50) * 9) < 400;
  const names = hosts.map(([, key, , l, t, n, name]) => {
    assert.ok(inRing(+l, +t), key + ' is within 10 miles');
    return [n, name];
  });
  assert.deepEqual(names.map(([n]) => +n), Array.from({ length: 20 }, (_, i) => i + 1), 'numbered 1 to 20 in order');
  assert.deepEqual([...names.map(([, name]) => name)].sort(), [...HOSTS].sort(), 'the 20 kinds of business');
  const tops = hosts.map((m) => +m[4]);
  assert.deepEqual(tops, [...tops].sort((a, b) => a - b), 'numbered from the top of the map down, so a number is easy to find');
  for (const want of ['Med spa', 'Pediatric clinic', 'Family doctor', 'Fertility clinic']) assert.ok(HOSTS.includes(want));
  assert.doesNotMatch(hero, /salon/i);
  assert.doesNotMatch(hero, /<button|aria-pressed|hood-card|miles away|Example host/, 'no buttons and no card: every host is on the map at once');

  // The list under the map: the same 20 names in the same order (shown on phones, where the pins carry numbers).
  const list = /<ol class="hood-list" aria-label="The 20 host businesses on the map">([\s\S]*?)<\/ol>/.exec(hero);
  assert.ok(list, 'the list follows the map');
  assert.ok(hero.indexOf('class="hood-map"') < hero.indexOf('class="hood-list"'));
  assert.deepEqual([...list[1].matchAll(/<li>([^<]+)<\/li>/g)].map((m) => m[1]), names.map(([, name]) => name));

  // The regular dentist and the specialty dentist are joined by one line, labeled as referral partners.
  assert.equal((figure.match(/<path class="m-link"/g) || []).length, 1, 'one connection on the map, no other lines between pins');
  const at = (key) => hosts.find((m) => m[1] === key).slice(3, 5).map(Number);
  const link = /<path class="m-link" d="M([\d.]+),([\d.]+)Q[\d.]+,[\d.]+ ([\d.]+),([\d.]+)"/.exec(figure);
  assert.deepEqual([+link[1] / 10, +link[2] / 9, +link[3] / 10, +link[4] / 9].map((n) => Math.round(n * 10) / 10), [...at('dentist'), ...at('specialty')], 'the line runs from the regular dentist pin to the specialty dentist pin');
  assert.match(figure, /<span class="hood-link"[^>]*>Referral partners<\/span>/);
  assert.match(text(cap[2]), /A line joins the regular dentist and the specialty dentist, which are referral partners\.$/);

  // No script: the map is static.
  assert.doesNotMatch(home, /home-map\.js/);
  assert.throws(() => read('assets/home-map.js'), 'the old map script is gone');

  // The stands we design, right under the call button: the Glow Aesthetics pair (the only stand example sitewide).
  const stand = /<figure class="hero-stand">([\s\S]*?)<\/figure>/.exec(hero);
  assert.ok(stand, 'a visual of the stands in the hero');
  assert.ok(hero.indexOf('class="actions"') < hero.indexOf('class="hero-stand"') && hero.indexOf('class="hero-stand"') < hero.indexOf('class="hood"'));
  const standImg = tags(stand[1], 'img')[0];
  assert.equal(attr(standImg, 'src'), '/assets/img/stand-pair-480.jpg');
  assert.match(attr(standImg, 'alt'), /^Two acrylic stands .*Glow Aesthetics Med Spa.*Tap here circle and a QR code/);
  for (const f of ['stand-pair-320.avif', 'stand-pair-480.avif', 'stand-pair-720.avif', 'stand-pair-320.webp', 'stand-pair-480.webp', 'stand-pair-720.webp']) {
    assert.match(stand[1], new RegExp('/assets/img/' + f.replace('.', '\\.') + ' '));
    assert.ok(readFileSync(new URL('../assets/img/' + f, import.meta.url)).length > 5000, f);
  }
  assert.equal(text(/<figcaption>([\s\S]*?)<\/figcaption>/.exec(stand[1])[1]), 'We design your stands. Customers tap or scan to ask you for a call.', 'the brand is on the sign and in the alt text, not repeated in the caption');
  assert.doesNotMatch(offer(home), /invoice|billed at|field stops|allowance|software only|\$\s?\d/i);
  assert.doesNotMatch(offer(home), /western suburbs|chicago|illinois|dupage/i, 'no regional callout on the page');
  assert.doesNotMatch(offer(home), /\bsample\b/i);
});

test('the next section is boots on the ground: the real Glow sign, then the front desk entry it leads to (Demo)', () => {
  const placement = byId(home, 'placement');
  assert.equal(text(byId(placement, 'placement-h')), 'Boots on the ground for your local business.');
  assert.equal(text(/<p class="placement-lead">([\s\S]*?)<\/p>/.exec(placement)[1]), 'We place your sign in nearby businesses your customers already visit. They tap it to request a call. We come back to check it.');
  const photo = /<figure class="proof-photo">[\s\S]*?<\/figure>/.exec(placement)[0];
  assert.equal(attr(tags(photo, 'img')[0], 'src'), '/assets/img/med-spa-referral-1312.jpg');
  assert.equal(text(/<figcaption>([\s\S]*?)<\/figcaption>/.exec(photo)[1]), "Glow Aesthetics Med Spa's sign at Glendale Heights Family Dental.");
  const receipt = /<figure class="proof-receipt">[\s\S]*?<\/figure>/.exec(placement)[0];
  assert.match(receipt, /<span class="proof-demo">Demo<\/span>/);
  assert.doesNotMatch(receipt, /<figcaption/, 'no caption: the Front Desk screens further down say who asked and which business sent them (December 6, 2026)');
  const entry = tags(receipt, 'img')[0];
  assert.equal(attr(entry, 'src'), '/assets/img/fd-callback-row-564.jpg');
  assert.match(attr(entry, 'alt'), /Callbacks: .*referred by .*Mark as called.*Fictional names\.$/);
  assert.ok(placement.indexOf('proof-photo') < placement.indexOf('proof-receipt'), 'the sign comes first, then the front desk');
  assert.doesNotMatch(byId(home, 'home-hero'), /med-spa-referral|display-medspa|fd-callback-row/, 'the hero shows the stands up close; the photo on the counter and the entry stay here');
});

test('the supplied dental shoot (720 x 686) is the social media photo, the preview and the Home and Services shoot', () => {
  const png = readFileSync(new URL('../assets/img/dental-social-shoot-source.png', import.meta.url));
  assert.equal(png.readUInt32BE(16), 720);
  assert.equal(png.readUInt32BE(20), 686);
  const enlarged = readFileSync(new URL('../assets/img/dental-social-shoot-720.jpg', import.meta.url));
  const sof = enlarged.indexOf(Buffer.from([0xff, 0xc2])) > 0 ? enlarged.indexOf(Buffer.from([0xff, 0xc2])) : enlarged.indexOf(Buffer.from([0xff, 0xc0]));
  assert.deepEqual([enlarged.readUInt16BE(sof + 7), enlarged.readUInt16BE(sof + 5)], [720, 686], 'the click-to-enlarge photo keeps its original proportions');
  for (const page of [home, directory, social, monthly]) {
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
  // Home shows the shoot on the social media videos card, whose text says what the service is, never where it was filmed.
  const card = [...mainOf(home).matchAll(/<a class="film-card"[^>]*>[\s\S]*?<\/a>/g)].find(match => match[0].includes('dental-social-shoot-720.jpg'));
  assert.ok(card);
  assert.doesNotMatch(card[0], /<figcaption\b/i);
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
  assert.match(offer(interview), /Meet the Owner interview.*come to your business to film a relaxed YouTube interview/i);
  assert.ok(destinations(mainOf(interview)).includes('/contact?about=owner-interview'));
  assert.ok(destinations(mainOf(monthly)).includes('/contact?about=monthly-videos'));
  assert.ok(destinations(mainOf(social)).includes('/owner-interview'));
  assert.ok(destinations(mainOf(social)).includes('/monthly-videos'));
  assert.ok(destinations(mainOf(social)).includes('/field-team'));
  for (const [page, filename] of [
    [home, 'dental-social-shoot-720.jpg'], [directory, 'dental-social-shoot-720.jpg'],
    [interview, 'owner-interview-room-960.jpg'], [social, 'dental-social-shoot-720.jpg'],
    [monthly, 'dental-social-shoot-720.jpg']
  ]) {
    const pic = tags(mainOf(page), 'img').find(tag => attr(tag, 'src') === '/assets/img/' + filename);
    assert.ok(pic, filename);
    assert.ok(attr(pic, 'alt'));
  }
});

test('the homepage filming section keeps only the on-location line under its heading (December 6, 2026)', () => {
  const film = byId(home, 'filming');
  const head = /<div class="filming-head">([\s\S]*?)<\/div>/.exec(film)[1];
  assert.equal(text(/<h2[^>]*>([\s\S]*?)<\/h2>/.exec(head)[1]), 'We film you, too.');
  assert.deepEqual([...head.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => text(m[1])), ['We bring the camera to your business.']);
  assert.doesNotMatch(home, /Stay relevant on video/);
});

test('the homepage opens the industry directory and the current Front Desk screens (fictional demo)', () => {
  assert.ok(destinations(mainOf(home)).includes('/industries'));
  const profiles = destinations(mainOf(read('industries.html'))).filter((href) => href.startsWith('/industries/'));
  assert.deepEqual(profiles.slice().sort(), PAGES.filter((p) => p.industry).map((p) => p.url).sort());
  const path = byId(home, 'dashboard');
  const shots = tags(path, 'img').map((tag) => attr(tag, 'src'));
  assert.deepEqual(shots, ['/assets/img/fd-form-phone-390.jpg', '/assets/img/fd-callbacks-desktop-910.jpg'], 'the customer\'s form, then the front desk');
  for (const tag of tags(path, 'img')) assert.match(attr(tag, 'alt'), /Fictional names\.$/);
  assert.match(text(/<p class="path-note">[\s\S]*?<\/p>/.exec(path)[0]), /^Demo uses fictional names\.$/, 'the short demo note (December 6, 2026)');
  // the two labeled screens explain themselves: no lead paragraph under the heading
  const head = /<div class="path-head">([\s\S]*?)<\/div>/.exec(path)[1];
  assert.equal(text(/<h2[^>]*>([\s\S]*?)<\/h2>/.exec(head)[1]), 'One request, two screens.');
  assert.doesNotMatch(head, /<p[\s>]/, 'no lead paragraph under "One request, two screens."');
  assert.deepEqual(tags(path, 'figcaption').length, 2);
  assert.deepEqual([...path.matchAll(/<figcaption>([\s\S]*?)<\/figcaption>/g)].map((m) => text(m[1])), [
    "Your customer's form Their name and the best way to reach them. It asks no health questions and books nothing.",
    'Your front desk Callbacks lists who asked and which business sent them. Walk-ins counts people who come in and name a host.',
  ], 'the two labeled screens keep their captions and the details in them');
  assert.doesNotMatch(path, /short form with your name on it/);
  assert.doesNotMatch(path, /portal-more|managed-network\//, 'the earlier dashboard gallery is gone');
  assert.ok(destinations(path).includes('/portals'));
});

test('no text on the site is underlined, and links in sentences keep a colour and weight of their own', () => {
  const css = read('assets/site.css');
  assert.doesNotMatch(css, /text-decoration(?:-line)?\s*:[^;}]*underline/i, 'no underline rule');
  assert.doesNotMatch(css, /text-underline-offset|text-decoration-thickness/i);
  for (const { file } of PAGES) assert.doesNotMatch(read(file), /<u[\s>]|text-decoration\s*:\s*underline/i, file);
  assert.match(css, /:is\(#main, main\) :is\(p, dd, figcaption, td\) a:not\(\[class\]\) \{ color: #7d6028; font-weight: 650; \}/);
});
