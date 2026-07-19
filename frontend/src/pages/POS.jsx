import React, { useEffect, useMemo, useState } from 'react';
import { api, createSaleOrQueue, fmt, PAY_METHODS } from '../api';
import { Modal, Field, Empty, ErrorText } from '../components/ui';
import Receipt from '../components/Receipt';

export default function POS() {
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [staff, setStaff] = useState([]);
  const [categories, setCategories] = useState([]);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [cart, setCart] = useState([]);
  const [orderDiscount, setOrderDiscount] = useState(0);
  const [taxOn, setTaxOn] = useState(true);
  const [customer, setCustomer] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [staffId, setStaffId] = useState('');
  const [payments, setPayments] = useState([{ method: 'Cash', amount: '' }]);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null); // completed sale -> receipt modal
  const [queuedMsg, setQueuedMsg] = useState(false);

  const load = () => {
    api('/products').then(setProducts).catch((e) => setError(e.message));
    api('/products/categories').then(setCategories).catch(() => {});
    api('/customers').then(setCustomers).catch(() => {});
    api('/staff').then((s) => setStaff(s.filter((x) => x.active !== false))).catch(() => {});
  };
  useEffect(load, []);

  const filtered = useMemo(() => {
    let list = products;
    if (category) list = list.filter((p) => p.category === category);
    if (q) {
      const s = q.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(s) ||
          p.code.toLowerCase().includes(s) ||
          (p.vehicle || '').toLowerCase().includes(s) ||
          p.category.toLowerCase().includes(s)
      );
    }
    return list;
  }, [products, q, category]);

  function addToCart(p) {
    setCart((c) => {
      const i = c.findIndex((x) => x.product === p._id);
      if (i >= 0) {
        const copy = [...c];
        copy[i] = { ...copy[i], qty: copy[i].qty + 1 };
        return copy;
      }
      return [...c, { product: p._id, name: p.name, code: p.code, qty: 1, unitPrice: p.sellPrice, discount: 0, stock: p.stock }];
    });
  }
  function updateLine(i, patch) {
    setCart((c) => c.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  }
  function removeLine(i) {
    setCart((c) => c.filter((_, j) => j !== i));
  }

  const subtotal = cart.reduce((t, x) => t + x.qty * x.unitPrice, 0);
  const lineDisc = cart.reduce((t, x) => t + (Number(x.discount) || 0), 0);
  const discountTotal = lineDisc + (Number(orderDiscount) || 0);
  const taxable = Math.max(0, subtotal - discountTotal);
  const taxRate = taxOn ? 0.15 : 0;
  const tax = taxable * taxRate;
  const total = taxable + tax;
  const paidAmount = payments.reduce((t, p) => t + (Number(p.amount) || 0), 0);

  function setPayment(i, patch) {
    setPayments((ps) => ps.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  }

  function buildPayload(status) {
    return {
      status,
      customer: customer || undefined,
      customerName: customer ? undefined : customerName || 'Walk-in',
      staff: staffId || undefined,
      staffName: staff.find((s) => s._id === staffId)?.name || '',
      items: cart.map(({ product, name, code, qty, unitPrice, discount }) => ({
        product, name, code, qty: Number(qty), unitPrice: Number(unitPrice), discount: Number(discount) || 0,
      })),
      orderDiscount: Number(orderDiscount) || 0,
      taxRate,
      payments: payments
        .filter((p) => Number(p.amount) > 0)
        .map((p) => ({ method: p.method, amount: Number(p.amount) })),
      notes,
    };
  }

  function reset() {
    setCart([]);
    setOrderDiscount(0);
    setPayments([{ method: 'Cash', amount: '' }]);
    setCustomer('');
    setCustomerName('');
    setNotes('');
    setError('');
  }

  async function checkout(status) {
    if (!cart.length) return setError('Cart is empty');
    setBusy(true);
    setError('');
    try {
      const payload = buildPayload(status);
      if (status === 'draft') {
        await api('/sales', { method: 'POST', body: payload });
        reset();
        setQueuedMsg(false);
        alert('Draft saved — find it under Sales → Drafts.');
      } else {
        const result = await createSaleOrQueue(payload);
        if (result.queued) {
          setQueuedMsg(true);
          reset();
        } else {
          setDone(result.sale);
          reset();
          load(); // refresh stock counts
        }
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="page-head">
        <h1>Point of Sale</h1>
      </div>
      {queuedMsg && (
        <div className="offline-banner">
          ✓ Sale saved offline — it will sync automatically when you're back online.
          <button className="btn small ghost" onClick={() => setQueuedMsg(false)}>Dismiss</button>
        </div>
      )}
      <div className="pos-layout">
        <div>
          <div className="filters">
            <input
              placeholder="Search by code, name, vehicle or category…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              style={{ flex: 1, minWidth: 220 }}
              autoFocus
            />
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="pos-products">
            {filtered.map((p) => (
              <button key={p._id} className={`pos-card${p.stock <= 0 ? ' out' : ''}`} onClick={() => addToCart(p)}>
                <div className="p-name">{p.name}</div>
                <div className="muted small">{p.code}</div>
                <div className="p-meta">
                  <span className={`badge ${p.stock <= 0 ? 'low' : p.stock <= p.reorderLevel ? 'draft' : 'ok'}`}>
                    {p.stock} in stock
                  </span>
                  <span className="p-price">{fmt(p.sellPrice)}</span>
                </div>
              </button>
            ))}
            {!filtered.length && <Empty>No products match your search</Empty>}
          </div>
        </div>

        <div className="card">
          <div className="card-head">Cart ({cart.length})</div>
          <div className="card-body">
            {!cart.length && <Empty>Click a product to add it</Empty>}
            {cart.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 68px 86px 30px', gap: 7, fontSize: 11.5, color: 'var(--ink-3)', fontWeight: 600 }}>
                <span>ITEM</span><span>QTY</span><span>PRICE</span><span />
              </div>
            )}
            {cart.map((x, i) => (
              <div className="cart-line" key={i}>
                <div>
                  <div className="n">{x.name}</div>
                  <input
                    type="number" min="0" step="0.01" placeholder="Line discount"
                    title="Line discount amount"
                    value={x.discount || ''}
                    onChange={(e) => updateLine(i, { discount: e.target.value })}
                    style={{ marginTop: 4, fontSize: 12, padding: '3px 6px', width: 110 }}
                  />
                </div>
                <input type="number" min="1" value={x.qty} onChange={(e) => updateLine(i, { qty: Math.max(1, Number(e.target.value) || 1) })} />
                <input type="number" min="0" step="0.01" value={x.unitPrice} onChange={(e) => updateLine(i, { unitPrice: e.target.value })} />
                <button className="x" onClick={() => removeLine(i)} title="Remove">✕</button>
              </div>
            ))}

            <div style={{ marginTop: 12 }}>
              <div className="form-grid">
                <Field label="Customer">
                  <select value={customer} onChange={(e) => setCustomer(e.target.value)}>
                    <option value="">Walk-in / one-time</option>
                    {customers.map((c) => (
                      <option key={c._id} value={c._id}>{c.name}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Sold by (staff)">
                  <select value={staffId} onChange={(e) => setStaffId(e.target.value)}>
                    <option value="">—</option>
                    {staff.map((s) => (
                      <option key={s._id} value={s._id}>{s.name}</option>
                    ))}
                  </select>
                </Field>
              </div>
              {!customer && (
                <Field label="Customer name (optional)">
                  <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Walk-in" />
                </Field>
              )}
              <div className="form-grid">
                <Field label="Order discount">
                  <input type="number" min="0" step="0.01" value={orderDiscount || ''} onChange={(e) => setOrderDiscount(e.target.value)} placeholder="0.00" />
                </Field>
                <Field label="VAT 15%">
                  <select value={taxOn ? 'yes' : 'no'} onChange={(e) => setTaxOn(e.target.value === 'yes')}>
                    <option value="yes">Apply VAT (15%)</option>
                    <option value="no">No VAT</option>
                  </select>
                </Field>
              </div>

              <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink-2)', margin: '6px 0' }}>
                Payments (add a second line to split)
              </div>
              {payments.map((p, i) => (
                <div className="pay-row" key={i}>
                  <select value={p.method} onChange={(e) => setPayment(i, { method: e.target.value })}>
                    {PAY_METHODS.map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                  <input
                    type="number" min="0" step="0.01" placeholder="Amount"
                    value={p.amount}
                    onChange={(e) => setPayment(i, { amount: e.target.value })}
                  />
                  <button
                    className="x" title="Remove payment"
                    onClick={() => setPayments((ps) => ps.filter((_, j) => j !== i))}
                    style={{ background: 'none', border: 'none', color: 'var(--bad)', cursor: 'pointer' }}
                  >
                    ✕
                  </button>
                </div>
              ))}
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn small ghost" onClick={() => setPayments((ps) => [...ps, { method: 'Card', amount: '' }])}>
                  + Split payment
                </button>
                <button
                  className="btn small ghost"
                  onClick={() => setPayments((ps) => ps.map((p, i) => (i === 0 ? { ...p, amount: total.toFixed(2) } : p)))}
                >
                  Exact total
                </button>
              </div>

              <Field label="Notes">
                <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional note on receipt" />
              </Field>

              <div className="totals">
                <div className="row"><span>Subtotal</span><span>{fmt(subtotal)}</span></div>
                <div className="row"><span>Discounts</span><span>−{fmt(discountTotal)}</span></div>
                <div className="row"><span>VAT ({(taxRate * 100).toFixed(0)}%)</span><span>{fmt(tax)}</span></div>
                <div className="row grand"><span>Total</span><span>{fmt(total)}</span></div>
                <div className="row">
                  <span>Tendered</span>
                  <span>{fmt(paidAmount)} {paidAmount >= total - 0.01 && total > 0 ? '✓' : paidAmount > 0 ? `(short ${fmt(total - paidAmount)})` : ''}</span>
                </div>
              </div>

              <ErrorText error={error} />
              <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                <button className="btn primary" style={{ flex: 1, justifyContent: 'center' }} disabled={busy || !cart.length} onClick={() => checkout('completed')}>
                  {busy ? 'Saving…' : `Complete sale · ${fmt(total)}`}
                </button>
                <button className="btn ghost" disabled={busy || !cart.length} onClick={() => checkout('draft')}>
                  Save draft
                </button>
              </div>
              {paidAmount < total - 0.01 && cart.length > 0 && (
                <div className="chart-note">No/partial payment entered — the sale will be marked <strong style={{ color: 'var(--bad)' }}>UNPAID</strong> (you can toggle it later in Sales).</div>
              )}
            </div>
          </div>
        </div>
      </div>

      {done && (
        <Modal title={`Sale ${done.number} completed`} onClose={() => setDone(null)}
          footer={
            <>
              <button className="btn ghost" onClick={() => setDone(null)}>Close</button>
              <button className="btn" onClick={() => window.print()}>🖨 Print receipt</button>
              <a
                className="btn primary"
                href={`mailto:?subject=Receipt ${done.number} — AFUR Import PLC&body=${encodeURIComponent(receiptText(done))}`}
              >
                ✉ Email receipt
              </a>
            </>
          }
        >
          <Receipt sale={done} />
        </Modal>
      )}
    </div>
  );
}

function receiptText(sale) {
  const lines = [
    'AFUR Import PLC — Auto Glass',
    `Receipt: ${sale.number}`,
    `Date: ${new Date(sale.date).toLocaleString()}`,
    `Customer: ${sale.customerName}`,
    '------------------------------',
    ...sale.items.map((it) => `${it.name} x${it.qty} @ ${fmt(it.unitPrice)} = ${fmt(it.qty * it.unitPrice)}`),
    '------------------------------',
    `Subtotal: ${fmt(sale.subtotal)}`,
    `Discount: ${fmt(sale.discountTotal)}`,
    `VAT: ${fmt(sale.tax)}`,
    `TOTAL: ${fmt(sale.total)}`,
    `Status: ${sale.paid ? 'PAID' : 'UNPAID'}`,
    'Thank you for your business!',
  ];
  return lines.join('\n');
}
