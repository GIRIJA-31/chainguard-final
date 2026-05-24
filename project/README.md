# 🚀 ChainGuard — Supply Chain Delay Prediction System

An intelligent, ML-powered web application that predicts shipment delays using Random Forest, Logistic Regression, and XGBoost — with a sleek dark dashboard, real-time predictions, and batch analysis.

---

## 📁 Project Structure

```
project/
├── backend/
│   ├── app.py                  ← Flask entry point
│   ├── requirements.txt
│   ├── routes/
│   │   ├── auth.py             ← Register / Login / JWT
│   │   ├── predictions.py      ← Train / Predict / Batch / History
│   │   ├── shipments.py        ← CRUD for shipment records
│   │   └── dashboard.py        ← Stats & chart data
│   ├── models/
│   │   └── database.py         ← In-memory DB (replace with MongoDB)
│   ├── ml/
│   │   └── model.py            ← Full ML pipeline
│   └── saved_models/           ← Persisted model artifacts (.pkl)
│
├── frontend/
│   ├── index.html              ← Login / Register page
│   ├── css/
│   │   ├── auth.css
│   │   ├── dashboard.css
│   │   └── predict.css
│   ├── js/
│   │   ├── api.js              ← Shared API client + demo engine
│   │   ├── auth.js
│   │   ├── shell.js            ← Sidebar/layout builder
│   │   └── dashboard.js
│   └── pages/
│       ├── dashboard.html
│       ├── predict.html
│       ├── upload.html
│       ├── history.html
│       └── model.html
│
└── data/
    └── sample_dataset.csv      ← 500-row synthetic training data
```

---

## ⚡ Quick Start (Local)

### 1. Backend

```bash
# Prerequisites: Python 3.10+
cd backend
pip install -r requirements.txt
python app.py
# Server starts at http://localhost:5000
```

### 2. Frontend

Open `frontend/index.html` in your browser — **no build step required**.

Or serve with a static server:
```bash
cd frontend
npx serve .          # or: python -m http.server 3000
```

### 3. Demo Mode (no backend)

The app works entirely without a running backend using built-in demo data:
- Login with: `demo@chainguard.ai` / `demo123`
- All predictions use the client-side ML simulator
- 30 synthetic shipments are auto-seeded

---

## 🧠 ML Pipeline

### Features Engineered
| Feature | Description |
|---------|-------------|
| `weather_risk` | Numeric risk score from weather condition |
| `traffic_risk` | Numeric risk score from traffic level |
| `transport_risk` | Risk coefficient per transport mode |
| `composite_risk` | Sum of all risk factors |
| `expected_transit_days` | Days between shipment & expected delivery |
| `shipment_month/weekday` | Temporal features |
| `is_weekend/is_quarter_end` | Calendar flags |
| `distance_bucket/weight_bucket` | Binned distance & weight |

### Algorithms
| Algorithm | Notes |
|-----------|-------|
| `random_forest` | Default. Best accuracy for mixed data |
| `logistic_regression` | Fast, interpretable baseline |
| `xgboost` | Highest performance on large datasets |

### Train via API
```bash
# Upload CSV and train
curl -X POST http://localhost:5000/api/predictions/train \
  -H "Authorization: Bearer YOUR_JWT" \
  -F "file=@data/sample_dataset.csv" \
  "?algorithm=random_forest"
```

### Predict via API
```bash
curl -X POST http://localhost:5000/api/predictions/predict \
  -H "Authorization: Bearer YOUR_JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "order_id": "ORD-99999",
    "transport_mode": "Sea",
    "distance_km": 12000,
    "weight_kg": 2500,
    "weather_conditions": "Stormy",
    "traffic_conditions": "Severe",
    "priority": "High",
    "shipment_date": "2024-02-01",
    "expected_delivery_date": "2024-02-28"
  }'
```

---

## 🌐 API Reference

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | ✗ | Create account |
| POST | `/api/auth/login` | ✗ | Get JWT token |
| GET | `/api/auth/me` | ✓ | Current user info |
| POST | `/api/predictions/train` | ✓ | Train ML model |
| POST | `/api/predictions/predict` | ✓ | Single prediction |
| POST | `/api/predictions/batch` | ✓ | Batch prediction |
| GET | `/api/predictions/history` | ✓ | Prediction history |
| GET | `/api/predictions/model-info` | ✓ | Model metadata |
| POST | `/api/shipments` | ✓ | Save shipment |
| GET | `/api/shipments` | ✓ | List shipments |
| POST | `/api/shipments/upload` | ✓ | Bulk CSV import |
| GET | `/api/dashboard/stats` | ✓ | KPI metrics |
| GET | `/api/dashboard/charts` | ✓ | Chart data |

---

## 🗃️ Dataset Schema

Your CSV must include these columns:

```
order_id, shipment_date, expected_delivery_date,
origin, destination, transport_mode, distance_km, weight_kg,
weather_conditions, traffic_conditions, carrier, priority,
delay_days, is_delayed   ← required for training
```

Valid values:
- `transport_mode`: Air, Sea, Road, Rail
- `weather_conditions`: Clear, Rainy, Foggy, Stormy, Snowy
- `traffic_conditions`: Low, Moderate, High, Severe
- `priority`: Low, Normal, High, Critical
- `is_delayed`: 0 or 1

---

## 🗄️ MongoDB Integration (Production)

Replace the in-memory store in `backend/models/database.py`:

```python
from pymongo import MongoClient
client = MongoClient(os.environ['MONGO_URI'])
db = client['chainguard']

# Replace _db['users'] dict operations with:
db.users.insert_one(user)
db.users.find_one({'email': email})
```

Set environment variable:
```bash
export MONGO_URI="mongodb+srv://user:pass@cluster.mongodb.net/chainguard"
```

---

## 🚀 Deployment

### Backend → Render

1. Create a new **Web Service** on [render.com](https://render.com)
2. Root directory: `backend/`
3. Build command: `pip install -r requirements.txt`
4. Start command: `gunicorn app:create_app()`
5. Add env var: `JWT_SECRET_KEY=your-secret`

### Frontend → Vercel / Netlify

```bash
# Vercel
cd frontend && vercel deploy

# Netlify
netlify deploy --dir frontend --prod
```

Update `CG.API` in `frontend/js/api.js`:
```javascript
API: 'https://your-backend.onrender.com/api'
```

### Railway (Full-Stack)

```toml
# railway.toml
[build]
builder = "NIXPACKS"

[deploy]
startCommand = "cd backend && gunicorn 'app:create_app()' --bind 0.0.0.0:$PORT"
```

---

## 🔮 Future Scope

- [ ] Real-time GPS shipment tracking (WebSocket)
- [ ] Email/SMS delay notifications
- [ ] Speech-to-text logistics input
- [ ] Multi-tenant organization accounts
- [ ] Historical trend forecasting (LSTM/Prophet)
- [ ] Map visualization of routes
- [ ] SLA breach alerting

---

## 📄 License

MIT — free to use and extend.
