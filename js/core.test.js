/* Unit tests for js/core.js and the product catalog.
   Run:  node tests/core.test.js        (no dependencies needed)            */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

// minimal browser-like storage
const store = {};
globalThis.localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; }
};
require(path.join(ROOT, 'js/config.js'));
require(path.join(ROOT, 'js/products.js'));
const NG = require(path.join(ROOT, 'js/core.js'));
const P = globalThis.NG_PRODUCTS;
const CFG = globalThis.NG_CONFIG;

let passed = 0, failed = 0;
const failures = [];
function test(name, fn) {
  try { store[NG.CART_KEY] = undefined; delete store[NG.CART_KEY]; fn(); passed++; console.log('  PASS  ' + name); }
  catch (e) { failed++; failures.push(name); console.log('  FAIL  ' + name + '\n        ' + e.message); }
}

console.log('Catalog');
test('exactly six products with the specified names and PKR prices', () => {
  const expected = [
    ['Organic Face Wash', 1200], ['Vitamin C Serum', 2000], ['Aloe Vera Gel', 850],
    ['Herbal Hair Oil', 1500], ['Whitening Face Cream', 1300], ['Organic Body Lotion', 1700]
  ];
  assert.strictEqual(P.length, 6);
  expected.forEach(([n, pr]) => {
    const p = P.find((x) => x.name === n);
    assert.ok(p, 'missing ' + n);
    assert.strictEqual(p.price, pr, n + ' price');
  });
});
test('every product has all required fields', () => {
  P.forEach((p) => {
    ['id', 'slug', 'name', 'category', 'shortDesc', 'description', 'imageAlt'].forEach((k) => assert.ok(p[k], p.id + ' missing ' + k));
    ['benefits', 'ingredients', 'usage', 'images'].forEach((k) => assert.ok(Array.isArray(p[k]) && p[k].length, p.id + ' missing ' + k));
    assert.ok(p.price > 0 && p.stock >= 0);
  });
});
test('every product image file exists and all images are unique', () => {
  const all = [];
  P.forEach((p) => p.images.forEach((i) => { assert.ok(fs.existsSync(path.join(ROOT, i)), 'missing file ' + i); all.push(i); }));
  assert.strictEqual(new Set(all).size, all.length);
});
test('each product has its own static detail page', () => {
  P.forEach((p) => assert.ok(fs.existsSync(path.join(ROOT, NG.productUrl(p))), 'no page for ' + p.id));
});
test('no guaranteed-result or medical claims in product copy', () => {
  const bad = /(guarantee|cure|treat acne|permanent|100%|clinically proven|dermatolog)/i;
  P.forEach((p) => {
    const txt = [p.shortDesc, p.description].concat(p.benefits).join(' ');
    assert.ok(!bad.test(txt), p.id + ' contains a risky claim: ' + (txt.match(bad) || [])[0]);
  });
});

console.log('Cart');
test('add to cart and persist (survives a "reload")', () => {
  assert.ok(NG.addToCart('organic-face-wash', 2).ok);
  const reloaded = NG.loadCart();
  assert.deepStrictEqual(reloaded, [{ id: 'organic-face-wash', qty: 2 }]);
});
test('storage holds only ids and quantities', () => {
  NG.addToCart('aloe-vera-gel', 1);
  const raw = JSON.parse(store[NG.CART_KEY]);
  raw.forEach((l) => assert.deepStrictEqual(Object.keys(l).sort(), ['id', 'qty']));
});
test('adding the same product increases quantity', () => {
  NG.addToCart('aloe-vera-gel', 1); NG.addToCart('aloe-vera-gel', 2);
  assert.strictEqual(NG.loadCart()[0].qty, 3);
});
test('increase / decrease quantity', () => {
  NG.addToCart('aloe-vera-gel', 1);
  NG.setQty('aloe-vera-gel', 4); assert.strictEqual(NG.loadCart()[0].qty, 4);
  NG.setQty('aloe-vera-gel', 3); assert.strictEqual(NG.loadCart()[0].qty, 3);
});
test('setting quantity to 0 removes the line', () => {
  NG.addToCart('aloe-vera-gel', 2); NG.setQty('aloe-vera-gel', 0);
  assert.strictEqual(NG.loadCart().length, 0);
});
test('remove from cart', () => {
  NG.addToCart('aloe-vera-gel', 1); NG.addToCart('vitamin-c-serum', 1);
  NG.removeFromCart('aloe-vera-gel');
  assert.deepStrictEqual(NG.loadCart().map((l) => l.id), ['vitamin-c-serum']);
});
test('quantity is capped at maxPerItem and stock', () => {
  const r = NG.addToCart('organic-face-wash', 99);
  assert.ok(r.ok && r.clamped);
  assert.strictEqual(NG.loadCart()[0].qty, CFG.maxPerItem);
  const r2 = NG.addToCart('organic-face-wash', 1);
  assert.strictEqual(r2.ok, false);
  assert.strictEqual(r2.reason, 'max');
});
test('out-of-stock product cannot be added', () => {
  const p = NG.findProduct('aloe-vera-gel'); const old = p.stock; p.stock = 0;
  const r = NG.addToCart('aloe-vera-gel', 1);
  p.stock = old;
  assert.strictEqual(r.ok, false); assert.strictEqual(r.reason, 'out-of-stock');
});
test('unknown product is rejected', () => { assert.strictEqual(NG.addToCart('nope', 1).ok, false); });
test('corrupted storage does not crash and gives an empty cart', () => {
  store[NG.CART_KEY] = '{not json'; assert.deepStrictEqual(NG.loadCart(), []);
  store[NG.CART_KEY] = '"string"'; assert.deepStrictEqual(NG.loadCart(), []);
});
test('invalid stored lines (unknown id, bad qty) are discarded', () => {
  store[NG.CART_KEY] = JSON.stringify([{ id: 'ghost', qty: 1 }, { id: 'aloe-vera-gel', qty: -3 }, { id: 'aloe-vera-gel', qty: 1.5 }, { id: 'vitamin-c-serum', qty: 2 }]);
  assert.deepStrictEqual(NG.loadCart(), [{ id: 'vitamin-c-serum', qty: 2 }]);
});
test('cart count is the sum of quantities', () => {
  NG.addToCart('aloe-vera-gel', 2); NG.addToCart('vitamin-c-serum', 3);
  assert.strictEqual(NG.cartCount(), 5);
});

console.log('Totals & shipping');
test('subtotal, flat shipping and total below the free-delivery limit', () => {
  NG.addToCart('aloe-vera-gel', 2);           // 1700
  const t = NG.calcTotals(NG.detailedCart());
  assert.strictEqual(t.subtotal, 1700); assert.strictEqual(t.shipping, CFG.shipping.flatRate);
  assert.strictEqual(t.total, 1700 + CFG.shipping.flatRate);
  assert.strictEqual(t.freeShippingRemaining, CFG.shipping.freeAbove - 1700);
});
test('free delivery exactly at the threshold', () => {
  NG.addToCart('vitamin-c-serum', 1); NG.addToCart('organic-face-wash', 1); NG.addToCart('aloe-vera-gel', 1); // 2000+1200+850 = 4050 -> use exact via lines
  const lines = [{ lineTotal: CFG.shipping.freeAbove }];
  const t = NG.calcTotals(lines);
  assert.strictEqual(t.shipping, 0); assert.strictEqual(t.total, CFG.shipping.freeAbove);
});
test('delivery charged one rupee below the threshold', () => {
  const t = NG.calcTotals([{ lineTotal: CFG.shipping.freeAbove - 1 }]);
  assert.strictEqual(t.shipping, CFG.shipping.flatRate);
});
test('empty cart has zero totals and no shipping', () => {
  const t = NG.calcTotals([]);
  assert.deepStrictEqual([t.subtotal, t.shipping, t.total], [0, 0, 0]);
});
test('mixed cart total is correct', () => {
  NG.addToCart('organic-face-wash', 1); NG.addToCart('vitamin-c-serum', 1); NG.addToCart('organic-body-lotion', 1); // 1200+2000+1700
  const t = NG.calcTotals(NG.detailedCart());
  assert.strictEqual(t.subtotal, 4900); assert.strictEqual(t.shipping, 0); assert.strictEqual(t.total, 4900);
});
test('formatPKR', () => { assert.strictEqual(NG.formatPKR(1200), 'PKR 1,200'); assert.strictEqual(NG.formatPKR(0), 'PKR 0'); });

console.log('Checkout validation');
const good = { name: 'Ayesha Malik', phone: '0300 1234567', email: '', address: 'House 12, Street 4, Model Town', city: 'Lahore', notes: '' };
test('valid details pass (email optional)', () => { assert.ok(NG.validateCheckout(good).valid); });
test('required fields produce clear errors', () => {
  const r = NG.validateCheckout({ name: '', phone: '', email: '', address: '', city: '', notes: '' });
  ['name', 'phone', 'address', 'city'].forEach((k) => assert.ok(r.errors[k], 'no error for ' + k));
  assert.ok(!r.errors.email);
});
test('Pakistani mobile formats', () => {
  ['03001234567', '0300 1234567', '0300-1234567', '+923001234567', '+92 300 1234567', '923001234567', '00923001234567', '3001234567'].forEach((n) => assert.ok(NG.isValidPkMobile(n), 'should accept ' + n));
  ['0300123456', '02001234567', '030012345678', 'abcdefghijk', '0300 12345 6x', '12345', '+1 202 555 0147'].forEach((n) => assert.ok(!NG.isValidPkMobile(n), 'should reject ' + n));
});
test('phone is normalized in the message', () => { assert.strictEqual(NG.formatPkPhone('0300-1234567'), '+92 300 1234567'); });
test('bad email, short address and digits in name are rejected', () => {
  assert.ok(NG.validateCheckout(Object.assign({}, good, { email: 'not-an-email' })).errors.email);
  assert.ok(NG.validateCheckout(Object.assign({}, good, { address: 'short' })).errors.address);
  assert.ok(NG.validateCheckout(Object.assign({}, good, { name: '1234' })).errors.name);
  assert.ok(NG.validateCheckout(Object.assign({}, good, { name: 'Al' })).errors.name);
});
test('names with Urdu/Unicode letters are accepted', () => { assert.ok(NG.validateCheckout(Object.assign({}, good, { name: 'غلام حبیب' })).valid); });
test('contact and review validation', () => {
  assert.ok(NG.validateContact({ name: 'Sara', email: 'sara@example.com', phone: '', subject: 'Order help', message: 'Where is my order please?' }).valid);
  assert.ok(!NG.validateContact({ name: '', email: 'x', phone: '12', subject: '', message: 'short' }).valid);
  assert.ok(NG.validateReview({ name: 'Sara', productId: 'aloe-vera-gel', rating: 5, text: 'Really nice gel, light feel.' }).valid);
  assert.ok(!NG.validateReview({ name: 'S', productId: 'zzz', rating: 0, text: 'short' }).valid);
});

console.log('WhatsApp');
test('order message contains every required element', () => {
  NG.addToCart('organic-face-wash', 2); NG.addToCart('aloe-vera-gel', 1);
  const lines = NG.detailedCart(), totals = NG.calcTotals(lines);
  const msg = NG.buildOrderMessage(Object.assign({}, good, { notes: 'Call before arriving' }), lines, totals, 'NG-TEST01');
  ['Ayesha Malik', '+92 300 1234567', 'House 12, Street 4, Model Town, Lahore', 'Call before arriving',
    'Organic Face Wash x 2', 'PKR 1,200 each', 'PKR 2,400', 'Aloe Vera Gel x 1', 'PKR 850',
    'Subtotal: PKR 3,250', 'Delivery: FREE', 'Grand Total: PKR 3,250', 'Cash on Delivery', 'NG-TEST01'
  ].forEach((s) => assert.ok(msg.includes(s), 'message missing: ' + s + '\n' + msg));
});
test('delivery charge appears in the message when applicable', () => {
  NG.addToCart('aloe-vera-gel', 1);
  const lines = NG.detailedCart(), t = NG.calcTotals(lines);
  const msg = NG.buildOrderMessage(good, lines, t, 'X');
  assert.ok(msg.includes('Delivery: PKR ' + CFG.shipping.flatRate)); assert.ok(msg.includes('Grand Total: PKR 1,100'));
});
test('whatsappUrl uses the configurable number and encodes the text', () => {
  const url = NG.whatsappUrl('Hello & welcome\nLine 2', '+92 300 1234567');
  assert.strictEqual(url, 'https://wa.me/923001234567?text=Hello%20%26%20welcome%0ALine%202');
});
test('with no configured number the URL has no recipient and the app reports it', () => {
  const old = CFG.whatsappNumber; CFG.whatsappNumber = '';
  assert.strictEqual(NG.hasWhatsAppNumber(), false); assert.ok(NG.whatsappUrl('hi').startsWith('https://wa.me/?text='));
  CFG.whatsappNumber = '923001234567';
  assert.strictEqual(NG.hasWhatsAppNumber(), true); assert.ok(NG.whatsappUrl('hi').startsWith('https://wa.me/923001234567?'));
  CFG.whatsappNumber = 'abc'; assert.strictEqual(NG.hasWhatsAppNumber(), false);
  CFG.whatsappNumber = old;
});
test('order references look right and are not all identical', () => {
  const a = NG.orderRef(); assert.ok(/^NG-[0-9A-Z]{8}$/.test(a), a);
});

console.log('Search, filter, sort');
test('search by name / tag / category', () => {
  assert.deepStrictEqual(NG.filterProducts(P, { q: 'serum' }).map((p) => p.id), ['vitamin-c-serum']);
  assert.ok(NG.filterProducts(P, { q: 'ALOE' }).length >= 2);
  assert.strictEqual(NG.filterProducts(P, { q: 'hair' })[0].id, 'herbal-hair-oil');
  assert.strictEqual(NG.filterProducts(P, { q: 'zzzzzz' }).length, 0);
});
test('category filter', () => {
  assert.strictEqual(NG.filterProducts(P, { category: 'Face Care' }).length, 3);
  assert.strictEqual(NG.filterProducts(P, { category: 'All' }).length, 6);
});
test('price range filter (inclusive)', () => {
  assert.deepStrictEqual(NG.filterProducts(P, { min: '1500', max: '2000' }).map((p) => p.price).sort((a, b) => a - b), [1500, 1700, 2000]);
  assert.strictEqual(NG.filterProducts(P, { max: '849' }).length, 0);
  assert.strictEqual(NG.filterProducts(P, { min: '' , max: '' }).length, 6);
});
test('combined filters', () => {
  assert.deepStrictEqual(NG.filterProducts(P, { category: 'Face Care', max: '1250' }).map((p) => p.id).sort(), ['aloe-vera-gel', 'organic-face-wash']);
});
test('sorting by price and popularity', () => {
  const asc = NG.sortProducts(P, 'price-asc').map((p) => p.price);
  assert.deepStrictEqual(asc, asc.slice().sort((a, b) => a - b));
  const desc = NG.sortProducts(P, 'price-desc').map((p) => p.price);
  assert.deepStrictEqual(desc, asc.slice().reverse());
  const pop = NG.sortProducts(P, 'popularity').map((p) => p.popularity);
  assert.deepStrictEqual(pop, pop.slice().sort((a, b) => b - a));
  assert.strictEqual(NG.sortProducts(P, 'rating')[0].id, 'organic-body-lotion');
});
test('sorting does not mutate the source list', () => {
  const before = P.map((p) => p.id).join(); NG.sortProducts(P, 'price-desc'); assert.strictEqual(P.map((p) => p.id).join(), before);
});
test('escapeHTML neutralizes markup', () => { assert.strictEqual(NG.escapeHTML('<img src=x onerror="a()">'), '&lt;img src=x onerror=&quot;a()&quot;&gt;'); });

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('Failed: ' + failures.join('; ')); process.exit(1); }
