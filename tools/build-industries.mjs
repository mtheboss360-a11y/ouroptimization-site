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
const TOWNS = ['Franklin Park', 'Oak Brook', 'Lombard', 'Elmhurst', 'Naperville', 'Downers Grove', 'Hinsdale'];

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

/* ---------- the focused template (November 23, 2026; the med spa page first) ----------
   The home page's beats, for one kind of business, after the hero: 2. who shares your clients (#partners), 3. who we
   never connect you with (#never), 4. how the connection is made (#visits), 5. what you see (#see, the portal in words),
   then the questions and the call. No visit scenes, no portal screenshot and no demo figures: those live on the home page. The page-specific words come from the data (people,
   partners and their icons, competitors, treatsIntro, treatExamples, portalNote); every line about the agreement, the
   exclusivity and the treats is written here once, in the words of terms.html and /referral-network#agreement:
   one of your kind is a commitment ("agrees to promote") and holds when our team visits; the coffee and treats sit in
   their own block, with no word about referrals or sign-ups. */
const NOWRAP = (h) => h.replace(/\b([A-Za-z]+(?:-[A-Za-z]+)+)\b/g, '<span class="nowrap">$1</span>');
function focusedBeats(d) {
  const care = d.healthcare;
  const people = esc(d.people);
  const noun = esc(d.noun);
  const out = [];

  // 2. who shares your clients: the six kinds of business, each with its icon and one plain line
  out.push(`
<section class="section bg-paper" aria-labelledby="partners-h" id="partners">
  <div class="wrap">
    <div class="section-head center reveal">
      <p class="eyebrow">Who shares your ${people}</p>
      <h2 id="partners-h">Same ${people}, <em class="dn-line">different businesses.</em></h2>
      <p class="intro">${esc(d.partnersIntro)}</p>
    </div>
    <ul class="cardgrid icon-side share-types reveal">
${d.partners.map((p) => `      <li>${icon(p.icon)}<h3>${esc(p.name)}</h3><p>${NOWRAP(esc(p.why))}</p></li>`).join('\n')}
    </ul>
  </div>
</section>`);

  // 3. who we never connect you with: no competitors, one of your kind (when our team visits), you approve every name
  const never = [
    ['i-no', 'No competitors', `We never put ${esc(d.competitors)} on your route.`],
    ['i-shield', `One ${noun}, yours`, `When our team visits, each partner agrees to promote one ${noun}, yours, for as long as you are a client.`],
    ['i-check', 'You approve every name', 'You approve the list before any visit, and you can cross any business off it. We skip any business you already work with unless you ask.']
  ];
  out.push(`
<section class="section bg-stone" aria-labelledby="never-h" id="never">
  <div class="wrap">
    <div class="section-head center reveal">
      <p class="eyebrow">Never a competitor</p>
      <h2 id="never-h">Who we never <em class="dn-line">connect you with.</em></h2>
      <p class="intro">Your partners share your ${people}, not your services. Here is how we keep it that way.</p>
    </div>
    <ul class="cardgrid never-cards reveal">
${never.map(([i, h, p]) => `      <li>${icon(i)}<h3>${h}</h3><p>${p}</p></li>`).join('\n')}
    </ul>
    <p class="owc-more center reveal"><a class="textlink" href="/referral-network#agreement">What the partner agreement says${ARROW}</a></p>
  </div>
</section>`);

  // 4. how the connection is made: the coffee and treats in their own block, then what every visit brings
  const SIGNUP = '<span class="nowrap">sign-up</span>';
  const cards = [
    ['i-tap', 'A <span class="nowrap">tap-to-schedule</span> card for each staff member', `Every staff member we meet gets a personal card with an NFC tag and a QR code. A tap or a scan opens your <span class="nowrap">first-visit</span> offer and a short ${SIGNUP} form.`],
    ['i-doc', 'A <span class="nowrap">one-page</span> partner agreement', `Every partner signs one. Each side promotes the other. Nobody is paid per referral or per ${care ? 'patient' : 'customer'}.${care ? '' : ' Partners never see who signed up.'}`],
    ...(care ? [['i-lock', 'No patient records, ever', `We never receive patient records, and partners never see who signed up. The ${SIGNUP} form asks no health questions.`]] : []),
    ['i-track', 'Every visit in your portal', 'Your portal logs each visit.']
  ];
  out.push(`
<section class="section" aria-labelledby="visits-h" id="visits">
  <div class="wrap">
    <div class="section-head center reveal">
      <p class="eyebrow">How the connection is made</p>
      <h2 id="visits-h">In person, <em class="dn-line">every month.</em></h2>
      <p class="intro">When our team visits, we go to every business on your route each month. Here is what happens on each visit.</p>
    </div>
    <div class="ind-treats visit-treats reveal">
      <h3>Coffee and treats</h3>
      <p>${esc(d.treatsIntro)}</p>
      <ul class="ex-chips">
${d.treatExamples.map((t) => `        <li>${esc(t)}</li>`).join('\n')}
      </ul>
      <p class="ind-modest">We keep it modest: coffee, pastries and snacks. Never gift cards, cash, free services or anything of real value.</p>
      <a class="textlink" href="/field-team#treats">More about our visits${ARROW}</a>
    </div>
    <ul class="cardgrid icon-side ind-visit-cards reveal">
${cards.map(([i, h, p, more]) => `      <li>${icon(i)}<h3>${h}</h3><p>${p}</p>${more || ''}</li>`).join('\n')}
    </ul>${care ? `
    <div class="visit-words reveal">
      <p>${icon('i-pen')}<span><strong>Your words only.</strong> We make no medical or health claims. We describe your services only in words you approve.</span></p>
      <a class="textlink" href="/faq#healthcare">Healthcare practices: how it works for you${ARROW}</a>
    </div>
    <p class="hipaa-line" data-flag="hipaaConfirmed" data-flag-text="hipaaText" hidden><span></span></p>` : ''}
  </div>
</section>`);

  // 5. what you see: the portal, in words (no screenshot and no demo figures; those live on the home page)
  out.push(`
<section class="section bg-stone" aria-labelledby="see-h" id="see">
  <div class="wrap">
    <div class="section-head center reveal">
      <p class="eyebrow">What you see</p>
      <h2 id="see-h">Every stop, <em class="dn-line">every ${SIGNUP}.</em></h2>
      <p class="intro">Your portal shows every route, every stop, the staff we met and every ${SIGNUP}. ${NOWRAP(esc(d.portalNote))}${care ? ' <span class="nowrap">Sign-ups</span> show how your campaign is doing and are never used to reward anyone.' : ''}</p>
    </div>
    <p class="owc-more center reveal"><a class="textlink" href="/portals">See the three portals${ARROW}</a></p>
  </div>
</section>`);
  return out.join('\n');
}

/* ---------- the page template ---------- */
function main(d) {
  const key = d.aboutKey;
  const care = d.healthcare;
  const neighbors = d.partners.slice(0, 3).map((p) => p.name.toLowerCase());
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
        <li>${icon('i-coffee')}<span><b>Treats for Staff</b> on every visit.</span></li>
        <li>${icon('i-track')}<span><b>Your portal:</b> every stop and every sign-up.</span></li>
        <li>${icon('i-check')}<span><b>You approve</b> every business before we visit.</span></li>
      </ul>
    </aside>
  </div>
</section>`);

  // a focused page (November 23, 2026; the med spa page first) tells its story in the home page's beats: see focusedBeats
  if (d.focused === true) out.push(focusedBeats(d));
  else {
    // who shares your customers
    out.push(`
<section class="section bg-paper" aria-labelledby="partners-h" id="partners">
  <div class="wrap">
    <div class="section-head reveal">
      <p class="eyebrow">Who shares your customers</p>
      <h2 id="partners-h">Businesses near you <em class="dn-line">that know your customers.</em></h2>
      <p class="intro">${esc(d.partnersIntro)}</p>
    </div>
    <ul class="cardgrid ind-partners reveal">
${d.partners.map((p) => `      <li><h3>${esc(p.name)}</h3><p>${esc(p.why)}</p></li>`).join('\n')}
    </ul>
    <p class="ind-excl reveal">${icon('i-shield')}<span>${esc(d.exclusivity)} <a href="/referral-network#agreement">How the agreement works</a>.</span></p>
  </div>
</section>`);

    // the visits: one line here; the Field Team page tells the whole visit
    const scenes = shell.cache.scenes;
    out.push(`
<section class="section" aria-labelledby="visits-h" id="visits">
  <div class="wrap">
    <div class="section-head center reveal">
      <p class="eyebrow">In person</p>
      <h2 id="visits-h">Coffee, treats <em class="dn-line">and a real hello.</em></h2>
      <p class="intro">${esc(d.treatsIntro)}</p>
    </div>
    <ul class="own-scenes reveal">
      <li>${scenes.treats}
        <h3>Treats for Staff</h3></li>
      <li>${scenes.chat}
        <h3>Real people, in person</h3></li>
      <li>${scenes.tap}
        <h3>A digital <span class="nowrap">sign-up</span> sheet for every business</h3></li>
    </ul>
    <div class="ind-treats reveal">
      <p class="dg-k">What we bring</p>
      <ul class="ex-chips">
${d.treatExamples.map((t) => `        <li>${esc(t)}</li>`).join('\n')}
      </ul>
      <p class="ind-modest">Modest by design: coffee, pastries and snacks. Never gift cards, cash, free services or anything of real value.</p>
      <p class="owc-more"><a class="textlink" href="/field-team">More about our visits${ARROW}</a></p>
    </div>
  </div>
</section>`);

    // the portal: who calls the sign-ups, in one or two lines; How it works shows the whole portal
    const measure = care ? ' Sign-ups show how your campaign is doing and are never used to reward anyone.' : '';
    out.push(`
<section class="section bg-paper" aria-labelledby="portal-h" id="portal">
  <div class="wrap ind-portal">
    <div class="reveal">
      <p class="eyebrow">Your client portal</p>
      <h2 id="portal-h">Every stop and every sign-up, <em class="dn-line">in one place.</em></h2>
      <p class="intro">${esc(d.portalNote + measure)}</p>
      <p class="owc-more"><a class="textlink" href="/referral-network#dashboard">See everything in the portal${ARROW}</a></p>
    </div>
    <figure class="ind-shot reveal">
      <div class="pt-browser"><div class="pt-bar" aria-hidden="true"><span></span><span></span><span></span><span class="pt-url">ournetworkportal.com</span></div>${resultsPicture("Screenshot of the client portal: the totals for five routes: stops visited, stops still to visit, referral cards handed out, staff sign-ups, bookings by the front desk and businesses that joined.")}</div>
      <figcaption>Activity and results, as the campaign runs.</figcaption>
    </figure>
  </div>
</section>`);

    // good to know (healthcare: the protections)
    const noteIcons = ['i-doc', 'i-shield', 'i-pen'];
    out.push(`
<section class="section" aria-labelledby="notes-h" id="good-to-know">
  <div class="wrap">
    <div class="section-head reveal">
      <p class="eyebrow">${care ? 'For healthcare practices' : 'Good to know'}</p>
      <h2 id="notes-h">${esc(d.notesTitle)}</h2>
    </div>
    <ul class="cardgrid owc-comply reveal">
${d.notes.map((n, i) => `      <li>${icon(noteIcons[i])}<h3>${esc(n.title)}</h3><p>${esc(n.text)}</p></li>`).join('\n')}
    </ul>${care ? `
    <p class="hipaa-line" data-flag="hipaaConfirmed" data-flag-text="hipaaText" hidden><span></span></p>` : ''}
  </div>
</section>`);
  }

  // questions
  out.push(`
<section class="section bg-paper" aria-labelledby="questions-h" id="questions">
  <div class="wrap">
    <div class="fq-head">
      <h2 id="questions-h">Questions from ${esc(d.noun)} owners</h2>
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
      <h2 id="cta-h">See the businesses <em class="dn-line">around your ${esc(d.noun)}.</em></h2>
      <p class="intro">On a 15-minute call, we&rsquo;ll show you the businesses we would visit near you.</p>
      <div class="actions"><a class="btn btn-light" href="/contact?about=${key}">Book a 15-minute call</a></div>
    </div>
  </div>
</section>
</main>`);
  const html = out.join('\n');
  // November 22, 2026: no pricing links and no placeholder text, visible or in a comment
  if (/href="\/pricing|\?about=pricing|\[[A-Z][A-Z :,'-]+\]/.test(html)) throw new Error(`${d.slug}: a pricing link or placeholder text in the page`);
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
<meta property="og:image" content="${ORIGIN}/assets/img/og-network.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${s.ogAlt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${desc}">
<meta name="twitter:image" content="${ORIGIN}/assets/img/og-network.jpg">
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
