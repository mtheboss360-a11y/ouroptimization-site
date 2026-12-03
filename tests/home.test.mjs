// Public sales pages. The site offers a conversation, and the portal owns the operating plan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read, text, attr, tags, byId, mainOf, links, PAGES, SLOGAN } from './html.mjs';

const home = read('index.html');
const social = read('social-media.html');
const offer = (html) => text(mainOf(html));
const destinations = (html) => links(html).map((link) => link.href);

test('the local PR headline and the main booking link lead the homepage', () => {
  assert.equal(text(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(home)[1]), SLOGAN);
  assert.deepEqual(destinations(mainOf(home)).slice(0, 2), ['/contact', '#services']);
  assert.match(offer(home), /in person/i);
  assert.match(offer(home), /nearby businesses/i);
  const hero = /<section class="hero-orb pr-lead"[^>]*>([\s\S]*?)<\/section>/.exec(home)[1];
  assert.match(text(hero), /relaxed YouTube interview.*customers can get to know you, the owner/i);
  assert.doesNotMatch(text(hero), /TikTok|YouTube Shorts/i);
  assert.match(hero, /<canvas id="orb" role="img" aria-label="[^"]+half orb[^"]+"/);
  assert.match(home, /<script src="\/assets\/home-orb\.js" defer><\/script>/);
  assert.doesNotMatch(hero, /on-location|<img/);
  assert.doesNotMatch(offer(home), /invoice|billed at|field stops|allowance|software only|\$\s?\d/i);
  assert.ok(offer(home).split(/\s+/).length < 270, 'keep the homepage short, including the optional screenshot captions');
});

test('each service has its own destination and add-ons sit outside the three offers', () => {
  const services = byId(home, 'services');
  assert.match(text(services), /coffee/i);
  assert.match(text(services), /visit monthly/i);
  assert.match(text(services), /tap or scan/i);
  const cards = [...services.matchAll(/<article>([\s\S]*?)<\/article>/g)].map((m) => m[1]);
  assert.deepEqual(cards.map((card) => [text(/<h3>(.*?)<\/h3>/.exec(card)[1]), destinations(card)]), [
    ['Local partnerships', ['/field-team']],
    ['YouTube owner interview', ['/social-media#owner-interview']],
    ['Monthly short videos', ['/social-media#short-videos']],
  ]);
  for (const href of ['/online-search-network', '/review-tags', '/website-design']) assert.ok(destinations(services).includes(href));
  for (const name of ['salon', 'bakery', 'medspa']) {
    assert.ok(destinations(byId(home, 'dashboard')).includes('/assets/img/display-' + name + '.png'));
  }
  assert.ok(destinations(byId(home, 'book')).includes('tel:+13312716851'));
});

for (const [page, html] of [['home', home], ['social media', social]]) {
  test(page + ' gives the actual production and publishing cadence', () => {
    const t = offer(html);
    assert.match(t, /2 to 3 hours/i);
    assert.match(t, /15 (?:short )?videos/i);
    assert.match(t, /one day/i);
    assert.match(t, /one every other day/i);
    assert.match(t, /TikTok.*YouTube Shorts/i);
    assert.doesNotMatch(t, /guarantee|\$\s?\d/i);
  });
}

test('the video package books the correct conversation and connects back to field work', () => {
  assert.match(offer(social), /come to your business to film a relaxed YouTube interview/i);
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
