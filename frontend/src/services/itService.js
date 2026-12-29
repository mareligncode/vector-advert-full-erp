import api from './api';

export const itService = {
  // File upload helper (authenticated /api/upload/single?category=it)
  uploadAttachment: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post('/upload/single?category=it', formData);
    return res.data;
  },

  // Dashboard & Audit Logs
  getDashboard: async () => {
    const res = await api.get('/it/dashboard');
    return res.data;
  },

  getAuditLogs: async (params = {}) => {
    const res = await api.get('/it/audit-logs', { params });
    return res.data;
  },

  // Service Requests
  getRequests: async (params = {}) => {
    const res = await api.get('/it/requests', { params });
    return res.data;
  },

  getRequestById: async (id) => {
    const res = await api.get(`/it/requests/${id}`);
    return res.data;
  },

  createRequest: async (payload) => {
    const res = await api.post('/it/requests', payload);
    return res.data;
  },

  reviewApproval: async (id, payload) => {
    const res = await api.patch(`/it/requests/${id}/approval`, payload);
    return res.data;
  },

  assignRequest: async (id, payload) => {
    const res = await api.patch(`/it/requests/${id}/assign`, payload);
    return res.data;
  },

  updateStatus: async (id, payload) => {
    const res = await api.patch(`/it/requests/${id}/status`, payload);
    return res.data;
  },

  verifyRequest: async (id, payload) => {
    const res = await api.patch(`/it/requests/${id}/verify`, payload);
    return res.data;
  },

  addComment: async (id, payload) => {
    const res = await api.post(`/it/requests/${id}/comments`, payload);
    return res.data;
  },

  linkProcurement: async (id, payload) => {
    const res = await api.patch(`/it/requests/${id}/link-procurement`, payload);
    return res.data;
  },

  // IT Assets
  getAssets: async (params = {}) => {
    const res = await api.get('/it/assets', { params });
    return res.data;
  },

  getAssetById: async (id) => {
    const res = await api.get(`/it/assets/${id}`);
    return res.data;
  },

  createAsset: async (payload) => {
    const res = await api.post('/it/assets', payload);
    return res.data;
  },

  updateAsset: async (id, payload) => {
    const res = await api.put(`/it/assets/${id}`, payload);
    return res.data;
  },

  transferAsset: async (id, payload) => {
    const res = await api.post(`/it/assets/${id}/transfer`, payload);
    return res.data;
  },

  disposeAsset: async (id, payload) => {
    const res = await api.post(`/it/assets/${id}/dispose`, payload);
    return res.data;
  },

  // IT Maintenance
  getMaintenanceLogs: async (params = {}) => {
    const res = await api.get('/it/maintenance', { params });
    return res.data;
  },

  createMaintenanceLog: async (payload) => {
    const res = await api.post('/it/maintenance', payload);
    return res.data;
  },

  updateMaintenanceLog: async (id, payload) => {
    const res = await api.patch(`/it/maintenance/${id}`, payload);
    return res.data;
  }
};

export default itService;
