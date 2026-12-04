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

test('the homepage connects three visible service photos to one hub, with full-size and detail links', () => {
  const hero = byId(home, 'home-hero');
  assert.equal(text(byId(hero, 'hero-h')), SLOGAN);
  assert.match(text(hero), /Local referral partnerships created, tracked and maintained for you\./);
  assert.match(hero, /<span class="orb-hub-label">Your business<\/span>/);
  assert.match(hero, /<canvas id="orb" aria-hidden="true">/);
  const lines = tags(hero, 'line').map(tag => ['x1','y1','x2','y2'].map(name => attr(tag, name)));
  assert.deepEqual(lines, [
    ['50%', '80%', '16%', '66%'], ['50%', '80%', '50%', '48%'], ['50%', '80%', '84%', '66%']
  ]);
  const nodes = [...hero.matchAll(/<li class="orb-node [^"]+">([\s\S]*?)<\/li>/g)].map(match => {
    const [image, service] = links(match[1]);
    const thumbnail = tags(image.tag, 'img')[0];
    assert.match(attr(image.tag, 'aria-label'), /^Enlarge /);
    assert.ok(attr(thumbnail, 'alt'));
    assert.equal(attr(thumbnail, 'loading'), null, 'visible on entry');
    return [attr(thumbnail, 'src'), image.href, service.text, service.href];
  });
  assert.deepEqual(nodes, [
    ['/assets/img/referral-stands-thumb.jpg', '/assets/img/referral-stands-1208.jpg', 'Local referral partnerships', '/field-team'],
    ['/assets/img/owner-interview-room-thumb.jpg', '/assets/img/owner-interview-room-960.jpg', 'Meet the Owner interview', '/owner-interview'],
    ['/assets/img/social-media-shoot-thumb.jpg', '/assets/img/social-media-shoot-941.jpg', 'Monthly social media videos', '/monthly-videos']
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
