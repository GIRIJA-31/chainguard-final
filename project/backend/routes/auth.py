"""
Authentication Routes
POST /api/auth/register  – create account
POST /api/auth/login     – get JWT
GET  /api/auth/me        – get current user info
"""

from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
from models.database import create_user, find_user_by_email, verify_password, _safe_user

auth_bp = Blueprint('auth', __name__)


@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.get_json() or {}
    username = (data.get('username') or '').strip()
    email    = (data.get('email') or '').strip().lower()
    password = (data.get('password') or '').strip()

    if not all([username, email, password]):
        return jsonify({'error': 'username, email, and password are required.'}), 400
    if len(password) < 6:
        return jsonify({'error': 'Password must be at least 6 characters.'}), 400

    try:
        user = create_user(username, email, password)
    except ValueError as e:
        return jsonify({'error': str(e)}), 409

    token = create_access_token(identity=user['id'])
    return jsonify({'token': token, 'user': user}), 201


@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json() or {}
    email    = (data.get('email') or '').strip().lower()
    password = (data.get('password') or '').strip()

    if not email or not password:
        return jsonify({'error': 'email and password are required.'}), 400

    user = find_user_by_email(email)
    if not user or not verify_password(user, password):
        return jsonify({'error': 'Invalid email or password.'}), 401

    token = create_access_token(identity=user['id'])
    return jsonify({'token': token, 'user': _safe_user(user)}), 200


@auth_bp.route('/me', methods=['GET'])
@jwt_required()
def me():
    from models.database import _db
    uid  = get_jwt_identity()
    user = _db['users'].get(uid)
    if not user:
        return jsonify({'error': 'User not found.'}), 404
    return jsonify(_safe_user(user)), 200
