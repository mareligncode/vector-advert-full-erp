# IT Management & Service Request System — Implementation Guide & Database Schema

> **Source Specification:** [IT Management and Service Request System Project Requirements.pdf](./IT%20Management%20and%20Service%20Request%20System%20Project%20Requirements.pdf)
>
> **Compatibility Conventions (aligned with `CREATIVE_DEPT_DB_SCHEMA.md`, `inventoryEnums.js`, and `operationsEnums.js`):**
> - All models use `camelCase` field names, `timestamps: true` (`createdAt`, `updatedAt`), unique uppercase business codes (`requestNo`, `assetTag`, `maintenanceNo`), and audit fields (`createdBy`, `updatedBy` -> `User`).
> - All status, category, and priority enums use lowercase `snake_case`.
> - Human actors: assignees/requesters linked to HR records reference `Employee`; authentication, approvals, comments, and audit actors reference `User`.
> - Attachments follow `/api/upload` (`uploadRoutes.js`) and `communicationSanitizers.js`: `{ fileName, originalName, fileUrl, fileType, fileSize, uploadedBy, uploadedAt }`.

---

## 1. Implementation Architecture Overview

### 1.1 How It Fits Into `vector-advert-full-erp`
1. **Self-Service + IT Triage + Management Governance:**
   - **All authenticated employees** (`ALL_ROLES`) can submit IT requests (Hardware, Software, Security), upload screenshots/documents, comment, track status, and verify resolution on their own tickets.
   - **IT Personnel** (`it_technician`, `it_manager`, `security_officer`) triage requests, manage IT assets, execute maintenance/checkups, and record resolutions.
   - **Management / Approvers** (`it_manager`, `ceo`, `cao`, `coo`) review requests requiring approval (e.g., new device procurement, equipment disposal, firewall/VPN/access-control changes) and monitor KPIs on the IT Management Dashboard.
   - **Confidential Security Scoping:** Requests marked `isConfidential: true` (Security incidents, Firewall, VPN, Account Security, Access Control) are hidden from general management/staff lists and visible only to the requester, assigned technician, `it_manager`, `security_officer`, `ceo`, and `superadmin`.
2. **Cross-Module Integration:**
   - **Notifications (`utils/notificationHub.js`):** Reuse `notifyUser()` / `notifyRoles()` (`in_app`, `telegram`, `email`) on submission, approval/rejection, assignment, `waiting` (needs requester info), completion, and verification.
   - **Uploads (`middleware/uploadMiddleware.js`):** Add `'it'` to `ALLOWED_UPLOAD_CATEGORIES` (and enforce authenticated download/access control for sensitive IT/Security attachments).
   - **Store & Procurement (`StaffRequest`, `PurchaseRequest`, `AssetRegister`):** Approved `new_device` or spare-parts requests can link directly to a Store `StaffRequest` or `PurchaseRequest`, and `ITAsset` can optionally sync with `AssetRegister`.
   - **Unified Calendar (`services/communicationCalendarService.js`):** Project SLA due dates and scheduled `regular_checkup` / maintenance windows into the ERP Communication Calendar.

---

## 2. Enums & Policy Constants (`backend/constants/itEnums.js`)

### 2.1 Categories & Subcategories (All 30 PRD Items)

```js
export const IT_CATEGORY_ENUM = ['hardware', 'software', 'security'];

export const IT_SUBCATEGORIES_BY_CATEGORY = {
  hardware: [
    'maintenance',
    'new_device',
    'return_device',
    'disposal',
    'assignment',
    'transfer',
    'inventory',
    'warranty',
    'network_wiring',
    'regular_checkup'
  ],
  software: [
    'bug_fixing',
    'new_system',
    'improvement',
    'os_support',
    'installation',
    'update',
    'monitoring',
    'backup',
    'integration',
    'performance'
  ],
  security: [
    'firewall',
    'cctv',
    'access_control',
    'password',
    'vpn',
    'security_incident',
    'device_security',
    'network_security',
    'account_security',
    'visitor_access'
  ]
};

export const IT_SUBCATEGORY_ENUM = Object.values(IT_SUBCATEGORIES_BY_CATEGORY).flat();
```

### 2.2 Request Status, Approval, Priority & Asset Enums

```js
export const IT_PRIORITY_ENUM = ['low', 'medium', 'high', 'critical'];

// Default SLA target hours by priority (used to compute slaDueAt)
export const IT_SLA_HOURS_BY_PRIORITY = {
  low: 72,
  medium: 24,
  high: 8,
  critical: 2
};

// Replaces the PRD's combined "Approved or Rejected" label with clean state-machine values
export const IT_REQUEST_STATUS_ENUM = [
  'submitted',
  'under_review',
  'approved',
  'rejected',
  'assigned',
  'in_progress',
  'waiting',
  'completed',
  'verified',
  'closed',
  'cancelled'
];

export const IT_APPROVAL_STATUS_ENUM = ['not_required', 'pending', 'approved', 'rejected'];

export const IT_WAITING_REASON_ENUM = [
  'waiting_on_requester',
  'waiting_on_approval',
  'waiting_on_vendor',
  'waiting_on_parts',
  'scheduled_window'
];

export const IT_ASSET_TYPE_ENUM = [
  'desktop',
  'laptop',
  'monitor',
  'printer',
  'scanner',
  'router',
  'switch',
  'firewall',
  'access_point',
  'server',
  'ups',
  'cctv_camera',
  'nvr_dvr',
  'biometric_access',
  'software_license',
  'peripheral',
  'other'
];

export const IT_ASSET_STATUS_ENUM = [
  'in_stock',
  'in_use',
  'maintenance',
  'reserved',
  'returned',
  'disposed'
];

export const IT_ASSET_CONDITION_ENUM = ['new', 'good', 'fair', 'needs_repair', 'damaged', 'obsolete'];

export const IT_MAINTENANCE_TYPE_ENUM = [
  'preventive',
  'corrective',
  'regular_checkup',
  'warranty_claim',
  'network_wiring',
  'inspection'
];
```

### 2.3 Policy Defaults by Subcategory (Approval & Confidentiality)

| Category | Requires Approval by Default (`approvalStatus: 'pending'`) | Auto-Confidential (`isConfidential: true`) |
| --- | --- | --- |
| `hardware` | `new_device`, `disposal`, `transfer`, `network_wiring` | — |
| `software` | `new_system`, `improvement`, `integration`, `installation` | — |
| `security` | `firewall`, `access_control`, `vpn`, `account_security`, `visitor_access` | `firewall`, `access_control`, `vpn`, `security_incident`, `device_security`, `network_security`, `account_security` |

> Routine break/fix subcategories (`maintenance`, `bug_fixing`, `os_support`, `password`, `update`, `performance`) default to `approvalStatus: 'not_required'` so IT personnel can move directly from `submitted` / `under_review` -> `assigned` -> `in_progress` without management bottlenecks.

---

## 3. Shared Subschemas (Embedded)

### 3.1 `ITAttachment`
- `fileName`: `String` (trim)
- `originalName`: `String` (trim)
- `fileUrl`: `String` (required, trim)
- `fileType`: `String` (trim — MIME type)
- `fileSize`: `Number` (min: `0`, bytes)
- `uploadedBy`: `ObjectId` (`ref: 'User'`, default: `null`)
- `uploadedAt`: `Date` (default: `Date.now`)

### 3.2 `ITComment`
- `_id`: `ObjectId`
- `author`: `ObjectId` (`ref: 'User'`, required)
- `body`: `String` (required, trim)
- `isInternal`: `Boolean` (default: `false` — IT/Security internal notes hidden from non-IT requester)
- `attachments`: `[ITAttachment]`
- `createdAt`: `Date` (default: `Date.now`)
- `updatedAt`: `Date`

### 3.3 `ITStatusHistoryEntry`
- `_id`: `ObjectId`
- `action`: `String` (required — e.g. `created`, `status_changed`, `approved`, `rejected`, `assigned`, `reopened`, `verified`, `closed`)
- `fromStatus`: `String` (default: `null`)
- `toStatus`: `String` (default: `null`)
- `performedBy`: `ObjectId` (`ref: 'User'`, required)
- `note`: `String` (trim)
- `timestamp`: `Date` (default: `Date.now`)

---

## 4. Core Collections

### 4.1 `ITServiceRequest` (`backend/models/ITServiceRequest.js`)
Central collection for all Hardware, Software, and Security service requests.

- `_id`: `ObjectId` (MongoDB Request ID)
- `requestNo`: `String` (required, unique, trim, uppercase, indexed — e.g. `IT-REQ-2026-0001`)
- `requestDate`: `Date` (default: `Date.now`, indexed)
- `category`: `String` (required, enum: `IT_CATEGORY_ENUM`, indexed)
- `subcategory`: `String` (required, enum: `IT_SUBCATEGORY_ENUM`, validated to belong to `category`, indexed)
- `title`: `String` (required, trim, maxlength: `200`)
- `description`: `String` (required, trim)
- `priority`: `String` (enum: `IT_PRIORITY_ENUM`, default: `'medium'`, indexed)
- `slaDueAt`: `Date` (computed on creation from `priority`, indexed)
- `isSlaBreached`: `Boolean` (default: `false`)

**Requester & Organization**
- `requestedByUserId`: `ObjectId` (`ref: 'User'`, required, indexed)
- `requestedByEmployeeId`: `ObjectId` (`ref: 'Employee'`, default: `null`, indexed)
- `department`: `String` (required, trim, indexed)
- `branch`: `String` (trim — e.g. `wesen`, `mexico`, `megenagna`)

**Confidentiality & Security Scoping**
- `isConfidential`: `Boolean` (default: `false`, indexed — auto-enabled for sensitive security subcategories)
- `securityClassification`: `String` (enum: `standard`, `restricted`, `critical_incident`; default: `'standard'`)

**Asset & Cross-Module Links**
- `assetId`: `ObjectId` (`ref: 'ITAsset'`, default: `null`, indexed — target device for maintenance/transfer/return/disposal)
- `targetEmployeeId`: `ObjectId` (`ref: 'Employee'`, default: `null` — recipient for `assignment` / `transfer`)
- `linkedStaffRequestId`: `ObjectId` (`ref: 'StaffRequest'`, default: `null`)
- `linkedPurchaseRequestId`: `ObjectId` (`ref: 'PurchaseRequest'`, default: `null`)

**Attachments & Notes**
- `attachments`: `[ITAttachment]`
- `notes`: `String` (trim)

**Workflow & Approval State**
- `status`: `String` (enum: `IT_REQUEST_STATUS_ENUM`, default: `'submitted'`, indexed)
- `waitingReason`: `String` (enum: `IT_WAITING_REASON_ENUM`, default: `null`)
- `approvalRequired`: `Boolean` (default: `false`)
- `approvalStatus`: `String` (enum: `IT_APPROVAL_STATUS_ENUM`, default: `'not_required'`, indexed)
- `approvedBy`: `ObjectId` (`ref: 'User'`, default: `null`)
- `approvedAt`: `Date` (default: `null`)
- `approvalComment`: `String` (trim)
- `rejectionReason`: `String` (trim)

**Assignment & Resolution**
- `assignedToUserId`: `ObjectId` (`ref: 'User'`, default: `null`, indexed)
- `assignedToEmployeeId`: `ObjectId` (`ref: 'Employee'`, default: `null`)
- `assignedBy`: `ObjectId` (`ref: 'User'`, default: `null`)
- `assignedAt`: `Date` (default: `null`)
- `comments`: `[ITComment]`
- `resolution`: `String` (trim)
- `rootCause`: `String` (trim)
- `completedBy`: `ObjectId` (`ref: 'User'`, default: `null`)
- `completedDate`: `Date` (default: `null`)
- `verifiedBy`: `ObjectId` (`ref: 'User'`, default: `null`)
- `verifiedDate`: `Date` (default: `null`)
- `verificationFeedback`: `String` (trim)
- `closedBy`: `ObjectId` (`ref: 'User'`, default: `null`)
- `closedDate`: `Date` (default: `null`)

**Audit Trail**
- `statusHistory`: `[ITStatusHistoryEntry]`
- `createdBy`: `ObjectId` (`ref: 'User'`, required)
- `updatedBy`: `ObjectId` (`ref: 'User'`, default: `null`)
- `timestamps`: `createdAt`, `updatedAt`

**Recommended Indexes on `ITServiceRequest`:**
- `{ status: 1, priority: 1, requestDate: -1 }`
- `{ category: 1, subcategory: 1, status: 1 }`
- `{ requestedByUserId: 1, createdAt: -1 }`
- `{ assignedToUserId: 1, status: 1 }`
- `{ approvalStatus: 1, status: 1 }`
- `{ isConfidential: 1, status: 1 }`
- `{ requestNo: 'text', title: 'text', description: 'text' }`

---

### 4.2 `ITAsset` (`backend/models/ITAsset.js`)
Tracks IT hardware, network/CCTV equipment, and software licenses from acquisition to disposal. Can link to Store's `AssetRegister` (`assetRegisterId`) to avoid duplicate accounting records.

- `_id`: `ObjectId`
- `assetTag`: `String` (required, unique, trim, uppercase, indexed — e.g. `IT-AST-0001`)
- `name`: `String` (required, trim)
- `assetType`: `String` (required, enum: `IT_ASSET_TYPE_ENUM`, indexed)
- `brand`: `String` (trim)
- `model`: `String` (trim)
- `serialNumber`: `String` (trim, sparse unique index)
- `status`: `String` (enum: `IT_ASSET_STATUS_ENUM`, default: `'in_stock'`, indexed)
- `condition`: `String` (enum: `IT_ASSET_CONDITION_ENUM`, default: `'good'`)

**Current Assignment & Location**
- `assignedToEmployeeId`: `ObjectId` (`ref: 'Employee'`, default: `null`, indexed)
- `assignedDepartment`: `String` (trim, indexed)
- `branch`: `String` (trim)
- `physicalLocation`: `String` (trim — e.g. `Design Studio Desk 4`, `Server Rack A`)
- `assignedAt`: `Date` (default: `null`)

**Technical & Network Metadata**
- `specifications`: `{}`
  - `cpu`: `String` (trim)
  - `ram`: `String` (trim)
  - `storage`: `String` (trim)
  - `operatingSystem`: `String` (trim)
  - `hostname`: `String` (trim)
  - `ipAddress`: `String` (trim)
  - `macAddress`: `String` (trim)
  - `licenseKeyMasked`: `String` (trim — never store plain sensitive secrets if restricted)
- `isSecuritySensitive`: `Boolean` (default: `false` — e.g. firewalls, NVRs, servers)

**Procurement, Warranty & ERP Links**
- `purchaseDate`: `Date`
- `purchaseCost`: `Number` (default: `0`, min: `0`)
- `supplierId`: `ObjectId` (`ref: 'Supplier'`, default: `null`)
- `assetRegisterId`: `ObjectId` (`ref: 'AssetRegister'`, default: `null`, indexed)
- `stockItemId`: `ObjectId` (`ref: 'StockItem'`, default: `null`)
- `originRequestId`: `ObjectId` (`ref: 'ITServiceRequest'`, default: `null`)
- `warranty`: `{}`
  - `provider`: `String` (trim)
  - `startDate`: `Date`
  - `endDate`: `Date` (indexed)
  - `terms`: `String` (trim)

**Lifecycle History & Disposal**
- `assignmentHistory`: `[]`
  - `action`: `String` (enum: `assigned`, `transferred`, `returned`, `disposed`)
  - `fromEmployeeId`: `ObjectId` (`ref: 'Employee'`, default: `null`)
  - `toEmployeeId`: `ObjectId` (`ref: 'Employee'`, default: `null`)
  - `fromDepartment`: `String` (trim)
  - `toDepartment`: `String` (trim)
  - `conditionAtHandover`: `String` (enum: `IT_ASSET_CONDITION_ENUM`)
  - `relatedRequestId`: `ObjectId` (`ref: 'ITServiceRequest'`, default: `null`)
  - `performedBy`: `ObjectId` (`ref: 'User'`, required)
  - `notes`: `String` (trim)
  - `actionDate`: `Date` (default: `Date.now`)
- `disposal`: `{}`
  - `isDisposed`: `Boolean` (default: `false`)
  - `disposedDate`: `Date`
  - `method`: `String` (enum: `recycled`, `scrapped`, `sold`, `donated`, `written_off`)
  - `reason`: `String` (trim)
  - `approvedBy`: `ObjectId` (`ref: 'User'`, default: `null`)
  - `requestId`: `ObjectId` (`ref: 'ITServiceRequest'`, default: `null`)
- `attachments`: `[ITAttachment]`
- `notes`: `String` (trim)
- `createdBy`: `ObjectId` (`ref: 'User'`, required)
- `updatedBy`: `ObjectId` (`ref: 'User'`, default: `null`)
- `timestamps`: `createdAt`, `updatedAt`

**Recommended Indexes on `ITAsset`:**
- `{ status: 1, assetType: 1 }`
- `{ assignedToEmployeeId: 1, status: 1 }`
- `{ assignedDepartment: 1, status: 1 }`
- `{ 'warranty.endDate': 1 }`
- `{ assetTag: 'text', name: 'text', serialNumber: 'text', 'specifications.hostname': 'text' }`

---

### 4.3 `ITAssetMaintenance` (`backend/models/ITAssetMaintenance.js`)
Records repairs, regular checkups, network wiring jobs, and warranty interventions for IT assets.

- `_id`: `ObjectId`
- `maintenanceNo`: `String` (required, unique, trim, uppercase, indexed — e.g. `IT-MNT-2026-0001`)
- `assetId`: `ObjectId` (`ref: 'ITAsset'`, required, indexed)
- `serviceRequestId`: `ObjectId` (`ref: 'ITServiceRequest'`, default: `null`, indexed)
- `maintenanceType`: `String` (required, enum: `IT_MAINTENANCE_TYPE_ENUM`)
- `summary`: `String` (required, trim)
- `workPerformed`: `String` (trim)
- `partsReplaced`: `String` (trim)
- `cost`: `Number` (default: `0`, min: `0`)
- `vendorName`: `String` (trim)
- `performedByUserId`: `ObjectId` (`ref: 'User'`, default: `null`)
- `scheduledDate`: `Date` (default: `null`)
- `completedDate`: `Date` (default: `null`)
- `nextCheckupDate`: `Date` (default: `null`, indexed)
- `status`: `String` (enum: `scheduled`, `in_progress`, `completed`, `cancelled`; default: `'scheduled'`, indexed)
- `attachments`: `[ITAttachment]`
- `createdBy`: `ObjectId` (`ref: 'User'`, required)
- `updatedBy`: `ObjectId` (`ref: 'User'`, default: `null`)
- `timestamps`: `createdAt`, `updatedAt`

---

### 4.4 `ITAuditLog` (`backend/models/ITAuditLog.js`)
Dedicated append-only log for accountability across requests, asset lifecycle events, and sensitive security actions.

- `_id`: `ObjectId`
- `entityType`: `String` (required, enum: `ITServiceRequest`, `ITAsset`, `ITAssetMaintenance`, indexed)
- `entityId`: `ObjectId` (required, indexed)
- `entityCode`: `String` (trim — e.g. `IT-REQ-2026-0001` or `IT-AST-0001`)
- `action`: `String` (required, trim, indexed — e.g. `request_created`, `request_approved`, `request_assigned`, `security_incident_logged`, `asset_transferred`, `asset_disposed`)
- `actorId`: `ObjectId` (`ref: 'User'`, required, indexed)
- `isSecuritySensitive`: `Boolean` (default: `false`, indexed)
- `previousValues`: `mongoose.Schema.Types.Mixed`
- `newValues`: `mongoose.Schema.Types.Mixed`
- `ipAddress`: `String` (trim)
- `summary`: `String` (trim)
- `createdAt`: `Date` (default: `Date.now`, indexed)

---

## 5. Request Workflow & State Transitions

```text
submitted ──► under_review ──(if approvalRequired)──► approved ──► assigned ──► in_progress ──► completed ──► verified ──► closed
   │               │                                                                ▲   │             │
   │               └──► rejected (terminal)                                         │   ▼             │ (reopen if failed)
   │                                                                                └─ waiting ◄──────┘
   └──(if !approvalRequired)──────────────────────────────────────────────────────► assigned
```

- **Cancellation:** `submitted`, `under_review`, `approved`, `assigned`, `waiting` -> `cancelled` (by requester before work completes, or by `it_manager`).
- **Verification:** `completed` -> `verified` (by original requester or `it_manager`), or `completed` -> `in_progress` if verification fails.
- **Closure:** `verified` -> `closed` (explicitly or via `verify` action if one-click close is desired).
- **Asset Auto-Sync:** When a request with `assetId` completes for `assignment`, `transfer`, `return_device`, `maintenance`, or `disposal`, the IT service controller atomically updates `ITAsset.status`, `assignedToEmployeeId`, `assignmentHistory`, or `disposal`.

---

## 6. RBAC & Existing File Updates Required

### 6.1 Roles (`backend/constants/roles.js` & `frontend/src/utils/rbac.js`)
Add dedicated IT roles:
- `ROLES.IT_MANAGER = 'itmanager'`
- `ROLES.IT_STAFF = 'itstaff'`
- `ROLES.SECURITY_OFFICER = 'securityofficer'` (or allow `itmanager` + `ceo` + `superadmin` to handle sensitive security tickets if a separate officer role isn't needed).
- Add them to `ACTIVE_ROLES`, `ROLE_REGISTRATION_PERMISSIONS` (under `CEO` and `CAO`), and define:
  - `IT_TEAM_ROLES = [ROLES.CEO, ROLES.CAO, ROLES.IT_MANAGER, ROLES.IT_STAFF, ROLES.SECURITY_OFFICER, 'superadmin']`
  - `IT_APPROVER_ROLES = [ROLES.CEO, ROLES.CAO, ROLES.COO, ROLES.IT_MANAGER, 'superadmin']`
  - `IT_SECURITY_ROLES = [ROLES.CEO, ROLES.IT_MANAGER, ROLES.SECURITY_OFFICER, 'superadmin']`
- Update `MODULE_ALLOWED_ROLES.it` from `[CEO, CAO, 'superadmin']` to `ALL_ROLES` so all employees can open `/it` for self-service request submission and tracking, while IT Queue, Asset Registry, Approvals, Security Vault, and Management Reports tabs are guarded by `IT_TEAM_ROLES` / `IT_APPROVER_ROLES` / `IT_SECURITY_ROLES`.

### 6.2 Shared Backend Extensions
1. **`backend/middleware/uploadMiddleware.js`:** Add `'it'` to `ALLOWED_UPLOAD_CATEGORIES`.
2. **`backend/models/Notification.js`:** Add `'it'` to `NOTIFICATION_CATEGORIES`.
3. **`backend/services/communicationCalendarService.js`:** Project `ITServiceRequest.slaDueAt` and `ITAssetMaintenance.nextCheckupDate` under an `'it'` or `'operations'` source.
4. **`backend/docs/validateSwagger.js` & `backend/docs/`:** Register `/api/it` in `mountedRouters` and document all endpoints.

---

## 7. Backend API Design (`backend/routes/itRoutes.js`)

Mount at `/api/it` in `backend/server.js` (all routes protected by `protect`):

| Method & Path | Access | Purpose |
| --- | --- | --- |
| `GET /api/it/dashboard` | `IT_APPROVER_ROLES` / `IT_TEAM_ROLES` | Open/closed counts, SLA breaches, category breakdown, hardware in maintenance, recurring issues |
| `GET /api/it/requests` | `ALL_ROLES` (scoped) | Non-IT users see only their own requests; IT team sees non-confidential + permitted security tickets |
| `POST /api/it/requests` | `ALL_ROLES` | Submit Hardware, Software, or Security request; generates `requestNo`, sets SLA & confidentiality |
| `GET /api/it/requests/:id` | Requester or `IT_TEAM_ROLES` (or `IT_SECURITY_ROLES` if confidential) | Full ticket detail + `comments` + `statusHistory` |
| `PATCH /api/it/requests/:id/approval` | `IT_APPROVER_ROLES` (or `IT_SECURITY_ROLES` for security) | Approve or reject request |
| `PATCH /api/it/requests/:id/assign` | `IT_MANAGER` / `IT_APPROVER_ROLES` | Assign request to IT personnel |
| `PATCH /api/it/requests/:id/status` | Assigned tech / `IT_TEAM_ROLES` | Transition (`under_review`, `in_progress`, `waiting`, `completed`, `closed`) |
| `PATCH /api/it/requests/:id/verify` | Requester or `IT_MANAGER` | Verify completed work (`verified`) or reopen (`in_progress`) |
| `POST /api/it/requests/:id/comments` | Requester or `IT_TEAM_ROLES` | Add public or internal (`isInternal`) comment + attachments |
| `GET /api/it/assets` | `ALL_ROLES` (scoped to assigned) / `IT_TEAM_ROLES` (all) | List IT equipment (`status`, `assetType`, `assignedDepartment`, warranty expiring) |
| `POST /api/it/assets` | `IT_TEAM_ROLES` | Register new IT hardware/license |
| `PUT /api/it/assets/:id` | `IT_TEAM_ROLES` | Update asset details/specs |
| `POST /api/it/assets/:id/transfer` | `IT_TEAM_ROLES` | Assign, transfer, or return equipment (appends `assignmentHistory`) |
| `POST /api/it/assets/:id/dispose` | `IT_APPROVER_ROLES` | Mark damaged/obsolete asset disposed with approver & reason |
| `GET /api/it/maintenance` & `POST /api/it/maintenance` | `IT_TEAM_ROLES` | Log & track repairs, regular checkups, and warranty work |
| `GET /api/it/audit-logs` | `IT_MANAGER` / `IT_SECURITY_ROLES` / `CEO` | View audit trail (with security logs restricted to `IT_SECURITY_ROLES`) |

---

## 8. Frontend Module Structure (`frontend/src/pages/it/`)

Update `Sidebar.jsx` (`key: 'it'`, `status: 'active'`) and `App.jsx` (`/it/*` nested routes):
1. **`ITLayout.jsx`:** Sub-navigation tabs (`My Requests`, `IT Service Queue`, `Approvals`, `IT Assets`, `Maintenance & Checkups`, `IT Dashboard & Reports`, `Audit Logs`) filtered by role.
2. **`ITMyRequestsPage.jsx`:** Simple employee portal to submit requests (cascading Category -> Subcategory selector, Priority, Asset picker for own devices, file upload) and verify/comment on own tickets.
3. **`ITServiceQueuePage.jsx`:** Triage table/board for IT staff (filters by Category, Subcategory, Status, Priority, SLA breach, Confidential badge; assign, transition status, add internal/public comments, link Store/Purchase request).
4. **`ITRequestDetailModal.jsx` / Page:** Full timeline (`statusHistory`), attachments, approval banner, resolution form, and verification button.
5. **`ITAssetsPage.jsx` & `ITAssetDetailModal.jsx`:** Equipment register, assignment/transfer/return/disposal dialogs, warranty expiry alerts, and linked maintenance history.
6. **`ITMaintenancePage.jsx`:** Scheduled regular checkups, repairs, and network wiring logs.
7. **`ITDashboardPage.jsx`:** Management KPIs (open/completed counts, hardware under maintenance, outstanding software/security counts, MTTR, SLA compliance, recurring asset/category breakdown).
8. **`ITAuditLogPage.jsx`:** Searchable compliance/audit history for management and security leads.
