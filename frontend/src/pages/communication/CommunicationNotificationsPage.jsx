import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  ExternalLink,
  Trash2,
  Check,
  Send
} from 'lucide-react';
import communicationService from '../../services/communicationService';
import { useAuth } from '../../context/AuthContext';
import { useCommunication } from '../../hooks/useCommunication';

const CATEGORY_OPTIONS = [
  { id: '', label: 'All Categories' },
  { id: 'reminder', label: 'Reminders' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'message', label: 'Messages' },
  { id: 'note', label: 'Notes' },
  { id: 'hr', label: 'HR' },
  { id: 'store', label: 'Store' },
  { id: 'purchaser', label: 'Purchaser' },
  { id: 'frontdesk', label: 'Front Desk' },
  { id: 'system', label: 'System' }
];

export default function CommunicationNotificationsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { lastEvent, markNotificationRead, markAllNotificationsRead, refreshSummary } =
    useCommunication();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [readFilter, setReadFilter] = useState('all'); // 'all' | 'unread'
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    try {
      const params = {};
      if (readFilter === 'unread') params.isRead = 'false';
      if (category) params.category = category;
      const res = await communicationService.getNotifications(params);
      if (res?.success) {
        setNotifications(res.data || []);
        setUnreadCount(res.unreadCount || 0);
      }
    } finally {
      setLoading(false);
    }
  }, [readFilter, category]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications, lastEvent]);

  const handleMarkRead = async (id) => {
    await markNotificationRead(id);
    await loadNotifications();
  };

  const handleMarkAllRead = async () => {
    await markAllNotificationsRead(category || undefined);
    await loadNotifications();
  };

  const handleDelete = async (id) => {
    await communicationService.deleteNotification(id);
    await Promise.all([loadNotifications(), refreshSummary()]);
  };

  const handleOpenTarget = async (item) => {
    if (!item.isRead) {
      await markNotificationRead(item._id);
    }
    if (item.targetPath) {
      navigate(item.targetPath);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#00ced1]" />
            <span>Notifications Inbox</span>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-xs font-black bg-[#00ced1] text-[#020617]">
                {unreadCount} unread
              </span>
            )}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Real-time alerts from ERP approvals, reminders, calendar invites, and @mentions
          </p>
        </div>

        <button
          type="button"
          onClick={handleMarkAllRead}
          disabled={unreadCount === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 hover:border-[#00ced1] disabled:opacity-40 cursor-pointer self-start sm:self-auto"
        >
          <CheckCheck className="w-4 h-4 text-[#00ced1]" />
          <span>Mark all read</span>
        </button>
      </div>

      {!user?.telegramChatId && (
        <div className="p-3.5 rounded-2xl bg-sky-500/10 border border-sky-500/25 text-xs text-sky-700 dark:text-sky-300 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Send className="w-4 h-4 shrink-0" />
            <span>Connect your Telegram bot on the Main Dashboard to also receive instant push alerts with Mini App deep-links.</span>
          </div>
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="shrink-0 font-black underline cursor-pointer"
          >
            Link Telegram
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {[
            { id: 'all', label: 'All' },
            { id: 'unread', label: 'Unread Only' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setReadFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                readFilter === tab.id
                  ? 'bg-[#00ced1] text-[#020617]'
                  : 'bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800"
        >
          {CATEGORY_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Notification List */}
      {loading ? (
        <div className="text-xs text-slate-500 py-8 text-center">Loading notifications...</div>
      ) : notifications.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 p-10 text-center text-xs text-slate-500">
          You&apos;re all caught up! No notifications in this view.
        </div>
      ) : (
        <div className="space-y-2.5">
          {notifications.map((item) => (
            <div
              key={item._id}
              className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                item.isRead
                  ? 'bg-white dark:bg-[#0e1626] border-slate-200/80 dark:border-slate-800'
                  : 'bg-[#00ced1]/10 border-[#00ced1]/30'
              }`}
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {item.category}
                  </span>
                  {item.channelsDelivered?.telegram && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-600 dark:text-sky-400">
                      Telegram sent
                    </span>
                  )}
                  <span className="text-[11px] text-slate-400">
                    {new Date(item.createdAt).toLocaleString()}
                  </span>
                </div>
                <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">{item.message}</p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {item.targetPath && (
                  <button
                    type="button"
                    onClick={() => handleOpenTarget(item)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#00ced1] text-[#020617] hover:brightness-95 cursor-pointer"
                  >
                    <span>Open</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                )}
                {!item.isRead && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(item._id)}
                    title="Mark as read"
                    className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:text-[#00ced1] cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(item._id)}
                  title="Dismiss"
                  className="p-2 rounded-xl bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
