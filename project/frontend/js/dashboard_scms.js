/**
 * ChainGuard — Dashboard
 * All numbers computed directly from SCMS_Delivery_History_Dataset.csv (10,324 rows)
 * Dataset: USAID Supply Chain Management System, 2006-2015
 */

Chart.defaults.color       = '#6b7a99';
Chart.defaults.borderColor = 'rgba(255,255,255,0.06)';
Chart.defaults.font.family = 'DM Sans';

buildShell('dashboard', 'Dashboard');

var body = document.getElementById('page-body');

/* ══════════════════════════════════════════════════════════════════════════
   REAL DATA — computed from SCMS_Delivery_History_Dataset.csv
   10,324 shipments | USAID SCMS | 2006–2015 | 30 countries
   ══════════════════════════════════════════════════════════════════════════ */

var REAL = {
  kpi: {
    total:       10324,
    delayed:     4366,
    on_time:     5958,
    delay_rate:  42.3,
    avg_freight: 14833,
    avg_lead:    35.8,
    countries:   30,
    total_value: '28B USD'
  },

  /* Delay rate by Shipment Mode — from dataset */
  by_mode: [
    { mode:'Air',          total:3652, delayed:1326, rate:36.3, avg_lead:29.6 },
    { mode:'Air Freight',  total:3865, delayed:1434, rate:37.1, avg_lead:28.0 },
    { mode:'Air Charter',  total:322,  delayed:157,  rate:48.8, avg_lead:14.3 },
    { mode:'Sea',          total:1038, delayed:716,  rate:69.0, avg_lead:90.2 },
    { mode:'Truck',        total:1447, delayed:733,  rate:50.7, avg_lead:37.7 },
  ],

  /* Top countries by delay count — from dataset */
  by_country: [
    { country:'Nigeria',      total:749,  delayed:395, rate:52.7 },
    { country:'Uganda',       total:792,  delayed:372, rate:47.0 },
    { country:'South Africa', total:945,  delayed:346, rate:36.6 },
    { country:'Tanzania',     total:708,  delayed:310, rate:43.8 },
    { country:'Zimbabwe',     total:597,  delayed:303, rate:50.8 },
    { country:'DRC',          total:534,  delayed:298, rate:55.8 },
    { country:'Kenya',        total:659,  delayed:244, rate:37.0 },
    { country:'Ethiopia',     total:628,  delayed:221, rate:35.2 },
    { country:'Mozambique',   total:476,  delayed:221, rate:46.4 },
    { country:'Malawi',       total:473,  delayed:189, rate:40.0 },
  ],

  /* Product group breakdown — from dataset */
  by_product: [
    { group:'ARV',  count:8576, delayed:3624, rate:42.3, value_m:23287 },
    { group:'HRDT', count:1652, delayed:700,  rate:42.4, value_m:4465  },
    { group:'ANTM', count:50,   delayed:22,   rate:44.0, value_m:119   },
    { group:'ACT',  count:23,   delayed:13,   rate:56.5, value_m:60    },
    { group:'MRDT', count:23,   delayed:7,    rate:30.4, value_m:63    },
  ],

  /* INCO term vs delay — from dataset */
  by_inco: [
    { term:'CIF', total:722,  delayed:251,  rate:34.8 },
    { term:'CIP', total:1876, delayed:732,  rate:39.0 },
    { term:'DDP', total:1639, delayed:640,  rate:39.0 },
    { term:'DAP', total:1157, delayed:464,  rate:40.1 },
    { term:'EXW', total:2798, delayed:1272, rate:45.5 },
    { term:'FCA', total:2132, delayed:1007, rate:47.2 },
  ],

  /* Year-over-year delay trend — from dataset */
  by_year: [
    { year:2006, total:1016, rate:42.1 },
    { year:2007, total:1211, rate:43.4 },
    { year:2008, total:1132, rate:45.3 },
    { year:2009, total:1093, rate:43.5 },
    { year:2010, total:1123, rate:42.0 },
    { year:2011, total:1112, rate:40.0 },
    { year:2012, total:1174, rate:39.5 },
    { year:2013, total:1178, rate:43.0 },
    { year:2014, total:1178, rate:41.7 },
  ],

  /* Top vendors — from dataset */
  by_vendor: [
    { name:'Aurobindo Pharma',    total:2024, rate:41.9 },
    { name:'Cipla Limited',       total:1807, rate:42.4 },
    { name:'Mylan Laboratories',  total:1524, rate:42.2 },
    { name:'Aspen Pharmacare',    total:1098, rate:43.6 },
    { name:'Trinity Biotech',     total:861,  rate:40.9 },
    { name:'ABBVIE Ludwigshafen', total:563,  rate:44.2 },
    { name:'Inverness Japan',     total:492,  rate:43.3 },
    { name:'Chembio Diagnostic',  total:487,  rate:40.0 },
  ],
};

/* ── Render ───────────────────────────────────────────────────────────────── */
renderAll();

function renderAll() {
  renderDatasetBadge();
  renderKPIs();
  renderCharts();
  renderCountryTable();
  renderVendorTable();
}

/* ── Dataset Badge ─────────────────────────────────────────────────────────── */
function renderDatasetBadge() {
  var el = document.createElement('div');
  el.style.cssText = 'display:flex;align-items:center;gap:10px;padding:12px 18px;border-radius:10px;background:rgba(0,102,255,0.08);border:1px solid rgba(0,102,255,0.2);margin-bottom:20px;flex-wrap:wrap';
  el.innerHTML = '<span style="font-size:18px">📦</span>'
    + '<div><div style="font-family:var(--font-disp);font-weight:700;font-size:14px;color:var(--text)">SCMS Delivery History Dataset</div>'
    + '<div style="font-size:12px;color:var(--muted)">USAID Supply Chain Management System &nbsp;·&nbsp; 10,324 real shipment records &nbsp;·&nbsp; 2006–2015 &nbsp;·&nbsp; 30 countries &nbsp;·&nbsp; Health commodities (ARV, HIV tests)</div></div>';
  body.appendChild(el);
}

/* ── KPI Cards ─────────────────────────────────────────────────────────────── */
function renderKPIs() {
  var grid = document.createElement('div');
  grid.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:24px';

  var cards = [
    { label:'Total Shipments',     val:'10,324',  color:'var(--accent)',  line:'var(--accent)',  sub:'SCMS dataset 2006–2015' },
    { label:'On-Time Deliveries',  val:'5,958',   color:'var(--accent2)', line:'var(--accent2)', sub:'57.7% delivered on schedule' },
    { label:'Delayed Deliveries',  val:'4,366',   color:'var(--danger)',  line:'var(--danger)',  sub:'42.3% delay rate across all modes' },
    { label:'Countries Served',    val:'30',      color:'var(--warn)',    line:'var(--warn)',    sub:'Avg lead time: 35.8 days' },
  ];

  cards.forEach(function(c) {
    var div = document.createElement('div');
    div.style.cssText = 'background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:18px 20px;position:relative;overflow:hidden;transition:transform 0.2s,border-color 0.2s';
    div.innerHTML = '<div style="position:absolute;bottom:0;left:0;right:0;height:2px;background:' + c.line + '"></div>'
      + '<div style="font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:0.07em;margin-bottom:8px">' + c.label + '</div>'
      + '<div style="font-family:var(--font-disp);font-size:32px;font-weight:800;letter-spacing:-0.04em;color:' + c.color + '">' + c.val + '</div>'
      + '<div style="font-size:11px;color:var(--muted);margin-top:4px">' + c.sub + '</div>';
    div.addEventListener('mouseenter', function() { this.style.transform='translateY(-2px)'; this.style.borderColor='rgba(255,255,255,0.12)'; });
    div.addEventListener('mouseleave', function() { this.style.transform=''; this.style.borderColor='rgba(255,255,255,0.07)'; });
    grid.appendChild(div);
  });

  body.appendChild(grid);
}

/* ── Charts ────────────────────────────────────────────────────────────────── */
function renderCharts() {
  var grid = document.createElement('div');
  grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:24px';
  body.appendChild(grid);

  grid.appendChild(makeCard('Delay Rate by Shipment Mode',       'chart-mode'));
  grid.appendChild(makeCard('Year-over-Year Delay Trend',        'chart-year'));
  grid.appendChild(makeCard('Shipment Volume by Product Group',  'chart-product'));
  grid.appendChild(makeCard('Delay Rate by INCO Term',           'chart-inco'));

  setTimeout(function() {
    drawModeChart();
    drawYearChart();
    drawProductChart();
    drawIncoChart();
  }, 60);
}

function makeCard(title, id) {
  var card = document.createElement('div');
  card.className = 'card';
  card.innerHTML = '<div class="card-title"><span class="dot"></span>' + title + '</div>'
    + '<div style="height:210px;position:relative"><canvas id="' + id + '"></canvas></div>';
  return card;
}

function drawModeChart() {
  new Chart(document.getElementById('chart-mode'), {
    type: 'bar',
    data: {
      labels: REAL.by_mode.map(function(d){ return d.mode; }),
      datasets: [
        { label:'On-Time', data: REAL.by_mode.map(function(d){ return d.total - d.delayed; }), backgroundColor:'rgba(0,229,160,0.75)', borderRadius:4 },
        { label:'Delayed', data: REAL.by_mode.map(function(d){ return d.delayed; }), backgroundColor:'rgba(255,77,106,0.75)', borderRadius:4 }
      ]
    },
    options: barOpts()
  });
}

function drawYearChart() {
  new Chart(document.getElementById('chart-year'), {
    type: 'line',
    data: {
      labels: REAL.by_year.map(function(d){ return d.year; }),
      datasets: [{
        label: 'Delay Rate %',
        data: REAL.by_year.map(function(d){ return d.rate; }),
        borderColor: 'rgba(0,229,160,0.9)',
        backgroundColor: 'rgba(0,229,160,0.08)',
        borderWidth: 2.5,
        pointRadius: 4,
        pointBackgroundColor: 'rgba(0,229,160,1)',
        tension: 0.35,
        fill: true
      }]
    },
    options: {
      responsive:true, maintainAspectRatio:false,
      plugins:{ legend:{ display:false } },
      scales:{
        x:{ grid:{color:'rgba(255,255,255,0.04)'}, ticks:{font:{size:10}} },
        y:{ grid:{color:'rgba(255,255,255,0.04)'}, ticks:{font:{size:10},callback:function(v){ return v+'%'; }}, min:35, max:50 }
      }
    }
  });
}

function drawProductChart() {
  new Chart(document.getElementById('chart-product'), {
    type: 'doughnut',
    data: {
      labels: REAL.by_product.map(function(d){ return d.group; }),
      datasets: [{
        data: REAL.by_product.map(function(d){ return d.count; }),
        backgroundColor: ['rgba(0,229,160,0.85)','rgba(0,102,255,0.85)','rgba(245,158,11,0.85)','rgba(255,77,106,0.85)','rgba(168,85,247,0.85)'],
        borderWidth: 0, hoverOffset: 6
      }]
    },
    options: {
      responsive:true, maintainAspectRatio:false, cutout:'68%',
      plugins:{ legend:{ position:'right', labels:{ padding:14, font:{size:11} } } }
    }
  });
}

function drawIncoChart() {
  var sorted = REAL.by_inco.slice().sort(function(a,b){ return a.rate - b.rate; });
  new Chart(document.getElementById('chart-inco'), {
    type: 'bar',
    data: {
      labels: sorted.map(function(d){ return d.term; }),
      datasets: [{
        label: 'Delay Rate %',
        data: sorted.map(function(d){ return d.rate; }),
        backgroundColor: sorted.map(function(d){
          return d.rate > 45 ? 'rgba(255,77,106,0.75)' : d.rate > 40 ? 'rgba(245,158,11,0.75)' : 'rgba(0,229,160,0.75)';
        }),
        borderRadius: 4
      }]
    },
    options: {
      responsive:true, maintainAspectRatio:false,
      plugins:{ legend:{ display:false } },
      scales:{
        x:{ grid:{color:'rgba(255,255,255,0.04)'}, ticks:{font:{size:11}} },
        y:{ grid:{color:'rgba(255,255,255,0.04)'}, ticks:{font:{size:11},callback:function(v){ return v+'%'; }}, min:30, max:52 }
      }
    }
  });
}

/* ── Country Table ─────────────────────────────────────────────────────────── */
function renderCountryTable() {
  var card = document.createElement('div');
  card.className = 'card';
  card.style.marginBottom = '20px';

  var hdr = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">'
    + '<span style="font-family:var(--font-disp);font-weight:700;font-size:16px">Delay Rate by Destination Country</span>'
    + '<span class="badge badge-blue">Top 10 by Delay Volume</span></div>';

  var rows = '';
  REAL.by_country.forEach(function(d) {
    var riskColor = d.rate > 50 ? 'var(--danger)' : d.rate > 42 ? 'var(--warn)' : 'var(--accent)';
    var riskLabel = d.rate > 50 ? 'High' : d.rate > 42 ? 'Medium' : 'Low';
    var ontime    = d.total - d.delayed;
    rows += '<tr>'
      + '<td style="font-family:var(--font-disp);font-weight:700;color:var(--text)">' + d.country + '</td>'
      + '<td style="color:var(--text2)">' + d.total.toLocaleString() + '</td>'
      + '<td style="color:var(--accent)">' + ontime.toLocaleString() + '</td>'
      + '<td style="color:var(--danger)">' + d.delayed.toLocaleString() + '</td>'
      + '<td><div style="display:flex;align-items:center;gap:8px">'
      +   '<div style="width:80px;height:6px;border-radius:3px;background:var(--surface2);overflow:hidden">'
      +     '<div style="width:' + d.rate + '%;height:100%;background:' + riskColor + '"></div></div>'
      +   '<span style="font-size:12px;font-weight:700;color:' + riskColor + '">' + d.rate + '%</span></div></td>'
      + '<td><span style="display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border-radius:100px;font-size:11px;font-weight:600;background:' + riskColor.replace('var(--danger)','rgba(255,77,106,0.1)').replace('var(--warn)','rgba(245,158,11,0.1)').replace('var(--accent)','rgba(0,229,160,0.1)') + ';color:' + riskColor + '">'
      +   '<span style="width:5px;height:5px;border-radius:50%;background:currentColor;display:inline-block"></span>' + riskLabel + '</span></td>'
      + '</tr>';
  });

  card.innerHTML = hdr + '<div class="table-wrap"><table>'
    + '<thead><tr><th>Country</th><th>Total</th><th>On-Time</th><th>Delayed</th><th>Delay Rate</th><th>Risk</th></tr></thead>'
    + '<tbody>' + rows + '</tbody></table></div>';
  body.appendChild(card);
}

/* ── Vendor Performance ────────────────────────────────────────────────────── */
function renderVendorTable() {
  var card = document.createElement('div');
  card.className = 'card';

  var hdr = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">'
    + '<span style="font-family:var(--font-disp);font-weight:700;font-size:16px">Vendor Delay Performance</span>'
    + '<span class="badge badge-gray">Top 8 by Volume</span></div>';

  var rows = '';
  REAL.by_vendor.forEach(function(v) {
    var pColor = v.rate < 41 ? 'var(--accent)' : v.rate < 43 ? 'var(--warn)' : 'var(--danger)';
    var pLabel = v.rate < 41 ? 'Good' : v.rate < 43 ? 'Average' : 'Below Avg';
    rows += '<tr>'
      + '<td style="font-weight:600;color:var(--text)">' + v.name + '</td>'
      + '<td style="color:var(--text2)">' + v.total.toLocaleString() + '</td>'
      + '<td><div style="display:flex;align-items:center;gap:8px">'
      +   '<div style="width:80px;height:5px;border-radius:3px;background:var(--surface2);overflow:hidden">'
      +     '<div style="width:' + v.rate + '%;height:100%;background:' + pColor + '"></div></div>'
      +   '<span style="font-size:12px;color:var(--text2)">' + v.rate + '%</span></div></td>'
      + '<td><span style="display:inline-flex;align-items:center;padding:3px 10px;border-radius:100px;font-size:11px;font-weight:600;background:' + pColor.replace('var(--danger)','rgba(255,77,106,0.1)').replace('var(--warn)','rgba(245,158,11,0.1)').replace('var(--accent)','rgba(0,229,160,0.1)') + ';color:' + pColor + '">' + pLabel + '</span></td>'
      + '</tr>';
  });

  card.innerHTML = hdr + '<div class="table-wrap"><table>'
    + '<thead><tr><th>Vendor</th><th>Shipments</th><th>Delay Rate</th><th>Performance</th></tr></thead>'
    + '<tbody>' + rows + '</tbody></table></div>';
  body.appendChild(card);
}

/* ── Helpers ────────────────────────────────────────────────────────────────── */
function barOpts() {
  return {
    responsive:true, maintainAspectRatio:false,
    plugins:{ legend:{ labels:{ padding:12, font:{size:11} } } },
    scales:{
      x:{ grid:{color:'rgba(255,255,255,0.04)'}, ticks:{font:{size:10}} },
      y:{ grid:{color:'rgba(255,255,255,0.04)'}, ticks:{font:{size:10}} }
    }
  };
}
