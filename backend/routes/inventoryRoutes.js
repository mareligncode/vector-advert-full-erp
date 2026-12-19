import express from 'express';
import {
  getStockItems,
  getStockItemById,
  createStockItem,
  updateStockItem,
  deleteStockItem,
  getStockBalances,
  deleteStockBalance,
  getStockMovements,
  deleteStockMovement,
  getWarehouses,
  createWarehouse,
  updateWarehouse,
  deleteWarehouse,
  getWarehouseLocations,
  createWarehouseLocation,
  updateWarehouseLocation,
  deleteWarehouseLocation,
  getUnitsOfMeasure,
  createUnitOfMeasure,
  getStockAdjustments,
  createStockAdjustment,
  approveStockAdjustment,
  rejectStockAdjustment,
  deleteStockAdjustment,
  getStockTransfers,
  createStockTransfer,
  approveStockTransfer,
  rejectStockTransfer,
  receiveStockTransfer,
  deleteStockTransfer,
  getStockCounts,
  createStockCount,
  reconcileStockCount,
  cancelStockCount,
  deleteStockCount,
  getAssetRegisters,
  getAssetRegisterById,
  createAssetRegister,
  updateAssetRegister,
  getAssetMaintenances,
  createAssetMaintenance,
  getEndOfDayReports,
  generateEndOfDayReport,
  deleteEndOfDayReport,
  getStoreConfig,
  updateStoreConfig
} from '../controllers/inventoryController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';
import { ROLES, MANAGEMENT_ROLES, STORE_MARKETING_ROLES } from '../constants/roles.js';

const router = express.Router();

router.use(protect);

// Stock Items
router.get('/items', getStockItems);
router.get('/items/:id', getStockItemById);
router.post(
  '/items',
  authorizeRoles(ROLES.STOREKEEPER, ROLES.PURCHASING, ...MANAGEMENT_ROLES, ...STORE_MARKETING_ROLES),
  createStockItem
);
router.put(
  '/items/:id',
  authorizeRoles(ROLES.STOREKEEPER, ROLES.PURCHASING, ...MANAGEMENT_ROLES, ...STORE_MARKETING_ROLES),
  updateStockItem
);
router.delete(
  '/items/:id',
  authorizeRoles(...MANAGEMENT_ROLES),
  deleteStockItem
);

// Stock Balances & Movements
router.get('/balances', getStockBalances);
router.delete('/balances/:id', authorizeRoles(...MANAGEMENT_ROLES), deleteStockBalance);
router.get('/movements', getStockMovements);
router.delete('/movements/:id', authorizeRoles(...MANAGEMENT_ROLES), deleteStockMovement);

// Warehouses & Locations
router.get('/warehouses', getWarehouses);
router.post('/warehouses', authorizeRoles(...MANAGEMENT_ROLES), createWarehouse);
router.put('/warehouses/:id', authorizeRoles(...MANAGEMENT_ROLES), updateWarehouse);
router.delete('/warehouses/:id', authorizeRoles(...MANAGEMENT_ROLES), deleteWarehouse);
router.get('/locations', getWarehouseLocations);
router.post(
  '/locations',
  authorizeRoles(ROLES.STOREKEEPER, ...MANAGEMENT_ROLES),
  createWarehouseLocation
);
router.put(
  '/locations/:id',
  authorizeRoles(ROLES.STOREKEEPER, ...MANAGEMENT_ROLES),
  updateWarehouseLocation
);
router.delete('/locations/:id', authorizeRoles(...MANAGEMENT_ROLES), deleteWarehouseLocation);

// Units of Measure
router.get('/units', getUnitsOfMeasure);
router.post('/units', authorizeRoles(...MANAGEMENT_ROLES), createUnitOfMeasure);

// Adjustments & Transfers
router.get('/adjustments', getStockAdjustments);
router.post(
  '/adjustments',
  authorizeRoles(ROLES.STOREKEEPER, ...MANAGEMENT_ROLES),
  createStockAdjustment
);
router.put(
  '/adjustments/:id/approve',
  authorizeRoles(...MANAGEMENT_ROLES),
  approveStockAdjustment
);
router.put(
  '/adjustments/:id/reject',
  authorizeRoles(...MANAGEMENT_ROLES),
  rejectStockAdjustment
);
router.delete('/adjustments/:id', authorizeRoles(...MANAGEMENT_ROLES), deleteStockAdjustment);

router.get('/transfers', getStockTransfers);
router.post(
  '/transfers',
  authorizeRoles(ROLES.STOREKEEPER, ...MANAGEMENT_ROLES),
  createStockTransfer
);
router.put(
  '/transfers/:id/approve',
  authorizeRoles(...MANAGEMENT_ROLES),
  approveStockTransfer
);
router.put(
  '/transfers/:id/reject',
  authorizeRoles(...MANAGEMENT_ROLES),
  rejectStockTransfer
);
router.put(
  '/transfers/:id/receive',
  authorizeRoles(ROLES.STOREKEEPER, ...MANAGEMENT_ROLES),
  receiveStockTransfer
);
router.delete('/transfers/:id', authorizeRoles(...MANAGEMENT_ROLES), deleteStockTransfer);

// Stock Counting & Audits
router.get('/counts', getStockCounts);
router.post(
  '/counts',
  authorizeRoles(ROLES.STOREKEEPER, ...MANAGEMENT_ROLES),
  createStockCount
);
router.put(
  '/counts/:id/reconcile',
  authorizeRoles(...MANAGEMENT_ROLES),
  reconcileStockCount
);
router.put(
  '/counts/:id/cancel',
  authorizeRoles(...MANAGEMENT_ROLES),
  cancelStockCount
);
router.delete('/counts/:id', authorizeRoles(...MANAGEMENT_ROLES), deleteStockCount);

// Asset Management
router.get('/assets', getAssetRegisters);
router.get('/assets/:id', getAssetRegisterById);
router.post('/assets', authorizeRoles(...MANAGEMENT_ROLES), createAssetRegister);
router.put('/assets/:id', authorizeRoles(...MANAGEMENT_ROLES), updateAssetRegister);
router.get('/assets/maintenance/list', getAssetMaintenances);
router.post(
  '/assets/maintenance',
  authorizeRoles(ROLES.STOREKEEPER, ...MANAGEMENT_ROLES),
  createAssetMaintenance
);

// End of Day Reports
router.get('/eod-reports', getEndOfDayReports);
router.post(
  '/eod-reports',
  authorizeRoles(ROLES.STOREKEEPER, ...MANAGEMENT_ROLES),
  generateEndOfDayReport
);
router.delete('/eod-reports/:id', authorizeRoles(...MANAGEMENT_ROLES), deleteEndOfDayReport);

// Store Configuration (Auto Purchase Request Toggle)
router.get(
  '/store-config',
  authorizeRoles(ROLES.STOREKEEPER, ROLES.PURCHASING, ...MANAGEMENT_ROLES),
  getStoreConfig
);
router.put(
  '/store-config',
  authorizeRoles(ROLES.STOREKEEPER, ...MANAGEMENT_ROLES),
  updateStoreConfig
);

export default router;
