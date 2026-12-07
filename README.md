# ouroptimization.com

**Local Impressions** is a local public relations team in Chicago's western suburbs. The homepage is about local community marketing: the stands we design with each client, the relationships we build with the staff of the businesses that host them, how every request is tracked, the three portals, then the services (local referral partnerships, Meet the Owner interviews and monthly social media videos), each with its own page and call enquiry.

- Our field team introduces clients to nearby noncompeting businesses in groups of 20. We return to willing hosts to install a tracked countertop stand. The goal is 20 active hosts, each visited monthly.
- Our video team comes to the business to film a relaxed YouTube interview with its owner. For the monthly short-video package, we visit for one 2 to 3 hour shoot. We film 15 videos for the month in one day, edit them and post one every other day on TikTok and YouTube Shorts. The owner can ask for visits, videos or both.
- The managed local-network agreement bills its $600 monthly fee, new stands and actual refreshment receipts at month-end. Public sales pages, search metadata and social previews omit pricing. Discuss each service on the call. The video package has no published price.

November 24, 2026: the business was renamed **Local Impressions** (it was Our Local Network, and before that Our Wellness Network; both stay in the structured data as `alternateName`). The logo keeps the mark; "Local" stays in gold and "Impressions" is set in the same serif (Newsreader). The domain, the email address, the portal address and the legal name, OUR Optimization LLC, are unchanged.

Static HTML/CSS/JS, no build step on Netlify, no dependencies, no third-party requests. The industry pages are generated locally by `tools/build-industries.mjs` and committed (see Industry pages).

## Deploy

Netlify site "ouroptimization", linked to this repo, branch `main`. No build command; publish directory `.` (set in `netlify.toml`). Pull requests get a numbered deploy preview (`deploy-preview-N--ouroptimization.netlify.app`). The owner approves a deploy preview before anything goes to production.

## Pages

| URL | File | In the menu | Notes |
| --- | --- | --- | --- |
| `/` | `index.html` | Home | The hero (stands and staff relationships beside the area map), then design your stands, boots on the ground, everything is tracked, the three portals, our services and a call request. |
| `/services` | `services.html` | Services | Direct links to the three services, followed by partnership add-ons. |
| `/owner-interview` | `owner-interview.html` | Services | On-site YouTube interview and booking. |
| `/monthly-videos` | `monthly-videos.html` | Services | Monthly filming and posting schedule and booking. |
| `/field-team` | `field-team.html` | Services | Introductions, placement with permission and monthly visits. |
| `/social-media` | `social-media.html` | Services | The on-site YouTube owner interview and the monthly 15-video package for TikTok and YouTube Shorts. |
| `/industries` | `industries.html` | Industries | Eight industry guides, with example partner types. |
| `/industries/<slug>` | `industries/<slug>.html` | no | Generated pages with host examples and industry-specific enquiries. |
| `/referral-network` | `referral-network.html` | Services | Host matching, visits, stands and the partner agreement. |
| `/faq` | `faq.html` | FAQ | Local routes, videos, billing, hosts, data and healthcare questions. |
| `/about` | `about.html` | About | Mustafa's story and the team. |
| `/contact` | `contact.html` | Request a call (header button) | A 15-minute call request for any service or a mix. |
| `/online-search-network` | `online-search-network.html` | no | Add-on: Google Ads in your own account ("Your ads can be there when they do."). |
| `/review-tags` | `review-tags.html` | no | Add-on: tap-to-review tags. Keep the URL (printed tags may point at it). |
| `/website-design` | `website-design.html` | no | Add-on: a website. Keep the URL. |
| `/portals` | `portals.html` | Portal tour | The three portals: owner, front desk and runner, and what each login sees. Sign-ups reach your portal, and us; in the portal only you and your front desk see names and numbers, and our team's logins see counts; partners never see who signed up (November 23, 2026). December 2, 2026: the owner portal shows taps, scans and form sign-ups for each host (bookings only when verified); the runner portal is for our runner on the managed plan, or your own staff on software only. December 5, 2026: the front desk and form screens are captures of the current portal with a fictional practice, hosts and customers (Wrenfield Family Dental, Tallgrass Kids Gym and the others): the customer's callback form (`fd-form-phone`), the front desk's Callbacks list on desktop and on a phone (`fd-callbacks-desktop`, `fd-callbacks-phone`) and its Walk-ins list (`fd-walkins-phone`). The front desk has two tabs, Callbacks and Walk-ins; the page says what they do and nothing more. December 6, 2026: the page is a walkthrough. "From their front desk to yours." shows the stand, the form and the front desk, then the customer's form; each portal screen has its steps on the left and the screen on the right (phones: the screen, then the steps), with no numbers on either and no Demo labels (the hero says the screens use a fictional practice). Callbacks shows the desktop capture from 760px and the phone capture below it. The owner screens are cropped in CSS to the part of the window that holds the portal; no screen is a link and none opens a larger copy (December 6, 2026). The legacy `portal3-desk-inbox`, `portal3-phone-desk-status` and `portal3-phone-form` screens are deleted. The owner and runner screens come from the verified portal commit through the `managed-owner-network`, `managed-owner-routes`, `managed-runner` and `managed-runner-fan` slots (see Portal screenshots). The tour is also a mobile shortcut. |
| `/expo-vendors` | `expo-vendors.html` | no | Baby & Kids Health Expo table requests (noindex). Its header is the logo plus the Request a call button (November 23, 2026; worded Request a call since December 5, 2026), with no menu and no portal button. Keep the URL and the form (byte for byte). |
| `/privacy`, `/terms` | `privacy.html`, `terms.html` | footer | Terms last updated November 21, 2026. |
| `/thanks` | `thanks.html` | no | The call form's confirmation (noindex). |
| (any unknown URL) | `404.html` | no | Served with status 404. |

Services and Industries open standalone directories. Each of the three primary services opens at its own URL. The Services directory also lists Google Ads, review tags and website design as partnership add-ons. Mobile shortcuts are Home, Services, Industries and Portal tour. Each page uses the same three primary offers in its structured data.

## Industry pages (`tools/`)

The eight profiles in `tools/industries/` provide the local examples, six partner types, questions and booking language. The generator uses the homepage header and schema and writes the eight pages plus the industry directory links.

```
node tools/build-industries.mjs           # write the pages
node tools/build-industries.mjs --check   # fail if a page is out of date (tests/industries.test.mjs runs this)
```

The healthcare pages (med-spas, dental, chiropractic-physical-therapy) carry `<!-- TODO: attorney review of courtesy program before publishing healthcare pages -->`. `/tools/*` returns 404 on the site.

## Forms (Netlify Forms)

**Site configuration > Forms > Enable form detection** must be on. Netlify reads the forms from the static HTML at deploy, so redeploy after changing a form's fields. Set an email notification per form under **Site configuration > Notifications > Form submission notifications**.

- **`dinner-call`** on `/contact` posts to `/thanks` and uses honeypot `bot-field`. Keep its existing form and field names for submission history. The topic field (`dinner`) accepts the local referral partnership, the owner interview, short videos, a mix, add-ons or an undecided owner. A known `?about=` link selects the matching service and fills the message, while a direct visit keeps the choice open.
- **`expo-vendor`** on `/expo-vendors`: unchanged, byte for byte (a test pins it). The family QR-code forms for the expo live outside this repo; do not move their routes or endpoints.

## Switches (`assets/site-config.js`)

- The owner confirmed the healthcare portal statement for the production portal. The portal shows its HIPAA label only inside the signed-in portal of a practice whose attestation is recorded and whose live intake is on, so `hipaaText` states that condition in the owner's wording ("HIPAA-compliant portal software for practices with verified live intake.") and makes no claim about the stand sign, public forms or marketing services. The homepage portal section, portal tour, healthcare industry pages and FAQ use this wording when `hipaaConfirmed` is enabled.

## Homepage map and video-page photography

The homepage hero (December 7, 2026) is the headline "Your mini billboards inside 20 local businesses. We manage the relationships for you." with "inside 20 local businesses." in gold, then right under it "You pay nothing until all 20 businesses agree to display your sign." (`.hero-guarantee`, styled like the referral line), then "Local referral partnerships created, tracked and maintained for you.", then two cards that answer why a host's staff would mention you: "We work with you to design your stands." (the Glow Aesthetics Med Spa pair, `assets/img/stand-pair-*`, cropped from `display-medspa.png`) and "We build the relationships. Every month we visit each business that hosts your stand, with treats for the staff." (`assets/img/visit-chat-*`, clay figurines, shown whole with no outline: its AVIF and WebP files have a transparent ground, so the page shows through with no blend mode). The treats are hospitality and are never tied to referrals (`tests/site.test.mjs` checks every sentence that names them). The hero has no call button and no film links, at the owner's request; the call request is in the closing band. The "We keep you relevant in your community" line was taken out earlier.

Below the hero, in this order: "We work with you to design your stands." (the stands on the dental counter, with what goes on them), "Boots on the ground for your local business." (we visit, they host your stand, we come back), "Everything is tracked." (a customer taps the stand, the form shows which business sent them, the front desk calls them back on a large Callbacks screen, a monitor on its stand with no reception counter; `assets/img/stand-tap-*` is cropped from the same Glow photo; a static dashed line joins the three, with no moving dot and no pulsing ring), "Three portals. Everyone sees their part." (cards to each portal on the tour) and "Our services". The filming section and "One request, two screens." came out on December 6, 2026. Nothing on the page is numbered and nothing says Demo; the screenshot alt text says the names are fictional.

The artwork is an inline SVG map of an example area: towns, a creek and forest preserve, arterial roads, a rail line and a tollway, with a few subtle road labels. Your business is the deep green pin in the middle; the dashed gold ring is 10 miles out and is labeled "10 miles". Twenty host pins sit inside the ring, because the managed plan keeps relationships with 20 businesses within 10 miles, each one a kind of business a dental, med spa or clinic owner's patients already visit: General dentist, Specialty dentist, Med spa, Pediatric clinic, Family doctor, Fertility clinic, OB-GYN, Pharmacy, Urgent care, Chiropractor, Physical therapy, Eye doctor, Dermatology, Sleep clinic, ENT clinic, Daycare, Senior living, Gym, Pilates studio and Coffee shop. Nothing is written above the map and the center pin has no label beside it (the legend, the "Your business" label and the "Example area" eyebrow came out on December 6, 2026, at the owner's request): the ring label, the 20 pins and the list say it. The figure's caption is for screen readers only and starts "Illustrative map:". One line joins the General dentist and the Specialty dentist, labeled "Referral partners" at the bottom of the curve; it is the only line on the map.

The map is static (no script, no card). Where the map is at least 32.5rem wide (520px at the default text size) every pin carries its name; narrower (phones), or when the visitor has set a larger browser text size, the pins are plain (no numbers, at the owner's request on December 6, 2026) and the names are listed under the map, from the top of the map down. Text drawn at pin scale (the ring, the Referral partners label) is capped in px so it never outgrows the pins. The list is always in the page for screen readers; the pins repeat it and are hidden from them. Pin spots were chosen by a deterministic layout search so that no pin, name or label covers another or is cut off at 520px with names, or at 280px and 320px without names; bigger maps only add room. The map keeps the same proportions at every size so the whole ring is in view, and on phones it runs edge to edge (`tests/e2e-call.mjs` checks 280px to 1440px). The real Glow placement photograph is in the next section, "We work with you to design your stands."

The referral stand shown on the site is the Glow Aesthetics Med Spa display at Glendale Heights Family Dental. The social media photo is the owner's dental shoot, `assets/img/dental-social-shoot-source.png` (720 × 686): the photographer centred and the clinician on the right is intentional. It is the Social media videos preview, the Services shoot photo, and the Social Media and Monthly Videos photo. Its largest version, `dental-social-shoot-720.jpg`, keeps the original proportions; the 480 and 720 versions are made from the source. No location caption goes with it. Add client video examples only when supplied.

## Portal screenshots

The portal tour uses the Network, Routes and Route Runner screenshots from the working portal, each in its own slot beside its walkthrough steps; the homepage uses the Front Desk captures (`fd-*`) and links each portal card to the tour. The capture uses a fictional practice. No image on the site opens a larger copy when clicked (December 6, 2026, at the owner's request: the images are already large enough); the full-size originals stay in the repository for the provenance check. The source revision and file hashes are in `tools/portal-shots.lock.json`.

```
# write each image's alt text in tools/portal-shots.json first (look at the image)
python3 -I tools/import-portal-shots.py --portal ../our-wellness-portal --commit <full 40-character commit>
node --test tests/*.test.mjs
```

The importer reads the three screenshots at the selected portal revision, copies the originals and creates responsive AVIF, WebP and JPEG files. To re-render the slots from the lock file without touching the images (for example after editing an alt text), run `python3 -I tools/import-portal-shots.py --refill`. The release tests require all three originals and verify their hashes, and check that no page links to them or to any other image file.


## Brand assets

- Logo lockup (the infinity-W mark over "Local Impressions": "Local" in gold, "Impressions" in Newsreader, on the same baseline): `assets/img/own-logo-360.{webp,png}` (360 x 130) in the header, `assets/img/own-logo.png` (480 x 174) for structured data.
- Favicons (the mark on a cream square): `favicon.ico`, `apple-touch-icon.png`, `assets/owo-favicon.ico`, `assets/owo-icon-{16,32,192,512}.png`, `assets/owo-apple-touch-icon.png`, `assets/favicon-*.png`, `assets/icon-*.png`; the manifest is `site.webmanifest`.
- Share image: `assets/img/og-referral-stand.jpg` (1200 × 630), cropped from the Glow Aesthetics Med Spa stand photo at Glendale Heights Family Dental, the only stand the site shows. The earlier `og-local-pr.jpg` showed a blank acrylic stand and was deleted on December 6, 2026; links to it redirect to the current share image.
- Field team illustration: `assets/img/team-visit-{480,768,1080}.{avif,webp}`, clay figurines made with Higgsfield in the hero's style (not real people). The van is plain: its infinity mark was painted out of all nine files, and an e2e check keeps it out.
- Portal screenshots: see Portal screenshots. The old `assets/img/portal2-*`, `portal3-*` and `portal-*` screenshots were deleted on December 6, 2026; tests keep them off every page. The front desk and form screens are fictional captures of the current portal (December 5, 2026), each as AVIF, WebP and JPEG: `fd-form-phone-{390,780}` (the public callback form a customer opens from a stand), `fd-callbacks-phone-{390,780}` and `fd-callbacks-desktop-{910,1820}` (the front desk's Callbacks list), and `fd-walkins-phone-{390,780}` (its Walk-ins list). The single Callbacks row (`fd-callback-row-*`) was deleted on December 6, 2026 with the section that used it. Their alt text ends "Fictional names."

Fonts: headlines in Plus Jakarta Sans and Inter as the text fallback, both self-hosted (SIL Open Font License, licences in `assets/fonts/`). Text uses the phone's own face first: SF Pro on Apple devices, Roboto on Android. The big brands' own faces (Google Sans, SF Pro as a web font, Samsung Sharp Sans, Nike Futura, adidas) are licensed to their owners only, so they are not shipped.

## URLs and redirects (`netlify.toml`)

- Old homepage links to the service or industry sections open the matching directory. Old video option links open the matching service page. Browser Back and Forward use native scroll restoration.
- Clean URLs: every page's `.html` URL 301s to its clean URL.
- `/flyer-network`, `/flyer-network.html` and every older flyer path (`/flyer-drops`, `/flyers`, `/direct-mail`, ...) 301 straight to `/referral-network`, so old links and printed QR codes keep working.
- Retired pages 301 to the page that covers them; no redirect points at another redirect (a test checks this).
- November 24, 2026: the private dinners page was retired. `/patient-network`, `/patient-network.html` and the older paths that led to it (`/patient-dinners`, `/events`, with and without `.html`) 301 to the home page; it is out of the sitemap, and `/contact?about=patient-network` prefills a plain call request. The contact form keeps its Netlify name `dinner-call` and its field name `dinner` (renaming them would split the form's submission history); visitors never see either name. The terms and the privacy policy still mention the dinner: they are legal text, for the owner and the attorney to update.
- `/tests/*`, `/tools/*`, `/README.md`, `/netlify.toml` and `/.claude/*` return 404: they are in the repo but not part of the site.
- `/boots-on-the-ground`, `/growth-team` (and their `.html`) 301 straight to `/field-team`.
- `/pricing`, `/pricing.html` and the old home pricing anchor lead to the contact page.
- Security headers (CSP, `nosniff`, frame and referrer policies) are set for every path.

## Content rules

Use “Your local public relations team.” Lead with the work our people do for a client and a 15-minute call. Keep pricing in a direct conversation and the applicable terms. Keep operational detail in the FAQ and the portals.

Use the owner's actual material for results, testimonials and published client videos. Describe taps, scans and callback requests by host. List bookings only when verified. The client's team calls leads. Coffee and breakfast are hospitality for the host's staff. No one is compensated for referrals. Keep the published legal text and healthcare review notes intact.

## Tests

Run the static tests and verify generated pages are current.

```
node --test tests/*.test.mjs
node tools/build-industries.mjs --check
```

With Playwright and a local server that implements Netlify redirects, run the browser scenarios. These check phone and desktop layouts, booking topics and validation, service pages, portal images and previous URLs. The browser suite intercepts all form submissions.

```
E2E_BASE_URL=http://localhost:8770 node tests/e2e-call.mjs
```

## The client portal

A separate app (repo `our-wellness-portal`, on Render behind Cloudflare at https://www.ournetworkportal.com). The site only links to it; its screenshots come only from the verified commit the owner relays (see Portal screenshots).

## Links and underlines

No text on the site is underlined. A link inside a sentence is set apart from the words around it by the brand gold (#7d6028, bright gold on dark sections) and a heavier weight; every other link is a button, a tab, a card or an arrow link. Every link and control keeps a visible keyboard focus ring. A unit test rejects any underline rule and a browser check sweeps the main pages.
