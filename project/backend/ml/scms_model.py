"""
ChainGuard — SCMS ML Model
Trains on SCMS_Delivery_History_Dataset.csv columns:
  Shipment Mode, Country, Vendor INCO Term, Fulfill Via,
  Product Group, Sub Classification, Managed By,
  Line Item Quantity, Line Item Value, Pack Price,
  Weight (Kilograms), Freight Cost (USD), Scheduled_Days
Target: Is_Delayed (0/1)
"""

import pandas as pd
import numpy as np
import pickle
import os
from datetime import datetime

from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, confusion_matrix

try:
    from xgboost import XGBClassifier
    XGBOOST_AVAILABLE = True
except ImportError:
    XGBOOST_AVAILABLE = False

MODEL_DIR = os.path.join(os.path.dirname(__file__), '..', 'saved_models')
os.makedirs(MODEL_DIR, exist_ok=True)

_model = None
_scaler = None
_encoders = {}
_feature_columns = []
_model_type = None

# ── Real SCMS categorical columns ──────────────────────────────────────────
CATEGORICAL = [
    'Shipment Mode', 'Country', 'Vendor INCO Term', 'Fulfill Via',
    'Product Group', 'Sub Classification', 'Managed By',
    'Vendor', 'Dosage Form', 'First Line Designation'
]
NUMERICAL = [
    'Line Item Quantity', 'Line Item Value', 'Pack Price', 'Unit Price',
    'weight_num', 'freight_num', 'Line Item Insurance (USD)',
    'Scheduled_Days', 'log_quantity', 'log_value', 'log_freight',
    'price_per_unit_ratio'
]

def _clean_numeric(series, col_name):
    """Convert messy numeric columns (with text like 'Weight Captured Separately')."""
    def parse(v):
        try:
            return float(str(v).replace(',', ''))
        except Exception:
            return np.nan
    return series.apply(parse)

def engineer_features(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()

    # Clean Weight and Freight which can contain text values
    df['weight_num']  = _clean_numeric(df.get('Weight (Kilograms)', pd.Series(dtype=float)), 'Weight (Kilograms)')
    df['freight_num'] = _clean_numeric(df.get('Freight Cost (USD)', pd.Series(dtype=float)), 'Freight Cost (USD)')

    # Fill missing numerics with medians
    for col in ['weight_num', 'freight_num']:
        median = df[col].median()
        df[col] = df[col].fillna(median if not np.isnan(median) else 0)

    # Log transforms for skewed distributions
    df['log_quantity'] = np.log1p(df.get('Line Item Quantity', pd.Series(0)).fillna(0))
    df['log_value']    = np.log1p(df.get('Line Item Value', pd.Series(0)).fillna(0))
    df['log_freight']  = np.log1p(df['freight_num'])

    # Ratio feature
    qty = df.get('Line Item Quantity', pd.Series(1)).replace(0, 1).fillna(1)
    df['price_per_unit_ratio'] = df.get('Line Item Value', pd.Series(0)).fillna(0) / qty

    # Scheduled days — parse from dates if column not present
    if 'Scheduled_Days' not in df.columns:
        try:
            sched = pd.to_datetime(df['Scheduled Delivery Date'], errors='coerce')
            po    = pd.to_datetime(df['PO Sent to Vendor Date'],  errors='coerce')
            df['Scheduled_Days'] = (sched - po).dt.days.fillna(30)
        except Exception:
            df['Scheduled_Days'] = 30

    return df


def preprocess(df: pd.DataFrame, fit: bool = True) -> pd.DataFrame:
    global _encoders, _scaler, _feature_columns

    df = engineer_features(df)

    # Encode categoricals
    for col in CATEGORICAL:
        if col not in df.columns:
            df[col] = 'Unknown'
        df[col] = df[col].astype(str).fillna('Unknown')
        if fit:
            le = LabelEncoder()
            df[col + '_enc'] = le.fit_transform(df[col])
            _encoders[col] = le
        else:
            if col in _encoders:
                le = _encoders[col]
                df[col + '_enc'] = df[col].apply(
                    lambda x: le.transform([x])[0] if x in le.classes_ else -1
                )
            else:
                df[col + '_enc'] = -1

    enc_cols = [c + '_enc' for c in CATEGORICAL if c + '_enc' in df.columns]
    num_cols = [c for c in NUMERICAL if c in df.columns]
    features = enc_cols + num_cols

    if fit:
        _feature_columns = features

    # Build X — fill any missing feature columns with 0
    X = pd.DataFrame(index=df.index)
    for col in _feature_columns:
        X[col] = df[col].fillna(0) if col in df.columns else 0

    if fit:
        _scaler = StandardScaler()
        return pd.DataFrame(_scaler.fit_transform(X), columns=_feature_columns)
    else:
        return pd.DataFrame(_scaler.transform(X), columns=_feature_columns)


def train_model(df: pd.DataFrame, algorithm: str = 'random_forest') -> dict:
    global _model, _model_type

    # Accept either 'Is_Delayed' (synthetic) or compute from dates
    if 'Is_Delayed' in df.columns:
        y = df['Is_Delayed'].astype(int)
    elif 'is_delayed' in df.columns:
        y = df['is_delayed'].astype(int)
    else:
        # Derive from scheduled vs actual delivery dates
        try:
            sched  = pd.to_datetime(df['Scheduled Delivery Date'], errors='coerce')
            actual = pd.to_datetime(df['Delivered to Client Date'], errors='coerce')
            y = ((actual - sched).dt.days > 0).astype(int)
        except Exception:
            raise ValueError("Cannot determine delay target. Need 'Is_Delayed' column or delivery date columns.")

    drop_cols = ['Is_Delayed','is_delayed','Actual_Delay_Days','ID',
                 'Delivered to Client Date','Delivery Recorded Date']
    X_df = df.drop(columns=[c for c in drop_cols if c in df.columns], errors='ignore')
    X = preprocess(X_df, fit=True)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    if algorithm == 'logistic_regression':
        model = LogisticRegression(max_iter=1000, random_state=42)
    elif algorithm == 'xgboost' and XGBOOST_AVAILABLE:
        model = XGBClassifier(n_estimators=200, max_depth=6, learning_rate=0.1,
                              random_state=42, eval_metric='logloss', use_label_encoder=False)
    else:
        model = RandomForestClassifier(n_estimators=200, max_depth=12,
                                       min_samples_split=4, random_state=42)

    model.fit(X_train, y_train)
    _model = model
    _model_type = algorithm

    y_pred = model.predict(X_test)

    metrics = {
        'accuracy':          round(accuracy_score(y_test, y_pred) * 100, 2),
        'precision':         round(precision_score(y_test, y_pred, zero_division=0) * 100, 2),
        'recall':            round(recall_score(y_test, y_pred, zero_division=0) * 100, 2),
        'f1_score':          round(f1_score(y_test, y_pred, zero_division=0) * 100, 2),
        'confusion_matrix':  confusion_matrix(y_test, y_pred).tolist(),
        'algorithm':         algorithm,
        'training_samples':  len(X_train),
        'test_samples':      len(X_test),
        'trained_at':        datetime.utcnow().isoformat(),
    }

    if hasattr(model, 'feature_importances_'):
        imp = pd.Series(model.feature_importances_, index=_feature_columns)
        top = imp.nlargest(10).to_dict()
        metrics['feature_importance'] = {k: round(float(v), 4) for k, v in top.items()}

    save_model()
    return metrics


def predict_scms(shipment: dict) -> dict:
    if _model is None:
        raise RuntimeError("Model not trained.")

    df = pd.DataFrame([shipment])
    X  = preprocess(df, fit=False)

    pred = int(_model.predict(X)[0])
    prob = float(_model.predict_proba(X)[0][1]) if hasattr(_model, 'predict_proba') else float(pred)

    # Estimate delay days
    delay_est = 0
    if pred == 1:
        mode_risk = {'Air':5,'Air Freight':5,'Air Charter':7,'Sea':18,'Truck':10}
        base = mode_risk.get(shipment.get('Shipment Mode','Air'), 8)
        delay_est = int(base * prob)

    recs = _recommendations(shipment, pred, prob)

    return {
        'is_delayed':            pred,
        'delay_probability':     round(prob * 100, 1),
        'estimated_delay_days':  delay_est,
        'risk_level':            'High' if prob > 0.65 else 'Medium' if prob > 0.4 else 'Low',
        'recommendations':       recs
    }


def _recommendations(s, pred, prob):
    recs = []
    mode = s.get('Shipment Mode','')
    country = s.get('Country','')
    inco = s.get('Vendor INCO Term','')

    if mode == 'Sea':
        recs.append({'icon':'🚢','text':'Sea freight has the highest delay risk. Switch to Air freight for urgent or time-sensitive ARV shipments.'})
    if country in ['DRC','Nigeria','Zimbabwe']:
        recs.append({'icon':'🗺️','text':'Deliveries to ' + country + ' have historically longer lead times. Build extra buffer days into the schedule.'})
    if inco in ['EXW','FCA']:
        recs.append({'icon':'📋','text':'EXW/FCA INCO terms shift freight risk to the buyer early. Confirm carrier readiness before dispatch.'})
    if prob > 0.65:
        recs.append({'icon':'⚠️','text':'High delay probability. Alert country program office proactively and check buffer stock levels.'})
    if mode == 'Air Charter':
        recs.append({'icon':'✈️','text':'Air Charter is fast but expensive and prone to scheduling gaps. Confirm charter availability 48h ahead.'})
    if not recs:
        recs.append({'icon':'✅','text':'Shipment parameters look favorable. Proceed with standard monitoring protocol.'})
    return recs


def save_model():
    artifact = {
        'model': _model, 'scaler': _scaler,
        'encoders': _encoders, 'feature_columns': _feature_columns,
        'model_type': _model_type
    }
    with open(os.path.join(MODEL_DIR, 'scms_model.pkl'), 'wb') as f:
        pickle.dump(artifact, f)


def load_model() -> bool:
    global _model, _scaler, _encoders, _feature_columns, _model_type
    path = os.path.join(MODEL_DIR, 'scms_model.pkl')
    if not os.path.exists(path):
        return False
    try:
        with open(path, 'rb') as f:
            a = pickle.load(f)
        _model = a['model']; _scaler = a['scaler']
        _encoders = a['encoders']; _feature_columns = a['feature_columns']
        _model_type = a.get('model_type', 'random_forest')
        return True
    except Exception:
        return False

def is_model_loaded():
    return _model is not None
