import api from './api';

const makeCrud = (base) => ({
  list: (params) => api.get(base, { params }).then((r) => r.data),
  create: (data) => api.post(base, data).then((r) => r.data),
  update: (id, data) => api.put(`${base}/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`${base}/${id}`).then((r) => r.data)
});

export const fleetService = {
  dashboard: () => api.get('/fleet/dashboard').then((r) => r.data),
  candidateEmployees: () => api.get('/fleet/employees').then((r) => r.data),

  vehicles: makeCrud('/fleet/vehicles'),
  rentals: makeCrud('/fleet/rentals'),
  drivers: {
    ...makeCrud('/fleet/drivers'),
    me: () => api.get('/fleet/drivers/me').then((r) => r.data)
  },
  assignments: {
    list: () => api.get('/fleet/assignments').then((r) => r.data),
    create: (data) => api.post('/fleet/assignments', data).then((r) => r.data),
    returnVehicle: (id, data) => api.put(`/fleet/assignments/${id}/return`, data).then((r) => r.data)
  },
  requests: {
    list: (params) => api.get('/fleet/requests', { params }).then((r) => r.data),
    create: (data) => api.post('/fleet/requests', data).then((r) => r.data),
    cancel: (id, data) => api.put(`/fleet/requests/${id}/cancel`, data).then((r) => r.data),
    decide: (id, data) => api.put(`/fleet/requests/${id}/decide`, data).then((r) => r.data),
    submitRideReceipt: (id, data) => api.put(`/fleet/requests/${id}/ride-receipt`, data).then((r) => r.data),
    manageRidePayment: (id, data) => api.put(`/fleet/requests/${id}/ride-payment`, data).then((r) => r.data)
  },
  trips: {
    list: (params) => api.get('/fleet/trips', { params }).then((r) => r.data),
    create: (data) => api.post('/fleet/trips', data).then((r) => r.data),
    updateStatus: (id, data) => api.put(`/fleet/trips/${id}/status`, data).then((r) => r.data),
    confirm: (id) => api.post(`/fleet/trips/${id}/confirm`).then((r) => r.data)
  },
  expenses: {
    list: () => api.get('/fleet/expenses').then((r) => r.data),
    create: (data) => api.post('/fleet/expenses', data).then((r) => r.data),
    review: (id, data) => api.put(`/fleet/expenses/${id}/review`, data).then((r) => r.data)
  },
  fuelLogs: {
    list: () => api.get('/fleet/fuel-logs').then((r) => r.data),
    create: (data) => api.post('/fleet/fuel-logs', data).then((r) => r.data),
    review: (id, data) => api.put(`/fleet/fuel-logs/${id}/review`, data).then((r) => r.data)
  },
  penalties: {
    list: () => api.get('/fleet/penalties').then((r) => r.data),
    create: (data) => api.post('/fleet/penalties', data).then((r) => r.data),
    update: (id, data) => api.put(`/fleet/penalties/${id}`, data).then((r) => r.data)
  },
  deliveries: {
    list: () => api.get('/fleet/deliveries').then((r) => r.data),
    create: (data) => api.post('/fleet/deliveries', data).then((r) => r.data),
    update: (id, data) => api.put(`/fleet/deliveries/${id}`, data).then((r) => r.data)
  },
  importPickups: {
    list: () => api.get('/fleet/import-pickups').then((r) => r.data),
    create: (data) => api.post('/fleet/import-pickups', data).then((r) => r.data),
    update: (id, data) => api.put(`/fleet/import-pickups/${id}`, data).then((r) => r.data)
  },
  insurances: makeCrud('/fleet/insurances'),
  maintenances: {
    list: () => api.get('/fleet/maintenances').then((r) => r.data),
    create: (data) => api.post('/fleet/maintenances', data).then((r) => r.data),
    update: (id, data) => api.put(`/fleet/maintenances/${id}`, data).then((r) => r.data)
  },
  inspections: {
    list: () => api.get('/fleet/inspections').then((r) => r.data),
    create: (data) => api.post('/fleet/inspections', data).then((r) => r.data),
    review: (id, data) => api.put(`/fleet/inspections/${id}/review`, data).then((r) => r.data)
  },
  incidents: {
    list: () => api.get('/fleet/incidents').then((r) => r.data),
    create: (data) => api.post('/fleet/incidents', data).then((r) => r.data),
    update: (id, data) => api.put(`/fleet/incidents/${id}`, data).then((r) => r.data)
  },
  approvals: {
    list: (params) => api.get('/fleet/approvals', { params }).then((r) => r.data),
    process: (id, data) => api.put(`/fleet/approvals/${id}`, data).then((r) => r.data)
  },
  reminders: makeCrud('/fleet/reminders'),
  auditLogs: {
    list: (params) => api.get('/fleet/audit-logs', { params }).then((r) => r.data)
  }
};
