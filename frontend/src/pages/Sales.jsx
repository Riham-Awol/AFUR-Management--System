import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, fmt, fmtDateTime, PAY_METHODS } from '../api';
import { Modal, Field, PaidBadge, Empty, ErrorText } from '../components/ui';
import Receipt from '../components/Receipt';

export default function Sales() {
  const [sales, setSales] = useState([]);
  const [tab, setTab] = useState('completed'); // completed | draft | all-unpaid
  const [q, setQ] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [error, setError] = useState('');
  const [view, setView] = useState(null); // sale for receipt modal
  const [payFor, setPayFor] = useState(null); // sale for add-payment modal
  const [busyId, setBusyId] = useState(null);
  const navigate = useNavigate();

  async function load() {
    try {
      const params = new URLSearchParams();
      if (tab === 'draft') params.set('status', 'draft');
      else if (tab === 'unpaid') {
        params.set('status', 'completed');
        params.set('paid', 'false');
      } else params.set('status', 'completed');
      if (q) params.set('q', q);
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      setSales(await api(`/sales?${params}`));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, from, to]);

  async function togglePaid(sale) {
    setBusyId(sale._id);
    try {
      const updated = await api(`/sales/${sale._id}/paid`, { method: 'PATCH', body: { paid: !sale.paid } });
      setSales((ss) => ss.map((s) => (s._id === sale._id ? updated : s)));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  async function voidSale(sale) {
    const isDraft = sale.status === 'draft';
    if (!window.confirm(isDraft ? `Delete draft ${sale.number}?` : `Void sale ${sale.number}? Stock will be returned.`)) return;
    try {
      await api(`/sales/${sale._id}`, { method: 'DELETE' });
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  const totalShown = sales.reduce((t, s) => t + s.total, 0);

  return (
    <div>
      <div className="page-head">
        <h1>Sales</h1>
        <div className="actions">
          <button className="btn primary" onClick={() => navigate('/pos')}>+ New Sale</button>
        </div>
      </div>

      <div className="filters">
        {[
          ['completed', 'Completed'],
          ['unpaid', 'Unpaid only'],
          ['draft', 'Drafts'],
        ].map(([k, label]) => (
          <button key={k} className={`btn small ${tab === k ? '' : 'ghost'}`} onClick={() => setTab(k)}>
            {label}
          </button>
        ))}
        <input placeholder="Search number, customer, item…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} />
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        <button className="btn small ghost" onClick={load}>Search</button>
        <span className="muted small" style={{ marginLeft: 'auto' }}>
          {sales.length} sales · total <strong>{fmt(totalShown)}</strong>
        </span>
      </div>

      <ErrorText error={error} />
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>No.</th>
                <th>Date</th>
                <th>Customer</th>
                <th>Items</th>
                <th className="num">Total</th>
                <th>Payment</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {sales.map((s) => (
                <tr key={s._id}>
                  <td><strong>{s.number}</strong>{s.staffName && <div className="muted small">by {s.staffName}</div>}</td>
                  <td className="small">{fmtDateTime(s.date)}</td>
                  <td>{s.customerName}</td>
                  <td className="small">
                    {s.items.slice(0, 2).map((it) => `${it.name} ×${it.qty}`).join(', ')}
                    {s.items.length > 2 && <span className="muted"> +{s.items.length - 2} more</span>}
                  </td>
                  <td className="num"><strong>{fmt(s.total)}</strong></td>
                  <td className="small">{s.payments.map((p) => `${p.method} ${fmt(p.amount)}`).join(' + ') || '—'}</td>
                  <td>
                    {s.status === 'draft' ? (
                      <span className="badge draft">DRAFT</span>
                    ) : (
                      <PaidBadge paid={s.paid} busy={busyId === s._id} onToggle={() => togglePaid(s)} />
                    )}
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button className="btn small ghost" onClick={() => setView(s)}>Receipt</button>{' '}
                    {!s.paid && s.status === 'completed' && (
                      <button className="btn small ghost" onClick={() => setPayFor(s)}>+ Payment</button>
                    )}{' '}
                    <button className="btn small danger" onClick={() => voidSale(s)}>
                      {s.status === 'draft' ? 'Delete' : 'Void'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!sales.length && <Empty>No sales found for this filter</Empty>}
        </div>
      </div>

      {view && (
        <Modal
          title={`Receipt ${view.number}`}
          onClose={() => setView(null)}
          footer={
            <>
              <button className="btn ghost" onClose={() => setView(null)} onClick={() => setView(null)}>Close</button>
              <button className="btn" onClick={() => window.print()}>🖨 Print</button>
            </>
          }
        >
          <Receipt sale={view} />
        </Modal>
      )}

      {payFor && (
        <AddPayment
          sale={payFor}
          onClose={() => setPayFor(null)}
          onSaved={(updated) => {
            setSales((ss) => ss.map((s) => (s._id === updated._id ? updated : s)));
            setPayFor(null);
          }}
        />
      )}
    </div>
  );
}

function AddPayment({ sale, onClose, onSaved }) {
  const paidSoFar = sale.payments.reduce((t, p) => t + p.amount, 0);
  const remaining = Math.max(0, sale.total - paidSoFar);
  const [method, setMethod] = useState('Cash');
  const [amount, setAmount] = useState(remaining.toFixed(2));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      const updated = await api(`/sales/${sale._id}/payments`, {
        method: 'POST',
        body: { method, amount: Number(amount) },
      });
      onSaved(updated);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <Modal
      title={`Record payment — ${sale.number}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn primary" onClick={save} disabled={busy}>Save payment</button>
        </>
      }
    >
      <p className="small muted">
        Total {fmt(sale.total)} · paid so far {fmt(paidSoFar)} · remaining <strong>{fmt(remaining)}</strong>
      </p>
      <div className="form-grid">
        <Field label="Method">
          <select value={method} onChange={(e) => setMethod(e.target.value)}>
            {PAY_METHODS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </Field>
        <Field label="Amount">
          <input type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
      </div>
      <ErrorText error={error} />
    </Modal>
  );
}
