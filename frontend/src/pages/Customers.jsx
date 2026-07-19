import React, { useEffect, useState } from 'react';
import { api, fmt, fmtDateTime } from '../api';
import { Modal, Field, Empty, ErrorText, PaidBadge } from '../components/ui';

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const [form, setForm] = useState(null);
  const [history, setHistory] = useState(null);

  async function load() {
    try {
      setCustomers(await api(`/customers?q=${encodeURIComponent(q)}`));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function showHistory(c) {
    try {
      const h = await api(`/customers/${c._id}/history`);
      setHistory({ customer: c, ...h });
    } catch (e) {
      setError(e.message);
    }
  }

  async function remove(c) {
    if (!window.confirm(`Delete customer "${c.name}"? Their sales are kept.`)) return;
    try {
      await api(`/customers/${c._id}`, { method: 'DELETE' });
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div>
      <div className="page-head">
        <h1>Customers</h1>
        <div className="actions">
          <button className="btn primary" onClick={() => setForm({ name: '', phone: '', email: '', address: '', notes: '' })}>+ Add customer</button>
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
              <tr><th>Name</th><th>Phone</th><th>Email</th><th>Address</th><th /></tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c._id}>
                  <td><strong>{c.name}</strong></td>
                  <td className="small">{c.phone || '—'}</td>
                  <td className="small">{c.email || '—'}</td>
                  <td className="small">{c.address || '—'}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button className="btn small ghost" onClick={() => showHistory(c)}>Purchase history</button>{' '}
                    <button className="btn small ghost" onClick={() => setForm({ ...c })}>Edit</button>{' '}
                    <button className="btn small danger" onClick={() => remove(c)}>✕</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!customers.length && <Empty>No customers yet.</Empty>}
        </div>
      </div>

      {form && <PartyForm kind="customers" form={form} setForm={setForm} onSaved={() => { setForm(null); load(); }} />}

      {history && (
        <Modal wide title={`${history.customer.name} — history`} onClose={() => setHistory(null)}>
          <div className="stat-row">
            <div className="stat"><div className="label">Total spent</div><div className="value">{fmt(history.totalSpent)}</div></div>
            <div className="stat"><div className="label">Visits</div><div className="value">{history.visits}</div></div>
            <div className="stat"><div className="label">Top item</div><div className="value" style={{ fontSize: 15 }}>{history.itemsBought[0]?.name || '—'}</div></div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>No.</th><th>Date</th><th>Items</th><th className="num">Total</th><th>Status</th></tr>
              </thead>
              <tbody>
                {history.sales.map((s) => (
                  <tr key={s._id}>
                    <td>{s.number}</td>
                    <td className="small">{fmtDateTime(s.date)}</td>
                    <td className="small">{s.items.map((it) => `${it.name} ×${it.qty}`).join(', ')}</td>
                    <td className="num">{fmt(s.total)}</td>
                    <td>{s.status === 'draft' ? <span className="badge draft">DRAFT</span> : <PaidBadge paid={s.paid} onToggle={() => {}} busy />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!history.sales.length && <Empty>No purchases yet</Empty>}
          </div>
        </Modal>
      )}
    </div>
  );
}

export function PartyForm({ kind, form, setForm, onSaved, extraFields }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function save() {
    setBusy(true);
    setError('');
    try {
      if (form._id) await api(`/${kind}/${form._id}`, { method: 'PUT', body: form });
      else await api(`/${kind}`, { method: 'POST', body: form });
      onSaved();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <Modal
      title={form._id ? `Edit — ${form.name}` : 'Add new'}
      onClose={() => setForm(null)}
      footer={
        <>
          <button className="btn ghost" onClick={() => setForm(null)}>Cancel</button>
          <button className="btn primary" onClick={save} disabled={busy || !form.name}>Save</button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Name *"><input value={form.name} onChange={set('name')} /></Field>
        <Field label="Phone"><input value={form.phone || ''} onChange={set('phone')} /></Field>
        {'email' in form && <Field label="Email"><input value={form.email || ''} onChange={set('email')} /></Field>}
        {'address' in form && <Field label="Address"><input value={form.address || ''} onChange={set('address')} /></Field>}
        {extraFields && extraFields(form, set)}
        {'notes' in form && <Field label="Notes" wide><input value={form.notes || ''} onChange={set('notes')} /></Field>}
      </div>
      <ErrorText error={error} />
    </Modal>
  );
}
