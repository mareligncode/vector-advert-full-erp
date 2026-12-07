import api from './api';

export const INSTALLATION_STATUSES = [
  'scheduled',
  'dispatched',
  'in_progress',
  'qc_pending',
  'completed',
  'cancelled'
];

export const QC_STATUSES = [
  'pending',
  'passed',
  'failed',
  'rework_required'
];

const finishingService = {
  // ==========================================
  // 1. Site Installations, Delivery & QC
  // ==========================================
  getInstallations: async (params = {}) => {
    const { data } = await api.get('/site-installations', { params });
    return data;
  },

  getInstallationById: async (id) => {
    const { data } = await api.get(`/site-installations/${id}`);
    return data;
  },

  createInstallation: async (payload) => {
    const { data } = await api.post('/site-installations', payload);
    return data;
  },

  dispatchCrew: async (id, payload = {}) => {
    const { data } = await api.patch(`/site-installations/${id}/dispatch`, payload);
    return data;
  },

  updateChecklist: async (id, payload) => {
    const { data } = await api.put(`/site-installations/${id}/checklist`, payload);
    return data;
  },

  submitNightTest: async (id, payload = {}) => {
    const { data } = await api.post(`/site-installations/${id}/night-test`, payload);
    return data;
  },

  signHandover: async (id, payload = {}) => {
    const { data } = await api.post(`/site-installations/${id}/handover`, payload);
    return data;
  },

  // ==========================================
  // 2. Job Orders (for Finishing & QC)
  // ==========================================
  getJobOrders: async (params = {}) => {
    const { data } = await api.get('/job-orders', { params });
    return data;
  },

  updateJobOrderStatus: async (id, status, notes = '') => {
    const { data } = await api.patch(`/job-orders/${id}/status`, { status, notes });
    return data;
  }
};

export default finishingService;
