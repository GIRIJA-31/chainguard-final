"""
Shipments Routes
POST /api/shipments          – save a manual shipment entry
GET  /api/shipments          – list shipments for current user
POST /api/shipments/upload   – bulk upload CSV shipments
"""

import pandas as pd
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from models.database import save_shipment, get_shipments

shipments_bp = Blueprint('shipments', __name__)


@shipments_bp.route('', methods=['POST'])
@jwt_required()
def add_shipment():
    uid  = get_jwt_identity()
    data = request.get_json() or {}
    if not data.get('order_id'):
        return jsonify({'error': 'order_id is required.'}), 400
    record = save_shipment(data, uid)
    return jsonify({'message': 'Shipment saved.', 'shipment': record}), 201


@shipments_bp.route('', methods=['GET'])
@jwt_required()
def list_shipments():
    uid     = get_jwt_identity()
    records = get_shipments(uid)
    return jsonify({'shipments': records, 'total': len(records)}), 200


@shipments_bp.route('/upload', methods=['POST'])
@jwt_required()
def upload_shipments():
    uid = get_jwt_identity()
    if 'file' not in request.files:
        return jsonify({'error': 'CSV file required.'}), 400

    file = request.files['file']
    try:
        df = pd.read_csv(file) if file.filename.endswith('.csv') else pd.read_excel(file)
    except Exception as e:
        return jsonify({'error': str(e)}), 400

    saved = 0
    for _, row in df.iterrows():
        save_shipment(row.dropna().to_dict(), uid)
        saved += 1

    return jsonify({'message': f'{saved} shipments imported.', 'count': saved}), 201
