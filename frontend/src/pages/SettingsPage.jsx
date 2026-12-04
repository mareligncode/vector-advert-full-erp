import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Settings,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ShoppingCart,
  Globe,
  Sun,
  Moon,
  Monitor,
  ShieldCheck,
  KeyRound,
  Eye,
  EyeOff,
  Lock
} from 'lucide-react';
import inventoryService from '../services/inventoryService';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { hasAnyRole, MANAGEMENT_ROLES, STORE_ADMIN_ROLES, ROLES } from '../utils/rbac';

export default function SettingsPage() {
  const { i18n, t } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user, changePassword } = useAuth();
  const { themeMode, setThemeMode } = useTheme();

  const canViewStoreConfig = hasAnyRole(user, STORE_ADMIN_ROLES);
  const canToggleAutoPR = hasAnyRole(user, [ROLES.STOREKEEPER, ...MANAGEMENT_ROLES]);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [autoPREnabled, setAutoPREnabled] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Inline Change Password state
  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');

    if (!pwForm.currentPassword || !pwForm.newPassword) {
      setPwError(isAmharic ? 'እባክዎ የአሁኑን እና አዲሱን የይለፍ ቃል ያስገቡ።' : 'Please enter both current and new password.');
      return;
    }
    if (pwForm.newPassword.length < 6) {
      setPwError(isAmharic ? 'አዲሱ የይለፍ ቃል ቢያንስ 6 ቁምፊዎች መሆን አለበት።' : 'New password must be at least 6 characters.');
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwError(isAmharic ? 'አዲሱ የይለፍ ቃል እና ማረጋገጫው አይመሳሰሉም።' : 'New password and confirmation do not match.');
      return;
    }
    if (pwForm.currentPassword === pwForm.newPassword) {
      setPwError(isAmharic ? 'አዲሱ የይለፍ ቃል ከአሁኑ ጋር መመሳሰል የለበትም።' : 'New password must be different from current password.');
      return;
    }

    try {
      setPwSaving(true);
      const res = await changePassword(
        pwForm.currentPassword,
        pwForm.newPassword,
        pwForm.confirmPassword
      );
      if (res?.success) {
        setPwSuccess(
          isAmharic
            ? 'የይለፍ ቃልዎ በተሳካ ሁኔታ ተቀይሯል። አሁን መድረኩን መጠቀም ይችላሉ።'
            : res.message || t('auth.changePasswordSuccess', 'Password changed successfully. You may now access the platform.')
        );
        setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      }
    } catch (err) {
      setPwError(
        err.response?.data?.message ||
          err.message ||
          t('auth.changePasswordFailed', isAmharic ? 'የይለፍ ቃል መቀየር አልተቻለም።' : 'Failed to change password')
      );
    } finally {
      setPwSaving(false);
    }
  };

  const fetchConfig = async () => {
    if (!canViewStoreConfig) return;
    try {
      setLoading(true);
      const res = await inventoryService.getStoreConfig();
      if (res?.data) {
        setAutoPREnabled(Boolean(res.data.autoPurchaseRequestEnabled));
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to load store settings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConfig();
  }, [canViewStoreConfig]);

  const handleToggleAutoPR = async () => {
    if (!canToggleAutoPR || saving) return;
    const nextVal = !autoPREnabled;
    try {
      setSaving(true);
      setErrorMsg('');
      setSuccessMsg('');
      const res = await inventoryService.updateStoreConfig({ autoPurchaseRequestEnabled: nextVal });
      setAutoPREnabled(Boolean(res?.data?.autoPurchaseRequestEnabled));
      setSuccessMsg(
        res?.message ||
          (nextVal
            ? isAmharic
              ? 'ራስ-ሰር የግዥ ጥያቄ በርቷል።'
              : 'Auto Purchase Request enabled.'
            : isAmharic
            ? 'ራስ-ሰር የግዥ ጥያቄ ጠፍቷል።'
            : 'Auto Purchase Request disabled.')
      );
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to update store settings');
    } finally {
      setSaving(false);
    }
  };

  const themeOptions = [
    { mode: 'light', label: t('theme.light', isAmharic ? 'ብርሃን (Light)' : 'Light'), icon: Sun },
    { mode: 'dark', label: t('theme.dark', isAmharic ? 'ጨለማ (Dark)' : 'Dark'), icon: Moon },
    { mode: 'system', label: t('theme.system', isAmharic ? 'የስርዓት (System)' : 'System'), icon: Monitor }
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Settings className="w-7 h-7 text-[#00ced1]" />
            <span>{isAmharic ? 'ቅንብሮች (Settings)' : 'System & User Settings'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic
              ? 'ቋንቋ፣ ገጽታ (Light/Dark)፣ የመለያ ደህንነት እና የስርዓት ቅንብሮችን ያስተዳድሩ'
              : 'Manage language translation, appearance theme, account security, and role-based system preferences.'}
          </p>
        </div>

        {canViewStoreConfig && (
          <button
            type="button"
            onClick={fetchConfig}
            disabled={loading}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1626] text-slate-600 dark:text-slate-300 hover:text-[#00ced1] cursor-pointer transition-colors shadow-sm self-start sm:self-auto"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#00ced1]' : ''}`} />
          </button>
        )}
      </div>

      {/* Notifications */}
      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 1. Language & Translation */}
      <div className="p-6 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                {isAmharic ? 'ቋንቋ እና ትርጉም (Language & Translation)' : 'Language & Translation'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isAmharic
                  ? 'የስርዓቱን ቋንቋ በእንግሊዝኛ እና በአማርኛ መካከል ይቀይሩ።'
                  : 'Switch display language between English and Amharic (አማርኛ) across all modules.'}
              </p>
            </div>
          </div>

          <div className="flex items-center bg-slate-100 dark:bg-[#121c2e] p-1 rounded-xl border border-slate-200 dark:border-slate-700 shrink-0">
            <button
              type="button"
              onClick={() => i18n.changeLanguage('en')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                !isAmharic
                  ? 'bg-white dark:bg-[#0e1626] text-[#00ced1] shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              English (EN)
            </button>
            <button
              type="button"
              onClick={() => i18n.changeLanguage('am')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                isAmharic
                  ? 'bg-white dark:bg-[#0e1626] text-[#00ced1] shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              አማርኛ (AM)
            </button>
          </div>
        </div>
      </div>

      {/* 2. Appearance & Light/Dark Theme */}
      <div className="p-6 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
              {themeMode === 'dark' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                {isAmharic ? 'ገጽታ እና ብርሃን (Appearance / Light & Dark)' : 'Appearance & Theme (Light / Dark)'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isAmharic
                  ? 'የስርዓቱን ብርሃን (Light)፣ ጨለማ (Dark) ወይም የኮምፒውተር ምርጫ ይምረጡ።'
                  : 'Choose Light mode, Dark mode, or follow your system preference.'}
              </p>
            </div>
          </div>

          <div className="flex items-center bg-slate-100 dark:bg-[#121c2e] p-1 rounded-xl border border-slate-200 dark:border-slate-700 shrink-0">
            {themeOptions.map(({ mode, label, icon: Icon }) => {
              const active = themeMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setThemeMode(mode)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#0e1626] text-[#00ced1] shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3. Role-Based: Store Automation (Storekeeper & Management) */}
      {canViewStoreConfig && (
        <div className="p-6 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-2xl bg-[#00ced1]/15 text-[#00ced1] flex items-center justify-center shrink-0">
                <ShoppingCart className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                    {isAmharic
                      ? 'ራስ-ሰር የግዥ ጥያቄ ለገዢ (Auto Purchase Request)'
                      : 'Auto Purchase Request to Purchaser'}
                  </h2>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                      autoPREnabled
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        : 'bg-slate-200/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {loading
                      ? '...'
                      : autoPREnabled
                      ? isAmharic
                        ? 'በርቷል (ON)'
                        : 'ON'
                      : isAmharic
                      ? 'ጠፍቷል (OFF)'
                      : 'OFF'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {autoPREnabled
                    ? isAmharic
                      ? 'በርቷል፡ ማንኛውም ዕቃ ከዝቅተኛው የደህንነት መጠን (Minimum Safety) እኩል ወይም በታች ሲሆን፣ በReorder Level መጠን የግዥ ጥያቄ (PR) በራስ-ሰር ለገዢ ይላካል።'
                      : 'Enabled: Whenever an item reaches or drops below its Minimum Safety stock, a Purchase Request is automatically sent to Purchaser with quantity equal to its Reorder Level.'
                    : isAmharic
                    ? 'ጠፍቷል፡ የግዥ ጥያቄዎች በራስ-ሰር አይላኩም (በእጅ ብቻ ይላካሉ)።'
                    : 'Disabled: No automatic Purchase Requests are sent when stock drops. Purchase Requests must be created manually.'}
                </p>
              </div>
            </div>

            {canToggleAutoPR && (
              <button
                type="button"
                onClick={handleToggleAutoPR}
                disabled={loading || saving}
                className={`relative inline-flex h-8 w-16 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-50 ${
                  autoPREnabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
                }`}
                aria-label="Toggle Auto Purchase Request"
              >
                <span
                  className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-md transition-transform ${
                    autoPREnabled ? 'translate-x-9' : 'translate-x-1'
                  }`}
                />
              </button>
            )}
          </div>
        </div>
      )}

      {/* 4. Account & Change Own Password (All Actors) */}
      <div className="p-6 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800/80">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                {isAmharic ? 'የመለያ ደህንነት እና የይለፍ ቃል መቀየሪያ' : 'Account Security & Change Password'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {user?.email || 'User'} •{' '}
                <span className="font-mono uppercase text-[#00ced1]">
                  {(Array.isArray(user?.roles) ? user.roles.join(', ') : user?.role) || 'employee'}
                </span>
              </p>
            </div>
          </div>
        </div>

        {pwSuccess && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{pwSuccess}</span>
          </div>
        )}
        {pwError && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{pwError}</span>
          </div>
        )}

        <form onSubmit={handlePasswordSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-bold uppercase text-[10px] tracking-wider text-slate-500 mb-1">
                {isAmharic ? 'የአሁኑ የይለፍ ቃል *' : 'Current Password *'}
              </label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type={showCurrentPw ? 'text' : 'password'}
                  required
                  value={pwForm.currentPassword}
                  onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-[#00ced1]"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPw((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  aria-label="Toggle current password visibility"
                >
                  {showCurrentPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block font-bold uppercase text-[10px] tracking-wider text-slate-500 mb-1">
                {isAmharic ? 'አዲስ የይለፍ ቃል *' : 'New Password *'}
              </label>
              <div className="relative">
                <KeyRound className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type={showNewPw ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={pwForm.newPassword}
                  onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                  placeholder="Min 6 chars"
                  className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-[#00ced1]"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPw((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  aria-label="Toggle new password visibility"
                >
                  {showNewPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block font-bold uppercase text-[10px] tracking-wider text-slate-500 mb-1">
                {isAmharic ? 'አዲሱን የይለፍ ቃል አረጋግጥ *' : 'Confirm New Password *'}
              </label>
              <div className="relative">
                <KeyRound className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type={showNewPw ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={pwForm.confirmPassword}
                  onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-[#00ced1]"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={pwSaving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold hover:opacity-95 shadow-md shadow-[#00ced1]/20 transition-all cursor-pointer disabled:opacity-50"
            >
              <KeyRound className="w-4 h-4" />
              <span>
                {pwSaving
                  ? isAmharic
                    ? 'በመቀየር ላይ...'
                    : 'Updating...'
                  : isAmharic
                  ? 'የይለፍ ቃል ቀይር'
                  : 'Update Password'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
