/* ==========================================================================
   Nature Glow - page-specific scripts. The active page is read from
   <body data-page="...">.
   ========================================================================== */
(function () {
  'use strict';
  var NG = window.NG, CFG = window.NG_CONFIG, P = window.NG_PRODUCTS, R = window.NG_REVIEWS;
  var $ = NG.$, $$ = NG.$$, esc = NG.escapeHTML, icon = NG.icon;
  var LOCAL_REVIEWS_KEY = 'ng_reviews_local_v1';

  /* ---------- shared renderers ---------- */
  function productCard(p) {
    var st = NG.stockStatus(p);
    var tag = p.bestSeller ? '<span class="tag">Best Seller</span>' : (p.isNew ? '<span class="tag new">New</span>' : '');
    var btn = p.stock > 0
      ? '<button type="button" class="btn btn-primary btn-block btn-sm" data-add="' + p.id + '">' + icon('cart') + ' Add to Cart</button>'
      : '<button type="button" class="btn btn-primary btn-block btn-sm" disabled>Out of Stock</button>';
    return '<article class="product-card">' + tag +
      '<a class="card-media" href="' + NG.productUrl(p) + '" tabindex="-1" aria-hidden="true">' +
      '<img src="' + p.images[0] + '" alt="" width="600" height="600" loading="lazy" decoding="async"></a>' +
      '<div class="card-body"><p class="eyebrow">' + esc(p.category) + '</p>' +
      '<h3><a href="' + NG.productUrl(p) + '">' + esc(p.name) + '</a></h3>' +
      (p.rating > 0 ? '<div class="rating">' + NG.stars(p.rating) + '<span>' + p.rating.toFixed(1) + '</span></div>' : '') +
      '<p class="short">' + esc(p.shortDesc) + '</p>' +
      '<div class="card-foot"><span class="price">' + NG.formatPKR(p.price) + '</span><span class="stock ' + st.key + '">' + st.label + '</span></div>' +
      btn + '</div></article>';
  }

  function reviewCard(r, opts) {
    opts = opts || {};
    var prod = NG.findProduct(r.productId);
    var badge = r.local ? '<span class="pill local">Saved on this device only</span>' : (r.db ? '<span class="pill">Customer review</span>' : '<span class="pill">Sample review</span>');
    return '<article class="review-card">' +
      '<div class="review-meta">' + NG.stars(r.rating) + badge + '</div>' +
      '<h3>' + esc(r.title || 'Review') + '</h3>' +
      '<p>' + esc(r.text) + '</p>' +
      '<p class="small muted" style="margin:0">' + esc(r.name) +
      (prod && !opts.hideProduct ? ' &middot; <a href="' + NG.productUrl(prod) + '">' + esc(prod.name) + '</a>' : '') + '</p></article>';
  }

  function loadLocalReviews() {
    try {
      var arr = JSON.parse(localStorage.getItem(LOCAL_REVIEWS_KEY) || '[]');
      return Array.isArray(arr) ? arr.filter(function (r) { return r && NG.findProduct(r.productId); }) : [];
    } catch (e) { return []; }
  }
  function saveLocalReview(r) {
    var all = loadLocalReviews();
    all.unshift(r);
    try { localStorage.setItem(LOCAL_REVIEWS_KEY, JSON.stringify(all.slice(0, 20))); } catch (e) { /* ignore */ }
  }

  /* ---------- HOME ---------- */
  function initHome() {
    var best = $('#best-sellers'), fresh = $('#new-arrivals'), rev = $('#home-reviews');
    if (best) best.innerHTML = P.filter(function (p) { return p.bestSeller; }).map(productCard).join('');
    if (fresh) fresh.innerHTML = P.filter(function (p) { return p.isNew; }).map(productCard).join('');
    if (rev) rev.innerHTML = R.slice(0, 3).map(function (r) { return reviewCard(r); }).join('');
    var bt = $('[data-bundle-total]');
    if (bt) {
      var ids = ($('[data-add-many]') || { dataset: { addMany: '' } }).dataset.addMany.split(',');
      var prods = ids.map(NG.findProduct).filter(Boolean);
      if (prods.length === ids.length) bt.textContent = NG.formatPKR(prods.reduce(function (s, x) { return s + x.price; }, 0));
    }
  }

  /* ---------- SHOP ---------- */
  function initShop() {
    var grid = $('#product-grid'), empty = $('#shop-empty'), count = $('#result-count');
    var qEl = $('#f-q'), minEl = $('#f-min'), maxEl = $('#f-max'), sortEl = $('#f-sort'), catWrap = $('#f-cats');
    var priceErr = $('#price-error'), details = $('#filters');
    var cats = ['All'].concat(P.map(function (p) { return p.category; }).filter(function (c, i, a) { return a.indexOf(c) === i; }));
    var sorts = ['popularity', 'price-asc', 'price-desc', 'rating', 'newest'];
    var state = { q: '', category: 'All', min: '', max: '', sort: 'popularity' };

    var params = new URLSearchParams(location.search);
    ['q', 'category', 'min', 'max', 'sort'].forEach(function (k) { if (params.has(k)) state[k] = params.get(k); });
    if (cats.indexOf(state.category) === -1) state.category = 'All';
    if (sorts.indexOf(state.sort) === -1) state.sort = 'popularity';

    catWrap.innerHTML = cats.map(function (c) {
      return '<button type="button" class="chip" data-cat="' + esc(c) + '" aria-pressed="false">' + esc(c) + '</button>';
    }).join('');

    qEl.value = state.q; minEl.value = state.min; maxEl.value = state.max; sortEl.value = state.sort;

    // On wide screens the filter panel is always open; on phones it collapses.
    var mq = window.matchMedia('(min-width: 900px)');
    function syncDetails() { details.open = mq.matches || details.dataset.userOpen === '1'; }
    syncDetails();
    mq.addEventListener('change', syncDetails);
    details.querySelector('summary').addEventListener('click', function () {
      if (!mq.matches) details.dataset.userOpen = details.open ? '0' : '1';
    });

    function syncUrl() {
      var sp = new URLSearchParams();
      if (state.q) sp.set('q', state.q);
      if (state.category !== 'All') sp.set('category', state.category);
      if (state.min !== '') sp.set('min', state.min);
      if (state.max !== '') sp.set('max', state.max);
      if (state.sort !== 'popularity') sp.set('sort', state.sort);
      var qs = sp.toString();
      try { history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '')); } catch (e) { /* ignore */ }
    }

    function render() {
      $$('.chip', catWrap).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.cat === state.category ? 'true' : 'false'); });
      var min = state.min === '' ? NaN : Number(state.min), max = state.max === '' ? NaN : Number(state.max);
      var bad = !isNaN(min) && !isNaN(max) && min > max;
      priceErr.textContent = bad ? 'Minimum price is higher than the maximum price.' : '';
      var list = bad ? [] : NG.sortProducts(NG.filterProducts(P, state), state.sort);
      grid.innerHTML = list.map(productCard).join('');
      grid.hidden = list.length === 0;
      empty.hidden = list.length !== 0;
      count.textContent = list.length === P.length ? 'Showing all ' + list.length + ' products' : 'Showing ' + list.length + ' of ' + P.length + ' products';
      syncUrl();
    }

    catWrap.addEventListener('click', function (e) {
      var b = e.target.closest('.chip'); if (!b) return;
      state.category = b.dataset.cat; render();
    });
    qEl.addEventListener('input', NG.debounce(function () { state.q = qEl.value.trim(); render(); }, 200));
    minEl.addEventListener('input', NG.debounce(function () { state.min = minEl.value.trim(); render(); }, 250));
    maxEl.addEventListener('input', NG.debounce(function () { state.max = maxEl.value.trim(); render(); }, 250));
    sortEl.addEventListener('change', function () { state.sort = sortEl.value; render(); });
    $('#shop-search').addEventListener('submit', function (e) { e.preventDefault(); state.q = qEl.value.trim(); render(); });
    function reset() {
      state = { q: '', category: 'All', min: '', max: '', sort: 'popularity' };
      qEl.value = ''; minEl.value = ''; maxEl.value = ''; sortEl.value = 'popularity'; render();
    }
    $('#f-reset').addEventListener('click', reset);
    $('#empty-reset').addEventListener('click', reset);
    render();
  }

  /* ---------- PRODUCT ---------- */
  function initProduct() {
    var slug = document.body.dataset.slug || new URLSearchParams(location.search).get('slug');
    var p = P.filter(function (x) { return x.slug === slug; })[0];
    var root = $('#product-root');
    if (!p) {
      root.innerHTML = '<div class="empty-state container"><h1 style="font-size:1.8rem">Product not found</h1><p>We could not find that product.</p><a class="btn btn-primary" href="shop.html">Back to Shop</a></div>';
      return;
    }
    if (p.dbOnly) document.title = p.name + ' | Nature Glow';
    var st = NG.stockStatus(p);
    var cap = NG.maxQty(p);
    var thumbs = p.images.length > 1 ? '<div class="thumbs">' + p.images.map(function (src, i) {
      return '<button type="button" class="thumb" data-src="' + src + '" aria-label="Show image ' + (i + 1) + '" aria-current="' + (i === 0) + '"><img src="' + src + '" alt="" width="72" height="72" loading="lazy"></button>';
    }).join('') + '</div>' : '';

    var buy = p.stock > 0
      ? '<div class="buy-row"><div class="qty" role="group" aria-label="Quantity">' +
        '<button type="button" id="pd-dec" aria-label="Decrease quantity">' + icon('minus') + '</button>' +
        '<input type="number" id="pd-qty" value="1" min="1" max="' + cap + '" inputmode="numeric" aria-label="Quantity">' +
        '<button type="button" id="pd-inc" aria-label="Increase quantity">' + icon('plus') + '</button></div>' +
        '<button type="button" class="btn btn-primary" data-add="' + p.id + '" data-qty-from="#pd-qty">' + icon('cart') + ' Add to Cart</button>' +
        '<button type="button" class="btn btn-outline" id="pd-buy">Buy Now</button></div>'
      : '<div class="buy-row"><button type="button" class="btn btn-primary" disabled>Out of Stock</button></div>';

    var own = R.filter(function (r) { return r.productId === p.id; });
    var local = loadLocalReviews().filter(function (r) { return r.productId === p.id; }).map(function (r) { r.local = true; return r; });
    var revs = local.concat(own);
    var related = P.filter(function (x) { return x.id !== p.id && x.category === p.category; })
      .concat(P.filter(function (x) { return x.id !== p.id && x.category !== p.category; })).slice(0, 3);

    root.innerHTML =
      '<div class="container"><nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Home</a> / <a href="shop.html">Shop</a> / ' + esc(p.name) + '</nav>' +
      '<div class="product-layout" style="padding-top:0">' +
      '<div class="gallery"><div class="gallery-main"><img id="pd-main" src="' + p.images[0] + '" alt="' + esc(p.imageAlt) + '" width="800" height="800"></div>' + thumbs + '</div>' +
      '<div class="product-info"><p class="eyebrow">' + esc(p.category) + '</p><h1>' + esc(p.name) + '</h1>' +
      (p.rating > 0 ? '<div class="rating">' + NG.stars(p.rating) + '<span>' + p.rating.toFixed(1) + ' &middot; sample rating</span></div>' : '') +
      '<span class="price">' + NG.formatPKR(p.price) + '</span>' +
      '<p>' + esc(p.shortDesc) + '</p>' +
      '<ul class="meta-list"><li><strong>Availability:</strong> <span class="stock ' + st.key + '">' + st.label + '</span></li>' +
      '<li><strong>Available quantity:</strong> ' + p.stock + ' units' + '</li>' +
      '<li><strong>Payment:</strong> Cash on Delivery</li>' +
      '<li><strong>Delivery:</strong> ' + (CFG.shipping.freeAbove ? 'Free over ' + NG.formatPKR(CFG.shipping.freeAbove) + ', otherwise ' + NG.formatPKR(CFG.shipping.flatRate) : NG.formatPKR(CFG.shipping.flatRate)) + '</li></ul>' +
      buy +
      '<p class="disclaimer">Cosmetic product. Not intended to diagnose, treat, cure or prevent any disease. Results vary from person to person. Please patch test before first use.</p></div></div>' +

      '<div class="detail-block"><h2>Description</h2><p>' + esc(p.description) + '</p></div>' +
      '<div class="detail-block detail-grid"><div><h2>Benefits</h2><ul class="checklist">' +
      p.benefits.map(function (b) { return '<li>' + icon('check') + '<span>' + esc(b) + '</span></li>'; }).join('') + '</ul></div>' +
      '<div><h2>How to use</h2><ol>' + p.usage.map(function (u) { return '<li>' + esc(u) + '</li>'; }).join('') + '</ol></div></div>' +
      '<div class="detail-block"><h2>Ingredients</h2><p>' + p.ingredients.map(esc).join(', ') + '.</p>' +
      '<p class="small muted">Sample ingredient list for demonstration. The final label information must replace this before launch.</p></div>' +

      '<div class="detail-block"><div class="review-meta" style="margin-bottom:14px"><h2 style="margin:0">Customer reviews</h2>' +
      '<a class="btn btn-outline btn-sm" href="reviews.html?product=' + p.id + '#write-review">Write a review</a></div>' +
      (revs.some(function (r) { return !r.db && !r.local; }) ? '<div class="notice info">Reviews marked "Sample review" are demo content until genuine customer feedback is collected.</div>' : '') +
      (revs.length ? '<div class="review-grid">' + revs.map(function (r) { return reviewCard(r, { hideProduct: true }); }).join('') + '</div>' : '<p class="muted">No reviews yet for this product.</p>') + '</div>' +

      '<div class="detail-block"><h2>You may also like</h2><div class="product-grid">' + related.map(productCard).join('') + '</div></div></div>';

    // gallery
    $$('.thumb', root).forEach(function (t) {
      t.addEventListener('click', function () {
        $('#pd-main').src = t.dataset.src;
        $$('.thumb', root).forEach(function (o) { o.setAttribute('aria-current', o === t ? 'true' : 'false'); });
      });
    });
    // quantity
    var q = $('#pd-qty');
    if (q) {
      function clampQ() { var v = Math.floor(Number(q.value)); if (!isFinite(v) || v < 1) v = 1; if (v > cap) v = cap; q.value = v; }
      $('#pd-dec').addEventListener('click', function () { q.value = Number(q.value) - 1; clampQ(); });
      $('#pd-inc').addEventListener('click', function () { q.value = Number(q.value) + 1; clampQ(); });
      q.addEventListener('change', clampQ);
      $('#pd-buy').addEventListener('click', function () {
        clampQ();
        var r = NG.addToCart(p.id, Number(q.value));
        if (r.ok || r.reason === 'max') location.href = 'cart.html#checkout';
        else NG.toast(r.message, 'error');
      });
    }
  }

  /* ---------- CART & CHECKOUT ---------- */
  function initCart() {
    var emptyEl = $('#cart-empty'), filled = $('#cart-filled'), list = $('#cart-list'),
      checkout = $('#checkout'), success = $('#order-success'), form = $('#checkout-form');
    var lastFocus = null;
    var touched = {};

    function setText(id, v) { var el = $(id); if (el) el.textContent = v; }

    function renderTotals(t) {
      ['', 'co-'].forEach(function (prefix) {
        setText('#' + prefix + 'subtotal', NG.formatPKR(t.subtotal));
        setText('#' + prefix + 'shipping', t.shipping === 0 ? 'FREE' : NG.formatPKR(t.shipping));
        setText('#' + prefix + 'total', NG.formatPKR(t.total));
      });
      var msg = $('#free-ship-msg');
      if (t.freeShippingRemaining > 0) msg.textContent = 'Add ' + NG.formatPKR(t.freeShippingRemaining) + ' more to get free delivery.';
      else msg.textContent = 'You qualify for free delivery.';
    }

    var rendering = false;
    function render() {
      if (rendering) return;
      // commit a half-typed quantity first: its change handler may itself re-render
      var ae = document.activeElement;
      if (ae && ae.tagName === 'INPUT' && list.contains(ae)) { try { ae.blur(); } catch (err) { /* ignore */ } }
      rendering = true;
      try { doRender(); } finally { rendering = false; }
    }

    function doRender() {
      var lines = NG.detailedCart();
      if (!lines.length) {
        emptyEl.hidden = false; filled.hidden = true; checkout.hidden = true;
        return;
      }
      emptyEl.hidden = true; filled.hidden = false;
      list.innerHTML = lines.map(function (l) {
        var p = l.product, cap = NG.maxQty(p);
        return '<li class="cart-item" data-id="' + p.id + '">' +
          '<a class="cart-thumb" href="' + NG.productUrl(p) + '"><img src="' + p.images[0] + '" alt="' + esc(p.imageAlt) + '" width="96" height="96" loading="lazy"></a>' +
          '<div class="cart-info"><a class="cart-name" href="' + NG.productUrl(p) + '">' + esc(p.name) + '</a>' +
          '<p class="muted">' + NG.formatPKR(p.price) + ' each</p>' +
          '<div class="qty" role="group" aria-label="Quantity for ' + esc(p.name) + '">' +
          '<button type="button" data-qty-dec aria-label="Decrease quantity of ' + esc(p.name) + '"' + (l.qty <= 1 ? ' disabled' : '') + '>' + icon('minus') + '</button>' +
          '<input type="number" min="1" max="' + cap + '" value="' + l.qty + '" inputmode="numeric" aria-label="Quantity of ' + esc(p.name) + '">' +
          '<button type="button" data-qty-inc aria-label="Increase quantity of ' + esc(p.name) + '"' + (l.qty >= cap ? ' disabled' : '') + '>' + icon('plus') + '</button></div></div>' +
          '<div class="cart-line"><strong>' + NG.formatPKR(l.lineTotal) + '</strong>' +
          '<button type="button" class="link-btn" data-remove aria-label="Remove ' + esc(p.name) + ' from cart">' + icon('trash') + ' Remove</button></div></li>';
      }).join('');
      $('#mini-items').innerHTML = lines.map(function (l) {
        return '<li><span>' + esc(l.product.name) + ' &times; ' + l.qty + '</span><span>' + NG.formatPKR(l.lineTotal) + '</span></li>';
      }).join('');
      renderTotals(NG.calcTotals(lines));
      if (lastFocus) {
        var el = $('[data-id="' + lastFocus.id + '"] ' + lastFocus.sel);
        if (el && !el.disabled) el.focus();
        lastFocus = null;
      }
    }

    list.addEventListener('click', function (e) {
      var row = e.target.closest('.cart-item'); if (!row) return;
      var id = row.dataset.id;
      var input = $('input', row);
      if (e.target.closest('[data-qty-inc]')) { lastFocus = { id: id, sel: '[data-qty-inc]' }; var r = NG.setQty(id, Number(input.value) + 1); if (r.clamped) NG.toast('Maximum available quantity reached.', 'info'); }
      else if (e.target.closest('[data-qty-dec]')) { lastFocus = { id: id, sel: '[data-qty-dec]' }; NG.setQty(id, Number(input.value) - 1); }
      else if (e.target.closest('[data-remove]')) {
        var p = NG.findProduct(id); NG.removeFromCart(id); NG.toast((p ? p.name : 'Item') + ' removed from your cart.', 'info');
      }
    });
    list.addEventListener('change', function (e) {
      if (e.target.tagName !== 'INPUT') return;
      var row = e.target.closest('.cart-item'); var id = row.dataset.id;
      var raw = String(e.target.value).trim();
      var v = Math.floor(Number(raw));
      // Empty or invalid input must never delete the item: restore the stored quantity.
      if (raw === '' || !isFinite(v)) { render(); return; }
      if (v < 1) v = 1; // use the Remove button to delete an item
      var r = NG.setQty(id, v);
      if (r.clamped) NG.toast('Maximum available quantity is ' + NG.maxQty(NG.findProduct(id)) + '.', 'info');
      render();
    });
    window.addEventListener('ng:cart', render);

    function showCheckout(focus) {
      if (!NG.cartCount()) { NG.toast('Your cart is empty.', 'error'); return; }
      checkout.hidden = false;
      checkout.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (focus) setTimeout(function () { var f = $('#c-name'); if (f) f.focus({ preventScroll: true }); }, 350);
    }
    $('#btn-checkout').addEventListener('click', function () { showCheckout(true); });

    /* --- checkout form --- */
    var FIELDS = ['name', 'phone', 'email', 'address', 'city', 'notes'];
    function readForm() {
      var d = {};
      FIELDS.forEach(function (f) { d[f] = form.elements[f].value; });
      return d;
    }
    function showErrors(errors, only) {
      FIELDS.forEach(function (f) {
        if (only && only !== f) return;
        NG.setFieldError(form, f, errors[f] || '');
      });
    }
    FIELDS.forEach(function (f) {
      var el = form.elements[f];
      el.addEventListener('blur', function (ev) {
        // Do not validate when the user is tapping Place Order: a new error message would shift the button and swallow the tap.
        if (ev.relatedTarget && ev.relatedTarget.id === 'btn-place') return;
        touched[f] = true; showErrors(NG.validateCheckout(readForm()).errors, f);
      });
      el.addEventListener('input', function () { if (touched[f]) showErrors(NG.validateCheckout(readForm()).errors, f); });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var data = readForm();
      var res = NG.validateCheckout(data);
      FIELDS.forEach(function (f) { touched[f] = true; });
      showErrors(res.errors);
      if (!res.valid) {
        var first = FIELDS.filter(function (f) { return res.errors[f]; })[0];
        form.elements[first].focus();
        NG.toast('Please correct the highlighted fields.', 'error');
        return;
      }
      var lines = NG.detailedCart();
      if (!lines.length) { NG.toast('Your cart is empty.', 'error'); return; }
      var btn = $('#btn-place');
      NG.setLoading(btn, true);
      var items = lines.map(function (l) { return { id: l.product.id, qty: l.qty }; });
      var api = window.NG_API;
      var pending = api ? api.placeOrder(data, items) : Promise.resolve({ mode: 'local' });
      pending.then(function (res) {
        if (res.mode === 'rejected') {
          // the server refused (for example not enough stock): keep the cart, refresh stock, tell the customer
          NG.toast(res.message || 'Your order could not be placed.', 'error');
          return api.refresh().then(function () { render(); });
        }
        var totals = NG.calcTotals(lines), ref;
        var saved = res.mode === 'db';
        if (saved) { ref = res.ref; totals = res.totals; } else { ref = NG.orderRef(); }
        var message = NG.buildOrderMessage(data, lines, totals, ref);
        var url = NG.whatsappUrl(message);
        var win = window.open(url, '_blank');
        if (win) { try { win.opener = null; } catch (err) { /* ignore */ } }
        NG.clearCart();
        showSuccess({ ref: ref, message: message, url: url, blocked: !win, noNumber: !NG.hasWhatsAppNumber(), totals: totals, saved: saved, unsaved: res.mode === 'fallback' });
      }).catch(function () {
        NG.toast('Something went wrong while preparing your order. Please try again.', 'error');
      }).then(function () { NG.setLoading(btn, false); });
    });

    function showSuccess(o) {
      filled.hidden = true; checkout.hidden = true; emptyEl.hidden = true; success.hidden = false;
      success.innerHTML = '<div class="success-box"><div class="cat-icon">' + icon('check') + '</div>' +
        '<h2>Your order is ready to send</h2>' +
        '<p>Order reference: <strong>' + esc(o.ref) + '</strong><br>Total to pay on delivery: <strong>' + NG.formatPKR(o.totals.total) + '</strong></p>' +
        (o.saved ? '<p class="small" style="color:var(--ok)"><strong>Your order has been recorded in our system.</strong></p>' : '') +
        (o.unsaved ? '<div class="notice">We could not save your order on our server just now (connection problem). Your WhatsApp message below contains everything, so please send it to complete your order.</div>' : '') +
        '<p class="muted">Your order has been prepared as a WhatsApp message. <strong>Please press Send in WhatsApp</strong> to confirm it with us. We will contact you to confirm delivery.</p>' +
        (o.noNumber ? '<div class="notice">The business WhatsApp number has not been configured yet (js/config.js), so WhatsApp opened without a recipient. Choose our contact in WhatsApp before sending.</div>' : '') +
        (o.blocked ? '<div class="notice">Your browser blocked the WhatsApp window. Use the button below to open it.</div>' : '') +
        '<pre id="order-text"></pre>' +
        '<div class="success-actions"><a class="btn btn-whatsapp" id="wa-open" href="' + esc(o.url) + '" target="_blank" rel="noopener">' + icon('whatsapp') + ' Open WhatsApp</a>' +
        '<button type="button" class="btn btn-outline" id="copy-order">' + icon('copy') + ' Copy order message</button>' +
        '<a class="btn btn-outline" href="shop.html">Continue Shopping</a></div></div>';
      $('#order-text').textContent = o.message;
      $('#copy-order').addEventListener('click', function () {
        var done = function () { NG.toast('Order message copied.', 'success'); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(o.message).then(done, function () { NG.toast('Could not copy. Please select the text and copy it manually.', 'error'); });
        else { var r = document.createRange(); r.selectNodeContents($('#order-text')); var s = getSelection(); s.removeAllRanges(); s.addRange(r); NG.toast('Text selected. Press copy.', 'info'); }
      });
      success.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    render();
    if (location.hash === '#checkout' && NG.cartCount()) { checkout.hidden = false; }
  }

  /* ---------- CONTACT ---------- */
  function initContact() {
    var form = $('#contact-form');
    var FIELDS = ['name', 'email', 'phone', 'subject', 'message'];
    function read() { var d = {}; FIELDS.forEach(function (f) { d[f] = form.elements[f].value; }); return d; }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (form.elements.website && form.elements.website.value) return; // honeypot
      var d = read(), res = NG.validateContact(d);
      FIELDS.forEach(function (f) { NG.setFieldError(form, f, res.errors[f] || ''); });
      if (!res.valid) {
        form.elements[FIELDS.filter(function (f) { return res.errors[f]; })[0]].focus();
        NG.toast('Please correct the highlighted fields.', 'error');
        return;
      }
      var btn = $('#contact-submit');
      if (window.NG_API && window.NG_API.online) {
        NG.setLoading(btn, true);
        window.NG_API.sendContact(d).then(function (r) {
          NG.setLoading(btn, false);
          if (r.ok) { NG.toast('Thank you! Your message has been sent. We will reply soon.', 'success'); form.reset(); }
          else NG.toast('Sorry, your message could not be sent. Please try again or contact us on WhatsApp.', 'error');
        });
      } else if (CFG.formEndpoint) {
        NG.setLoading(btn, true);
        NG.submitJSON({ type: 'contact', name: d.name.trim(), email: d.email.trim(), phone: d.phone.trim(), subject: d.subject.trim(), message: d.message.trim() })
          .then(function (ok) {
            NG.setLoading(btn, false);
            if (ok) { NG.toast('Thank you! Your message has been sent.', 'success'); form.reset(); }
            else NG.toast('Sorry, your message could not be sent. Please try again or contact us on WhatsApp.', 'error');
          });
      } else {
        var url = NG.whatsappUrl(NG.buildContactMessage(d));
        var w = window.open(url, '_blank');
        if (w) { try { w.opener = null; } catch (err) { /* ignore */ } }
        NG.toast(w ? 'Opening WhatsApp with your message. Press Send there to contact us.' : 'Your browser blocked the WhatsApp window. Please allow pop-ups and try again.', w ? 'success' : 'error');
        if (w) form.reset();
      }
    });
  }

  /* ---------- REVIEWS ---------- */
  function initReviews() {
    var list = $('#reviews-list'), filter = $('#review-filter'), form = $('#review-form'), count = $('#review-count');
    filter.innerHTML = '<option value="">All products</option>' + P.map(function (p) { return '<option value="' + p.id + '">' + esc(p.name) + '</option>'; }).join('');
    form.elements.productId.innerHTML = '<option value="">Choose a product</option>' + P.map(function (p) { return '<option value="' + p.id + '">' + esc(p.name) + '</option>'; }).join('');

    var pre = new URLSearchParams(location.search).get('product');
    if (pre && NG.findProduct(pre)) { filter.value = pre; form.elements.productId.value = pre; }

    function render() {
      var pid = filter.value;
      var all = loadLocalReviews().map(function (r) { r.local = true; return r; }).concat(R);
      var shown = all.filter(function (r) { return !pid || r.productId === pid; });
      list.innerHTML = shown.length ? shown.map(function (r) { return reviewCard(r); }).join('') : '<div class="empty-state"><h3>No reviews yet</h3><p>Be the first to share your experience with this product.</p></div>';
      count.textContent = shown.length + (shown.length === 1 ? ' review' : ' reviews');
    }
    filter.addEventListener('change', render);
    var notice = $('#reviews-notice');
    if (notice && window.NG_API && window.NG_API.online) {
      if (R.some(function (r) { return !r.db; })) notice.innerHTML = 'Reviews marked <strong>Sample review</strong> are demo content. New reviews you submit appear after our team approves them.';
      else notice.hidden = true;
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var d = { name: form.elements.name.value, productId: form.elements.productId.value, text: form.elements.text.value, title: form.elements.title.value };
      var checked = form.querySelector('input[name="rating"]:checked');
      d.rating = checked ? Number(checked.value) : 0;
      var res = NG.validateReview(d);
      ['name', 'productId', 'rating', 'text'].forEach(function (f) { NG.setFieldError(form, f, res.errors[f] || ''); });
      if (!res.valid) { NG.toast('Please correct the highlighted fields.', 'error'); return; }
      var online = window.NG_API && window.NG_API.online;
      if (online) {
        var sbtn = form.querySelector('button[type=submit]');
        NG.setLoading(sbtn, true);
        window.NG_API.submitReview(d).then(function (r) {
          NG.setLoading(sbtn, false);
          if (r.ok) { NG.toast('Thank you! Your review will appear after our team approves it.', 'success'); form.reset(); }
          else NG.toast('Sorry, your review could not be submitted. Please try again later.', 'error');
        });
        return;
      }
      saveLocalReview({ id: 'l' + Date.now(), productId: d.productId, name: d.name.trim(), rating: d.rating, title: d.title.trim() || 'My review', text: d.text.trim() });
      NG.toast('Thank you! Your review is shown on this device only until our review system is connected.', 'success');
      form.reset();
      filter.value = d.productId;
      render();
    });
    render();
  }

  var init = { home: initHome, shop: initShop, product: initProduct, cart: initCart, contact: initContact, reviews: initReviews };
  var page = document.body.dataset.page;
  function start() {
    if (init[page]) init[page]();
    // cart items for admin-created products can only be counted after the catalog sync
    if (window.NG_API && window.NG_API.online) window.dispatchEvent(new CustomEvent('ng:cart'));
  }
  (window.NG_API ? window.NG_API.ready() : Promise.resolve()).then(start, start);
})();
