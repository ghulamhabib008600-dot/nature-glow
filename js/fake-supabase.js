/* TEST DOUBLE for @supabase/supabase-js. Used only by tests/e2e_backend.py.
   It keeps an in-memory database in localStorage and mirrors the rules of
   supabase/schema.sql (which are verified separately on real PostgreSQL by
   tests/sql/run.sh). It lets the website + admin dashboard code be tested
   in a browser without a Supabase account. Test switches (localStorage):
     fake_fail = 'network' | 'server'   -> every request fails (no code / PGRST202)
     fake_hang = '1'                    -> every request never answers          */
(function () {
  'use strict';
  var DBK = 'fake_db_v1', SESK = 'fake_session_v1';
  var USERS = { 'admin@example.com': { pass: 'admin-pass', id: 'u-admin' }, 'customer@example.com': { pass: 'cust-pass', id: 'u-cust' } };
  var seq = 0;
  function iso(offset) { return new Date(Date.now() + (offset || 0) + (seq++)).toISOString(); }
  function uid() { return 'id-' + Math.random().toString(36).slice(2, 10) + (seq++).toString(36); }

  function seed() {
    var P = [['organic-face-wash', 'Organic Face Wash', 'Face Care', 1200, 40], ['vitamin-c-serum', 'Vitamin C Serum', 'Serums', 2000, 25],
      ['aloe-vera-gel', 'Aloe Vera Gel', 'Face Care', 850, 60], ['herbal-hair-oil', 'Herbal Hair Oil', 'Hair Care', 1500, 30],
      ['whitening-face-cream', 'Whitening Face Cream', 'Face Care', 1300, 35], ['organic-body-lotion', 'Organic Body Lotion', 'Body Care', 1700, 28], ['smooth-step-cream', 'Smooth Step Cream', 'Face Care', 1000, 10]];
    return {
      products: P.map(function (p) { return { id: p[0], name: p[1], category: p[2], price: p[3], stock: p[4], short_desc: '', description: '', benefits: [], ingredients: [], usage_steps: [], image_url: 'images/products/' + p[0] + (p[0] === 'smooth-step-cream' ? '-1.jpg' : '-1.svg'), active: true, created_at: iso(-100000) }; }),
      settings: [{ id: 1, shipping_flat: 250, free_above: 3000, max_per_item: 10 }],
      orders: [], order_items: [], reviews: [], newsletter_subscribers: [], contact_messages: [],
      profiles: [{ id: 'u-admin', email: 'admin@example.com', role: 'admin' }, { id: 'u-cust', email: 'customer@example.com', role: 'customer' }]
    };
  }
  function load() { try { var d = JSON.parse(localStorage.getItem(DBK)); if (d) return d; } catch (e) { /* ignore */ } var s = seed(); save(s); return s; }
  function save(d) { localStorage.setItem(DBK, JSON.stringify(d)); }

  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  function err(message, code, status) { return { data: null, error: { message: message, code: code || '' }, status: status || 400 }; }
  function ok(data) { return { data: data, error: null, status: 200 }; }

  function createClient(url, key, opts) {
    var storage = (opts && opts.auth && opts.auth.storage) || localStorage;
    function session() { try { return JSON.parse(storage.getItem(SESK)); } catch (e) { return null; } }
    function isAdmin(d) { var s = session(); if (!s) return false; var p = d.profiles.filter(function (x) { return x.id === s.user.id; })[0]; return !!p && p.role === 'admin'; }
    function guard() {
      var f = localStorage.getItem('fake_fail');
      if (localStorage.getItem('fake_hang')) return new Promise(function () { });
      if (f === 'network') return Promise.resolve({ data: null, error: { message: 'TypeError: Failed to fetch', code: '' }, status: 0 });
      if (f === 'server') return Promise.resolve(err('Could not find the function', 'PGRST202', 404));
      return null;
    }
    var denied = function () { return err('permission denied for table', '42501', 403); };

    function Builder(table) { this.t = table; this.op = 'select'; this.f = []; this.ord = null; this.lim = null; this.payload = null; this.ret = false; this.cols = '*'; this.one = null; }
    var B = Builder.prototype;
    B.select = function (c) { this.cols = c || '*'; if (this.op !== 'select') this.ret = true; return this; };
    B.insert = function (p) { this.op = 'insert'; this.payload = p; return this; };
    B.update = function (p) { this.op = 'update'; this.payload = p; return this; };
    B.delete = function () { this.op = 'delete'; return this; };
    B.eq = function (c, v) { this.f.push(['eq', c, v]); return this; };
    B.lte = function (c, v) { this.f.push(['lte', c, v]); return this; };
    B.order = function (c, o) { this.ord = [c, !(o && o.ascending === false)]; return this; };
    B.limit = function (n) { this.lim = n; return this; };
    B.maybeSingle = function () { this.one = 'maybe'; return this; };
    B.single = function () { this.one = 'single'; return this; };
    B.then = function (res, rej) {
      var self = this;
      var g = guard(); if (g) return g.then(res, rej);
      return Promise.resolve().then(function () { return self.exec(); }).then(res, rej);
    };
    function match(rows, f) {
      return rows.filter(function (r) {
        return f.every(function (x) { return x[0] === 'eq' ? r[x[1]] === x[2] : r[x[1]] <= x[2]; });
      });
    }
    function shape(self, rows, d) {
      var out = rows.map(function (r) { return JSON.parse(JSON.stringify(r)); });
      if (self.t === 'orders' && /order_items\(\*\)/.test(self.cols)) out.forEach(function (o) { o.order_items = d.order_items.filter(function (i) { return i.order_id === o.id; }); });
      if (self.t === 'reviews' && /products\(name\)/.test(self.cols)) out.forEach(function (r) { var p = d.products.filter(function (x) { return x.id === r.product_id; })[0]; r.products = p ? { name: p.name } : null; });
      if (self.ord) { var c = self.ord[0], asc = self.ord[1]; out.sort(function (a, b) { return (a[c] < b[c] ? -1 : a[c] > b[c] ? 1 : 0) * (asc ? 1 : -1); }); }
      if (self.lim != null) out = out.slice(0, self.lim);
      if (self.one) {
        if (!out.length) return self.one === 'maybe' ? ok(null) : err('JSON object requested, multiple (or no) rows returned', 'PGRST116', 406);
        return ok(out[0]);
      }
      return ok(out);
    }
    B.exec = function () {
      var d = load(), t = this.t, admin = isAdmin(d), s = session(), p = this.payload, rows, i;
      var table = d[t]; if (!table) return err('relation does not exist', '42P01', 404);
      var adminOnly = { orders: 1, order_items: 1, newsletter_subscribers: 1, contact_messages: 1 };

      if (this.op === 'select') {
        if (t === 'profiles') rows = table.filter(function (r) { return s && (r.id === s.user.id || admin); });
        else if (adminOnly[t]) { if (!admin) return s ? shape(this, [], d) : denied(); rows = table; }
        else if (t === 'products') rows = table.filter(function (r) { return r.active || admin; });
        else if (t === 'reviews') rows = table.filter(function (r) { return r.status === 'approved' || admin; });
        else rows = table;
        return shape(this, match(rows, this.f), d);
      }

      if (this.op === 'insert') {
        var row = JSON.parse(JSON.stringify(p));
        if (t === 'products') {
          if (!admin) return denied();
          if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(row.id || '')) return err('violates check constraint "products_id_check"', '23514');
          if (table.some(function (x) { return x.id === row.id; })) return err('duplicate key value violates unique constraint "products_pkey"', '23505', 409);
          if (!(row.price >= 0) || !(row.stock >= 0) || !row.name || row.name.length < 2) return err('violates check constraint', '23514');
          row = Object.assign({ short_desc: '', description: '', benefits: [], ingredients: [], usage_steps: [], image_url: null, active: true, stock: 0 }, row, { created_at: iso(), updated_at: iso() });
        } else if (t === 'reviews') {
          if ('status' in row) return denied();
          if (!d.products.some(function (x) { return x.id === row.product_id; })) return err('violates foreign key constraint', '23503', 409);
          if (!row.name || row.name.trim().length < 2 || !(row.rating >= 1 && row.rating <= 5) || !row.body || row.body.trim().length < 10) return err('violates check constraint', '23514');
          row = Object.assign(row, { id: uid(), status: 'pending', created_at: iso() });
        } else if (t === 'newsletter_subscribers') {
          if (!EMAIL.test(row.email || '')) return err('violates check constraint', '23514');
          if (table.some(function (x) { return x.email.toLowerCase() === row.email.toLowerCase(); })) return err('duplicate key value violates unique constraint "newsletter_email_uq"', '23505', 409);
          row = Object.assign(row, { id: uid(), created_at: iso() });
        } else if (t === 'contact_messages') {
          if (!row.name || row.name.trim().length < 2 || !EMAIL.test(row.email || '') || !row.subject || row.subject.trim().length < 3 || !row.message || row.message.trim().length < 10) return err('violates check constraint', '23514');
          row = Object.assign(row, { id: uid(), handled: false, created_at: iso() });
        } else return denied();
        table.push(row); save(d);
        return this.ret ? shape(this, [row], d) : { data: null, error: null, status: 201 };
      }

      if (this.op === 'update') {
        if (!admin) return s ? ok([]) : denied();
        rows = match(table, this.f);
        var keys = Object.keys(p);
        if (t === 'orders') {
          if (keys.some(function (k) { return k !== 'status'; })) return denied();
          for (i = 0; i < rows.length; i++) {
            var o = rows[i];
            if (['new', 'confirmed', 'dispatched', 'delivered', 'cancelled'].indexOf(p.status) === -1) return err('violates check constraint', '23514');
            if (o.status === 'cancelled' && p.status !== 'cancelled') return err('A cancelled order cannot be re-opened. Ask the customer to place a new order.', 'P0001');
            if (p.status === 'cancelled' && o.status !== 'cancelled') d.order_items.filter(function (it) { return it.order_id === o.id; }).forEach(function (it) { var pr = d.products.filter(function (x) { return x.id === it.product_id; })[0]; if (pr) pr.stock += it.quantity; });
          }
        } else if (t === 'reviews') { if (keys.some(function (k) { return k !== 'status'; })) return denied(); }
        else if (t === 'contact_messages') { if (keys.some(function (k) { return k !== 'handled'; })) return denied(); }
        else if (t === 'products') {
          if (('price' in p && !(p.price >= 0)) || ('stock' in p && !(p.stock >= 0))) return err('violates check constraint', '23514');
        } else if (t === 'settings') { /* ok */ } else return denied();
        rows.forEach(function (r) { Object.assign(r, p); if (t === 'products') r.updated_at = iso(); });
        save(d);
        return this.ret ? shape(this, rows, d) : { data: null, error: null, status: 204 };
      }

      if (this.op === 'delete') {
        if (!admin) return s ? { data: null, error: null, status: 204 } : denied();
        if (t === 'orders' || t === 'settings' || t === 'profiles' || t === 'order_items') return denied();
        rows = match(table, this.f);
        d[t] = table.filter(function (r) { return rows.indexOf(r) === -1; });
        if (t === 'products') d.order_items.forEach(function (it) { if (rows.some(function (r) { return r.id === it.product_id; })) it.product_id = null; });
        save(d);
        return { data: null, error: null, status: 204 };
      }
    };

    function placeOrder(a) {
      var d = load(), set = d.settings[0], items = a.p_items;
      var name = (a.p_name || '').trim(), phone = (a.p_phone || '').replace(/[\s\-()]/g, ''), email = (a.p_email || '').trim(), address = (a.p_address || '').trim(), city = (a.p_city || '').trim();
      var bad = function (m) { return err(m, 'P0001'); };
      if (name.length < 3 || name.length > 80 || /[0-9<>]/.test(name)) return bad('Please enter a valid full name.');
      if (!/^(\+92|0092|92|0)?3[0-9]{9}$/.test(phone)) return bad('Please enter a valid Pakistani mobile number.');
      phone = '+92' + phone.replace(/\D/g, '').slice(-10);
      if (email && !EMAIL.test(email)) return bad('Please enter a valid email address.');
      if (address.length < 10 || address.length > 250) return bad('Please enter your complete delivery address.');
      if (city.length < 2 || city.length > 50 || /[0-9<>]/.test(city)) return bad('Please enter a valid city.');
      if (!Array.isArray(items) || !items.length || items.length > 30) return bad('Your cart is empty or invalid.');
      if (items.some(function (e) { return !e || typeof e.id !== 'string' || typeof e.qty !== 'number' || !/^[0-9]{1,3}$/.test(String(e.qty)); })) return bad('Your cart contains an invalid item.');
      var agg = {}; items.forEach(function (e) { agg[e.id] = (agg[e.id] || 0) + e.qty; });
      var lines = [], sub = 0, ids = Object.keys(agg).sort();
      for (var i = 0; i < ids.length; i++) {
        var pr = d.products.filter(function (x) { return x.id === ids[i]; })[0], q = agg[ids[i]];
        if (!pr || !pr.active) return bad('Sorry, one of the products in your cart is no longer available.');
        if (q < 1 || q > set.max_per_item) return bad('You can order at most ' + set.max_per_item + ' units of ' + pr.name + '.');
        if (pr.stock < q) return bad('Not enough stock for ' + pr.name + '. Only ' + pr.stock + ' left.');
        lines.push([pr, q]); sub += pr.price * q;
      }
      var ship = sub >= set.free_above ? 0 : set.shipping_flat, id = uid(), ref = 'NG-' + Math.random().toString(16).slice(2, 10).toUpperCase().padEnd(8, '0');
      d.orders.push({ id: id, ref: ref, customer_name: name, phone: phone, email: email || null, address: address, city: city, notes: (a.p_notes || '').trim() || null, subtotal: sub, shipping: ship, total: sub + ship, payment_method: 'cod', status: 'new', created_at: iso(), updated_at: iso() });
      lines.forEach(function (l) { l[0].stock -= l[1]; d.order_items.push({ id: uid(), order_id: id, product_id: l[0].id, product_name: l[0].name, unit_price: l[0].price, quantity: l[1] }); });
      save(d);
      return ok({ ref: ref, subtotal: sub, shipping: ship, total: sub + ship });
    }

    return {
      from: function (t) { return new Builder(t); },
      rpc: function (fn, args) {
        var g = guard(); if (g) return g;
        return Promise.resolve().then(function () {
          var d = load();
          if (fn === 'place_order') return placeOrder(args);
          if (fn === 'admin_stats') {
            if (!isAdmin(d)) return err('Admins only.', '42501', 403);
            var act = d.orders.filter(function (o) { return o.status !== 'cancelled'; });
            return ok({ total_orders: d.orders.length, new_orders: d.orders.filter(function (o) { return o.status === 'new'; }).length, revenue: act.reduce(function (s, o) { return s + o.total; }, 0),
              customers: new Set(d.orders.map(function (o) { return o.phone; })).size, total_products: d.products.length, active_products: d.products.filter(function (p) { return p.active; }).length,
              low_stock: d.products.filter(function (p) { return p.stock >= 1 && p.stock <= 5; }).length, out_of_stock: d.products.filter(function (p) { return p.stock === 0; }).length,
              pending_reviews: d.reviews.filter(function (r) { return r.status === 'pending'; }).length, subscribers: d.newsletter_subscribers.length, open_messages: d.contact_messages.filter(function (m) { return !m.handled; }).length });
          }
          return err('function not found', 'PGRST202', 404);
        });
      },
      auth: {
        getSession: function () { var s = session(); return Promise.resolve({ data: { session: s }, error: null }); },
        signInWithPassword: function (c) {
          var u = USERS[(c.email || '').toLowerCase()];
          if (!u || u.pass !== c.password) return Promise.resolve({ data: { user: null, session: null }, error: { message: 'Invalid login credentials' } });
          var s = { access_token: 'fake-token', user: { id: u.id, email: c.email } };
          storage.setItem(SESK, JSON.stringify(s));
          return Promise.resolve({ data: { user: s.user, session: s }, error: null });
        },
        signOut: function () { storage.removeItem(SESK); return Promise.resolve({ error: null }); },
        onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () { } } } }; }
      }
    };
  }
  window.supabase = { createClient: createClient };
})();
