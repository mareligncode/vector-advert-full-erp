import { useState, useEffect, useCallback, useMemo, useId } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar as CalendarIcon,
  Plus,
  ChevronLeft,
  ChevronRight,
  MapPin,
  ExternalLink,
  Trash2,
  Paperclip,
  Edit2,
  X
} from 'lucide-react';
import communicationService from '../../services/communicationService';
import { useAuth } from '../../context/AuthContext';
import { useCommunication } from '../../hooks/useCommunication';
import { MANAGEMENT_ROLES, EXECUTIVE_ROLES, hasAnyRole } from '../../utils/rbac';
import NativeDialog from './components/NativeDialog';

const SOURCE_CHIPS = [
  { id: 'events', label: 'Meetings & Events', color: '#00ced1' },
  { id: 'reminders', label: 'Reminders', color: '#f59e0b' },
  { id: 'hr', label: 'HR & Leave', color: '#10b981' },
  { id: 'crm', label: 'CRM & Follow-Ups', color: '#3b82f6' },
  { id: 'operations', label: 'Operations', color: '#8b5cf6' },
  { id: 'finance', label: 'Invoices Due', color: '#ec4899' }
];

const EMPTY_EVENT = {
  title: '',
  description: '',
  eventType: 'meeting',
  startAt: '',
  endAt: '',
  allDay: false,
  visibility: 'participants',
  location: '',
  participantIds: [],
  remindMinutesBefore: '15',
  attachments: []
};

const toLocalDateTimeInput = (dateVal) => {
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const formatFileSize = (bytes) => {
  const size = Number(bytes);
  if (!Number.isFinite(size) || size <= 0) return '';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
};

export default function CommunicationCalendarPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { refreshSummary } = useCommunication();
  const canCompanyEvent = hasAnyRole(user, [...MANAGEMENT_ROLES, ...EXECUTIVE_ROLES]);

  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [viewMode, setViewMode] = useState('month'); // 'month' | 'agenda'
  const [activeSources, setActiveSources] = useState(() =>
    SOURCE_CHIPS.map((s) => s.id)
  );
  const [items, setItems] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState(null);
  const [form, setForm] = useState(EMPTY_EVENT);
  const [selectedItem, setSelectedItem] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const attachmentInputId = useId();

  const range = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const start = new Date(year, month, 1, 0, 0, 0, 0);
    const end = new Date(year, month + 1, 0, 23, 59, 59, 999);
    return { start, end };
  }, [cursorDate]);

  const fetchCalendar = useCallback(async () => {
    try {
      setLoading(true);
      const res = await communicationService.getCalendar({
        start: range.start.toISOString(),
        end: range.end.toISOString(),
        sources: activeSources.join(',')
      });
      if (res?.success) {
        setItems(res.data || []);
      }
    } finally {
      setLoading(false);
    }
  }, [range, activeSources]);

  useEffect(() => {
    fetchCalendar();
  }, [fetchCalendar]);

  useEffect(() => {
    communicationService.getUsers().then((res) => {
      if (res?.success) setUsers(res.data || []);
    }).catch(() => {});
  }, []);

  const monthGridDays = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells = [];
    for (let i = 0; i < startOffset; i += 1) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push(new Date(year, month, d));
    }
    return cells;
  }, [cursorDate]);

  const toggleSource = (id) => {
    setActiveSources((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((s) => s !== id)
          : prev
        : [...prev, id]
    );
  };

  const openCreateModal = (presetDate) => {
    const base = presetDate ? new Date(presetDate) : new Date();
    base.setHours(10, 0, 0, 0);
    const end = new Date(base.getTime() + 60 * 60_000);

    setEditingEventId(null);
    setForm({
      ...EMPTY_EVENT,
      startAt: toLocalDateTimeInput(base),
      endAt: toLocalDateTimeInput(end)
    });
    setErrorMsg('');
    setCreateOpen(true);
  };

  const openEditModal = (item) => {
    setEditingEventId(item.id);
    setForm({
      title: item.title || '',
      description: item.description || '',
      eventType: item.meta?.eventType || 'meeting',
      startAt: toLocalDateTimeInput(item.startAt),
      endAt: toLocalDateTimeInput(item.endAt || item.startAt),
      allDay: Boolean(item.allDay),
      visibility: item.meta?.visibility || 'participants',
      location: item.meta?.location || '',
      participantIds: (item.meta?.participants || [])
        .map((p) => String(p.user?._id || p.user))
        .filter(Boolean),
      remindMinutesBefore:
        item.meta?.remindMinutesBefore !== null &&
        item.meta?.remindMinutesBefore !== undefined
          ? String(item.meta.remindMinutesBefore)
          : '',
      attachments: item.meta?.attachments || []
    });
    setSelectedItem(null);
    setErrorMsg('');
    setCreateOpen(true);
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    try {
      setUploading(true);
      setErrorMsg('');
      const uploaded = [];
      for (const file of files) {
        const res = await communicationService.uploadAttachment(file);
        if (res?.success && res.data) {
          uploaded.push(res.data);
        }
      }
      if (uploaded.length > 0) {
        setForm((prev) => ({
          ...prev,
          attachments: [...prev.attachments, ...uploaded]
        }));
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Attachment upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSaveEvent = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');
      const payload = {
        ...form,
        startAt: new Date(form.startAt).toISOString(),
        endAt: new Date(form.endAt || form.startAt).toISOString(),
        remindMinutesBefore:
          form.remindMinutesBefore === '' ? null : Number(form.remindMinutesBefore),
        attachments: form.attachments
      };

      if (editingEventId) {
        await communicationService.updateCalendarEvent(editingEventId, payload);
      } else {
        await communicationService.createCalendarEvent(payload);
      }
      setCreateOpen(false);
      await Promise.all([fetchCalendar(), refreshSummary()]);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to save calendar event');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEvent = async (id) => {
    await communicationService.deleteCalendarEvent(id);
    setSelectedItem(null);
    await Promise.all([fetchCalendar(), refreshSummary()]);
  };

  const handleRsvp = async (id, rsvpStatus) => {
    await communicationService.rsvpCalendarEvent(id, rsvpStatus);
    setSelectedItem(null);
    await fetchCalendar();
  };

  const itemsForDay = (day) => {
    if (!day) return [];
    const dayStart = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, 0, 0, 0).getTime();
    const dayEnd = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59, 59, 999).getTime();
    return items.filter((it) => {
      const s = new Date(it.startAt).getTime();
      const e = new Date(it.endAt || it.startAt).getTime();
      return s <= dayEnd && e >= dayStart;
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <CalendarIcon className="w-5 h-5 text-[#00ced1]" />
            <span>Unified ERP Calendar</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Team meetings, reminders, HR leaves, CRM follow-ups, and production deadlines
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 p-1 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                viewMode === 'month' ? 'bg-[#00ced1] text-[#020617]' : ''
              }`}
            >
              Month
            </button>
            <button
              type="button"
              onClick={() => setViewMode('agenda')}
              className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                viewMode === 'agenda' ? 'bg-[#00ced1] text-[#020617]' : ''
              }`}
            >
              Agenda
            </button>
          </div>

          <button
            type="button"
            onClick={() => openCreateModal()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00ced1] text-[#020617] text-xs font-black cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Event</span>
          </button>
        </div>
      </div>

      {/* Month Switcher & Source Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setCursorDate(new Date(cursorDate.getFullYear(), cursorDate.getMonth() - 1, 1))
            }
            className="p-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 cursor-pointer"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm font-black min-w-[150px] text-center">
            {cursorDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
          </span>
          <button
            type="button"
            onClick={() =>
              setCursorDate(new Date(cursorDate.getFullYear(), cursorDate.getMonth() + 1, 1))
            }
            className="p-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 cursor-pointer"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setCursorDate(new Date())}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 cursor-pointer"
          >
            Today
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {SOURCE_CHIPS.map((chip) => {
            const active = activeSources.includes(chip.id);
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => toggleSource(chip.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold border cursor-pointer transition-opacity ${
                  active
                    ? 'bg-white dark:bg-[#0e1626] border-slate-300 dark:border-slate-700 opacity-100'
                    : 'opacity-45 bg-slate-100 dark:bg-slate-900 border-transparent'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: chip.color }}
                />
                <span>{chip.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Calendar Body */}
      {loading ? (
        <div className="text-xs text-slate-500 py-10 text-center">Loading calendar...</div>
      ) : viewMode === 'month' ? (
        <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 text-[11px] font-black text-slate-500 text-center py-2.5">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 auto-rows-[minmax(105px,auto)]">
            {monthGridDays.map((day, idx) => {
              const dayItems = itemsForDay(day);
              const isToday =
                day &&
                day.toDateString() === new Date().toDateString();
              return (
                <div
                  key={idx}
                  onClick={() => {
                    if (day) openCreateModal(day);
                  }}
                  className={`group border-r border-b border-slate-100 dark:border-slate-800/80 p-1.5 sm:p-2 space-y-1 min-w-0 transition-colors ${
                    day ? 'cursor-pointer hover:bg-cyan-50/40 dark:hover:bg-[#121c2e]/70' : ''
                  }`}
                >
                  {day && (
                    <>
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openCreateModal(day);
                          }}
                          aria-label={`Create event on ${day.toDateString()}`}
                          className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center cursor-pointer ${
                            isToday
                              ? 'bg-[#00ced1] text-[#020617]'
                              : 'group-hover:bg-slate-100 dark:group-hover:bg-slate-800'
                          }`}
                        >
                          {day.getDate()}
                        </button>
                        <Plus className="w-3 h-3 text-[#00ced1] opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                      <div className="space-y-1">
                        {dayItems.slice(0, 3).map((it) => (
                          <button
                            key={it.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedItem(it);
                            }}
                            className="w-full text-left px-1.5 py-0.5 rounded-md text-[10px] font-bold flex items-center gap-1 cursor-pointer text-slate-950"
                            style={{ backgroundColor: it.color || '#00ced1' }}
                          >
                            {it.meta?.attachments?.length > 0 && (
                              <Paperclip className="w-2.5 h-2.5 shrink-0" aria-label="Has attachments" />
                            )}
                            <span className="truncate">{it.title}</span>
                          </button>
                        ))}
                        {dayItems.length > 3 && (
                          <div className="text-[10px] font-bold text-slate-400 px-1">
                            +{dayItems.length - 3} more
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 p-10 text-center text-xs text-slate-500">
              No scheduled items in this month.
            </div>
          ) : (
            items.map((it) => (
              <button
                key={it.id}
                type="button"
                onClick={() => setSelectedItem(it)}
                className="w-full text-left p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 hover:border-[#00ced1]/50 flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: it.color || '#00ced1' }}
                  />
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-black truncate">{it.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {new Date(it.startAt).toLocaleString()} • {it.source}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {it.meta?.attachments?.length > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#00ced1]/15 text-[#008182] dark:text-[#00ced1]">
                      <Paperclip className="w-3 h-3" />
                      <span>{it.meta.attachments.length}</span>
                    </span>
                  )}
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800">
                    {it.status}
                  </span>
                </div>
              </button>
            ))
          )}
        </div>
      )}

      {/* Create / Edit Event Dialog */}
      <NativeDialog
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title={editingEventId ? 'Edit Calendar Event' : 'Create Calendar Event'}
      >
        <form onSubmit={handleSaveEvent} className="space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block font-bold mb-1">Event Title *</label>
            <input
              type="text"
              required
              autoFocus
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">Start *</label>
              <input
                type="datetime-local"
                required
                value={form.startAt}
                onChange={(e) => setForm({ ...form, startAt: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">End *</label>
              <input
                type="datetime-local"
                required
                value={form.endAt}
                onChange={(e) => setForm({ ...form, endAt: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">Visibility</label>
              <select
                value={form.visibility}
                onChange={(e) => setForm({ ...form, visibility: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
              >
                <option value="personal">Personal</option>
                <option value="participants">Invited Participants</option>
                {canCompanyEvent && <option value="company">Company-Wide</option>}
              </select>
            </div>

            <div>
              <label className="block font-bold mb-1">Remind Before</label>
              <select
                value={form.remindMinutesBefore}
                onChange={(e) => setForm({ ...form, remindMinutesBefore: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
              >
                <option value="">No reminder</option>
                <option value="15">15 minutes before</option>
                <option value="60">1 hour before</option>
                <option value="1440">1 day before</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold mb-1">Location / Meeting Link</label>
            <input
              type="text"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="Boardroom A or Google Meet link"
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
          </div>

          <div>
            <label className="block font-bold mb-1">Invite Participants</label>
            <select
              multiple
              value={form.participantIds}
              onChange={(e) =>
                setForm({
                  ...form,
                  participantIds: Array.from(e.target.selectedOptions).map((o) => o.value)
                })
              }
              className="w-full h-24 p-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            >
              {users
                .filter((u) => String(u._id) !== String(user?._id))
                .map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.fullName} ({u.email})
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block font-bold mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor={attachmentInputId} className="block font-bold">
              Attachments
            </label>
            <input
              id={attachmentInputId}
              type="file"
              multiple
              onChange={handleFileUpload}
              disabled={uploading}
              className="block w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-slate-100 dark:file:bg-slate-800 file:text-slate-700 dark:file:text-slate-200 hover:file:bg-[#00ced1]/20 file:cursor-pointer"
            />
            {uploading && (
              <span className="text-[11px] text-[#00ced1]">Uploading...</span>
            )}
            {form.attachments.length > 0 && (
              <ul className="space-y-1">
                {form.attachments.map((att, idx) => {
                  const sizeLabel = formatFileSize(att.fileSize);
                  return (
                    <li
                      key={att._id || att.fileUrl || idx}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-800"
                    >
                      <a
                        href={att.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 text-[11px] text-[#00ced1] hover:underline truncate"
                      >
                        <Paperclip className="w-3 h-3 shrink-0" />
                        <span className="truncate">{att.originalName || att.fileName}</span>
                        {sizeLabel && (
                          <span className="text-[10px] text-slate-400 shrink-0">
                            ({sizeLabel})
                          </span>
                        )}
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            attachments: prev.attachments.filter((_, i) => i !== idx)
                          }))
                        }
                        aria-label={`Remove ${att.originalName || att.fileName || 'attachment'}`}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="px-5 py-2 rounded-xl bg-[#00ced1] text-[#020617] font-black cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingEventId ? 'Save Changes' : 'Create Event'}
            </button>
          </div>
        </form>
      </NativeDialog>

      {/* Event / Projected Item Detail Dialog */}
      <NativeDialog
        isOpen={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        title={selectedItem?.title || 'Event Details'}
        maxWidthClass="max-w-md"
      >
        {selectedItem && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-[#00ced1]/15 text-[#008182] dark:text-[#00ced1]">
                {selectedItem.source}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800">
                {selectedItem.status}
              </span>
            </div>

            <div className="space-y-1 text-slate-600 dark:text-slate-300">
              <div>
                <strong>Start:</strong> {new Date(selectedItem.startAt).toLocaleString()}
              </div>
              <div>
                <strong>End:</strong> {new Date(selectedItem.endAt).toLocaleString()}
              </div>
              {selectedItem.meta?.location && (
                <div className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#00ced1]" />
                  <span>{selectedItem.meta.location}</span>
                </div>
              )}
              {selectedItem.description && (
                <p className="pt-2 text-slate-500">{selectedItem.description}</p>
              )}
              {selectedItem.meta?.attachments?.length > 0 && (
                <div className="pt-2 space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                    Attachments
                  </div>
                  <div className="space-y-1">
                    {selectedItem.meta.attachments.map((att, idx) => (
                      <a
                        key={att._id || idx}
                        href={att.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 text-[11px] text-[#00ced1] hover:underline truncate"
                      >
                        <Paperclip className="w-3 h-3 shrink-0" />
                        <span className="truncate">{att.originalName || att.fileName}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {selectedItem.source === 'CalendarEvent' && !selectedItem.editable && (
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => handleRsvp(selectedItem.id, 'accepted')}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-600 font-bold cursor-pointer"
                >
                  Accept Invite
                </button>
                <button
                  type="button"
                  onClick={() => handleRsvp(selectedItem.id, 'declined')}
                  className="px-3 py-1.5 rounded-xl bg-rose-500/15 text-rose-500 font-bold cursor-pointer"
                >
                  Decline
                </button>
              </div>
            )}

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              {selectedItem.targetPath && selectedItem.source !== 'CalendarEvent' && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedItem(null);
                    navigate(selectedItem.targetPath);
                  }}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-[#00ced1] text-[#020617] font-black cursor-pointer"
                >
                  <span>Open in Module</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              )}

              {selectedItem.editable && (
                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => openEditModal(selectedItem)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:text-[#00ced1] font-bold cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit Event</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteEvent(selectedItem.id)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-500/10 text-rose-500 font-bold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Event</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </NativeDialog>
    </div>
  );
}
