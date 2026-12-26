import { useState, useEffect, useCallback, useRef, useId } from 'react';
import {
  MessageSquare,
  Plus,
  Send,
  Paperclip,
  Users,
  AlarmClock,
  ArrowLeft,
  AtSign
} from 'lucide-react';
import communicationService from '../../services/communicationService';
import { useAuth } from '../../context/AuthContext';
import { useCommunication } from '../../hooks/useCommunication';
import NativeDialog from './components/NativeDialog';

export default function CommunicationMessagesPage() {
  const { user } = useAuth();
  const { lastEvent, refreshSummary } = useCommunication();

  const [conversations, setConversations] = useState([]);
  const [users, setUsers] = useState([]);
  const [activeConv, setActiveConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  const [body, setBody] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState([]);
  const [selectedMentions, setSelectedMentions] = useState([]);
  const [showMentionPicker, setShowMentionPicker] = useState(false);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);

  // New conversation modal
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [chatType, setChatType] = useState('direct');
  const [chatTitle, setChatTitle] = useState('');
  const [selectedUsers, setSelectedUsers] = useState([]);

  // Reminder from message
  const [reminderMsg, setReminderMsg] = useState(null);
  const [remindAtInput, setRemindAtInput] = useState('');

  const messagesEndRef = useRef(null);
  const chatInputId = useId();

  const getConvTitle = useCallback(
    (conv) => {
      if (!conv) return '';
      if (conv.title) return conv.title;
      const others = (conv.participants || [])
        .map((p) => p.user)
        .filter((u) => u && String(u._id) !== String(user?._id));
      return others.map((u) => u.email).join(', ') || 'Direct Message';
    },
    [user?._id]
  );

  const loadConversations = useCallback(async () => {
    try {
      const res = await communicationService.getConversations();
      if (res?.success) {
        setConversations(res.data || []);
      }
    } finally {
      setLoadingConvs(false);
    }
  }, []);

  const loadMessages = useCallback(
    async (convId) => {
      if (!convId) return;
      try {
        setLoadingMsgs(true);
        const res = await communicationService.getMessages(convId);
        if (res?.success) {
          setMessages(res.data || []);
          await communicationService.markConversationRead(convId);
          await refreshSummary();
        }
      } finally {
        setLoadingMsgs(false);
      }
    },
    [refreshSummary]
  );

  useEffect(() => {
    loadConversations();
    communicationService.getUsers().then((res) => {
      if (res?.success) setUsers(res.data || []);
    }).catch(() => {});
  }, [loadConversations]);

  // Live updates from CommunicationContext long-polling
  useEffect(() => {
    if (!lastEvent || lastEvent.type !== 'message') return;
    loadConversations();
    const incoming = lastEvent.data;
    if (activeConv && String(incoming?.conversationId) === String(activeConv._id)) {
      loadMessages(activeConv._id);
    }
  }, [lastEvent, activeConv, loadConversations, loadMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSelectConversation = async (conv) => {
    setActiveConv(conv);
    setSelectedMentions([]);
    await loadMessages(conv._id);
    await loadConversations();
  };

  const handleAttachmentUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploading(true);
      const res = await communicationService.uploadAttachment(file);
      if (res?.success && res.data) {
        setPendingAttachments((prev) => [...prev, res.data]);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!activeConv) return;
    if (!body.trim() && pendingAttachments.length === 0) return;

    try {
      setSending(true);
      const res = await communicationService.sendMessage(activeConv._id, {
        body: body.trim(),
        mentions: selectedMentions,
        attachments: pendingAttachments
      });
      if (res?.success && res.data) {
        setMessages((prev) => [...prev, res.data]);
        setBody('');
        setPendingAttachments([]);
        setSelectedMentions([]);
        setShowMentionPicker(false);
        await loadConversations();
      }
    } finally {
      setSending(false);
    }
  };

  // IME-safe Enter-to-submit (Modern Web Guidance)
  const handleTextareaKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (e.nativeEvent?.isComposing || e.keyCode === 229) {
        return;
      }
      e.currentTarget.form?.requestSubmit();
    }
  };

  const handleCreateConversation = async (e) => {
    e.preventDefault();
    if (selectedUsers.length === 0) return;
    const res = await communicationService.createOrGetConversation({
      type: chatType,
      title: chatType === 'group' ? chatTitle.trim() : '',
      participantIds: chatType === 'direct' ? [selectedUsers[0]] : selectedUsers
    });
    if (res?.success && res.data) {
      setNewChatOpen(false);
      setChatTitle('');
      setSelectedUsers([]);
      await loadConversations();
      await handleSelectConversation(res.data);
    }
  };

  const handleCreateReminderFromMessage = async (e) => {
    e.preventDefault();
    if (!reminderMsg || !remindAtInput) return;
    await communicationService.createReminder({
      title: `Message from ${reminderMsg.sender?.email || 'Colleague'}`,
      notes: reminderMsg.body || 'Attachment follow-up',
      remindAt: new Date(remindAtInput).toISOString(),
      linkedEntity: {
        entityType: 'Message',
        entityId: reminderMsg._id,
        label: reminderMsg.body?.slice(0, 60) || 'Message',
        targetPath: '/communication/messages'
      }
    });
    setReminderMsg(null);
    setRemindAtInput('');
    await refreshSummary();
  };

  return (
    <div className="h-full min-h-[540px] max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 flex flex-col">
      <div className="flex-1 min-h-0 rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 overflow-hidden flex shadow-xs">
        {/* Left Sidebar: Conversations */}
        <aside
          className={`w-full md:w-80 border-r border-slate-200 dark:border-slate-800 flex flex-col shrink-0 ${
            activeConv ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h1 className="text-sm font-black flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#00ced1]" />
              <span>Messages</span>
            </h1>
            <button
              type="button"
              onClick={() => setNewChatOpen(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#00ced1] text-[#020617] text-xs font-black cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {loadingConvs ? (
              <p className="text-xs text-slate-500 p-4 text-center">Loading threads...</p>
            ) : conversations.length === 0 ? (
              <p className="text-xs text-slate-500 p-6 text-center">
                No conversations yet. Click &quot;New&quot; to start chatting with a teammate.
              </p>
            ) : (
              conversations.map((conv) => {
                const isSelected = activeConv && String(activeConv._id) === String(conv._id);
                return (
                  <button
                    key={conv._id}
                    type="button"
                    onClick={() => handleSelectConversation(conv)}
                    className={`w-full text-left p-3 rounded-2xl transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                      isSelected
                        ? 'bg-[#00ced1]/15 border border-[#00ced1]/40'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800/60 border border-transparent'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        {conv.type !== 'direct' && (
                          <Users className="w-3.5 h-3.5 text-[#00ced1] shrink-0" />
                        )}
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {getConvTitle(conv)}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                        {conv.lastMessage?.preview || 'Start conversation...'}
                      </p>
                    </div>
                    {conv.unreadCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-[#00ced1] text-[#020617] shrink-0">
                        {conv.unreadCount}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Pane: Thread */}
        <section
          className={`flex-1 min-w-0 flex flex-col ${
            !activeConv ? 'hidden md:flex' : 'flex'
          }`}
        >
          {!activeConv ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400 space-y-2">
              <MessageSquare className="w-10 h-10 text-[#00ced1]/50" />
              <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
                Select a conversation or start a new chat
              </p>
              <p className="text-xs max-w-sm">
                Use @mentions to trigger instant in-app &amp; Telegram alerts, or turn any message into a Reminder.
              </p>
            </div>
          ) : (
            <>
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveConv(null)}
                  className="md:hidden p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 cursor-pointer"
                  aria-label="Back to conversations"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <h2 className="text-sm font-black text-slate-900 dark:text-white truncate">
                    {getConvTitle(activeConv)}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {activeConv.participants?.length || 0} participants
                  </p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/60 dark:bg-[#070b12]/60">
                {loadingMsgs ? (
                  <p className="text-xs text-slate-500 text-center py-4">Loading messages...</p>
                ) : messages.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-6">
                    No messages yet. Say hello!
                  </p>
                ) : (
                  messages.map((msg) => {
                    const isMine = String(msg.sender?._id || msg.sender) === String(user?._id);
                    return (
                      <div
                        key={msg._id}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`group relative max-w-[82%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 text-xs space-y-1.5 ${
                            isMine
                              ? 'bg-[#00ced1] text-[#020617]'
                              : 'bg-white dark:bg-[#152238] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {!isMine && (
                            <div className="text-[10px] font-bold opacity-75">
                              {msg.sender?.email}
                            </div>
                          )}
                          {msg.body && <p className="whitespace-pre-wrap">{msg.body}</p>}
                          {msg.attachments?.length > 0 && (
                            <div className="space-y-1 pt-1">
                              {msg.attachments.map((att, idx) => (
                                <a
                                  key={att._id || idx}
                                  href={att.fileUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center gap-1 underline text-[11px]"
                                >
                                  <Paperclip className="w-3 h-3" />
                                  <span>{att.originalName || att.fileName}</span>
                                </a>
                              ))}
                            </div>
                          )}
                          <div className="flex items-center justify-between gap-3 text-[10px] opacity-70">
                            <span>
                              {new Date(msg.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setReminderMsg(msg);
                                setRemindAtInput(
                                  new Date(Date.now() + 30 * 60_000).toISOString().slice(0, 16)
                                );
                              }}
                              title="Set Reminder from Message"
                              className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                            >
                              <AlarmClock className="w-3 h-3" />
                              <span>Remind</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Composer */}
              <form
                onSubmit={handleSendMessage}
                className="p-3 sm:p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] space-y-2 text-xs"
              >
                {showMentionPicker && (
                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 flex flex-wrap gap-1.5">
                    {(activeConv.participants || [])
                      .map((p) => p.user)
                      .filter((u) => u && String(u._id) !== String(user?._id))
                      .map((u) => {
                        const active = selectedMentions.includes(u._id);
                        return (
                          <button
                            key={u._id}
                            type="button"
                            onClick={() =>
                              setSelectedMentions((prev) =>
                                prev.includes(u._id)
                                  ? prev.filter((id) => id !== u._id)
                                  : [...prev, u._id]
                              )
                            }
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                              active
                                ? 'bg-[#00ced1] text-[#020617]'
                                : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            @{u.email}
                          </button>
                        );
                      })}
                  </div>
                )}

                {pendingAttachments.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {pendingAttachments.map((att, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-lg bg-[#00ced1]/15 text-[#008182] dark:text-[#00ced1] text-[11px] font-bold"
                      >
                        📎 {att.originalName || att.fileName}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-end gap-2">
                  <label className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:text-[#00ced1] cursor-pointer shrink-0">
                    <Paperclip className="w-4 h-4" />
                    <input
                      type="file"
                      className="sr-only"
                      onChange={handleAttachmentUpload}
                      disabled={uploading}
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => setShowMentionPicker((v) => !v)}
                    title="Mention participant"
                    className={`p-2.5 rounded-xl shrink-0 cursor-pointer ${
                      selectedMentions.length > 0
                        ? 'bg-[#00ced1]/20 text-[#00ced1]'
                        : 'bg-slate-100 dark:bg-slate-800'
                    }`}
                  >
                    <AtSign className="w-4 h-4" />
                  </button>

                  <div className="flex-1 min-w-0">
                    <label htmlFor={chatInputId} className="sr-only">
                      Message
                    </label>
                    <textarea
                      id={chatInputId}
                      rows={1}
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                      onKeyDown={handleTextareaKeyDown}
                      placeholder="Write a message... (Enter to send, Shift+Enter for newline)"
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#00ced1] resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={sending || (!body.trim() && pendingAttachments.length === 0)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#00ced1] text-[#020617] font-black cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <Send className="w-4 h-4" />
                    <span className="hidden sm:inline">Send</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>

      {/* New Chat Dialog */}
      <NativeDialog
        isOpen={newChatOpen}
        onClose={() => setNewChatOpen(false)}
        title="Start Conversation"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCreateConversation} className="space-y-4 text-xs">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setChatType('direct');
                setSelectedUsers([]);
              }}
              className={`flex-1 py-2 rounded-xl font-bold cursor-pointer ${
                chatType === 'direct'
                  ? 'bg-[#00ced1] text-[#020617]'
                  : 'bg-slate-100 dark:bg-slate-800'
              }`}
            >
              Direct (1:1)
            </button>
            <button
              type="button"
              onClick={() => {
                setChatType('group');
                setSelectedUsers([]);
              }}
              className={`flex-1 py-2 rounded-xl font-bold cursor-pointer ${
                chatType === 'group'
                  ? 'bg-[#00ced1] text-[#020617]'
                  : 'bg-slate-100 dark:bg-slate-800'
              }`}
            >
              Group Channel
            </button>
          </div>

          {chatType === 'group' && (
            <div>
              <label className="block font-bold mb-1">Channel Name *</label>
              <input
                type="text"
                required
                value={chatTitle}
                onChange={(e) => setChatTitle(e.target.value)}
                placeholder="e.g. #design-production"
                className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
              />
            </div>
          )}

          <div>
            <label className="block font-bold mb-1">
              {chatType === 'direct' ? 'Select Colleague *' : 'Select Participants *'}
            </label>
            <select
              multiple={chatType === 'group'}
              required
              value={chatType === 'direct' ? selectedUsers[0] || '' : selectedUsers}
              onChange={(e) => {
                if (chatType === 'direct') {
                  setSelectedUsers(e.target.value ? [e.target.value] : []);
                } else {
                  setSelectedUsers(
                    Array.from(e.target.selectedOptions).map((o) => o.value)
                  );
                }
              }}
              className={`w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 ${
                chatType === 'group' ? 'h-36' : ''
              }`}
            >
              {chatType === 'direct' && <option value="">Choose a user...</option>}
              {users
                .filter((u) => String(u._id) !== String(user?._id))
                .map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.fullName} — {u.email}
                  </option>
                ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setNewChatOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#00ced1] text-[#020617] font-black cursor-pointer"
            >
              Start Chat
            </button>
          </div>
        </form>
      </NativeDialog>

      {/* Reminder from Message Dialog */}
      <NativeDialog
        isOpen={Boolean(reminderMsg)}
        onClose={() => setReminderMsg(null)}
        title="Remind Me About This Message"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCreateReminderFromMessage} className="space-y-4 text-xs">
          <p className="p-3 rounded-xl bg-slate-50 dark:bg-[#152238] text-slate-600 dark:text-slate-300">
            {reminderMsg?.body || 'Message attachment'}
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
              onClick={() => setReminderMsg(null)}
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
