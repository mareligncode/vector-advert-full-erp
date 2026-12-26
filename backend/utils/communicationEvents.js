import { EventEmitter } from 'events';

const emitter = new EventEmitter();
emitter.setMaxListeners(0);

const WAKE_REMINDER_EVENT = 'reminder:wake';

const userChannel = (userId) => `user:${String(userId)}`;

/**
 * Emit a live communication event to a single authenticated user.
 */
export const emitToUser = (userId, payload) => {
  if (!userId) return;
  emitter.emit(userChannel(userId), {
    ...payload,
    timestamp: payload?.timestamp || new Date().toISOString()
  });
};

/**
 * Fan out a live communication event to multiple users (deduplicated).
 */
export const emitToUsers = (userIds = [], payload) => {
  const uniqueIds = new Set(userIds.filter(Boolean).map((id) => String(id)));
  uniqueIds.forEach((id) => emitToUser(id, payload));
};

/**
 * Subscribe a listener (e.g., an active HTTP long-poll request) for a user's events.
 */
export const subscribeUser = (userId, listener) => {
  if (!userId || typeof listener !== 'function') return () => {};
  const channel = userChannel(userId);
  emitter.on(channel, listener);
  return () => emitter.off(channel, listener);
};

/**
 * Wake the async reminder worker immediately when a new or snoozed reminder is saved.
 */
export const wakeReminderWorker = () => {
  emitter.emit(WAKE_REMINDER_EVENT);
};

/**
 * Escape HTML special characters for safe Telegram HTML and email rendering.
 */
export const escapeTelegramHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

/**
 * Subscribe to reminder worker wakeups. Returns an unsubscribe function.
 */
export const subscribeReminderWake = (listener) => {
  if (typeof listener !== 'function') return () => {};
  emitter.on(WAKE_REMINDER_EVENT, listener);
  return () => emitter.off(WAKE_REMINDER_EVENT, listener);
};
