import Reminder from '../models/Reminder.js';

/**
 * Compute the next occurrence date for recurring reminders.
 * Returns null if recurrence is 'none' or unrecognized.
 */
export const computeNextReminderDate = (baseDate, recurrence) => {
  if (!recurrence || recurrence === 'none') return null;
  const next = new Date(baseDate ? new Date(baseDate) : Date.now());
  if (Number.isNaN(next.getTime())) return null;

  if (recurrence === 'daily') {
    next.setDate(next.getDate() + 1);
    return next;
  }
  if (recurrence === 'weekly') {
    next.setDate(next.getDate() + 7);
    return next;
  }
  if (recurrence === 'monthly') {
    const originalDay = next.getDate();
    next.setMonth(next.getMonth() + 1);
    if (next.getDate() < originalDay) {
      next.setDate(0);
    }
    return next;
  }
  return null;
};

/**
 * Spawn the next pending occurrence if a reminder has a recurrence rule.
 */
export const scheduleNextRecurringReminder = async (reminder) => {
  if (!reminder || !reminder.recurrence || reminder.recurrence === 'none') {
    return null;
  }

  const nextRemindAt = computeNextReminderDate(reminder.remindAt, reminder.recurrence);
  if (!nextRemindAt) return null;

  let nextDueAt = null;
  if (reminder.dueAt && reminder.remindAt) {
    const deltaMs = new Date(reminder.dueAt).getTime() - new Date(reminder.remindAt).getTime();
    nextDueAt = new Date(nextRemindAt.getTime() + deltaMs);
  }

  return await Reminder.create({
    owner: reminder.owner,
    assignedBy: reminder.assignedBy || reminder.owner,
    title: reminder.title,
    notes: reminder.notes,
    remindAt: nextRemindAt,
    dueAt: nextDueAt,
    priority: reminder.priority,
    status: 'pending',
    recurrence: reminder.recurrence,
    channels: {
      inApp: reminder.channels?.inApp ?? true,
      telegram: reminder.channels?.telegram ?? true,
      email: reminder.channels?.email ?? false
    },
    notificationDispatched: false,
    linkedEntity: reminder.linkedEntity || undefined
  });
};
