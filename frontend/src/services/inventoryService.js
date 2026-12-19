import api from './api';

export const STOCK_CATEGORIES = [
  { value: 'Printing Media', label: 'Printing Media (Vinyl, Flex, Canvas, Mesh)' },
  { value: 'Inks & Solvents', label: 'Inks & Solvents (Eco-solvent, UV, Sublimation)' },
  { value: 'Rigid Sheets', label: 'Rigid Sheets (Acrylic, Foam board, Forex, Alucobond)' },
  { value: 'Metals & Profiles', label: 'Metals & Profiles (Aluminum, Iron, Galvanized, Steel)' },
  { value: 'Lighting & Electronics', label: 'Lighting & Electronics (LED modules, Power supplies, Neon)' },
  { value: 'Adhesives & Tapes', label: 'Adhesives & Tapes (Double-sided, Silicon, Transfer tape)' },
  { value: 'Display Hardware', label: 'Display Hardware (Roll-ups, X-banners, Snap frames)' },
  { value: 'Paints & Finishing', label: 'Paints & Finishing (Spray paint, Primers, Clear coats)' },
  { value: 'Fasteners & Accessories', label: 'Fasteners & Accessories (Screws, Rivets, Spacers)' },
  { value: 'Workshop Tools', label: 'Workshop Tools & Consumables' },
  { value: 'Office Supplies', label: 'Office Supplies & Stationery' },
  { value: 'General Inventory', label: 'General Inventory' }
];

export const MARKETING_STOCK_CATEGORIES = [
  { value: 'Promotional Merchandise', label: 'Promotional Merchandise (T-shirts, Mugs, Pens, Caps)' },
  { value: 'Event & Booth Displays', label: 'Event & Booth Displays (Tents, Backdrops, Podiums)' },
  { value: 'Print & Brochures', label: 'Print & Brochures (Flyers, Catalogs, Business Cards)' },
  { value: 'Display Hardware', label: 'Display Hardware (Roll-ups, X-banners, Snap frames)' },
  { value: 'Signage & Banners', label: 'Signage & Banners (Campaign Banners, Flags, Posters)' },
  { value: 'Branded Packaging', label: 'Branded Packaging (Gift Bags, Boxes, Stickers)' },
  { value: 'Marketing Materials', label: 'General Marketing Materials' }
];

// Units aligned with backend inventoryEnums.js UNIT_ENUM
export const UNIT_TYPES = [
  'pcs',
  'meter_square',
  'roll',
  'meter',
  'gram',
  'liter',
  'set',
  'pack',
  'centimeter',
  'gallon',
  'box',
  'sheet',
  'milimeter'
];

// Item types aligned with backend ITEM_TYPE_ENUM
export const ITEM_TYPES = [
  { value: 'inventory', label: 'Inventory (Raw Material / Finished Stock)' },
  { value: 'consumable', label: 'Consumable' },
  { value: 'non_inventory', label: 'Non-Inventory / Supplies' },
  { value: 'asset', label: 'Fixed Asset / Tool' },
  { value: 'service', label: 'Service / Subcontracted' }
];

export const STOCK_STATUS_LIST = [
  { value: 'in_stock', label: 'In Stock' },
  { value: 'low_stock', label: 'Low Stock' },
  { value: 'out_of_stock', label: 'Out of Stock' },
  { value: 'overstock', label: 'Overstock' },
  { value: 'discontinued', label: 'Discontinued' }
];

export const inventoryService = {
  // Stock Items
  getStockItems: async (params = {}) => (await api.get('/inventory/items', { params })).data,
  getStockItemById: async (id) => (await api.get(`/inventory/items/${id}`)).data,
  createStockItem: async (data) => (await api.post('/inventory/items', data)).data,
  updateStockItem: async (id, data) => (await api.put(`/inventory/items/${id}`, data)).data,
  deleteStockItem: async (id) => (await api.delete(`/inventory/items/${id}`)).data,

  // Stock Balances & Movements
  getStockBalances: async (params = {}) => (await api.get('/inventory/balances', { params })).data,
  deleteStockBalance: async (id) => (await api.delete(`/inventory/balances/${id}`)).data,
  getStockMovements: async (params = {}) => (await api.get('/inventory/movements', { params })).data,
  deleteStockMovement: async (id) => (await api.delete(`/inventory/movements/${id}`)).data,

  // Warehouses & Locations
  getWarehouses: async (params = {}) => (await api.get('/inventory/warehouses', { params })).data,
  createWarehouse: async (data) => (await api.post('/inventory/warehouses', data)).data,
  updateWarehouse: async (id, data) => (await api.put(`/inventory/warehouses/${id}`, data)).data,
  deleteWarehouse: async (id) => (await api.delete(`/inventory/warehouses/${id}`)).data,

  getLocations: async (params = {}) => (await api.get('/inventory/locations', { params })).data,
  createLocation: async (data) => (await api.post('/inventory/locations', data)).data,
  updateLocation: async (id, data) => (await api.put(`/inventory/locations/${id}`, data)).data,
  deleteLocation: async (id) => (await api.delete(`/inventory/locations/${id}`)).data,

  // Units of Measure
  getUnitsOfMeasure: async (params = {}) => (await api.get('/inventory/units', { params })).data,
  createUnitOfMeasure: async (data) => (await api.post('/inventory/units', data)).data,

  // Adjustments & Transfers
  getStockAdjustments: async (params = {}) => (await api.get('/inventory/adjustments', { params })).data,
  createStockAdjustment: async (data) => (await api.post('/inventory/adjustments', data)).data,
  approveStockAdjustment: async (id) => (await api.put(`/inventory/adjustments/${id}/approve`)).data,
  rejectStockAdjustment: async (id, data = {}) => (await api.put(`/inventory/adjustments/${id}/reject`, data)).data,
  deleteStockAdjustment: async (id) => (await api.delete(`/inventory/adjustments/${id}`)).data,

  getStockTransfers: async (params = {}) => (await api.get('/inventory/transfers', { params })).data,
  createStockTransfer: async (data) => (await api.post('/inventory/transfers', data)).data,
  approveStockTransfer: async (id) => (await api.put(`/inventory/transfers/${id}/approve`)).data,
  rejectStockTransfer: async (id, data = {}) => (await api.put(`/inventory/transfers/${id}/reject`, data)).data,
  receiveStockTransfer: async (id, data = {}) => (await api.put(`/inventory/transfers/${id}/receive`, data)).data,
  deleteStockTransfer: async (id) => (await api.delete(`/inventory/transfers/${id}`)).data,

  // Stock Counts & Audits
  getStockCounts: async (params = {}) => (await api.get('/inventory/counts', { params })).data,
  createStockCount: async (data) => (await api.post('/inventory/counts', data)).data,
  reconcileStockCount: async (id, data = {}) => (await api.put(`/inventory/counts/${id}/reconcile`, data)).data,
  cancelStockCount: async (id, data = {}) => (await api.put(`/inventory/counts/${id}/cancel`, data)).data,
  deleteStockCount: async (id) => (await api.delete(`/inventory/counts/${id}`)).data,

  // Asset Management
  getAssets: async (params = {}) => (await api.get('/inventory/assets', { params })).data,
  getAssetById: async (id) => (await api.get(`/inventory/assets/${id}`)).data,
  createAsset: async (data) => (await api.post('/inventory/assets', data)).data,
  updateAsset: async (id, data) => (await api.put(`/inventory/assets/${id}`, data)).data,
  getAssetMaintenances: async (params = {}) => (await api.get('/inventory/assets/maintenance/list', { params })).data,
  createAssetMaintenance: async (data) => (await api.post('/inventory/assets/maintenance', data)).data,

  // End of Day Reports
  getEndOfDayReports: async (params = {}) => (await api.get('/inventory/eod-reports', { params })).data,
  generateEndOfDayReport: async (data) => (await api.post('/inventory/eod-reports', data)).data,

  // Store Configuration
  getStoreConfig: async () => (await api.get('/inventory/store-config')).data,
  updateStoreConfig: async (data) => (await api.put('/inventory/store-config', data)).data
};

export default inventoryService;
