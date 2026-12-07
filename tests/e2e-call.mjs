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

async function open({ width = 1280, height = 900, path = '/contact', js = true, motion = 'reduce', stub = {}, scale = 1 } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, javaScriptEnabled: js, reducedMotion: motion });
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
    ['patient-network', "I'd like to request a call."], ['online-search-network', "I'm asking about Google Ads in my own account."],
    ['pricing', "I'd like to request a call."], ['sample-contract', "I'm asking about the host agreement."],
    ['patient-dinners', "I'd like to request a call."], ['flyer-drops', "I'm asking about referral routes."], ['google-ads', "I'm asking about Google Ads in my own account."],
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
      if (profile.healthcare) assert.equal(await s.page.locator('.hipaa-line[data-flag="hipaaConfirmed"]').innerText(), healthcareSoftware);
      assert.equal(await s.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, profile.slug);
      assert.deepEqual([...s.jsErrors, ...s.missing, ...s.outside], []);
      await s.close();
    }
  }
});

await scenario('the header (December 6, 2026): Client Portal with the HIPAA compliant badge right beside it on every page size, and no Request a call', async () => {
  const head = (page) => page.evaluate(() => {
    const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, mid: r.top + r.height / 2, shown: getComputedStyle(el).display !== 'none' && r.width > 0 && !el.hidden }; };
    const portal = document.querySelector('.site-header .btn-portal');
    const badge = document.querySelector('.site-header .head-hipaa');
    return { portal: box(portal), href: portal && portal.getAttribute('href'), name: portal && portal.textContent.replace(/\s+/g, ' ').trim(), badge: box(badge), badgeText: badge && badge.innerText.replace(/\s+/g, ' ').trim(), calls: document.querySelectorAll('.site-header a[href="/contact"], .site-header .btn-book').length, vw: innerWidth, vh: innerHeight };
  });
  for (const width of [320, 360, 390, 768, 1024, 1280, 1440]) {
    const s = await open({ path: '/faq', width, height: 844 });
    const h = await head(s.page);
    assert.equal(h.calls, 0, `${width}px: no call button in the header`);
    assert.equal(h.href, 'https://www.ournetworkportal.com', `${width}px`);
    assert.equal(h.name, 'Client Portal', `${width}px: the whole name for screen readers`);
    assert.equal(h.badgeText, 'HIPAA compliant', `${width}px`);
    for (const k of ['portal', 'badge']) {
      const b = h[k];
      assert.ok(b.shown && b.top >= 0 && b.bottom <= h.vh && b.left >= 0 && b.right <= h.vw, `${width}px: ${k} on screen`);
    }
    const gap = h.badge.left - h.portal.right;
    assert.ok(gap >= 0 && gap <= 18 && Math.abs(h.badge.mid - h.portal.mid) <= 4, `${width}px: the badge sits right beside Client Portal (gap ${gap})`);
    assert.equal(await s.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `${width}px: no sideways scroll`);
    if (width >= 1000) {
      await s.page.evaluate(() => window.scrollTo({ top: 1500, behavior: 'instant' }));
      await s.page.waitForTimeout(150);
      const after = await head(s.page);
      assert.ok(after.portal.top >= 0 && after.badge.top >= 0, `${width}px: both stay on screen after scrolling`);
    }
    assert.deepEqual(s.jsErrors, []);
    await s.close();
  }
  /* the expo page: its logo-only header again */
  for (const width of [320, 1280]) {
    const s = await open({ path: '/expo-vendors', width, height: 844 });
    assert.equal(await s.page.locator('.site-header a').count(), 1, `/expo-vendors at ${width}px: the logo only`);
    assert.equal(await s.page.locator('form[name="expo-vendor"]').count(), 1, 'the expo form is still there (never submitted here)');
    assert.equal(await s.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `/expo-vendors at ${width}px: no sideways scroll`);
    assert.deepEqual([...s.jsErrors, ...s.missing, ...s.outside], []);
    await s.close();
  }
  const nojs = await open({ path: '/faq', width: 390, height: 844, js: false });
  assert.equal(await nojs.page.$eval('.site-header .btn-portal', (a) => getComputedStyle(a).display !== 'none' && a.getBoundingClientRect().top >= 0), true, 'without JavaScript: Client Portal in the header on a phone');
  await nojs.close();
});

await scenario('healthcare pages show the confirmed portal software statement and honor the off switch', async () => {
  const selector = '.hipaa-line[data-flag="hipaaConfirmed"]';
  const enabled = await open({ path: '/industries/dental' });
  assert.equal(await enabled.page.locator(selector).isVisible(), true);
  assert.equal(await enabled.page.locator(selector).innerText(), healthcareSoftware);
  assert.equal(await enabled.page.locator('.head-hipaa').innerText(), 'HIPAA compliant');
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

// The hero map (December 5, 2026): every pin, label and line inside the map, and nothing covering anything else.
async function mapLayout(page) {
  return page.evaluate(() => {
    const R = (el) => el.getBoundingClientRect();
    const shown = (el) => getComputedStyle(el).display !== 'none' && R(el).width > 0;
    const mb = R(document.querySelector('.hood-map'));
    const items = [];
    document.querySelectorAll('.hood-host').forEach((el) => {
      items.push({ id: el.dataset.host + ' pin', g: el.dataset.host, b: R(el.querySelector('.hood-host-mark')) });
      const name = el.querySelector('.hood-host-name');
      if (shown(name)) items.push({ id: el.dataset.host + ' label', g: el.dataset.host, b: R(name) });
    });
    items.push({ id: 'your business pin', g: 'you', b: R(document.querySelector('.hood-you-mark')) });
    for (const sel of ['.hood-ring', '.hood-link']) items.push({ id: sel, g: sel, b: R(document.querySelector(sel)) });
    document.querySelectorAll('.m-label text, .m-north').forEach((el) => items.push({ id: 'map text ' + el.textContent, g: 'svg' + el.textContent, b: R(el) }));
    const outside = items.filter(({ b }) => b.left < mb.left || b.right > mb.right || b.top < mb.top || b.bottom > mb.bottom).map((x) => x.id);
    const overlaps = [];
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      const A = items[i], C = items[j], a = A.b, c = C.b;
      if (A.g !== C.g && a.left < c.right && a.right > c.left && a.top < c.bottom && a.bottom > c.top) overlaps.push(A.id + ' / ' + C.id);
    }
    const names = [...document.querySelectorAll('.hood-host-name')].filter(shown);
    const list = document.querySelector('.hood-list');
    return {
      outside, overlaps, mapWidth: mb.width, names: names.length,
      nameFont: names.length ? Math.min(...names.map((el) => parseFloat(getComputedStyle(el).fontSize))) : 0,
      // pins never carry a number (December 6, 2026): '-' for each pin, which shows a dot at every width
      numbers: [...document.querySelectorAll('.hood-host-n')].map((el) => {
        const r = document.createRange(); r.selectNodeContents(el);
        return parseFloat(getComputedStyle(el).fontSize) >= 9 && r.getBoundingClientRect().width > 0 ? el.textContent : '-';
      }).join(','),
      dots: [...document.querySelectorAll('.hood-host-n')].every((el) => { const d = getComputedStyle(el, '::before'); return d.content !== 'none' && parseFloat(d.width) >= 6; }),
      listShown: R(list).height > 20, listFont: parseFloat(getComputedStyle(list).fontSize),
      // the list rows as read: no name runs into another, and nothing in the hero runs past the screen
      listOverlaps: (() => {
        const boxes = [...list.querySelectorAll('li')].map((li) => { const r = document.createRange(); r.selectNodeContents(li); return { t: li.textContent, b: r.getBoundingClientRect() }; });
        const hits = [];
        for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i].b, c = boxes[j].b; if (a.width && c.width && a.left < c.right && a.right > c.left && a.top < c.bottom && a.bottom > c.top) hits.push(boxes[i].t + ' / ' + boxes[j].t); }
        return hits;
      })(),
      heroOverflow: [...document.querySelectorAll('#home-hero *')].filter((el) => { if (el.closest('svg')) return false; const r = R(el); return r.width > 1 && (r.right > innerWidth + 0.5 || r.left < -0.5); }).map((el) => el.className || el.tagName),
    };
  });
}
const NO_NUMBERS = Array(20).fill('-').join(',');

await scenario('the homepage hero: the mini billboards headline, the pay-nothing line under it, the referral line, the stands we design and an example area map with 20 named hosts within 10 miles (December 7, 2026)', async () => {
  // phone sizes include real browser heights once the address and tool bars are counted
  for (const [width, height] of [[320, 640], [360, 740], [375, 635], [390, 844], [414, 715], [540, 720], [768, 1024], [1024, 768], [1280, 800], [1440, 900], [1920, 1080]]) {
    const s = await open({ path: '/', width, height });
    const main = s.page.locator('main');
    assert.equal((await main.locator('h1').textContent()).trim(), 'Your mini billboards inside 20 local businesses. We manage the relationships for you.');
    assert.equal(await main.locator('h1 em').innerText(), 'inside 20 local businesses.', 'the gold phrase');
    assert.deepEqual(await main.locator('.hero-copy p').allInnerTexts(), ['You pay nothing until all 20 businesses agree to display your sign.', 'Local referral partnerships created, tracked and maintained for you.'], 'the pay-nothing line right under the headline, then the referral line');
    assert.doesNotMatch(await main.innerText(), /relevant in your community|Example host|miles away|\$\s*\d/);
    const tabbar = await s.page.locator('.tabbar').boundingBox();
    const fold = tabbar && tabbar.y > 0 && tabbar.y < height ? tabbar.y : height;
    const [h1, pay, line] = [await main.locator('h1').boundingBox(), await main.locator('.hero-guarantee').boundingBox(), await main.locator('.hero-referral').boundingBox()];
    assert.ok(pay.y >= h1.y + h1.height - 1 && line.y >= pay.y + pay.height - 1, `${width}px: headline, then the pay-nothing line, then the referral line`);
    assert.ok(pay.y >= 0 && pay.y + pay.height <= fold, `${width}x${height}: the pay-nothing line is visible on entry`);
    assert.ok(line.y >= 0 && line.y + line.height <= fold, `${width}x${height}: the referral partnership line is visible on entry`);
    // December 6, 2026: no call button or film links in the hero; two cards say why a host's staff mention you
    assert.equal(await main.locator('#home-hero a, #home-hero .btn').count(), 0, `${width}px: nothing to click in the hero`);
    const stand = main.locator('.hero-stand');
    const visit = main.locator('.hero-visit');
    assert.equal(await stand.locator('strong').innerText(), 'We work with you to design your stands.');
    assert.equal(await visit.locator('strong').innerText(), 'We build the relationships.');
    assert.match((await visit.locator('figcaption').innerText()).replace(/\s+/g, ' '), /Every month we visit each business that hosts your stand, with treats for the staff\.$/);
    for (const [card, pic] of [[stand, /\/assets\/img\/stand-pair-\d+\.(avif|webp|jpg)$/], [visit, /\/assets\/img\/visit-chat-\d+\.(avif|webp|jpg)$/]]) {
      assert.ok(await card.locator('img').evaluate((img, re) => img.decode().then(() => img.naturalWidth > 0 && new RegExp(re).test(img.currentSrc), () => false), pic.source), `${width}px: ${pic} loads`);
      const box = await card.locator('img').boundingBox();
      assert.ok(box.width >= 118, `${width}px: ${pic} at a readable size`);
    }
    const [copyBox, standBox, visitBox, hoodTop] = [await main.locator('.hero-copy').boundingBox(), await stand.boundingBox(), await visit.boundingBox(), await main.locator('.hood').boundingBox()];
    assert.ok(standBox.y >= copyBox.y + copyBox.height - 1 && visitBox.y >= standBox.y, `${width}px: the cards come after the words`);
    if (width < 1024) assert.ok(hoodTop.y >= Math.max(standBox.y + standBox.height, visitBox.y + visitBox.height) - 1, `${width}px: then the map`);
    // no legend above the map, no label beside the center pin, no eyebrow on the map; the caption is for screen readers
    assert.equal(await main.locator('.hood-key, .hood-you-name, .hood-cap').count(), 0);
    assert.equal(await main.locator('.hood-you').innerText(), '', 'the center pin carries no visible label');
    const cap = await main.locator('.hood-map figcaption').evaluate((el) => ({ text: el.textContent, w: el.getBoundingClientRect().width }));
    assert.ok(cap.w <= 1 && /^Illustrative map: /.test(cap.text), `${width}px: the caption is visually hidden and says the map is illustrative`);
    const [hoodBox, mapBox] = [await main.locator('.hood').boundingBox(), await main.locator('.hood-map').boundingBox()];
    assert.ok(Math.abs(mapBox.y - hoodBox.y) < 1, `${width}px: the map starts at the top of its block, with no space left by the legend`);
    assert.equal(await main.locator('.hood-ring').innerText(), '10 MILES', 'the ring is labeled (text-transform: uppercase)');
    assert.equal(await main.locator('.hood-host').count(), 20, '20 host pins');
    assert.equal(await main.locator('.hood-link').innerText(), 'Referral partners');
    assert.equal(await main.locator('.m-link').evaluate((path) => getComputedStyle(path).stroke), 'rgb(138, 106, 44)', 'the dentist line at full strength');
    assert.equal(await main.locator('#home-hero button').count(), 0, 'nothing to choose: every host shows at once');
    // every pin, name and line stays whole and clear, on every screen
    const layout = await mapLayout(s.page);
    assert.deepEqual(layout.outside, [], `${width}px: cut off by the map's edge`);
    assert.deepEqual(layout.overlaps, [], `${width}px: covering each other`);
    if (layout.mapWidth >= 520) {
      // wide maps: all 20 names on the map with a dot in each pin, the list kept for screen readers only
      assert.equal(layout.names, 20, `${width}px: every host named on the map`);
      assert.equal(layout.numbers, Array(20).fill('-').join(','));
      assert.equal(layout.dots, true);
      assert.ok(layout.nameFont >= 12, 'the host names keep a readable size');
      assert.equal(layout.listShown, false);
    } else {
      // phones: plain pins with no numbers (December 6, 2026), and the 20 names in a list under the map
      assert.equal(layout.names, 0);
      assert.equal(layout.numbers, NO_NUMBERS, `${width}px: no numbers on the pins`);
      assert.equal(layout.dots, true, `${width}px: a dot in each pin`);
      assert.equal(layout.listShown, true, `${width}px: the list of hosts shows under the map`);
      assert.deepEqual(layout.listOverlaps, [], `${width}px: list names run into each other`);
      assert.ok(layout.listFont >= 12.8);
      assert.equal(await main.locator('.hood-list li').count(), 20);
      assert.ok((await main.locator('.hood-list').boundingBox()).y > (await main.locator('.hood-map').boundingBox()).y);
    }
    assert.equal(await s.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${width}px: no sideways scroll`);
    assert.deepEqual(layout.heroOverflow, [], `${width}px: something in the hero runs past the screen`);
    assert.deepEqual([...s.jsErrors, ...s.missing, ...s.outside], []);
    await s.close();
  }
});

await scenario('with larger browser text the map falls back to plain pins and the list, and nothing on it breaks', async () => {
  for (const [width, height, size] of [[520, 800, '125%'], [1024, 768, '150%'], [1280, 800, '200%'], [390, 844, '200%'], [414, 896, '200%'], [320, 568, '125%'], [320, 568, '150%'], [280, 653, '125%'], [280, 653, '200%']]) {
    const s = await open({ path: '/', width, height });
    await s.page.addStyleTag({ content: `html{font-size:${size}}` });
    await s.page.waitForTimeout(100);
    const layout = await mapLayout(s.page);
    assert.equal(layout.names, 0, `${width}px at ${size}: no names on the map`);
    assert.equal(layout.listShown, true, `${width}px at ${size}: the list carries the names`);
    assert.deepEqual(layout.listOverlaps, [], `${width}px at ${size}: list names run into each other`);
    assert.deepEqual(layout.heroOverflow, [], `${width}px at ${size}: something in the hero runs past the screen`);
    // word by word: a long headline word inside a full-width line can spill past the screen without its box doing so
    const spill = await s.page.evaluate(() => {
      const rng = document.createRange(), out = [];
      const walk = (n) => { if (n.nodeType === 3) { const re = /\S+/g; let m; while ((m = re.exec(n.data))) { rng.setStart(n, m.index); rng.setEnd(n, m.index + m[0].length); if ([...rng.getClientRects()].some((r) => r.right > innerWidth + 0.5 || r.left < -0.5)) out.push(m[0]); } } else n.childNodes.forEach(walk); };
      document.querySelectorAll('#home-hero .hero-copy').forEach(walk);
      return out;
    });
    assert.deepEqual(spill, [], `${width}px at ${size}: a headline word runs past the screen`);
    assert.equal(layout.numbers, NO_NUMBERS);
    assert.deepEqual(layout.outside, [], `${width}px at ${size}: cut off by the map's edge`);
    assert.deepEqual(layout.overlaps, [], `${width}px at ${size}: covering each other`);
    await s.close();
  }
});

await scenario('on the narrowest phones the map keeps every pin whole and clear (280px to 309px)', async () => {
  for (const [width, height] of [[280, 653], [290, 640], [300, 640], [309, 700]]) {
    const s = await open({ path: '/', width, height });
    const layout = await mapLayout(s.page);
    assert.deepEqual(layout.outside, [], `${width}px: cut off by the map's edge`);
    assert.deepEqual(layout.overlaps, [], `${width}px: a pin or label covers another`);
    assert.equal(layout.listShown, true);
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

await scenario('the coffee scene has no outline; the tracked flow does not move; the front desk screen is large (December 6, 2026)', async () => {
  for (const [path, width, scale = 1] of [['/', 1440], ['/', 390], ['/portals', 1440], ['/', 900, 2], ['/portals', 900, 2]]) {
    const s = await open({ path, width, height: 900, motion: 'no-preference', scale });
    const r = await s.page.evaluate(async () => {
      const flow = document.querySelector('.flow');
      const before = { flow: flow.getBoundingClientRect().height, waiting: [...flow.querySelectorAll('img')].filter((i) => !i.complete).length };
      flow.scrollIntoView();
      await Promise.race([Promise.all([...flow.querySelectorAll('img')].filter((i) => i.offsetParent).map((i) => i.complete ? 1 : new Promise((ok) => { i.onload = i.onerror = ok; }))), new Promise((ok) => setTimeout(ok, 8000))]);
      await new Promise((res) => setTimeout(res, 300));
      const moving = document.getAnimations().filter((a) => a.effect && a.effect.target && flow.contains(a.effect.target)).length;
      const pseudo = getComputedStyle(flow, '::after').content;
      const mon = document.querySelector('.flow-monitor').getBoundingClientRect();
      const visit = document.querySelector('.hero-visit img');
      const cs = visit && getComputedStyle(visit);
      return { before, after: flow.getBoundingClientRect().height, moving, pseudo, counter: document.querySelectorAll('.flow-counter, .flow-tap-ring').length, monitor: mon.width, column: document.querySelector('.flow-desk').getBoundingClientRect().width,
        visit: cs && { shadow: cs.boxShadow, border: cs.borderStyle, blend: cs.mixBlendMode, filter: cs.filter, fit: cs.objectFit, file: visit.currentSrc.split('.').pop() },
        screen: (() => { const i = document.querySelector('.flow-monitor img'); const file = +/-(\d+)\.\w+$/.exec(i.currentSrc)[1]; return { file, need: i.getBoundingClientRect().width }; })() };
    });
    assert.ok(Math.abs(r.after - r.before.flow) < 2, `${path} ${width}px: the flow keeps its height while its ${r.before.waiting} images load (${r.before.flow} then ${r.after})`);
    assert.equal(r.moving, 0, `${path} ${width}px: nothing in the flow animates`);
    assert.ok(r.pseudo === 'none' || r.pseudo === 'normal', `${path} ${width}px: no moving dot`);
    assert.equal(r.counter, 0, `${path} ${width}px: no reception counter and no tap ring`);
    assert.ok(r.monitor >= Math.min(520, r.column) - 1, `${path} ${width}px: the screen fills its column (${r.monitor} of ${r.column})`);
    if (width >= 1440) assert.ok(r.monitor >= 540, `${path}: the front desk screen is large (${r.monitor}px)`);
    // no blend mode: multiply turned the scene black in Windows High Contrast and forced dark modes; the AVIF ground is transparent instead
    if (r.visit) assert.deepEqual(r.visit, { shadow: 'none', border: 'none', blend: 'normal', filter: 'none', fit: 'contain', file: 'avif' }, `${width}px: the coffee scene has no outline, shows whole and needs no blend`);
    assert.equal(r.screen.file, r.screen.need * scale <= 910 ? 910 : 1820, `${path} ${width}px at ${scale}x: the screen loads the smallest file that covers it (${r.screen.need}px wide, got ${r.screen.file}w)`);
    await s.close();
  }
});

await scenario('the van in the team visit scene carries no logo, in every size and format (December 7, 2026)', async () => {
  for (const [path, width, scale = 1] of [['/', 1440, 2], ['/', 390], ['/field-team', 1440], ['/field-team', 390, 3]]) {
    const s = await open({ path, width, height: 900, scale });
    const r = await s.page.evaluate(async () => {
      // gold pixels where the infinity mark sat on the van's side (186,462 to 304,556 in the 1080 file)
      const gold = async (src) => {
        const img = new Image(); img.src = src; await img.decode();
        const k = img.naturalWidth / 1080, c = document.createElement('canvas');
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        const x = c.getContext('2d'); x.drawImage(img, 0, 0);
        const d = x.getImageData(Math.round(186 * k), Math.round(462 * k), Math.round(118 * k), Math.round(94 * k)).data;
        let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] - d[i + 2] > 35 && d[i + 3] > 200) n++;
        return n;
      };
      const shown = document.querySelector('img[src*="team-visit-"]');
      shown.scrollIntoView(); if (!shown.complete) await new Promise((ok) => { shown.onload = shown.onerror = ok; });
      const files = {};
      for (const size of [480, 768, 1080]) for (const ext of ['avif', 'webp', 'jpg']) files[`${size}.${ext}`] = await gold(`/assets/img/team-visit-${size}.${ext}`);
      return { shown: shown.currentSrc.split('/').pop(), shownGold: await gold(shown.currentSrc), files };
    });
    assert.match(r.shown, /^team-visit-(480|768|1080)\.(avif|webp|jpg)$/, `${path} ${width}px: the team visit scene is on the page`);
    assert.equal(r.shownGold, 0, `${path} ${width}px at ${scale}x: the van ${r.shown} shows no logo`);
    assert.deepEqual(Object.entries(r.files).filter(([, n]) => n > 0), [], `${path} ${width}px: no size or format of the scene has the van logo`);
    assert.deepEqual([...s.missing, ...s.outside], [], `${path} ${width}px: nothing missing`);
    await s.close();
  }
});

await scenario('on real phone screens with the browser bars showing, the pay-nothing line is visible on entry (December 7, 2026)', async () => {
  // visible heights once Safari's or Chrome's bars are counted. The owner kept the headline size, so on a 320px
  // first-generation iPhone SE (320x460) the line sits just under the fold, and at 360x560 the referral line starts 9px below it.
  for (const [width, height] of [[360, 560], [375, 548], [390, 664], [393, 660], [412, 780], [430, 740]]) {
    const s = await open({ path: '/', width, height });
    const r = await s.page.evaluate(() => {
      const tab = document.querySelector('.tabbar'), tb = tab && tab.getBoundingClientRect();
      return { pay: document.querySelector('.hero-guarantee').getBoundingClientRect().bottom, fold: tb && tb.top > 0 && tb.top < innerHeight ? tb.top : innerHeight };
    });
    assert.ok(r.pay <= r.fold, `${width}x${height}: the pay-nothing line ends at ${Math.round(r.pay)}, the screen at ${Math.round(r.fold)}`);
    await s.close();
  }
});

await scenario('the homepage map needs no JavaScript: all 20 hosts, the list and the dentist line', async () => {
  const s = await open({ path: '/', width: 390, height: 844, js: false });
  const main = s.page.locator('main');
  assert.equal(await main.locator('.hood-host').count(), 20);
  assert.equal(await main.locator('.hood-list li').count(), 20);
  assert.equal(await main.locator('.hood-list').isVisible(), true);
  assert.equal(await main.locator('.hood-link').isVisible(), true);
  assert.equal(await main.locator('.hero-stand img').isVisible(), true);
  assert.equal(await main.locator('.hero-visit img').isVisible(), true);
  assert.equal(await s.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual([...s.missing, ...s.outside], []);
  await s.close();
});

await scenario('fresh navigation starts at the top and Back restores the previous reading position', async () => {
  for (const width of [390, 1280]) {
    const s = await open({ path: '/', width });
    const link = s.page.locator('#services a[href="/field-team"]');
    await link.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    const before = await s.page.evaluate(() => scrollY);
    assert.ok(before > 100);
    const next = await link.getAttribute('href');
    await link.click();
    await s.page.waitForURL('**' + next);
    assert.equal(await s.page.evaluate(() => scrollY), 0);
    await s.page.goBack();
    await s.page.waitForFunction((y) => Math.abs(scrollY - y) < 5, before);
    await s.page.goForward();
    assert.equal(new URL(s.page.url()).pathname, next);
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
  await s.page.locator('#services a[href="/owner-interview"]').click();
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
  for (const width of [390, 820, 1280]) {
    const s = await open({ path: '/portals', width, height: 900 });
    const srcs = await s.page.$$eval('main img', (l) => l.map((i) => i.getAttribute('src')));
    assert.ok(srcs.every((u) => !/portal2-|portal3-/.test(u)), `${width}px: no old dashboard or legacy front desk screens`);
    /* December 5, 2026: the current Front Desk (Callbacks and Walk-ins) and the customer's callback form, fictional */
    for (const n of ['fd-form-phone', 'fd-callbacks-phone', 'fd-callbacks-desktop', 'fd-walkins-phone']) assert.ok(srcs.some((u) => u.includes(n)), `${width}px: ${n}`);
    for (const i of await s.page.locator('main img').all()) {
      if (!(await i.isVisible())) continue;
      await i.scrollIntoViewIfNeeded();
      await s.page.waitForFunction((el) => el.complete && el.naturalWidth > 0, await i.elementHandle());
    }
    /* the front desk walkthrough shows both lists at every size: below 760px Callbacks is the phone capture in a phone,
       from 760px the desktop capture; Walk-ins is always a phone. Each screen at least 200px wide (December 6, 2026) */
    const desk = await s.page.$$eval('#front-desk img', (l) => l.filter((i) => i.offsetParent).map((i) => { const r = i.getBoundingClientRect(); return { cur: i.currentSrc, w: Math.round(r.width), h: Math.round(r.height) }; }));
    assert.equal(desk.length, 2, `${width}px: Callbacks and Walk-ins`);
    assert.ok(desk.every((d) => d.w >= 200 && d.h > 0), `${width}px: both shown, wide enough to read, ${JSON.stringify(desk)}`);
    assert.match(desk[0].cur, width < 760 ? /fd-callbacks-phone-/ : /fd-callbacks-desktop-/, `${width}px: the Callbacks capture for this size`);
    assert.match(desk[1].cur, /fd-walkins-phone-/, `${width}px: Walk-ins`);
    if (!LOCKED) assert.equal(await s.page.locator('#owner img, #runner img').count(), 0, 'the owner and runner slots stay empty');
    else assert.ok(await s.page.locator('#owner img[src*="/managed-owner-"]').count() >= 2 && await s.page.locator('#runner img[src*="/managed-runner-"]').count() >= 1, 'the verified screenshots');
    /* December 6, 2026: the steps sit beside each screen with no numbers on either; the screens are on the right from 1000px;
       the owner screens are cropped to the portal itself, so it fills most of the frame */
    assert.equal(await s.page.locator('main .wt-pin, main [data-step], main .flow-demo, main .pr-demo').count(), 0, 'no numbered pins and no Demo labels');
    assert.doesNotMatch(await s.page.locator('main').innerText(), /\bdemo\b/i);
    for (const panel of await s.page.locator('main .wt-panel').all()) {
      const [steps, shot] = [await panel.locator('.wt-list').boundingBox(), await panel.locator('.wt-shot:visible').boundingBox()];
      if (width >= 1000) assert.ok(shot.x > steps.x + steps.width - 1, `${width}px: the screen is to the right of the steps`);
      else assert.ok(steps.y >= shot.y + shot.height - 1, `${width}px: the screen comes before the steps`);
    }
    const crop = await s.page.$eval('#owner .wt-crop', (d) => { const f = d.querySelector('img').getBoundingClientRect(), r = d.getBoundingClientRect(); return { zoom: f.width / r.width, inside: f.left <= r.left + 1 && f.right >= r.right - 1 && f.top <= r.top + 1 && f.bottom >= r.bottom - 1 }; });
    assert.ok(crop.zoom > 1.4 && crop.inside, `${width}px: the owner screen is cropped to the portal ${JSON.stringify(crop)}`);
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
