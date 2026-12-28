# Design Module — 7-Day Implementation Plan

**Scope:** Build `frontend/src/pages/design/` against existing backend APIs (`/api/design-tasks`, `/api/design-proofs`, `/api/upload`, `/api/production-machines`, `/api/production-requests`, `/api/job-orders`).

---

## 7-Day Schedule

| Day | Focus | Files to Implement | Key Deliverables |
| :--- | :--- | :--- | :--- |
| **Day 1** | Routing, RBAC, Services & Shell | `App.jsx`, `rbac.js`, `designService.js`, `DesignLayout.jsx`, `DesignOverview.jsx` | `/design` nested routes, `MODULE_ALLOWED_ROLES.design`, API client + upload/status constants, 4-tab layout, overview KPIs |
| **Day 2** | Design Tasks Queue | `DesignListPage.jsx` | Task list with search/status filters, priority & status badges, navigation to `/design/tasks/:id` |
| **Day 3** | Studio Shell, Order & Site Tabs | `DesignStudioPage.jsx` (`order` & `site` tabs) | Task loader (`getDesignTaskById`), 6-tab studio header, client order details, site survey measurements & site photos |
| **Day 4** | Design Brief & Proof Versioning | `DesignStudioPage.jsx` (`design` & `proofs` tabs) | Technical deliverables & status updates (`updateDesignTaskStatus`), upload daylight/night renders (`uploadSingleFile`), submit & view proof versions (`submitDesignProofVersion`, `getDesignProofsByTask`) |
| **Day 5** | Designer Chat & Production Tab | `DesignStudioPage.jsx` (`chat` & `production` tabs) | Threaded task chat (`sendDesignChatMessage`), machine assignment + finishing checklist, send locked design to production (`sendToProduction`) |
| **Day 6** | Design Library & Production Queue | `DesignLibraryPage.jsx`, `DesignProductionPage.jsx` | Grouped proof/asset library with status filter; production requests list + modal linking eligible design tasks & job orders to `machineService.getMachines` |
| **Day 7** | Localization, Polish & End-to-End QA | All `frontend/src/pages/design/*.jsx` | Verify EN/AM labels, `resolveDesignFileUrl` previews, RBAC guards, `npm run lint` & `npm run build`, smoke-test **Assigned Task -> Proof Upload -> Client Approval -> Send to Production** |

---

## Daily Checklist

- **Day 1:** Configure `/design` routes + RBAC -> build `designService.js` -> render `DesignLayout` + `DesignOverview`.
- **Day 2:** Build `DesignListPage` with task search, status filtering, and studio deep-links.
- **Day 3:** Scaffold `DesignStudioPage` 6-tab workspace and complete `order` + `site` reference tabs.
- **Day 4:** Build `design` status/brief controls and `proofs` upload + daylight/night version submission.
- **Day 5:** Wire `chat` messaging and `production` handoff (`sendToProduction` with machines & finishing checklist).
- **Day 6:** Complete `DesignLibraryPage` (grouped proofs) and `DesignProductionPage` (production request list & modal).
- **Day 7:** Verify EN/AM i18n, dark/light styling, run lint/build, and test the full design-to-production workflow.
