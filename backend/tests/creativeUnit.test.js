import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import CreativeProductIdea from '../models/CreativeProductIdea.js';
import CreativeProductDesign from '../models/CreativeProductDesign.js';
import CreativeProductPrototype, { computeBomRequiredQuantity } from '../models/CreativeProductPrototype.js';
import CreativeProductFabrication from '../models/CreativeProductFabrication.js';
import StaffRequest from '../models/StaffRequest.js';
import PurchaseRequest from '../models/PurchaseRequest.js';
import StaffReturn from '../models/StaffReturn.js';
import ProductionWastage from '../models/ProductionWastage.js';
import { UNIT_ENUM } from '../constants/inventoryEnums.js';
import { MACHINE_TYPE_ENUM } from '../constants/operationsEnums.js';
import { ROLES } from '../constants/roles.js';
import {
  CREATIVE_ACCESS_ROLES,
  CREATIVE_MAKER_ROLES,
  CREATIVE_REVIEW_ROLES,
  CREATIVE_STOCK_ROLES,
  CREATIVE_TASK_WORKER_ROLES
} from '../routes/creativeRoutes.js';

async function runUnitTests() {
  console.log('Running Creative Department Unit & Schema Tests...');

  const dummyId = new mongoose.Types.ObjectId();

  // 1. RBAC Verification
  assert.equal(CREATIVE_ACCESS_ROLES.includes(ROLES.CAO), false, 'CAO must not access Creative routes');
  assert.equal(CREATIVE_MAKER_ROLES.includes(ROLES.CAO), false);
  assert.equal(CREATIVE_REVIEW_ROLES.includes(ROLES.CAO), false);
  assert.ok(CREATIVE_ACCESS_ROLES.includes(ROLES.DESIGNER));
  assert.ok(CREATIVE_ACCESS_ROLES.includes(ROLES.EMPLOYEE));
  assert.ok(CREATIVE_STOCK_ROLES.includes(ROLES.STOREKEEPER));
  assert.ok(CREATIVE_STOCK_ROLES.includes(ROLES.PURCHASING));
  assert.ok(CREATIVE_TASK_WORKER_ROLES.includes(ROLES.EMPLOYEE));
  assert.equal(CREATIVE_REVIEW_ROLES.includes(ROLES.DESIGNER), false, 'Designer should not self-approve reviews');

  // 2. Shared Enum Extensions
  assert.ok(UNIT_ENUM.includes('kg'), 'UNIT_ENUM must include kg');
  for (const mt of ['fiber_marking', 'uv_dtf', '3d_printing', 'welding', 'other']) {
    assert.ok(MACHINE_TYPE_ENUM.includes(mt), `MACHINE_TYPE_ENUM must include ${mt}`);
  }

  // 3. BOM Required Quantity Calculation
  assert.equal(
    computeBomRequiredQuantity({
      quantityPerPrototype: 1.5,
      plannedQuantity: 3,
      wasteAllowancePercentage: 10,
      unit: 'sheet'
    }),
    5, // 1.5 * 3 * 1.1 = 4.95 -> ceil 5 for discrete issue unit 'sheet'
    'Discrete unit sheet should round up to whole issue unit'
  );
  assert.equal(
    computeBomRequiredQuantity({
      quantityPerPrototype: 1.2,
      plannedQuantity: 2,
      wasteAllowancePercentage: 10,
      unit: 'kg'
    }),
    2.64, // 1.2 * 2 * 1.1 = 2.64
    'Continuous unit kg should preserve fractional precision'
  );

  // 4. CreativeProductIdea Validation
  const idea = new CreativeProductIdea({
    ideaNo: 'CPI-2026-0001',
    productName: 'Smart LED Totem',
    productCategory: 'smart_products',
    type: 'new_product',
    source: 'employee_idea',
    description: 'Interactive indoor LED directory totem',
    createdBy: dummyId
  });
  await idea.validate();
  assert.equal(idea.status, 'in_review');

  // 5. CreativeProductDesign Validation & File Schema
  const design = new CreativeProductDesign({
    designNo: 'CPD-2026-0001',
    ideaId: idea._id,
    title: 'Smart LED Totem v1 CAD',
    type: ['3d_model', 'electrical_design'],
    designSoftware: ['solidworks', 'illustrator'],
    dimensions: { isApplicable: true, unit: 'centimeter', length: 60, width: 40, height: 180 },
    materials: [{ stockItemId: dummyId, materialName: 'Clear Acrylic 5mm' }],
    finishingChecklists: [{ title: 'Diamond polish edges', isChecked: false }],
    versions: [
      {
        versionNo: 1,
        previewFiles: [
          {
            label: 'Front Render',
            fileName: 'render.png',
            fileUrl: '/uploads/creative/render.png',
            fileSize: 204800,
            mimeType: 'image/png'
          }
        ]
      }
    ],
    createdBy: dummyId
  });
  await design.validate();
  assert.equal(design.status, 'draft');

  // 6. CreativeProductPrototype Validation & pre-validate BOM auto-calc
  const prototype = new CreativeProductPrototype({
    prototypeNo: 'CPP-2026-0001',
    ideaId: idea._id,
    designId: design._id,
    designVersionNo: 1,
    plannedQuantity: 2,
    billOfMaterials: [
      {
        stockItemId: dummyId,
        materialName: 'Acrylic Sheet 5mm',
        unit: 'sheet',
        quantityPerPrototype: 1.2,
        wasteAllowancePercentage: 10,
        source: 'in_stock'
      },
      {
        materialName: 'Powder Coat Paint',
        unit: 'kg',
        quantityPerPrototype: 0.75,
        wasteAllowancePercentage: 20,
        source: 'purchase'
      }
    ],
    createdBy: dummyId
  });
  await prototype.validate();
  assert.equal(prototype.billOfMaterials[0].requiredQuantity, 3); // ceil(1.2 * 2 * 1.1 = 2.64) = 3
  assert.equal(prototype.billOfMaterials[1].requiredQuantity, 1.8); // 0.75 * 2 * 1.2 = 1.8

  // Reject invalid unit on BOM
  const badProto = new CreativeProductPrototype({
    prototypeNo: 'CPP-2026-0002',
    ideaId: idea._id,
    designId: design._id,
    designVersionNo: 1,
    plannedQuantity: 1,
    billOfMaterials: [{ materialName: 'Invalid', unit: 'm²', quantityPerPrototype: 1 }],
    createdBy: dummyId
  });
  await assert.rejects(() => badProto.validate(), /is not a valid enum value/);

  // 7. CreativeProductFabrication Validation
  const fabrication = new CreativeProductFabrication({
    fabricationNo: 'CPF-2026-0001',
    prototypeId: prototype._id,
    ideaId: idea._id,
    designId: design._id,
    versionNo: 1,
    method: 'in_house',
    machines: [{ machineId: dummyId, machineType: '3d_printing', machineName: 'Prusa XL' }],
    tasks: [
      {
        title: 'Assemble housing & wire LEDs',
        operationCategory: 'assembly',
        assignedEmployeeId: dummyId,
        plannedHours: 4,
        status: 'pending'
      }
    ],
    usages: [
      {
        stockItemId: dummyId,
        materialName: 'Acrylic Sheet 5mm',
        unit: 'sheet',
        issuedQuantity: 3,
        returnedUnusedQuantity: 0,
        goodProductUsage: 2.5,
        wasteQuantity: 0.5,
        actualUnitCost: 3500
      }
    ],
    createdBy: dummyId
  });
  await fabrication.validate();
  assert.equal(fabrication.status, 'planned');

  // 8. Verify additive cross-module ref fields exist on existing schemas
  assert.ok(StaffRequest.schema.path('creativePrototypeId'), 'StaffRequest should have creativePrototypeId');
  assert.ok(PurchaseRequest.schema.path('creativePrototypeId'), 'PurchaseRequest should have creativePrototypeId');
  assert.ok(StaffReturn.schema.path('creativeFabricationId'), 'StaffReturn should have creativeFabricationId');
  assert.ok(ProductionWastage.schema.path('creativeFabricationId'), 'ProductionWastage should have creativeFabricationId');

  console.log('All Creative Department Unit & Schema Tests PASSED!');
}

runUnitTests().catch((err) => {
  console.error('Unit test failure:', err);
  process.exit(1);
});
