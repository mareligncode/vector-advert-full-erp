import crypto from 'crypto';
import User from '../models/User.js';
import Employee from '../models/Employee.js';
import { generateToken } from '../middleware/authMiddleware.js';
import { ALL_ROLES, ROLES, ACCOUNT_STATUS, getAllowedRegistrationRoles } from '../constants/roles.js';
import { sendPasswordResetEmail } from '../utils/emailService.js';
import {
  sendTelegramMessage,
  buildTelegramDirectAppUrl,
  verifyTelegramWebAppInitData
} from '../utils/telegramService.js';

/**
 * Generate a cryptographically random, readable temporary password
 */
export const generateRandomTemporaryPassword = () => {
  const uppers = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lowers = 'abcdefghijkmnpqrstuvwxyz';
  const digits = '23456789';
  const specials = '!@#$%&*';
  const allChars = uppers + lowers + digits + specials;

  const pwd = [
    uppers[crypto.randomInt(0, uppers.length)],
    lowers[crypto.randomInt(0, lowers.length)],
    digits[crypto.randomInt(0, digits.length)],
    specials[crypto.randomInt(0, specials.length)]
  ];

  for (let i = 0; i < 6; i++) {
    pwd.push(allChars[crypto.randomInt(0, allChars.length)]);
  }

  return pwd.sort(() => 0.5 - Math.random()).join('');
};

/**
 * @desc    Register a new user (Hierarchical flow)
 *          - CEO can register: CEO, CAO, COO
 *          - CAO can register: HR Manager, Purchaser, Storekeeper, Finance, etc.
 *          - COO can register: Department Head, Manager, Designer
 *          - HR Manager can register: Employee, Intern
 *          - Generates random temporary password and enforces password change on first login
 * @route   POST /api/auth/register
 * @access  Protected (except bootstrap initial user when 0 users exist)
 */
export const register = async (req, res) => {
  try {
    const { email, password, roles } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Please provide an email address'
      });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'A user with this email already exists'
      });
    }

    const totalUsers = await User.countDocuments();
    const isFirstUser = totalUsers === 0;

    // Public registration check:
    // Only the very first user (initial system bootstrap) can register without auth.
    if (!isFirstUser && !req.user) {
      return res.status(403).json({
        success: false,
        message: 'Public self-registration is disabled. Accounts must be registered by authorized executive leadership (CEO, CAO, COO, or HR Manager).'
      });
    }

    let userRoles = [];
    if (isFirstUser) {
      // First root user defaults to CEO or Super Admin
      userRoles = roles && roles.length > 0 ? roles : [ROLES.CEO];
    } else {
      // Check hierarchical permissions
      const callerRoles = req.user.roles || [];
      const allowedRoles = getAllowedRegistrationRoles(callerRoles);

      if (allowedRoles.length === 0) {
        return res.status(403).json({
          success: false,
          message: `Your role (${callerRoles.join(', ')}) is not authorized to register users.`
        });
      }

      if (!roles || !Array.isArray(roles) || roles.length === 0) {
        return res.status(400).json({
          success: false,
          message: `Please specify user role(s). Allowed for you: ${allowedRoles.join(', ')}`
        });
      }

      const invalidRoles = roles.filter((r) => !ALL_ROLES.includes(r));
      if (invalidRoles.length > 0) {
        return res.status(400).json({
          success: false,
          message: `Invalid role(s): ${invalidRoles.join(', ')}`
        });
      }

      const unauthorizedRoles = roles.filter((r) => !allowedRoles.includes(r));
      if (unauthorizedRoles.length > 0) {
        return res.status(403).json({
          success: false,
          message: `Unauthorized role(s): [${unauthorizedRoles.join(', ')}]. As ${callerRoles.join(', ')}, you are only permitted to register: [${allowedRoles.join(', ')}]`
        });
      }

      userRoles = roles;
    }

    // Temporary password generation
    let finalPassword = password;
    let isTemporary = false;

    if (!finalPassword || finalPassword.trim() === '') {
      finalPassword = generateRandomTemporaryPassword();
      isTemporary = true;
    } else if (!isFirstUser) {
      // When registered by another user, enforce first-login password change
      isTemporary = true;
    }

    const user = await User.create({
      email: email.toLowerCase(),
      password: finalPassword,
      roles: userRoles,
      mustChangePassword: isTemporary,
      isTemporaryPassword: isTemporary,
      createdBy: req.user ? req.user._id : null
    });

    const token = generateToken(user._id);

    return res.status(201).json({
      success: true,
      message: isTemporary
        ? 'User registered successfully with a temporary password'
        : 'User registered successfully',
      data: {
        _id: user._id,
        email: user.email,
        roles: user.roles,
        accountStatus: user.accountStatus,
        mustChangePassword: user.mustChangePassword,
        temporaryPassword: isTemporary ? finalPassword : undefined,
        token: isFirstUser ? token : undefined
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * @desc    Login user
 * @route   POST /api/auth/login
 * @access  Public
 */
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password'
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    if (user.accountStatus !== 'active') {
      return res.status(403).json({
        success: false,
        message: `Your account is ${user.accountStatus}. Please contact administration.`
      });
    }

    user.lastLoginTime = new Date();
    await user.save();

    const token = generateToken(user._id);

    return res.status(200).json({
      success: true,
      message: user.mustChangePassword
        ? 'Temporary password detected. You must change your password to continue.'
        : 'Logged in successfully',
      data: {
        _id: user._id,
        email: user.email,
        roles: user.roles,
        accountStatus: user.accountStatus,
        mustChangePassword: !!user.mustChangePassword,
        lastLoginTime: user.lastLoginTime,
        token
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * @desc    Enforce changing password (e.g. on first login with temporary password)
 * @route   POST /api/auth/change-password
 * @access  Private
 */
export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Please provide both current and new password'
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long'
      });
    }

    if (confirmPassword && newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'New password and confirmation do not match'
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        success: false,
        message: 'New password cannot be identical to your temporary password'
      });
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current/temporary password is incorrect'
      });
    }

    user.password = newPassword;
    user.mustChangePassword = false;
    user.isTemporaryPassword = false;
    await user.save();

    const token = generateToken(user._id);

    return res.status(200).json({
      success: true,
      message: 'Password changed successfully. You may now access the platform.',
      data: {
        _id: user._id,
        email: user.email,
        roles: user.roles,
        accountStatus: user.accountStatus,
        mustChangePassword: false,
        token
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * @desc    Get registration permissions for current authenticated user
 * @route   GET /api/auth/registration-permissions
 * @access  Private
 */
export const getRegistrationPermissions = async (req, res) => {
  try {
    const callerRoles = req.user.roles || [];
    const allowedRoles = getAllowedRegistrationRoles(callerRoles);

    return res.status(200).json({
      success: true,
      data: {
        canRegister: allowedRoles.length > 0,
        callerRoles,
        allowedRoles
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * @desc    Get currently logged in user profile
 * @route   GET /api/auth/me
 * @access  Private
 */
export const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    return res.status(200).json({
      success: true,
      data: user
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * @desc    Request password reset code
 * @route   POST /api/auth/forgot-password
 * @access  Public
 */
export const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Please provide email' });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(404).json({ success: false, message: 'No user found with that email' });
    }

    // Generate 6-digit numeric reset code
    const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
    const hashedCode = crypto.createHash('sha256').update(resetCode).digest('hex');

    user.passwordResetCode = hashedCode;
    user.passwordResetCodeExpiry = Date.now() + 15 * 60 * 1000; // 15 mins
    await user.save();

    // Send reset code via Email (Nodemailer)
    const emailResult = await sendPasswordResetEmail(user.email, resetCode);

    // If user has linked Telegram, also send code to Telegram Bot
    let telegramResult = null;
    if (user.telegramChatId) {
      telegramResult = await sendTelegramMessage(
        user.telegramChatId,
        `🔐 <b>Password Reset Request</b>\n\nYour Vector Advert ERP verification code is: <code>${resetCode}</code>\n\nThis code will expire in 15 minutes. If you did not request this, please secure your account immediately.`
      );
    }

    return res.status(200).json({
      success: true,
      message: 'Password reset code generated and sent via email' + (user.telegramChatId ? ' and Telegram' : ''),
      emailDelivered: emailResult.success,
      telegramDelivered: !!(telegramResult && telegramResult.success),
      // For development/testing convenience:
      resetCode: process.env.NODE_ENV === 'production' ? undefined : resetCode
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Reset password using reset code
 * @route   POST /api/auth/reset-password
 * @access  Public
 */
export const resetPassword = async (req, res) => {
  try {
    const { email, code, newPassword } = req.body;
    if (!email || !code || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email, reset code and newPassword'
      });
    }

    const hashedCode = crypto.createHash('sha256').update(code.toString()).digest('hex');

    const user = await User.findOne({
      email: email.toLowerCase(),
      passwordResetCode: hashedCode,
      passwordResetCodeExpiry: { $gt: Date.now() }
    }).select('+passwordResetCode +passwordResetCodeExpiry');

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired password reset code'
      });
    }

    user.password = newPassword;
    user.passwordResetCode = undefined;
    user.passwordResetCodeExpiry = undefined;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Password has been reset successfully'
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Generate Telegram bot link / connection code for the authenticated user
 * @route   POST /api/auth/telegram/link-code
 * @access  Private
 */
export const getTelegramLinkCode = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Generate random code for deep linking
    const connectCode = crypto.randomBytes(6).toString('hex');
    user.telegramConnectCode = connectCode;
    await user.save();

    const botUsername = (process.env.TELEGRAM_BOT_USERNAME || '').trim().replace(/^@/, '');
    const deepLink = botUsername
      ? `https://t.me/${botUsername}?start=link_${connectCode}`
      : null;

    return res.status(200).json({
      success: true,
      data: {
        connectCode,
        linkCommand: `/link ${connectCode}`,
        botUsername: botUsername || null,
        deepLink,
        isLinked: !!user.telegramChatId,
        telegramUsername: user.telegramUsername || null
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Unlink Telegram bot from user profile
 * @route   POST /api/auth/telegram/unlink
 * @access  Private
 */
export const unlinkTelegram = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.telegramChatId = null;
    user.telegramUsername = null;
    user.telegramConnectCode = undefined;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Telegram account unlinked successfully'
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const escapeTelegramHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

/**
 * @desc    Auto-authenticate a linked user opening the Telegram Mini App via signed initData
 * @route   POST /api/auth/telegram/webapp-auth
 * @access  Public (verified via Telegram WebApp HMAC signature)
 */
export const loginWithTelegramWebApp = async (req, res) => {
  try {
    const { initData } = req.body || {};
    const verification = verifyTelegramWebAppInitData(initData);

    if (!verification.valid) {
      return res.status(401).json({
        success: false,
        message: verification.reason || 'Invalid Telegram WebApp authentication data'
      });
    }

    const tgUser = verification.telegramUser;
    const user = await User.findOne({ telegramChatId: String(tgUser.id) });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'No ERP account is linked to this Telegram account. Please log in once and link Telegram on the Dashboard.'
      });
    }

    if (user.accountStatus !== ACCOUNT_STATUS.ACTIVE) {
      return res.status(403).json({
        success: false,
        message: `Account is ${user.accountStatus}. Please contact administrator.`
      });
    }

    user.lastLoginTime = new Date();
    if (tgUser.username && user.telegramUsername !== tgUser.username) {
      user.telegramUsername = tgUser.username;
    }
    await user.save();

    const token = generateToken(user._id);

    return res.status(200).json({
      success: true,
      message: 'Telegram Mini App authenticated',
      data: {
        _id: user._id,
        email: user.email,
        roles: user.roles,
        accountStatus: user.accountStatus,
        mustChangePassword: user.mustChangePassword,
        telegramChatId: user.telegramChatId,
        telegramUsername: user.telegramUsername,
        lastLoginTime: user.lastLoginTime,
        token
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Send a test notification to the authenticated user's linked Telegram bot
 *          with a Direct Mini App button and `startapp` query parameter
 * @route   POST /api/auth/telegram/test-notification
 * @access  Private
 */
export const sendTestTelegramNotification = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (!user.telegramChatId) {
      return res.status(400).json({
        success: false,
        message: 'Your Telegram account is not linked yet. Please link your Telegram bot on the Dashboard first.'
      });
    }

    const {
      moduleKey = '',
      moduleName = 'ERP',
      submoduleKey = '',
      submoduleName = 'Overview',
      path: targetPath = '/dashboard',
      title,
      message
    } = req.body || {};

    const normalizedPath = String(targetPath || '/dashboard').startsWith('/')
      ? String(targetPath || '/dashboard')
      : `/${targetPath}`;

    const { directAppUrl, startAppParam } = buildTelegramDirectAppUrl(normalizedPath);
    if (!directAppUrl) {
      return res.status(400).json({
        success: false,
        message: 'TELEGRAM_BOT_DIRECT_LINK or TELEGRAM_BOT_USERNAME is not configured on the server.'
      });
    }

    const safeTitle = escapeTelegramHtml(
      title || `Test Notification: ${moduleName} → ${submoduleName}`
    );
    const safeBody = escapeTelegramHtml(
      message || `This is a test notification for ${moduleName} (${submoduleName}).`
    );
    const safeModule = escapeTelegramHtml(moduleName);
    const safeSubmodule = escapeTelegramHtml(submoduleName);
    const safePath = escapeTelegramHtml(normalizedPath);
    const safeUser = escapeTelegramHtml(user.email);

    const text =
      `🔔 <b>${safeTitle}</b>\n\n` +
      `${safeBody}\n\n` +
      `📦 <b>Module:</b> ${safeModule}\n` +
      `📑 <b>Submodule:</b> ${safeSubmodule}\n` +
      `🔗 <b>Route:</b> <code>${safePath}</code>\n` +
      `👤 <b>Triggered by:</b> ${safeUser}\n\n` +
      `<a href="${directAppUrl}">Open Bot App (${escapeTelegramHtml(startAppParam)})</a>`;

    const telegramResult = await sendTelegramMessage(user.telegramChatId, text, {
      disable_web_page_preview: true,
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: `Open ${submoduleName}`.slice(0, 64),
              url: directAppUrl
            }
          ]
        ]
      }
    });

    if (!telegramResult.success) {
      return res.status(502).json({
        success: false,
        message: telegramResult.error || telegramResult.message || 'Failed to deliver Telegram notification'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Test notification sent to Telegram!',
      data: {
        moduleKey,
        moduleName,
        submoduleKey,
        submoduleName,
        targetPath: normalizedPath,
        startAppParam,
        directAppUrl
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Update user roles (Admin / HR Manager only)
 * @route   PATCH /api/auth/users/:id/roles
 * @access  Private (Authorized roles only)
 */
export const updateUserRoles = async (req, res) => {
  try {
    const { roles } = req.body;
    if (!roles || !Array.isArray(roles) || roles.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Roles must be a non-empty array of strings'
      });
    }

    const invalidRoles = roles.filter((r) => !ALL_ROLES.includes(r));
    if (invalidRoles.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Invalid role(s): ${invalidRoles.join(', ')}`
      });
    }

    const callerRoles = req.user?.roles || [];
    const callerIsCeo = callerRoles.includes(ROLES.CEO) || callerRoles.includes(ROLES.SUPER_ADMIN);

    const targetUser = await User.findById(req.params.id);
    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const targetIsCeo = (targetUser.roles || []).includes(ROLES.CEO);
    if ((targetIsCeo || roles.includes(ROLES.CEO)) && !callerIsCeo) {
      return res.status(403).json({
        success: false,
        message: 'CEO role and account are independent and cannot be modified by HR or non-CEO roles.'
      });
    }

    targetUser.roles = roles;
    await targetUser.save();

    return res.status(200).json({
      success: true,
      message: 'User roles updated successfully',
      data: targetUser
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Check whether a CEO account already exists in the system
 * @route   GET /api/auth/ceo-setup/status
 * @access  Public
 */
export const getCeoSetupStatus = async (req, res) => {
  try {
    const ceoExists = await User.exists({ roles: ROLES.CEO });
    return res.status(200).json({
      success: true,
      data: {
        exists: Boolean(ceoExists)
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * @desc    One-time initial CEO registration (only allowed if no CEO exists yet)
 * @route   POST /api/auth/ceo-setup
 * @access  Public (locked once a CEO exists)
 */
export const setupCeo = async (req, res) => {
  try {
    const ceoExists = await User.exists({ roles: ROLES.CEO });
    if (ceoExists) {
      return res.status(409).json({
        success: false,
        exists: true,
        message: 'A CEO account already exists. CEO registration is locked.'
      });
    }

    const { email, password, confirmPassword, firstName, lastName, primaryPhone } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required to register the CEO account.'
      });
    }

    const trimmedEmail = String(email).trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.'
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.'
      });
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Password and confirm password do not match.'
      });
    }

    const existingUser = await User.findOne({ email: trimmedEmail });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'A user account with this email already exists.'
      });
    }

    const ceoUser = await User.create({
      email: trimmedEmail,
      password,
      roles: [ROLES.CEO],
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      mustChangePassword: false,
      isTemporaryPassword: false,
      createdBy: null
    });

    // Create linked executive employee profile so CEO works smoothly across dashboard/HR self-service
    let employee = await Employee.findOne({ email: trimmedEmail });
    if (!employee) {
      const count = await Employee.countDocuments();
      let empNum = `EMP-${String(count + 1).padStart(4, '0')}`;
      while (await Employee.exists({ employeeNumber: empNum })) {
        empNum = `EMP-${String(Math.floor(1000 + Math.random() * 9000))}`;
      }
      employee = await Employee.create({
        employeeNumber: empNum,
        user: ceoUser._id,
        name: {
          first: (firstName && String(firstName).trim()) || 'CEO',
          last: (lastName && String(lastName).trim()) || 'Executive'
        },
        email: trimmedEmail,
        primaryPhone: (primaryPhone && String(primaryPhone).trim()) || '+251900000000',
        jobTitle: 'Chief Executive Officer',
        department: 'Executive Management',
        employmentType: 'full-time',
        employmentStatus: 'active'
      });
    } else if (!employee.user) {
      employee.user = ceoUser._id;
      await employee.save();
    }

    return res.status(201).json({
      success: true,
      message: 'CEO account created successfully. You can now sign in with your credentials.',
      data: {
        _id: ceoUser._id,
        email: ceoUser.email,
        roles: ceoUser.roles,
        accountStatus: ceoUser.accountStatus,
        employeeNumber: employee.employeeNumber
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

