import api from './api';

export const JOB_ORDER_STATUSES = [
  'pending',
  'queued',
  'in_progress',
  'paused',
  'completed',
  'cancelled'
];

export const PRODUCTION_REQUEST_STATUSES = [
  'draft',
  'submitted_to_shopfloor',
  'machine_queued',
  'machine_in_progress',
  'machine_completed',
  'finishing_in_progress',
  'finishing_completed',
  'qc_cleared',
  'rework_required',
  'cancelled'
];

export const MACHINE_STATUSES = [
  'operational',
  'busy',
  'maintenance',
  'breakdown',
  'offline'
];

export const MACHINE_TYPES = [
  'cnc_router_heavy',
  'co2_laser_cutter',
  'fiber_laser_metal_cutter',
  'channel_letter_auto_bender',
  'fiber_laser_spot_welder',
  'uv_flatbed_printer',
  'eco_solvent_roll_printer',
  'roll_laminator_cold_hot',
  'acrylic_strip_heat_bender'
];

export const MAINTENANCE_TYPES = [
  'preventive',
  'corrective',
  'calibration',
  'inspection',
  'cleaning'
];

export const REPAIR_PRIORITIES = [
  'low',
  'medium',
  'high',
  'critical'
];

const machineService = {
  // ==========================================
  // 1. Job Orders
  // ==========================================
  getJobOrders: async (params = {}) => {
    const { data } = await api.get('/job-orders', { params });
    return data;
  },

  getJobOrderById: async (id) => {
    const { data } = await api.get(`/job-orders/${id}`);
    return data;
  },

  releaseJobOrder: async (clientOrderId, payload = {}) => {
    const { data } = await api.post(`/job-orders/release/${clientOrderId}`, payload);
    return data;
  },

  updateJobOrderStatus: async (id, status, notes = '') => {
    const { data } = await api.patch(`/job-orders/${id}/status`, { status, notes });
    return data;
  },

  getJobOrderCostSummary: async (id) => {
    const { data } = await api.get(`/job-orders/${id}/cost-summary`);
    return data;
  },

  // ==========================================
  // 2. Production Requests / Work Status
  // ==========================================
  getProductionRequests: async (params = {}) => {
    const { data } = await api.get('/production-requests', { params });
    return data;
  },

  getProductionRequestById: async (id) => {
    const { data } = await api.get(`/production-requests/${id}`);
    return data;
  },

  createProductionRequest: async (payload) => {
    const { data } = await api.post('/production-requests', payload);
    return data;
  },

  updateProductionRequestStatus: async (id, status, notes = '') => {
    const { data } = await api.patch(`/production-requests/${id}/status`, { status, notes });
    return data;
  },

  updateFinishingTask: async (requestId, taskNumber, payload) => {
    const { data } = await api.patch(`/production-requests/${requestId}/finishing-tasks/${taskNumber}`, payload);
    return data;
  },

  submitQcClearance: async (requestId, payload) => {
    const { data } = await api.post(`/production-requests/${requestId}/qc-clearance`, payload);
    return data;
  },

  // ==========================================
  // 3. Production Machines
  // ==========================================
  getMachines: async (params = {}) => {
    const { data } = await api.get('/production-machines', { params });
    return data;
  },

  getMachineById: async (id) => {
    const { data } = await api.get(`/production-machines/${id}`);
    return data;
  },

  createMachine: async (payload) => {
    const { data } = await api.post('/production-machines', payload);
    return data;
  },

  updateMachineStatus: async (id, status, notes = '') => {
    const { data } = await api.patch(`/production-machines/${id}/status`, { status, notes });
    return data;
  },

  // ==========================================
  // 4. Machine Maintenance Schedules & Logs
  // ==========================================
  getMaintenanceSchedules: async (params = {}) => {
    const { data } = await api.get('/machine-maintenance/schedules', { params });
    return data;
  },

  createMaintenanceSchedule: async (payload) => {
    const { data } = await api.post('/machine-maintenance/schedules', payload);
    return data;
  },

  getMaintenanceLogs: async (params = {}) => {
    const { data } = await api.get('/machine-maintenance/logs', { params });
    return data;
  },

  getMaintenanceLogById: async (id) => {
    const { data } = await api.get(`/machine-maintenance/logs/${id}`);
    return data;
  },

  submitMaintenanceLog: async (payload) => {
    const { data } = await api.post('/machine-maintenance/logs', payload);
    return data;
  },

  certifyMaintenanceLog: async (id, payload = {}) => {
    const { data } = await api.patch(`/machine-maintenance/logs/${id}/certify`, payload);
    return data;
  },

  getMachineMetrics: async (machineId) => {
    const { data } = await api.get(`/machine-maintenance/metrics/${machineId}`);
    return data;
  },

  // ==========================================
  // 5. Machine Breakdown & Repair Orders
  // ==========================================
  getRepairOrders: async (params = {}) => {
    const { data } = await api.get('/machine-repairs', { params });
    return data;
  },

  getRepairOrderById: async (id) => {
    const { data } = await api.get(`/machine-repairs/${id}`);
    return data;
  },

  createRepairOrder: async (payload) => {
    const { data } = await api.post('/machine-repairs', payload);
    return data;
  },

  updateRepairDiagnosis: async (id, payload) => {
    const { data } = await api.put(`/machine-repairs/${id}/diagnosis`, payload);
    return data;
  },

  addRepairSpareParts: async (id, payload) => {
    const { data } = await api.post(`/machine-repairs/${id}/spare-parts`, payload);
    return data;
  },

  certifyReturnToService: async (id, payload = {}) => {
    const { data } = await api.post(`/machine-repairs/${id}/certify-return`, payload);
    return data;
  }
};

export default machineService;
