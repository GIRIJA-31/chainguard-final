"""
Dashboard Routes
GET /api/dashboard/stats        – key metrics for current user
GET /api/dashboard/charts       – chart data (delay trends, mode breakdown, etc.)
"""

from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from models.database import get_predictions, get_stats
from collections import Counter

dashboard_bp = Blueprint('dashboard', __name__)


@dashboard_bp.route('/stats', methods=['GET'])
@jwt_required()
def stats():
    uid  = get_jwt_identity()
    data = get_stats(uid)
    return jsonify(data), 200


@dashboard_bp.route('/charts', methods=['GET'])
@jwt_required()
def charts():
    uid   = get_jwt_identity()
    preds = get_predictions(uid, limit=200)

    # ── Delay by Transport Mode ──────────────────────────────────────────
    mode_total   = Counter()
    mode_delayed = Counter()
    for p in preds:
        mode = p['shipment'].get('transport_mode', 'Unknown')
        mode_total[mode]   += 1
        if p['result'].get('is_delayed') == 1:
            mode_delayed[mode] += 1

    transport_chart = [
        {
            'mode': m,
            'total': mode_total[m],
            'delayed': mode_delayed.get(m, 0),
            'on_time': mode_total[m] - mode_delayed.get(m, 0)
        }
        for m in mode_total
    ]

    # ── Delay by Weather ────────────────────────────────────────────────
    weather_counter = Counter()
    for p in preds:
        w = p['shipment'].get('weather_conditions', 'Unknown')
        if p['result'].get('is_delayed') == 1:
            weather_counter[w] += 1

    weather_chart = [{'weather': k, 'count': v}
                     for k, v in sorted(weather_counter.items(), key=lambda x: -x[1])]

    # ── Risk Distribution ───────────────────────────────────────────────
    risk_counter = Counter()
    for p in preds:
        risk_counter[p['result'].get('risk_level', 'Low')] += 1

    risk_chart = [{'risk': k, 'count': v} for k, v in risk_counter.items()]

    # ── Recent Predictions Timeline (last 10) ────────────────────────────
    timeline = []
    for p in preds[:10]:
        timeline.append({
            'date': p['created_at'][:10],
            'order_id': p['shipment'].get('order_id', 'N/A'),
            'is_delayed': p['result'].get('is_delayed'),
            'probability': p['result'].get('delay_probability'),
            'risk': p['result'].get('risk_level')
        })

    # ── Traffic vs Delay ────────────────────────────────────────────────
    traffic_counter = Counter()
    traffic_delayed = Counter()
    for p in preds:
        t = p['shipment'].get('traffic_conditions', 'Unknown')
        traffic_counter[t] += 1
        if p['result'].get('is_delayed') == 1:
            traffic_delayed[t] += 1

    traffic_chart = [
        {'traffic': t, 'total': traffic_counter[t], 'delayed': traffic_delayed.get(t, 0)}
        for t in traffic_counter
    ]

    return jsonify({
        'transport_chart': transport_chart,
        'weather_chart':   weather_chart,
        'risk_chart':      risk_chart,
        'traffic_chart':   traffic_chart,
        'timeline':        timeline
    }), 200
