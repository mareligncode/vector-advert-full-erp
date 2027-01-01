import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  UserCheck,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  X,
  Clock,
  User,
  FileCheck2,
  Eye,
  Paperclip
} from 'lucide-react';
import procurementService from '../../services/procurementService';
import DetailViewModal from '../../components/common/DetailViewModal';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';
import SearchInput from '../../components/common/SearchInput';
import TablePagination from '../../components/common/TablePagination';
import useSearchPagination from '../../hooks/useSearchPagination';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, FINANCIAL_VIEW_ROLES, MANAGEMENT_ROLES, ROLES } from '../../utils/rbac';

export default function ProcurementAssignmentList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();
  const canAssign = hasAnyRole(user, MANAGEMENT_ROLES);
  const canUpdateProgress = hasAnyRole(user, [ROLES.PURCHASING, ...MANAGEMENT_ROLES]);
  const canViewFinancials = hasAnyRole(user, [...FINANCIAL_VIEW_ROLES, ROLES.PURCHASING, ROLES.FINANCE]);

  const [assignments, setAssignments] = useState([]);
  const [viewAssignment, setViewAssignment] = useState(null);
  const [evidenceTarget, setEvidenceTarget] = useState(null);
  const [approvedPRs, setApprovedPRs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [formData, setFormData] = useState({
    purchaseRequestId: '',
    priority: 'medium',
    dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    notes: ''
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [asnRes, prRes] = await Promise.allSettled([
        procurementService.getProcurementAssignments(),
        procurementService.getPurchaseRequests({ approvalStatus: 'approved' })
      ]);

      if (asnRes.status === 'fulfilled') setAssignments(asnRes.value.data || []);
      if (prRes.status === 'fulfilled') {
        const prList = prRes.value.data || [];
        setApprovedPRs(prList);
        if (prList.length > 0 && !formData.purchaseRequestId) {
          setFormData((prev) => ({ ...prev, purchaseRequestId: prList[0]._id }));
        }
      }
    } catch (err) {
      console.error('Error fetching assignments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const {
    searchTerm,
    setSearchTerm,
    page,
    setPage,
    rowsPerPage,
    setRowsPerPage,
    paginatedItems: paginatedAssignments,
    totalItems: totalAssignments
  } = useSearchPagination(assignments, {
    searchExtractor: (asn) =>
      [
        asn.assignmentCode,
        asn.purchaseRequestId?.requestCode,
        asn.purchaseRequestId?.purpose,
        asn.assignedTo?.email,
        asn.priority,
        asn.status
      ].join(' ')
  });

  const handleUpdateStatus = async (id, status) => {
    try {
      setSaving(true);
      await procurementService.updateProcurementAssignmentStatus(id, { status });
      setSuccessMsg(`Assignment updated to ${status}`);
      fetchData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to update assignment status');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateAssignment = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg('');
      await procurementService.assignProcurementRequest(formData);
      setSuccessMsg('PR successfully assigned to procurement officer!');
      setModalOpen(false);
      fetchData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to assign PR');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <UserCheck className="w-7 h-7 text-[#00ced1]" />
            <span>{isAmharic ? 'የገዢዎች ምደባና ክትትል' : 'Buyer Sourcing Assignments'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Delegate approved PRs to buyers, establish supplier turnaround deadlines, and monitor sourcing workflows.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1626] text-slate-600 dark:text-slate-300 hover:text-[#00ced1] cursor-pointer transition-colors shadow-sm"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#00ced1]' : ''}`} />
          </button>

          {canAssign && (
            <button
              type="button"
              onClick={() => {
                setModalOpen(true);
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold text-xs hover:opacity-95 shadow-md shadow-[#00ced1]/20 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>{isAmharic ? 'የግዥ ጥያቄ ለገዢ መድብ' : 'Assign PR to Buyer'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Search Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm flex items-center gap-3">
        <SearchInput
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder={isAmharic ? 'በምደባ ኮድ፣ PR ወይም ገዢ ፈልግ...' : 'Search by assignment code, PR, buyer, priority, or status...'}
        />
      </div>

      {/* Assignments Table */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-500">
            {isAmharic ? 'ምደባዎች በመጫን ላይ...' : 'Loading assignments...'}
          </div>
        ) : totalAssignments === 0 ? (
          <div className="py-16 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            {isAmharic
              ? 'ምንም ንቁ የግዥ ምደባ የለም። የፀደቁ ጥያቄዎችን ለመመደብ "የግዥ ጥያቄ ለገዢ መድብ" የሚለውን ይጫኑ።'
              : 'No procurement assignments active. Click "Assign PR to Buyer" to delegate approved requisitions.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                  <th className="pb-3 pl-1">{isAmharic ? 'የምደባ ኮድ' : 'Assignment Code'}</th>
                  <th className="pb-3">{isAmharic ? 'የግዥ ጥያቄ' : 'Purchase Request'}</th>
                  <th className="pb-3">{isAmharic ? 'የተመደበ ገዢ' : 'Assigned Buyer'}</th>
                  <th className="pb-3">{isAmharic ? 'ቅድሚያ' : 'Priority'}</th>
                  <th className="pb-3">{isAmharic ? 'የማለቂያ ቀን' : 'Due Date'}</th>
                  <th className="pb-3">{isAmharic ? 'ሁኔታ' : 'Status'}</th>
                  <th className="pb-3 text-right pr-1">{isAmharic ? 'ሂደት አዘምን' : 'Update Progress'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {paginatedAssignments.map((asn) => (
                  <tr key={asn._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                    <td className="py-3.5 pl-1 font-mono font-bold text-[#00ced1]">{asn.assignmentCode}</td>

                    <td className="py-3.5 font-medium text-slate-800 dark:text-slate-200">
                      <span className="font-mono text-[11px] text-sky-400 block font-bold">
                        {asn.purchaseRequestId?.requestCode}
                      </span>
                      <span>{asn.purchaseRequestId?.purpose}</span>
                    </td>

                    <td className="py-3.5 text-slate-600 dark:text-slate-300">
                      {asn.assignedTo?.email || 'Procurement Buyer'}
                    </td>

                    <td className="py-3.5">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                          asn.priority === 'urgent'
                            ? 'bg-rose-500/15 text-rose-400'
                            : asn.priority === 'high'
                            ? 'bg-amber-500/15 text-amber-500'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                        }`}
                      >
                        {asn.priority}
                      </span>
                    </td>

                    <td className="py-3.5 font-mono text-slate-600 dark:text-slate-400">
                      {asn.dueDate ? new Date(asn.dueDate).toLocaleDateString() : 'N/A'}
                    </td>

                    <td className="py-3.5">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-mono text-[#00ced1] font-bold">
                        {asn.status}
                      </span>
                    </td>

                    <td className="py-3.5 pr-1 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewAssignment(asn)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                          title={isAmharic ? 'ዝርዝር እይ' : 'View Details'}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEvidenceTarget(asn)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#00ced1] hover:text-[#00ced1] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                          title={isAmharic ? 'ማስረጃዎች / ፋይሎች' : 'Attachments (Evidence)'}
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                        </button>
                        {canUpdateProgress && (
                          <select
                            value={asn.status}
                            onChange={(e) => handleUpdateStatus(asn._id, e.target.value)}
                            className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-800 dark:text-slate-200"
                          >
                            <option value="assigned">Assigned</option>
                            <option value="in_progress">In Progress</option>
                            <option value="quotes_received">Quotes Received</option>
                            <option value="po_issued">PO Issued</option>
                            <option value="completed">Completed</option>
                          </select>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!loading && (
          <TablePagination
            totalItems={totalAssignments}
            page={page}
            rowsPerPage={rowsPerPage}
            onPageChange={setPage}
            onRowsPerPageChange={setRowsPerPage}
          />
        )}
      </div>

      {/* Modal: New Assignment */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Assign PR to Buyer</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAssignment} className="space-y-4">
              <div>
                <label className="block font-semibold mb-1">Approved Purchase Request *</label>
                <select
                  required
                  value={formData.purchaseRequestId}
                  onChange={(e) => setFormData({ ...formData, purchaseRequestId: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                >
                  {approvedPRs.map((pr) => (
                    <option key={pr._id} value={pr._id}>
                      {pr.requestCode} - {pr.purpose} (ETB {Number(pr.estimatedTotalCost || 0).toLocaleString()})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Priority</label>
                  <select
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent 🔥</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold mb-1">Target Due Date</label>
                  <input
                    type="date"
                    value={formData.dueDate}
                    onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Special Instructions</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Compare quotes from at least 3 reputable vinyl importers..."
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200 dark:border-slate-700 resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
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
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Assigning...' : 'Confirm Assignment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail View Modal */}
      <DetailViewModal
        isOpen={Boolean(viewAssignment)}
        onClose={() => setViewAssignment(null)}
        icon={UserCheck}
        title={viewAssignment?.purchaseRequestId?.requestCode || 'Procurement Assignment'}
        subtitle={
          viewAssignment
            ? `${viewAssignment.assignedTo?.email || 'Procurement Buyer'} • ${new Date(viewAssignment.createdAt).toLocaleString()}`
            : ''
        }
        badge={
          viewAssignment
            ? {
                label: viewAssignment.status?.replace('_', ' '),
                className: 'bg-[#00ced1]/15 text-[#00ced1]'
              }
            : null
        }
        sections={
          viewAssignment
            ? [
                {
                  title: isAmharic ? 'የምደባ መረጃ' : 'Assignment Details',
                  fields: [
                    { label: isAmharic ? 'የPR ኮድ' : 'Purchase Request Code', value: viewAssignment.purchaseRequestId?.requestCode || '—', mono: true },
                    { label: isAmharic ? 'የተመደበው ገዢ' : 'Assigned Buyer', value: viewAssignment.assignedTo?.email || 'Procurement Buyer', bold: true },
                    { label: isAmharic ? 'ቅድሚያ' : 'Priority', value: viewAssignment.priority, bold: true },
                    { label: isAmharic ? 'የመጨረሻ ቀን' : 'Target Due Date', value: viewAssignment.dueDate ? new Date(viewAssignment.dueDate).toLocaleDateString() : 'N/A', mono: true },
                    { label: isAmharic ? 'ሁኔታ' : 'Status', value: viewAssignment.status?.replace('_', ' '), mono: true },
                    {
                      label: isAmharic ? 'ግምታዊ በጀት' : 'PR Est. Budget',
                      value: viewAssignment.purchaseRequestId?.estimatedTotalCost
                        ? `ETB ${Number(viewAssignment.purchaseRequestId.estimatedTotalCost).toLocaleString()}`
                        : '—',
                      mono: true,
                      hidden: !canViewFinancials
                    },
                    { label: isAmharic ? 'ዓላማ' : 'PR Purpose', value: viewAssignment.purchaseRequestId?.purpose || '—', span: 2 },
                    { label: isAmharic ? 'ልዩ መመሪያዎች' : 'Special Instructions / Notes', value: viewAssignment.notes || '—', span: 2 }
                  ]
                }
              ]
            : []
        }
      />
      {evidenceTarget && (
        <EvidenceDrawer
          isOpen={Boolean(evidenceTarget)}
          onClose={() => setEvidenceTarget(null)}
          entityType="ProcurementAssignment"
          entityId={evidenceTarget._id}
          entityTitle={`Assignment — ${evidenceTarget.assignmentCode || evidenceTarget._id}`}
        />
      )}
    </div>
  );
}
