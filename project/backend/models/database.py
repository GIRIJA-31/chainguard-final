"""
In-Memory Database - simulates MongoDB collections for the demo.
In production, replace with PyMongo calls against a real MongoDB instance.

Collections:
  users       – registered accounts
  shipments   – uploaded / manually entered shipment records
  predictions – history of prediction results
  model_meta  – training run metadata
"""

import uuid
from datetime import datetime
from werkzeug.security import generate_password_hash, check_password_hash

# ─── Simple in-memory store ───────────────────────────────────────────────────

_db = {
    'users':       {},   # keyed by user_id
    'shipments':   {},   # keyed by record_id
    'predictions': {},   # keyed by pred_id
    'model_meta':  []    # list of training run dicts
}

# ─── Users ────────────────────────────────────────────────────────────────────

def create_user(username: str, email: str, password: str) -> dict:
    """Register a new user. Raises ValueError if email already taken."""
    for u in _db['users'].values():
        if u['email'] == email:
            raise ValueError('Email already registered.')
    uid = str(uuid.uuid4())
    user = {
        'id': uid,
        'username': username,
        'email': email,
        'password_hash': generate_password_hash(password),
        'created_at': datetime.utcnow().isoformat(),
        'role': 'user'
    }
    _db['users'][uid] = user
    return _safe_user(user)


def find_user_by_email(email: str) -> dict | None:
    for u in _db['users'].values():
        if u['email'] == email:
            return u
    return None


def verify_password(user: dict, password: str) -> bool:
    return check_password_hash(user['password_hash'], password)


def _safe_user(user: dict) -> dict:
    """Return user dict without password hash."""
    return {k: v for k, v in user.items() if k != 'password_hash'}


# ─── Shipments ────────────────────────────────────────────────────────────────

def save_shipment(shipment: dict, user_id: str) -> dict:
    sid = str(uuid.uuid4())
    record = {
        **shipment,
        'id': sid,
        'user_id': user_id,
        'created_at': datetime.utcnow().isoformat()
    }
    _db['shipments'][sid] = record
    return record


def get_shipments(user_id: str, limit: int = 50) -> list:
    records = [s for s in _db['shipments'].values() if s.get('user_id') == user_id]
    records.sort(key=lambda x: x.get('created_at', ''), reverse=True)
    return records[:limit]


def get_all_shipments(limit: int = 200) -> list:
    records = list(_db['shipments'].values())
    records.sort(key=lambda x: x.get('created_at', ''), reverse=True)
    return records[:limit]


# ─── Predictions ─────────────────────────────────────────────────────────────

def save_prediction(shipment: dict, result: dict, user_id: str) -> dict:
    pid = str(uuid.uuid4())
    record = {
        'id': pid,
        'user_id': user_id,
        'shipment': shipment,
        'result': result,
        'created_at': datetime.utcnow().isoformat()
    }
    _db['predictions'][pid] = record
    return record


def get_predictions(user_id: str, limit: int = 50) -> list:
    records = [p for p in _db['predictions'].values() if p.get('user_id') == user_id]
    records.sort(key=lambda x: x.get('created_at', ''), reverse=True)
    return records[:limit]


def get_all_predictions(limit: int = 500) -> list:
    records = list(_db['predictions'].values())
    records.sort(key=lambda x: x.get('created_at', ''), reverse=True)
    return records[:limit]


# ─── Model Metadata ──────────────────────────────────────────────────────────

def save_model_meta(meta: dict):
    _db['model_meta'].append({**meta, 'saved_at': datetime.utcnow().isoformat()})


def get_latest_model_meta() -> dict | None:
    if not _db['model_meta']:
        return None
    return _db['model_meta'][-1]


# ─── Dashboard Stats ─────────────────────────────────────────────────────────

def get_stats(user_id: str | None = None) -> dict:
    if user_id:
        preds = get_predictions(user_id)
        ships = get_shipments(user_id)
    else:
        preds = get_all_predictions()
        ships = get_all_shipments()

    total = len(preds)
    delayed = sum(1 for p in preds if p['result'].get('is_delayed') == 1)
    on_time = total - delayed

    return {
        'total_predictions': total,
        'total_shipments': len(ships),
        'delayed': delayed,
        'on_time': on_time,
        'delay_rate': round(delayed / total * 100, 1) if total > 0 else 0
    }
