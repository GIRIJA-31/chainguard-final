"""
Supply Chain Delay Prediction - ML Model
Handles training, prediction, and evaluation of delay prediction models.
Supports: Random Forest, Logistic Regression, XGBoost
"""

import pandas as pd
import numpy as np
import pickle
import os
from datetime import datetime

from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score,
    f1_score, confusion_matrix, classification_report
)

try:
    from xgboost import XGBClassifier
    XGBOOST_AVAILABLE = True
except ImportError:
    XGBOOST_AVAILABLE = False

MODEL_DIR = os.path.join(os.path.dirname(__file__), '..', 'saved_models')
os.makedirs(MODEL_DIR, exist_ok=True)

# Global state for loaded model
_model = None
_scaler = None
_encoders = {}
_feature_columns = []
_model_type = None


# ─── Feature Engineering ────────────────────────────────────────────────────

def engineer_features(df: pd.DataFrame) -> pd.DataFrame:
    """Create meaningful features from raw shipment data."""
    df = df.copy()

    # Parse dates
    for col in ['shipment_date', 'expected_delivery_date']:
        if col in df.columns:
            df[col] = pd.to_datetime(df[col], errors='coerce')

    # Transit duration (expected)
    if 'shipment_date' in df.columns and 'expected_delivery_date' in df.columns:
        df['expected_transit_days'] = (
            df['expected_delivery_date'] - df['shipment_date']
        ).dt.days.fillna(df.get('expected_transit_days', 7))

    # Calendar features
    if 'shipment_date' in df.columns:
        df['shipment_month'] = df['shipment_date'].dt.month.fillna(1)
        df['shipment_weekday'] = df['shipment_date'].dt.weekday.fillna(0)
        df['is_weekend'] = (df['shipment_weekday'] >= 5).astype(int)
        df['is_quarter_end'] = df['shipment_month'].isin([3, 6, 9, 12]).astype(int)

    # Distance bucketing
    if 'distance_km' in df.columns:
        df['distance_bucket'] = pd.cut(
            df['distance_km'],
            bins=[0, 1000, 3000, 7000, 99999],
            labels=[0, 1, 2, 3]
        ).astype(float).fillna(1)

    # Weight bucketing
    if 'weight_kg' in df.columns:
        df['weight_bucket'] = pd.cut(
            df['weight_kg'],
            bins=[0, 100, 500, 2000, 99999],
            labels=[0, 1, 2, 3]
        ).astype(float).fillna(1)

    # Risk score composite
    weather_risk = {'Clear': 0, 'Rainy': 1, 'Foggy': 1, 'Stormy': 3, 'Snowy': 2}
    traffic_risk = {'Low': 0, 'Moderate': 1, 'High': 2, 'Severe': 3}
    transport_risk = {'Air': 0, 'Rail': 1, 'Road': 2, 'Sea': 2}
    priority_val = {'Critical': 3, 'High': 2, 'Normal': 1, 'Low': 0}

    if 'weather_conditions' in df.columns:
        df['weather_risk'] = df['weather_conditions'].map(weather_risk).fillna(1)
    if 'traffic_conditions' in df.columns:
        df['traffic_risk'] = df['traffic_conditions'].map(traffic_risk).fillna(1)
    if 'transport_mode' in df.columns:
        df['transport_risk'] = df['transport_mode'].map(transport_risk).fillna(1)
    if 'priority' in df.columns:
        df['priority_val'] = df['priority'].map(priority_val).fillna(1)

    # Composite risk score
    risk_cols = [c for c in ['weather_risk', 'traffic_risk', 'transport_risk'] if c in df.columns]
    if risk_cols:
        df['composite_risk'] = df[risk_cols].sum(axis=1)

    return df


def preprocess(df: pd.DataFrame, fit: bool = True) -> pd.DataFrame:
    """Encode categoricals and scale numerics. fit=True during training."""
    global _encoders, _scaler, _feature_columns

    df = engineer_features(df)

    CATEGORICAL = ['transport_mode', 'weather_conditions', 'traffic_conditions',
                   'origin', 'destination', 'carrier', 'priority']
    NUMERICAL = ['distance_km', 'weight_kg', 'expected_transit_days',
                 'shipment_month', 'shipment_weekday', 'is_weekend',
                 'is_quarter_end', 'distance_bucket', 'weight_bucket',
                 'weather_risk', 'traffic_risk', 'transport_risk',
                 'priority_val', 'composite_risk']

    # Encode categoricals
    for col in CATEGORICAL:
        if col not in df.columns:
            continue
        if fit:
            le = LabelEncoder()
            df[col + '_enc'] = le.fit_transform(df[col].astype(str).fillna('Unknown'))
            _encoders[col] = le
        else:
            if col in _encoders:
                le = _encoders[col]
                df[col + '_enc'] = df[col].astype(str).apply(
                    lambda x: le.transform([x])[0] if x in le.classes_ else -1
                )

    # Select feature columns
    enc_cols = [c + '_enc' for c in CATEGORICAL if c + '_enc' in df.columns]
    num_cols = [c for c in NUMERICAL if c in df.columns]
    features = enc_cols + num_cols

    if fit:
        _feature_columns = features

    # For inference, only keep columns present in both this df and the trained feature set
    available = [c for c in _feature_columns if c in df.columns]
    missing_fill = {c: 0 for c in _feature_columns if c not in df.columns}
    X = df[available].fillna(0)
    for c, v in missing_fill.items():
        X[c] = v
    X = X[_feature_columns].fillna(0)

    if fit:
        _scaler = StandardScaler()
        X_scaled = _scaler.fit_transform(X)
    else:
        X_scaled = _scaler.transform(X)

    return pd.DataFrame(X_scaled, columns=_feature_columns)


# ─── Training ────────────────────────────────────────────────────────────────

def train_model(df: pd.DataFrame, algorithm: str = 'random_forest') -> dict:
    """
    Train a delay prediction model.
    Returns evaluation metrics and saves the model to disk.
    """
    global _model, _model_type

    # Require target column
    if 'is_delayed' not in df.columns:
        raise ValueError("Dataset must contain 'is_delayed' column (0/1).")

    y = df['is_delayed'].astype(int)
    X = preprocess(df.drop(columns=['is_delayed', 'delay_days', 'order_id',
                                     'actual_delivery_date'], errors='ignore'), fit=True)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    # Select algorithm
    if algorithm == 'logistic_regression':
        model = LogisticRegression(max_iter=1000, random_state=42, C=1.0)
    elif algorithm == 'xgboost' and XGBOOST_AVAILABLE:
        model = XGBClassifier(n_estimators=200, max_depth=6, learning_rate=0.1,
                               random_state=42, eval_metric='logloss',
                               use_label_encoder=False)
    else:
        # Default: Random Forest
        model = RandomForestClassifier(n_estimators=200, max_depth=10,
                                        min_samples_split=5, random_state=42)

    model.fit(X_train, y_train)
    _model = model
    _model_type = algorithm

    # Evaluation
    y_pred = model.predict(X_test)
    y_prob = model.predict_proba(X_test)[:, 1] if hasattr(model, 'predict_proba') else y_pred

    metrics = {
        'accuracy': round(accuracy_score(y_test, y_pred) * 100, 2),
        'precision': round(precision_score(y_test, y_pred, zero_division=0) * 100, 2),
        'recall': round(recall_score(y_test, y_pred, zero_division=0) * 100, 2),
        'f1_score': round(f1_score(y_test, y_pred, zero_division=0) * 100, 2),
        'confusion_matrix': confusion_matrix(y_test, y_pred).tolist(),
        'algorithm': algorithm,
        'training_samples': len(X_train),
        'test_samples': len(X_test),
        'trained_at': datetime.utcnow().isoformat()
    }

    # Feature importance
    if hasattr(model, 'feature_importances_'):
        importances = pd.Series(model.feature_importances_, index=_feature_columns)
        top = importances.nlargest(10).to_dict()
        metrics['feature_importance'] = {k: round(float(v), 4) for k, v in top.items()}

    # Save model artifacts
    save_model()
    return metrics


# ─── Prediction ──────────────────────────────────────────────────────────────

def predict(shipment: dict) -> dict:
    """Predict delay for a single shipment dict."""
    if _model is None:
        raise RuntimeError("Model not trained. Please train the model first.")

    df = pd.DataFrame([shipment])
    X = preprocess(df, fit=False)

    pred = int(_model.predict(X)[0])
    prob = float(_model.predict_proba(X)[0][1]) if hasattr(_model, 'predict_proba') else float(pred)

    # Estimate delay duration when delayed
    delay_est = 0
    if pred == 1:
        traffic_risk = {'Low': 0, 'Moderate': 1, 'High': 2, 'Severe': 4}.get(
            shipment.get('traffic_conditions', 'Moderate'), 1)
        weather_risk = {'Clear': 0, 'Rainy': 1, 'Foggy': 1, 'Stormy': 4, 'Snowy': 3}.get(
            shipment.get('weather_conditions', 'Clear'), 0)
        base = 2 + traffic_risk + weather_risk
        delay_est = int(base * prob)

    # Build recommendations
    recommendations = _generate_recommendations(shipment, pred, prob)

    return {
        'is_delayed': pred,
        'delay_probability': round(prob * 100, 1),
        'estimated_delay_days': delay_est,
        'risk_level': 'High' if prob > 0.7 else 'Medium' if prob > 0.4 else 'Low',
        'recommendations': recommendations
    }


def _generate_recommendations(shipment: dict, pred: int, prob: float) -> list:
    """Generate actionable recommendations based on prediction."""
    recs = []
    weather = shipment.get('weather_conditions', '')
    traffic = shipment.get('traffic_conditions', '')
    transport = shipment.get('transport_mode', '')

    if weather in ['Stormy', 'Snowy']:
        recs.append({'type': 'weather', 'icon': '🌩️',
                     'text': 'Severe weather detected. Consider delaying shipment by 1-2 days or switch to a weather-resilient transport mode.'})
    if weather == 'Foggy':
        recs.append({'type': 'weather', 'icon': '🌫️',
                     'text': 'Foggy conditions may slow Air/Road transport. Monitor weather forecasts closely.'})
    if traffic in ['High', 'Severe']:
        recs.append({'type': 'route', 'icon': '🗺️',
                     'text': 'Heavy traffic detected. Explore alternate routes or schedule shipment during off-peak hours (night/early morning).'})
    if transport == 'Sea' and pred == 1:
        recs.append({'type': 'transport', 'icon': '✈️',
                     'text': 'Sea freight has higher delay risk. Consider Air freight for time-sensitive cargo.'})
    if prob > 0.7:
        recs.append({'type': 'alert', 'icon': '⚠️',
                     'text': 'High delay probability. Notify recipient proactively and prepare contingency inventory.'})
    if not recs:
        recs.append({'type': 'success', 'icon': '✅',
                     'text': 'Shipment looks on track. Standard monitoring recommended.'})
    return recs


def predict_batch(df: pd.DataFrame) -> pd.DataFrame:
    """Run predictions on a full dataframe."""
    if _model is None:
        raise RuntimeError("Model not trained.")

    drop_cols = ['is_delayed', 'delay_days', 'order_id', 'actual_delivery_date']
    X = preprocess(df.drop(columns=drop_cols, errors='ignore'), fit=False)
    preds = _model.predict(X)
    probs = _model.predict_proba(X)[:, 1] if hasattr(_model, 'predict_proba') else preds

    df = df.copy()
    df['predicted_delay'] = preds
    df['delay_probability'] = (probs * 100).round(1)
    df['risk_level'] = pd.cut(probs, bins=[-0.1, 0.4, 0.7, 1.01],
                               labels=['Low', 'Medium', 'High'])
    return df


# ─── Persistence ─────────────────────────────────────────────────────────────

def save_model():
    """Save model, scaler, encoders, and feature columns to disk."""
    artifact = {
        'model': _model,
        'scaler': _scaler,
        'encoders': _encoders,
        'feature_columns': _feature_columns,
        'model_type': _model_type
    }
    path = os.path.join(MODEL_DIR, 'delay_model.pkl')
    with open(path, 'wb') as f:
        pickle.dump(artifact, f)


def load_model() -> bool:
    """Load saved model from disk. Returns True if successful."""
    global _model, _scaler, _encoders, _feature_columns, _model_type
    path = os.path.join(MODEL_DIR, 'delay_model.pkl')
    if not os.path.exists(path):
        return False
    try:
        with open(path, 'rb') as f:
            artifact = pickle.load(f)
        _model = artifact['model']
        _scaler = artifact['scaler']
        _encoders = artifact['encoders']
        _feature_columns = artifact['feature_columns']
        _model_type = artifact.get('model_type', 'random_forest')
        return True
    except Exception:
        return False


def is_model_loaded() -> bool:
    return _model is not None
