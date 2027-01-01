import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import EvidenceButton from '../../components/common/EvidenceButton';
import {
  PhoneCall,
  Plus,
  CheckCircle2,
  X,
  AlertCircle,
  Calendar,
  UserCheck
} from 'lucide-react';
import {
  followUpService,
  leadService,
  clientService,
  FOLLOWUP_CHANNELS,
  FOLLOWUP_ACTIONS
} from '../../services/frontDeskService';
import { employeeService } from '../../services/hrService';
import { useAuth } from '../../context/AuthContext';
import StatusBadge from '../../components/hr/StatusBadge';

export default function FollowUpList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();

  const [followUps, setFollowUps] = useState([]);
  const [leads, setLeads] = useState([]);
  const [clients, setClients] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [nextActionPlan, setNextActionPlan] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [completeModalFollowUp, setCompleteModalFollowUp] = useState(null);
  const [completionSummary, setCompletionSummary] = useState('');
  const [completing, setCompleting] = useState(false);
  const [entityType, setEntityType] = useState('Lead');
  const [entityId, setEntityId] = useState('');
  const [conductedBy, setConductedBy] = useState('');
  const [channel, setChannel] = useState('phone_call');
  const [summary, setSummary] = useState('');
  const [clientSentiment, setClientSentiment] = useState('positive');
  const [hasScheduledTask, setHasScheduledTask] = useState(true);
  const [actionType, setActionType] = useState('call_back');
  const [scheduledDateTime, setScheduledDateTime] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const fetchAll = async () => {
    try {
      setLoading(true);
      const [fRes, lRes, cRes, eRes] = await Promise.allSettled([
        followUpService.getFollowUps({ limit: 100 }),
        leadService.getLeads({ limit: 100 }),
        clientService.getClients({ limit: 100 }),
        employeeService.getEmployees({ limit: 200 })
      ]);
      if (fRes.status === 'fulfilled' && fRes.value?.success) setFollowUps(fRes.value.data || []);
      if (lRes.status === 'fulfilled' && lRes.value?.success) setLeads(lRes.value.data || []);
      if (cRes.status === 'fulfilled' && cRes.value?.success) setClients(cRes.value.data || []);
      if (eRes.status === 'fulfilled' && eRes.value?.success && (eRes.value.data || []).length > 0) {
        const empList = eRes.value.data || [];
        setEmployees(empList);
        // Auto-select logged in user employee or first employee
        const matched = empList.find((em) => em.user === user?._id || em.email === user?.email);
        setConductedBy(matched ? matched._id : empList[0]._id);
      } else if (user?._id) {
        const fallbackUser = {
          _id: user._id,
          firstName: user.firstName || user.name || user.email || 'Current User',
          lastName: user.lastName || '',
          email: user.email,
          employeeCode: user.role || 'USER'
        };
        setEmployees([fallbackUser]);
        setConductedBy(user._id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handleLogSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError('');
      const payload = {
        targetEntity: { entityType, entityId },
        interaction: {
          channel,
          summary: summary.trim(),
          clientSentiment,
          conductedBy: conductedBy || undefined
        },
        hasScheduledTask: false
      };
      const res = await followUpService.recordFollowUp(payload);
      if (res.success) {
        setIsLogModalOpen(false);
        setSummary('');
        fetchAll();
      }
    } catch (err) {
      const errMsg =
        err.response?.data?.errors?.join(', ') ||
        err.response?.data?.message ||
        'Failed to log follow-up';
      setError(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleScheduleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError('');
      const planText = nextActionPlan.trim();
      const payload = {
        targetEntity: { entityType, entityId },
        interaction: {
          channel,
          summary: planText || `Scheduled ${actionType.replace(/_/g, ' ')}`,
          clientSentiment,
          conductedBy: conductedBy || undefined
        },
        hasScheduledTask: true,
        task: {
          actionType,
          scheduledDateTime: scheduledDateTime || new Date().toISOString(),
          notes: planText || undefined
        }
      };
      const res = await followUpService.recordFollowUp(payload);
      if (res.success) {
        setIsScheduleModalOpen(false);
        setNextActionPlan('');
        fetchAll();
      }
    } catch (err) {
      const errMsg =
        err.response?.data?.errors?.join(', ') ||
        err.response?.data?.message ||
        'Failed to schedule follow-up';
      setError(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const confirmComplete = async (e) => {
    e.preventDefault();
    if (!completeModalFollowUp) return;
    try {
      setCompleting(true);
      const res = await followUpService.completeFollowUp(completeModalFollowUp._id, {
        completionNotes: completionSummary.trim()
      });
      if (res.success) {
        setCompleteModalFollowUp(null);
        setCompletionSummary('');
        fetchAll();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to complete task');
    } finally {
      setCompleting(false);
    }
  };

  const targetOptions = entityType === 'Lead' ? leads : clients;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <PhoneCall className="w-6 h-6 text-[#00ced1]" />
            <span>{isAmharic ? 'የደንበኞች ክትትል (Follow-Ups)' : 'Follow-Ups & Interactions'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {isAmharic
              ? 'ከደንበኞች ጋር የተደረጉ የስልክ እና የአካል ግንኙነቶችን እና ቀጠሮዎችን ይመዝግቡ።'
              : 'Log calls, meetings, client sentiment, and scheduled follow-up reminders.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setError('');
              setIsScheduleModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl border border-[#00ced1] text-[#00ced1] hover:bg-[#00ced1]/10 font-black text-xs cursor-pointer transition-colors"
          >
            <Calendar className="w-4 h-4" />
            <span>{isAmharic ? 'ክትትል መርሐግብር' : 'Schedule Follow-Up'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setError('');
              setIsLogModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 font-black text-xs shadow-lg shadow-[#00ced1]/20 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isAmharic ? 'ክትትል መዝግብ' : 'Log Follow-Up'}</span>
          </button>
        </div>
      </div>

      {/* Tab-style Status Filter */}
      <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90 w-fit overflow-x-auto max-w-full">
        {[
          { key: 'all', label: isAmharic ? 'ሁሉም' : 'All' },
          { key: 'pending', label: isAmharic ? 'በመጠባበቅ ላይ' : 'Pending' },
          { key: 'scheduled', label: isAmharic ? 'የተያዘለት' : 'Scheduled' },
          { key: 'completed', label: isAmharic ? 'የተጠናቀቀ' : 'Completed' },
          { key: 'overdue', label: isAmharic ? 'ጊዜው ያለፈበት' : 'Overdue' }
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
              statusFilter === tab.key
                ? 'bg-[#00ced1] text-slate-950 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-x-auto">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400">Loading follow-ups...</div>
        ) : followUps.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">No follow-up interactions logged yet.</div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase font-black text-slate-500">
              <tr>
                <th className="py-3.5 px-4">Code & Target</th>
                <th className="py-3.5 px-4">Channel & Summary</th>
                <th className="py-3.5 px-4">Sentiment</th>
                <th className="py-3.5 px-4">Scheduled Task</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {followUps
                .filter((f) => {
                  if (statusFilter === 'all') return true;
                  const taskStatus = f.hasScheduledTask ? (f.task?.status || 'scheduled') : 'completed';
                  return taskStatus === statusFilter;
                })
                .map((f) => (
                <tr key={f._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                  <td className="py-3.5 px-4">
                    <div className="font-black text-[#00ced1]">{f.followUpCode}</div>
                    <div className="text-[11px] text-slate-500">
                      {f.targetEntity?.entityType}: {f.targetEntity?.clientOrLeadName || 'Record'}
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-bold capitalize">{f.interaction?.channel?.replace(/_/g, ' ')}</div>
                    <div className="text-[11px] text-slate-400 max-w-md truncate">{f.interaction?.summary}</div>
                    <div className="text-[10px] text-slate-500 mt-1 flex items-center gap-1 font-medium">
                      <UserCheck className="w-3 h-3 text-[#00ced1]" />
                      <span>
                        {f.interaction?.conductedBy?.name
                          ? `${f.interaction.conductedBy.name.first || ''} ${f.interaction.conductedBy.name.last || ''}`.trim()
                          : (f.interaction?.conductedBy?.firstName
                              ? `${f.interaction.conductedBy.firstName} ${f.interaction.conductedBy.lastName || ''}`.trim()
                              : (f.interaction?.conductedBy?.email || 'Staff'))}
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 capitalize font-bold">
                    {f.interaction?.clientSentiment?.replace(/_/g, ' ')}
                  </td>
                  <td className="py-3.5 px-4">
                    {f.hasScheduledTask ? (
                      <div className="space-y-1">
                        <StatusBadge status={f.task?.status || 'scheduled'} />
                        <div className="text-[10px] text-slate-400">
                          {f.task?.actionType?.replace(/_/g, ' ')}
                        </div>
                      </div>
                    ) : (
                      <span className="text-slate-400">No task</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <EvidenceButton entityType="FollowUp" entityId={f._id} entityTitle={`Follow-Up — ${f.subject || f._id}`} className="inline-flex items-center p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 mr-1 cursor-pointer" />
                    {f.hasScheduledTask && f.task?.status !== 'completed' && (
                      <button
                        type="button"
                        onClick={() => {
                          setCompleteModalFollowUp(f);
                          setCompletionSummary('');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-500 font-bold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Complete</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {isLogModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-[#152238]/50">
              <h2 className="font-black text-base text-slate-900 dark:text-white">Log Follow-Up Interaction</h2>
              <button type="button" onClick={() => setIsLogModalOpen(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleLogSubmit} className="p-6 space-y-4 text-xs">
              {error && (
                <div className="p-3 rounded-xl bg-rose-500/10 text-rose-500 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Target Type</label>
                  <select
                    value={entityType}
                    onChange={(e) => {
                      setEntityType(e.target.value);
                      setEntityId('');
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  >
                    <option value="Lead">Lead</option>
                    <option value="Client">Client</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Select {entityType} *</label>
                  <select
                    required
                    value={entityId}
                    onChange={(e) => setEntityId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  >
                    <option value="">-- Select --</option>
                    {targetOptions.map((item) => (
                      <option key={item._id} value={item._id}>
                        {item.name || item.displayName} ({item.leadNumber || item.clientCode})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Channel</label>
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  >
                    {FOLLOWUP_CHANNELS.map((c) => (
                      <option key={c} value={c}>
                        {c.replace(/_/g, ' ').toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Client Sentiment</label>
                  <select
                    value={clientSentiment}
                    onChange={(e) => setClientSentiment(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  >
                    <option value="very_positive">Very Positive</option>
                    <option value="positive">Positive</option>
                    <option value="neutral">Neutral</option>
                    <option value="hesitant">Hesitant</option>
                    <option value="unhappy_negative">Unhappy</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">
                  {isAmharic ? 'ያከናወነው ባለሙያ (Conducted By) *' : 'Conducted By (Employee) *'}
                </label>
                <select
                  required
                  value={conductedBy}
                  onChange={(e) => setConductedBy(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                >
                  <option value="">{isAmharic ? '-- ሠራተኛ ይምረጡ --' : '-- Select Employee --'}</option>
                  {employees.map((emp) => {
                    const empName = emp.name
                      ? `${emp.name.first || ''} ${emp.name.last || ''}`.trim()
                      : (emp.firstName ? `${emp.firstName} ${emp.lastName || ''}`.trim() : emp.email);
                    return (
                      <option key={emp._id} value={emp._id}>
                        {empName || 'Staff'} ({emp.employeeNumber || emp.employeeCode || 'EMP'})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1">Interaction Summary *</label>
                <textarea
                  rows={3}
                  required
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsLogModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#00ced1] text-slate-950 font-black cursor-pointer"
                >
                  {submitting ? '...' : 'Save Interaction'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Schedule Follow-Up Modal */}
      {isScheduleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-[#152238]/50">
              <h2 className="font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#00ced1]" />
                <span>{isAmharic ? 'ክትትል መርሐግብር' : 'Schedule Follow-Up'}</span>
              </h2>
              <button type="button" onClick={() => setIsScheduleModalOpen(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleScheduleSubmit} className="p-6 space-y-4 text-xs">
              {error && (
                <div className="p-3 rounded-xl bg-rose-500/10 text-rose-500 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Target Type</label>
                  <select
                    value={entityType}
                    onChange={(e) => {
                      setEntityType(e.target.value);
                      setEntityId('');
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  >
                    <option value="Lead">Lead</option>
                    <option value="Client">Client</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Target Account *</label>
                  <select
                    required
                    value={entityId}
                    onChange={(e) => setEntityId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  >
                    <option value="">-- Select --</option>
                    {entityType === 'Lead'
                      ? leads.map((l) => (
                          <option key={l._id} value={l._id}>
                            {l.name} ({l.leadNumber})
                          </option>
                        ))
                      : clients.map((c) => (
                          <option key={c._id} value={c._id}>
                            {c.displayName} ({c.clientNumber})
                          </option>
                        ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Action Type *</label>
                  <select
                    value={actionType}
                    onChange={(e) => setActionType(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  >
                    {FOLLOWUP_ACTIONS.map((a) => (
                      <option key={a} value={a}>
                        {a.replace(/_/g, ' ').toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Follow-Up Date *</label>
                  <input
                    type="datetime-local"
                    required
                    value={scheduledDateTime}
                    onChange={(e) => setScheduledDateTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Channel</label>
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  >
                    {FOLLOWUP_CHANNELS.map((c) => (
                      <option key={c} value={c}>
                        {c.replace(/_/g, ' ').toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">
                    {isAmharic ? 'ያከናወነው ባለሙያ *' : 'Assigned / Conducted By *'}
                  </label>
                  <select
                    required
                    value={conductedBy}
                    onChange={(e) => setConductedBy(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  >
                    <option value="">{isAmharic ? '-- ሠራተኛ ይምረጡ --' : '-- Select Employee --'}</option>
                    {employees.map((emp) => {
                      const empName = emp.name
                        ? `${emp.name.first || ''} ${emp.name.last || ''}`.trim()
                        : (emp.firstName ? `${emp.firstName} ${emp.lastName || ''}`.trim() : emp.email);
                      return (
                        <option key={emp._id} value={emp._id}>
                          {empName || 'Staff'} ({emp.employeeNumber || emp.employeeCode || 'EMP'})
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">
                  {isAmharic ? 'የቀጣይ እርምጃ እቅድ *' : 'Next Action Plan *'}
                </label>
                <textarea
                  rows={3}
                  required
                  value={nextActionPlan}
                  onChange={(e) => setNextActionPlan(e.target.value)}
                  placeholder={isAmharic ? 'ለቀጣዩ ክትትል የታቀደውን እርምጃ ይጻፉ...' : 'Describe the planned next action...'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsScheduleModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#00ced1] text-slate-950 font-black cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Scheduling...' : 'Schedule Follow-Up'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Complete Follow-Up Modal */}
      {completeModalFollowUp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                <span>{isAmharic ? 'ክትትልን አጠናቅቅ' : 'Complete Follow-Up'}</span>
              </h3>
              <button
                type="button"
                onClick={() => !completing && setCompleteModalFollowUp(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={confirmComplete} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold mb-1.5 text-slate-700 dark:text-slate-200">
                  {isAmharic ? 'የውይይት ማጠቃለያ *' : 'Interaction Summary *'}
                </label>
                <textarea
                  rows={3}
                  required
                  value={completionSummary}
                  onChange={(e) => setCompletionSummary(e.target.value)}
                  placeholder={isAmharic ? 'የክትትሉን ውጤት ይጻፉ...' : 'Enter the outcome / interaction summary...'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  disabled={completing}
                  onClick={() => setCompleteModalFollowUp(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold cursor-pointer disabled:opacity-50"
                >
                  {isAmharic ? 'ሰርዝ' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={completing}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-black cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{completing ? (isAmharic ? 'በማስቀመጥ ላይ...' : 'Saving...') : (isAmharic ? 'አጠናቅቅ' : 'Complete')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
