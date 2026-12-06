// Builds the industry landing pages (industries/<slug>.html) and the industry directory from one
// template and one data file per industry (tools/industries/<slug>.json).
//
//   node tools/build-industries.mjs           write the pages
//   node tools/build-industries.mjs --check   exit 1 if any page on disk differs from what the data would build
//
// The site has no build step on Netlify: run this locally after editing the data, and commit its output.
// The header, footer, head script and structured data are copied from index.html, so every page stays identical
// to the rest of the site. Nothing here is time-based: the same data always builds the same bytes.
//
// December 2, 2026: one template for all eight pages, the managed plan. Our runner visits nearby businesses that share
// the client's customers (never a competitor) with coffee, asks permission, and places the client's custom QR and NFC
// countertop stand in a visible spot.
// December 3, 2026: short sales pages that lead to a call. No price (the owner keeps it for the call), no step-by-step
// operating detail (the FAQ answers it once): the hero, the six kinds of nearby host business, what we do in four lines,
// one or two questions and the call. The data holds only what differs by industry.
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
  const need = ['slug', 'order', 'name', 'noun', 'people', 'competitors', 'healthcare', 'title', 'description', 'h1', 'h1Em',
    'intro', 'partners', 'faq', 'aboutKey', 'aboutText'];
  // the old offer's blocks (the "focused" and "full" templates, the notes and the "When our team visits" exclusivity line)
  // came off on December 2, 2026; the card blurb, the partners intro, the treat examples and the portal note on
  // December 3, 2026 (the directory uses examples from the six partner types)
  const RETIRED = ['focused', 'notesTitle', 'notes', 'exclusivity', 'cardBlurb', 'partnersIntro', 'treatsIntro', 'treatExamples', 'portalNote'];
  for (const d of list) {
    for (const k of need) if (d[k] === undefined || d[k] === '') problems.push(`${d.slug}: missing ${k}`);
    for (const k of RETIRED) if (k in d) problems.push(`${d.slug}: ${k} is retired (December 3, 2026: the short template)`);
    if (!/^[a-z0-9-]+$/.test(d.slug || '')) problems.push(`${d.slug}: bad slug`);
    if ((d.partners || []).length !== 6) problems.push(`${d.slug}: needs exactly 6 partners`);
    // partner icons are optional, but all six or none (with icons the cards use the home page's icon layout)
    const icons = (d.partners || []).filter((p) => 'icon' in p).length;
    if (icons && icons !== 6) problems.push(`${d.slug}: give all six partners an icon, or none`);
    if (icons) for (const p of d.partners) if (!/^i-[a-z]+$/.test(p.icon || '')) problems.push(`${d.slug}: ${p.name} needs an icon (a sprite id such as i-gym)`);
    if (/^another |^a /.test(d.competitors || '') === false) problems.push(`${d.slug}: competitors reads after "We never place your stand at" (start with "another")`);
    const questions = (d.faq || []).length;
    if (questions < 1 || questions > 2) problems.push(`${d.slug}: needs 1 or 2 questions (the rest are on /faq)`);
    const t = d.title || '';
    if (t.length < 15 || t.length > 70 || !t.endsWith(' | Local Impressions')) problems.push(`${d.slug}: title "${t}" (${t.length})`);
    const desc = esc(d.description || '');
    if (desc.length < 70 || desc.length > 175) problems.push(`${d.slug}: description is ${desc.length} characters as HTML (70-175)`);
    if (TOWNS.filter((x) => (d.description || '').includes(x)).length < 2) problems.push(`${d.slug}: the description names fewer than two towns`);
    const all = JSON.stringify(d);
    if (/[–—]/.test(all)) problems.push(`${d.slug}: an em or en dash`);
    if (/courtesy|complimentary|gift card|testimonial/i.test(all)) problems.push(`${d.slug}: a retired or forbidden word`);
    // December 3, 2026: no price at all (the owner discusses it on the call). The old offer stays out: the trial, the
    // Neighborhood and Community plans, guarantees and refunds, 5 businesses per route, 1 or 2 routes, the "Your team
    // visits / Our team visits" levels, the tap-to-schedule staff card and Treats for Staff.
    // No placeholders, no "sample", and the home hero's line stays on the home page.
    if (/\$\s?\d|\btrial\b|first-month|neighbou?rhood plan|community plan|\bplans\b|founding|guarantee|money back|refund|30[- ]day|minimum term|month to month|at no charge|no extra cost|included in your|outsourced|boots on the ground|whether or not/i.test(all)) problems.push(`${d.slug}: a price, the old offer's terms, the old slogan or a line that belongs on another page`);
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
  const header = take(/<header class="site-header"[\s\S]*?<\/header>/, 'header').replaceAll(' aria-current="page"', '')
    .replaceAll('href="/industries"', 'href="/industries" aria-current="true"');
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
  // December 3, 2026: one clay scene (the coffee at a front desk), at the width of the two-column split it sits in
  const wide = (h) => h.replaceAll('(min-width:900px) 360px', '(min-width:900px) 480px');
  return { header, footer, headScript, ld, ogAlt, scenes: { treats: wide(scene('treats')) }, symbols };
}

const icon = (id) => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
const ARROW = icon('i-arrow');

/* ---------- the page template (December 3, 2026: a short page that leads to a call) ----------
   After the hero (one call to book): 1. who we introduce you to (#partners: the six kinds of nearby host business from
   the data, and never a competitor), 2. what we do (#visits: the coffee scene; the introduction, the stand with
   permission, the monthly visit and the portal, in four lines; 20 hosts is a goal), then one or two questions and the
   call. No price and no operating detail: /faq answers those once.
   The coffee is hospitality for the host's staff: no line ever ties it to referrals, sign-ups or results.
   How many businesses say yes, and how fast, varies: no line here promises clients, bookings or a timeline. */
const NOWRAP = (h) => h.replace(/\b([A-Za-z]+(?:-[A-Za-z]+)+)\b/g, '<span class="nowrap">$1</span>');
const check = (i, b, rest) => `        <li>${icon(i)}<span><b>${b}</b> ${rest}</span></li>`;

function main(d) {
  const key = d.aboutKey;
  const care = d.healthcare;
  const noun = esc(d.noun);
  const people = esc(d.people);
  const competitors = esc(d.competitors);
  const scenes = shell.cache.scenes;
  const out = [];
  out.push(`<main id="main" class="dn-page ind-page" tabindex="-1">`);
  out.push(`<!-- ===== Industry page: built by tools/build-industries.mjs from tools/industries/${d.slug}.json. Edit the data, then run node tools/build-industries.mjs ===== -->`);
  if (care) out.push(`<!-- TODO: attorney review of courtesy program before publishing healthcare pages -->`);

  // hero: one call to book
  out.push(`<section class="pg-hero pg-hero-text ind-hero" aria-labelledby="pg-h">
  <div class="wrap">
    <div class="pg-hero-copy">
      <nav class="pg-crumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li><a href="/industries">Industries</a></li><li><span aria-current="page">${esc(d.name)}</span></li></ol></nav>
      <h1 id="pg-h">${esc(d.h1)} <em class="dn-line">${esc(d.h1Em)}</em></h1>
      <p class="intro">${esc(d.intro)}</p>
      <div class="actions">
        <a class="btn btn-primary" href="/contact?about=${key}">Request a 15-minute call</a>
      </div>
    </div>
  </div>
</section>`);

  // 1. who we introduce you to: the six kinds of host business (with icons, the home page's icon layout), then never a
  // competitor (on the healthcare pages, the healthcare question says who is never paid, in its reviewed words)
  const icons = d.partners.every((p) => p.icon);
  out.push(`
<section class="section bg-paper" aria-labelledby="partners-h" id="partners">
  <div class="wrap">
    <div class="section-head center reveal">
      <p class="eyebrow">Your neighbors</p>
      <h2 id="partners-h">Same ${people}, <em class="dn-line">different businesses.</em></h2>
    </div>
    <ul class="cardgrid ${icons ? 'icon-side share-types' : 'ind-partners'} reveal">
${d.partners.map((p) => `      <li>${icons ? icon(p.icon) : ''}<h3>${esc(p.name)}</h3><p>${NOWRAP(esc(p.why))}</p></li>`).join('\n')}
    </ul>
    <div class="visit-words reveal">
      <p>${icon('i-no')}<span><strong>Never a competitor.</strong> We never place your stand at ${competitors}.${care ? '' : ' Nobody is paid per referral or per customer.'}</span></p>
    </div>
  </div>
</section>`);

  // 2. what we do, in four lines: the introduction (the coffee is hospitality for the staff), the stand with permission,
  // the monthly visit and the portal. 20 hosts is a goal, never a promise.
  out.push(`
<section class="section" aria-labelledby="visits-h" id="visits">
  <div class="wrap own-split">
    <div class="own-split-art reveal">${scenes.treats}</div>
    <div class="reveal">
      <div class="rule" aria-hidden="true"></div>
      <p class="eyebrow">What we do</p>
      <h2 id="visits-h">Coffee first. <em class="dn-line">Then your stand.</em></h2>
      <p class="intro">Our goal is 20 hosts. How many say yes, and how fast, varies.</p>
      <ul class="dn-checks">
${check('i-coffee', 'An introduction in person.', 'Our runner brings the staff coffee.')}
${check('i-tap', 'Your stand, with permission.', 'Visitors tap or scan it to request a callback.')}
${check('i-check', 'Back every month.', 'We revisit each active host.')}
${check('i-track', 'Your portal.', 'Taps and scans from each host. Bookings only when verified.')}
      </ul>
    </div>
  </div>
</section>`);

  // questions (on the healthcare pages, the reviewed healthcare answer from the data, then the hidden HIPAA line; the
  // patient records answer is on /faq#healthcare)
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
    </div>${care ? `
    <p class="hipaa-line" data-flag="hipaaConfirmed" data-flag-text="hipaaText" hidden><span></span></p>` : ''}
  </div>
</section>`);

  // the call
  out.push(`
<section class="section bg-ink pg-cta" aria-labelledby="cta-h">
  <div class="wrap">
    <div class="cta-inner reveal">
      <h2 id="cta-h">See the businesses we would visit <em class="dn-line">around your ${noun}.</em></h2>
      <div class="actions"><a class="btn btn-light" href="/contact?about=${key}">Request a 15-minute call</a></div>
    </div>
  </div>
</section>
</main>`);
  const html = out.join('\n');
  // no pricing links and no placeholder text, visible or in a comment
  if (/href="\/pricing|href="\/#pricing|\?about=pricing|\[[A-Z][A-Z :,'-]+\]/.test(html)) throw new Error(`${d.slug}: a pricing link or placeholder text in the page`);
  // December 3, 2026: no price at all (the owner discusses it on the call), no phone number
  if (/\$\s?\d|href="tel:|331-271-6851/.test(html)) throw new Error(`${d.slug}: a price, or the phone number`);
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
<meta property="og:image" content="${ORIGIN}/assets/img/og-referral-stand.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${s.ogAlt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${desc}">
<meta name="twitter:image" content="${ORIGIN}/assets/img/og-referral-stand.jpg">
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

/* Each directory entry uses the first two partner types from its own profile. */
export function renderCards(list) {
  return list.map((d) => {
    const examples = d.partners.slice(0, 2).map((partner) => esc(partner.name)).join(' &middot; ');
    return `      <li><a class="ind-card" href="/industries/${d.slug}" aria-labelledby="${d.slug}-name" aria-describedby="${d.slug}-examples"><span class="ind-card-name" id="${d.slug}-name">${esc(d.name)}</span><span class="ind-examples" id="${d.slug}-examples">${examples}</span></a></li>`;
  }).join('\n');
}
const CARDS_START = '<!-- industries:start (built by tools/build-industries.mjs; edit tools/industries/*.json) -->';
const CARDS_END = '<!-- industries:end -->';

export function build({ check = false } = {}) {
  shell.cache = shell();
  const list = loadIndustries();
  const outputs = new Map();
  for (const d of list) outputs.set(`industries/${d.slug}.html`, renderPage(d));
  const directory = read('industries.html');
  const a = directory.indexOf(CARDS_START), b = directory.indexOf(CARDS_END);
  if (a < 0 || b < a) throw new Error('industries.html: the directory markers are missing');
  outputs.set('industries.html', directory.slice(0, a + CARDS_START.length) + '\n' + renderCards(list) + '\n      ' + directory.slice(b));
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
