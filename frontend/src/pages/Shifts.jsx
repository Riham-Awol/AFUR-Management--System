import React, { useEffect, useState } from 'react';
import { api, fmt, fmtDateTime } from '../api';
import { Modal, Field, Empty, ErrorText } from '../components/ui';

export default function Shifts() {
  const [shifts, setShifts] = useState([]);
  const [open, setOpen] = useState(null);
  const [staff, setStaff] = useState([]);
  const [error, setError] = useState('');
  const [opening, setOpening] = useState(false);
  const [closing, setClosing] = useState(false);

  async function load() {
    try {
      const [list, openShift, staffList] = await Promise.all([
        api('/shifts'),
        api('/shifts/open'),
        api('/staff'),
      ]);
      setShifts(list);
      setOpen(openShift);
      setStaff(staffList);
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
  }, []);

  return (
    <div>
      <div className="page-head">
        <h1>Cash Drawer / Shifts</h1>
        <div className="actions">
          {open ? (
            <button className="btn primary" onClick={() => setClosing(true)}>Close shift</button>
          ) : (
            <button className="btn primary" onClick={() => setOpening(true)}>Open shift</button>
          )}
        </div>
      </div>

      {open && (
        <div className="stat-row">
          <div className="stat accent">
            <div className="label">Shift open</div>
            <div className="value" style={{ fontSize: 16 }}>{open.staffName || 'Unassigned'}</div>
            <div className="hint">since {fmtDateTime(open.openedAt)}</div>
          </div>
          <div className="stat">
            <div className="label">Opening cash</div>
            <div className="value">{fmt(open.openingCash)}</div>
          </div>
        </div>
      )}

      <ErrorText error={error} />
      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Staff</th><th>Opened</th><th>Closed</th>
                <th className="num">Opening</th><th className="num">Expected</th><th className="num">Counted</th><th className="num">Difference</th>
              </tr>
            </thead>
            <tbody>
              {shifts.map((s) => (
                <tr key={s._id}>
                  <td>{s.staffName || '—'}</td>
                  <td className="small">{fmtDateTime(s.openedAt)}</td>
                  <td className="small">{s.closedAt ? fmtDateTime(s.closedAt) : <span className="badge ok">OPEN</span>}</td>
                  <td className="num">{fmt(s.openingCash)}</td>
                  <td className="num">{s.expectedCash != null ? fmt(s.expectedCash) : '—'}</td>
                  <td className="num">{s.closingCash != null ? fmt(s.closingCash) : '—'}</td>
                  <td className="num">
                    {s.difference != null ? (
                      <span style={{ color: s.difference === 0 ? 'var(--good)' : 'var(--bad)', fontWeight: 700 }}>
                        {s.difference > 0 ? '+' : ''}{fmt(s.difference)}
                      </span>
                    ) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!shifts.length && <Empty>No shifts yet — open a shift to start tracking the cash drawer.</Empty>}
        </div>
      </div>

      {opening && (
        <OpenShift staff={staff} onClose={() => setOpening(false)} onSaved={() => { setOpening(false); load(); }} />
      )}
      {closing && open && (
        <CloseShift shift={open} onClose={() => setClosing(false)} onSaved={() => { setClosing(false); load(); }} />
      )}
    </div>
  );
}

function OpenShift({ staff, onClose, onSaved }) {
  const [staffId, setStaffId] = useState('');
  const [openingCash, setOpeningCash] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      await api('/shifts/open', { method: 'POST', body: { staff: staffId || undefined, openingCash: Number(openingCash) || 0 } });
      onSaved();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Open shift"
      onClose={onClose}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn primary" onClick={save} disabled={busy}>Open drawer</button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Staff on shift">
          <select value={staffId} onChange={(e) => setStaffId(e.target.value)}>
            <option value="">—</option>
            {staff.map((s) => (
              <option key={s._id} value={s._id}>{s.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Opening cash in drawer">
          <input type="number" min="0" step="0.01" value={openingCash} onChange={(e) => setOpeningCash(e.target.value)} autoFocus />
        </Field>
      </div>
      <ErrorText error={error} />
    </Modal>
  );
}

function CloseShift({ shift, onClose, onSaved }) {
  const [closingCash, setClosingCash] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      await api(`/shifts/${shift._id}/close`, { method: 'POST', body: { closingCash: Number(closingCash) || 0, notes } });
      onSaved();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Close shift — count the drawer"
      onClose={onClose}
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn primary" onClick={save} disabled={busy}>Close shift</button>
        </>
      }
    >
      <p className="small muted">
        Expected cash is calculated automatically: opening cash + all cash payments recorded during the shift.
      </p>
      <div className="form-grid">
        <Field label="Cash counted at close *">
          <input type="number" min="0" step="0.01" value={closingCash} onChange={(e) => setClosingCash(e.target.value)} autoFocus />
        </Field>
        <Field label="Notes"><input value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      </div>
      <ErrorText error={error} />
    </Modal>
  );
}
