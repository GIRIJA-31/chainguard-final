/**
 * ChainGuard — SCMS Shipment Delay Prediction
 * Uses real columns from SCMS_Delivery_History_Dataset.csv
 */

buildShell('scms', 'SCMS Delay Prediction');

var body = document.getElementById('page-body');

/* ── Data options matching the real dataset ───────────────────────────────── */
var SHIPMENT_MODES   = ['Air','Air Charter','Air Freight','Sea','Truck'];
var COUNTRIES        = ['Nigeria','Uganda','Tanzania','South Africa','Kenya','Zambia','Zimbabwe','Ethiopia','Mozambique','Malawi','Rwanda','Ghana','Cameroon','Côte d\'Ivoire','DRC','Benin','Burkina Faso','Cameroon','Chad','Congo','Guinea','Haiti','Lesotho','Liberia','Mali','Namibia','Niger','Senegal','Sierra Leone','Swaziland','Togo'];
var INCO_TERMS       = ['EXW','CIP','FCA','DDP','DAP','CIF','FOB'];
var FULFILL_VIA      = ['Direct Drop Shipment','From RDC'];
var PRODUCT_GROUPS   = ['ARV','HRDT','ANTM','ACT','MRDT'];
var SUB_CLASS        = ['Adult','Pediatric','HIV test','HIV test - Ancillary','Malaria','ACT'];
var MANAGED_BY       = ['SCMS','PMO - US'];
var VENDORS          = ['Aurobindo Pharma','Cipla Limited','Mylan (formerly Matrix)','Aspen Pharmacare','Trinity Biotech, Plc','ABBVIE Ludwigshafen Germany','Inverness Japan','Chembio Diagnostic Systems','Alere Medical Co., Ltd.','Ranbaxy Laboratories'];
var DOSAGE_FORMS     = ['Tablet','Capsule','Oral Liquid','Test Kit','Suspension','Lyophilized Powder'];
var FIRST_LINE       = ['Yes','No'];

/* ── Default form values ──────────────────────────────────────────────────── */
var form = {
  shipment_mode: 'Air',
  country: 'Nigeria',
  inco_term: 'EXW',
  fulfill_via: 'Direct Drop Shipment',
  product_group: 'ARV',
  sub_class: 'Adult',
  managed_by: 'SCMS',
  vendor: 'Cipla Limited',
  dosage_form: 'Tablet',
  first_line: 'Yes',
  po_number: 'PO-' + Math.floor(Math.random()*900000+100000),
  item_desc: 'Efavirenz 600mg, tablets, 30 Tabs',
  qty: 5000,
  pack_price: 5.50,
  line_value: 27500,
  unit_price: 0.183,
  weight: 800,
  freight: 4500,
  insurance: 55,
  scheduled_days: 45,
  po_date: new Date().toISOString().slice(0,10),
  sched_date: new Date(Date.now() + 45*864e5).toISOString().slice(0,10)
};

/* ── Build layout ─────────────────────────────────────────────────────────── */
var layout = document.createElement('div');
layout.style.cssText = 'display:grid;grid-template-columns:1fr 400px;gap:20px;align-items:start';
body.appendChild(layout);

/* Left: Form */
var formCard = document.createElement('div');
formCard.className = 'card';
layout.appendChild(formCard);

formCard.innerHTML = '<div style="display:inline-flex;align-items:center;gap:6px;padding:4px 12px;border-radius:100px;font-size:11px;font-weight:700;background:rgba(0,102,255,0.12);color:#60a5fa;border:1px solid rgba(0,102,255,0.25);margin-bottom:16px">📦 SCMS Health Commodity Dataset</div>'
  + '<div class="card-title" style="margin-bottom:20px"><span class="dot"></span>Shipment Details — SCMS Format</div>'
  + buildFormHTML();

/* Right: Result */
var resultPanel = document.createElement('div');
resultPanel.style.cssText = 'background:var(--surface);border:1px solid var(--border);border-radius:12px;overflow:hidden;position:sticky;top:0';
resultPanel.innerHTML = '<div style="padding:18px 22px 14px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center">'
  + '<span style="font-family:var(--font-disp);font-weight:700;font-size:14px">Prediction Result</span>'
  + '<span class="badge badge-blue">SCMS Model</span></div>'
  + '<div id="resultPlaceholder" style="padding:48px 24px;text-align:center;color:var(--muted)">'
  +   '<div style="font-size:36px;margin-bottom:12px">🔬</div>'
  +   '<p style="font-size:13px">Fill in SCMS shipment fields<br>and click <strong style="color:var(--text2)">Run Prediction</strong>.</p>'
  + '</div>'
  + '<div id="resultContent" style="padding:24px;display:none"></div>';
layout.appendChild(resultPanel);

/* ── Wire up events ───────────────────────────────────────────────────────── */
wireEvents();

function buildFormHTML() {
  return '<div class="form-grid">'

    /* ── Logistics ── */
    + '<div class="section-head" style="grid-column:span 2">🚚 Logistics</div>'
    + makeSelect('shipment_mode','Shipment Mode', SHIPMENT_MODES, form.shipment_mode)
    + makeSelect('country','Destination Country', COUNTRIES, form.country)
    + makeSelect('fulfill_via','Fulfill Via', FULFILL_VIA, form.fulfill_via)
    + makeSelect('inco_term','Vendor INCO Term', INCO_TERMS, form.inco_term)
    + makeSelect('managed_by','Managed By', MANAGED_BY, form.managed_by)
    + makeInput('po_number','PO / SO #', form.po_number, 'text')

    /* ── Schedule ── */
    + '<hr class="section-sep"/>'
    + '<div class="section-head" style="grid-column:span 2">📅 Schedule</div>'
    + makeInput('po_date','PO Sent to Vendor', form.po_date, 'date')
    + makeInput('sched_date','Scheduled Delivery Date', form.sched_date, 'date')
    + makeInput('scheduled_days','Scheduled Lead Days', form.scheduled_days, 'number')

    /* ── Product ── */
    + '<hr class="section-sep"/>'
    + '<div class="section-head" style="grid-column:span 2">💊 Product</div>'
    + makeSelect('product_group','Product Group', PRODUCT_GROUPS, form.product_group)
    + makeSelect('sub_class','Sub Classification', SUB_CLASS, form.sub_class)
    + makeSelect('vendor','Vendor', VENDORS, form.vendor)
    + makeSelect('dosage_form','Dosage Form', DOSAGE_FORMS, form.dosage_form)
    + makeSelect('first_line','First Line Designation', FIRST_LINE, form.first_line)
    + '<div class="field" style="grid-column:span 2">'
    +   '<label>Item Description</label>'
    +   '<input id="f_item_desc" type="text" value="' + form.item_desc + '" style="padding:10px 14px;background:var(--bg);border:1.5px solid var(--border);border-radius:8px;color:var(--text);font-family:var(--font-body);font-size:0.9rem;outline:none;width:100%"/>'
    + '</div>'

    /* ── Financials ── */
    + '<hr class="section-sep"/>'
    + '<div class="section-head" style="grid-column:span 2">💰 Financials & Weight</div>'
    + makeInput('qty','Line Item Quantity', form.qty, 'number')
    + makeInput('pack_price','Pack Price (USD)', form.pack_price, 'number')
    + makeInput('line_value','Line Item Value (USD)', form.line_value, 'number')
    + makeInput('unit_price','Unit Price (USD)', form.unit_price, 'number')
    + makeInput('weight','Weight (Kilograms)', form.weight, 'number')
    + makeInput('freight','Freight Cost (USD)', form.freight, 'number')
    + makeInput('insurance','Line Item Insurance (USD)', form.insurance, 'number')

    + '</div>'
    + '<div style="display:flex;gap:10px;margin-top:20px">'
    +   '<button class="btn btn-accent" id="scmsRunBtn" style="flex:1;justify-content:center">🔬 Run SCMS Prediction</button>'
    +   '<button class="btn btn-outline" onclick="fillRandom()">🎲 Random</button>'
    +   '<button class="btn btn-ghost" onclick="resetResult()">Clear</button>'
    + '</div>';
}

function makeSelect(id, label, opts, selected) {
  var html = '<div class="field"><label>' + label + '</label><select id="f_' + id + '" style="padding:10px 14px;background:var(--bg);border:1.5px solid var(--border);border-radius:8px;color:var(--text);font-family:var(--font-body);font-size:14px;outline:none;width:100%">';
  opts.forEach(function(o) {
    html += '<option value="' + o + '"' + (o === selected ? ' selected' : '') + '>' + o + '</option>';
  });
  html += '</select></div>';
  return html;
}

function makeInput(id, label, val, type) {
  return '<div class="field"><label>' + label + '</label>'
    + '<input id="f_' + id + '" type="' + type + '" value="' + val + '" '
    + 'style="padding:10px 14px;background:var(--bg);border:1.5px solid var(--border);border-radius:8px;color:var(--text);font-family:var(--font-body);font-size:14px;outline:none;width:100%"/>'
    + '</div>';
}

function wireEvents() {
  var btn = document.getElementById('scmsRunBtn');
  if (btn) btn.addEventListener('click', runPrediction);
}

/* ── Collect form data ────────────────────────────────────────────────────── */
function collectForm() {
  return {
    'Shipment Mode':              getVal('shipment_mode'),
    'Country':                    getVal('country'),
    'Vendor INCO Term':           getVal('inco_term'),
    'Fulfill Via':                getVal('fulfill_via'),
    'Product Group':              getVal('product_group'),
    'Sub Classification':         getVal('sub_class'),
    'Managed By':                 getVal('managed_by'),
    'Vendor':                     getVal('vendor'),
    'Dosage Form':                getVal('dosage_form'),
    'First Line Designation':     getVal('first_line'),
    'PO / SO #':                  getVal('po_number'),
    'Item Description':           document.getElementById('f_item_desc').value,
    'PO Sent to Vendor Date':     getVal('po_date'),
    'Scheduled Delivery Date':    getVal('sched_date'),
    'Scheduled_Days':             parseFloat(getVal('scheduled_days')) || 45,
    'Line Item Quantity':         parseFloat(getVal('qty')) || 1000,
    'Line Item Value':            parseFloat(getVal('line_value')) || 5000,
    'Pack Price':                 parseFloat(getVal('pack_price')) || 5,
    'Unit Price':                 parseFloat(getVal('unit_price')) || 0.1,
    'Weight (Kilograms)':         parseFloat(getVal('weight')) || 500,
    'Freight Cost (USD)':         parseFloat(getVal('freight')) || 2000,
    'Line Item Insurance (USD)':  parseFloat(getVal('insurance')) || 10,
  };
}

function getVal(id) {
  var el = document.getElementById('f_' + id);
  return el ? el.value : '';
}

/* ── Run prediction ───────────────────────────────────────────────────────── */
async function runPrediction() {
  var btn = document.getElementById('scmsRunBtn');
  btn.innerHTML = '<div style="width:16px;height:16px;border:2px solid rgba(0,0,0,0.3);border-top-color:#080c14;border-radius:50%;animation:spin 0.7s linear infinite"></div> Predicting…';
  btn.disabled = true;

  var shipment = collectForm();

  try {
    var result;
    if (CG.isDemoMode()) {
      await sleep(700);
      result = demoSCMSPredict(shipment);
    } else {
      var data = await apiRequest('/predictions/scms-predict', {
        method: 'POST',
        body: JSON.stringify(shipment)
      });
      result = data.result;
    }

    DemoStore.push('predictions', { shipment: shipment, result: {
      delayed: result.is_delayed === 1,
      prob: result.delay_probability,
      risk: result.risk_level,
      delay_days: result.estimated_delay_days,
      recs: result.recommendations
    }});

    renderResult(result, shipment);
    toast('SCMS prediction complete!', 'success');
  } catch (err) {
    toast('Prediction failed: ' + err.message, 'error');
  } finally {
    btn.innerHTML = '🔬 Run SCMS Prediction';
    btn.disabled = false;
  }
}

/* ── Demo prediction logic using real SCMS risk factors ─────────────────── */
function demoSCMSPredict(s) {
  var modeRisk   = { 'Air':0.05, 'Air Freight':0.05, 'Air Charter':0.12, 'Sea':0.28, 'Truck':0.18 };
  var countryRisk = { 'Nigeria':0.18, 'DRC':0.18, 'Zimbabwe':0.15, 'Chad':0.15, 'Ethiopia':0.12, 'Uganda':0.08, 'Kenya':0.05 };
  var incoRisk   = { 'EXW':0.12, 'FCA':0.08, 'CIF':0.06, 'CIP':0.05, 'DDP':0.03, 'DAP':0.04 };
  var leadRisk   = Math.min((s['Scheduled_Days'] || 30) / 180, 0.2);

  var p = 0.18
    + (modeRisk[s['Shipment Mode']] || 0.1)
    + (countryRisk[s['Country']] || 0.08)
    + (incoRisk[s['Vendor INCO Term']] || 0.06)
    + leadRisk
    + (Math.random() - 0.5) * 0.08;

  p = Math.max(0.05, Math.min(0.95, p));
  var delayed = p > 0.45;
  var modeDelayDays = { 'Air':3, 'Air Freight':4, 'Air Charter':5, 'Sea':18, 'Truck':9 };
  var delayDays = delayed ? Math.round((modeDelayDays[s['Shipment Mode']] || 7) * p) : 0;

  var recs = [];
  if (s['Shipment Mode'] === 'Sea') recs.push({icon:'🚢', text:'Sea freight has the highest delay risk for SCMS shipments. Switch to Air for urgent ARV commodities.'});
  if (['Nigeria','DRC','Zimbabwe','Chad'].indexOf(s['Country']) >= 0) recs.push({icon:'🗺️', text:'Deliveries to ' + s['Country'] + ' have historically longer customs clearance. Add 2-3 buffer weeks.'});
  if (['EXW','FCA'].indexOf(s['Vendor INCO Term']) >= 0) recs.push({icon:'📋', text:'EXW/FCA terms transfer risk early to buyer. Confirm freight forwarder is engaged before vendor dispatch.'});
  if (s['Scheduled_Days'] > 90) recs.push({icon:'📅', text:'Lead time over 90 days increases delay exposure. Consider splitting the order or pre-positioning stock.'});
  if (p > 0.65) recs.push({icon:'⚠️', text:'High delay probability. Notify the country program office and verify buffer stock availability.'});
  if (!recs.length) recs.push({icon:'✅', text:'Shipment parameters are within normal ranges. Standard monitoring protocol is sufficient.'});

  return {
    is_delayed: delayed ? 1 : 0,
    delay_probability: Math.round(p * 1000) / 10,
    estimated_delay_days: delayDays,
    risk_level: p > 0.65 ? 'High' : p > 0.4 ? 'Medium' : 'Low',
    recommendations: recs
  };
}

/* ── Render result panel ─────────────────────────────────────────────────── */
function renderResult(r, s) {
  document.getElementById('resultPlaceholder').style.display = 'none';
  var ct = document.getElementById('resultContent');
  ct.style.display = 'block';

  var prob  = r.delay_probability;
  var pCol  = prob > 65 ? 'var(--danger)' : prob > 40 ? 'var(--warn)' : 'var(--accent)';
  var delayed = r.is_delayed === 1;

  /* SVG gauge */
  var html = '<div style="display:flex;flex-direction:column;align-items:center;margin-bottom:18px">'
    + '<svg width="160" height="95" viewBox="0 0 160 95">'
    +   '<path d="M20 85 A60 60 0 0 1 140 85" fill="none" stroke="rgba(255,255,255,0.07)" stroke-width="12" stroke-linecap="round"/>'
    +   '<path d="M20 85 A60 60 0 0 1 140 85" fill="none" stroke="' + pCol + '" stroke-width="12" stroke-linecap="round"'
    +     ' stroke-dasharray="' + (prob * 1.885) + ' 188.5"/>'
    +   '<text x="80" y="82" text-anchor="middle" font-family="Syne" font-size="20" font-weight="800" fill="' + pCol + '">' + prob + '%</text>'
    + '</svg>'
    + '<span style="font-size:12px;color:var(--muted)">Delay Probability</span>'
    + '</div>';

  /* Verdict */
  html += '<div style="display:flex;align-items:center;justify-content:center;gap:8px;padding:10px 20px;border-radius:10px;margin-bottom:18px;'
    + 'background:' + (delayed ? 'rgba(255,77,106,0.1)' : 'rgba(0,229,160,0.08)') + ';'
    + 'border:1px solid ' + (delayed ? 'rgba(255,77,106,0.25)' : 'rgba(0,229,160,0.2)') + ';'
    + 'color:' + (delayed ? 'var(--danger)' : 'var(--accent)') + ';'
    + 'font-family:var(--font-disp);font-weight:700;font-size:14px">'
    + (delayed ? '⚠️ Shipment Likely Delayed' : '✅ Shipment On Schedule') + '</div>';

  /* Metrics grid */
  var metrics = [
    ['Risk Level',      r.risk_level,                                  pCol],
    ['Est. Delay',      r.estimated_delay_days > 0 ? r.estimated_delay_days + ' days' : '—', pCol],
    ['Shipment Mode',   s['Shipment Mode'],                            'var(--text2)'],
    ['Country',         s['Country'],                                  'var(--text2)'],
    ['Lead Days',       (s['Scheduled_Days'] || '—') + ' days',       'var(--text2)'],
    ['Product Group',   s['Product Group'],                            'var(--text2)'],
  ];
  html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:18px">';
  metrics.forEach(function(m) {
    html += '<div style="background:var(--bg);border:1px solid var(--border);border-radius:9px;padding:12px 14px">'
      + '<div style="font-size:10px;color:var(--muted);text-transform:uppercase;letter-spacing:0.07em;margin-bottom:3px">' + m[0] + '</div>'
      + '<div style="font-family:var(--font-disp);font-size:15px;font-weight:700;color:' + m[2] + '">' + m[1] + '</div>'
      + '</div>';
  });
  html += '</div>';

  /* Recommendations */
  html += '<div style="font-size:10px;font-weight:600;color:var(--muted);text-transform:uppercase;letter-spacing:0.07em;margin-bottom:8px">Recommendations</div>';
  (r.recommendations || []).forEach(function(rec) {
    html += '<div style="display:flex;gap:10px;padding:10px 12px;background:var(--surface2);border:1px solid var(--border);border-radius:8px;margin-bottom:6px;font-size:12px;color:var(--text2);line-height:1.5">'
      + '<span style="font-size:14px;flex-shrink:0">' + rec.icon + '</span>'
      + '<span>' + rec.text + '</span></div>';
  });

  ct.innerHTML = html;
  ct.style.animation = 'fadeIn 0.4s ease';
}

function resetResult() {
  document.getElementById('resultPlaceholder').style.display = '';
  document.getElementById('resultContent').style.display = 'none';
}

/* ── Random fill ─────────────────────────────────────────────────────────── */
function fillRandom() {
  function pick(arr) { return arr[Math.floor(Math.random()*arr.length)]; }
  document.getElementById('f_shipment_mode').value  = pick(SHIPMENT_MODES);
  document.getElementById('f_country').value        = pick(COUNTRIES);
  document.getElementById('f_inco_term').value      = pick(INCO_TERMS);
  document.getElementById('f_fulfill_via').value    = pick(FULFILL_VIA);
  document.getElementById('f_product_group').value  = pick(PRODUCT_GROUPS);
  document.getElementById('f_sub_class').value      = pick(SUB_CLASS);
  document.getElementById('f_vendor').value         = pick(VENDORS);
  document.getElementById('f_dosage_form').value    = pick(DOSAGE_FORMS);
  document.getElementById('f_first_line').value     = pick(FIRST_LINE);
  document.getElementById('f_qty').value            = Math.floor(Math.random()*50000+500);
  var pp = +(Math.random()*100+1).toFixed(2);
  var qty = parseInt(document.getElementById('f_qty').value);
  document.getElementById('f_pack_price').value     = pp;
  document.getElementById('f_line_value').value     = (pp * qty).toFixed(2);
  document.getElementById('f_unit_price').value     = (pp / (Math.floor(Math.random()*100+10))).toFixed(4);
  document.getElementById('f_weight').value         = Math.floor(Math.random()*7000+100);
  document.getElementById('f_freight').value        = Math.floor(Math.random()*20000+500);
  document.getElementById('f_insurance').value      = +(pp * qty * 0.002).toFixed(2);
  document.getElementById('f_scheduled_days').value = Math.floor(Math.random()*90+14);
  resetResult();
}

function sleep(ms) { return new Promise(function(r) { setTimeout(r, ms); }); }
