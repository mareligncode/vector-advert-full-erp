import api from './api';

export const storeRequestService = {
  // Staff Requisitions (Office & Workshop)
  getStaffRequests: async (params = {}) => (await api.get('/store-requests/requests', { params })).data,
  getStaffRequestById: async (id) => (await api.get(`/store-requests/requests/${id}`)).data,
  createStaffRequest: async (data) => (await api.post('/store-requests/requests', data)).data,
  approveStaffRequest: async (id, data = {}) => (await api.put(`/store-requests/requests/${id}/approve`, data)).data,
  rejectStaffRequest: async (id, data = {}) => (await api.put(`/store-requests/requests/${id}/reject`, data)).data,
  deleteStaffRequest: async (id) => (await api.delete(`/store-requests/requests/${id}`)).data,
  getJobOrders: async (params = {}) => (await api.get('/production/job-orders', { params })).data,

  // Store Issue Vouchers (SIV)
  getStoreIssueVouchers: async (params = {}) => (await api.get('/store-requests/siv', { params })).data,
  getStoreIssueVoucherById: async (id) => (await api.get(`/store-requests/siv/${id}`)).data,
  createStoreIssueVoucher: async (data) => (await api.post('/store-requests/siv', data)).data,
  deleteStoreIssueVoucher: async (id) => (await api.delete(`/store-requests/siv/${id}`)).data,

  // Staff Returns
  getStaffReturns: async (params = {}) => (await api.get('/store-requests/returns', { params })).data,
  createStaffReturn: async (data) => (await api.post('/store-requests/returns', data)).data,
  approveStaffReturn: async (id) => (await api.put(`/store-requests/returns/${id}/approve`)).data,
  rejectStaffReturn: async (id, data = {}) => (await api.put(`/store-requests/returns/${id}/reject`, data)).data,
  deleteStaffReturn: async (id) => (await api.delete(`/store-requests/returns/${id}`)).data,

  // Supplier Returns (GRV Returns)
  getGRVReturns: async (params = {}) => (await api.get('/store-requests/supplier-returns', { params })).data,
  createGRVReturn: async (data) => (await api.post('/store-requests/supplier-returns', data)).data,
  deleteGRVReturn: async (id) => (await api.delete(`/store-requests/supplier-returns/${id}`)).data,

  // Scrap & Waste Write-Offs
  getSIVWastes: async (params = {}) => (await api.get('/store-requests/waste', { params })).data,
  createSIVWaste: async (data) => (await api.post('/store-requests/waste', data)).data,
  approveSIVWaste: async (id) => (await api.put(`/store-requests/waste/${id}/approve`)).data,
  rejectSIVWaste: async (id, data = {}) => (await api.put(`/store-requests/waste/${id}/reject`, data)).data,
  deleteSIVWaste: async (id) => (await api.delete(`/store-requests/waste/${id}`)).data
};

export default storeRequestService;
