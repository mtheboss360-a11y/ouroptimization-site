# ouroptimization.com

**Local Impressions** ("Boots on the ground for your local business.") is a service of OUR Optimization LLC, a local company in Chicago's western suburbs (Oak Brook, Lombard, Elmhurst, Naperville, Downers Grove, Hinsdale). The site has one job: get an owner to book a 15-minute call.

December 2, 2026: the **$600 managed plan** (the owner's approved offer) replaced the old offer (the trial, the Neighborhood and Community plans, routes of 5 businesses, the "Your team or ours" levels). We choose 20 nearby businesses that share the client's customers and never compete with the client. Our runner visits each one in person with coffee, donuts or breakfast for the staff, asks permission and agrees on a visible spot; where they say yes, the runner comes back, installs the client's custom countertop stand (QR code and NFC tap) and tests it. We keep adding businesses in batches of 20 until 20 different hosts show a tested stand (how many say yes, and how long it takes, varies: no page promises a timeline). Up to 30 field stops a month; an installation counts as that host's visit for the month; once all 20 are in, every host is visited once a month. One itemized month-end invoice: the $600 fee, new stands at the client's agreed price per stand, and refreshments at actual receipts within the agreed budget (the owner's numbers, a $7 stand and $96 of receipts, appear only labelled "Example only:"). The portal shows taps, scans and form sign-ups for each host, and bookings only when verified. Software only (the portal, no runner, no price set: "ask on a call") is a separate, smaller offer.

November 24, 2026: the business was renamed **Local Impressions** (it was Our Local Network, and before that Our Wellness Network; both stay in the structured data as `alternateName`). The logo keeps the mark; "Local" stays in gold and "Impressions" is set in the same serif (Newsreader). The domain, the email address, the portal address and the legal name, OUR Optimization LLC, are unchanged.

Static HTML/CSS/JS, no build step on Netlify, no dependencies, no third-party requests. The industry pages are generated locally by `tools/build-industries.mjs` and committed (see Industry pages).

## Deploy

Netlify site "ouroptimization", linked to this repo, branch `main`. No build command; publish directory `.` (set in `netlify.toml`). Pull requests get a numbered deploy preview (`deploy-preview-N--ouroptimization.netlify.app`). The owner approves a deploy preview before anything goes to production.

## Pages

| URL | File | In the menu | Notes |
| --- | --- | --- | --- |
| `/` | `index.html` | Home | December 2, 2026: the managed plan. 1. The hero, over the half orb (`assets/home-orb.js`): "Boots on the ground for your local business.", one line on the stand and the runner, "$600 a month. Billed at month-end.", Book a call (`/contact?about=managed`) and See pricing, and the owner's photos of three counter stands. 2. `#how` "How it works": five steps (we pick 20 businesses; our runner visits; we install your stand; we fill all 20, how many say yes varies; we check every month) beside the coffee scene. 3. `#pricing` "One plan. $600 a month.": the managed plan card, the month-end invoice card (the $600 fee, new stands at your agreed price, refreshments at actual receipts within your budget, and the owner's numbers labelled "Example only:"), then software only, separate and smaller, with a text link to `/contact?about=software-only`. 4. `#industries` "Who shares your customers" (production's section, unchanged): six kinds of business, then the industry cards. 5. `#never` "What we never do": no competitors, no referral rewards, no promises we can't keep. 6. `#portal` "Your portal": taps, scans and form sign-ups for each host, bookings only when verified, and the screenshot gallery (the `managed-gallery` slot; empty until the verified screenshots are imported, see Portal screenshots). Then the hidden testimonial and the closing call (`#book`, the phone number). The old `#in-person`, `#levels` and `#dashboard` beats and the portal tour are gone. |
| `/#pricing` | (home section) | Pricing | December 2, 2026: the menu's Pricing item, after How it works (under More on phones). `/pricing` and `/pricing.html` 301 here. |
| `/field-team` | `field-team.html` | Field Team | December 2, 2026: "Boots on the ground, every month." What the runner does: the first visit (`#treats`: coffee, donuts or breakfast for the staff, Treats for Staff, modest, then permission and a visible spot), the stand (`#stand`: QR code and NFC tap, tested), getting to 20 (`#on-the-ground`), every month (`#monthly`: up to 30 field stops), the price (`#price`: $600 and the invoice lines) and what you see (`#tracking`, in words, linking `/#portal`). No portal tour and no demo figures. Was `/boots-on-the-ground` (301). |
| `/#industries` | (home section) | Industries | The menu item jumps to the home page's "Who shares your customers" beat: the six kinds of business, then the industry cards. `/industries` itself still 301s home (an old page). |
| `/industries/<slug>` | `industries/<slug>.html` | no | Eight industry pages: med-spas, dental, chiropractic-physical-therapy, gyms-fitness-studios, salons-barbershops, restaurants-cafes, home-services, auto-shops. Generated; do not edit by hand. December 2, 2026: one template for all eight, the managed plan (see Industry pages). |
| `/referral-network` | `referral-network.html` | How it works | December 2, 2026: "Your stand at 20 nearby businesses. Placed and checked by our runner." Matching (`#matching`, `#choosing`), the visit (`#route`), the stand (`#nfc`), the coffee (`#treats`), every month (`#month`), the month-end invoice (`#invoice`, with the labelled example), what you see in the portal (`#dashboard`, in words, linking `/#portal`), what we never do (`#never`), the one-page agreement with every host (`#agreement`), and the two separate offers (`#levels`: the managed plan, and software only with no runner and no price; the buttons link to `/contact?about=managed` and `?about=software-only`). Every anchor other pages link to stays. |
| `/faq` | `faq.html` | FAQ | Short answers that point to the page that explains each topic: how it works (with the add-ons, `#add-ons`), price and billing (December 2, 2026: `#cost`, `#invoice` with the labelled example, `#stands`, `#software-only`), Treats for Staff (who pays: actual receipts within your budget; "Treats are shared with the whole staff on every visit, whether or not anyone refers a customer."), hosts and results (`#guarantee`: no guarantee of clients, bookings or a timeline), leads and data, healthcare practices (the compliance sentence and the attorney TODO). Every question has a real answer; "Is there a page for my kind of practice?" links all eight industry pages. The 30-day guarantee is no longer on the FAQ (it stays only in the attorney's terms). |
| `/about` | `about.html` | About | Who we are, our story (`#story`, November 23, 2026: Mustafa Siddiqui, his mom Dr. Farhana's pediatric clinic, the flyers he ran himself, its growth from 380K to more than 800K in revenue, and that clients work with him directly; add nothing he has not said), how we work, what we put in writing (the one-page partner agreement, signed when our team visits). |
| `/contact` | `contact.html` | Contact | The call form (see Forms), unchanged. December 2, 2026: "On the call" lists what our runner does on each visit and the $600 plan and your month-end invoice. |
| `/online-search-network` | `online-search-network.html` | no | Add-on: Google Ads in your own account ("Your ads can be there when they do."). |
| `/review-tags` | `review-tags.html` | no | Add-on: tap-to-review tags. Keep the URL (printed tags may point at it). |
| `/website-design` | `website-design.html` | no | Add-on: a website. Keep the URL. |
| `/portals` | `portals.html` | Portals | The three portals: owner, front desk and runner, and what each login sees. Sign-ups reach your portal, and us; in the portal only you and your front desk see names and numbers, and our team's logins see counts; partners never see who signed up (November 23, 2026). December 2, 2026: the owner portal shows taps, scans and form sign-ups for each host (bookings only when verified); the runner portal is for our runner on the managed plan, or your own staff on software only. The fictional front desk and form screens stay (`portal3-desk-inbox`, `portal3-phone-desk-status`, `portal3-phone-form`); the old owner and runner screens are gone, and the `managed-owner`, `managed-runner` and `managed-runner-fan` slots wait for the verified screenshots. On phones it sits under More. |
| `/expo-vendors` | `expo-vendors.html` | no | Baby & Kids Health Expo table requests (noindex). Its header is the logo plus the Book a call button (November 23, 2026), with no menu and no portal button. Keep the URL and the form (byte for byte). |
| `/privacy`, `/terms` | `privacy.html`, `terms.html` | footer | Terms last updated November 21, 2026. |
| `/thanks` | `thanks.html` | no | The call form's confirmation (noindex). |
| (any unknown URL) | `404.html` | no | Served with status 404. |

Every page shares the same header (the menu: Home, Field Team, Industries, How it works, Pricing (December 2, 2026: `/#pricing`), Portals, FAQ, About, Contact, then a Book a call button to /contact (in the pinned menu row on desktop) and a quieter Client Portal button to https://www.ournetworkportal.com, which reads "Portal" on phones and moves under More below 380px (November 23, 2026); on phones the bottom tab bar: Home, Field Team, Industries, How it works, More) and the same one-line footer ("Local Impressions is a service of OUR Optimization LLC.", Privacy Policy, Terms of Service). The one exception is `/expo-vendors`: the logo and the Book a call button only. Every page also shares the home page's structured data (the slogan "Boots on the ground for your local business.", the $600 `Offer`, and `areaServed` "Chicago's western suburbs, Illinois") and the share image's description (a test checks both).


November 21, 2026: pricing came off the site. December 2, 2026: it is back as the home page's `#pricing` section; `/pricing` and `/pricing.html` 301 to `/#pricing`.

## Industry pages (`tools/`)

Each industry is one JSON file in `tools/industries/<slug>.json`: only what differs by industry (`people`, `competitors`, six `partners`, `treatsIntro`, three `treatExamples`, `portalNote`, 2 or 3 questions, title and description, `aboutKey` and `aboutText`). December 2, 2026: one template for all eight pages, the managed plan. After the hero (with the plan at a glance): where your stand goes (`#partners`, never a competitor), the first visit (`#visits`, the coffee scene), the stand (`#stand`, the stand scene), getting to 20 and every month (`#month`), the price (`#plan`: $600, the invoice lines, linking `/#pricing`; the owner's example numbers stay on the home page), your portal in words (`#portal`, linking `/#portal`; no screenshots), then the questions and the call. Every line about the plan, the price, the stand and the portal is written once, in the builder. The old "focused" and "full" templates and their fields (`focused`, `notes`, `notesTitle`, `exclusivity`) are retired: the builder refuses them, and it refuses any price but $600, the old offer's words, an old portal screenshot, the phone number and the word "sample". `tools/build-industries.mjs` builds `industries/<slug>.html` and writes the home page's Industries cards between the `industries:start` and `industries:end` markers. The header, footer and structured data are copied from `index.html`, so change those there first.

```
node tools/build-industries.mjs           # write the pages
node tools/build-industries.mjs --check   # fail if a page is out of date (tests/industries.test.mjs runs this)
```

The healthcare pages (med-spas, dental, chiropractic-physical-therapy) carry `<!-- TODO: attorney review of courtesy program before publishing healthcare pages -->`. `/tools/*` returns 404 on the site.

## Forms (Netlify Forms)

**Site configuration > Forms > Enable form detection** must be on. Netlify reads the forms from the static HTML at deploy, so redeploy after changing a form's fields. Set an email notification per form under **Site configuration > Notifications > Form submission notifications**.

- **`dinner-call`** on `/contact`, posts to `/thanks`, honeypot `bot-field`, validated by `assets/call.js`. Fields: `name`, `clinic`, `phone`, `email` (optional), `town`, `best_time`, `dinner` (what to talk about: Referral routes / Online search / review tags / website / Patient dinner / Not sure yet; the field keeps its old name so Netlify keeps one column) and `message` (optional; its help text asks for no patient information). Links like `/contact?about=managed` prefill the message; the keys are in `assets/call.js`, and every key a page links to must be one of them (a test checks). December 2, 2026: `?about=managed` prefills "I'm interested in the $600 managed plan." and `?about=software-only` "I'm asking about software only, with my own team visiting."; the old `?about=level-2` and `?about=level-1` keep working and prefill those same two messages.
- **`expo-vendor`** on `/expo-vendors`: unchanged, byte for byte (a test pins it). The family QR-code forms for the expo live outside this repo; do not move their routes or endpoints.

## Switches (`assets/site-config.js`)

- `hipaaConfirmed` (default `false`) and `hipaaText` (default empty): a HIPAA sentence on the healthcare industry pages and the FAQ. Leave both off until the owner has confirmed it is true for every healthcare client (business associate agreements, a documented risk assessment, safeguards for the sign-ups the portal holds). This file is public, so no unconfirmed claim goes in it.

## The orbs

The home hero carries the half orb the owner picked (`assets/home-orb.js`, first shipped October 24, 2026): a green dot-orb rising from the corner, your business at its gold centre, and six illustrated owners (a first name and a kind of business, never a real person or business) connecting to it. It builds once per visit, keeps the owners clear of the words and sits above the phone tab bar. How it works uses the same orb, whole (`assets/match-orb.js`).


December 2, 2026: the portal tour (the old dashboard's four screens behind tabs on home, `/field-team` and `/referral-network`) and its five demo figures came off with the sections that held them. No page shows an old dashboard screenshot (`portal2-*`, or the old `portal3` owner overview, runner week and runner route); a test checks every page.

## Portal screenshots

The home page gallery (`index.html`, slot `managed-gallery`) and the `/portals` owner and runner screens (slots `managed-owner`, `managed-runner`, and `managed-runner-fan` for the hero's phone fan when the runner screen is a phone screen) are filled only from the owner's handoff: `docs/screenshots/managed-network/owner-network`, `owner-routes` and `runner` (`.png` or `.webp`) in the portal repo (`mtheboss360-a11y/our-wellness-portal`), at the verified commit the owner relays. Never the old dashboard, never a mockup, never real portal data. Until then the slots stay empty.

```
# write each image's alt text in tools/portal-shots.json first (look at the image)
python3 -I tools/import-portal-shots.py --portal ../our-wellness-portal --commit <full 40-character commit>
node --test tests/*.test.mjs
```

The importer reads the three files at that commit, writes the responsive copies (`assets/img/managed-<name>-<width>.{avif,webp,jpg}`), fills the slots (labelled Owner and Runner, with the captions in `tools/portal-shots.json`), and records the commit, paths, sizes and sha256 in `tools/portal-shots.lock.json`. `tests/site.test.mjs` is the release gate: with no lock file, every slot must be empty and no `managed-*` image may exist; with one, the commit must be 40 hex characters, the three images must come from `docs/screenshots/managed-network/`, every file it lists must exist, and each slot must hold only those images, with alt text.


## Brand assets

- Logo lockup (the infinity-W mark over "Local Impressions": "Local" in gold, "Impressions" in Newsreader, on the same baseline): `assets/img/own-logo-360.{webp,png}` (360 x 130) in the header, `assets/img/own-logo.png` (480 x 174) for structured data.
- The mark alone: `assets/img/owc-mark-light.{webp,png}` for light backgrounds, `assets/img/owc-mark-on-dark.{webp,png}` for dark ones (the closing band).
- Favicons (the mark on a cream square): `favicon.ico`, `apple-touch-icon.png`, `assets/owo-favicon.ico`, `assets/owo-icon-{16,32,192,512}.png`, `assets/owo-apple-touch-icon.png`, `assets/favicon-*.png`, `assets/icon-*.png`; the manifest is `site.webmanifest`.
- Share image: `assets/img/og-network.jpg` (1200 x 630): the logo above "Boots on the ground for your local business." (December 2, 2026; rendered with `assets/img/own-logo.png`). Every page's `og:image:alt` describes it that way. The old share images and the old logo 301 to the new ones.
- Business matching illustration: `assets/img/matching-map-*` (on `/referral-network`, labelled "Example").
- Field team illustration: `assets/img/team-visit-{480,768,1080}.{avif,webp}`, clay figurines made with Higgsfield in the hero's style (not real people).
- Portal screenshots: see Portal screenshots. The old `assets/img/portal2-*` files are on no page; `/portals` keeps only its fictional front desk and form screens (`portal3-desk-inbox`, `portal3-phone-desk-status`, `portal3-phone-form`).

Fonts: headlines in Plus Jakarta Sans and Inter as the text fallback, both self-hosted (SIL Open Font License, licences in `assets/fonts/`). Text uses the phone's own face first: SF Pro on Apple devices, Roboto on Android. The big brands' own faces (Google Sans, SF Pro as a web font, Samsung Sharp Sans, Nike Futura, adidas) are licensed to their owners only, so they are not shipped.

## URLs and redirects (`netlify.toml`)

- Clean URLs: every page's `.html` URL 301s to its clean URL.
- `/flyer-network`, `/flyer-network.html` and every older flyer path (`/flyer-drops`, `/flyers`, `/direct-mail`, ...) 301 straight to `/referral-network`, so old links and printed QR codes keep working.
- Retired pages 301 to the page that covers them; no redirect points at another redirect (a test checks this).
- November 24, 2026: the private dinners page was retired. `/patient-network`, `/patient-network.html` and the older paths that led to it (`/patient-dinners`, `/events`, with and without `.html`) 301 to the home page; it is out of the sitemap, and `/contact?about=patient-network` prefills a plain call request. The contact form keeps its Netlify name `dinner-call` and its field name `dinner` (renaming them would split the form's submission history); visitors never see either name. The terms and the privacy policy still mention the dinner: they are legal text, for the owner and the attorney to update.
- `/tests/*`, `/tools/*`, `/README.md`, `/netlify.toml` and `/.claude/*` return 404: they are in the repo but not part of the site.
- `/boots-on-the-ground`, `/growth-team` (and their `.html`) 301 straight to `/field-team`.
- December 2, 2026: `/pricing` and `/pricing.html` 301 to `/#pricing`. A redirect that ends in an `#anchor` must land on a section that exists, and every anchor production linked to across pages must still exist (tests check both).
- Security headers (CSP, `nosniff`, frame and referrer policies) are set for every path.

## Content rules

- The brand is Local Impressions, "Boots on the ground for your local business."; the company in legal text is OUR Optimization LLC. Service area: Chicago's western suburbs (the structured data says "Chicago's western suburbs, Illinois"; the footer is one legal line). Black type with gold accents (the existing CSS variables).
- December 2, 2026: the facts of the managed plan come only from the owner's approved offer. Prices: $600 only on the pages that describe the plan; the owner's $7 and $96 only in a sentence labelled "Example only:"; no other amounts on any page but the terms. The old offer (the trial, the Neighborhood and Community plans, routes of 5 businesses, "Your team visits" and "Our team visits", the tap-to-schedule card, the 30-day refund) appears on no page but the attorney's terms. Never a promised timeline, never guaranteed clients or bookings. Plain copy: on the pages this release rewrote, every sentence is under 20 words.
- Never on the site: invented reviews, testimonials, statistics, scores or results, and medical claims. Examples are labelled "Example".
- The phone number appears only on the home page's closing call, `/contact` and `/thanks` (plus the structured data).
- The client's team calls the leads; the site never says we do. Nobody is paid per referral or per customer.
- The old "Level 1" and "Level 2" labels appear nowhere (pages, prefills and tests check this). The two offers are the managed plan and software only.
- Treats for Staff: coffee, donuts or breakfast for the host's staff, simple hospitality, billed at actual receipts within the agreed budget. Never gift cards, cash, free services or anything of real value. Never connected to referrals, sign-ups or results anywhere except the one FAQ line that says they are shared whether or not anyone refers a customer.
- Name-tracked sign-ups are described only as measuring campaign performance for the client, never as a basis for rewarding anyone.
- No legal conclusions and no claims of attorney review. Healthcare pages carry the attorney-review TODO comment.
- The terms and the privacy policy are the owner's attorney's: their text is unchanged (a test pins it), and they still describe the old offer until the attorney updates them. A testimonial section waits, commented out, in index.html until the owner gives a real quote.
- No placeholder text anywhere, and nothing links to `/pricing` (the price is at `/#pricing`).
- Plain words, short sentences; each page explains its own topic and points to the others instead of repeating them.
- Copy uses no em or en dashes, and never the word "sample" (a test checks every page, head and comments included).
- `node --test` holds a list of retired words that must appear nowhere in the files the site serves.

## Tests

Unit tests (Node 18+, no dependencies):

```
node --test tests/*.test.mjs
```

- `tests/site.test.mjs`: every page's head (title, description, canonical, Open Graph, Twitter, icons, one h1), the LocalBusiness data (the slogan, the $600 `Offer`, the service area), the header (the menu with Pricing, the phone tab bar's first four items and More) and the footer (one legal line), the retired words, dashes and "sample", where the phone number may appear, internal links and anchors (and every anchor production linked to, and every redirect's anchor), images, the redirects, the sitemap, the two forms (both pinned byte for byte), the legal text (pinned), the favicon set. December 2, 2026: the old offer on no page but the terms; the price rules ($600, and $7 and $96 only labelled "Example only:"); how many say yes varies and no timeline; what the portal shows; nobody paid per referral; software only separate, with no price; sentences under 20 words; the treats never tied to referrals; no old dashboard screenshots; and the portal screenshot release gate (see Portal screenshots).
- `tests/home.test.mjs`: the home page section by section (order, head tags, hero, how it works in five steps, pricing with the invoice and the labelled example, software only, who shares your customers, what we never do, your portal and its gallery slot, the hidden testimonial, the closing call), `/pricing` to `/#pricing`, the Field Team page, How it works, the FAQ's price, treats and guarantee answers, and the old portal tours gone.
- `tests/call.test.mjs`: the call form and `assets/call.js` (validation rules and `?about=` prefills: `managed` and `software-only`, the old level keys landing on them, and every key a page links to known).
- `tests/industries.test.mjs`: the industry pages match their data (the generator's `--check`), the order, healthcare marking, modest treats, the retired template fields, and each of the eight pages section by section (the plan at a glance, where your stand goes, the first visit, the stand, getting to 20, the price, the portal in words, the questions with the healthcare sentence and the attorney TODOs, the call, the copy rules).
- `tests/html.mjs`: shared helpers and the page list (not a test file).

Browser tests (Playwright, against a local server that applies the `netlify.toml` redirects; every form POST is intercepted, nothing is ever submitted):

```
E2E_BASE_URL=http://localhost:8770 node tests/e2e-call.mjs
```

They cover the call form end to end, the `?about=` prefills (`managed`, `software-only` and the old level keys), the old links and redirects (including /boots-on-the-ground and /growth-team to /field-team, and /pricing to /#pricing, landing on the section), the logo, Book a call in every header (the expo page included), the HIPAA switch on a healthcare page, the half orb hero, the title and the price line, the home page's sections in order at 320, 390, 768 and 1280 px (software only smaller than the plan, prices only as the plan allows, the gallery empty until the lock file exists), the industry pages' one template, `/portals` (the fictional screens load, the owner and runner slots wait), no "Level 1" or "Level 2", the phone tab bar and its More sheet (Pricing under More), and the Field Team page.

## The client portal

A separate app (repo `our-wellness-portal`, on Render behind Cloudflare at https://www.ournetworkportal.com). The site only links to it; its screenshots come only from the verified commit the owner relays (see Portal screenshots).
