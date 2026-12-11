# Kottravai ERP — Frontend Client (`/client`)

React + Vite single-page application for **Kottravai ERP**, connecting via REST (`/api`) and Socket.io (`/socket.io`) to `/server`.

## Running Locally

```bash
cd client
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` and `/socket.io` to `http://localhost:5000` (configure `VITE_API_URL` / `VITE_SOCKET_URL` if deploying separately).

## Production Build

```bash
npm run build
```

## Features
- **Bilingual Tamil (`ta`) & English (`en`)** via `react-i18next` with `Noto Sans Tamil` + `Inter`, persisted in `localStorage` and forwarded as `Accept-Language`.
- **Animated Landing Page** with custom SVG pottery wheel & loom motion, 3D-tilt portal cards, How It Works, and 4 cluster previews.
- **Company Portal**: product management, incoming raw material requests with editable allowed quantities, customer order fulfillment, charts & history.
- **User Portal (4 Clusters)**: config-driven (`src/config/clusters.js`) themes & categories for Pottery, Weaving, Foods, and Woodworks — Stock (with load-only & batch/expiry rules), College-ERP day-locked Attendance, Wages/Income/P&L, AI Decision Insights, PDF/CSV Reports, Workflow Planning, and Quality Monitoring.
- **Customer Portal**: step-by-step company & product selection, live price estimate, skipped-payment placeholder slot, order placement with confetti, and live order tracking timeline.
