import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { X, CheckCircle2, XCircle, RotateCcw, Send } from 'lucide-react';

const AM_LABELS = {
  draft: 'ረቂቅ',
  not_requested: 'አልተጠየቀም',
  requested: 'ተጠይቋል',
  pending: 'በመጠባበቅ ላይ',
  started: 'ተጀምሯል',
  processing: 'በሂደት ላይ',
  in_progress: 'በመከናወን ላይ',
  submitted: 'ቀርቧል',
  reviewed: 'ተገምግሟል',
  approved: 'ጸድቋል',
  completed: 'ተጠናቋል',
  won: 'አሸንፏል',
  collected: 'ተሰብስቧል',
  returned: 'ተመልሷል',
  rejected: 'ውድቅ ተደርጓል',
  lost: 'ተሸንፏል',
  cancelled: 'ተሰርዟል',
  returned_for_revision: 'ለማስተካከያ ተመልሷል',
  resubmitted: 'ድጋሚ ቀርቧል',
  urgent: 'አስቸኳይ',
  critical: 'እጅግ አስቸኳይ',
  high: 'ከፍተኛ',
  medium: 'መካከለኛ',
  low: 'ዝቅተኛ',
  poor: 'ደካማ',
  fair: 'መካከለኛ',
  good: 'ጥሩ',
  very_good: 'በጣም ጥሩ',
  excellent: 'እጅግ በጣም ጥሩ',
  digital: 'ዲጂታል',
  physical: 'አካላዊ',
  daily: 'ዕለታዊ',
  weekly: 'ሳምንታዊ',
  monthly: 'ወርሃዊ',
  quarterly: 'ሩብ ዓመት',
  yearly: 'ዓመታዊ',
  custom: 'ብጁ'
};

export const translateMarketingEnum = (value, lang) => {
  if (!value) return '';
  if (lang === 'am' && AM_LABELS[value]) return AM_LABELS[value];
  return String(value).replace(/_/g, ' ');
};

const STATUS_STYLES = {
  draft: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  not_requested: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
  requested: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  pending: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  started: 'bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300',
  processing: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300',
  in_progress: 'bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300',
  submitted: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/50 dark:text-cyan-300',
  reviewed: 'bg-teal-100 text-teal-800 dark:bg-teal-950/50 dark:text-teal-300',
  approved: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
  completed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
  won: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
  collected: 'bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300',
  returned: 'bg-teal-100 text-teal-800 dark:bg-teal-950/50 dark:text-teal-300',
  rejected: 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300',
  lost: 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300',
  cancelled: 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300',
  returned_for_revision: 'bg-orange-100 text-orange-800 dark:bg-orange-950/50 dark:text-orange-300',
  urgent: 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300',
  critical: 'bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300',
  high: 'bg-orange-100 text-orange-800 dark:bg-orange-950/50 dark:text-orange-300',
  medium: 'bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300',
  low: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
  poor: 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300',
  fair: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  good: 'bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300',
  very_good: 'bg-teal-100 text-teal-800 dark:bg-teal-950/50 dark:text-teal-300',
  excellent: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
};

export function StatusBadge({ value }) {
  const { i18n } = useTranslation();
  if (!value) return <span className="text-xs text-slate-400">—</span>;
  const cls =
    STATUS_STYLES[value] || 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
  const label =
    i18n.language === 'am' && AM_LABELS[value]
      ? AM_LABELS[value]
      : String(value).replace(/_/g, ' ');
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold capitalize whitespace-nowrap ${cls}`}
    >
      {label}
    </span>
  );
}

export const formatDate = (d) => {
  if (!d) return '—';
  const date = new Date(d);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString();
};

export const formatBirr = (val) => {
  const num = Number(val || 0);
  return `${num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ETB`;
};

export const formatEmpName = (emp) => {
  if (!emp) return '—';
  if (typeof emp === 'string') return emp;
  const full = `${emp.name?.first || ''} ${emp.name?.last || ''}`.trim();
  return full || emp.employeeNumber || '—';
};

export const computeClientPlanAchievement = (plan) => {
  if (!plan) {
    return {
      kpiAchievedPct: 0,
      revenueTotal: 0,
      totalSubtasks: 0,
      completedSubtasks: 0,
      taskCompletionPct: 0,
      overallAchievedPct: 0
    };
  }
  const kpis = Array.isArray(plan.kpi) ? plan.kpi : [];
  const pctValues = [];
  let revenueTotal = 0;
  for (const k of kpis) {
    const target = Number(k?.targetNumber || 0);
    const actual = Number(k?.actualNumber || 0);
    revenueTotal += Number(k?.revenueGenerated || 0);
    if (target > 0) pctValues.push((actual / target) * 100);
    else if (Number(k?.planAchieved || 0) > 0) pctValues.push(Number(k.planAchieved));
  }
  const kpiAchievedPct =
    pctValues.length > 0
      ? Number((pctValues.reduce((s, v) => s + v, 0) / pctValues.length).toFixed(2))
      : 0;

  let totalSubtasks = 0;
  let completedSubtasks = 0;
  for (const g of Array.isArray(plan.goal) ? plan.goal : []) {
    for (const mt of Array.isArray(g?.mainTasks) ? g.mainTasks : []) {
      for (const st of Array.isArray(mt?.subtasks) ? mt.subtasks : []) {
        totalSubtasks += 1;
        if (st?.status === 'completed') completedSubtasks += 1;
      }
    }
  }
  const taskCompletionPct =
    totalSubtasks > 0 ? Number(((completedSubtasks / totalSubtasks) * 100).toFixed(2)) : 0;

  let overallAchievedPct = 0;
  if (pctValues.length > 0 && totalSubtasks > 0) {
    overallAchievedPct = Number(((kpiAchievedPct + taskCompletionPct) / 2).toFixed(2));
  } else if (pctValues.length > 0) {
    overallAchievedPct = kpiAchievedPct;
  } else if (totalSubtasks > 0) {
    overallAchievedPct = taskCompletionPct;
  }

  return {
    kpiAchievedPct,
    revenueTotal,
    totalSubtasks,
    completedSubtasks,
    taskCompletionPct,
    overallAchievedPct
  };
};

export function ApprovalHistoryList({ history = [] }) {
  const { t } = useTranslation();
  if (!Array.isArray(history) || history.length === 0) {
    return (
      <p className="text-xs text-slate-400">
        {t('marketing.common.noApprovalHistory', 'No approval history recorded yet.')}
      </p>
    );
  }
  return (
    <div className="space-y-2">
      {history.map((h, i) => (
        <div
          key={h._id || i}
          className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200/70 dark:border-slate-800 flex items-start justify-between gap-2 text-xs"
        >
          <div>
            <div className="flex items-center gap-2">
              <StatusBadge value={h.action} />
              <span className="font-bold text-slate-700 dark:text-slate-200">
                {formatEmpName(h.actionBy)}
              </span>
            </div>
            {h.comment && (
              <p className="text-slate-600 dark:text-slate-300 mt-1">{h.comment}</p>
            )}
          </div>
          <span className="text-[10px] text-slate-400 shrink-0">{formatDate(h.date)}</span>
        </div>
      ))}
    </div>
  );
}

export function DetailModal({ isOpen, onClose, title, children }) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 sticky top-0 bg-white dark:bg-[#0e1626] z-10">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">{title}</h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-4 text-xs">{children}</div>
      </div>
    </div>
  );
}

export function ApprovalActionModal({
  isOpen,
  onClose,
  title,
  canDecide = false,
  kpis = null,
  onSubmit
}) {
  const { t } = useTranslation();
  const [action, setAction] = useState(canDecide ? 'approved' : 'requested');
  const [comment, setComment] = useState('');
  const [ratings, setRatings] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setAction(canDecide ? 'approved' : 'requested');
      setError('');
    }
  }, [canDecide, isOpen]);

  if (!isOpen) return null;

  const actions = canDecide
    ? [
        { value: 'approved', label: t('marketing.common.approve', 'Approve'), icon: CheckCircle2, cls: 'text-emerald-600' },
        { value: 'returned_for_revision', label: t('marketing.common.returnRevision', 'Return for Revision'), icon: RotateCcw, cls: 'text-amber-600' },
        { value: 'rejected', label: t('marketing.common.reject', 'Reject'), icon: XCircle, cls: 'text-rose-600' },
        { value: 'requested', label: t('marketing.common.requestPending', 'Request / Pending'), icon: Send, cls: 'text-sky-600' }
      ]
    : [
        { value: 'requested', label: t('marketing.common.submitApproval', 'Submit Approval Request'), icon: Send, cls: 'text-sky-600' },
        { value: 'resubmitted', label: t('marketing.common.resubmit', 'Resubmit After Revision'), icon: RotateCcw, cls: 'text-amber-600' }
      ];

  const validActionValues = actions.map((a) => a.value);
  const activeAction = validActionValues.includes(action) ? action : actions[0]?.value;

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError('');
      const kpiRatings =
        canDecide && Array.isArray(kpis)
          ? kpis
              .map((k, idx) => ({
                index: idx,
                kpiId: k._id,
                performanceRating:
                  ratings[idx] !== undefined ? Number(ratings[idx]) : k.performanceRating
              }))
              .filter((r) => r.performanceRating !== undefined && r.performanceRating !== '')
          : undefined;
      await onSubmit({ action: activeAction, comment, kpiRatings });
      setComment('');
      setRatings({});
      onClose();
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          t('marketing.common.actionFailed', 'Failed to submit approval action')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-md bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
            {title || t('marketing.common.approvalWorkflow', 'Review & Approval')}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
              {t('marketing.common.actionLabel', 'Action')}
            </label>
            <div className="grid grid-cols-1 gap-2">
              {actions.map((item) => {
                const Icon = item.icon;
                const active = activeAction === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setAction(item.value)}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-xs font-bold text-left transition-all cursor-pointer ${
                      active
                        ? 'border-[#00ced1] bg-[#00ced1]/10 text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${item.cls}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {canDecide && Array.isArray(kpis) && kpis.length > 0 && (
            <div className="space-y-2 p-3 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-800">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                {t('marketing.plans.rating', 'KPI Rating (0–5)')}
              </label>
              {kpis.map((k, idx) => (
                <div key={k._id || idx} className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate text-slate-700 dark:text-slate-300 font-semibold">
                    {k.name}
                  </span>
                  <input
                    type="number"
                    min="0"
                    max="5"
                    step="0.5"
                    placeholder="0-5"
                    value={ratings[idx] !== undefined ? ratings[idx] : (k.performanceRating ?? '')}
                    onChange={(e) => setRatings((p) => ({ ...p, [idx]: e.target.value }))}
                    className="w-20 px-2 py-1 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              ))}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
              {t('marketing.common.commentRemark', 'Comment / Remark')}
            </label>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={t('marketing.common.decisionPlaceholder', 'Optional decision comment...')}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#00ced1]"
            />
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200"
            >
              {t('marketing.common.cancel', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[#00ced1] text-slate-950 hover:brightness-95 disabled:opacity-60 cursor-pointer"
            >
              {submitting
                ? t('marketing.common.submitting', 'Submitting...')
                : t('marketing.common.confirm', 'Confirm')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
