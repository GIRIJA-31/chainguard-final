/**
 * ChainGuard — Shared API Client & Utilities
 * Include this in every page BEFORE page-specific scripts.
 */

/* ─── Config ─────────────────────────────────────────────────────────────────── */
const CG = {
  API: 'http://localhost:5000/api',
  get token() { return localStorage.getItem('cg_token'); },
  get user()  { try { return JSON.parse(localStorage.getItem('cg_user')); } catch { return null; } },
  isDemoMode() { return this.token === 'demo-jwt-token'; }
};

/* ─── Auth Guard ─────────────────────────────────────────────────────────────── */
function requireAuth() {
  if (!CG.token) {
    window.location.href = '../index.html';
    return false;
  }
  return true;
}

function logout() {
  localStorage.removeItem('cg_token');
  localStorage.removeItem('cg_user');
  window.location.href = '../index.html';
}

/* ─── HTTP Helper ─────────────────────────────────────────────────────────────── */
async function apiRequest(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${CG.token}`,
    ...(options.headers || {})
  };
  if (options.body instanceof FormData) delete headers['Content-Type'];

  const res = await fetch(`${CG.API}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

/* ─── Demo Data Store (localStorage) ────────────────────────────────────────── */
const DemoStore = {
  _key(col) { return `cg_demo_${col}`; },
  get(col) {
    try { return JSON.parse(localStorage.getItem(this._key(col))) || []; }
    catch { return []; }
  },
  push(col, item) {
    const arr = this.get(col);
    arr.unshift({ ...item, id: Date.now().toString(), created_at: new Date().toISOString() });
    localStorage.setItem(this._key(col), JSON.stringify(arr.slice(0, 200)));
    return arr[0];
  },
  clear(col) { localStorage.removeItem(this._key(col)); }
};

/* ─── Demo Prediction Engine ─────────────────────────────────────────────────── */
function demoPredict(shipment) {
  const weatherRisk  = { Clear:0, Rainy:1, Foggy:1, Stormy:3, Snowy:2 };
  const trafficRisk  = { Low:0, Moderate:1, High:2, Severe:3 };
  const transportMod = { Air:0, Rail:0.1, Road:0.2, Sea:0.3 };

  const wR = weatherRisk[shipment.weather_conditions] || 1;
  const tR = trafficRisk[shipment.traffic_conditions] || 1;
  const mR = transportMod[shipment.transport_mode] || 0.1;
  const dist = Math.min((shipment.distance_km || 3000) / 15000, 1);

  let prob = 0.15 + wR * 0.1 + tR * 0.08 + mR + dist * 0.08;
  prob = Math.min(Math.max(prob + (Math.random() - 0.5) * 0.1, 0.05), 0.95);

  const isDelayed = prob > 0.45 ? 1 : 0;
  const delayDays = isDelayed ? Math.round(1 + (wR + tR) * 0.8 + Math.random() * 2) : 0;

  const recs = [];
  if (wR >= 2) recs.push({ type:'weather', icon:'🌩️', text:'Severe weather detected. Consider delaying or switching transport mode.' });
  if (tR >= 2) recs.push({ type:'route', icon:'🗺️', text:'Heavy traffic. Explore alternate routes or schedule during off-peak hours.' });
  if (shipment.transport_mode === 'Sea' && isDelayed) recs.push({ type:'transport', icon:'✈️', text:'Sea freight delay risk high. Air freight recommended for urgent cargo.' });
  if (prob > 0.7) recs.push({ type:'alert', icon:'⚠️', text:'High delay probability. Notify recipient proactively.' });
  if (!recs.length) recs.push({ type:'success', icon:'✅', text:'Shipment looks on track. Standard monitoring recommended.' });

  return {
    is_delayed: isDelayed,
    delay_probability: Math.round(prob * 1000) / 10,
    estimated_delay_days: delayDays,
    risk_level: prob > 0.7 ? 'High' : prob > 0.4 ? 'Medium' : 'Low',
    recommendations: recs
  };
}

/* ─── Demo seed data ─────────────────────────────────────────────────────────── */
function seedDemoData() {
  if (DemoStore.get('predictions').length > 0) return; // already seeded

  const transports = ['Air','Sea','Road','Rail'];
  const weathers   = ['Clear','Rainy','Foggy','Stormy','Snowy'];
  const traffics   = ['Low','Moderate','High','Severe'];
  const origins    = ['New York','Los Angeles','Chicago','Houston','Seattle'];
  const dests      = ['London','Tokyo','Sydney','Dubai','Singapore'];

  for (let i = 0; i < 30; i++) {
    const s = {
      order_id: `ORD-${10000 + i}`,
      transport_mode: transports[i % 4],
      weather_conditions: weathers[Math.floor(Math.random() * 5)],
      traffic_conditions: traffics[Math.floor(Math.random() * 4)],
      distance_km: 500 + Math.floor(Math.random() * 14000),
      weight_kg: 10 + Math.floor(Math.random() * 4990),
      origin: origins[Math.floor(Math.random() * 5)],
      destination: dests[Math.floor(Math.random() * 5)],
      priority: ['Low','Normal','High','Critical'][Math.floor(Math.random() * 4)],
      shipment_date: new Date(Date.now() - Math.random() * 30 * 86400000).toISOString().split('T')[0],
      expected_delivery_date: new Date(Date.now() + Math.random() * 14 * 86400000).toISOString().split('T')[0]
    };
    DemoStore.push('predictions', { shipment: s, result: demoPredict(s) });
  }
}

/* ─── DOM Helpers ─────────────────────────────────────────────────────────────── */
function qs(sel, ctx = document)  { return ctx.querySelector(sel); }
function qsa(sel, ctx = document) { return [...ctx.querySelectorAll(sel)]; }

function toast(msg, type = 'info') {
  const el = document.createElement('div');
  el.className = `cg-toast cg-toast--${type}`;
  el.textContent = msg;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); }, 3200);
}

/* Inject toast styles once */
if (!document.getElementById('cg-toast-style')) {
  const s = document.createElement('style');
  s.id = 'cg-toast-style';
  s.textContent = `
    .cg-toast {
      position:fixed; bottom:28px; right:28px; z-index:9999;
      padding:12px 20px; border-radius:10px; font-size:0.86rem;
      font-family:'DM Sans',sans-serif; font-weight:500;
      transform:translateY(20px); opacity:0;
      transition:all 0.3s cubic-bezier(0.16,1,0.3,1);
      max-width:320px; box-shadow:0 8px 32px rgba(0,0,0,0.4);
    }
    .cg-toast.show { transform:translateY(0); opacity:1; }
    .cg-toast--info    { background:#1a2540; color:#e8edf5; border:1px solid rgba(255,255,255,0.1); }
    .cg-toast--success { background:rgba(0,229,160,0.15); color:#00e5a0; border:1px solid rgba(0,229,160,0.3); }
    .cg-toast--error   { background:rgba(255,77,106,0.15); color:#ff8096; border:1px solid rgba(255,77,106,0.3); }
  `;
  document.head.appendChild(s);
}
