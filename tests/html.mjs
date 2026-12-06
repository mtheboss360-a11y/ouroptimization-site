// Shared helpers for the static page tests (not a test file itself; node --test runs *.test.mjs).
// Regex based: the markup is ours and regular.
import { readFileSync, readdirSync } from 'node:fs';

export const ROOT = new URL('../', import.meta.url);
export const read = (p) => readFileSync(new URL(p, ROOT), 'utf8');

/* Public routes and their page or parent section in the main navigation. */
export const PAGES = [
  { file: 'index.html', url: '/', nav: 'Home' },
  { file: 'services.html', url: '/services', nav: 'Services' },
  { file: 'industries.html', url: '/industries', nav: 'Industries' },
  { file: 'owner-interview.html', url: '/owner-interview', nav: 'Services' },
  { file: 'monthly-videos.html', url: '/monthly-videos', nav: 'Services' },
  { file: 'field-team.html', url: '/field-team', nav: 'Services' },
  { file: 'social-media.html', url: '/social-media', nav: 'Services' },
  { file: 'referral-network.html', url: '/referral-network', nav: 'Services' },
  { file: 'portals.html', url: '/portals', nav: 'Portal tour' },
  { file: 'faq.html', url: '/faq', nav: 'FAQ' },
  { file: 'about.html', url: '/about', nav: 'About' },
  { file: 'contact.html', url: '/contact', nav: null },
  { file: 'online-search-network.html', url: '/online-search-network', nav: 'Services' },
  { file: 'review-tags.html', url: '/review-tags', nav: 'Services' },
  { file: 'website-design.html', url: '/website-design', nav: 'Services' },
  { file: 'expo-vendors.html', url: '/expo-vendors', nav: null, brandOnly: true, noindex: true },
  { file: 'privacy.html', url: '/privacy', nav: null },
  { file: 'terms.html', url: '/terms', nav: null },
  { file: 'thanks.html', url: '/thanks', nav: null, noindex: true },
  { file: '404.html', url: null, nav: null, noindex: true },
  { file: 'industries/med-spas.html', url: '/industries/med-spas', nav: 'Industries', industry: true },
  { file: 'industries/dental.html', url: '/industries/dental', nav: 'Industries', industry: true },
  { file: 'industries/chiropractic-physical-therapy.html', url: '/industries/chiropractic-physical-therapy', nav: 'Industries', industry: true },
  { file: 'industries/gyms-fitness-studios.html', url: '/industries/gyms-fitness-studios', nav: 'Industries', industry: true },
  { file: 'industries/salons-barbershops.html', url: '/industries/salons-barbershops', nav: 'Industries', industry: true },
  { file: 'industries/restaurants-cafes.html', url: '/industries/restaurants-cafes', nav: 'Industries', industry: true },
  { file: 'industries/home-services.html', url: '/industries/home-services', nav: 'Industries', industry: true },
  { file: 'industries/auto-shops.html', url: '/industries/auto-shops', nav: 'Industries', industry: true }
];
/* The first four links also appear in the mobile tab bar. */
export const NAV = [['Home', '/'], ['Services', '/services'], ['Industries', '/industries'], ['Portal tour', '/portals'], ['FAQ', '/faq'], ['About', '/about']];
export const PORTAL = 'https://www.ournetworkportal.com';
export const ORIGIN = 'https://ouroptimization.com';
/* Words that must never appear on the site, built from pieces so this file does not contain them.
   December 2, 2026: the town line from an unmerged change never shipped; it stays out of every file. */
export const FORBIDDEN = [
  ['Our', 'Wellness', 'Connections'].join(' '), '$' + '400 a month', '$' + '800 a month', '$' + '500 a month', '$' + '700', '$' + '1,400',
  ['three', 'tap-to-sign-up', 'stands'].join(' '), ['signs made for you at no', 'extra cost'].join(' '), ['Franklin', 'Park'].join(' ')
];

/* December 2, 2026: the $600 managed plan (the owner's offer, December 2, 2026). */
export const SLOGAN = 'Your local public relations team.';
export const OG_ALT = 'A Glow Aesthetics Med Spa referral stand with a QR code on the front desk at Glendale Heights Family Dental.';
/* The old offer, retired on December 2, 2026: these appear on no served page except the attorney's terms. */
export const OLD_OFFER = /\btrial\b|first-month|Neighbou?rhood plan|Community plan|\b(5|five) businesses per route|\bper route\b|up to (5|five) businesses for a route|\b(your|our) team visits\b|Your team or ours|tap-to-schedule|30-day|within 30 days|fee comes back|refund|money back|priced on a call|included in your plan|at no charge|founding/i;
/* The old dashboard screenshots: never on any page again. December 5, 2026: that includes every portal3 screen. The
   last ones (portal3-desk-inbox, portal3-phone-desk-status, portal3-phone-form) showed a front desk the portal no longer
   has (status buttons and notes), and gave way to captures of the current Front Desk. */
export const OLD_SHOTS = /\/assets\/img\/(portal2-|portal3-|portal-(leads|months|neighborhoods|overview|phone|timeline)\b)/;
/* The current Front Desk (only two tabs, Callbacks and Walk-ins) and the public callback form a customer opens from a
   stand, captured with a fictional practice, hosts and customers (December 5, 2026). /portals shows all four. */
export const FICTIONAL_SHOTS = ['fd-form-phone', 'fd-callbacks-phone', 'fd-callbacks-desktop', 'fd-walkins-phone'];
/* The portal screenshot slots, filled only by tools/import-portal-shots.py from the verified portal commit. They live on
   /portals; since the December 2026 redesign Home shows the sign, the callback form and the front desk, and links there. */
/* December 6, 2026: one slot per screen, so the walkthrough steps can sit beside each one */
export const SLOTS = { 'portals.html': ['managed-owner-network', 'managed-owner-routes', 'managed-runner', 'managed-runner-fan'] };
export function slot(src, name) {
  const m = new RegExp(`<!-- slot:${name}:start[^>]*-->([\\s\\S]*?)<!-- slot:${name}:end -->`).exec(src);
  return m ? m[1] : null;
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"', eacute: 'é', middot: '·', copy: '©', hellip: '…' };
export const decode = (s) => s
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&([a-z]+);/gi, (m, n) => (n in ENTITIES ? ENTITIES[n] : m));
/* Visible text: comments, scripts and tags removed, entities decoded, curly quotes straight, spaces collapsed. */
export const text = (s) => decode(s.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ''))
  .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
export const attr = (tag, name) => {
  const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(tag);
  return m ? (m[1] ?? m[2]) : null;
};
export const hasAttr = (tag, name) => new RegExp(`\\s${name}(?:\\s*=|[\\s>/])`, 'i').test(tag);
export const tags = (src, name) => [...src.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map((m) => m[0]);
/* Inner HTML of the element with this id (handles nesting of the same tag name). */
export function byId(src, id) {
  const open = new RegExp(`<([a-z0-9]+)\\b[^>]*\\sid="${id}"[^>]*>`, 'i').exec(src);
  if (!open) return null;
  const name = open[1];
  const re = new RegExp(`<${name}\\b[^>]*>|</${name}>`, 'gi');
  re.lastIndex = open.index + open[0].length;
  let depth = 1, m;
  while ((m = re.exec(src))) {
    depth += m[0][1] === '/' ? -1 : 1;
    if (depth === 0) return src.slice(open.index + open[0].length, m.index);
  }
  return null;
}
export const mainOf = (src) => src.slice(src.indexOf('<main'), src.indexOf('</main>'));
/* The sentences a visitor reads: every block (paragraph, list item, heading, cell, link, caption) ends a sentence too. */
export const sentences = (src) => text(src.replace(/<\/(p|li|h[1-6]|dd|dt|figcaption|summary|a|div|td|th)>/gi, '$& ¶ '))
  .split(/\s*¶\s*|(?<=[.?!])\s+/).map((s) => s.trim()).filter(Boolean);
/* A sentence that says what we do not do ("We never ...", "No guarantees.", "We don't promise ..."). */
export const NEGATION = /\b(never|not|no|don't|doesn't|won't|nobody|nothing)\b|whether or not/i;
export const links = (src) => [...src.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)].map((m) => ({ href: attr(m[0], 'href'), text: text(m[1]), tag: m[0] }));

/* Every text file in the repository (not .git, not the fonts, not images other than SVG). */
export function repoTextFiles() {
  const out = [];
  const walk = (dir) => {
    for (const e of readdirSync(new URL(dir, ROOT), { withFileTypes: true })) {
      const p = dir + e.name;
      if (e.isDirectory()) { if (!['.git', 'node_modules', 'fonts'].includes(e.name)) walk(p + '/'); continue; }
      if (/\.(html|css|js|mjs|md|toml|xml|txt|webmanifest|json|svg)$/i.test(e.name) || ['.gitignore'].includes(e.name)) out.push(p);
    }
  };
  walk('');
  return out;
}
