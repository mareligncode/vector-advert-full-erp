import React, { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Palette,
  Plus,
  Search,
  X,
  Calendar,
  User,
  Clock,
  Layers,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  RefreshCw,
  FileCheck2
} from 'lucide-react';
import {
  designService,
  DESIGN_TASK_STATUSES,
  TECHNICAL_DELIVERABLE_OPTIONS
} from '../../services/designService';
import { clientOrderService } from '../../services/frontDeskService';
import { employeeService } from '../../services/hrService';
import StatusBadge from '../../components/hr/StatusBadge';
import FileUploadField from './components/FileUploadField';

export default function DesignTaskList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const [searchParams, setSearchParams] = useSearchParams();

  const [tasks, setTasks] = useState([]);
  const [orders, setOrders] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'all');
  const [designerFilter, setDesignerFilter] = useState('all');

  // Assign Modal State
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [assignError, setAssignError] = useState('');

  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [assignedDesigner, setAssignedDesigner] = useState('');
  const [artDirector, setArtDirector] = useState('');
  const [briefTitle, setBriefTitle] = useState('');
  const [targetCompletionDate, setTargetCompletionDate] = useState('');
  const [brandLogoVectorUrl, setBrandLogoVectorUrl] = useState('');
  const [brandFontsText, setBrandFontsText] = useState('');
  const [brandColorCodesText, setBrandColorCodesText] = useState('');
  const [clientNotes, setClientNotes] = useState('');
  const [deliverables, setDeliverables] = useState({
    requires3dDaylightRender: true,
    requires3dNightIlluminatedRender: true,
    requiresCncVectorCutPaths: true,
    requires1to1MountingPaperStencil: true,
    requiresWiringDiagram: true
  });

  const fetchAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [tasksRes, ordersRes, empRes] = await Promise.all([
        designService.getDesignTasks({ limit: 100 }),
        clientOrderService.getClientOrders({ limit: 100 }),
        employeeService.getEmployees({ limit: 200 }).catch(() => ({ data: [] }))
      ]);
      setTasks(Array.isArray(tasksRes?.data) ? tasksRes.data : []);
      setOrders(Array.isArray(ordersRes?.data) ? ordersRes.data : []);
      const empList = Array.isArray(empRes?.data) ? empRes.data : Array.isArray(empRes) ? empRes : [];
      setEmployees(empList);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load design tasks');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  // Open assign modal automatically if ?assignOrderId=... is present
  useEffect(() => {
    const assignOrderId = searchParams.get('assignOrderId');
    if (assignOrderId && orders.length > 0) {
      const matchedOrder = orders.find((o) => o._id === assignOrderId);
      if (matchedOrder) {
        setSelectedOrderId(matchedOrder._id);
        setBriefTitle(`${matchedOrder.projectTitle} - 3D & CNC Design`);
        if (matchedOrder.estimatedCompletionDate) {
          setTargetCompletionDate(new Date(matchedOrder.estimatedCompletionDate).toISOString().slice(0, 10));
        }
        setIsAssignOpen(true);
      }
    }
  }, [searchParams, orders]);

  const unassignedOrders = useMemo(() => {
    return orders.filter((o) => !o.designTask?.hasDesignTask && !['cancelled', 'completed'].includes(o.status));
  }, [orders]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      if (statusFilter !== 'all' && task.status !== statusFilter) return false;
      if (designerFilter !== 'all' && task.assignedDesigner?._id !== designerFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const clientName = (task.clientId?.displayName || task.clientId?.legalName || '').toLowerCase();
        const orderNo = (task.orderId?.orderNumber || '').toLowerCase();
        const code = (task.taskCode || '').toLowerCase();
        const title = (task.briefTitle || '').toLowerCase();
        if (!clientName.includes(q) && !orderNo.includes(q) && !code.includes(q) && !title.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [tasks, statusFilter, designerFilter, search]);

  const handleOrderSelect = (orderId) => {
    setSelectedOrderId(orderId);
    const ord = orders.find((o) => o._id === orderId);
    if (ord) {
      if (!briefTitle) setBriefTitle(`${ord.projectTitle} - Design Brief`);
      if (ord.estimatedCompletionDate) {
        setTargetCompletionDate(new Date(ord.estimatedCompletionDate).toISOString().slice(0, 10));
      }
    }
  };

  const resetAssignForm = () => {
    setSelectedOrderId('');
    setAssignedDesigner('');
    setArtDirector('');
    setBriefTitle('');
    setTargetCompletionDate('');
    setBrandLogoVectorUrl('');
    setBrandFontsText('');
    setBrandColorCodesText('');
    setClientNotes('');
    setDeliverables({
      requires3dDaylightRender: true,
      requires3dNightIlluminatedRender: true,
      requiresCncVectorCutPaths: true,
      requires1to1MountingPaperStencil: true,
      requiresWiringDiagram: true
    });
    setAssignError('');
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!selectedOrderId || !assignedDesigner || !briefTitle.trim()) {
      setAssignError('Please select a Client Order, Designer, and enter a Brief Title.');
      return;
    }
    setSubmitting(true);
    setAssignError('');
    try {
      await designService.assignDesignTask(selectedOrderId, {
        assignedDesigner,
        ...(artDirector ? { artDirector } : {}),
        briefTitle: briefTitle.trim(),
        ...(targetCompletionDate ? { targetCompletionDate } : {}),
        clientBrandAssets: {
          brandLogoVectorUrl: brandLogoVectorUrl.trim() || undefined,
          brandFonts: brandFontsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          brandColorCodes: brandColorCodesText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          clientNotes: clientNotes.trim() || undefined
        },
        technicalDeliverablesRequired: deliverables
      });
      setIsAssignOpen(false);
      resetAssignForm();
      if (searchParams.get('assignOrderId')) {
        searchParams.delete('assignOrderId');
        setSearchParams(searchParams, { replace: true });
      }
      await fetchAll();
    } catch (err) {
      setAssignError(err.response?.data?.message || 'Failed to assign design task');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickStatusChange = async (taskId, newStatus) => {
    try {
      const payload = { status: newStatus };
      if (newStatus === 'in_progress') payload.startedAt = new Date().toISOString();
      if (newStatus === 'client_approved' || newStatus === 'production_files_exported') {
        payload.completedAt = new Date().toISOString();
      }
      await designService.updateDesignTaskStatus(taskId, payload);
      setTasks((prev) => prev.map((t) => (t._id === taskId ? { ...t, status: newStatus } : t)));
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update status');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Palette className="w-5 h-5 text-[#00ced1]" />
            <span>{isAmharic ? 'የዲዛይን ተግባራት እና ብሪፎች' : 'Design Tasks & Briefs'}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isAmharic
              ? 'ሁሉንም የዲዛይን ስራዎች፣ የብራንድ ፋይሎች እና የማስረከቢያ ቀናት ያስተዳድሩ'
              : 'Assign client orders to designers, track brief deliverables, and open task workspaces.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchAll}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800/70 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => {
              resetAssignForm();
              setIsAssignOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-xs font-black shadow-sm cursor-pointer transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>{isAmharic ? 'አዲስ ዲዛይን መድብ' : 'Assign Design Task'}</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90 shadow-xs">
        <div className="relative md:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by task code, brief title, order #, or client..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#152238] text-xs font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#152238] text-xs font-semibold outline-hidden focus:ring-2 focus:ring-[#00ced1]"
        >
          <option value="all">All Statuses</option>
          {DESIGN_TASK_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {isAmharic ? s.amLabel : s.label}
            </option>
          ))}
        </select>

        <select
          value={designerFilter}
          onChange={(e) => setDesignerFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#152238] text-xs font-semibold outline-hidden focus:ring-2 focus:ring-[#00ced1]"
        >
          <option value="all">All Designers</option>
          {employees.map((emp) => (
            <option key={emp._id} value={emp._id}>
              {emp.firstName} {emp.lastName}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Tasks Table */}
      <div className="rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#111c30] text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Task & Brief</th>
                <th className="py-3 px-4">Order & Client</th>
                <th className="py-3 px-4">Designer</th>
                <th className="py-3 px-4">Deliverables</th>
                <th className="py-3 px-4">Target Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Workspace</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Loading design tasks...
                  </td>
                </tr>
              ) : filteredTasks.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No design tasks match your filters.
                  </td>
                </tr>
              ) : (
                filteredTasks.map((task) => {
                  const designerName = task.assignedDesigner
                    ? `${task.assignedDesigner.firstName || ''} ${task.assignedDesigner.lastName || ''}`.trim()
                    : 'Unassigned';
                  const isOverdue =
                    task.targetCompletionDate &&
                    new Date(task.targetCompletionDate) < new Date() &&
                    !['client_approved', 'production_files_exported'].includes(task.status);

                  const reqDeliv = task.technicalDeliverablesRequired || {};
                  const delivCount = Object.values(reqDeliv).filter(Boolean).length;

                  return (
                    <tr
                      key={task._id}
                      className="hover:bg-slate-50/80 dark:hover:bg-[#111c30]/50 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-[#00ced1]/10 text-[#00ced1] font-black text-[11px]">
                            {task.taskCode}
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white line-clamp-1">
                            {task.briefTitle}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-[11px] text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <Layers className="w-3 h-3" />
                            {task.revisionCount || 0} proof(s)
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {task.totalDesignHours || 0}h logged
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <p className="font-bold text-slate-800 dark:text-slate-200">
                          {task.orderId?.orderNumber || '—'}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
                          {task.clientId?.displayName || task.clientId?.legalName || 'Client'}
                        </p>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                          <User className="w-3.5 h-3.5 text-slate-400" />
                          <span>{designerName}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                          <FileCheck2 className="w-3 h-3 text-[#00ced1]" />
                          {delivCount} required
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            isOverdue ? 'text-rose-500' : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          {task.targetCompletionDate
                            ? new Date(task.targetCompletionDate).toLocaleDateString()
                            : '—'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex flex-col gap-1">
                          <StatusBadge status={task.status} size="sm" />
                          <select
                            value={task.status}
                            onChange={(e) => handleQuickStatusChange(task._id, e.target.value)}
                            className="text-[10px] font-semibold bg-transparent border border-slate-200 dark:border-slate-700 rounded-md px-1.5 py-0.5 text-slate-500 dark:text-slate-400 outline-hidden cursor-pointer"
                          >
                            {DESIGN_TASK_STATUSES.map((s) => (
                              <option key={s.value} value={s.value} className="dark:bg-[#0e1626]">
                                {s.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <Link
                          to={`/design/tasks/${task._id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#00ced1]/15 hover:bg-[#00ced1] text-[#00ced1] hover:text-slate-950 font-black text-[11px] transition-all"
                        >
                          <span>Open Studio</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Assign Design Task Modal */}
      {isAssignOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-black flex items-center gap-2 text-slate-900 dark:text-white">
                <Palette className="w-4 h-4 text-[#00ced1]" />
                <span>{isAmharic ? 'አዲስ የዲዛይን ተግባር መድብ' : 'Assign Design Task to Studio'}</span>
              </h2>
              <button
                type="button"
                onClick={() => setIsAssignOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAssignSubmit} className="p-6 space-y-4 overflow-y-auto text-xs">
              {assignError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{assignError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold mb-1">Client Order *</label>
                  <select
                    required
                    value={selectedOrderId}
                    onChange={(e) => handleOrderSelect(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                  >
                    <option value="">-- Select Client Order --</option>
                    {unassignedOrders.map((ord) => (
                      <option key={ord._id} value={ord._id}>
                        {ord.orderNumber} — {ord.projectTitle} ({ord.clientId?.displayName || 'Client'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold mb-1">Target Completion Date *</label>
                  <input
                    type="date"
                    required
                    value={targetCompletionDate}
                    onChange={(e) => setTargetCompletionDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">Brief Title *</label>
                <input
                  type="text"
                  required
                  value={briefTitle}
                  onChange={(e) => setBriefTitle(e.target.value)}
                  placeholder="e.g., Bole Main Branch 3D Channel Letter & Halo Signage"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold mb-1">Assigned Designer *</label>
                  <select
                    required
                    value={assignedDesigner}
                    onChange={(e) => setAssignedDesigner(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                  >
                    <option value="">-- Select Designer --</option>
                    {employees.map((emp) => (
                      <option key={emp._id} value={emp._id}>
                        {emp.firstName} {emp.lastName} ({emp.role || emp.department || 'Staff'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold mb-1">Art Director (Optional)</label>
                  <select
                    value={artDirector}
                    onChange={(e) => setArtDirector(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                  >
                    <option value="">-- None --</option>
                    {employees.map((emp) => (
                      <option key={emp._id} value={emp._id}>
                        {emp.firstName} {emp.lastName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Client Brand Assets */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#111c30] border border-slate-200/80 dark:border-slate-800 space-y-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Client Brand Assets
                </h3>
                <FileUploadField
                  label="Brand Logo Vector / File"
                  value={brandLogoVectorUrl}
                  onChange={setBrandLogoVectorUrl}
                  placeholder="Upload logo (.svg, .ai, .pdf, .png) or paste URL"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold mb-1">Brand Fonts (comma separated)</label>
                    <input
                      type="text"
                      value={brandFontsText}
                      onChange={(e) => setBrandFontsText(e.target.value)}
                      placeholder="Montserrat Bold, Abyssinica SIL"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Brand Color Codes (comma separated)</label>
                    <input
                      type="text"
                      value={brandColorCodesText}
                      onChange={(e) => setBrandColorCodesText(e.target.value)}
                      placeholder="#00CED1, #0F172A, Pantone 326C"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold mb-1">Client Design Notes</label>
                  <textarea
                    rows={2}
                    value={clientNotes}
                    onChange={(e) => setClientNotes(e.target.value)}
                    placeholder="Specific lighting warmth, mounting clearance, or architectural constraints..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden focus:ring-2 focus:ring-[#00ced1] resize-none"
                  />
                </div>
              </div>

              {/* Technical Deliverables */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#111c30] border border-slate-200/80 dark:border-slate-800 space-y-2.5">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Required Technical Deliverables
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {TECHNICAL_DELIVERABLE_OPTIONS.map((opt) => (
                    <label
                      key={opt.key}
                      className="flex items-center gap-2.5 p-2 rounded-xl bg-white dark:bg-[#152238] border border-slate-200/70 dark:border-slate-800 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(deliverables[opt.key])}
                        onChange={(e) =>
                          setDeliverables((prev) => ({ ...prev, [opt.key]: e.target.checked }))
                        }
                        className="accent-[#00ced1] w-4 h-4 rounded"
                      />
                      <span className="font-semibold text-slate-700 dark:text-slate-200">{opt.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAssignOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 font-black shadow-sm cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{submitting ? 'Assigning...' : 'Assign Design Task'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
