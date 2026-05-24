/**
 * ChainGuard — Predict Page
 * Manual shipment entry form + prediction result panel.
 */

buildShell('predict', 'Delay Prediction');

const body = document.getElementById('page-body');

body.innerHTML = `
<div class="predict-layout">

  <!-- ── Form Card ── -->
  <div class="card">
    <div class="card-title"><span class="dot"></span>Shipment Details</div>

    <div class="form-grid">

      <div class="field">
        <label>Order ID</label>
        <input type="text" id="f-order-id" placeholder="ORD-10001"/>
      </div>
      <div class="field">
        <label>Priority</label>
        <select id="f-priority">
          <option value="Normal">Normal</option>
          <option value="Low">Low</option>
          <option value="High">High</option>
          <option value="Critical">Critical</option>
        </select>
      </div>

      <div class="field">
        <label>Origin</label>
        <input type="text" id="f-origin" placeholder="New York"/>
      </div>
      <div class="field">
        <label>Destination</label>
        <input type="text" id="f-destination" placeholder="London"/>
      </div>

      <div class="field">
        <label>Shipment Date</label>
        <input type="date" id="f-shipment-date"/>
      </div>
      <div class="field">
        <label>Expected Delivery Date</label>
        <input type="date" id="f-delivery-date"/>
      </div>

      <div class="field">
        <label>Transport Mode</label>
        <select id="f-transport">
          <option value="Air">✈️ Air</option>
          <option value="Sea">🚢 Sea</option>
          <option value="Road">🚛 Road</option>
          <option value="Rail">🚂 Rail</option>
        </select>
      </div>
      <div class="field">
        <label>Carrier</label>
        <input type="text" id="f-carrier" placeholder="Carrier-1"/>
      </div>

      <div class="field">
        <label>Distance (km)</label>
        <input type="number" id="f-distance" placeholder="5000" min="1"/>
      </div>
      <div class="field">
        <label>Weight (kg)</label>
        <input type="number" id="f-weight" placeholder="500" min="0.1" step="0.1"/>
      </div>

      <div class="field">
        <label>Weather Conditions</label>
        <select id="f-weather">
          <option value="Clear">☀️ Clear</option>
          <option value="Rainy">🌧️ Rainy</option>
          <option value="Foggy">🌫️ Foggy</option>
          <option value="Stormy">⛈️ Stormy</option>
          <option value="Snowy">❄️ Snowy</option>
        </select>
      </div>
      <div class="field">
        <label>Traffic Conditions</label>
        <select id="f-traffic">
          <option value="Low">🟢 Low</option>
          <option value="Moderate">🟡 Moderate</option>
          <option value="High">🟠 High</option>
          <option value="Severe">🔴 Severe</option>
        </select>
      </div>

    </div>

    <div style="display:flex;gap:12px;margin-top:24px;align-items:center">
      <button class="btn btn-accent submit-btn" id="predict-btn" onclick="runPrediction()">
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none"><path d="M11 3L5 11h6l-2 6 8-9h-5l3-5z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>
        Run Prediction
      </button>
      <button class="btn btn-outline" onclick="fillRandom()">🎲 Random</button>
      <button class="btn btn-ghost" onclick="clearForm()">Clear</button>
    </div>
  </div>

  <!-- ── Result Panel ── -->
  <div class="result-panel">
    <div class="result-header">
      <span style="font-family:'Syne',sans-serif;font-weight:700;font-size:0.95rem">Prediction Result</span>
      <span class="badge badge-gray" id="result-algo">RF Model</span>
    </div>
    <div class="result-placeholder" id="result-placeholder">
      <div class="icon">🔮</div>
      <p>Fill in shipment details and click<br/><strong>Run Prediction</strong> to get started.</p>
    </div>
    <div class="result-content" id="result-content"></div>
  </div>

</div>
`;

// Set defaults
document.getElementById('f-shipment-date').value = new Date().toISOString().split('T')[0];
const del = new Date(); del.setDate(del.getDate() + 7);
document.getElementById('f-delivery-date').value = del.toISOString().split('T')[0];

/* ─── Collect Form ──────────────────────────────────────────────────────────── */
function collectForm() {
  return {
    order_id:             document.getElementById('f-order-id').value.trim() || `ORD-${Date.now()}`,
    origin:               document.getElementById('f-origin').value.trim()   || 'Unknown',
    destination:          document.getElementById('f-destination').value.trim() || 'Unknown',
    transport_mode:       document.getElementById('f-transport').value,
    weather_conditions:   document.getElementById('f-weather').value,
    traffic_conditions:   document.getElementById('f-traffic').value,
    distance_km:          parseFloat(document.getElementById('f-distance').value) || 3000,
    weight_kg:            parseFloat(document.getElementById('f-weight').value)   || 100,
    shipment_date:        document.getElementById('f-shipment-date').value,
    expected_delivery_date: document.getElementById('f-delivery-date').value,
    carrier:              document.getElementById('f-carrier').value.trim() || 'Carrier-1',
    priority:             document.getElementById('f-priority').value
  };
}

/* ─── Run Prediction ────────────────────────────────────────────────────────── */
async function runPrediction() {
  const btn = document.getElementById('predict-btn');
  btn.innerHTML = `<div class="spinner" style="width:16px;height:16px;border-width:2px"></div> Predicting…`;
  btn.disabled = true;

  const shipment = collectForm();

  try {
    let result;
    if (CG.isDemoMode()) {
      await sleep(600);
      result = demoPredict(shipment);
    } else {
      const data = await apiRequest('/predictions/predict', {
        method: 'POST',
        body: JSON.stringify(shipment)
      });
      result = data.result;
    }

    DemoStore.push('predictions', { shipment, result });
    renderResult(result, shipment);
    toast('Prediction complete!', 'success');
  } catch (err) {
    toast('Prediction failed: ' + err.message, 'error');
  } finally {
    btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 20 20" fill="none"><path d="M11 3L5 11h6l-2 6 8-9h-5l3-5z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg> Run Prediction`;
    btn.disabled = false;
  }
}

/* ─── Render Result ─────────────────────────────────────────────────────────── */
function renderResult(r, s) {
  const ph = document.getElementById('result-placeholder');
  const ct = document.getElementById('result-content');
  ph.style.display = 'none';

  const prob     = r.delay_probability;
  const delayed  = r.is_delayed === 1;
  const color    = prob > 70 ? 'var(--danger)' : prob > 40 ? 'var(--warn)' : 'var(--accent)';
  const recs     = r.recommendations || [];

  ct.innerHTML = `
    <!-- Gauge -->
    <div class="gauge-wrap">
      <svg width="160" height="90" viewBox="0 0 160 90">
        <path d="M20 85 A60 60 0 0 1 140 85" fill="none" stroke="rgba(255,255,255,0.07)" stroke-width="12" stroke-linecap="round"/>
        <path d="M20 85 A60 60 0 0 1 140 85" fill="none" stroke="${color}"
              stroke-width="12" stroke-linecap="round"
              stroke-dasharray="${prob * 1.885} 188.5"
              style="transition:stroke-dasharray 0.8s cubic-bezier(0.16,1,0.3,1)"/>
        <text x="80" y="78" text-anchor="middle" font-family="Syne" font-size="22" font-weight="800" fill="${color}">${prob}%</text>
      </svg>
      <div class="gauge-sub">Delay Probability</div>
    </div>

    <!-- Verdict -->
    <div class="verdict-badge ${delayed ? 'verdict-delayed' : 'verdict-ontime'}">
      ${delayed ? '⚠️ Shipment Likely Delayed' : '✅ Shipment On Track'}
    </div>

    <!-- Metrics -->
    <div class="result-metrics">
      <div class="metric-box">
        <div class="label">Risk Level</div>
        <div class="value" style="color:${color}">${r.risk_level}</div>
      </div>
      <div class="metric-box">
        <div class="label">Est. Delay</div>
        <div class="value" style="color:${color}">${r.estimated_delay_days > 0 ? r.estimated_delay_days + 'd' : '—'}</div>
      </div>
      <div class="metric-box">
        <div class="label">Transport</div>
        <div class="value" style="font-size:1rem;margin-top:2px">${s.transport_mode}</div>
      </div>
      <div class="metric-box">
        <div class="label">Distance</div>
        <div class="value" style="font-size:1rem;margin-top:2px">${(s.distance_km||0).toLocaleString()} km</div>
      </div>
    </div>

    <!-- Recommendations -->
    <div class="recs-title">Recommendations</div>
    ${recs.map(rec => `
      <div class="rec-item">
        <span class="rec-icon">${rec.icon}</span>
        <span>${rec.text}</span>
      </div>
    `).join('')}
  `;

  ct.classList.add('visible');
}

/* ─── Utilities ─────────────────────────────────────────────────────────────── */
const TRANSPORTS = ['Air','Sea','Road','Rail'];
const WEATHERS   = ['Clear','Rainy','Foggy','Stormy','Snowy'];
const TRAFFICS   = ['Low','Moderate','High','Severe'];
const ORIGINS    = ['New York','Los Angeles','Chicago','Houston','Seattle'];
const DESTS      = ['London','Tokyo','Sydney','Dubai','Singapore'];

function fillRandom() {
  document.getElementById('f-order-id').value    = `ORD-${10000 + Math.floor(Math.random()*90000)}`;
  document.getElementById('f-origin').value       = ORIGINS[Math.floor(Math.random()*ORIGINS.length)];
  document.getElementById('f-destination').value  = DESTS[Math.floor(Math.random()*DESTS.length)];
  document.getElementById('f-transport').value    = TRANSPORTS[Math.floor(Math.random()*4)];
  document.getElementById('f-weather').value      = WEATHERS[Math.floor(Math.random()*5)];
  document.getElementById('f-traffic').value      = TRAFFICS[Math.floor(Math.random()*4)];
  document.getElementById('f-distance').value     = (500 + Math.floor(Math.random()*14000));
  document.getElementById('f-weight').value       = (10 + Math.floor(Math.random()*4990));
  document.getElementById('f-priority').value     = ['Low','Normal','High','Critical'][Math.floor(Math.random()*4)];
  document.getElementById('f-carrier').value      = `Carrier-${1 + Math.floor(Math.random()*8)}`;
}

function clearForm() {
  ['f-order-id','f-origin','f-destination','f-carrier','f-distance','f-weight'].forEach(id => {
    document.getElementById(id).value = '';
  });
  document.getElementById('result-placeholder').style.display = '';
  document.getElementById('result-content').classList.remove('visible');
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
