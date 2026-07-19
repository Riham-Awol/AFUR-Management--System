import React, { useEffect, useState } from 'react';
import { Routes, Route, NavLink, Navigate } from 'react-router-dom';
import { getToken, setToken, getQueue, syncQueue } from './api';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import POS from './pages/POS';
import Inventory from './pages/Inventory';
import Sales from './pages/Sales';
import Purchases from './pages/Purchases';
import Expenses from './pages/Expenses';
import Customers from './pages/Customers';
import Suppliers from './pages/Suppliers';
import StaffPage from './pages/Staff';
import Shifts from './pages/Shifts';
import Reports from './pages/Reports';

const Icon = ({ d }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {d.map((p, i) => <path key={i} d={p} />)}
  </svg>
);

const NAV = [
  { to: '/', label: 'Dashboard', icon: ['M3 13h8V3H3zM13 21h8V11h-8zM13 3v4h8V3zM3 17v4h8v-4z'] },
  { to: '/pos', label: 'Point of Sale', icon: ['M6 6h15l-1.5 9h-12z', 'M6 6L5 2H2', 'M8 21a1 1 0 100-2 1 1 0 000 2z', 'M18 21a1 1 0 100-2 1 1 0 000 2z'] },
  { to: '/sales', label: 'Sales', icon: ['M3 3v18h18', 'M7 14l4-4 3 3 5-6'] },
  { to: '/inventory', label: 'Inventory', icon: ['M21 8l-9-5-9 5v8l9 5 9-5z', 'M3 8l9 5 9-5', 'M12 13v8'] },
  { to: '/purchases', label: 'Purchases', icon: ['M9 11V6a3 3 0 016 0v5', 'M5 9h14l1 12H4z'] },
  { to: '/expenses', label: 'Expenses', icon: ['M12 1v22', 'M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6'] },
  { to: '/customers', label: 'Customers', icon: ['M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2', 'M9 11a4 4 0 100-8 4 4 0 000 8z', 'M23 21v-2a4 4 0 00-3-3.87', 'M16 3.13a4 4 0 010 7.75'] },
  { to: '/suppliers', label: 'Suppliers', icon: ['M1 3h15v13H1z', 'M16 8h4l3 3v5h-7z', 'M5.5 21a2.5 2.5 0 100-5 2.5 2.5 0 000 5z', 'M18.5 21a2.5 2.5 0 100-5 2.5 2.5 0 000 5z'] },
  { to: '/staff', label: 'Staff', icon: ['M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2', 'M12 11a4 4 0 100-8 4 4 0 000 8z'] },
  { to: '/shifts', label: 'Cash Drawer', icon: ['M2 7h20v14H2z', 'M2 11h20', 'M16 3l-4 4-4-4'] },
  { to: '/reports', label: 'Reports', icon: ['M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z', 'M14 2v6h6', 'M9 15l2 2 4-4'] },
];

export default function App() {
  const [authed, setAuthed] = useState(!!getToken());
  const [queued, setQueued] = useState(getQueue().length);
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    const onLogout = () => setAuthed(false);
    const onQueue = () => setQueued(getQueue().length);
    const onOnline = async () => {
      setOnline(true);
      const r = await syncQueue().catch(() => null);
      if (r && r.synced) setQueued(getQueue().length);
    };
    const onOffline = () => setOnline(false);
    window.addEventListener('afur:logout', onLogout);
    window.addEventListener('afur:queue', onQueue);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    if (navigator.onLine && getQueue().length) onOnline();
    return () => {
      window.removeEventListener('afur:logout', onLogout);
      window.removeEventListener('afur:queue', onQueue);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (!authed) return <Login onLogin={() => setAuthed(true)} />;

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <img src="/logo.svg" alt="AFUR logo" />
          <div>
            <div className="name">AFUR Import PLC</div>
            <div className="sub">Auto Glass</div>
          </div>
        </div>
        <nav>
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'}>
              <Icon d={n.icon} />
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="foot">
          <div>
            {online ? '● Online' : '○ Offline'}
            {queued > 0 && ` · ${queued} sale${queued > 1 ? 's' : ''} pending sync`}
          </div>
          <button
            onClick={() => {
              setToken(null);
              setAuthed(false);
            }}
          >
            Log out
          </button>
        </div>
      </aside>
      <main className="main">
        {!online && (
          <div className="offline-banner">
            ⚠ You are offline — sales will be saved locally and synced automatically when the connection returns.
          </div>
        )}
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/pos" element={<POS />} />
          <Route path="/sales" element={<Sales />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/purchases" element={<Purchases />} />
          <Route path="/expenses" element={<Expenses />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/suppliers" element={<Suppliers />} />
          <Route path="/staff" element={<StaffPage />} />
          <Route path="/shifts" element={<Shifts />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </div>
  );
}
