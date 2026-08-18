# AURA — Feel the Aura

Bilingual (EN/AR) streetwear storefront. Next.js 14 App Router, TypeScript, Tailwind, Lenis, GSAP.

```bash
npm install
npm run dev      # http://localhost:3100
```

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
src/lib/seed.ts           demo catalogue, governorates, shipping rules
src/lib/shop.ts           pricing, coupons, stock, EG phone validation
src/store/                cart + shop state (zustand, localStorage)
src/components/           hero, living background, shell, product card
```

Products carry **unlimited** colours and sizes with stock per `colour:size` variant, so new
categories and variants need no schema change.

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

## Before launch — this is a front-end build

Two things are demo-grade on purpose and must be replaced:

- **Payments are not real.** The checkout validates and records an order, but no gateway is
  contacted. Wire Paymob or Fawry (both do Visa + Vodafone Cash in Egypt) server-side. Card
  details are never persisted — only the last 4 is retained, and full card entry must move to
  the gateway's hosted fields or SDK so the PAN never touches this origin.
- **Store state lives in localStorage.** Products, orders, coupons and customer accounts are
  per-browser. Admin credentials are *not* in this category — they are already server-side.
  One consequence to keep in mind: the server cannot see admin-created products, so
  `ProductClient` waits for hydration before calling `notFound()` — without that guard every
  admin-created product 404s on its detail page.

**What must move when the real database lands** (see the checklist at the foot of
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
