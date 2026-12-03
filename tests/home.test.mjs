// Public sales pages. The site offers a conversation, and the portal owns the operating plan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read, text, attr, tags, byId, mainOf, links, PAGES, SLOGAN } from './html.mjs';

const home = read('index.html');
const social = read('social-media.html');
const field = read('field-team.html');
const offer = (html) => text(mainOf(html));
const destinations = (html) => links(html).map((link) => link.href);

test('the homepage hero contains the PR headline, three service bullets and a booking button', () => {
  const hero = byId(home, 'services');
  assert.ok(hero && mainOf(home).includes('class="hero-orb pr-lead"'));
  assert.equal(text(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(hero)[1]), SLOGAN);
  const list = /<ul class="hero-services"[^>]*>([\s\S]*?)<\/ul>/.exec(hero)[1];
  const bullets = [...list.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((item) => links(item[1]).map(({text, href}) => [text, href]));
  assert.deepEqual(bullets, [
    [['Local partnerships', '/field-team']],
    [['Inspirational owner interview', '/social-media#owner-interview']],
    [['Monthly promotional videos', '/social-media#short-videos']],
  ]);
  for (const [[, href]] of bullets) {
    assert.equal(destinations(mainOf(home)).filter((destination) => destination === href).length, 1);
  }
  assert.deepEqual(links(hero).slice(3).map(({text, href}) => [text, href]), [['Book a 15-minute call', '/contact']]);
  assert.doesNotMatch(hero, /<p\b|<article\b|<img\b/);
  assert.match(hero, /<canvas id="orb" role="img" aria-label="[^"]+half orb[^"]+"/);
  assert.match(home, /<script src="\/assets\/home-orb\.js" defer><\/script>/);
  assert.doesNotMatch(offer(home), /invoice|billed at|field stops|allowance|software only|\$\s?\d/i);
});

test('the homepage keeps the add-ons, stand examples and contact number outside the hero', () => {
  const addons = /<aside class="pr-addons"[\s\S]*?<\/aside>/.exec(mainOf(home))[0];
  assert.ok(!byId(home, 'services').includes(addons));
  assert.deepEqual(destinations(addons), ['/online-search-network', '/review-tags', '/website-design']);
  for (const name of ['salon', 'bakery', 'medspa']) {
    assert.ok(destinations(byId(home, 'dashboard')).includes('/assets/img/display-' + name + '.png'));
  }
  assert.ok(destinations(byId(home, 'book')).includes('tel:+13312716851'));
});

test('the local partnerships page explains the visits, stands and monthly follow-up', () => {
  assert.match(text(byId(field, 'treats')), /20 nearby businesses.*coffee/i);
  assert.match(text(byId(field, 'stand')), /tap it or scan its QR code/i);
  assert.match(text(byId(field, 'monthly')), /goal is 20 businesses.*monthly/i);
});

test('the monthly promotional video page gives the filming and publishing cadence', () => {
  const clipDetails = text(byId(social, 'short-videos'));
  assert.match(clipDetails, /Monthly promotional videos/);
  assert.match(clipDetails, /2 to 3 hours/i);
  assert.match(clipDetails, /15 short videos/i);
  assert.match(clipDetails, /one day/i);
  assert.match(clipDetails, /one every other day/i);
  assert.match(clipDetails, /TikTok.*YouTube Shorts/i);
  assert.doesNotMatch(offer(social), /guarantee|\$\s?\d/i);
});

test('the video package books the correct conversation and connects back to field work', () => {
  assert.match(text(byId(social, 'owner-interview')), /Inspirational owner interview.*come to your business to film a relaxed YouTube interview/i);
  const pic = tags(social, 'img').find((img) => /on-location/.test(attr(img, 'src') || ''));
  assert.ok(pic && attr(pic, 'alt') && attr(pic, 'width') && attr(pic, 'height'));
  const hrefs = destinations(mainOf(social));
  assert.deepEqual(hrefs.slice(0, 2), ['#owner-interview', '#short-videos']);
  assert.deepEqual(destinations(byId(social, 'owner-interview')), ['/contact?about=owner-interview']);
  assert.deepEqual(destinations(byId(social, 'short-videos')), ['/contact?about=social-media']);
  assert.ok(hrefs.includes('/field-team'));
  assert.doesNotMatch(mainOf(social), /<iframe|<video|coming soon/i);
});

test('the homepage still opens all industry pages and verified portal screenshots', () => {
  const industryLinks = destinations(byId(home,'industries'));
  assert.deepEqual(industryLinks.slice().sort(), PAGES.filter((p) => p.industry).map((p) => p.url).sort());
  const gallery = byId(home,'dashboard');
  assert.match(gallery, /<details\b[^>]*>[\s\S]*?<summary>View portal screenshots<\/summary>/);
  for (const name of ['owner-network', 'owner-routes', 'runner']) {
    assert.ok(destinations(gallery).includes('/assets/img/managed-network/' + name + '.png'));
  }
  assert.ok(destinations(gallery).includes('/portals'));
});
