# AURA — Feel the Aura

Bilingual (EN/AR) streetwear storefront. Next.js 14 App Router, TypeScript, Tailwind, Lenis, GSAP,
with Supabase for the catalogue and orders and Paymob for payments.

![AURA homepage](docs/screenshots/home-en.png)

## Screenshots

| The collection | Product page |
| --- | --- |
| ![Shop](docs/screenshots/shop.png) | ![Product](docs/screenshots/product.png) |
| **Arabic (RTL)** | **Story** |
| ![Arabic homepage](docs/screenshots/home-ar.png) | ![About](docs/screenshots/about.png) |

| Mobile — home | Mobile — shop | Mobile — product (Arabic) |
| --- | --- | --- |
| <img src="docs/screenshots/mobile-home.png" width="260" alt="Mobile home"> | <img src="docs/screenshots/mobile-shop.png" width="260" alt="Mobile shop"> | <img src="docs/screenshots/mobile-product-ar.png" width="260" alt="Mobile product, Arabic"> |

## Features

- **Bilingual, fully RTL-aware** — every page in English and Arabic (`/en`, `/ar`).
- **Storefront** — collection with category / colour / size / stock filters, product pages with
  per-variant stock, cart, coupons, checkout and order tracking.
- **Payments** — Paymob (cards + mobile wallets) via Supabase Edge Functions, with HMAC-verified
  webhooks and an atomic `place_order` RPC that reserves stock.
- **Admin panel** — products, variants and images, coupons, orders, social links, and admin
  accounts with bcrypt-hashed passwords and server-side sessions.
- **Customer accounts** — sign up, log in, order history, password reset.
- **Order emails** through Resend (test mode writes to a local outbox instead).
- **Motion** — Lenis smooth scrolling and GSAP animation, all respecting `prefers-reduced-motion`.

## Quick start

```bash
npm install
cp .env.example .env.local   # then fill in your own values
node scripts/create-admin.mjs you@example.com   # first admin account
npm run dev      # http://localhost:3100
```

Requires Node 18+ and a Supabase project — see [Database (Supabase)](#database-supabase) and
[Paymob](#paymob) below.

## Security

No secrets are committed. All keys live in `.env.local` (Next.js server) or as
`supabase secrets` (Edge Functions), both outside git; `.env.example` lists every variable
with empty values. Admin accounts (`data/`), logs and runtime uploads are gitignored too.
`SUPABASE_SERVICE_ROLE_KEY` and the Paymob keys are server-only — never prefix them with
`NEXT_PUBLIC_`.

Run **both** migrations (`0001_init.sql`, then `0002_lock_down_rpcs.sql`). `0002` makes the
checkout/payment functions callable only with the service-role key and gives orders
unguessable numbers; without it, anyone holding the public anon key could mark an order paid.
In production, `NEXT_PUBLIC_SITE_URL` must be set: admin password-reset links are never built
from request headers.

Found a vulnerability? Please report it privately through the repository's
**Security → Report a vulnerability** tab rather than opening a public issue.

## Running it persistently (PM2)

A foreground `next start` dies with the terminal that launched it. To keep it up across
sleep, logout and reboot:

```bash
npm run build
pm2 start ecosystem.config.js
pm2 save
```

`ecosystem.config.js` points straight at Next's binary rather than `npm start`, so npm does
not sit in the middle as a parent process and leave the real server orphaned on the port
across restarts.

**Windows note.** `pm2 startup` only supports systemd/upstart/launchd and fails here with
"Init system not found", so a logon script stands in for it. `scripts/pm2-resurrect.cmd`
runs `pm2 resurrect`, and a copy lives in the per-user Startup folder:

```
%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\pm2-aura-resurrect.cmd
```

A Scheduled Task would be tidier — it can run hidden — but `schtasks /Create` needs
elevation on this machine. Register one from an **administrator** shell if you want it:

```
schtasks /Create /TN "PM2 resurrect (AURA)" /TR "E:\aura-website\scripts\pm2-resurrect.cmd" /SC ONLOGON /F
```

Because this is a *logon* trigger, the site comes back when you sign in, not at the boot
screen. Running before logon needs a real Windows service (`pm2-installer` or NSSM).

Day to day:

```bash
pm2 list                 # what is running
pm2 logs aura            # tail output
pm2 restart aura         # after a rebuild
pm2 stop aura            # stop without forgetting it
pm2 delete aura          # forget it entirely (then pm2 save)
```

**After every `npm run build`, run `pm2 restart aura`** — PM2 keeps serving the old compiled
output until the process restarts.

Run the app as a single instance. Uploads are written into `public/images/products/` at
runtime, so cluster mode would need object storage first.

### Testing from a phone on the same network

The PM2 config passes `-H 0.0.0.0`, so the server listens on every interface rather than
loopback only. Reach it at `http://<your-lan-ip>:3100`.

Two things are needed beyond the bind:

**1. An inbound firewall rule.** Windows blocks the port by default. From an
**administrator** PowerShell:

```
New-NetFirewallRule -DisplayName "AURA dev server (TCP 3100)" -Direction Inbound -LocalPort 3100 -Protocol TCP -Action Allow -Profile Private
```

Keep it scoped to `-Profile Private`, and remove it when you are done:

```
Remove-NetFirewallRule -DisplayName "AURA dev server (TCP 3100)"
```

**2. `ALLOW_INSECURE_COOKIES=1` in `.env.local`, for the admin panel only.** Session cookies
are marked `Secure`, and browsers only store those over HTTPS — `localhost` is exempt,
`http://192.168.x.x` is not. Without the flag, signing in to `/admin` from a phone returns
200, stores nothing, and bounces back to the login form **with no error shown**. The
storefront is unaffected either way.

The flag drops the `Secure` attribute, so the session cookie travels in clear text over the
LAN. It is off unless explicitly set, `.env.local` is gitignored, and the server logs a
warning at boot while it is on. **Never set it on a public deployment** — deploy behind
HTTPS and leave it unset.

Anyone on the same network can reach `/admin/login` while this is running. The 5-attempt
lockout still applies, but stop the server or drop the firewall rule when you are not
actively testing.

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

**Mobile is a real stacked layout, not the desktop one squeezed.** Below `md` the copy and
the garment are flow children of a flex column: the copy takes the height it needs and the
garment takes the rest, so the two can never overlap and the garment can never be clipped.
Above `md` both go back to absolute overlays. Three things this depends on:

- The copy comes **before** the garment in the DOM. It only stopped mattering when both
  were absolute; in flow, source order is the layout.
- Headline size is `min(15vw, 7.1svh)` — width alone gives a headline that eats two thirds
  of a 667px-tall phone and leaves the garment a 200px stub.
- The key light and smoke masks are **per breakpoint**. The garment sits bottom-centre on
  mobile and right-of-centre on desktop; leaving the desktop coordinates in place lights
  empty background and leaves a near-black garment unlit on a near-black page.

**The tee layer is hidden in CSS as well as by GSAP.** With `prefers-reduced-motion` the
effect returns before it can set the initial state, and both garments render on top of each
other.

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
src/lib/seed.ts           demo catalogue, governorates, shipping rules (client-side estimates)
src/lib/shop.ts           pricing, coupons, stock, EG phone validation — pure functions,
                          shared by the client estimate and the server routes that charge for real
src/lib/supabase/         typed clients, hand-written Database types, Row -> Product/Order mappers
src/store/useCart.ts      cart lines only (zustand, localStorage) — a guest cart genuinely is
                          client-side; nothing here needs a server round trip until checkout
src/store/useShop.ts      about copy, the local mock "account" flag, notify/newsletter capture,
                          and myOrderNumbers (see Database section) — NOT products/coupons/
                          orders/socials any more, see below
src/components/           hero, living background, shell, product card
supabase/migrations/      schema, RLS policies, the atomic checkout RPC
supabase/functions/       Paymob Edge Functions (Deno)
```

Products carry **unlimited** colours and sizes with stock per colour:size variant (now a real
`product_variants` row, not a client-side map key), so new categories and variants need no
schema change.

## Database (Supabase)

Products, variants, images, coupons, orders, order items and social links live in Postgres.
**Admin authentication does not** — that stays exactly as described below, a deliberate
choice made with you when this migration started, since it was already hardened and moving
it would only re-earn guarantees it already had.

### Setting up a project

1. supabase.com → **New project** → note the database password (shown once).
2. **Project Settings → API** → copy three values into `.env.local`:
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   (the last one is server-only — never put it behind `NEXT_PUBLIC_`).
3. Apply the schema — paste `supabase/migrations/0001_init.sql` into the SQL Editor and run
   it, or `supabase link --project-ref <ref> && supabase db push` with the CLI.
4. Seed the demo catalogue (optional, but the storefront is empty without it):
   `node scripts/seed-supabase.mjs` (`--reset` to wipe products/coupons/socials first).

### Schema and RLS

`supabase/migrations/0001_init.sql` is the full schema: `categories`, `products`,
`product_colours`, `product_sizes`, `product_variants` (unique on `colour_id, size_id`,
`stock_quantity` checked `>= 0`), `product_images`, `coupons`, `social_links`, `orders`,
`order_items`.

RLS is enabled on every table. The **catalogue tables have a public-read policy and no
write policy at all** — the anon key shipped to the browser can `select`, and cannot
`insert`/`update`/`delete` under any circumstance, regardless of what a compromised client
sends. Every write goes through a Next.js Route Handler using the **service role key**
(bypasses RLS by design) after `currentAdmin()` has already gated the request.

**`coupons` has no anon policy at all — not even read.** A client only ever learns about
one specific code by POSTing it to `/api/coupons/validate`, which checks it against the live
table and returns a discount, never the table. Shipping the full coupon list to the browser
so it could validate a code locally (the pre-migration behavior, when coupons lived in
Zustand) would mean anyone could read every active code and its usage count out of the
page's own JS bundle.

**`orders` has no anon policy either** — `auth.uid() = user_id` never matches a guest order
(`user_id` is `NULL`; `NULL = NULL` is not true in SQL), and every order today is a guest
order (see "Customer accounts" below). The confirmation page and the admin orders list both
read with the service-role client server-side instead.

### The atomic checkout RPC

`place_order(payload jsonb)` is what actually fixes the "don't oversell the last unit"
problem, called from `POST /api/checkout`:

1. Locks every `product_variants` row the cart touches with `SELECT ... FOR UPDATE` —
   **before** reading its stock. Two concurrent checkouts on the last unit: the second
   transaction's lock blocks until the first commits, then it sees the real, decremented
   number and its own stock check fails. This is the actual fix; everything else in the
   function is bookkeeping.
2. Prices every line from `product_variants.price_override ?? products.price` — read fresh
   inside the same locked transaction, never trusted from the client. `/api/checkout` itself
   also re-resolves each `(productId, colourId, sizeId)` selection to a real variant id and
   price before ever calling the RPC, so the client only ever supplies a selection and a
   quantity, never a price or a variant id it invented.
3. Inserts the order + order_items and increments the coupon's `used_count`, all in the one
   transaction.

**Deliberate deviation from a very literal read of "deduct stock in the webhook":** stock is
deducted **at order-placement time**, inside `place_order`, not later when Paymob confirms
payment. Deducting only at webhook time doesn't remove the race, it just moves it later and
would need a separate stock-hold/expiry system to be race-free — real scope, and not what
closes the problem you actually asked about. The webhook (below) only ever flips
`pending → paid` and records the transaction id; a failed or declined payment calls the
companion `cancel_order_and_restock(order_id)` RPC instead, which is the same function an
admin cancelling an order from the panel calls.

### What changed in the app

- The shop grid and product detail page are now **async Server Components with
  `revalidate = 60`** (ISR) instead of reading a Zustand store — `src/app/[locale]/shop/
  page.tsx` and `.../product/[slug]/page.tsx`. The **hydration guard** that used to sit in
  `ProductClient.tsx` (wait for hydration before calling `notFound()`, because the server
  couldn't see localStorage-only products) is gone — the server can see every product now,
  admin-created included, and that guard's whole reason for existing went with it.
- `src/lib/supabase/mappers.ts` maps a joined Supabase row straight onto the pre-existing
  `Product`/`Order` types, so `ShopClient`, `ProductCard`, `CartClient` and the rest never
  had to change their rendering code — only where the data comes from changed.
- The admin panel's Products/Coupons/Orders/Socials tabs are unchanged UI wired to
  `src/app/api/admin/{products,coupons,orders,socials}/route.ts` instead of Zustand actions.
  Saving a product **diffs** the incoming colours/sizes against the database by id — a
  colour or size with a client-generated id that matches nothing existing is inserted, one
  that's missing from the incoming array is deleted (cascading its variants), and every
  matching `(colour, size)` pair gets its stock upserted in one call.
- **The "Reset demo data" button is gone.** It reset a local store back to its seed values;
  that concept does not translate to a real database with real orders in it. Re-seed with
  `node scripts/seed-supabase.mjs --reset` from the shell if you want the old behavior.

### Customer accounts and order history

Checkout is **guest-only** right now — `orders.user_id` is always `NULL`. The "My Account"
page still has its pre-existing local mock "login" (a name/email remembered in
`localStorage`, no password verified against anything), but its order history no longer
filters a shared list by email.

**Why not:** before this migration, filtering by `userEmail` was safe because each browser
only ever held its *own* orders in its *own* localStorage — there was nothing to leak. An
endpoint that looked up orders by email against one shared Postgres table would let anyone
browse any customer's order history (items, address, phone) just by knowing their email —
a real exposure this migration would otherwise introduce. Instead, `useShop.myOrderNumbers`
records the order numbers **this browser itself placed**, and `POST /api/orders/lookup`
returns full order details only for a caller-supplied list of order numbers — the same
"knowing the number is the access control" trust model the confirmation page already uses,
not a new one. Real per-customer accounts (Supabase Auth, `orders.user_id` actually set)
would remove even that — it's future work, not part of this migration.

### Realtime — and why it's polling instead

The plan called for a Supabase Realtime subscription on the order confirmation page. It's
implemented as a poll of `GET /api/orders/status?orderNumber=...` instead
(`src/app/[locale]/order/[id]/OrderClient.tsx`), every 5s while `pending`, capped at ~5
minutes. Reason: `orders` has no anon SELECT policy (above), so a browser-side
`postgres_changes` subscription with the anon key would silently never fire for any order
placed through this site — every one is a guest order. The alternative, an anon policy
permissive enough to let it fire, would let the anon key list every guest order's name,
phone and address with one unauthenticated REST call. Polling a narrow, status-only,
service-role-backed endpoint gets the same "the webhook just marked this paid" UX without
that trade.

## Paymob

Two Deno Edge Functions in `supabase/functions/`, built against Paymob's documented Accept
API contract (Authentication → Order Registration → Payment Key → iframe/wallet redirect).
Both are complete and type-checked; neither has been exercised against Paymob's live API,
since that needs real (or sandbox) credentials this project doesn't have yet.

- **`create-paymob-order`** — called from `/api/checkout` *after* `place_order` has already
  created the order and deducted stock. If `PAYMOB_API_KEY` and friends are unset, it
  returns `{ pending: true, reason: "..." }` instead of failing — `CheckoutClient` treats
  that exactly like today's demo checkout (straight to the confirmation page, order left
  `pending` for an admin to mark paid by hand). One function handles both payment methods:
  the **card** integration id for `visa`, the **wallet** integration id for `vodafone`,
  selected by `payment_method` — not two parallel integrations to maintain.
- **`paymob-webhook`** — recomputes Paymob's HMAC (SHA-512, over the exact field
  concatenation Paymob's docs specify) and rejects on any mismatch; this is the entire
  security boundary for an endpoint that is otherwise open on the public internet with no
  other credential. Idempotent by construction: `orders.paymob_transaction_id` is `unique`,
  so `mark_order_paid` treats a repeat callback for the same transaction as a no-op rather
  than reprocessing it. Success flips the order to `paid`; failure calls
  `cancel_order_and_restock`.

Deploy once the Supabase project exists and the CLI is linked:

```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase functions deploy create-paymob-order
supabase functions deploy paymob-webhook --no-verify-jwt
supabase secrets set \
  PAYMOB_API_KEY=... \
  PAYMOB_CARD_INTEGRATION_ID=... \
  PAYMOB_WALLET_INTEGRATION_ID=... \
  PAYMOB_IFRAME_ID=... \
  PAYMOB_HMAC_SECRET=...
```

`--no-verify-jwt` on the webhook is required — Paymob calls it directly with no Supabase
auth header at all, so the HMAC check is what authenticates the caller instead. After
deploying, set the webhook URL in the Paymob dashboard (Integration → Transaction Processed
Callback) to `https://<project-ref>.supabase.co/functions/v1/paymob-webhook`.

These five secrets are **Edge Function secrets, not `.env.local` values** — the functions
run on Supabase's infrastructure, not this Next.js server, so a `.env.local` entry would be
invisible to them. See the note in `.env.example`.

### Admin

`/admin` is not linked from anywhere on the public site, and is gated by a real server-side
session — see [Admin authentication](#admin-authentication). Tabs: Overview, Products,
Coupons, Orders, Story, Social links, Account.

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

## Admin authentication

Real server-side auth. Email and password, bcrypt cost 12, httpOnly session cookies.

- `src/lib/server/store.ts` — a JSON file at `data/admin.json`, written atomically under a
  write lock. Holds admins, sessions and failed-login counters. Gitignored: it contains
  password hashes and live session tokens. `data/` is **not** in `public/`, so it is never
  served.
- `src/lib/server/auth.ts` — hashing, sessions, lockout. Imports `server-only`, so a stray
  client import fails the build rather than shipping any of it to the browser.
- `/[locale]/admin/page.tsx` is a server component that calls `currentAdmin()` and redirects
  when there is no valid session. Nothing about the admin UI is rendered for an anonymous
  visitor — this is not a hidden route, it is an unrendered one. `/api/upload` and
  `/api/admin/account` check the same session.

Details that matter:

- Only the **SHA-256 of the session token** is stored, so a leaked store cannot be replayed
  as a cookie. Logout deletes the session server-side, not just the cookie.
- Login failures are throttled on **email and IP independently** — email alone lets an
  attacker lock a known admin out deliberately, IP alone lets a botnet spread guesses.
  5 failures in 15 minutes → 15-minute lockout, which blocks the correct password too.
- Unknown emails still run a bcrypt comparison against a dummy hash, so response timing
  cannot be used to enumerate valid addresses. The error text never distinguishes the two.
- Changing an email or password invalidates every **other** session for that admin.

### Forgot password

`/admin/forgot` → emailed link → `/admin/reset-password?token=…`. Tokens are 32 random
bytes, live for **30 minutes**, and are **single use**.

- **The response never reveals whether an address exists.** Same message, same status, for
  every outcome. The rate limiter is checked *before* the account lookup, so a real address
  and an unknown one behave identically — throttling only real accounts would turn the
  endpoint into an existence oracle.
- Only the token's SHA-256 is stored, like sessions.
- Redeeming happens inside one locked read-modify-write, so two submissions of the same
  link cannot both succeed.
- Requesting a new link **retires the previous one** — only one live link per account.
- A successful reset ends **every session** for that account (the point of a reset is that
  someone may have had access) and clears that account's login lockout, so an owner who
  triggered a lockout by guessing is not locked out of the password they just set.
- Limit: **3 requests per email per hour**.

Reset emails go through the same `deliver()` path as order notifications, so test mode
behaves identically — with no `RESEND_API_KEY` the link lands in `data/outbox.log`.

### Adding admins

**Account tab → Admin accounts → Add admin.** Lists who currently has access, then creates
an additional account from an email and an initial password (with a client-side generator
using `crypto.getRandomValues`). The caller's own account, password and session are
untouched — `POST /api/admin/admins` only ever inserts.

Creating one requires the caller's **current password**, so an unattended unlocked laptop
is not enough to plant a permanent second way in. The initial password field is shown
rather than masked: whoever creates the account has to pass it on, and the new admin can
replace it from Account settings the moment they sign in.

New admins get full access **and start receiving order notification emails** — `adminEmails()`
returns every account on file.

**Remove** on another admin's row arms an inline confirmation naming the account, which then
asks for your current password. Two guards live inside the locked update in `deleteAdmin()`,
not in the route and not in the UI, so they hold against a hand-crafted request:

- you cannot remove the account you are signed in as
- you cannot remove the last remaining account

The second looks redundant — the self guard alone means a single-admin store can never be
emptied — but it is what survives the concurrent case. Two admins signed in at once, each
deleting the other: both requests pass the session check before either write lands, and
without the count check the second one empties the store and locks the panel permanently.
Tested by firing both deletes from threads; one returns 200, the other 409.

A removed admin's sessions, reset links and throttle counters are purged with them, so they
lose access immediately rather than when their cookie expires.

Or from the shell:

```
node scripts/create-admin.mjs you@example.com            # create, generated password
node scripts/create-admin.mjs you@example.com --reset    # out-of-band recovery
```

## Order notification emails

`src/lib/server/email.ts`, sent via Resend to every admin address on file.

**Test mode is the default.** With `RESEND_API_KEY` unset the message is still composed and
appended to `data/outbox.log` instead of being sent, so the real code path is exercised.
Set the key in `.env.local` to start sending — no code change. `ORDER_EMAIL_FROM` must be a
domain verified in Resend.

The notify call is fired from checkout without blocking and can never throw: the order is
already placed, so a mail failure must not surface as a checkout error. `/api/orders/notify`
is necessarily public (guest checkout has no session), so it is rate-limited and rebuilds the
payload field by field with length caps rather than trusting what it is sent.

## Before launch

Products, variants, coupons, orders and social links are in Postgres now (see "Database
(Supabase)" above) — that was the biggest item here and it's done. What's left:

- **Paymob needs real credentials.** The Edge Functions are complete and built against
  Paymob's documented contract (see "Paymob" above), but have never been exercised against
  a live or sandbox Paymob account — there wasn't one to test against. Get real (or sandbox)
  keys, `supabase secrets set` them, register the webhook URL in the Paymob dashboard, and
  place one real test order through each payment method before trusting it with a real
  customer. Card details are never persisted regardless — only the last 4 is retained, and
  full card entry should move to the gateway's hosted fields/SDK so the PAN never touches
  this origin at all.
- **Customer accounts are still a local mock, and checkout is guest-only.** See "Customer
  accounts and order history" above for the current design and why `orders.user_id` is
  always `NULL`. Real accounts would be Supabase Auth plus actually setting `user_id` at
  checkout, which also unlocks a real anon RLS policy for `orders` and a genuine Realtime
  subscription on the confirmation page (see "Realtime" above for why that isn't safe yet).
- **Admin credentials are still their own thing, on purpose** — `data/admin.json`, not
  Postgres. That was a deliberate scope decision made before this migration started, not an
  oversight.

**What must move when admin auth eventually gets its own real database** (see the checklist
at the foot of
`src/lib/server/store.ts`):

| Now | Then | Why it matters |
| --- | --- | --- |
| `admins` in JSON | table, unique index on `lower(email)` | uniqueness is enforced in app code today |
| `sessions` in JSON | table indexed on `tokenHash`, swept on `expiresAt` | expired rows are only pruned when a session is created |
| `resets` in JSON | table indexed on `tokenHash`, swept on `expiresAt` | redeeming must become `UPDATE … WHERE usedAt IS NULL` so concurrent requests cannot share a token |
| `attempts` in JSON | Redis or equivalent | **counters are per-process: on N instances an attacker gets N× the allowance, for both login lockout and reset throttling** |
| write lock in-process | database transaction | concurrent writes from separate instances can still race |

Also note that writing uploads into `public/` at runtime only works on a persistent Node
server. On serverless or immutable hosting, send uploads to object storage (S3, R2,
Cloudinary) and move `data/` to the database at the same time.

Customer-facing confirmation emails are still not sent — only the admin notification is.
"Notify me" and newsletter captures are stored locally rather than posted anywhere.

## Config

Copy `.env.example` to `.env.local`. Analytics stay inert until IDs are set, so dev and
preview are clean.

## Accessibility & motion

Keyboard navigable with a brass focus ring and a skip link. `prefers-reduced-motion` disables
Lenis, the particle loop, the grain, and every scroll reveal — content renders in its final
state rather than staying hidden.
