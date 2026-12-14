# Nature Glow - Testing Report

Date: 2026-11-26. Four test suites, all passing.

| Suite | What it tests | Result |
|---|---|---|
| `tests/core.test.js` | Cart, totals, shipping, validation, WhatsApp message, search/filter/sort | **42 passed, 0 failed** |
| `tests/sql/run.sh` | `supabase/schema.sql` on **real PostgreSQL 16**: security rules, `place_order()`, stock, cancellation, stats | **104 passed, 0 failed** |
| `tests/e2e.py` | Storefront in headless Chrome (static mode) at 360 / 768 / 1280 px | **457 passed, 0 failed** |
| `tests/e2e_backend.py` | Storefront with backend + admin dashboard in headless Chrome, using a **test double** of Supabase | **126 passed, 0 failed** |

## IMPORTANT: what was and was not tested against the real thing

- **Tested for real:** the SQL schema, row-level security, `place_order()`, triggers and admin statistics, executed on a real PostgreSQL 16 server. Supabase's own `auth` schema and the `anon` / `authenticated` roles were reproduced by a small stand-in (`tests/sql/supabase-shim.sql`).
- **Tested with a test double:** the website and admin dashboard code ran in a real browser, but talked to `tests/fake-supabase.js`, an in-memory imitation of the Supabase client that mirrors the schema's rules. This proves the website/admin logic, not the connection to Supabase itself.
- **NOT tested:** a real Supabase project, the real `supabase-js` library loaded from the CDN, Supabase Auth, and PostgREST. Differences between the stand-in and real Supabase may exist; **do the 5-minute check in README step 7** (sign in, place a test order, change its status) after setup. The WhatsApp app itself was not launched (links and messages were verified).
- Only Chrome was used. Not tested in Safari/iPhone, Firefox or real Android devices (screen sizes were emulated). No Lighthouse/performance audit.

## What was tested and passed

**Database (real PostgreSQL):** a visitor can read active products/settings and approved reviews only; cannot read or write orders, customers, profiles, newsletter list or messages; cannot change prices, products or settings; cannot self-approve a review. A normal logged-in customer sees nothing private and cannot make themselves admin. Orders: server validates name, phone, email, address, city, items; ignores browser-sent prices; rejects zero/negative/fractional/string/oversized quantities (including splitting one product over two lines), unknown or hidden products and insufficient stock; a failed order is atomic (nothing saved, stock unchanged); free-delivery threshold and settings are applied; stock is reduced; cancelling returns stock once and a cancelled order cannot be re-opened. Admin can manage products, status, reviews, messages, subscribers and settings but cannot edit order totals, review text or delete orders; deleting a product keeps order history. Dashboard statistics are correct and admin-only.

**Storefront with backend:** database price/stock/visibility/new products appear in the shop (new products get a working detail page); orders are saved with the database reference, stock drops, WhatsApp message uses the database reference; refused orders (stock) keep the cart and show the exact reason; if the server or network fails the order still goes to WhatsApp with a clear notice; shipping settings update the announcement bar, offers, FAQ and cart; reviews are saved as pending and shown only after approval; newsletter (including duplicates) and contact messages are stored; with the library blocked, Supabase not configured, or a backend that never answers, the shop still works.

**Admin dashboard:** only the login form is visible when signed out; wrong password and non-admin accounts are refused; session lives in sessionStorage only; sign-out works; overview numbers; orders (search including `03xx` phone format, filter, details, status change, cancel confirmation and stock return, locked after cancel); customers grouped by phone; products (validation, add, duplicate ID, edit, inline stock, low/out-of-stock badges, hide/show, delete with confirmation); effects visible on the storefront; reviews (approve/reject/delete); messages and subscribers; settings validation and effect; malicious text in order fields is shown as text and never executed; no horizontal scrolling on a 375 px phone in any admin tab; zero console errors.

**Storefront (unchanged from before):** all pages, navigation, mobile menu, search/filter/sort, product pages, cart, checkout validation, WhatsApp message, contact, reviews, FAQ, SEO files, structured data, accessibility basics.

## Bugs found and fixed during testing

Earlier round: empty cart still showed the summary block; mobile menu caused sideways scrolling; clearing a quantity box deleted the item; heading levels skipped; the first tap on Place Order could be lost.

This round: (1) the admin product form never submitted because a field named `id` shadows `form.id` in the DOM, so the page reloaded; (2) typing a quantity and pressing Tab in the cart threw a browser error from a re-entrant re-render; (3) admin search for `0321...` found nothing because phones are stored as `+92321...`; (4) generic `product.html` had no heading or a long enough description.

## Known limitations

See README ("Known limitations"): no customer accounts/tracking, no email notifications, Cash on Delivery only, basic spam protection, no admin image upload, sample content to replace (images, ingredients, policies, reviews, shipping assumption).

## Needs external configuration

WhatsApp number, domain, contact details, Supabase project + keys + first admin user (README Step 2), hosting, Google Search Console, real photos and label data.
