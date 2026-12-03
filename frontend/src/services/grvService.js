import api from './api';

export const grvService = {
  getGRVs: async (params = {}) => (await api.get('/grv', { params })).data,
  getGRVById: async (id) => (await api.get(`/grv/${id}`)).data,
  createGRVByPurchaser: async (data) => (await api.post('/grv', data)).data,
  updateGRVByPurchaser: async (id, data) => (await api.put(`/grv/${id}`, data)).data,
  acceptGRVByStoreKeeper: async (id, data) => (await api.put(`/grv/${id}/accept`, data)).data,
  rejectGRVByStoreKeeper: async (id, data) => (await api.put(`/grv/${id}/reject`, data)).data,
  deleteGRV: async (id) => (await api.delete(`/grv/${id}`)).data,
  approvePartiallyAcceptedGRV: async (id) => (await api.put(`/grv/${id}/approve`)).data
};

export default grvService;
