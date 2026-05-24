/**
 * ChainGuard — History Page JS
 * Filterable prediction history table with slide-out detail drawer.
 * No template literals — ES5-compatible string concatenation only.
 */

buildShell('history', 'Prediction History');
seedDemoData();

var allPredictions = [];
var filterStatus   = 'all';
var filterRisk     = 'all';
var currentPage    = 1;
var PAGE_SIZE      = 12;

/* ── Build static page structure ─────────────────────────────────────────── */
var body = document.getElementById('page-body');

var card = document.createElement('div');
card.className = 'card';
body.appendChild(card);

/* Header row */
var hdr = document.createElement('div');
hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:10px';
card.appendChild(hdr);

var title = document.createElement('span');
title.style.cssText = 'font-family:var(--font-disp);font-weight:700;font-size:1.1rem';
title.textContent = 'All Predictions';
hdr.appendChild(title);

/* Filters */
var filters = document.createElement('div');
filters.style.cssText = 'display:flex;gap:8px;align-items:center;flex-wrap:wrap';
hdr.appendChild(filters);

function makeFilterBtn(label, onclick) {
  var b = document.createElement('button');
  b.className = 'filter-btn';
  b.textContent = label;
  b.addEventListener('click', onclick);
  return b;
}

var btnAll     = makeFilterBtn('All Status', function() { filterStatus='all'; setActive(btnAll,[btnAll,btnDelayed,btnOnTime]); resetPage(); });
var btnDelayed = makeFilterBtn('Delayed',    function() { filterStatus='delayed'; setActive(btnDelayed,[btnAll,btnDelayed,btnOnTime]); resetPage(); });
var btnOnTime  = makeFilterBtn('On Time',    function() { filterStatus='ontime'; setActive(btnOnTime,[btnAll,btnDelayed,btnOnTime]); resetPage(); });
btnAll.classList.add('active');
[btnAll, btnDelayed, btnOnTime].forEach(function(b) { filters.appendChild(b); });

var riskSel = document.createElement('select');
riskSel.style.cssText = 'padding:6px 10px;background:var(--bg);border:1px solid var(--border);border-radius:7px;color:var(--text2);font-size:12px;cursor:pointer';
['All Risk','High','Medium','Low'].forEach(function(opt) {
  var o = document.createElement('option');
  o.value = opt === 'All Risk' ? 'all' : opt;
  o.textContent = opt;
  riskSel.appendChild(o);
});
riskSel.addEventListener('change', function() { filterRisk = this.value; resetPage(); });
filters.appendChild(riskSel);

var clearBtn = makeFilterBtn('🗑 Clear History', function() {
  if (confirm('Clear all prediction history?')) {
    DemoStore.clear('predictions');
    allPredictions = [];
    renderTable();
    toast('History cleared.', 'info');
  }
});
clearBtn.style.color = 'var(--danger)';
clearBtn.style.borderColor = 'rgba(255,77,106,0.3)';
filters.appendChild(clearBtn);

/* Table container */
var tableWrap = document.createElement('div');
tableWrap.className = 'table-wrap';
tableWrap.id = 'histTableWrap';
card.appendChild(tableWrap);

/* Pagination */
var pgWrap = document.createElement('div');
pgWrap.style.cssText = 'display:flex;justify-content:center;gap:6px;margin-top:16px';
pgWrap.id = 'pgWrap';
card.appendChild(pgWrap);

/* ── Load data ───────────────────────────────────────────────────────────── */
allPredictions = DemoStore.get('predictions');
renderTable();

/* Also try live API */
if (!CG.isDemoMode()) {
  apiRequest('/predictions/history').then(function(d) {
    if (d.predictions && d.predictions.length) {
      allPredictions = d.predictions.map(function(p) {
        return {
          id: p.id,
          shipment: {
            order_id: p.shipment.order_id,
            transport: p.shipment.transport_mode,
            weather: p.shipment.weather_conditions,
            traffic: p.shipment.traffic_conditions,
            origin: p.shipment.origin,
            destination: p.shipment.destination,
            distance: p.shipment.distance_km,
            weight: p.shipment.weight_kg,
            priority: p.shipment.priority
          },
          result: {
            delayed: p.result.is_delayed === 1,
            prob: p.result.delay_probability,
            risk: p.result.risk_level,
            delay_days: p.result.estimated_delay_days,
            recs: p.result.recommendations || []
          },
          created_at: p.created_at
        };
      });
      renderTable();
    }
  }).catch(function() {});
}

/* ── Render table ────────────────────────────────────────────────────────── */
function getFiltered() {
  return allPredictions.filter(function(p) {
    if (filterStatus === 'delayed' && !p.result.delayed) return false;
    if (filterStatus === 'ontime'  &&  p.result.delayed) return false;
    if (filterRisk !== 'all' && p.result.risk !== filterRisk) return false;
    return true;
  });
}

function renderTable() {
  var filtered   = getFiltered();
  var totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  if (currentPage > totalPages) currentPage = 1;
  var start = (currentPage - 1) * PAGE_SIZE;
  var items = filtered.slice(start, start + PAGE_SIZE);

  tableWrap.innerHTML = '';
  pgWrap.innerHTML = '';

  if (!filtered.length) {
    var empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.innerHTML = '<div class="empty-icon">&#x1F50D;</div><h3>No results</h3><p>Adjust filters or run a prediction first.</p>';
    tableWrap.appendChild(empty);
    return;
  }

  /* Table */
  var tbl = document.createElement('table');
  tbl.innerHTML = '<thead><tr>'
    + '<th>#</th><th>Order ID</th><th>Route</th><th>Transport</th>'
    + '<th>Weather</th><th>Traffic</th><th>Risk</th>'
    + '<th>Probability</th><th>Status</th><th>Date</th>'
    + '</tr></thead>';
  var tbody = document.createElement('tbody');

  items.forEach(function(p, i) {
    var prob  = p.result.prob || 0;
    var pCol  = prob > 70 ? 'var(--danger)' : prob > 40 ? 'var(--warn)' : 'var(--accent)';
    var rCol  = p.result.risk === 'High' ? 'var(--danger)' : p.result.risk === 'Medium' ? 'var(--warn)' : 'var(--accent)';
    var route = (p.shipment.origin || '?') + ' \u2192 ' + (p.shipment.destination || '?');

    var tr = document.createElement('tr');
    tr.style.cursor = 'pointer';
    tr.innerHTML = '<td style="color:var(--muted);font-size:11px">' + (start + i + 1) + '</td>'
      + '<td style="font-family:var(--font-disp);font-weight:600;color:var(--text)">' + (p.shipment.order_id || '\u2014') + '</td>'
      + '<td style="color:var(--muted);font-size:11px;max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + route + '</td>'
      + '<td style="color:var(--text2)">' + (p.shipment.transport || '\u2014') + '</td>'
      + '<td style="color:var(--text2)">' + (p.shipment.weather || '\u2014') + '</td>'
      + '<td style="color:var(--text2)">' + (p.shipment.traffic || '\u2014') + '</td>'
      + '<td><span style="display:inline-flex;align-items:center;gap:5px;padding:3px 11px;border-radius:100px;font-size:11px;font-weight:600;background:' + rCol.replace(')', ',0.1)').replace('var','rgba').replace(/\(--\w+\)/,'') + ';color:' + rCol + '">'
      +   '<span style="width:6px;height:6px;border-radius:50%;background:' + rCol + ';display:inline-block"></span>' + (p.result.risk || 'Low') + '</span></td>'
      + '<td>'
      +   '<div style="display:flex;align-items:center;gap:6px">'
      +     '<div style="width:46px;height:4px;border-radius:2px;background:var(--surface2);overflow:hidden">'
      +       '<div style="width:' + prob + '%;height:100%;background:' + pCol + '"></div>'
      +     '</div>'
      +     '<span style="font-size:11px;color:var(--text2)">' + prob + '%</span>'
      +   '</div>'
      + '</td>'
      + '<td><span class="badge ' + (p.result.delayed ? 'badge-red' : 'badge-green') + '">' + (p.result.delayed ? '\u26A0 Delayed' : '\u2713 On Time') + '</span></td>'
      + '<td style="color:var(--muted);font-size:11px">' + (p.created_at || '').slice(0, 10) + '</td>';

    (function(pred) {
      tr.addEventListener('click', function() { openDrawer(pred); });
    })(p);

    tr.addEventListener('mouseenter', function() { this.style.background = 'var(--surface2)'; });
    tr.addEventListener('mouseleave', function() { this.style.background = ''; });
    tbody.appendChild(tr);
  });

  tbl.appendChild(tbody);
  tableWrap.appendChild(tbl);

  /* Count line */
  var countLine = document.createElement('div');
  countLine.style.cssText = 'padding:10px 14px 0;font-size:0.8rem;color:var(--muted)';
  countLine.textContent = filtered.length + ' records \u00B7 Page ' + currentPage + ' of ' + totalPages;
  tableWrap.appendChild(countLine);

  /* Pagination buttons */
  if (totalPages > 1) {
    for (var pg = 1; pg <= totalPages; pg++) {
      (function(p) {
        var btn = document.createElement('button');
        btn.className = 'pg-btn' + (p === currentPage ? ' active' : '');
        btn.textContent = p;
        btn.addEventListener('click', function() { currentPage = p; renderTable(); });
        pgWrap.appendChild(btn);
      })(pg);
    }
  }
}

/* ── Drawer ──────────────────────────────────────────────────────────────── */
function openDrawer(p) {
  var r = p.result;
  var s = p.shipment;
  var pCol = r.prob > 70 ? 'var(--danger)' : r.prob > 40 ? 'var(--warn)' : 'var(--accent)';

  var html = '<div style="display:flex;justify-content:space-between;align-items:start;margin-bottom:22px">'
    + '<div><div style="font-family:var(--font-disp);font-weight:800;font-size:1.15rem">' + (s.order_id || 'Shipment') + '</div>'
    + '<div style="color:var(--muted);font-size:0.8rem;margin-top:2px">' + (p.created_at || '').slice(0, 16).replace('T', ' ') + '</div></div>'
    + '<button id="drawerClose" style="background:var(--surface2);border:1px solid var(--border);color:var(--text2);width:30px;height:30px;border-radius:50%;cursor:pointer;font-size:14px">&#x2715;</button>'
    + '</div>';

  html += '<div style="text-align:center;margin-bottom:18px">'
    + '<div style="font-family:var(--font-disp);font-size:2.8rem;font-weight:800;color:' + pCol + '">' + r.prob + '%</div>'
    + '<div style="color:var(--muted);font-size:0.8rem;margin-bottom:10px">Delay Probability</div>'
    + '<span class="badge ' + (r.delayed ? 'badge-red' : 'badge-green') + '" style="font-size:0.88rem;padding:6px 16px">'
    + (r.delayed ? '&#x26A0;&#xFE0F; Delayed' : '&#x2705; On Time') + '</span>'
    + '</div>';

  var metaItems = [
    ['Risk Level', r.risk || 'Low'],
    ['Est. Delay', r.delay_days ? r.delay_days + ' days' : '\u2014'],
    ['Transport', s.transport || '\u2014'],
    ['Distance', (s.distance || 0).toLocaleString() + ' km'],
    ['Weight', (s.weight || 0).toLocaleString() + ' kg'],
    ['Priority', s.priority || '\u2014'],
    ['Weather', s.weather || '\u2014'],
    ['Traffic', s.traffic || '\u2014']
  ];
  html += '<div class="drawer-meta">';
  metaItems.forEach(function(m) {
    html += '<div class="drawer-cell"><div class="dc-label">' + m[0] + '</div><div class="dc-val">' + m[1] + '</div></div>';
  });
  html += '</div>';

  html += '<div style="font-size:0.75rem;font-weight:600;color:var(--muted);text-transform:uppercase;letter-spacing:0.07em;margin-bottom:8px">Recommendations</div>';
  var recs = r.recs || [];
  if (!recs.length) recs = [{ icon: '\u2705', text: 'No specific issues detected. Standard monitoring recommended.' }];
  recs.forEach(function(rec) {
    html += '<div style="display:flex;gap:10px;padding:10px 12px;background:var(--surface2);border:1px solid var(--border);border-radius:8px;margin-bottom:6px;font-size:0.82rem;color:var(--text2);line-height:1.5">'
      + '<span style="font-size:1rem;flex-shrink:0">' + (rec.icon || '\u2139\uFE0F') + '</span>'
      + '<span>' + (rec.text || '') + '</span></div>';
  });

  html += '<div style="margin-top:14px;padding-top:14px;border-top:1px solid var(--border)">'
    + '<div style="font-size:0.75rem;color:var(--muted);text-transform:uppercase;letter-spacing:0.07em;margin-bottom:6px">Route</div>'
    + '<div style="font-size:0.9rem">' + (s.origin || '?') + ' <span style="color:var(--accent)">\u2192</span> ' + (s.destination || '?') + '</div>'
    + '</div>';

  document.getElementById('drawerContent').innerHTML = html;
  document.getElementById('drawerOv').classList.add('open');
  document.getElementById('detailDrawer').classList.add('open');

  document.getElementById('drawerClose').addEventListener('click', closeDrawer);
}

function closeDrawer() {
  document.getElementById('drawerOv').classList.remove('open');
  document.getElementById('detailDrawer').classList.remove('open');
}

document.getElementById('drawerOv').addEventListener('click', closeDrawer);

/* ── Helpers ─────────────────────────────────────────────────────────────── */
function setActive(activeBtn, allBtns) {
  allBtns.forEach(function(b) { b.classList.remove('active'); });
  activeBtn.classList.add('active');
}
function resetPage() { currentPage = 1; renderTable(); }
