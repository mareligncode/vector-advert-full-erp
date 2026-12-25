import api from './api';

export const procurementService = {
  // Purchase Requests (PR)
  getPurchaseRequests: async (params = {}) => (await api.get('/procurement/requests', { params })).data,
  getPurchaseRequestById: async (id) => (await api.get(`/procurement/requests/${id}`)).data,
  createPurchaseRequest: async (data) => (await api.post('/procurement/requests', data)).data,
  approvePurchaseRequest: async (id, data = {}) => (await api.put(`/procurement/requests/${id}/approve`, data)).data,
  rejectPurchaseRequest: async (id, data = {}) => (await api.put(`/procurement/requests/${id}/reject`, data)).data,

  // Procurement Assignments
  getProcurementAssignments: async (params = {}) => (await api.get('/procurement/assignments', { params })).data,
  assignProcurementRequest: async (data) => (await api.post('/procurement/assignments', data)).data,
  updateProcurementAssignmentStatus: async (id, data) => (await api.put(`/procurement/assignments/${id}/status`, data)).data,

  // Quotation & Price Comparisons
  getVendorPriceComparisons: async (params = {}) => (await api.get('/procurement/comparisons', { params })).data,
  getVendorPriceComparisonById: async (id) => (await api.get(`/procurement/comparisons/${id}`)).data,
  createVendorPriceComparison: async (data) => (await api.post('/procurement/comparisons', data)).data,
  approveVendorPriceComparison: async (id, data) => (await api.put(`/procurement/comparisons/${id}/approve`, data)).data,

  // Purchase Orders (PO)
  getPurchaseOrders: async (params = {}) => (await api.get('/procurement/orders', { params })).data,
  getPurchaseOrderById: async (id) => (await api.get(`/procurement/orders/${id}`)).data,
  createPurchaseOrder: async (data) => (await api.post('/procurement/orders', data)).data,
  approvePurchaseOrder: async (id, data = {}) => (await api.put(`/procurement/orders/${id}/approve`, data)).data,
  rejectPurchaseOrder: async (id, data = {}) => (await api.put(`/procurement/orders/${id}/reject`, data)).data,

  // Auctions & Bids
  getPurchaserAuctions: async (params = {}) => (await api.get('/procurement/auctions', { params })).data,
  createPurchaserAuction: async (data) => (await api.post('/procurement/auctions', data)).data,
  submitBid: async (id, data) => (await api.post(`/procurement/auctions/${id}/bids`, data)).data,
  updateBidStatus: async (auctionId, bidId, status) =>
    (await api.put(`/procurement/auctions/${auctionId}/bids/${bidId}/status`, { status })).data
};

export default procurementService;
