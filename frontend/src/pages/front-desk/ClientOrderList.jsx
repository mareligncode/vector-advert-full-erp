import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import EvidenceButton from '../../components/common/EvidenceButton';
import TablePagination from '../../components/common/TablePagination';
import useSearchPagination from '../../hooks/useSearchPagination';
import {
  ClipboardList,
  Plus,
  Palette,
  X,
  AlertCircle,
  CheckCircle2,
  Building,
  User,
  Calendar,
  Layers,
  Ruler,
  Truck,
  CreditCard,
  Search,
  Banknote,
  Compass,
  FileText,
  Clock,
  Sparkles,
  ShieldCheck,
  ChevronRight,
  ExternalLink
} from 'lucide-react';
import {
  clientOrderService,
  clientService,
  leadService,
  siteSurveyService,
  ADVERTISING_PRODUCT_CATEGORIES
} from '../../services/frontDeskService';
import { employeeService } from '../../services/hrService';
import { useAuth } from '../../context/AuthContext';
import StatusBadge from '../../components/hr/StatusBadge';
import OrderDesignReviewModal from './OrderDesignReviewModal';
import OrderJobOrderModal from './OrderJobOrderModal';

export default function ClientOrderList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();

  const [orders, setOrders] = useState([]);
  const [clients, setClients] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [leads, setLeads] = useState([]);
  const [siteSurveys, setSiteSurveys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modal & Tab State
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('order'); // 'order' | 'items' | 'fulfillment' | 'commercial'

  // Tab 1: Order & Client Info
  const [clientId, setClientId] = useState('');
  const [sourceLeadId, setSourceLeadId] = useState('');
  const [siteSurveyId, setSiteSurveyId] = useState('');
  const [projectTitle, setProjectTitle] = useState('');
  const [orderType, setOrderType] = useState('3d_channel_letters_acrylic');
  const [salesAccountManager, setSalesAccountManager] = useState('');
  const [priority, setPriority] = useState('normal');
  const [estimatedCompletionDate, setEstimatedCompletionDate] = useState('');

  // Tab 2: Signage Items & Manufacturing Specs (multiple items with cost & price estimation)
  const createEmptyItem = (category = '3d_channel_letters_acrylic') => ({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    productCategory: category,
    itemTitle: '',
    detailedDescription: '',
    quantity: 1,
    widthCm: 150,
    heightCm: 60,
    depthReturnCm: 10,
    unitCost: 8500,
    markupPct: 40,
    unitPrice: 11900,
    faceMaterial: '3mm Cast Acrylic (Translucent)',
    returnSideMaterial: 'Brushed Aluminum Profile 0.8mm',
    backerMaterial: '10mm PVC Forex Sheet',
    ledModuleSpecs: '12V High-Output Samsung LED 6500K IP68',
    powerSupplySpecs: 'Mean Well 12V 300W IP67 Waterproof'
  });

  const [items, setItems] = useState(() => [createEmptyItem()]);

  const handleAddItem = () => {
    setItems((prev) => [...prev, createEmptyItem(orderType)]);
  };

  const handleRemoveItem = (id) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((it) => it.id !== id) : prev));
  };

  const handleUpdateItem = (id, field, value) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const updated = { ...it, [field]: value };
        if (field === 'unitCost' || field === 'markupPct') {
          const cost = Math.max(0, Number(field === 'unitCost' ? value : updated.unitCost) || 0);
          const markup = Math.max(0, Number(field === 'markupPct' ? value : updated.markupPct) || 0);
          if (cost > 0) {
            updated.unitPrice = Math.round(cost * (1 + markup / 100));
          }
        }
        return updated;
      })
    );
  };

  // Tab 3: Fulfillment & Installation
  const [fulfillmentMethod, setFulfillmentMethod] = useState('on_site_installation');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [installationNotes, setInstallationNotes] = useState('');

  // Tab 4: Commercial & Advance Deposit
  const [paymentTermsType, setPaymentTermsType] = useState('cash_advance_deposit');
  const [discountAmount, setDiscountAmount] = useState(0);
  const [vatRatePercentage, setVatRatePercentage] = useState(15);
  const [withholdingTaxApplicable, setWithholdingTaxApplicable] = useState(false);
  const [advanceDepositRequiredPercentage, setAdvanceDepositRequiredPercentage] = useState(50);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Assign Design Modal
  const [assignTarget, setAssignTarget] = useState(null);
  const [reviewDesignOrder, setReviewDesignOrder] = useState(null);
  const [jobOrderTarget, setJobOrderTarget] = useState(null);
  const [briefTitle, setBriefTitle] = useState('');
  const [designerId, setDesignerId] = useState('');
  const [designBrief, setDesignBrief] = useState('');

  const fetchAll = async () => {
    try {
      setLoading(true);
      const [oRes, cRes, eRes, lRes, sRes] = await Promise.allSettled([
        clientOrderService.getClientOrders({ limit: 100 }),
        clientService.getClients({ limit: 150 }),
        employeeService.getEmployees({ limit: 150, status: 'active' }),
        leadService.getLeads({ limit: 100 }),
        siteSurveyService.getSiteSurveys({ limit: 100 })
      ]);

      if (oRes.status === 'fulfilled' && oRes.value?.success) setOrders(oRes.value.data || []);
      if (cRes.status === 'fulfilled' && cRes.value?.success) setClients(cRes.value.data || []);
      if (lRes.status === 'fulfilled' && lRes.value?.success) setLeads(lRes.value.data || []);
      if (sRes.status === 'fulfilled' && sRes.value?.success) setSiteSurveys(sRes.value.data || []);

      if (eRes.status === 'fulfilled' && eRes.value?.success && (eRes.value.data || []).length > 0) {
        const empList = eRes.value.data || [];
        setEmployees(empList);
        const matched = empList.find((em) => em.user === user?._id || em.email === user?.email);
        setSalesAccountManager(matched ? matched._id : empList[0]._id);
        setDesignerId(empList[0]._id);
      } else if (user?._id) {
        const fallbackUser = {
          _id: user._id,
          firstName: user.firstName || user.name || user.email || 'Current User',
          lastName: user.lastName || '',
          email: user.email,
          employeeCode: user.role || 'USER'
        };
        setEmployees([fallbackUser]);
        setSalesAccountManager(user._id);
        setDesignerId(user._id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  // When client is selected, prefill address
  const handleClientChange = (cId) => {
    setClientId(cId);
    const chosen = clients.find((c) => c._id === cId);
    if (chosen && chosen.address) {
      const fullAddr = [
        chosen.address.subcity,
        chosen.address.landmark,
        chosen.address.buildingName ? `${chosen.address.buildingName}` : null
      ]
        .filter(Boolean)
        .join(', ');
      if (!deliveryAddress) setDeliveryAddress(fullAddr);
    }
  };

  // When survey is selected, prefill dimensions and site notes
  const handleSurveyChange = (sId) => {
    setSiteSurveyId(sId);
    const survey = siteSurveys.find((s) => s._id === sId);
    if (survey) {
      if (survey.laserMeasurements?.width || survey.laserMeasurements?.height) {
        setItems((prev) =>
          prev.map((it, idx) =>
            idx === 0
              ? {
                  ...it,
                  widthCm: survey.laserMeasurements?.width ? Math.round(survey.laserMeasurements.width * 100) : it.widthCm,
                  heightCm: survey.laserMeasurements?.height ? Math.round(survey.laserMeasurements.height * 100) : it.heightCm
                }
              : it
          )
        );
      }
      if (survey.locationAddress?.specificSiteName) {
        setDeliveryAddress(survey.locationAddress.specificSiteName);
      }
      if (survey.structuralAssessmentNotes) {
        setInstallationNotes(`Site Survey Assessment: ${survey.structuralAssessmentNotes}`);
      }
    }
  };

  // Dynamic Commercial Mathematics
  const commercialMath = useMemo(() => {
    const itemsTotal = items.reduce((sum, it) => {
      const qty = Math.max(1, Number(it.quantity) || 1);
      const uPrice = Math.max(0, Number(it.unitPrice) || 0);
      return sum + qty * uPrice;
    }, 0);

    const totalCost = items.reduce((sum, it) => {
      const qty = Math.max(1, Number(it.quantity) || 1);
      const uCost = Math.max(0, Number(it.unitCost) || 0);
      return sum + qty * uCost;
    }, 0);

    const discount = Math.min(itemsTotal, Math.max(0, Number(discountAmount) || 0));
    const taxable = Math.max(0, itemsTotal - discount);

    const vatRate = Math.max(0, Number(vatRatePercentage) || 0);
    const vat = Math.round(taxable * (vatRate / 100) * 100) / 100;

    const wht = withholdingTaxApplicable ? Math.round(taxable * 0.02 * 100) / 100 : 0;
    const grandTotal = Math.round((taxable + vat) * 100) / 100;

    const depositPct = Math.max(0, Math.min(100, Number(advanceDepositRequiredPercentage) || 50));
    const depositReq = Math.round(grandTotal * (depositPct / 100) * 100) / 100;

    const areaSqM = Math.round(
      items.reduce((sum, it) => {
        const qty = Math.max(1, Number(it.quantity) || 1);
        const w = Number(it.widthCm) || 0;
        const h = Number(it.heightCm) || 0;
        return sum + (w * h * qty) / 10000;
      }, 0) * 100
    ) / 100;

    const estimatedProfit = Math.round((taxable - totalCost) * 100) / 100;
    const marginPct = taxable > 0 ? Math.round((estimatedProfit / taxable) * 1000) / 10 : 0;

    return {
      itemsTotal,
      totalCost,
      estimatedProfit,
      marginPct,
      discount,
      taxable,
      vat,
      wht,
      grandTotal,
      depositReq,
      areaSqM
    };
  }, [
    items,
    discountAmount,
    vatRatePercentage,
    withholdingTaxApplicable,
    advanceDepositRequiredPercentage
  ]);

  const openCreateModal = () => {
    setActiveTab('order');
    setClientId(clients[0]?._id || '');
    setSourceLeadId('');
    setSiteSurveyId('');
    setProjectTitle('');
    setOrderType('3d_channel_letters_acrylic');
    setPriority('normal');
    setEstimatedCompletionDate(
      new Date(Date.now() + 10 * 86400000).toISOString().split('T')[0]
    );

    setItems([createEmptyItem()]);

    setFulfillmentMethod('on_site_installation');
    setDeliveryAddress('');
    setInstallationNotes('');

    setPaymentTermsType('cash_advance_deposit');
    setDiscountAmount(0);
    setVatRatePercentage(15);
    setWithholdingTaxApplicable(false);
    setAdvanceDepositRequiredPercentage(50);

    setError('');
    setIsCreateOpen(true);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!clientId) {
      setActiveTab('order');
      setError(isAmharic ? 'እባክዎ ደንበኛ ይምረጡ' : 'Please select a client');
      return;
    }
    if (!projectTitle.trim()) {
      setActiveTab('order');
      setError(isAmharic ? 'የፕሮጀክት ርዕስ ማስገባት ግዴታ ነው' : 'Project title is required');
      return;
    }
    if (!estimatedCompletionDate) {
      setActiveTab('order');
      setError(isAmharic ? 'የማስረከቢያ ቀን ያስገቡ' : 'Estimated completion date is required');
      return;
    }
    if (!salesAccountManager) {
      setActiveTab('order');
      setError(isAmharic ? 'የሽያጭ ተጠሪ (Sales Rep) ይምረጡ' : 'Sales Account Manager is required');
      return;
    }

    try {
      setSubmitting(true);
      setError('');

      const requestedItems = items.map((it, idx) => {
        const qty = Math.max(1, Number(it.quantity) || 1);
        const uPrice = Math.max(0, Number(it.unitPrice) || 0);
        const w = Number(it.widthCm) || 10;
        const h = Number(it.heightCm) || 10;
        const itemAreaSqM = Math.round(((w * h * qty) / 10000) * 100) / 100;
        const fallbackTitle = items.length > 1 ? `${projectTitle.trim()} - Item ${idx + 1}` : projectTitle.trim();
        const finalItemTitle = (it.itemTitle || fallbackTitle).trim();

        return {
          productCategory: it.productCategory || orderType,
          itemTitle: finalItemTitle,
          detailedDescription: (it.detailedDescription || '').trim() || undefined,
          quantity: qty,
          dimensions: {
            widthCm: w,
            heightCm: h,
            depthReturnCm: Number(it.depthReturnCm) || 0,
            totalAreaSqM: itemAreaSqM
          },
          initialMaterialSpecifications: {
            faceMaterial: (it.faceMaterial || '').trim() || undefined,
            returnSideMaterial: (it.returnSideMaterial || '').trim() || undefined,
            backerMaterial: (it.backerMaterial || '').trim() || undefined,
            ledModuleSpecs: (it.ledModuleSpecs || '').trim() || undefined,
            powerSupplySpecs: (it.powerSupplySpecs || '').trim() || undefined
          },
          unitPrice: uPrice,
          totalPrice: qty * uPrice
        };
      });

      const payload = {
        clientId,
        sourceLeadId: sourceLeadId || undefined,
        siteSurveyId: siteSurveyId || undefined,
        projectTitle: projectTitle.trim(),
        orderType,
        priority,
        salesAccountManager,
        estimatedCompletionDate,
        fulfillmentMethod,
        deliveryAddress: deliveryAddress.trim() || undefined,
        installationNotes: installationNotes.trim() || undefined,

        requestedItems,

        commercial: {
          subtotal: commercialMath.itemsTotal,
          discountAmount: commercialMath.discount,
          taxableAmount: commercialMath.taxable,
          vatRatePercentage: Number(vatRatePercentage) || 15,
          vatAmount: commercialMath.vat,
          withholdingTaxApplicable: Boolean(withholdingTaxApplicable),
          withholdingTaxAmount: commercialMath.wht,
          grandTotal: commercialMath.grandTotal,
          advanceDepositRequiredPercentage: Number(advanceDepositRequiredPercentage) || 50,
          advanceDepositAmountRequired: commercialMath.depositReq,
          paymentTermsType
        }
      };

      const res = await clientOrderService.createClientOrder(payload);
      if (res.success) {
        setIsCreateOpen(false);
        fetchAll();
      }
    } catch (err) {
      const errMsg =
        err.response?.data?.errors?.join(', ') ||
        err.response?.data?.message ||
        'Failed to create client order';
      setError(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignDesign = async (e) => {
    e.preventDefault();
    try {
      const res = await clientOrderService.assignDesignTask(assignTarget._id, {
        assignedDesigner: designerId,
        briefTitle: (briefTitle || assignTarget.projectTitle || 'Design Brief').trim(),
        designBrief: (designBrief || assignTarget.projectTitle || 'Design Mockup & Proofs').trim(),
        dueDate: assignTarget.estimatedCompletionDate || new Date(Date.now() + 3 * 86400000).toISOString()
      });
      if (res.success) {
        setAssignTarget(null);
        setDesignBrief('');
        setBriefTitle('');
        fetchAll();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to assign design task');
    }
  };

  const filteredOrders = orders.filter((o) => {
    if (statusFilter !== 'all' && o.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        o.projectTitle?.toLowerCase().includes(q) ||
        o.orderNumber?.toLowerCase().includes(q) ||
        o.clientId?.displayName?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const orderPag = useSearchPagination(filteredOrders);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <ClipboardList className="w-6 h-6 text-[#00ced1]" />
            <span>{isAmharic ? 'የደንበኞች የስራ ትዕዛዞች (Client Orders)' : 'Client Orders & Production Intake'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {isAmharic
              ? 'የምርት ስፔስፊኬሽን፣ የመጫኛ አድራሻ፣ የቅድመ ክፍያ (Advance Deposit) እና የዲዛይን ስራዎችን በአንድ ቦታ ይምሩ።'
              : 'Enterprise order intake: sign specifications, dimensions, 15% VAT & Advance deposit contracts.'}
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-xs font-black shadow-lg shadow-[#00ced1]/20 cursor-pointer self-start sm:self-auto transition-transform active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>{isAmharic ? 'አዲስ ትዕዛዝ ፍጠር' : 'New Client Order'}</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder={isAmharic ? 'በፕሮጀክት፣ በኮድ ወይም በደንበኛ ፈልግ...' : 'Search by project title, order # or client...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] text-xs font-medium focus:ring-2 focus:ring-[#00ced1] outline-hidden"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] text-xs font-bold text-slate-700 dark:text-slate-300"
        >
          <option value="all">{isAmharic ? 'ሁሉም ሁኔታዎች (All)' : 'All Order Statuses'}</option>
          <option value="draft">Draft (ረቂቅ)</option>
          <option value="pending_advance">Pending Advance Deposit</option>
          <option value="design_in_progress">Design In Progress</option>
          <option value="design_approved">Design Approved</option>
          <option value="in_production">In Production</option>
          <option value="ready_for_installation">Ready for Installation</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {/* Orders Table */}
      <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-x-auto">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400">{isAmharic ? 'እየተጫነ ነው...' : 'Loading client orders...'}</div>
        ) : filteredOrders.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">
            {isAmharic ? 'ምንም የተገኘ ትዕዛዝ የለም።' : 'No client orders found.'}
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase font-black text-slate-500">
              <tr>
                <th className="py-3.5 px-4">{isAmharic ? 'ትዕዛዝ እና ፕሮጀክት' : 'Order & Project'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ደንበኛ' : 'Client'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'አይነት እና አሰራር' : 'Category & Fulfillment'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'የገንዘብ መጠን' : 'Commercial & Deposit'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ሁኔታ' : 'Status'}</th>
                <th className="py-3.5 px-4 text-right">{isAmharic ? 'ተግባር' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {orderPag.paginatedItems.map((o) => {
                const grandTotal = o.commercial?.grandTotal || 0;
                const depositReq = o.commercial?.advanceDepositAmountRequired || 0;
                const depositPaid = o.commercial?.advanceDepositAmountPaid || 0;

                return (
                  <tr key={o._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span>{o.projectTitle}</span>
                        {o.priority === 'urgent' && (
                          <span className="px-1.5 py-0.2 rounded-sm text-[9px] font-black bg-rose-500/10 text-rose-500 border border-rose-500/20">
                            URGENT
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-[#00ced1] font-bold mt-0.5">
                        {o.orderNumber}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-800 dark:text-slate-200">
                        {o.clientId?.displayName || 'Client'}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {o.salesAccountManager ? (
                          <span>Rep: {o.salesAccountManager.firstName || o.salesAccountManager.name?.first}</span>
                        ) : null}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="capitalize font-bold text-slate-800 dark:text-slate-200">
                        {o.orderType?.replace(/_/g, ' ')}
                      </div>
                      <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                        <Truck className="w-3 h-3 text-slate-400" />
                        <span className="capitalize">{o.fulfillmentMethod?.replace(/_/g, ' ')}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-mono font-bold text-slate-900 dark:text-white">
                        {Number(grandTotal).toLocaleString()} ETB
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        Dep Req: <span className="font-mono text-emerald-500 font-bold">{Number(depositReq).toLocaleString()} ETB</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <StatusBadge status={o.status} />
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <EvidenceButton entityType="ClientOrder" entityId={o._id} entityTitle={`Order — ${o.orderNumber || o._id}`} />
                      {o.designTask?.hasDesignTask ? (
                        <button
                          type="button"
                          onClick={() => setReviewDesignOrder(o)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-black cursor-pointer transition-colors"
                        >
                          <Palette className="w-3.5 h-3.5" />
                          <span>{isAmharic ? 'ዲዛይን' : 'Design'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setAssignTarget(o)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#00ced1]/10 hover:bg-[#00ced1]/20 text-[#00ced1] font-black cursor-pointer transition-colors"
                        >
                          <Palette className="w-3.5 h-3.5" />
                          <span>{isAmharic ? 'ወደ ዲዛይን' : 'Send to Design'}</span>
                        </button>
                      )}
                        <button
                          type="button"
                          onClick={() => setJobOrderTarget(o)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 font-black cursor-pointer transition-colors"
                        >
                          <ClipboardList className="w-3.5 h-3.5" />
                          <span>{isAmharic ? 'የስራ ትዕዛዝ' : 'Job Order'}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {!loading && (
          <div className="px-4 pb-4">
            <TablePagination
              totalItems={orderPag.totalItems}
              page={orderPag.page}
              rowsPerPage={orderPag.rowsPerPage}
              onPageChange={orderPag.setPage}
              onRowsPerPageChange={orderPag.setRowsPerPage}
            />
          </div>
        )}
      </div>

      {/* Comprehensive Multi-Tab Client Order Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-3xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-[#152238]/60">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-[#00ced1]/15 text-[#00ced1] flex items-center justify-center">
                  <ClipboardList className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-black text-sm sm:text-base text-slate-900 dark:text-white">
                    {isAmharic ? 'አዲስ የደንበኛ የስራ ትዕዛዝ መቀበያ' : 'New Production Client Order Intake'}
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    {isAmharic
                      ? 'የምርት ዝርዝር፣ ልኬቶች፣ መጫኛ አድራሻ እና የ15% ቫት/ቅድመ ክፍያ ውል'
                      : 'Capture sign fabrication specs, dimensions, site logistics & financial terms'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Tabs Bar */}
            <div className="px-6 pt-3 pb-2 border-b border-slate-200 dark:border-slate-800 flex gap-2 overflow-x-auto bg-slate-50/30 dark:bg-[#152238]/30">
              <button
                type="button"
                onClick={() => setActiveTab('order')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'order'
                    ? 'bg-[#00ced1] text-slate-950 shadow-md shadow-[#00ced1]/20 font-black'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800/50'
                }`}
              >
                <Building className="w-3.5 h-3.5" />
                <span>1. {isAmharic ? 'ደንበኛ እና ፕሮጀክት' : 'Client & Project'}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('items')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'items'
                    ? 'bg-[#00ced1] text-slate-950 shadow-md shadow-[#00ced1]/20 font-black'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800/50'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>2. {isAmharic ? 'ምርት እና ስፔስፊኬሽን' : 'Sign Items & Materials'}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('fulfillment')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'fulfillment'
                    ? 'bg-[#00ced1] text-slate-950 shadow-md shadow-[#00ced1]/20 font-black'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800/50'
                }`}
              >
                <Truck className="w-3.5 h-3.5" />
                <span>3. {isAmharic ? 'ማስረከቢያ እና መጫኛ' : 'Fulfillment & Site'}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('commercial')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'commercial'
                    ? 'bg-[#00ced1] text-slate-950 shadow-md shadow-[#00ced1]/20 font-black'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800/50'
                }`}
              >
                <Banknote className="w-3.5 h-3.5" />
                <span>4. {isAmharic ? 'ዋጋ እና ቅድመ ክፍያ' : 'Pricing & Deposit'}</span>
              </button>
            </div>

            {/* Form Body */}
            <form
              onSubmit={(e) => {
                if (activeTab !== 'commercial') {
                  e.preventDefault();
                  const tabs = ['order', 'items', 'fulfillment', 'commercial'];
                  const idx = tabs.indexOf(activeTab);
                  if (idx < tabs.length - 1) setActiveTab(tabs[idx + 1]);
                  return;
                }
                handleCreate(e);
              }}
              className="flex-1 overflow-y-auto p-6 space-y-4 text-xs"
            >
              {error && (
                <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span className="font-semibold">{error}</span>
                </div>
              )}

              {/* TAB 1: Order & Client Info */}
              {activeTab === 'order' && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'ደንበኛ (Client) *' : 'Client Profile *'}
                      </label>
                      <select
                        required
                        value={clientId}
                        onChange={(e) => handleClientChange(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-bold outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      >
                        <option value="">{isAmharic ? '-- ደንበኛ ይምረጡ --' : '-- Select Client --'}</option>
                        {clients.map((c) => (
                          <option key={c._id} value={c._id}>
                            {c.displayName} ({c.clientCode})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የፕሮጀክት / ዘመቻ ስም *' : 'Project / Campaign Title *'}
                      </label>
                      <input
                        type="text"
                        required
                        value={projectTitle}
                        onChange={(e) => setProjectTitle(e.target.value)}
                        placeholder="e.g. Dashen Bank Bole Medhanialem Rooftop 3D"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የምርት ዘርፍ (Category) *' : 'Product Category *'}
                      </label>
                      <select
                        value={orderType}
                        onChange={(e) => setOrderType(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-bold outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      >
                        {ADVERTISING_PRODUCT_CATEGORIES.map((p) => (
                          <option key={p.value} value={p.value}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'ቅድሚያ ደረጃ (Priority)' : 'Priority Level'}
                      </label>
                      <select
                        value={priority}
                        onChange={(e) => setPriority(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-bold outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      >
                        <option value="low">Low (ዝቅተኛ)</option>
                        <option value="normal">Normal (መደበኛ)</option>
                        <option value="high">High (ከፍተኛ)</option>
                        <option value="urgent">Urgent (አስቸኳይ 🔥)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የማስረከቢያ ቀን *' : 'Est. Completion Date *'}
                      </label>
                      <input
                        type="date"
                        required
                        value={estimatedCompletionDate}
                        onChange={(e) => setEstimatedCompletionDate(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የሽያጭ ተጠሪ (Sales Account Manager) *' : 'Sales Account Manager *'}
                      </label>
                      <select
                        required
                        value={salesAccountManager}
                        onChange={(e) => setSalesAccountManager(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      >
                        <option value="">{isAmharic ? '-- ሰራተኛ ይምረጡ --' : '-- Select Account Manager --'}</option>
                        {employees.map((emp) => (
                          <option key={emp._id} value={emp._id}>
                            {emp.firstName || emp.name?.first} {emp.lastName || emp.name?.last} ({emp.employeeCode || emp.employeeNumber})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የተያያዘ የቦታ ዳሰሳ (Site Survey Link)' : 'Link Completed Site Survey'}
                      </label>
                      <select
                        value={siteSurveyId}
                        onChange={(e) => handleSurveyChange(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      >
                        <option value="">{isAmharic ? '-- ዳሰሳ አልተመረጠም (None) --' : '-- Link Site Survey --'}</option>
                        {siteSurveys.map((s) => {
                          const siteName =
                            [s.surveyTitle, s.targetEntity?.clientOrLeadName, s.siteAddress?.specificLocation || s.siteAddress?.subcity || s.siteAddress?.city]
                              .filter(Boolean)
                              .join(' - ') || 'Site';
                          return (
                            <option key={s._id} value={s._id}>
                              {s.surveyNumber} - {siteName} ({s.status})
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: Signage Items & Materials */}
              {activeTab === 'items' && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  {/* Multi-item Header & Summary Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-[#152238]/80 border border-slate-200 dark:border-slate-800">
                    <div className="flex flex-wrap items-center gap-3 text-[11px]">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {items.length} {items.length === 1 ? (isAmharic ? 'ምርት' : 'Sign Item') : (isAmharic ? 'ምርቶች' : 'Sign Items')}
                      </span>
                      <span className="text-slate-400">•</span>
                      <span className="font-mono text-[#00ced1] font-bold">
                        {isAmharic ? 'ጠቅላላ ስፋት' : 'Total Area'}: {commercialMath.areaSqM} m²
                      </span>
                      <span className="text-slate-400">•</span>
                      <span className="font-mono text-slate-600 dark:text-slate-300">
                        {isAmharic ? 'ግምታዊ ወጪ' : 'Est. Cost'}: {commercialMath.totalCost.toLocaleString()} ETB
                      </span>
                      <span className="text-slate-400">•</span>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {isAmharic ? 'ጠቅላላ ዋጋ' : 'Est. Price'}: {commercialMath.itemsTotal.toLocaleString()} ETB
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddItem}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#00ced1] hover:bg-[#00b8bb] text-slate-950 font-bold text-xs transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isAmharic ? 'ተጨማሪ ምርት ጨምር' : 'Add Sign Item'}</span>
                    </button>
                  </div>

                  {/* Items List */}
                  <div className="space-y-4">
                    {items.map((item, idx) => {
                      const qty = Math.max(1, Number(item.quantity) || 1);
                      const w = Number(item.widthCm) || 0;
                      const h = Number(item.heightCm) || 0;
                      const itemAreaSqM = Math.round(((w * h * qty) / 10000) * 100) / 100;
                      const lineCost = qty * (Math.max(0, Number(item.unitCost) || 0));
                      const linePrice = qty * (Math.max(0, Number(item.unitPrice) || 0));
                      const lineProfit = linePrice - lineCost;

                      return (
                        <div
                          key={item.id}
                          className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626]/60 space-y-4"
                        >
                          {/* Item Card Header */}
                          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 rounded-lg bg-[#00ced1]/15 text-[#00ced1] font-mono font-bold text-[11px]">
                                #{idx + 1}
                              </span>
                              <span className="font-bold text-slate-900 dark:text-white text-xs truncate max-w-[240px]">
                                {item.itemTitle.trim() || (isAmharic ? `ምርት ${idx + 1}` : `Sign Item ${idx + 1}`)}
                              </span>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300">
                                {linePrice.toLocaleString()} ETB
                              </span>
                              {items.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveItem(item.id)}
                                  className="px-2 py-1 rounded-lg text-[11px] font-bold text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                >
                                  {isAmharic ? 'አስወግድ' : 'Remove'}
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Title & Quantity */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="sm:col-span-2">
                              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                                {isAmharic ? 'የእቃው ርዕስ (Item Title) *' : 'Signage Item Title *'}
                              </label>
                              <input
                                type="text"
                                required
                                value={item.itemTitle}
                                onChange={(e) => handleUpdateItem(item.id, 'itemTitle', e.target.value)}
                                placeholder="e.g. 3D Front & Halo Lit Acrylic Letters"
                                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                              />
                            </div>

                            <div>
                              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                                {isAmharic ? 'ብዛት (Quantity) *' : 'Quantity *'}
                              </label>
                              <input
                                type="number"
                                min="1"
                                required
                                value={item.quantity}
                                onChange={(e) => handleUpdateItem(item.id, 'quantity', e.target.value)}
                                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-bold outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                              />
                            </div>
                          </div>

                          {/* Dimensions Box */}
                          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#152238]/60 border border-slate-200/80 dark:border-slate-800 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 text-xs">
                                <Ruler className="w-4 h-4 text-[#00ced1]" />
                                {isAmharic ? 'የምርት ልኬቶች (Dimensions in cm)' : 'Dimensions in Centimeters (cm)'}
                              </span>
                              <span className="text-[11px] font-mono text-[#00ced1] font-bold">
                                Area: {itemAreaSqM} m²
                              </span>
                            </div>

                            <div className="grid grid-cols-3 gap-3">
                              <div>
                                <label className="block text-[11px] font-medium text-slate-500 mb-1">{isAmharic ? 'ስፋት (Width cm)' : 'Width (cm) *'}</label>
                                <input
                                  type="number"
                                  min="1"
                                  required
                                  value={item.widthCm}
                                  onChange={(e) => handleUpdateItem(item.id, 'widthCm', e.target.value)}
                                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-mono outline-hidden"
                                />
                              </div>

                              <div>
                                <label className="block text-[11px] font-medium text-slate-500 mb-1">{isAmharic ? 'ቁመት (Height cm)' : 'Height (cm) *'}</label>
                                <input
                                  type="number"
                                  min="1"
                                  required
                                  value={item.heightCm}
                                  onChange={(e) => handleUpdateItem(item.id, 'heightCm', e.target.value)}
                                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-mono outline-hidden"
                                />
                              </div>

                              <div>
                                <label className="block text-[11px] font-medium text-slate-500 mb-1">{isAmharic ? 'ጥልቀት (Depth cm)' : 'Return Depth (cm)'}</label>
                                <input
                                  type="number"
                                  min="0"
                                  value={item.depthReturnCm}
                                  onChange={(e) => handleUpdateItem(item.id, 'depthReturnCm', e.target.value)}
                                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-mono outline-hidden"
                                />
                              </div>
                            </div>
                          </div>

                          {/* Cost & Price Estimation Box */}
                          <div className="p-3.5 rounded-xl bg-emerald-500/5 border border-emerald-500/20 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 text-xs">
                                <Banknote className="w-4 h-4 text-emerald-500" />
                                {isAmharic ? 'የወጪ እና የዋጋ ግምት (Cost & Price Estimation)' : 'Cost & Price Estimation (ETB)'}
                              </span>
                              <div className="flex items-center gap-3 text-[11px] font-mono">
                                <span className="text-slate-500">Cost: {lineCost.toLocaleString()}</span>
                                <span className={lineProfit >= 0 ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-rose-500 font-bold'}>
                                  Profit: {lineProfit.toLocaleString()} ETB
                                </span>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <div>
                                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                                  {isAmharic ? 'ግምታዊ የአንዱ ወጪ (Unit Cost)' : 'Est. Unit Cost (ETB)'}
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  value={item.unitCost}
                                  onChange={(e) => handleUpdateItem(item.id, 'unitCost', e.target.value)}
                                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-mono outline-hidden"
                                />
                              </div>

                              <div>
                                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                                  {isAmharic ? 'ትርፍ % (Markup %)' : 'Markup (%)'}
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  value={item.markupPct}
                                  onChange={(e) => handleUpdateItem(item.id, 'markupPct', e.target.value)}
                                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-mono outline-hidden"
                                />
                              </div>

                              <div>
                                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                                  {isAmharic ? 'የአንዱ መሸጫ ዋጋ (Unit Price) *' : 'Unit Selling Price (ETB) *'}
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  required
                                  value={item.unitPrice}
                                  onChange={(e) => handleUpdateItem(item.id, 'unitPrice', e.target.value)}
                                  className="w-full px-3 py-1.5 rounded-xl border border-emerald-500/30 bg-white dark:bg-[#0e1626] font-mono font-bold text-emerald-600 dark:text-emerald-400 outline-hidden focus:ring-2 focus:ring-emerald-500"
                                />
                              </div>
                            </div>
                          </div>

                          {/* Materials & Components */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">{isAmharic ? 'የፊት ቁሳቁስ' : 'Face Material'}</label>
                              <input
                                type="text"
                                value={item.faceMaterial}
                                onChange={(e) => handleUpdateItem(item.id, 'faceMaterial', e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden"
                              />
                            </div>
                            <div>
                              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">{isAmharic ? 'የጎን ቁሳቁስ (Returns)' : 'Side Returns Material'}</label>
                              <input
                                type="text"
                                value={item.returnSideMaterial}
                                onChange={(e) => handleUpdateItem(item.id, 'returnSideMaterial', e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden"
                              />
                            </div>
                            <div>
                              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">{isAmharic ? 'የጀርባ ሰሌዳ (Backer)' : 'Backer Material'}</label>
                              <input
                                type="text"
                                value={item.backerMaterial}
                                onChange={(e) => handleUpdateItem(item.id, 'backerMaterial', e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">{isAmharic ? 'የመብራት ዝርዝር (LED Specs)' : 'LED Module Specifications'}</label>
                              <input
                                type="text"
                                value={item.ledModuleSpecs}
                                onChange={(e) => handleUpdateItem(item.id, 'ledModuleSpecs', e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden"
                              />
                            </div>
                            <div>
                              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">{isAmharic ? 'የሃይል አቅርቦት (Power Supply)' : 'Power Supply / Transformer'}</label>
                              <input
                                type="text"
                                value={item.powerSupplySpecs}
                                onChange={(e) => handleUpdateItem(item.id, 'powerSupplySpecs', e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                              {isAmharic ? 'ዝርዝር የምርት መግለጫ (Detailed Description)' : 'Detailed Manufacturing Instructions'}
                            </label>
                            <textarea
                              rows={2}
                              value={item.detailedDescription}
                              onChange={(e) => handleUpdateItem(item.id, 'detailedDescription', e.target.value)}
                              placeholder="CNC router cut profile, bevelled edges, IP68 sealed module wire loops, drain holes..."
                              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden focus:ring-2 focus:ring-[#00ced1] resize-none"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 3: Fulfillment & Installation */}
              {activeTab === 'fulfillment' && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  <div>
                    <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                      {isAmharic ? 'የማስረከቢያ መንገድ (Fulfillment Method) *' : 'Delivery & Fulfillment Method *'}
                    </label>
                    <select
                      value={fulfillmentMethod}
                      onChange={(e) => setFulfillmentMethod(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-bold outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                    >
                      <option value="on_site_installation">On-Site Installation (በቦታው ገጥሞ ማስረከብ)</option>
                      <option value="company_delivery_only">Company Delivery Only (ማጓጓዝ ብቻ)</option>
                      <option value="counter_pickup">Counter Pickup (ደንበኛው ራሱ የሚወስድ)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                      {isAmharic ? 'የማስረከቢያ / የመጫኛ አድራሻ' : 'Physical Delivery / Installation Site Address'}
                    </label>
                    <input
                      type="text"
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="e.g. Bole Subcity, Cameroon Street, Edna Plaza 3rd floor facade"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                      {isAmharic ? 'የመጫኛ እና የስራ ቦታ ማስታወሻ' : 'Installation Access & Rigging Notes'}
                    </label>
                    <textarea
                      rows={3}
                      value={installationNotes}
                      onChange={(e) => setInstallationNotes(e.target.value)}
                      placeholder="e.g. 6-meter scaffolding required, install after business hours (after 7 PM), 220V power point pre-routed..."
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden focus:ring-2 focus:ring-[#00ced1] resize-none"
                    />
                  </div>
                </div>
              )}

              {/* TAB 4: Commercial & Advance Deposit */}
              {activeTab === 'commercial' && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#152238]/60 border border-slate-200 dark:border-slate-800 space-y-1">
                      <div className="text-[11px] font-bold text-slate-500 uppercase">
                        {isAmharic ? 'የምርቶች ወጪ እና ትርፍ ግምት' : 'Cost & Margin Estimate'} ({items.length} {items.length === 1 ? 'item' : 'items'})
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-600 dark:text-slate-300">Est. Total Cost:</span>
                        <span className="font-mono font-bold">{commercialMath.totalCost.toLocaleString()} ETB</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-600 dark:text-slate-300">Est. Gross Profit:</span>
                        <span className={`font-mono font-bold ${commercialMath.estimatedProfit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                          {commercialMath.estimatedProfit.toLocaleString()} ETB ({commercialMath.marginPct}%)
                        </span>
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የክፍያ ውል (Payment Terms)' : 'Commercial Payment Terms'}
                      </label>
                      <select
                        value={paymentTermsType}
                        onChange={(e) => setPaymentTermsType(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-bold outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      >
                        <option value="cash_advance_deposit">Cash Advance Deposit (የቅድመ ክፍያ ተቀማጭ)</option>
                        <option value="credit_approved_account">Credit Approved Account (የተፈቀደ ብድር)</option>
                        <option value="100_percent_prepayment">100% Full Prepayment (ሙሉ ቅድመ ክፍያ)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'ቅናሽ (Discount ETB)' : 'Discount Amount (ETB)'}
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={discountAmount}
                        onChange={(e) => setDiscountAmount(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-mono outline-hidden"
                      />
                    </div>

                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የቫት ምጣኔ (VAT %)' : 'VAT Percentage (%)'}
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={vatRatePercentage}
                        onChange={(e) => setVatRatePercentage(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-mono font-bold outline-hidden"
                      />
                    </div>

                    {paymentTermsType === 'cash_advance_deposit' && (
                      <div>
                        <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                          {isAmharic ? 'የቅድመ ክፍያ %' : 'Advance Deposit (%)'}
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={advanceDepositRequiredPercentage}
                          onChange={(e) => setAdvanceDepositRequiredPercentage(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-mono font-bold outline-hidden"
                        />
                      </div>
                    )}
                  </div>

                  <div className="pt-1">
                    <label className="inline-flex items-center gap-2 font-bold cursor-pointer text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={withholdingTaxApplicable}
                        onChange={(e) => setWithholdingTaxApplicable(e.target.checked)}
                        className="w-4 h-4 rounded-sm accent-[#00ced1]"
                      />
                      <span>{isAmharic ? '2% ዊዝሆልዲንግ ታክስ ተፈጻሚ ይሆናል (2% Withholding Applicable)' : 'Apply 2% Withholding Tax deduction on invoice'}</span>
                    </label>
                  </div>

                  {/* Live Financial Breakdown Card */}
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>{isAmharic ? 'ጠቅላላ ንዑስ ድምር (Subtotal)' : 'Items Subtotal:'}</span>
                      <span className="font-mono">{commercialMath.itemsTotal.toLocaleString()} ETB</span>
                    </div>

                    {commercialMath.discount > 0 && (
                      <div className="flex justify-between text-rose-500">
                        <span>{isAmharic ? 'ቅናሽ (Discount):' : 'Discount:'}</span>
                        <span className="font-mono">-{commercialMath.discount.toLocaleString()} ETB</span>
                      </div>
                    )}

                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>{isAmharic ? 'ግብር የሚከፈልበት ድምር:' : 'Taxable Subtotal:'}</span>
                      <span className="font-mono">{commercialMath.taxable.toLocaleString()} ETB</span>
                    </div>

                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>VAT ({vatRatePercentage}%):</span>
                      <span className="font-mono">+{commercialMath.vat.toLocaleString()} ETB</span>
                    </div>

                    {withholdingTaxApplicable && (
                      <div className="flex justify-between text-indigo-400">
                        <span>Withholding Tax (2%):</span>
                        <span className="font-mono">-{commercialMath.wht.toLocaleString()} ETB</span>
                      </div>
                    )}

                    <div className="border-t border-slate-200 dark:border-slate-700 pt-2 flex justify-between font-black text-sm text-slate-900 dark:text-white">
                      <span>{isAmharic ? 'አጠቃላይ ድምር (Grand Total):' : 'Grand Total (Inc. VAT):'}</span>
                      <span className="text-[#00ced1] font-mono">{commercialMath.grandTotal.toLocaleString()} ETB</span>
                    </div>

                    {paymentTermsType === 'cash_advance_deposit' && (
                      <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex justify-between font-black text-xs text-emerald-600 dark:text-emerald-400">
                        <span>{isAmharic ? `የሚጠበቅ ቅድመ ክፍያ (${advanceDepositRequiredPercentage}%):` : `Required Advance Deposit (${advanceDepositRequiredPercentage}%):`}</span>
                        <span className="font-mono">{commercialMath.depositReq.toLocaleString()} ETB</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Modal Footer */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 font-bold cursor-pointer"
                >
                  {isAmharic ? 'ሰርዝ' : 'Cancel'}
                </button>

                <div className="flex items-center gap-2">
                  {activeTab !== 'order' && (
                    <button
                      type="button"
                      onClick={() => {
                        const tabs = ['order', 'items', 'fulfillment', 'commercial'];
                        const idx = tabs.indexOf(activeTab);
                        if (idx > 0) setActiveTab(tabs[idx - 1]);
                      }}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {isAmharic ? 'ወደ ኋላ' : 'Back'}
                    </button>
                  )}

                  {activeTab !== 'commercial' ? (
                    <button
                      key="next-btn"
                      type="button"
                      onClick={() => {
                        const tabs = ['order', 'items', 'fulfillment', 'commercial'];
                        const idx = tabs.indexOf(activeTab);
                        if (idx < tabs.length - 1) setActiveTab(tabs[idx + 1]);
                      }}
                      className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-black cursor-pointer hover:opacity-90"
                    >
                      {isAmharic ? 'ቀጣይ' : 'Next'}
                    </button>
                  ) : (
                    <button
                      key="submit-btn"
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 font-black shadow-lg shadow-[#00ced1]/20 cursor-pointer disabled:opacity-50"
                    >
                      {submitting ? (
                        <span>{isAmharic ? 'እየተፈጠረ ነው...' : 'Creating...'}</span>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{isAmharic ? 'ትዕዛዝ ፍጠር' : 'Create Client Order'}</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Design Modal */}
      {assignTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-[#152238]/50">
              <h2 className="font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Palette className="w-4 h-4 text-[#00ced1]" />
                <span>{isAmharic ? 'ወደ ዲዛይን ስቱዲዮ አስተላልፍ' : 'Route Brief to Design Studio'}</span>
              </h2>
              <button type="button" onClick={() => setAssignTarget(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAssignDesign} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold mb-1">{isAmharic ? 'የዲዛይን ርዕስ *' : 'Design Brief Title *'}</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 3D Channel Letters Daylight Render"
                  value={briefTitle}
                  onChange={(e) => setBriefTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">{isAmharic ? 'የተመደበለት ዲዛይነር *' : 'Assigned Graphic / 3D Designer *'}</label>
                <select
                  required
                  value={designerId}
                  onChange={(e) => setDesignerId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden"
                >
                  <option value="">{isAmharic ? '-- ዲዛይነር ይምረጡ --' : '-- Select Designer --'}</option>
                  {employees.map((e) => (
                    <option key={e._id} value={e._id}>
                      {e.firstName || e.name?.first} {e.lastName || e.name?.last} ({e.role || e.department || 'Designer'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1">{isAmharic ? 'የዲዛይን ዝርዝር መመሪያ' : 'Design Requirements & Brief'}</label>
                <textarea
                  rows={3}
                  placeholder="Font style, daylight vs nighttime render mockup, structural backer cut, LED wire exit..."
                  value={designBrief}
                  onChange={(e) => setDesignBrief(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden focus:ring-2 focus:ring-[#00ced1] resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setAssignTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold cursor-pointer"
                >
                  {isAmharic ? 'ሰርዝ' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#00ced1] text-slate-950 font-black cursor-pointer flex items-center gap-1.5 shadow-md shadow-[#00ced1]/20"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isAmharic ? 'ዲዛይን መድብ' : 'Assign Design Task'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {reviewDesignOrder && (
        <OrderDesignReviewModal
          order={reviewDesignOrder}
          onClose={() => setReviewDesignOrder(null)}
          onUpdated={fetchAll}
        />
      )}
      {jobOrderTarget && (
        <OrderJobOrderModal
          order={jobOrderTarget}
          onClose={() => setJobOrderTarget(null)}
          onUpdated={fetchAll}
        />
      )}
    </div>
  );
}
