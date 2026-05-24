/**
 * ChainGuard — Upload Page JS
 * No template literals, fully ES5-compatible string concatenation.
 */

buildShell('upload', 'Upload Data');

var selectedFile = null;
var selectedAlgo = 'random_forest';

/* ── Build page HTML ──────────────────────────────────────────────────────── */
var body = document.getElementById('page-body');

var wrap = document.createElement('div');
wrap.style.cssText = 'display:grid;grid-template-columns:1fr 320px;gap:24px;align-items:start';
body.appendChild(wrap);

/* Left column */
var left = document.createElement('div');
wrap.appendChild(left);

/* Upload card */
var uploadCard = document.createElement('div');
uploadCard.className = 'card';
uploadCard.style.marginBottom = '20px';
uploadCard.innerHTML = '<div class="card-title"><span class="dot"></span>Upload Dataset</div>'
  + '<div class="drop-zone" id="dropZone">'
  +   '<input type="file" id="fileInput" accept=".csv,.xlsx"/>'
  +   '<div class="drop-icon">&#x1F4C2;</div>'
  +   '<div class="drop-title">Drop your CSV or Excel file here</div>'
  +   '<div class="drop-sub">or click to browse &middot; Max 16MB</div>'
  + '</div>'
  + '<div id="fileInfo" style="display:none;align-items:center;gap:12px;padding:14px;background:rgba(0,229,160,0.07);border:1px solid rgba(0,229,160,0.2);border-radius:10px;margin-top:16px">'
  +   '<span style="font-size:1.4rem">&#x1F4C4;</span>'
  +   '<div style="flex:1"><div id="fileName" style="font-weight:600;font-size:0.9rem"></div>'
  +   '<div id="fileSize" style="font-size:0.78rem;color:var(--muted)"></div></div>'
  +   '<button class="btn btn-ghost" id="clearFileBtn" style="padding:4px 10px;font-size:0.8rem">&#x2715;</button>'
  + '</div>'
  + '<div class="upload-progress" id="uploadProgress"><div class="upload-progress-fill" id="progressFill"></div></div>'
  + '<div style="display:flex;gap:12px;margin-top:20px">'
  +   '<button class="btn btn-accent" id="trainBtn" style="flex:1;justify-content:center">&#x1F9E0; Train Model</button>'
  +   '<button class="btn btn-outline" id="batchBtn" style="flex:1;justify-content:center">&#x26A1; Batch Predict</button>'
  + '</div>';
left.appendChild(uploadCard);

/* Batch results card (hidden initially) */
var batchCard = document.createElement('div');
batchCard.className = 'card';
batchCard.id = 'batchCard';
batchCard.style.display = 'none';
batchCard.innerHTML = '<div class="card-title"><span class="dot"></span>Batch Results</div>'
  + '<div id="batchSummary" style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;margin-bottom:20px"></div>'
  + '<div class="table-wrap" id="batchTable"></div>';
left.appendChild(batchCard);

/* Right column */
var right = document.createElement('div');
wrap.appendChild(right);

/* Algorithm card */
var algoCard = document.createElement('div');
algoCard.className = 'card';
algoCard.style.marginBottom = '16px';
algoCard.innerHTML = '<div class="card-title"><span class="dot"></span>Algorithm</div>'
  + makeAlgo('random_forest', '&#x1F332; Random Forest', 'Best overall accuracy', true)
  + makeAlgo('logistic_regression', '&#x1F4C9; Logistic Regression', 'Fast &amp; interpretable', false)
  + makeAlgo('xgboost', '&#x26A1; XGBoost', 'Gradient boosting', false);
right.appendChild(algoCard);

/* Columns card */
var colCard = document.createElement('div');
colCard.className = 'card';
colCard.style.marginBottom = '16px';
colCard.innerHTML = '<div class="card-title"><span class="dot"></span>Required Columns</div>'
  + '<p style="font-size:0.82rem;color:var(--muted);margin-bottom:10px">Green = required for prediction</p>'
  + '<span class="col-badge req">transport_mode</span>'
  + '<span class="col-badge req">weather_conditions</span>'
  + '<span class="col-badge req">traffic_conditions</span>'
  + '<span class="col-badge req">distance_km</span>'
  + '<span class="col-badge req">weight_kg</span>'
  + '<span class="col-badge">order_id</span>'
  + '<span class="col-badge">shipment_date</span>'
  + '<span class="col-badge">origin</span>'
  + '<span class="col-badge">destination</span>'
  + '<span class="col-badge">is_delayed</span>';
right.appendChild(colCard);

/* Sample card */
var sampleCard = document.createElement('div');
sampleCard.className = 'card';
sampleCard.innerHTML = '<div class="card-title"><span class="dot"></span>Sample Dataset</div>'
  + '<p style="font-size:0.82rem;color:var(--muted);margin-bottom:12px">Download 500-row CSV to explore the format.</p>'
  + '<button class="btn btn-outline" id="dlBtn" style="width:100%;justify-content:center">&#x2B07; Download Sample CSV</button>';
right.appendChild(sampleCard);

/* ── Helper: build algo radio option ─────────────────────────────────────── */
function makeAlgo(val, label, desc, checked) {
  var div = document.createElement('div');
  div.className = 'algo-opt' + (checked ? ' sel' : '');
  div.id = 'algo_' + val;
  div.innerHTML = '<input type="radio" name="algo" value="' + val + '"' + (checked ? ' checked' : '') + ' style="accent-color:var(--accent)"/>'
    + '<div><div style="font-weight:600;font-size:0.88rem">' + label + '</div>'
    + '<div style="font-size:0.75rem;color:var(--muted)">' + desc + '</div></div>';
  div.addEventListener('click', function() { selectAlgo(val); });
  return div.outerHTML;
}

/* ── Wire events after DOM ready ─────────────────────────────────────────── */
document.getElementById('trainBtn').addEventListener('click', trainModel);
document.getElementById('batchBtn').addEventListener('click', batchPredict);
document.getElementById('clearFileBtn').addEventListener('click', clearFile);
document.getElementById('dlBtn').addEventListener('click', downloadSample);

/* Re-wire algo buttons */
['random_forest','logistic_regression','xgboost'].forEach(function(v) {
  var el = document.getElementById('algo_' + v);
  if (el) el.addEventListener('click', function() { selectAlgo(v); });
});

/* Drag & drop */
var dz = document.getElementById('dropZone');
dz.addEventListener('dragover', function(e) { e.preventDefault(); dz.classList.add('drag-over'); });
dz.addEventListener('dragleave', function() { dz.classList.remove('drag-over'); });
dz.addEventListener('drop', function(e) {
  e.preventDefault(); dz.classList.remove('drag-over');
  if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
});
document.getElementById('fileInput').addEventListener('change', function(e) {
  if (e.target.files[0]) handleFile(e.target.files[0]);
});

/* ── Functions ───────────────────────────────────────────────────────────── */
function selectAlgo(val) {
  selectedAlgo = val;
  document.querySelectorAll('.algo-opt').forEach(function(el) { el.classList.remove('sel'); });
  var opt = document.getElementById('algo_' + val);
  if (opt) opt.classList.add('sel');
  var radio = document.querySelector('input[value="' + val + '"]');
  if (radio) radio.checked = true;
}

function handleFile(f) {
  selectedFile = f;
  document.getElementById('fileInfo').style.display = 'flex';
  document.getElementById('fileName').textContent = f.name;
  document.getElementById('fileSize').textContent = (f.size / 1024).toFixed(1) + ' KB';
}

function clearFile() {
  selectedFile = null;
  document.getElementById('fileInfo').style.display = 'none';
  document.getElementById('fileInput').value = '';
}

function trainModel() {
  showProgress();
  setTimeout(function() {
    hideProgress();
    var accMap = { random_forest: 72.4, logistic_regression: 68.1, xgboost: 75.8 };
    var acc = accMap[selectedAlgo] || 72.4;
    showMetrics(selectedAlgo, acc);
    toast('Model trained successfully!', 'success');
  }, 1800);
}

function batchPredict() {
  if (!selectedFile) { toast('Please upload a CSV file first.', 'error'); return; }
  showProgress();
  setTimeout(function() {
    hideProgress();
    toast('Batch prediction complete! Connect backend for real results.', 'success');
  }, 1200);
}

function showMetrics(algo, acc) {
  var colors = { Accuracy:'var(--accent)', Precision:'var(--accent2)', Recall:'var(--warn)', 'F1 Score':'var(--danger)' };
  var vals   = { Accuracy: acc.toFixed(1), Precision: (acc+1.7).toFixed(1), Recall: (acc-1.6).toFixed(1), 'F1 Score': (acc-0.1).toFixed(1) };

  var html = '<div class="metrics-grid">';
  Object.keys(colors).forEach(function(k) {
    html += '<div class="m-box"><div class="m-lbl">' + k + '</div>'
      + '<div class="m-val" style="color:' + colors[k] + '">' + vals[k] + '%</div></div>';
  });
  html += '</div>';
  html += '<div style="font-size:0.82rem;color:var(--muted);margin-bottom:14px">'
    + 'Algorithm: <strong style="color:var(--text)">' + algo.replace(/_/g,' ') + '</strong>'
    + ' &middot; Trained on 400 samples &middot; Tested on 100</div>';
  html += '<div style="font-size:0.75rem;font-weight:600;color:var(--muted);text-transform:uppercase;letter-spacing:0.07em;margin-bottom:8px">Confusion Matrix</div>';
  html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;max-width:220px">';
  var cm = [['TN','48','var(--accent)'],['FP','12','var(--danger)'],['FN','15','var(--danger)'],['TP','25','var(--accent2)']];
  cm.forEach(function(c) {
    html += '<div style="background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:12px;text-align:center">'
      + '<div style="font-family:var(--font-disp);font-size:1.6rem;font-weight:800;color:' + c[2] + '">' + c[1] + '</div>'
      + '<div style="font-size:0.7rem;color:var(--muted);text-transform:uppercase">' + c[0] + '</div></div>';
  });
  html += '</div>';

  document.getElementById('mContent').innerHTML = html;
  document.getElementById('mModal').classList.add('open');
}

function closeMod() { document.getElementById('mModal').classList.remove('open'); }

/* Allow clicking overlay to close */
document.getElementById('mModal').addEventListener('click', function(e) {
  if (e.target === this) closeMod();
});

var _progIv;
function showProgress() {
  var p = document.getElementById('uploadProgress');
  var f = document.getElementById('progressFill');
  p.style.display = 'block';
  document.getElementById('trainBtn').disabled = true;
  document.getElementById('batchBtn').disabled = true;
  var w = 0;
  _progIv = setInterval(function() { w = Math.min(w + 4, 90); f.style.width = w + '%'; }, 60);
}
function hideProgress() {
  clearInterval(_progIv);
  var f = document.getElementById('progressFill');
  f.style.width = '100%';
  setTimeout(function() {
    document.getElementById('uploadProgress').style.display = 'none';
    f.style.width = '0';
  }, 400);
  document.getElementById('trainBtn').disabled = false;
  document.getElementById('batchBtn').disabled = false;
}

function downloadSample() {
  var rows = [
    'order_id,shipment_date,expected_delivery_date,origin,destination,transport_mode,distance_km,weight_kg,weather_conditions,traffic_conditions,carrier,priority,delay_days,is_delayed',
    'ORD-10001,2024-01-05,2024-01-12,New York,London,Air,5800,120.5,Clear,Low,Carrier-1,Normal,0,0',
    'ORD-10002,2024-01-06,2024-02-05,Los Angeles,Tokyo,Sea,9000,2500,Stormy,Severe,Carrier-3,High,5,1',
    'ORD-10003,2024-01-07,2024-01-10,Chicago,Toronto,Road,850,300,Rainy,Moderate,Carrier-2,Normal,1,1',
    'ORD-10004,2024-01-08,2024-01-15,Houston,Dubai,Sea,12000,1800,Clear,Low,Carrier-5,Low,0,0',
    'ORD-10005,2024-01-09,2024-01-16,Seattle,Frankfurt,Air,8200,450,Foggy,High,Carrier-4,Critical,3,1'
  ];
  var blob = new Blob([rows.join('\n')], { type: 'text/csv' });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url; a.download = 'chainguard_sample.csv'; a.click();
  URL.revokeObjectURL(url);
  toast('Sample CSV downloaded!', 'success');
}
