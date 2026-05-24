"""
Prediction Routes
POST /api/predictions/train       – train model on uploaded CSV
POST /api/predictions/predict     – predict single shipment
POST /api/predictions/batch       – predict from uploaded CSV
GET  /api/predictions/history     – list past predictions
GET  /api/predictions/model-info  – current model metadata
"""

import io
import pandas as pd
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity

from ml.model import train_model, predict, predict_batch, is_model_loaded, load_model
from models.database import (save_prediction, get_predictions,
                              save_model_meta, get_latest_model_meta)

predictions_bp = Blueprint('predictions', __name__)


# ─── Train ───────────────────────────────────────────────────────────────────

@predictions_bp.route('/train', methods=['POST'])
@jwt_required()
def train():
    """
    Accepts a CSV file upload or uses the sample dataset.
    Query param: ?algorithm=random_forest|logistic_regression|xgboost
    """
    algorithm = request.args.get('algorithm', 'random_forest')

    if 'file' in request.files:
        file = request.files['file']
        if not file.filename.endswith(('.csv', '.xlsx')):
            return jsonify({'error': 'Only CSV or Excel files accepted.'}), 400
        try:
            if file.filename.endswith('.xlsx'):
                df = pd.read_excel(file)
            else:
                df = pd.read_csv(file)
        except Exception as e:
            return jsonify({'error': f'Could not parse file: {e}'}), 400
    else:
        # Fall back to bundled sample dataset
        import os
        sample_path = os.path.join(
            os.path.dirname(__file__), '..', '..', 'data', 'sample_dataset.csv'
        )
        if not os.path.exists(sample_path):
            return jsonify({'error': 'No file uploaded and sample dataset not found.'}), 400
        df = pd.read_csv(sample_path)

    if 'is_delayed' not in df.columns:
        return jsonify({'error': "Dataset must contain an 'is_delayed' column (0 or 1)."}), 400

    try:
        metrics = train_model(df, algorithm=algorithm)
    except Exception as e:
        return jsonify({'error': f'Training failed: {e}'}), 500

    save_model_meta({**metrics, 'rows': len(df)})
    return jsonify({'message': 'Model trained successfully.', 'metrics': metrics}), 200


# ─── Single Predict ───────────────────────────────────────────────────────────

@predictions_bp.route('/predict', methods=['POST'])
@jwt_required()
def single_predict():
    if not is_model_loaded():
        if not load_model():
            return jsonify({'error': 'Model not trained. POST /api/predictions/train first.'}), 400

    shipment = request.get_json()
    if not shipment:
        return jsonify({'error': 'JSON body required.'}), 400

    required = ['transport_mode', 'distance_km', 'weather_conditions', 'traffic_conditions']
    missing  = [f for f in required if f not in shipment]
    if missing:
        return jsonify({'error': f'Missing fields: {", ".join(missing)}'}), 400

    try:
        result = predict(shipment)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

    uid    = get_jwt_identity()
    record = save_prediction(shipment, result, uid)
    return jsonify({'prediction_id': record['id'], 'result': result}), 200


# ─── Batch Predict ────────────────────────────────────────────────────────────

@predictions_bp.route('/batch', methods=['POST'])
@jwt_required()
def batch_predict():
    if not is_model_loaded():
        if not load_model():
            return jsonify({'error': 'Model not trained.'}), 400

    if 'file' not in request.files:
        return jsonify({'error': 'CSV file required.'}), 400

    file = request.files['file']
    try:
        df = pd.read_csv(file) if file.filename.endswith('.csv') else pd.read_excel(file)
    except Exception as e:
        return jsonify({'error': str(e)}), 400

    try:
        result_df = predict_batch(df)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

    records = result_df.to_dict(orient='records')
    # Cap response at 200 rows
    return jsonify({
        'total': len(records),
        'results': records[:200],
        'summary': {
            'delayed': int(result_df['predicted_delay'].sum()),
            'on_time': int((result_df['predicted_delay'] == 0).sum()),
            'avg_probability': round(float(result_df['delay_probability'].mean()), 1)
        }
    }), 200


# ─── History ─────────────────────────────────────────────────────────────────

@predictions_bp.route('/history', methods=['GET'])
@jwt_required()
def history():
    uid     = get_jwt_identity()
    records = get_predictions(uid)
    return jsonify({'predictions': records, 'total': len(records)}), 200


# ─── Model Info ───────────────────────────────────────────────────────────────

@predictions_bp.route('/model-info', methods=['GET'])
@jwt_required()
def model_info():
    meta = get_latest_model_meta()
    loaded = is_model_loaded()
    return jsonify({'model_loaded': loaded, 'meta': meta}), 200


# ─── SCMS Single Predict ──────────────────────────────────────────────────────

@predictions_bp.route('/scms-predict', methods=['POST'])
@jwt_required()
def scms_single_predict():
    try:
        from ml.scms_model import predict_scms, is_model_loaded as scms_loaded, load_model as scms_load
    except ImportError:
        return jsonify({'error': 'SCMS model module not found.'}), 500

    if not scms_loaded():
        if not scms_load():
            # Auto-train on sample dataset
            import os
            sample = os.path.join(os.path.dirname(__file__), '..', '..', 'data', 'SCMS_Delivery_History_Dataset.csv')
            if os.path.exists(sample):
                from ml.scms_model import train_model as scms_train
                import pandas as pd
                scms_train(pd.read_csv(sample))
            else:
                return jsonify({'error': 'SCMS model not trained and sample dataset not found.'}), 400

    shipment = request.get_json()
    if not shipment:
        return jsonify({'error': 'JSON body required.'}), 400

    try:
        from ml.scms_model import predict_scms
        result = predict_scms(shipment)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

    uid    = get_jwt_identity()
    record = save_prediction(shipment, result, uid)
    return jsonify({'prediction_id': record['id'], 'result': result}), 200
