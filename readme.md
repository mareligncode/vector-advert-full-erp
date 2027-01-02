# Vector Advert Full ERP — Intern Onboarding & Mobile Implementation Guide


This project contains an existing **Node.js + Express + MongoDB backend** (`backend/`), an existing **React + Vite web frontend** (`frontend/`), and a newly initialized **React Native + Expo mobile application** (`vectorerpmobile/`).

Before writing a single line of mobile code, please read this guide carefully and follow the workflow **in exact order**.
rr
---

## Golden Rules (Non-Negotiable)

> **1. NEVER touch `backend/` — Use ONLY the existing backend.**
> Do **not** edit, delete, rename, or add files inside `backend/` (controllers, routes, middlewares, services, models, config, etc.). The backend API is already built and serves as the single source of truth for both the web app and the mobile app.
>
> **2. Keep `frontend/` intact.**
> Use `frontend/` as your reference for completed features, API integration patterns, RBAC rules, and business flows. Do **not** modify or break the existing web frontend while building the mobile app.
>
> **3. Build the HR Module FIRST.**
> All initial mobile development inside `vectorerpmobile/` must focus **strictly on Authentication + the HR Module**. You must complete and verify the **entire HR section** before moving on to any next module (Store, Purchaser, Front Desk, Design, Machine, Finishing, Marketing, etc.).
>
> **4. Be Extra Careful with AI Agents & AI IDEs (Cursor, Claude, Antigravity, etc.).**
> AI coding assistants frequently try to "help" by editing backend endpoints or refactoring existing frontend files. **Always restrict AI tools to `vectorerpmobile/` only** and review `git status` / `git diff` so `backend/` and `frontend/` remain completely untouched.

---

## Repository Structure

```text
vector-advert-full-erp/
├── backend/                                        # Existing Express + MongoDB REST API (DO NOT MODIFY)
│   ├── config/                                     # Database connection (db.js)
│   ├── constants/                                  # Roles (roles.js), inventoryEnums.js, operationsEnums.js
│   ├── controllers/                                # Business logic for Auth, HR, Store, CRM, Operations, etc.
│   ├── docs/                                       # OpenAPI / Swagger configuration & endpoint specs
│   ├── middleware/                                 # JWT auth, control gate, upload & validation middlewares
│   ├── models/                                     # Mongoose schemas
│   ├── routes/                                     # Express route definitions mounted in server.js
│   ├── scripts/                                    # Seed & utility scripts (e.g., seedCeo.js)
│   ├── services/                                   # Domain service layers
│   ├── tests/                                      # Backend API & unit tests
│   ├── uploads/                                    # Uploaded files served statically at /uploads
│   ├── utils/                                      # Shared helpers (payrollCalculator, geoUtils, approvalUtils, etc.)
│   └── server.js                                   # Express entry point & all /api/* route mounts
│
├── frontend/                                       # Existing React 19 + Vite Web App (REFERENCE ONLY)
│   └── src/
│       ├── context/                                # AuthContext, SidebarContext, ThemeContext
│       ├── i18n/                                   # Localization resources (en / am)
│       ├── pages/                                  # Completed module screens (auth, hr, store, purchaser, etc.)
│       ├── services/                               # Axios API clients (api.js, authService.js, hrService.js, etc.)
│       ├── utils/                                  # RBAC helpers (rbac.js) and shared utilities
│       ├── App.jsx                                 # Master router & role-protected routes
│       └── components/Sidebar.jsx                  # ERP module navigation structure
│
├── vectorerpmobile/                                # Initialized Expo + React Native Mobile App (YOUR WORKSPACE)
│   ├── src/
│   │   ├── app/                                    # Expo Router screens & layouts (_layout.tsx, index.tsx, ...)
│   │   ├── components/                             # Shared UI components
│   │   ├── constants/                              # Theme & app constants
│   │   └── hooks/                                  # Custom React Native hooks
│   ├── AGENTS.md                                   # Important Expo SDK 58 rules & commands
│   ├── app.json                                    # Expo configuration
│   ├── package.json                                # Expo SDK 58, React Native 0.88, React 19, TypeScript
│   └── tsconfig.json
│
├── microservice/                                   # Master control gate microservice
├── HR_MODULE_FRONTEND_IMPLEMENTATION_PLAN.md       # Detailed HR architecture & module blueprint
├── databaseschema.md                               # Database schema reference
├── CRM_AND_PRODUCTION_BACKEND_IMPLEMENTATION_PLAN.md
└── marketing schema.md
```

---

## Step-by-Step Onboarding & Execution Plan

After cloning this repository, follow these **3 steps in order**:

### Step 1: Inspect the Existing Backend (`backend/`)

Before writing any mobile code, explore the existing backend thoroughly so you understand every endpoint, payload shape, role check, and service rule:

1. **Entry Point & Mounted APIs**:
   - Read `backend/server.js` to see all mounted `/api/*` prefixes, static `/uploads`, Swagger docs (`/api-docs` and `/api-docs.json`), and global middlewares.
2. **Controllers (`backend/controllers/`)**:
   - Inspect Auth & HR controllers first:
     - `authController.js`
     - `employeeController.js`, `attendanceController.js`, `overtimeController.js`, `fieldVisitController.js`, `leaveController.js`
     - `jobPostingController.js`, `jobApplicationController.js`, `interviewController.js`, `internshipController.js`
     - `clearanceController.js`, `professionalUpgradeController.js`, `trainingController.js`, `planController.js`, `payrollController.js`, `evidenceController.js`
   - Also review the remaining module controllers (`inventoryController.js`, `grvController.js`, `storeRequestController.js`, `procurementController.js`, `crmController.js`, `orderDesignController.js`, `billingCreditController.js`, `productionController.js`, `marketing*`, etc.) so you understand the full ERP picture.
3. **Routes (`backend/routes/`)**:
   - Check the exact HTTP methods, URL paths, query parameters, path parameters, and middleware chains.
   - Core Auth & HR routes mounted in `backend/server.js`:
     - `/api/auth` (`authRoutes.js`)
     - `/api/employees` (`employeeRoutes.js`)
     - `/api/attendance` (`attendanceRoutes.js`)
     - `/api/overtime` (`overtimeRoutes.js`)
     - `/api/field-visits` (`fieldVisitRoutes.js`)
     - `/api/leave` (`leaveRoutes.js`)
     - `/api/recruitment` (`recruitmentRoutes.js`)
     - `/api/internships` (`internshipRoutes.js`)
     - `/api/upload` (`uploadRoutes.js`) & `/api/evidence` (`evidenceRoutes.js`)
     - `/api/clearances` (`clearanceRoutes.js`)
     - `/api/professional-upgrades` (`professionalUpgradeRoutes.js`)
     - `/api/trainings` (`trainingRoutes.js`)
     - `/api/plans` (`planRoutes.js`)
     - `/api/payroll` (`payrollRoutes.js`)
4. **Middlewares (`backend/middleware/`)**:
   - `authMiddleware.js` — JWT verification (`Authorization: Bearer <token>`) and role authorization.
   - `controlGateMiddleware.js` — Master control gate on `/api` (can return HTTP `503` with `code: "SYSTEM_PAUSED"`).
   - `uploadMiddleware.js` — Multer multipart upload limits, file types, and field names.
   - Domain validation middlewares (`crmValidationMiddleware.js`, `productionValidationMiddleware.js`, etc.).
5. **Services (`backend/services/`)**:
   - Inspect `billingCreditService.js`, `crmService.js`, `installationService.js`, `machineMaintenanceService.js`, `materialsCostService.js`, `orderDesignService.js`, `postSalesService.js`, and `productionService.js`.
6. **Other Key Backend Parts**:
   - `backend/models/` — Exact field names, enums, required attributes, and relations.
   - `backend/constants/roles.js` — Official enterprise roles (`ceo`, `cao`, `coo`, `hrmanager`, `finance`, `purchasing`, `storekeeper`, `designer`, `frontdesk`, `marketinghead`, `marketingstaff`, `employee`, `intern`) and legacy aliases.
   - `backend/utils/` — Helpers such as `approvalUtils.js`, `geoUtils.js` (geofence logic), `payrollCalculator.js`, `evidenceHelper.js`, `fileUtils.js`, and `notificationHub.js`.
   - `backend/docs/` — Swagger UI and OpenAPI JSON specs (`http://localhost:5000/api-docs`).
   - `backend/tests/` & `backend/scripts/` — Existing API tests and `seedCeo.js`.

---

### Step 2: Check Completed Parts of the Web Frontend (`frontend/`)

Next, inspect the web frontend to see how the completed modules consume the backend and enforce permissions:

1. **Routing & Module Layout**:
   - `frontend/src/App.jsx` — All implemented routes and `ProtectedRoute` role restrictions.
   - `frontend/src/components/Sidebar.jsx` — Active vs. under-development ERP modules.
   - `frontend/src/utils/rbac.js` — Role groups (`HR_ADMIN_ROLES`, `MANAGEMENT_ROLES`, `MODULE_ALLOWED_ROLES`, etc.) and permission helpers.
2. **Auth, State & API Layer**:
   - `frontend/src/context/AuthContext.jsx` — Login, stored user/token handling, temporary password redirect (`/change-password`).
   - `frontend/src/services/api.js` — Base URL resolution, `Bearer` token interceptor, `FormData` handling, `401` token cleanup, and `503 SYSTEM_PAUSED` handling.
   - `frontend/src/services/authService.js` & `frontend/src/services/hrService.js` — **Study `hrService.js` closely**; it already maps out the exact HR endpoint paths, payloads, and multipart uploads you will mirror in mobile.
3. **Completed Web Pages (`frontend/src/pages/`)**:
   - **Auth & Core**: `auth/` (`Login.jsx`, `Register.jsx`, `ForgotPassword.jsx`, `ResetPassword.jsx`, `ChangePassword.jsx`), `Dashboard.jsx`, `SettingsPage.jsx`, `public/` (`PublicCareersPage.jsx`, `PublicTendersPage.jsx`).
   - **HR Module (Module 01 — Completed Reference)**: `frontend/src/pages/hr/`
     - `HRLayout.jsx` & `HRDashboard.jsx`
     - `employees/EmployeeList.jsx`
     - `attendance/AttendancePunch.jsx`
     - `leave/LeaveDashboard.jsx`
     - `overtime/OvertimeList.jsx`
     - `field-visits/FieldVisitList.jsx`
     - `recruitment/JobPostingsList.jsx`
     - `internships/InternshipList.jsx`
     - `payroll/PayrollDashboard.jsx`
     - `clearance/ClearanceList.jsx`
     - `training/TrainingList.jsx`
     - `professional-upgrades/ProfessionalUpgradeList.jsx`
     - `plans/PlanList.jsx`
   - **Other Implemented Web Modules** (for later mobile phases **after** HR is finished):
     - `store/`, `purchaser/`, `front-desk/`, `design/`, `machine/`, `finishing/`, `marketing/`
   - Also review `HR_MODULE_FRONTEND_IMPLEMENTATION_PLAN.md` in the root directory for full HR feature context.

---

### Step 3: Implement the Mobile App (`vectorerpmobile/`) — HR Module First

An **Expo + React Native** project (Expo SDK 58, React Native `0.88`, React `19.3`, TypeScript, Expo Router) is already initialized inside `vectorerpmobile/`.

#### Important Mobile Architecture Rules
- Follow `vectorerpmobile/AGENTS.md`:
  - Keep screen routes inside `vectorerpmobile/src/app/` and place API clients, services, state/context, types, components, and utilities outside `src/app/`.
  - Always install Expo/React Native packages using `npx expo install <package>` so dependency versions match Expo SDK 58.
  - Run `npx expo lint` and `npx tsc --noEmit` inside `vectorerpmobile/` before finishing any task.
- **Networking on Devices/Emulators**:
  - Do **not** hardcode `http://localhost:5000` for physical devices. Use an environment variable (e.g., `EXPO_PUBLIC_API_URL`) pointing to your machine's local LAN IP (e.g., `http://192.168.x.x:5000/api`) for physical devices, or `http://10.0.2.2:5000/api` for Android Emulator.

#### Project Progress Gate: Phase 1 — Auth & HR Section (Must Be Completed First)

Do **not** begin Store, Purchaser, Front Desk, Design, Machine, Finishing, or Marketing in the mobile app until **every item below** is implemented, tested against the existing backend, and approved:

1. **Mobile Core & Authentication**:
   - API client matching `frontend/src/services/api.js` (JWT `Authorization: Bearer <token>`, multipart `FormData` support, `401` session expiration handling, `503 SYSTEM_PAUSED` gate screen).
   - Persistent secure auth state (equivalent to `AuthContext`).
   - Login, Forgot Password, Reset Password, Forced Change Password, and role-based route/screen guards matching `backend/constants/roles.js` and `frontend/src/utils/rbac.js`.
2. **HR Module Screens & Workflows (`vectorerpmobile/`)**:
   - [ ] **HR Dashboard** — Overview metrics, quick actions, and role-aware navigation.
   - [ ] **Employees** — Directory, employee profile details, document uploads, National ID & guarantor views/approvals (per RBAC).
   - [ ] **Attendance** — GPS-geofenced check-in / check-out with native camera selfie capture, self attendance history, and HR attendance management/config.
   - [ ] **Leave Management** — Leave balances, leave request submission (with attachment), cancellation, and multi-stage approval queue.
   - [ ] **Overtime** — Overtime requests, calculation view, and manager/HR approval actions.
   - [ ] **Field Visits** — Scheduled site visits, team/leader details, and on-site GPS check-in.
   - [ ] **Recruitment** — Job postings, applications, interview evaluation, and onboarding status (per RBAC).
   - [ ] **Internships** — Intern tracking, evaluations, and conversion workflows.
   - [ ] **Payroll & Loans** — Payslips, salary structures, payroll runs, and salary advance loans (per RBAC).
   - [ ] **Clearances** — 5-department exit clearance status and sign-offs.
   - [ ] **Trainings** — Training sessions, enrollment, attendance, and scoring.
   - [ ] **Professional Upgrades** — Sponsorship/upgrade requests and reviews.
   - [ ] **Plans** — Departmental / HR strategic plans, KPIs, and tasks.

#### Phase 2+ — Next Modules (Locked Until HR Is Complete)

Once the HR section is 100% completed, verified end-to-end against the existing backend, and reviewed, we will proceed module-by-module in planned phases (e.g., Store, Purchaser, Front Desk, Design, Machine, Finishing, Marketing).

---

## Local Development Setup

### 1. Start the Existing Backend (`backend/`)

```bash
cd backend
npm install
```

Copy `backend/.env.example` to `backend/.env` and verify your `MONGODB_URI`, `JWT_SECRET`, and `PORT` (defaults to `5000`).

```bash
# Optional: seed initial CEO admin account if your local DB is empty
npm run seed:ceo

# Start backend in development mode (http://localhost:5000)
npm run dev
```

- **API Base URL**: `http://localhost:5000/api`
- **Swagger Interactive Docs**: `http://localhost:5000/api-docs`
- **OpenAPI JSON Spec**: `http://localhost:5000/api-docs.json`

### 2. Start the Web Frontend (`frontend/` — for reference & comparison)

```bash
cd frontend
npm install
npm run dev
```

- **Web App URL**: `http://localhost:5173` (Vite automatically proxies `/api` and `/uploads` to `http://localhost:5000`).

### 3. Start the Mobile App (`vectorerpmobile/`)

```bash
cd vectorerpmobile
npm install
npx expo start
```

Verification commands (run inside `vectorerpmobile/`):

```bash
npx expo lint
npx tsc --noEmit
npx expo-doctor
```

---

## Warning for AI Agents & AI IDEs (Cursor, Claude, Antigravity, etc.)

If you use AI assistants or agentic IDEs such as **Cursor**, **Claude / Claude Code**, **Antigravity**, or **GitHub Copilot**, you are responsible for keeping `backend/` and `frontend/` clean:

1. **Scope every prompt explicitly to `vectorerpmobile/`**.
   Tell the agent:
   > *"Read `backend/` and `frontend/` for reference only. NEVER modify any file inside `backend/` or `frontend/`. Make all edits strictly inside `vectorerpmobile/`. We are implementing the HR module first against the existing backend API."*
2. **Never accept backend "fixes" from an AI agent**.
   If an AI agent claims a request failed because a backend route/field is missing and tries to edit `backend/controllers/`, `backend/routes/`, `backend/models/`, `backend/middleware/`, or `backend/services/`, **stop and reject the backend change**. Instead, inspect the existing backend controller/route/Swagger spec and update the mobile payload or endpoint call in `vectorerpmobile/` to match the existing backend.
3. **Read `vectorerpmobile/AGENTS.md`** before letting any AI agent install packages or write Expo Router / React Native code.
4. **Always audit Git before committing or opening a PR**:
   ```bash
   git status
   git diff -- backend/ frontend/
   ```
   Both `backend/` and `frontend/` must show **zero modifications**.
in some or most section of marketing there is forms not labl and not complet based on the backend end data please fix tat issu in the enitre marketitng make the form complet based on the schema with perfelc tlable  
in the tendor section the sattis for the staff msut be in draft and requseted when sent to aproval staff cnaot chage evry staff in the tendor section of msrketing 