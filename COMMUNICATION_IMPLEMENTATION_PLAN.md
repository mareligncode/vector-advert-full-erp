# Vector Advert Full ERP — Communication Module End-to-End Implementation Plan

**Module:** `14 • Communication` (`/communication` & `/api/communication`)  
**Target Stack:** Node.js (ES Modules, Express 5, Mongoose 9, Telegraf, Multer) + React 19 (Vite 8, React Router v7, Tailwind CSS v4, Axios, `react-i18next`)  
**Real-Time & Scheduling Strategy:** Non-blocking async `while` loop worker for Reminders (no `cron`) + single-connection HTTP Long Polling for live client updates + Telegram Bot & Mini App (`?startapp=...`) deep-linking.

---

## 1. Executive Summary & Goals

Currently, `/communication` in `frontend/src/components/Sidebar.jsx` is marked `status: 'development'` and routed to `ModulePlaceholder.jsx`, while `backend/utils/notificationHub.js` dispatches outbound Email and Telegram messages without persisting an in-app notification inbox.

This plan delivers the complete end-to-end **Communication Module** with:
1. **Dashboard (`/communication`)** — Unified daily triage hub (unread counts, today's schedule, overdue/due reminders, recent messages, pinned notices, quick note & reminder creation).
2. **Note (`/communication/notes`)** — Company/department announcements (broadcast + pinned + read acknowledgments) and personal/team work notes optionally linked to ERP records.
3. **Notification (`/communication/notifications`)** — Read-only persisted in-app inbox fed by `notificationHub.js` across all ERP workflows and triggered reminders, synced with a live Navbar bell badge/popover.
4. **Message (`/communication/messages`)** — 1:1 Direct Messages, department/group channels, and optional entity-linked threads with `@mentions` and attachments.
5. **Calendar (`/communication/calendar`)** — Unified ERP calendar combining dedicated `CalendarEvent` records (meetings, holidays, blocks) with read-only projected dates from existing ERP modules (`FollowUp`, `SiteSurvey`, `LeaveRequest`, `Training`, `FieldVisit`, `CreativeProductDesign`, `ProcurementAssignment`, `MachineMaintenanceSchedule`, `SiteInstallation`, `Invoice` due dates).
6. **Reminder (`/communication/reminders`)** — Time-triggered actionable reminders with snooze, recurrence, completion, multi-channel delivery (In-App + Telegram + Email), and Telegram inline quick-actions (`Mark Done`, `Snooze 15m`, `Open in Mini App`).

---

## 2. Pre-Implementation Fixes in Existing Codebase

Before building the new module, fix these existing gaps that directly impact Communication & Telegram integration:

| Item | File | Issue & Fix |
| :--- | :--- | :--- |
| Telegram WebApp Auto-Login | `backend/controllers/authController.js` | `loginWithTelegramWebApp` uses `ACCOUNT_STATUS.ACTIVE` without importing `ACCOUNT_STATUS` from `../constants/roles.js` (causes `ReferenceError` on Mini App launch). Add `ACCOUNT_STATUS` to the import. |
| Telegram HTML Injection / Parse Errors | `backend/utils/notificationHub.js` | `notifyUser` interpolates `subject` and `message` raw into Telegram `parse_mode: 'HTML'`. Add `escapeTelegramHtml()` (matching `authController.js`). |
| Upload Security & Category Whitelist | `backend/routes/uploadRoutes.js`, `backend/middleware/uploadMiddleware.js` | Require `protect` on `/api/upload/*` (or create dedicated authenticated upload route for communication attachments), whitelist `uploadCategory` (include `'communication'`), and anchor the extension regex (`^...$`). |
| Production Proxy URL | `frontend/vercel.json` | Replace the hardcoded personal `ngrok` destination URL with the production backend domain before testing Telegram Mini App links outside localhost. |

---

## 3. System Architecture & Data Flow

```text
┌───────────────────────────────────────────────────────────────────────────┐
│                         React 19 Frontend (/communication)                │
│  CommunicationContext (1 HTTP Long-Poll loop: GET /api/communication/poll)│
│  ├── Navbar Bell (Unread Badge + Quick Dropdown + NotificationTestModal)  │
│  └── CommunicationLayout (Dashboard, Notes, Notifications, Messages,      │
│                           Calendar, Reminders)                            │
└───────────────────────────────┬───────────────────────────────────────────┘
                                │ JWT Bearer REST + Long-Poll
                                ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                      Express 5 Backend (/api/communication)               │
│  ├── notificationHub.js  ──► Persists Notification + Emits Event + TG/Mail│
│  ├── communicationEvents.js (In-memory EventEmitter keyed by userId)      │
│  └── reminderWorker.js  (async while(running) + await sleep(15_000))      │
│        └── Atomic findOneAndUpdate claim on Reminder & FollowUp           │
│        └── Dispatches via notificationHub + Telegram inline callbacks     │
└───────────────────────────────┬───────────────────────────────────────────┘
                                │
             ┌──────────────────┴──────────────────┐
             ▼                                     ▼
     MongoDB (Mongoose 9)                Telegram Bot (Telegraf)
     - CommunicationNote                 - Deep-link Mini App button
     - Notification                        (?startapp=communication__reminders)
     - Conversation & Message            - Inline callback_query buttons
     - CalendarEvent                       (rem_done:<id>, rem_snooze:<id>:15)
     - Reminder
```

---

## 4. Backend Design (`backend/`)

### 4.1 Mongoose Data Models (`backend/models/`)

1. **`CommunicationNote.js`**
   - `title` (String, required, trimmed)
   - `content` (String, required)
   - `kind`: `'personal' | 'shared' | 'announcement'`
   - `author`: `ObjectId -> User` (required, indexed)
   - `targetScope`: `'self' | 'users' | 'roles' | 'department' | 'all'`
   - `sharedWithUsers`: `[ObjectId -> User]`
   - `targetRoles`: `[String]` (validated against `ALL_ROLES`)
   - `targetDepartment`: `String`
   - `pinned`: `Boolean` (default `false`, restricted to `MANAGEMENT_ROLES` / `EXECUTIVE_ROLES` for announcements)
   - `acknowledgedBy`: `[{ user: ObjectId -> User, acknowledgedAt: Date }]`
   - `tags`: `[String]`
   - `linkedEntity`: `{ entityType: String, entityId: ObjectId, label: String, targetPath: String }`
   - `attachments`: `[{ fileName, originalName, fileUrl, fileType, fileSize }]`
   - `isArchived`: `Boolean` (default `false`)
   - Indexes: `{ author: 1, kind: 1, createdAt: -1 }`, `{ kind: 1, pinned: -1, createdAt: -1 }`, `{ sharedWithUsers: 1 }`

2. **`Notification.js`**
   - `recipient`: `ObjectId -> User` (required, indexed)
   - `actor`: `ObjectId -> User` (nullable, system-generated if null)
   - `category`: `'system' | 'hr' | 'store' | 'purchaser' | 'frontdesk' | 'design' | 'creative' | 'production' | 'marketing' | 'message' | 'reminder' | 'calendar' | 'note'`
   - `priority`: `'low' | 'normal' | 'high' | 'urgent'`
   - `title` (String, required)
   - `message` (String, required)
   - `targetPath` (String, e.g., `'/communication/reminders'`, `'/store/requests'`)
   - `linkedEntity`: `{ entityType: String, entityId: ObjectId }`
   - `channelsDelivered`: `{ inApp: Boolean, telegram: Boolean, email: Boolean }`
   - `isRead`: `Boolean` (default `false`, indexed)
   - `readAt`: `Date`
   - `expiresAt`: `Date` (optional TTL index, e.g., 90 days)
   - Indexes: `{ recipient: 1, isRead: 1, createdAt: -1 }`

3. **`Conversation.js`**
   - `type`: `'direct' | 'group' | 'entity_thread'`
   - `title`: `String` (optional for `direct`, required for `group`/`entity_thread`)
   - `department`: `String`
   - `participants`: `[{ user: ObjectId -> User, role: 'member' | 'admin', joinedAt: Date, lastReadAt: Date, muted: Boolean }]`
   - `directKey`: `String` (unique sparse index for 1:1 chats, e.g., sorted `${minUserId}_${maxUserId}` to prevent duplicate DM threads)
   - `linkedEntity`: `{ entityType: String, entityId: ObjectId, label: String, targetPath: String }`
   - `lastMessage`: `{ messageId: ObjectId -> Message, preview: String, sender: ObjectId -> User, sentAt: Date }`
   - `createdBy`: `ObjectId -> User`
   - Indexes: `{ 'participants.user': 1, 'lastMessage.sentAt': -1 }`

4. **`Message.js`**
   - `conversationId`: `ObjectId -> Conversation` (required, indexed)
   - `sender`: `ObjectId -> User` (required)
   - `body`: `String` (trimmed)
   - `replyTo`: `ObjectId -> Message`
   - `mentions`: `[ObjectId -> User]`
   - `attachments`: `[{ fileName, originalName, fileUrl, fileType, fileSize }]`
   - `isDeleted`: `Boolean` (soft delete for audit integrity)
   - `editedAt`: `Date`
   - Indexes: `{ conversationId: 1, createdAt: -1 }`

5. **`CalendarEvent.js`**
   - `title`: `String` (required)
   - `description`: `String`
   - `eventType`: `'meeting' | 'deadline' | 'holiday' | 'training' | 'site_visit' | 'personal'`
   - `startAt`: `Date` (required, indexed)
   - `endAt`: `Date` (required)
   - `allDay`: `Boolean` (default `false`)
   - `visibility`: `'personal' | 'participants' | 'department' | 'company'`
   - `department`: `String`
   - `location`: `String` (physical room or meeting URL)
   - `color`: `String` (default `'#00ced1'`)
   - `organizer`: `ObjectId -> User` (required)
   - `participants`: `[{ user: ObjectId -> User, rsvpStatus: 'pending' | 'accepted' | 'declined' }]`
   - `remindMinutesBefore`: `Number` (nullable, e.g., `15`, `60`, `1440` — auto-syncs a `Reminder` for organizer/participants)
   - `linkedEntity`: `{ entityType: String, entityId: ObjectId, targetPath: String }`
   - Indexes: `{ startAt: 1, endAt: 1 }`, `{ organizer: 1, startAt: 1 }`, `{ 'participants.user': 1, startAt: 1 }`

6. **`Reminder.js`**
   - `owner`: `ObjectId -> User` (required, indexed)
   - `assignedBy`: `ObjectId -> User` (nullable; defaults to `owner`)
   - `title`: `String` (required)
   - `notes`: `String`
   - `remindAt`: `Date` (required, indexed)
   - `dueAt`: `Date`
   - `priority`: `'low' | 'medium' | 'high' | 'urgent'` (default `'medium'`)
   - `status`: `'pending' | 'snoozed' | 'completed' | 'cancelled'` (default `'pending'`)
   - `snoozedUntil`: `Date`
   - `completedAt`: `Date`
   - `recurrence`: `'none' | 'daily' | 'weekly' | 'monthly'` (default `'none'`)
   - `channels`: `{ inApp: { type: Boolean, default: true }, telegram: { type: Boolean, default: true }, email: { type: Boolean, default: false } }`
   - `notificationDispatched`: `Boolean` (default `false`, indexed)
   - `dispatchedAt`: `Date`
   - `linkedEntity`: `{ entityType: String, entityId: ObjectId, label: String, targetPath: String }`
   - Indexes: `{ status: 1, notificationDispatched: 1, remindAt: 1 }`, `{ owner: 1, status: 1, remindAt: 1 }`

---

### 4.2 Real-Time Event Bus & Non-Blocking Reminder Worker (No Cron)

#### A. In-Memory Event Bus (`backend/utils/communicationEvents.js`)
- Wraps Node's `EventEmitter` (`setMaxListeners(0)` or clean per-user map).
- Functions:
  - `emitToUser(userId, eventPayload)` — emits on channel `user:${userId}` (`{ type: 'notification' | 'message' | 'reminder' | 'note' | 'calendar', data, timestamp }`).
  - `emitToUsers(userIds, eventPayload)` — fans out to each recipient.
  - `subscribeUser(userId, listener)` / `unsubscribeUser(userId, listener)`.
  - `wakeReminderWorker()` — emits `'reminder:wake'` so the worker doesn't wait the full sleep interval if a user creates a near-term reminder.

#### B. Async `while` Loop Reminder Worker (`backend/workers/reminderWorker.js`)
No `cron` dependency is used. Started in `backend/server.js` alongside `initTelegramBot()`:
- Uses an `async while (running)` loop with an abortable `sleep(ms)` (default `15_000` ms, or woken early via `reminder:wake` / `SIGTERM` / `SIGINT`).
- On every tick:
  1. **Process `Reminder` documents:**
     - Loop claiming one due item at a time with `Reminder.findOneAndUpdate`:
       - Filter: `{ status: { $in: ['pending', 'snoozed'] }, notificationDispatched: false, remindAt: { $lte: new Date() } }`
       - Update: `{ $set: { notificationDispatched: true, dispatchedAt: new Date(), status: 'pending' } }`
     - Dispatch through `notifyUser()` with `targetPath: reminder.linkedEntity?.targetPath || '/communication/reminders'`, `channels` from `reminder.channels`, and Telegram inline keyboard buttons:
       - `✅ Mark Done` (`callback_data: rem_done:${reminder._id}`)
       - `💤 Snooze 15m` (`callback_data: rem_snooze:${reminder._id}:15`)
       - `📱 Open Reminders` (`url: directAppUrl`)
     - If `reminder.recurrence !== 'none'`, schedule the next occurrence (`daily`/`weekly`/`monthly`) or insert the next pending `Reminder`.
  2. **Process due `FollowUp` tasks (optional bridge):**
     - Reuse `FollowUp`'s existing index `{ 'reminderSettings.notificationDispatched': 1, 'task.scheduledDateTime': 1 }` to dispatch CRM follow-up reminders through the same `notifyUser()` pipeline.

#### C. HTTP Long Polling Endpoint (`GET /api/communication/events/poll`)
- Controller (`communicationStreamController.js`):
  - Accepts `?since=<ISO_timestamp>` and holds the request open up to **25,000 ms**.
  - First checks if new unread notifications/messages arrived after `since` (if so, returns immediately).
  - Otherwise attaches a one-time listener via `subscribeUser(req.user._id, ...)` and resolves immediately on event or cleanly with `{ events: [], serverTime }` on 25s timeout.
  - Cleans up timer + listener on `req.on('close', ...)` to prevent memory leaks.

---

### 4.3 Upgrading `notificationHub.js` & `telegramService.js`

1. **`backend/utils/notificationHub.js`**:
   - Escape HTML in `subject` and `message` before sending to Telegram.
   - Add optional `{ category, priority, targetPath, linkedEntity, actorId, buttonText, inlineKeyboard }` to `notifyUser()`.
   - Whenever `channels` includes `'in_app'` (default `true` alongside `'email'` and `'telegram'`), create a `Notification` document and call `emitToUser(user._id, { type: 'notification', data: notification })`.
   - When `channels` includes `'telegram'` and `targetPath` is provided, build `buildTelegramDirectAppUrl(targetPath)` and attach the inline Mini App button (plus any custom `inlineKeyboard` rows).
   - Keep existing callers (`notifyUser({ recipient, subject, message })`) 100% backward compatible.

2. **`backend/utils/telegramService.js`**:
   - Register `bot.action(/^rem_done:([a-f0-9]{24})$/, ...)` and `bot.action(/^rem_snooze:([a-f0-9]{24}):(\d+)$/, ...)` handlers so staff can complete or snooze reminders directly from Telegram chat!
   - Verify the Telegram `ctx.from.id` (`ctx.chat.id`) matches `User.telegramChatId` === `reminder.owner` before mutating.

---

### 4.4 REST API Endpoints (`/api/communication`)

Mount `app.use('/api/communication', communicationRoutes)` in `backend/server.js`. All routes require `protect`.

| Sub-area | Method & Path | Access / Rules | Purpose |
| :--- | :--- | :--- | :--- |
| **Dashboard & Poll** | `GET /api/communication/dashboard` | Authenticated | Unread counts, today's events, due/overdue reminders, recent DMs, pinned notices |
| | `GET /api/communication/events/poll` | Authenticated | 25s HTTP Long Polling stream for live updates |
| **Notes** | `GET /api/communication/notes` | Authenticated | List personal, shared, and targeted/all announcements (`?kind=&search=&pinned=`) |
| | `POST /api/communication/notes` | Authenticated (`announcement` + `pinned` restricted to `MANAGEMENT_ROLES`) | Create note / notice (with optional attachments & entity link) |
| | `PUT /api/communication/notes/:id` | Author only (or `MANAGEMENT_ROLES` for announcements) | Update note / toggle pin |
| | `POST /api/communication/notes/:id/acknowledge` | Authenticated | Record user acknowledgment on company notice |
| | `DELETE /api/communication/notes/:id` | Author or `EXECUTIVE_ROLES` | Delete note |
| **Notifications** | `GET /api/communication/notifications` | Owner (`recipient === req.user._id`) | Paginated inbox + unread count (`?isRead=&category=`) |
| | `PATCH /api/communication/notifications/:id/read` | Owner only | Mark single notification read |
| | `PATCH /api/communication/notifications/read-all` | Owner only | Mark all (or filtered category) read |
| | `DELETE /api/communication/notifications/:id` | Owner only | Dismiss notification |
| **Messages** | `GET /api/communication/users` | Authenticated | Lightweight recipient directory (`_id`, `email`, `roles`, employee `name`, `department`) |
| | `GET /api/communication/conversations` | Participant only | List user's conversations sorted by `lastMessage.sentAt` with unread counts |
| | `POST /api/communication/conversations` | Authenticated | Create or return existing 1:1 DM, group channel, or entity thread |
| | `GET /api/communication/conversations/:id/messages` | Participant only | Cursor/page-paginated message history |
| | `POST /api/communication/conversations/:id/messages` | Participant only | Send message + attachments + `@mentions` (emits live event + creates Notifications for mentions/offline users) |
| | `PATCH /api/communication/conversations/:id/read` | Participant only | Update participant's `lastReadAt` |
| **Calendar** | `GET /api/communication/calendar` | Authenticated | Unified feed (`CalendarEvent` + projected ERP items in `[start, end]` filtered by user/role) |
| | `POST /api/communication/calendar/events` | Authenticated (`company` visibility restricted to `MANAGEMENT_ROLES`) | Create event (optionally auto-creates Reminder) |
| | `PUT /api/communication/calendar/events/:id` | Organizer only | Update event & sync linked Reminder |
| | `PATCH /api/communication/calendar/events/:id/rsvp` | Participant only | Accept / decline meeting invite |
| | `DELETE /api/communication/calendar/events/:id` | Organizer or `EXECUTIVE_ROLES` | Delete event |
| **Reminders** | `GET /api/communication/reminders` | Owner (`owner === req.user._id`) | Filter by `bucket=overdue|today|upcoming|completed` |
| | `POST /api/communication/reminders` | Authenticated (assigning to others restricted to `MANAGEMENT_ROLES`) | Create reminder + wake worker |
| | `PUT /api/communication/reminders/:id` | Owner only | Edit reminder (resets `notificationDispatched` if `remindAt` moved to future) + wake worker |
| | `PATCH /api/communication/reminders/:id/snooze` | Owner only | Snooze by `minutes` or explicit `snoozedUntil` (`notificationDispatched = false`) + wake worker |
| | `PATCH /api/communication/reminders/:id/complete` | Owner only | Mark completed (and spawn next instance if recurring) |
| | `DELETE /api/communication/reminders/:id` | Owner only | Cancel / delete reminder |

---

## 5. Frontend Design (`frontend/`)

### 5.1 Services, Live State & Navbar Integration

1. **`frontend/src/services/communicationService.js`**
   - Axios wrappers using `api.js` for Dashboard, Notes, Notifications, Conversations/Messages, Calendar, Reminders, and `pollEvents(since, signal)`.
2. **`frontend/src/context/CommunicationContext.jsx`**
   - Mounted inside `AuthProvider` in `App.jsx` (runs only when `isAuthenticated === true`).
   - Maintains a **single shared HTTP long-polling loop** (`while (!cancelled)` with `AbortController` + backoff on error + pauses/resumes cleanly on logout).
   - Stores live `unreadNotifications`, `unreadMessages`, `dueRemindersCount`, and `latestEvent` so **every** page and the Navbar bell update immediately without page refresh.
3. **`frontend/src/components/Navbar.jsx` & `NotificationTestModal.jsx`**
   - Add an unread badge pill on the Navbar `Bell` button (`unreadNotifications + dueRemindersCount`).
   - Clicking the Bell opens a clean **Notification & Reminder Popover** showing the latest 5 items, *"Mark all read"*, *"Open Communication Hub"*, and a secondary button to open `NotificationTestModal` (Admin/testing tool).
   - Add `COMMUNICATION_NAV_ITEMS` to `SUBMODULE_MAP` in `NotificationTestModal.jsx` so all 6 routes (`overview`, `notes`, `notifications`, `messages`, `calendar`, `reminders`) can be tested via Telegram `?startapp=...`.

### 5.2 Pages & Components (`frontend/src/pages/communication/`)

Follow the project's Tailwind v4 design tokens (`#00ced1` brand cyan, `#070b12` / `#0e1626` / `#152238` dark surfaces, `#020617` text on cyan buttons) and support `en.json` / `am.json`:

1. **`CommunicationLayout.jsx`**
   - Export `COMMUNICATION_NAV_ITEMS`:
     - `overview` → `/communication` (`end: true`, **Dashboard**)
     - `notes` → `/communication/notes` (**Note**)
     - `notifications` → `/communication/notifications` (**Notification**, with live unread count pill)
     - `messages` → `/communication/messages` (**Message**, with live unread count pill)
     - `calendar` → `/communication/calendar` (**Calendar**)
     - `reminders` → `/communication/reminders` (**Reminder**, with overdue/today badge)
   - Horizontal scrollable `NavLink` pill bar matching `CreativeLayout.jsx` / `HRLayout.jsx`.

2. **`CommunicationDashboard.jsx`** (`/communication`)
   - **4 KPI Cards** (clicking navigates to the respective tab): Unread Notifications, Unread Messages, Due/Overdue Reminders, Pinned Notices & Notes.
   - **3-Column Action Grid:**
     - *Today's Schedule & Reminders* (timeline + 1-click **Done** / **Snooze 15m**).
     - *Unread Notifications & Recent Threads* (click notification to jump to `targetPath`, click conversation to open in Messages).
     - *Pinned Notices & Quick Note Composer* (create a personal note or reminder inline).

3. **`CommunicationNotesPage.jsx`** (`/communication/notes`)
   - Filter pills: **All**, **Pinned Notices**, **Company / Dept**, **Shared With Me**, **My Notes**.
   - Card/grid view with pin badge, acknowledgment status (`"Acknowledge"` button on announcements), tags, linked ERP entity badge, and *"Create Reminder from Note"* action.
   - Create/Edit modal with scope selector (`personal`, `shared`, `announcement`), file attachments, and entity linker.

4. **`CommunicationNotificationsPage.jsx`** (`/communication/notifications`)
   - Filter by unread/all and module category (`HR`, `Store`, `Purchaser`, `Front Desk`, `Creative`, `Reminders`, `Calendar`, `Messages`).
   - *"Mark all read"*, per-item *"Mark read"*, and *"Open"* button navigating to `targetPath`.
   - Quick link showing Telegram connection status (if unlinked, prompts user to link on `/dashboard` so they also get Telegram alerts).

5. **`CommunicationMessagesPage.jsx`** (`/communication/messages`)
   - Classic responsive split-pane chat layout (Conversation sidebar on left, active thread on right; collapsible on mobile):
     - **New Chat / Channel Modal** (select 1 user for DM or multiple users for a group channel).
     - Real-time message stream updated automatically via `CommunicationContext` long polling.
     - File upload attachment button, `@mention` selector, *"Set Reminder from Message"* action on hover, and unread divider.

6. **`CommunicationCalendarPage.jsx`** (`/communication/calendar`)
   - **Month / Week / Day / Agenda** view switcher.
   - **Source Filter Chips:** *Meetings & Events*, *Reminders*, *HR (Leave / Training / Field Visits)*, *CRM (Follow-ups / Surveys)*, *Operations (Design / Production / Maintenance / Procurement)*.
   - Optional dual **Gregorian / Ethiopian date** header helper for local usability.
   - Event detail drawer & Create/Edit Event modal (with participants, location/link, RSVP, and *"Remind me before"* toggle).

7. **`CommunicationRemindersPage.jsx`** (`/communication/reminders`)
   - Tabs/buckets: **Overdue**, **Today**, **Upcoming**, **Completed**.
   - Each reminder row shows priority badge, `remindAt` countdown/timestamp, delivery channel icons (`In-App`, `Telegram`, `Email`), linked record chip, and quick buttons: **Done**, **Snooze (`+15m`, `+1h`, `Tomorrow 9 AM`)**, **Edit**, **Delete**.
   - Create/Edit Reminder modal with channel toggles (`In-App`, `Telegram`, `Email`) and recurrence (`none`, `daily`, `weekly`, `monthly`).

### 5.3 Routing, Sidebar & i18n Wiring

- **`frontend/src/App.jsx`**:
  - Wrap authenticated app shell with `<CommunicationProvider>`.
  - Add nested `<Route path="/communication" element={<ProtectedRoute allowedRoles={MODULE_ALLOWED_ROLES.communication}><CommunicationLayout /></ProtectedRoute>}>` with `index`, `notes`, `notifications`, `messages`, `calendar`, and `reminders` child routes.
  - Exclude `m.path !== '/communication'` in the `ERP_MODULES.filter(...)` placeholder block.
- **`frontend/src/components/Sidebar.jsx`**:
  - Change module `14` (`communication`) from `status: 'development'` to `status: 'active'`.
- **`frontend/src/i18n/en.json` & `frontend/src/i18n/am.json`**:
  - Add `communication.*` keys (nav labels, dashboard headings, note/notification/message/calendar/reminder labels, snooze options, empty states).

---

## 6. Security & RBAC Checklist

- Every endpoint under `/api/communication/*` uses `protect`.
- **No cross-user IDORs:**
  - `Notification` queries/mutations always enforce `recipient: req.user._id`.
  - `Reminder` queries/mutations always enforce `owner: req.user._id` (except managers assigning to a team member if allowed).
  - `Conversation` / `Message` endpoints verify `req.user._id` is in `conversation.participants`.
  - `CommunicationNote` queries return only notes where user is `author`, in `sharedWithUsers`, in `targetRoles`, or `targetScope === 'all'`.
  - `CalendarEvent` queries return only `company` events, `department` events matching user, or events where user is `organizer` / in `participants`.
- **Regex & Query Safety:** Escape user search strings before constructing `new RegExp(..., 'i')` and sanitize/whitelist sort fields.
- **Role Restrictions:** Only `MANAGEMENT_ROLES` / `EXECUTIVE_ROLES` can publish `company`-wide Calendar Events or pinned `announcement` Notes.

---

## 7. Phased Execution & Verification Plan

### Phase 1: Foundation & Pre-Fixes
1. Fix `ACCOUNT_STATUS` import in `backend/controllers/authController.js` and HTML escaping in `backend/utils/notificationHub.js`.
2. Harden `backend/routes/uploadRoutes.js` & `uploadMiddleware.js` for authenticated `communication` uploads.
3. Create the 6 Mongoose models (`CommunicationNote`, `Notification`, `Conversation`, `Message`, `CalendarEvent`, `Reminder`).

### Phase 2: Backend Services, Long-Polling & Async Worker
1. Implement `backend/utils/communicationEvents.js` (event bus) and upgrade `notificationHub.js` (in-app persistence + Telegram Mini App buttons).
2. Implement `backend/workers/reminderWorker.js` (`async while` loop + atomic MongoDB claims + `FollowUp` bridge) and Telegram `callback_query` handlers (`rem_done`, `rem_snooze`) in `telegramService.js`; start/stop worker in `backend/server.js`.
3. Implement `communicationCalendarService.js` (unified calendar projection) and all controllers + `backend/routes/communicationRoutes.js` (including `/events/poll`).
4. Add OpenAPI paths in `backend/docs/paths/communicationPaths.js` and register in `backend/docs/swagger.js`.

### Phase 3: Frontend Integration & UI
1. Create `communicationService.js` and `CommunicationContext.jsx` (single HTTP long-poll loop).
2. Build `CommunicationLayout.jsx` and the 6 views (`Dashboard`, `Notes`, `Notifications`, `Messages`, `Calendar`, `Reminders`).
3. Wire routes in `App.jsx`, activate module in `Sidebar.jsx`, upgrade `Navbar.jsx` bell popover + `NotificationTestModal.jsx` submodules, and add `en.json` / `am.json` translations.

### Phase 4: Verification & Sign-Off
1. **Backend Tests:**
   - Write `backend/tests/communicationUnit.test.js` (recurrence math, atomic claim logic, HTML escaping, calendar projection merge) and `backend/tests/communicationApi.test.js` (end-to-end CRUD, RBAC/IDOR checks, long-poll wakeup, reminder worker dispatch).
   - Run `npm run swagger:validate` inside `backend/` to confirm zero missing/incomplete communication paths.
2. **Frontend Checks:**
   - Run `npm run lint` and `npm run build` inside `frontend/` (ensure zero new ESLint/hook errors).
3. **End-to-End Manual & Telegram Smoke Test:**
   - Create a Reminder with Telegram enabled → verify `reminderWorker` dispatches within ~15s → verify in-app Notification arrives via HTTP long polling → verify Telegram message arrives with **Mark Done**, **Snooze 15m**, and **Open Reminders** Mini App (`?startapp=communication__reminders`) button.
   - Open the Telegram Mini App link → verify auto-login and direct navigation to `/communication/reminders`.
