// The industry pages (November 20, 2026): one template, one data file per industry, built by tools/build-industries.mjs.
// The pages on disk must be exactly what the data builds, so an edit to the data without a rebuild fails here.
// December 2, 2026: the $600 managed plan. One template for all eight pages (the "focused" and "full" templates are gone):
// after the hero, where your stand goes (#partners), the first visit (#visits), the stand (#stand), getting to 20 and every
// month (#month), the price (#plan), your portal in words (#portal), then the questions and the call.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { build, loadIndustries } from '../tools/build-industries.mjs';
import { read, text, attr, tags, byId, mainOf, links, OLD_OFFER, OLD_SHOTS } from './html.mjs';

test('every industry page and the home page cards are up to date with tools/industries/*.json', () => {
  const { stale } = build({ check: true });
  assert.deepEqual(stale, [], 'run: node tools/build-industries.mjs');
});

test('eight industries, Med Spas & Wellness first, healthcare marked on the three healthcare pages only', () => {
  const list = loadIndustries();
  assert.deepEqual(list.map((d) => d.slug), ['med-spas', 'dental', 'chiropractic-physical-therapy', 'gyms-fitness-studios', 'salons-barbershops', 'restaurants-cafes', 'home-services', 'auto-shops']);
  assert.deepEqual(list.filter((d) => d.healthcare).map((d) => d.slug), ['med-spas', 'dental', 'chiropractic-physical-therapy']);
});

test('the treats stay modest on every industry page, and the healthcare pages name no healthcare partners', () => {
  for (const d of loadIndustries()) {
    for (const t of d.treatExamples) assert.doesNotMatch(t, /gift|cash|card|free |discount|voucher/i, `${d.slug}: ${t}`);
    if (d.healthcare) for (const p of d.partners) assert.doesNotMatch(p.name, /doctor|dentist|dental|pharmac|therap|chiropract|optomet|clinic|hospital|medical|physician|lab/i, `${d.slug}: ${p.name}`);
  }
});

test('one template for all eight: no data file keeps the old templates\' fields (focused, notes, exclusivity)', () => {
  for (const d of loadIndustries()) for (const k of ['focused', 'notes', 'notesTitle', 'exclusivity']) assert.ok(!(k in d), `${d.slug}: ${k}`);
});

const sectionIds = (main) => [...main.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<section\b[^>]*\sid="([^"]+)"/g)].map((m) => m[1]);
const TODO = '<!-- TODO: attorney review of courtesy program before publishing healthcare pages -->';

for (const d of loadIndustries()) {
  describe(`/industries/${d.slug}: the managed plan, for ${d.name}`, () => {
    const html = read(`industries/${d.slug}.html`);
    const main = mainOf(html);
    const t = text(main);
    const sec = (id) => { const s = byId(main, id); assert.ok(s, `#${id}`); return s; };
    const per = d.healthcare ? 'patient' : 'customer';

    test('the sections in order: the hero, where your stand goes, the first visit, the stand, getting to 20, the price, your portal, the questions, the call', () => {
      assert.deepEqual(sectionIds(main), ['partners', 'visits', 'stand', 'month', 'plan', 'portal', 'questions']);
      const at = (s) => main.indexOf(s);
      assert.ok(at('class="pg-hero ind-hero"') >= 0 && at('class="pg-hero ind-hero"') < at('id="partners"'), 'the hero first');
      assert.ok(at('id="questions"') < at('class="section bg-ink pg-cta"'), 'the call last');
    });

    test('the hero: the breadcrumb, the h1 and intro from the data, the call to book, and the plan at a glance', () => {
      assert.deepEqual(links(/<nav class="pg-crumbs"[\s\S]*?<\/nav>/.exec(main)[0]).map((l) => l.href), ['/', '/#industries']);
      assert.equal(text(/<h1 id="pg-h">([\s\S]*?)<\/h1>/.exec(main)[1]), `${d.h1} ${d.h1Em}`);
      assert.ok(t.includes(d.intro), 'the intro');
      assert.ok(links(main).some((l) => l.href === `/contact?about=${d.aboutKey}` && l.text === 'Book a 15-minute call'));
      assert.ok(links(main).some((l) => l.href === '/referral-network' && l.text === 'How it works'));
      const glance = text(/<aside class="pg-glance[\s\S]*?<\/aside>/.exec(main)[0]);
      assert.match(glance, new RegExp(`No competitors\\. Your stand never goes to ${d.competitors}\\.`));
      assert.match(glance, /Our runner visits in person, with coffee, donuts or breakfast\./);
      assert.match(glance, /Your custom QR and NFC stand on 20 counters near you\./);
      assert.match(glance, /\$600 a month, billed at month-end\./);
    });

    test('where your stand goes (#partners): the six kinds of host business from the data, and never a competitor', () => {
      const s = sec('partners');
      assert.equal(text(/<h2 id="partners-h">([\s\S]*?)<\/h2>/.exec(s)[1]), `Same ${d.people}, different businesses.`);
      assert.deepEqual([...s.matchAll(/<h3>([\s\S]*?)<\/h3>/g)].map((m) => text(m[1])), d.partners.map((p) => p.name));
      for (const p of d.partners) assert.ok(text(s).includes(p.why), p.why);
      assert.match(text(s), new RegExp(`Never a competitor\\. We never place your stand at ${d.competitors}\\. Our team reviews the list before the first visit\\.`));
      assert.ok(links(s).some((l) => l.href === '/referral-network#matching'));
    });

    test('the first visit (#visits): coffee, donuts or breakfast for the staff, simple hospitality, never tied to referrals; permission and a visible spot', () => {
      const s = sec('visits');
      const st = text(s);
      assert.ok(st.includes(d.treatsIntro), 'the treats line from the data');
      assert.match(st, /Simple hospitality\. Never tied to referrals or sign-ups\./);
      assert.match(st, /Modest by design\. Never gift cards, cash, free services or anything of real value\./);
      assert.match(st, /We ask permission\. Will they host your stand\? It is their call\./);
      assert.match(st, /A visible spot\. If they say yes, we agree where your stand goes\./);
      for (const ex of d.treatExamples) assert.ok(st.includes(ex), ex);
      assert.deepEqual(links(s).map((l) => l.href), ['/field-team#treats']);
    });

    test('the stand (#stand): the custom countertop stand, QR code and NFC tap, the agreed spot, tested; nobody paid per referral', () => {
      const st = text(sec('stand'));
      assert.match(st, /Where they say yes, our runner comes back with your custom countertop stand\./);
      assert.match(st, /QR code and NFC tap\. A tap or a scan opens your sign-up form\./);
      assert.match(st, /Tested before we leave\. We make sure the tap and the scan work\./);
      assert.match(st, new RegExp(`No referral rewards\\. Nobody is paid per referral or per ${per}\\.`));
    });

    test('getting to 20 (#month): batches of 20, how many say yes varies, no timeline; up to 30 field stops; all 20 every month', () => {
      const st = text(sec('month'));
      assert.match(st, /How many say yes, and how fast, varies\. We don't promise clients, bookings or a timeline\./);
      assert.match(st, /Not at 20 yet\? We pick 20 more\. We stop when 20 different businesses show a tested stand\./);
      assert.match(st, /Up to 30 field stops a month Introductions, installations and check-ins all count\. An installation counts as that host's visit for the month\./);
      assert.match(st, /Monthly visits start with the first installation\. We bring breakfast and check that the stand is visible and working\. We fill any open host spots\./);
    });

    test('the price (#plan): $600 a month, billed at month-end, the invoice lines and the plan; the example numbers stay on /#pricing', () => {
      const s = sec('plan');
      assert.equal(text(/<h2 id="plan-h">([\s\S]*?)<\/h2>/.exec(s)[1]), 'One plan. $600 a month.');
      const rows = [...s.matchAll(/<dt>([\s\S]*?)<\/dt><dd>([\s\S]*?)<\/dd>/g)].map((m) => [text(m[1]), text(m[2])]);
      assert.deepEqual(rows, [['Managed plan', '$600'], ['New stands that month', 'Your agreed price per stand'], ['Refreshments', 'Actual receipts, within your agreed budget']]);
      assert.ok(links(s).some((l) => l.href === '/#pricing' && l.text === 'See pricing'));
      assert.ok(links(s).some((l) => l.href === `/contact?about=${d.aboutKey}` && l.text === 'Book a call'));
      assert.match(text(s), /Up to 30 field stops a month: introductions, installs and check-ins/);
      assert.doesNotMatch(text(main), /\$\s?(?!600\b)\d/, 'no price but $600 on an industry page');
    });

    test('your portal (#portal), in words: taps and scans, form sign-ups and verified bookings for each host; no screenshots', () => {
      const s = sec('portal');
      assert.deepEqual([...s.matchAll(/<h3>([\s\S]*?)<\/h3>/g)].map((m) => text(m[1])), ['Taps and scans', 'Form sign-ups', 'Bookings, when verified']);
      assert.match(text(s), /Your portal shows the taps, scans and sign-ups from each host\. The counts never reward anyone\./);
      assert.ok(text(s).includes(d.portalNote), 'the portal note from the data');
      assert.ok(links(s).some((l) => l.href === '/portals' && l.text === 'See the portals'));
      assert.equal(tags(s, 'img').length, 0);
      if (d.healthcare) {
        assert.match(text(s), /For healthcare practices\. We never receive patient records\. The sign-up form asks no health questions\. We make no medical or health claims\./);
        assert.ok(links(s).some((l) => l.href === '/faq#healthcare' && l.text === 'Healthcare practices: how it works for you'));
        assert.equal((html.match(/data-flag="hipaaConfirmed"/g) || []).length, 1);
        assert.match(s, /<p class="hipaa-line" data-flag="hipaaConfirmed" data-flag-text="hipaaText" hidden><span><\/span><\/p>/);
      } else {
        assert.doesNotMatch(html, /hipaaConfirmed|For healthcare practices/);
      }
    });

    test('the questions from the data; on the healthcare pages, the compliance sentence word for word and the attorney notes kept', () => {
      const s = sec('questions');
      assert.equal(text(/<h2 id="questions-h">([\s\S]*?)<\/h2>/.exec(s)[1]), `Questions from ${d.noun} owners`);
      const qs = [...s.matchAll(/<summary>([\s\S]*?)<span class="sign"/g)].map((m) => text(m[1]));
      assert.deepEqual(qs, d.faq.map((q) => q.q));
      for (const q of d.faq) assert.ok(text(s).includes(q.a), q.q);
      assert.ok(links(s).some((l) => l.href === '/faq' && l.text === 'All questions'));
      if (d.healthcare) {
        assert.match(text(s), /Partner programs for healthcare practices are reviewed for compliance with applicable state rules before launch\./);
        assert.equal(html.split(TODO).length - 1, 2, 'one at the top of the page, one over the healthcare question');
        assert.match(s, /<!-- TODO: attorney review of courtesy program before publishing healthcare pages -->\n\s*<details>\n\s*<summary>What about the rules for healthcare practices\?/);
      } else {
        assert.equal(html.split(TODO).length - 1, 0);
      }
    });

    test('the call: every booking link carries the industry key, and the key is the one call.js knows', () => {
      assert.match(t, new RegExp(`See the businesses around your ${d.noun}\\. On a 15-minute call, we'll show you the businesses we would visit near you\\.`));
      const contact = links(main).filter((l) => l.href.startsWith('/contact'));
      assert.equal(contact.length, 3, 'the hero, the plan card and the call');
      for (const l of contact) assert.equal(l.href, `/contact?about=${d.aboutKey}`);
      assert.equal(d.aboutKey, d.slug);
    });

    test('the copy rules: no dashes, no "sample", no levels, no phone, no old offer, no old screens; only the two clay scenes', () => {
      assert.doesNotMatch(html, /[–—]|&[mn]dash;|&#821[12];/);
      assert.doesNotMatch(html, /sample/i);
      assert.doesNotMatch(html, /Level\s*[12]\b|about=level-/i);
      assert.doesNotMatch(main, /tel:|331-271-6851|\(331\)/);
      assert.equal(OLD_OFFER.exec(t), null, 'the old offer');
      assert.doesNotMatch(html, OLD_SHOTS);
      assert.doesNotMatch(main, /href="\/pricing/);
      assert.equal(html.split('Our Wellness Network').length - 1, 1, 'the old name only as the alternate name in the JSON-LD');
      assert.deepEqual(tags(main, 'img').map((i) => attr(i, 'src').replace(/-\d+\.jpg$/, '')), ['/assets/img/visit-treats', '/assets/img/visit-tap']);
      for (const img of tags(main, 'img')) assert.ok(attr(img, 'alt').length > 20, 'each scene is described');
    });
  });
}
