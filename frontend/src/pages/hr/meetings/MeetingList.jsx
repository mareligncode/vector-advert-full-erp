import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Calendar,
  Clock,
  MapPin,
  Plus,
  Pencil,
  Trash2,
  Lock,
  Unlock,
  FileText,
  Upload,
  Download,
  Eye,
  X,
  Search,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Users
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { hasAnyRole, HR_ADMIN_ROLES, ACTIVE_ROLES } from '../../../utils/rbac';
import meetingService from '../../../services/meetingService';

const ROLE_LABELS = {
  ceo: 'CEO',
  cao: 'CAO',
  coo: 'COO',
  hrmanager: 'HR Manager',
  finance: 'Finance',
  purchasing: 'Purchasing',
  storekeeper: 'Storekeeper',
  designer: 'Designer',
  frontdesk: 'Front Desk',
  marketinghead: 'Marketing Head',
  marketingstaff: 'Marketing Staff',
  driver: 'Driver',
  itmanager: 'IT Manager',
  itstaff: 'IT Staff',
  securityofficer: 'Security Officer',
  employee: 'Employee',
  intern: 'Intern'
};

const formatRole = (role) => ROLE_LABELS[role] || role;

const formatDateTime = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const toLocalDateTimeInput = (value) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const buildFileHref = (fileUrl) => {
  if (!fileUrl) return '#';
  if (/^https?:\/\//i.test(fileUrl)) return fileUrl;
  const apiBase = import.meta.env.VITE_API_URL || '';
  const origin = apiBase.replace(/\/api\/?$/, '');
  return `${origin}${fileUrl.startsWith('/') ? '' : '/'}${fileUrl}`;
};

const isDeadlineLocked = (deadline) => {
  if (!deadline) return false;
  return Date.now() > new Date(deadline).getTime();
};

export default function MeetingList() {
  const { user } = useAuth();
  const isHrAdmin = hasAnyRole(user, HR_ADMIN_ROLES);
  const userRoles = useMemo(
    () => (Array.isArray(user?.roles) ? user.roles.map((r) => String(r).toLowerCase()) : []),
    [user]
  );

  const [meetings, setMeetings] = useState([]);
  const [selectedMeetingId, setSelectedMeetingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [feedback, setFeedback] = useState(null);

  // Create / Edit Meeting modal state
  const [meetingModalOpen, setMeetingModalOpen] = useState(false);
  const [editingMeeting, setEditingMeeting] = useState(null);
  const [savingMeeting, setSavingMeeting] = useState(false);
  const [meetingForm, setMeetingForm] = useState({
    title: '',
    description: '',
    meetingDate: '',
    submissionDeadline: '',
    location: '',
    agenda: '',
    status: 'scheduled',
    requiredRoles: []
  });

  // Submit / Edit Report modal state
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [subModalRole, setSubModalRole] = useState('');
  const [editingSub, setEditingSub] = useState(null);
  const [savingSub, setSavingSub] = useState(false);
  const [subForm, setSubForm] = useState({
    title: '',
    summary: '',
    file: null,
    removeFile: false
  });

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const fetchMeetings = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (search.trim()) params.search = search.trim();
      const res = await meetingService.getAll(params);
      const list = res?.data || [];
      setMeetings(list);
      setSelectedMeetingId((prev) => {
        if (prev && list.some((m) => m._id === prev)) return prev;
        return list[0]?._id || null;
      });
    } catch (err) {
      showFeedback('error', err?.response?.data?.message || 'Failed to load meetings.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    fetchMeetings();
  }, [fetchMeetings]);

  const selectedMeeting = useMemo(
    () => meetings.find((m) => m._id === selectedMeetingId) || null,
    [meetings, selectedMeetingId]
  );

  // Meeting Modal Helpers
  const openCreateMeeting = () => {
    setEditingMeeting(null);
    setMeetingForm({
      title: '',
      description: '',
      meetingDate: '',
      submissionDeadline: '',
      location: '',
      agenda: '',
      status: 'scheduled',
      requiredRoles: []
    });
    setMeetingModalOpen(true);
  };

  const openEditMeeting = (meeting) => {
    setEditingMeeting(meeting);
    const sharedDeadline = meeting.submissionDeadline || meeting.roleDeadlines?.[0]?.deadline || '';
    const roles =
      Array.isArray(meeting.requiredRoles) && meeting.requiredRoles.length > 0
        ? meeting.requiredRoles
        : (meeting.roleDeadlines || []).map((rd) => rd.role);
    setMeetingForm({
      title: meeting.title || '',
      description: meeting.description || '',
      meetingDate: toLocalDateTimeInput(meeting.meetingDate),
      submissionDeadline: toLocalDateTimeInput(sharedDeadline),
      location: meeting.location || '',
      agenda: meeting.agenda || '',
      status: meeting.status || 'scheduled',
      requiredRoles: roles
    });
    setMeetingModalOpen(true);
  };

  const toggleRequiredRole = (role) => {
    setMeetingForm((prev) => {
      const exists = prev.requiredRoles.includes(role);
      return {
        ...prev,
        requiredRoles: exists
          ? prev.requiredRoles.filter((r) => r !== role)
          : [...prev.requiredRoles, role]
      };
    });
  };

  const handleSaveMeeting = async (e) => {
    e.preventDefault();
    if (!meetingForm.title.trim() || !meetingForm.meetingDate || !meetingForm.submissionDeadline) {
      showFeedback('error', 'Meeting title, meeting date, and submission deadline are required.');
      return;
    }

    setSavingMeeting(true);
    try {
      const payload = {
        title: meetingForm.title.trim(),
        description: meetingForm.description.trim(),
        meetingDate: new Date(meetingForm.meetingDate).toISOString(),
        submissionDeadline: new Date(meetingForm.submissionDeadline).toISOString(),
        location: meetingForm.location.trim(),
        agenda: meetingForm.agenda.trim(),
        status: meetingForm.status,
        requiredRoles: meetingForm.requiredRoles
      };

      if (editingMeeting) {
        await meetingService.update(editingMeeting._id, payload);
        showFeedback('success', 'Meeting schedule updated successfully.');
      } else {
        const res = await meetingService.create(payload);
        setSelectedMeetingId(res?.data?._id || null);
        showFeedback('success', 'Meeting scheduled successfully.');
      }
      setMeetingModalOpen(false);
      fetchMeetings();
    } catch (err) {
      showFeedback('error', err?.response?.data?.message || 'Failed to save meeting.');
    } finally {
      setSavingMeeting(false);
    }
  };

  const handleDeleteMeeting = async (meeting) => {
    if (!window.confirm(`Delete meeting "${meeting.title}" and all its submitted reports?`)) return;
    try {
      await meetingService.remove(meeting._id);
      showFeedback('success', 'Meeting deleted successfully.');
      if (selectedMeetingId === meeting._id) setSelectedMeetingId(null);
      fetchMeetings();
    } catch (err) {
      showFeedback('error', err?.response?.data?.message || 'Failed to delete meeting.');
    }
  };

  // Submission Modal Helpers
  const openCreateSubmission = (role) => {
    setEditingSub(null);
    setSubModalRole(role);
    setSubForm({ title: '', summary: '', file: null, removeFile: false });
    setSubModalOpen(true);
  };

  const openEditSubmission = (sub) => {
    setEditingSub(sub);
    setSubModalRole(sub.role);
    setSubForm({
      title: sub.title || '',
      summary: sub.summary || '',
      file: null,
      removeFile: false
    });
    setSubModalOpen(true);
  };

  const handleSaveSubmission = async (e) => {
    e.preventDefault();
    if (!selectedMeeting || !subForm.title.trim()) {
      showFeedback('error', 'Report title is required.');
      return;
    }

    setSavingSub(true);
    try {
      const fd = new FormData();
      fd.append('role', subModalRole);
      fd.append('title', subForm.title.trim());
      fd.append('summary', subForm.summary.trim());
      if (subForm.file) {
        fd.append('file', subForm.file);
      }
      if (editingSub && subForm.removeFile) {
        fd.append('removeFile', 'true');
      }

      if (editingSub) {
        await meetingService.updateSubmission(selectedMeeting._id, editingSub._id, fd);
        showFeedback('success', 'Report updated successfully.');
      } else {
        await meetingService.createSubmission(selectedMeeting._id, fd);
        showFeedback('success', 'Report submitted successfully.');
      }
      setSubModalOpen(false);
      fetchMeetings();
    } catch (err) {
      showFeedback('error', err?.response?.data?.message || 'Failed to save report.');
      fetchMeetings();
    } finally {
      setSavingSub(false);
    }
  };

  const handleDeleteSubmission = async (sub) => {
    if (!selectedMeeting) return;
    if (!window.confirm(`Delete your submitted report "${sub.title}"?`)) return;
    try {
      await meetingService.deleteSubmission(selectedMeeting._id, sub._id);
      showFeedback('success', 'Report deleted successfully.');
      fetchMeetings();
    } catch (err) {
      showFeedback('error', err?.response?.data?.message || 'Failed to delete report.');
      fetchMeetings();
    }
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Meetings &amp; Role Reports
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            HR sets one shared submission deadline for all roles. After the deadline passes, nobody can upload, edit, or delete (read-only for everyone).
          </p>
        </div>
        {isHrAdmin && (
          <button
            type="button"
            onClick={openCreateMeeting}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 font-black text-xs transition-all cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Schedule Meeting</span>
          </button>
        )}
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 flex items-center gap-2.5 text-xs font-bold border ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span className="flex-1">{feedback.message}</span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search meetings by title, description, or location..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#00ced1]/40"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#00ced1]/40"
        >
          <option value="">All Statuses</option>
          <option value="scheduled">Scheduled</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {/* Main Layout */}
      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-[#00ced1]" />
          <span className="text-xs">Loading meetings...</span>
        </div>
      ) : meetings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0e1626] p-12 text-center space-y-2">
          <Calendar className="w-8 h-8 mx-auto text-slate-400" />
          <h3 className="text-sm font-black text-slate-700 dark:text-slate-200">No meetings scheduled</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isHrAdmin
              ? 'Click "Schedule Meeting" to post a meeting date and per-role document deadlines.'
              : 'HR has not posted any meeting schedules yet.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Meeting List */}
          <div className="lg:col-span-4 space-y-3">
            {meetings.map((m) => {
              const isSelected = m._id === selectedMeeting?._id;
              const sharedDeadline = m.submissionDeadline || m.roleDeadlines?.[0]?.deadline;
              const locked = Boolean(m.isLocked || isDeadlineLocked(sharedDeadline));
              return (
                <button
                  key={m._id}
                  type="button"
                  onClick={() => setSelectedMeetingId(m._id)}
                  className={`w-full text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#00ced1]/10 border-[#00ced1] shadow-sm'
                      : 'bg-white dark:bg-[#0e1626] border-slate-200 dark:border-slate-800 hover:border-[#00ced1]/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-black text-slate-900 dark:text-white line-clamp-1">
                      {m.title}
                    </h3>
                    <span
                      className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full shrink-0 ${
                        m.status === 'scheduled'
                          ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                          : m.status === 'completed'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {m.status}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#00ced1]" />
                      {formatDateTime(m.meetingDate)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <FileText className="w-3.5 h-3.5" />
                      {(m.submissions || []).length} report(s)
                    </span>
                  </div>
                  {sharedDeadline && (
                    <div className="mt-2 flex items-center justify-between text-[10px] font-bold">
                      <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        Due: {formatDateTime(sharedDeadline)}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 uppercase ${
                          locked ? 'text-rose-500' : 'text-emerald-500'
                        }`}
                      >
                        {locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                        {locked ? 'Locked' : 'Open'}
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right: Selected Meeting Detail */}
          <div className="lg:col-span-8 space-y-4">
            {selectedMeeting && (
              <>
                {/* Meeting Overview Card */}
                <div className="rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div className="space-y-1">
                      <h2 className="text-lg font-black text-slate-900 dark:text-white">
                        {selectedMeeting.title}
                      </h2>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-[#00ced1]" />
                          {formatDateTime(selectedMeeting.meetingDate)}
                        </span>
                        {selectedMeeting.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#00ced1]" />
                            {selectedMeeting.location}
                          </span>
                        )}
                      </div>
                    </div>
                    {isHrAdmin && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditMeeting(selectedMeeting)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] text-xs font-bold cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMeeting(selectedMeeting)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-bold cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {selectedMeeting.description && (
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {selectedMeeting.description}
                    </p>
                  )}

                  {selectedMeeting.agenda && (
                    <div className="rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200/70 dark:border-slate-700/70 p-3.5">
                      <div className="text-[11px] font-black uppercase text-slate-500 dark:text-slate-400 mb-1">
                        Agenda
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-line">
                        {selectedMeeting.agenda}
                      </p>
                    </div>
                  )}
                </div>

                {/* Single Shared Deadline & Required Roles */}
                <div className="rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                  {(() => {
                    const sharedDeadline = selectedMeeting.submissionDeadline || selectedMeeting.roleDeadlines?.[0]?.deadline;
                    const meetingLocked = Boolean(selectedMeeting.isLocked || isDeadlineLocked(sharedDeadline));
                    const rolesList =
                      Array.isArray(selectedMeeting.requiredRoles) && selectedMeeting.requiredRoles.length > 0
                        ? selectedMeeting.requiredRoles
                        : (selectedMeeting.roleDeadlines || []).map((rd) => rd.role);

                    return (
                      <>
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Users className="w-4 h-4 text-[#00ced1]" />
                            <h3 className="text-sm font-black text-slate-900 dark:text-white">
                              Submission Deadline (All Roles)
                            </h3>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-black uppercase px-2.5 py-1 rounded-full self-start sm:self-auto ${
                              meetingLocked
                                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {meetingLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                            {meetingLocked ? 'Locked — Read-Only for Everyone' : 'Open for Submissions'}
                          </span>
                        </div>

                        <div
                          className={`rounded-xl border px-3.5 py-2.5 flex items-center gap-2 text-xs font-bold ${
                            meetingLocked
                              ? 'bg-rose-500/5 border-rose-500/20 text-rose-700 dark:text-rose-300'
                              : 'bg-cyan-500/5 border-cyan-500/20 text-cyan-700 dark:text-cyan-300'
                          }`}
                        >
                          <Clock className="w-4 h-4 shrink-0" />
                          <span>
                            Deadline for all actors: <strong>{formatDateTime(sharedDeadline)}</strong>
                            {meetingLocked ? ' — Nobody can upload, edit, or delete.' : ''}
                          </span>
                        </div>

                        {rolesList.length === 0 ? (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            No roles selected for this meeting yet.
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {rolesList.map((role) => {
                              const userHasRole = userRoles.includes(role);
                              const canSubmit = userHasRole && !meetingLocked && selectedMeeting.status !== 'cancelled';
                              const roleSubCount = (selectedMeeting.submissions || []).filter(
                                (s) => s.role === role
                              ).length;

                              return (
                                <div
                                  key={role}
                                  className={`rounded-xl border p-3.5 flex items-center justify-between gap-2 ${
                                    meetingLocked
                                      ? 'bg-slate-50/70 dark:bg-[#111927] border-slate-200 dark:border-slate-800'
                                      : 'bg-white dark:bg-[#152238]/60 border-slate-200 dark:border-slate-700'
                                  }`}
                                >
                                  <div>
                                    <div className="text-xs font-black text-slate-900 dark:text-white">
                                      {formatRole(role)}
                                    </div>
                                    <div className="text-[10px] font-bold text-slate-400">
                                      {roleSubCount} submitted
                                    </div>
                                  </div>

                                  {canSubmit ? (
                                    <button
                                      type="button"
                                      onClick={() => openCreateSubmission(role)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 font-black text-[11px] cursor-pointer"
                                    >
                                      <Upload className="w-3 h-3" />
                                      <span>Submit</span>
                                    </button>
                                  ) : meetingLocked ? (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-500">
                                      <Lock className="w-3 h-3" />
                                      Read-Only
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-400">
                                      <Eye className="w-3 h-3" />
                                      Read-Only
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>

                {/* All Submitted Reports (Cross-Role Read-Only) */}
                <div className="rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#00ced1]" />
                      <h3 className="text-sm font-black text-slate-900 dark:text-white">
                        Submitted Reports ({(selectedMeeting.submissions || []).length})
                      </h3>
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Other roles&apos; reports are always read-only
                    </span>
                  </div>

                  {(selectedMeeting.submissions || []).length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                      No documents submitted yet for this meeting.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {selectedMeeting.submissions.map((sub) => {
                        const locked = sub.isLocked || isDeadlineLocked(sub.deadline);
                        const ownerId =
                          typeof sub.submittedBy === 'object' ? sub.submittedBy?._id : sub.submittedBy;
                        const isOwner = ownerId && String(ownerId) === String(user?._id);
                        const canEditOrDelete = isOwner && userRoles.includes(sub.role) && !locked;

                        return (
                          <div
                            key={sub._id}
                            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#152238]/50 p-4 space-y-2"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#00ced1]/15 text-[#008b8d] dark:text-[#00ced1]">
                                    {formatRole(sub.role)}
                                  </span>
                                  <h4 className="text-sm font-black text-slate-900 dark:text-white">
                                    {sub.title}
                                  </h4>
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                                  By <span className="font-bold">{sub.submittedByName || sub.submittedBy?.email || 'Staff'}</span>
                                  {' · '}
                                  {formatDateTime(sub.updatedAt || sub.createdAt)}
                                  {sub.lastEditedAt && ' (edited)'}
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                {locked ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-1 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400">
                                    <Lock className="w-3 h-3" />
                                    Locked
                                  </span>
                                ) : !canEditOrDelete ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-1 rounded-lg bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                    <Eye className="w-3 h-3" />
                                    Read-Only
                                  </span>
                                ) : null}

                                {canEditOrDelete && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => openEditSubmission(sub)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-[#00ced1] text-[11px] font-bold cursor-pointer"
                                    >
                                      <Pencil className="w-3 h-3" />
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteSubmission(sub)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-[11px] font-bold cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      Delete
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>

                            {sub.summary && (
                              <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-line">
                                {sub.summary}
                              </p>
                            )}

                            {sub.fileUrl && (
                              <div className="pt-1">
                                <a
                                  href={buildFileHref(sub.fileUrl)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] text-xs font-bold text-[#008b8d] dark:text-[#00ced1]"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>{sub.fileName || 'View / Download Document'}</span>
                                </a>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Create / Edit Meeting Modal (HR Admin Only) */}
      {meetingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-black text-slate-900 dark:text-white">
                {editingMeeting ? 'Edit Meeting Schedule' : 'Schedule New Meeting'}
              </h2>
              <button
                type="button"
                onClick={() => setMeetingModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveMeeting} className="overflow-y-auto p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1">
                    Meeting Title <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={meetingForm.title}
                    onChange={(e) => setMeetingForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g. Monthly Operations Review"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs sm:text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    Meeting Date &amp; Time <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={meetingForm.meetingDate}
                    onChange={(e) => setMeetingForm((p) => ({ ...p, meetingDate: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs sm:text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    Submission Deadline (All Roles) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={meetingForm.submissionDeadline}
                    onChange={(e) => setMeetingForm((p) => ({ ...p, submissionDeadline: e.target.value }))}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs sm:text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1">Location / Link</label>
                  <input
                    type="text"
                    value={meetingForm.location}
                    onChange={(e) => setMeetingForm((p) => ({ ...p, location: e.target.value }))}
                    placeholder="Conference Room A or Zoom link"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs sm:text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Status</label>
                <select
                  value={meetingForm.status}
                  onChange={(e) => setMeetingForm((p) => ({ ...p, status: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs sm:text-sm"
                >
                  <option value="scheduled">Scheduled</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Description</label>
                <textarea
                  rows={2}
                  value={meetingForm.description}
                  onChange={(e) => setMeetingForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Brief summary of the meeting..."
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Agenda</label>
                <textarea
                  rows={3}
                  value={meetingForm.agenda}
                  onChange={(e) => setMeetingForm((p) => ({ ...p, agenda: e.target.value }))}
                  placeholder="1. Department updates&#10;2. Blockers & next steps"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs sm:text-sm"
                />
              </div>

              {/* Required Roles Selector (all share the single submission deadline) */}
              <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <label className="text-xs font-black">
                    Select Roles Required to Submit Reports
                  </label>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    All selected roles share the same deadline above. After that deadline, nobody can upload, edit, or delete (read-only).
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {ACTIVE_ROLES.map((role) => {
                    const active = meetingForm.requiredRoles.includes(role);
                    return (
                      <button
                        key={role}
                        type="button"
                        onClick={() => toggleRequiredRole(role)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                          active
                            ? 'bg-[#00ced1] border-[#00ced1] text-slate-950'
                            : 'bg-white dark:bg-[#152238] border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {formatRole(role)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setMeetingModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingMeeting}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] disabled:opacity-60 text-slate-950 font-black text-xs cursor-pointer"
                >
                  {savingMeeting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingMeeting ? 'Save Changes' : 'Post Meeting'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Submit / Edit Role Report Modal */}
      {subModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="text-base font-black text-slate-900 dark:text-white">
                  {editingSub ? 'Edit Meeting Report' : 'Submit Meeting Report'}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Role: <span className="font-bold text-[#00ced1]">{formatRole(subModalRole)}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSubmission} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1">
                  Report Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={subForm.title}
                  onChange={(e) => setSubForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g. Finance Monthly Summary"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Summary / Notes</label>
                <textarea
                  rows={4}
                  value={subForm.summary}
                  onChange={(e) => setSubForm((p) => ({ ...p, summary: e.target.value }))}
                  placeholder="Key highlights, numbers, blockers, or action items..."
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  Attach Document (PDF, DOC, XLS, PPT, Image, ZIP)
                </label>
                <input
                  type="file"
                  onChange={(e) =>
                    setSubForm((p) => ({
                      ...p,
                      file: e.target.files?.[0] || null,
                      removeFile: false
                    }))
                  }
                  className="w-full text-xs file:mr-3 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-[#00ced1]/15 file:text-[#008b8d] dark:file:text-[#00ced1] file:font-bold"
                />
                {editingSub?.fileName && !subForm.file && !subForm.removeFile && (
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                    <span>Current file: {editingSub.fileName}</span>
                    <button
                      type="button"
                      onClick={() => setSubForm((p) => ({ ...p, removeFile: true }))}
                      className="text-rose-500 font-bold cursor-pointer"
                    >
                      Remove file
                    </button>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setSubModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingSub}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] disabled:opacity-60 text-slate-950 font-black text-xs cursor-pointer"
                >
                  {savingSub && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingSub ? 'Update Report' : 'Submit Report'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
