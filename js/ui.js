/* ==========================================================================
   Nature Glow - shared UI behaviour (menu, toasts, cart badge, add-to-cart,
   newsletter, FAQ accordion, contact placeholders, WhatsApp links).
   ========================================================================== */
(function () {
  'use strict';
  var NG = window.NG, CFG = window.NG_CONFIG;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  NG.$ = $; NG.$$ = $$;
  NG.icon = window.NG_icon;

  NG.stars = function (rating, label) {
    return '<span class="stars" role="img" style="--rating:' + Number(rating) + '" aria-label="' +
      NG.escapeHTML(label || ('Rated ' + rating + ' out of 5')) + '"></span>';
  };

  /* ---------- toasts ---------- */
  NG.toast = function (message, type) {
    type = type || 'info';
    var box = document.getElementById('toasts');
    if (!box) {
      box = document.createElement('div');
      box.id = 'toasts';
      box.setAttribute('aria-live', 'polite');
      document.body.appendChild(box);
    }
    while (box.children.length >= 3) box.removeChild(box.firstChild);
    var t = document.createElement('div');
    t.className = 'toast ' + type;
    t.setAttribute('role', type === 'error' ? 'alert' : 'status');
    t.innerHTML = (type === 'success' ? NG.icon('check') : '') + '<span></span>';
    t.lastChild.textContent = message;
    box.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, type === 'error' ? 5500 : 3800);
  };

  NG.setLoading = function (btn, on) {
    if (!btn) return;
    btn.classList.toggle('is-loading', !!on);
    btn.disabled = !!on;
    btn.setAttribute('aria-busy', on ? 'true' : 'false');
  };

  /* POST JSON to the optional form endpoint. Resolves true/false. */
  NG.submitJSON = function (payload) {
    return fetch(CFG.formEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) { return r.ok; }).catch(function () { return false; });
  };

  NG.setFieldError = function (form, name, msg) {
    var input = form.querySelector('[name="' + name + '"]');
    var err = form.querySelector('[data-error-for="' + name + '"]');
    if (err) err.textContent = msg || '';
    if (input) {
      if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    }
  };

  /* ---------- mobile menu ---------- */
  var toggle = $('#menu-toggle');
  function setNav(open) {
    document.body.classList.toggle('nav-open', open);
    if (toggle) {
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    }
  }
  if (toggle) {
    toggle.addEventListener('click', function () { setNav(!document.body.classList.contains('nav-open')); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setNav(false); });
    $$('.main-nav a').forEach(function (a) { a.addEventListener('click', function () { setNav(false); }); });
    window.matchMedia('(min-width: 900px)').addEventListener('change', function (m) { if (m.matches) setNav(false); });
  }

  /* ---------- cart badge ---------- */
  function updateBadge() {
    var n = NG.cartCount();
    $$('[data-cart-count]').forEach(function (el) {
      el.textContent = n;
      el.setAttribute('data-zero', n === 0 ? 'true' : 'false');
    });
    $$('[data-cart-link]').forEach(function (a) {
      a.setAttribute('aria-label', 'Shopping cart, ' + n + (n === 1 ? ' item' : ' items'));
    });
  }
  window.addEventListener('ng:cart', updateBadge);
  window.addEventListener('storage', function (e) { if (e.key === NG.CART_KEY) updateBadge(); });
  window.addEventListener('pageshow', updateBadge);
  updateBadge();

  /* ---------- add to cart (event delegation) ---------- */
  function feedback(btn, text) {
    if (!btn || btn.dataset.busy) return;
    var original = btn.innerHTML;
    btn.dataset.busy = '1';
    btn.innerHTML = NG.icon('check') + ' ' + text;
    setTimeout(function () { btn.innerHTML = original; delete btn.dataset.busy; }, 1200);
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-add]');
    if (btn) {
      var qtyEl = btn.dataset.qtyFrom ? $(btn.dataset.qtyFrom) : null;
      var qty = qtyEl ? Number(qtyEl.value) : 1;
      var r = NG.addToCart(btn.dataset.add, qty);
      if (r.ok) {
        NG.toast(r.message + (r.clamped ? ' (limited to the maximum available quantity)' : ''), 'success');
        feedback(btn, 'Added');
      } else {
        NG.toast(r.message, 'error');
      }
      return;
    }
    var many = e.target.closest('[data-add-many]');
    if (many) {
      var ids = many.dataset.addMany.split(',');
      var added = 0;
      ids.forEach(function (id) { if (NG.addToCart(id.trim(), 1).ok) added++; });
      if (added) NG.toast(added + ' products added to your cart.', 'success');
      else NG.toast('These products are already at the maximum quantity or unavailable.', 'error');
    }
  });

  /* ---------- newsletter ---------- */
  $$('form[data-newsletter]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var hp = form.querySelector('.honeypot input');
      if (hp && hp.value) return;
      var input = form.querySelector('input[type="email"]');
      var v = input.value.trim();
      if (!NG.isValidEmail(v)) {
        NG.setFieldError(form, 'email', 'Please enter a valid email address.');
        input.focus();
        return;
      }
      NG.setFieldError(form, 'email', '');
      var btn = form.querySelector('button[type="submit"]');
      if (window.NG_API && window.NG_API.online) {
        NG.setLoading(btn, true);
        window.NG_API.subscribe(v).then(function (r) {
          NG.setLoading(btn, false);
          if (r.ok) { NG.toast(r.duplicate ? 'You are already subscribed. Thank you!' : 'Thank you for subscribing!', 'success'); form.reset(); }
          else NG.toast('Sorry, we could not subscribe you right now. Please try again later.', 'error');
        });
        return;
      }
      if (!CFG.formEndpoint) {
        NG.toast('Thanks! Newsletter sign-up is in demo mode: no email was stored. Connect a form service in js/config.js to collect subscribers.', 'info');
        form.reset();
        return;
      }
      NG.setLoading(btn, true);
      NG.submitJSON({ type: 'newsletter', email: v }).then(function (ok) {
        NG.setLoading(btn, false);
        if (ok) { NG.toast('Thank you for subscribing!', 'success'); form.reset(); }
        else NG.toast('Sorry, we could not subscribe you right now. Please try again later.', 'error');
      });
    });
  });

  /* ---------- FAQ accordion ---------- */
  $$('.faq-q').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', open ? 'false' : 'true');
      var panel = document.getElementById(btn.getAttribute('aria-controls'));
      if (panel) panel.hidden = open;
    });
  });

  /* ---------- contact placeholders & WhatsApp links ---------- */
  $$('[data-contact]').forEach(function (el) {
    var key = el.dataset.contact;
    var val = (CFG.contact && CFG.contact[key]) || '';
    if (!val) return;
    el.textContent = val;
    el.classList.remove('placeholder');
    if (el.tagName === 'A') {
      if (key === 'phone') el.href = 'tel:' + val.replace(/[^\d+]/g, '');
      if (key === 'email') el.href = 'mailto:' + val;
    }
  });
  $$('[data-wa]').forEach(function (el) {
    el.href = NG.whatsappUrl(el.dataset.waText || 'Hello Nature Glow! I have a question.');
    el.target = '_blank';
    el.rel = 'noopener';
  });
  $$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
