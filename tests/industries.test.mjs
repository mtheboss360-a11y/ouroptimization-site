// The industry pages (November 20, 2026): one template, one data file per industry, built by tools/build-industries.mjs.
// The pages on disk must be exactly what the data builds, so an edit to the data without a rebuild fails here.
// December 3, 2026: short pages that lead to a call. After the hero (one call to book): who we introduce you to
// (#partners), what we do (#visits), one or two questions, then the call. No price and no operating detail (/faq has it).
// The page checks below run on what the data builds; the first test holds the files on disk to the same bytes.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { build, loadIndustries, renderPage, renderCards } from '../tools/build-industries.mjs';
import { attr, tags, text, byId, mainOf, links, sentences, OLD_OFFER, OLD_SHOTS } from './html.mjs';

test('every industry page and the directory entries are up to date with tools/industries/*.json', () => {
  const { stale } = build({ check: true });
  assert.deepEqual(stale, [], 'run: node tools/build-industries.mjs');
});

test('eight industries, Med Spas & Wellness first, healthcare marked on the three healthcare pages only', () => {
  const list = loadIndustries();
  assert.deepEqual(list.map((d) => d.slug), ['med-spas', 'dental', 'chiropractic-physical-therapy', 'gyms-fitness-studios', 'salons-barbershops', 'restaurants-cafes', 'home-services', 'auto-shops']);
  assert.deepEqual(list.filter((d) => d.healthcare).map((d) => d.slug), ['med-spas', 'dental', 'chiropractic-physical-therapy']);
});

test('each industry names its own six kinds of host business; the healthcare pages name no healthcare partners', () => {
  const list = loadIndustries();
  for (const d of list) {
    assert.equal(d.partners.length, 6, d.slug);
    if (d.healthcare) for (const p of d.partners) assert.doesNotMatch(p.name, /doctor|dentist|dental|pharmac|therap|chiropract|optomet|clinic|hospital|medical|physician|lab/i, `${d.slug}: ${p.name}`);
  }
  const sets = new Set(list.map((d) => d.partners.map((p) => p.name).join('|')));
  assert.equal(sets.size, list.length, 'no two industries share the same list of partners');
});

test('the retired fields stay out of the data (old templates, card blurbs, treat examples, portal notes)', () => {
  for (const d of loadIndustries()) {
    for (const k of ['focused', 'notes', 'notesTitle', 'exclusivity', 'cardBlurb', 'treatsIntro', 'treatExamples', 'portalNote']) assert.ok(!(k in d), `${d.slug}: ${k}`);
  }
});

test('the directory labels each industry link and describes it with examples from that profile', () => {
  const list = loadIndustries();
  const entries = links(renderCards(list));
  assert.equal(entries.length, list.length);
  for (const [index, entry] of entries.entries()) {
    const d = list[index];
    assert.equal(entry.href, '/industries/' + d.slug);
    assert.equal(text(byId(entry.tag, attr(entry.tag, 'aria-labelledby'))), d.name);
    assert.equal(text(byId(entry.tag, attr(entry.tag, 'aria-describedby'))), d.partners.slice(0, 2).map((p) => p.name).join(' · '));
  }
});

const sectionIds = (main) => [...main.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<section\b[^>]*\sid="([^"]+)"/g)].map((m) => m[1]);
const TODO = '<!-- TODO: attorney review of courtesy program before publishing healthcare pages -->';
const words = (s) => s.split(/\s+/).filter(Boolean).length;
const first = (re, s) => s.match(re);

for (const d of loadIndustries()) {
  describe(`/industries/${d.slug}: a short page for ${d.name} that leads to a call`, () => {
    const html = renderPage(d);
    const main = mainOf(html);
    const t = text(main);
    const sec = (id) => { const s = byId(main, id); assert.ok(s, `#${id}`); return s; };
    const per = d.healthcare ? 'patient' : 'customer';

    test('the sections in order: the hero, who we introduce you to, what we do, the questions, the call', () => {
      assert.deepEqual(sectionIds(main), ['partners', 'visits', 'questions']);
      const at = (s) => main.indexOf(s);
      assert.ok(at('class="pg-hero') >= 0 && at('class="pg-hero') < at('id="partners"'), 'the hero first');
      assert.ok(at('id="questions"') < at('class="section bg-ink pg-cta"'), 'the call last');
    });

    test('short: 180 to 260 words a visitor reads', () => {
      const n = words(t);
      assert.ok(n >= 180 && n <= 260, `${n} words`);
    });

    test('the hero: the breadcrumb, the h1 and intro from the data, and one call to book', () => {
      assert.deepEqual(links(first(/<nav class="pg-crumbs"[\s\S]*?<\/nav>/, main)[0]).map((l) => l.href), ['/', '/industries']);
      assert.equal(text(first(/<h1 id="pg-h">([\s\S]*?)<\/h1>/, main)[1]), `${d.h1} ${d.h1Em}`);
      assert.ok(t.includes(d.intro), 'the intro');
      const hero = first(/<section class="pg-hero[\s\S]*?<\/section>/, main)[0];
      assert.deepEqual(links(first(/<div class="actions">[\s\S]*?<\/div>/, hero)[0]).map((l) => [l.text, l.href]), [['Request a 15-minute call', `/contact?about=${d.aboutKey}`]]);
    });

    test('who we introduce you to (#partners): the six kinds of host business from the data, and never a competitor', () => {
      const s = sec('partners');
      assert.equal(text(first(/<h2 id="partners-h">([\s\S]*?)<\/h2>/, s)[1]), `Same ${d.people}, different businesses.`);
      assert.deepEqual([...s.matchAll(/<h3>([\s\S]*?)<\/h3>/g)].map((m) => text(m[1])), d.partners.map((p) => p.name));
      for (const p of d.partners) assert.ok(text(s).includes(p.why), p.why);
      assert.ok(text(s).includes(`Never a competitor. We never place your stand at ${d.competitors}.`));
      if (!d.healthcare) assert.ok(text(s).includes('Nobody is paid per referral or per customer.'));
      assert.deepEqual(links(s), [], 'no detours from the call');
    });

    test('what we do (#visits): the introduction with coffee, the stand with permission, the monthly visit, the portal; 20 is a goal', () => {
      const s = sec('visits');
      const st = text(s);
      assert.ok(st.includes('Our goal is 20 hosts. How many say yes, and how fast, varies.'));
      assert.ok(st.includes('An introduction in person. Our runner brings the staff coffee.'));
      assert.ok(st.includes('Your stand, with permission. Visitors tap or scan it to request a callback.'));
      assert.ok(st.includes('Back every month. We revisit each active host.'));
      assert.ok(st.includes('Your portal. Taps and scans from each host. Bookings only when verified.'));
      assert.deepEqual(links(s), [], 'no detours from the call');
      assert.doesNotMatch(t, /\b20 counters\b|we place 20|until 20 show/i, '20 hosts is a goal, never a promise');
    });

    test('the questions from the data; on the healthcare pages, the reviewed wording and the attorney notes kept', () => {
      const s = sec('questions');
      assert.equal(text(first(/<h2 id="questions-h">([\s\S]*?)<\/h2>/, s)[1]), `Questions from ${d.noun} owners`);
      const qs = [...s.matchAll(/<summary>([\s\S]*?)<span class="sign"/g)].map((m) => text(m[1]));
      assert.deepEqual(qs, d.faq.map((q) => q.q));
      assert.ok(qs.length >= 1 && qs.length <= 2);
      for (const q of d.faq) assert.ok(text(s).includes(q.a), q.q);
      assert.ok(links(s).some((l) => l.href === '/faq' && l.text === 'All questions'));
      if (d.healthcare) {
        assert.match(text(s), /Partner programs for healthcare practices are reviewed for compliance with applicable state rules before launch\./);
        assert.ok(text(s).includes(`Nobody is paid per referral or per ${per}.`));
        assert.ok(text(s).includes('If your lawyer wants to read the partner agreement, we\'ll send it.'));
        assert.equal(html.split(TODO).length - 1, 2, 'one at the top of the page, one over the healthcare question');
        assert.match(s, /<!-- TODO: attorney review of courtesy program before publishing healthcare pages -->\n\s*<details>\n\s*<summary>What about the rules for healthcare practices\?/);
        assert.equal((html.match(/data-flag-text="hipaaText"/g) || []).length, 1, 'the statement once; the header badge (December 6, 2026) is on every page');
        assert.match(s, /<p class="hipaa-line" data-flag="hipaaConfirmed" data-flag-text="hipaaText" hidden><span><\/span><\/p>/);
      } else {
        assert.equal(html.split(TODO).length - 1, 0);
        assert.doesNotMatch(html, /hipaaText|For healthcare practices/);
      }
    });

    test('the call: every booking link carries the industry key, and the key is the one call.js knows', () => {
      assert.ok(t.endsWith(`See the businesses we would visit around your ${d.noun}. Request a 15-minute call`));
      const contact = links(main).filter((l) => l.href.startsWith('/contact'));
      assert.deepEqual(contact.map((l) => l.text), ['Request a 15-minute call', 'Request a 15-minute call'], 'the hero and the call');
      for (const l of contact) assert.equal(l.href, `/contact?about=${d.aboutKey}`);
      assert.equal(d.aboutKey, d.slug);
    });

    test('no price and no operating detail: those are for the call and /faq', () => {
      assert.doesNotMatch(t, /\$\s?\d/, 'no price');
      assert.doesNotMatch(main, /href="\/(#)?pricing|\?about=(pricing|managed)/);
      assert.doesNotMatch(t, /invoice|month-end|receipts|per stand|field stops|itemized|budget/i);
    });

    test('the copy rules: no dashes, no "sample", no levels, no phone, no old offer, no old screens; one clay scene', () => {
      assert.doesNotMatch(html, /[–—]|&[mn]dash;|&#821[12];/);
      assert.doesNotMatch(html, /sample/i);
      assert.doesNotMatch(html, /Level\s*[12]\b|about=level-/i);
      assert.doesNotMatch(main, /tel:|331-271-6851|\(331\)/);
      assert.equal(t.match(OLD_OFFER), null, 'the old offer');
      assert.doesNotMatch(html, OLD_SHOTS);
      assert.equal(html.split('Our Wellness Network').length - 1, 1, 'the old name only as the alternate name in the JSON-LD');
      assert.deepEqual(tags(main, 'img').map((i) => attr(i, 'src').replace(/-\d+\.jpg$/, '')), ['/assets/img/visit-treats']);
      for (const img of tags(main, 'img')) assert.ok(attr(img, 'alt').length > 20, 'the scene is described');
      for (const s of sentences(main.replace(/<!--[\s\S]*?-->/g, ' '))) assert.ok(words(s) < 20, `under 20 words: "${s}"`);
    });
  });
}
