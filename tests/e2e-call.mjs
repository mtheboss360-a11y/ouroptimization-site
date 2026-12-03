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
import { readFileSync, existsSync } from 'node:fs';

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
  ({ chromium } = await import('/opt/node-tools/node_modules/playwright/index.mjs'));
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
  assert.ok(invalid.includes('dinner:Referral or flyer network') || invalid.some((x) => x.startsWith('dinner:')), 'the dinner radios are aria-invalid');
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
  assert.equal(await focusedId(page), 'dinner:Referral routes', 'the first choice is the referral routes');
  assert.equal(await page.textContent('#call-dinner-err'), 'Choose what you would like to talk about, or Not sure yet.');
  await page.check('input[name="dinner"][value="Referral routes"]');
  assert.deepEqual(await invalidIds(page), [], 'choosing a topic clears the error');
  assert.deepEqual(await page.$$eval('input[name="dinner"]', (r) => r.map((x) => x.value)), ['Referral routes', 'Online search / review tags / website', 'Not sure yet'], 'three choices, the referral routes first');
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
    ['referral-network', "I'm asking about referral routes."], ['flyer-network', "I'm asking about referral routes."],
    ['patient-network', "I'd like to book a call."], ['online-search-network', "I'm asking about Google Ads in my own account."],
    ['pricing', "I'd like to book a call."], ['sample-contract', "I'm asking about the host agreement."],
    ['patient-dinners', "I'd like to book a call."], ['flyer-drops', "I'm asking about referral routes."], ['google-ads', "I'm asking about Google Ads in my own account."],
    // December 2, 2026: the two offers, the $600 managed plan and software only; the old level keys land on them
    ['managed', "I'm interested in the $600 managed plan."], ['software-only', "I'm asking about software only, with my own team visiting."],
    ['level-1', "I'm asking about software only, with my own team visiting."], ['level-2', "I'm interested in the $600 managed plan."]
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
  const RENAMED = [['/flyer-network', '/referral-network', 'How it works'], ['/flyer-drops', '/referral-network', 'How it works'], ['/google-ads', '/online-search-network', null]];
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
    assert.equal(await page.$$eval('#site-nav a[aria-current="page"]', (a) => (a[0] ? a[0].textContent.trim() : null)), tab);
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

/* December 2, 2026: one template for the eight industry pages, the $600 managed plan. */
const industry = (slug) => JSON.parse(readFileSync(new URL(`../tools/industries/${slug}.json`, import.meta.url), 'utf8'));
/* the dollar amounts a visitor reads: $600 only, and $7 or $96 only right after "Example only:" in the same sentence */
const pricesOk = (body) => [...body.matchAll(/\$\s?(\d[\d,]*)/g)].every((m) => {
  if (m[1] === '600') return true;
  if (!['7', '96', '738'].includes(m[1])) return false;
  const before = body.slice(0, m.index);
  const at = before.lastIndexOf('Example only:');
  return at >= 0 && !/[.!?]/.test(before.slice(at + 13));
});

await scenario('industry pages (December 2, 2026): one template for the managed plan, every section showing, the two clay scenes, $600 and no other price', async () => {
  for (const [slug, widths] of [['med-spas', [320, 390, 768, 1280]], ['dental', [390, 1280]], ['auto-shops', [390, 1280]]]) {
    const d = industry(slug);
    for (const width of widths) {
      const s = await open({ path: `/industries/${slug}`, width, height: 844 });
      assert.equal((await s.page.textContent('h1')).replace(/\s+/g, ' ').trim(), `${d.h1} ${d.h1Em}`);
      assert.deepEqual(await s.page.$$eval('main section[id]', (l) => l.map((x) => x.id)), ['partners', 'visits', 'stand', 'month', 'plan', 'portal', 'questions'], `${slug}: where your stand goes, the first visit, the stand, getting to 20, the price, your portal, the questions`);
      assert.equal(await s.page.locator('#partners .cardgrid > li').count(), 6, 'the six kinds of host business');
      assert.equal(await s.page.locator('#plan .plan-price').count(), 1, 'the managed plan card');
      const body = await s.page.evaluate(() => document.body.innerText);
      assert.ok(body.includes('$600'), 'the price');
      assert.ok(pricesOk(body), `${slug}: no price but $600`);
      assert.doesNotMatch(body, /Level\s*[12]\b|sample|tap-to-schedule|our team visits|\btrial\b/i);
      for (const sel of ['#partners .cardgrid', '#visits .dn-checks', '#stand .dn-checks', '#month .dn-steps', '#plan .price-card', '#portal .cardgrid', '#questions .faq']) {
        await s.page.locator(sel).scrollIntoViewIfNeeded();
        await s.page.waitForTimeout(120);
        assert.equal(await s.page.$eval(sel, (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el.closest('.reveal') || el).opacity !== '0'; }), true, `${slug} at ${width}px: ${sel} shows`);
      }
      for (const sel of ['#visits img', '#stand img']) {
        await s.page.locator(sel).scrollIntoViewIfNeeded();
        await s.page.waitForFunction((q) => { const i = document.querySelector(q); return i && i.complete && i.naturalWidth > 0; }, sel);
      }
      assert.equal(await s.page.locator('main img').count(), 2, 'the coffee scene and the stand scene, no screenshots');
      if (d.healthcare) assert.equal(await s.page.$eval('[data-flag="hipaaConfirmed"]', (p) => p.hidden), true, 'the HIPAA line waits for the owner');
      assert.equal(await s.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `${slug} at ${width}px: no sideways scroll`);
      assert.deepEqual(s.outside, [], 'no requests to other sites');
      assert.deepEqual(s.jsErrors, []);
      assert.deepEqual(s.missing, []);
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

await scenario('healthcare pages: the HIPAA line stays hidden until the owner confirms it and turns it on', async () => {
  let s = await open({ path: '/industries/dental' });
  assert.equal(await s.page.$eval('[data-flag="hipaaConfirmed"]', (p) => p.hidden), true);
  assert.doesNotMatch(await s.page.evaluate(() => document.body.innerText), /HIPAA/i, 'off: no HIPAA claim on the page');
  await s.close();
  s = await open({ path: '/industries/dental', stub: { '/assets/site-config.js': { type: 'text/javascript', body: "window.OWC_CONFIG = { hipaaConfirmed: true, hipaaText: 'Confirmed sentence.' };" } } });
  await s.page.waitForTimeout(200);
  assert.equal(await s.page.$eval('[data-flag="hipaaConfirmed"]', (p) => p.hidden), false);
  assert.equal(await s.page.$eval('[data-flag="hipaaConfirmed"]', (p) => p.textContent.trim()), 'Confirmed sentence.');
  assert.deepEqual(s.jsErrors, []);
  await s.close();
});

await scenario('home: the half orb builds its network, clear of the words, with no outside requests and no script errors', async () => {
  for (const [width, height] of [[390, 844], [1280, 900]]) {
    const s = await open({ path: '/', width, height, motion: 'no-preference' });
    await s.page.waitForTimeout(5500);
    const c = await s.page.$eval('#orb', (el) => ({ w: el.width, h: el.height, lit: (() => { const d = el.getContext('2d').getImageData(0, 0, el.width, el.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; })() }));
    assert.ok(c.w > 0 && c.h > 0, `${width}px: the canvas has a size`);
    assert.ok(c.lit > 5000, `${width}px: the orb and its network are drawn (${c.lit} pixels)`);
    assert.equal((await s.page.textContent('#hero-h')).replace(/\s+/g, ' ').trim(), 'Boots on the ground for your local business.', 'the owner\'s line (December 2, 2026)');
    assert.equal(await s.page.title(), 'Local Impressions | Boots on the Ground for Your Local Business');
    assert.equal((await s.page.textContent('.hero-price')).replace(/\s+/g, ' ').trim(), '$600 a month. Billed at month-end.');
    assert.deepEqual(s.outside, [], 'no requests to other sites');
    assert.deepEqual(s.jsErrors, []);
    assert.deepEqual(s.missing, []);
    await s.close();
  }
});

/* The portal screenshots wait for the verified portal commit (tools/portal-shots.lock.json, written by the importer). */
const LOCKED = existsSync(new URL('../tools/portal-shots.lock.json', import.meta.url));

await scenario('home (December 2, 2026): the sections in order, each one showing, the price and the labelled example, software only smaller, the gallery waiting for the verified screenshots', async () => {
  for (const [width, motion] of [[320, 'reduce'], [390, 'no-preference'], [768, 'reduce'], [1280, 'no-preference']]) {
    const s = await open({ path: '/', width, height: 844, motion });
    assert.deepEqual(await s.page.$$eval('main > section', (l) => l.map((x) => x.id || x.className.split(' ')[0])), ['hero-orb', 'how', 'pricing', 'industries', 'never', 'dashboard', 'book'], `${width}px: the hero, how it works, pricing, who shares your customers, what we never do, your portal, the call`);
    const heads = await s.page.$$eval('main > section[id] .eyebrow', (l) => l.map((e) => e.textContent.trim()));
    assert.deepEqual(heads, ['How it works', 'Pricing', 'Who shares your customers', 'What we never do', 'Your portal'], `${width}px: the sections' labels`);
    assert.equal(await s.page.locator('#how .how-steps > li').count(), 5, 'the five steps');
    assert.equal(await s.page.locator('#industries .share-types > li').count(), 6, 'six kinds of business');
    assert.equal(await s.page.locator('#industries .ind-grid .ind-card').count(), 8, 'then the eight industry cards');
    assert.deepEqual(await s.page.$$eval('#never .never-cards h3', (l) => l.map((h) => h.textContent.trim())), ['No competitors', 'No referral rewards', 'No promises we can’t keep']);
    const body = await s.page.evaluate(() => document.body.innerText);
    assert.doesNotMatch(body, /Level\s*[12]\b|sample|your team visits|our team visits|tap-to-schedule|\btrial\b/i, `${width}px: nothing of the old offer`);
    assert.ok(pricesOk(body), `${width}px: $600, and $7 and $96 only in the labelled example`);
    assert.match(await s.page.textContent('#pricing .invoice-eg'), /^Example only: six stands at \$7 each and \$96 in refreshment receipts bring the monthly total to \$738\./);
    for (const sel of ['#how .how-steps', '#pricing .price-card', '#pricing .invoice-card', '#pricing .sw-only', '#industries .share-types', '#never .never-cards', '#dashboard .section-head']) {
      await s.page.locator(sel).scrollIntoViewIfNeeded();
      await s.page.waitForTimeout(motion === 'reduce' ? 80 : 900);
      assert.equal(await s.page.$eval(sel, (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el.closest('.reveal') || el).opacity === '1'; }), true, `${width}px: ${sel} shows`);
    }
    const area = (sel) => s.page.$eval(sel, (el) => { const r = el.getBoundingClientRect(); return r.width * r.height; });
    assert.ok(await area('#pricing .sw-only') < await area('#pricing .price-card'), `${width}px: software only is smaller than the managed plan`);
    assert.equal(await s.page.locator('#pricing .sw-only .btn').count(), 0, 'software only has a text link, not a plan button');
    await s.page.waitForFunction(() => { const i = document.querySelector('#how img'); return i && i.complete && i.naturalWidth > 0; });
    if (!LOCKED) assert.equal(await s.page.locator('#dashboard img').count(), 0, 'the gallery stays empty until the verified screenshots are imported');
    else {
      assert.equal(await s.page.locator('#dashboard .pgal img').count(), 3, 'the three verified screenshots');
      for (const i of await s.page.locator('#dashboard .pgal img').all()) { await i.scrollIntoViewIfNeeded(); await s.page.waitForFunction((el) => el.complete && el.naturalWidth > 0, await i.elementHandle()); }
      assert.match(await s.page.textContent('#dashboard .pgal'), /Owner[\s\S]*Runner/);
    }
    assert.equal(await s.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `${width}px: no sideways scroll`);
    assert.deepEqual(s.outside, [], 'no requests to other sites');
    assert.deepEqual(s.jsErrors, []);
    assert.deepEqual(s.missing, []);
    await s.close();
  }
  for (const [href, id, what] of [['/#industries', 'industries', 'who shares your customers'], ['/#pricing', 'pricing', 'the price']]) {
    const s = await open({ path: '/faq', width: 1280, height: 900 });
    await Promise.all([s.page.waitForURL(`**${href}`), s.page.click(`#site-nav a[href="${href}"]`)]);
    await s.page.waitForTimeout(300);
    const top = await s.page.$eval(`#${id}`, (el) => el.getBoundingClientRect().top);
    assert.ok(top >= -5 && top < 300, `the menu's ${href} link lands on ${what} (top ${Math.round(top)})`);
    await s.close();
  }
});

await scenario('no page says "Level 1" or "Level 2"; How it works shows the two offers, and their buttons prefill in plain words', async () => {
  for (const path of ['/', '/referral-network', '/faq', '/portals', '/field-team', '/industries/med-spas', '/industries/dental']) {
    const s = await open({ path, width: 1280, height: 900 });
    assert.doesNotMatch(await s.page.evaluate(() => document.body.innerText), /\bLevel\s*[12]\b/i, path);
    await s.close();
  }
  for (const [key, message] of [['managed', "I'm interested in the $600 managed plan."], ['software-only', "I'm asking about software only, with my own team visiting."]]) {
    const s = await open({ path: '/referral-network', width: 1280, height: 900 });
    assert.equal((await s.page.textContent('#levels .price-card h3')).trim(), 'Our runner does the visits.');
    assert.equal((await s.page.textContent('#levels .sw-only h3')).trim(), 'Software only');
    await Promise.all([s.page.waitForURL(`**/contact?about=${key}`), s.page.click(`#levels a[href="/contact?about=${key}"]`)]);
    await s.page.waitForTimeout(200);
    assert.equal(await s.page.inputValue('#call-message'), message, key);
    assert.deepEqual(s.jsErrors, []);
    await s.close();
  }
});

await scenario('pricing is on the home page (December 2, 2026): /pricing and /pricing.html 301 to /#pricing and land on it; no page links /pricing; prices only as the plan allows', async () => {
  for (const path of ['/pricing', '/pricing.html']) {
    const r = await fetch(`${BASE}${path}`, { redirect: 'manual' });
    assert.equal(r.status, 301, path);
    assert.equal(r.headers.get('location'), '/#pricing', path);
    const s = await open({ path, width: 1280, height: 900 });
    await s.page.waitForTimeout(300);
    assert.equal(await s.page.evaluate(() => location.pathname + location.hash), '/#pricing', `${path} lands on the home page's pricing`);
    const top = await s.page.$eval('#pricing', (el) => el.getBoundingClientRect().top);
    assert.ok(top >= -5 && top < 300, `${path}: the pricing section is in view (top ${Math.round(top)})`);
    assert.deepEqual(s.jsErrors, []);
    await s.close();
  }
  const r = await fetch(`${BASE}/sample-contract`, { redirect: 'manual' });
  assert.equal(r.status, 301);
  assert.equal(new URL(r.headers.get('location'), BASE).pathname, '/contact');
  for (const path of ['/', '/field-team', '/referral-network', '/faq', '/about', '/contact', '/portals', '/industries/dental']) {
    const s = await open({ path, width: 1280, height: 900 });
    const found = await s.page.evaluate(() => ({ links: [...document.querySelectorAll('a[href*="pricing"]')].map((a) => a.getAttribute('href')).filter((h) => h !== '/#pricing' && h !== '#pricing'), trial: /\btrial\b/i.test(document.body.innerText) }));
    assert.deepEqual(found, { links: [], trial: false }, path);
    assert.ok(pricesOk(await s.page.evaluate(() => document.body.innerText)), `${path}: no price outside the plan`);
    await s.close();
  }
});

await scenario('/portals: the fictional front desk and form screens load; the owner and runner screenshots wait for the verified commit', async () => {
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
  assert.deepEqual(bar.tabs, ['Home', 'Field Team', 'Industries', 'How it works', 'More']);
  assert.equal(await s.page.$eval('.menu-btn', (b) => getComputedStyle(b).display), 'none', 'the header Menu button gives way to the bar');
  await s.page.click('.tab-more');
  assert.equal(await s.page.$eval('.tab-more', (b) => b.getAttribute('aria-expanded')), 'true');
  const sheet = await s.page.$eval('#site-nav', (n) => ({ shown: getComputedStyle(n).display !== 'none', bottom: n.getBoundingClientRect().bottom, barTop: document.querySelector('.tabbar').getBoundingClientRect().top, items: [...n.querySelectorAll('a')].filter((a) => a.offsetParent).map((a) => a.textContent.trim()) }));
  assert.ok(sheet.shown, 'the menu shows');
  assert.ok(sheet.bottom <= sheet.barTop, 'above the bar, not under it');
  assert.deepEqual(sheet.items, ['Home', 'Field Team', 'Industries', 'How it works', 'Pricing', 'Portals', 'FAQ', 'About', 'Contact'], 'Pricing (December 2, 2026) and Portals sit under More on phones');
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

await scenario('/field-team: in the menu second, after Home, then Industries; the page, its illustration, its clean URL and the old addresses', async () => {
  for (const width of [390, 800, 1000, 1280]) {
    const s = await open({ path: '/field-team', width, height: 844 });
    if (width < 760) await s.page.click('.tab-more');
    else if (width < 1000) await s.page.click('.menu-btn');
    const items = await s.page.$$eval('#site-nav li:not(.nav-cta) a', (l) => l.map((a) => a.textContent.trim()));
    assert.deepEqual(items.slice(0, 4), ['Home', 'Field Team', 'Industries', 'How it works']);
    assert.equal(await s.page.$eval('#site-nav a[aria-current="page"]', (a) => a.getAttribute('href')), '/field-team');
    if (width >= 1000) {
      const tops = await s.page.$$eval('#site-nav li', (l) => l.filter((li) => li.offsetParent).map((li) => li.getBoundingClientRect().top));
      assert.equal(new Set(tops.map(Math.round)).size, 1, `${width}px: the menu fits on one line`);
    }
    assert.equal((await s.page.textContent('h1')).replace(/\s+/g, ' ').trim(), 'Boots on the ground, every month.', 'the headline');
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
