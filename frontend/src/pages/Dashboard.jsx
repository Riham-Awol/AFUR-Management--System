import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  BarChart, Bar, Cell,
} from 'recharts';
import { api, fmt, CHART } from '../api';
import { Stat, Empty, ErrorText } from '../components/ui';

const axisStyle = { fontSize: 11.5, fill: '#7d8c99' };

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/reports/dashboard').then(setData).catch((e) => setError(e.message));
  }, []);

  if (error) return <ErrorText error={error} />;
  if (!data) return <Empty>Loading dashboard…</Empty>;

  const m = data.month;

  return (
    <div>
      <div className="page-head">
        <h1>Dashboard</h1>
        <div className="actions">
          <Link to="/pos" className="btn primary">+ New Sale</Link>
        </div>
      </div>

      <div className="stat-row">
        <Stat label="Today's Revenue" value={fmt(data.today.revenue)} hint={`${data.today.count} sale${data.today.count === 1 ? '' : 's'} today`} accent />
        <Stat label="This Month" value={fmt(m.revenue)} hint={`${m.count} sales`} />
        <Stat label="Month Profit" value={fmt(m.profit)} tone={m.profit >= 0 ? 'pos' : 'neg'} hint="revenue − COGS − expenses" />
        <Stat label="Unpaid Sales" value={fmt(data.unpaid.total)} tone={data.unpaid.total > 0 ? 'neg' : undefined} hint={`${data.unpaid.count} invoice${data.unpaid.count === 1 ? '' : 's'} outstanding`} />
        <Stat label="Stock Value" value={fmt(data.stockValue)} hint={`${data.productCount} products · ${data.drafts} draft${data.drafts === 1 ? '' : 's'}`} />
      </div>

      <div className="grid" style={{ gridTemplateColumns: '2fr 1fr' }}>
        <div className="card">
          <div className="card-head">Revenue — last 30 days</div>
          <div className="card-body">
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={data.salesSeries} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={CHART.c1} stopOpacity={0.25} />
                    <stop offset="100%" stopColor={CHART.c1} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e9eef1" vertical={false} />
                <XAxis dataKey="date" tick={axisStyle} tickFormatter={(d) => d.slice(5)} minTickGap={28} />
                <YAxis tick={axisStyle} width={54} tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : v)} />
                <Tooltip formatter={(v) => [fmt(v), 'Revenue']} labelStyle={{ fontWeight: 600 }} />
                <Area type="monotone" dataKey="revenue" stroke={CHART.c1} strokeWidth={2} fill="url(#rev)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-head">Payments received — 30 days</div>
          <div className="card-body">
            {data.paymentBreakdown.length === 0 ? (
              <Empty>No payments yet</Empty>
            ) : (
              <table>
                <tbody>
                  {data.paymentBreakdown.map((p, i) => (
                    <tr key={p.method}>
                      <td>
                        <span className="legend">
                          <span className="k">
                            <span className="sw" style={{ background: [CHART.c1, CHART.c2, CHART.c3, CHART.c4][i % 4] }} />
                            {p.method}
                          </span>
                        </span>
                      </td>
                      <td className="num"><strong>{fmt(p.amount)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', marginTop: 14 }}>
        <div className="card">
          <div className="card-head">Best sellers — 30 days (by revenue)</div>
          <div className="card-body">
            {data.bestSellers.length === 0 ? (
              <Empty>No sales in the last 30 days</Empty>
            ) : (
              <ResponsiveContainer width="100%" height={Math.max(160, data.bestSellers.length * 38)}>
                <BarChart data={data.bestSellers} layout="vertical" margin={{ top: 0, right: 24, left: 0, bottom: 0 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" width={190} tick={{ ...axisStyle, fontSize: 11 }} />
                  <Tooltip formatter={(v, k) => [k === 'revenue' ? fmt(v) : v, k === 'revenue' ? 'Revenue' : 'Qty']} />
                  <Bar dataKey="revenue" radius={[0, 4, 4, 0]} barSize={16}>
                    {data.bestSellers.map((_, i) => (
                      <Cell key={i} fill={CHART.c1} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            Low stock alerts
            <Link to="/purchases" className="btn small ghost">Order stock</Link>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            {data.lowStock.length === 0 ? (
              <Empty>All products are above their reorder level 🎉</Empty>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Product</th><th className="num">Stock</th><th className="num">Reorder at</th></tr>
                  </thead>
                  <tbody>
                    {data.lowStock.map((p) => (
                      <tr key={p._id}>
                        <td>
                          <div>{p.name}</div>
                          <div className="muted small">{p.code}</div>
                        </td>
                        <td className="num">
                          <span className={`badge ${p.stock === 0 ? 'low' : 'draft'}`}>{p.stock}</span>
                        </td>
                        <td className="num">{p.reorderLevel}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
