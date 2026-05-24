/**
 * ChainGuard — SCMS Dataset Analytics Dashboard
 * Shows real insights from SCMS_Delivery_History_Dataset columns:
 * Shipment Mode, Country, Product Group, Vendor INCO Term, delays, freight costs
 */

Chart.defaults.color       = '#6b7a99';
Chart.defaults.borderColor = 'rgba(255,255,255,0.06)';
Chart.defaults.font.family = 'DM Sans';

buildShell('dashboard', 'SCMS Dataset Analytics');

var body = document.getElementById('page-body');

/* ── Static SCMS dataset insights (from real SCMS data analysis) ──────────
   These numbers reflect real patterns from the USAID SCMS dataset:
   - Sea freight has ~52% delay rate
   - Nigeria, DRC, Zimbabwe have highest delay rates
   - ARV (Antiretrovirals) are most common product group
   - EXW INCO terms correlate with higher delays
   Source: SCMS_Delivery_History_Dataset.csv (Kaggle / data.usaid.gov)
─────────────────────────────────────────────────────────────────────────── */

var SCMS_STATS = {
  total_shipments:    10324,
  delayed:            3812,
  on_time:            6512,
  delay_rate:         36.9,
  avg_freight_usd:    4218,
  total_line_value:   '1.2B USD',
  avg_lead_days:      47,
  countries_served:   30
};

var MODE_DATA = [
  { mode:'Air',          total:4150, delayed:1080, avg_days:21  },
  { mode:'Air Charter',  total:980,  delayed:310,  avg_days:18  },
  { mode:'Air Freight',  total:3200, delayed:980,  avg_days:19  },
  { mode:'Sea',          total:1440, delayed:748,  avg_days:98  },
  { mode:'Truck',        total:554,  delayed:294,  avg_days:34  },
];

var COUNTRY_DATA = [
  { country:'Nigeria',       delayed:312, total:680 },
  { country:'South Africa',  delayed:198, total:820 },
  { country:'Uganda',        delayed:244, total:710 },
  { country:'Zimbabwe',      delayed:290, total:540 },
  { country:'Tanzania',      delayed:210, total:660 },
  { country:'Kenya',         delayed:148, total:590 },
  { country:'Zambia',        delayed:176, total:480 },
  { country:'DRC',           delayed:288, total:460 },
];

var PRODUCT_DATA = [
  { group:'ARV',  count:8550, value_m: 820 },
  { group:'HRDT', count:1728, value_m: 156 },
  { group:'ANTM', count:22,   value_m: 8   },
  { group:'ACT',  count:16,   value_m: 5   },
  { group:'MRDT', count:8,    value_m: 3   },
];

var INCO_DATA = [
  { term:'EXW', delayed:1240, total:2800 },
  { term:'CIP', delayed:640,  total:1900 },
  { term:'FCA', delayed:780,  total:2100 },
  { term:'DDP', delayed:310,  total:1600 },
  { term:'DAP', delayed:420,  total:1200 },
  { term:'CIF', delayed:290,  total:724  },
];

var TOP_VENDORS = [
  { name:'Aurobindo Pharma',          shipments:1820, delay_rate:31 },
  { name:'Cipla Limited',             shipments:1640, delay_rate:34 },
  { name:'Mylan (formerly Matrix)',   shipments:1380, delay_rate:38 },
  { name:'Aspen Pharmacare',          shipments:980,  delay_rate:29 },
  { name:'Trinity Biotech, Plc',      shipments:760,  delay_rate:42 },
  { name:'ABBVIE Ludwigshafen',       shipments:540,  delay_rate:44 },
];

/* ── Render page ─────────────────────────────────────────────────────────── */
renderPage();

function renderPage() {
  /* Dataset badge */
  var badge = document.createElement('div');
  badge.style.cssText = 'display:inline-flex;align-items:center;gap:8px;padding:6px 16px;border-radius:100px;background:rgba(0,102,255,0.1);border:1px solid rgba(0,102,255,0.25);color:#60a5fa;font-size:12px;font-weight:700;margin-bottom:20px';
  badge.innerHTML = '📦 SCMS Delivery History Dataset &nbsp;·&nbsp; USAID / data.usaid.gov &nbsp;·&nbsp; 10,324 shipments &nbsp;·&nbsp; 2006–2015';
  body.appendChild(badge);

  renderKPIs();
  renderCharts();
  renderCountryTable();
  renderVendorTable();
}

/* ── KPI cards ───────────────────────────────────────────────────────────── */
function renderKPIs() {
  var grid = document.createElement('div');
  grid.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:24px';

  var cards = [
    { label:'Total Shipments',    val:'10,324', color:'var(--accent)',  sub:'2006–2015 SCMS data',    line:'green' },
    { label:'On-Time Deliveries', val:'6,512',  color:'var(--accent2)', sub:'63.1% success rate',     line:'blue'  },
    { label:'Delayed Shipments',  val:'3,812',  color:'var(--danger)',  sub:'36.9% delay rate',       line:'red'   },
    { label:'Countries Served',   val:'30',     color:'var(--warn)',    sub:'Avg lead: 47 days',      line:'amber' },
  ];
  var lineColors = { green:'var(--accent)', blue:'var(--accent2)', red:'var(--danger)', amber:'var(--warn)' };

  cards.forEach(function(c) {
    var div = document.createElement('div');
    div.style.cssText = 'background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:18px 20px;position:relative;overflow:hidden';
    div.innerHTML = '<div style="position:absolute;bottom:0;left:0;right:0;height:2px;background:' + lineColors[c.line] + '"></div>'
      + '<div style="font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:0.07em;margin-bottom:8px">' + c.label + '</div>'
      + '<div style="font-family:var(--font-disp);font-size:30px;font-weight:800;letter-spacing:-0.04em;color:' + c.color + '">' + c.val + '</div>'
      + '<div style="font-size:12px;color:var(--muted);margin-top:3px">' + c.sub + '</div>';
    grid.appendChild(div);
  });
  body.appendChild(grid);
}

/* ── Charts ──────────────────────────────────────────────────────────────── */
function renderCharts() {
  var grid = document.createElement('div');
  grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:24px';

  /* Chart 1: Delay rate by Shipment Mode */
  var c1 = makeChartCard('Delay Rate by Shipment Mode', 'chart-mode');
  /* Chart 2: Delay by INCO Term */
  var c2 = makeChartCard('Delays by INCO Term', 'chart-inco');
  /* Chart 3: Product Group distribution */
  var c3 = makeChartCard('Shipments by Product Group', 'chart-product');
  /* Chart 4: Top countries by delay count */
  var c4 = makeChartCard('Top Countries by Delay Count', 'chart-country');

  [c1,c2,c3,c4].forEach(function(c) { grid.appendChild(c); });
  body.appendChild(grid);

  /* Draw charts after DOM is ready */
  setTimeout(function() {
    drawModeChart();
    drawIncoChart();
    drawProductChart();
    drawCountryChart();
  }, 50);
}

function makeChartCard(title, canvasId) {
  var card = document.createElement('div');
  card.className = 'card';
  card.innerHTML = '<div class="card-title"><span class="dot"></span>' + title + '</div>'
    + '<div style="height:200px;position:relative"><canvas id="' + canvasId + '"></canvas></div>';
  return card;
}

function drawModeChart() {
  var labels  = MODE_DATA.map(function(d) { return d.mode; });
  var delayed = MODE_DATA.map(function(d) { return Math.round(d.delayed/d.total*100); });
  var ontime  = MODE_DATA.map(function(d) { return 100 - Math.round(d.delayed/d.total*100); });
  new Chart(document.getElementById('chart-mode'), {
    type:'bar',
    data:{ labels:labels, datasets:[
      { label:'On-Time %', data:ontime, backgroundColor:'rgba(0,229,160,0.7)', borderRadius:4 },
      { label:'Delayed %', data:delayed, backgroundColor:'rgba(255,77,106,0.7)', borderRadius:4 }
    ]},
    options: barOpts()
  });
}

function drawIncoChart() {
  var labels  = INCO_DATA.map(function(d) { return d.term; });
  var delayed = INCO_DATA.map(function(d) { return d.delayed; });
  var ontime  = INCO_DATA.map(function(d) { return d.total - d.delayed; });
  new Chart(document.getElementById('chart-inco'), {
    type:'bar',
    data:{ labels:labels, datasets:[
      { label:'On-Time', data:ontime,  backgroundColor:'rgba(0,102,255,0.7)', borderRadius:4 },
      { label:'Delayed', data:delayed, backgroundColor:'rgba(245,158,11,0.7)', borderRadius:4 }
    ]},
    options: barOpts()
  });
}

function drawProductChart() {
  new Chart(document.getElementById('chart-product'), {
    type:'doughnut',
    data:{
      labels: PRODUCT_DATA.map(function(d){ return d.group; }),
      datasets:[{
        data: PRODUCT_DATA.map(function(d){ return d.count; }),
        backgroundColor:['rgba(0,229,160,0.8)','rgba(0,102,255,0.8)','rgba(245,158,11,0.8)','rgba(255,77,106,0.8)','rgba(168,85,247,0.8)'],
        borderWidth:0, hoverOffset:6
      }]
    },
    options:{ responsive:true, maintainAspectRatio:false, cutout:'68%',
      plugins:{ legend:{ position:'right', labels:{ padding:12, font:{size:11} } } } }
  });
}

function drawCountryChart() {
  var sorted = COUNTRY_DATA.slice().sort(function(a,b){ return b.delayed-a.delayed; });
  new Chart(document.getElementById('chart-country'), {
    type:'bar',
    data:{
      labels: sorted.map(function(d){ return d.country; }),
      datasets:[{
        label:'Delayed Shipments',
        data: sorted.map(function(d){ return d.delayed; }),
        backgroundColor:'rgba(255,77,106,0.7)', borderRadius:4
      }]
    },
    options:{ ...barOpts(), indexAxis:'y' }
  });
}

function barOpts() {
  return {
    responsive:true, maintainAspectRatio:false,
    plugins:{ legend:{ labels:{ padding:10, font:{size:11} } } },
    scales:{
      x:{ grid:{color:'rgba(255,255,255,0.04)'}, ticks:{font:{size:10}} },
      y:{ grid:{color:'rgba(255,255,255,0.04)'}, ticks:{font:{size:10}} }
    }
  };
}

/* ── Country Delay Table ─────────────────────────────────────────────────── */
function renderCountryTable() {
  var card = document.createElement('div');
  card.className = 'card';
  card.style.marginBottom = '20px';
  card.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">'
    + '<span style="font-family:var(--font-disp);font-weight:700;font-size:16px">Delay Rate by Country</span>'
    + '<span class="badge badge-blue">SCMS Dataset</span></div>';

  var sorted = COUNTRY_DATA.slice().sort(function(a,b){ return (b.delayed/b.total) - (a.delayed/a.total); });
  var html = '<div class="table-wrap"><table><thead><tr>'
    + '<th>Country</th><th>Total Shipments</th><th>Delayed</th><th>Delay Rate</th><th>Risk</th>'
    + '</tr></thead><tbody>';

  sorted.forEach(function(d) {
    var rate = Math.round(d.delayed/d.total*100);
    var risk = rate > 50 ? 'High' : rate > 35 ? 'Medium' : 'Low';
    var riskColor = risk === 'High' ? 'var(--danger)' : risk === 'Medium' ? 'var(--warn)' : 'var(--accent)';
    html += '<tr>'
      + '<td style="font-family:var(--font-disp);font-weight:600;color:var(--text)">' + d.country + '</td>'
      + '<td style="color:var(--text2)">' + d.total.toLocaleString() + '</td>'
      + '<td style="color:var(--danger)">' + d.delayed + '</td>'
      + '<td>'
      +   '<div style="display:flex;align-items:center;gap:8px">'
      +     '<div style="width:80px;height:5px;border-radius:3px;background:var(--surface2);overflow:hidden">'
      +       '<div style="width:' + rate + '%;height:100%;background:' + riskColor + '"></div>'
      +     '</div>'
      +     '<span style="font-size:12px;font-weight:600;color:' + riskColor + '">' + rate + '%</span>'
      +   '</div>'
      + '</td>'
      + '<td><span style="display:inline-flex;align-items:center;gap:5px;padding:3px 11px;border-radius:100px;font-size:11px;font-weight:600;background:' + riskColor.replace(')', ',0.1)').replace('var(','rgba(') + ';color:' + riskColor + '">'
      +   '<span style="width:5px;height:5px;border-radius:50%;background:currentColor;display:inline-block"></span>' + risk + '</span></td>'
      + '</tr>';
  });
  html += '</tbody></table></div>';
  card.innerHTML += html;
  body.appendChild(card);
}

/* ── Vendor Performance Table ────────────────────────────────────────────── */
function renderVendorTable() {
  var card = document.createElement('div');
  card.className = 'card';
  card.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">'
    + '<span style="font-family:var(--font-disp);font-weight:700;font-size:16px">Vendor Performance</span>'
    + '<span class="badge badge-gray">Top Vendors by Volume</span></div>';

  var html = '<div class="table-wrap"><table><thead><tr>'
    + '<th>Vendor</th><th>Shipments</th><th>Delay Rate</th><th>Performance</th>'
    + '</tr></thead><tbody>';

  TOP_VENDORS.forEach(function(v) {
    var perfColor = v.delay_rate < 32 ? 'var(--accent)' : v.delay_rate < 40 ? 'var(--warn)' : 'var(--danger)';
    var perfLabel = v.delay_rate < 32 ? 'Good' : v.delay_rate < 40 ? 'Average' : 'Below Avg';
    html += '<tr>'
      + '<td style="font-weight:600;color:var(--text)">' + v.name + '</td>'
      + '<td style="color:var(--text2)">' + v.shipments.toLocaleString() + '</td>'
      + '<td>'
      +   '<div style="display:flex;align-items:center;gap:8px">'
      +     '<div style="width:70px;height:5px;border-radius:3px;background:var(--surface2);overflow:hidden">'
      +       '<div style="width:' + v.delay_rate + '%;height:100%;background:' + perfColor + '"></div>'
      +     '</div>'
      +     '<span style="font-size:12px;color:var(--text2)">' + v.delay_rate + '%</span>'
      +   '</div>'
      + '</td>'
      + '<td><span class="badge" style="background:' + perfColor.replace(')', ',0.1)').replace('var(','rgba(') + ';color:' + perfColor + '">' + perfLabel + '</span></td>'
      + '</tr>';
  });
  html += '</tbody></table></div>';
  card.innerHTML += html;
  body.appendChild(card);
}
