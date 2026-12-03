// The home page, section by section, and the plan on the inner pages (Field Team, How it works, the FAQ).
// December 2, 2026: the $600 managed plan (the owner's offer). The home page: 1. the hero (the owner's line, the stand
// and the field service in a few words, the price), 2. how it works in five steps (#how), 3. the price (#pricing: the
// plan, the month-end invoice with the owner's labelled example, and software only, separate and smaller), 4. who shares
// your customers (#industries, production's section), 5. what we never do (#never), 6. your portal (#dashboard, with the
// gallery slot that waits for the verified portal screenshots), then the call (#book).
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { read, text, attr, tags, byId, mainOf, links, slot, sentences, NEGATION, SLOGAN, OG_ALT, OLD_SHOTS, ROOT } from './html.mjs';

const html = read('index.html');
const main = mainOf(html);
const head = html.slice(0, html.indexOf('</head>'));
const sec = (id, src = html) => {
  const s = byId(src, id);
  assert.ok(s, `#${id} exists`);
  return s;
};
const meta = (attrName, name) => { const t = tags(head, 'meta').find((m) => attr(m, attrName) === name); return t ? attr(t, 'content') : null; };
const count = (hay, needle) => hay.split(needle).length - 1;
const items = (ul) => [...ul.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
const h3s = (s) => [...s.matchAll(/<h3\b[^>]*>([\s\S]*?)<\/h3>/g)].map((m) => text(m[1]));

describe('home: order, head and hero', () => {
  test('the sections in order (December 2, 2026): how it works, pricing, who shares your customers, what we never do, your portal, the call', () => {
    const ids = [...main.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<section\b[^>]*\sid="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(ids, ['how', 'pricing', 'industries', 'never', 'dashboard', 'book'], 'the portal section keeps production\'s #dashboard (other pages link /#dashboard; site.js sends /#portal there)');
    for (const gone of ['in-person', 'levels', 'network', 'treats', 'compliance']) assert.ok(!byId(main, gone), `#${gone}: the old beats are gone`);
    const heroAt = main.indexOf('class="hero-orb"');
    assert.ok(heroAt >= 0 && heroAt < main.indexOf('id="how"'), 'the hero comes first');
  });
  test('the title, the share titles, the descriptions (the price, the stand, the runner) and the share image alt', () => {
    const title = 'Local Impressions | Boots on the Ground for Your Local Business';
    assert.equal(text(/<title>([\s\S]*?)<\/title>/.exec(head)[1]), title);
    assert.equal(meta('property', 'og:title'), title);
    assert.equal(meta('name', 'twitter:title'), title);
    const desc = '$600 a month for up to 30 field stops. We introduce your business to local hosts, install QR and NFC stands, and visit each host monthly as we build toward 20.';
    for (const [a, n] of [['name', 'description'], ['property', 'og:description'], ['name', 'twitter:description']]) assert.equal(meta(a, n), desc, n);
    assert.ok(desc.length <= 165);
    assert.equal(meta('property', 'og:image'), 'https://ouroptimization.com/assets/img/og-network.jpg?v=2', 'a new URL, so share caches fetch the new line');
    assert.equal(meta('property', 'og:image:alt'), OG_ALT);
    const ld = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(head)[1]);
    assert.equal(ld.slogan, SLOGAN);
    assert.equal(ld.makesOffer.priceSpecification.price, 600);
    assert.deepEqual(ld.alternateName, ['Our Local Network', 'Our Wellness Network'], 'the old names stay only as alternate names (November 24, 2026: Local Impressions)');
    assert.equal(count(html, 'Our Local Network'), 1, 'only in alternateName');
    assert.equal(count(html, 'Our Wellness Network'), 1, 'only in alternateName');
  });
  test('the hero: the owner\'s line, the stand and the runner in a few words, the price, two buttons and the three stand photos', () => {
    const hero = /<section class="hero-orb"[\s\S]*?<\/section>/.exec(main)[0];
    assert.match(hero, /<h1 id="hero-h">Boots on the ground <em>for your local business\.<\/em><\/h1>/, 'the owner\'s line, as the headline');
    assert.equal(count(text(main), SLOGAN), 1, 'the line once in the page copy');
    assert.match(hero, /<p class="lede">We introduce your business to nearby businesses that share your customers\. When a host agrees, our runner installs your QR and NFC stand and visits monthly\. The goal is 20 active hosts\.<\/p>/);
    assert.match(hero, /<p class="hero-price"><strong>\$600 a month\.<\/strong> Billed at month-end\.<\/p>/);
    assert.deepEqual(links(hero).filter((l) => /class="btn/.test(l.tag)).map((l) => [l.text, l.href]), [['Book a call', '/contact?about=managed'], ['See pricing', '#pricing']]);
    const photos = ['salon', 'bakery', 'medspa'];
    assert.deepEqual(links(hero).filter((l) => !/class="btn/.test(l.tag)).map((l) => l.href), photos.map((n) => `/assets/img/display-${n}.png`), 'the other links open the full-size photos');
    for (const n of photos) assert.ok(existsSync(new URL(`./assets/img/display-${n}.png`, ROOT)), n);
    assert.equal(tags(hero, 'img').length, 3);
    for (const img of tags(hero, 'img')) assert.ok(attr(img, 'alt').length > 40, 'each photo is described');
    assert.match(hero, /<figcaption>Stands we have made for local businesses\.<\/figcaption>/);
    assert.doesNotMatch(text(hero), /Devon|30 clients|tap-to-schedule|Marcus|staff reached|booked/i, 'no example card');
    assert.doesNotMatch(hero, /proof-row|proof-one|hero-lv/);
  });
  test('the half orb the owner picked (assets/home-orb.js): one canvas, your business at its gold centre, illustrated owners clear of the words', () => {
    const hero = /<section class="hero-orb"[\s\S]*?<\/section>/.exec(main)[0];
    assert.equal(tags(hero, 'canvas').length, 1);
    assert.equal(attr(tags(hero, 'canvas')[0], 'id'), 'orb');
    assert.match(html, /<script src="\/assets\/home-orb\.js" defer><\/script>/);
    for (const f of ['assets/home-wave.js', 'assets/network-orb.js']) assert.ok(!existsSync(new URL(f, ROOT)), f);
    assert.doesNotMatch(html, /home-wave|hero-wave|id="wave"/);
    const js = read('assets/home-orb.js');
    assert.match(js, /const clinic = \{ label: 'Your business'/);
    for (const b of ['Gym', 'Hair salon', 'Yoga studio', 'Boutique', 'Physical therapy', 'Nail salon']) assert.match(js, new RegExp(`label: '[A-Z][a-z]+ · ${b}'`), b);
    assert.match(js, /querySelectorAll\('h1, \.lede, \.actions/, 'the owners keep clear of the words');
    assert.match(js, /prefers-reduced-motion: reduce/);
    assert.match(js, /sessionStorage/, 'the network builds once per visit');
    assert.doesNotMatch(js, /https?:\/\/|import /, 'no libraries and no outside requests');
    assert.match(read('assets/site.css'), /\.hero-orb\{[^}]*--rose:var\(--gold\)/, 'the centre is the brand gold');
  });
});

describe('home: the copy rules', () => {
  const t = text(main);
  test('no "Level 1" or "Level 2" and none of the old two team levels anywhere on the page, comments included', () => {
    assert.doesNotMatch(html, /Level\s*[12]|about=level-/i);
    assert.doesNotMatch(html, /Your team visits|Our team visits|Your team or ours/i);
  });
  test('no em or en dashes, never the word sample, no legal wording; "guarantee" only to say we do not give one', () => {
    assert.doesNotMatch(html, /[–—]|&[mn]dash;|&#821[12];/);
    assert.doesNotMatch(html, /sample/i);
    assert.doesNotMatch(t, /compliant|legal|lawful|attorney|HIPAA|medical director/i);
    for (const s of sentences(main).filter((x) => /guarantee/i.test(x))) assert.match(s, NEGATION, s);
  });
  test('the phone number only in the closing call', () => {
    const outside = main.replace(byId(main, 'book'), '');
    assert.doesNotMatch(outside, /tel:|331-271-6851|\(331\)/);
  });
  test('the coffee, donuts or breakfast are for the host\'s staff, and nobody is paid per referral', () => {
    assert.match(t, /Every first visit starts with coffee, donuts or breakfast for the staff\./);
    assert.match(t, /Nobody is paid per referral, per customer or per staff member\./);
  });
});

describe('home: 2. how it works (#how), in five steps', () => {
  const s = sec('how');
  test('the head: the runner does the legwork, you see every stop', () => {
    assert.match(s, /<p class="eyebrow">How it works<\/p>/);
    assert.equal(text(/<h2 id="how-h">([\s\S]*?)<\/h2>/.exec(s)[1]), 'Our runner does the legwork. You see every stop.');
  });
  test('the five steps, in the owner\'s facts', () => {
    const steps = items(/<ol class="steps how-steps reveal">([\s\S]*?)<\/ol>/.exec(s)[1]).map((li) => [text(/<span class="num">([\s\S]*?)<\/span>/.exec(li)[1]), text(/<h3>([\s\S]*?)<\/h3>/.exec(li)[1]), text(/<p>([\s\S]*?)<\/p>/.exec(li)[1])]);
    assert.deepEqual(steps.slice(0, 4), [
      ['01', 'We pick 20 businesses.', 'Nearby, with the same customers as you. Never a competitor. Our team reviews each location.'],
      ['02', 'Our runner visits.', 'In person, with coffee, donuts or breakfast. We ask permission and agree on a visible spot.'],
      ['03', 'Where they say yes, we install.', 'Our runner comes back with your custom countertop stand. Customers scan its QR code or tap it with a phone. We test it before we leave.'],
      ['04', 'We fill all 20.', 'Not at 20 yet? We pick 20 more and keep going until 20 show your stand. How many say yes, and how fast, varies.'],
    ]);
    assert.equal(steps.length, 5);
    const [n5, h5, p5] = steps[4];
    assert.deepEqual([n5, h5], ['05', 'We check every month.']);
    assert.match(p5, /^Monthly visits start with the first installation\. We bring breakfast and check that the stand is visible and working\. We fill any open host spots\.$/);
  });
  test('the one visit scene: the coffee at a front desk, at the width its sizes describe', () => {
    assert.equal(tags(s, 'img').length, 1);
    const img = tags(s, 'img')[0];
    assert.match(attr(img, 'src'), /^\/assets\/img\/visit-treats-/);
    assert.ok(attr(img, 'alt').length > 40);
    for (const t2 of tags(s, 'source').concat([img])) assert.equal(attr(t2, 'sizes'), '(min-width:480px) 410px, calc(100vw - 70px)');
    assert.match(s, /<figcaption>Every first visit starts with coffee, donuts or breakfast for the staff\.<\/figcaption>/);
  });
});

describe('home: 3. pricing (#pricing): the managed plan, the month-end invoice, and software only', () => {
  const s = sec('pricing');
  test('the head: one plan, $600 a month, billed at month-end', () => {
    assert.match(s, /<p class="eyebrow">Pricing<\/p>/);
    assert.equal(text(/<h2 id="pricing-h">([\s\S]*?)<\/h2>/.exec(s)[1]), 'One plan. $600 a month.');
    assert.match(text(s), /Billed at month-end, with every line itemized\./);
  });
  test('the pricing card: the managed plan at $600 a month, what it includes, and Book a call', () => {
    const card = /<div class="lv-card lv-full price-card">([\s\S]*?)<a class="btn btn-light" href="\/contact\?about=managed">Book a call<\/a>/.exec(s);
    assert.ok(card, 'the card books a call about the managed plan');
    assert.match(text(card[1]), /^Managed plan Our runner does it for you\. \$600 a month Billed at month-end/);
    assert.deepEqual(items(card[1]).map((li) => text(li)), [
      'A goal of 20 host businesses that share your customers',
      'Up to 30 field stops a month: introductions, installs and check-ins',
      'Coffee, donuts or breakfast on introductions and monthly host visits',
      'Your stands installed, tested and checked monthly from placement',
      'Your portal: taps, scans and form sign-ups for each host'
    ]);
  });
  test('the month-end invoice: the $600 fee, new stands at your agreed price, refreshments at actual receipts; the owner\'s numbers only as a labelled example', () => {
    const inv = /<div class="lv-card invoice-card">([\s\S]*?)<\/div>\s*<\/div>\s*<div class="sw-only/.exec(s);
    assert.ok(inv, 'the invoice card, beside the plan');
    assert.match(inv[1], /<h3>Your <span class="nowrap">month-end<\/span> invoice<\/h3>/);
    const rows = [...inv[1].matchAll(/<dt>([\s\S]*?)<\/dt><dd>([\s\S]*?)<\/dd>/g)].map((m) => [text(m[1]), text(m[2])]);
    assert.deepEqual(rows, [['Managed plan', '$600'], ['New stands that month', 'Your agreed price per stand'], ['Refreshments', 'Actual receipts, within your agreed budget']]);
    assert.match(inv[1], /<p class="invoice-eg"><strong>Example only:<\/strong> six stands at \$7 each and \$96 in refreshment receipts bring the monthly total to \$738\. Your stand price and refreshment budget are agreed with you\.<\/p>/);
    assert.match(text(inv[1]), /An installation counts as that business's visit for the month\./);
    const t = text(main);
    assert.equal([...t.matchAll(/\$7\b/g)].length, 1, '$7 is the example stand price');
    assert.equal([...t.matchAll(/\$738\b/g)].length, 1, '$738 is the example total');
    assert.equal(count(t, '$96'), 1, '$96 only in the example');
  });
  test('software only: separate, smaller, no price and no runner; ask on a call', () => {
    const grid = s.indexOf('class="price-grid');
    const sw = /<div class="sw-only reveal">([\s\S]*?)<\/div>/.exec(s);
    assert.ok(sw, 'its own block');
    assert.ok(s.indexOf('class="sw-only') > grid, 'after the plan and the invoice, outside their grid');
    assert.equal(text(sw[1]), 'Software only Want your own team to run the visits? Software-only access to the portal is a separate offer, with no runner. Ask about software only');
    assert.deepEqual(links(sw[1]).map((l) => [l.href, /class="textlink"/.test(l.tag)]), [['/contact?about=software-only', true]], 'a text link, not a plan button');
    assert.doesNotMatch(sw[1], /\$\s?\d|plan-price|price-card|<h2/);
  });
});

describe('home: 4. who shares your customers (#industries), as on production', () => {
  const s = sec('industries');
  const t = text(s);
  /* each kind of business on the home page, and the partner names in tools/industries/*.json it stands for */
  const TYPES = [
    ['Gyms and fitness studios', ['Gyms and fitness studios']],
    ['Yoga and pilates studios', ['Yoga and pilates studios']],
    ['Hair and nail salons', ['Hair salons', 'Nail salons', 'Hair salons and barbershops']],
    ['Boutiques and bridal shops', ['Clothing boutiques', 'Bridal shops']],
    ["Daycares and kids' schools", ['Daycares and preschools', "Kids' swim and dance schools"]],
    ['Apartment leasing offices', ['Apartment leasing offices']]
  ];
  test('the head and the six kinds of business, each with one plain line', () => {
    assert.match(s, /<p class="eyebrow">Who shares your customers<\/p>/);
    assert.match(t, /Same customers, different businesses\./);
    assert.match(t, /Your customers don't only come to you\. They go to the gym, the salon and the shops nearby\. We find those businesses near you\./);
    const ul = /<ul class="cardgrid icon-side share-types reveal">([\s\S]*?)<\/ul>/.exec(s)[1];
    const lis = items(ul);
    assert.deepEqual(lis.map((li) => text(/<h3>([\s\S]*?)<\/h3>/.exec(li)[1])), TYPES.map((x) => x[0]));
    for (const li of lis) {
      const p = [...li.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => text(m[1]));
      assert.equal(p.length, 1, 'one line each');
      assert.equal((p[0].match(/[.!?]/g) || []).length, 1, `one sentence: ${p[0]}`);
      assert.doesNotMatch(p[0], /\d|%|more (customers|clients|bookings)|grow|results?|guarantee|refer/i, `an observation, no results and no numbers: ${p[0]}`);
      assert.match(li, /^<svg aria-hidden="true"><use href="#i-[a-z]+"\/><\/svg>/, 'an icon from the page sprite');
    }
  });
  test('each kind recurs in the partner lists of the industry pages (tools/industries/*.json)', () => {
    const dir = new URL('tools/industries/', ROOT);
    const names = readdirSync(dir).filter((f) => f.endsWith('.json')).flatMap((f) => JSON.parse(read('tools/industries/' + f)).partners.map((p) => p.name));
    for (const [type, from] of TYPES) {
      for (const n of from) assert.ok(names.includes(n), `${type}: "${n}" is a partner on an industry page`);
      assert.ok(names.filter((n) => from.includes(n)).length >= 2, `${type} comes up on more than one industry page`);
    }
  });
  test('then "Pick your industry to see your matches." and one card per industry page, built from the industry data', () => {
    assert.match(t, /Which ones fit depends on what you sell\. Pick your industry to see your matches\./);
    assert.ok(s.indexOf('share-types') < s.indexOf('share-pick') && s.indexOf('share-pick') < s.indexOf('<!-- industries:start'), 'the kinds first, then the line, then the cards');
    const hrefs = links(s).map((l) => l.href);
    assert.deepEqual(hrefs, ['/industries/med-spas', '/industries/dental', '/industries/chiropractic-physical-therapy', '/industries/gyms-fitness-studios', '/industries/salons-barbershops', '/industries/restaurants-cafes', '/industries/home-services', '/industries/auto-shops']);
    for (const h of hrefs) assert.ok(existsSync(new URL('.' + h + '.html', ROOT)), h);
    assert.match(s, /<!-- industries:start \(built by tools\/build-industries\.mjs; edit tools\/industries\/\*\.json\) -->[\s\S]*<!-- industries:end -->/);
  });
});

describe('home: 5. what we never do (#never)', () => {
  const s = sec('never');
  test('the head and the owner\'s three nevers: no competitors, no referral rewards, no promises we can\'t keep', () => {
    assert.match(s, /<p class="eyebrow">What we never do<\/p>/);
    assert.equal(text(/<h2 id="never-h">([\s\S]*?)<\/h2>/.exec(s)[1]), 'Plain rules. No surprises.');
    const cards = items(/<ul class="cardgrid never-cards reveal">([\s\S]*?)<\/ul>/.exec(s)[1]).map((li) => [text(/<h3>([\s\S]*?)<\/h3>/.exec(li)[1]), text(/<p>([\s\S]*?)<\/p>/.exec(li)[1])]);
    assert.deepEqual(cards, [
      ['No competitors', 'A business that sells what you sell never gets your stand.'],
      ['No referral rewards', 'Nobody is paid per referral, per customer or per staff member.'],
      ["No promises we can't keep", "We don't guarantee clients, bookings or a timeline. You see every visit, tap and scan."]
    ]);
  });
});

describe('home: 6. your portal (#dashboard) and its gallery slot', () => {
  const s = sec('dashboard');
  test('the head: store-level taps, scans and form sign-ups; bookings only when verified', () => {
    assert.match(main, /<section class="section bg-ink owc-dash-band" aria-labelledby="portal-h" id="dashboard">/, 'on the dark band');
    assert.match(s, /<p class="eyebrow">Your portal<\/p>/);
    assert.equal(text(/<h2 id="portal-h">([\s\S]*?)<\/h2>/.exec(s)[1]), 'Every host, every stop, every scan.');
    assert.match(text(s), /Taps, scans and form sign-ups for each host business\. Bookings only when verified\./);
  });
  test('the gallery slot sits in this section; outside it there are no screens, no tabs and no demo figures', () => {
    const g = slot(s, 'managed-gallery');
    assert.notEqual(g, null, 'the managed-gallery slot');
    const rest = s.replace(g, '');
    assert.equal(tags(rest, 'img').length, 0, 'every screen in this section comes through the slot');
    assert.doesNotMatch(s, /data-ptour|ptour-tabs|own-stats|demo account|data-tilt/i);
    assert.doesNotMatch(s, OLD_SHOTS);
    /* empty until tools/portal-shots.lock.json exists (the release gate in tests/site.test.mjs) */
    if (!existsSync(new URL('tools/portal-shots.lock.json', ROOT))) assert.equal(g.trim(), '');
  });
  test('the testimonial stays hidden (commented out) until the owner gives a real quote; nothing invented shows', () => {
    assert.doesNotMatch(main.replace(/<!--[\s\S]*?-->/g, ''), /id="testimonial"|own-quote/, 'not on the page');
    assert.match(main, /<!-- ===== Testimonial: HIDDEN[\s\S]*?id="testimonial"[\s\S]*?The client's exact words go here\.[\s\S]*?-->/, 'ready in a comment');
    assert.ok(main.indexOf('Testimonial: HIDDEN') > main.indexOf('id="dashboard"') && main.indexOf('Testimonial: HIDDEN') < main.indexOf('id="book"'), 'between the portal and the call');
  });
});

describe('home: what stays off the page, and the call', () => {
  test('no staff courtesy program, comments included', () => {
    assert.doesNotMatch(html, /courtesy/i);
  });
  test('no results section: no "real clinics, real numbers", no texting form, no results files', () => {
    assert.doesNotMatch(html, /id="results"|Real clinics|Oakbrook Terrace|results-updates|data-results/);
    assert.doesNotMatch(html, /results\.js/);
    assert.ok(!existsSync(new URL('assets/results.js', ROOT)));
    assert.ok(!existsSync(new URL('assets/data/results.json', ROOT)));
    assert.ok(!existsSync(new URL('updates-thanks.html', ROOT)));
  });
  test('no dinner on the home page (the FAQ links the add-ons)', () => {
    assert.doesNotMatch(main, /patient-network|patient dinner/i);
  });
  test('no placeholder text and no founding offer', () => {
    assert.doesNotMatch(html, /\[[A-Z][A-Z :,'-]+\]|Case study|ind-founding|founding/i);
    assert.doesNotMatch(text(main), /\btrial\b/i);
  });
  test('no map anywhere: no Google request, no Maps key, no map images', () => {
    assert.doesNotMatch(html, /owc-geo|id="matching"|openstreetmap/i);
    assert.doesNotMatch(read('assets/site-config.js'), /googleMap/);
    assert.doesNotMatch(read('assets/site.js'), /googleapis|googleMap|owc-geo/);
    assert.match(read('netlify.toml'), /img-src 'self' data:;/, 'the CSP allows no outside images');
    assert.doesNotMatch(read('privacy.html'), /googleMap|Google Maps/);
    assert.ok(!existsSync(new URL('assets/img/map-base-1200.jpg', ROOT)));
  });
  test('the final call to action, with the phone number', () => {
    const s = sec('book');
    assert.match(text(s), /Book a 15-minute call\. We'll show you the businesses near you we would visit\./);
    assert.ok(links(s).some((l) => l.href === '/contact?about=managed' && l.text === 'Book a call'));
    assert.ok(links(s).some((l) => l.href === 'tel:+13312716851' && /331-271-6851/.test(l.text)));
  });
});

describe('pricing is on the home page (December 2, 2026)', () => {
  test('no pricing page; its addresses go to /#pricing; nothing in the sitemap', () => {
    assert.ok(!existsSync(new URL('pricing.html', ROOT)));
    const toml = read('netlify.toml');
    assert.match(toml, /from = "\/pricing"\n  to = "\/#pricing"\n  status = 301\n  force = true/);
    assert.match(toml, /from = "\/pricing\.html"\n  to = "\/#pricing"\n  status = 301\n  force = true/);
    assert.doesNotMatch(read('sitemap.xml'), /pricing/);
  });
  test('the terms keep how prices are agreed in writing, with the managed fee and no separate pricing page', () => {
    const t = text(mainOf(read('terms.html')));
    assert.deepEqual(t.match(/\$\d+/g), ['$600']);
    assert.doesNotMatch(t, /pricing page|\[[A-Z]/);
  });
});

describe('the Field Team page (/field-team): the runner, the stand and the month', () => {
  const gt = read('field-team.html');
  const gm = mainOf(gt);
  const t = text(gm);
  test('the sections in order; #treats kept (other pages link to it); no breadcrumb', () => {
    const ids = [...gm.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<section\b[^>]*\sid="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(ids, ['treats', 'stand', 'on-the-ground', 'monthly', 'price', 'tracking']);
    assert.doesNotMatch(gt, /pg-crumbs/, 'no breadcrumb');
  });
  test('the headline and the runner in a few words', () => {
    assert.match(gm, /<h1 id="pg-h">Boots on the ground, <em>every month\.<\/em><\/h1>/);
    assert.match(t, /Our runner puts your stand on 20 counters near you\. Each host business shares your customers\. None of them compete with you\. We visit every one in person\./);
    assert.ok(links(gm).some((l) => l.href === '/#pricing' && l.text === 'See pricing'));
  });
  test('the first visit (#treats): coffee, donuts or breakfast for the staff, modest, never tied to referrals; then permission and a visible spot', () => {
    const s = text(sec('treats', gm));
    assert.match(s, /Our runner walks in with coffee, donuts or breakfast for the staff\./);
    assert.match(s, /Simple hospitality\. For the people on shift\. Never tied to referrals or sign-ups\./);
    assert.match(s, /Modest by design\. Never gift cards, cash, free services or anything of real value\./);
    assert.match(s, /We ask permission\. Will they host your stand\? It is their call\./);
    assert.match(s, /A visible spot\. If they say yes, we agree where your stand goes\./);
    assert.doesNotMatch(t, /whether or not they ever send anyone|whether or not anyone refers/, 'only the FAQ says that');
  });
  test('the stand (#stand): QR code and NFC tap, the agreed spot, tested; nobody paid per referral', () => {
    const s = text(sec('stand', gm));
    assert.match(s, /Where they say yes, our runner comes back with your custom countertop stand\./);
    assert.match(s, /QR code and NFC tap\./);
    assert.match(s, /Tested before we leave\./);
    assert.match(s, /Nobody is paid per referral or per customer\./);
  });
  test('getting to 20 (#on-the-ground) and every month (#monthly): batches of 20, no timeline, up to 30 field stops', () => {
    const g = text(sec('on-the-ground', gm));
    assert.match(g, /How many say yes, and how long it takes, varies\. We don't promise clients, bookings or a timeline\./);
    assert.match(g, /Not at 20 yet\? We pick 20 more\. We stop when 20 different businesses show a tested stand\./);
    const m = text(sec('monthly', gm));
    assert.match(m, /Up to 30 field stops a month\./);
    assert.match(m, /An installation counts as that host's visit for the month\./);
    assert.match(m, /An installation covers the first month\. We visit each active host every month after that, even while we are still building your network\./);
  });
  test('the price (#price): $600 a month, billed at month-end, with the invoice lines', () => {
    const s = text(sec('price', gm));
    assert.match(s, /\$600 a month, billed at month-end\./);
    assert.match(s, /\$600 for the managed service\. New stands supplied that month, at your agreed price per stand\. Refreshments at actual receipts, within your agreed budget\./);
    assert.ok(links(sec('price', gm)).some((l) => l.href === '/#pricing'));
  });
  test('what you see (#tracking): in words, linking the home page\'s portal section; no screens, no demo figures', () => {
    const s = sec('tracking', gm);
    assert.deepEqual(h3s(s), ['Taps and scans', 'Form sign-ups', 'Bookings, when verified']);
    assert.ok(links(s).some((l) => l.href === '/portals'));
    assert.equal(tags(s, 'img').length, 0);
    assert.doesNotMatch(s, /data-ptour|own-stats|demo account/i);
  });
  test('no courtesy, no old team names', () => {
    assert.doesNotMatch(gt, /courtesy|Growth team/i);
    assert.doesNotMatch(t, /month after month|whether or not you stay/);
  });
  test('the illustration: the clay team visit, AVIF and WebP, never wider than its 560px box below 960px', () => {
    const hero = /<section class="pg-hero[\s\S]*?<\/section>/.exec(gt)[0];
    const sizes = tags(hero, 'source').concat(tags(hero, 'img')).map((x) => attr(x, 'sizes')).filter(Boolean);
    assert.ok(sizes.length >= 2);
    for (const v of sizes) assert.equal(v, '(min-width:1180px) 520px, (min-width:960px) 44vw, (min-width:600px) 560px, calc(100vw - 40px)');
    for (const x of tags(hero, 'img')) { assert.match(attr(x, 'src'), /team-visit-/); assert.ok(existsSync(new URL('.' + attr(x, 'src'), ROOT)), attr(x, 'src')); }
  });
});

describe('How it works (/referral-network): the managed plan, step by step', () => {
  const src = read('referral-network.html');
  const m = mainOf(src);
  test('the sections in order, every anchor other pages link to kept', () => {
    const ids = [...m.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<section\b[^>]*\sid="([^"]+)"/g)].map((x) => x[1]);
    assert.deepEqual(ids, ['matching', 'route', 'nfc', 'treats', 'month', 'invoice', 'dashboard', 'never', 'agreement', 'levels']);
    assert.match(m, /\sid="choosing"/);
  });
  test('the head: the stand at 20 nearby businesses, placed and checked by our runner; the price and software only', () => {
    assert.match(m, /<h1 id="pg-h">Your stand at 20 nearby businesses\. <em>Placed and checked by our runner\.<\/em><\/h1>/);
    const t = text(/<section class="pg-hero"[\s\S]*?<\/section>/.exec(m)[0]);
    assert.match(t, /\$600 a month, billed at month-end\. See the invoice\./);
    assert.match(t, /Want your own team to do the visits\? Ask about software only\./);
  });
  test('the visit (#route): coffee, permission, the stand installed and tested, and on to 20 (how many say yes varies)', () => {
    const t = text(sec('route', m));
    assert.match(t, /How many say yes, and how long it takes to reach 20, varies\./);
    assert.deepEqual(h3s(sec('route', m)).map((h) => h.replace(/^\d+\s*/, '')), ['Brings coffee', 'Asks first', 'Installs your stand', 'Keeps going to 20']);
    assert.match(t, /We add 20 more businesses and keep visiting until 20 hosts show a tested stand\./);
  });
  test('the coffee (#treats) is hospitality, never tied to referrals or sign-ups, billed at actual receipts within your budget', () => {
    const t = text(sec('treats', m));
    assert.match(t, /It is simple hospitality\. It is never tied to referrals or sign-ups\./);
    assert.match(t, /You pay the actual receipts, within a budget you agree\./);
  });
  test('every month (#month) and the invoice (#invoice), with the owner\'s numbers only as a labelled example', () => {
    assert.match(text(sec('month', m)), /Up to 30 field stops a month\. Stops cover introductions, installations and check-ins\. An installation counts as that business's visit for the month\./);
    const inv = sec('invoice', m);
    const rows = [...inv.matchAll(/<dt>([\s\S]*?)<\/dt><dd>([\s\S]*?)<\/dd>/g)].map((x) => [text(x[1]), text(x[2])]);
    assert.deepEqual(rows, [['Managed plan', '$600'], ['New stands supplied that month', 'Your agreed price per stand'], ['Refreshments', 'Actual receipts, within your agreed budget']]);
    assert.match(inv, /<p class="invoice-eg"><strong>Example only:<\/strong> six stands at \$7 each and \$96 in refreshment receipts bring the monthly total to \$738\./);
  });
  test('what we never do (#never) and the agreement (#agreement): no competitors, no referral rewards, no guarantees', () => {
    assert.deepEqual(h3s(sec('never', m)), []);
    const t = text(sec('never', m));
    assert.match(t, /No competitors\. A business that sells what you sell never gets your stand\./);
    assert.match(t, /No referral rewards\. Nobody is paid per referral, per customer or per staff member\./);
    assert.match(t, /No guarantees\. We never guarantee clients, bookings or how fast we place 20 stands\./);
    assert.match(text(sec('agreement', m)), /No pay per referral\. Nobody is paid per referral or per customer\./);
  });
  test('the two offers (#levels): the managed plan at $600 with our runner; software only with no runner and no price', () => {
    const lv = sec('levels', m);
    const sw = /<div class="sw-only reveal">([\s\S]*?)<\/div>/.exec(lv)[1];
    assert.equal(text(sw), 'Software only Your team runs its own visits. You get the portal, with no runner. Ask on a call. Ask about software only');
    const plan = lv.replace(sw, '');
    assert.match(text(plan), /Managed plan Our runner does the visits\. \$600 a month Billed at month-end/);
    assert.ok(lv.indexOf('class="sw-only') > lv.indexOf('price-card'), 'software only after the plan, smaller');
  });
  test('no portal tour, no old screens, no staff cards', () => {
    assert.doesNotMatch(src, /data-ptour|ptour-tabs|own-stats|demo account/i);
    assert.doesNotMatch(src, OLD_SHOTS);
    assert.doesNotMatch(text(m), /staff cards?\b|tap-to-schedule|flyers? (and|for)/i);
  });
});

describe('the FAQ (/faq): price and billing, the treats, results', () => {
  const src = read('faq.html');
  const answer = (id) => { const d = byId(src, id); assert.ok(d, `#${id}`); return text(d.replace(/<summary>[\s\S]*?<\/summary>/, '')); };
  test('the groups, in order, every anchor kept', () => {
    const ids = [...mainOf(src).matchAll(/<section\b[^>]*\sid="([^"]+)"/g)].map((x) => x[1]);
    assert.deepEqual(ids, ['process', 'price', 'treats', 'routes', 'leads', 'healthcare']);
    for (const id of ['add-ons', 'legal', 'cost', 'invoice', 'stands', 'software-only', 'guarantee']) assert.match(src, new RegExp(`<details id="${id}">`), id);
  });
  test('the price: $600 a month for the managed plan, billed at month-end; the invoice with the labelled example; software only asked about on a call', () => {
    assert.equal(answer('cost'), '$600 a month for the managed plan. We bill at the end of each month.');
    assert.match(answer('invoice'), /^We send one itemized invoice at month-end\. It lists the \$600 fee and any new stands supplied that month, at your agreed price per stand\. Refreshments are billed at actual receipts, within your agreed budget\.\s*Example only: six stands at \$7 each and \$96 in refreshment receipts bring the monthly total to \$738\./);
    assert.match(answer('software-only'), /It is a separate offer: your team runs its own visits and uses the portal\. It has no runner and is not the managed plan\./);
  });
  test('no guarantee: how many businesses say yes, and how long it takes, varies', () => {
    assert.match(answer('guarantee'), /^No\. We don't guarantee clients, bookings or a timeline\. How many businesses say yes, and how long it takes, varies\./);
  });
  test('the treats: who pays (actual receipts, within your budget), never a reward, the whole staff whether or not anyone refers', () => {
    const t = text(sec('treats', src));
    assert.match(t, /You do, at actual receipts, within the budget you agree with us\./);
    assert.match(t, /Are the treats a reward for referrals\? No\. Treats are never tied to referrals, sign-ups or results\./);
    assert.match(t, /Refreshments are for everyone on shift during introductions and monthly visits\. They are never tied to referrals\./);
  });
});

/* The old portal tours (home #dashboard, /field-team #tracking, /referral-network #dashboard) came off on December 2, 2026:
   their screens were the old dashboard. The new screens wait for the verified portal commit (tests/site.test.mjs). */
describe('the old portal tours are gone (home, /field-team, /referral-network)', () => {
  test('no tabs, no old screens and no demo figures on the three pages', () => {
    for (const f of ['index.html', 'field-team.html', 'referral-network.html']) {
      const src = read(f);
      assert.doesNotMatch(src, /data-ptour|ptour-tabs|role="tablist"|-tab-(route|network|partners|results)/, f);
      assert.doesNotMatch(src, OLD_SHOTS, f);
      assert.doesNotMatch(src, /own-stats|Example results from a demo account/, f);
    }
  });
  test('the old driver screens and driver photos are gone', () => {
    for (const f of ['index.html', 'field-team.html', 'referral-network.html']) assert.doesNotMatch(read(f), /drivers?-(card|next-route|orb|phone|stop|elena|marcus|omar|tasha)/, f);
    assert.ok(!existsSync(new URL('assets/img/drivers-card-546.jpg', ROOT)));
    assert.ok(!existsSync(new URL('assets/img/driver-marcus.jpg', ROOT)));
  });
});
