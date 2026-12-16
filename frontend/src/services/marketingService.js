import api from './api';

const unwrap = (res) => res.data;

const buildCrud = (base) => ({
  list: (params) => api.get(`/marketing/${base}`, { params }).then(unwrap),
  get: (id) => api.get(`/marketing/${base}/${id}`).then(unwrap),
  create: (data) => api.post(`/marketing/${base}`, data).then(unwrap),
  update: (id, data) => api.put(`/marketing/${base}/${id}`, data).then(unwrap),
  remove: (id) => api.delete(`/marketing/${base}/${id}`).then(unwrap),
  addComment: (id, data) => api.post(`/marketing/${base}/${id}/comments`, data).then(unwrap),
  editComment: (id, commentId, data) =>
    api.patch(`/marketing/${base}/${id}/comments/${commentId}`, data).then(unwrap)
});

export const marketingService = {
  getDashboard: () => api.get('/marketing/dashboard').then(unwrap),
  getStaff: () => api.get('/marketing/staff').then(unwrap),

  plans: {
    ...buildCrud('plans'),
    approve: (id, data) => api.post(`/marketing/plans/${id}/approval`, data).then(unwrap)
  },

  activities: {
    ...buildCrud('activities'),
    updateStatus: (id, status) =>
      api.patch(`/marketing/activities/${id}/status`, { status }).then(unwrap)
  },

  activityApprovals: {
    ...buildCrud('activity-approvals'),
    review: (id, data) =>
      api.post(`/marketing/activity-approvals/${id}/review`, data).then(unwrap)
  },

  reports: {
    ...buildCrud('reports'),
    updateStatus: (id, data) => api.patch(`/marketing/reports/${id}/status`, data).then(unwrap)
  },

  research: {
    ...buildCrud('research'),
    approve: (id, data) => api.post(`/marketing/research/${id}/approval`, data).then(unwrap)
  },

  proposals: {
    ...buildCrud('proposals'),
    approve: (id, data) => api.post(`/marketing/proposals/${id}/approval`, data).then(unwrap)
  },

  kpiTrackers: {
    ...buildCrud('kpi-trackers'),
    getSummary: (params) => api.get('/marketing/kpi-trackers/summary', { params }).then(unwrap)
  },

  budgetRequests: {
    ...buildCrud('budget-requests'),
    approve: (id, data) =>
      api.post(`/marketing/budget-requests/${id}/approval`, data).then(unwrap)
  },

  productSnapshots: buildCrud('product-snapshots'),

  tenders: {
    ...buildCrud('tenders'),
    approve: (id, data) => api.post(`/marketing/tenders/${id}/approval`, data).then(unwrap),
    updateStatus: (id, status) =>
      api.patch(`/marketing/tenders/${id}/status`, { status }).then(unwrap)
  },

  cpoRecords: {
    ...buildCrud('cpo-records'),
    updateStatus: (id, status) =>
      api.patch(`/marketing/cpo-records/${id}/status`, { status }).then(unwrap)
  }
};
