# AURA — Feel the Aura

Bilingual (EN/AR) streetwear storefront. Next.js 14 App Router, TypeScript, Tailwind, Lenis, GSAP.

```bash
npm install
npm run dev      # http://localhost:3100
```

## Art direction

The hero uses **real product photography** of the AURA flame-logo pieces. The rest of the
catalogue was generated for this build under a single locked art direction — matte black
seamless, soft key from upper-left, warm amber rim, 85mm at f/2 — so it reads as one shoot.

- `public/images/aura-hoodie-real.webp` / `aura-tshirt-real.webp` — **the only versions that
  ship.** Same alpha as the PNG masters at 88% of the weight (163 KB the pair, versus 1.3 MB).
- `_raw/aura-*-real-master.png` — the lossless split masters, and
  `_raw/AURA_tshirt_hoodie_side_by_side_transparent_v2.png` is the untouched client original.
  These live outside `public/` so they are never served or deployed. The split point is found
  by locating the empty column between the two garments rather than cutting at 50% — the real
  gap is off-centre, so a halfway cut clips a sleeve.
- `public/products/*.webp` — trimmed to their bounding box for consistent grid framing.

To re-derive the two cutouts from the original, the split is: find the widest run of fully
transparent columns in the middle half of the frame, cut there, then crop each side to its
alpha bounding box.
- `public/texture/detail.webp` — macro cuff/aglet. Deliberately **not** background-removed:
  cutting it out destroys the amber gradient that makes the shot work. It is masked into
  the page with CSS instead, so no rectangle is ever visible.
- `public/video/smoke.mp4` — 8s seamless loop, 393 KB. The source clip started nearly empty
  and ended full of smoke, so it was rebuilt as a forward+reversed palindrome, which is
  gapless by construction.

Total media weight is about 1.7 MB.

## The hero

`src/components/Hero.tsx`.

- **On load** the garment scales in from 85% with a soft overshoot (`back.out(1.7)`). These
  are flat single-piece product shots, so it arrives as one object.
- **On scroll** a pinned ScrollTrigger drives a slow 3D drift, then a blur-dissolve from the
  hoodie into the tee at the peak of the pin.
- **Mouse parallax** tilts the stage continuously, independent of scroll.

The two photos have slightly different aspect ratios, so they share a square stage with
`object-contain` — that keeps them registered through the cross-fade. The drop shadow is a
`filter: drop-shadow` on the image, so it follows the garment silhouette rather than a box.

**The GSAP setup here runs in `useIsomorphicLayoutEffect`, not `useEffect`, and that is
load-bearing.** `pin: true` wraps this section in a `.pin-spacer` div — a DOM mutation React
knows nothing about. The cleanup's `ctx.revert()` unwraps it, but `useEffect` cleanup is
passive and can run after React has already detached nodes, so React ends up removing a child
from a parent that no longer owns it:

    NotFoundError: Failed to execute 'removeChild' on 'Node'

That crashed every client-side navigation *away from the homepage* with "Application error",
while a full page load looked perfectly fine — which is what made it read as intermittent.
Layout-effect cleanup runs during the commit phase, before removal. Only the homepage pins,
which is why only routes leaving home were affected.

## Structure

```
src/app/[locale]/         en | ar, RTL handled at the layout
src/lib/i18n.ts           both dictionaries
src/lib/seed.ts           demo catalogue, governorates, shipping rules
src/lib/shop.ts           pricing, coupons, stock, EG phone validation
src/store/                cart + shop state (zustand, localStorage)
src/components/           hero, living background, shell, product card
```

Products carry **unlimited** colours and sizes with stock per `colour:size` variant, so new
categories and variants need no schema change.

### Admin

`/admin` is reachable only by typing the URL — it is deliberately not linked from anywhere
on the public site. Tabs: Overview, Products, Coupons, Orders, Story, Social links.

- **Story** edits every heading and paragraph on the About page in both languages, with a
  "Restore default copy" button. Defaults are read from the dictionaries so shipped copy and
  editable copy cannot drift apart.
- **Products → Upload** opens the device file picker per colour. Selecting a file opens a
  crop editor (`react-easy-crop`) locked to **4:5** — the same ratio as the storefront card
  and the product detail page, so framing is consistent across the grid. Drag to reposition,
  zoom 0.5×–4× (below 1× pulls in more of the frame). Only the cropped result is uploaded;
  the original is never written to disk. **Re-crop** on an already-saved image reopens the
  editor without needing the file again.
  Crops export as WebP (alpha preserved, PNG fallback for browsers without WebP encoding),
  capped at 1000px on the long edge — roughly 2x the card's render size.
- `POST /api/upload` writes into `public/images/products/` and returns the URL. The result
  is a real file on disk, not a browser blob, so it survives a refresh. It joins the
  dropdown so it stays selectable, and the thumbnail previews in the 4:5 box before saving.

  The crop dialog is portalled to `<body>`. Rendered in place it sits inside
  `<main class="relative z-10">`, whose stacking context traps its `z-[200]` — the footer
  then paints over the dialog and swallows clicks on "Save crop".

The endpoint sniffs magic bytes rather than trusting the client MIME type, caps uploads at
8 MB, and always generates the filename server-side — a name like `../../../evil.png` is
reduced to a safe slug and still lands inside the upload directory.

**Why uploads are served by a route handler, not by `public/`.** `next start` snapshots the
contents of `public/` once at boot. A file written after the server starts is invisible to
the static handler and 404s until the process restarts — which made every upload appear
broken in production while the file sat correctly on disk. `src/app/images/products/[file]/route.ts`
reads from disk per request, so uploads work immediately. Files that existed at boot are
still served by the fast static path; the route only runs as the fallback, which is why the
URL shape is unchanged and older product data keeps working. Do not "simplify" this away.

## Before launch — this is a front-end build

Three things are demo-grade on purpose and must be replaced:

- **Payments are not real.** The checkout validates and records an order, but no gateway is
  contacted. Wire Paymob or Fawry (both do Visa + Vodafone Cash in Egypt) server-side. Card
  details are never persisted — only the last 4 is retained, and full card entry must move to
  the gateway's hosted fields or SDK so the PAN never touches this origin.
- **Admin auth is client-side only.** `NEXT_PUBLIC_ADMIN_PASSCODE` gates the UI, nothing more.
  Anyone can read it in the bundle. Put `/admin` behind real server-side auth. The same
  passcode guards `/api/upload` as a shared secret, which stops the endpoint being trivially
  open but is **not** authentication — move it to a server session at the same time.
  Note also that writing into `public/` at runtime only works on a persistent Node server;
  on serverless/immutable hosting, send uploads to object storage (S3, R2, Cloudinary) instead.
- **State lives in localStorage.** Products, orders, coupons and accounts are per-browser.
  Move to a database and real sessions. One consequence to keep in mind: the server cannot
  see admin-created products, so `ProductClient` waits for hydration before calling
  `notFound()` — without that guard every admin-created product 404s on its detail page.

Also: confirmation emails are not sent, and the "Notify me" / newsletter captures are stored
locally rather than posted anywhere.

## Config

Copy `.env.example` to `.env.local`. Analytics stay inert until IDs are set, so dev and
preview are clean.

## Accessibility & motion

Keyboard navigable with a brass focus ring and a skip link. `prefers-reduced-motion` disables
Lenis, the particle loop, the grain, and every scroll reveal — content renders in its final
state rather than staying hidden.
