import { useState, useEffect, useCallback, useId } from 'react';
import {
  StickyNote,
  Plus,
  Search,
  Pin,
  CheckCircle2,
  CheckSquare,
  Trash2,
  AlarmClock,
  Paperclip,
  Edit2,
  X
} from 'lucide-react';
import communicationService from '../../services/communicationService';
import { useAuth } from '../../context/AuthContext';
import { useCommunication } from '../../hooks/useCommunication';
import { MANAGEMENT_ROLES, EXECUTIVE_ROLES, hasAnyRole } from '../../utils/rbac';
import NativeDialog from './components/NativeDialog';

const EMPTY_FORM = {
  title: '',
  content: '',
  checklist: [],
  kind: 'personal',
  targetScope: 'self',
  sharedWithUsers: [],
  pinned: false,
  tagsText: '',
  attachments: []
};

export default function CommunicationNotesPage() {
  const { user } = useAuth();
  const { refreshSummary } = useCommunication();
  const canBroadcast = hasAnyRole(user, [...MANAGEMENT_ROLES, ...EXECUTIVE_ROLES]);

  const [notes, setNotes] = useState([]);
  const [users, setUsers] = useState([]);
  const [kindFilter, setKindFilter] = useState('all');
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [newChecklistItem, setNewChecklistItem] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [reminderTargetNote, setReminderTargetNote] = useState(null);
  const [remindAtInput, setRemindAtInput] = useState('');

  const titleInputId = useId();
  const contentInputId = useId();
  const checklistInputId = useId();
  const attachmentInputId = useId();

  const fetchNotes = useCallback(async () => {
    try {
      const params = {};
      if (kindFilter !== 'all') params.kind = kindFilter;
      if (pinnedOnly) params.pinned = 'true';
      if (search.trim()) params.search = search.trim();
      const res = await communicationService.getNotes(params);
      if (res?.success) setNotes(res.data || []);
    } finally {
      setLoading(false);
    }
  }, [kindFilter, pinnedOnly, search]);

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  useEffect(() => {
    communicationService.getUsers().then((res) => {
      if (res?.success) setUsers(res.data || []);
    }).catch(() => {});
  }, []);

  const openCreate = () => {
    setEditingNote(null);
    setForm(EMPTY_FORM);
    setNewChecklistItem('');
    setErrorMsg('');
    setModalOpen(true);
  };

  const openEdit = (note) => {
    setEditingNote(note);
    setForm({
      title: note.title || '',
      content: note.content || '',
      checklist: (note.checklist || []).map((item) => ({
        _id: item._id,
        text: item.text || '',
        checked: Boolean(item.checked)
      })),
      kind: note.kind || 'personal',
      targetScope: note.targetScope || 'self',
      sharedWithUsers: (note.sharedWithUsers || []).map((u) => u._id || u),
      pinned: Boolean(note.pinned),
      tagsText: (note.tags || []).join(', '),
      attachments: note.attachments || []
    });
    setNewChecklistItem('');
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleAddChecklistItem = () => {
    const trimmed = newChecklistItem.trim();
    if (!trimmed) return;
    setForm((prev) => ({
      ...prev,
      checklist: [...prev.checklist, { text: trimmed, checked: false }]
    }));
    setNewChecklistItem('');
  };

  const handleChecklistKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (e.nativeEvent?.isComposing || e.keyCode === 229) return;
      handleAddChecklistItem();
    }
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanedChecklist = form.checklist
      .filter((item) => item.text && item.text.trim())
      .map((item) => ({
        ...(item._id ? { _id: item._id } : {}),
        text: item.text.trim(),
        checked: Boolean(item.checked)
      }));

    if (!form.content.trim() && cleanedChecklist.length === 0) {
      setErrorMsg('Please enter note content or add at least one checklist item.');
      return;
    }

    try {
      setSaving(true);
      setErrorMsg('');
      const payload = {
        title: form.title.trim(),
        content: form.content.trim(),
        checklist: cleanedChecklist,
        kind: form.kind,
        targetScope:
          form.kind === 'personal'
            ? 'self'
            : form.kind === 'shared'
            ? 'users'
            : form.targetScope === 'self'
            ? 'all'
            : form.targetScope,
        sharedWithUsers: form.kind === 'shared' ? form.sharedWithUsers : [],
        pinned: canBroadcast ? form.pinned : false,
        tags: form.tagsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        attachments: form.attachments
      };

      if (editingNote) {
        await communicationService.updateNote(editingNote._id, payload);
      } else {
        await communicationService.createNote(payload);
      }
      setModalOpen(false);
      await Promise.all([fetchNotes(), refreshSummary()]);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to save note');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleCardChecklist = async (note, item) => {
    const nextChecked = !item.checked;
    const previousNotes = notes;
    setNotes((prev) =>
      prev.map((n) =>
        n._id === note._id
          ? {
              ...n,
              checklist: (n.checklist || []).map((c) =>
                c._id === item._id ? { ...c, checked: nextChecked } : c
              )
            }
          : n
      )
    );
    try {
      const res = await communicationService.toggleNoteChecklistItem(
        note._id,
        item._id,
        nextChecked
      );
      if (res?.success && res.data) {
        setNotes((prev) =>
          prev.map((n) => (n._id === note._id ? res.data : n))
        );
      }
    } catch {
      setNotes(previousNotes);
    }
  };

  const handleAcknowledge = async (id) => {
    await communicationService.acknowledgeNote(id);
    await fetchNotes();
  };

  const handleDelete = async (id) => {
    await communicationService.deleteNote(id);
    await Promise.all([fetchNotes(), refreshSummary()]);
  };

  const handleCreateReminderFromNote = async (e) => {
    e.preventDefault();
    if (!reminderTargetNote || !remindAtInput) return;
    await communicationService.createReminder({
      title: `Note: ${reminderTargetNote.title}`,
      notes: reminderTargetNote.content.slice(0, 240),
      remindAt: new Date(remindAtInput).toISOString(),
      linkedEntity: {
        entityType: 'CommunicationNote',
        entityId: reminderTargetNote._id,
        label: reminderTargetNote.title,
        targetPath: '/communication/notes'
      }
    });
    setReminderTargetNote(null);
    setRemindAtInput('');
    await refreshSummary();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <StickyNote className="w-5 h-5 text-[#00ced1]" />
            <span>Notes &amp; Announcements</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Personal memos, team-shared notes, and pinned company notices
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00ced1] text-[#020617] text-xs font-black hover:brightness-95 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New Note</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: 'All' },
            { id: 'announcement', label: 'Announcements' },
            { id: 'shared', label: 'Shared' },
            { id: 'personal', label: 'Personal' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setKindFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                kindFilter === tab.id
                  ? 'bg-[#00ced1] text-[#020617]'
                  : 'bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPinnedOnly((p) => !p)}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
              pinnedOnly
                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                : 'bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Pin className="w-3.5 h-3.5" />
            <span>Pinned</span>
          </button>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes or tags..."
            className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-[#00ced1]"
          />
        </div>
      </div>

      {/* Notes Grid */}
      {loading ? (
        <div className="text-xs text-slate-500 py-8 text-center">Loading notes...</div>
      ) : notes.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 p-10 text-center text-xs text-slate-500">
          No notes found matching the current filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {notes.map((note) => {
            const isAuthor = String(note.author?._id || note.author) === String(user?._id);
            const canToggleChecklist = note.kind !== 'announcement' || isAuthor || canBroadcast;
            const checklist = Array.isArray(note.checklist) ? note.checklist : [];
            const completedCount = checklist.filter((item) => item.checked).length;
            const acked = (note.acknowledgedBy || []).some(
              (a) => String(a.user) === String(user?._id)
            );
            return (
              <article
                key={note._id}
                className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 p-5 flex flex-col justify-between gap-4 shadow-xs"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-[#00ced1]/15 text-[#008182] dark:text-[#00ced1]">
                        {note.kind}
                      </span>
                      {note.pinned && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400">
                          <Pin className="w-2.5 h-2.5" />
                          Pinned
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-400 shrink-0">
                      {new Date(note.updatedAt).toLocaleDateString()}
                    </span>
                  </div>

                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    {note.title}
                  </h3>
                  {note.content && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                      {note.content}
                    </p>
                  )}

                  {checklist.length > 0 && (
                    <div className="pt-1 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <CheckSquare className="w-3.5 h-3.5 text-[#00ced1]" />
                          <span>Checklist</span>
                        </span>
                        <span>
                          {completedCount}/{checklist.length} completed
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-[#00ced1] transition-all duration-200"
                          style={{
                            width: `${Math.round((completedCount / checklist.length) * 100)}%`
                          }}
                        />
                      </div>
                      <ul className="space-y-0.5">
                        {checklist.map((item) => (
                          <li key={item._id || item.text}>
                            <label
                              className={`flex items-start gap-2.5 px-1.5 py-1 rounded-lg text-xs transition-colors ${
                                canToggleChecklist
                                  ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60'
                                  : 'cursor-not-allowed opacity-75'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={Boolean(item.checked)}
                                disabled={!canToggleChecklist}
                                onChange={() => handleToggleCardChecklist(note, item)}
                                className="mt-0.5 w-4 h-4 rounded accent-[#00ced1] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00ced1] focus-visible:outline-offset-2 disabled:cursor-not-allowed shrink-0"
                              />
                              <span
                                className={
                                  item.checked
                                    ? 'line-through text-slate-400 dark:text-slate-500'
                                    : 'text-slate-700 dark:text-slate-200'
                                }
                              >
                                {item.text}
                              </span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {note.tags?.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {note.tags.map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {note.attachments?.length > 0 && (
                    <div className="space-y-1 pt-1">
                      {note.attachments.map((att, idx) => (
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
                  )}
                </div>

                <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-slate-400 truncate">
                    By {note.author?.email || 'User'}
                  </span>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {note.kind === 'announcement' && (
                      <button
                        type="button"
                        onClick={() => handleAcknowledge(note._id)}
                        disabled={acked}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-bold cursor-pointer ${
                          acked
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 cursor-default'
                            : 'bg-slate-100 dark:bg-slate-800 hover:bg-emerald-500/20'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{acked ? 'Acknowledged' : 'Acknowledge'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setReminderTargetNote(note);
                        setRemindAtInput(
                          new Date(Date.now() + 60 * 60_000).toISOString().slice(0, 16)
                        );
                      }}
                      title="Set Reminder from Note"
                      className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:text-[#00ced1] cursor-pointer"
                    >
                      <AlarmClock className="w-3.5 h-3.5" />
                    </button>

                    {isAuthor && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(note)}
                          title="Edit note"
                          className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:text-[#00ced1] cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(note._id)}
                          title="Delete note"
                          className="p-1.5 rounded-lg bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Note Dialog */}
      <NativeDialog
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingNote ? 'Edit Note' : 'Create Note / Notice'}
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500">
              {errorMsg}
            </div>
          )}

          <div>
            <label htmlFor={titleInputId} className="block font-bold mb-1">
              Title *
            </label>
            <input
              id={titleInputId}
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
              <label className="block font-bold mb-1">Type</label>
              <select
                value={form.kind}
                onChange={(e) => setForm({ ...form, kind: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
              >
                <option value="personal">Personal Note</option>
                <option value="shared">Shared with Team</option>
                {canBroadcast && <option value="announcement">Company Announcement</option>}
              </select>
            </div>

            {canBroadcast && form.kind === 'announcement' && (
              <label className="flex items-center gap-2 pt-5 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.pinned}
                  onChange={(e) => setForm({ ...form, pinned: e.target.checked })}
                />
                <span>Pin announcement to top</span>
              </label>
            )}
          </div>

          {form.kind === 'shared' && (
            <div>
              <label className="block font-bold mb-1">Share With Users</label>
              <select
                multiple
                value={form.sharedWithUsers}
                onChange={(e) =>
                  setForm({
                    ...form,
                    sharedWithUsers: Array.from(e.target.selectedOptions).map((o) => o.value)
                  })
                }
                className="w-full h-28 p-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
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
          )}

          <div>
            <label htmlFor={contentInputId} className="block font-bold mb-1">
              Content {form.checklist.length === 0 ? '*' : '(optional)'}
            </label>
            <textarea
              id={contentInputId}
              rows={3}
              required={form.checklist.length === 0}
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
          </div>

          <fieldset className="space-y-2 rounded-2xl border border-slate-200 dark:border-slate-800 p-3">
            <legend className="px-1 font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <CheckSquare className="w-3.5 h-3.5 text-[#00ced1]" />
              <span>Checklist</span>
            </legend>

            {form.checklist.length > 0 && (
              <ul className="space-y-1.5">
                {form.checklist.map((item, idx) => (
                  <li key={item._id || idx} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={Boolean(item.checked)}
                      aria-label={`Mark "${item.text || `item ${idx + 1}`}" completed`}
                      onChange={() =>
                        setForm((prev) => ({
                          ...prev,
                          checklist: prev.checklist.map((c, i) =>
                            i === idx ? { ...c, checked: !c.checked } : c
                          )
                        }))
                      }
                      className="w-4 h-4 rounded accent-[#00ced1] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00ced1] focus-visible:outline-offset-2 shrink-0"
                    />
                    <input
                      type="text"
                      value={item.text}
                      aria-label={`Checklist item ${idx + 1}`}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          checklist: prev.checklist.map((c, i) =>
                            i === idx ? { ...c, text: e.target.value } : c
                          )
                        }))
                      }
                      className={`flex-1 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 ${
                        item.checked ? 'line-through text-slate-400' : ''
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          checklist: prev.checklist.filter((_, i) => i !== idx)
                        }))
                      }
                      aria-label="Remove checklist item"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex items-center gap-2">
              <label htmlFor={checklistInputId} className="sr-only">
                Add checklist item
              </label>
              <input
                id={checklistInputId}
                type="text"
                value={newChecklistItem}
                onChange={(e) => setNewChecklistItem(e.target.value)}
                onKeyDown={handleChecklistKeyDown}
                placeholder="Add a checklist item and press Enter..."
                className="flex-1 p-2 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
              />
              <button
                type="button"
                onClick={handleAddChecklistItem}
                disabled={!newChecklistItem.trim()}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-[#00ced1]/20 font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>
          </fieldset>

          <div>
            <label className="block font-bold mb-1">Tags (comma separated)</label>
            <input
              type="text"
              value={form.tagsText}
              onChange={(e) => setForm({ ...form, tagsText: e.target.value })}
              placeholder="urgent, design, meeting"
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
            {uploading && <span className="text-[11px] text-[#00ced1]">Uploading...</span>}
            {form.attachments.length > 0 && (
              <ul className="space-y-1">
                {form.attachments.map((att, idx) => (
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
                ))}
              </ul>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="px-5 py-2 rounded-xl bg-[#00ced1] text-[#020617] font-black cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingNote ? 'Update Note' : 'Create Note'}
            </button>
          </div>
        </form>
      </NativeDialog>

      {/* Set Reminder from Note Dialog */}
      <NativeDialog
        isOpen={Boolean(reminderTargetNote)}
        onClose={() => setReminderTargetNote(null)}
        title="Set Reminder from Note"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCreateReminderFromNote} className="space-y-4 text-xs">
          <p className="font-bold text-slate-700 dark:text-slate-200">
            {reminderTargetNote?.title}
          </p>
          <div>
            <label className="block font-bold mb-1">Remind At *</label>
            <input
              type="datetime-local"
              required
              autoFocus
              value={remindAtInput}
              onChange={(e) => setRemindAtInput(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setReminderTargetNote(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#00ced1] text-[#020617] font-black cursor-pointer"
            >
              Save Reminder
            </button>
          </div>
        </form>
      </NativeDialog>
    </div>
  );
}
