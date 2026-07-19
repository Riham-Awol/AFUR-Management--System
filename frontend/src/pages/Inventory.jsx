import React, { useEffect, useState } from 'react';
import { api, fmt, fmtDateTime, CATEGORIES } from '../api';
import { Modal, Field, Empty, ErrorText } from '../components/ui';

const emptyForm = {
  code: '', name: '', category: CATEGORIES[0], vehicle: '',
  costPrice: '', sellPrice: '', stock: '', reorderLevel: 3, location: 'Main Store', notes: '',
};

export default function Inventory() {
  const [products, setProducts] = useState([]);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState(null); // null | {..} (edit has _id)
  const [adjust, setAdjust] = useState(null); // product being adjusted
  const [history, setHistory] = useState(null); // {product, movements}

  async function load() {
    try {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (category) params.set('category', category);
      if (lowOnly) params.set('lowStock', 'true');
      setProducts(await api(`/products?${params}`));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, lowOnly]);

  async function remove(p) {
    if (!window.confirm(`Remove "${p.name}" from the catalog? Sales history is kept.`)) return;
    try {
      await api(`/products/${p._id}`, { method: 'DELETE' });
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  async function showHistory(p) {
    try {
      const movements = await api(`/products/${p._id}/movements`);
      setHistory({ product: p, movements });
    } catch (e) {
      setError(e.message);
    }
  }

  const stockValue = products.reduce((t, p) => t + p.stock * p.costPrice, 0);

  return (
    <div>
      <div className="page-head">
        <h1>Inventory</h1>
        <div className="actions">
          <button className="btn primary" onClick={() => setForm({ ...emptyForm })}>+ Add product</button>
        </div>
      </div>

      <div className="filters">
        <input placeholder="Search code, name, vehicle…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} style={{ minWidth: 220 }} />
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <button className={`btn small ${lowOnly ? '' : 'ghost'}`} onClick={() => setLowOnly(!lowOnly)}>
          ⚠ Low stock only
        </button>
        <button className="btn small ghost" onClick={load}>Search</button>
        <span className="muted small" style={{ marginLeft: 'auto' }}>
          {products.length} products · stock value <strong>{fmt(stockValue)}</strong> (at cost)
        </span>
      </div>

      <ErrorText error={error} />
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Product</th>
                <th>Category</th>
                <th>Vehicle</th>
                <th className="num">Cost</th>
                <th className="num">Price</th>
                <th className="num">Stock</th>
                <th>Location</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p._id}>
                  <td className="small"><strong>{p.code}</strong></td>
                  <td>{p.name}</td>
                  <td className="small">{p.category}</td>
                  <td className="small">{p.vehicle || '—'}</td>
                  <td className="num">{fmt(p.costPrice)}</td>
                  <td className="num"><strong>{fmt(p.sellPrice)}</strong></td>
                  <td className="num">
                    <span className={`badge ${p.stock <= 0 ? 'low' : p.stock <= p.reorderLevel ? 'draft' : 'ok'}`}>
                      {p.stock}
                    </span>
                  </td>
                  <td className="small">{p.location}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button className="btn small ghost" onClick={() => setAdjust(p)}>± Stock</button>{' '}
                    <button className="btn small ghost" onClick={() => showHistory(p)}>History</button>{' '}
                    <button className="btn small ghost" onClick={() => setForm({ ...p })}>Edit</button>{' '}
                    <button className="btn small danger" onClick={() => remove(p)}>✕</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!products.length && <Empty>No products yet — add your first windshield above.</Empty>}
        </div>
      </div>

      {form && (
        <ProductForm
          form={form}
          setForm={setForm}
          onSaved={() => {
            setForm(null);
            load();
          }}
        />
      )}
      {adjust && (
        <AdjustStock
          product={adjust}
          onClose={() => setAdjust(null)}
          onSaved={() => {
            setAdjust(null);
            load();
          }}
        />
      )}
      {history && (
        <Modal wide title={`Stock history — ${history.product.name}`} onClose={() => setHistory(null)}>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Date</th><th>Type</th><th className="num">Qty</th><th>Ref</th><th>Note</th></tr>
              </thead>
              <tbody>
                {history.movements.map((m) => (
                  <tr key={m._id}>
                    <td className="small">{fmtDateTime(m.createdAt)}</td>
                    <td><span className={`badge ${m.qty >= 0 ? 'ok' : 'info'}`}>{m.type}</span></td>
                    <td className="num" style={{ color: m.qty >= 0 ? 'var(--good)' : 'var(--bad)', fontWeight: 700 }}>
                      {m.qty > 0 ? `+${m.qty}` : m.qty}
                    </td>
                    <td className="small">{m.refNumber || '—'}</td>
                    <td className="small">{m.note || (m.toLocation ? `→ ${m.toLocation}` : '—')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!history.movements.length && <Empty>No movements recorded</Empty>}
          </div>
        </Modal>
      )}
    </div>
  );
}

function ProductForm({ form, setForm, onSaved }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const isEdit = !!form._id;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function save() {
    setBusy(true);
    setError('');
    try {
      const body = {
        ...form,
        costPrice: Number(form.costPrice) || 0,
        sellPrice: Number(form.sellPrice) || 0,
        stock: Number(form.stock) || 0,
        reorderLevel: Number(form.reorderLevel) || 0,
      };
      if (isEdit) await api(`/products/${form._id}`, { method: 'PUT', body });
      else await api('/products', { method: 'POST', body });
      onSaved();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <Modal
      title={isEdit ? `Edit — ${form.name}` : 'Add product'}
      onClose={() => setForm(null)}
      footer={
        <>
          <button className="btn ghost" onClick={() => setForm(null)}>Cancel</button>
          <button className="btn primary" onClick={save} disabled={busy || !form.code || !form.name}>
            {busy ? 'Saving…' : 'Save product'}
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Code / SKU *"><input value={form.code} onChange={set('code')} placeholder="FW-COR-01" /></Field>
        <Field label="Category *">
          <select value={form.category} onChange={set('category')}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Name *" wide><input value={form.name} onChange={set('name')} placeholder="Front Windshield — Toyota Corolla" /></Field>
        <Field label="Vehicle / fits"><input value={form.vehicle || ''} onChange={set('vehicle')} placeholder="Toyota Corolla 2014-2019" /></Field>
        <Field label="Location"><input value={form.location || ''} onChange={set('location')} /></Field>
        <Field label="Cost price *"><input type="number" min="0" step="0.01" value={form.costPrice} onChange={set('costPrice')} /></Field>
        <Field label="Selling price *"><input type="number" min="0" step="0.01" value={form.sellPrice} onChange={set('sellPrice')} /></Field>
        {!isEdit && (
          <Field label="Current stock (opening)"><input type="number" min="0" value={form.stock} onChange={set('stock')} /></Field>
        )}
        <Field label="Reorder level (low-stock alert)"><input type="number" min="0" value={form.reorderLevel} onChange={set('reorderLevel')} /></Field>
        <Field label="Notes" wide><input value={form.notes || ''} onChange={set('notes')} /></Field>
      </div>
      {isEdit && <p className="small muted">To change stock, use the ± Stock button (keeps the audit trail correct).</p>}
      <ErrorText error={error} />
    </Modal>
  );
}

function AdjustStock({ product, onClose, onSaved }) {
  const [mode, setMode] = useState('add'); // add | remove | transfer
  const [qty, setQty] = useState('');
  const [note, setNote] = useState('');
  const [toLocation, setToLocation] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setError('');
    try {
      const n = Math.abs(Number(qty) || 0);
      if (!n && mode !== 'transfer') throw new Error('Enter a quantity');
      await api(`/products/${product._id}/adjust`, {
        method: 'POST',
        body: {
          qty: mode === 'remove' ? -n : mode === 'transfer' ? 0 : n,
          type: mode === 'transfer' ? 'transfer' : 'adjustment',
          note,
          fromLocation: product.location,
          toLocation: mode === 'transfer' ? toLocation : undefined,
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
      title={`Stock — ${product.name} (now ${product.stock})`}
      onClose={onClose}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn primary" onClick={save} disabled={busy}>Apply</button>
        </>
      }
    >
      <div className="filters">
        {[
          ['add', '+ Add stock'],
          ['remove', '− Remove stock'],
          ['transfer', '⇄ Transfer location'],
        ].map(([k, label]) => (
          <button key={k} className={`btn small ${mode === k ? '' : 'ghost'}`} onClick={() => setMode(k)}>
            {label}
          </button>
        ))}
      </div>
      {mode !== 'transfer' ? (
        <Field label="Quantity">
          <input type="number" min="0" value={qty} onChange={(e) => setQty(e.target.value)} autoFocus />
        </Field>
      ) : (
        <Field label={`Move from "${product.location}" to`}>
          <input value={toLocation} onChange={(e) => setToLocation(e.target.value)} placeholder="Warehouse 2" autoFocus />
        </Field>
      )}
      <Field label="Reason / note">
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={mode === 'remove' ? 'Broken in handling…' : 'Stock count correction…'} />
      </Field>
      <ErrorText error={error} />
    </Modal>
  );
}
