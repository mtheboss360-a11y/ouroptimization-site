// Public sales pages. The site offers a conversation, and the portal owns the operating plan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read, text, attr, tags, byId, mainOf, links, PAGES, SLOGAN } from './html.mjs';

const home = read('index.html');
const social = read('social-media.html');
const field = read('field-team.html');
const directory = read('services.html');
const interview = read('owner-interview.html');
const monthly = read('monthly-videos.html');
const offer = (html) => text(mainOf(html));
const destinations = (html) => links(html).map((link) => link.href);

test('the neighborhood connects every example host to the hub and carries its branch to three services', () => {
  const hero = byId(home, 'home-hero');
  assert.equal(text(byId(hero, 'hero-h')), SLOGAN);
  assert.match(text(hero), /We keep you relevant in your community, in person and on video\./);
  assert.match(hero, /<span class="orb-hub-label"[^>]*>Your business<\/span>/);
  const art = /<picture class="orb-art"[^>]*>([\s\S]*?)<\/picture>/.exec(hero)[1];
  assert.match(attr(tags(art, 'source')[0], 'srcset'), /neighborhood-orb-360\.webp 360w, .*neighborhood-orb-720\.webp 720w/);
  assert.equal(attr(tags(art, 'img')[0], 'src'), '/assets/img/neighborhood-orb-480.png');
  const hostList = /<ul class="orb-hosts"[^>]*>([\s\S]*?)<\/ul>/.exec(hero)[1];
  const names = [...hostList.matchAll(/<li[^>]*>([^<]*)<\/li>/g)].map(match => match[1]);
  assert.deepEqual(names.sort(), ['Bakeries', 'Boutiques', 'Cafés', 'Clinics', 'Gyms', 'Salons']);
  const accessibleName = attr(tags(hero, 'div').find(tag => attr(tag, 'class') === 'orb-network'), 'aria-label');
  for (const name of names) assert.ok(accessibleName.toLowerCase().includes(name.toLowerCase()));
  const group = name => new RegExp('<g class="' + name + '">([\\s\\S]*?)<\\/g>').exec(hero)[1];
  const pins = tags(group('orb-pins'), 'circle').map(pin => [attr(pin, 'cx'), attr(pin, 'cy')]);
  const hub = tags(hero, 'circle').find(pin => attr(pin, 'class') === 'orb-hub-dot');
  const origin = 'M' + attr(hub, 'cx') + ' ' + attr(hub, 'cy');
  const spokes = tags(group('orb-spokes'), 'path').map(tag => attr(tag, 'd'));
  const leaders = tags(group('orb-leaders'), 'path').map(tag => attr(tag, 'd'));
  assert.equal(spokes.length, names.length);
  assert.equal(leaders.length, names.length);
  for (const [i, pin] of pins.entries()) {
    assert.ok(spokes[i].startsWith(origin) && spokes[i].endsWith(pin.join(' ')), 'each host branches from the hub');
    assert.ok(leaders[i].startsWith('M' + pin.join(' ')), 'each label leads back to its own host');
  }
  const stem = tags(hero, 'path').find(tag => attr(tag, 'class') === 'orb-stem');
  assert.ok(attr(stem, 'd').startsWith(origin));
  const branches = /<svg class="orb-branches"[^>]*>([\s\S]*?)<\/svg>/.exec(hero)[1];
  assert.equal(tags(branches, 'path').length, 3);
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
    ['/assets/img/social-media-shoot-thumb.jpg', '/assets/img/social-media-shoot-941.jpg', 'Social media videos', '/monthly-videos']
  ]);
  assert.ok(links(hero).some(link => link.text === 'Book a 15-minute call' && link.href === '/contact'));
  assert.match(home, /<dialog class="orb-preview" aria-labelledby="orb-preview-title">/);
  assert.match(home, /<script src="\/assets\/home-orb\.js" defer><\/script>/);
  assert.doesNotMatch(offer(home), /invoice|billed at|field stops|allowance|software only|\$\s?\d/i);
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
  for (const page of [home, directory]) {
    const figure = [...mainOf(page).matchAll(/<figure\b[^>]*>[\s\S]*?<\/figure>/g)].find(match => match[0].includes('acme-dentistry-shoot-940.jpg'));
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
    [home, 'acme-dentistry-shoot-940.jpg'], [directory, 'acme-dentistry-shoot-940.jpg'],
    [interview, 'owner-interview-room-960.jpg'], [social, 'social-media-shoot-941.jpg'],
    [monthly, 'social-media-shoot-941.jpg']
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
