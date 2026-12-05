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

const orbScript = read('assets/home-orb.js');

test('the hero is the dotted half orb: your business at the centre, six kinds of host, and three service photos', () => {
  const hero = byId(home, 'home-hero');
  assert.equal(text(byId(hero, 'hero-h')), SLOGAN);
  assert.equal(text(/<div class="hero-copy">[\s\S]*?<p>([\s\S]*?)<\/p>/.exec(hero)[1]), 'We keep you relevant in your community, in person and on video.', 'the hero copy stays short');
  assert.equal(text(/<div class="hero-copy">[\s\S]*?<p class="hero-referral">([\s\S]*?)<\/p>/.exec(hero)[1]), 'Local referral partnerships created, tracked and maintained for you.', 'the full referral partnership line, in the hero');
  const figure = /<figure class="service-orb"[\s\S]*?<\/figure>/.exec(hero)[0];
  const canvas = tags(figure, 'canvas')[0];
  assert.equal(attr(canvas, 'class'), 'orb-canvas');
  assert.equal(attr(canvas, 'aria-hidden'), 'true', 'the canvas only draws what the labelled network says');
  const network = tags(figure, 'div').find((tag) => attr(tag, 'class') === 'orb-network');
  assert.equal(attr(network, 'role'), 'img');
  assert.match(figure, /<span class="orb-hub-label" aria-hidden="true">Your business<\/span>/);
  const hostList = /<ul class="orb-hosts"[^>]*>([\s\S]*?)<\/ul>/.exec(figure)[1];
  const names = [...hostList.matchAll(/<li[^>]*>([^<]*)<\/li>/g)].map((match) => match[1]);
  assert.deepEqual(names, ['Cafés', 'Clinics', 'Boutiques', 'Gyms', 'Salons', 'Bakeries'], 'left to right around the orb');
  for (const name of names) assert.ok(attr(network, 'aria-label').toLowerCase().includes(name.toLowerCase()));
  // the glass sphere and the outline dome are gone; the drawing is the archival dot orb (commit 1e85179)
  assert.doesNotMatch(home, /neighborhood-orb|orb-art|orb-traces|orb-branches|orb-circuit/);
  assert.match(orbScript, /Fibonacci sphere/);
  assert.match(orbScript, /i \* 2\.399963229728653/);
  assert.match(orbScript, /tilt = -0\.32/);
  assert.match(orbScript, /prefers-reduced-motion: reduce/);
  assert.match(orbScript, /querySelectorAll\('\.orb-hosts li'\)/);
  assert.match(orbScript, /querySelectorAll\('\.orb-thumb picture'\)/, 'the branches end at the photos');
  assert.match(hero, /<ul class="orb-services" role="list" aria-labelledby="orb-services-title">/);
  assert.equal(text(byId(hero, 'orb-services-title')), 'Our services');
  const nodes = [...hero.matchAll(/<li class="orb-node">([\s\S]*?)<\/li>/g)].map(match => {
    const [image, service] = links(match[1]);
    const thumbnail = tags(image.tag, 'img')[0];
    assert.match(attr(image.tag, 'aria-label'), /^Enlarge /);
    assert.ok(attr(thumbnail, 'alt'));
    assert.equal(attr(thumbnail, 'loading'), null, 'visible on entry');
    return [attr(thumbnail, 'src'), image.href, service.text, service.href];
  });
  assert.deepEqual(nodes, [
    ['/assets/img/med-spa-referral-thumb.jpg', '/assets/img/med-spa-referral-1312.jpg', 'Local referral partnerships', '/field-team'],
    ['/assets/img/owner-interview-room-thumb.jpg', '/assets/img/owner-interview-room-960.jpg', 'Meet the Owner interview', '/owner-interview'],
    ['/assets/img/dental-social-shoot-thumb.jpg', '/assets/img/dental-social-shoot-720.jpg', 'Social media videos', '/monthly-videos']
  ]);
  assert.ok(links(hero).some(link => link.text === 'Book a 15-minute call' && link.href === '/contact'));
  assert.match(home, /<dialog class="orb-preview" aria-labelledby="orb-preview-title">/);
  assert.match(home, /<script src="\/assets\/home-orb\.js" defer><\/script>/);
  assert.doesNotMatch(offer(home), /invoice|billed at|field stops|allowance|software only|\$\s?\d/i);
  assert.doesNotMatch(offer(home), /western suburbs|chicago|illinois|dupage/i, 'no regional callout on the page');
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
  assert.ok(destinations(mainOf(home)).includes('/services'));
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
  for (const page of [home, directory]) {
    const figure = [...mainOf(page).matchAll(/<figure\b[^>]*>[\s\S]*?<\/figure>/g)].find(match => match[0].includes('dental-social-shoot-720.jpg'));
    assert.ok(figure);
    assert.doesNotMatch(figure[0], /<figcaption\b/i);
    assert.doesNotMatch(offer(page), /on location at acme dentistry/i);
  }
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

test('the homepage opens the industry directory and the verified portal screenshots', () => {
  assert.ok(destinations(mainOf(home)).includes('/industries'));
  const profiles = destinations(mainOf(read('industries.html'))).filter((href) => href.startsWith('/industries/'));
  assert.deepEqual(profiles.slice().sort(), PAGES.filter((p) => p.industry).map((p) => p.url).sort());
  const gallery = byId(home, 'dashboard');
  const extra = /<details class="portal-more">([\s\S]*?)<\/details>/.exec(gallery)[1];
  assert.ok(destinations(gallery.split('<details')[0]).includes('/assets/img/managed-network/owner-network.png'));
  assert.match(extra, /<summary>See the routes and runner schedule<\/summary>/);
  assert.deepEqual(destinations(extra), ['/assets/img/managed-network/owner-routes.png', '/assets/img/managed-network/runner.png']);
  assert.ok(destinations(gallery).includes('/portals'));
});

test('no text on the site is underlined, and links in sentences keep a colour and weight of their own', () => {
  const css = read('assets/site.css');
  assert.doesNotMatch(css, /text-decoration(?:-line)?\s*:[^;}]*underline/i, 'no underline rule');
  assert.doesNotMatch(css, /text-underline-offset|text-decoration-thickness/i);
  for (const { file } of PAGES) assert.doesNotMatch(read(file), /<u[\s>]|text-decoration\s*:\s*underline/i, file);
  assert.match(css, /:is\(#main, main\) :is\(p, dd, figcaption, td\) a:not\(\[class\]\) \{ color: #7d6028; font-weight: 650; \}/);
});
