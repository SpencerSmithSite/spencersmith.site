# Site audit

Read-only review of the Next.js portfolio in this repository (App Router, hosted on Vercel) and the static Council pages under `public/council/`. Nothing in this file has been implemented.

Reviewed on 31 October 2026 against the code as committed, including `package.json` (`next@15.2.8`) and the files under `public/`.

The visible stutter is not a hosting or bundle problem. Two animation loops never idle, and scrolling then gets more expensive because blurred layers sit behind glass cards. The photography section adds a separate hitch by decoding about 32 MB of original JPEGs.

## Do these first

1. Stop the particle canvas and the logo from doing work on every frame. That is the stutter.
2. Serve resized photos, and a small logo, instead of the originals.
3. Upgrade Next.js before turning image optimization back on. `next@15.2.8` is inside the published range for [GHSA-h25m-26qc-wcjf](https://github.com/advisories/ghsa-h25m-26qc-wcjf) (fixed in 15.2.9 on this release line). The image-optimizer advisory [GHSA-2464-fhr4-w9xw](https://github.com/advisories/GHSA-2464-fhr4-w9xw) is fixed in 15.5.28, and the locked `sharp` must end up at 0.35.5 or newer. Today `images.unoptimized: true` keeps `next/image` off that optimizer path; re-enabling it without the upgrade would open the path the advisory describes.
4. Add baseline security headers, and put the checksums you already store next to the Council download buttons.

## Performance

These are the changes that should make scrolling and the hero feel steady.

### 1. High — Particle canvas does heavy work on every frame, including off-screen

`components/particle-network-background.tsx` is mounted from `app/page.tsx` and from `components/project-detail.tsx`, so it runs on the homepage and on every project page.

The canvas is sized to the full window times `devicePixelRatio`. Particle count is about 50 to 120. The `requestAnimationFrame` loop never pauses. Every frame it allocates a radial gradient per particle, then compares every particle with every other particle (`Math.sqrt`), and allocates a linear gradient for each pair closer than 140px. Each pair is visited twice. Nothing checks `document.hidden`, `prefers-reduced-motion`, or whether the hero has scrolled away. `width` and `height` used by the simulation are captured once and are not updated on resize.

On a typical laptop that is thousands of distance checks and dozens of new gradient objects per frame, rasterized at retina resolution, on the same thread the browser needs for scrolling.

**Change:** Draw particles from one precomputed sprite. Compare squared distance and connect each pair once. Cap the count. Paint the background gradient in CSS instead of rebuilding it every frame. Pause when the tab is hidden, the canvas is off-screen, or the user prefers reduced motion. Do not run this simulation behind long project articles.

### 2. High — Hero logo updates React state on every animation frame

`components/floating-logo.tsx` writes `offsetY` and `rotation` inside `requestAnimationFrame`, then applies them as an inline `transform` with `transition: transform 0.1s ease-out`. The same node also runs `blur-2xl`, `animate-pulse-glow`, and two `animate-spin` rings.

React reconciles the logo on every frame, in the same frames as the canvas. The 100ms CSS transition never settles because the value is replaced about every 16ms. `app/globals.css` already has float and glow keyframes that can do this without JavaScript.

**Change:** Drive the float with CSS `@keyframes`. Remove the animation loop, the state, and the 0.1s transition. Keep a single static blur layer.

### 3. High — Photo grid downloads the original JPEGs

`next.config.mjs` sets `images.unoptimized: true`, so `next/image` emits the file as stored: no resize, no WebP or AVIF, no `srcset`. `components/photo-gallery.tsx` renders all 11 gallery photos and labels them 1920×1080. The files are larger than that label.

| Bytes | File |
| ---: | --- |
| 3,028,056 | `public/photos/orange-flower.jpeg` |
| 3,010,449 | `public/photos/no-trespassing.jpeg` |
| 3,005,971 | `public/photos/beach-rocks.jpeg` |
| 3,003,626 | `public/photos/beach-branch.jpeg` |
| 2,998,608 | `public/photos/flowing-river.jpeg` |
| 2,996,515 | `public/photos/snowy-stairs.jpeg` |
| 2,985,473 | `public/photos/ocean-sand.jpeg` |
| 2,964,673 | `public/photos/lighthouse.jpeg` |
| 2,873,834 | `public/photos/waves-crashing.jpeg` |
| 2,868,627 | `public/photos/still-river.jpeg` |
| 2,695,308 | `public/photos/TealAndOrangeSunset.jpeg` |
| **32,431,140** | **11 gallery JPEGs** |

Grid images use `fill` inside a short card and have no `sizes` prop. Lazy loading keeps them out of the first paint. As the photography section approaches, the browser still fetches and decodes several multi-megapixel JPEGs on the main thread, while the canvas loop is still running.

**Change:** After the Next.js and `sharp` upgrade in the security section, turn optimization back on, or prebuild roughly 800px-wide thumbnails and a larger file for the lightbox. Point the grid at the thumbnails. Correct the stored dimensions. Keep the camera originals out of `public/`.

### 4. Medium — Five large blurred orbs stay fixed over the whole visit

`components/floating-orbs.tsx` creates five circles, 200–600px, `position: fixed`, with Tailwind `blur-3xl` and an infinite float. There is no reduced-motion check. A large blur is expensive to keep live, and anything with `backdrop-filter` sitting over a moving blur has to resample that backdrop.

**Change:** Use two smaller orbs, or a static CSS radial gradient. If they stay animated, animate `transform` only.

### 5. Medium — `backdrop-filter` is on the navbar and on the cards

`app/globals.css` defines `.glass`, `.glass-subtle`, and `.glass-card` with 12–20px backdrop blurs. The navbar adds `.glass` once `scrollY > 10` and keeps it. Project cards, photo cards, the contact panel, and the form fields use the same treatment. The particle canvas and the orbs keep those backdrops dirty during scroll.

**Change:** Use a nearly opaque background and a 1px border for the cards. Keep `backdrop-filter` on at most one surface, and only if nothing is animating behind it.

### 6. Medium — The same 715 KB logo is the hero, the nav icon, the favicon, and the social card

`public/logo.png` is 715,445 bytes and 1024×1024. `floating-logo.tsx` and `navbar.tsx` both set `priority`, so it is preloaded twice for marks that display around 200px and 40px. `app/layout.tsx` also uses it as the favicon, apple icon, and Open Graph image, while the Open Graph metadata says the image is 1200×630.

**Change:** Export a roughly 256px WebP or an SVG for the interface, a small favicon, and a real 1200×630 social image. Set `priority` only on the hero image, with a `sizes` value near the display size.

### 7. Low — Navbar scroll listener is not passive

`components/navbar.tsx` listens to `scroll` without `{ passive: true }` and calls `setIsScrolled` on every event. React skips the re-render when the boolean does not change, so this is extra listener work, not a per-frame render.

**Change:** Pass `{ passive: true }`, and update state only when the boolean changes.

### 8. Low — Homepage text stays invisible until client observers run

`app/page.tsx` is a client component. Each `ScrollAnimation` starts at `opacity-0` and adds `animate-in` from an `IntersectionObserver` after hydration. The transition is `transition-all`, so it watches every CSS property for 700ms.

**Change:** Render the hero text visible in HTML. Transition only `opacity` and `transform`. One observer for the page is enough.

### 9. Low — Inter and JetBrains Mono are loaded and not applied

`app/layout.tsx` loads both families with `next/font` and sets `--font-sans` and `--font-mono` on `<body>`. Tailwind has no `fontFamily` override, and `app/globals.css` never sets `font-family` to either variable. `font-sans` therefore stays the default system stack. `font-mono` appears only in `components/ui/chart.tsx`, which no page imports. `next/font` still preloads both families.

**Change:** Remove `JetBrains_Mono`. Either point Tailwind `fontFamily.sans` at `var(--font-sans)` and load one Inter weight, or drop Inter and keep the system font.

The Council scripts are not the homepage hitch. They have no `setInterval` and no always-on animation loop. `public/council/assets/css/site.css` already honors `prefers-reduced-motion`.

## Security

There is no auth, no `app/api` route, no middleware, no Server Action (`"use server"` does not appear), and no committed `.env` or token. `target="_blank"` links in the React components include `rel="noopener noreferrer"`. Project and social URLs are fixed strings. `dangerouslySetInnerHTML` appears only in the unused chart helper.

### 1. High — Next.js 15.2.8 is in range for a published App Router denial-of-service advisory

`package.json` pins `next` at `15.2.8`. [GHSA-h25m-26qc-wcjf](https://github.com/advisories/ghsa-h25m-26qc-wcjf) (CVE-2026-23864) affects `>= 15.2.0-canary.0 < 15.2.9`. A crafted request to the framework’s server-function handling can drive CPU or memory use until the process stalls. It is an availability bug, not remote code execution. This repo defines no Server Actions. Vercel has said its WAF rules cover this class of request and that those rules are not a substitute for the upgrade.

**Change:** Upgrade `next` to at least 15.2.9. The single upgrade that also covers the image-optimizer advisory below is 15.5.28 or later. Confirm the deployed version after the lockfile changes.

### 2. Medium — Image-optimizer packages are below the October 2026 patch, and optimization is currently off

[GHSA-2464-fhr4-w9xw](https://github.com/advisories/GHSA-2464-fhr4-w9xw) (CVE-2026-96889) covers Next `>= 10.0.0 <= 15.5.27` when the image optimizer handles SVG on glibc Linux. The patched Next release is 15.5.28. The published workaround is `sharp` `>= 0.35.5`. This lockfile has `sharp@0.33.5` as an optional dependency of Next. `next.config.mjs` sets `images.unoptimized: true` and does not set `dangerouslyAllowSVG`, so the current site does not send images through that optimizer.

The finding still matters because the performance section recommends turning optimization back on. A fresh install of a patched Next release is what the advisory says pulls in a fixed `sharp`. An existing lockfile can keep an older `sharp` even after `next` is bumped, so the upgrade has to be checked with `npm ls sharp`, resolving the copy that Next loads.

**Change:** Upgrade to Next 15.5.28 or later, then confirm `sharp` is 0.35.5 or newer before setting `images.unoptimized` to false. Leave SVG optimization disabled.

A separate October 2026 Server Actions advisory covers Next through 15.5.27. This repo has no Server Actions. The same upgrade covers that release line.

### 3. Low — No security headers are set

`next.config.mjs` and `vercel.json` do not send `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, or a frame-ancestors control. There is no login and no user-authored HTML, so the practical exposure is limited: the contact form can be framed, and a future injected script would have no policy to contain it.

**Change:** Add the headers in `next.config.mjs` or `vercel.json`. If you add a CSP, allow same-origin scripts, the Vercel Analytics and Speed Insights hosts used in `app/layout.tsx`, and `connect-src` to `formspree.io`. Use `frame-ancestors 'none'` so the pages cannot be embedded.

### 4. Low — Both forms post to a public Formspree endpoint with no spam control

`components/contact-form.tsx` and the Council source form in `public/council/assets/js/sources.js` POST to `https://formspree.io/f/mldbgwbb`. There is no honeypot and no captcha. Visitor text on the portfolio form is rendered as React text. The form id is in client code, so it is not a secret. Anyone can submit into the same inbox. The impact is spam, not access to the site.

**Change:** In the Formspree project, restrict the allowed domains and turn on its spam filtering. Add a honeypot. Use a separate form for Council source requests if you want a separate quota.

### 5. Low — Download buttons do not show the checksums already on disk

`public/council/updates.json` stores a sha256 for the APK, DMG, Windows installer, and AppImage. `public/council/assets/js/download.js` prints the link, version, and size only. The Debian `.deb` is an alternate link and is not in that manifest. The page already tells macOS users the build is signed but not notarized, and Windows users that SmartScreen will warn.

**Change:** Print the existing sha256 next to each primary button. Add a hash for the `.deb` and include it in `scripts/check-council-release.mjs`. Notarizing the Mac build and signing the Windows installer removes the need for those bypass instructions.

Council `innerHTML` in `sources.js` runs catalogue fields through `esc()` before building markup. Same-origin fetches write numbers with `textContent`. `scripts/check-council-release.mjs` uses `new Function` on a local `PLATFORMS` array; that script is a consistency check and is not served to browsers.

## Efficiency

These reduce bytes, install time, and JavaScript that is parsed on the homepage. They are secondary to the animation fixes above. The large unused libraries do not enter the visitor’s page bundle, because Next only bundles modules a page or layout imports.

### 1. Medium — The homepage is one client component and it closes over every project essay

`app/page.tsx` is `"use client"` only to hold `showAllProjects`. It statically imports the navbar, orbs, particles, logo, gallery, contact form, and all-projects modal. `detailHrefForProject` is imported from `lib/project-pages.ts`, and that module is about 34 KB of essay copy because the slug helper reads the `projectPages` array. The project routes already render that copy as server HTML.

**Change:** Keep `app/page.tsx` as a server component. Move modal state, the navbar, the form, and the gallery into small client islands. Put the slug map in a tiny module so the homepage does not import the essays. Load the photo gallery and the all-projects dialog with `next/dynamic`.

### 2. Medium — Council home and download pages fetch a 724 KB catalogue to fill a few numbers

`public/council/assets/data/sources.json` is 724,095 bytes. `public/council/assets/js/stats.js` fetches the whole file to fill `[data-stat]` nodes on the home and download pages. Those pages already contain the figures in the HTML. The sources page is the one that needs the catalogue.

**Change:** Ship a small totals file for the hero, and load `sources.json` only on the sources page.

### 3. Medium — Unused UI kit is installed on every Vercel build

Live pages import `components/ui/button`, `dialog`, `badge`, and `card`. Those pull `@radix-ui/react-slot`, `@radix-ui/react-dialog`, `class-variance-authority`, `clsx`, and `tailwind-merge`. `lucide-react` is tree-shaken to the icons that are named. `next-themes`, `@vercel/analytics`, and `@vercel/speed-insights` are used by the root layout.

These packages are imported only from `components/ui/*` files that no page imports, or are not imported at all:

| Package | Only referenced by | Notes |
| --- | --- | --- |
| `recharts` | `components/ui/chart.tsx` | Not in the page graph |
| `embla-carousel-react` | `components/ui/carousel.tsx` | Not in the page graph |
| `cmdk` | `components/ui/command.tsx` | Not in the page graph |
| `vaul` | `components/ui/drawer.tsx` | Not in the page graph |
| `react-hook-form` | `components/ui/form.tsx` | Not in the page graph |
| `react-day-picker` | `components/ui/calendar.tsx` | Not in the page graph |
| `input-otp` | `components/ui/input-otp.tsx` | Not in the page graph |
| `react-resizable-panels` | `components/ui/resizable.tsx` | Not in the page graph |
| `sonner` | `components/ui/sonner.tsx` | Not in the page graph |
| other `@radix-ui/react-*` except `dialog` and `slot` | matching unused `components/ui` files | Not in the page graph |
| `zod`, `@hookform/resolvers`, `date-fns` | no imports under the app | Installed only |
| `autoprefixer` | `package.json` | `postcss.config.mjs` does not register it |

`vercel.json` runs `npm install --legacy-peer-deps` on every deploy, so this cost is install time and disk. Tailwind’s `content` globs still scan `./components/**/*` and a loose `*.{js,ts,jsx,tsx,mdx}`, so classes that exist only in unused files can still be generated.

**Change:** Delete the unused `components/ui` files and drop the matching dependencies. Narrow the Tailwind `content` paths to files that are rendered. Remove `autoprefixer` or register it.

### 4. Low — Duplicate and dead source files

`hooks/use-toast.ts` and `components/ui/use-toast.ts` are identical, and the same is true of the two `use-mobile` files. No live page imports them. `components/logo.tsx` and `components/blog-preview.tsx` have no importers. `styles/globals.css` is an unused shadcn stylesheet; the layout imports `app/globals.css`. `components/project-card.tsx` is a client component for hover state that CSS already expresses.

**Change:** Delete the unused copies. Make `ProjectCard` a server component and use `:hover`.

### 5. Low — `trailingSlash` redirects every route

`next.config.mjs` sets `trailingSlash: true` so `/council/` and its relative asset links resolve. That redirect also applies to `/` and the project routes. `eslint.ignoreDuringBuilds` and `typescript.ignoreBuildErrors` are both true, so production builds skip those checks.

**Change:** Keep the slash behavior for `/council/` if the rest of the site does not need it. Turn lint and typecheck back on once the unused UI kit is gone, so a deploy fails on a type error in the pages that actually ship.

`lib/projects.ts` exports `otherProjects`, which nothing else imports. It still ships today because the homepage imports `featuredProjects` from the same module.

## What this review did not measure

No production trace, Lighthouse run, or Vercel analytics export was collected. Frame-time claims above come from reading the animation loops and from the file sizes on disk. A profile in Chrome on the homepage, then again after the canvas and logo changes, is the right way to confirm the stutter is gone before spending time on the unused component library.
