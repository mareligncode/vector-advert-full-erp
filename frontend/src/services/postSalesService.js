import api from './api';

export const feedbackService = {
  getFeedbacks: async (params = {}) => {
    const res = await api.get('/customer-feedback', { params });
    return res.data;
  },
  createFeedback: async (data) => {
    const res = await api.post('/customer-feedback', data);
    return res.data;
  },
  updateFeedback: async (id, data) => {
    const res = await api.put(`/customer-feedback/${id}`, data);
    return res.data;
  }
};

export const complaintService = {
  getComplaints: async (params = {}) => {
    const res = await api.get('/customer-complaints', { params });
    return res.data;
  },
  createComplaint: async (data) => {
    const res = await api.post('/customer-complaints', data);
    return res.data;
  },
  updateComplaint: async (id, data) => {
    const res = await api.put(`/customer-complaints/${id}`, data);
    return res.data;
  },
  resolveComplaint: async (id, data) => {
    const res = await api.post(`/customer-complaints/${id}/resolve`, data);
    return res.data;
  }
};

export const warrantyService = {
  getWarrantyClaims: async (params = {}) => {
    const res = await api.get('/warranty-claims', { params });
    return res.data;
  },
  createWarrantyClaim: async (data) => {
    const res = await api.post('/warranty-claims', data);
    return res.data;
  },
  updateWarrantyClaim: async (id, data) => {
    const res = await api.put(`/warranty-claims/${id}`, data);
    return res.data;
  },
  fulfillWarrantyClaim: async (id, data) => {
    const res = await api.post(`/warranty-claims/${id}/fulfill`, data);
    return res.data;
  }
};
