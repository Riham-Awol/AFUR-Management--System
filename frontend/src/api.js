// API client with JWT auth + offline sale queue (syncs when back online)
const BASE = import.meta.env.VITE_API_URL || '';

export function getToken() {
  return localStorage.getItem('afur_token');
}
export function setToken(t) {
  if (t) localStorage.setItem('afur_token', t);
  else localStorage.removeItem('afur_token');
}

export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
    },
    body: body != null ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 && !path.startsWith('/auth')) {
    setToken(null);
    window.dispatchEvent(new Event('afur:logout'));
    throw new Error('Session expired — please log in again');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

/* ---------------- offline sales queue ---------------- */
const QUEUE_KEY = 'afur_offline_sales';

export function getQueue() {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
  } catch {
    return [];
  }
}
function setQueue(q) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
  window.dispatchEvent(new Event('afur:queue'));
}

export function queueSale(sale) {
  const q = getQueue();
  q.push({ ...sale, offlineId: `off-${Date.now()}-${Math.random().toString(36).slice(2, 8)}` });
  setQueue(q);
}

export async function syncQueue() {
  const q = getQueue();
  if (!q.length) return { synced: 0 };
  const remaining = [];
  let synced = 0;
  for (const sale of q) {
    try {
      await api('/sales', { method: 'POST', body: sale });
      synced++;
    } catch (e) {
      // keep it queued if it's a network problem; drop if server rejected it permanently
      if (e.message.includes('fetch') || e.message.includes('Failed')) remaining.push(sale);
      else console.warn('Offline sale rejected by server:', e.message, sale);
    }
  }
  setQueue(remaining);
  return { synced, remaining: remaining.length };
}

// Create a sale; if offline (or network fails), queue it locally instead.
export async function createSaleOrQueue(sale) {
  if (!navigator.onLine) {
    queueSale(sale);
    return { queued: true };
  }
  try {
    const created = await api('/sales', { method: 'POST', body: sale });
    return { queued: false, sale: created };
  } catch (e) {
    if (e.message === 'Failed to fetch' || e.message.includes('NetworkError')) {
      queueSale(sale);
      return { queued: true };
    }
    throw e;
  }
}

export const fmt = (n) =>
  (n == null ? 0 : n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const fmtDate = (d) =>
  new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

export const fmtDateTime = (d) =>
  new Date(d).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export const CATEGORIES = [
  'Front Windshield',
  'Rear Windshield',
  'Side Left (Front)',
  'Side Right (Front)',
  'Side Left (Rear)',
  'Side Right (Rear)',
  'With Frame',
  'Small Glass',
  'Mica',
  'Other',
];

export const PAY_METHODS = ['Cash', 'Card', 'Mobile Wallet', 'PayPal', 'Bank Transfer', 'Other'];

export const CHART = { c1: '#3d6fc2', c2: '#d85229', c3: '#1e96ab', c4: '#9c7a1f' };
