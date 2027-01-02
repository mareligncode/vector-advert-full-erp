import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Send, X, CheckCircle2, AlertCircle, ExternalLink } from 'lucide-react';
import { ERP_MODULES } from './Sidebar';
import { HR_NAV_ITEMS } from '../pages/hr/HRLayout';
import { STORE_NAV_ITEMS } from '../pages/store/StoreLayout';
import { PURCHASER_NAV_ITEMS } from '../pages/purchaser/PurchaserLayout';
import { FRONTDESK_NAV_ITEMS } from '../pages/front-desk/FrontDeskLayout';
import { COMMUNICATION_NAV_ITEMS } from '../pages/communication/communicationNav';
import { IT_NAV_ITEMS } from '../pages/it/itNav';
import authService from '../services/authService';
import { useAuth } from '../context/AuthContext';

const SUBMODULE_MAP = {
  hr: HR_NAV_ITEMS.map((item) => ({ key: item.key, name: item.label, path: item.to })),
  store: STORE_NAV_ITEMS.map((item) => ({ key: item.key, name: item.label, path: item.to })),
  purchaser: PURCHASER_NAV_ITEMS.map((item) => ({ key: item.key, name: item.label, path: item.to })),
  frontdesk: FRONTDESK_NAV_ITEMS.map((item) => ({ key: item.key, name: item.label, path: item.to })),
  communication: COMMUNICATION_NAV_ITEMS.map((item) => ({ key: item.key, name: item.label, path: item.to })),
  it: IT_NAV_ITEMS.map((item) => ({ key: item.key, name: item.label, path: item.to }))
};

const encodeStartAppParam = (path) => {
  const cleaned = String(path || '/dashboard')
    .trim()
    .replace(/^\/+|\/+$/g, '');
  if (!cleaned) return 'dashboard';
  return cleaned.replace(/\//g, '__').replace(/[^A-Za-z0-9_-]/g, '_');
};

export default function NotificationTestModal({ isOpen, onClose }) {
  const { user } = useAuth();

  const moduleOptions = useMemo(() => {
    const baseModules = [
      {
        key: 'dashboard',
        name: 'Dashboard',
        submodules: [{ key: 'overview', name: 'Main Dashboard', path: '/dashboard' }]
      },
      ...ERP_MODULES.map((mod) => ({
        key: mod.key,
        name: mod.name,
        submodules: SUBMODULE_MAP[mod.key] || [
          { key: 'overview', name: `${mod.name} Overview`, path: mod.path }
        ]
      }))
    ];
    return baseModules;
  }, []);

  const [selectedModuleKey, setSelectedModuleKey] = useState('store');
  const [selectedSubmoduleKey, setSelectedSubmoduleKey] = useState('requests');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [resultData, setResultData] = useState(null);

  const selectedModule = useMemo(
    () => moduleOptions.find((m) => m.key === selectedModuleKey) || moduleOptions[0],
    [moduleOptions, selectedModuleKey]
  );

  const selectedSubmodule = useMemo(
    () =>
      selectedModule?.submodules.find((s) => s.key === selectedSubmoduleKey) ||
      selectedModule?.submodules[0],
    [selectedModule, selectedSubmoduleKey]
  );

  const handleClose = () => {
    setErrorMsg('');
    setResultData(null);
    onClose();
  };

  const handleModuleChange = (nextModuleKey) => {
    setSelectedModuleKey(nextModuleKey);
    const nextMod = moduleOptions.find((m) => m.key === nextModuleKey);
    if (nextMod?.submodules?.length) {
      setSelectedSubmoduleKey(nextMod.submodules[0].key);
    }
    setResultData(null);
    setErrorMsg('');
  };

  const handleSubmoduleChange = (nextSubKey) => {
    setSelectedSubmoduleKey(nextSubKey);
    setResultData(null);
    setErrorMsg('');
  };

  if (!isOpen) return null;

  const targetPath = selectedSubmodule?.path || '/dashboard';
  const startAppPreview = encodeStartAppParam(targetPath);

  const handleSendTest = async (e) => {
    e.preventDefault();
    try {
      setSending(true);
      setErrorMsg('');
      setResultData(null);

      const res = await authService.sendTestTelegramNotification({
        moduleKey: selectedModule.key,
        moduleName: selectedModule.name,
        submoduleKey: selectedSubmodule.key,
        submoduleName: selectedSubmodule.name,
        path: targetPath,
        title: title.trim() || undefined,
        message: message.trim() || undefined
      });

      if (res.success) {
        setResultData(res.data);
      } else {
        setErrorMsg(res.message || 'Failed to send test notification');
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to send test notification');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#00ced1]" />
            <span>Telegram Notification Tester</span>
          </h3>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSendTest} className="p-6 overflow-y-auto space-y-4 text-xs">
          {!user?.telegramChatId && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-between gap-2">
              <span>Link your Telegram account first to receive test notifications.</span>
              <Link
                to="/dashboard"
                onClick={handleClose}
                className="shrink-0 font-bold underline hover:opacity-80"
              >
                Go to Dashboard
              </Link>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {resultData && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 space-y-2">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Test notification sent to your Telegram bot!</span>
              </div>
              {resultData.directAppUrl && (
                <a
                  href={resultData.directAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-mono text-[11px] underline break-all"
                >
                  <span>{resultData.directAppUrl}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Module *
              </label>
              <select
                value={selectedModuleKey}
                onChange={(e) => handleModuleChange(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00ced1]"
              >
                {moduleOptions.map((mod) => (
                  <option key={mod.key} value={mod.key}>
                    {mod.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Submodule *
              </label>
              <select
                value={selectedSubmodule?.key || ''}
                onChange={(e) => handleSubmoduleChange(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00ced1]"
              >
                {selectedModule?.submodules.map((sub) => (
                  <option key={sub.key} value={sub.key}>
                    {sub.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-800 space-y-1 font-mono text-[11px]">
            <div className="text-slate-500 dark:text-slate-400">
              Route: <span className="text-slate-900 dark:text-slate-200 font-bold">{targetPath}</span>
            </div>
            <div className="text-slate-500 dark:text-slate-400">
              startapp query: <span className="text-[#00ced1] font-bold">?startapp={startAppPreview}</span>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Notification Title (Optional)
            </label>
            <input
              type="text"
              placeholder={`Test Notification: ${selectedModule?.name} → ${selectedSubmodule?.name}`}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Notification Message (Optional)
            </label>
            <textarea
              rows={3}
              placeholder={`Please review ${selectedModule?.name} (${selectedSubmodule?.name}) in Vector ERP.`}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 resize-none"
            />
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={sending}
              className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold hover:opacity-95 shadow-md shadow-[#00ced1]/20 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{sending ? 'Sending...' : 'Send Test Notification'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
