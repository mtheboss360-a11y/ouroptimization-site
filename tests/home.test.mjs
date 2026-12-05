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

const mapScript = read('assets/home-map.js');
const HOSTS = ['Coffee shop', 'Pilates studio', 'Med spa', 'Specialty dentist', 'Regular dentist'];

test('the hero keeps the live headline and sets it beside an example area map: 20 hosts within 10 miles (December 5, 2026)', () => {
  const hero = byId(home, 'home-hero');
  assert.equal(text(byId(hero, 'hero-h')), SLOGAN);
  assert.match(hero, /<h1 id="hero-h"><span>Your local<\/span> <em>public relations<\/em> team\.<\/h1>/, 'the gold "public relations" line, as on the live site');
  const copy = /<div class="hero-copy">([\s\S]*?)<\/div>/.exec(hero)[1];
  assert.deepEqual([...copy.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map((m) => text(m[1])), ['Local referral partnerships created, tracked and maintained for you.'], 'only the referral partnership line under the headline');
  assert.doesNotMatch(hero, /relevant in your community/, 'the community line came out');
  assert.ok(links(hero).some((link) => link.text === 'Request a 15-minute call' && link.href === '/contact'), 'the callback request, not a booking');
  assert.deepEqual(links(/<p class="hero-film">[\s\S]*?<\/p>/.exec(hero)[0]).map((link) => link.href), ['/owner-interview', '/monthly-videos'], 'interviews and social videos as their own direct links');

  // The artwork is a map of an example area, not a diagram: roads with names, towns, a forest preserve, a 10-mile ring.
  const figure = /<figure class="hood-map">[\s\S]*?<\/figure>/.exec(hero)[0];
  const svg = /<svg class="hood-art"[^>]*>/.exec(figure)[0];
  assert.equal(attr(svg, 'aria-hidden'), 'true', 'the drawing is decoration; the key, the caption and the buttons carry the meaning');
  const labels = [...figure.matchAll(/<g class="m-label">([\s\S]*?)<\/g>/g)].flatMap((m) => [...m[1].matchAll(/<text[^>]*>([^<]+)<\/text>/g)].map((t) => t[1]));
  assert.ok(labels.filter((name) => /\b(St|Rd)$/.test(name)).length >= 3, 'subtle road labels');
  assert.ok(labels.includes('Forest preserve') && labels.includes('Tollway'));
  assert.match(figure, /class="m-towns"/);
  assert.match(figure, /<circle class="m-ring" cx="500" cy="450" r="400"/, 'the ring: 400 map units is 10 miles at 40 to the mile');
  assert.match(figure, /<span class="hood-ring"[^>]*>10 miles<\/span>/);
  assert.doesNotMatch(hero, /story-lines|story-gold|story-branch|orb-canvas|service-orb/, 'no line diagram over the map');
  assert.match(text(/<figcaption class="hood-cap">[\s\S]*?<\/figcaption>/.exec(figure)[0]), /^Example area: your business in the middle, with 20 host businesses within 10 miles of it\./);

  // The key says it in words, right above the map.
  const key = /<ul class="hood-key"[\s\S]*?<\/ul>/.exec(hero)[0];
  assert.ok(hero.indexOf('class="hood-key"') < hero.indexOf('class="hood-map"'), 'the key comes before the map');
  assert.deepEqual([...key.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => text(m[1])), ['Your business', '20 host businesses within 10 miles']);

  // Your business: one deep green pin in the middle of the map.
  const you = /<span class="hood-you" style="left:(\d+(?:\.\d+)?)%;top:(\d+(?:\.\d+)?)%"[^>]*>/.exec(figure);
  assert.ok(Math.abs(you[1] - 50) <= 0.5 && Math.abs(you[2] - 50) <= 0.5, 'in the middle of the ring');
  assert.match(figure, /<span class="hood-you-name">Your business<\/span>/);

  // 20 hosts in all: five labeled toggle buttons and fifteen small pins, every one inside the ring.
  const pins = tags(figure, 'button');
  const minis = [...figure.matchAll(/<span class="hood-mini" style="left:([\d.]+)%;top:([\d.]+)%">/g)];
  assert.equal(pins.length + minis.length, 20, '20 host businesses on the map');
  assert.match(/<div class="hood-minis"[^>]*>/.exec(figure)[0], /aria-hidden="true"/);
  const inRing = (left, top) => Math.hypot((left - 50) * 10, (top - 50) * 9) < 400;
  for (const pin of pins) { const [, l, t] = /left:([\d.]+)%;top:([\d.]+)%/.exec(attr(pin, 'style')); assert.ok(inRing(+l, +t), attr(pin, 'data-host') + ' is within 10 miles'); }
  for (const [, l, t] of minis) assert.ok(inRing(+l, +t), `the small pin at ${l}%, ${t}% is within 10 miles`);
  assert.deepEqual([...figure.matchAll(/<span class="hood-pin-name">([^<]+)<\/span>/g)].map((m) => m[1]), HOSTS);
  assert.match(/<div class="hood-pins"[^>]*>/.exec(figure)[0], /role="group" aria-label="Host businesses"/);
  for (const pin of pins) {
    assert.equal(attr(pin, 'type'), 'button');
    assert.equal(attr(pin, 'aria-controls'), 'hood-card');
    assert.match(attr(pin, 'aria-pressed'), /^(true|false)$/);
  }
  assert.equal(pins.filter((pin) => attr(pin, 'aria-pressed') === 'true').length, 1, 'exactly one host is selected');
  assert.equal(attr(pins.find((pin) => attr(pin, 'aria-pressed') === 'true'), 'data-host'), 'dentist');
  assert.doesNotMatch(hero, /salon/i);
  assert.doesNotMatch(hero, /Example host/, 'the cards give the distance only');
  const keys = pins.map((pin) => attr(pin, 'data-host'));
  assert.equal(new Set(keys).size, 5);

  // The regular dentist and the specialty dentist are joined by one line, labeled as referral partners.
  assert.equal((figure.match(/<path class="m-link"/g) || []).length, 1, 'one connection on the map, no other lines between pins');
  const den = /data-host="dentist"[^>]*style="left:([\d.]+)%;top:([\d.]+)%"/.exec(figure), spe = /data-host="specialty"[^>]*style="left:([\d.]+)%;top:([\d.]+)%"/.exec(figure);
  const link = /<path class="m-link" d="M([\d.]+),([\d.]+)Q[\d.]+,[\d.]+ ([\d.]+),([\d.]+)"/.exec(figure);
  assert.deepEqual([+link[1] / 10, +link[2] / 9, +link[3] / 10, +link[4] / 9].map((n) => Math.round(n * 10) / 10), [+den[1], +den[2], +spe[1], +spe[2]], 'the line runs from the regular dentist pin to the specialty dentist pin');
  assert.match(figure, /<span class="hood-link"[^>]*>Referral partners<\/span>/);
  assert.match(text(/<figcaption class="hood-cap">[\s\S]*?<\/figcaption>/.exec(figure)[0]), /a line joins the regular dentist and the specialty dentist, which are referral partners/);

  // One card per host; the selected host's card is the only one showing.
  assert.match(hero, /<div class="hood-card" id="hood-card" aria-live="polite">/);
  const card = byId(hero, 'hood-card');
  const items = [...card.matchAll(/<div class="hood-card-item" data-host="([a-z]+)"( hidden)?>([\s\S]*?)<\/div>/g)];
  assert.deepEqual(items.map((m) => m[1]), keys);
  assert.deepEqual(items.filter((m) => !m[2]).map((m) => m[1]), ['dentist']);
  for (const [, key, , body] of items) {
    const ps = [...body.matchAll(/<p(?: class="([^"]+)")?>([\s\S]*?)<\/p>/g)];
    assert.match(text(ps[0][2]), /^\d miles away$/, key);
    assert.ok(+text(ps[0][2]).split(' ')[0] <= 10, `${key}: within 10 miles`);
    assert.equal(text(ps[1][2]), HOSTS[keys.indexOf(key)]);
    assert.match(text(ps[2][2]), /^Your sign (sits|stands) /, `${key}: where the sign sits on that counter`);
    assert.match(text(ps[3][2]), /asks you for a call\. Your front desk sees the .+ name on the request\.$/, `${key}: the referral`);
    const partner = ps.find((p) => p[1] === 'hood-card-link');
    if (key === 'dentist') assert.match(text(partner[2]), /^Referral partner of the specialty dentist: /);
    else if (key === 'specialty') assert.match(text(partner[2]), /^Referral partner of the regular dentist: /);
    else assert.equal(partner, undefined, `${key}: no partner line`);
  }
  assert.match(home, /<script src="\/assets\/home-map\.js" defer><\/script>/);
  assert.match(mapScript, /setAttribute\('aria-pressed'/);
  assert.match(mapScript, /card\.hidden = /);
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
  const entry = tags(receipt, 'img')[0];
  assert.equal(attr(entry, 'src'), '/assets/img/fd-callback-row-564.jpg');
  assert.match(attr(entry, 'alt'), /Callbacks: .*referred by .*Mark as called.*Fictional names\.$/);
  assert.ok(placement.indexOf('proof-photo') < placement.indexOf('proof-receipt'), 'the sign comes first, then the front desk');
  assert.doesNotMatch(byId(home, 'home-hero'), /med-spa-referral|fd-callback-row/, 'the photo and the entry left the hero');
});

test('the supplied dental shoot (720 x 686) is the social media photo, the preview and the Home and Services shoot', () => {
  const png = readFileSync(new URL('../assets/img/dental-social-shoot-source.png', import.meta.url));
  assert.equal(png.readUInt32BE(16), 720);
  assert.equal(png.readUInt32BE(20), 686);
  const enlarged = readFileSync(new URL('../assets/img/dental-social-shoot-720.jpg', import.meta.url));
  const sof = enlarged.indexOf(Buffer.from([0xff, 0xc2])) > 0 ? enlarged.indexOf(Buffer.from([0xff, 0xc2])) : enlarged.indexOf(Buffer.from([0xff, 0xc0]));
  assert.deepEqual([enlarged.readUInt16BE(sof + 7), enlarged.readUInt16BE(sof + 5)], [720, 686], 'the click-to-enlarge photo keeps its original proportions');
  for (const page of [home, directory, social, monthly]) {
    const pic = tags(mainOf(page), 'img').find((tag) => attr(tag, 'src') === '/assets/img/dental-social-shoot-720.jpg' || attr(tag, 'src') === '/assets/img/dental-social-shoot-thumb.jpg');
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

test('the homepage opens the industry directory and the current Front Desk screens (fictional demo)', () => {
  assert.ok(destinations(mainOf(home)).includes('/industries'));
  const profiles = destinations(mainOf(read('industries.html'))).filter((href) => href.startsWith('/industries/'));
  assert.deepEqual(profiles.slice().sort(), PAGES.filter((p) => p.industry).map((p) => p.url).sort());
  const path = byId(home, 'dashboard');
  const shots = tags(path, 'img').map((tag) => attr(tag, 'src'));
  assert.deepEqual(shots, ['/assets/img/fd-form-phone-390.jpg', '/assets/img/fd-callbacks-desktop-910.jpg'], 'the customer\'s form, then the front desk');
  for (const tag of tags(path, 'img')) assert.match(attr(tag, 'alt'), /Fictional names\.$/);
  assert.match(text(path), /Demo: the current portal with a fictional practice, hosts and customers\./);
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
