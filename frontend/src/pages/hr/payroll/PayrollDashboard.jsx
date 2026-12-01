import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Banknote,
  FileSpreadsheet,
  Sliders,
  DollarSign,
  Settings,
  Plus,
  Eye,
  Printer,
  CheckCircle2,
  Users,
  TrendingUp,
  Search
} from 'lucide-react';
import { payrollService, employeeService } from '../../../services/hrService';
import { useAuth } from '../../../context/AuthContext';
import StatusBadge from '../../../components/hr/StatusBadge';
import { HR_ADMIN_ROLES, EXECUTIVE_ROLES, ROLES, hasAnyRole } from '../../../utils/rbac';

import PayslipDetailModal from '../../../components/hr/payroll/PayslipDetailModal';
import GeneratePayrollModal from '../../../components/hr/payroll/GeneratePayrollModal';
import PayrollRunDetailModal from '../../../components/hr/payroll/PayrollRunDetailModal';
import SalaryStructureModal from '../../../components/hr/payroll/SalaryStructureModal';
import LoanRequestModal from '../../../components/hr/payroll/LoanRequestModal';
import PayrollConfigPanel from '../../../components/hr/payroll/PayrollConfigPanel';

export default function PayrollDashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();

  const isPayrollAdmin = hasAnyRole(user, [...HR_ADMIN_ROLES, ROLES.FINANCE, ...EXECUTIVE_ROLES]);
  const isConfigAdmin = hasAnyRole(user, [
    ROLES.SUPER_ADMIN,
    ROLES.CEO,
    ROLES.CAO,
    ROLES.COO,
    ROLES.HR_MANAGER,
    ROLES.FINANCE
  ]);
  const canHrApproveLoan = hasAnyRole(user, [...HR_ADMIN_ROLES, ...EXECUTIVE_ROLES]);
  const canFinanceApproveLoan = hasAnyRole(user, [
    ROLES.FINANCE,
    ROLES.SUPER_ADMIN,
    ROLES.CEO,
    ROLES.CAO,
    ROLES.COO
  ]);
  const canDisburseLoan = hasAnyRole(user, [
    ROLES.FINANCE,
    ROLES.SUPER_ADMIN,
    ROLES.CEO
  ]);
  const isApprover = canHrApproveLoan || canFinanceApproveLoan || canDisburseLoan;

  const [activeTab, setActiveTab] = useState(isPayrollAdmin ? 'runs' : 'payslips');
  const [loading, setLoading] = useState(true);

  // Data States
  const [myPayslips, setMyPayslips] = useState([]);
  const [runs, setRuns] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [structures, setStructures] = useState([]);
  const [myLoans, setMyLoans] = useState([]);
  const [allLoans, setAllLoans] = useState([]);

  // Filters
  const [structSearch, setStructSearch] = useState('');

  // Modals
  const [selectedPayslip, setSelectedPayslip] = useState(null);
  const [isGenerateOpen, setIsGenerateOpen] = useState(false);
  const [selectedRunId, setSelectedRunId] = useState(null);
  const [structureEmployee, setStructureEmployee] = useState(null);
  const [isLoanModalOpen, setIsLoanModalOpen] = useState(false);

  const fmt = (num) =>
    Number(num || 0).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });

  const fetchAllPayrollData = async () => {
    try {
      setLoading(true);
      const calls = [
        payrollService.getMyPayslips(),
        payrollService.getMyLoans()
      ];

      if (isPayrollAdmin) {
        calls.push(
          payrollService.getRuns({ limit: 50 }),
          employeeService.getEmployees({ limit: 200, status: 'active' }),
          payrollService.getStructures({ limit: 200 }),
          payrollService.getLoans({ limit: 100 })
        );
      }

      const results = await Promise.allSettled(calls);

      if (results[0].status === 'fulfilled' && results[0].value?.success) {
        setMyPayslips(results[0].value.data || []);
      }
      if (results[1].status === 'fulfilled' && results[1].value?.success) {
        setMyLoans(results[1].value.data || []);
      }

      if (isPayrollAdmin) {
        if (results[2]?.status === 'fulfilled' && results[2].value?.success) {
          setRuns(results[2].value.data || []);
        }
        if (results[3]?.status === 'fulfilled' && results[3].value?.success) {
          setEmployees(results[3].value.data || []);
        }
        if (results[4]?.status === 'fulfilled' && results[4].value?.success) {
          setStructures(results[4].value.data || []);
        }
        if (results[5]?.status === 'fulfilled' && results[5].value?.success) {
          setAllLoans(results[5].value.data || []);
        }
      }
    } catch (err) {
      console.error('Failed to load payroll data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllPayrollData();
  }, []);

  const handlePrintPayslip = async (payslipId) => {
    try {
      const html = await payrollService.getPayslipHtml(payslipId);
      const win = window.open('', '_blank');
      if (win) {
        win.document.write(html);
        win.document.close();
      }
    } catch (err) {
      console.error('Failed to print payslip:', err);
    }
  };

  const handleLoanApprove = async (loanId, stage, decision) => {
    try {
      await payrollService.approveLoanStage(loanId, stage, decision, `${decision} via Payroll Hub`);
      fetchAllPayrollData();
    } catch (err) {
      alert(err.response?.data?.message || t('hrPages.payroll.approvalFailed'));
    }
  };

  const handleLoanDisburse = async (loanId) => {
    const ref = window.prompt(t('hrPages.payroll.enterPaymentRef'));
    if (!ref) return;
    try {
      await payrollService.disburseLoan(loanId, ref);
      fetchAllPayrollData();
    } catch (err) {
      alert(err.response?.data?.message || t('hrPages.payroll.disbursementFailed'));
    }
  };

  // Latest run summary for KPI cards
  const latestRun = runs[0];
  const latestSummary = latestRun?.financialSummary || {};

  // Map structures by employee ID
  const structureMap = {};
  structures.forEach((s) => {
    if (s.employee?._id) structureMap[s.employee._id] = s;
    else if (s.employee) structureMap[s.employee] = s;
  });

  const filteredEmployees = employees.filter((emp) => {
    if (!structSearch.trim()) return true;
    const q = structSearch.toLowerCase();
    const fullName = [emp.name?.first, emp.name?.middle, emp.name?.last]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return (
      fullName.includes(q) ||
      emp.employeeNumber?.toLowerCase().includes(q) ||
      emp.department?.toLowerCase().includes(q)
    );
  });

  const loansToDisplay = isPayrollAdmin ? allLoans : myLoans;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Banknote className="w-6 h-6 text-[#00ced1]" />
            <span>{t('hrPages.payroll.title')}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {t('hrPages.payroll.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsLoanModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <DollarSign className="w-3.5 h-3.5 text-[#00ced1]" />
            <span>{t('hrPages.payroll.requestLoan')}</span>
          </button>

          {isPayrollAdmin && (
            <button
              type="button"
              onClick={() => setIsGenerateOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-white text-xs font-black shadow-lg shadow-[#00ced1]/20 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t('hrPages.payroll.newBatch')}</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip (for HR/Finance) */}
      {isPayrollAdmin && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">
              {t('hrPages.payroll.latestBatchGross')}
            </div>
            <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
              {fmt(latestSummary.totalGrossPay)}{' '}
              <span className="text-xs text-slate-400">{t('common.currencyEtb')}</span>
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {latestRun
                ? `${latestRun.payrollCode} (${latestRun.totalEmployees} ${t('hrPages.payroll.staffCountLabel')})`
                : t('hrPages.payroll.noRunsYet')}
            </div>
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">
              {t('hrPages.payroll.latestNetPayable')}
            </div>
            <div className="text-xl sm:text-2xl font-black text-emerald-500">
              {fmt(latestSummary.totalNetPay)}{' '}
              <span className="text-xs text-slate-400">{t('common.currencyEtb')}</span>
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {t('hrPages.payroll.takeHomeDesc')}
            </div>
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">
              {t('hrPages.payroll.taxPensionRemittance')}
            </div>
            <div className="text-xl sm:text-2xl font-black text-rose-500">
              {fmt(
                (latestSummary.totalIncomeTax || 0) +
                  (latestSummary.totalEmployeePension || 0) +
                  (latestSummary.totalEmployerPension || 0)
              )}{' '}
              <span className="text-xs text-slate-400">{t('common.currencyEtb')}</span>
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {t('hrPages.payroll.statutoryDesc')}
            </div>
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">
              {t('hrPages.payroll.configuredStructures')}
            </div>
            <div className="text-xl sm:text-2xl font-black text-[#00ced1]">
              {structures.length} <span className="text-xs text-slate-400">/ {employees.length}</span>
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {t('hrPages.payroll.activeContracts')}
            </div>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="border-b border-slate-200 dark:border-slate-800 flex items-center gap-3 sm:gap-5 overflow-x-auto">
        {isPayrollAdmin && (
          <button
            type="button"
            onClick={() => setActiveTab('runs')}
            className={`pb-3 px-1 text-xs sm:text-sm font-black border-b-2 transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'runs'
                ? 'border-[#00ced1] text-[#00ced1]'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>{t('hrPages.payroll.batchesTab')}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setActiveTab('payslips')}
          className={`pb-3 px-1 text-xs sm:text-sm font-black border-b-2 transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'payslips'
              ? 'border-[#00ced1] text-[#00ced1]'
              : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Banknote className="w-4 h-4" />
          <span>{t('hrPages.payroll.myPayslipsTab')}</span>
        </button>

        {isPayrollAdmin && (
          <button
            type="button"
            onClick={() => setActiveTab('structures')}
            className={`pb-3 px-1 text-xs sm:text-sm font-black border-b-2 transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'structures'
                ? 'border-[#00ced1] text-[#00ced1]'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>{t('hrPages.payroll.structuresTab')}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setActiveTab('loans')}
          className={`pb-3 px-1 text-xs sm:text-sm font-black border-b-2 transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'loans'
              ? 'border-[#00ced1] text-[#00ced1]'
              : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <DollarSign className="w-4 h-4" />
          <span>{t('hrPages.payroll.loansTab')}</span>
        </button>

        {isConfigAdmin && (
          <button
            type="button"
            onClick={() => setActiveTab('config')}
            className={`pb-3 px-1 text-xs sm:text-sm font-black border-b-2 transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'config'
                ? 'border-[#00ced1] text-[#00ced1]'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>{t('hrPages.payroll.configTab')}</span>
          </button>
        )}
      </div>

      {/* =====================================================================
          TAB 1: PAYROLL BATCHES (RUNS)
      ====================================================================== */}
      {activeTab === 'runs' && isPayrollAdmin && (
        <div className="rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden">
          {loading ? (
            <div className="p-12 text-center text-xs text-slate-400">
              {t('hrPages.payroll.loadingBatches')}
            </div>
          ) : runs.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-400 space-y-2">
              <FileSpreadsheet className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto" />
              <p className="font-bold text-slate-600 dark:text-slate-300">
                {t('hrPages.payroll.noBatches')}
              </p>
              <p>{t('hrPages.payroll.noBatchesHint')}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#152238] border-b border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase font-black tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3.5 px-4">{t('hrPages.payroll.batchCodeTitle')}</th>
                    <th className="py-3.5 px-4">{t('hrPages.payroll.staffCol')}</th>
                    <th className="py-3.5 px-4">{t('hrPages.payroll.totalGross')}</th>
                    <th className="py-3.5 px-4">{t('hrPages.payroll.payePension')}</th>
                    <th className="py-3.5 px-4">{t('hrPages.payroll.netPayable')}</th>
                    <th className="py-3.5 px-4">{t('hrPages.payroll.status')}</th>
                    <th className="py-3.5 px-4 text-right">{t('hrPages.payroll.actionCol')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {runs.map((run) => {
                    const fs = run.financialSummary || {};
                    return (
                      <tr
                        key={run._id}
                        className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50 transition-colors"
                      >
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() => setSelectedRunId(run._id)}
                            className="font-black text-[#00ced1] hover:underline text-left cursor-pointer"
                          >
                            {run.payrollCode}
                          </button>
                          <div className="text-[11px] text-slate-500">{run.title}</div>
                        </td>
                        <td className="py-3.5 px-4 font-bold">{run.totalEmployees}</td>
                        <td className="py-3.5 px-4 font-bold">
                          {fmt(fs.totalGrossPay)} {t('common.currencyEtb')}
                        </td>
                        <td className="py-3.5 px-4 text-rose-500 font-bold">
                          {fmt((fs.totalIncomeTax || 0) + (fs.totalEmployeePension || 0))}{' '}
                          {t('common.currencyEtb')}
                        </td>
                        <td className="py-3.5 px-4 font-black text-emerald-600 dark:text-emerald-400">
                          {fmt(fs.totalNetPay)} {t('common.currencyEtb')}
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={run.payrollStatus} />
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedRunId(run._id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#00ced1]/10 hover:bg-[#00ced1]/20 text-[#00ced1] font-black cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{t('hrPages.payroll.inspectApprove')}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 2: MY PAYSLIPS
      ====================================================================== */}
      {activeTab === 'payslips' && (
        <div className="rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden">
          {loading ? (
            <div className="p-12 text-center text-xs text-slate-400">{t('hrPages.payroll.loadingPayslips')}</div>
          ) : myPayslips.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-400">{t('hrPages.payroll.noPayslips')}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#152238] border-b border-slate-200/80 dark:border-slate-800 text-slate-500 uppercase font-black text-[11px]">
                  <tr>
                    <th className="py-3.5 px-4">{t('hrPages.payroll.payslipNo')}</th>
                    <th className="py-3.5 px-4">{t('hrPages.payroll.payPeriod')}</th>
                    <th className="py-3.5 px-4">{t('hrPages.payroll.grossEarnings')}</th>
                    <th className="py-3.5 px-4">{t('hrPages.payroll.deductions')}</th>
                    <th className="py-3.5 px-4">{t('hrPages.payroll.netSalary')}</th>
                    <th className="py-3.5 px-4">{t('hrPages.payroll.status')}</th>
                    <th className="py-3.5 px-4 text-right">{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {myPayslips.map((ps) => (
                    <tr key={ps._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                      <td className="py-3.5 px-4 font-black text-[#00ced1]">{ps.payslipNumber}</td>
                      <td className="py-3.5 px-4 font-bold">
                        {ps.payrollRun?.title || t('hrPages.payroll.monthlyLabel')}
                      </td>
                      <td className="py-3.5 px-4 font-bold">
                        {fmt(ps.earnings?.grossEarnings)} {t('common.currencyEtb')}
                      </td>
                      <td className="py-3.5 px-4 text-rose-500 font-bold">
                        -{fmt(ps.deductions?.totalEmployeeDeductions)} {t('common.currencyEtb')}
                      </td>
                      <td className="py-3.5 px-4 font-black text-emerald-600 dark:text-emerald-400">
                        {fmt(ps.netSalary)} {t('common.currencyEtb')}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={ps.paymentStatus} />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedPayslip(ps)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#00ced1]/10 text-[#00ced1] font-bold hover:bg-[#00ced1]/20 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{t('hrPages.payroll.viewBtn')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePrintPayslip(ps._id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>{t('hrPages.payroll.printBtn')}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 3: SALARY STRUCTURES
      ====================================================================== */}
      {activeTab === 'structures' && isPayrollAdmin && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder={t('hrPages.payroll.searchEmployees')}
              value={structSearch}
              onChange={(e) => setStructSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] text-xs"
            />
          </div>

          <div className="rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#152238] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase font-black text-slate-500">
                <tr>
                  <th className="py-3.5 px-4">{t('hrPages.payroll.employeeCol')}</th>
                  <th className="py-3.5 px-4">{t('hrPages.payroll.departmentCol')}</th>
                  <th className="py-3.5 px-4">{t('hrPages.payroll.basicSalary')}</th>
                  <th className="py-3.5 px-4">{t('hrPages.payroll.allowances')}</th>
                  <th className="py-3.5 px-4">{t('hrPages.payroll.pensionOt')}</th>
                  <th className="py-3.5 px-4">{t('hrPages.payroll.paymentCol')}</th>
                  <th className="py-3.5 px-4 text-right">{t('hrPages.payroll.configureCol')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredEmployees.map((emp) => {
                  const st = structureMap[emp._id];
                  const fullName = [emp.name?.first, emp.name?.middle, emp.name?.last]
                    .filter(Boolean)
                    .join(' ');
                  const totalAlw = (st?.earnings || []).reduce((acc, e) => acc + (e.amount || 0), 0);

                  return (
                    <tr key={emp._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                      <td className="py-3.5 px-4">
                        <div className="font-black text-slate-900 dark:text-white">{fullName}</div>
                        <div className="text-[11px] text-slate-400">
                          {emp.employeeNumber} • {emp.jobTitle}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-500">{emp.department}</td>
                      <td className="py-3.5 px-4 font-black text-slate-900 dark:text-white">
                        {fmt(st?.baseSalary ?? emp.basicSalary ?? 0)} {t('common.currencyEtb')}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-emerald-500">
                        +{fmt(totalAlw)} {t('common.currencyEtb')} ({st?.earnings?.length || 0})
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="text-[11px] text-slate-500">
                          {st
                            ? `${
                                st.isPensionEligible
                                  ? t('hrPages.payroll.pensionYes')
                                  : t('hrPages.payroll.pensionNo')
                              } • ${
                                st.isOvertimeEligible
                                  ? t('hrPages.payroll.otYes')
                                  : t('hrPages.payroll.otNo')
                              }`
                            : t('hrPages.payroll.defaultLabel')}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 capitalize text-slate-500">
                        {(st?.paymentMethod || 'bank_transfer').replace('_', ' ')}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setStructureEmployee(emp)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#00ced1]/10 hover:bg-[#00ced1]/20 text-[#00ced1] font-black cursor-pointer"
                        >
                          <Sliders className="w-3.5 h-3.5" />
                          <span>{t('hrPages.payroll.configureCol')}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 4: ADVANCES & LOANS
      ====================================================================== */}
      {activeTab === 'loans' && (
        <div className="rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-x-auto">
          {loansToDisplay.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-400">
              {t('hrPages.payroll.noLoans')}
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#152238] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase font-black text-slate-500">
                <tr>
                  <th className="py-3.5 px-4">{t('hrPages.payroll.employeeCol')}</th>
                  <th className="py-3.5 px-4">{t('hrPages.payroll.typeCol')}</th>
                  <th className="py-3.5 px-4">{t('hrPages.payroll.principalCol')}</th>
                  <th className="py-3.5 px-4">{t('hrPages.payroll.installmentCol')}</th>
                  <th className="py-3.5 px-4">{t('hrPages.payroll.remainingCol')}</th>
                  <th className="py-3.5 px-4">{t('hrPages.payroll.status')}</th>
                  {isApprover && <th className="py-3.5 px-4 text-right">{t('common.actions')}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {loansToDisplay.map((loan) => {
                  const empName = loan.employee
                    ? [loan.employee.name?.first, loan.employee.name?.last].filter(Boolean).join(' ')
                    : t('hrPages.payroll.selfLabel');
                  return (
                    <tr key={loan._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                      <td className="py-3.5 px-4 font-black text-slate-900 dark:text-white">
                        {empName}
                        <div className="text-[11px] text-slate-400 font-normal truncate max-w-xs">
                          {loan.reason}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 capitalize font-bold">
                        {loan.requestType?.replace('_', ' ')}
                      </td>
                      <td className="py-3.5 px-4 font-bold">
                        {fmt(loan.amountRequested)} {t('common.currencyEtb')}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500">
                        {fmt(loan.monthlyDeductionAmount)} / {t('hrPages.payroll.perMonth')} (
                        {loan.totalInstallments}
                        {t('hrPages.payroll.monthsShort')})
                      </td>
                      <td className="py-3.5 px-4 font-black text-rose-500">
                        {fmt(loan.remainingBalance)} {t('common.currencyEtb')}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={loan.repaymentStatus} />
                      </td>
                      {isApprover && (
                        <td className="py-3.5 px-4 text-right space-x-1">
                          {loan.repaymentStatus === 'pending_approval' &&
                            loan.approvals?.hrApproval?.status !== 'approved' &&
                            (canHrApproveLoan ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleLoanApprove(loan._id, 'hrApproval', 'approved')}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-500 text-white font-bold cursor-pointer"
                                >
                                  {t('hrPages.payroll.hrApprove')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleLoanApprove(loan._id, 'hrApproval', 'rejected')}
                                  className="px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-500 font-bold cursor-pointer"
                                >
                                  {t('hrPages.payroll.rejectBtn')}
                                </button>
                              </>
                            ) : (
                              <span className="text-[11px] text-slate-400 font-medium">
                                {t('hrPages.payroll.awaitingHr')}
                              </span>
                            ))}
                          {loan.repaymentStatus === 'pending_approval' &&
                            loan.approvals?.hrApproval?.status === 'approved' &&
                            loan.approvals?.financeApproval?.status !== 'approved' &&
                            (canFinanceApproveLoan ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleLoanApprove(loan._id, 'financeApproval', 'approved')
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-blue-500 text-white font-bold cursor-pointer"
                                >
                                  {t('hrPages.payroll.financeApprove')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleLoanApprove(loan._id, 'financeApproval', 'rejected')
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-500 font-bold cursor-pointer"
                                >
                                  {t('hrPages.payroll.rejectBtn')}
                                </button>
                              </>
                            ) : (
                              <span className="text-[11px] text-slate-400 font-medium">
                                {t('hrPages.payroll.awaitingFinance')}
                              </span>
                            ))}
                          {loan.repaymentStatus === 'approved' &&
                            (canDisburseLoan ? (
                              <button
                                type="button"
                                onClick={() => handleLoanDisburse(loan._id)}
                                className="px-2.5 py-1 rounded-lg bg-[#00ced1] text-slate-950 font-bold cursor-pointer"
                              >
                                {t('hrPages.payroll.disburseBtn')}
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-400 font-medium">
                                {t('hrPages.payroll.awaitingDisbursement')}
                              </span>
                            ))}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 5: TAX & STATUTORY RULES
      ====================================================================== */}
      {activeTab === 'config' && isConfigAdmin && <PayrollConfigPanel />}

      {/* Modals */}
      {selectedPayslip && (
        <PayslipDetailModal
          isOpen={Boolean(selectedPayslip)}
          onClose={() => setSelectedPayslip(null)}
          payslip={selectedPayslip}
        />
      )}

      {isGenerateOpen && (
        <GeneratePayrollModal
          isOpen={isGenerateOpen}
          onClose={() => setIsGenerateOpen(false)}
          onSuccess={() => fetchAllPayrollData()}
        />
      )}

      {selectedRunId && (
        <PayrollRunDetailModal
          isOpen={Boolean(selectedRunId)}
          onClose={() => setSelectedRunId(null)}
          runId={selectedRunId}
          onUpdateSuccess={() => fetchAllPayrollData()}
        />
      )}

      {structureEmployee && (
        <SalaryStructureModal
          isOpen={Boolean(structureEmployee)}
          onClose={() => setStructureEmployee(null)}
          employee={structureEmployee}
          onSuccess={() => fetchAllPayrollData()}
        />
      )}

      {isLoanModalOpen && (
        <LoanRequestModal
          isOpen={isLoanModalOpen}
          onClose={() => setIsLoanModalOpen(false)}
          onSuccess={() => fetchAllPayrollData()}
        />
      )}
    </div>
  );
}
