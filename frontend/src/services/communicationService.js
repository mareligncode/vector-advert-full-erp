import api from './api';

export const communicationService = {
  // Dashboard & Long Polling
  getDashboard: async () => {
    const res = await api.get('/communication/dashboard');
    return res.data;
  },

  pollEvents: async (since, signal) => {
    const params = since ? { since } : {};
    const res = await api.get('/communication/events/poll', { params, signal });
    return res.data;
  },

  // File upload helper (uses authenticated /api/upload/single?category=communication)
  uploadAttachment: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post('/upload/single?category=communication', formData);
    return res.data;
  },

  // Notes & Notices
  getNotes: async (params = {}) => {
    const res = await api.get('/communication/notes', { params });
    return res.data;
  },

  createNote: async (payload) => {
    const res = await api.post('/communication/notes', payload);
    return res.data;
  },

  updateNote: async (id, payload) => {
    const res = await api.put(`/communication/notes/${id}`, payload);
    return res.data;
  },

  acknowledgeNote: async (id) => {
    const res = await api.post(`/communication/notes/${id}/acknowledge`);
    return res.data;
  },

  toggleNoteChecklistItem: async (noteId, itemId, checked) => {
    const res = await api.patch(`/communication/notes/${noteId}/checklist/${itemId}`, { checked });
    return res.data;
  },

  deleteNote: async (id) => {
    const res = await api.delete(`/communication/notes/${id}`);
    return res.data;
  },

  // Notifications
  getNotifications: async (params = {}) => {
    const res = await api.get('/communication/notifications', { params });
    return res.data;
  },

  markNotificationRead: async (id) => {
    const res = await api.patch(`/communication/notifications/${id}/read`);
    return res.data;
  },

  markAllNotificationsRead: async (category) => {
    const res = await api.patch('/communication/notifications/read-all', category ? { category } : {});
    return res.data;
  },

  deleteNotification: async (id) => {
    const res = await api.delete(`/communication/notifications/${id}`);
    return res.data;
  },

  // Messages & Conversations
  getUsers: async (search = '') => {
    const res = await api.get('/communication/users', {
      params: search ? { search } : {}
    });
    return res.data;
  },

  getConversations: async () => {
    const res = await api.get('/communication/conversations');
    return res.data;
  },

  createOrGetConversation: async (payload) => {
    const res = await api.post('/communication/conversations', payload);
    return res.data;
  },

  getMessages: async (conversationId, params = {}) => {
    const res = await api.get(`/communication/conversations/${conversationId}/messages`, { params });
    return res.data;
  },

  sendMessage: async (conversationId, payload) => {
    const res = await api.post(`/communication/conversations/${conversationId}/messages`, payload);
    return res.data;
  },

  markConversationRead: async (conversationId) => {
    const res = await api.patch(`/communication/conversations/${conversationId}/read`);
    return res.data;
  },

  // Unified Calendar & Events
  getCalendar: async (params = {}) => {
    const res = await api.get('/communication/calendar', { params });
    return res.data;
  },

  createCalendarEvent: async (payload) => {
    const res = await api.post('/communication/calendar/events', payload);
    return res.data;
  },

  updateCalendarEvent: async (id, payload) => {
    const res = await api.put(`/communication/calendar/events/${id}`, payload);
    return res.data;
  },

  rsvpCalendarEvent: async (id, rsvpStatus) => {
    const res = await api.patch(`/communication/calendar/events/${id}/rsvp`, { rsvpStatus });
    return res.data;
  },

  deleteCalendarEvent: async (id) => {
    const res = await api.delete(`/communication/calendar/events/${id}`);
    return res.data;
  },

  // Reminders
  getReminders: async (params = {}) => {
    const res = await api.get('/communication/reminders', { params });
    return res.data;
  },

  createReminder: async (payload) => {
    const res = await api.post('/communication/reminders', payload);
    return res.data;
  },

  updateReminder: async (id, payload) => {
    const res = await api.put(`/communication/reminders/${id}`, payload);
    return res.data;
  },

  snoozeReminder: async (id, payload) => {
    const res = await api.patch(`/communication/reminders/${id}/snooze`, payload);
    return res.data;
  },

  completeReminder: async (id) => {
    const res = await api.patch(`/communication/reminders/${id}/complete`);
    return res.data;
  },

  deleteReminder: async (id) => {
    const res = await api.delete(`/communication/reminders/${id}`);
    return res.data;
  }
};

export default communicationService;
