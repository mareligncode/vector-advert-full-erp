import api from './api';

export const supplierCreditService = {
  // Suppliers
  getSuppliers: async (params = {}) => (await api.get('/supplier-credits/suppliers', { params })).data,
  getSupplierById: async (id) => (await api.get(`/supplier-credits/suppliers/${id}`)).data,
  createSupplier: async (data) => (await api.post('/supplier-credits/suppliers', data)).data,
  updateSupplier: async (id, data) => (await api.put(`/supplier-credits/suppliers/${id}`, data)).data,
  deleteSupplier: async (id) => (await api.delete(`/supplier-credits/suppliers/${id}`)).data,

  // Credit Transactions (Vendor Payables)
  getCreditTransactions: async (params = {}) => (await api.get('/supplier-credits/credits', { params })).data,
  getCreditTransactionById: async (id) => (await api.get(`/supplier-credits/credits/${id}`)).data,

  // Supplier Payments
  getCreditPayments: async (params = {}) => (await api.get('/supplier-credits/payments', { params })).data,
  recordCreditPayment: async (data) => (await api.post('/supplier-credits/payments', data)).data,

  // Tax Configurations
  getTaxConfigurations: async () => (await api.get('/supplier-credits/taxes')).data,
  createTaxConfiguration: async (data) => (await api.post('/supplier-credits/taxes', data)).data,
  updateTaxConfiguration: async (id, data) => (await api.put(`/supplier-credits/taxes/${id}`, data)).data
};

export default supplierCreditService;
