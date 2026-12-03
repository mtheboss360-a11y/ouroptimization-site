// Builds the industry landing pages (industries/<slug>.html) and the home page's Industries cards from one
// template and one data file per industry (tools/industries/<slug>.json).
//
//   node tools/build-industries.mjs           write the pages
//   node tools/build-industries.mjs --check   exit 1 if any page on disk differs from what the data would build
//
// The site has no build step on Netlify: run this locally after editing the data, and commit its output.
// The header, footer, head script and structured data are copied from index.html, so every page stays identical
// to the rest of the site. Nothing here is time-based: the same data always builds the same bytes.
//
// December 2, 2026: one template for all eight pages, the $600 managed plan. Our runner visits 20 nearby businesses
// that share the client's customers (never a competitor) with coffee, donuts or breakfast, asks permission, and places
// the client's custom QR and NFC countertop stand in a visible spot. Every line about the plan, the price, the stand and
// the portal is written once, here; the data holds only what differs by industry.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), 'utf8');
const ORIGIN = 'https://ouroptimization.com';
const TOWNS = ['Oak Brook', 'Lombard', 'Elmhurst', 'Naperville', 'Downers Grove', 'Hinsdale'];

/* ---------- text ---------- */
// Plain text in the data becomes HTML: & < > " escaped, straight apostrophes curled the way the site writes them.
export const esc = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  .replace(/'/g, '&rsquo;');
const decode = (s) => s.replace(/&rsquo;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

/* ---------- data ---------- */
export function loadIndustries() {
  const dir = new URL('tools/industries/', ROOT);
  const list = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')));
  list.sort((a, b) => a.order - b.order);
  const problems = [];
  // people: the word for who the client serves, as the hosts see them ("Same families, different businesses.");
  // competitors: what the stand never goes to, read after "We never place your stand at" ("another dental practice")
  const need = ['slug', 'order', 'name', 'noun', 'people', 'competitors', 'healthcare', 'title', 'description', 'cardBlurb', 'h1', 'h1Em',
    'intro', 'partnersIntro', 'partners', 'treatsIntro', 'treatExamples', 'portalNote', 'faq', 'aboutKey', 'aboutText'];
  // the old offer's blocks (the "focused" and "full" templates, the notes and the "When our team visits" exclusivity line)
  // came off on December 2, 2026: one template, one managed plan
  const RETIRED = ['focused', 'notesTitle', 'notes', 'exclusivity'];
  for (const d of list) {
    for (const k of need) if (d[k] === undefined || d[k] === '') problems.push(`${d.slug}: missing ${k}`);
    for (const k of RETIRED) if (k in d) problems.push(`${d.slug}: ${k} is retired (December 2, 2026: one template for the managed plan)`);
    if (!/^[a-z0-9-]+$/.test(d.slug || '')) problems.push(`${d.slug}: bad slug`);
    if ((d.partners || []).length !== 6) problems.push(`${d.slug}: needs exactly 6 partners`);
    // partner icons are optional, but all six or none (with icons the cards use the home page's icon layout)
    const icons = (d.partners || []).filter((p) => 'icon' in p).length;
    if (icons && icons !== 6) problems.push(`${d.slug}: give all six partners an icon, or none`);
    if (icons) for (const p of d.partners) if (!/^i-[a-z]+$/.test(p.icon || '')) problems.push(`${d.slug}: ${p.name} needs an icon (a sprite id such as i-gym)`);
    if ((d.treatExamples || []).length !== 3) problems.push(`${d.slug}: needs exactly 3 treat examples`);
    if (/^another |^a /.test(d.competitors || '') === false) problems.push(`${d.slug}: competitors reads after "We never place your stand at" (start with "another")`);
    const questions = (d.faq || []).length;
    if (questions < 2 || questions > 3) problems.push(`${d.slug}: needs 2 or 3 questions`);
    const t = d.title || '';
    if (t.length < 15 || t.length > 70 || !t.endsWith(' | Local Impressions')) problems.push(`${d.slug}: title "${t}" (${t.length})`);
    const desc = esc(d.description || '');
    if (desc.length < 70 || desc.length > 175) problems.push(`${d.slug}: description is ${desc.length} characters as HTML (70-175)`);
    if (TOWNS.filter((x) => (d.description || '').includes(x)).length < 2) problems.push(`${d.slug}: the description names fewer than two towns`);
    const all = JSON.stringify(d);
    if (/[–—]/.test(all)) problems.push(`${d.slug}: an em or en dash`);
    if (/courtesy|complimentary|gift card|testimonial/i.test(all)) problems.push(`${d.slug}: a retired or forbidden word`);
    // December 2, 2026: the one price is the managed plan's $600 a month (the template prints the rest of the plan). The old
    // offer stays out: the trial, the Neighborhood and Community plans, guarantees and refunds, 5 businesses per route,
    // 1 or 2 routes, the "Your team visits / Our team visits" levels, the tap-to-schedule staff card and Treats for Staff.
    // No placeholders, no "sample", and the home hero's line stays on the home page.
    if (/\$\s?(?!600\b)\d|\btrial\b|first-month|neighbou?rhood plan|community plan|\bplans\b|founding|guarantee|money back|refund|30[- ]day|minimum term|month to month|at no charge|no extra cost|included in your|outsourced|boots on the ground|whether or not/i.test(all)) problems.push(`${d.slug}: a price other than $600, the old offer's terms, the old slogan or a line that belongs on another page`);
    if (/\b(5|five) businesses\b|\bper route\b|\b(1|one) or (2|two) routes\b|\b(your|our) team visits\b|tap-to-schedule|staff cards?\b|treats for staff|\bsamples?\b/i.test(all)) problems.push(`${d.slug}: the old offer (routes of 5, team levels, staff cards, Treats for Staff) or the word "sample"`);
    if (/\[[A-Z][A-Z :,'-]+\]/.test(all)) problems.push(`${d.slug}: placeholder text`);
    if (/[<>]|&[a-z]+;/i.test(all)) problems.push(`${d.slug}: HTML in the data (write plain text)`);
    if (d.healthcare && !d.faq.some((q) => q.a.includes('Partner programs for healthcare practices are reviewed for compliance with applicable state rules before launch.'))) problems.push(`${d.slug}: the healthcare compliance sentence is missing`);
  }
  if (problems.length) throw new Error('Industry data problems:\n  ' + problems.join('\n  '));
  return list;
}

/* ---------- pieces copied from index.html ---------- */
function shell() {
  const index = read('index.html');
  const take = (re, what) => { const m = re.exec(index); if (!m) throw new Error(`index.html: no ${what}`); return m[0]; };
  const header = take(/<header class="site-header"[\s\S]*?<\/header>/, 'header').replaceAll(' aria-current="page"', '');
  const footer = take(/<footer class="site-foot">[\s\S]*?<\/footer>/, 'footer');
  const headScript = take(/<script>document\.documentElement[\s\S]*?<\/script>/, 'head script');
  const ld = take(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, 'structured data');
  const ogAlt = /<meta property="og:image:alt" content="([^"]*)">/.exec(index)[1];
  // the visit scenes live in tools/industries/scenes.html (the home page keeps only the treats scene since November 23, 2026)
  const scenesSrc = readFileSync(new URL('industries/scenes.html', new URL('./', import.meta.url)), 'utf8');
  const scene = (name) => { const m = new RegExp(`<picture><source type="image/avif" srcset="/assets/img/visit-${name}-480\\.avif[\\s\\S]*?</picture>`).exec(scenesSrc); if (!m) throw new Error(`tools/industries/scenes.html: no visit-${name} picture`); return m[0]; };
  // every sprite symbol on the site, one definition per id (index.html wins)
  const symbols = new Map();
  const files = ['index.html', ...readdirSync(ROOT).filter((f) => f.endsWith('.html') && f !== 'index.html').sort()];
  for (const f of files) for (const m of read(f).matchAll(/<symbol id="([\w-]+)"[\s\S]*?<\/symbol>/g)) if (!symbols.has(m[1])) symbols.set(m[1], m[0]);
  // icons no served page holds any more (i-sparkle since the dinners page was retired, November 24, 2026); pages still win
  for (const m of scenesSrc.matchAll(/<symbol id="([\w-]+)"[\s\S]*?<\/symbol>/g)) if (!symbols.has(m[1])) symbols.set(m[1], m[0]);
  // December 2, 2026: two of the clay scenes (the coffee at a front desk, and the stand on a counter), at the width of the
  // two-column split they now sit in (as on /field-team)
  const wide = (h) => h.replaceAll('(min-width:900px) 360px', '(min-width:900px) 480px');
  return { header, footer, headScript, ld, ogAlt, scenes: { treats: wide(scene('treats')), tap: wide(scene('tap')) }, symbols };
}

const icon = (id) => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
const ARROW = icon('i-arrow');

/* ---------- the page template (December 2, 2026: one template for all eight pages, the $600 managed plan) ----------
   After the hero: 1. where your stand goes (#partners: the six kinds of host business, and never a competitor),
   2. the first visit (#visits: the coffee scene; coffee, donuts or breakfast, permission and a visible spot),
   3. the stand (#stand: the stand scene; the custom QR and NFC countertop stand, installed and tested),
   4. getting to 20, then every month (#month: batches of 20 until 20 hosts, up to 30 field stops, monthly check-ins),
   5. the price (#plan: $600 a month, billed at month-end and itemized, linking /#pricing),
   6. your portal (#portal: taps, scans and form sign-ups for each host, bookings only when verified, linking /portals;
      no screenshots), then the questions and the call.
   The data gives only what differs by industry (people, partners, competitors, treatsIntro, treatExamples, portalNote,
   faq). The coffee is hospitality for the host's staff: no line ever ties it to referrals, sign-ups or results.
   How many businesses say yes, and how fast, varies: no line here promises clients, bookings or a timeline. */
const NOWRAP = (h) => h.replace(/\b([A-Za-z]+(?:-[A-Za-z]+)+)\b/g, '<span class="nowrap">$1</span>');
const SIGNUP = '<span class="nowrap">sign-up</span>';
const check = (i, b, rest) => `        <li>${icon(i)}<span><b>${b}</b> ${rest}</span></li>`;

function main(d) {
  const key = d.aboutKey;
  const care = d.healthcare;
  const noun = esc(d.noun);
  const people = esc(d.people);
  const competitors = esc(d.competitors);
  const neighbors = d.partners.slice(0, 3).map((p) => p.name.toLowerCase());
  const scenes = shell.cache.scenes;
  const out = [];
  out.push(`<main id="main" class="dn-page ind-page" tabindex="-1">`);
  out.push(`<!-- ===== Industry page: built by tools/build-industries.mjs from tools/industries/${d.slug}.json. Edit the data, then run node tools/build-industries.mjs ===== -->`);
  if (care) out.push(`<!-- TODO: attorney review of courtesy program before publishing healthcare pages -->`);

  // hero
  out.push(`<section class="pg-hero ind-hero" aria-labelledby="pg-h">
  <div class="wrap pg-hero-grid">
    <div class="pg-hero-copy">
      <nav class="pg-crumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li><a href="/#industries">Industries</a></li><li><span aria-current="page">${esc(d.name)}</span></li></ol></nav>
      <h1 id="pg-h">${esc(d.h1)} <em class="dn-line">${esc(d.h1Em)}</em></h1>
      <p class="intro">${esc(d.intro)}</p>
      <div class="actions">
        <a class="btn btn-primary" href="/contact?about=${key}">Book a 15-minute call</a>
        <a class="btn btn-ghost" href="/referral-network">How it works</a>
      </div>
    </div>
    <aside class="pg-glance reveal" aria-label="At a glance">
      <p class="dg-k">At a glance</p>
      <ul>
        <li>${icon('i-pin')}<span><b>Who we visit:</b> ${esc(neighbors.join(', '))}, and more.</span></li>
        <li>${icon('i-no')}<span><b>No competitors.</b> Your stand never goes to ${competitors}.</span></li>
        <li>${icon('i-coffee')}<span><b>Our runner visits in person,</b> with coffee, donuts or breakfast.</span></li>
        <li>${icon('i-tap')}<span><b>Your custom QR and NFC stand</b> on 20 counters near you.</span></li>
        <li>${icon('i-doc')}<span><b>$600 a month,</b> billed at month-end.</span></li>
      </ul>
    </aside>
  </div>
</section>`);

  // 1. where your stand goes: the six kinds of host business (with icons, the home page's icon layout), then never a competitor
  const icons = d.partners.every((p) => p.icon);
  out.push(`
<section class="section bg-paper" aria-labelledby="partners-h" id="partners">
  <div class="wrap">
    <div class="section-head center reveal">
      <p class="eyebrow">Where your stand goes</p>
      <h2 id="partners-h">Same ${people}, <em class="dn-line">different businesses.</em></h2>
      <p class="intro">${esc(d.partnersIntro)}</p>
    </div>
    <ul class="cardgrid ${icons ? 'icon-side share-types' : 'ind-partners'} reveal">
${d.partners.map((p) => `      <li>${icons ? icon(p.icon) : ''}<h3>${esc(p.name)}</h3><p>${NOWRAP(esc(p.why))}</p></li>`).join('\n')}
    </ul>
    <div class="visit-words reveal">
      <p>${icon('i-no')}<span><strong>Never a competitor.</strong> We never place your stand at ${competitors}. Our team reviews the list before the first visit.</span></p>
      <a class="textlink" href="/referral-network#matching">How we choose the businesses${ARROW}</a>
    </div>
  </div>
</section>`);

  // 2. the first visit: the coffee is hospitality for the staff; then permission and a visible spot
  out.push(`
<section class="section" aria-labelledby="visits-h" id="visits">
  <div class="wrap own-split">
    <div class="own-split-art reveal">${scenes.treats}</div>
    <div class="reveal">
      <div class="rule" aria-hidden="true"></div>
      <p class="eyebrow">The first visit</p>
      <h2 id="visits-h">Coffee first. <em class="dn-line">Then we ask.</em></h2>
      <p class="intro">${esc(d.treatsIntro)}</p>
      <ul class="dn-checks">
${check('i-coffee', 'Simple hospitality.', 'Never tied to referrals or <span class="nowrap">sign-ups</span>.')}
${check('i-gift', 'Modest by design.', 'Never gift cards, cash, free services or anything of real value.')}
${check('i-chat', 'We ask permission.', 'Will they host your stand? It is their call.')}
${check('i-pin', 'A visible spot.', 'If they say yes, we agree where your stand goes.')}
      </ul>
      <div class="owc-more">
        <p class="dg-k">For example</p>
        <ul class="ex-chips">
${d.treatExamples.map((t) => `          <li>${esc(t)}</li>`).join('\n')}
        </ul>
      </div>
      <p class="owc-more"><a class="textlink" href="/field-team#treats">More about our visits${ARROW}</a></p>
    </div>
  </div>
</section>`);

  // 3. the stand: our runner comes back to every yes, installs the custom QR and NFC stand and tests it
  out.push(`
<section class="section bg-paper" aria-labelledby="stand-h" id="stand">
  <div class="wrap own-split own-split-flip">
    <div class="own-split-art reveal">${scenes.tap}</div>
    <div class="reveal">
      <div class="rule" aria-hidden="true"></div>
      <p class="eyebrow">The stand</p>
      <h2 id="stand-h">Your stand, <em class="dn-line">on their counter.</em></h2>
      <p class="intro">Where they say yes, our runner comes back with your custom countertop stand.</p>
      <ul class="dn-checks">
${check('i-tap', 'QR code and NFC tap.', `A tap or a scan opens your ${SIGNUP} form.`)}
${check('i-box', 'In the agreed spot,', 'where people at the counter see it.')}
${check('i-check', 'Tested before we leave.', 'We make sure the tap and the scan work.')}
${check('i-no', 'No referral rewards.', `Nobody is paid per referral or per ${care ? 'patient' : 'customer'}.`)}
      </ul>
      <p class="owc-more"><a class="textlink" href="/referral-network#nfc">About the stand${ARROW}</a></p>
    </div>
  </div>
</section>`);

  // 4. getting to 20, then every month: batches of 20 until 20 hosts; how many say yes, and how fast, varies
  const steps = [
    ['i-pin', 'We pick 20 businesses', `Nearby businesses that see the same ${people} you do. Our team reviews each location.`],
    ['i-route', 'Then the next 20', 'Not at 20 yet? We pick 20 more. We stop when 20 different businesses show a tested stand.'],
    ['i-box', 'Up to 30 field stops a month', `Introductions, installations and <span class="nowrap">check-ins</span> all count. An installation counts as that host&rsquo;s visit for the month.`],
    ['i-check', 'Each active host, every month', 'Monthly visits start with the first installation. We bring breakfast and check that the stand is visible and working. We fill any open host spots.']
  ];
  out.push(`
<section class="section" aria-labelledby="month-h" id="month">
  <div class="wrap dn-how">
    <div class="dn-how-head reveal">
      <div class="rule" aria-hidden="true"></div>
      <p class="eyebrow">Getting to 20</p>
      <h2 id="month-h">We keep going <em class="dn-line">until 20 show your stand.</em></h2>
      <p class="intro">How many say yes, and how fast, varies. We don&rsquo;t promise clients, bookings or a timeline.</p>
    </div>
    <ol class="dn-steps reveal">
${steps.map(([i, h, p], n) => `      <li>
        <span class="dn-step-n" aria-hidden="true">0${n + 1}</span>
        <h3>${icon(i)}${h}</h3>
        <p>${p}</p>
      </li>`).join('\n')}
    </ol>
  </div>
</section>`);

  // 5. the price: the managed plan, billed at month-end and itemized (the example numbers stay on /#pricing)
  out.push(`
<section class="section bg-stone" aria-labelledby="plan-h" id="plan">
  <div class="wrap split">
    <div class="reveal">
      <div class="rule" aria-hidden="true"></div>
      <p class="eyebrow">Price</p>
      <h2 id="plan-h">One plan. <em class="dn-line">$600 a month.</em></h2>
      <p class="intro">Billed at month-end, with every line itemized.</p>
      <dl class="invoice">
        <div><dt>Managed plan</dt><dd>$600</dd></div>
        <div><dt>New stands that month</dt><dd>Your agreed price per stand</dd></div>
        <div><dt>Refreshments</dt><dd>Actual receipts, within your agreed budget</dd></div>
      </dl>
      <p class="owc-more"><a class="textlink" href="/#pricing">See pricing${ARROW}</a></p>
    </div>
    <div class="lv-card lv-full price-card reveal">
      <p class="lv-k">Managed plan</p>
      <h3>Our runner does it for you.</h3>
      <p class="plan-price"><strong>$600</strong> a month</p>
      <p class="plan-setup">Billed at month-end</p>
      <ul class="dn-checks">
        <li>${icon('i-check')}<span>A goal of 20 local hosts who serve the same customers</span></li>
        <li>${icon('i-check')}<span>Up to 30 field stops a month: introductions, installs and <span class="nowrap">check-ins</span></span></li>
        <li>${icon('i-check')}<span>Coffee, donuts or breakfast on introductions and monthly host visits</span></li>
        <li>${icon('i-check')}<span>Your stands installed, tested and checked monthly from placement</span></li>
        <li>${icon('i-check')}<span>Your portal: taps, scans and form <span class="nowrap">sign-ups</span> for each host</span></li>
      </ul>
      <a class="btn btn-light" href="/contact?about=${key}">Book a call</a>
    </div>
  </div>
</section>`);

  // 6. your portal, in words (no screenshots: the portal screens are on the home page, /#dashboard, and on /portals)
  out.push(`
<section class="section bg-paper" aria-labelledby="portal-h" id="portal">
  <div class="wrap">
    <div class="section-head center reveal">
      <div class="rule" aria-hidden="true"></div>
      <p class="eyebrow">Your portal</p>
      <h2 id="portal-h">Every host, <em class="dn-line">in your portal.</em></h2>
      <p class="intro">Your portal shows the taps, scans and sign-ups from each host. The counts never reward anyone. ${NOWRAP(esc(d.portalNote))}</p>
    </div>
    <ul class="cardgrid gt-keep reveal">
      <li>${icon('i-tap')}<h3>Taps and scans</h3><p>From the stand at each host business.</p></li>
      <li>${icon('i-doc')}<h3>Form <span class="nowrap">sign-ups</span></h3><p>Counted for each host business.</p></li>
      <li>${icon('i-track')}<h3>Bookings, when verified</h3><p>A booking shows only once it is verified.</p></li>
    </ul>${care ? `
    <div class="visit-words reveal">
      <p>${icon('i-lock')}<span><strong>For healthcare practices.</strong> We never receive patient records. The ${SIGNUP} form asks no health questions. We make no medical or health claims.</span></p>
      <a class="textlink" href="/faq#healthcare">Healthcare practices: how it works for you${ARROW}</a>
    </div>
    <p class="hipaa-line" data-flag="hipaaConfirmed" data-flag-text="hipaaText" hidden><span></span></p>` : ''}
    <p class="owc-more center reveal"><a class="textlink" href="/portals">See the portals${ARROW}</a></p>
  </div>
</section>`);

  // questions
  out.push(`
<section class="section bg-stone" aria-labelledby="questions-h" id="questions">
  <div class="wrap">
    <div class="fq-head">
      <h2 id="questions-h">Questions from ${noun} owners</h2>
      <a class="textlink" href="/faq">All questions${ARROW}</a>
    </div>
    <div class="faq dn-faq fq-more">
${d.faq.map((q) => {
    const todo = care && q.a.includes('reviewed for compliance') ? '      <!-- TODO: attorney review of courtesy program before publishing healthcare pages -->\n' : '';
    return `${todo}      <details>
        <summary>${esc(q.q)}<span class="sign" aria-hidden="true"></span></summary>
        <div class="answer"><p>${esc(q.a)}</p></div>
      </details>`;
  }).join('\n')}
    </div>
  </div>
</section>`);

  // next step
  out.push(`
<section class="section bg-ink pg-cta" aria-labelledby="cta-h">
  <div class="wrap">
    <div class="cta-inner reveal">
      <p class="eyebrow">Next step</p>
      <h2 id="cta-h">See the businesses <em class="dn-line">around your ${noun}.</em></h2>
      <p class="intro">On a 15-minute call, we&rsquo;ll show you the businesses we would visit near you.</p>
      <div class="actions"><a class="btn btn-light" href="/contact?about=${key}">Book a 15-minute call</a></div>
    </div>
  </div>
</section>
</main>`);
  const html = out.join('\n');
  // no /pricing links (the price lives at /#pricing) and no placeholder text, visible or in a comment
  if (/href="\/pricing|\?about=pricing|\[[A-Z][A-Z :,'-]+\]/.test(html)) throw new Error(`${d.slug}: a pricing link or placeholder text in the page`);
  // December 2, 2026: the managed plan only. No other price, no phone number, no old portal screenshots, no old offer
  if (/\$\s?(?!600\b)\d|href="tel:|331-271-6851/.test(html)) throw new Error(`${d.slug}: a price other than $600, or the phone number`);
  if (/portal[23]-|\btrial\b|neighbou?rhood plan|community plan|\b(5|five) businesses\b|\bper route\b|\b(your|our) team visits\b|tap-to-schedule|treats for staff|guarantee|refund|\bsamples?\b|[–—]|&[mn]dash;/i.test(html)) throw new Error(`${d.slug}: the old offer, an old portal screenshot, "sample" or a dash in the page`);
  return html;
}

export function renderPage(d) {
  const s = shell.cache || (shell.cache = shell());
  const body = main(d);
  const used = [...new Set([...body.matchAll(/href="#(i-[\w-]+)"/g)].map((m) => m[1]))].sort();
  for (const id of used) if (!s.symbols.has(id)) throw new Error(`no sprite symbol ${id}`);
  const url = `/industries/${d.slug}`;
  const title = esc(d.title);
  const desc = esc(d.description);
  return `<!doctype html>
<html lang="en" data-contact-email="mustafa@ouroptimization.com">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${desc}">
<meta name="theme-color" content="#F3F6F2">
<link rel="icon" href="/assets/owo-favicon.ico" sizes="16x16 32x32 48x48">
<link rel="icon" type="image/png" sizes="32x32" href="/assets/owo-icon-32.png">
<link rel="icon" type="image/png" sizes="16x16" href="/assets/owo-icon-16.png">
<link rel="apple-touch-icon" href="/assets/owo-apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest?v=owc1">
<link rel="canonical" href="${ORIGIN}${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Local Impressions">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:url" content="${ORIGIN}${url}">
<meta property="og:image" content="${ORIGIN}/assets/img/og-network.jpg?v=2">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${s.ogAlt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${desc}">
<meta name="twitter:image" content="${ORIGIN}/assets/img/og-network.jpg?v=2">
<link rel="preload" href="/assets/fonts/plus-jakarta-sans-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css">
${s.headScript}
${s.ld}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>

<svg class="sprite" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
${used.map((id) => s.symbols.get(id)).join('\n')}
</svg>

${s.header}

${body}

${s.footer}

<script src="/assets/site-config.js" defer></script>
<script src="/assets/site.js" defer></script>
</body>
</html>
`;
}

/* ---------- the home page's Industries cards ---------- */
export function renderCards(list) {
  return list.map((d) => `      <li><a class="ind-card" href="/industries/${d.slug}"><span class="ind-card-name">${esc(d.name)}</span><span class="ind-card-text">${esc(d.cardBlurb)}</span><span class="ind-card-go">See how it works for you${ARROW}</span></a></li>`).join('\n');
}
const CARDS_START = '<!-- industries:start (built by tools/build-industries.mjs; edit tools/industries/*.json) -->';
const CARDS_END = '<!-- industries:end -->';

export function build({ check = false } = {}) {
  shell.cache = shell();
  const list = loadIndustries();
  const outputs = new Map();
  for (const d of list) outputs.set(`industries/${d.slug}.html`, renderPage(d));
  const index = read('index.html');
  const a = index.indexOf(CARDS_START), b = index.indexOf(CARDS_END);
  if (a < 0 || b < a) throw new Error('index.html: the industries markers are missing');
  outputs.set('index.html', index.slice(0, a + CARDS_START.length) + '\n' + renderCards(list) + '\n      ' + index.slice(b));
  const stale = [];
  for (const [file, html] of outputs) {
    const path = new URL(file, ROOT);
    const now = existsSync(path) ? readFileSync(path, 'utf8') : null;
    if (now === html) continue;
    stale.push(file);
    if (!check) { mkdirSync(new URL('industries/', ROOT), { recursive: true }); writeFileSync(path, html); }
  }
  return { list, stale };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  const { list, stale } = build({ check });
  if (check && stale.length) { console.error('Out of date (run node tools/build-industries.mjs):\n  ' + stale.join('\n  ')); process.exit(1); }
  console.log(`${list.length} industries; ${check ? 'all pages up to date' : stale.length ? 'wrote ' + stale.join(', ') : 'nothing changed'}.`);
  console.log('Towns for titles and descriptions: ' + TOWNS.join(', ') + '.');
}
