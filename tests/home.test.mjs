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
  const hero = byId(home, 'home-hero');
  assert.ok(hero && mainOf(home).includes('class="hero-orb pr-lead"'));
  assert.ok(text(hero).startsWith(SLOGAN), 'the headline is the first visible text');
  assert.equal(text(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(hero)[1]), SLOGAN);
  const list = /<ul class="hero-services"[^>]*>([\s\S]*?)<\/ul>/.exec(hero)[1];
  const rows = links(list).map(({tag, href}) => [
    text(byId(tag, attr(tag, 'aria-labelledby'))),
    text(byId(tag, attr(tag, 'aria-describedby'))),
    href,
  ]);
  assert.deepEqual(rows, [
    ['Local referral partnership', 'In-person introductions', '/field-team'],
    ['Inspirational owner interview', 'Your story on YouTube', '/social-media#owner-interview'],
    ['Monthly promotional videos', '15 short videos a month', '/social-media#short-videos'],
  ]);
  assert.deepEqual(links(hero).slice(3).map(({text, href}) => [text, href]), [['Book a 15-minute call', '/contact']]);
  assert.doesNotMatch(hero, /<p\b|<article\b|<img\b/);
  assert.match(hero, /<canvas id="orb" role="img" aria-label="[^"]+half orb[^"]+"/);
  assert.match(home, /<script src="\/assets\/home-orb\.js" defer><\/script>/);
  assert.doesNotMatch(offer(home), /invoice|billed at|field stops|allowance|software only|\$\s?\d/i);
});

test('the Services link opens an illustrated guide to field work and both video options', () => {
  const services = byId(home, 'services');
  assert.equal(text(byId(services, 'services-h')), 'Our services');
  assert.ok(byId(services, 'how'), 'historic How link opens the guide');
  assert.doesNotMatch(services, /hero-h/);
  const [partners, videos] = [...services.matchAll(/<article[^>]*>([\s\S]*?)<\/article>/g)].map((m) => m[1]);
  assert.match(text(partners), /coffee and introductions at 20 nearby businesses.*every month/);
  assert.deepEqual(destinations(partners), ['salon', 'bakery', 'medspa'].map((name) => '/assets/img/display-' + name + '.png').concat('/field-team'));
  const photo = tags(videos, 'img')[0];
  assert.equal(attr(photo, 'src'), '/assets/img/acme-dentistry-shoot-940.jpg');
  assert.match(attr(photo, 'alt'), /ACME Dentistry/);
  assert.deepEqual(destinations(videos), ['/social-media#owner-interview', '/social-media#short-videos']);
  assert.match(text(videos), /relaxed YouTube conversation.*15 short videos.*every other day/);
  const addons = /<aside class="pr-addons"[\s\S]*?<\/aside>/.exec(services)[0];
  assert.deepEqual(destinations(addons), ['/online-search-network', '/review-tags', '/website-design']);
  assert.ok(destinations(byId(home, 'book')).includes('tel:+13312716851'));
});

test('the local referral partnership page explains the visits, stands and monthly follow-up', () => {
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
  const pic = tags(mainOf(social), 'img')[0];
  assert.equal(attr(pic, 'src'), '/assets/img/acme-dentistry-shoot-940.jpg');
  assert.match(attr(pic, 'alt'), /ACME Dentistry/);
  assert.equal(attr(pic, 'width'), '940');
  assert.equal(attr(pic, 'height'), '752');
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
  const gallery = byId(home, 'dashboard');
  const extra = /<details class="portal-more">([\s\S]*?)<\/details>/.exec(gallery)[1];
  assert.ok(destinations(gallery.split('<details')[0]).includes('/assets/img/managed-network/owner-network.png'));
  assert.match(extra, /<summary>See the routes and runner schedule<\/summary>/);
  assert.deepEqual(destinations(extra), ['/assets/img/managed-network/owner-routes.png', '/assets/img/managed-network/runner.png']);
  assert.ok(destinations(gallery).includes('/portals'));
});
