# Nature Glow - E-commerce Website

Skincare storefront (HTML, CSS, JavaScript; no build step needed to run it) with an optional
Supabase backend and an admin dashboard. All prices are in PKR. Payment: Cash on Delivery.
Orders are confirmed through WhatsApp and, when the backend is connected, also saved in the database.

## What is included

| Area | Status |
|---|---|
| 8 pages: Home, Shop, Product details (one page per product), Cart + Checkout, About, Contact, Reviews, FAQ (+ 404) | Done, browser-tested |
| 7 products (6 sample + Smooth Step Cream), search, category + price filters, sorting, persistent cart, checkout validation, WhatsApp order | Done, browser-tested |
| SEO: titles, descriptions, canonical, Open Graph, JSON-LD, sitemap.xml, robots.txt | Done |
| Responsive design (360 px phone to desktop), mobile menu, FAQ accordion, toasts, loading states | Done, browser-tested |
| **Database + security rules** (`supabase/schema.sql`) | Done, tested on real PostgreSQL 16 |
| **Orders saved on the server** with server-side validation, server prices, atomic stock reduction | Done, SQL tested on real PostgreSQL |
| **Admin dashboard** (`/admin/`): login, overview, orders + status, products (add/edit/delete/hide), inventory, customers, review moderation, messages, newsletter list, delivery settings | Done, browser-tested against a **test double** of Supabase (see TESTING.md) |
| Real Supabase project + real `supabase-js` library | **Not tested** (needs your Supabase account) |

The site works **without** the backend too (static mode: orders go to WhatsApp only). If Supabase is
configured but unreachable, the shop automatically falls back to static mode, so customers can still order.

## Run it locally

```
python3 -m http.server 8000
```
Open http://localhost:8000 (storefront) and http://localhost:8000/admin/ (needs the backend, see below).

## Step 1: basic settings (`js/config.js`)

1. `whatsappNumber` - business WhatsApp number, international format, digits only, e.g. `923001234567`.
2. `siteUrl` - your real domain (SEO links, sitemap).
3. `contact` - phone, email, address, hours (shown as marked placeholders until filled).
4. `shipping` - **assumed** PKR 150 flat, free from PKR 3,000. (When the backend is on, change it in Admin -> Settings instead.)

After changing `siteUrl` or `shipping`, run `node tools/build.js` to regenerate pages and sitemap.

## Step 2: backend setup (Supabase, free plan)

1. Create a project at https://supabase.com (choose a region close to Pakistan, e.g. Mumbai/Singapore). Save the database password.
2. **SQL Editor -> New query**: paste all of `supabase/schema.sql` -> Run. Then paste `supabase/seed.sql` -> Run.
   (Both are safe to run again.)
3. **Authentication -> Users -> Add user -> Create new user**: your email + a strong password, tick *Auto Confirm User*.
4. Make that user an admin (SQL Editor):
   ```sql
   update public.profiles set role = 'admin'
    where id = (select id from auth.users where email = 'YOUR-EMAIL@example.com');
   ```
5. **Authentication -> Providers -> Email**: turn **off** "Allow new users to sign up" (no one else needs an account).
6. **Project Settings -> API**: copy the **Project URL** and the **anon public** key into `js/config.js`
   (`supabaseUrl`, `supabaseAnonKey`). The anon key is meant to be public; the database rules protect your data.
   **Never** put the `service_role` key anywhere in this website.
7. Deploy (below), open `/admin/`, sign in, and check Overview. Place one test order from the shop and confirm it appears in Orders.

### How the security works

- Row Level Security is ON for every table. The public key can only read active products and approved reviews, and submit reviews (pending), newsletter emails, contact messages and orders.
- **Orders can only be created by `place_order()`**: the server validates every field, reads prices and stock from the database (never from the browser), and reduces stock in one transaction. A failed order leaves nothing behind.
- Orders, customers, product management and moderation need a logged-in user whose `profiles.role = 'admin'`. Admins can change only an order's *status* (not totals). Cancelling an order returns its items to stock; a cancelled order cannot be re-opened.
- The admin page contains no secrets and no access rules of its own, so editing it in the browser grants nothing. Its login session lives in `sessionStorage` (cleared when the tab closes). Customer details are never stored in the visitor's browser.

### Day-to-day

- **New product**: Admin -> Products & stock -> Add product. It appears in the shop immediately (page address `product.html?slug=<id>`). Use an image URL or a path like `images/products/name.jpg`.
- **Prices, stock, descriptions** edited in the admin override the values in `js/products.js` for the six built-in products. Hiding or deleting a built-in product removes it from the shop.
- **Sample reviews**: once you have real approved reviews, set `showSampleReviews: false` in `js/config.js`.
- **Order flow**: customer places order -> it appears as *new* in Admin -> Orders (and arrives on WhatsApp) -> you confirm, dispatch, deliver.

## Deploy

Upload the whole folder to a static host (Netlify, Vercel, Cloudflare Pages, GitHub Pages or normal hosting). On Netlify/Vercel: drag-and-drop the folder.
Make the host serve `404.html` for unknown URLs. Add the site to Google Search Console and submit `sitemap.xml` (indexing and rankings are not guaranteed). `robots.txt` already disallows `/admin/` (the real protection is the login).

## Content to replace before launch

- **Product images** are illustrations (labelled "replace with product photo"): put real photos in `images/products/` and update `js/products.js` (or the image URL in the admin).
- **Ingredients, stock, ratings** in `js/products.js` and the **FAQ policies** in `tools/build.js` are sample text: use your real label data and policies.
- Sample reviews are clearly labelled and are not real customers.

## Known limitations

- No customer accounts or order tracking pages; no email notifications (you are notified through WhatsApp and the admin dashboard).
- No online payment (Cash on Delivery only).
- Spam protection on public forms is basic (hidden honeypot field + strict database validation). If you get spam, add rate limiting or a CAPTCHA service.
- Image upload in the admin is not included (use image URLs/paths).
- Free Supabase projects can be paused when unused for a while (check Supabase's current policy); the shop then runs in static mode until resumed.

## Folder structure

```
index.html shop.html cart.html about.html contact.html reviews.html faq.html 404.html product.html
product-<name>.html      6 product pages (generated)
admin/                   admin dashboard (index.html, admin.js, admin.css)
css/style.css            design system
js/config.js             settings          js/products.js  catalog + sample reviews
js/core.js               cart, totals, validation, WhatsApp message (no DOM code)
js/api.js                Supabase data layer for the storefront (inactive without keys)
js/ui.js, js/pages.js    interface behaviour
supabase/schema.sql      tables, security rules, place_order()    supabase/seed.sql  starter products
tools/build.js           page + sitemap generator                 tools/make-seed.js  seed generator
tests/                   core.test.js, e2e.py, e2e_backend.py, fake-supabase.js, sql/ (see TESTING.md)
```

Add/change a built-in product: edit `js/products.js`, run `node tools/build.js` and `node tools/make-seed.js`.

## Run the tests

```
node tests/core.test.js                      # logic (no dependencies)
python3 tests/e2e.py                         # storefront in a browser (pip install playwright + Chrome)
python3 tests/e2e_backend.py                 # backend + admin in a browser (uses a test double)
PGHOST=... PGUSER=postgres bash tests/sql/run.sh   # database rules on a real PostgreSQL server
```
