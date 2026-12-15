/* ==========================================================================
   Nature Glow - core business logic (no DOM code).
   Works in the browser and in Node (so it can be unit tested).
   Cart storage holds ONLY product ids and quantities. Customer details are
   never written to browser storage.
   ========================================================================== */
(function (root) {
  'use strict';

  var CFG = root.NG_CONFIG || {};
  var PRODUCTS = root.NG_PRODUCTS || [];
  var CART_KEY = 'ng_cart_v1';

  /* ---------- formatting & helpers ---------- */
  function formatPKR(n) {
    return 'PKR ' + Number(n || 0).toLocaleString('en-US');
  }

  function escapeHTML(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function debounce(fn, wait) {
    var t;
    return function () {
      var args = arguments, ctx = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, args); }, wait);
    };
  }

  function findProduct(id) {
    for (var i = 0; i < PRODUCTS.length; i++) if (PRODUCTS[i].id === id) return PRODUCTS[i];
    return null;
  }

  function productUrl(p) { return p.dbOnly ? 'product.html?slug=' + encodeURIComponent(p.id) : 'product-' + p.slug + '.html'; }

  function maxQty(p) {
    return Math.max(0, Math.min(p.stock, CFG.maxPerItem || 10));
  }

  function stockStatus(p) {
    if (p.stock <= 0) return { key: 'out', label: 'Out of stock' };
    if (p.stock <= 10) return { key: 'low', label: 'Only ' + p.stock + ' left' };
    return { key: 'in', label: 'In stock' };
  }

  /* ---------- cart ---------- */
  function emit() {
    if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('ng:cart'));
    }
  }

  function loadCart() {
    try {
      var arr = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
      if (!Array.isArray(arr)) return [];
      var out = [];
      arr.forEach(function (l) {
        if (!l || typeof l.id !== 'string' || !Number.isInteger(l.qty) || l.qty < 1) return;
        var p = findProduct(l.id);
        if (!p || maxQty(p) < 1) return;
        out.push({ id: l.id, qty: Math.min(l.qty, maxQty(p)) });
      });
      return out;
    } catch (e) {
      return [];
    }
  }

  function saveCart(cart) {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) { /* storage unavailable */ }
    emit();
  }

  function addToCart(id, qty) {
    var p = findProduct(id);
    if (!p) return { ok: false, reason: 'not-found', message: 'Product not found.' };
    if (p.stock <= 0) return { ok: false, reason: 'out-of-stock', message: p.name + ' is currently out of stock.' };
    qty = Math.floor(Number(qty) || 1);
    if (qty < 1) qty = 1;
    var cart = loadCart();
    var line = null;
    for (var i = 0; i < cart.length; i++) if (cart[i].id === id) line = cart[i];
    var cap = maxQty(p);
    var current = line ? line.qty : 0;
    if (current >= cap) {
      return { ok: false, reason: 'max', message: 'You already have the maximum quantity (' + cap + ') of ' + p.name + ' in your cart.' };
    }
    var next = Math.min(cap, current + qty);
    if (line) line.qty = next; else cart.push({ id: id, qty: next });
    saveCart(cart);
    return { ok: true, qty: next, clamped: current + qty > cap, message: p.name + ' added to your cart.' };
  }

  function setQty(id, qty) {
    var p = findProduct(id);
    if (!p) return { ok: false, reason: 'not-found' };
    qty = Math.floor(Number(qty));
    if (!isFinite(qty)) return { ok: false, reason: 'invalid' };
    if (qty <= 0) return removeFromCart(id);
    var cap = maxQty(p);
    var clamped = qty > cap;
    qty = Math.min(qty, cap);
    var cart = loadCart();
    var found = false;
    cart.forEach(function (l) { if (l.id === id) { l.qty = qty; found = true; } });
    if (!found) return { ok: false, reason: 'not-in-cart' };
    saveCart(cart);
    return { ok: true, qty: qty, clamped: clamped };
  }

  function removeFromCart(id) {
    var cart = loadCart().filter(function (l) { return l.id !== id; });
    saveCart(cart);
    return { ok: true, removed: true };
  }

  function clearCart() { saveCart([]); }

  function cartCount() {
    return loadCart().reduce(function (n, l) { return n + l.qty; }, 0);
  }

  function detailedCart() {
    return loadCart().map(function (l) {
      var p = findProduct(l.id);
      return { product: p, qty: l.qty, lineTotal: p.price * l.qty };
    });
  }

  function calcTotals(lines) {
    var flat = (CFG.shipping && CFG.shipping.flatRate) || 0;
    var freeAbove = (CFG.shipping && CFG.shipping.freeAbove) || Infinity;
    var subtotal = lines.reduce(function (s, l) { return s + l.lineTotal; }, 0);
    // Free delivery if EVERY item in the cart is marked freeDelivery (e.g. MRU Herbal Shampoo)
    var allFree = lines.length > 0 && lines.every(function (l) { return l.product && l.product.freeDelivery === true; });
    var shipping = subtotal === 0 ? 0 : ((subtotal >= freeAbove || allFree) ? 0 : flat);
    var remaining = (subtotal > 0 && subtotal < freeAbove && !allFree) ? freeAbove - subtotal : 0;
    return { subtotal: subtotal, shipping: shipping, total: subtotal + shipping, freeShippingRemaining: remaining };
  }

  /* ---------- search / filter / sort ---------- */
  function filterProducts(list, f) {
    f = f || {};
    var q = String(f.q || '').trim().toLowerCase();
    var cat = f.category && f.category !== 'All' ? f.category : '';
    var min = f.min !== '' && f.min != null ? Number(f.min) : NaN;
    var max = f.max !== '' && f.max != null ? Number(f.max) : NaN;
    return list.filter(function (p) {
      if (cat && p.category !== cat) return false;
      if (!isNaN(min) && p.price < min) return false;
      if (!isNaN(max) && p.price > max) return false;
      if (q) {
        var hay = (p.name + ' ' + p.category + ' ' + p.shortDesc + ' ' + (p.tags || []).join(' ')).toLowerCase();
        var terms = q.split(/\s+/);
        for (var i = 0; i < terms.length; i++) if (hay.indexOf(terms[i]) === -1) return false;
      }
      return true;
    });
  }

  function sortProducts(list, key) {
    var arr = list.slice();
    var by = {
      'popularity': function (a, b) { return b.popularity - a.popularity; },
      'price-asc': function (a, b) { return a.price - b.price; },
      'price-desc': function (a, b) { return b.price - a.price; },
      'rating': function (a, b) { return b.rating - a.rating; },
      'newest': function (a, b) { return (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0); }
    };
    var cmp = by[key] || by.popularity;
    arr.sort(function (a, b) { return cmp(a, b) || a.name.localeCompare(b.name); });
    return arr;
  }

  /* ---------- validation ---------- */
  function normalizePhone(raw) {
    var p = String(raw || '').replace(/[\s\-()]/g, '');
    if (p.charAt(0) === '+') p = p.slice(1);
    if (p.indexOf('0092') === 0) p = p.slice(4);
    else if (p.indexOf('92') === 0) p = p.slice(2);
    else if (p.charAt(0) === '0') p = p.slice(1);
    return p;
  }

  function isValidPkMobile(raw) {
    var cleaned = String(raw || '').replace(/[\s\-()]/g, '');
    if (!/^\+?\d+$/.test(cleaned)) return false;
    return /^3\d{9}$/.test(normalizePhone(raw));
  }

  function formatPkPhone(raw) {
    var n = normalizePhone(raw);
    return '+92 ' + n.slice(0, 3) + ' ' + n.slice(3);
  }

  function isValidEmail(v) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '').trim());
  }

  function validateCheckout(d) {
    var e = {};
    var name = String(d.name || '').trim();
    var phone = String(d.phone || '').trim();
    var email = String(d.email || '').trim();
    var address = String(d.address || '').trim();
    var city = String(d.city || '').trim();
    var notes = String(d.notes || '').trim();

    if (!name) e.name = 'Please enter your full name.';
    else if (!/^[\p{L}][\p{L} .'\-]{2,79}$/u.test(name)) e.name = 'Please enter a valid full name (letters only, at least 3 characters).';

    if (!phone) e.phone = 'Please enter your mobile number.';
    else if (!isValidPkMobile(phone)) e.phone = 'Enter a valid Pakistani mobile number, e.g. 0300 1234567.';

    if (email && !isValidEmail(email)) e.email = 'Please enter a valid email address or leave this field empty.';

    if (!address) e.address = 'Please enter your complete delivery address.';
    else if (address.length < 10) e.address = 'Please enter a more complete address (house, street, area).';
    else if (address.length > 250) e.address = 'Address is too long (maximum 250 characters).';

    if (!city) e.city = 'Please enter your city.';
    else if (!/^[\p{L}][\p{L} .'\-]{1,49}$/u.test(city)) e.city = 'Please enter a valid city name.';

    if (notes.length > 300) e.notes = 'Order notes are too long (maximum 300 characters).';

    return { valid: Object.keys(e).length === 0, errors: e };
  }

  function validateContact(d) {
    var e = {};
    var name = String(d.name || '').trim();
    var email = String(d.email || '').trim();
    var phone = String(d.phone || '').trim();
    var subject = String(d.subject || '').trim();
    var message = String(d.message || '').trim();
    if (name.length < 3) e.name = 'Please enter your full name.';
    if (!email) e.email = 'Please enter your email address.';
    else if (!isValidEmail(email)) e.email = 'Please enter a valid email address.';
    if (phone && !isValidPkMobile(phone)) e.phone = 'Enter a valid Pakistani mobile number or leave this empty.';
    if (subject.length < 3) e.subject = 'Please enter a subject.';
    if (message.length < 10) e.message = 'Please write a message of at least 10 characters.';
    else if (message.length > 1500) e.message = 'Message is too long (maximum 1500 characters).';
    return { valid: Object.keys(e).length === 0, errors: e };
  }

  function validateReview(d) {
    var e = {};
    var name = String(d.name || '').trim();
    var text = String(d.text || '').trim();
    var rating = Number(d.rating);
    if (name.length < 2) e.name = 'Please enter your name.';
    if (!d.productId || !findProduct(d.productId)) e.productId = 'Please choose a product.';
    if (!(rating >= 1 && rating <= 5)) e.rating = 'Please select a star rating.';
    if (text.length < 10) e.text = 'Please write at least 10 characters.';
    else if (text.length > 600) e.text = 'Review is too long (maximum 600 characters).';
    return { valid: Object.keys(e).length === 0, errors: e };
  }

  /* ---------- WhatsApp ---------- */
  function whatsappNumber() {
    var n = String(CFG.whatsappNumber || '').replace(/\D/g, '');
    return (n.length >= 10 && n.length <= 15) ? n : '';
  }

  function hasWhatsAppNumber() { return whatsappNumber() !== ''; }

  function whatsappUrl(message, numberOverride) {
    var n = numberOverride !== undefined ? String(numberOverride).replace(/\D/g, '') : whatsappNumber();
    return 'https://wa.me/' + n + '?text=' + encodeURIComponent(message);
  }

  function orderRef() {
    var rnd = Math.floor(Math.random() * 1296).toString(36).toUpperCase();
    return 'NG-' + Date.now().toString(36).toUpperCase().slice(-6) + rnd.padStart(2, '0');
  }

  function buildOrderMessage(c, lines, totals, ref) {
    var out = [];
    out.push('*New Order - ' + (CFG.brandName || 'Nature Glow') + '*');
    if (ref) out.push('Order ref: ' + ref);
    out.push('');
    out.push('*Customer details*');
    out.push('Name: ' + String(c.name).trim());
    out.push('Phone: ' + formatPkPhone(c.phone));
    if (String(c.email || '').trim()) out.push('Email: ' + String(c.email).trim());
    out.push('Address: ' + String(c.address).trim() + ', ' + String(c.city).trim());
    if (String(c.notes || '').trim()) out.push('Notes: ' + String(c.notes).trim());
    out.push('');
    out.push('*Items*');
    lines.forEach(function (l, i) {
      out.push((i + 1) + '. ' + l.product.name + ' x ' + l.qty + ' (' + formatPKR(l.product.price) + ' each) = ' + formatPKR(l.lineTotal));
    });
    out.push('');
    out.push('Subtotal: ' + formatPKR(totals.subtotal));
    out.push('Delivery: ' + (totals.shipping === 0 ? 'FREE' : formatPKR(totals.shipping)));
    out.push('*Grand Total: ' + formatPKR(totals.total) + '*');
    out.push('');
    out.push('Payment method: Cash on Delivery');
    return out.join('\n');
  }

  function buildContactMessage(d) {
    var out = ['*Website enquiry - ' + (CFG.brandName || 'Nature Glow') + '*', ''];
    out.push('Name: ' + d.name.trim());
    out.push('Email: ' + d.email.trim());
    if (String(d.phone || '').trim()) out.push('Phone: ' + formatPkPhone(d.phone));
    out.push('Subject: ' + d.subject.trim());
    out.push('');
    out.push(d.message.trim());
    return out.join('\n');
  }

  var NG = {
    CART_KEY: CART_KEY,
    formatPKR: formatPKR, escapeHTML: escapeHTML, debounce: debounce,
    findProduct: findProduct, productUrl: productUrl, maxQty: maxQty, stockStatus: stockStatus,
    loadCart: loadCart, addToCart: addToCart, setQty: setQty, removeFromCart: removeFromCart,
    clearCart: clearCart, cartCount: cartCount, detailedCart: detailedCart, calcTotals: calcTotals,
    filterProducts: filterProducts, sortProducts: sortProducts,
    normalizePhone: normalizePhone, isValidPkMobile: isValidPkMobile, formatPkPhone: formatPkPhone,
    isValidEmail: isValidEmail, validateCheckout: validateCheckout, validateContact: validateContact,
    validateReview: validateReview,
    whatsappNumber: whatsappNumber, hasWhatsAppNumber: hasWhatsAppNumber, whatsappUrl: whatsappUrl,
    orderRef: orderRef, buildOrderMessage: buildOrderMessage, buildContactMessage: buildContactMessage
  };

  root.NG = Object.assign(root.NG || {}, NG);
  if (typeof module !== 'undefined' && module.exports) module.exports = root.NG;
})(typeof window !== 'undefined' ? window : globalThis);
