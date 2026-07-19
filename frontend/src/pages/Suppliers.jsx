import React, { useEffect, useState } from 'react';
import { api, fmt, fmtDate } from '../api';
import { Modal, Field, Empty, ErrorText } from '../components/ui';
import { PartyForm } from './Customers';

export default function Suppliers() {
  const [suppliers, setSuppliers] = useState([]);
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const [form, setForm] = useState(null);
  const [history, setHistory] = useState(null);

  async function load() {
    try {
      setSuppliers(await api(`/suppliers?q=${encodeURIComponent(q)}`));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function showHistory(s) {
    try {
      const h = await api(`/suppliers/${s._id}/history`);
      setHistory({ supplier: s, ...h });
    } catch (e) {
      setError(e.message);
    }
  }

  async function remove(s) {
    if (!window.confirm(`Delete supplier "${s.name}"?`)) return;
    try {
      await api(`/suppliers/${s._id}`, { method: 'DELETE' });
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div>
      <div className="page-head">
        <h1>Suppliers</h1>
        <div className="actions">
          <button className="btn primary" onClick={() => setForm({ name: '', contactPerson: '', phone: '', email: '', address: '', paymentTerms: '', notes: '' })}>
            + Add supplier
          </button>
        </div>
      </div>

      <div className="filters">
        <input placeholder="Search name, phone, email…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} style={{ minWidth: 240 }} />
        <button className="btn small ghost" onClick={load}>Search</button>
      </div>

      <ErrorText error={error} />
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Name</th><th>Contact</th><th>Phone</th><th>Payment terms</th><th /></tr>
            </thead>
            <tbody>
              {suppliers.map((s) => (
                <tr key={s._id}>
                  <td><strong>{s.name}</strong></td>
                  <td className="small">{s.contactPerson || '—'}</td>
                  <td className="small">{s.phone || '—'}</td>
                  <td className="small">{s.paymentTerms || '—'}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button className="btn small ghost" onClick={() => showHistory(s)}>Purchase history</button>{' '}
                    <button className="btn small ghost" onClick={() => setForm({ ...s })}>Edit</button>{' '}
                    <button className="btn small danger" onClick={() => remove(s)}>✕</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!suppliers.length && <Empty>No suppliers yet.</Empty>}
        </div>
      </div>

      {form && (
        <PartyForm
          kind="suppliers"
          form={form}
          setForm={setForm}
          onSaved={() => { setForm(null); load(); }}
          extraFields={(f, set) => (
            <>
              <Field label="Contact person"><input value={f.contactPerson || ''} onChange={set('contactPerson')} /></Field>
              <Field label="Payment terms"><input value={f.paymentTerms || ''} onChange={set('paymentTerms')} placeholder="Net 30" /></Field>
            </>
          )}
        />
      )}

      {history && (
        <Modal wide title={`${history.supplier.name} — purchases`} onClose={() => setHistory(null)}>
          <div className="stat-row">
            <div className="stat"><div className="label">Total bought</div><div className="value">{fmt(history.totalBought)}</div></div>
            <div className="stat"><div className="label">Orders</div><div className="value">{history.orders}</div></div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>No.</th><th>Date</th><th>Items</th><th className="num">Total</th><th>Status</th></tr>
              </thead>
              <tbody>
                {history.purchases.map((p) => (
                  <tr key={p._id}>
                    <td>{p.number}</td>
                    <td className="small">{fmtDate(p.date)}</td>
                    <td className="small">{p.items.map((it) => `${it.name} ×${it.qty}`).join(', ')}</td>
                    <td className="num">{fmt(p.total)}</td>
                    <td><span className={`badge ${p.status === 'received' ? 'ok' : 'draft'}`}>{p.status.toUpperCase()}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!history.purchases.length && <Empty>No purchases yet</Empty>}
          </div>
        </Modal>
      )}
    </div>
  );
}
