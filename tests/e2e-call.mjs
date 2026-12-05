// End-to-end checks for the call form on /contact (#call, Netlify form "dinner-call",
// assets/call.js), the /thanks page it posts to, and the old home page links that now lead there.
//
//   node tests/e2e-call.mjs            (local preview server on http://localhost:8770)
//   E2E_BASE_URL=http://127.0.0.1:8770 node tests/e2e-call.mjs
//
// Runs against a LOCAL server only and refuses anything else. Every request that is not a
// GET or HEAD is intercepted with route.fulfill and answered here, so no submission ever
// reaches a server. Requests to any other origin are aborted and recorded in `outside`; the home page
// scenarios assert there are none.
// Not part of `node --test` (it needs a browser and a running server).
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const healthcareSoftware = 'HIPAA-compliant portal software for practices with verified live intake.';
const BASE = (process.env.E2E_BASE_URL || 'http://localhost:8770').replace(/\/+$/, '');
if (/ouroptimization\.com/i.test(BASE)) {
  console.error(`Refusing to run against ${BASE}: this script only runs against a local server.`);
  process.exit(2);
}
const baseUrl = new URL(BASE);
if (!['localhost', '127.0.0.1', '[::1]'].includes(baseUrl.hostname)) {
  console.error(`Refusing to run against ${BASE}: use localhost or 127.0.0.1.`);
  process.exit(2);
}

let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  ({ chromium } = await import(process.env.PLAYWRIGHT_MODULE || '/opt/node-tools/node_modules/playwright/index.mjs'));
}

/* The thank-you page is served as the POST response, as Netlify does after a form post. */
const THANKS_HTML = readFileSync(new URL('../thanks.html', import.meta.url), 'utf8');

const VALID = {
  '#call-name': 'Jordan Lee',
  '#call-clinic': 'Example Aesthetics',
  '#call-phone': '(630) 555-0142',
  '#call-email': 'jordan@example.com',
  '#call-town': 'Naperville',
  '#call-message': 'Thursday works best.'
};
const REQUIRED_IDS = ['call-name', 'call-clinic', 'call-phone', 'call-town', 'call-time'];

const browser = await chromium.launch();
const results = [];

async function open({ width = 1280, height = 900, path = '/contact', js = true, motion = 'reduce', stub = {} } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, javaScriptEnabled: js, reducedMotion: motion });
  const page = await context.newPage();
  const posts = [];
  const jsErrors = [];
  const missing = [];
  const outside = [];
  page.on('pageerror', (e) => jsErrors.push(String(e)));
  page.on('response', (r) => { if (r.status() >= 400) missing.push(`${r.status()} ${r.url()}`); });
  await context.route('**/*', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== baseUrl.origin) { outside.push(req.url()); return route.abort(); }
    if (req.method() === 'GET' && Object.hasOwn(stub, url.pathname)) {
      const s = stub[url.pathname];
      return route.fulfill({ status: 200, contentType: s.type, body: s.body });
    }
    if (req.method() !== 'GET' && req.method() !== 'HEAD') {
      posts.push({ url: req.url(), method: req.method(), headers: req.headers(), body: req.postData() || '' });
      return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: THANKS_HTML });
    }
    return route.continue();
  });
  await page.goto(`${BASE}${path}`, { waitUntil: 'load' });
  return { page, posts, jsErrors, missing, outside, close: () => context.close() };
}

async function fillValid(page, { dinner = 'Referral routes', time = 'Afternoon, 2 to 5 pm' } = {}) {
  for (const [sel, val] of Object.entries(VALID)) await page.fill(sel, val);
  await page.selectOption('#call-time', time);
  await page.check(`input[name="dinner"][value="${dinner}"]`);
}

const invalidIds = (page) => page.$$eval('#dinner-call [aria-invalid="true"]', (els) => els.map((e) => e.id || `${e.name}:${e.value}`));
const shownErrors = (page) => page.$$eval('#dinner-call .err.on', (els) => els.map((e) => e.id));
const focusedId = (page) => page.evaluate(() => document.activeElement && (document.activeElement.id || `${document.activeElement.name}:${document.activeElement.value}`));

async function scenario(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`ok - ${name}`);
  } catch (err) {
    results.push({ name, ok: false, err });
    console.log(`not ok - ${name}\n  ${String(err && err.stack || err).split('\n').slice(0, 6).join('\n  ')}`);
  }
}

await scenario('/contact loads with the form, no script errors, and JS validation takes over', async () => {
  const { page, jsErrors, missing, close } = await open();
  assert.equal(await page.$$eval('form[name="dinner-call"]', (f) => f.length), 1);
  assert.equal(await page.$eval('#dinner-call', (f) => f.noValidate), true, 'call.js turns off the browser bubbles');
  assert.equal(await page.$eval('#dinner-call', (f) => f.getAttribute('action')), '/thanks');
  assert.equal(await page.$eval('input[name="form-name"]', (i) => i.value), 'dinner-call');
  assert.equal(await page.$eval('input[name="bot-field"]', (i) => getComputedStyle(i.closest('.hp')).display), 'none', 'honeypot is hidden');
  assert.deepEqual(jsErrors, []);
  assert.deepEqual(missing, [], 'every stylesheet, script, font and image loads');
  await close();
});

await scenario('an empty submit is blocked: errors shown, fields marked, focus on the first error', async () => {
  const { page, posts, close } = await open();
  await page.click('#dinner-call button[type="submit"]');
  await page.waitForTimeout(150);
  assert.equal(posts.length, 0, 'nothing was posted');
  assert.equal(await focusedId(page), 'call-name');
  const invalid = await invalidIds(page);
  for (const id of REQUIRED_IDS) assert.ok(invalid.includes(id), `${id} is aria-invalid`);
  assert.ok(invalid.includes('dinner:Referral routes'), 'the dinner radios are aria-invalid');
  assert.ok(!invalid.includes('call-email') && !invalid.includes('call-message'), 'optional fields are not flagged');
  const errs = await shownErrors(page);
  assert.deepEqual(errs.sort(), ['call-clinic-err', 'call-dinner-err', 'call-name-err', 'call-phone-err', 'call-time-err', 'call-town-err'].sort());
  const nameErr = await page.textContent('#call-name-err');
  assert.equal(nameErr, 'Enter your name.');
  /* the error is part of the field's accessible description */
  const desc = await page.$eval('#call-name', (el) => el.getAttribute('aria-describedby'));
  assert.ok(desc.split(' ').includes('call-name-err'));
  await close();
});

await scenario('focus goes to the first problem in form order, and errors clear as fields are fixed', async () => {
  const { page, posts, close } = await open();
  await fillValid(page);
  await page.fill('#call-phone', '555-01');
  await page.fill('#call-email', 'not-an-email');
  await page.click('#dinner-call button[type="submit"]');
  await page.waitForTimeout(150);
  assert.equal(posts.length, 0);
  assert.equal(await focusedId(page), 'call-phone');
  assert.deepEqual((await invalidIds(page)).sort(), ['call-email', 'call-phone']);
  assert.match(await page.textContent('#call-phone-err'), /area code/);
  await page.fill('#call-phone', '630-555-0142');
  assert.deepEqual(await invalidIds(page), ['call-email'], 'phone error cleared on input');
  await page.fill('#call-email', '');
  assert.deepEqual(await invalidIds(page), [], 'an empty optional email is fine');
  await close();
});

await scenario('only the topic missing: focus lands on the radio group', async () => {
  const { page, posts, close } = await open();
  for (const [sel, val] of Object.entries(VALID)) await page.fill(sel, val);
  await page.selectOption('#call-time', 'Any time');
  await page.click('#dinner-call button[type="submit"]');
  await page.waitForTimeout(150);
  assert.equal(posts.length, 0);
  assert.equal(await focusedId(page), 'dinner:Referral routes', 'focus the first topic');
  assert.equal(await page.textContent('#call-dinner-err'), 'Choose what you would like to talk about, or Not sure yet.');
  await page.check('input[name="dinner"][value="Referral routes"]');
  assert.deepEqual(await invalidIds(page), [], 'choosing a topic clears the error');
  assert.deepEqual(await page.$$eval('input[name="dinner"]', (r) => r.map((x) => x.value)), ['Referral routes', 'YouTube owner interview', 'Social media videos', 'Local PR team', 'Online search / review tags / website', 'Not sure yet']);
  await close();
});

await scenario('a valid form posts once to /thanks with every field and an empty honeypot', async () => {
  const { page, posts, close } = await open();
  await fillValid(page, { dinner: 'Not sure yet' });
  await Promise.all([
    page.waitForURL('**/thanks'),
    page.click('#dinner-call button[type="submit"]')
  ]);
  assert.equal(posts.length, 1, 'one POST');
  const post = posts[0];
  assert.equal(new URL(post.url).pathname, '/thanks');
  assert.match(post.headers['content-type'], /application\/x-www-form-urlencoded/);
  const body = new URLSearchParams(post.body);
  assert.equal(body.get('form-name'), 'dinner-call');
  assert.equal(body.get('bot-field'), '');
  assert.equal(body.get('name'), 'Jordan Lee');
  assert.equal(body.get('clinic'), 'Example Aesthetics');
  assert.equal(body.get('phone'), '(630) 555-0142');
  assert.equal(body.get('email'), 'jordan@example.com');
  assert.equal(body.get('town'), 'Naperville');
  assert.equal(body.get('best_time'), 'Afternoon, 2 to 5 pm');
  assert.equal(body.get('dinner'), 'Not sure yet');
  assert.equal(body.get('message'), 'Thursday works best.');
  assert.deepEqual([...body.keys()].sort(), ['best_time', 'bot-field', 'clinic', 'dinner', 'email', 'form-name', 'message', 'name', 'phone', 'town']);
  assert.match(await page.textContent('h1'), /Thank you/);
  await close();
});

await scenario('a double click does not post twice', async () => {
  const { page, posts, close } = await open();
  await fillValid(page, { dinner: 'Online search / review tags / website' });
  await page.$eval('#dinner-call', (f) => { f.requestSubmit(); f.requestSubmit(); });
  await page.waitForURL('**/thanks');
  await page.waitForTimeout(200);
  assert.equal(posts.length, 1);
  await close();
});

await scenario('?about=website-design prefills the message and brings the form into view', async () => {
  const { page, close } = await open({ path: '/contact?about=website-design' });
  await page.waitForTimeout(250);
  assert.equal(await page.inputValue('#call-message'), "I'm asking about a website redesign.");
  const top = await page.$eval('#call', (el) => el.getBoundingClientRect().top);
  assert.ok(Math.abs(top) < 200, `#call is at the top of the view (top ${Math.round(top)})`);
  await close();
});

await scenario('?about=review-tags prefills; unknown keys leave the message empty', async () => {
  let s = await open({ path: '/contact?about=review-tags' });
  assert.equal(await s.page.inputValue('#call-message'), "I'm asking about review tags.");
  await s.close();
  s = await open({ path: '/contact?about=seo' });
  assert.equal(await s.page.inputValue('#call-message'), '');
  assert.equal(await s.page.evaluate(() => window.scrollY), 0, 'no scroll for an unknown key');
  await s.close();
});

await scenario('an old /?about=flyer-drops link is redirected to /contact?about=flyer-drops and prefills', async () => {
  const { page, jsErrors, close } = await open({ path: '/?about=flyer-drops' });
  await page.waitForTimeout(250);
  const url = new URL(page.url());
  assert.equal(url.pathname, '/contact');
  assert.equal(url.searchParams.get('about'), 'flyer-drops');
  assert.equal(await page.inputValue('#call-message'), "I'm asking about referral routes.", 'the flyer network folded into the referral routes');
  assert.deepEqual(jsErrors, []);
  await close();
});

await scenario('every service page key prefills on /contact, and the keys from before the rename still work', async () => {
  for (const [key, message] of [
    ['pr-team', "I'd like to discuss a mix of services for my business."],
    ['owner-interview', "I'd like to plan a relaxed YouTube interview at my business."],
    ['social-media', "I'd like to talk about the 15-video package for TikTok and YouTube Shorts."],
    ['referral-network', "I'm asking about referral routes."], ['flyer-network', "I'm asking about referral routes."],
    ['patient-network', "I'd like to book a call."], ['online-search-network', "I'm asking about Google Ads in my own account."],
    ['pricing', "I'd like to book a call."], ['sample-contract', "I'm asking about the host agreement."],
    ['patient-dinners', "I'd like to book a call."], ['flyer-drops', "I'm asking about referral routes."], ['google-ads', "I'm asking about Google Ads in my own account."],
    // Existing printed links continue to open the matching conversation.
    ['managed', "I'm interested in the local visits service."], ['software-only', "I'm asking about software only, with my own team visiting."],
    ['level-1', "I'm asking about software only, with my own team visiting."], ['level-2', "I'm interested in the local visits service."]
  ]) {
    const s = await open({ path: `/contact?about=${key}` });
    assert.equal(await s.page.inputValue('#call-message'), message, key);
    await s.close();
  }
});

await scenario('old home section links open their new page (/#faq, /#referrals, /#flyer-drops)', async () => {
  for (const [from, to] of [['/#faq', '/faq'], ['/#referrals', '/referral-network'], ['/#flyer-drops', '/referral-network']]) {
    const { page, jsErrors, close } = await open({ path: from });
    await page.waitForURL((u) => u.pathname !== '/', { timeout: 3000 });
    await page.waitForLoadState('load');
    assert.equal(await page.evaluate(() => location.pathname + location.hash), to, from);
    assert.deepEqual(jsErrors, []);
    await close();
  }
});

await scenario('the private dinners page is retired (November 24, 2026): its paths 301 to the home page, and old home anchors stay home', async () => {
  for (const path of ['/patient-network', '/patient-network.html', '/patient-dinners', '/patient-dinners.html', '/events', '/events.html']) {
    const r = await fetch(`${BASE}${path}`, { redirect: 'manual' });
    assert.equal(r.status, 301, `${path} status`);
    assert.equal(r.headers.get('location'), '/', `${path} goes to the home page`);
  }
  for (const hash of ['#formats', '#handle']) {
    const { page, jsErrors, close } = await open({ path: `/${hash}` });
    await page.waitForTimeout(600);
    assert.equal(new URL(page.url()).pathname, '/', `/${hash} stays on the home page`);
    assert.deepEqual(jsErrors, []);
    await close();
  }
});

await scenario('the renamed service pages: each old path, with and without .html, 301s straight to its new page', async () => {
  // October 23, 2026: the flyer network folded into the referral routes, so every flyer path lands on /referral-network ("How it works").
  const RENAMED = [['/flyer-network', '/referral-network', 'Services'], ['/flyer-drops', '/referral-network', 'Services'], ['/google-ads', '/online-search-network', 'Services']];
  for (const [old, now, tab] of RENAMED) {
    for (const path of [old, `${old}.html`]) {
      const r = await fetch(`${BASE}${path}`, { redirect: 'manual' });
      assert.equal(r.status, 301, `${path} status`);
      assert.equal(r.headers.get('location'), now, `${path} goes straight to ${now}`);
      const next = await fetch(`${BASE}${now}`, { redirect: 'manual' });
      assert.equal(next.status, 200, `${now} is a page, not another redirect`);
    }
    const { page, jsErrors, missing, close } = await open({ path: `${old}#how` });
    assert.equal(new URL(page.url()).pathname, now);
    assert.equal(await page.$$eval('#site-nav a[aria-current]', (a) => (a[0] ? a[0].textContent.trim() : null)), tab);
    assert.match(await page.title(), / \| Local Impressions$/);
    assert.deepEqual(jsErrors, []);
    assert.deepEqual(missing, [], 'every stylesheet, script, font and image loads');
    await close();
  }
  // Older redirects that used to point at an old path go straight to the new page.
  for (const [path, to] of [['/events', '/'], ['/flyers', '/referral-network'], ['/direct-mail', '/referral-network'], ['/digital-marketing', '/online-search-network'], ['/how-it-works', '/referral-network'], ['/tracking', '/#dashboard']]) {
    const r = await fetch(`${BASE}${path}`, { redirect: 'manual' });
    assert.equal(r.status, 301, path);
    assert.equal(r.headers.get('location'), to, path);
  }
});

await scenario('the header shows the Local Impressions logo, loaded and crisp (the footer is one legal line)', async () => {
  const { page, close } = await open({ path: '/' });
  await page.waitForFunction(() => [...document.querySelectorAll('img[src*="own-logo"]')].every((i) => i.complete && i.naturalWidth === 360));
  const logos = await page.$$eval('img[src*="own-logo"]', (imgs) => imgs.map((i) => ({ src: i.getAttribute('src'), cur: i.currentSrc, alt: i.alt, w: i.getBoundingClientRect().width })));
  assert.equal(logos.length, 1);
  for (const l of logos) {
    assert.equal(l.src, '/assets/img/own-logo-360.png');
    assert.match(l.cur, /own-logo-360\.webp$/, 'the WebP is used where supported');
    assert.equal(l.alt, 'Local Impressions');
    assert.ok(l.w > 0 && l.w <= 180, `shown at ${l.w}px from a 360px file, so it stays sharp on 2x screens`);
  }
  await close();
});

await scenario('an old /review-tags#in-use link opens the NFC explainer, #nfc', async () => {
  const { page, jsErrors, close } = await open({ path: '/review-tags#in-use' });
  await page.waitForFunction(() => location.hash === '#nfc', null, { timeout: 3000 });
  assert.equal(await page.evaluate(() => location.pathname + location.hash), '/review-tags#nfc');
  const top = await page.evaluate(() => document.getElementById('nfc').getBoundingClientRect().top);
  assert.ok(top >= 0 && top < 400, `#nfc is in view (top ${Math.round(top)})`);
  assert.deepEqual(jsErrors, []);
  await close();
});

await scenario('without JavaScript the browser still blocks an empty form, and a valid one posts', async () => {
  const { page, posts, close } = await open({ js: false });
  assert.equal(await page.$eval('#dinner-call', (f) => f.noValidate), false);
  await page.click('#dinner-call button[type="submit"]');
  await page.waitForTimeout(200);
  assert.equal(posts.length, 0, 'native required checks stop the post');
  await fillValid(page, { dinner: 'Not sure yet' });
  await Promise.all([page.waitForURL('**/thanks'), page.click('#dinner-call button[type="submit"]')]);
  assert.equal(posts.length, 1);
  const body = new URLSearchParams(posts[0].body);
  assert.equal(body.get('form-name'), 'dinner-call');
  assert.equal(body.get('dinner'), 'Not sure yet');
  assert.equal(body.get('bot-field'), '');
  await close();
});

await scenario('phone width (390px): no sideways scroll, the form and the call-now line are usable', async () => {
  const { page, posts, close } = await open({ width: 390, height: 844 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  await page.locator('#call').scrollIntoViewIfNeeded();
  const btn = await page.$eval('#dinner-call button[type="submit"]', (b) => b.getBoundingClientRect().width);
  assert.ok(btn > 300, 'submit button spans the card');
  assert.match(await page.textContent('#call'), /Prefer to talk now\?\s*Call or text 331-271-6851\./);
  await fillValid(page, { dinner: 'Not sure yet' });
  await Promise.all([page.waitForURL('**/thanks'), page.click('#dinner-call button[type="submit"]')]);
  assert.equal(posts.length, 1);
  await close();
});

await scenario('an old link to the home call band (/#call?package=website) opens the call form on /contact, query kept', async () => {
  const { page, jsErrors, close } = await open({ path: '/#call?package=website' });
  await page.waitForURL((u) => u.pathname === '/contact', { timeout: 3000 });
  await page.waitForLoadState('load');
  assert.equal(await page.evaluate(() => location.pathname + location.search + location.hash), '/contact?package=website#call', 'the query moves in front of the #');
  assert.ok(await page.$('#dinner-call'), 'the call form is on the page');
  assert.deepEqual(jsErrors, []);
  await close();
});

await scenario('/estimate?package=website (a retired page) lands on /contact with no errors', async () => {
  const { page, jsErrors, close } = await open({ path: '/estimate?package=website' });
  assert.equal(new URL(page.url()).pathname, '/contact');
  assert.equal(await page.inputValue('#call-message'), '', 'an unknown key prefills nothing');
  assert.deepEqual(jsErrors, []);
  await close();
});

await scenario('/thanks loads on its own: noindex, the promise, and a way home', async () => {
  const { page, jsErrors, missing, close } = await open({ path: '/thanks' });
  assert.equal(await page.$eval('meta[name="robots"]', (m) => m.content), 'noindex');
  assert.match(await page.textContent('main'), /We’ll call you at the time you picked/);
  assert.doesNotMatch(await page.textContent('main'), /Mustafa/);
  assert.equal(await page.$eval('main a[href^="tel:"]', (a) => a.getAttribute('href')), 'tel:+13312716851');
  assert.equal(await page.$eval('main a.btn-primary', (a) => a.getAttribute('href')), '/');
  assert.deepEqual(jsErrors, []);
  assert.deepEqual(missing, [], 'every stylesheet, script, font and image loads');
  await close();
});

const industryDir = new URL('../tools/industries/', import.meta.url);
const industries = readdirSync(industryDir)
  .filter((file) => file.endsWith('.json'))
  .map((file) => JSON.parse(readFileSync(new URL(file, industryDir), 'utf8')));

await scenario('each industry page explains its local visits and sends the right booking enquiry', async () => {
  for (const profile of industries) {
    for (const width of [390, 1280]) {
      const s = await open({ path: `/industries/${profile.slug}`, width, height: 844 });
      const heading = await s.page.locator('h1').innerText();
      assert.equal(heading.replace(/\s+/g, ' ').trim(), `${profile.h1} ${profile.h1Em}`);
      const partners = await s.page.locator('#partners .cardgrid h3').allTextContents();
      assert.deepEqual(partners.map((name) => name.trim().replaceAll('’', "'")), profile.partners.map((p) => p.name.replaceAll('’', "'")));
      assert.match(await s.page.locator('#visits').innerText(), /20 hosts/);
      const image = s.page.locator('#visits img').first();
      await image.scrollIntoViewIfNeeded();
      await image.evaluate((img) => img.decode());
      assert.ok(await s.page.locator(`main a[href="/contact?about=${profile.aboutKey}"]`).count());
      assert.doesNotMatch(await s.page.locator('main').innerText(), /\$\s*\d/);
      if (profile.healthcare) assert.equal(await s.page.locator('[data-flag="hipaaConfirmed"]').innerText(), healthcareSoftware);
      assert.equal(await s.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, profile.slug);
      assert.deepEqual([...s.jsErrors, ...s.missing, ...s.outside], []);
      await s.close();
    }
  }
});

await scenario('Book a call in the header on every page size (November 23, 2026); Client Portal stays reachable', async () => {
  for (const width of [320, 390, 768, 1280, 1440]) {
    const s = await open({ path: '/faq', width, height: 844 });
    const book = await s.page.$eval('.site-header .btn-book', (a) => { const r = a.getBoundingClientRect(); return { href: a.getAttribute('href'), shown: getComputedStyle(a).display !== 'none' && r.width > 0, inView: r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth }; });
    assert.deepEqual(book, { href: '/contact', shown: true, inView: true }, `${width}px`);
    const portal = await s.page.$eval('.site-header .btn-portal', (a) => getComputedStyle(a).display !== 'none');
    if (width >= 380) assert.equal(portal, true, `${width}px: Client Portal in the header`);
    else assert.equal(await s.page.$eval('.site-nav .nav-cta a', (a) => a.getAttribute('href')), 'https://www.ournetworkportal.com', `${width}px: Client Portal under More`);
    assert.equal(await s.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `${width}px: no sideways scroll`);
    if (width >= 1000) {
      await s.page.evaluate(() => window.scrollTo({ top: 1500, behavior: 'instant' }));
      await s.page.waitForTimeout(150);
      assert.equal(await s.page.$eval('.site-header .btn-book', (a) => { const r = a.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), true, `${width}px: Book a call stays on screen after scrolling`);
    }
    await s.close();
  }
  /* the expo page (November 23, 2026): its logo-only header gains the same Book a call button, and nothing else */
  for (const width of [320, 390, 800, 1280]) {
    const s = await open({ path: '/expo-vendors', width, height: 844 });
    const book = await s.page.$eval('.site-header .btn-book', (a) => { const r = a.getBoundingClientRect(); return { href: a.getAttribute('href'), text: a.textContent.trim(), shown: getComputedStyle(a).display !== 'none' && r.width > 0, inView: r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && r.left >= 0 }; });
    assert.deepEqual(book, { href: '/contact', text: 'Book a call', shown: true, inView: true }, `/expo-vendors at ${width}px`);
    assert.equal(await s.page.locator('.site-header nav, .site-header .menu-btn, .site-header .btn-portal, .tabbar').count(), 0, `/expo-vendors at ${width}px: no menu and no portal button`);
    const brand = await s.page.$eval('.site-header .brand', (a) => a.getBoundingClientRect());
    const btn = await s.page.$eval('.site-header .btn-book', (a) => a.getBoundingClientRect());
    assert.ok(btn.left >= brand.right, `/expo-vendors at ${width}px: the button sits beside the logo, not over it`);
    assert.equal(await s.page.locator('form[name="expo-vendor"]').count(), 1, 'the expo form is still there (never submitted here)');
    assert.equal(await s.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `/expo-vendors at ${width}px: no sideways scroll`);
    assert.deepEqual(s.outside, [], 'no requests to other sites');
    assert.deepEqual(s.jsErrors, []);
    assert.deepEqual(s.missing, []);
    await s.close();
  }
  const nojs = await open({ path: '/faq', width: 390, height: 844, js: false });
  assert.equal(await nojs.page.$eval('.site-header .btn-book', (a) => getComputedStyle(a).display !== 'none' && a.getBoundingClientRect().top >= 0), true, 'without JavaScript: Book a call in the header on a phone');
  await nojs.close();
});

await scenario('healthcare pages show the confirmed portal software statement and honor the off switch', async () => {
  const selector = '[data-flag="hipaaConfirmed"]';
  const enabled = await open({ path: '/industries/dental' });
  assert.equal(await enabled.page.locator(selector).isVisible(), true);
  assert.equal(await enabled.page.locator(selector).innerText(), healthcareSoftware);
  await enabled.close();
  const disabled = await open({
    path: '/industries/dental',
    stub: { '/assets/site-config.js': { type: 'text/javascript', body: 'window.OWC_CONFIG = {hipaaConfirmed: false};' } }
  });
  assert.equal(await disabled.page.locator(selector).isHidden(), true);
  assert.doesNotMatch(await disabled.page.locator('body').innerText(), /HIPAA/i);
  assert.deepEqual(disabled.jsErrors, []);
  await disabled.close();
});

const LOCKED = existsSync(new URL('../tools/portal-shots.lock.json', import.meta.url));

await scenario('the homepage presents all three services and the real portal gallery on desktop and phone', async () => {
  // phone sizes include real browser heights once the address and tool bars are counted
  for (const [width, height, motion] of [[320, 640, 'reduce'], [360, 740, 'reduce'], [375, 635, 'reduce'], [390, 844, 'no-preference'], [414, 715, 'no-preference'], [430, 740, 'reduce'], [540, 720, 'reduce'], [768, 1024, 'reduce'], [1024, 768, 'reduce'], [1280, 800, 'no-preference'], [1440, 900, 'no-preference']]) {
    const s = await open({ path: '/', width, height, motion });
    const main = s.page.locator('main');
    assert.equal((await main.locator('h1').textContent()).trim(), 'Your local public relations team.');
    // the community line and the referral partnership line, both in the hero on first load
    assert.equal(await main.locator('.hero-copy p').first().innerText(), 'We keep you relevant in your community, in person and on video.');
    const referral = main.locator('.hero-referral');
    assert.equal(await referral.innerText(), 'Local referral partnerships created, tracked and maintained for you.');
    const services = main.locator('.orb-service-link');
    const names = ['Local referral partnerships', 'Meet the Owner interview', 'Social media videos'];
    assert.deepEqual(await services.allTextContents(), names);
    assert.doesNotMatch(await main.innerText(), /\$\s*\d/);
    // The dotted half orb: finished at once with reduced motion, otherwise it builds on its own, then rests on a
    // still frame within five seconds (WCAG 2.2.2); a click on the orb plays the build again.
    const figure = main.locator('.service-orb');
    const snapshot = () => main.locator('.orb-canvas').evaluate((canvas) => canvas.toDataURL());
    if (motion === 'reduce') {
      assert.equal(await figure.getAttribute('data-network'), 'built', 'reduced motion: the completed network at once');
      const still = await snapshot();
      await s.page.waitForTimeout(400);
      assert.equal(await snapshot(), still, 'reduced motion: nothing moves');
    } else {
      await s.page.waitForFunction(() => document.querySelector('.service-orb').dataset.network);
      assert.equal(await figure.getAttribute('data-network'), 'building', 'the network builds in front of the visitor');
      await s.page.waitForFunction(() => document.querySelector('.service-orb').dataset.network === 'built', null, { timeout: 9000 });
      assert.ok(await main.locator('.orb-canvas').evaluate((canvas) => canvas.orbLayout().rest) < 5, 'all motion ends within five seconds');
      await s.page.waitForTimeout(1000);
      const still = await snapshot();
      await s.page.waitForTimeout(400);
      assert.equal(await snapshot(), still, 'after the build nothing moves');
      if (width >= 1000) {
        await main.locator('.orb-network').click();
        assert.equal(await figure.getAttribute('data-network'), 'building', 'a click on the orb plays the build again');
        await s.page.waitForFunction(() => document.querySelector('.service-orb').dataset.network === 'built', null, { timeout: 9000 });
        await s.page.waitForTimeout(1000);
      }
    }
    const graph = await main.locator('.orb-network').boundingBox();
    const drawn = await main.locator('.orb-canvas').evaluate((canvas) => {
      const L = canvas.orbLayout(), box = canvas.getBoundingClientRect(), k = canvas.width / box.width, ctx = canvas.getContext('2d');
      const ink = (x, y, r) => {
        const d = ctx.getImageData(Math.round((x - r) * k), Math.round((y - r) * k), Math.max(1, Math.round(2 * r * k)), Math.max(1, Math.round(2 * r * k))).data;
        let a = 0; for (let i = 3; i < d.length; i += 4) a = Math.max(a, d[i]); return a;
      };
      const pills = [L.hub.pill, ...L.hosts.map((h) => h.pill)];
      const marks = [[L.hub.x, L.hub.y, 11], ...L.hosts.map((h) => [h.x, h.y, 7])].map(([x, y, r]) => [x - r, y - r, x + r, y + r]);
      const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
      return {
        hub: L.hub.label, hosts: L.hosts.map((h) => h.label),
        clear: pills.every((a, i) => pills.every((b, j) => i === j || !hit(a, b)) && marks.every((m) => !hit(a, m))),
        inside: pills.every((b) => b[0] >= 0 && b[2] <= box.width && b[1] >= 0 && b[3] <= L.base),
        inked: [ink(L.hub.x, L.hub.y, 3), ...L.hosts.map((h) => ink(h.x, h.y, 3))],
        branches: L.anchors.map((a) => ({ x: a.x + box.left, y: a.y + box.top, ink: ink(a.x, a.y - 3, 3) })),
        hubBelowCopy: L.hub.y + box.top, R: L.R, fs: L.fs, cx: L.cx, outer: [L.anchors[0], L.anchors[L.anchors.length - 1]].map((a) => Math.abs(a.x - L.cx))
      };
    });
    assert.equal(drawn.hub, 'Your business');
    assert.deepEqual(drawn.hosts, ['Cafés', 'Clinics', 'Boutiques', 'Gyms', 'Salons', 'Bakeries'], 'the canvas names the hosts from the page');
    assert.ok(drawn.clear, 'no name covers another name or a dot');
    assert.ok(drawn.inside, 'every name sits inside the orb area');
    assert.ok(drawn.inked.every((a) => a === 255), 'your business and every host are drawn');
    assert.equal(drawn.branches.length, names.length);
    // on entry, all three services are in view (above the phone tab bar)
    const tabbar = await s.page.locator('.tabbar').boundingBox();
    const fold = tabbar && tabbar.y > 0 && tabbar.y < height ? tabbar.y : height;
    for (const link of await services.all()) assert.ok((await link.boundingBox()).y + (await link.boundingBox()).height <= fold, `${width}x${height}: services visible on entry`);
    const line = await referral.boundingBox();
    assert.ok(line.y >= 0 && line.y + line.height <= fold, `${width}x${height}: the referral partnership line is visible on entry`);
    assert.ok(drawn.R <= 150, 'a small orb, even on a wide screen');
    assert.ok(drawn.outer.every((d) => d > drawn.R + 8), 'the branches to the outer photos reach past both edges of the orb');
    assert.ok(drawn.fs >= 12, 'the host names keep a readable size');
    // keyboard and screen reader order: the copy, the network and its photos, then the booking button
    assert.equal(await main.locator('.hero-orb .wrap').evaluate((wrap) => [...wrap.children].map((el) => el.className).join(' > ')), 'hero-copy > service-orb > actions');
    assert.ok(drawn.branches.every((b) => b.ink > 0), 'the network carries on to every photo');
    assert.ok(drawn.hubBelowCopy > graph.y && drawn.hubBelowCopy < graph.y + graph.height, 'your business is inside the orb');
    const thumbnails = main.locator('.orb-thumb');
    const dialog = main.getByRole('dialog');
    for (let i = 0; i < names.length; i++) {
      const thumb = thumbnails.nth(i);
      await thumb.locator('img').evaluate(img => img.decode());
      const tile = await thumb.boundingBox();
      assert.ok(tile.y >= graph.y + graph.height, 'services are outside the host network');
      assert.ok(tile.width >= 44 && tile.height >= 44, 'each photo is an easy target to enlarge');
      assert.ok(await thumb.locator('picture').evaluate((p) => parseFloat(getComputedStyle(p, '::after').width) >= 24), 'each photo shows an enlarge badge');
      const photo = await thumb.locator('picture').boundingBox();
      assert.ok(Math.abs(drawn.branches[i].x - (photo.x + photo.width / 2)) < 1.5);
      assert.ok(Math.abs(drawn.branches[i].y - photo.y) < 1.5, 'each branch meets its photo');
      assert.equal(await services.nth(i).evaluate(link => getComputedStyle(link).textDecorationLine), 'none');
      // the first photo opens from the keyboard, the others with a click or tap
      if (i === 0) { await thumb.focus(); await s.page.keyboard.press('Enter'); } else await thumb.click();
      assert.equal(await dialog.getByRole('heading').innerText(), names[i]);
      if (motion === 'reduce') assert.equal(await dialog.evaluate((d) => d.getAnimations({ subtree: true }).length), 0, 'reduced motion: the preview opens without animating');
      assert.equal(await dialog.getByRole('link').getAttribute('href'), await services.nth(i).evaluate(link => link.href));
      assert.equal(await dialog.locator('img').evaluate(async img => { await img.decode(); return img.naturalWidth > 600; }), true);
      if (i === 2) assert.deepEqual(await dialog.locator('img').evaluate((img) => [img.naturalWidth, img.naturalHeight]), [720, 686], 'the shoot opens in its full framing');
      const large = await dialog.locator('img').boundingBox();
      assert.ok(large.height > tile.height * 2);
      if (i === 1) await s.page.keyboard.press('Escape');
      else await dialog.getByRole('button', { name: 'Close' }).click();
      assert.equal(await dialog.isVisible(), false);
      assert.equal(await thumb.evaluate(link => link === document.activeElement), true);
    }
    assert.equal(await main.getByRole('link', { name: 'Find your industry' }).getAttribute('href'), '/industries');
    const gallery = main.locator('#dashboard');
    const networkShot = gallery.getByRole('link', { name: 'Open full-size owner Network screen' });
    assert.equal(await networkShot.isVisible(), true);
    const routeShot = gallery.getByRole('link', { name: 'Open full-size owner Routes screen' });
    assert.equal(await routeShot.isVisible(), false);
    await gallery.locator('summary').click();
    assert.equal(await routeShot.isVisible(), true);
    if (LOCKED) {
      const images = await gallery.locator('a.managed-photo img').all();
      assert.equal(images.length, 3);
      for (const image of images) {
        await image.scrollIntoViewIfNeeded();
        await image.evaluate((img) => img.decode());
      }
    }
    assert.equal(await s.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${width}px`);
    if (width >= 760 && width < 1000) await s.page.getByRole('button', { name: 'Menu' }).click();
    await s.page.getByRole('link', { name: 'Services', exact: true }).click();
    assert.equal(new URL(s.page.url()).pathname, '/services');
    assert.equal(new URL(s.page.url()).hash, '');
    assert.equal(await s.page.evaluate(() => scrollY), 0);
    await s.page.reload();
    assert.equal(await s.page.locator('.tabbar [aria-current="page"]').getAttribute('href'), '/services');
    assert.equal(await main.locator('h1').innerText(), 'Our services');
    for (const photo of await main.locator('.service-photo img').all()) {
      await photo.scrollIntoViewIfNeeded();
      await photo.evaluate((img) => img.decode());
    }
    await s.page.locator('.site-header .btn-book').click();
    assert.equal(new URL(s.page.url()).pathname, '/contact');
    assert.equal(await s.page.locator('input[name="dinner"]:checked').count(), 0);
    assert.deepEqual([...s.jsErrors, ...s.missing, ...s.outside], []);
    await s.close();
  }
});

await scenario('on the narrowest phones the orb keeps its size and every name clear (280px to 309px)', async () => {
  // A smaller orb would only crowd names that keep their size, so the orb never drops below 78px.
  for (const [width, height] of [[280, 653], [290, 640], [300, 640], [309, 700]]) {
    const s = await open({ path: '/', width, height, motion: 'reduce' });
    const r = await s.page.locator('.orb-canvas').evaluate((canvas) => {
      const L = canvas.orbLayout(), W = canvas.getBoundingClientRect().width;
      const pills = [L.hub.pill, ...L.hosts.map((h) => h.pill)];
      const marks = L.hosts.map((h) => [h.x - 7, h.y - 7, h.x + 7, h.y + 7]);
      const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
      return { R: L.R, fs: L.fs, clear: pills.every((a, i) => pills.every((b, j) => i === j || !hit(a, b)) && marks.every((m) => !hit(a, m))),
        inside: pills.every((b) => b[0] >= 0 && b[2] <= W && b[1] >= 0 && b[3] <= L.base),
        past: [L.anchors[0], L.anchors[2]].every((a) => Math.abs(a.x - L.cx) > L.R + 8) };
    });
    assert.ok(r.R >= 78 && r.fs >= 12, `${width}px: the orb and its names keep their size`);
    assert.ok(r.clear && r.inside, `${width}px: no name covers another name or a marker, and none is cut off`);
    assert.ok(r.past, `${width}px: the outer photo branches still reach past the orb`);
    assert.equal(await s.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${width}px: no sideways scroll`);
    await s.close();
  }
});

await scenario('no text is underlined; links in sentences stand out by colour and weight; keyboard focus is always visible', async () => {
  const PAGES_TO_CHECK = ['/', '/services', '/field-team', '/referral-network', '/faq', '/about', '/contact', '/portals', '/thanks', '/industries/dental', '/privacy'];
  for (const [width, height] of [[1280, 800], [390, 844]]) {
    for (const path of PAGES_TO_CHECK) {
      const s = await open({ path, width, height });
      const found = await s.page.evaluate(() => {
        const underlined = [...document.querySelectorAll('body *')].filter((el) => /underline/.test(getComputedStyle(el).textDecorationLine)).map((el) => el.outerHTML.slice(0, 80));
        const plain = [...document.querySelectorAll('main a[href]')].filter((a) => {
          const p = a.parentElement, own = [...p.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 2);
          if (!own || !/inline/.test(getComputedStyle(a).display) || !/^(P|DD|FIGCAPTION|TD)$/.test(p.tagName)) return false;
          const c = getComputedStyle(a), pc = getComputedStyle(p);
          return c.color === pc.color || parseInt(c.fontWeight) < 600;
        }).map((a) => a.textContent.trim());
        return { underlined, plain };
      });
      assert.deepEqual(found.underlined, [], `${path} at ${width}px: underlined text`);
      assert.deepEqual(found.plain, [], `${path} at ${width}px: links in sentences that look like plain text`);
      await s.close();
    }
  }
  for (const [width, height] of [[1280, 800], [390, 844]]) {
    const s = await open({ path: '/', width, height });
    const unseen = [];
    for (let i = 0; i < 30; i++) {
      await s.page.keyboard.press('Tab');
      const state = await s.page.evaluate(() => {
        const el = document.activeElement; if (!el || el === document.body) return null;
        const c = getComputedStyle(el), within = el.closest('.pg-step-next');
        const ring = (c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0) || c.boxShadow !== 'none' || (within && getComputedStyle(within).outlineStyle !== 'none');
        return { ring, name: (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 40) };
      });
      if (state && !state.ring) unseen.push(state.name);
    }
    assert.deepEqual(unseen, [], `${width}px: every focused control shows a focus ring`);
    await s.close();
  }
});

await scenario('without JavaScript the homepage lists the hosts and the photos open full size', async () => {
  const s = await open({ path: '/', width: 390, height: 844, js: false });
  const main = s.page.locator('main');
  assert.equal(await main.locator('.orb-canvas').isVisible(), false);
  assert.equal(await main.locator('.orb-hub-label').innerText(), 'Your business');
  assert.deepEqual(await main.locator('.orb-hosts li').allInnerTexts(), ['Cafés', 'Clinics', 'Boutiques', 'Gyms', 'Salons', 'Bakeries']);
  assert.deepEqual(await main.locator('.orb-thumb').evaluateAll((links) => links.map((link) => new URL(link.href).pathname)),
    ['/assets/img/med-spa-referral-1312.jpg', '/assets/img/owner-interview-room-960.jpg', '/assets/img/dental-social-shoot-720.jpg']);
  assert.equal(await s.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual([...s.missing, ...s.outside], []);
  await s.close();
});

await scenario('fresh navigation starts at the top and Back restores the previous reading position', async () => {
  for (const width of [390, 1280]) {
    const s = await open({ path: '/', width });
    await s.page.locator('#services').evaluate((link) => link.scrollIntoView({ block: 'start' }));
    const before = await s.page.evaluate(() => scrollY);
    assert.ok(before > 100);
    await s.page.locator('#services').click();
    await s.page.waitForURL('**/services');
    assert.equal(await s.page.evaluate(() => scrollY), 0);
    await s.page.goBack();
    await s.page.waitForFunction((y) => Math.abs(scrollY - y) < 5, before);
    await s.page.goForward();
    assert.equal(new URL(s.page.url()).pathname, '/services');
    assert.equal(await s.page.evaluate(() => scrollY), 0);
    await s.close();
  }
});

await scenario('old service and video bookmarks open the right page with their query intact', async () => {
  for (const [old, current] of [['/#how', '/services'], ['/#services', '/services'], ['/social-media#owner-interview', '/owner-interview'], ['/social-media#short-videos', '/monthly-videos']]) {
    const s = await open({ path: old.replace('#', '?utm_source=bookmark#') });
    await s.page.waitForURL('**' + current + '?utm_source=bookmark');
    assert.equal(await s.page.evaluate(() => scrollY), 0);
    await s.close();
  }
});

await scenario('the video offer opens the correct booking form and carries its topic through submission', async () => {
  const s = await open({ width: 390 });
  await s.page.goto(BASE + '/');
  await s.page.getByRole('link', { name: 'Meet the Owner interview', exact: true }).click();
  assert.equal(new URL(s.page.url()).pathname, '/owner-interview');
  assert.equal(new URL(s.page.url()).hash, '');
  const main = s.page.locator('main');
  const copy = await main.innerText();
  assert.match(copy, /relaxed YouTube interview/);
  assert.doesNotMatch(copy, /\$\s*\d/);
  await main.locator('.pr-hero-media img').evaluate((img) => img.decode());
  assert.equal(await s.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await main.getByRole('link', { name: 'Plan your interview' }).first().click();
  assert.equal(await s.page.locator('input[name="dinner"]:checked').inputValue(), 'YouTube owner interview');
  assert.equal(new URL(s.page.url()).searchParams.get('about'), 'owner-interview');
  assert.match(await s.page.inputValue('#call-message'), /YouTube interview/);
  for (const [id, value] of Object.entries(VALID).filter(([id]) => id !== '#call-message')) {
    await s.page.fill(id, value);
  }
  await s.page.selectOption('#call-time', 'Any time');
  await Promise.all([s.page.waitForURL('**/thanks'), s.page.locator('#dinner-call button[type="submit"]').click()]);
  assert.equal(s.posts.length, 1);
  const booking = new URLSearchParams(s.posts[0].body);
  assert.equal(booking.get('dinner'), 'YouTube owner interview');
  assert.match(booking.get('message'), /YouTube interview/);
  assert.deepEqual([...s.jsErrors, ...s.missing], []);
  await s.close();
});

await scenario('the monthly package keeps its own booking topic', async () => {
  const s = await open({ path: '/#services', width: 390 });
  await s.page.waitForURL('**/services');
  await s.page.locator('main').getByRole('link', { name: 'Monthly social media videos', exact: true }).click();
  assert.equal(new URL(s.page.url()).pathname, '/monthly-videos');
  const copy = await s.page.locator('main').innerText();
  assert.match(copy, /15 short videos/);
  assert.match(copy, /2 to 3 hours/);
  assert.match(copy, /every other day/i);
  assert.match(copy, /TikTok and YouTube Shorts/);
  await s.page.getByRole('link', { name: 'Plan your 15-video shoot' }).click();
  assert.equal(await s.page.locator('input[name="dinner"]:checked').inputValue(), 'Social media videos');
  assert.match(await s.page.inputValue('#call-message'), /15-video package/);
  await s.page.getByRole('radio', { name: 'Meet the Owner interview' }).check();
  assert.equal(await s.page.inputValue('#call-message'), '');
  await s.page.fill('#call-message', 'I have an idea for a video.');
  await s.page.getByRole('radio', { name: 'A mix of services' }).check();
  assert.equal(await s.page.inputValue('#call-message'), 'I have an idea for a video.');
  assert.deepEqual([...s.jsErrors, ...s.missing], []);
  await s.close();
});

await scenario('historic pricing links reach contact and old directory bookmarks open the full pages', async () => {
  for (const path of ['/pricing', '/pricing.html', '/social-media.html']) {
    const response = await fetch(BASE + path, { redirect: 'manual' });
    assert.equal(response.status, 301, path);
    const target = new URL(response.headers.get('location'), BASE);
    assert.equal(target.pathname, path === '/social-media.html' ? '/social-media' : '/contact');
  }
  const s = await open({ path: '/?utm_source=old#pricing' });
  await s.page.waitForURL('**/contact?utm_source=old');
  await s.page.goto(BASE + '/#industries');
  await s.page.waitForURL('**/industries');
  assert.equal(await s.page.locator('main .ind-card').count(), industries.length);
  assert.equal(await s.page.locator('a[href="/pricing"],a[href="/#pricing"]').count(), 0);
  await s.close();
});

await scenario('the portal tour displays the front desk, form and verified owner and runner screens', async () => {
  for (const width of [390, 1280]) {
    const s = await open({ path: '/portals', width, height: 900 });
    const srcs = await s.page.$$eval('main img', (l) => l.map((i) => i.getAttribute('src')));
    assert.ok(srcs.every((u) => !/portal2-|portal3-(phone-owner-overview|runner-week|phone-runner-route)/.test(u)), `${width}px: no old dashboard screens`);
    for (const n of ['portal3-desk-inbox', 'portal3-phone-desk-status', 'portal3-phone-form']) assert.ok(srcs.some((u) => u.includes(n)), `${width}px: ${n}`);
    for (const i of await s.page.locator('main img').all()) {
      if (!(await i.isVisible())) continue;
      await i.scrollIntoViewIfNeeded();
      await s.page.waitForFunction((el) => el.complete && el.naturalWidth > 0, await i.elementHandle());
    }
    if (!LOCKED) assert.equal(await s.page.locator('#owner img, #runner img').count(), 0, 'the owner and runner slots stay empty');
    else assert.ok(await s.page.locator('#owner img[src*="/managed-owner-"]').count() >= 2 && await s.page.locator('#runner img[src*="/managed-runner-"]').count() >= 1, 'the verified screenshots');
    assert.equal(await s.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `${width}px: no sideways scroll`);
    assert.deepEqual(s.outside, [], 'no requests to other sites');
    assert.deepEqual(s.jsErrors, []);
    assert.deepEqual(s.missing, []);
    await s.close();
  }
});

await scenario('phones: the bottom tab bar, and More opens the whole menu above it; Escape closes it and focus comes back', async () => {
  const s = await open({ path: '/faq', width: 390, height: 844 });
  const bar = await s.page.$eval('.tabbar', (b) => ({ pos: getComputedStyle(b).position, bottom: Math.round(window.innerHeight - b.getBoundingClientRect().bottom), tabs: [...b.querySelectorAll('.tab')].map((t) => t.textContent.trim()) }));
  assert.equal(bar.pos, 'fixed');
  assert.ok(bar.bottom >= 0 && bar.bottom <= 20, `sits at the bottom (${bar.bottom}px up)`);
  assert.deepEqual(bar.tabs, ['Home', 'Services', 'Industries', 'Portal tour', 'More']);
  assert.equal(await s.page.$eval('.menu-btn', (b) => getComputedStyle(b).display), 'none', 'the header Menu button gives way to the bar');
  await s.page.click('.tab-more');
  assert.equal(await s.page.$eval('.tab-more', (b) => b.getAttribute('aria-expanded')), 'true');
  const sheet = await s.page.$eval('#site-nav', (n) => ({ shown: getComputedStyle(n).display !== 'none', bottom: n.getBoundingClientRect().bottom, barTop: document.querySelector('.tabbar').getBoundingClientRect().top, items: [...n.querySelectorAll('a')].filter((a) => a.offsetParent).map((a) => a.textContent.trim()) }));
  assert.ok(sheet.shown, 'the menu shows');
  assert.ok(sheet.bottom <= sheet.barTop, 'above the bar, not under it');
  assert.deepEqual(sheet.items, ['Home', 'Services', 'Industries', 'Portal tour', 'FAQ', 'About']);
  assert.equal(await s.page.$eval('#site-nav a[aria-current="page"]', (a) => a.getAttribute('href')), '/faq');
  await s.page.keyboard.press('Escape');
  assert.equal(await s.page.evaluate(() => document.documentElement.classList.contains('menu-open')), false);
  assert.equal(await s.page.evaluate(() => document.activeElement.classList.contains('tab-more')), true, 'focus back on More');
  await s.page.click('.tab-more');
  await s.page.click('h1');
  assert.equal(await s.page.evaluate(() => document.documentElement.classList.contains('menu-open')), false, 'a tap outside closes it');
  assert.deepEqual(s.jsErrors, []);
  await s.close();
});

await scenario('the field team stays reachable in the menu, on phones and via previous printed links', async () => {
  for (const width of [390, 800, 1000, 1280]) {
    const s = await open({ path: '/field-team', width, height: 844 });
    if (width < 760) await s.page.click('.tab-more');
    else if (width < 1000) await s.page.click('.menu-btn');
    const items = await s.page.$$eval('#site-nav li:not(.nav-cta) a', (l) => l.map((a) => a.textContent.trim()));
    assert.deepEqual(items.slice(0, 4), ['Home', 'Services', 'Industries', 'Portal tour']);
    assert.equal(await s.page.$eval('#site-nav a[aria-current="true"]', (a) => a.getAttribute('href')), '/services');
    if (width >= 1000) {
      const tops = await s.page.$$eval('#site-nav li', (l) => l.filter((li) => li.offsetParent).map((li) => li.getBoundingClientRect().top));
      assert.equal(new Set(tops.map(Math.round)).size, 1, `${width}px: the menu fits on one line`);
    }
    assert.equal((await s.page.textContent('h1')).replace(/\s+/g, ' ').trim(), 'Local referral partnerships.', 'the headline');
    assert.doesNotMatch(await s.page.evaluate(() => document.body.innerText), /courtesy|Growth team|data-ptour/i);
    assert.equal(await s.page.locator('main img[src*="portal"]').count(), 0, 'no portal screens on this page');
    assert.ok(await s.page.$eval('.gt-art img', (i) => i.complete && i.naturalWidth > 0), 'the illustration loads');
    assert.equal(await s.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `${width}px: no sideways scroll`);
    assert.deepEqual(s.jsErrors, []);
    assert.deepEqual(s.missing, []);
    await s.close();
  }
  for (const old of ['/field-team.html', '/boots-on-the-ground', '/boots-on-the-ground.html', '/growth-team', '/growth-team.html']) {
    const r = await fetch(`${BASE}${old}`, { redirect: 'manual' });
    assert.equal(r.status, 301, old);
    assert.equal(new URL(r.headers.get('location'), BASE).pathname, '/field-team', `${old} goes straight to /field-team`);
  }
});

await browser.close();
const passed = results.filter((r) => r.ok).length;
const failed = results.length - passed;
console.log(`# e2e ${results.length} scenarios, ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
