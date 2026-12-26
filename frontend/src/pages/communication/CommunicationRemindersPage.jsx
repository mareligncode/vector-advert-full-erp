import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlarmClock,
  Plus,
  CheckCircle2,
  Clock,
  Trash2,
  Edit2,
  Bell,
  Send,
  Mail,
  ExternalLink
} from 'lucide-react';
import communicationService from '../../services/communicationService';
import { useCommunication } from '../../hooks/useCommunication';
import NativeDialog from './components/NativeDialog';

const EMPTY_REMINDER = {
  title: '',
  notes: '',
  remindAt: '',
  priority: 'medium',
  recurrence: 'none',
  channels: {
    inApp: true,
    telegram: true,
    email: false
  }
};

export default function CommunicationRemindersPage() {
  const navigate = useNavigate();
  const { lastEvent, refreshSummary } = useCommunication();

  const [bucket, setBucket] = useState('today'); // 'overdue' | 'today' | 'upcoming' | 'completed' | 'all'
  const [counts, setCounts] = useState({ overdue: 0, today: 0, upcoming: 0, completed: 0 });
  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_REMINDER);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchReminders = useCallback(async () => {
    try {
      const res = await communicationService.getReminders({ bucket });
      if (res?.success) {
        setReminders(res.data || []);
        if (res.counts) setCounts(res.counts);
      }
    } finally {
      setLoading(false);
    }
  }, [bucket]);

  useEffect(() => {
    fetchReminders();
  }, [fetchReminders, lastEvent]);

  const toLocalDateTimeInput = (value) => {
    const d = value ? new Date(value) : new Date(Date.now() + 30 * 60_000);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  };

  const openCreate = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_REMINDER,
      remindAt: toLocalDateTimeInput()
    });
    setErrorMsg('');
    setModalOpen(true);
  };

  const openEdit = (rem) => {
    setEditingId(rem._id);
    setForm({
      title: rem.title || '',
      notes: rem.notes || '',
      remindAt: toLocalDateTimeInput(rem.remindAt),
      priority: rem.priority || 'medium',
      recurrence: rem.recurrence || 'none',
      channels: {
        inApp: rem.channels?.inApp ?? true,
        telegram: rem.channels?.telegram ?? true,
        email: rem.channels?.email ?? false
      }
    });
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');
      const payload = {
        ...form,
        remindAt: new Date(form.remindAt).toISOString()
      };
      if (editingId) {
        await communicationService.updateReminder(editingId, payload);
      } else {
        await communicationService.createReminder(payload);
      }
      setModalOpen(false);
      await Promise.all([fetchReminders(), refreshSummary()]);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to save reminder');
    } finally {
      setSaving(false);
    }
  };

  const handleComplete = async (id) => {
    await communicationService.completeReminder(id);
    await Promise.all([fetchReminders(), refreshSummary()]);
  };

  const handleSnooze = async (id, minutes) => {
    await communicationService.snoozeReminder(id, { minutes });
    await Promise.all([fetchReminders(), refreshSummary()]);
  };

  const handleSnoozeTomorrow9Am = async (id) => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(9, 0, 0, 0);
    await communicationService.snoozeReminder(id, {
      snoozedUntil: tomorrow.toISOString()
    });
    await Promise.all([fetchReminders(), refreshSummary()]);
  };

  const handleDelete = async (id) => {
    await communicationService.deleteReminder(id);
    await Promise.all([fetchReminders(), refreshSummary()]);
  };

  const bucketTabs = [
    { id: 'overdue', label: 'Overdue', count: counts.overdue },
    { id: 'today', label: 'Today', count: counts.today },
    { id: 'upcoming', label: 'Upcoming', count: counts.upcoming },
    { id: 'completed', label: 'Completed', count: counts.completed },
    { id: 'all', label: 'All', count: null }
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <AlarmClock className="w-5 h-5 text-[#00ced1]" />
            <span>Reminders</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Dispatched automatically by the async reminder worker to In-App, Telegram, and Email
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00ced1] text-[#020617] text-xs font-black cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New Reminder</span>
        </button>
      </div>

      {/* Bucket Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {bucketTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setBucket(tab.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
              bucket === tab.id
                ? 'bg-[#00ced1] text-[#020617]'
                : 'bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <span>{tab.label}</span>
            {tab.count !== null && tab.count > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                  bucket === tab.id
                    ? 'bg-slate-950 text-[#00ced1]'
                    : tab.id === 'overdue'
                    ? 'bg-rose-500/15 text-rose-500'
                    : 'bg-slate-100 dark:bg-slate-800'
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* List */}
      {loading ? (
        <div className="text-xs text-slate-500 py-8 text-center">Loading reminders...</div>
      ) : reminders.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 p-10 text-center text-xs text-slate-500">
          No reminders in this bucket.
        </div>
      ) : (
        <div className="space-y-2.5">
          {reminders.map((rem) => {
            const isCompleted = rem.status === 'completed';
            return (
              <div
                key={rem._id}
                className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-500/15 text-amber-600 dark:text-amber-400">
                      {rem.priority}
                    </span>
                    {rem.recurrence !== 'none' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#00ced1]/15 text-[#008182] dark:text-[#00ced1]">
                        🔁 {rem.recurrence}
                      </span>
                    )}
                    <span className="text-[11px] text-slate-500">
                      {new Date(rem.remindAt).toLocaleString()}
                    </span>
                    <div className="flex items-center gap-1 text-slate-400">
                      {rem.channels?.inApp !== false && <Bell className="w-3 h-3" title="In-App" />}
                      {rem.channels?.telegram !== false && <Send className="w-3 h-3 text-sky-500" title="Telegram" />}
                      {rem.channels?.email === true && <Mail className="w-3 h-3 text-emerald-500" title="Email" />}
                    </div>
                  </div>

                  <h3
                    className={`text-xs sm:text-sm font-black ${
                      isCompleted ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {rem.title}
                  </h3>
                  {rem.notes && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">{rem.notes}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {rem.linkedEntity?.targetPath && rem.linkedEntity.targetPath !== '/communication/reminders' && (
                    <button
                      type="button"
                      onClick={() => navigate(rem.linkedEntity.targetPath)}
                      className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:text-[#00ced1] cursor-pointer"
                      title="Open linked item"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {!isCompleted && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleComplete(rem._id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Done</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSnooze(rem._id, 15)}
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-[11px] font-bold bg-slate-100 dark:bg-slate-800 hover:border-[#00ced1] cursor-pointer"
                      >
                        <Clock className="w-3 h-3" />
                        <span>+15m</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSnooze(rem._id, 60)}
                        className="px-2 py-1.5 rounded-xl text-[11px] font-bold bg-slate-100 dark:bg-slate-800 cursor-pointer"
                      >
                        +1h
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSnoozeTomorrow9Am(rem._id)}
                        className="px-2 py-1.5 rounded-xl text-[11px] font-bold bg-slate-100 dark:bg-slate-800 cursor-pointer"
                      >
                        Tomorrow 9 AM
                      </button>

                      <button
                        type="button"
                        onClick={() => openEdit(rem)}
                        className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:text-[#00ced1] cursor-pointer"
                        title="Edit"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDelete(rem._id)}
                    className="p-2 rounded-xl bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Reminder Dialog */}
      <NativeDialog
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Reminder' : 'Schedule Reminder'}
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block font-bold mb-1">Reminder Title *</label>
            <input
              type="text"
              required
              autoFocus
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-1">
              <label className="block font-bold mb-1">Remind At *</label>
              <input
                type="datetime-local"
                required
                value={form.remindAt}
                onChange={(e) => setForm({ ...form, remindAt: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
              />
            </div>

            <div>
              <label className="block font-bold mb-1">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            <div>
              <label className="block font-bold mb-1">Repeat</label>
              <select
                value={form.recurrence}
                onChange={(e) => setForm({ ...form, recurrence: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
              >
                <option value="none">Does not repeat</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold mb-1">Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
          </div>

          <div className="space-y-1.5">
            <span className="block font-bold">Delivery Channels</span>
            <div className="flex flex-wrap gap-4 pt-1">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.channels.inApp}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      channels: { ...form.channels, inApp: e.target.checked }
                    })
                  }
                />
                <span>In-App Notification</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.channels.telegram}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      channels: { ...form.channels, telegram: e.target.checked }
                    })
                  }
                />
                <span>Telegram Bot</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.channels.email}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      channels: { ...form.channels, email: e.target.checked }
                    })
                  }
                />
                <span>Email</span>
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#00ced1] text-[#020617] font-black cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingId ? 'Update Reminder' : 'Schedule Reminder'}
            </button>
          </div>
        </form>
      </NativeDialog>
    </div>
  );
}
