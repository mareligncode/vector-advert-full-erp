import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Users,
  Clock,
  CalendarCheck,
  Zap,
  Briefcase,
  Banknote,
  GraduationCap,
  MapPin,
  ArrowUpRight,
  Sparkles,
  ShieldCheck,
  CheckCircle,
  AlertTriangle
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { employeeService, attendanceService, leaveService, payrollService } from '../../services/hrService';
import { DonutChart, GradientBarChart } from '../../components/common/DashboardCharts';

export default function HRDashboard() {
  const { t, i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();
  const [stats, setStats] = useState({
    totalEmployees: 0,
    activeEmployees: 0,
    todayPresent: 0,
    pendingLeaves: 0,
    activeRuns: 0
  });
  const [chartData, setChartData] = useState({
    donut: [],
    bars: []
  });
  const [loading, setLoading] = useState(true);

  const isManagement = user?.roles?.some((r) =>
    ['superadmin', 'ceo', 'cao', 'coo', 'hrmanager', 'hrofficer', 'departmenthead', 'manager', 'finance'].includes(r)
  );

  useEffect(() => {
    const fetchDashboardMetrics = async () => {
      try {
        setLoading(true);
        const [empRes, attRes, leaveRes] = await Promise.allSettled([
          employeeService.getEmployees({ limit: isManagement ? 100 : 1 }),
          attendanceService.getTodayAttendance(),
          leaveService.getMyBalance()
        ]);

        let empTotal = 0;
        let empList = [];
        if (empRes.status === 'fulfilled' && empRes.value?.success) {
          empList = empRes.value.data || [];
          empTotal = empRes.value.pagination?.total || empList.length || 0;
        }

        let attPresent = 0;
        if (attRes.status === 'fulfilled' && attRes.value?.success) {
          attPresent = attRes.value.data ? 1 : 0;
        }

        if (isManagement && empList.length > 0) {
          const statusCounts = {};
          const deptCounts = {};
          empList.forEach((emp) => {
            const st = (emp.employmentStatus || 'active').toLowerCase();
            statusCounts[st] = (statusCounts[st] || 0) + 1;
            const dept = emp.department || 'General';
            deptCounts[dept] = (deptCounts[dept] || 0) + 1;
          });

          const statusColors = {
            active: '#10b981',
            probation: '#f59e0b',
            on_leave: '#38bdf8',
            suspended: '#f43f5e',
            terminated: '#94a3b8',
            resigned: '#64748b'
          };
          const donut = Object.entries(statusCounts).map(([k, v]) => ({
            label: isAmharic
              ? {
                  active: 'ንቁ (Active)',
                  probation: 'የሙከራ ጊዜ',
                  on_leave: 'በፈቃድ ላይ',
                  suspended: 'የታገደ',
                  terminated: 'የተሰናበተ',
                  resigned: 'የለቀቀ'
                }[k] || k.replace('_', ' ')
              : k.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
            value: v,
            color: statusColors[k] || '#00ced1'
          }));

          const barColors = ['#00ced1', '#6366f1', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];
          const bars = Object.entries(deptCounts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([label, value], idx) => ({
              label,
              value,
              color: barColors[idx % barColors.length]
            }));

          setChartData({ donut, bars });
        } else {
          const bal = leaveRes.status === 'fulfilled' && leaveRes.value?.success ? leaveRes.value.data : null;
          const annualTotal = Number(bal?.annualLeave?.entitled ?? bal?.annual?.total ?? 16);
          const annualUsed = Number(bal?.annualLeave?.used ?? bal?.annual?.used ?? 0);
          const annualRem = Math.max(annualTotal - annualUsed, 0);

          setChartData({
            donut: [
              { label: isAmharic ? 'ቀሪ ቀናት' : 'Remaining Days', value: annualRem, color: '#00ced1' },
              { label: isAmharic ? 'ጥቅም ላይ የዋሉ' : 'Used Days', value: annualUsed, color: '#f59e0b' }
            ],
            bars: [
              { label: isAmharic ? 'ዓመታዊ ፈቃድ' : 'Annual', value: annualTotal, color: '#00ced1' },
              { label: isAmharic ? 'የህመም ፈቃድ' : 'Sick', value: Number(bal?.sickLeave?.entitled ?? 10), color: '#6366f1' },
              { label: isAmharic ? 'የጋብቻ ፈቃድ' : 'Marriage', value: Number(bal?.marriageLeave?.entitled ?? 3), color: '#10b981' },
              { label: isAmharic ? 'የወሊድ / የአባትነት' : 'Maternity/Pat.', value: Number(bal?.paternityLeave?.entitled ?? 3), color: '#ec4899' }
            ]
          });
        }

        setStats({
          totalEmployees: empTotal,
          activeEmployees: empTotal,
          todayPresent: attPresent,
          pendingLeaves: 0,
          activeRuns: 0
        });
      } catch (err) {
        console.error('Failed to load metrics:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardMetrics();
  }, [isAmharic, isManagement]);

  const quickModules = [
    {
      title: t('hrDashboard.modules.employees.title'),
      desc: t('hrDashboard.modules.employees.desc'),
      to: '/hr/employees',
      icon: Users,
      badge: t('hrDashboard.modules.employees.badge')
    },
    {
      title: t('hrDashboard.modules.attendance.title'),
      desc: t('hrDashboard.modules.attendance.desc'),
      to: '/hr/attendance',
      icon: Clock,
      badge: t('hrDashboard.modules.attendance.badge')
    },
    {
      title: t('hrDashboard.modules.leave.title'),
      desc: t('hrDashboard.modules.leave.desc'),
      to: '/hr/leave',
      icon: CalendarCheck,
      badge: t('hrDashboard.modules.leave.badge')
    },
    {
      title: t('hrDashboard.modules.overtime.title'),
      desc: t('hrDashboard.modules.overtime.desc'),
      to: '/hr/overtime',
      icon: Zap,
      badge: t('hrDashboard.modules.overtime.badge')
    },
    {
      title: t('hrDashboard.modules.recruitment.title'),
      desc: t('hrDashboard.modules.recruitment.desc'),
      to: '/hr/recruitment',
      icon: Briefcase,
      badge: t('hrDashboard.modules.recruitment.badge')
    },
    {
      title: t('hrDashboard.modules.payroll.title'),
      desc: t('hrDashboard.modules.payroll.desc'),
      to: '/hr/payroll',
      icon: Banknote,
      badge: t('hrDashboard.modules.payroll.badge')
    },
    {
      title: t('hrDashboard.modules.internships.title'),
      desc: t('hrDashboard.modules.internships.desc'),
      to: '/hr/internships',
      icon: GraduationCap,
      badge: t('hrDashboard.modules.internships.badge')
    },
    {
      title: t('hrDashboard.modules.fieldVisits.title'),
      desc: t('hrDashboard.modules.fieldVisits.desc'),
      to: '/hr/field-visits',
      icon: MapPin,
      badge: t('hrDashboard.modules.fieldVisits.badge')
    }
  ];

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-300">
      {/* Banner */}
      <div className="relative overflow-hidden rounded-3xl p-6 sm:p-8 bg-gradient-to-r from-white via-cyan-50/20 to-blue-50/30 dark:from-[#0e1626] dark:via-[#111c30] dark:to-[#152238] border border-slate-200/90 dark:border-slate-800 shadow-xs">
        <div className="relative z-10 max-w-2xl space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold text-[#00ced1] bg-[#00ced1]/10 border border-[#00ced1]/20">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t('hrDashboard.bannerBadge')}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {t('hrDashboard.bannerTitle')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            {t('hrDashboard.bannerSub')}
          </p>
        </div>
      </div>

      {/* Key Metric Highlights */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('hrDashboard.totalHeadcount')}</span>
            <Users className="w-4 h-4 text-[#00ced1]" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
            {loading ? '...' : stats.totalEmployees}
          </p>
          <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
            {t('hrDashboard.activeDirectoryRecords')}
          </span>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('hrDashboard.selfClockIn')}</span>
            <Clock className="w-4 h-4 text-[#00ced1]" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
            {stats.todayPresent ? t('hrDashboard.clockedIn') : t('hrDashboard.notClocked')}
          </p>
          <Link to="/hr/attendance" className="text-[11px] font-bold text-[#00ced1] hover:underline">
            {t('hrDashboard.openPunchPad')} &rarr;
          </Link>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('hrDashboard.annualLeave')}</span>
            <CalendarCheck className="w-4 h-4 text-[#00ced1]" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
            {t('hrDashboard.days16')}
          </p>
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {t('hrDashboard.legalEntitlement')}
          </span>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('hrDashboard.compliance')}</span>
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400">
            100%
          </p>
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {t('hrDashboard.proclamationReady')}
          </span>
        </div>
      </div>

      {/* Role-Based Visual Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <DonutChart
          title={
            isManagement
              ? isAmharic
                ? 'የሰራተኞች ሁኔታ ስርጭት'
                : 'Workforce Status Distribution'
              : isAmharic
              ? 'የእኔ ዓመታዊ የፈቃድ ቀሪ ሂሳብ'
              : 'My Annual Leave Balance'
          }
          subtitle={
            isManagement
              ? isAmharic
                ? 'በስራ ሁኔታ የተከፋፈሉ ሰራተኞች'
                : 'Employees grouped by employment status'
              : isAmharic
              ? 'ቀሪ እና ጥቅም ላይ የዋሉ ዓመታዊ የፈቃድ ቀናት'
              : 'Remaining vs used annual leave days'
          }
          centerLabel={isManagement ? (isAmharic ? 'ሰራተኞች' : 'Staff') : isAmharic ? 'ቀናት' : 'Days'}
          data={chartData.donut}
          emptyText={isAmharic ? 'ምንም መረጃ የለም' : 'No data available'}
        />

        <GradientBarChart
          title={
            isManagement
              ? isAmharic
                ? 'የሰራተኞች ብዛት በክፍል'
                : 'Headcount by Department'
              : isAmharic
              ? 'የእኔ የፈቃድ መብቶች (ቀናት)'
              : 'My Leave Entitlements (Days)'
          }
          subtitle={
            isManagement
              ? isAmharic
                ? 'በየክፍሉ ያሉ ንቁ ሰራተኞች ብዛት'
                : 'Top departments by active staff count'
              : isAmharic
              ? 'በሕግ የተደነገገው የፈቃድ ቀናት አጠቃላይ እይታ'
              : 'Statutory leave allocation overview'
          }
          orientation="horizontal"
          data={chartData.bars}
          emptyText={isAmharic ? 'ምንም መረጃ የለም' : 'No data available'}
        />
      </div>

      {/* Submodule Exploration Cards */}
      <div className="space-y-4">
        <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
          {t('hrDashboard.submodulesTitle')}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {quickModules.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.to}
                to={mod.to}
                className="group p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 hover:border-[#00ced1]/50 dark:hover:border-[#00ced1]/50 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-10 h-10 rounded-xl bg-[#00ced1]/15 text-[#00ced1] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {mod.badge}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#00ced1] transition-colors">
                    {mod.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {mod.desc}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs font-bold text-[#00ced1]">
                  <span>{t('hrDashboard.exploreModule')}</span>
                  <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
