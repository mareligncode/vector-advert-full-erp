import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Palette,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Layers,
  ShieldCheck,
  ArrowRight,
  RefreshCw,
  Calendar,
  Sparkles,
  User,
  ClipboardList
} from 'lucide-react';
import { designService, DESIGN_TASK_STATUSES } from '../../services/designService';
import { clientOrderService } from '../../services/frontDeskService';
import StatusBadge from '../../components/hr/StatusBadge';

export default function DesignDashboard() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const navigate = useNavigate();

  const [tasks, setTasks] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboardData = async () => {
    setLoading(true);
    setError('');
    try {
      const [tasksRes, ordersRes] = await Promise.all([
        designService.getDesignTasks({ limit: 100 }),
        clientOrderService.getClientOrders({ limit: 100 })
      ]);
      setTasks(Array.isArray(tasksRes?.data) ? tasksRes.data : []);
      setOrders(Array.isArray(ordersRes?.data) ? ordersRes.data : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load Design Studio overview');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const stats = useMemo(() => {
    const total = tasks.length;
    const active = tasks.filter((t) => ['assigned', 'in_progress', 'internal_review'].includes(t.status)).length;
    const awaitingClient = tasks.filter((t) => t.status === 'proof_submitted').length;
    const revisions = tasks.filter((t) => t.status === 'revision_requested').length;
    const approved = tasks.filter((t) => t.status === 'client_approved').length;
    const exported = tasks.filter((t) => t.status === 'production_files_exported').length;
    const totalHours = tasks.reduce((sum, t) => sum + (Number(t.totalDesignHours) || 0), 0);
    const totalRevisions = tasks.reduce((sum, t) => sum + (Number(t.revisionCount) || 0), 0);
    const now = new Date();
    const overdue = tasks.filter(
      (t) =>
        t.targetCompletionDate &&
        new Date(t.targetCompletionDate) < now &&
        !['client_approved', 'production_files_exported'].includes(t.status)
    ).length;

    return { total, active, awaitingClient, revisions, approved, exported, totalHours, totalRevisions, overdue };
  }, [tasks]);

  const unassignedOrders = useMemo(() => {
    return orders.filter(
      (o) =>
        !o.designTask?.hasDesignTask &&
        !['cancelled', 'completed'].includes(o.status)
    );
  }, [orders]);

  const upcomingDeadlines = useMemo(() => {
    return [...tasks]
      .filter((t) => !['production_files_exported'].includes(t.status))
      .sort((a, b) => new Date(a.targetCompletionDate) - new Date(b.targetCompletionDate))
      .slice(0, 6);
  }, [tasks]);

  const statusBreakdown = useMemo(() => {
    return DESIGN_TASK_STATUSES.map((s) => ({
      ...s,
      count: tasks.filter((t) => t.status === s.value).length
    }));
  }, [tasks]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00ced1]/10 text-[#00ced1] text-[11px] font-black uppercase tracking-wider mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isAmharic ? 'ሞጁል 05 • የዲዛይን ስቱዲዮ' : 'Module 05 • Design Studio'}</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            {isAmharic ? 'የዲዛይን እና ፕሩፍ አስተዳደር' : 'Design Briefs, Proofs & Approvals'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic
              ? '3D ሞክአፖች፣ የደንበኛ ማጽደቂያ ፕሩፎች፣ CNC ፋይሎች እና የምርት ርክክብ'
              : 'Manage 3D daylight/nighttime mockups, client proof sign-offs, engineering specs, and CNC production handoffs.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchDashboardData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{isAmharic ? 'አድስ' : 'Refresh'}</span>
          </button>
          <Link
            to="/design/tasks"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-xs font-black shadow-sm transition-all"
          >
            <Palette className="w-3.5 h-3.5" />
            <span>{isAmharic ? 'የዲዛይን ተግባራት' : 'Open Design Queue'}</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total Briefs</span>
            <Palette className="w-4 h-4 text-[#00ced1]" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white">{stats.total}</p>
          <p className="text-[11px] text-slate-400 mt-1">{stats.active} active in studio</p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Client Review</span>
            <Layers className="w-4 h-4 text-cyan-500" />
          </div>
          <p className="text-2xl font-black text-cyan-600 dark:text-cyan-400">{stats.awaitingClient}</p>
          <p className="text-[11px] text-slate-400 mt-1">Proofs awaiting sign-off</p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Revisions</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400">{stats.revisions}</p>
          <p className="text-[11px] text-slate-400 mt-1">{stats.totalRevisions} total proof versions</p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Approved</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{stats.approved}</p>
          <p className="text-[11px] text-slate-400 mt-1">Ready to lock for shop-floor</p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Locked / Exported</span>
            <ShieldCheck className="w-4 h-4 text-teal-500" />
          </div>
          <p className="text-2xl font-black text-teal-600 dark:text-teal-400">{stats.exported}</p>
          <p className="text-[11px] text-slate-400 mt-1">Handed off to production</p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Hours / Overdue</span>
            <Clock className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white">{stats.totalHours.toFixed(1)}h</p>
          <p className={`text-[11px] mt-1 font-semibold ${stats.overdue > 0 ? 'text-rose-500' : 'text-slate-400'}`}>
            {stats.overdue} overdue tasks
          </p>
        </div>
      </div>

      {/* Pipeline Status Strip */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-black text-slate-900 dark:text-white">
            {isAmharic ? 'የዲዛይን የስራ ሂደት' : 'Studio Workflow Pipeline'}
          </h2>
          <Link to="/design/tasks" className="text-xs font-bold text-[#00ced1] hover:underline inline-flex items-center gap-1">
            <span>View all tasks</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {statusBreakdown.map((stage) => (
            <button
              key={stage.value}
              type="button"
              onClick={() => navigate(`/design/tasks?status=${stage.value}`)}
              className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111c30] hover:border-[#00ced1]/60 text-left transition-all cursor-pointer group"
            >
              <p className="text-lg font-black text-slate-900 dark:text-white group-hover:text-[#00ced1] transition-colors">
                {stage.count}
              </p>
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {isAmharic ? stage.amLabel : stage.label}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Two-Column Operational Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Upcoming & Urgent Deadlines */}
        <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#00ced1]" />
              <h2 className="text-sm font-black text-slate-900 dark:text-white">
                {isAmharic ? 'የመጨረሻ ቀን ክትትል' : 'Upcoming & Urgent Deadlines'}
              </h2>
            </div>
            <Link to="/design/tasks" className="text-xs font-bold text-[#00ced1] hover:underline">
              Manage
            </Link>
          </div>

          {loading ? (
            <div className="py-10 text-center text-xs text-slate-400">Loading design tasks...</div>
          ) : upcomingDeadlines.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No active design deadlines right now.
            </div>
          ) : (
            <div className="space-y-2.5">
              {upcomingDeadlines.map((task) => {
                const isOverdue =
                  task.targetCompletionDate &&
                  new Date(task.targetCompletionDate) < new Date() &&
                  !['client_approved', 'production_files_exported'].includes(task.status);
                const designerName = task.assignedDesigner
                  ? `${task.assignedDesigner.firstName || ''} ${task.assignedDesigner.lastName || ''}`.trim()
                  : 'Unassigned';

                return (
                  <Link
                    key={task._id}
                    to={`/design/tasks/${task._id}`}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200/70 dark:border-slate-800 hover:border-[#00ced1]/60 bg-slate-50/50 dark:bg-[#111c30]/60 transition-all"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-black text-[#00ced1]">{task.taskCode}</span>
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                          {task.briefTitle}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1 truncate">
                          <User className="w-3 h-3" />
                          {designerName || 'Designer'}
                        </span>
                        <span className={`inline-flex items-center gap-1 font-semibold ${isOverdue ? 'text-rose-500' : ''}`}>
                          <Clock className="w-3 h-3" />
                          {task.targetCompletionDate
                            ? new Date(task.targetCompletionDate).toLocaleDateString()
                            : 'No date'}
                        </span>
                      </div>
                    </div>
                    <StatusBadge status={task.status} size="sm" />
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Unassigned Client Orders Queue */}
        <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-amber-500" />
              <h2 className="text-sm font-black text-slate-900 dark:text-white">
                {isAmharic ? 'ዲዛይነር ያልተመደበላቸው ትዕዛዞች' : 'Orders Awaiting Design Assignment'}
              </h2>
            </div>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-black bg-amber-500/10 text-amber-600 dark:text-amber-400">
              {unassignedOrders.length}
            </span>
          </div>

          {loading ? (
            <div className="py-10 text-center text-xs text-slate-400">Loading client orders...</div>
          ) : unassignedOrders.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              All active client orders have been assigned to designers.
            </div>
          ) : (
            <div className="space-y-2.5">
              {unassignedOrders.slice(0, 6).map((order) => (
                <div
                  key={order._id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/50 dark:bg-[#111c30]/60"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-black text-indigo-500">{order.orderNumber}</span>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                        {order.projectTitle}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {order.clientId?.displayName || order.clientId?.legalName || 'Client'} •{' '}
                      {order.requestedItems?.length || 0} item(s) • Priority: {order.priority || 'normal'}
                    </p>
                  </div>
                  <Link
                    to={`/design/tasks?assignOrderId=${order._id}`}
                    className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#00ced1]/15 hover:bg-[#00ced1] text-[#00ced1] hover:text-slate-950 text-[11px] font-black transition-all"
                  >
                    <Palette className="w-3 h-3" />
                    <span>Assign</span>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
