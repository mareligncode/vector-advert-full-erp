import api from './api';

export const purchaserExtrasService = {
  // Credit Management
  getCreditEntries: async (params = {}) => (await api.get('/purchaser-extras/credits', { params })).data,
  createCreditEntry: async (data) => (await api.post('/purchaser-extras/credits', data)).data,
  updateCreditEntry: async (id, data) => (await api.put(`/purchaser-extras/credits/${id}`, data)).data,
  recordCreditEntryPayment: async (id, data) => (await api.post(`/purchaser-extras/credits/${id}/pay`, data)).data,
  deleteCreditEntry: async (id) => (await api.delete(`/purchaser-extras/credits/${id}`)).data,

  // Transport Cost Management
  getTransportCosts: async (params = {}) => (await api.get('/purchaser-extras/transport-costs', { params })).data,
  createTransportCost: async (data) => (await api.post('/purchaser-extras/transport-costs', data)).data,
  updateTransportCost: async (id, data) => (await api.put(`/purchaser-extras/transport-costs/${id}`, data)).data,
  deleteTransportCost: async (id) => (await api.delete(`/purchaser-extras/transport-costs/${id}`)).data
};

export default purchaserExtrasService;
