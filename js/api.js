/* ==========================================================================
   Nature Glow - Supabase data layer for the public website.

   * Does NOTHING unless supabaseUrl + supabaseAnonKey are set in config.js.
   * If Supabase is configured but unreachable (offline, blocked, wrong keys),
     the site silently stays in "static mode": products.js is used and orders
     go to WhatsApp only. Customers can still shop.
   * Only the public "anon" key is ever used here. It is safe to publish
     because Row Level Security in supabase/schema.sql limits what it can do.
   * Prices are NEVER trusted from the browser: place_order() on the server
     reads prices and stock from the database.
   ========================================================================== */
(function (root) {
  'use strict';
  var CFG = root.NG_CONFIG || {};
  var NG = root.NG;
  var SDK_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js';
  var cancelled = false;

  var API = { client: null, online: false };

  function configured() { return !!(CFG.supabaseUrl && CFG.supabaseAnonKey); }
  API.enabled = configured;

  function loadSdk() {
    return new Promise(function (resolve) {
      if (root.supabase && root.supabase.createClient) return resolve(true);
      var s = document.createElement('script');
      s.src = CFG.supabaseSdkUrl || SDK_URL;
      s.async = true;
      s.onload = function () { resolve(!!(root.supabase && root.supabase.createClient)); };
      s.onerror = function () { resolve(false); };
      document.head.appendChild(s);
    });
  }

  /* ---------- apply database content to the in-memory catalog ---------- */
  function applyProducts(rows) {
    var P = root.NG_PRODUCTS;
    if (!rows.length) return;                      // database not seeded yet: keep products.js
    var byId = {};
    rows.forEach(function (r) { byId[r.id] = r; });

    for (var i = P.length - 1; i >= 0; i--) {
      var p = P[i], r = byId[p.id];
      if (!r) { P.splice(i, 1); continue; }        // inactive or deleted by the admin
      p.name = r.name; p.category = r.category; p.price = r.price; p.stock = r.stock;
      if (r.short_desc) p.shortDesc = r.short_desc;
      if (r.description) p.description = r.description;
      if (r.benefits && r.benefits.length) p.benefits = r.benefits;
      if (r.ingredients && r.ingredients.length) p.ingredients = r.ingredients;
      if (r.usage_steps && r.usage_steps.length) p.usage = r.usage_steps;
      if (r.image_url && p.images[0] !== r.image_url) p.images = [r.image_url];
      p.imageAlt = p.imageAlt || p.name;
      delete byId[p.id];
    }
    // products created in the admin dashboard
    Object.keys(byId).forEach(function (id) {
      var r = byId[id];
      P.push({
        id: r.id, slug: r.id, name: r.name, category: r.category, price: r.price, stock: r.stock,
        shortDesc: r.short_desc || '', description: r.description || '',
        benefits: r.benefits || [], ingredients: r.ingredients || [], usage: r.usage_steps || [],
        images: [r.image_url || 'images/placeholder.svg'], imageAlt: r.name,
        rating: 0, popularity: 0, bestSeller: false, isNew: true, tags: [], dbOnly: true
      });
    });
  }

  function applySettings(s) {
    CFG.shipping = CFG.shipping || {};
    CFG.shipping.flatRate = s.shipping_flat;
    CFG.shipping.freeAbove = s.free_above;
    CFG.maxPerItem = s.max_per_item;
  }

  function applyReviews(rows) {
    var R = root.NG_REVIEWS;
    if (CFG.showSampleReviews === false) R.length = 0;
    var mapped = rows.map(function (r) {
      return { id: r.id, productId: r.product_id, name: r.name, rating: r.rating, title: r.title || '', text: r.body, db: true };
    }).filter(function (r) { return NG.findProduct(r.productId); });
    R.unshift.apply(R, mapped);
  }

  function updateDynamicText() {
    if (typeof document === 'undefined') return;
    var fmt = NG.formatPKR, sh = CFG.shipping || {};
    [].forEach.call(document.querySelectorAll('[data-free-above]'), function (e) { e.textContent = fmt(sh.freeAbove); });
    [].forEach.call(document.querySelectorAll('[data-flat-rate]'), function (e) { e.textContent = fmt(sh.flatRate); });
  }

  function syncCatalog() {
    var cl = API.client;
    return Promise.all([
      cl.from('products').select('*').order('created_at', { ascending: true }),
      cl.from('settings').select('*').eq('id', 1).maybeSingle(),
      cl.from('reviews').select('id,product_id,name,rating,title,body,created_at')
        .eq('status', 'approved').order('created_at', { ascending: false }).limit(100)
    ]).then(function (res) {
      if (res[0].error) throw res[0].error;
      if (cancelled) return;
      applyProducts(res[0].data || []);
      if (res[1] && res[1].data) applySettings(res[1].data);
      if (res[2] && !res[2].error) applyReviews(res[2].data || []);
      updateDynamicText();
    });
  }

  API.refresh = function () {
    return API.online ? syncCatalog().catch(function () { /* keep what we have */ }) : Promise.resolve();
  };

  function init() {
    if (!configured()) return Promise.resolve(null);
    return loadSdk().then(function (ok) {
      if (!ok || cancelled) return null;
      API.client = root.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
      });
      return syncCatalog().then(function () {
        if (cancelled) return null;
        API.online = true;
        return API.client;
      });
    }).catch(function () { return null; });
  }

  // never block the page for long if Supabase is slow or unreachable
  var readyPromise = configured()
    ? Promise.race([init(), new Promise(function (r) { setTimeout(function () { cancelled = true; r(null); }, CFG.supabaseTimeoutMs || 5000); })])
    : Promise.resolve(null);
  API.ready = function () { return readyPromise; };

  /* ---------- writes ---------- */
  function failed(err) { return { ok: false, message: (err && err.message) || 'Request failed' }; }

  // returns {mode:'local'} (no database), {mode:'db', ref, totals}, {mode:'rejected', message}, {mode:'fallback'}
  API.placeOrder = function (c, items) {
    if (!API.online) return Promise.resolve({ mode: 'local' });
    return API.client.rpc('place_order', {
      p_name: c.name, p_phone: c.phone, p_email: c.email || null,
      p_address: c.address, p_city: c.city, p_notes: c.notes || null, p_items: items
    }).then(function (res) {
      if (res.error) {
        // P0001 = a business rule said no (stock, validation). Anything else = technical problem.
        if (res.error.code === 'P0001') return { mode: 'rejected', message: res.error.message };
        return { mode: 'fallback', message: res.error.message };
      }
      var d = res.data || {};
      return { mode: 'db', ref: d.ref, totals: { subtotal: d.subtotal, shipping: d.shipping, total: d.total } };
    }, function () { return { mode: 'fallback' }; });
  };

  API.submitReview = function (d) {
    return API.client.from('reviews').insert({
      product_id: d.productId, name: d.name.trim(), rating: d.rating,
      title: d.title ? d.title.trim() : null, body: d.text.trim()
    }).then(function (res) { return res.error ? failed(res.error) : { ok: true }; }, failed);
  };

  API.subscribe = function (email) {
    return API.client.from('newsletter_subscribers').insert({ email: email.trim() })
      .then(function (res) {
        if (res.error && res.error.code === '23505') return { ok: true, duplicate: true };
        return res.error ? failed(res.error) : { ok: true };
      }, failed);
  };

  API.sendContact = function (d) {
    return API.client.from('contact_messages').insert({
      name: d.name.trim(), email: d.email.trim(), phone: d.phone ? d.phone.trim() : null,
      subject: d.subject.trim(), message: d.message.trim()
    }).then(function (res) { return res.error ? failed(res.error) : { ok: true }; }, failed);
  };

  root.NG_API = API;
})(typeof window !== 'undefined' ? window : globalThis);
