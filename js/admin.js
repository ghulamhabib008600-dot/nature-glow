/* ==========================================================================
   Nature Glow - admin dashboard.
   SECURITY: this page contains NO secrets and NO access rules of its own. It
   signs in with Supabase Auth and every request is checked by the database
   (Row Level Security + profiles.role = 'admin'). Hiding or editing this page
   in the browser cannot grant access to data.
   The session is kept in sessionStorage (cleared when the tab is closed).
   ========================================================================== */
(function () {
  'use strict';
  var CFG = window.NG_CONFIG || {};
  var app = document.getElementById('app');
  var sb = null, me = null, tab = 'overview', panel = null;
  var cache = { orders: null, products: null };
  var S = { orderQ: '', orderStatus: '', expanded: {}, custQ: '', editing: null };
  var STATUSES = ['new', 'confirmed', 'dispatched', 'delivered', 'cancelled'];
  var TABS = [['overview', 'Overview'], ['orders', 'Orders'], ['products', 'Products & stock'], ['customers', 'Customers'],
    ['reviews', 'Reviews'], ['inbox', 'Messages & subscribers'], ['settings', 'Settings']];
  var badges = {};

  /* ---------- helpers ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function pkr(n) { return 'PKR ' + Number(n || 0).toLocaleString('en-US'); }
  function when(s) {
    try { return new Date(s).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return String(s); }
  }
  function $(s, r) { return (r || document).querySelector(s); }
  function toast(msg, type) {
    var box = $('.ad-toasts');
    if (!box) { box = document.createElement('div'); box.className = 'ad-toasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    var t = document.createElement('div');
    t.className = 'ad-toast ' + (type || '');
    t.setAttribute('role', type === 'error' ? 'alert' : 'status');
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, type === 'error' ? 6000 : 3500);
  }
  function busy(btn, on) { if (btn) { btn.disabled = !!on; btn.classList.toggle('is-loading', !!on); } }
  function must(res) {
    if (res.error) {
      var e = new Error(res.error.message || 'Request failed');
      e.code = res.error.code; e.status = res.status;
      throw e;
    }
    return res.data;
  }
  function isAuthError(e) { return e && (e.status === 401 || /jwt|not authenticated|expired/i.test(e.message || '')); }
  function notice(msg, type) { return '<div class="notice ' + (type || '') + '" role="' + (type === 'error' ? 'alert' : 'status') + '">' + esc(msg) + '</div>'; }
  function lines(text) { return String(text || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }

  /* ---------- boot / auth ---------- */
  function boot() {
    if (!CFG.supabaseUrl || !CFG.supabaseAnonKey) {
      app.innerHTML = '<div class="login-wrap"><div class="contact-card"><h1>Admin not available</h1>' +
        notice('Supabase is not configured yet. Add supabaseUrl and supabaseAnonKey to js/config.js (see README, "Backend setup").', 'info') + '</div></div>';
      return;
    }
    if (!window.supabase || !window.supabase.createClient) {
      app.innerHTML = '<div class="login-wrap"><div class="contact-card"><h1>Admin not available</h1>' +
        notice('The Supabase library could not be loaded. Check your internet connection and reload.', 'error') + '</div></div>';
      return;
    }
    sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storage: window.sessionStorage }
    });
    sb.auth.getSession().then(function (r) {
      var session = r && r.data && r.data.session;
      if (session && session.user) return enter(session.user);
      showLogin();
    }, function () { showLogin(); });
  }

  function showLogin(msg) {
    me = null; cache = { orders: null, products: null };
    app.innerHTML = '<div class="login-wrap"><form id="login" class="contact-card" novalidate>' +
      '<img src="../images/logo.svg" alt="Nature Glow"><h1>Admin sign in</h1>' +
      (msg ? notice(msg, 'error') : '') +
      '<div class="field"><label for="a-email">Email</label><input type="email" id="a-email" name="email" autocomplete="username" required></div>' +
      '<div class="field"><label for="a-pass">Password</label><input type="password" id="a-pass" name="password" autocomplete="current-password" required></div>' +
      '<button class="btn btn-primary btn-block" type="submit">Sign in</button>' +
      '<p class="small muted" style="margin:12px 0 0">Authorised staff only.</p></form></div>';
    var f = $('#a-email'); if (f) f.focus();
  }

  function enter(user) {
    return sb.from('profiles').select('role').eq('id', user.id).maybeSingle().then(function (res) {
      var role = res && res.data && res.data.role;
      if (role !== 'admin') {
        return sb.auth.signOut().then(function () { showLogin('This account does not have admin access.'); });
      }
      me = user;
      renderShell();
      loadTab();
    }, function () { showLogin('Could not verify your account. Please try again.'); });
  }

  function signOut(msg) {
    var done = function () { showLogin(msg); };
    sb.auth.signOut().then(done, done);
  }

  /* ---------- shell ---------- */
  function renderShell() {
    app.innerHTML = '<header class="ad-header"><div class="ad-bar"><div style="display:flex;align-items:center;gap:12px"><img src="../images/logo.svg" alt="Nature Glow"><strong>Admin</strong></div>' +
      '<div class="ad-user"><span>' + esc(me.email) + '</span><a class="btn btn-outline btn-sm" href="../index.html" target="_blank" rel="noopener">View site</a><button type="button" class="btn btn-outline btn-sm" data-act="logout">Sign out</button></div></div>' +
      '<div class="ad-tabs" role="tablist" aria-label="Admin sections" id="tabs"></div></header><main class="ad-main" id="panel" tabindex="-1"></main>';
    panel = $('#panel');
    renderTabs();
  }
  function renderTabs() {
    $('#tabs').innerHTML = TABS.map(function (t) {
      var b = badges[t[0]] ? '<span class="count">' + badges[t[0]] + '</span>' : '';
      return '<button type="button" role="tab" class="ad-tab" data-act="tab" data-tab="' + t[0] + '" aria-selected="' + (tab === t[0]) + '">' + esc(t[1]) + b + '</button>';
    }).join('');
  }

  function loadTab() {
    panel.innerHTML = '<p class="muted">Loading&hellip;</p>';
    var views = { overview: vOverview, orders: vOrders, products: vProducts, customers: vCustomers, reviews: vReviews, inbox: vInbox, settings: vSettings };
    Promise.resolve().then(views[tab]).catch(function (e) {
      if (isAuthError(e)) return signOut('Your session expired. Please sign in again.');
      panel.innerHTML = notice('Something went wrong: ' + (e.message || 'unknown error'), 'error') +
        '<p><button type="button" class="btn btn-outline btn-sm" data-act="reload">Try again</button></p>';
    });
  }

  function fetchOrders(force) {
    if (cache.orders && !force) return Promise.resolve(cache.orders);
    return sb.from('orders').select('*, order_items(*)').order('created_at', { ascending: false }).limit(1000)
      .then(function (r) { cache.orders = must(r) || []; return cache.orders; });
  }
  function fetchProducts(force) {
    if (cache.products && !force) return Promise.resolve(cache.products);
    return sb.from('products').select('*').order('created_at', { ascending: true })
      .then(function (r) { cache.products = must(r) || []; return cache.products; });
  }

  /* ---------- Overview ---------- */
  function vOverview() {
    return Promise.all([
      sb.rpc('admin_stats').then(must),
      sb.from('orders').select('*, order_items(*)').order('created_at', { ascending: false }).limit(5).then(must),
      sb.from('products').select('id,name,stock,active').lte('stock', 5).order('stock', { ascending: true }).then(must)
    ]).then(function (r) {
      var s = r[0] || {}, recent = r[1] || [], low = r[2] || [];
      badges.orders = s.new_orders || 0; badges.reviews = s.pending_reviews || 0; badges.inbox = s.open_messages || 0; renderTabs();
      var tile = function (num, lbl, cls) { return '<div class="tile ' + (cls || '') + '"><div class="num">' + esc(num) + '</div><div class="lbl">' + esc(lbl) + '</div></div>'; };
      panel.innerHTML = '<h1>Overview</h1><div class="tiles">' +
        tile(s.total_orders, 'Total orders') + tile(s.new_orders, 'New orders to confirm', s.new_orders > 0 ? 'warn' : '') +
        tile(pkr(s.revenue), 'Revenue (excl. cancelled)') + tile(s.customers, 'Customers') +
        tile(s.active_products + ' / ' + s.total_products, 'Active / total products') + tile(s.low_stock, 'Low stock (1-5 left)', s.low_stock > 0 ? 'warn' : '') +
        tile(s.out_of_stock, 'Out of stock', s.out_of_stock > 0 ? 'bad' : '') + tile(s.pending_reviews, 'Reviews awaiting approval', s.pending_reviews > 0 ? 'warn' : '') +
        tile(s.subscribers, 'Newsletter subscribers') + tile(s.open_messages, 'Unhandled messages', s.open_messages > 0 ? 'warn' : '') + '</div>' +
        '<h2>Latest orders</h2>' + (recent.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>Ref</th><th>Date</th><th>Customer</th><th class="num">Total</th><th>Status</th></tr></thead><tbody>' +
          recent.map(function (o) { return '<tr><td><strong>' + esc(o.ref) + '</strong></td><td>' + esc(when(o.created_at)) + '</td><td>' + esc(o.customer_name) + '<span class="sub">' + esc(o.city) + '</span></td><td class="num">' + pkr(o.total) + '</td><td><span class="st ' + esc(o.status) + '">' + esc(o.status) + '</span></td></tr>'; }).join('') +
          '</tbody></table></div>' : '<div class="panel-card empty-note">No orders yet.</div>') +
        '<h2>Inventory needing attention</h2>' + (low.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>Product</th><th class="num">Stock</th><th>Status</th></tr></thead><tbody>' +
          low.map(function (p) { return '<tr><td>' + esc(p.name) + '</td><td class="num">' + esc(p.stock) + '</td><td><span class="st ' + (p.stock === 0 ? 'bad' : 'low') + '">' + (p.stock === 0 ? 'Out of stock' : 'Low stock') + '</span>' + (p.active ? '' : ' <span class="st hidden">Hidden</span>') + '</td></tr>'; }).join('') +
          '</tbody></table></div>' : '<div class="panel-card empty-note">All products have healthy stock.</div>');
    });
  }

  /* ---------- Orders ---------- */
  function phoneHit(phone, q) {
    var dq = q.replace(/\D/g, '');
    if (dq.length < 4) return false;
    dq = dq.replace(/^(0092|92|0)/, '');
    return dq.length >= 3 && String(phone).replace(/\D/g, '').indexOf(dq) !== -1;
  }
  function filteredOrders() {
    var q = S.orderQ.trim().toLowerCase();
    return (cache.orders || []).filter(function (o) {
      if (S.orderStatus && o.status !== S.orderStatus) return false;
      if (!q) return true;
      return (o.ref + ' ' + o.customer_name + ' ' + o.phone + ' ' + (o.email || '') + ' ' + o.city).toLowerCase().indexOf(q) !== -1 || phoneHit(o.phone, q);
    });
  }
  function vOrders() {
    return fetchOrders(true).then(function () {
      badges.orders = cache.orders.filter(function (o) { return o.status === 'new'; }).length; renderTabs();
      panel.innerHTML = '<h1>Orders</h1><div class="toolbar"><div class="grow"><label class="sr-only" for="oq">Search orders</label><input type="search" id="oq" data-filter="orderQ" placeholder="Search ref, name, phone, city" value="' + esc(S.orderQ) + '"></div>' +
        '<div><label class="sr-only" for="os">Status</label><select id="os" data-filter="orderStatus"><option value="">All statuses</option>' +
        STATUSES.map(function (s) { return '<option value="' + s + '"' + (S.orderStatus === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div>' +
        '<button type="button" class="btn btn-outline btn-sm" data-act="reload">Refresh</button></div><div id="orders-out"></div>';
      drawOrders();
    });
  }
  function drawOrders() {
    var list = filteredOrders(), out = $('#orders-out');
    if (!out) return;
    if (!list.length) { out.innerHTML = '<div class="panel-card empty-note">' + (cache.orders.length ? 'No orders match your filters.' : 'No orders yet. Orders appear here as soon as customers place them.') + '</div>'; return; }
    out.innerHTML = '<p class="muted small" id="order-count">' + list.length + ' order' + (list.length === 1 ? '' : 's') + '</p><div class="table-wrap"><table class="tbl"><thead><tr><th>Ref</th><th>Date</th><th>Customer</th><th>Items</th><th class="num">Total</th><th>Status</th><th></th></tr></thead><tbody>' +
      list.map(function (o) {
        var items = o.order_items || [], n = items.reduce(function (s, i) { return s + i.quantity; }, 0), open = !!S.expanded[o.id];
        var row = '<tr data-order="' + esc(o.id) + '"><td><strong>' + esc(o.ref) + '</strong></td><td>' + esc(when(o.created_at)) + '</td><td>' + esc(o.customer_name) + '<span class="sub">' + esc(o.phone) + ' &middot; ' + esc(o.city) + '</span></td>' +
          '<td>' + n + '</td><td class="num">' + pkr(o.total) + '</td><td>' +
          '<select data-status="' + esc(o.id) + '" aria-label="Status of order ' + esc(o.ref) + '"' + (o.status === 'cancelled' ? ' disabled' : '') + '>' +
          STATUSES.map(function (s) { return '<option value="' + s + '"' + (o.status === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></td>' +
          '<td><button type="button" class="btn btn-outline btn-sm" data-act="toggle-order" data-id="' + esc(o.id) + '" aria-expanded="' + open + '">' + (open ? 'Hide' : 'Details') + '</button></td></tr>';
        if (open) {
          row += '<tr class="detail"><td colspan="7"><div class="detail-grid2"><dl><dt>Customer</dt><dd>' + esc(o.customer_name) + '</dd><dt>Mobile</dt><dd>' + esc(o.phone) + ' &middot; <a href="https://wa.me/' + esc(String(o.phone).replace(/\D/g, '')) + '" target="_blank" rel="noopener">WhatsApp</a></dd>' +
            '<dt>Email</dt><dd>' + esc(o.email || 'not given') + '</dd><dt>Delivery address</dt><dd>' + esc(o.address) + ', ' + esc(o.city) + '</dd><dt>Notes</dt><dd>' + esc(o.notes || 'none') + '</dd></dl>' +
            '<div><table class="tbl" style="min-width:0"><thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Price</th><th class="num">Line</th></tr></thead><tbody>' +
            items.map(function (i) { return '<tr><td>' + esc(i.product_name) + '</td><td class="num">' + i.quantity + '</td><td class="num">' + pkr(i.unit_price) + '</td><td class="num">' + pkr(i.unit_price * i.quantity) + '</td></tr>'; }).join('') +
            '<tr><td colspan="3" class="num">Subtotal</td><td class="num">' + pkr(o.subtotal) + '</td></tr><tr><td colspan="3" class="num">Delivery</td><td class="num">' + pkr(o.shipping) + '</td></tr>' +
            '<tr><td colspan="3" class="num"><strong>Total (Cash on Delivery)</strong></td><td class="num"><strong>' + pkr(o.total) + '</strong></td></tr></tbody></table></div></div></td></tr>';
        }
        return row;
      }).join('') + '</tbody></table></div>';
  }
  function changeStatus(sel) {
    var id = sel.getAttribute('data-status'), next = sel.value;
    var o = (cache.orders || []).filter(function (x) { return x.id === id; })[0];
    if (!o || o.status === next) return;
    if (next === 'cancelled' && !window.confirm('Cancel order ' + o.ref + '? The items will be returned to stock and the order cannot be re-opened.')) { sel.value = o.status; return; }
    sel.disabled = true;
    sb.from('orders').update({ status: next }).eq('id', id).select('id,status').then(function (r) {
      try { var d = must(r); if (!d || !d.length) throw new Error('Not allowed or order not found.'); }
      catch (e) { sel.value = o.status; sel.disabled = false; toast(e.message, 'error'); if (isAuthError(e)) signOut('Your session expired. Please sign in again.'); return; }
      o.status = next; if (next === 'cancelled') cache.products = null;
      badges.orders = cache.orders.filter(function (x) { return x.status === 'new'; }).length; renderTabs();
      toast('Order ' + o.ref + ' is now "' + next + '".', 'success');
      drawOrders();
    });
  }

  /* ---------- Products & stock ---------- */
  function stockBadge(p) {
    if (p.stock === 0) return '<span class="st bad">Out of stock</span>';
    if (p.stock <= 5) return '<span class="st low">Low (' + p.stock + ')</span>';
    return '<span class="st ok">In stock</span>';
  }
  function vProducts() {
    return fetchProducts(true).then(function (list) {
      var low = list.filter(function (p) { return p.stock > 0 && p.stock <= 5; }).length, out = list.filter(function (p) { return p.stock === 0; }).length;
      var html = '<h1>Products &amp; stock</h1><div class="toolbar"><button type="button" class="btn btn-primary btn-sm" data-act="new-product">Add product</button>' +
        '<span class="muted small">' + list.length + ' products &middot; ' + low + ' low stock &middot; ' + out + ' out of stock</span></div>';
      if (S.editing) html += productForm(S.editing === 'new' ? null : list.filter(function (p) { return p.id === S.editing; })[0]);
      html += list.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th></th><th>Product</th><th class="num">Price</th><th>Stock</th><th>Status</th><th></th></tr></thead><tbody>' +
        list.map(function (p) {
          return '<tr data-product="' + esc(p.id) + '"><td><img class="thumb-sm" src="' + esc(p.image_url && /^(https?:\/\/|images\/)/.test(p.image_url) ? (p.image_url.indexOf('images/') === 0 ? '../' + p.image_url : p.image_url) : '../images/placeholder.svg') + '" alt="" loading="lazy" width="44" height="44"></td>' +
            '<td><strong>' + esc(p.name) + '</strong><span class="sub">' + esc(p.category) + ' &middot; ' + esc(p.id) + '</span></td><td class="num">' + pkr(p.price) + '</td>' +
            '<td><input type="number" min="0" step="1" value="' + p.stock + '" data-stock="' + esc(p.id) + '" aria-label="Stock of ' + esc(p.name) + '"> <button type="button" class="btn btn-outline btn-sm" data-act="save-stock" data-id="' + esc(p.id) + '">Save</button></td>' +
            '<td>' + stockBadge(p) + ' ' + (p.active ? '' : '<span class="st hidden">Hidden</span>') + '</td>' +
            '<td><div class="actions"><button type="button" class="btn btn-outline btn-sm" data-act="edit-product" data-id="' + esc(p.id) + '">Edit</button>' +
            '<button type="button" class="btn btn-outline btn-sm" data-act="toggle-active" data-id="' + esc(p.id) + '">' + (p.active ? 'Hide' : 'Show') + '</button>' +
            '<button type="button" class="btn btn-danger btn-sm" data-act="delete-product" data-id="' + esc(p.id) + '">Delete</button></div></td></tr>';
        }).join('') + '</tbody></table></div>' : '<div class="panel-card empty-note">No products yet. Add your first product.</div>';
      panel.innerHTML = html;
    });
  }
  function productForm(p) {
    p = p || {};
    var isNew = !p.id, cats = {};
    (cache.products || []).forEach(function (x) { cats[x.category] = 1; });
    var f = function (label, id, input, hint) { return '<div class="field"><label for="' + id + '">' + label + '</label>' + input + (hint ? '<div class="field-hint">' + hint + '</div>' : '') + '<div class="field-error" data-error-for="' + id + '" role="alert"></div></div>'; };
    return '<form id="pf" class="panel-card" novalidate><h2 style="margin-top:0">' + (isNew ? 'Add product' : 'Edit product') + '</h2><div class="form-grid cols-2">' +
      f('Product ID (used in the page address) *', 'pf-id', '<input type="text" id="pf-id" name="id" value="' + esc(p.id || '') + '" ' + (isNew ? '' : 'readonly ') + 'maxlength="60" placeholder="e.g. rose-water">', isNew ? 'Lowercase letters, numbers and hyphens only. Cannot be changed later.' : 'The ID cannot be changed.') +
      f('Name *', 'pf-name', '<input type="text" id="pf-name" name="name" value="' + esc(p.name || '') + '" maxlength="120">') +
      f('Category *', 'pf-category', '<input type="text" id="pf-category" name="category" list="cat-list" value="' + esc(p.category || '') + '" maxlength="60"><datalist id="cat-list">' + Object.keys(cats).map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist>') +
      f('Price (PKR) *', 'pf-price', '<input type="number" id="pf-price" name="price" min="0" step="1" value="' + esc(p.price == null ? '' : p.price) + '">') +
      f('Stock quantity *', 'pf-stock', '<input type="number" id="pf-stock" name="stock" min="0" step="1" value="' + esc(p.stock == null ? 0 : p.stock) + '">') +
      f('Image URL', 'pf-image_url', '<input type="text" id="pf-image_url" name="image_url" value="' + esc(p.image_url || '') + '" maxlength="500" placeholder="https://... or images/products/name.jpg">', 'Use a full web address, or a file path inside the site folder.') +
      '<div class="span-2">' + f('Short description', 'pf-short_desc', '<input type="text" id="pf-short_desc" name="short_desc" value="' + esc(p.short_desc || '') + '" maxlength="300">') + '</div>' +
      '<div class="span-2">' + f('Detailed description', 'pf-description', '<textarea id="pf-description" name="description" maxlength="4000">' + esc(p.description || '') + '</textarea>', 'Please avoid medical or guaranteed-result claims.') + '</div>' +
      f('Benefits (one per line)', 'pf-benefits', '<textarea id="pf-benefits" name="benefits" class="tall">' + esc((p.benefits || []).join('\n')) + '</textarea>') +
      f('Ingredients (one per line)', 'pf-ingredients', '<textarea id="pf-ingredients" name="ingredients" class="tall">' + esc((p.ingredients || []).join('\n')) + '</textarea>') +
      '<div class="span-2">' + f('How to use (one step per line)', 'pf-usage_steps', '<textarea id="pf-usage_steps" name="usage_steps" class="tall">' + esc((p.usage_steps || []).join('\n')) + '</textarea>') + '</div>' +
      '</div><label style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" name="active" ' + (p.active === false ? '' : 'checked') + ' style="width:auto;min-height:0"> Visible in the shop</label>' +
      '<div class="row-actions"><button type="submit" class="btn btn-primary">' + (isNew ? 'Add product' : 'Save changes') + '</button><button type="button" class="btn btn-outline" data-act="cancel-edit">Cancel</button></div></form>';
  }
  function readProductForm(form) {
    var g = function (n) { return form.elements[n].value; };
    return {
      id: g('id').trim(), name: g('name').trim(), category: g('category').trim(), price: g('price').trim(), stock: g('stock').trim(),
      image_url: g('image_url').trim(), short_desc: g('short_desc').trim(), description: g('description').trim(),
      benefits: lines(g('benefits')), ingredients: lines(g('ingredients')), usage_steps: lines(g('usage_steps')), active: form.elements.active.checked
    };
  }
  function validateProduct(d, isNew) {
    var e = {};
    if (isNew && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(d.id)) e['pf-id'] = 'Use lowercase letters, numbers and single hyphens, e.g. rose-water.';
    if (d.name.length < 2 || d.name.length > 120) e['pf-name'] = 'Enter a product name (2 to 120 characters).';
    if (d.category.length < 2) e['pf-category'] = 'Enter a category.';
    if (!/^\d+$/.test(d.price)) e['pf-price'] = 'Enter the price as a whole number of rupees (0 or more).';
    if (!/^\d+$/.test(d.stock)) e['pf-stock'] = 'Enter stock as a whole number (0 or more).';
    if (d.image_url && !/^(https?:\/\/\S+|images\/\S+)$/.test(d.image_url)) e['pf-image_url'] = 'Use a web address starting with http(s):// or a path starting with images/.';
    return e;
  }
  function saveProduct(form) {
    var isNew = !form.elements.id.readOnly, d = readProductForm(form), errs = validateProduct(d, isNew);
    [].forEach.call(form.querySelectorAll('[data-error-for]'), function (el) { el.textContent = errs[el.getAttribute('data-error-for')] || ''; });
    var firstKey = Object.keys(errs)[0];
    if (firstKey) { var fe = document.getElementById(firstKey); if (fe) fe.focus(); toast('Please correct the highlighted fields.', 'error'); return; }
    var row = { name: d.name, category: d.category, price: parseInt(d.price, 10), stock: parseInt(d.stock, 10), short_desc: d.short_desc, description: d.description,
      benefits: d.benefits, ingredients: d.ingredients, usage_steps: d.usage_steps, image_url: d.image_url || null, active: d.active };
    var btn = form.querySelector('button[type=submit]'); busy(btn, true);
    var q = isNew ? sb.from('products').insert(Object.assign({ id: d.id }, row)).select('id') : sb.from('products').update(row).eq('id', d.id).select('id');
    q.then(function (r) {
      busy(btn, false);
      try { var data = must(r); if (!data || !data.length) throw new Error('Not allowed or product not found.'); }
      catch (e) { toast(e.code === '23505' ? 'A product with this ID already exists.' : 'Could not save: ' + e.message, 'error'); return; }
      toast(isNew ? 'Product added.' : 'Product saved.', 'success');
      S.editing = null; cache.products = null; loadTab();
    });
  }

  /* ---------- Customers (derived from orders) ---------- */
  function vCustomers() {
    return fetchOrders().then(function () {
      panel.innerHTML = '<h1>Customers</h1><p class="muted small">Customers are grouped by mobile number from their orders.</p><div class="toolbar"><div class="grow"><label class="sr-only" for="cq">Search customers</label><input type="search" id="cq" data-filter="custQ" placeholder="Search name, phone, city" value="' + esc(S.custQ) + '"></div></div><div id="cust-out"></div>';
      drawCustomers();
    });
  }
  function drawCustomers() {
    var map = {};
    (cache.orders || []).slice().reverse().forEach(function (o) {
      var c = map[o.phone] || (map[o.phone] = { phone: o.phone, name: '', email: '', city: '', orders: 0, spent: 0, last: '' });
      c.name = o.customer_name; c.city = o.city; if (o.email) c.email = o.email; c.orders++; if (o.status !== 'cancelled') c.spent += o.total; c.last = o.created_at;
    });
    var q = S.custQ.trim().toLowerCase();
    var list = Object.keys(map).map(function (k) { return map[k]; }).filter(function (c) { return !q || (c.name + ' ' + c.phone + ' ' + c.city + ' ' + c.email).toLowerCase().indexOf(q) !== -1 || phoneHit(c.phone, q); })
      .sort(function (a, b) { return a.last < b.last ? 1 : -1; });
    var out = $('#cust-out'); if (!out) return;
    out.innerHTML = list.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>Customer</th><th>Contact</th><th>City</th><th class="num">Orders</th><th class="num">Spent</th><th>Last order</th></tr></thead><tbody>' +
      list.map(function (c) { return '<tr><td><strong>' + esc(c.name) + '</strong></td><td>' + esc(c.phone) + '<span class="sub">' + esc(c.email || 'no email') + '</span></td><td>' + esc(c.city) + '</td><td class="num">' + c.orders + '</td><td class="num">' + pkr(c.spent) + '</td><td>' + esc(when(c.last)) + '</td></tr>'; }).join('') + '</tbody></table></div>'
      : '<div class="panel-card empty-note">' + (cache.orders.length ? 'No customers match your search.' : 'No customers yet.') + '</div>';
  }

  /* ---------- Reviews ---------- */
  function vReviews() {
    return sb.from('reviews').select('*, products(name)').order('created_at', { ascending: false }).limit(500).then(must).then(function (list) {
      list = (list || []).slice().sort(function (a, b) { return (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1); });
      badges.reviews = list.filter(function (r) { return r.status === 'pending'; }).length; renderTabs();
      panel.innerHTML = '<h1>Reviews</h1><p class="muted small">Only approved reviews are shown on the website.</p>' + (list.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>Review</th><th>Product</th><th>Rating</th><th>Status</th><th></th></tr></thead><tbody>' +
        list.map(function (r) {
          return '<tr><td><strong>' + esc(r.name) + '</strong> <span class="sub">' + esc(when(r.created_at)) + '</span>' + (r.title ? '<em>' + esc(r.title) + '</em><br>' : '') + esc(r.body) + '</td><td>' + esc(r.products ? r.products.name : r.product_id) + '</td><td>' + esc(r.rating) + ' / 5</td>' +
            '<td><span class="st ' + esc(r.status) + '">' + esc(r.status) + '</span></td><td><div class="actions">' +
            (r.status !== 'approved' ? '<button type="button" class="btn btn-primary btn-sm" data-act="review-status" data-id="' + esc(r.id) + '" data-status="approved">Approve</button>' : '') +
            (r.status !== 'rejected' ? '<button type="button" class="btn btn-outline btn-sm" data-act="review-status" data-id="' + esc(r.id) + '" data-status="rejected">Reject</button>' : '') +
            '<button type="button" class="btn btn-danger btn-sm" data-act="review-delete" data-id="' + esc(r.id) + '">Delete</button></div></td></tr>';
        }).join('') + '</tbody></table></div>' : '<div class="panel-card empty-note">No reviews have been submitted yet.</div>');
    });
  }

  /* ---------- Messages & subscribers ---------- */
  function vInbox() {
    return Promise.all([
      sb.from('contact_messages').select('*').order('created_at', { ascending: false }).limit(300).then(must),
      sb.from('newsletter_subscribers').select('*').order('created_at', { ascending: false }).limit(2000).then(must)
    ]).then(function (r) {
      var msgs = r[0] || [], subs = r[1] || [];
      badges.inbox = msgs.filter(function (m) { return !m.handled; }).length; renderTabs();
      panel.innerHTML = '<h1>Messages &amp; subscribers</h1><h2>Contact messages</h2>' + (msgs.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>From</th><th>Message</th><th>Status</th><th></th></tr></thead><tbody>' +
        msgs.map(function (m) {
          return '<tr><td><strong>' + esc(m.name) + '</strong><span class="sub">' + esc(m.email) + (m.phone ? ' &middot; ' + esc(m.phone) : '') + '</span><span class="sub">' + esc(when(m.created_at)) + '</span></td><td><strong>' + esc(m.subject) + '</strong><br>' + esc(m.message) + '</td>' +
            '<td><span class="st ' + (m.handled ? 'ok' : 'pending') + '">' + (m.handled ? 'Handled' : 'New') + '</span></td><td><div class="actions">' +
            '<button type="button" class="btn btn-outline btn-sm" data-act="msg-handled" data-id="' + esc(m.id) + '" data-value="' + (!m.handled) + '">' + (m.handled ? 'Mark new' : 'Mark handled') + '</button>' +
            '<button type="button" class="btn btn-danger btn-sm" data-act="msg-delete" data-id="' + esc(m.id) + '">Delete</button></div></td></tr>';
        }).join('') + '</tbody></table></div>' : '<div class="panel-card empty-note">No messages.</div>') +
        '<h2>Newsletter subscribers (' + subs.length + ')</h2><div class="toolbar"><button type="button" class="btn btn-outline btn-sm" data-act="copy-emails" ' + (subs.length ? '' : 'disabled') + '>Copy all emails</button></div>' +
        (subs.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>Email</th><th>Subscribed</th><th></th></tr></thead><tbody>' +
          subs.map(function (s) { return '<tr data-email="' + esc(s.email) + '"><td>' + esc(s.email) + '</td><td>' + esc(when(s.created_at)) + '</td><td><button type="button" class="btn btn-danger btn-sm" data-act="sub-delete" data-id="' + esc(s.id) + '">Remove</button></td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="panel-card empty-note">No subscribers yet.</div>');
    });
  }

  /* ---------- Settings ---------- */
  function vSettings() {
    return sb.from('settings').select('*').eq('id', 1).maybeSingle().then(must).then(function (s) {
      s = s || { shipping_flat: 250, free_above: 3000, max_per_item: 10 };
      panel.innerHTML = '<h1>Settings</h1><form id="settings-form" class="panel-card" novalidate style="max-width:560px"><h2 style="margin-top:0">Delivery &amp; ordering</h2>' +
        '<div class="field"><label for="s-flat">Delivery charge (PKR)</label><input type="number" id="s-flat" name="shipping_flat" min="0" step="1" value="' + esc(s.shipping_flat) + '"><div class="field-error" data-error-for="shipping_flat" role="alert"></div></div>' +
        '<div class="field"><label for="s-free">Free delivery on orders of (PKR) or more</label><input type="number" id="s-free" name="free_above" min="0" step="1" value="' + esc(s.free_above) + '"><div class="field-error" data-error-for="free_above" role="alert"></div></div>' +
        '<div class="field"><label for="s-max">Maximum units of one product per order</label><input type="number" id="s-max" name="max_per_item" min="1" max="50" step="1" value="' + esc(s.max_per_item) + '"><div class="field-error" data-error-for="max_per_item" role="alert"></div></div>' +
        '<button type="submit" class="btn btn-primary">Save settings</button></form>' +
        '<div class="panel-card" style="max-width:560px"><h2 style="margin-top:0">Other settings</h2><p class="small muted">The WhatsApp business number, contact details and website address are set in <code>js/config.js</code>. To change your admin password, use Supabase &rarr; Authentication &rarr; Users.</p></div>';
    });
  }
  function saveSettings(form) {
    var vals = {}, errs = {};
    ['shipping_flat', 'free_above', 'max_per_item'].forEach(function (k) {
      var v = form.elements[k].value.trim(); vals[k] = v;
      if (!/^\d+$/.test(v)) errs[k] = 'Enter a whole number.';
    });
    if (!errs.max_per_item && (+vals.max_per_item < 1 || +vals.max_per_item > 50)) errs.max_per_item = 'Enter a number from 1 to 50.';
    [].forEach.call(form.querySelectorAll('[data-error-for]'), function (el) { el.textContent = errs[el.getAttribute('data-error-for')] || ''; });
    if (Object.keys(errs).length) { toast('Please correct the highlighted fields.', 'error'); return; }
    var btn = form.querySelector('button[type=submit]'); busy(btn, true);
    sb.from('settings').update({ shipping_flat: +vals.shipping_flat, free_above: +vals.free_above, max_per_item: +vals.max_per_item }).eq('id', 1).select('id').then(function (r) {
      busy(btn, false);
      try { var d = must(r); if (!d || !d.length) throw new Error('Not allowed.'); } catch (e) { toast('Could not save: ' + e.message, 'error'); return; }
      toast('Settings saved. They apply to new orders immediately.', 'success');
    });
  }

  /* ---------- row actions ---------- */
  function simple(promiseFn, okMsg, reload) {
    promiseFn().then(function (r) {
      try { must(r); } catch (e) { toast('Failed: ' + e.message, 'error'); if (isAuthError(e)) signOut('Your session expired. Please sign in again.'); return; }
      if (okMsg) toast(okMsg, 'success');
      if (reload) { cache.products = null; loadTab(); }
    });
  }

  document.addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-act]'); if (!el) return;
    var act = el.getAttribute('data-act'), id = el.getAttribute('data-id');
    var prod = function () { return (cache.products || []).filter(function (p) { return p.id === id; })[0]; };
    switch (act) {
      case 'tab': tab = el.getAttribute('data-tab'); S.editing = null; renderTabs(); loadTab(); break;
      case 'reload': loadTab(); break;
      case 'logout': signOut(); break;
      case 'toggle-order': S.expanded[id] = !S.expanded[id]; drawOrders(); break;
      case 'new-product': S.editing = 'new'; loadTab(); break;
      case 'edit-product': S.editing = id; loadTab(); break;
      case 'cancel-edit': S.editing = null; loadTab(); break;
      case 'save-stock': {
        var inp = document.querySelector('input[data-stock="' + id + '"]'), v = inp ? inp.value.trim() : '';
        if (!/^\d+$/.test(v)) { toast('Stock must be a whole number (0 or more).', 'error'); break; }
        simple(function () { return sb.from('products').update({ stock: parseInt(v, 10) }).eq('id', id); }, 'Stock updated.', true); break;
      }
      case 'toggle-active': { var p = prod(); if (p) simple(function () { return sb.from('products').update({ active: !p.active }).eq('id', id); }, p.active ? 'Product hidden from the shop.' : 'Product is visible in the shop.', true); break; }
      case 'delete-product': {
        var pp = prod();
        if (pp && window.confirm('Delete "' + pp.name + '" permanently?\n\nPast orders keep their history. If you only want to stop selling it, use Hide instead.'))
          simple(function () { return sb.from('products').delete().eq('id', id); }, 'Product deleted.', true);
        break;
      }
      case 'review-status': simple(function () { return sb.from('reviews').update({ status: el.getAttribute('data-status') }).eq('id', id); }, 'Review updated.', true); break;
      case 'review-delete': if (window.confirm('Delete this review permanently?')) simple(function () { return sb.from('reviews').delete().eq('id', id); }, 'Review deleted.', true); break;
      case 'msg-handled': simple(function () { return sb.from('contact_messages').update({ handled: el.getAttribute('data-value') === 'true' }).eq('id', id); }, null, true); break;
      case 'msg-delete': if (window.confirm('Delete this message?')) simple(function () { return sb.from('contact_messages').delete().eq('id', id); }, 'Message deleted.', true); break;
      case 'sub-delete': if (window.confirm('Remove this subscriber?')) simple(function () { return sb.from('newsletter_subscribers').delete().eq('id', id); }, 'Subscriber removed.', true); break;
      case 'copy-emails': {
        var emails = [].map.call(document.querySelectorAll('[data-email]'), function (r) { return r.getAttribute('data-email'); }).join(', ');
        if (navigator.clipboard) navigator.clipboard.writeText(emails).then(function () { toast('Email addresses copied.', 'success'); }, function () { toast('Could not copy.', 'error'); });
        break;
      }
    }
  });

  document.addEventListener('submit', function (ev) {
    var f = ev.target, fid = f.getAttribute && f.getAttribute('id');   // NOT f.id: the product form has an input named "id"
    if (fid === 'login') {
      ev.preventDefault();
      var email = f.elements.email.value.trim(), pass = f.elements.password.value;
      if (!email || !pass) { toast('Enter your email and password.', 'error'); return; }
      var btn = f.querySelector('button[type=submit]'); busy(btn, true);
      sb.auth.signInWithPassword({ email: email, password: pass }).then(function (r) {
        busy(btn, false);
        if (r.error || !r.data || !r.data.user) { showLogin('Incorrect email or password.'); return; }
        enter(r.data.user);
      }, function () { busy(btn, false); showLogin('Could not reach the server. Check your connection and try again.'); });
    } else if (fid === 'pf') { ev.preventDefault(); saveProduct(f); }
    else if (fid === 'settings-form') { ev.preventDefault(); saveSettings(f); }
  });

  document.addEventListener('input', function (ev) {
    var k = ev.target.getAttribute && ev.target.getAttribute('data-filter');
    if (k === 'orderQ') { S.orderQ = ev.target.value; drawOrders(); }
    else if (k === 'custQ') { S.custQ = ev.target.value; drawCustomers(); }
  });
  document.addEventListener('change', function (ev) {
    var t = ev.target;
    if (t.getAttribute && t.getAttribute('data-status')) changeStatus(t);
    else if (t.getAttribute && t.getAttribute('data-filter') === 'orderStatus') { S.orderStatus = t.value; drawOrders(); }
  });

  boot();
})();
