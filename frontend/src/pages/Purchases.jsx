import React, { useEffect, useState } from 'react';
import { api, fmt, fmtDate } from '../api';
import { Modal, Field, PaidBadge, Empty, ErrorText } from '../components/ui';

export default function Purchases() {
  const [purchases, setPurchases] = useState([]);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState(null);

  async function load() {
    try {
      const params = new URLSearchParams();
      if (status) params.set('status', status);
      setPurchases(await api(`/purchases?${params}`));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  async function receive(p) {
    if (!window.confirm(`Receive ${p.number}? Stock will be added to inventory.`)) return;
    setBusyId(p._id);
    try {
      await api(`/purchases/${p._id}/receive`, { method: 'POST' });
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  async function togglePaid(p) {
    setBusyId(p._id);
    try {
      const updated = await api(`/purchases/${p._id}/paid`, { method: 'PATCH', body: { paid: !p.paid } });
      setPurchases((ps) => ps.map((x) => (x._id === p._id ? updated : x)));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  async function cancel(p) {
    if (!window.confirm(`Cancel PO ${p.number}?`)) return;
    try {
      await api(`/purchases/${p._id}`, { method: 'DELETE' });
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div>
      <div className="page-head">
        <h1>Purchases / Stock In</h1>
        <div className="actions">
          <button className="btn primary" onClick={() => setCreating(true)}>+ New purchase</button>
        </div>
      </div>

      <div className="filters">
        {[
          ['', 'All'],
          ['ordered', 'Ordered (pending)'],
          ['received', 'Received'],
          ['cancelled', 'Cancelled'],
        ].map(([k, label]) => (
          <button key={k} className={`btn small ${status === k ? '' : 'ghost'}`} onClick={() => setStatus(k)}>
            {label}
          </button>
        ))}
      </div>

      <ErrorText error={error} />
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>No.</th>
                <th>Date</th>
                <th>Supplier</th>
                <th>Items</th>
                <th className="num">Total</th>
                <th>Status</th>
                <th>Paid</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {purchases.map((p) => (
                <tr key={p._id}>
                  <td><strong>{p.number}</strong></td>
                  <td className="small">{fmtDate(p.date)}</td>
                  <td>{p.supplierName || '—'}</td>
                  <td className="small">
                    {p.items.slice(0, 2).map((it) => `${it.name} ×${it.qty}`).join(', ')}
                    {p.items.length > 2 && <span className="muted"> +{p.items.length - 2} more</span>}
                  </td>
                  <td className="num"><strong>{fmt(p.total)}</strong></td>
                  <td>
                    <span className={`badge ${p.status === 'received' ? 'ok' : p.status === 'cancelled' ? 'low' : 'draft'}`}>
                      {p.status.toUpperCase()}
                    </span>
                  </td>
                  <td><PaidBadge paid={p.paid} busy={busyId === p._id} onToggle={() => togglePaid(p)} /></td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    {p.status === 'ordered' && (
                      <>
                        <button className="btn small" onClick={() => receive(p)} disabled={busyId === p._id}>
                          ✓ Receive stock
                        </button>{' '}
                        <button className="btn small danger" onClick={() => cancel(p)}>Cancel</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!purchases.length && <Empty>No purchases yet — create a purchase order to add stock.</Empty>}
        </div>
      </div>

      {creating && (
        <PurchaseForm
          onClose={() => setCreating(false)}
          onSaved={() => {
            setCreating(false);
            load();
          }}
        />
      )}
    </div>
  );
}

function PurchaseForm({ onClose, onSaved }) {
  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [supplier, setSupplier] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [items, setItems] = useState([]);
  const [pick, setPick] = useState('');
  const [receiveNow, setReceiveNow] = useState(true);
  const [paid, setPaid] = useState(false);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api('/products').then(setProducts).catch(() => {});
    api('/suppliers').then(setSuppliers).catch(() => {});
  }, []);

  function addItem(id) {
    const p = products.find((x) => x._id === id);
    if (!p || items.some((it) => it.product === id)) return;
    setItems((its) => [...its, { product: p._id, name: p.name, code: p.code, qty: 1, unitCost: p.costPrice }]);
    setPick('');
  }
  const update = (i, patch) => setItems((its) => its.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const total = items.reduce((t, it) => t + (Number(it.qty) || 0) * (Number(it.unitCost) || 0), 0);

  async function save() {
    if (!items.length) return setError('Add at least one item');
    setBusy(true);
    setError('');
    try {
      await api('/purchases', {
        method: 'POST',
        body: {
          supplier: supplier || undefined,
          supplierName: supplier ? undefined : supplierName,
          items: items.map((it) => ({ product: it.product, qty: Number(it.qty), unitCost: Number(it.unitCost) })),
          status: receiveNow ? 'received' : 'ordered',
          paid,
          notes,
        },
      });
      onSaved();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <Modal
      wide
      title="New purchase / stock in"
      onClose={onClose}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn primary" onClick={save} disabled={busy}>
            {busy ? 'Saving…' : receiveNow ? `Save & add to stock · ${fmt(total)}` : `Save purchase order · ${fmt(total)}`}
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Supplier">
          <select value={supplier} onChange={(e) => setSupplier(e.target.value)}>
            <option value="">— one-time / none —</option>
            {suppliers.map((s) => (
              <option key={s._id} value={s._id}>{s.name}</option>
            ))}
          </select>
        </Field>
        {!supplier && (
          <Field label="Supplier name (free text)">
            <input value={supplierName} onChange={(e) => setSupplierName(e.target.value)} />
          </Field>
        )}
        <Field label="Add product" wide>
          <select value={pick} onChange={(e) => addItem(e.target.value)}>
            <option value="">— select a product to add —</option>
            {products.map((p) => (
              <option key={p._id} value={p._id}>
                {p.code} — {p.name} (stock {p.stock})
              </option>
            ))}
          </select>
        </Field>
      </div>

      {items.length > 0 && (
        <div className="table-wrap" style={{ marginBottom: 12 }}>
          <table>
            <thead>
              <tr><th>Item</th><th style={{ width: 90 }}>Qty</th><th style={{ width: 120 }}>Unit cost</th><th className="num">Line total</th><th /></tr>
            </thead>
            <tbody>
              {items.map((it, i) => (
                <tr key={it.product}>
                  <td>{it.name}</td>
                  <td><input type="number" min="1" value={it.qty} onChange={(e) => update(i, { qty: e.target.value })} /></td>
                  <td><input type="number" min="0" step="0.01" value={it.unitCost} onChange={(e) => update(i, { unitCost: e.target.value })} /></td>
                  <td className="num">{fmt((Number(it.qty) || 0) * (Number(it.unitCost) || 0))}</td>
                  <td>
                    <button className="x" style={{ background: 'none', border: 'none', color: 'var(--bad)', cursor: 'pointer' }}
                      onClick={() => setItems((its) => its.filter((_, j) => j !== i))}>✕</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="form-grid">
        <Field label="Stock handling">
          <select value={receiveNow ? 'now' : 'po'} onChange={(e) => setReceiveNow(e.target.value === 'now')}>
            <option value="now">Received — add to stock now</option>
            <option value="po">Purchase order — receive later</option>
          </select>
        </Field>
        <Field label="Payment">
          <select value={paid ? 'paid' : 'unpaid'} onChange={(e) => setPaid(e.target.value === 'paid')}>
            <option value="unpaid">Unpaid (owe supplier)</option>
            <option value="paid">Paid</option>
          </select>
        </Field>
        <Field label="Notes" wide><input value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      </div>
      <ErrorText error={error} />
    </Modal>
  );
}
