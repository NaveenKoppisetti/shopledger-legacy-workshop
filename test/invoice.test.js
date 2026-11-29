const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

test('invoice GST rate and total match billing HSN slab calculations', function () {
  const items = [{ id: 1, name: 'Rice', hsn: '1006', price: 100, qty: 1 }];
  const billed = pricing.computeTotals(items, '');
  const invoiced = invoice.computeInvoiceFigures({ items: items, coupon: '' });

  assert.deepEqual(
    { subtotal: billed.subtotal, tax: billed.tax, total: billed.total },
    { subtotal: 100, tax: 5, total: 105 }
  );
  assert.deepEqual(
    { subtotal: invoiced.subtotal, tax: invoiced.tax, total: invoiced.total, gstPercent: invoiced.rows[0].gstPercent },
    { subtotal: billed.subtotal, tax: billed.tax, total: billed.total, gstPercent: 5 }
  );
});

test('invoice coupon discount and tax match the billed percentage coupon calculation', function () {
  const items = [{ name: 'Rice', hsn: '1006', price: 1000, qty: 1 }];
  const billed = pricing.computeTotals(items, 'SAVE10');
  const invoiced = invoice.computeInvoiceFigures({ items: items, coupon: 'SAVE10' });

  assert.deepEqual(
    { discount: billed.discount, tax: billed.tax, total: billed.total },
    { discount: 100, tax: 45, total: 945 }
  );
  assert.deepEqual(
    { discount: invoiced.discount, tax: invoiced.tax, total: invoiced.total },
    { discount: billed.discount, tax: billed.tax, total: billed.total }
  );
});

test('invoice flat coupon discount is clamped like the billed calculation', function () {
  const items = [{ name: 'Tea', hsn: '0902', price: 20, qty: 1 }];
  const billed = pricing.computeTotals(items, 'FLAT50');
  const invoiced = invoice.computeInvoiceFigures({ items: items, coupon: 'FLAT50' });

  assert.deepEqual(
    { discount: billed.discount, total: billed.total },
    { discount: 0, total: 23.6 }
  );
  assert.deepEqual(
    { discount: invoiced.discount, total: invoiced.total },
    { discount: billed.discount, total: billed.total }
  );
});

test('invoice GST breakdown follows the same rounded line tax as billing', function () {
  const order = {
    items: [
      { name: 'A', price: 0.05, qty: 1, gstRate: 18 },
      { name: 'B', price: 0.05, qty: 1, gstRate: 18 }
    ]
  };
  const figures = invoice.computeInvoiceFigures(order);

  assert.deepEqual(figures.rows.map(function (row) { return row.lineTax; }), [0.01, 0.01]);
  assert.equal(figures.tax, 0.02);
  assert.equal(figures.cgst, 0.01);
  assert.equal(figures.sgst, 0.01);
});

test('rendered invoice shows the billed total without a false reconciliation warning', function () {
  const html = invoice.render({
    id: 42,
    date: '2026-11-29',
    subtotal: 100,
    discount: 0,
    tax: 5,
    total: 105,
    coupon: '',
    items: [{ name: 'Rice', hsn: '1006', price: 100, qty: 1 }]
  });

  assert.match(html, /Invoice Total<\/td><td class="r">₹105\.00/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
  assert.match(html, /GST %<\/th>/);
});
