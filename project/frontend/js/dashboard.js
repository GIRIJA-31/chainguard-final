/**
 * ChainGuard — Dashboard Page
 * Shows KPI stats + 4 Chart.js charts from prediction history.
 */

Chart.defaults.color          = '#6b7a99';
Chart.defaults.borderColor    = 'rgba(255,255,255,0.06)';
Chart.defaults.font.family    = 'DM Sans';

buildShell('dashboard', 'Dashboard');
seedDemoData();

const body = document.getElementById('page-body');

body.innerHTML = `
  <!-- KPI Strip -->
  <div class="stats-grid" id="stats-grid">
    ${['','','',''].map(() => `
      <div class="stat-card">
        <div class="stat-label"><div style="width:80px;height:10px;background:rgba(255,255,255,0.06);border-radius:4px"></div></div>
        <div style="width:60px;height:32px;background:rgba(255,255,255,0.06);border-radius:6px;margin:8px 0 4px"></div>
        <div style="width:100px;height:9px;background:rgba(255,255,255,0.04);border-radius:4px"></div>
      </div>
    `).join('')}
  </div>

  <!-- Charts -->
  <div class="charts-grid" id="charts-grid">
    <div class="card"><div class="card-title"><span class="dot"></span>Delay by Transport Mode</div><div class="chart-box"><canvas id="chart-transport"></canvas></div></div>
    <div class="card"><div class="card-title"><span class="dot"></span>Risk Level Distribution</div><div class="chart-box"><canvas id="chart-risk"></canvas></div></div>
    <div class="card"><div class="card-title"><span class="dot"></span>Delays by Weather Condition</div><div class="chart-box"><canvas id="chart-weather"></canvas></div></div>
    <div class="card"><div class="card-title"><span class="dot"></span>Traffic Impact on Delays</div><div class="chart-box"><canvas id="chart-traffic"></canvas></div></div>
  </div>

  <!-- Recent predictions table -->
  <div class="card">
    <div class="section-header">
      <div class="section-title">Recent Predictions</div>
      <a href="history.html" class="btn btn-outline" style="font-size:0.82rem;padding:7px 14px">View All →</a>
    </div>
    <div class="table-wrap" id="recent-table">
      <div class="page-loader"><div class="spinner"></div> Loading…</div>
    </div>
  </div>
`;

loadDashboard();

async function loadDashboard() {
  try {
    let stats, charts;

    if (CG.isDemoMode()) {
      const preds = DemoStore.get('predictions');
      const delayed = preds.filter(p => p.result.is_delayed === 1).length;
      stats = {
        total_predictions: preds.length,
        total_shipments: preds.length,
        delayed,
        on_time: preds.length - delayed,
        delay_rate: preds.length ? Math.round(delayed / preds.length * 1000) / 10 : 0
      };
      charts = buildDemoCharts(preds);
    } else {
      [stats, charts] = await Promise.all([
        apiRequest('/dashboard/stats'),
        apiRequest('/dashboard/charts')
      ]);
    }

    renderStats(stats);
    renderCharts(charts);
    renderRecentTable();
  } catch (err) {
    toast('Failed to load dashboard: ' + err.message, 'error');
  }
}

/* ── Stats ─────────────────────────────────────────────────────────────────── */
function renderStats(s) {
  document.getElementById('stats-grid').innerHTML = `
    <div class="stat-card green">
      <div class="stat-label">Total Predictions</div>
      <div class="stat-value green">${s.total_predictions}</div>
      <div class="stat-sub">All time</div>
    </div>
    <div class="stat-card blue">
      <div class="stat-label">On-Time</div>
      <div class="stat-value blue">${s.on_time}</div>
      <div class="stat-sub">${100 - s.delay_rate}% success rate</div>
    </div>
    <div class="stat-card red">
      <div class="stat-label">Delayed</div>
      <div class="stat-value red">${s.delayed}</div>
      <div class="stat-sub">${s.delay_rate}% delay rate</div>
    </div>
    <div class="stat-card amber">
      <div class="stat-label">Delay Rate</div>
      <div class="stat-value amber">${s.delay_rate}%</div>
      <div class="stat-sub">
        <div class="progress-bar" style="margin-top:6px">
          <div class="progress-fill" style="width:${s.delay_rate}%;background:var(--warn)"></div>
        </div>
      </div>
    </div>
  `;
}

/* ── Chart Data Builder (Demo Mode) ─────────────────────────────────────────── */
function buildDemoCharts(preds) {
  const transportTotal = {}, transportDelayed = {};
  const weatherDelayed = {};
  const riskCount = { Low:0, Medium:0, High:0 };
  const trafficTotal = {}, trafficDelayed = {};

  preds.forEach(p => {
    const { transport_mode: m, weather_conditions: w, traffic_conditions: t } = p.shipment;
    const risk = p.result.risk_level;
    const delayed = p.result.is_delayed === 1;

    transportTotal[m]   = (transportTotal[m]   || 0) + 1;
    if (delayed) transportDelayed[m] = (transportDelayed[m] || 0) + 1;

    if (delayed) weatherDelayed[w] = (weatherDelayed[w] || 0) + 1;

    riskCount[risk] = (riskCount[risk] || 0) + 1;

    trafficTotal[t]   = (trafficTotal[t]   || 0) + 1;
    if (delayed) trafficDelayed[t] = (trafficDelayed[t] || 0) + 1;
  });

  return {
    transport_chart: Object.keys(transportTotal).map(m => ({
      mode: m, total: transportTotal[m], delayed: transportDelayed[m] || 0,
      on_time: transportTotal[m] - (transportDelayed[m] || 0)
    })),
    weather_chart: Object.keys(weatherDelayed).map(w => ({ weather: w, count: weatherDelayed[w] })),
    risk_chart: Object.keys(riskCount).map(r => ({ risk: r, count: riskCount[r] })),
    traffic_chart: Object.keys(trafficTotal).map(t => ({
      traffic: t, total: trafficTotal[t], delayed: trafficDelayed[t] || 0
    }))
  };
}

/* ── Charts ─────────────────────────────────────────────────────────────────── */
const COLORS = {
  accent: '#00e5a0', accent2: '#0066ff',
  danger: '#ff4d6a', warn: '#f59e0b',
  purple: '#a855f7', cyan: '#06b6d4'
};

function renderCharts(data) {
  // Transport Mode — grouped bar
  if (data.transport_chart?.length) {
    new Chart(document.getElementById('chart-transport'), {
      type: 'bar',
      data: {
        labels: data.transport_chart.map(d => d.mode),
        datasets: [
          { label:'On-Time', data: data.transport_chart.map(d => d.on_time), backgroundColor: 'rgba(0,229,160,0.7)', borderRadius:4 },
          { label:'Delayed', data: data.transport_chart.map(d => d.delayed), backgroundColor: 'rgba(255,77,106,0.7)', borderRadius:4 }
        ]
      },
      options: barOpts()
    });
  }

  // Risk Distribution — doughnut
  if (data.risk_chart?.length) {
    new Chart(document.getElementById('chart-risk'), {
      type: 'doughnut',
      data: {
        labels: data.risk_chart.map(d => d.risk),
        datasets: [{
          data: data.risk_chart.map(d => d.count),
          backgroundColor: ['rgba(0,229,160,0.8)','rgba(245,158,11,0.8)','rgba(255,77,106,0.8)'],
          borderWidth: 0, hoverOffset: 6
        }]
      },
      options: {
        responsive:true, maintainAspectRatio:false, cutout:'70%',
        plugins: { legend:{ position:'right', labels:{ padding:16, font:{size:12} } } }
      }
    });
  }

  // Weather — horizontal bar
  if (data.weather_chart?.length) {
    new Chart(document.getElementById('chart-weather'), {
      type: 'bar',
      data: {
        labels: data.weather_chart.map(d => d.weather),
        datasets: [{
          label:'Delayed Shipments',
          data: data.weather_chart.map(d => d.count),
          backgroundColor: 'rgba(0,102,255,0.7)', borderRadius:4
        }]
      },
      options: { ...barOpts(), indexAxis:'y' }
    });
  }

  // Traffic — stacked bar
  if (data.traffic_chart?.length) {
    new Chart(document.getElementById('chart-traffic'), {
      type: 'bar',
      data: {
        labels: data.traffic_chart.map(d => d.traffic),
        datasets: [
          { label:'On-Time', data: data.traffic_chart.map(d => d.total - d.delayed), backgroundColor:'rgba(0,229,160,0.6)', borderRadius:4, stack:'s' },
          { label:'Delayed', data: data.traffic_chart.map(d => d.delayed), backgroundColor:'rgba(255,77,106,0.6)', borderRadius:4, stack:'s' }
        ]
      },
      options: barOpts()
    });
  }
}

function barOpts() {
  return {
    responsive:true, maintainAspectRatio:false,
    plugins:{ legend:{ labels:{ padding:12, font:{size:11} } } },
    scales:{
      x:{ grid:{color:'rgba(255,255,255,0.04)'}, ticks:{font:{size:11}} },
      y:{ grid:{color:'rgba(255,255,255,0.04)'}, ticks:{font:{size:11}} }
    }
  };
}

/* ── Recent Table ────────────────────────────────────────────────────────────── */
function renderRecentTable() {
  const preds = CG.isDemoMode()
    ? DemoStore.get('predictions').slice(0, 8)
    : [];

  const wrap = document.getElementById('recent-table');

  if (!preds.length) {
    wrap.innerHTML = `<div class="empty-state">
      <div class="empty-icon">📭</div>
      <h3>No predictions yet</h3>
      <p>Run your first prediction to see results here.</p>
    </div>`;
    return;
  }

  wrap.innerHTML = `
    <table>
      <thead><tr>
        <th>Order ID</th><th>Transport</th><th>Weather</th>
        <th>Risk</th><th>Delay Prob.</th><th>Status</th><th>Date</th>
      </tr></thead>
      <tbody>
        ${preds.map(p => `
          <tr>
            <td style="font-family:'Syne',sans-serif;font-weight:600;color:var(--text)">${p.shipment.order_id || '—'}</td>
            <td>${p.shipment.transport_mode || '—'}</td>
            <td>${p.shipment.weather_conditions || '—'}</td>
            <td><span class="risk-pill risk-${p.result.risk_level}"><span class="risk-dot"></span>${p.result.risk_level}</span></td>
            <td>
              <div style="display:flex;align-items:center;gap:8px">
                <div class="progress-bar" style="width:60px">
                  <div class="progress-fill" style="width:${p.result.delay_probability}%;background:${p.result.delay_probability > 70 ? 'var(--danger)' : p.result.delay_probability > 40 ? 'var(--warn)' : 'var(--accent)'}"></div>
                </div>
                <span style="font-size:0.78rem">${p.result.delay_probability}%</span>
              </div>
            </td>
            <td><span class="badge ${p.result.is_delayed ? 'badge-red' : 'badge-green'}">${p.result.is_delayed ? 'Delayed' : 'On Time'}</span></td>
            <td style="color:var(--muted);font-size:0.8rem">${(p.created_at || '').slice(0,10)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;

  if (CG.isDemoMode()) return;
  apiRequest('/predictions/history').then(d => {
    const rows = (d.predictions || []).slice(0, 8);
    if (rows.length) {
      wrap.querySelector('tbody').innerHTML = rows.map(p => `
        <tr>
          <td style="font-family:'Syne',sans-serif;font-weight:600;color:var(--text)">${p.shipment.order_id || '—'}</td>
          <td>${p.shipment.transport_mode || '—'}</td>
          <td>${p.shipment.weather_conditions || '—'}</td>
          <td><span class="risk-pill risk-${p.result.risk_level}"><span class="risk-dot"></span>${p.result.risk_level}</span></td>
          <td>${p.result.delay_probability}%</td>
          <td><span class="badge ${p.result.is_delayed ? 'badge-red' : 'badge-green'}">${p.result.is_delayed ? 'Delayed' : 'On Time'}</span></td>
          <td style="color:var(--muted);font-size:0.8rem">${p.created_at.slice(0,10)}</td>
        </tr>
      `).join('');
    }
  }).catch(() => {});
}
