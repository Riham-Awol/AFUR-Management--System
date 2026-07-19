import React, { useEffect, useState } from 'react';
import { api, fmt, fmtDateTime } from '../api';
import { Modal, Field, Empty, ErrorText } from '../components/ui';
import { PartyForm } from './Customers';

export default function StaffPage() {
  const [staff, setStaff] = useState([]);
  const [error, setError] = useState('');
  const [form, setForm] = useState(null);
  const [perf, setPerf] = useState(null);

  async function load() {
    try {
      setStaff(await api('/staff'));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
  }, []);

  async function showPerf(s) {
    try {
      const from = new Date();
      from.setDate(1); // this month
      const h = await api(`/staff/${s._id}/performance?from=${from.toISOString().slice(0, 10)}`);
      setPerf({ staff: s, ...h });
    } catch (e) {
      setError(e.message);
    }
  }

  async function remove(s) {
    if (!window.confirm(`Delete staff "${s.name}"?`)) return;
    try {
      await api(`/staff/${s._id}`, { method: 'DELETE' });
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div>
      <div className="page-head">
        <h1>Staff</h1>
        <div className="actions">
          <button className="btn primary" onClick={() => setForm({ name: '', phone: '', role: 'Sales', commissionRate: 0 })}>+ Add staff</button>
        </div>
      </div>

      <ErrorText error={error} />
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Name</th><th>Role</th><th>Phone</th><th className="num">Commission %</th><th /></tr>
            </thead>
            <tbody>
              {staff.map((s) => (
                <tr key={s._id}>
                  <td><strong>{s.name}</strong></td>
                  <td className="small">{s.role}</td>
                  <td className="small">{s.phone || '—'}</td>
                  <td className="num">{s.commissionRate || 0}%</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button className="btn small ghost" onClick={() => showPerf(s)}>This month's sales</button>{' '}
                    <button className="btn small ghost" onClick={() => setForm({ ...s })}>Edit</button>{' '}
                    <button className="btn small danger" onClick={() => remove(s)}>✕</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!staff.length && <Empty>No staff yet — add your team to track who sells what.</Empty>}
        </div>
      </div>

      {form && (
        <PartyForm
          kind="staff"
          form={form}
          setForm={setForm}
          onSaved={() => { setForm(null); load(); }}
          extraFields={(f, set) => (
            <>
              <Field label="Role"><input value={f.role || ''} onChange={set('role')} placeholder="Sales / Fitter / Manager" /></Field>
              <Field label="Commission % of sales"><input type="number" min="0" step="0.1" value={f.commissionRate} onChange={set('commissionRate')} /></Field>
            </>
          )}
        />
      )}

      {perf && (
        <Modal wide title={`${perf.staff.name} — sales this month`} onClose={() => setPerf(null)}>
          <div className="stat-row">
            <div className="stat"><div className="label">Sales</div><div className="value">{perf.count}</div></div>
            <div className="stat"><div className="label">Revenue</div><div className="value">{fmt(perf.revenue)}</div></div>
            <div className="stat accent"><div className="label">Commission ({perf.staff.commissionRate || 0}%)</div><div className="value">{fmt(perf.commission)}</div></div>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>No.</th><th>Date</th><th>Customer</th><th className="num">Total</th></tr></thead>
              <tbody>
                {perf.sales.map((s) => (
                  <tr key={s._id}>
                    <td>{s.number}</td>
                    <td className="small">{fmtDateTime(s.date)}</td>
                    <td>{s.customerName}</td>
                    <td className="num">{fmt(s.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!perf.sales.length && <Empty>No sales this month</Empty>}
          </div>
        </Modal>
      )}
    </div>
  );
}
