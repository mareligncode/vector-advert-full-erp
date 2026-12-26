import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Bell,
  MessageSquare,
  AlarmClock,
  StickyNote,
  Calendar,
  CheckCircle2,
  Clock,
  Pin,
  Plus,
  ArrowRight
} from 'lucide-react';
import communicationService from '../../services/communicationService';
import { useCommunication } from '../../hooks/useCommunication';

export default function CommunicationDashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { lastEvent, refreshSummary, markNotificationRead } = useCommunication();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickBody, setQuickBody] = useState('');
  const [quickMode, setQuickMode] = useState('note'); // 'note' | 'reminder'
  const [quickRemindAt, setQuickRemindAt] = useState('');
  const [savingQuick, setSavingQuick] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await communicationService.getDashboard();
      if (res?.success) {
        setData(res.data);
      }
    } catch {
      // Handled gracefully
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    communicationService
      .getDashboard()
      .then((res) => {
        if (active && res?.success) {
          setData(res.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [lastEvent]);

  const handleCompleteReminder = async (id) => {
    await communicationService.completeReminder(id);
    await Promise.all([loadDashboard(), refreshSummary()]);
  };

  const handleSnoozeReminder = async (id, minutes = 15) => {
    await communicationService.snoozeReminder(id, { minutes });
    await Promise.all([loadDashboard(), refreshSummary()]);
  };

  const handleNotificationClick = async (notif) => {
    if (!notif.isRead) {
      await markNotificationRead(notif._id);
    }
    if (notif.targetPath) {
      navigate(notif.targetPath);
    }
  };

  const handleQuickCreate = async (e) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    try {
      setSavingQuick(true);
      if (quickMode === 'note') {
        await communicationService.createNote({
          title: quickTitle.trim(),
          content: quickBody.trim() || quickTitle.trim(),
          kind: 'personal'
        });
      } else {
        const remindAt = quickRemindAt
          ? new Date(quickRemindAt).toISOString()
          : new Date(Date.now() + 30 * 60_000).toISOString();
        await communicationService.createReminder({
          title: quickTitle.trim(),
          notes: quickBody.trim(),
          remindAt
        });
      }
      setQuickTitle('');
      setQuickBody('');
      setQuickRemindAt('');
      await Promise.all([loadDashboard(), refreshSummary()]);
    } finally {
      setSavingQuick(false);
    }
  };

  const counts = data?.counts || {};
  const kpiCards = [
    {
      label: t('communication.dashboard.unreadNotifications', 'Unread Notifications'),
      value: counts.unreadNotifications || 0,
      to: '/communication/notifications',
      icon: Bell,
      accent: 'text-[#00ced1] bg-[#00ced1]/15'
    },
    {
      label: t('communication.dashboard.unreadMessages', 'Unread Messages'),
      value: counts.unreadMessages || 0,
      to: '/communication/messages',
      icon: MessageSquare,
      accent: 'text-sky-500 bg-sky-500/15'
    },
    {
      label: t('communication.dashboard.dueReminders', 'Due / Overdue Reminders'),
      value: counts.dueReminders || 0,
      to: '/communication/reminders',
      icon: AlarmClock,
      accent: 'text-amber-500 bg-amber-500/15'
    },
    {
      label: t('communication.dashboard.todayEvents', "Today's Events & Notices"),
      value: (counts.todayEvents || 0) + (counts.pinnedNotes || 0),
      to: '/communication/calendar',
      icon: Calendar,
      accent: 'text-emerald-500 bg-emerald-500/15'
    }
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            {t('communication.dashboard.title', 'Communication Hub')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {t(
              'communication.dashboard.subtitle',
              'Daily overview of notifications, messages, notes, calendar schedule, and reminders'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/communication/messages"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 hover:border-[#00ced1] transition-colors"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#00ced1]" />
            <span>{t('communication.nav.messages', 'Message')}</span>
          </Link>
          <Link
            to="/communication/reminders"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black bg-[#00ced1] text-[#020617] hover:brightness-95 transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('communication.reminders.newBtn', 'New Reminder')}</span>
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.to}
              to={card.to}
              className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 hover:border-[#00ced1]/60 transition-all shadow-xs flex items-center justify-between gap-3"
            >
              <div>
                <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  {card.label}
                </div>
                <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                  {loading ? '—' : card.value}
                </div>
              </div>
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${card.accent}`}>
                <Icon className="w-5 h-5" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* 3-Column Triage Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Panel 1: Due Reminders & Today's Schedule */}
        <section className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black flex items-center gap-2">
              <AlarmClock className="w-4 h-4 text-amber-500" />
              <span>{t('communication.dashboard.remindersAndSchedule', "Today's Reminders & Schedule")}</span>
            </h2>
            <Link
              to="/communication/reminders"
              className="text-xs font-bold text-[#00ced1] hover:underline flex items-center gap-1"
            >
              <span>All</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="space-y-2.5">
            {(data?.dueReminders || []).length === 0 ? (
              <p className="text-xs text-slate-500 py-3">
                {t('communication.dashboard.noDueReminders', 'No due or overdue reminders for today.')}
              </p>
            ) : (
              (data?.dueReminders || []).map((rem) => (
                <div
                  key={rem._id}
                  className="p-3 rounded-2xl bg-slate-50 dark:bg-[#152238] border border-slate-200/70 dark:border-slate-700/70 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {rem.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {new Date(rem.remindAt).toLocaleString()}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-500/15 text-amber-600 dark:text-amber-400 shrink-0">
                      {rem.priority}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCompleteReminder(rem._id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Done</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSnoozeReminder(rem._id, 15)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      <Clock className="w-3 h-3" />
                      <span>+15m</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>{t('communication.dashboard.todayCalendar', "Today's Calendar")}</span>
              <Link to="/communication/calendar" className="text-[#00ced1] hover:underline">
                Calendar
              </Link>
            </div>
            {(data?.todaySchedule || []).slice(0, 4).map((ev) => (
              <Link
                key={ev.id}
                to={ev.targetPath || '/communication/calendar'}
                className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: ev.color || '#00ced1' }}
                />
                <span className="text-xs font-semibold truncate flex-1">{ev.title}</span>
                <span className="text-[10px] text-slate-400 shrink-0">
                  {ev.allDay
                    ? 'All day'
                    : new Date(ev.startAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Panel 2: Recent Notifications & Conversations */}
        <section className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#00ced1]" />
              <span>{t('communication.dashboard.recentNotifications', 'Recent Notifications')}</span>
            </h2>
            <Link
              to="/communication/notifications"
              className="text-xs font-bold text-[#00ced1] hover:underline flex items-center gap-1"
            >
              <span>Inbox</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="space-y-2">
            {(data?.recentNotifications || []).length === 0 ? (
              <p className="text-xs text-slate-500 py-3">No notifications yet.</p>
            ) : (
              (data?.recentNotifications || []).slice(0, 4).map((n) => (
                <button
                  key={n._id}
                  type="button"
                  onClick={() => handleNotificationClick(n)}
                  className={`w-full text-left p-3 rounded-2xl border transition-colors cursor-pointer ${
                    n.isRead
                      ? 'bg-slate-50/70 dark:bg-[#121c2e]/70 border-slate-200/70 dark:border-slate-800'
                      : 'bg-[#00ced1]/10 border-[#00ced1]/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {n.title}
                    </span>
                    {!n.isRead && <span className="w-2 h-2 rounded-full bg-[#00ced1] shrink-0" />}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                    {n.message}
                  </p>
                </button>
              ))
            )}
          </div>

          <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>{t('communication.dashboard.recentMessages', 'Recent Messages')}</span>
              <Link to="/communication/messages" className="text-[#00ced1] hover:underline">
                Messages
              </Link>
            </div>
            {(data?.recentConversations || []).slice(0, 3).map((conv) => (
              <Link
                key={conv._id}
                to="/communication/messages"
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-[#152238] hover:border-[#00ced1] border border-transparent transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">
                    {conv.title ||
                      conv.participants
                        ?.map((p) => p.user?.email)
                        .filter(Boolean)
                        .join(', ')}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {conv.lastMessage?.preview || 'No messages yet'}
                  </div>
                </div>
                {conv.unreadCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-[#00ced1] text-[#020617]">
                    {conv.unreadCount}
                  </span>
                )}
              </Link>
            ))}
          </div>
        </section>

        {/* Panel 3: Pinned Notices & Quick Capture */}
        <section className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black flex items-center gap-2">
              <StickyNote className="w-4 h-4 text-emerald-500" />
              <span>{t('communication.dashboard.pinnedAndQuick', 'Pinned Notices & Quick Capture')}</span>
            </h2>
            <Link
              to="/communication/notes"
              className="text-xs font-bold text-[#00ced1] hover:underline flex items-center gap-1"
            >
              <span>Notes</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="space-y-2">
            {(data?.pinnedNotes || []).length === 0 ? (
              <p className="text-xs text-slate-500">No pinned announcements.</p>
            ) : (
              (data?.pinnedNotes || []).map((note) => (
                <Link
                  key={note._id}
                  to="/communication/notes"
                  className="block p-3 rounded-2xl bg-slate-50 dark:bg-[#152238] border border-slate-200/70 dark:border-slate-700/70 hover:border-[#00ced1]/50 transition-colors"
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                    <Pin className="w-3.5 h-3.5 text-[#00ced1] shrink-0" />
                    <span className="truncate">{note.title}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">
                    {note.content}
                  </p>
                </Link>
              ))
            )}
          </div>

          <form
            onSubmit={handleQuickCreate}
            className="pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5 text-xs"
          >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setQuickMode('note')}
                className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                  quickMode === 'note'
                    ? 'bg-[#00ced1] text-[#020617]'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                Quick Note
              </button>
              <button
                type="button"
                onClick={() => setQuickMode('reminder')}
                className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                  quickMode === 'reminder'
                    ? 'bg-[#00ced1] text-[#020617]'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                Quick Reminder
              </button>
            </div>

            <input
              type="text"
              required
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder={quickMode === 'note' ? 'Note title...' : 'Remind me to...'}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#00ced1]"
            />

            <textarea
              rows={2}
              value={quickBody}
              onChange={(e) => setQuickBody(e.target.value)}
              placeholder="Details (optional)..."
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#00ced1] resize-none"
            />

            {quickMode === 'reminder' && (
              <input
                type="datetime-local"
                value={quickRemindAt}
                onChange={(e) => setQuickRemindAt(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#00ced1]"
              />
            )}

            <button
              type="submit"
              disabled={savingQuick}
              className="w-full py-2.5 rounded-xl bg-[#00ced1] hover:brightness-95 text-[#020617] font-black cursor-pointer disabled:opacity-50"
            >
              {savingQuick ? 'Saving...' : quickMode === 'note' ? 'Save Personal Note' : 'Schedule Reminder'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
