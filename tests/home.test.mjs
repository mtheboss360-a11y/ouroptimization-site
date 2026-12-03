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
    ['Inspirational owner interview', 'Your story on YouTube', '/owner-interview'],
    ['Monthly promotional videos', '15 short videos a month', '/monthly-videos'],
  ]);
  assert.deepEqual(links(hero).slice(3).map(({text, href}) => [text, href]), [['Book a 15-minute call', '/contact']]);
  assert.doesNotMatch(hero, /<p\b|<article\b|<img\b/);
  assert.match(hero, /<canvas id="orb" role="img" aria-label="[^"]+half orb[^"]+"/);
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
  assert.match(clipDetails, /Monthly promotional videos/);
  assert.match(clipDetails, /2 to 3 hours/i);
  assert.match(clipDetails, /15 short videos/i);
  assert.match(clipDetails, /one day/i);
  assert.match(clipDetails, /one every other day/i);
  assert.match(clipDetails, /TikTok.*YouTube Shorts/i);
  assert.doesNotMatch(clipDetails, /guarantee|\$\s?\d/i);
});

test('the interview and monthly package have distinct booking topics and share a video directory', () => {
  assert.match(offer(interview), /Inspirational owner interview.*come to your business to film a relaxed YouTube interview/i);
  assert.ok(destinations(mainOf(interview)).includes('/contact?about=owner-interview'));
  assert.ok(destinations(mainOf(monthly)).includes('/contact?about=monthly-videos'));
  assert.ok(destinations(mainOf(social)).includes('/owner-interview'));
  assert.ok(destinations(mainOf(social)).includes('/monthly-videos'));
  assert.ok(destinations(mainOf(social)).includes('/field-team'));
  for (const source of [home, directory, social, interview]) {
    const pic = tags(mainOf(source), 'img').find((tag) => attr(tag, 'src') === '/assets/img/acme-dentistry-shoot-940.jpg');
    assert.ok(pic);
    assert.match(attr(pic, 'alt'), /ACME Dentistry/);
    assert.equal(attr(pic, 'width'), '940');
    assert.equal(attr(pic, 'height'), '752');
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
