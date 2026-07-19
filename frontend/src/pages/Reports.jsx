import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, LineChart, Line, Legend,
} from 'recharts';
import { api, fmt, fmtDate, CHART } from '../api';
import { Empty, ErrorText } from '../components/ui';

const axisStyle = { fontSize: 11.5, fill: '#7d8c99' };
const iso = (d) => d.toISOString().slice(0, 10);

export default function Reports() {
  const today = new Date();
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const [tab, setTab] = useState('pnl');
  const [from, setFrom] = useState(iso(monthStart));
  const [to, setTo] = useState(iso(today));
  const [error, setError] = useState('');

  return (
    <div>
      <div className="page-head">
        <h1>Reports &amp; Analytics</h1>
      </div>
      <div className="filters">
        {[
          ['pnl', 'Profit & Loss'],
          ['trends', 'Sales Trends'],
          ['best', 'Best Sellers'],
          ['slow', 'Slow Movers'],
          ['customers', 'Customers'],
          ['daily', 'Daily Summary'],
        ].map(([k, label]) => (
          <button key={k} className={`btn small ${tab === k ? '' : 'ghost'}`} onClick={() => setTab(k)}>
            {label}
          </button>
        ))}
        {tab !== 'daily' && tab !== 'slow' && (
          <>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </>
        )}
      </div>
      <ErrorText error={error} />
      {tab === 'pnl' && <PnL from={from} to={to} setError={setError} />}
      {tab === 'trends' && <Trends from={from} to={to} setError={setError} />}
      {tab === 'best' && <BestSellers from={from} to={to} setError={setError} />}
      {tab === 'slow' && <SlowMovers setError={setError} />}
      {tab === 'customers' && <CustomersReport from={from} to={to} setError={setError} />}
      {tab === 'daily' && <Daily setError={setError} />}
    </div>
  );
}

/* ---------- P&L ---------- */
function PnL({ from, to, setError }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    api(`/reports/pnl?from=${from}&to=${to}`).then(setData).catch((e) => setError(e.message));
  }, [from, to, setError]);
  if (!data) return <Empty>Loading…</Empty>;

  return (
    <div>
      <div className="stat-row">
        <div className="stat"><div className="label">Revenue</div><div className="value">{fmt(data.revenue)}</div><div className="hint">{data.salesCount} sales</div></div>
        <div className="stat"><div className="label">VAT collected</div><div className="value">{fmt(data.taxCollected)}</div></div>
        <div className="stat"><div className="label">Cost of goods (COGS)</div><div className="value">{fmt(data.cogs)}</div></div>
        <div className="stat"><div className="label">Gross profit</div><div className={`value ${data.grossProfit >= 0 ? 'pos' : 'neg'}`}>{fmt(data.grossProfit)}</div></div>
        <div className="stat"><div className="label">Expenses</div><div className="value">{fmt(data.expenseTotal)}</div></div>
        <div className="stat accent"><div className="label">Net profit</div><div className={`value ${data.netProfit >= 0 ? 'pos' : 'neg'}`}>{fmt(data.netProfit)}</div></div>
      </div>
      <div className="card">
        <div className="card-head">Expenses by category</div>
        <div className="card-body">
          {!data.expenses.length ? (
            <Empty>No expenses in this period</Empty>
          ) : (
            <table>
              <thead><tr><th>Category</th><th className="num">Amount</th></tr></thead>
              <tbody>
                {data.expenses.map((e) => (
                  <tr key={e.category}><td>{e.category}</td><td className="num">{fmt(e.amount)}</td></tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="chart-note">
            Gross profit = revenue − VAT − COGS. Net profit = gross profit − expenses. Discounts given: {fmt(data.discounts)}.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ---------- Trends ---------- */
function Trends({ from, to, setError }) {
  const [granularity, setGranularity] = useState('day');
  const [data, setData] = useState(null);
  useEffect(() => {
    api(`/reports/trends?granularity=${granularity}&from=${from}&to=${to}`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [granularity, from, to, setError]);

  return (
    <div className="card">
      <div className="card-head">
        Sales trend — revenue vs profit
        <span>
          {['day', 'week', 'month'].map((g) => (
            <button key={g} className={`btn small ${granularity === g ? '' : 'ghost'}`} style={{ marginLeft: 6 }} onClick={() => setGranularity(g)}>
              {g[0].toUpperCase() + g.slice(1)}
            </button>
          ))}
        </span>
      </div>
      <div className="card-body">
        {!data ? (
          <Empty>Loading…</Empty>
        ) : !data.series.length ? (
          <Empty>No sales in this period</Empty>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={data.series} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e9eef1" vertical={false} />
              <XAxis dataKey="period" tick={axisStyle} minTickGap={24} />
              <YAxis tick={axisStyle} width={56} tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : v)} />
              <Tooltip formatter={(v, k) => [fmt(v), k === 'revenue' ? 'Revenue' : 'Gross profit']} />
              <Legend />
              <Line type="monotone" dataKey="revenue" name="Revenue" stroke={CHART.c1} strokeWidth={2} dot={{ r: 2.5 }} />
              <Line type="monotone" dataKey="profit" name="Gross profit" stroke={CHART.c2} strokeWidth={2} dot={{ r: 2.5 }} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

/* ---------- Best sellers ---------- */
function BestSellers({ from, to, setError }) {
  const [by, setBy] = useState('revenue');
  const [list, setList] = useState(null);
  useEffect(() => {
    api(`/reports/best-sellers?from=${from}&to=${to}&by=${by}`).then(setList).catch((e) => setError(e.message));
  }, [from, to, by, setError]);
  if (!list) return <Empty>Loading…</Empty>;

  return (
    <div className="card">
      <div className="card-head">
        Best-selling products
        <span>
          <button className={`btn small ${by === 'revenue' ? '' : 'ghost'}`} onClick={() => setBy('revenue')}>By revenue</button>{' '}
          <button className={`btn small ${by === 'qty' ? '' : 'ghost'}`} onClick={() => setBy('qty')}>By units</button>
        </span>
      </div>
      <div className="card-body" style={{ padding: 0 }}>
        {!list.length ? (
          <Empty>No sales in this period</Empty>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>#</th><th>Product</th><th className="num">Units sold</th><th className="num">Revenue</th><th className="num">Profit</th></tr>
              </thead>
              <tbody>
                {list.map((p, i) => (
                  <tr key={i}>
                    <td>{i + 1}</td>
                    <td>{p.name}<div className="muted small">{p.code}</div></td>
                    <td className="num">{p.qty}</td>
                    <td className="num"><strong>{fmt(p.revenue)}</strong></td>
                    <td className="num" style={{ color: p.profit >= 0 ? 'var(--good)' : 'var(--bad)' }}>{fmt(p.profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- Slow movers ---------- */
function SlowMovers({ setError }) {
  const [days, setDays] = useState(60);
  const [data, setData] = useState(null);
  useEffect(() => {
    api(`/reports/slow-movers?days=${days}`).then(setData).catch((e) => setError(e.message));
  }, [days, setError]);
  if (!data) return <Empty>Loading…</Empty>;

  return (
    <div className="card">
      <div className="card-head">
        Slow-moving stock (last {data.days} days)
        <span>
          {[30, 60, 90].map((d) => (
            <button key={d} className={`btn small ${days === d ? '' : 'ghost'}`} style={{ marginLeft: 6 }} onClick={() => setDays(d)}>
              {d}d
            </button>
          ))}
        </span>
      </div>
      <div className="card-body" style={{ padding: 0 }}>
        {!data.list.length ? (
          <Empty>Nothing is sitting on the shelf — good rotation!</Empty>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Product</th><th>Category</th><th className="num">In stock</th><th className="num">Sold in period</th><th className="num">Money tied up</th></tr>
              </thead>
              <tbody>
                {data.list.map((p) => (
                  <tr key={p._id}>
                    <td>{p.name}<div className="muted small">{p.code}</div></td>
                    <td className="small">{p.category}</td>
                    <td className="num">{p.stock}</td>
                    <td className="num">
                      {p.soldInPeriod === 0 ? <span className="badge low">0 — none</span> : p.soldInPeriod}
                    </td>
                    <td className="num"><strong>{fmt(p.stockValue)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="chart-note" style={{ padding: '0 16px 12px' }}>
          Consider running promotions or discounts on these items to free up cash.
        </p>
      </div>
    </div>
  );
}

/* ---------- New vs returning customers ---------- */
function CustomersReport({ from, to, setError }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    api(`/reports/customers?from=${from}&to=${to}`).then(setData).catch((e) => setError(e.message));
  }, [from, to, setError]);
  if (!data) return <Empty>Loading…</Empty>;

  const chart = [
    { name: 'New customers', value: data.newCustomers },
    { name: 'Returning', value: data.returningCustomers },
  ];

  return (
    <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
      <div className="card">
        <div className="card-head">New vs returning (registered customers)</div>
        <div className="card-body">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={chart} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e9eef1" vertical={false} />
              <XAxis dataKey="name" tick={axisStyle} />
              <YAxis tick={axisStyle} allowDecimals={false} width={40} />
              <Tooltip />
              <Bar dataKey="value" name="Customers" radius={[4, 4, 0, 0]} barSize={54} fill={CHART.c1} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="stat-row" style={{ alignContent: 'start' }}>
        <div className="stat"><div className="label">New customers</div><div className="value">{data.newCustomers}</div><div className="hint">first purchase in this period</div></div>
        <div className="stat"><div className="label">Returning</div><div className="value">{data.returningCustomers}</div><div className="hint">bought before this period too</div></div>
        <div className="stat"><div className="label">Walk-in sales</div><div className="value">{data.walkInSales}</div><div className="hint">sales without a customer profile</div></div>
      </div>
    </div>
  );
}

/* ---------- Daily summary ---------- */
function Daily({ setError }) {
  const [date, setDate] = useState(iso(new Date()));
  const [data, setData] = useState(null);
  useEffect(() => {
    api(`/reports/daily?date=${date}`).then(setData).catch((e) => setError(e.message));
  }, [date, setError]);

  return (
    <div>
      <div className="filters">
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <button className="btn small ghost" onClick={() => window.print()}>🖨 Print summary</button>
      </div>
      {!data ? (
        <Empty>Loading…</Empty>
      ) : (
        <>
          <div className="stat-row">
            <div className="stat accent"><div className="label">Revenue</div><div className="value">{fmt(data.revenue)}</div><div className="hint">{data.salesCount} sales on {fmtDate(data.date)}</div></div>
            <div className="stat"><div className="label">VAT</div><div className="value">{fmt(data.tax)}</div></div>
            <div className="stat"><div className="label">Gross profit</div><div className={`value ${data.grossProfit >= 0 ? 'pos' : 'neg'}`}>{fmt(data.grossProfit)}</div></div>
            <div className="stat"><div className="label">Expenses today</div><div className="value">{fmt(data.expenseTotal)}</div></div>
            <div className="stat"><div className="label">Unpaid today</div><div className={`value ${data.unpaidToday > 0 ? 'neg' : ''}`}>{fmt(data.unpaidToday)}</div></div>
          </div>
          <div className="grid" style={{ gridTemplateColumns: '1fr 2fr' }}>
            <div className="card">
              <div className="card-head">Payments by method</div>
              <div className="card-body">
                {!data.payments.length ? (
                  <Empty>No payments</Empty>
                ) : (
                  <table>
                    <tbody>
                      {data.payments.map((p) => (
                        <tr key={p.method}><td>{p.method}</td><td className="num"><strong>{fmt(p.amount)}</strong></td></tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
            <div className="card">
              <div className="card-head">Sales of the day</div>
              <div className="card-body" style={{ padding: 0 }}>
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>No.</th><th>Customer</th><th className="num">Total</th><th>Status</th></tr></thead>
                    <tbody>
                      {data.sales.map((s) => (
                        <tr key={s._id}>
                          <td>{s.number}</td>
                          <td>{s.customerName}</td>
                          <td className="num">{fmt(s.total)}</td>
                          <td>
                            <span className={`badge ${s.paid ? 'paid' : 'unpaid'}`}>{s.paid ? 'PAID' : 'UNPAID'}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!data.sales.length && <Empty>No sales on this day</Empty>}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
