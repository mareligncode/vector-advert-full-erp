import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import assert from 'node:assert/strict';
import creativeRoutes from '../routes/creativeRoutes.js';
import User from '../models/User.js';
import Employee from '../models/Employee.js';
import Warehouse from '../models/Warehouse.js';
import StockItem from '../models/StockItem.js';
import StockBalance from '../models/StockBalance.js';
import ProductionMachine from '../models/ProductionMachine.js';
import StaffRequest from '../models/StaffRequest.js';
import PurchaseRequest from '../models/PurchaseRequest.js';
import { ROLES } from '../constants/roles.js';
import { generateToken } from '../middleware/authMiddleware.js';

const PORT = 5098;
const BASE_URL = `http://localhost:${PORT}/api/creative`;

async function request(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function createActor(role, idx) {
  const ts = Date.now();
  const user = await User.create({
    email: `creative_test_${role}_${idx}_${ts}@vector.test`,
    password: 'TestPassword123!',
    roles: [role],
    accountStatus: 'active'
  });
  const employee = await Employee.create({
    user: user._id,
    employeeNumber: `EMP-CR-${idx}-${ts}`,
    name: { first: 'Creative', last: role.toUpperCase() },
    email: user.email,
    primaryPhone: `+25191122000${idx}`,
    department: 'Creative',
    jobTitle: role
  });
  return { user, employee, token: generateToken(user._id) };
}

async function runIntegrationTests() {
  console.log('Starting Creative Department Integration Tests...');

  const mongoURI = 'mongodb://127.0.0.1:27017/vector_advert_creative_test';
  await mongoose.connect(mongoURI);
  await mongoose.connection.dropDatabase();

  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use('/api/creative', creativeRoutes);

  const server = app.listen(PORT);

  try {
    const coo = await createActor(ROLES.COO, 1);
    const cao = await createActor(ROLES.CAO, 2);
    const designer = await createActor(ROLES.DESIGNER, 3);
    const worker = await createActor(ROLES.EMPLOYEE, 4);
    const otherWorker = await createActor(ROLES.EMPLOYEE, 5);

    // Seed Warehouse, StockItems, StockBalance, and ProductionMachine
    const warehouse = await Warehouse.create({
      code: 'WH-CR-01',
      name: 'Main Creative Store'
    });

    const acrylicItem = await StockItem.create({
      code: 'MAT-ACR-5MM',
      name: 'Cast Acrylic Sheet 5mm',
      category: 'Acrylic',
      itemType: 'inventory',
      unit: 'sheet',
      baseUnit: 'sheet',
      unitCost: 4200,
      averageUnitCost: 4200,
      defaultWarehouseId: warehouse._id
    });

    const ledItem = await StockItem.create({
      code: 'MAT-LED-MOD',
      name: '12V Waterproof LED Module',
      category: 'Lighting',
      itemType: 'inventory',
      unit: 'pcs',
      baseUnit: 'pcs',
      unitCost: 45,
      averageUnitCost: 45,
      defaultWarehouseId: warehouse._id
    });

    // Sufficient acrylic (10 sheets available), insufficient LEDs (2 pcs available)
    await StockBalance.create({
      stockItemId: acrylicItem._id,
      warehouseId: warehouse._id,
      balanceQuantity: 10,
      balanceTotalQuantity: 10,
      availableQuantity: 10,
      availableTotalQuantity: 10
    });
    await StockBalance.create({
      stockItemId: ledItem._id,
      warehouseId: warehouse._id,
      balanceQuantity: 2,
      balanceTotalQuantity: 2,
      availableQuantity: 2,
      availableTotalQuantity: 2
    });

    const printer3d = await ProductionMachine.create({
      machineCode: 'MCH-3DP-01',
      machineName: 'Industrial 3D Printer',
      machineType: '3d_printing',
      bedDimensions: { bedWidthCm: 40, bedLengthCm: 40, zAxisClearanceMm: 400 },
      hourlyCostRateETB: 250
    });

    // 1. RBAC: CAO blocked
    const caoRes = await request('/dashboard', { token: cao.token });
    assert.equal(caoRes.status, 403, 'CAO must be forbidden from Creative routes');

    // 2. Employee submits an idea; Designer cannot approve; COO approves
    const ideaRes = await request('/ideas', {
      method: 'POST',
      token: worker.token,
      body: {
        productName: 'Modular Desk Lightbox',
        productCategory: 'led_lighting',
        type: 'new_product',
        source: 'employee_idea',
        description: 'Compact illuminated desk sign',
        referenceLinks: ['https://example.com/ref1']
      }
    });
    assert.equal(ideaRes.status, 201);
    const ideaId = ideaRes.data.data._id;
    assert.match(ideaRes.data.data.ideaNo, /^CPI-\d{4}-\d{4}$/);

    // Creating a design before idea approval must fail (409)
    const unapprovedDesignAttempt = await request('/designs', {
      method: 'POST',
      token: designer.token,
      body: { ideaId, title: 'Premature Design' }
    });
    assert.equal(unapprovedDesignAttempt.status, 409);

    // Designer cannot review idea
    const designerReviewAttempt = await request(`/ideas/${ideaId}/review`, {
      method: 'POST',
      token: designer.token,
      body: { status: 'approved', reviewSummary: 'Self check' }
    });
    assert.equal(designerReviewAttempt.status, 403);

    // COO approves idea
    const ideaReviewRes = await request(`/ideas/${ideaId}/review`, {
      method: 'POST',
      token: coo.token,
      body: { status: 'approved', reviewSummary: 'Strong market fit' }
    });
    assert.equal(ideaReviewRes.status, 200);
    assert.equal(ideaReviewRes.data.data.status, 'approved');

    // 3. Designer creates design, toggles checklist, uploads version; COO approves version
    const designRes = await request('/designs', {
      method: 'POST',
      token: designer.token,
      body: {
        ideaId,
        title: 'Modular Desk Lightbox CAD',
        assignedDesignerId: designer.employee._id,
        type: ['3d_model', '2d_technical_drawing'],
        designSoftware: ['solidworks', 'illustrator'],
        dimensions: { isApplicable: true, unit: 'centimeter', length: 30, width: 10, height: 15 },
        materials: [{ stockItemId: acrylicItem._id, materialName: acrylicItem.name }],
        finishingChecklists: [{ title: 'Diffuser fit test', isChecked: false }],
        technicalRequirements: ['IP65 rated 12V wiring']
      }
    });
    assert.equal(designRes.status, 201);
    const designId = designRes.data.data._id;
    const checklistId = designRes.data.data.finishingChecklists[0]._id;

    const checklistRes = await request(`/designs/${designId}/checklists/${checklistId}`, {
      method: 'PATCH',
      token: designer.token,
      body: { isChecked: true }
    });
    assert.equal(checklistRes.status, 200);
    assert.equal(checklistRes.data.data.finishingChecklists[0].isChecked, true);

    const versionRes = await request(`/designs/${designId}/versions`, {
      method: 'POST',
      token: designer.token,
      body: {
        sourceFiles: [{ label: 'STEP CAD', url: '/uploads/cad/box.step', size: 12000, mimeType: 'application/step' }],
        previewFiles: [{ label: 'Render', fileUrl: '/uploads/cad/box.png', fileSize: 45000, mimeType: 'image/png' }],
        machineReadyFiles: [{ label: 'Laser Cut', fileUrl: '/uploads/cad/box.dxf', fileSize: 8000, mimeType: 'application/dxf' }]
      }
    });
    assert.equal(versionRes.status, 201);
    assert.equal(versionRes.data.data.versions.length, 1);
    assert.equal(versionRes.data.data.versions[0].previewFiles[0].fileUrl, '/uploads/cad/box.png');

    const versionReviewRes = await request(`/designs/${designId}/versions/1/review`, {
      method: 'POST',
      token: coo.token,
      body: { status: 'approved', reviewSummary: 'Ready for prototyping' }
    });
    assert.equal(versionReviewRes.status, 200);
    assert.equal(versionReviewRes.data.data.status, 'approved');

    // 4. Prototype creation, BOM math, StockBalance check, material requisitions & approval
    const protoRes = await request('/prototypes', {
      method: 'POST',
      token: designer.token,
      body: {
        designId,
        designVersionNo: 1,
        plannedQuantity: 2,
        billOfMaterials: [
          {
            stockItemId: acrylicItem._id,
            materialName: acrylicItem.name,
            unit: 'sheet',
            quantityPerPrototype: 1,
            wasteAllowancePercentage: 10,
            source: 'in_stock'
          },
          {
            stockItemId: ledItem._id,
            materialName: ledItem.name,
            unit: 'pcs',
            quantityPerPrototype: 5,
            wasteAllowancePercentage: 0,
            source: 'in_stock'
          }
        ]
      }
    });
    assert.equal(protoRes.status, 201);
    const protoId = protoRes.data.data._id;
    // Acrylic: 1 * 2 * 1.1 = 2.2 -> ceil = 3 sheets; LEDs: 5 * 2 = 10 pcs
    assert.equal(protoRes.data.data.billOfMaterials[0].requiredQuantity, 3);
    assert.equal(protoRes.data.data.billOfMaterials[1].requiredQuantity, 10);

    const stockCheckRes = await request(`/prototypes/${protoId}/check-stock`, {
      method: 'POST',
      token: designer.token,
      body: { warehouseId: warehouse._id }
    });
    assert.equal(stockCheckRes.status, 200);
    assert.equal(stockCheckRes.data.data.prototype.billOfMaterials[0].stockAvailability, 'available');
    assert.equal(stockCheckRes.data.data.prototype.billOfMaterials[1].stockAvailability, 'shortage');

    // COO approves prototype
    const protoReviewRes = await request(`/prototypes/${protoId}/review`, {
      method: 'POST',
      token: coo.token,
      body: { status: 'approved', reviewSummary: 'Proceed to material requisition and build' }
    });
    assert.equal(protoReviewRes.status, 200);

    // Request materials: generates StaffRequest for acrylic & PurchaseRequest for LED shortage (8 pcs)
    const reqMatRes = await request(`/prototypes/${protoId}/request-materials`, {
      method: 'POST',
      token: designer.token,
      body: { warehouseId: warehouse._id }
    });
    assert.equal(reqMatRes.status, 201);
    assert.ok(reqMatRes.data.data.staffRequest, 'StaffRequest should be created for in-stock BOM items');
    assert.ok(reqMatRes.data.data.purchaseRequest, 'PurchaseRequest should be created for BOM shortages');
    assert.equal(reqMatRes.data.data.purchaseRequest.items[0].quantity, 8); // 10 required - 2 available

    const srCount = await StaffRequest.countDocuments({ creativePrototypeId: protoId });
    const prCount = await PurchaseRequest.countDocuments({ creativePrototypeId: protoId });
    assert.equal(srCount, 1);
    assert.equal(prCount, 1);

    // 5. Fabrication run creation, employee task scoping, usage update & completion review
    const fabRes = await request('/fabrications', {
      method: 'POST',
      token: designer.token,
      body: {
        prototypeId: protoId,
        method: 'in_house',
        machines: [{ machineId: printer3d._id }],
        tasks: [
          {
            title: '3D Print Base Frame',
            operationCategory: 'machining',
            assignedEmployeeId: worker.employee._id,
            machineId: printer3d._id,
            plannedHours: 3
          },
          {
            title: 'Wire LEDs & Assemble',
            operationCategory: 'assembly',
            assignedEmployeeId: worker.employee._id,
            plannedHours: 2
          }
        ]
      }
    });
    assert.equal(fabRes.status, 201);
    const fabId = fabRes.data.data._id;
    const taskId = fabRes.data.data.tasks[0]._id;
    assert.equal(fabRes.data.data.versionNo, 1);
    assert.equal(fabRes.data.data.machines[0].machineType, '3d_printing');

    // Other unassigned employee cannot update worker's task
    const otherTaskAttempt = await request(`/fabrications/${fabId}/tasks/${taskId}`, {
      method: 'PATCH',
      token: otherWorker.token,
      body: { status: 'completed', actualHours: 3 }
    });
    assert.equal(otherTaskAttempt.status, 403);

    // Assigned employee updates their own task
    const workerTaskRes = await request(`/fabrications/${fabId}/tasks/${taskId}`, {
      method: 'PATCH',
      token: worker.token,
      body: { status: 'completed', actualHours: 2.5, remarks: 'Printed cleanly' }
    });
    assert.equal(workerTaskRes.status, 200);
    assert.equal(workerTaskRes.data.data.tasks[0].status, 'completed');

    // Record material usages
    const usageRes = await request(`/fabrications/${fabId}/usages`, {
      method: 'PUT',
      token: designer.token,
      body: {
        usages: [
          {
            stockItemId: acrylicItem._id,
            materialName: acrylicItem.name,
            unit: 'sheet',
            issuedQuantity: 3,
            returnedUnusedQuantity: 1,
            goodProductUsage: 1.8,
            wasteQuantity: 0.2,
            actualUnitCost: 4200
          }
        ]
      }
    });
    assert.equal(usageRes.status, 200);
    assert.equal(usageRes.data.data.usages[0].goodProductUsage, 1.8);

    // COO reviews fabrication as completed -> parent prototype transitions to completed
    const fabReviewRes = await request(`/fabrications/${fabId}/review`, {
      method: 'POST',
      token: coo.token,
      body: { status: 'completed', reviewSummary: 'Prototype verified and passed QC' }
    });
    assert.equal(fabReviewRes.status, 200);
    assert.equal(fabReviewRes.data.data.status, 'completed');

    const updatedProtoRes = await request(`/prototypes/${protoId}`, { token: coo.token });
    assert.equal(updatedProtoRes.status, 200);
    assert.equal(updatedProtoRes.data.data.status, 'completed');

    // 6. Dashboard summary
    const dashRes = await request('/dashboard', { token: coo.token });
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.data.data.ideas.approved, 1);
    assert.equal(dashRes.data.data.designs.approved, 1);
    assert.equal(dashRes.data.data.prototypes.completed, 1);
    assert.equal(dashRes.data.data.fabrications.completed, 1);

    console.log('All Creative Department Integration Tests PASSED!');
  } finally {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    server.close();
  }
}

runIntegrationTests().catch((err) => {
  console.error('Integration test failure:', err);
  process.exit(1);
});
