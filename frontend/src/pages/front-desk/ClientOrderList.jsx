import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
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

  // Tab 2: Signage Items & Manufacturing Specs
  const [itemTitle, setItemTitle] = useState('');
  const [detailedDescription, setDetailedDescription] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [widthCm, setWidthCm] = useState(150);
  const [heightCm, setHeightCm] = useState(60);
  const [depthReturnCm, setDepthReturnCm] = useState(10);
  const [unitPrice, setUnitPrice] = useState(12000);
  const [faceMaterial, setFaceMaterial] = useState('3mm Cast Acrylic (Translucent)');
  const [returnSideMaterial, setReturnSideMaterial] = useState('Brushed Aluminum Profile 0.8mm');
  const [backerMaterial, setBackerMaterial] = useState('10mm PVC Forex Sheet');
  const [ledModuleSpecs, setLedModuleSpecs] = useState('12V High-Output Samsung LED 6500K IP68');
  const [powerSupplySpecs, setPowerSupplySpecs] = useState('Mean Well 12V 300W IP67 Waterproof');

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
      if (survey.laserMeasurements?.width) setWidthCm(Math.round(survey.laserMeasurements.width * 100));
      if (survey.laserMeasurements?.height) setHeightCm(Math.round(survey.laserMeasurements.height * 100));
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
    const qty = Math.max(1, Number(quantity) || 1);
    const uPrice = Math.max(0, Number(unitPrice) || 0);
    const itemsTotal = qty * uPrice;

    const discount = Math.min(itemsTotal, Math.max(0, Number(discountAmount) || 0));
    const taxable = Math.max(0, itemsTotal - discount);

    const vatRate = Math.max(0, Number(vatRatePercentage) || 0);
    const vat = Math.round(taxable * (vatRate / 100) * 100) / 100;

    const wht = withholdingTaxApplicable ? Math.round(taxable * 0.02 * 100) / 100 : 0;
    const grandTotal = Math.round((taxable + vat) * 100) / 100;

    const depositPct = Math.max(0, Math.min(100, Number(advanceDepositRequiredPercentage) || 50));
    const depositReq = Math.round(grandTotal * (depositPct / 100) * 100) / 100;

    const w = Number(widthCm) || 0;
    const h = Number(heightCm) || 0;
    const areaSqM = Math.round(((w * h * qty) / 10000) * 100) / 100;

    return {
      itemsTotal,
      discount,
      taxable,
      vat,
      wht,
      grandTotal,
      depositReq,
      areaSqM
    };
  }, [
    quantity,
    unitPrice,
    discountAmount,
    vatRatePercentage,
    withholdingTaxApplicable,
    advanceDepositRequiredPercentage,
    widthCm,
    heightCm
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

    setItemTitle('');
    setDetailedDescription('');
    setQuantity(1);
    setWidthCm(150);
    setHeightCm(60);
    setDepthReturnCm(10);
    setUnitPrice(12000);
    setFaceMaterial('3mm Cast Acrylic (Translucent)');
    setReturnSideMaterial('Brushed Aluminum Profile 0.8mm');
    setBackerMaterial('10mm PVC Forex Sheet');
    setLedModuleSpecs('12V High-Output Samsung LED 6500K IP68');
    setPowerSupplySpecs('Mean Well 12V 300W IP67 Waterproof');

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

      const qty = Number(quantity) || 1;
      const uPrice = Number(unitPrice) || 0;
      const finalItemTitle = (itemTitle || projectTitle).trim();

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

        requestedItems: [
          {
            productCategory: orderType,
            itemTitle: finalItemTitle,
            detailedDescription: detailedDescription.trim() || undefined,
            quantity: qty,
            dimensions: {
              widthCm: Number(widthCm) || 10,
              heightCm: Number(heightCm) || 10,
              depthReturnCm: Number(depthReturnCm) || 0,
              totalAreaSqM: commercialMath.areaSqM
            },
            initialMaterialSpecifications: {
              faceMaterial: faceMaterial.trim() || undefined,
              returnSideMaterial: returnSideMaterial.trim() || undefined,
              backerMaterial: backerMaterial.trim() || undefined,
              ledModuleSpecs: ledModuleSpecs.trim() || undefined,
              powerSupplySpecs: powerSupplySpecs.trim() || undefined
            },
            unitPrice: uPrice,
            totalPrice: qty * uPrice
          }
        ],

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
              {filteredOrders.map((o) => {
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
                      <button
                        type="button"
                        onClick={() => setAssignTarget(o)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#00ced1]/10 hover:bg-[#00ced1]/20 text-[#00ced1] font-black cursor-pointer transition-colors"
                      >
                        <Palette className="w-3.5 h-3.5" />
                        <span>{isAmharic ? 'ወደ ዲዛይን' : 'Send to Design'}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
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
                  const tabs = ['order', 'specs', 'install', 'commercial'];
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
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የእቃው ርዕስ (Item Title) *' : 'Signage Item Title *'}
                      </label>
                      <input
                        type="text"
                        required
                        value={itemTitle}
                        onChange={(e) => setItemTitle(e.target.value)}
                        placeholder="e.g. 3D Front & Halo Lit Acrylic Letters"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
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
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-bold outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
                    </div>
                  </div>

                  {/* Dimensions Box */}
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#152238]/60 border border-slate-200/80 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 text-xs">
                        <Ruler className="w-4 h-4 text-[#00ced1]" />
                        {isAmharic ? 'የምርት ልኬቶች (Dimensions in Centimeters)' : 'Dimensions in Centimeters (cm)'}
                      </span>
                      <span className="text-[11px] font-mono text-[#00ced1] font-bold">
                        Area: {commercialMath.areaSqM} m²
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">{isAmharic ? 'ስፋት (Width cm)' : 'Width (cm) *'}</label>
                        <input
                          type="number"
                          min="1"
                          required
                          value={widthCm}
                          onChange={(e) => setWidthCm(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-mono outline-hidden"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">{isAmharic ? 'ቁመት (Height cm)' : 'Height (cm) *'}</label>
                        <input
                          type="number"
                          min="1"
                          required
                          value={heightCm}
                          onChange={(e) => setHeightCm(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-mono outline-hidden"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">{isAmharic ? 'ጥልቀት (Depth cm)' : 'Return Depth (cm)'}</label>
                        <input
                          type="number"
                          min="0"
                          value={depthReturnCm}
                          onChange={(e) => setDepthReturnCm(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-mono outline-hidden"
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
                        value={faceMaterial}
                        onChange={(e) => setFaceMaterial(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">{isAmharic ? 'የጎን ቁሳቁስ (Returns)' : 'Side Returns Material'}</label>
                      <input
                        type="text"
                        value={returnSideMaterial}
                        onChange={(e) => setReturnSideMaterial(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">{isAmharic ? 'የጀርባ ሰሌዳ (Backer)' : 'Backer Material'}</label>
                      <input
                        type="text"
                        value={backerMaterial}
                        onChange={(e) => setBackerMaterial(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">{isAmharic ? 'የመብራት ዝርዝር (LED Specs)' : 'LED Module Specifications'}</label>
                      <input
                        type="text"
                        value={ledModuleSpecs}
                        onChange={(e) => setLedModuleSpecs(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">{isAmharic ? 'የሃይል አቅርቦት (Power Supply)' : 'Power Supply / Transformer'}</label>
                      <input
                        type="text"
                        value={powerSupplySpecs}
                        onChange={(e) => setPowerSupplySpecs(e.target.value)}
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
                      value={detailedDescription}
                      onChange={(e) => setDetailedDescription(e.target.value)}
                      placeholder="CNC router cut profile, bevelled edges, IP68 sealed module wire loops, drain holes..."
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden focus:ring-2 focus:ring-[#00ced1] resize-none"
                    />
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
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የአንዱ ዋጋ (Unit Price ETB) *' : 'Unit Price (ETB) *'}
                      </label>
                      <input
                        type="number"
                        min="0"
                        required
                        value={unitPrice}
                        onChange={(e) => setUnitPrice(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-mono font-bold outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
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

                    <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex justify-between font-black text-xs text-emerald-600 dark:text-emerald-400">
                      <span>{isAmharic ? `የሚጠበቅ ቅድመ ክፍያ (${advanceDepositRequiredPercentage}%):` : `Required Advance Deposit (${advanceDepositRequiredPercentage}%):`}</span>
                      <span className="font-mono">{commercialMath.depositReq.toLocaleString()} ETB</span>
                    </div>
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
    </div>
  );
}
