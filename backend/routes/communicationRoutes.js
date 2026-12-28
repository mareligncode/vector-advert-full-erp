import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import {
  getCommunicationDashboard,
  pollCommunicationEvents,
  getNotes,
  createNote,
  updateNote,
  acknowledgeNote,
  toggleNoteChecklistItem,
  deleteNote,
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  getCommunicationUsers,
  getConversations,
  createOrGetConversation,
  getConversationMessages,
  sendConversationMessage,
  markConversationRead
} from '../controllers/communicationCoreController.js';
import {
  getUnifiedCalendar,
  createCalendarEvent,
  updateCalendarEvent,
  rsvpCalendarEvent,
  deleteCalendarEvent,
  getReminders,
  createReminder,
  updateReminder,
  snoozeReminder,
  completeReminder,
  deleteReminder
} from '../controllers/communicationScheduleController.js';

const router = express.Router();

router.use(protect);

// Dashboard & HTTP Long Polling
router.get('/dashboard', getCommunicationDashboard);
router.get('/events/poll', pollCommunicationEvents);

// Notes & Announcements
router.get('/notes', getNotes);
router.post('/notes', createNote);
router.put('/notes/:id', updateNote);
router.post('/notes/:id/acknowledge', acknowledgeNote);
router.patch('/notes/:id/checklist/:itemId', toggleNoteChecklistItem);
router.delete('/notes/:id', deleteNote);

// Notifications Inbox
router.get('/notifications', getNotifications);
router.patch('/notifications/read-all', markAllNotificationsRead);
router.patch('/notifications/:id/read', markNotificationRead);
router.delete('/notifications/:id', deleteNotification);

// Messages & Conversations
router.get('/users', getCommunicationUsers);
router.get('/conversations', getConversations);
router.post('/conversations', createOrGetConversation);
router.get('/conversations/:id/messages', getConversationMessages);
router.post('/conversations/:id/messages', sendConversationMessage);
router.patch('/conversations/:id/read', markConversationRead);

// Unified Calendar & Events
router.get('/calendar', getUnifiedCalendar);
router.post('/calendar/events', createCalendarEvent);
router.put('/calendar/events/:id', updateCalendarEvent);
router.patch('/calendar/events/:id/rsvp', rsvpCalendarEvent);
router.delete('/calendar/events/:id', deleteCalendarEvent);

// Reminders
router.get('/reminders', getReminders);
router.post('/reminders', createReminder);
router.put('/reminders/:id', updateReminder);
router.patch('/reminders/:id/snooze', snoozeReminder);
router.patch('/reminders/:id/complete', completeReminder);
router.delete('/reminders/:id', deleteReminder);

export default router;
