#!/usr/bin/env node
/* ==========================================================================
   Nature Glow - static page generator.
   Usage:  node tools/build.js            (uses siteUrl from js/config.js)
           SITE_URL=https://yourdomain.com node tools/build.js

   Generates every .html page (with shared header/footer and SEO tags),
   sitemap.xml and robots.txt. Products come from js/products.js, so adding a
   product there and re-running this script creates its detail page.
   ========================================================================== */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
require(path.join(ROOT, 'js/config.js'));
require(path.join(ROOT, 'js/products.js'));
require(path.join(ROOT, 'js/icons.js'));

const CFG = globalThis.NG_CONFIG;
const P = globalThis.NG_PRODUCTS;
const icon = globalThis.NG_icon;
const SITE = String(process.env.SITE_URL || CFG.siteUrl).replace(/\/+$/, '');
const BRAND = CFG.brandName;
const fmt = (n) => 'PKR ' + Number(n).toLocaleString('en-US');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const productFile = (p) => `product-${p.slug}.html`;
const pageUrl = (file) => SITE + '/' + (file === 'index.html' ? '' : file);
const waDefault = 'Hello Nature Glow! I would like some help.';
const waNumber = String(CFG.whatsappNumber || '').replace(/\D/g, '');
const waHref = (text) => `https://wa.me/${waNumber.length >= 10 ? waNumber : ''}?text=${encodeURIComponent(text)}`;
const categories = [...new Set(P.map((p) => p.category))];
const catIcons = { 'Face Care': 'smile', 'Serums': 'droplet', 'Hair Care': 'feather', 'Body Care': 'heart' };

/* ---------------- shared layout ---------------- */
const NAV = [
  ['index.html', 'Home'], ['shop.html', 'Shop'], ['about.html', 'About'],
  ['reviews.html', 'Reviews'], ['faq.html', 'FAQ'], ['contact.html', 'Contact']
];

function head(o) {
  const url = pageUrl(o.file);
  const ld = (o.ld || []).map((j) => `<script type="application/ld+json">${JSON.stringify(j)}</script>`).join('\n');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.desc)}">
<meta name="robots" content="${o.noindex ? 'noindex, follow' : 'index, follow'}">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#8A9A7B">
<link rel="icon" href="images/favicon.svg" type="image/svg+xml">
<meta property="og:type" content="${o.ogType || 'website'}">
<meta property="og:site_name" content="${BRAND}">
<meta property="og:title" content="${esc(o.title)}">
<meta property="og:description" content="${esc(o.desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/images/og-image.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="css/style.css">
${ld}
</head>
<body data-page="${o.page}"${o.slug ? ` data-slug="${o.slug}"` : ''}>
<a class="skip-link" href="#main">Skip to main content</a>
<div class="announce">Free delivery on orders over <span data-free-above>${fmt(CFG.shipping.freeAbove)}</span> &middot; Cash on Delivery available</div>
<header class="site-header">
  <div class="container header-inner">
    <a class="logo" href="index.html" aria-label="${BRAND} home"><img src="images/logo.svg" alt="${BRAND}" width="183" height="40"></a>
    <nav class="main-nav" id="main-nav" aria-label="Main">
      <ul>
${NAV.map(([f, l]) => `        <li><a href="${f}"${f === o.nav ? ' aria-current="page"' : ''}>${l}</a></li>`).join('\n')}
      </ul>
      <form class="header-search" role="search" action="shop.html" method="get">
        <label class="sr-only" for="h-q">Search products</label>
        <input type="search" id="h-q" name="q" placeholder="Search products" autocomplete="off">
        <button class="btn btn-outline btn-sm" type="submit">Search</button>
      </form>
    </nav>
    <div class="header-actions">
      <a class="icon-btn" href="cart.html" data-cart-link aria-label="Shopping cart">${icon('cart')}<span class="badge" data-cart-count data-zero="true">0</span></a>
      <button class="icon-btn" id="menu-toggle" type="button" aria-expanded="false" aria-controls="main-nav" aria-label="Open menu">${icon('menu', 'icon-menu')}${icon('close', 'icon-close')}</button>
    </div>
  </div>
</header>
<noscript><p class="noscript-msg">Please enable JavaScript to browse products and use the shopping cart.</p></noscript>
`;
}

function footer() {
  return `
<footer class="site-footer">
  <div class="container">
    <div class="footer-grid">
      <div class="footer-brand">
        <img src="images/logo.svg" alt="${BRAND}" width="183" height="40">
        <p>Organic-inspired skincare and personal care, made accessible through a convenient and customer-focused online shop.</p>
      </div>
      <div>
        <h2>Shop</h2>
        <ul>
          <li><a href="shop.html">All Products</a></li>
${categories.map((c) => `          <li><a href="shop.html?category=${encodeURIComponent(c)}">${esc(c)}</a></li>`).join('\n')}
        </ul>
      </div>
      <div>
        <h2>Company</h2>
        <ul>
          <li><a href="about.html">About Us</a></li>
          <li><a href="reviews.html">Customer Reviews</a></li>
          <li><a href="faq.html">FAQ</a></li>
          <li><a href="contact.html">Contact Us</a></li>
          <li><a href="cart.html">Cart &amp; Checkout</a></li>
        </ul>
      </div>
      <div>
        <h2>Contact</h2>
        <ul>
          <li>${icon('pin')} <span data-contact="city">${esc(CFG.contact.city || 'Lahore, Pakistan')}</span></li>
          <li>${icon('phone')} <a class="placeholder" data-contact="phone" href="contact.html">[Phone number to be added]</a></li>
          <li>${icon('mail')} <a class="placeholder" data-contact="email" href="contact.html">[Email to be added]</a></li>
          <li>${icon('whatsapp')} <a data-wa data-wa-text="${esc(waDefault)}" href="${waHref(waDefault)}" target="_blank" rel="noopener">Chat on WhatsApp</a></li>
        </ul>
      </div>
    </div>
    <div class="footer-bottom">
      <span>&copy; <span data-year>2026</span> ${BRAND}. All rights reserved.</span>
      <span>All prices in PKR &middot; Cash on Delivery</span>
    </div>
  </div>
</footer>
<a class="wa-float" data-wa data-wa-text="${esc(waDefault)}" href="${waHref(waDefault)}" target="_blank" rel="noopener" aria-label="Chat with us on WhatsApp">${icon('whatsapp')}</a>
<script src="js/config.js" defer></script>
<script src="js/products.js" defer></script>
<script src="js/icons.js" defer></script>
<script src="js/core.js" defer></script>
<script src="js/api.js" defer></script>
<script src="js/ui.js" defer></script>
<script src="js/pages.js" defer></script>
</body>
</html>
`;
}

function pageHero(title, text, crumb) {
  return `<section class="page-hero"><div class="container">
  <p class="breadcrumb"><a href="index.html">Home</a> / ${esc(crumb || title)}</p>
  <h1>${title}</h1>
  <p>${text}</p>
</div></section>`;
}

const skeletons = (n) => Array.from({ length: n }, () => '<div class="skeleton" aria-hidden="true"></div>').join('');
const newsletterForm = () => `<form class="newsletter-form" data-newsletter novalidate>
  <div class="row">
    <div style="flex:1">
      <label class="sr-only" for="nl-email">Email address</label>
      <input type="email" id="nl-email" name="email" placeholder="Your email address" autocomplete="email" aria-describedby="nl-err">
    </div>
    <button type="submit" class="btn btn-gold">Subscribe</button>
  </div>
  <div class="field-error" id="nl-err" data-error-for="email" role="alert"></div>
  <div class="honeypot" aria-hidden="true"><label>Leave empty <input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
</form>`;

const pages = [];
const bundleIds = ['organic-face-wash', 'vitamin-c-serum', 'whitening-face-cream'];
const bundleTotal = bundleIds.reduce((s, id) => s + P.find((p) => p.id === id).price, 0);

/* ---------------- HOME ---------------- */
pages.push({
  file: 'index.html', page: 'home', nav: 'index.html',
  title: `${BRAND} | Organic Beauty & Skincare in Pakistan`,
  desc: 'Shop organic-inspired skincare, hair care and body care from Nature Glow. Simple routines, honest product information, Cash on Delivery and easy WhatsApp ordering.',
  ld: [
    { '@context': 'https://schema.org', '@type': 'Organization', name: BRAND, url: SITE, logo: SITE + '/images/favicon.svg', address: { '@type': 'PostalAddress', addressLocality: 'Lahore', addressCountry: 'PK' } },
    { '@context': 'https://schema.org', '@type': 'WebSite', name: BRAND, url: SITE, potentialAction: { '@type': 'SearchAction', target: SITE + '/shop.html?q={search_term_string}', 'query-input': 'required name=search_term_string' } }
  ],
  main: `
<main id="main">
<section class="hero" aria-labelledby="hero-title">
  <div class="container"><div class="hero-inner">
    <p class="eyebrow">Organic-inspired skincare &middot; Lahore, Pakistan</p>
    <h1 id="hero-title">Naturally Beautiful. Confidently You.</h1>
    <p class="lead">Thoughtfully made skincare and personal care, delivered to your door. Simple routines, honest product descriptions and easy ordering by WhatsApp or Cash on Delivery.</p>
    <div class="hero-actions">
      <a class="btn btn-primary" href="shop.html">Shop Now</a>
      <a class="btn btn-outline" href="#categories">Explore Collection</a>
    </div>
    <ul class="hero-points">
      <li>${icon('check')} Cash on Delivery</li>
      <li>${icon('check')} Order via WhatsApp</li>
      <li>${icon('check')} Clear ingredient lists</li>
    </ul>
  </div></div>
</section>

<section class="section" id="categories" aria-labelledby="cat-title">
  <div class="container">
    <div class="section-head"><p class="eyebrow">Featured categories</p><h2 id="cat-title">Find what your routine needs</h2></div>
    <div class="cat-grid">
${categories.map((c) => `      <a class="cat-tile" href="shop.html?category=${encodeURIComponent(c)}"><span class="cat-icon">${icon(catIcons[c] || 'leaf')}</span><h3>${esc(c)}</h3><span class="count">${P.filter((p) => p.category === c).length} ${P.filter((p) => p.category === c).length === 1 ? 'product' : 'products'}</span></a>`).join('\n')}
    </div>
  </div>
</section>

<section class="section section-alt" aria-labelledby="best-title">
  <div class="container">
    <div class="section-head"><p class="eyebrow">Customer favourites</p><h2 id="best-title">Best Sellers</h2></div>
    <div class="product-grid" id="best-sellers">${skeletons(3)}</div>
    <p class="center" style="margin-top:28px"><a class="btn btn-outline" href="shop.html">View All Products</a></p>
  </div>
</section>

<section class="section" aria-labelledby="new-title">
  <div class="container">
    <div class="section-head"><p class="eyebrow">Just in</p><h2 id="new-title">New Arrivals</h2></div>
    <div class="product-grid" id="new-arrivals">${skeletons(3)}</div>
  </div>
</section>

<section class="section section-alt" aria-labelledby="promo-title">
  <div class="container">
    <div class="section-head"><p class="eyebrow">Offers</p><h2 id="promo-title">Current Offers</h2></div>
    <div class="promo-grid">
      <div class="promo p1">
        <p class="eyebrow">${icon('truck')} Free delivery</p>
        <h3>Free delivery on orders over <span data-free-above>${fmt(CFG.shipping.freeAbove)}</span></h3>
        <p>Otherwise a flat delivery charge of <span data-flat-rate>${fmt(CFG.shipping.flatRate)}</span> applies. Pay in cash when your order arrives.</p>
        <a class="btn btn-gold" href="shop.html">Start Shopping</a>
      </div>
      <div class="promo p2">
        <p class="eyebrow">${icon('gift')} Daily Face Routine</p>
        <h3>Face Wash + Vitamin C Serum + Face Cream</h3>
        <p>Everything for a simple morning routine in one tap. Bundle total <span data-bundle-total>${fmt(bundleTotal)}</span>.</p>
        <button type="button" class="btn btn-primary" data-add-many="${bundleIds.join(',')}">${icon('cart')} Add Routine to Cart</button>
      </div>
    </div>
  </div>
</section>

<section class="section" aria-labelledby="why-title">
  <div class="container">
    <div class="section-head"><p class="eyebrow">Why choose ${BRAND}</p><h2 id="why-title">Skincare you can understand and trust</h2></div>
    <div class="feature-grid cols-4">
      <div class="feature"><div class="cat-icon">${icon('leaf')}</div><h3>Organic-inspired formulas</h3><p>Plant-based ingredients such as aloe, chamomile, shea butter and amla, with full ingredient lists.</p></div>
      <div class="feature"><div class="cat-icon">${icon('shield')}</div><h3>Honest descriptions</h3><p>We describe what a product is designed to do, without exaggerated or guaranteed claims.</p></div>
      <div class="feature"><div class="cat-icon">${icon('truck')}</div><h3>Easy ordering</h3><p>Order through the website or WhatsApp and pay with Cash on Delivery.</p></div>
      <div class="feature"><div class="cat-icon">${icon('whatsapp')}</div><h3>Friendly support</h3><p>Questions about a product or an order? Message us on WhatsApp.</p></div>
    </div>
  </div>
</section>

<section class="section section-alt" aria-labelledby="intro-title">
  <div class="container split">
    <div class="split-media"><img src="images/products/organic-face-wash-2.svg" alt="Illustration of a Nature Glow skincare bottle surrounded by green leaves" width="800" height="800" loading="lazy"></div>
    <div>
      <p class="eyebrow">Our brand</p>
      <h2 id="intro-title">Quality skincare, made accessible</h2>
      <p>${BRAND} is a modern skincare and beauty brand from Lahore offering organic-inspired products for women and young adults. Our aim is simple: a trustworthy, convenient online shopping experience with clear information and friendly service.</p>
      <p><a class="btn btn-outline" href="about.html">Read Our Story</a></p>
    </div>
  </div>
</section>

<section class="section" aria-labelledby="test-title">
  <div class="container">
    <div class="section-head"><p class="eyebrow">Testimonials</p><h2 id="test-title">What customers may say</h2>
      <p>These are clearly labelled sample testimonials. They will be replaced with genuine customer feedback.</p></div>
    <div class="review-grid cols-3" id="home-reviews">${skeletons(3)}</div>
    <p class="center" style="margin-top:24px"><a class="btn btn-outline" href="reviews.html">All Reviews</a></p>
  </div>
</section>

<section class="newsletter" aria-labelledby="nl-title">
  <div class="container center">
    <h2 id="nl-title">Join the ${BRAND} newsletter</h2>
    <p>Skincare tips and news about new products, straight to your inbox.</p>
    ${newsletterForm()}
  </div>
</section>
</main>`
});

/* ---------------- SHOP ---------------- */
pages.push({
  file: 'shop.html', page: 'shop', nav: 'shop.html',
  title: `Shop Skincare, Hair & Body Care | ${BRAND}`,
  desc: 'Browse all Nature Glow products: face wash, vitamin C serum, aloe vera gel, herbal hair oil, face cream and body lotion. Search, filter by category and price, sort and order online.',
  ld: [{ '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: P.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: pageUrl(productFile(p)), name: p.name })) }],
  main: `
<main id="main">
${pageHero('Shop', 'Skincare, hair care and body care for every day.')}
<div class="container shop-layout">
  <details class="filters" id="filters" open>
    <summary>Filters &amp; search ${icon('chevron')}</summary>
    <div class="filters-body">
      <form id="shop-search" role="search" class="field" novalidate>
        <label for="f-q">Search products</label>
        <input type="search" id="f-q" name="q" placeholder="e.g. serum, aloe, hair" autocomplete="off">
      </form>
      <div class="field"><div class="label" id="cat-label">Category</div><div class="chips" id="f-cats" role="group" aria-labelledby="cat-label"></div></div>
      <div class="field"><div class="label" id="price-label">Price range (PKR)</div>
        <div class="price-row" role="group" aria-labelledby="price-label">
          <input type="number" id="f-min" min="0" inputmode="numeric" placeholder="Min" aria-label="Minimum price">
          <span aria-hidden="true">&ndash;</span>
          <input type="number" id="f-max" min="0" inputmode="numeric" placeholder="Max" aria-label="Maximum price">
        </div>
        <div class="field-error" id="price-error" role="alert"></div>
      </div>
      <button type="button" class="btn btn-outline btn-sm btn-block" id="f-reset">Reset filters</button>
    </div>
  </details>
  <section aria-label="Products">
    <div class="shop-toolbar">
      <p id="result-count" aria-live="polite" class="muted" style="margin:0"></p>
      <div class="sort"><label for="f-sort">Sort by</label>
        <select id="f-sort">
          <option value="popularity">Popularity</option>
          <option value="price-asc">Price: Low to High</option>
          <option value="price-desc">Price: High to Low</option>
          <option value="rating">Top rated</option>
          <option value="newest">Newest first</option>
        </select>
      </div>
    </div>
    <h2 class="sr-only">Products</h2>
    <div class="product-grid" id="product-grid">${skeletons(6)}</div>
    <div class="empty-state" id="shop-empty" hidden>
      <div class="cat-icon">${icon('search')}</div>
      <h3>No products found</h3>
      <p>Try a different search, category or price range.</p>
      <button type="button" class="btn btn-primary" id="empty-reset">Clear filters</button>
    </div>
    <p class="small muted" style="margin-top:20px">Ratings are sample data until genuine customer reviews are collected.</p>
  </section>
</div>
</main>`
});

/* ---------------- PRODUCT PAGES ---------------- */
P.forEach((p) => {
  const file = productFile(p);
  pages.push({
    file, page: 'product', slug: p.slug, nav: 'shop.html', ogType: 'product',
    title: `${p.name} - ${fmt(p.price)} | ${BRAND}`,
    desc: `${p.shortDesc} ${fmt(p.price)}. Cash on Delivery available.`,
    ld: [
      {
        '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.description,
        image: [SITE + '/' + p.images[0]], category: p.category, brand: { '@type': 'Brand', name: BRAND }, sku: p.id,
        offers: { '@type': 'Offer', url: pageUrl(file), priceCurrency: 'PKR', price: String(p.price), itemCondition: 'https://schema.org/NewCondition', availability: p.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' }
      },
      {
        '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: pageUrl('index.html') },
          { '@type': 'ListItem', position: 2, name: 'Shop', item: pageUrl('shop.html') },
          { '@type': 'ListItem', position: 3, name: p.name, item: pageUrl(file) }
        ]
      }
    ],
    main: `
<main id="main">
<div id="product-root">
  <div class="container" style="padding-top:28px"><div class="product-layout"><div class="skeleton" aria-hidden="true"></div><div class="skeleton" aria-hidden="true"></div></div></div>
  <noscript><div class="container"><h1>${esc(p.name)}</h1><p>${fmt(p.price)}</p><p>${esc(p.description)}</p><p><a href="shop.html">Back to shop</a></p></div></noscript>
</div>
</main>`
  });
});

/* generic product page (used for products created in the admin dashboard: product.html?slug=...) */
pages.push({
  file: 'product.html', page: 'product', nav: 'shop.html', noindex: true,
  title: `Product | ${BRAND}`,
  desc: 'Full details, ingredients and usage instructions for this Nature Glow skincare product, with Cash on Delivery available.',
  main: `
<main id="main">
<div id="product-root">
  <div class="container" style="padding-top:28px"><div class="product-layout"><div class="skeleton" aria-hidden="true"></div><div class="skeleton" aria-hidden="true"></div></div></div>
</div>
</main>`
});

/* ---------------- CART & CHECKOUT ---------------- */
const cities = ['Lahore', 'Karachi', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar', 'Quetta', 'Sialkot', 'Gujranwala', 'Hyderabad'];
pages.push({
  file: 'cart.html', page: 'cart', nav: '', noindex: true,
  title: `Shopping Cart & Checkout | ${BRAND}`,
  desc: 'Review your Nature Glow shopping cart and check out with Cash on Delivery.',
  main: `
<main id="main">
${pageHero('Cart &amp; Checkout', 'Review your items, then complete your order with Cash on Delivery.', 'Cart')}
<div class="container" id="cart-root">
  <div class="empty-state" id="cart-empty" hidden style="margin:32px 0">
    <div class="cat-icon">${icon('cart')}</div>
    <h2>Your cart is empty</h2>
    <p>Looks like you have not added anything yet.</p>
    <a class="btn btn-primary" href="shop.html">Start Shopping</a>
  </div>

  <div class="cart-layout" id="cart-filled" hidden>
    <div>
      <ul class="cart-list" id="cart-list" aria-label="Items in your cart"></ul>
      <p style="margin-top:18px"><a class="btn btn-outline" href="shop.html">Continue Shopping</a></p>
    </div>
    <aside class="summary-card" aria-labelledby="sum-title">
      <h2 id="sum-title">Order summary</h2>
      <div class="sum-row"><span>Subtotal</span><span id="subtotal">PKR 0</span></div>
      <div class="sum-row"><span>Delivery</span><span id="shipping">PKR 0</span></div>
      <div class="free-ship" id="free-ship-msg" aria-live="polite"></div>
      <div class="sum-row total"><span>Total</span><span id="total">PKR 0</span></div>
      <div class="summary-actions">
        <button type="button" class="btn btn-primary btn-block" id="btn-checkout">Proceed to Checkout</button>
        <a class="btn btn-outline btn-block" href="shop.html">Continue Shopping</a>
      </div>
    </aside>
  </div>

  <section id="checkout" hidden aria-labelledby="checkout-title">
    <div class="cart-layout" style="padding-top:0">
      <form id="checkout-form" class="checkout-card" novalidate>
        <h2 id="checkout-title">Checkout</h2>
        <p class="muted small">Fields marked <span class="req">*</span> are required. Your details are used only to prepare your order and are not stored in your browser.</p>
        <div class="form-grid cols-2">
          <div class="field"><label for="c-name">Full name <span class="req" aria-hidden="true">*</span></label>
            <input type="text" id="c-name" name="name" autocomplete="name" required aria-describedby="err-name" maxlength="80">
            <div class="field-error" id="err-name" data-error-for="name" role="alert"></div></div>
          <div class="field"><label for="c-phone">Mobile number <span class="req" aria-hidden="true">*</span></label>
            <input type="tel" id="c-phone" name="phone" autocomplete="tel" inputmode="tel" placeholder="0300 1234567" required aria-describedby="err-phone" maxlength="20">
            <div class="field-error" id="err-phone" data-error-for="phone" role="alert"></div></div>
          <div class="field"><label for="c-email">Email address (optional)</label>
            <input type="email" id="c-email" name="email" autocomplete="email" aria-describedby="err-email" maxlength="120">
            <div class="field-error" id="err-email" data-error-for="email" role="alert"></div></div>
          <div class="field"><label for="c-city">City <span class="req" aria-hidden="true">*</span></label>
            <input type="text" id="c-city" name="city" list="city-list" autocomplete="address-level2" required aria-describedby="err-city" maxlength="50">
            <datalist id="city-list">${cities.map((c) => `<option value="${c}">`).join('')}</datalist>
            <div class="field-error" id="err-city" data-error-for="city" role="alert"></div></div>
          <div class="field span-2"><label for="c-address">Complete shipping address <span class="req" aria-hidden="true">*</span></label>
            <textarea id="c-address" name="address" rows="3" autocomplete="street-address" required aria-describedby="err-address" maxlength="250" placeholder="House / flat number, street, area"></textarea>
            <div class="field-error" id="err-address" data-error-for="address" role="alert"></div></div>
          <div class="field span-2"><label for="c-notes">Order notes (optional)</label>
            <textarea id="c-notes" name="notes" rows="2" aria-describedby="err-notes" maxlength="300" placeholder="Delivery instructions or anything we should know"></textarea>
            <div class="field-error" id="err-notes" data-error-for="notes" role="alert"></div></div>
        </div>
        <h3>Payment method</h3>
        <label class="radio-card"><input type="radio" name="payment" value="cod" checked> <span><strong>Cash on Delivery</strong><br><span class="small muted">Pay in cash when your order arrives. Your order is confirmed with us on WhatsApp.</span></span></label>
        <button type="submit" class="btn btn-whatsapp btn-block" id="btn-place" style="margin-top:20px">${icon('whatsapp')} Place Order</button>
        <p class="small muted" style="margin:10px 0 0">Pressing Place Order opens WhatsApp with your order details ready to send.</p>
      </form>
      <aside class="summary-card" aria-labelledby="co-title">
        <h2 id="co-title">Your order</h2>
        <ul class="mini-items" id="mini-items"></ul>
        <div class="sum-row"><span>Subtotal</span><span id="co-subtotal"></span></div>
        <div class="sum-row"><span>Delivery</span><span id="co-shipping"></span></div>
        <div class="sum-row total"><span>Total (Cash on Delivery)</span><span id="co-total"></span></div>
      </aside>
    </div>
  </section>

  <div id="order-success" hidden aria-live="polite"></div>
</div>
</main>`
});

/* ---------------- ABOUT ---------------- */
pages.push({
  file: 'about.html', page: 'about', nav: 'about.html',
  title: `About Us | ${BRAND}`,
  desc: 'Learn about Nature Glow, a modern organic-inspired skincare brand from Lahore, Pakistan, and our mission to make quality skincare accessible.',
  main: `
<main id="main">
${pageHero('About Nature Glow', 'A modern skincare brand from Lahore, built on clear information and friendly service.', 'About')}
<section class="section"><div class="container split">
  <div>
    <p class="eyebrow">Who we are</p>
    <h2>Our story</h2>
    <p>${BRAND} is a modern skincare and beauty brand offering organic-inspired skincare and personal care products. Led by owner Ahmed Khan in Lahore, the brand was created around a simple idea: buying skincare online should feel easy, honest and trustworthy.</p>
    <p>We focus on gentle, plant-based formulas, clear ingredient lists and plain-language product descriptions, so you know what you are buying and how to use it. We never promise guaranteed results, because every person's skin is different.</p>
  </div>
  <div class="split-media"><img src="images/products/organic-body-lotion-2.svg" alt="Illustration of a Nature Glow body lotion bottle with botanical leaves" width="800" height="800" loading="lazy"></div>
</div></section>

<section class="section section-alt"><div class="container">
  <div class="promo-grid">
    <div class="feature"><div class="cat-icon">${icon('leaf')}</div><h3>Our mission</h3><p>To make quality skincare products accessible through a professional, convenient and customer-focused online shopping platform.</p></div>
    <div class="feature"><div class="cat-icon">${icon('star')}</div><h3>Our vision</h3><p>To be a trusted name in everyday skincare in Pakistan, known for honest information, thoughtful formulas and dependable service.</p></div>
  </div>
</div></section>

<section class="section"><div class="container">
  <div class="section-head"><p class="eyebrow">Business values</p><h2>What we stand for</h2></div>
  <div class="feature-grid cols-4">
    <div class="feature"><div class="cat-icon">${icon('shield')}</div><h3>Honesty</h3><p>Responsible descriptions and no exaggerated or medical claims.</p></div>
    <div class="feature"><div class="cat-icon">${icon('leaf')}</div><h3>Gentle care</h3><p>Plant-based, organic-inspired ingredients for everyday routines.</p></div>
    <div class="feature"><div class="cat-icon">${icon('heart')}</div><h3>Customer first</h3><p>Friendly help before and after your order.</p></div>
    <div class="feature"><div class="cat-icon">${icon('check')}</div><h3>Transparency</h3><p>Ingredient lists, usage steps and prices shown clearly on every product page.</p></div>
  </div>
</div></section>

<section class="section section-alt"><div class="container split">
  <div>
    <p class="eyebrow">Customer commitment</p>
    <h2>Our promise to you</h2>
    <ul class="checklist">
      <li>${icon('check')}<span>Clear, accurate product information.</span></li>
      <li>${icon('check')}<span>Simple ordering with Cash on Delivery.</span></li>
      <li>${icon('check')}<span>Prompt, polite support on WhatsApp.</span></li>
      <li>${icon('check')}<span>Fair handling of damaged or incorrect items.</span></li>
    </ul>
  </div>
  <div>
    <p class="eyebrow">Why customers choose ${BRAND}</p>
    <h2>Simple, honest and convenient</h2>
    <p>Customers choose us for straightforward routines, products described in plain language, and the convenience of ordering through the website or WhatsApp.</p>
    <p><a class="btn btn-primary" href="shop.html">Shop Now</a> <a class="btn btn-outline" href="contact.html">Contact Us</a></p>
  </div>
</div></section>
</main>`
});

/* ---------------- CONTACT ---------------- */
pages.push({
  file: 'contact.html', page: 'contact', nav: 'contact.html',
  title: `Contact Us | ${BRAND}`,
  desc: 'Contact Nature Glow in Lahore, Pakistan. Send us a message, chat on WhatsApp or find our location.',
  main: `
<main id="main">
${pageHero('Contact Us', 'Questions about a product or an order? We would love to help.', 'Contact')}
<div class="container contact-layout">
  <div class="contact-card">
    <h2>Send us a message</h2>
    <form id="contact-form" novalidate>
      <div class="form-grid cols-2">
        <div class="field"><label for="ct-name">Full name <span class="req" aria-hidden="true">*</span></label>
          <input type="text" id="ct-name" name="name" autocomplete="name" required aria-describedby="ct-err-name" maxlength="80">
          <div class="field-error" id="ct-err-name" data-error-for="name" role="alert"></div></div>
        <div class="field"><label for="ct-email">Email <span class="req" aria-hidden="true">*</span></label>
          <input type="email" id="ct-email" name="email" autocomplete="email" required aria-describedby="ct-err-email" maxlength="120">
          <div class="field-error" id="ct-err-email" data-error-for="email" role="alert"></div></div>
        <div class="field"><label for="ct-phone">Phone number (optional)</label>
          <input type="tel" id="ct-phone" name="phone" autocomplete="tel" inputmode="tel" placeholder="0300 1234567" aria-describedby="ct-err-phone" maxlength="20">
          <div class="field-error" id="ct-err-phone" data-error-for="phone" role="alert"></div></div>
        <div class="field"><label for="ct-subject">Subject <span class="req" aria-hidden="true">*</span></label>
          <input type="text" id="ct-subject" name="subject" required aria-describedby="ct-err-subject" maxlength="100">
          <div class="field-error" id="ct-err-subject" data-error-for="subject" role="alert"></div></div>
        <div class="field span-2"><label for="ct-message">Message <span class="req" aria-hidden="true">*</span></label>
          <textarea id="ct-message" name="message" rows="5" required aria-describedby="ct-err-message" maxlength="1500"></textarea>
          <div class="field-error" id="ct-err-message" data-error-for="message" role="alert"></div></div>
      </div>
      <div class="honeypot" aria-hidden="true"><label>Leave empty <input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
      <button type="submit" class="btn btn-primary" id="contact-submit">Send Message</button>
      <p class="small muted" style="margin:10px 0 0">${CFG.formEndpoint ? 'Your message is sent to our team.' : 'Your message opens in WhatsApp, ready to send to us.'}</p>
    </form>
  </div>
  <div>
    <div class="contact-card" style="margin-bottom:20px">
      <h2>Get in touch</h2>
      <ul class="info-list">
        <li>${icon('pin')}<div><strong>Location</strong><br><span data-contact="city">${esc(CFG.contact.city || 'Lahore, Pakistan')}</span><br><span class="placeholder" data-contact="addressLine">[Street address to be added]</span></div></li>
        <li>${icon('phone')}<div><strong>Phone</strong><br><a class="placeholder" data-contact="phone" href="contact.html">[Phone number to be added]</a></div></li>
        <li>${icon('mail')}<div><strong>Email</strong><br><a class="placeholder" data-contact="email" href="contact.html">[Email to be added]</a></div></li>
        <li>${icon('clock')}<div><strong>Business hours</strong><br><span class="placeholder" data-contact="hours">[Business hours to be added]</span></div></li>
      </ul>
      <a class="btn btn-whatsapp btn-block" data-wa data-wa-text="${esc(waDefault)}" href="${waHref(waDefault)}" target="_blank" rel="noopener">${icon('whatsapp')} Chat on WhatsApp</a>
      <p class="small muted" style="margin:10px 0 0">Items in <span class="placeholder">[brackets]</span> are placeholders to be replaced with real business details in js/config.js.</p>
    </div>
    <div class="map-wrap"><iframe title="Map showing ${esc(CFG.mapQuery)}" src="https://www.google.com/maps?q=${encodeURIComponent(CFG.mapQuery)}&amp;z=11&amp;output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe></div>
  </div>
</div>
</main>`
});

/* ---------------- REVIEWS ---------------- */
pages.push({
  file: 'reviews.html', page: 'reviews', nav: 'reviews.html',
  title: `Customer Reviews | ${BRAND}`,
  desc: 'Read and share customer feedback about Nature Glow products. Reviews shown are clearly labelled samples until genuine feedback is collected.',
  main: `
<main id="main">
${pageHero('Customer Reviews', 'Share your experience with Nature Glow products.', 'Reviews')}
<section class="section"><div class="container">
  <div class="notice info" id="reviews-notice"><strong>Sample content:</strong> the reviews below are clearly labelled demo reviews, not real customers. Reviews you submit are saved on your own device only until a review system is connected.</div>
  <div class="shop-toolbar">
    <p id="review-count" class="muted" aria-live="polite" style="margin:0"></p>
    <div class="sort"><label for="review-filter">Filter by product</label><select id="review-filter"></select></div>
  </div>
  <h2 class="sr-only">All reviews</h2>
  <div class="review-grid cols-3" id="reviews-list"></div>
</div></section>

<section class="section section-alt" id="write-review"><div class="container" style="max-width:720px">
  <div class="section-head" style="margin-bottom:20px"><h2>Write a review</h2><p>Tell others what you think. Please be honest and respectful.</p></div>
  <form id="review-form" class="contact-card" novalidate>
    <div class="form-grid cols-2">
      <div class="field"><label for="rv-name">Your name <span class="req" aria-hidden="true">*</span></label>
        <input type="text" id="rv-name" name="name" maxlength="60" required aria-describedby="rv-err-name"><div class="field-error" id="rv-err-name" data-error-for="name" role="alert"></div></div>
      <div class="field"><label for="rv-product">Product <span class="req" aria-hidden="true">*</span></label>
        <select id="rv-product" name="productId" required aria-describedby="rv-err-product"></select><div class="field-error" id="rv-err-product" data-error-for="productId" role="alert"></div></div>
      <div class="field span-2"><div class="label" id="rating-label">Your rating <span class="req" aria-hidden="true">*</span></div>
        <div class="star-input" role="radiogroup" aria-labelledby="rating-label">
${[5, 4, 3, 2, 1].map((n) => `          <input type="radio" name="rating" id="rv-r${n}" value="${n}"><label for="rv-r${n}" title="${n} star${n > 1 ? 's' : ''}"><span class="sr-only">${n} star${n > 1 ? 's' : ''}</span><span aria-hidden="true">&#9733;</span></label>`).join('\n')}
        </div><div class="field-error" data-error-for="rating" role="alert"></div></div>
      <div class="field span-2"><label for="rv-title">Review title (optional)</label>
        <input type="text" id="rv-title" name="title" maxlength="80"></div>
      <div class="field span-2"><label for="rv-text">Your review <span class="req" aria-hidden="true">*</span></label>
        <textarea id="rv-text" name="text" rows="4" maxlength="600" required aria-describedby="rv-err-text"></textarea><div class="field-error" id="rv-err-text" data-error-for="text" role="alert"></div></div>
    </div>
    <button type="submit" class="btn btn-primary">Submit Review</button>
  </form>
</div></section>
</main>`
});

/* ---------------- FAQ ---------------- */
const faq = [
  ['Product information', [
    ['Are your products organic?', `Our formulas are organic-inspired and use plant-based ingredients such as aloe, chamomile and shea butter. Every product page lists its ingredients so you can check before you buy. We describe what products are designed to do and do not promise specific or guaranteed results.`],
    ['Can I use the products on sensitive skin?', 'We recommend patch testing any new product on a small area of skin before regular use. If irritation occurs, stop using the product. If you have a skin condition or known allergies, please check with a doctor first.']
  ]],
  ['Ordering process', [
    ['How do I place an order?', 'Add products to your cart, open the cart, choose Proceed to Checkout and fill in your name, mobile number and delivery address. Press Place Order and your order opens in WhatsApp, ready to send to us.'],
    ['Why does my order open WhatsApp?', 'Orders are confirmed through WhatsApp so our team can verify your details and delivery address before dispatch. Please press Send in WhatsApp to complete your order.']
  ]],
  ['Delivery time', [
    ['How long does delivery take?', 'Delivery time depends on your city and the courier. As a guide, major cities usually take 2 to 5 working days and other areas 4 to 7 working days. You will be told when your order is dispatched.'],
    ['What are the delivery charges?', `Delivery is free on orders over {{free}}. For smaller orders a flat charge of {{flat}} applies.`]
  ]],
  ['Payment methods', [
    ['Which payment methods do you accept?', 'At the moment we accept Cash on Delivery only. Additional payment options may be added in the future.']
  ]],
  ['Cash on Delivery', [
    ['How does Cash on Delivery work?', 'You pay the courier in cash when your parcel arrives. Please keep the exact amount ready and check that the parcel is sealed and undamaged when you receive it.']
  ]],
  ['Return and refund policy', [
    ['What is your return policy?', 'Because skincare products are personal-care items, we can only accept returns of unopened and unused products within 7 days of delivery. If you receive a damaged, leaking or incorrect item, please contact us within 48 hours with photos so we can arrange a replacement or refund.'],
    ['How do refunds work?', 'Once a return is approved and the item has been checked, refunds for Cash on Delivery orders are sent by bank transfer or mobile wallet. We will confirm the timing with you directly.']
  ]],
  ['Order cancellation', [
    ['Can I cancel my order?', 'Yes, as long as it has not been dispatched. Message us on WhatsApp with your order reference as soon as possible and we will cancel it for you.']
  ]],
  ['Customer support', [
    ['How can I contact customer support?', 'You can message us on WhatsApp or use the form on our Contact page. We aim to reply as quickly as we can during business hours.']
  ]]
];
const tok = (s, html) => s
  .replace(/\{\{free\}\}/g, html ? `<span data-free-above>${fmt(CFG.shipping.freeAbove)}</span>` : fmt(CFG.shipping.freeAbove))
  .replace(/\{\{flat\}\}/g, html ? `<span data-flat-rate>${fmt(CFG.shipping.flatRate)}</span>` : fmt(CFG.shipping.flatRate));
let qn = 0;
const faqHtml = faq.map(([group, items]) => `
  <div class="faq-group"><h2>${esc(group)}</h2>
${items.map(([q, a]) => { qn++; return `    <div class="faq-item"><h3 style="margin:0;font-size:1rem"><button type="button" class="faq-q" id="faq-q${qn}" aria-expanded="false" aria-controls="faq-a${qn}"><span>${esc(q)}</span>${icon('chevron')}</button></h3><div class="faq-a" id="faq-a${qn}" role="region" aria-labelledby="faq-q${qn}" hidden><p>${tok(esc(a), true)}</p></div></div>`; }).join('\n')}
  </div>`).join('\n');

pages.push({
  file: 'faq.html', page: 'faq', nav: 'faq.html',
  title: `Frequently Asked Questions | ${BRAND}`,
  desc: 'Answers about Nature Glow products, ordering, delivery, payment, Cash on Delivery, returns and refunds, order cancellation and customer support.',
  ld: [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.flatMap(([, items]) => items.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: tok(a, false) } }))) }],
  main: `
<main id="main">
${pageHero('Frequently Asked Questions', 'Quick answers about our products, ordering and delivery.', 'FAQ')}
<section class="section"><div class="container" style="max-width:820px">
  <div class="notice">These answers describe sample store policies (delivery times, returns, refunds). Please update them to match your real arrangements before launch.</div>
${faqHtml}
  <div class="center"><p>Still have a question?</p><a class="btn btn-primary" href="contact.html">Contact Us</a></div>
</div></section>
</main>`
});

/* ---------------- 404 ---------------- */
pages.push({
  file: '404.html', page: 'notfound', nav: '', noindex: true,
  title: `Page not found | ${BRAND}`,
  desc: 'The page you are looking for could not be found.',
  main: `
<main id="main"><div class="container"><div class="empty-state" style="margin:48px 0"><div class="cat-icon">${icon('search')}</div><h1 style="font-size:1.8rem">Page not found</h1><p>The page you are looking for does not exist or has moved.</p><a class="btn btn-primary" href="index.html">Back to Home</a> <a class="btn btn-outline" href="shop.html">Shop</a></div></div></main>`
});

/* ---------------- write files ---------------- */
pages.forEach((pg) => fs.writeFileSync(path.join(ROOT, pg.file), head(pg) + pg.main + footer()));

const today = new Date().toISOString().slice(0, 10);
const indexable = pages.filter((p) => !p.noindex);
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  indexable.map((p) => `  <url><loc>${pageUrl(p.file)}</loc><lastmod>${today}</lastmod><priority>${p.file === 'index.html' ? '1.0' : p.page === 'product' ? '0.8' : '0.6'}</priority></url>`).join('\n') +
  `\n</urlset>\n`);
fs.writeFileSync(path.join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /admin/\n\nSitemap: ${SITE}/sitemap.xml\n`);

console.log(`Built ${pages.length} pages + sitemap.xml + robots.txt for ${SITE}`);
