"""
Supply Chain Delay Prediction System - Flask Backend
Main application entry point. Registers all blueprints and initializes extensions.
"""

import os
from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager

from routes.auth import auth_bp
from routes.predictions import predictions_bp
from routes.shipments import shipments_bp
from routes.dashboard import dashboard_bp

# ─── App Factory ─────────────────────────────────────────────────────────────

def create_app():
    app = Flask(__name__)

    # ── Configuration ──────────────────────────────────────────────────────
    app.config['JWT_SECRET_KEY'] = os.environ.get('JWT_SECRET_KEY', 'sc-delay-pred-secret-2024')
    app.config['JWT_ACCESS_TOKEN_EXPIRES'] = False   # Tokens don't expire (simplicity)
    app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16 MB upload limit

    # ── Extensions ─────────────────────────────────────────────────────────
    CORS(app, resources={r"/api/*": {"origins": "*"}})
    JWTManager(app)

    # ── Blueprints ─────────────────────────────────────────────────────────
    app.register_blueprint(auth_bp,        url_prefix='/api/auth')
    app.register_blueprint(predictions_bp, url_prefix='/api/predictions')
    app.register_blueprint(shipments_bp,   url_prefix='/api/shipments')
    app.register_blueprint(dashboard_bp,   url_prefix='/api/dashboard')

    # ── Health check ───────────────────────────────────────────────────────
    @app.route('/api/health')
    def health():
        return jsonify({'status': 'ok', 'service': 'Supply Chain Delay Prediction API'})

    # ── Error handlers ────────────────────────────────────────────────────
    @app.errorhandler(404)
    def not_found(e):
        return jsonify({'error': 'Endpoint not found'}), 404

    @app.errorhandler(500)
    def server_error(e):
        return jsonify({'error': 'Internal server error', 'detail': str(e)}), 500

    # Try loading pre-trained model on startup
    try:
        from ml.model import load_model
        if load_model():
            print("✅ Pre-trained model loaded successfully.")
        else:
            print("ℹ️  No saved model found. Train via /api/predictions/train.")
    except Exception as ex:
        print(f"⚠️  Model load warning: {ex}")

    return app


if __name__ == '__main__':
    app = create_app()
    port = int(os.environ.get('PORT', 5000))
    print(f"🚀 Server running on http://localhost:{port}")
    app.run(debug=True, port=port)
