import api from './api';

export const invoiceService = {
  getInvoices: async (params = {}) => {
    const res = await api.get('/billing-credit/invoices', { params });
    return res.data;
  },
  getInvoiceById: async (id) => {
    const res = await api.get(`/billing-credit/invoices/${id}`);
    return res.data;
  },
  createInvoiceFromOrder: async (data) => {
    const { clientOrderId, ...body } = data;
    const res = await api.post(`/billing-credit/invoices/from-order/${clientOrderId}`, body);
    return res.data;
  },
  createManualInvoice: async (data) => {
    const res = await api.post('/billing-credit/invoices', data);
    return res.data;
  },
  convertProforma: async (id, data = {}) => {
    const res = await api.post(`/billing-credit/invoices/${id}/convert-to-tax`, data);
    return res.data;
  },
  dispatchOnCredit: async (id, data = {}) => {
    const res = await api.post(`/billing-credit/invoices/${id}/dispatch-on-credit`, data);
    return res.data;
  },
  cancelInvoice: async (id, data = {}) => {
    const res = await api.post(`/billing-credit/invoices/${id}/cancel`, data);
    return res.data;
  }
};

export const paymentCollectionService = {
  getPaymentCollections: async (params = {}) => {
    const res = await api.get('/billing-credit/payment-collections', { params });
    return res.data;
  },
  getPaymentCollectionById: async (id) => {
    const res = await api.get(`/billing-credit/payment-collections/${id}`);
    return res.data;
  },
  collectPayment: async (data) => {
    const res = await api.post('/billing-credit/payment-collections', data);
    return res.data;
  },
  verifyPayment: async (id, data = {}) => {
    const res = await api.post(`/billing-credit/payment-collections/${id}/verify`, data);
    return res.data;
  }
};

export const customerCreditService = {
  getAgingReport: async (params = {}) => {
    const res = await api.get('/billing-credit/customer-credit/aging-report', { params });
    return res.data;
  },
  triggerAgingEvaluation: async () => {
    const res = await api.post('/billing-credit/customer-credit/evaluate-aging');
    return res.data;
  },
  getClientCreditLedger: async (clientId) => {
    const res = await api.get(`/billing-credit/customer-credit/ledger/${clientId}`);
    return res.data;
  }
};
