import crypto from 'crypto';
import { Telegraf } from 'telegraf';
import User from '../models/User.js';
import Reminder from '../models/Reminder.js';
import { scheduleNextRecurringReminder } from './reminderUtils.js';
import { emitToUser, wakeReminderWorker, escapeTelegramHtml } from './communicationEvents.js';

let bot = null;

/**
 * Initialize Telegram Bot instance and register event handlers
 */
export const initTelegramBot = () => {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    console.warn('[Telegram Bot] TELEGRAM_BOT_TOKEN not provided in .env. Bot is disabled.');
    return null;
  }

  try {
    bot = new Telegraf(token);

    // /start command - supports deep linking e.g. /start link_CODE
    bot.start(async (ctx) => {
      try {
        const payload = (ctx.payload || '').trim(); // argument after /start
        const chatId = ctx.chat.id.toString();
        const username = ctx.from.username || ctx.from.first_name || '';

        if (payload) {
          const connectCode = payload.startsWith('link_')
            ? payload.replace(/^link_/, '').trim()
            : payload;
          const user = await User.findOne({ telegramConnectCode: connectCode });

          if (user) {
            user.telegramChatId = chatId;
            user.telegramUsername = username;
            user.telegramConnectCode = undefined;
            await user.save();

            return ctx.reply(
              `🎉 Welcome, ${user.email}!\n\nYour Telegram account has been successfully linked to your Vector Advert ERP account. You will now receive system notifications, alerts, and password reset codes directly here.`
            );
          } else {
            return ctx.reply(
              '⚠️ The connection token is invalid or has expired. Please generate a new connection link from your ERP profile settings.'
            );
          }
        }

        return ctx.reply(
          `👋 Hello ${ctx.from.first_name}!\n\nWelcome to Vector Advert ERP Notification Bot.\nTo connect your account:\n1. Log in to your ERP dashboard\n2. Click "Connect Telegram"\n3. Or use the command /link <your_verification_code>`
        );
      } catch (err) {
        console.error('[Telegram Bot] /start error:', err);
        return ctx.reply('An error occurred while processing your request.');
      }
    });

    // /link <code> command
    bot.command('link', async (ctx) => {
      try {
        const parts = ctx.message.text.trim().split(/\s+/);
        if (parts.length < 2) {
          return ctx.reply('Please provide your verification code. Example:\n/link 123456');
        }

        const rawArg = parts[1].trim();
        const connectCode = rawArg.startsWith('link_') ? rawArg.replace(/^link_/, '') : rawArg;
        const user = await User.findOne({ telegramConnectCode: connectCode });

        if (!user) {
          return ctx.reply('⚠️ Verification code is invalid or expired.');
        }

        user.telegramChatId = ctx.chat.id.toString();
        user.telegramUsername = ctx.from.username || ctx.from.first_name || '';
        user.telegramConnectCode = undefined;
        await user.save();

        return ctx.reply(
          `✅ Successfully connected to account: ${user.email}!\nYou will now receive instant notifications from Vector Advert ERP.`
        );
      } catch (err) {
        console.error('[Telegram Bot] /link error:', err);
        return ctx.reply('An error occurred during linking.');
      }
    });

    // /unlink command
    bot.command('unlink', async (ctx) => {
      try {
        const chatId = ctx.chat.id.toString();
        const user = await User.findOne({ telegramChatId: chatId });

        if (!user) {
          return ctx.reply('No ERP account is currently linked to this Telegram chat.');
        }

        user.telegramChatId = null;
        user.telegramUsername = null;
        await user.save();

        return ctx.reply(`Account (${user.email}) has been unlinked from this Telegram chat.`);
      } catch (err) {
        console.error('[Telegram Bot] /unlink error:', err);
        return ctx.reply('An error occurred during unlinking.');
      }
    });

    // /status command
    bot.command('status', async (ctx) => {
      const chatId = ctx.chat.id.toString();
      const user = await User.findOne({ telegramChatId: chatId });
      if (user) {
        return ctx.reply(`✅ Linked to: ${user.email} (Roles: ${user.roles.join(', ')})`);
      } else {
        return ctx.reply(`❌ Not connected to any Vector Advert ERP account.`);
      }
    });

    // Inline callback: Mark Reminder Done
    bot.action(/^rem_done:([a-f0-9]{24})$/, async (ctx) => {
      try {
        const chatId = String(ctx.chat?.id || ctx.from?.id || '');
        const user = await User.findOne({ telegramChatId: chatId });
        if (!user) {
          return ctx.answerCbQuery('Account is not linked.', { show_alert: true });
        }

        const reminderId = ctx.match[1];
        const reminder = await Reminder.findOneAndUpdate(
          { _id: reminderId, owner: user._id },
          {
            $set: {
              status: 'completed',
              completedAt: new Date()
            }
          },
          { new: true }
        );

        if (!reminder) {
          return ctx.answerCbQuery('Reminder not found or unauthorized.', { show_alert: true });
        }

        const nextReminder = await scheduleNextRecurringReminder(reminder);
        if (nextReminder) wakeReminderWorker();

        emitToUser(user._id, { type: 'reminder', data: reminder.toObject() });

        await ctx.answerCbQuery('Reminder marked as done!');
        const nextNote = nextReminder
          ? `\n🔁 Next occurrence: ${new Date(nextReminder.remindAt).toLocaleString()}`
          : '';
        await ctx.editMessageText(
          `✅ <b>Completed:</b> ${escapeTelegramHtml(reminder.title)}${nextNote}`,
          { parse_mode: 'HTML' }
        ).catch(() => {});
      } catch (err) {
        console.error('[Telegram Bot] rem_done error:', err.message);
        await ctx.answerCbQuery('Failed to complete reminder.');
      }
    });

    // Inline callback: Snooze Reminder by N minutes
    bot.action(/^rem_snooze:([a-f0-9]{24}):(\d+)$/, async (ctx) => {
      try {
        const chatId = String(ctx.chat?.id || ctx.from?.id || '');
        const user = await User.findOne({ telegramChatId: chatId });
        if (!user) {
          return ctx.answerCbQuery('Account is not linked.', { show_alert: true });
        }

        const reminderId = ctx.match[1];
        const minutes = Math.min(10080, Math.max(1, Number(ctx.match[2]) || 15));
        const snoozedUntil = new Date(Date.now() + minutes * 60_000);

        const reminder = await Reminder.findOneAndUpdate(
          { _id: reminderId, owner: user._id },
          {
            $set: {
              status: 'snoozed',
              snoozedUntil,
              remindAt: snoozedUntil,
              notificationDispatched: false
            }
          },
          { new: true }
        );

        if (!reminder) {
          return ctx.answerCbQuery('Reminder not found or unauthorized.', { show_alert: true });
        }

        wakeReminderWorker();
        emitToUser(user._id, { type: 'reminder', data: reminder.toObject() });

        await ctx.answerCbQuery(`Snoozed for ${minutes} minutes`);
        await ctx.editMessageText(
          `💤 <b>Snoozed (${minutes}m):</b> ${escapeTelegramHtml(reminder.title)}\nNext alert: ${snoozedUntil.toLocaleString()}`,
          { parse_mode: 'HTML' }
        ).catch(() => {});
      } catch (err) {
        console.error('[Telegram Bot] rem_snooze error:', err.message);
        await ctx.answerCbQuery('Failed to snooze reminder.');
      }
    });

    // Launch bot non-blocking
    bot.launch()
      .then(() => {
        console.log('[Telegram Bot] Bot launched successfully');
      })
      .catch((err) => {
        console.warn('[Telegram Bot] Failed to launch bot polling:', err.message);
      });

    // Enable graceful stop
    process.once('SIGINT', () => bot?.stop('SIGINT'));
    process.once('SIGTERM', () => bot?.stop('SIGTERM'));

    return bot;
  } catch (error) {
    console.error('[Telegram Bot] Initialization error:', error.message);
    return null;
  }
};

/**
 * Send message to a specific Telegram Chat ID
 */
export const sendTelegramMessage = async (chatId, message, extra = {}) => {
  if (!bot && !process.env.TELEGRAM_BOT_TOKEN) {
    console.warn(`[Telegram Bot] Bot not active. Message to chat ${chatId} skipped: ${message}`);
    return { success: false, message: 'Bot not configured' };
  }

  try {
    if (!bot) {
      bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN);
    }
    const result = await bot.telegram.sendMessage(chatId, message, {
      parse_mode: 'HTML',
      ...extra
    });
    return { success: true, result };
  } catch (error) {
    console.error(`[Telegram Bot] Failed to send message to ${chatId}:`, error.message);
    return { success: false, error: error.message };
  }
};

/**
 * Encode an internal ERP route (e.g. "/store/requests") into a Telegram-safe
 * startapp parameter ([A-Za-z0-9_-] only).
 */
export const encodeStartAppPath = (routePath = '/dashboard') => {
  const cleaned = String(routePath || '/dashboard')
    .trim()
    .replace(/^\/+|\/+$/g, '');
  if (!cleaned) return 'dashboard';
  return cleaned.replace(/\//g, '__').replace(/[^A-Za-z0-9_-]/g, '_');
};

/**
 * Build a Telegram Direct Mini App link with startapp query parameter
 * using TELEGRAM_BOT_DIRECT_LINK (e.g. https://t.me/vector_erp_bot/erp?startapp=store__requests)
 */
export const buildTelegramDirectAppUrl = (routePath = '/dashboard') => {
  const directBase = (process.env.TELEGRAM_BOT_DIRECT_LINK || '').trim().replace(/\/+$/, '');
  const botUsername = (process.env.TELEGRAM_BOT_USERNAME || '').trim().replace(/^@/, '');
  const base = directBase || (botUsername ? `https://t.me/${botUsername}/erp` : '');
  const startAppParam = encodeStartAppPath(routePath);

  if (!base) {
    return { directAppUrl: null, startAppParam };
  }

  const separator = base.includes('?') ? '&' : '?';
  return {
    directAppUrl: `${base}${separator}startapp=${encodeURIComponent(startAppParam)}`,
    startAppParam
  };
};

/**
 * Verify Telegram Mini App WebApp.initData HMAC-SHA256 signature.
 * Ensures the request genuinely originated from Telegram for our bot token.
 */
export const verifyTelegramWebAppInitData = (initData, botToken = process.env.TELEGRAM_BOT_TOKEN) => {
  if (!initData || !botToken) {
    return { valid: false, reason: 'Missing initData or bot token' };
  }

  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) {
    return { valid: false, reason: 'Missing hash in initData' };
  }

  const authDate = Number(params.get('auth_date'));
  if (!authDate || Number.isNaN(authDate)) {
    return { valid: false, reason: 'Missing or invalid auth_date' };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (nowSec - authDate > 86400) {
    return { valid: false, reason: 'Telegram WebApp session expired' };
  }

  params.delete('hash');
  const dataCheckString = Array.from(params.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');

  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const computedHashHex = crypto
    .createHmac('sha256', secretKey)
    .update(dataCheckString)
    .digest('hex');

  const hashBuf = Buffer.from(hash, 'hex');
  const computedBuf = Buffer.from(computedHashHex, 'hex');
  if (hashBuf.length !== computedBuf.length || !crypto.timingSafeEqual(hashBuf, computedBuf)) {
    return { valid: false, reason: 'Invalid Telegram WebApp signature' };
  }

  let tgUser = null;
  try {
    tgUser = JSON.parse(params.get('user') || 'null');
  } catch {
    return { valid: false, reason: 'Invalid user payload in initData' };
  }

  if (!tgUser || !tgUser.id) {
    return { valid: false, reason: 'Telegram user ID missing in initData' };
  }

  return {
    valid: true,
    telegramUser: tgUser,
    startParam: params.get('start_param') || null
  };
};

/**
 * Send Telegram notification to user by email or User model
 */
export const sendTelegramNotificationToUser = async (userOrEmail, message) => {
  try {
    let user = userOrEmail;
    if (typeof userOrEmail === 'string') {
      user = await User.findOne({ email: userOrEmail.toLowerCase() });
    }

    if (!user || !user.telegramChatId) {
      return { success: false, message: 'User has no linked Telegram account' };
    }

    return await sendTelegramMessage(user.telegramChatId, message);
  } catch (error) {
    return { success: false, error: error.message };
  }
};
