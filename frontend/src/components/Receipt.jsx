import React from 'react';
import { fmt } from '../api';

export default function Receipt({ sale }) {
  return (
    <div className="receipt">
      <div className="center">
        <img src="/logo.svg" alt="" width="46" height="46" />
        <h3 style={{ margin: '6px 0 2px' }}>AFUR Import PLC</h3>
        <div>Auto Glass — Windshields &amp; Mica</div>
        <div>Receipt {sale.number}</div>
        <div>{new Date(sale.date).toLocaleString()}</div>
      </div>
      <hr />
      <div>Customer: {sale.customerName}</div>
      {sale.staffName && <div>Served by: {sale.staffName}</div>}
      <hr />
      <table style={{ width: '100%' }}>
        <tbody>
          {sale.items.map((it, i) => (
            <tr key={i}>
              <td>{it.name}</td>
              <td className="num">×{it.qty}</td>
              <td className="num">{fmt(it.qty * it.unitPrice - (it.discount || 0))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <hr />
      <table style={{ width: '100%' }}>
        <tbody>
          <tr><td>Subtotal</td><td className="num">{fmt(sale.subtotal)}</td></tr>
          {sale.discountTotal > 0 && <tr><td>Discount</td><td className="num">−{fmt(sale.discountTotal)}</td></tr>}
          <tr><td>VAT ({((sale.taxRate ?? 0.15) * 100).toFixed(0)}%)</td><td className="num">{fmt(sale.tax)}</td></tr>
          <tr><td><strong>TOTAL</strong></td><td className="num"><strong>{fmt(sale.total)}</strong></td></tr>
          {sale.payments.map((p, i) => (
            <tr key={i}><td>{p.method}</td><td className="num">{fmt(p.amount)}</td></tr>
          ))}
          <tr>
            <td>Status</td>
            <td className="num" style={{ color: sale.paid ? '#1a7f4b' : '#c0331b', fontWeight: 700 }}>
              {sale.paid ? 'PAID' : 'UNPAID'}
            </td>
          </tr>
        </tbody>
      </table>
      {sale.notes && (
        <>
          <hr />
          <div>Note: {sale.notes}</div>
        </>
      )}
      <hr />
      <div className="center">Thank you for your business!</div>
    </div>
  );
}
