# Kottravai ERP — Backend Architecture & Setup

**Company:** Kottravai AI (Domain: AI & E-Commerce – Sustainable Business Solutions)  
**Purpose:** Multi-portal ERP for village-level artisan clusters (`pottery`, `weaving`, `foods`, `woodworks`), raw material supplier companies, direct customers, and Kottravai Super Admin.

---

## Folder Structure

```text
/
├── .env.example
├── README.md
├── docs/
│   ├── API.md
│   └── kottravai-erp.postman_collection.json
├── server/                     # Node.js + Express + Mongoose + Socket.io REST API
│   ├── package.json
│   ├── src/
│   │   ├── app.js
│   │   ├── server.js
│   │   ├── config/             # env.js, db.js, clusters.js (cluster-driven config)
│   │   ├── models/             # 15 Mongoose models + Counter
│   │   ├── middleware/         # JWT auth, role guards, cluster isolation, i18n, validation, rate limit
│   │   ├── services/           # PaymentService stub, SocketService, NotificationService, AIServiceClient, ReportService
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── utils/              # Bilingual i18n dictionary, ACID transaction helper, pagination
│   │   └── seed/seed.js
│   └── tests/
└── ai-service/                 # Python FastAPI AI Decision Microservice
    ├── requirements.txt
    ├── app/
    │   ├── main.py
    │   ├── schemas.py
    │   └── analyzer.py         # Bilingual (EN + TA) P&L, cost prediction, production suggestions
    └── tests/
        └── test_ai_service.py
```

---

## Prerequisites

- **Node.js** >= 20
- **MongoDB** >= 6 configured as a replica set (required for ACID multi-document transactions in `StockRequest` acceptance and `CustomerOrder` acceptance — e.g., MongoDB Atlas or local `mongod --replSet rs0` + `rs.initiate()`).
- **Python** >= 3.11 (`uv` or `pip`)

---

## Quick Start

### 1. Configure Environment
Copy `.env.example` to `server/.env` (and adjust `MONGODB_URI`, `JWT_SECRET`, `AI_SERVICE_URL` as needed).

### 2. Start Python FastAPI AI Service (`/ai-service`)
```bash
cd ai-service
uv venv
# Windows PowerShell: .venv\Scripts\Activate.ps1  |  Linux/macOS: source .venv/bin/activate
uv pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### 3. Install, Seed & Start Node.js Server (`/server`)
```bash
cd server
npm install
npm run seed
npm run dev
```

---

## Demo Seed Credentials

| Portal | Login Identifier | Password | Notes |
| --- | --- | --- | --- |
| **Super Admin** | `admin@kottravai.ai` | `KottravaiAdmin@2026` | Full cross-portal visibility |
| **Company 1** | `kaveri@suppliers.in` | `Company@123` | `KOT-C-0001` |
| **Company 2** | `madurai@loomcraft.in` | `Company@123` | `KOT-C-0002` |
| **Company 3** | `chettinad@enterprise.in` | `Company@123` | `KOT-C-0003` |
| **Cluster: Pottery** | `pottery@kottravai.ai` | `Cluster@123` | `clusterId: pottery` |
| **Cluster: Weaving** | `weaving@kottravai.ai` | `Cluster@123` | `clusterId: weaving` |
| **Cluster: Foods** | `foods@kottravai.ai` | `Cluster@123` | `clusterId: foods` |
| **Cluster: Woodworks** | `woodworks@kottravai.ai` | `Cluster@123` | `clusterId: woodworks` |
| **Customer 1** | `CUS-0001` | `Customer@123` | `anitha@example.com` |
| **Customer 2** | `CUS-0002` | `Customer@123` | `karthik@example.com` |
| **Customer 3** | `CUS-0003` | `Customer@123` | `meenakshi@example.com` |

---

## Running Tests

### Server Integration Tests (uses `MongoMemoryReplSet` — real MongoDB transactions, no external DB required)
```bash
cd server
npm test
```

### AI Service Tests
```bash
cd ai-service
pytest
```

---

## Bilingual Support (English + Tamil)
- Send `Accept-Language: ta` or `Accept-Language: en` on any request, or persist `preferredLanguage` via `PATCH /api/auth/language`.
- Every API response returns `messageCode`, localized `message`, and `messages: { en, ta }`.
- Products, materials, stock items, ledger entries, notifications, and AI insights store and return both English and Tamil text.

---

## Real-Time Socket.io Rooms
Connect with `auth: { token: "<JWT>" }` to automatically join:
- `company:<companyId>`
- `cluster:<clusterId>` and `user:<userId>`
- `customer:<customerId>`
- `admin:all`

Live events are emitted on `notification:new`.
