import { sendEmail } from './emailService.js';
import { sendTelegramMessage, buildTelegramDirectAppUrl } from './telegramService.js';
import { emitToUser, escapeTelegramHtml } from './communicationEvents.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';

export { escapeTelegramHtml };

/**
 * Unified notification dispatcher to send via In-App, Email, Telegram, or any subset.
 * @param {Object} options
 * @param {string|Object} options.recipient - User document, email address, or userId
 * @param {string} options.subject - Subject line / notification title
 * @param {string} options.message - Plain text message body
 * @param {string} [options.html] - Optional custom HTML content for email
 * @param {string[]} [options.channels] - Channels to use (e.g. ['in_app', 'email', 'telegram'])
 * @param {string} [options.category] - Notification category ('system', 'hr', 'reminder', etc.)
 * @param {string} [options.priority] - Notification priority ('low', 'normal', 'high', 'urgent')
 * @param {string} [options.targetPath] - Internal ERP route for Telegram Mini App & in-app deep link
 * @param {string} [options.buttonText] - Custom Telegram inline button label
 * @param {Array} [options.inlineKeyboard] - Additional Telegram inline_keyboard rows
 * @param {Object} [options.linkedEntity] - Optional { entityType, entityId }
 * @param {string|Object} [options.actorId] - Optional acting User ID
 */
export const notifyUser = async ({
  recipient,
  subject,
  message,
  html,
  channels = ['in_app', 'email', 'telegram'],
  category = 'system',
  priority = 'normal',
  targetPath = null,
  buttonText = 'Open in Vector ERP',
  inlineKeyboard = [],
  linkedEntity = null,
  actorId = null
}) => {
  let user = null;

  if (typeof recipient === 'string') {
    if (recipient.includes('@')) {
      user = await User.findOne({ email: recipient.toLowerCase() });
    } else {
      user = await User.findById(recipient);
    }
  } else if (recipient && recipient._id) {
    user = recipient;
  }

  const results = {
    inApp: null,
    email: null,
    telegram: null
  };

  const targetEmail = user ? user.email : (typeof recipient === 'string' && recipient.includes('@') ? recipient : null);
  const safeSubject = escapeTelegramHtml(subject);
  const safeMessage = escapeTelegramHtml(message);

  // 1. Send Email if channel requested
  if (channels.includes('email') && targetEmail) {
    const formattedHtml = html || `
      <div style="font-family: 'Inter', sans-serif; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h3 style="font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 700; color: #1e293b;">${safeSubject}</h3>
        <p style="color: #334155; line-height: 1.5;">${safeMessage.replace(/\n/g, '<br/>')}</p>
        <hr style="border: 0; border-top: 1px solid #e2e8f0; margin-top: 20px;" />
        <p style="font-size: 12px; color: #94a3b8;">Vector Advert ERP Automated Notification</p>
      </div>
    `;

    results.email = await sendEmail({
      to: targetEmail,
      subject,
      text: message,
      html: formattedHtml
    });
  }

  // 2. Send Telegram if channel requested
  if (channels.includes('telegram')) {
    if (user && user.telegramChatId) {
      const tgText = `🔔 <b>${safeSubject}</b>\n\n${safeMessage}`;
      const keyboardRows = Array.isArray(inlineKeyboard) ? [...inlineKeyboard] : [];

      if (targetPath) {
        const { directAppUrl } = buildTelegramDirectAppUrl(targetPath);
        if (directAppUrl) {
          keyboardRows.push([
            {
              text: String(buttonText || 'Open in Vector ERP').slice(0, 64),
              url: directAppUrl
            }
          ]);
        }
      }

      const extra = keyboardRows.length > 0 ? { reply_markup: { inline_keyboard: keyboardRows } } : {};
      results.telegram = await sendTelegramMessage(user.telegramChatId, tgText, extra);
    } else {
      results.telegram = { success: false, message: 'No linked Telegram chat found for user' };
    }
  }

  // 3. Persist In-App Notification if channel requested and user resolved
  if (channels.includes('in_app') && user?._id) {
    try {
      const notificationDoc = await Notification.create({
        recipient: user._id,
        actor: actorId || null,
        category,
        priority,
        title: String(subject || 'Notification'),
        message: String(message || ''),
        targetPath: targetPath || '/communication/notifications',
        linkedEntity: linkedEntity || undefined,
        channelsDelivered: {
          inApp: true,
          telegram: Boolean(results.telegram?.success),
          email: Boolean(results.email?.success)
        }
      });
      results.inApp = { success: true, data: notificationDoc };
      emitToUser(user._id, {
        type: 'notification',
        data: notificationDoc.toObject ? notificationDoc.toObject() : notificationDoc
      });
    } catch (error) {
      console.error('[Notification Hub] Failed to persist in-app notification:', error.message);
      results.inApp = { success: false, error: error.message };
    }
  }

  return results;
};

/**
 * Notify all users with given roles (e.g. HR_MANAGER, SUPER_ADMIN)
 */
export const notifyRoles = async (
  roles,
  { subject, message, html, channels, category, priority, targetPath, buttonText, linkedEntity, actorId }
) => {
  try {
    const users = await User.find({ roles: { $in: roles }, accountStatus: 'active' });
    const promises = users.map((user) =>
      notifyUser({
        recipient: user,
        subject,
        message,
        html,
        channels,
        category,
        priority,
        targetPath,
        buttonText,
        linkedEntity,
        actorId
      })
    );
    return await Promise.allSettled(promises);
  } catch (error) {
    console.error('[Notification Hub] Error notifying roles:', error);
    return [];
  }
};
