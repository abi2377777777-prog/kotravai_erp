# Kottravai ERP — API Documentation

Base URL (Server): `http://localhost:5000/api`  
Base URL (AI Microservice): `http://localhost:8000`

All authenticated routes accept:
- `Authorization: Bearer <JWT_TOKEN>`
- Optional `Accept-Language: en` or `ta`

Every JSON response includes:
```json
{
  "success": true,
  "language": "en",
  "messageCode": "CODE_HERE",
  "message": "Localized message",
  "messages": { "en": "...", "ta": "..." },
  "data": {}
}
```

---

## 1. Health & Authentication (`/api/auth`)

| Method | Route | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Express server health check |
| `POST` | `/api/auth/company/register` | Public | Register company (auto-generates `KOT-C-0001`) |
| `POST` | `/api/auth/company/login` | Public | Company login (`email`, `password`) |
| `POST` | `/api/auth/user/login` | Public | Cluster unit login (`email`, `password`, optional `clusterId`) |
| `POST` | `/api/auth/customer/register` | Public | Register customer (auto-generates `CUS-0001`) |
| `POST` | `/api/auth/customer/login` | Public | Customer login (`customerCode` e.g. `CUS-0001`, `password`) |
| `POST` | `/api/auth/admin/login` | Public | Super Admin login |
| `GET` | `/api/auth/me` | Authenticated | Get logged-in user profile |
| `PATCH` | `/api/auth/language` | Authenticated | Update user `preferredLanguage` (`en` \| `ta`) |

---

## 2. Companies & Products (`/api/companies`, `/api/company`)

| Method | Route | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/companies` | Public | List registered companies (paginated + `search`) |
| `GET` | `/api/companies/:id` | Public | Get company profile & its manufactured products (`?isRawMaterial=true\|false`) |
| `GET` | `/api/company/profile` | Company | Get own company profile & products |
| `PATCH` | `/api/company/profile` | Company | Update own company profile |
| `GET` | `/api/company/products` | Company, Super Admin | List own company products (paginated + `search`) |
| `POST` | `/api/company/products` | Company, Super Admin | Create product (`nameEn`, `nameTa`, `category`, `unit`, `price`, `stockQuantity`, `isRawMaterial`) |
| `PATCH` | `/api/company/products/:productId` | Company, Super Admin | Update product / stock |
| `DELETE` | `/api/company/products/:productId` | Company, Super Admin | Soft-delete product |

---

## 3. Core Flow 1: Raw Material Stock Requests (`/api/stock-requests`)

| Method | Route | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/stock-requests` | Cluster User, Super Admin | Create raw material request to company (`companyId`, `items`, `notes`) |
| `GET` | `/api/stock-requests` | Cluster User, Company, Super Admin | List requests scoped by role/cluster (`?status=`, `?page=`, `?limit=`, `?search=`) |
| `GET` | `/api/stock-requests/:id` | Cluster User, Company, Super Admin | Get request details |
| `PATCH` | `/api/stock-requests/:id/respond` | Company, Super Admin | `action`: `accept` (optional `items: [{ itemId, allowedQuantity }]`) or `reject` (`rejectionReason`). Accept runs in ONE MongoDB transaction: deducts company stock, adds to cluster `StockItem`, records `LedgerEntry`, sets `paymentStatus: "skipped"`, notifies user. |

---

## 4. Core Flow 2: Customer Orders (`/api/customer`, `/api/company/orders`)

| Method | Route | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/customer/catalog` | Public | Browse products across companies with price & stock (`?companyId=`, `?search=`) |
| `POST` | `/api/customer/orders/estimate` | Customer, Super Admin | Calculate itemized & estimated total price |
| `POST` | `/api/customer/orders` | Customer, Super Admin | Place order (`status: "placed"`, `paymentStatus: "skipped"`), notifies company |
| `GET` | `/api/customer/orders` | Customer, Super Admin | List customer orders |
| `GET` | `/api/customer/orders/:id` | Customer, Super Admin | Track single order + `statusHistory` |
| `GET` | `/api/company/orders` | Company, Super Admin | List incoming customer orders |
| `GET` | `/api/company/orders/:id` | Company, Super Admin | View order details |
| `PATCH` | `/api/company/orders/:id/respond` | Company, Super Admin | Accept (deducts stock in transaction) or Reject (`rejectionReason`) |
| `PATCH` | `/api/company/orders/:id/status` | Company, Super Admin | Advance order status: `in_production` -> `ready` -> `delivered` |

---

## 5. User Portal Generic Cluster ERP (`/api/erp`)

All `/api/erp/*` routes require `cluster_user` (automatically isolated to `req.user.clusterId`) or `super_admin` (pass `?clusterId=pottery|weaving|foods|woodworks`).

### Config, Stock & Ledger
| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/api/erp/config` | Get cluster config (categories, load flags, workflow stages, batch/expiry rules) |
| `GET` | `/api/erp/stock` | Grouped stock by category, load vs qty handling, grand total & auto `costPerUnit` |
| `POST` | `/api/erp/stock` | Add stock resource (excludes `quantity` for load resources; enforces batch/expiry for `foods` ingredients/packaging) |
| `GET` | `/api/erp/ledger` | Procurement, wage payout, and income ledger entries |

### Employees & College-ERP Attendance
| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/api/erp/employees` | List cluster employees |
| `POST` | `/api/erp/employees` | Add employee (`photo`, `name`, `age`, `dob`, `gender`, `address`, `phone`, `dailyWage`, `pieceRateBonus`) |
| `PATCH` | `/api/erp/employees/:id` | Update employee |
| `GET` | `/api/erp/attendance/current-day` | Get next unlocked attendance date |
| `POST` | `/api/erp/attendance/day` | Save FN/AN attendance + work done for `date`; locks day and returns `nextDate` |
| `GET` | `/api/erp/attendance` | Daily work & attendance records (`?date=`, `?startDate=`, `?endDate=`) |
| `GET` | `/api/erp/attendance/monthly` | Monthly summary per employee (`?month=YYYY-MM`) |

### Production, Wages, Income & P&L
| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/api/erp/production` | List production entries |
| `POST` | `/api/erp/production` | Record produced, sold, costs, auto `costPerUnit` & `totalRevenue` |
| `GET` | `/api/erp/wages/calculate` | Calculate earned wages from attendance + work done minus paid |
| `POST` | `/api/erp/wages/pay` | Record artisan wage payout |
| `GET` | `/api/erp/wages/history` | Wage payout history |
| `GET` | `/api/erp/income` | Income entries + `runningTotal` |
| `POST` | `/api/erp/income` | Record income entry with cumulative `runningTotal` |
| `GET` | `/api/erp/finance/pnl` | Cluster Profit & Loss summary |

### Quality Monitoring & Workflow Planning
| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/api/erp/quality` | List quality checks |
| `POST` | `/api/erp/quality` | Record batch quality check (`pass`/`fail`, `grade`, `defects`, `photo`, auto `defectRatePercent`) |
| `GET` | `/api/erp/quality/stats` | Defect rate stats & top defects |
| `GET` | `/api/erp/workflow` | List artisan workflow assignments |
| `POST` | `/api/erp/workflow` | Assign production work order to artisans |
| `PATCH` | `/api/erp/workflow/:id/stage` | Advance cluster workflow stage |

### Reports & AI Decision Making
| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/api/erp/reports/stock` | Stock report (`?startDate=`, `?endDate=`, `?minAmount=`, `?maxAmount=`, `?format=json\|csv\|pdf`) |
| `GET` | `/api/erp/reports/production` | Production report (`json\|csv\|pdf`) |
| `GET` | `/api/erp/reports/payment` | Payment & income report (`json\|csv\|pdf`) |
| `POST` | `/api/erp/ai/profit-loss-analysis` | Bilingual (EN + TA) AI P&L analysis via FastAPI |
| `POST` | `/api/erp/ai/cost-per-unit-prediction` | Bilingual (EN + TA) AI unit cost & pricing prediction via FastAPI |
| `POST` | `/api/erp/ai/production-suggestions` | Bilingual (EN + TA) AI production optimization via FastAPI |

---

## 6. Notifications & Super Admin

| Method | Route | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/notifications` | Authenticated | List user's notifications + `unreadCount` |
| `PATCH` | `/api/notifications/:id/read` | Authenticated | Mark notification as read |
| `GET` | `/api/admin/overview` | Super Admin | Cross-portal KPIs and summaries |
| `GET` | `/api/admin/cluster-users` | Super Admin | List all cluster units |
| `GET` | `/api/admin/customers` | Super Admin | List all customers |
| `GET` | `/api/admin/clusters/:clusterId/snapshot` | Super Admin | Inspect any cluster's ERP snapshot |

---

## 7. FastAPI AI Microservice (`/ai-service`)

| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/health` | AI service health check |
| `POST` | `/ai/profit-loss-analysis` | Returns P&L metrics & recommendations in `en` and `ta` |
| `POST` | `/ai/cost-per-unit-prediction` | Predicts unit cost, defect-adjusted cost & recommended price in `en` and `ta` |
| `POST` | `/ai/production-suggestions` | Ranks products and suggests batch sizes in `en` and `ta` |
