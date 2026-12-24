import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Boxes,
  Layers,
  AlertTriangle,
  ClipboardCheck,
  Send,
  PackageCheck,
  Activity,
  ArrowUpRight,
  ArrowDownLeft,
  Warehouse,
  Plus,
  RefreshCw,
  Search,
  ExternalLink
} from 'lucide-react';
import inventoryService from '../../services/inventoryService';
import storeRequestService from '../../services/storeRequestService';
import grvService from '../../services/grvService';
import { DonutChart, GradientBarChart, AreaTrendChart } from '../../components/common/DashboardCharts';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole, FINANCIAL_VIEW_ROLES, MANAGEMENT_ROLES, ROLES } from '../../utils/rbac';

const MOVEMENT_TYPE_LABELS = {
  GRV_RECEIPT: { en: 'GRV Receipt', am: 'ገቢ እቃ (GRV)' },
  SIV_ISSUE: { en: 'SIV Issue', am: 'ወጪ እቃ (SIV)' },
  STAFF_RETURN: { en: 'Staff Return', am: 'የሰራተኛ ተመላሽ' },
  ADJUSTMENT_PLUS: { en: 'Adjustment (+)', am: 'የክምችት ጭማሪ (+)' },
  ADJUSTMENT_MINUS: { en: 'Adjustment (-)', am: 'የክምችት ቅናሽ (-)' },
  TRANSFER_IN: { en: 'Transfer In', am: 'ገቢ ዝውውር' },
  TRANSFER_OUT: { en: 'Transfer Out', am: 'ወጪ ዝውውር' },
  STOCK_COUNT: { en: 'Stock Count', am: 'የእቃ ቆጠራ' },
  WASTE_DISPOSAL: { en: 'Waste / Disposal', am: 'ብክነት / መወገድ' },
  OPENING_BALANCE: { en: 'Opening Balance', am: 'መነሻ ቀሪ ሂሳብ' }
};

export default function StoreDashboard() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();
  const canManageStock = hasAnyRole(user, [ROLES.STOREKEEPER, ...MANAGEMENT_ROLES]);
  const canViewFinancials = hasAnyRole(user, [...FINANCIAL_VIEW_ROLES, ROLES.STOREKEEPER]);

  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalItems: 0,
    totalWarehouses: 0,
    lowStockCount: 0,
    pendingRequests: 0,
    pendingGRVs: 0,
    totalValuation: 0
  });

  const [lowStockItems, setLowStockItems] = useState([]);
  const [pendingGRVsList, setPendingGRVsList] = useState([]);
  const [recentMovements, setRecentMovements] = useState([]);
  const [chartData, setChartData] = useState({
    stockHealth: [],
    categoryBreakdown: [],
    movementTrend: []
  });

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [itemsRes, balancesRes, whRes, reqsRes, grvsRes, movementsRes] = await Promise.allSettled([
        inventoryService.getStockItems({ limit: 100 }),
        inventoryService.getStockBalances({ limit: 100 }),
        inventoryService.getWarehouses(),
        storeRequestService.getStaffRequests({ approvalStatus: 'pending', limit: 10 }),
        grvService.getGRVs({ status: 'pending_store_acceptance', limit: 10 }),
        inventoryService.getStockMovements({ limit: 8 })
      ]);

      const items = itemsRes.status === 'fulfilled' ? itemsRes.value.data || [] : [];
      const balances = balancesRes.status === 'fulfilled' ? balancesRes.value.data || [] : [];
      const warehouses = whRes.status === 'fulfilled' ? whRes.value.data || [] : [];
      const requests = reqsRes.status === 'fulfilled' ? reqsRes.value.data || [] : [];
      const grvs = grvsRes.status === 'fulfilled' ? grvsRes.value.data || [] : [];
      const movements = movementsRes.status === 'fulfilled' ? movementsRes.value.data || [] : [];

      // Calculate low stock items (where available quantity is less than or equal to minReorderLevel)
      const lowStock = items.filter((item) => {
        const itemBal = balances.find((b) => String(b.stockItemId?._id || b.stockItemId) === String(item._id));
        const currentQty = itemBal ? itemBal.availableQuantity : 0;
        return currentQty <= (item.minReorderLevel || 5);
      });

      // Calculate total stock valuation from balances
      const totalVal = balances.reduce((sum, b) => sum + (Number(b.totalValue) || (Number(b.quantityOnHand) * Number(b.movingAverageCostPerBaseUnit || 0))), 0);

      setStats({
        totalItems: itemsRes.status === 'fulfilled' ? itemsRes.value.total || items.length : 0,
        totalWarehouses: warehouses.length,
        lowStockCount: lowStock.length,
        pendingRequests: requests.length,
        pendingGRVs: grvs.length,
        totalValuation: totalVal
      });

      setLowStockItems(lowStock.slice(0, 5));
      setPendingGRVsList(grvs.slice(0, 5));
      setRecentMovements(movements.slice(0, 6));

      // Compute chart datasets
      let healthyCount = 0;
      let depletedCount = 0;
      const categoryTotals = {};

      items.forEach((item) => {
        const itemBal = balances.find((b) => String(b.stockItemId?._id || b.stockItemId) === String(item._id));
        const avail = itemBal ? Number(itemBal.availableQuantity || 0) : Number(item.totalQuantityOnHand || 0);
        const reorder = Number(item.minReorderLevel || item.reorderLevelQuantity || 5);
        if (avail <= 0) depletedCount += 1;
        else if (avail > reorder) healthyCount += 1;

        const cat = item.category || 'General';
        categoryTotals[cat] = (categoryTotals[cat] || 0) + 1;
      });

      const lowOnlyCount = Math.max(lowStock.length - depletedCount, 0);
      const stockHealth = [
        { label: isAmharic ? 'በቂ ክምችት' : 'Healthy Stock', value: healthyCount, color: '#22c55e' },
        { label: isAmharic ? 'ዝቅተኛ ክምችት' : 'Low Stock', value: lowOnlyCount, color: '#eab308' },
        { label: isAmharic ? 'ያለቀ ክምችት' : 'Out of Stock', value: depletedCount, color: '#ef4444' }
      ];

      const catColors = ['#ef4444', '#22c55e', '#3b82f6', '#eab308', '#a855f7', '#f97316'];
      const categoryBreakdown = Object.entries(categoryTotals)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([label, value], idx) => ({
          label,
          value,
          color: catColors[idx % catColors.length]
        }));

      const movementTrend = movements
        .slice(0, 8)
        .reverse()
        .map((m, idx) => ({
          label: m.movementCode ? m.movementCode.slice(-4) : `#${idx + 1}`,
          value: Math.abs(Number(m.quantityIn || m.quantityOut || m.quantityDelta || 1))
        }));

      setChartData({ stockHealth, categoryBreakdown, movementTrend });
    } catch (err) {
      console.error('Error fetching store dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [isAmharic]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Top Banner / Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Warehouse className="w-7 h-7 text-[#00ced1]" />
            <span>{isAmharic ? 'የዕቃ መጋዘንና ኢንቬንተሪ ማዕከል' : 'Store & Inventory Management'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAmharic
              ? 'የጥሬ ዕቃዎች ክምችት፣ የሰራተኞች መጠየቂያዎች፣ የወጪና ገቢ እቃዎች ቁጥጥር'
              : 'Real-time raw material balances, warehouse allocations, staff requisitions, and incoming GRVs'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchDashboardData}
            disabled={loading}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e1626] text-slate-600 dark:text-slate-300 hover:text-[#00ced1] hover:border-[#00ced1]/50 cursor-pointer transition-colors shadow-sm"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#00ced1]' : ''}`} />
          </button>

          {canManageStock && (
            <Link
              to="/store/items"
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#00ced1] to-[#009b9e] text-slate-950 font-bold text-xs hover:opacity-95 shadow-md shadow-[#00ced1]/20 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>{isAmharic ? 'አዲስ እቃ መዝግብ' : 'New Stock Item'}</span>
            </Link>
          )}
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Total Stock Items */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              {isAmharic ? 'የተመዘገቡ እቃዎች' : 'Stock Items'}
            </span>
            <div className="p-2 rounded-xl bg-[#00ced1]/10 text-[#00ced1]">
              <Boxes className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              {loading ? '...' : stats.totalItems}
            </span>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {isAmharic ? `በ ${stats.totalWarehouses} መጋዘኖች ውስጥ` : `Across ${stats.totalWarehouses} warehouses`}
            </div>
          </div>
        </div>

        {/* Low Stock Warnings */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-amber-500/20 shadow-sm flex flex-col justify-between relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-500 uppercase tracking-wider">
              {isAmharic ? 'ዝቅተኛ ክምችት ማስጠንቀቂያ' : 'Low Stock Alerts'}
            </span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-2xl sm:text-3xl font-black text-amber-500">
              {loading ? '...' : stats.lowStockCount}
            </span>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {isAmharic ? 'ዳግም ግዥ የሚያስፈልጋቸው' : 'Requires purchase re-order'}
            </div>
          </div>
        </div>

        {/* Pending Staff Requisitions */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-sky-500/20 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-sky-500 uppercase tracking-wider">
              {isAmharic ? 'ያልፀደቁ መጠየቂያዎች' : 'Pending Requisitions'}
            </span>
            <div className="p-2 rounded-xl bg-sky-500/10 text-sky-500">
              <ClipboardCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-2xl sm:text-3xl font-black text-sky-500">
              {loading ? '...' : stats.pendingRequests}
            </span>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {isAmharic ? 'የመጋዘን ኃላፊ ማጽደቂያ የሚጠብቁ' : 'Awaiting storekeeper approval'}
            </div>
          </div>
        </div>

        {/* Pending GRVs from Purchaser */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-emerald-500/20 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-500 uppercase tracking-wider">
              {isAmharic ? 'ገቢ እቃ ፍተሻ (GRV)' : 'Incoming GRVs'}
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-500">
              <PackageCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-2xl sm:text-3xl font-black text-emerald-500">
              {loading ? '...' : stats.pendingGRVs}
            </span>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {isAmharic ? 'በገዢ የገቡ ፍተሻ የሚጠብቁ' : 'Delivered by purchaser, awaiting acceptance'}
            </div>
          </div>
        </div>
      </div>

      {/* Visual Analytics Section (Role-Aware) */}
      <div className={`grid grid-cols-1 ${canViewFinancials ? 'lg:grid-cols-3' : 'lg:grid-cols-2'} gap-5`}>
        <DonutChart
          title={isAmharic ? 'የክምችት ጤና ሁኔታ' : 'Inventory Health Distribution'}
          subtitle={
            canViewFinancials
              ? `${isAmharic ? 'ጠቅላላ ግምት:' : 'Total Valuation:'} ETB ${Math.round(stats.totalValuation).toLocaleString()}`
              : isAmharic
              ? 'በክምችት ደረጃ የተከፋፈሉ ዕቃዎች'
              : 'Stock items by availability threshold'
          }
          centerLabel={isAmharic ? 'ጠቅላላ ዕቃዎች' : 'Items'}
          data={chartData.stockHealth}
        />

        <GradientBarChart
          title={isAmharic ? 'ዕቃዎች በምድብ' : 'Catalog by Category'}
          subtitle={isAmharic ? 'በየምድቡ ያሉ የዕቃ አይነቶች ብዛት' : 'Active stock items grouped by category'}
          orientation="horizontal"
          data={chartData.categoryBreakdown}
        />

        {canViewFinancials && (
          <AreaTrendChart
            title={isAmharic ? 'የቅርብ ጊዜ የእንቅስቃሴ መጠን' : 'Recent Stock Movement Volume'}
            subtitle={isAmharic ? 'የመጨረሻዎቹ የመጋዘን እንቅስቃሴዎች' : 'Latest pack movement quantities'}
            data={chartData.movementTrend}
            accentColor="#00ced1"
          />
        )}
      </div>

      {/* Two Column Layout: Quick Actions & Live Pending GRV inspection */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Urgent Pending GRVs awaiting Storekeeper Acceptance */}
        <div className="lg:col-span-2 space-y-6">
          <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <PackageCheck className="w-5 h-5 text-emerald-400" />
                  <span>{isAmharic ? 'ገቢ ዕቃዎች ፍተሻና ማረጋገጫ (Pending GRVs)' : 'Incoming Deliveries Awaiting Store Acceptance'}</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isAmharic
                    ? 'በግዥ ክፍል የተመዘገቡና የመጋዘን ፍተሻ የሚጠብቁ ገቢ ዕቃዎች'
                    : 'Goods received vouchers generated by purchasing officers awaiting warehouse inspection.'}
                </p>
              </div>
              <Link
                to="/store/grv-receipts"
                className="text-xs font-semibold text-[#00ced1] hover:underline flex items-center gap-1"
              >
                <span>{isAmharic ? 'ሁሉንም እይ' : 'View All'}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {loading ? (
              <div className="py-8 text-center text-xs text-slate-500">
                {isAmharic ? 'ገቢ ዕቃዎች በመጫን ላይ...' : 'Loading incoming shipments...'}
              </div>
            ) : pendingGRVsList.length === 0 ? (
              <div className="py-8 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                {isAmharic ? 'በአሁኑ ጊዜ ፍተሻ የሚጠብቅ ገቢ እቃ የለም።' : 'No pending incoming shipments at this moment.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400">
                      <th className="pb-2.5 font-semibold">{isAmharic ? 'የGRV ኮድ' : 'GRV Code'}</th>
                      <th className="pb-2.5 font-semibold">{isAmharic ? 'አቅራቢ' : 'Supplier'}</th>
                      <th className="pb-2.5 font-semibold">{isAmharic ? 'ዕቃዎች' : 'Items'}</th>
                      <th className="pb-2.5 font-semibold">{isAmharic ? 'ገዢ' : 'Purchaser'}</th>
                      <th className="pb-2.5 font-semibold text-right">{isAmharic ? 'ተግባር' : 'Action'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {pendingGRVsList.map((grv) => (
                      <tr key={grv._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                        <td className="py-3 font-mono font-bold text-[#00ced1]">{grv.grvCode}</td>
                        <td className="py-3 font-medium text-slate-900 dark:text-slate-200">
                          {grv.supplierId?.name || (isAmharic ? 'ያልታወቀ አቅራቢ' : 'Unknown Supplier')}
                        </td>
                        <td className="py-3 text-slate-600 dark:text-slate-400">
                          {grv.items?.length || 0} {isAmharic ? 'አይነቶች' : 'items'} ({grv.totalReceivedQuantity || 0} {isAmharic ? 'ብዛት' : 'units'})
                        </td>
                        <td className="py-3 text-slate-500">{grv.purchaserId?.email || (isAmharic ? 'ገዢ' : 'Purchaser')}</td>
                        <td className="py-3 text-right">
                          <Link
                            to="/store/grv-receipts"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 font-bold text-[11px] transition-colors"
                          >
                            <span>{isAmharic ? 'ፈትሽና ተቀበል' : 'Inspect & Accept'}</span>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Low Stock Alerts Table */}
          <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-400" />
                  <span>{isAmharic ? 'የክምችት መጠን ያነሰባቸው ጥሬ እቃዎች' : 'Critical Stock Depletion Alert'}</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isAmharic
                    ? 'ከዝቅተኛው የክምችት ገደብ በታች የሆኑና አስቸኳይ ግዥ የሚያስፈልጋቸው ዕቃዎች'
                    : 'Items below safety re-order threshold requiring immediate purchase requisition.'}
                </p>
              </div>
              <Link
                to="/store/items"
                className="text-xs font-semibold text-[#00ced1] hover:underline flex items-center gap-1"
              >
                <span>{isAmharic ? 'ሁሉንም እቃዎች እይ' : 'Catalog'}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {loading ? (
              <div className="py-8 text-center text-xs text-slate-500">
                {isAmharic ? 'የክምችት መጠን በመፈተሽ ላይ...' : 'Checking stock levels...'}
              </div>
            ) : lowStockItems.length === 0 ? (
              <div className="py-8 text-center rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-dashed border-slate-200 dark:border-slate-800 text-xs text-emerald-500">
                {isAmharic
                  ? '✓ ሁሉም የመጋዘን ዕቃዎች ከዝቅተኛው የክምችት ገደብ በላይ ናቸው።'
                  : '✓ All inventory items are adequately stocked above safety thresholds.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400">
                      <th className="pb-2.5 font-semibold">{isAmharic ? 'የዕቃ ኮድና ስም' : 'Item Code & Name'}</th>
                      <th className="pb-2.5 font-semibold">{isAmharic ? 'ምድብ' : 'Category'}</th>
                      <th className="pb-2.5 font-semibold">{isAmharic ? 'የማስጠንቀቂያ ገደብ' : 'Reorder Threshold'}</th>
                      <th className="pb-2.5 font-semibold">{isAmharic ? 'መለኪያ' : 'Unit Type'}</th>
                      <th className="pb-2.5 font-semibold text-right">{isAmharic ? 'የግዥ ጥያቄ' : 'Procure Action'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {lowStockItems.map((item) => (
                      <tr key={item._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                        <td className="py-3 font-medium text-slate-900 dark:text-white">
                          <span className="font-mono text-[11px] text-[#00ced1] block">{item.code}</span>
                          <span>{item.name}</span>
                        </td>
                        <td className="py-3 text-slate-500">{item.category || (isAmharic ? 'ጥሬ ዕቃ' : 'Raw Material')}</td>
                        <td className="py-3 font-bold text-amber-500">
                          {isAmharic ? 'ዝቅተኛ:' : 'Min:'} {item.minReorderLevel || 5} {item.unit}
                        </td>
                        <td className="py-3 text-slate-400 capitalize">{item.unit}</td>
                        <td className="py-3 text-right">
                          <Link
                            to="/store/purchase-requests"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-400 hover:bg-sky-500/25 font-bold text-[11px] transition-colors"
                          >
                            <span>{isAmharic ? 'ግዥ ጠይቅ' : 'Request PR'}</span>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Quick Navigation & Recent Movement Ledger */}
        <div className="space-y-6">
          {/* Quick Action Matrix */}
          <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
              {isAmharic ? 'ፈጣን ትዕዛዞች' : 'Storekeeper Quick Actions'}
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <Link
                to="/store/siv"
                className="p-3 rounded-xl bg-slate-50 dark:bg-[#121c2e] hover:bg-[#00ced1]/10 border border-slate-200 dark:border-slate-800 hover:border-[#00ced1]/40 flex flex-col items-center justify-center text-center gap-2 transition-all group"
              >
                <div className="p-2 rounded-lg bg-[#00ced1]/15 text-[#00ced1] group-hover:scale-110 transition-transform">
                  <Send className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isAmharic ? 'እቃ ወጪ አድርግ (SIV)' : 'Issue SIV'}
                </span>
              </Link>

              <Link
                to="/store/grv-receipts"
                className="p-3 rounded-xl bg-slate-50 dark:bg-[#121c2e] hover:bg-emerald-500/10 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/40 flex flex-col items-center justify-center text-center gap-2 transition-all group"
              >
                <div className="p-2 rounded-lg bg-emerald-500/15 text-emerald-400 group-hover:scale-110 transition-transform">
                  <PackageCheck className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isAmharic ? 'ገቢ እቃ ፍተሻ (GRV)' : 'Accept GRV'}
                </span>
              </Link>

              <Link
                to="/store/requests"
                className="p-3 rounded-xl bg-slate-50 dark:bg-[#121c2e] hover:bg-sky-500/10 border border-slate-200 dark:border-slate-800 hover:border-sky-500/40 flex flex-col items-center justify-center text-center gap-2 transition-all group"
              >
                <div className="p-2 rounded-lg bg-sky-500/15 text-sky-400 group-hover:scale-110 transition-transform">
                  <ClipboardCheck className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isAmharic ? 'የሰራተኛ መጠየቂያ' : 'Requisitions'}
                </span>
              </Link>

              <Link
                to="/store/operations"
                className="p-3 rounded-xl bg-slate-50 dark:bg-[#121c2e] hover:bg-purple-500/10 border border-slate-200 dark:border-slate-800 hover:border-purple-500/40 flex flex-col items-center justify-center text-center gap-2 transition-all group"
              >
                <div className="p-2 rounded-lg bg-purple-500/15 text-purple-400 group-hover:scale-110 transition-transform">
                  <Activity className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isAmharic ? 'የእቃ ቆጠራና ማስተካከያ' : 'Stock Audit'}
                </span>
              </Link>
            </div>
          </div>

          {/* Recent Movement Activity */}
          <div className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/80 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#00ced1]" />
                <span>{isAmharic ? 'የቅርብ ጊዜ እንቅስቃሴ' : 'Recent Movement Feed'}</span>
              </h3>
              <Link to="/store/movements" className="text-xs text-[#00ced1] hover:underline">
                {isAmharic ? 'መዝገቡን እይ' : 'View Ledger'}
              </Link>
            </div>

            {loading ? (
              <div className="py-6 text-center text-xs text-slate-500">
                {isAmharic ? 'እንቅስቃሴዎች በመጫን ላይ...' : 'Loading movements...'}
              </div>
            ) : recentMovements.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                {isAmharic ? 'እስካሁን የተመዘገበ የዕቃ እንቅስቃሴ የለም።' : 'No stock movements recorded yet.'}
              </div>
            ) : (
              <div className="space-y-3">
                {recentMovements.map((m) => {
                  const isPositive = Number(m.quantityIn || 0) > 0 || Number(m.quantityDelta || 0) > 0;
                  const deltaPack =
                    Number(m.quantityIn || 0) > 0
                      ? `+${m.quantityIn}`
                      : Number(m.quantityOut || 0) > 0
                      ? `-${m.quantityOut}`
                      : m.quantityDelta > 0
                      ? `+${m.quantityDelta}`
                      : m.quantityDelta ?? 0;
                  const typeKey = String(m.movementType || '').toUpperCase();
                  const typeInfo = MOVEMENT_TYPE_LABELS[typeKey];
                  const typeLabel = typeInfo
                    ? isAmharic
                      ? typeInfo.am
                      : typeInfo.en
                    : typeKey.replace(/_/g, ' ') || (isAmharic ? 'እንቅስቃሴ' : 'TX');

                  return (
                    <div
                      key={m._id}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c2e] border border-slate-200/60 dark:border-slate-800/60"
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`p-1.5 rounded-lg ${
                            isPositive ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
                          }`}
                        >
                          {isPositive ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                            {typeLabel}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {m.referenceCode || m.movementCode || (isAmharic ? 'ማጣቀሻ የለም' : 'No Ref')}
                          </div>
                        </div>
                      </div>

                      <div className="text-right">
                        <div
                          className={`text-xs font-mono font-bold ${
                            isPositive ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {deltaPack}
                        </div>
                        <div className="text-[10px] text-slate-400">{new Date(m.createdAt).toLocaleDateString()}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
