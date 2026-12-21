import api, { API_BASE_URL } from './api';

const unwrap = (res) => res.data;

export const CREATIVE_PRODUCT_CATEGORIES = [
  { value: 'advertising_signage', label: 'Advertising & Signage' },
  { value: 'led_lighting', label: 'LED & Lighting' },
  { value: 'acrylic', label: 'Acrylic' },
  { value: 'metal_fabrication', label: 'Metal Fabrication' },
  { value: 'wood_mdf', label: 'Wood & MDF' },
  { value: '3d_printed_products', label: '3D Printed Products' },
  { value: 'uv_printed_products', label: 'UV Printed Products' },
  { value: 'exhibition_displays', label: 'Exhibition & Displays' },
  { value: 'corporate_gifts', label: 'Corporate Gifts' },
  { value: 'interior_decoration', label: 'Interior Decoration' },
  { value: 'smart_products', label: 'Smart Products' },
  { value: 'other', label: 'Other' }
];

export const CREATIVE_IDEA_TYPES = [
  { value: 'new_product', label: 'New Product' },
  { value: 'existing_product_improvement', label: 'Existing Product Improvement' },
  { value: 'import_substitution', label: 'Import Substitution' },
  { value: 'customization', label: 'Customization' },
  { value: 'cost_reduction', label: 'Cost Reduction' },
  { value: 'other', label: 'Other' }
];

export const CREATIVE_IDEA_SOURCES = [
  { value: 'employee_idea', label: 'Employee Idea' },
  { value: 'customer_request', label: 'Customer Request' },
  { value: 'market_observation', label: 'Market Observation' },
  { value: 'competitor_reference', label: 'Competitor Reference' },
  { value: 'online_inspiration', label: 'Online Inspiration' },
  { value: 'other', label: 'Other' }
];

export const CREATIVE_IDEA_STATUSES = ['draft', 'in_review', 'approved', 'rejected'];

export const CREATIVE_DESIGN_TYPES = [
  { value: '2d_graphic', label: '2D Graphic' },
  { value: '2d_technical_drawing', label: '2D Technical Drawing' },
  { value: '3d_model', label: '3D Model' },
  { value: 'cad_assembly', label: 'CAD Assembly' },
  { value: 'electrical_design', label: 'Electrical Design' },
  { value: 'other', label: 'Other' }
];

export const CREATIVE_DESIGN_SOFTWARE = [
  { value: 'autocad', label: 'AutoCAD' },
  { value: 'solidworks', label: 'SolidWorks' },
  { value: 'fusion', label: 'Fusion' },
  { value: 'freecad', label: 'FreeCAD' },
  { value: 'sketchup', label: 'SketchUp' },
  { value: 'coreldraw', label: 'CorelDRAW' },
  { value: 'illustrator', label: 'Illustrator' },
  { value: 'blender', label: 'Blender' },
  { value: 'other', label: 'Other' }
];

export const CREATIVE_DESIGN_STATUSES = [
  'draft',
  'in_progress',
  'submitted',
  'revision_required',
  'approved',
  'rejected'
];

export const CREATIVE_VERSION_STATUSES = ['in_review', 'approved', 'rejected'];

export const CREATIVE_DIMENSION_UNITS = [
  { value: 'milimeter', label: 'mm (Milimeter)' },
  { value: 'centimeter', label: 'cm (Centimeter)' },
  { value: 'meter', label: 'm (Meter)' }
];

export const CREATIVE_UNIT_TYPES = [
  'pcs',
  'sheet',
  'meter',
  'meter_square',
  'kg',
  'gram',
  'liter',
  'roll',
  'set',
  'centimeter',
  'milimeter',
  'pack',
  'gallon',
  'box'
];

export const CREATIVE_BOM_SOURCES = [
  { value: 'in_stock', label: 'In Stock' },
  { value: 'purchase', label: 'Purchase' },
  { value: 'customer_supplied', label: 'Customer Supplied' },
  { value: 'reuse', label: 'Reuse' },
  { value: 'outsource', label: 'Outsource' }
];

export const CREATIVE_PROTOTYPE_STATUSES = [
  'draft',
  'in_review',
  'approved',
  'rejected',
  'in_fabrication',
  'completed',
  'cancelled'
];

export const CREATIVE_FABRICATION_METHODS = [
  { value: 'in_house', label: 'In-House' },
  { value: 'outsourced', label: 'Outsourced' },
  { value: 'mixed', label: 'Mixed' }
];

export const CREATIVE_OPERATION_CATEGORIES = [
  { value: 'machining', label: 'Machining' },
  { value: 'assembly', label: 'Assembly' },
  { value: 'finishing', label: 'Finishing' },
  { value: 'wiring', label: 'Wiring' },
  { value: 'testing', label: 'Testing' },
  { value: 'other', label: 'Other' }
];

export const CREATIVE_TASK_STATUSES = [
  'pending',
  'in_progress',
  'completed',
  'blocked',
  'cancelled'
];

export const CREATIVE_FABRICATION_STATUSES = [
  'planned',
  'in_progress',
  'testing',
  'rework',
  'hold',
  'completed',
  'cancelled'
];

export const CREATIVE_MACHINE_TYPES = [
  'cnc_router_heavy',
  'co2_laser_cutter',
  'fiber_laser_metal_cutter',
  'channel_letter_auto_bender',
  'fiber_laser_spot_welder',
  'uv_flatbed_printer',
  'eco_solvent_roll_printer',
  'roll_laminator_cold_hot',
  'acrylic_strip_heat_bender',
  'fiber_marking',
  'uv_dtf',
  '3d_printing',
  'welding',
  'other'
];

const DISCRETE_ISSUE_UNITS = new Set(['pcs', 'sheet', 'roll', 'set', 'pack', 'box']);

export function computeBomRequiredQuantity({
  quantityPerPrototype = 0,
  plannedQuantity = 1,
  wasteAllowancePercentage = 0,
  unit = 'pcs'
}) {
  const perProto = Math.max(0, Number(quantityPerPrototype) || 0);
  const qty = Math.max(1, Number(plannedQuantity) || 1);
  const wastePct = Math.max(0, Number(wasteAllowancePercentage) || 0);
  const raw = perProto * qty * (1 + wastePct / 100);
  if (DISCRETE_ISSUE_UNITS.has(unit)) {
    return Math.ceil(raw - 1e-9);
  }
  return Number(raw.toFixed(4));
}

export const resolveCreativeFileUrl = (url) => {
  if (!url || typeof url !== 'string') return '';
  if (/^https?:\/\//i.test(url) || url.startsWith('data:') || url.startsWith('blob:')) {
    return url;
  }
  const baseOrigin = API_BASE_URL.replace(/\/api\/?$/, '');
  if (url.startsWith('/')) {
    return baseOrigin ? `${baseOrigin}${url}` : url;
  }
  return baseOrigin ? `${baseOrigin}/${url}` : `/${url}`;
};

export function formatCreativeDate(d) {
  if (!d) return '—';
  const dt = new Date(d);
  return Number.isNaN(dt.getTime()) ? '—' : dt.toLocaleDateString();
}

export function formatEnumLabel(val) {
  if (!val) return '—';
  return String(val).replace(/_/g, ' ');
}

export const creativeService = {
  getDashboard: () => api.get('/creative/dashboard').then(unwrap),

  uploadFile: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post('/upload/single?category=creative', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return res.data;
  },

  ideas: {
    list: (params) => api.get('/creative/ideas', { params }).then(unwrap),
    get: (id) => api.get(`/creative/ideas/${id}`).then(unwrap),
    create: (data) => api.post('/creative/ideas', data).then(unwrap),
    update: (id, data) => api.put(`/creative/ideas/${id}`, data).then(unwrap),
    remove: (id) => api.delete(`/creative/ideas/${id}`).then(unwrap),
    review: (id, data) => api.post(`/creative/ideas/${id}/review`, data).then(unwrap)
  },

  designs: {
    list: (params) => api.get('/creative/designs', { params }).then(unwrap),
    get: (id) => api.get(`/creative/designs/${id}`).then(unwrap),
    create: (data) => api.post('/creative/designs', data).then(unwrap),
    update: (id, data) => api.put(`/creative/designs/${id}`, data).then(unwrap),
    remove: (id) => api.delete(`/creative/designs/${id}`).then(unwrap),
    updateStatus: (id, status) =>
      api.patch(`/creative/designs/${id}/status`, { status }).then(unwrap),
    toggleChecklist: (id, checklistId, isChecked) =>
      api
        .patch(`/creative/designs/${id}/checklists/${checklistId}`, { isChecked })
        .then(unwrap),
    addVersion: (id, data) => api.post(`/creative/designs/${id}/versions`, data).then(unwrap),
    reviewVersion: (id, versionNo, data) =>
      api.post(`/creative/designs/${id}/versions/${versionNo}/review`, data).then(unwrap)
  },

  prototypes: {
    list: (params) => api.get('/creative/prototypes', { params }).then(unwrap),
    get: (id) => api.get(`/creative/prototypes/${id}`).then(unwrap),
    create: (data) => api.post('/creative/prototypes', data).then(unwrap),
    update: (id, data) => api.put(`/creative/prototypes/${id}`, data).then(unwrap),
    remove: (id) => api.delete(`/creative/prototypes/${id}`).then(unwrap),
    checkStock: (id, data) =>
      api.post(`/creative/prototypes/${id}/check-stock`, data).then(unwrap),
    requestMaterials: (id, data) =>
      api.post(`/creative/prototypes/${id}/request-materials`, data).then(unwrap),
    review: (id, data) => api.post(`/creative/prototypes/${id}/review`, data).then(unwrap)
  },

  fabrications: {
    list: (params) => api.get('/creative/fabrications', { params }).then(unwrap),
    get: (id) => api.get(`/creative/fabrications/${id}`).then(unwrap),
    create: (data) => api.post('/creative/fabrications', data).then(unwrap),
    update: (id, data) => api.put(`/creative/fabrications/${id}`, data).then(unwrap),
    remove: (id) => api.delete(`/creative/fabrications/${id}`).then(unwrap),
    updateStatus: (id, status) =>
      api.patch(`/creative/fabrications/${id}/status`, { status }).then(unwrap),
    addTask: (id, data) => api.post(`/creative/fabrications/${id}/tasks`, data).then(unwrap),
    updateTask: (id, taskId, data) =>
      api.patch(`/creative/fabrications/${id}/tasks/${taskId}`, data).then(unwrap),
    upsertUsages: (id, usages) =>
      api.put(`/creative/fabrications/${id}/usages`, { usages }).then(unwrap),
    review: (id, data) => api.post(`/creative/fabrications/${id}/review`, data).then(unwrap)
  }
};

export default creativeService;
