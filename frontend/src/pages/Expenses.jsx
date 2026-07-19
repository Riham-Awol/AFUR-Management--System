import React, { useEffect, useState } from 'react';
import { api, fmt, fmtDate, PAY_METHODS } from '../api';
import { Modal, Field, Empty, ErrorText } from '../components/ui';

const CATS = ['Rent', 'Utilities', 'Wages', 'Transport', 'Marketing', 'Maintenance', 'Tax', 'Other'];

export default function Expenses() {
  const [expenses, setExpenses] = useState([]);
  const [category, setCategory] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [error, setError] = useState('');
  const [form, setForm] = useState(null);

  async function load() {
    try {
      const params = new URLSearchParams();
      if (category) params.set('category', category);
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      setExpenses(await api(`/expenses?${params}`));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, from, to]);

  async function remove(x) {
    if (!window.confirm(`Delete expense "${x.description}"?`)) return;
    try {
      await api(`/expenses/${x._id}`, { method: 'DELETE' });
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  const total = expenses.reduce((t, e) => t + e.amount, 0);

  return (
    <div>
      <div className="page-head">
        <h1>Expenses</h1>
        <div className="actions">
          <button className="btn primary" onClick={() => setForm({ date: new Date().toISOString().slice(0, 10), category: 'Other', description: '', amount: '', paymentMethod: 'Cash' })}>
            + Add expense
          </button>
        </div>
      </div>

      <div className="filters">
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {CATS.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        <span className="muted small" style={{ marginLeft: 'auto' }}>
          {expenses.length} expenses · total <strong>{fmt(total)}</strong>
        </span>
      </div>

      <ErrorText error={error} />
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Date</th><th>Category</th><th>Description</th><th>Method</th><th className="num">Amount</th><th /></tr>
            </thead>
            <tbody>
              {expenses.map((x) => (
                <tr key={x._id}>
                  <td className="small">{fmtDate(x.date)}</td>
                  <td><span className="badge info">{x.category}</span></td>
                  <td>{x.description}</td>
                  <td className="small">{x.paymentMethod}</td>
                  <td className="num" style={{ color: 'var(--bad)', fontWeight: 700 }}>−{fmt(x.amount)}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button className="btn small ghost" onClick={() => setForm({ ...x, date: x.date.slice(0, 10) })}>Edit</button>{' '}
                    <button className="btn small danger" onClick={() => remove(x)}>✕</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!expenses.length && <Empty>No expenses recorded for this period.</Empty>}
        </div>
      </div>

      {form && (
        <ExpenseForm form={form} setForm={setForm} onSaved={() => { setForm(null); load(); }} />
      )}
    </div>
  );
}

function ExpenseForm({ form, setForm, onSaved }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function save() {
    setBusy(true);
    setError('');
    try {
      const body = { ...form, amount: Number(form.amount) };
      if (form._id) await api(`/expenses/${form._id}`, { method: 'PUT', body });
      else await api('/expenses', { method: 'POST', body });
      onSaved();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <Modal
      title={form._id ? 'Edit expense' : 'Add expense'}
      onClose={() => setForm(null)}
      footer={
        <>
          <button className="btn ghost" onClick={() => setForm(null)}>Cancel</button>
          <button className="btn primary" onClick={save} disabled={busy || !form.description || !form.amount}>Save</button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Date"><input type="date" value={form.date} onChange={set('date')} /></Field>
        <Field label="Category">
          <select value={form.category} onChange={set('category')}>
            {CATS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Description *" wide><input value={form.description} onChange={set('description')} placeholder="Shop rent — July" /></Field>
        <Field label="Amount *"><input type="number" min="0" step="0.01" value={form.amount} onChange={set('amount')} /></Field>
        <Field label="Paid via">
          <select value={form.paymentMethod} onChange={set('paymentMethod')}>
            {PAY_METHODS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </Field>
      </div>
      <ErrorText error={error} />
    </Modal>
  );
}
