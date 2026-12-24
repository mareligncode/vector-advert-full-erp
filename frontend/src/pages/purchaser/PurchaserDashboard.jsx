import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ShoppingBag,
  FileCheck2,
  UserCheck,
  Scale,
  Truck,
  Plus,
  RefreshCw,
  Users2,
  ArrowUpRight,
  Clock,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import procurementService from '../../services/procurementService';
import supplierCreditService from '../../services/supplierCreditService';
import grvService from '../../services/grvService';
import { DonutChart, GradientBarChart } from '../../components/common/DashboardCharts';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, FINANCIAL_VIEW_ROLES, MANAGEMENT_ROLES, ROLES } from '../../utils/rbac';

export default function PurchaserDashboard() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();
  const canCreatePR = hasAnyRole(user, [ROLES.STOREKEEPER, ...MANAGEMENT_ROLES]);
  const canViewFinancials = hasAnyRole(user, [...FINANCIAL_VIEW_ROLES, ROLES.PURCHASING, ROLES.FINANCE]);

  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    activePRs: 0,
    openPOs: 0,
    activeComparisons: 0,
    pendingDeliveries: 0,
    totalPayables: 0,
    activeSuppliers: 0
  });

  const [recentPOs, setRecentPOs] = useState([]);
  const [activePRsList, setActivePRsList] = useState([]);
  const [chartData, setChartData] = useState({
    poStatus: [],
    pipeline: [],
    payablesBySupplier: []
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [prRes, poRes, vpcRes, grvRes, creditRes, supRes] = await Promise.allSettled([
        procurementService.getPurchaseRequests({ approvalStatus: 'approved' }),
        procurementService.getPurchaseOrders({ limit: 10 }),
        procurementService.getVendorPriceComparisons(),
        grvService.getGRVs({ status: 'pending_store_acceptance' }),
        supplierCreditService.getCreditTransactions({ limit: 100 }),
        supplierCreditService.getSuppliers()
      ]);

      const prs = prRes.status === 'fulfilled' ? prRes.value.data || [] : [];
      const pos = poRes.status === 'fulfilled' ? poRes.value.data || [] : [];
      const vpcs = vpcRes.status === 'fulfilled' ? vpcRes.value.data || [] : [];
      const grvs = grvRes.status === 'fulfilled' ? grvRes.value.data || [] : [];
      const allCredits = creditRes.status === 'fulfilled' ? creditRes.value.data || [] : [];
      const credits = allCredits.filter((c) => Number(c.balance ?? (c.creditAmount - (c.debitAmount || 0))) > 0);
      const suppliers = supRes.status === 'fulfilled' ? supRes.value.data || [] : [];

      const totalUnpaid = credits.reduce(
        (sum, c) => sum + Number(c.balance ?? c.remainingBalance ?? (c.creditAmount - (c.debitAmount || 0)) ?? 0),
        0
      );

      setStats({
        activePRs: prs.length,
        openPOs: pos.filter((p) => p.status !== 'closed' && p.status !== 'cancelled').length,
        activeComparisons: vpcs.filter((v) => v.approvalStatus === 'pending').length,
        pendingDeliveries: grvs.length,
        totalPayables: totalUnpaid,
        activeSuppliers: suppliers.length
      });

      setRecentPOs(pos.slice(0, 5));
      setActivePRsList(prs.slice(0, 5));

      // Compute chart datasets
      const sentCount = pos.filter((p) => !p.status || p.status === 'sent' || p.status === 'issued' || p.status === 'open').length;
      const partialCount = pos.filter((p) => p.status === 'partially_received').length;
      const receivedCount = pos.filter((p) => p.status === 'fully_received' || p.status === 'closed').length;

      const poStatus = [
        { label: isAmharic ? 'ክፍት / የተላኩ' : 'Open / Sent', value: sentCount, color: '#3b82f6' },
        { label: isAmharic ? 'በከፊል የደረሱ' : 'Partial Delivery', value: partialCount, color: '#eab308' },
        { label: isAmharic ? 'ሙሉ የደረሱ' : 'Fully Received', value: receivedCount, color: '#22c55e' }
      ];

      const pipeline = [
        { label: isAmharic ? 'PR' : 'Approved PRs', value: prs.length, color: '#3b82f6' },
        { label: isAmharic ? 'ውድድር' : 'Comparisons', value: vpcs.length, color: '#eab308' },
        { label: isAmharic ? 'PO' : 'Open POs', value: pos.filter((p) => p.status !== 'closed' && p.status !== 'cancelled').length, color: '#ef4444' },
        { label: isAmharic ? 'GRV' : 'Pending GRVs', value: grvs.length, color: '#22c55e' }
      ];

      const supPayables = {};
      credits.forEach((c) => {
        const name = c.supplierId?.name || 'Supplier';
        const rem = Number(c.balance ?? c.remainingBalance ?? (c.creditAmount - (c.debitAmount || 0)) ?? 0);
        supPayables[name] = (supPayables[name] || 0) + rem;
      });
      const payablesColors = ['#ef4444', '#22c55e', '#3b82f6', '#eab308', '#a855f7'];
      const payablesBySupplier = Object.entries(supPayables)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([label, value], idx) => ({
          label,
          value: Math.round(value),
          color: payablesColors[idx % payablesColors.length]
        }));

      setChartData({ poStatus, pipeline, payablesBySupplier });
    } catch (err) {
      console.error('Error fetching purchaser dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [isAmharic]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Top Banner / Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <ShoppingBag className="w-7 h-7 text-[#00ced1]" />
            <span>{isAmharic ? 'የግዥና ፕሮኪውርመንት ማዕከል' : 'Purchasing & Procurement Operations'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic
              ? 'የግዥ ሂደት፡ የግዥ ጥያቄ ማጽደቅ፣ የዋጋ ማወዳደሪያ፣ የግዥ ትዕዛዝ (PO) ማውጣት እና የዕቃ ርክክብ (GRV)።'
              : 'End-to-end procurement pipeline: PR approval, 3-proforma comparison, PO issuance, and vendor delivery handover.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1626] text-slate-600 dark:text-slate-300 hover:text-[#00ced1] cursor-pointer transition-colors shadow-sm"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#00ced1]' : ''}`} />
          </button>

          {canCreatePR && (
            <Link
              to="/purchaser/requests"
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold text-xs hover:opacity-95 shadow-md shadow-[#00ced1]/20 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>{isAmharic ? 'አዲስ የግዥ ጥያቄ (PR)' : 'New Purchase Request'}</span>
            </Link>
          )}
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Approved PRs Awaiting Procurement */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-sky-500/20 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-sky-500 uppercase tracking-wider">
              {isAmharic ? 'የተፈቀዱ የግዥ ጥያቄዎች' : 'Approved PRs'}
            </span>
            <div className="p-2 rounded-xl bg-sky-500/10 text-sky-500">
              <FileCheck2 className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              {loading ? '...' : stats.activePRs}
            </span>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {isAmharic ? 'ለዋጋ ጥያቄና ምደባ ዝግጁ' : 'Ready for quotation & assignment'}
            </div>
          </div>
        </div>

        {/* Quotation Comparisons in Progress */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-purple-500/20 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-purple-400 uppercase tracking-wider">
              {isAmharic ? 'የዋጋ ማወዳደሪያዎች' : 'Quotation Sheets'}
            </span>
            <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400">
              <Scale className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-2xl sm:text-3xl font-black text-purple-400">
              {loading ? '...' : stats.activeComparisons}
            </span>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {isAmharic ? 'የአመራር አቅራቢ መረጣ የሚጠብቅ' : 'Pending management supplier award'}
            </div>
          </div>
        </div>

        {/* Open Purchase Orders */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-[#00ced1]/20 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#00ced1] uppercase tracking-wider">
              {isAmharic ? 'ክፍት የግዥ ትዕዛዞች' : 'Open POs'}
            </span>
            <div className="p-2 rounded-xl bg-[#00ced1]/10 text-[#00ced1]">
              <ShoppingBag className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-2xl sm:text-3xl font-black text-[#00ced1]">
              {loading ? '...' : stats.openPOs}
            </span>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {isAmharic ? 'ከአቅራቢዎች ጋር ያሉ ንቁ ትዕዛዞች' : 'Active orders with vendors'}
            </div>
          </div>
        </div>

        {/* Total Outstanding Payables */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-amber-500/20 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-500 uppercase tracking-wider">
              {isAmharic ? 'ያልተከፈለ አቅራቢዎች ሂሳብ' : 'Vendor Payables'}
            </span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
              <Users2 className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-xl sm:text-2xl font-black text-amber-500 font-mono">
              ETB {Math.round(stats.totalPayables).toLocaleString()}
            </span>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {isAmharic ? `በ ${stats.activeSuppliers} የተመዘገቡ አቅራቢዎች` : `Across ${stats.activeSuppliers} registered suppliers`}
            </div>
          </div>
        </div>
      </div>

      {/* Procurement Lifecycle Stepper Banner */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-[#00ced1]/10 via-purple-500/10 to-emerald-500/10 border border-[#00ced1]/20">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#00ced1] mb-3">
          {isAmharic ? 'የቬክተር አድቨርት የተዋሃደ የግዥ ሂደት' : 'Vector Advert Unified Procurement Lifecycle'}
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
          <div className="p-2.5 rounded-xl bg-white/70 dark:bg-[#0e1626]/80 border border-slate-200/60 dark:border-slate-800/60">
            <div className="text-[10px] text-slate-400 font-bold">{isAmharic ? 'ደረጃ 01' : 'STEP 01'}</div>
            <div className="font-bold text-slate-800 dark:text-slate-200">{isAmharic ? '1. የግዥ ጥያቄ (PR)' : '1. Purchase Request (PR)'}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">{isAmharic ? 'የጥቅልና መሠረታዊ መለኪያ' : 'Dual-unit & custom item specs'}</div>
          </div>

          <div className="p-2.5 rounded-xl bg-white/70 dark:bg-[#0e1626]/80 border border-slate-200/60 dark:border-slate-800/60">
            <div className="text-[10px] text-slate-400 font-bold">{isAmharic ? 'ደረጃ 02' : 'STEP 02'}</div>
            <div className="font-bold text-slate-800 dark:text-slate-200">{isAmharic ? '2. የገዢ ምደባ' : '2. Buyer Assignment'}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">{isAmharic ? 'ለግዥ ባለሙያ የተመደበ' : 'Assigned to procurement officer'}</div>
          </div>

          <div className="p-2.5 rounded-xl bg-white/70 dark:bg-[#0e1626]/80 border border-slate-200/60 dark:border-slate-800/60">
            <div className="text-[10px] text-slate-400 font-bold">{isAmharic ? 'ደረጃ 03' : 'STEP 03'}</div>
            <div className="font-bold text-slate-800 dark:text-slate-200">{isAmharic ? '3. 3-ፕሮፎርማ ውድድር' : '3. 3-Proforma Comparison'}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">{isAmharic ? 'የዋጋና የክፍያ ሁኔታ ትንተና' : 'Price & payment term analysis'}</div>
          </div>

          <div className="p-2.5 rounded-xl bg-white/70 dark:bg-[#0e1626]/80 border border-slate-200/60 dark:border-slate-800/60">
            <div className="text-[10px] text-slate-400 font-bold">{isAmharic ? 'ደረጃ 04' : 'STEP 04'}</div>
            <div className="font-bold text-slate-800 dark:text-slate-200">{isAmharic ? '4. የግዥ ትዕዛዝ (PO)' : '4. Purchase Order (PO)'}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">{isAmharic ? 'የአቅራቢ ግዥ ውል' : 'Binding supplier purchase order'}</div>
          </div>

          <div className="p-2.5 rounded-xl bg-white/70 dark:bg-[#0e1626]/80 border border-emerald-500/40">
            <div className="text-[10px] text-emerald-400 font-bold">{isAmharic ? 'ደረጃ 05' : 'STEP 05'}</div>
            <div className="font-bold text-emerald-400">{isAmharic ? '5. ርክክብና GRV' : '5. Delivery & Store GRV'}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">{isAmharic ? 'ፍተሻና የክምችት ዋጋ ማዘመን' : 'Physical inspection & MAC update'}</div>
          </div>
        </div>
      </div>

      {/* Visual Analytics Section (Role-Aware) */}
      <div className={`grid grid-cols-1 ${canViewFinancials ? 'lg:grid-cols-3' : 'lg:grid-cols-2'} gap-5`}>
        <DonutChart
          title={isAmharic ? 'የግዥ ትዕዛዝ (PO) ሁኔታ' : 'Purchase Order Fulfillment'}
          subtitle={isAmharic ? 'የትዕዛዞች አፈጻጸም ስርጭት' : 'Distribution of POs by delivery stage'}
          centerLabel={isAmharic ? 'ትዕዛዞች' : 'Orders'}
          data={chartData.poStatus}
        />

        <GradientBarChart
          title={isAmharic ? 'የግዥ ሂደት ደረጃዎች' : 'Procurement Pipeline Funnel'}
          subtitle={isAmharic ? 'ከጥያቄ እስከ ርክክብ ያሉ ንቁ ጉዳዮች' : 'Active volume across procurement stages'}
          orientation="vertical"
          data={chartData.pipeline}
        />

        {canViewFinancials && (
          <GradientBarChart
            title={isAmharic ? 'ያልተከፈለ የአቅራቢዎች ሂሳብ' : 'Top Vendor Payables'}
            subtitle={isAmharic ? 'በአቅራቢዎች የተከፋፈለ ቀሪ ብድር (ETB)' : 'Outstanding credit balance by supplier'}
            orientation="horizontal"
            valueFormatter={(v) => `ETB ${Number(v).toLocaleString()}`}
            data={chartData.payablesBySupplier}
            emptyText={isAmharic ? 'ያልተከፈለ የአቅራቢ ሂሳብ የለም' : 'No outstanding supplier payables'}
          />
        )}
      </div>

      {/* Main Two-Column View */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Recent Purchase Orders */}
        <div className="lg:col-span-2 space-y-6">
          <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-[#00ced1]" />
                  <span>{isAmharic ? 'የቅርብ ጊዜ የግዥ ትዕዛዞች (Purchase Orders)' : 'Active Purchase Orders'}</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isAmharic ? 'ወደ አቅራቢዎች የተላኩና ርክክብ የሚጠብቁ ትዕዛዞች።' : 'Orders dispatched to suppliers awaiting delivery fulfillment.'}
                </p>
              </div>
              <Link
                to="/purchaser/orders"
                className="text-xs font-semibold text-[#00ced1] hover:underline flex items-center gap-1"
              >
                <span>{isAmharic ? 'ሁሉንም እይ' : 'View All'}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {loading ? (
              <div className="py-8 text-center text-xs text-slate-500">
                {isAmharic ? 'የግዥ ትዕዛዞች በመጫን ላይ...' : 'Loading purchase orders...'}
              </div>
            ) : recentPOs.length === 0 ? (
              <div className="py-8 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                {isAmharic
                  ? 'ንቁ የግዥ ትዕዛዝ የለም። አዲስ ለመፍጠር "አዲስ የግዥ ትዕዛዝ" የሚለውን ይጫኑ።'
                  : 'No active purchase orders. Click "New Purchase Order" to generate one.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold">
                      <th className="pb-3 pl-1">{isAmharic ? 'የPO ኮድ' : 'PO Code'}</th>
                      <th className="pb-3">{isAmharic ? 'አቅራቢ' : 'Supplier'}</th>
                      <th className="pb-3">{isAmharic ? 'የክፍያ ሁኔታ' : 'Terms'}</th>
                      <th className="pb-3 text-right">{isAmharic ? 'የትዕዛዝ መጠን' : 'Order Amount'}</th>
                      <th className="pb-3 text-right pr-1">{isAmharic ? 'ሁኔታ' : 'Fulfillment'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {recentPOs.map((po) => (
                      <tr key={po._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                        <td className="py-3.5 pl-1 font-mono font-bold text-[#00ced1]">
                          {po.purchaseOrderCode}
                          <span className="block text-[10px] text-slate-400 font-normal">
                            {new Date(po.createdAt).toLocaleDateString()}
                          </span>
                        </td>

                        <td className="py-3.5 font-medium text-slate-900 dark:text-slate-100">
                          {po.supplierId?.name || 'Supplier'}
                        </td>

                        <td className="py-3.5 text-slate-500 text-[11px]">{po.paymentTerms || 'Credit - 30 days'}</td>

                        <td className="py-3.5 text-right font-mono font-bold text-slate-900 dark:text-white">
                          ETB {Number(po.totalAmount || 0).toLocaleString()}
                        </td>

                        <td className="py-3.5 pr-1 text-right">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                              po.status === 'fully_received'
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : po.status === 'partially_received'
                                ? 'bg-amber-500/15 text-amber-500'
                                : 'bg-sky-500/15 text-sky-400'
                            }`}
                          >
                            {po.status?.replace('_', ' ') || 'sent'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right Col: Quick Actions & Pending Requisitions */}
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
              {isAmharic ? 'የግዥ ፈጣን ስራዎች' : 'Procurement Quick Actions'}
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              {canCreatePR && (
                <Link
                  to="/purchaser/requests"
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#121c2e] hover:bg-[#00ced1]/10 border border-slate-200 dark:border-slate-800 hover:border-[#00ced1]/40 flex flex-col items-center justify-center text-center gap-2 transition-all group"
                >
                  <div className="p-2 rounded-lg bg-[#00ced1]/15 text-[#00ced1] group-hover:scale-110 transition-transform">
                    <FileCheck2 className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    {isAmharic ? 'አዲስ PR' : 'Create PR'}
                  </span>
                </Link>
              )}

              <Link
                to="/purchaser/comparisons"
                className="p-3 rounded-xl bg-slate-50 dark:bg-[#121c2e] hover:bg-purple-500/10 border border-slate-200 dark:border-slate-800 hover:border-purple-500/40 flex flex-col items-center justify-center text-center gap-2 transition-all group"
              >
                <div className="p-2 rounded-lg bg-purple-500/15 text-purple-400 group-hover:scale-110 transition-transform">
                  <Scale className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isAmharic ? 'የዋጋ ማወዳደሪያ' : 'New Comparison'}
                </span>
              </Link>

              <Link
                to="/purchaser/orders"
                className="p-3 rounded-xl bg-slate-50 dark:bg-[#121c2e] hover:bg-sky-500/10 border border-slate-200 dark:border-slate-800 hover:border-sky-500/40 flex flex-col items-center justify-center text-center gap-2 transition-all group"
              >
                <div className="p-2 rounded-lg bg-sky-500/15 text-sky-400 group-hover:scale-110 transition-transform">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isAmharic ? 'አዲስ PO' : 'Issue PO'}
                </span>
              </Link>

              <Link
                to="/purchaser/grv"
                className="p-3 rounded-xl bg-slate-50 dark:bg-[#121c2e] hover:bg-emerald-500/10 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/40 flex flex-col items-center justify-center text-center gap-2 transition-all group"
              >
                <div className="p-2 rounded-lg bg-emerald-500/15 text-emerald-400 group-hover:scale-110 transition-transform">
                  <Truck className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isAmharic ? 'ገቢ እቃ (GRV)' : 'Receive GRV'}
                </span>
              </Link>
            </div>
          </div>

          {/* Pending Approved PRs */}
          <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-sky-400" />
                <span>{isAmharic ? 'ግዥ የሚጠባበቁ PRs' : 'Approved PRs Queue'}</span>
              </h3>
              <Link to="/purchaser/requests" className="text-xs text-[#00ced1] hover:underline">
                View All
              </Link>
            </div>

            {loading ? (
              <div className="py-6 text-center text-xs text-slate-500">Loading queue...</div>
            ) : activePRsList.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">No approved PRs currently waiting.</div>
            ) : (
              <div className="space-y-3">
                {activePRsList.map((pr) => (
                  <div
                    key={pr._id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between"
                  >
                    <div>
                      <span className="font-mono text-[11px] font-bold text-[#00ced1] block">{pr.requestCode}</span>
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 line-clamp-1">
                        {pr.purpose}
                      </span>
                      <span className="text-[10px] text-slate-400 block">{pr.items?.length || 1} items requested</span>
                    </div>

                    <Link
                      to="/purchaser/comparisons"
                      className="px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-400 hover:bg-sky-500/25 font-bold text-[11px] transition-colors"
                    >
                      Procure
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
