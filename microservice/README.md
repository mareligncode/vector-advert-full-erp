# Vector Control & Gateway Microservice

Standalone control plane, reverse-proxy gateway, and live ERP monitor. Controls and monitors the ERP at the `microservice/` boundary without modifying `backend/` or `frontend/` source code.

## Key Features
- **Master Kill Switch & Per-Module Toggles:** Toggle the entire ERP or individual modules (`auth`, `hr`, `inventory`, `crm`, `orders`, `billing`, `production`, `marketing`) ON/OFF. Blocked requests return HTTP `503` with `code: "SYSTEM_PAUSED"`.
- **Reverse-Proxy API Gateway (`/api/*`, `/uploads/*`):** Proxies traffic to `ERP_BACKEND_URL` when enabled and logs request volume, latency, errors (`4xx`/`5xx`), and per-module activity.
- **Active Health & Bypass Detection Probe:** Probes `ERP_BACKEND_URL/` and `ERP_BACKEND_URL/api/auth/me`. If the system is paused (`systemEnabled: false`) and a direct call to the backend no longer returns `503 SYSTEM_PAUSED`, the dashboard flags **`BYPASS_DETECTED`**.
- **Backwards-Compatible Status Endpoint (`GET /api/control/status`):** Continues serving `backend/middleware/controlGateMiddleware.js` while recording polling IP/User-Agent telemetry.

## Setup (Vercel or Standalone Node)
1. Set environment variables (see `.env.example`):
   - `CONTROL_SECRET` (strong random secret; required when `REQUIRE_CONTROL_SECRET=true`)
   - `ERP_BACKEND_URL` (upstream ERP backend origin)
   - `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (recommended on Vercel for persistent state & telemetry)
2. Point clients (`frontend/` via `VITE_API_URL`, or mobile API base URL) to `<microservice-url>/api`.
3. Keep direct public access to `backend/` restricted (or behind firewall/tunnel) so all ERP traffic passes through the gateway.
4. Run locally:
   - `npm start`
   - `npm test`
