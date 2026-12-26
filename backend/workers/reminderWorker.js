import Reminder from '../models/Reminder.js';
import FollowUp from '../models/FollowUp.js';
import Employee from '../models/Employee.js';
import { notifyUser } from '../utils/notificationHub.js';
import {
  emitToUser,
  subscribeReminderWake
} from '../utils/communicationEvents.js';
import {
  computeNextReminderDate,
  scheduleNextRecurringReminder
} from '../utils/reminderUtils.js';

export { computeNextReminderDate, scheduleNextRecurringReminder };

const DEFAULT_POLL_INTERVAL_MS = 15_000;

let workerRunning = false;
let workerPromise = null;
let currentSleepResolve = null;

const buildEnabledChannels = (channels = {}) => {
  const list = [];
  if (channels.inApp !== false) list.push('in_app');
  if (channels.telegram !== false) list.push('telegram');
  if (channels.email === true) list.push('email');
  return list.length > 0 ? list : ['in_app'];
};

/**
 * Atomically claim and dispatch all due Reminder documents.
 * Uses findOneAndUpdate to prevent duplicate dispatches across concurrent runs.
 */
export const processDueReminders = async (now = new Date()) => {
  let processed = 0;

  while (true) {
    const reminder = await Reminder.findOneAndUpdate(
      {
        status: { $in: ['pending', 'snoozed'] },
        notificationDispatched: false,
        remindAt: { $lte: now }
      },
      {
        $set: {
          notificationDispatched: true,
          dispatchedAt: new Date(),
          status: 'pending'
        }
      },
      {
        sort: { remindAt: 1 },
        new: true
      }
    );

    if (!reminder) break;

    const targetPath = reminder.linkedEntity?.targetPath || '/communication/reminders';
    const channels = buildEnabledChannels(reminder.channels);
    const bodyText = reminder.notes
      ? `${reminder.notes}`
      : `Reminder due at ${new Date(reminder.remindAt).toLocaleString()}`;

    await notifyUser({
      recipient: reminder.owner,
      subject: `⏰ Reminder: ${reminder.title}`,
      message: bodyText,
      channels,
      category: 'reminder',
      priority: reminder.priority === 'urgent' ? 'urgent' : reminder.priority === 'high' ? 'high' : 'normal',
      targetPath,
      buttonText: 'Open Reminders',
      inlineKeyboard: [
        [
          { text: '✅ Mark Done', callback_data: `rem_done:${reminder._id}` },
          { text: '💤 Snooze 15m', callback_data: `rem_snooze:${reminder._id}:15` }
        ]
      ],
      linkedEntity: reminder.linkedEntity?.entityId
        ? {
            entityType: reminder.linkedEntity.entityType || 'Reminder',
            entityId: reminder.linkedEntity.entityId
          }
        : {
            entityType: 'Reminder',
            entityId: reminder._id
          },
      actorId: reminder.assignedBy || null
    });

    emitToUser(reminder.owner, {
      type: 'reminder',
      data: reminder.toObject()
    });

    processed += 1;
  }

  return processed;
};

/**
 * Bridge CRM FollowUp scheduled tasks whose reminder window has arrived.
 */
export const processDueFollowUps = async (now = new Date()) => {
  let processed = 0;

  while (true) {
    const candidate = await FollowUp.findOne({
      hasScheduledTask: true,
      'task.status': 'scheduled',
      'reminderSettings.notificationDispatched': false,
      'task.scheduledDateTime': { $ne: null }
    }).sort({ 'task.scheduledDateTime': 1 });

    if (!candidate) break;

    const leadMinutes = Number(candidate.reminderSettings?.notifyMinutesBefore ?? 60);
    const triggerAt = new Date(
      new Date(candidate.task.scheduledDateTime).getTime() - leadMinutes * 60_000
    );

    if (triggerAt > now) break;

    const claimed = await FollowUp.findOneAndUpdate(
      {
        _id: candidate._id,
        'reminderSettings.notificationDispatched': false
      },
      {
        $set: {
          'reminderSettings.notificationDispatched': true,
          'reminderSettings.dispatchedAt': new Date()
        }
      },
      { new: true }
    );

    if (!claimed) continue;

    let recipientUserId = claimed.createdBy;
    if (claimed.task?.assignedTo) {
      const emp = await Employee.findById(claimed.task.assignedTo).select('user');
      if (emp?.user) recipientUserId = emp.user;
    }

    if (recipientUserId) {
      const channels = [];
      if (claimed.reminderSettings?.sendSystemNotification !== false) channels.push('in_app');
      if (claimed.reminderSettings?.sendTelegramNotification !== false) channels.push('telegram');
      if (claimed.reminderSettings?.sendEmailNotification === true) channels.push('email');

      if (channels.length > 0) {
        await notifyUser({
          recipient: recipientUserId,
          subject: `CRM Follow-Up: ${claimed.task?.title || claimed.followUpCode}`,
          message:
            claimed.task?.instructions ||
            `Scheduled follow-up for ${claimed.targetEntity?.clientName || claimed.targetEntity?.entityType} at ${new Date(
              claimed.task.scheduledDateTime
            ).toLocaleString()}`,
          channels,
          category: 'frontdesk',
          priority: claimed.task?.priority === 'urgent' ? 'urgent' : 'normal',
          targetPath: '/front-desk/follow-ups',
          buttonText: 'Open Follow-Ups',
          linkedEntity: {
            entityType: 'FollowUp',
            entityId: claimed._id
          }
        });
      }
    }

    processed += 1;
  }

  return processed;
};

const sleepWithWake = (ms) =>
  new Promise((resolve) => {
    const timer = setTimeout(() => {
      currentSleepResolve = null;
      resolve();
    }, ms);

    currentSleepResolve = () => {
      clearTimeout(timer);
      currentSleepResolve = null;
      resolve();
    };
  });

/**
 * Start the non-blocking async reminder polling loop (no cron).
 */
export const startReminderWorker = (pollIntervalMs = DEFAULT_POLL_INTERVAL_MS) => {
  if (workerRunning) return workerPromise;
  workerRunning = true;

  const unsubscribeWake = subscribeReminderWake(() => {
    if (currentSleepResolve) currentSleepResolve();
  });

  const runLoop = async () => {
    console.log(`[Reminder Worker] Async loop started (interval: ${pollIntervalMs}ms)`);
    while (workerRunning) {
      try {
        await processDueReminders();
        await processDueFollowUps();
      } catch (err) {
        console.error('[Reminder Worker] Tick error:', err.message);
      }

      if (!workerRunning) break;
      await sleepWithWake(pollIntervalMs);
    }
    unsubscribeWake();
    console.log('[Reminder Worker] Stopped');
  };

  workerPromise = runLoop();

  process.once('SIGINT', () => stopReminderWorker());
  process.once('SIGTERM', () => stopReminderWorker());

  return workerPromise;
};

export const stopReminderWorker = () => {
  workerRunning = false;
  if (currentSleepResolve) currentSleepResolve();
};
