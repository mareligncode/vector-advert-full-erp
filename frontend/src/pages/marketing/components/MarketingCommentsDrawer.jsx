import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { X, MessageSquare, Send, Edit2, Check } from 'lucide-react';
import { formatEmpName } from './MarketingBadges';

export default function MarketingCommentsDrawer({
  isOpen,
  onClose,
  title,
  comments = [],
  onAddComment,
  onEditComment
}) {
  const { t } = useTranslation();
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setMessage('');
      setEditingId(null);
      setEditText('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSend = async (e) => {
    e.preventDefault();
    if (!message.trim()) return;
    try {
      setSending(true);
      await onAddComment(message.trim());
      setMessage('');
    } finally {
      setSending(false);
    }
  };

  const handleSaveEdit = async (commentId) => {
    if (!editText.trim()) return;
    await onEditComment(commentId, editText.trim());
    setEditingId(null);
    setEditText('');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white dark:bg-[#0e1626] h-full border-l border-slate-200 dark:border-slate-800 flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#00ced1]" />
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {comments.length === 0 ? (
            <div className="text-center py-12 text-xs text-slate-400">
              {t('marketing.common.noComments', 'No comments yet. Start the discussion below.')}
            </div>
          ) : (
            comments.map((c) => (
              <div
                key={c._id}
                className="p-3 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200/80 dark:border-slate-800 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    {formatEmpName(c.sender)}
                  </span>
                  <div className="flex items-center gap-2">
                    {c.isEdited && (
                      <span className="text-[10px] text-slate-400 italic">
                        {t('marketing.common.edited', '(edited)')}
                      </span>
                    )}
                    <span className="text-[10px] text-slate-400">
                      {c.sentAt ? new Date(c.sentAt).toLocaleString() : ''}
                    </span>
                    {onEditComment && editingId !== c._id && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(c._id);
                          setEditText(c.message || '');
                        }}
                        className="p-1 text-slate-400 hover:text-[#00ced1]"
                        title="Edit comment"
                      >
                        <Edit2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                {editingId === c._id ? (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0e1626] border border-[#00ced1] text-xs text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(c._id)}
                      className="p-1.5 rounded-lg bg-[#00ced1] text-slate-950"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                    {c.message}
                  </p>
                )}
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={handleSend}
          className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
        >
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={t('marketing.common.commentPlaceholder', 'Write a comment...')}
            className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#00ced1]"
          />
          <button
            type="submit"
            disabled={sending || !message.trim()}
            className="px-3.5 py-2 rounded-xl bg-[#00ced1] text-slate-950 text-xs font-bold flex items-center gap-1.5 hover:brightness-95 disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{t('marketing.common.send', 'Send')}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
