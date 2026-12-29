# Vector Advert Full ERP — IT Department Module End-to-End Implementation Plan

**Module:** `11 • IT` (`/it` & `/api/it`)  
**Sidebar Reference:** `frontend/src/components/Sidebar.jsx` (`id: '11', key: 'it'`)  
**Schema Reference:** [IT_DEPARTMENT_DB_SCHEMA.md](./IT_DEPARTMENT_DB_SCHEMA.md)  
**Requirements Source:** [IT Management and Service Request System Project Requirements.pdf](./IT%20Management%20and%20Service%20Request%20System%20Project%20Requirements.pdf)  
**Target Stack:** Node.js (ES Modules, Express 5, Mongoose 9, Multer) + React 19 (Vite 8, React Router v7, Tailwind CSS v4, Axios, `react-i18next`)

---

## 1. Executive Summary & Architecture

Currently, module `11 • IT` in `frontend/src/components/Sidebar.jsx` (lines 133–142) is marked `status: 'development'`, routed to `ModulePlaceholder.jsx` in `frontend/src/App.jsx`, and restricted in `frontend/src/utils/rbac.js` (`MODULE_ALLOWED_ROLES.it`) to `[CEO, CAO, 'superadmin']`.

This plan delivers the complete end-to-end **IT Management & Service Request System** across backend and frontend:
1. **Employee Self-Service (`/it` / `/it/my-requests`)** — All staff (`ALL_ROLES`) can submit Hardware, Software, and Security requests, upload attachments, follow progress, comment, and verify completed work.
2. **IT Service Queue & Approvals (`/it/queue`, `/it/approvals`)** — IT personnel triage, assign, update (`under_review`, `in_progress`, `waiting`, `completed`, `closed`), record resolutions, and link Store/Procurement requests (`StaffRequest` / `PurchaseRequest`); management/leads approve gated requests (`New Device`, `Disposal`, `Firewall`, `Access Control`, `VPN`, etc.).
3. **Confidential Security Isolation** — Sensitive Security requests (`isConfidential: true`) are restricted at both API query level and UI level to the requester, assigned technician, `itmanager`, `securityofficer`, `ceo`, and `superadmin`.
4. **IT Asset & Maintenance Lifecycle (`/it/assets`, `/it/maintenance`)** — Full inventory of IT hardware, network/CCTV gear, and licenses with assignment, transfer, return, disposal, warranty tracking, and regular checkups (optionally synced with Store `AssetRegister`).
5. **Management Dashboard, Reports & Audit Logs (`/it/dashboard`, `/it/audit-logs`)** — Open/completed metrics, hardware under maintenance, outstanding software & security counts, SLA breaches, MTTR, recurring problem hotspots, and an immutable audit trail.

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│                         React 19 Frontend (/it)                             │
│  ProtectedRoute (ALL_ROLES) -> ITLayout (role-filtered tabs)                │
│  ├── /it                     (My Requests - all employees)                  │
│  ├── /it/queue               (Service Queue - IT_TEAM_ROLES)                │
│  ├── /it/approvals           (Approval Inbox - IT_APPROVER_ROLES)           │
│  ├── /it/assets              (Asset Register & Transfers - IT_TEAM_ROLES)   │
│  ├── /it/maintenance         (Repairs & Regular Checkups - IT_TEAM_ROLES)   │
│  ├── /it/dashboard           (Management KPIs & Reports - IT_APPROVER_ROLES)│
│  └── /it/audit-logs          (Activity & Security Audit - IT_ADMIN_ROLES)   │
└───────────────────────────────┬─────────────────────────────────────────────┘
                                │ JWT Bearer REST (/api/it/* & /api/upload/*)
                                ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                        Express 5 Backend (/api/it)                          │
│  ├── middleware/authMiddleware.js (protect + role/confidentiality guards)   │
│  ├── services/itService.js (SLA calc, policy rules, state machine, sync)    │
│  ├── controllers/itRequestController.js | itAssetController.js |            │
│  │               itDashboardController.js                                   │
│  ├── utils/notificationHub.js (In-App + Telegram Mini App + Email alerts)   │
│  └── services/communicationCalendarService.js (SLA & checkup projections)   │
└───────────────────────────────┬─────────────────────────────────────────────┘
                                │
                                ▼
                   MongoDB (Mongoose 9)
                   - ITServiceRequest
                   - ITAsset
                   - ITAssetMaintenance
                   - ITAuditLog
```

---

## 2. Phased Implementation & Testing Plan

---

### Phase 1: Foundation — Constants, RBAC, Shared Hooks & Database Models

**Goal:** Establish all IT enums, role permissions, upload/notification categories, and Mongoose schemas with strict validation and indexes before building endpoints or UI.

#### What to Do
1. **Create `backend/constants/itEnums.js`:**
   - Define `IT_CATEGORY_ENUM`, `IT_SUBCATEGORIES_BY_CATEGORY` (all 30 PRD subcategories), `IT_SUBCATEGORY_ENUM`, `IT_PRIORITY_ENUM`, `IT_SLA_HOURS_BY_PRIORITY`, `IT_REQUEST_STATUS_ENUM`, `IT_APPROVAL_STATUS_ENUM`, `IT_WAITING_REASON_ENUM`, `IT_ASSET_TYPE_ENUM`, `IT_ASSET_STATUS_ENUM`, `IT_ASSET_CONDITION_ENUM`, `IT_MAINTENANCE_TYPE_ENUM`.
   - Define policy maps: `IT_APPROVAL_REQUIRED_SUBCATEGORIES` and `IT_CONFIDENTIAL_SUBCATEGORIES`, plus `IT_ALLOWED_TRANSITIONS` state-machine map.
2. **Update RBAC Definitions:**
   - **`backend/constants/roles.js`:**
     - Add `IT_MANAGER: 'itmanager'`, `IT_STAFF: 'itstaff'`, `SECURITY_OFFICER: 'securityofficer'` to `ROLES`, `ACTIVE_ROLES`, and `ALL_ROLES`.
     - Allow `CEO` and `CAO` in `ROLE_REGISTRATION_PERMISSIONS` to register IT roles.
     - Export `IT_TEAM_ROLES`, `IT_APPROVER_ROLES`, and `IT_SECURITY_ROLES`.
   - **`frontend/src/utils/rbac.js`:**
     - Mirror the new IT role constants and `IT_TEAM_ROLES`, `IT_APPROVER_ROLES`, `IT_SECURITY_ROLES`.
     - Update `MODULE_ALLOWED_ROLES.it` from `[ROLES.CEO, ROLES.CAO, 'superadmin']` to `ALL_ROLES` so every employee can access `/it` self-service.
3. **Update Shared Infrastructure:**
   - **`backend/middleware/uploadMiddleware.js`:** Add `'it'` to `ALLOWED_UPLOAD_CATEGORIES`.
   - **`backend/models/Notification.js`:** Add `'it'` to `NOTIFICATION_CATEGORIES`.
4. **Create the 4 Mongoose Models (`backend/models/`):**
   - `ITServiceRequest.js` (including `ITAttachment`, `ITComment`, `ITStatusHistoryEntry` subschemas, category-to-subcategory cross-validation, and all compound + text indexes).
   - `ITAsset.js` (including `assignmentHistory[]`, `disposal`, `warranty`, `specifications`, sparse unique `serialNumber`, optional `assetRegisterId` / `stockItemId` refs).
   - `ITAssetMaintenance.js` (maintenance, regular checkups, warranty claims, network wiring records).
   - `ITAuditLog.js` (append-only audit log with `isSecuritySensitive` flag).

#### What to Test (Phase 1)
Create and run `backend/tests/itPhase1Unit.test.js` (no live HTTP server required):
- Validate `ITServiceRequest` schema accepts all 30 valid `(category, subcategory)` pairs and rejects mismatched pairs (e.g., `category: 'hardware'`, `subcategory: 'firewall'`).
- Validate `ITServiceRequest` rejects invalid statuses, priorities, or missing `title`/`description`/`department`.
- Validate `ITAsset` enforces unique `assetTag`, valid `status`/`condition`/`assetType` enums, and `assignmentHistory` subdocument structure.
- Validate `ITAssetMaintenance` and `ITAuditLog` instantiation and required fields.
- Verify `sanitizeUploadCategory('it')` returns `'it'` and `Notification` accepts `category: 'it'`.
- Verify `getAllowedRegistrationRoles([ROLES.CEO])` and `[ROLES.CAO]` include `itmanager`, `itstaff`, `securityofficer`.

---

### Phase 2: Backend Services, Controllers, Routes, Notifications & OpenAPI

**Goal:** Implement full server-side business logic, authorization/confidentiality enforcement, asset lifecycle sync, notifications, calendar projections, and Swagger documentation.

#### What to Do
1. **Create `backend/services/itService.js`:**
   - Sequential business code generators: `generateRequestNo()` (`IT-REQ-YYYY-0001`), `generateAssetTag()` (`IT-AST-0001`), `generateMaintenanceNo()` (`IT-MNT-YYYY-0001`).
   - `resolveRequestDefaults(category, subcategory, priority)`: sets `approvalRequired`, initial `approvalStatus` (`'pending'` vs `'not_required'`), `isConfidential`, `securityClassification`, and `slaDueAt`.
   - `assertValidStatusTransition(request, nextStatus, user)`: enforces state machine rules (e.g., cannot jump from `submitted` to `in_progress` if `approvalStatus === 'pending'`; requires `waitingReason` when moving to `waiting`; requires `resolution` when moving to `completed`; restricts `verified` to requester or `IT_MANAGER`).
   - `buildRequestVisibilityFilter(user)`:
     - Regular employee: `{ requestedByUserId: user._id }`.
     - Non-security IT staff (`itstaff`) or general managers (`cao`/`coo`): non-confidential tickets OR tickets they requested/are assigned to.
     - `IT_SECURITY_ROLES` (`ceo`, `superadmin`, `itmanager`, `securityofficer`): all tickets including confidential Security tickets.
   - `syncAssetFromCompletedRequest(request, actorUserId)`: atomically updates `ITAsset` when `assignment`, `transfer`, `return_device`, `maintenance`, or `disposal` requests complete.
   - `recordITAuditLog({ entityType, entityId, entityCode, action, actorId, isSecuritySensitive, previousValues, newValues, req, summary })`.
2. **Create Controllers (`backend/controllers/`):**
   - **`itRequestController.js`:** `createITRequest`, `getITRequests` (paginated + filtered by category, subcategory, status, priority, search, `mine=true`, `slaBreached=true`), `getITRequestById` (filters out `isInternal` comments for non-IT requesters), `reviewITRequestApproval`, `assignITRequest`, `updateITRequestStatus`, `verifyITRequest`, `addITRequestComment`, `linkProcurementOrStoreRequest`.
   - **`itAssetController.js`:** `getITAssets` (scoped to `assignedToEmployeeId` for non-IT users), `getITAssetById`, `createITAsset`, `updateITAsset`, `transferOrReturnITAsset`, `disposeITAsset`, `getITMaintenanceLogs`, `createITMaintenanceLog`, `updateITMaintenanceLog`.
   - **`itDashboardController.js`:** `getITDashboard` (open/in-progress/waiting/completed/closed counts, SLA breaches, category & subcategory breakdown, hardware in maintenance/expiring warranty, outstanding software & security requests, MTTR), `getITAuditLogs` (security logs filtered to `IT_SECURITY_ROLES`).
3. **Create & Mount Routes:**
   - **`backend/routes/itRoutes.js`:** Mount all endpoints under `protect` with `authorizeRoles(...)` middleware per route.
   - **`backend/server.js`:** Mount `app.use('/api/it', itRoutes);`.
4. **Integrate Notifications & Calendar:**
   - Dispatch `notifyUser` / `notifyRoles` (`category: 'it'`, `targetPath: '/it/...'`) on request submission, approval/rejection, assignment, `waiting_on_requester`, completion, and verification.
   - Update `backend/services/communicationCalendarService.js` to project `ITServiceRequest.slaDueAt` and `ITAssetMaintenance.nextCheckupDate` for IT/assigned users (redacting confidential security titles for non-security users).
5. **OpenAPI Documentation:**
   - Create `backend/docs/paths/itPaths.js`, register in `backend/docs/swagger.js`, and add `['/api/it', itRoutes]` to `backend/docs/validateSwagger.js`.

#### What to Test (Phase 2)
1. **Unit Tests (`backend/tests/itPhase2Unit.test.js`):**
   - Policy defaults: verify `new_device` & `firewall` set `approvalRequired: true`; `security_incident` & `vpn` set `isConfidential: true`; `bug_fixing` & `password` skip approval.
   - State machine validation: valid vs. invalid transitions, `waitingReason` requirement, `resolution` requirement on `completed`, reopen from `completed` -> `in_progress` on failed verification.
   - Regex escaping & query visibility filter builder for `employee`, `itstaff`, `cao`, and `securityofficer`.
2. **End-to-End API Integration Tests (`backend/tests/itApi.test.js` against `vector_advert_full_erp_test`):**
   - **Self-Service & Isolation:** Employee A submits a Hardware request; Employee B cannot read or verify Employee A's request (`403`/`404`).
   - **Confidential Security Scoping:** Employee submits a `security_incident` ticket; `itstaff` without security clearance and `cao` cannot read it via list or `GET /:id`, while `securityofficer`, `itmanager`, and `ceo` can.
   - **Approval Gate:** Employee submits `new_device`; IT staff cannot move it to `in_progress` until `itmanager` or `cao` approves; rejected ticket cannot move to `assigned`.
   - **Full Ticket Lifecycle + Notification + Audit:** `submitted` -> `approved` -> `assigned` -> `in_progress` -> `waiting` -> `completed` -> `verified` -> `closed`; verify `Notification` records created, `isInternal` comments hidden from Employee, and `ITAuditLog` entries recorded.
   - **Asset Lifecycle Sync:** Register `ITAsset`, assign to Employee, transfer to another Employee, log `ITAssetMaintenance`, and dispose; verify `assignmentHistory` and `status` transitions.
   - **Dashboard Aggregations:** Verify `GET /api/it/dashboard` counts match test fixtures.
3. **Swagger Parity Check:**
   - Run `npm run swagger:validate` in `backend/` and verify zero missing/incomplete `/api/it` operations.

---

### Phase 3: Frontend Shell, Service Layer, Sidebar Activation & Employee Self-Service

**Goal:** Activate `11 • IT` in the ERP navigation, configure `/it` routes and RBAC guards, and deliver the employee self-service request submission and tracking experience.

#### What to Do
1. **API Service (`frontend/src/services/itService.js`):**
   - Axios wrappers using `api.js` for all `/api/it/*` endpoints plus attachment upload (`POST /api/upload/single?category=it`).
2. **Navigation & Layout (`frontend/src/pages/it/`):**
   - **`itNav.js`:** Separate module exporting `IT_NAV_ITEMS` (prevents `react-refresh/only-export-components` lint errors), each item with `key`, `to`, `end`, `label`, `icon`, and optional `allowedRoles`:
     - `my-requests` (`/it`, `end: true`, **My Requests**, `ALL_ROLES`)
     - `queue` (`/it/queue`, **Service Queue**, `IT_TEAM_ROLES`)
     - `approvals` (`/it/approvals`, **Approvals**, `IT_APPROVER_ROLES`)
     - `assets` (`/it/assets`, **IT Assets**, `IT_TEAM_ROLES`)
     - `maintenance` (`/it/maintenance`, **Maintenance**, `IT_TEAM_ROLES`)
     - `dashboard` (`/it/dashboard`, **Dashboard & Reports**, `IT_APPROVER_ROLES`)
     - `audit` (`/it/audit-logs`, **Audit Logs**, `IT_SECURITY_ROLES` / `IT_APPROVER_ROLES`)
   - **`ITLayout.jsx`:** Horizontal scrollable pill nav modeled on `CommunicationLayout.jsx`, filtering tabs with `hasAnyRole(user, item.allowedRoles)`.
3. **Activate Sidebar & App Routing:**
   - **`frontend/src/components/Sidebar.jsx` (lines 133–142):** Change `status: 'development'` to `status: 'active'` and update `func` to `'IT requests, assets & security'`.
   - **`frontend/src/App.jsx`:**
     - Lazy-load or import IT pages and add nested `<Route path="/it" element={<ProtectedRoute allowedRoles={MODULE_ALLOWED_ROLES.it}><ITLayout /></ProtectedRoute>}>` with child routes and per-tab `<ProtectedRoute allowedRoles={...}>` wrappers.
     - Exclude `m.path !== '/it'` from the `ERP_MODULES.filter(...)` `ModulePlaceholder` loop.
4. **Employee Self-Service Views & Shared Modals:**
   - **`ITMyRequestsPage.jsx`:** Filter by Category (`Hardware`, `Software`, `Security`), Status, and search; list requester's tickets + assigned IT devices summary; open create/detail modals.
   - **`ITRequestFormModal.jsx`:** Built on `NativeDialog` (`<dialog>`), cascading Category -> Subcategory picker (all 30 PRD subcategories), dynamic hint showing whether approval/confidentiality applies, asset selector (user's assigned IT assets), priority selector, and multi-file attachment uploader (`category=it`).
   - **`ITRequestDetailModal.jsx`:** Shows ticket metadata, approval status badge, SLA due countdown, attachments, public comments composer, timeline (`statusHistory`), and **Verify & Close** / **Reopen** buttons when `status === 'completed'`.
5. **i18n & Telegram Testing Wiring:**
   - Add `it.*` translation keys (including `sidebar.items.it`) to `frontend/src/i18n/en.json` and `frontend/src/i18n/am.json`.
   - Register IT submodules in `frontend/src/components/NotificationTestModal.jsx` for Telegram Mini App (`?startapp=it__...`) verification.

#### What to Test (Phase 3)
- **Lint & Build:** Run `npx eslint src/pages/it src/services/itService.js src/components/Sidebar.jsx src/App.jsx src/utils/rbac.js` and `npm run build` inside `frontend/` (zero errors in new/touched files).
- **RBAC UI Verification:**
  - Log in as `employee`: Sidebar shows `11 • IT` (`ACTIVE`); `/it` shows only `My Requests` tab; visiting `/it/queue` or `/it/assets` directly renders the `403 Access Denied` screen from `ProtectedRoute`.
  - Submit a request with an attachment as `employee`, reload, verify persistence, and confirm `it.*` labels switch cleanly between English and Amharic.

---

### Phase 4: Frontend IT Operations — Service Queue, Approvals & Security Handling

**Goal:** Enable IT personnel and managers to triage, approve, assign, resolve, and collaborate on tickets—with strict handling for confidential Security requests and Store/Procurement links.

#### What to Do
1. **`ITServiceQueuePage.jsx` (`/it/queue`):**
   - Filter bar: Category, Subcategory, Status (`submitted`, `under_review`, `approved`, `assigned`, `in_progress`, `waiting`, `completed`, `verified`, `closed`), Priority, `Assigned to Me`, `SLA Breached`, and text search (`requestNo`, title, requester).
   - Quick-action controls (via `ITRequestDetailModal` or inline drawer):
     - **Assign Technician** (`IT_MANAGER` / `IT_APPROVER_ROLES`).
     - **Change Status** (`under_review`, `in_progress`, `waiting` + `waitingReason`, `completed` + `resolution` & `rootCause`, `closed`).
     - **Internal IT Notes** toggle (`isInternal: true`) visually badged so IT staff don't accidentally expose internal notes to requesters.
     - **Confidential Security Badge** (`Restricted`) shown only to authorized security viewers.
     - **Create / Link Store or Purchase Request** button on approved `new_device` / parts requests.
2. **`ITApprovalsPage.jsx` (`/it/approvals`):**
   - Dedicated queue of requests with `approvalStatus === 'pending'`, showing requester, department, category/subcategory justification, and one-click **Approve** / **Reject (with reason)** actions.

#### What to Test (Phase 4)
- **End-to-End Ticket Workflow (UI + Backend):**
  - Employee submits a `hardware / new_device` request -> Manager sees it in `/it/approvals` and approves -> IT Manager assigns to `itstaff` in `/it/queue` -> `itstaff` moves `assigned` -> `in_progress` -> `waiting` (`waiting_on_parts`) -> `completed` (with resolution) -> Employee receives notification and clicks **Verify & Close** in `/it`.
- **Security Isolation Check:**
  - Employee submits `security / security_incident`; verify `cao` / non-security users do not see it in `/it/queue` or `/it/approvals`, while `securityofficer` / `itmanager` / `ceo` can triage and resolve it.
- **Internal Comment Privacy:**
  - `itstaff` posts an `isInternal: true` comment; verify it is visible in `/it/queue` but absent from the employee's `ITRequestDetailModal` response.

---

### Phase 5: Frontend IT Assets, Maintenance & Regular Checkups

**Goal:** Deliver full lifecycle management for company IT equipment, assignments, transfers, returns, disposals, warranties, and preventive maintenance.

#### What to Do
1. **`ITAssetsPage.jsx` (`/it/assets`):**
   - Searchable inventory table with filters by `assetType`, `status` (`in_stock`, `in_use`, `maintenance`, `returned`, `disposed`), `assignedDepartment`, and warranty-expiring-soon toggle.
   - Summary strip: Total Assets, In Use, In Stock, Under Maintenance, Expiring Warranties (< 30 days).
2. **`ITAssetFormModal.jsx` & `ITAssetDetailModal.jsx`:**
   - Register/edit asset (tag, serial number, specs: CPU/RAM/storage/OS/hostname/IP/MAC, supplier, purchase cost, warranty dates, optional link to Store `AssetRegister`).
   - Lifecycle action modals:
     - **Assign / Transfer** (pick Employee + Department + condition + optional linked `ITServiceRequest`).
     - **Return to IT Stock** (condition check + notes).
     - **Dispose Equipment** (restricted to `IT_APPROVER_ROLES`; records disposal method, reason, and approver).
   - Tabs inside Detail Modal: *Specifications & Warranty*, *Assignment History*, *Maintenance History*, and *Linked Service Requests*.
3. **`ITMaintenancePage.jsx` (`/it/maintenance`):**
   - Schedule and log `preventive`, `corrective`, `regular_checkup`, `warranty_claim`, `network_wiring`, and `inspection` records linked to `ITAsset` and optional `ITServiceRequest`.
   - Highlight upcoming/overdue `nextCheckupDate` items (also visible on the Communication Unified Calendar).

#### What to Test (Phase 5)
- Register a laptop (`in_stock`), assign it to an employee (`in_use`), transfer it to another employee, log a `regular_checkup` maintenance record with a `nextCheckupDate`, verify the date projects onto `/communication/calendar`, and test disposal as `itmanager` (while verifying `itstaff` cannot dispose).
- Verify all ESLint rules pass cleanly on all Phase 5 files (`no-undef`, `rules-of-hooks`, `set-state-in-effect`).

---

### Phase 6: Management Dashboard, Reports, Audit Logs & Final Sign-Off

**Goal:** Deliver management reporting, audit log visibility, and run full cross-module regression and production readiness checks.

#### What to Do
1. **`ITDashboardPage.jsx` (`/it/dashboard`):**
   - KPI cards: Open Requests, Completed Requests, Hardware Assigned vs. Under Maintenance, Outstanding Software Requests, Outstanding Security Requests, SLA Breaches, and Average Resolution Time (MTTR).
   - Visual breakdowns (reusing existing `DashboardCharts.jsx` components after verifying clean props):
     - Requests by Category (`Hardware`, `Software`, `Security`) and Top Subcategories.
     - Request Volume by Department & Recurring Problem Assets.
     - Pending Approvals & Aged `Waiting` Tickets table with drill-down links to `/it/queue`.
   - Date-range & category filters + CSV export for management reporting.
2. **`ITAuditLogPage.jsx` (`/it/audit-logs`):**
   - Chronological, filterable audit table (`entityType`, `action`, `actor`, date range, `entityCode`), automatically hiding `isSecuritySensitive` records from non-`IT_SECURITY_ROLES`.
3. **Final Polish & Code-Splitting Check:**
   - Ensure all `/it/*` pages use `React.lazy()` / `Suspense` in `App.jsx` if bundle size is optimized, or verify clean chunking in `vite build`.

#### What to Test (Phase 6 — Full Acceptance Gate)
1. **Backend Automated Suite:**
   - `node tests/itPhase1Unit.test.js`
   - `node tests/itPhase2Unit.test.js`
   - `node tests/itApi.test.js`
   - `npm run swagger:validate` (must exit `0` for all `/api/it` endpoints)
2. **Frontend Checks:**
   - `npx eslint src/pages/it src/services/itService.js src/utils/rbac.js src/components/Sidebar.jsx src/App.jsx` (0 errors)
   - `npm run build` (must succeed cleanly)
3. **End-to-End Acceptance Walkthrough (PRD Checklist):**
   - Verify all 30 Hardware/Software/Security subcategories can be submitted, filtered, and reported.
   - Verify notifications trigger across In-App + Telegram (`?startapp=it__...` opens directly to the target IT route).
   - Verify `ITAsset` records reflect current assignee, department, maintenance history, return, and disposal.
   - Verify Dashboard & Reports accurately reflect live ticket and asset states, and Audit Logs capture every critical transition.
