# Creative Department Database Schema

> **Compatibility Conventions**
> - All models use `camelCase` field names, `timestamps: true` (`createdAt`, `updatedAt`), unique uppercase business codes (`ideaNo`, `designNo`, `prototypeNo`, `fabricationNo`), and audit fields (`createdBy`, `updatedBy` → `User`).
> - All status and category enums use lowercase `snake_case` (including `cancelled`, matching `inventoryEnums.js` and `operationsEnums.js`).
> - Employee assignments reference `Employee`; approval/review sign-offs and creators reference `User` (with optional `Employee` submitter where needed).
> - File subdocuments match `/api/upload` (`uploadRoutes.js`) and `Evidence.js`: `{ label, fileName, originalName, fileUrl, fileSize, mimeType }`.
> - Material units align with `UNIT_ENUM` in `backend/constants/inventoryEnums.js`.

---

## Shared Subschemas

### `CreativeFile` (embedded)
- `label`: `String` (trim)
- `fileName`: `String` (trim)
- `originalName`: `String` (trim)
- `fileUrl`: `String` (required, trim)
- `fileSize`: `Number` (min: 0, bytes)
- `mimeType`: `String` (trim)

---

## 1. `CreativeProductIdea`
- `_id`: `ObjectId`
- `ideaNo`: `String` (required, unique, trim, uppercase, indexed)
- `registrationDate`: `Date` (default: `Date.now`, indexed)
- `productName`: `String` (required, trim)
- `productCategory`: `String` (enum: `advertising_signage`, `led_lighting`, `acrylic`, `metal_fabrication`, `wood_mdf`, `3d_printed_products`, `uv_printed_products`, `exhibition_displays`, `corporate_gifts`, `interior_decoration`, `smart_products`, `other`; indexed)
- `type`: `String` (enum: `new_product`, `existing_product_improvement`, `import_substitution`, `customization`, `cost_reduction`, `other`)
- `source`: `String` (enum: `employee_idea`, `customer_request`, `market_observation`, `competitor_reference`, `online_inspiration`, `other`)
- `clientId`: `ObjectId` (`ref: 'Client'`, default: `null` — optional when `source === 'customer_request'`)
- `leadId`: `ObjectId` (`ref: 'Lead'`, default: `null` — optional when `source === 'customer_request'`)
- `description`: `String` (trim)
- `customerNeedOrProblem`: `String` (trim)
- `uniqueFeaturesOrBenefits`: `String` (trim)
- `potentialCustomers`: `String` (trim)
- `referenceLinks`: `[String]` (trim)
- `status`: `String` (enum: `draft`, `in_review`, `approved`, `rejected`; default: `'in_review'`, indexed)
- `reviewedBy`: `ObjectId` (`ref: 'User'`, default: `null`)
- `reviewedAt`: `Date`
- `reviewSummary`: `String` (trim)
- `submittedByEmployeeId`: `ObjectId` (`ref: 'Employee'`, default: `null`)
- `createdBy`: `ObjectId` (`ref: 'User'`, required)
- `updatedBy`: `ObjectId` (`ref: 'User'`)
- `timestamps`: `createdAt`, `updatedAt`

---

## 2. `CreativeProductDesign`
- `_id`: `ObjectId`
- `designNo`: `String` (required, unique, trim, uppercase, indexed)
- `ideaId`: `ObjectId` (`ref: 'CreativeProductIdea'`, required, indexed)
- `title`: `String` (required, trim)
- `description`: `String` (trim)
- `assignedDesignerId`: `ObjectId` (`ref: 'Employee'`, default: `null`, indexed)
- `type`: `[String]` (enum items: `2d_graphic`, `2d_technical_drawing`, `3d_model`, `cad_assembly`, `electrical_design`, `other` — select all applicable)
- `designSoftware`: `[String]` (or `String`; enum: `autocad`, `solidworks`, `fusion`, `freecad`, `sketchup`, `coreldraw`, `illustrator`, `blender`, `other`)
- `registrationDate`: `Date` (default: `Date.now`)
- `dueDate`: `Date`
- `status`: `String` (enum: `draft`, `in_progress`, `submitted`, `revision_required`, `approved`, `rejected`; default: `'draft'`, indexed)
- `dimensions`: `{}`
  - `isApplicable`: `Boolean` (default: `true`)
  - `naReason`: `String` (trim — required when `isApplicable === false`)
  - `unit`: `String` (enum: `milimeter`, `centimeter`, `meter` — aligned with `UNIT_ENUM`)
  - `length`: `Number` (min: 0)
  - `width`: `Number` (min: 0)
  - `height`: `Number` (min: 0)
- `materials`: `[]`
  - `stockItemId`: `ObjectId` (`ref: 'StockItem'`, default: `null` — optional for uncataloged/experimental materials)
  - `materialName`: `String` (required, trim)
  - `notes`: `String` (trim)
- `finishingChecklists`: `[]`
  - `title`: `String` (required, trim)
  - `isChecked`: `Boolean` (default: `false`)
- `technicalRequirements`: `[String]` (trim)
- `versions`: `[]`
  - `versionNo`: `Number` (required, min: 1)
  - `sourceFiles`: `[CreativeFile]`
  - `previewFiles`: `[CreativeFile]`
  - `machineReadyFiles`: `[CreativeFile]`
  - `status`: `String` (enum: `in_review`, `approved`, `rejected`; default: `'in_review'`)
  - `submittedBy`: `ObjectId` (`ref: 'User'`)
  - `submittedAt`: `Date`
  - `reviewedBy`: `ObjectId` (`ref: 'User'`, default: `null`)
  - `reviewedAt`: `Date`
  - `reviewSummary`: `String` (trim)
- `createdBy`: `ObjectId` (`ref: 'User'`, required)
- `updatedBy`: `ObjectId` (`ref: 'User'`)
- `timestamps`: `createdAt`, `updatedAt`

---

## 3. `CreativeProductPrototype`
- `_id`: `ObjectId`
- `prototypeNo`: `String` (required, unique, trim, uppercase, indexed)
- `ideaId`: `ObjectId` (`ref: 'CreativeProductIdea'`, required, indexed)
- `designId`: `ObjectId` (`ref: 'CreativeProductDesign'`, required, indexed)
- `designVersionNo`: `Number` (required, min: 1 — targets specific version in `CreativeProductDesign.versions`)
- `plannedQuantity`: `Number` (required, min: 1)
- `estimatedStartDate`: `Date`
- `estimatedEndDate`: `Date`
- `actualStartDate`: `Date`
- `actualEndDate`: `Date`
- `billOfMaterials`: `[]`
  - `stockItemId`: `ObjectId` (`ref: 'StockItem'`, default: `null` — nullable for non-stock/new/outsourced items)
  - `materialName`: `String` (required, trim)
  - `description`: `String` (trim)
  - `unit`: `String` (required, enum: `UNIT_ENUM` from `backend/constants/inventoryEnums.js` — e.g. `pcs`, `sheet`, `meter`, `meter_square`, `gram`, `liter`, `roll`, `set`, `centimeter`, `milimeter`, `pack`, `gallon`, `box`; requires adding `kg` to `UNIT_ENUM` if kilograms are used directly)
  - `quantityPerPrototype`: `Number` (required, min: 0)
  - `wasteAllowancePercentage`: `Number` (default: 0, min: 0)
  - `requiredQuantity`: `Number` (min: 0 — `quantityPerPrototype * plannedQuantity * (1 + wasteAllowancePercentage / 100)`, rounded to valid issue unit)
  - `stockAvailability`: `String` (enum: `shortage`, `available`, `purchase_request`; default: `'shortage'`)
  - `source`: `String` (enum: `in_stock`, `purchase`, `customer_supplied`, `reuse`, `outsource`; default: `'in_stock'`)
  - `estimatedUnitCost`: `Number` (default: 0, min: 0)
  - `staffRequestId`: `ObjectId` (`ref: 'StaffRequest'`, default: `null`)
  - `purchaseRequestId`: `ObjectId` (`ref: 'PurchaseRequest'`, default: `null`)
- `status`: `String` (enum: `draft`, `in_review`, `approved`, `rejected`, `in_fabrication`, `completed`, `cancelled`; default: `'draft'`, indexed)
- `reviewedBy`: `ObjectId` (`ref: 'User'`, default: `null`)
- `reviewedAt`: `Date`
- `reviewSummary`: `String` (trim)
- `createdBy`: `ObjectId` (`ref: 'User'`, required)
- `updatedBy`: `ObjectId` (`ref: 'User'`)
- `timestamps`: `createdAt`, `updatedAt`

---

## 4. `CreativeProductFabrication`
> Modeled as one document per fabrication iteration/run (compound unique index `{ prototypeId: 1, versionNo: 1 }`), matching `DesignProof` and `ProductionRequest` patterns for clean indexing of employee tasks and machine usage.

- `_id`: `ObjectId`
- `fabricationNo`: `String` (required, unique, trim, uppercase, indexed)
- `prototypeId`: `ObjectId` (`ref: 'CreativeProductPrototype'`, required, indexed)
- `ideaId`: `ObjectId` (`ref: 'CreativeProductIdea'`, required, indexed)
- `designId`: `ObjectId` (`ref: 'CreativeProductDesign'`, required, indexed)
- `versionNo`: `Number` (required, min: 1)
- `method`: `String` (enum: `in_house`, `outsourced`, `mixed`; required)
- `machines`: `[]` (actual workshop/external equipment; manual `assembly` is tracked in `tasks` instead)
  - `machineId`: `ObjectId` (`ref: 'ProductionMachine'`, default: `null` — required for registered in-house machines, `null` if outsourced/unregistered)
  - `machineType`: `String` (enum: `MACHINE_TYPE_ENUM` from `backend/constants/operationsEnums.js` extended with `fiber_marking`, `uv_dtf`, `3d_printing`, `welding`, `other`)
  - `machineName`: `String` (trim)
- `tasks`: `[]`
  - `title`: `String` (required, trim)
  - `operationCategory`: `String` (enum: `machining`, `assembly`, `finishing`, `wiring`, `testing`, `other`; default: `'machining'`)
  - `assignedEmployeeId`: `ObjectId` (`ref: 'Employee'`, default: `null`, indexed)
  - `machineId`: `ObjectId` (`ref: 'ProductionMachine'`, default: `null`)
  - `machineName`: `String` (trim)
  - `plannedHours`: `Number` (default: 0, min: 0)
  - `actualHours`: `Number` (default: 0, min: 0)
  - `deadline`: `Date`
  - `status`: `String` (enum: `pending`, `in_progress`, `completed`, `blocked`, `cancelled`; default: `'pending'`)
  - `remarks`: `String` (trim)
- `usages`: `[]`
  - `stockItemId`: `ObjectId` (`ref: 'StockItem'`, default: `null`)
  - `materialName`: `String` (required, trim)
  - `unit`: `String` (enum: `UNIT_ENUM` from `backend/constants/inventoryEnums.js`)
  - `issuedQuantity`: `Number` (default: 0, min: 0)
  - `returnedUnusedQuantity`: `Number` (default: 0, min: 0)
  - `goodProductUsage`: `Number` (default: 0, min: 0)
  - `wasteQuantity`: `Number` (default: 0, min: 0)
  - `otherUsage`: `Number` (default: 0, min: 0)
  - `actualUnitCost`: `Number` (default: 0, min: 0)
  - `storeIssueVoucherId`: `ObjectId` (`ref: 'StoreIssueVoucher'`, default: `null`)
  - `staffReturnId`: `ObjectId` (`ref: 'StaffReturn'`, default: `null`)
  - `productionWastageId`: `ObjectId` (`ref: 'ProductionWastage'`, default: `null`)
- `status`: `String` (enum: `planned`, `in_progress`, `testing`, `rework`, `hold`, `completed`, `cancelled`; default: `'planned'`, indexed)
- `reviewedBy`: `ObjectId` (`ref: 'User'`, default: `null`)
- `reviewedAt`: `Date`
- `reviewSummary`: `String` (trim)
- `createdBy`: `ObjectId` (`ref: 'User'`, required)
- `updatedBy`: `ObjectId` (`ref: 'User'`)
- `timestamps`: `createdAt`, `updatedAt`

---

## Existing Backend Enum / Reference Updates Needed at Implementation
1. `backend/constants/inventoryEnums.js` (`UNIT_ENUM`): Add `'kg'` if kilogram BOM/usage entries are needed directly without converting to `'gram'`.
2. `backend/constants/operationsEnums.js` (`MACHINE_TYPE_ENUM`): Add `'fiber_marking'`, `'uv_dtf'`, `'3d_printing'`, `'welding'`, and `'other'` so `ProductionMachine` can register Creative Department equipment.
3. Optional cross-module links: Add optional `creativePrototypeId` / `creativeFabricationId` fields to `StaffRequest`, `PurchaseRequest`, `StaffReturn`, and `ProductionWastage` if full inventory/wastage ledger traceability is enabled for R&D prototypes.
