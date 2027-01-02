import api from './api';

export const meetingService = {
  getAll: async (params = {}) => {
    const res = await api.get('/meetings', { params });
    return res.data;
  },

  getById: async (id) => {
    const res = await api.get(`/meetings/${id}`);
    return res.data;
  },

  create: async (payload) => {
    const res = await api.post('/meetings', payload);
    return res.data;
  },

  update: async (id, payload) => {
    const res = await api.put(`/meetings/${id}`, payload);
    return res.data;
  },

  remove: async (id) => {
    const res = await api.delete(`/meetings/${id}`);
    return res.data;
  },

  createSubmission: async (meetingId, formData) => {
    const res = await api.post(`/meetings/${meetingId}/submissions`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return res.data;
  },

  updateSubmission: async (meetingId, submissionId, formData) => {
    const res = await api.put(`/meetings/${meetingId}/submissions/${submissionId}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return res.data;
  },

  deleteSubmission: async (meetingId, submissionId) => {
    const res = await api.delete(`/meetings/${meetingId}/submissions/${submissionId}`);
    return res.data;
  }
};

export default meetingService;
