import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import EvidenceButton from '../../components/common/EvidenceButton';
import TablePagination from '../../components/common/TablePagination';
import useSearchPagination from '../../hooks/useSearchPagination';
import {
  UserPlus,
  Plus,
  Search,
  Phone,
  MapPin,
  ArrowRightCircle,
  Edit,
  Trash2,
  X,
  AlertCircle,
  CheckCircle2,
  Building,
  User,
  Compass,
  Layers,
  Banknote,
  Send,
  MessageSquare,
  Sparkles,
  Flame,
  Sun,
  Snowflake,
  Ruler
} from 'lucide-react';
import {
  leadService,
  ADVERTISING_PRODUCT_CATEGORIES,
  LEAD_SOURCES,
  LEAD_STATUSES,
  ADDIS_SUBCITIES,
  ILLUMINATION_TYPES,
  QUALIFICATION_RATINGS
} from '../../services/frontDeskService';
import { employeeService } from '../../services/hrService';
import StatusBadge from '../../components/hr/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { ROLES, hasAnyRole } from '../../utils/rbac';

export default function LeadList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();

  const canDelete = hasAnyRole(user, [ROLES.CEO, ROLES.COO, ROLES.CAO]);

  const [leads, setLeads] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [ratingFilter, setRatingFilter] = useState('all');

  // Modal & Tab state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [convertModalLead, setConvertModalLead] = useState(null);
  const [converting, setConverting] = useState(false);
  const [editingLead, setEditingLead] = useState(null);
  const [activeTab, setActiveTab] = useState('info'); // 'info' | 'contact' | 'location' | 'interests'

  // Tab 1: Lead & Company Info
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [source, setSource] = useState('walk_in');
  const [status, setStatus] = useState('new');
  const [qualificationRating, setQualificationRating] = useState('warm');
  const [assignedTo, setAssignedTo] = useState('');

  // Tab 2: Point of Contact & Communication
  const [contactName, setContactName] = useState('');
  const [contactJobTitle, setContactJobTitle] = useState('');
  const [isDecisionMaker, setIsDecisionMaker] = useState(false);
  const [primaryPhone, setPrimaryPhone] = useState('');
  const [alternativePhone, setAlternativePhone] = useState('');
  const [hasTelegram, setHasTelegram] = useState(false);
  const [hasWhatsApp, setHasWhatsApp] = useState(false);
  const [email, setEmail] = useState('');

  // Tab 3: Address & Site Survey
  const [city, setCity] = useState('Addis Ababa');
  const [subcity, setSubcity] = useState('Bole');
  const [woreda, setWoreda] = useState('');
  const [specificLocation, setSpecificLocation] = useState('');
  const [siteSurveyRequired, setSiteSurveyRequired] = useState(false);

  // Tab 4: Manufacturing Interests & Budget
  const [productCategory, setProductCategory] = useState('3d_channel_letters_acrylic');
  const [illuminationType, setIlluminationType] = useState('front_lit');
  const [dimWidth, setDimWidth] = useState('');
  const [dimHeight, setDimHeight] = useState('');
  const [dimDepth, setDimDepth] = useState('');
  const [dimUnit, setDimUnit] = useState('meter');
  const [specsSummary, setSpecsSummary] = useState('');
  const [estimatedBudget, setEstimatedBudget] = useState('');
  const [isFlexibleBudget, setIsFlexibleBudget] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      const [leadsRes, empRes] = await Promise.allSettled([
        leadService.getLeads({ limit: 150 }),
        employeeService.getEmployees({ limit: 150 })
      ]);

      if (leadsRes.status === 'fulfilled' && leadsRes.value?.success) {
        setLeads(leadsRes.value.data || []);
      }
      if (empRes.status === 'fulfilled' && empRes.value?.success) {
        setEmployees(empRes.value.data || []);
      }
    } catch (err) {
      console.error('Failed to load leads data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInitialData();
  }, []);

  const openCreate = () => {
    setEditingLead(null);
    setActiveTab('info');
    setName('');
    setCompanyName('');
    setSource('walk_in');
    setStatus('new');
    setQualificationRating('warm');
    setAssignedTo('');

    setContactName('');
    setContactJobTitle('');
    setIsDecisionMaker(false);
    setPrimaryPhone('');
    setAlternativePhone('');
    setHasTelegram(false);
    setHasWhatsApp(false);
    setEmail('');

    setCity('Addis Ababa');
    setSubcity('Bole');
    setWoreda('');
    setSpecificLocation('');
    setSiteSurveyRequired(false);

    setProductCategory('3d_channel_letters_acrylic');
    setIlluminationType('front_lit');
    setDimWidth('');
    setDimHeight('');
    setDimDepth('');
    setDimUnit('meter');
    setSpecsSummary('');
    setEstimatedBudget('');
    setIsFlexibleBudget(true);

    setError('');
    setIsModalOpen(true);
  };

  const openEdit = (lead) => {
    setEditingLead(lead);
    setActiveTab('info');
    setName(lead.name || '');
    setCompanyName(lead.companyName || '');
    setSource(lead.source || 'walk_in');
    setStatus(lead.status || 'new');
    setQualificationRating(lead.qualificationRating || 'warm');
    setAssignedTo(lead.assignedTo?._id || lead.assignedTo || '');

    setContactName(lead.pointOfContact?.name || '');
    setContactJobTitle(lead.pointOfContact?.jobTitle || '');
    setIsDecisionMaker(Boolean(lead.pointOfContact?.isDecisionMaker));
    setPrimaryPhone(lead.phone?.primary || '');
    setAlternativePhone(lead.phone?.alternative || '');
    setHasTelegram(Boolean(lead.phone?.hasTelegram));
    setHasWhatsApp(Boolean(lead.phone?.hasWhatsApp));
    setEmail(lead.email || '');

    setCity(lead.address?.city || 'Addis Ababa');
    setSubcity(lead.address?.subcity || 'Bole');
    setWoreda(lead.address?.woreda || '');
    setSpecificLocation(lead.address?.specificLocation || '');
    setSiteSurveyRequired(Boolean(lead.siteSurveyRequired));

    const firstInterest = lead.manufacturingInterests?.[0] || {};
    setProductCategory(firstInterest.productCategory || '3d_channel_letters_acrylic');
    setIlluminationType(firstInterest.illuminationType || 'front_lit');
    setDimWidth(firstInterest.estimatedDimensions?.width ?? '');
    setDimHeight(firstInterest.estimatedDimensions?.height ?? '');
    setDimDepth(firstInterest.estimatedDimensions?.depth ?? '');
    setDimUnit(firstInterest.estimatedDimensions?.unit || 'meter');
    setSpecsSummary(firstInterest.specificationsSummary || '');

    const estAmount = typeof lead.estimatedValue === 'object'
      ? lead.estimatedValue?.amount
      : lead.estimatedValue;
    setEstimatedBudget(estAmount ?? '');
    setIsFlexibleBudget(
      typeof lead.estimatedValue === 'object' && lead.estimatedValue?.isFlexibleBudget !== undefined
        ? lead.estimatedValue.isFlexibleBudget
        : true
    );

    setError('');
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setActiveTab('info');
      setError(isAmharic ? 'የደንበኛ ወይም የፕሮጀክት ስም ማስገባት ግዴታ ነው' : 'Lead / Project name is required');
      return;
    }
    const finalContactName = contactName.trim() || name.trim();
    if (!finalContactName) {
      setActiveTab('contact');
      setError(isAmharic ? 'የተጠሪ ስም ማስገባት ግዴታ ነው' : 'Point of contact name is required');
      return;
    }
    if (!primaryPhone.trim()) {
      setActiveTab('contact');
      setError(isAmharic ? 'ዋና የስልክ ቁጥር ማስገባት ግዴታ ነው' : 'Primary phone number is required');
      return;
    }

    try {
      setSubmitting(true);
      setError('');

      const payload = {
        name: name.trim(),
        companyName: companyName.trim() || undefined,
        source,
        status,
        qualificationRating,
        assignedTo: assignedTo || undefined,
        pointOfContact: {
          name: finalContactName,
          jobTitle: contactJobTitle.trim() || undefined,
          isDecisionMaker: Boolean(isDecisionMaker)
        },
        phone: {
          primary: primaryPhone.trim(),
          alternative: alternativePhone.trim() || undefined,
          hasTelegram: Boolean(hasTelegram),
          hasWhatsApp: Boolean(hasWhatsApp)
        },
        email: email.trim() || undefined,
        address: {
          city: city.trim() || 'Addis Ababa',
          subcity: subcity.trim() || 'Bole',
          woreda: woreda.trim() || undefined,
          specificLocation: specificLocation.trim() || undefined
        },
        siteSurveyRequired: Boolean(siteSurveyRequired),
        estimatedValue: {
          amount: estimatedBudget ? Number(estimatedBudget) : 0,
          currency: 'ETB',
          isFlexibleBudget: Boolean(isFlexibleBudget)
        },
        manufacturingInterests: [
          {
            productCategory,
            illuminationType: illuminationType || undefined,
            estimatedDimensions: {
              width: dimWidth !== '' ? Number(dimWidth) : undefined,
              height: dimHeight !== '' ? Number(dimHeight) : undefined,
              depth: dimDepth !== '' ? Number(dimDepth) : undefined,
              unit: dimUnit || 'meter'
            },
            specificationsSummary: specsSummary.trim() || undefined
          }
        ]
      };

      const res = editingLead
        ? await leadService.updateLead(editingLead._id, payload)
        : await leadService.createLead(payload);

      if (res.success) {
        setIsModalOpen(false);
        fetchInitialData();
      }
    } catch (err) {
      const errMsg =
        err.response?.data?.errors?.join(', ') ||
        err.response?.data?.message ||
        'Failed to save lead';
      setError(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConvertToClient = (lead) => {
    setConvertModalLead(lead);
  };

  const confirmConvertToClient = async () => {
    if (!convertModalLead) return;
    setConverting(true);
    try {
      const res = await leadService.convertToClient(convertModalLead._id, {
        displayName: convertModalLead.companyName || convertModalLead.name,
        legalName: convertModalLead.companyName || convertModalLead.name
      });
      if (res.success) {
        setConvertModalLead(null);
        fetchInitialData();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to convert lead');
    } finally {
      setConverting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm(isAmharic ? 'ይህን Lead መሰረዝ ይፈልጋሉ?' : 'Delete this lead?')) return;
    try {
      await leadService.deleteLead(id);
      fetchInitialData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete lead');
    }
  };

  const filtered = leads.filter((l) => {
    if (statusFilter !== 'all' && l.status !== statusFilter) return false;
    if (ratingFilter !== 'all' && l.qualificationRating !== ratingFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        l.name?.toLowerCase().includes(q) ||
        l.companyName?.toLowerCase().includes(q) ||
        l.leadNumber?.toLowerCase().includes(q) ||
        l.phone?.primary?.toLowerCase().includes(q) ||
        l.pointOfContact?.name?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const pag = useSearchPagination(filtered);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <UserPlus className="w-6 h-6 text-[#00ced1]" />
            <span>{isAmharic ? 'የደንበኞች ጥያቄዎች እና መቀበያ (Leads)' : 'Leads & Client Inquiries'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {isAmharic
              ? 'በአካል (Walk-In)፣ በስልክ፣ በቴሌግራም ወይም በድረ-ገጽ የሚመጡ አዳዲስ ደንበኞችን ሙሉ መረጃ በአንድ ቦታ ይመዝግቡ።'
              : 'Capture complete enterprise customer inquiries, sign specifications, dimensions, and qualification ratings.'}
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-xs font-black shadow-lg shadow-[#00ced1]/20 cursor-pointer self-start sm:self-auto transition-transform active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>{isAmharic ? 'አዲስ Lead መዝግብ' : 'Register New Lead'}</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder={isAmharic ? 'በስም፣ በድርጅት፣ በኮድ ወይም በስልክ ፈልግ...' : 'Search by name, company, code, contact or phone...'}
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
          <option value="all">{isAmharic ? 'ሁሉም ሁኔታዎች' : 'All Statuses'}</option>
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, ' ').toUpperCase()}
            </option>
          ))}
        </select>

        <select
          value={ratingFilter}
          onChange={(e) => setRatingFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] text-xs font-bold text-slate-700 dark:text-slate-300"
        >
          <option value="all">{isAmharic ? 'ሁሉም ደረጃዎች' : 'All Qualification Ratings'}</option>
          <option value="hot">{isAmharic ? 'ከፍተኛ ፍላጎት' : 'Hot'}</option>
          <option value="warm">{isAmharic ? 'መካከለኛ' : 'Warm'}</option>
          <option value="cold">{isAmharic ? 'ዝቅተኛ' : 'Cold'}</option>
        </select>
      </div>

      {/* Leads Table */}
      <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-x-auto">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400">{isAmharic ? 'እየተጫነ ነው...' : 'Loading leads...'}</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">
            {isAmharic ? 'ምንም የተገኘ Lead የለም።' : 'No leads found matching your criteria.'}
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase font-black text-slate-500">
              <tr>
                <th className="py-3.5 px-4">{isAmharic ? 'ደንበኛ / ድርጅት' : 'Lead / Company'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ተጠሪ እና ስልክ' : 'Contact Person & Phone'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ፍላጎት እና ዝርዝር' : 'Signage Interest & Specs'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ግምት እና ደረጃ' : 'Value & Rating'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'የተመደበለት' : 'Assigned To'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ሁኔታ' : 'Status'}</th>
                <th className="py-3.5 px-4 text-right">{isAmharic ? 'ተግባራት' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {pag.paginatedItems.map((lead) => {
                const estAmount = typeof lead.estimatedValue === 'object'
                  ? lead.estimatedValue?.amount
                  : lead.estimatedValue;
                const firstInt = lead.manufacturingInterests?.[0];
                const dims = firstInt?.estimatedDimensions;
                const dimStr = dims && (dims.width || dims.height)
                  ? `${dims.width || 0}×${dims.height || 0}${dims.depth ? `×${dims.depth}` : ''} ${dims.unit || 'm'}`
                  : null;

                return (
                  <tr key={lead._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span>{lead.name}</span>
                        {lead.siteSurveyRequired && (
                          <span className="px-1.5 py-0.5 rounded-sm text-[9px] font-black bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20" title="Site Survey Required">
                            SURVEY REQ
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                        <span className="font-mono text-[#00ced1] font-bold">{lead.leadNumber}</span>
                        {lead.companyName && <span>• {lead.companyName}</span>}
                      </div>
                      {lead.address?.subcity && (
                        <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-2.5 h-2.5" />
                          <span>{lead.address.subcity}{lead.address.specificLocation ? `, ${lead.address.specificLocation}` : ''}</span>
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                        <User className="w-3 h-3 text-slate-400" />
                        <span>{lead.pointOfContact?.name || lead.name}</span>
                        {lead.pointOfContact?.isDecisionMaker && (
                          <span className="text-[9px] px-1 py-0.2 rounded-sm bg-emerald-500/10 text-emerald-500 font-black">
                            DM
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                        <div className="flex items-center gap-1 font-mono">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{lead.phone?.primary}</span>
                        </div>
                        {lead.phone?.hasTelegram && (
                          <span className="text-[9px] font-bold text-sky-500 bg-sky-500/10 px-1 rounded-sm">TG</span>
                        )}
                        {lead.phone?.hasWhatsApp && (
                          <span className="text-[9px] font-bold text-emerald-500 bg-emerald-500/10 px-1 rounded-sm">WA</span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-bold capitalize text-slate-800 dark:text-slate-200">
                        {firstInt?.productCategory?.replace(/_/g, ' ') || 'General Signage'}
                      </div>
                      {firstInt?.illuminationType && (
                        <div className="text-[10px] text-slate-400 capitalize">
                          {firstInt.illuminationType.replace(/_/g, ' ')}
                        </div>
                      )}
                      {dimStr && (
                        <div className="text-[10px] text-[#00ced1] font-mono mt-0.5">
                          {dimStr}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-black text-slate-900 dark:text-white">
                        {estAmount > 0 ? (
                          <span className="text-emerald-500 font-mono">
                            {Number(estAmount).toLocaleString()} ETB
                          </span>
                        ) : (
                          <span className="text-slate-400 italic">Unestimated</span>
                        )}
                      </div>
                      <div className="mt-1">
                        {lead.qualificationRating === 'hot' && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-black text-rose-500 bg-rose-500/10 px-1.5 py-0.5 rounded-md">
                            <Flame className="w-3 h-3" /> HOT
                          </span>
                        )}
                        {lead.qualificationRating === 'warm' && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-black text-amber-500 bg-amber-500/10 px-1.5 py-0.5 rounded-md">
                            <Sun className="w-3 h-3" /> WARM
                          </span>
                        )}
                        {lead.qualificationRating === 'cold' && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-black text-sky-500 bg-sky-500/10 px-1.5 py-0.5 rounded-md">
                            <Snowflake className="w-3 h-3" /> COLD
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      {lead.assignedTo ? (
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {lead.assignedTo.firstName} {lead.assignedTo.lastName}
                          <div className="text-[10px] text-slate-400 capitalize">{lead.assignedTo.role?.replace(/_/g, ' ')}</div>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic text-[11px]">Unassigned</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <StatusBadge status={lead.status} />
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <EvidenceButton entityType="Lead" entityId={lead._id} entityTitle={`Lead — ${lead.companyName || lead.contactName || lead._id}`} />
                        {lead.status !== 'won_converted' && (
                          <button
                            type="button"
                            onClick={() => handleConvertToClient(lead)}
                            title={isAmharic ? 'ወደ ቋሚ ደንበኛ ቀይር' : 'Convert to official Client'}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 font-bold cursor-pointer transition-colors"
                          >
                            <ArrowRightCircle className="w-3.5 h-3.5" />
                            <span className="hidden lg:inline">{isAmharic ? 'ቀይር' : 'Convert'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(lead)}
                          title="Edit Lead"
                          className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDelete(lead._id)}
                            title="Delete Lead"
                            className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg cursor-pointer hover:bg-rose-500/10 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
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
              totalItems={pag.totalItems}
              page={pag.page}
              rowsPerPage={pag.rowsPerPage}
              onPageChange={pag.setPage}
              onRowsPerPageChange={pag.setRowsPerPage}
            />
          </div>
        )}
      </div>

      {/* Comprehensive Enterprise Lead Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-3xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-[#152238]/60">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-[#00ced1]/15 flex items-center justify-center text-[#00ced1]">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-black text-sm sm:text-base text-slate-900 dark:text-white">
                    {editingLead
                      ? isAmharic
                        ? `Lead አሻሽል (${editingLead.leadNumber})`
                        : `Edit Lead (${editingLead.leadNumber})`
                      : isAmharic
                      ? 'አዲስ Lead መመዝገቢያ'
                      : 'Register Enterprise Lead Inquiry'}
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    {isAmharic ? 'የደንበኛ፣ የምርት፣ የአድራሻ እና የግምት ሙሉ መረጃ' : 'Complete lead profile, point of contact, sign specs & location'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Tabs Bar */}
            <div className="px-6 pt-3 pb-2 border-b border-slate-200 dark:border-slate-800 flex gap-2 overflow-x-auto bg-slate-50/30 dark:bg-[#152238]/30">
              <button
                type="button"
                onClick={() => setActiveTab('info')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'info'
                    ? 'bg-[#00ced1] text-slate-950 shadow-md shadow-[#00ced1]/20 font-black'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800/50'
                }`}
              >
                <Building className="w-3.5 h-3.5" />
                <span>1. {isAmharic ? 'ድርጅት እና ሁኔታ' : 'Company & Status'}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('contact')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'contact'
                    ? 'bg-[#00ced1] text-slate-950 shadow-md shadow-[#00ced1]/20 font-black'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800/50'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>2. {isAmharic ? 'ተጠሪ እና ስልክ' : 'Contact & Channels'}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('location')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'location'
                    ? 'bg-[#00ced1] text-slate-950 shadow-md shadow-[#00ced1]/20 font-black'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800/50'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>3. {isAmharic ? 'አድራሻ እና ዳሰሳ' : 'Location & Survey'}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('interests')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'interests'
                    ? 'bg-[#00ced1] text-slate-950 shadow-md shadow-[#00ced1]/20 font-black'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800/50'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>4. {isAmharic ? 'ፍላጎት እና በጀት' : 'Signage Specs & Budget'}</span>
              </button>
            </div>

            {/* Modal Body Form */}
            <form
              onSubmit={(e) => {
                if (activeTab !== 'interests') {
                  e.preventDefault();
                  const tabs = ['info', 'contact', 'location', 'interests'];
                  const idx = tabs.indexOf(activeTab);
                  if (idx < tabs.length - 1) setActiveTab(tabs[idx + 1]);
                  return;
                }
                handleSave(e);
              }}
              className="flex-1 overflow-y-auto p-6 space-y-4 text-xs"
            >
              {error && (
                <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span className="font-semibold">{error}</span>
                </div>
              )}

              {/* TAB 1: Lead & Company Info */}
              {activeTab === 'info' && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የደንበኛ / ፕሮጀክት ስም *' : 'Lead / Project Name *'}
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Bole Medhanialem Rooftop Signage"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የድርጅት ስም' : 'Company / Brand Name'}
                      </label>
                      <input
                        type="text"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="e.g. Awash International Bank S.C."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የጥያቄው ምንጭ *' : 'Lead Source *'}
                      </label>
                      <select
                        value={source}
                        onChange={(e) => setSource(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-bold outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      >
                        {LEAD_SOURCES.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የአሁን ሁኔታ *' : 'Current Status *'}
                      </label>
                      <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-bold outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      >
                        {LEAD_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s.replace(/_/g, ' ').toUpperCase()}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የደንበኛ ፍላጎት ደረጃ' : 'Qualification Rating'}
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {QUALIFICATION_RATINGS.map((r) => (
                          <button
                            key={r.value}
                            type="button"
                            onClick={() => setQualificationRating(r.value)}
                            className={`py-2 px-2 rounded-xl text-[11px] font-black border transition-all cursor-pointer text-center ${
                              qualificationRating === r.value
                                ? 'border-[#00ced1] bg-[#00ced1]/15 text-[#00ced1] shadow-xs'
                                : 'border-slate-200 dark:border-slate-800 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            {r.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የተመደበለት ሰራተኛ' : 'Assigned Sales / Account Rep'}
                      </label>
                      <select
                        value={assignedTo}
                        onChange={(e) => setAssignedTo(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      >
                        <option value="">{isAmharic ? '-- አልተመደበም --' : '-- Select Employee --'}</option>
                        {employees.map((emp) => (
                          <option key={emp._id} value={emp._id}>
                            {emp.firstName} {emp.lastName} ({emp.employeeCode} - {emp.role?.toUpperCase()})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: Point of Contact & Communication */}
              {activeTab === 'contact' && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የተጠሪ ስም *' : 'Contact Person Full Name *'}
                      </label>
                      <input
                        type="text"
                        required
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder="e.g. Abebe Balcha"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የስራ ሃላፊነት' : 'Job Title / Position'}
                      </label>
                      <input
                        type="text"
                        value={contactJobTitle}
                        onChange={(e) => setContactJobTitle(e.target.value)}
                        placeholder="e.g. Marketing Director"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
                    </div>
                  </div>

                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#152238]/60 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                    <div>
                      <span className="font-black text-slate-900 dark:text-white block">
                        {isAmharic ? 'ዋና ውሳኔ ሰጪ ነው?' : 'Primary Decision Maker?'}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {isAmharic ? 'ይህ ግለሰብ በግዢው እና በዲዛይኑ ላይ በቀጥታ ይወስናል' : 'Authorizes quotation approvals, design sign-offs, and procurement'}
                      </span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isDecisionMaker}
                        onChange={(e) => setIsDecisionMaker(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-300 peer-focus:outline-hidden rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#00ced1]"></div>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'ዋና ስልክ ቁጥር *' : 'Primary Phone Number *'}
                      </label>
                      <input
                        type="tel"
                        required
                        value={primaryPhone}
                        onChange={(e) => setPrimaryPhone(e.target.value)}
                        placeholder="+251 91 123 4567"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-mono font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'ተጨማሪ ስልክ ቁጥር' : 'Alternative / Landline Phone'}
                      </label>
                      <input
                        type="tel"
                        value={alternativePhone}
                        onChange={(e) => setAlternativePhone(e.target.value)}
                        placeholder="+251 11 5..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-mono font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'ኢሜይል አድራሻ' : 'Official Email Address'}
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="contact@company.com"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'ፈጣን መልእክት መገናኛዎች' : 'Instant Messaging Channels'}
                      </label>
                      <div className="flex items-center gap-4 pt-2">
                        <label className="inline-flex items-center gap-2 font-bold cursor-pointer text-slate-700 dark:text-slate-300">
                          <input
                            type="checkbox"
                            checked={hasTelegram}
                            onChange={(e) => setHasTelegram(e.target.checked)}
                            className="w-4 h-4 rounded-sm accent-[#00ced1]"
                          />
                          <span>Telegram (ቴሌግራም)</span>
                        </label>
                        <label className="inline-flex items-center gap-2 font-bold cursor-pointer text-slate-700 dark:text-slate-300">
                          <input
                            type="checkbox"
                            checked={hasWhatsApp}
                            onChange={(e) => setHasWhatsApp(e.target.checked)}
                            className="w-4 h-4 rounded-sm accent-[#00ced1]"
                          />
                          <span>WhatsApp (ዋትስአፕ)</span>
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: Address & Site Survey */}
              {activeTab === 'location' && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'ከተማ' : 'City'}
                      </label>
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'ክፍለ ከተማ' : 'Subcity'}
                      </label>
                      <select
                        value={subcity}
                        onChange={(e) => setSubcity(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-bold outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      >
                        {ADDIS_SUBCITIES.map((sc) => (
                          <option key={sc} value={sc}>
                            {sc}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'ወረዳ' : 'Woreda'}
                      </label>
                      <input
                        type="text"
                        value={woreda}
                        onChange={(e) => setWoreda(e.target.value)}
                        placeholder="e.g. Woreda 03"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                      {isAmharic ? 'ዝርዝር ቦታ / ምልክት' : 'Specific Location / Landmark'}
                    </label>
                    <input
                      type="text"
                      value={specificLocation}
                      onChange={(e) => setSpecificLocation(e.target.value)}
                      placeholder="e.g. Next to Edna Mall, Robel Plaza, 4th floor facade"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                    />
                  </div>

                  <div className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/20 flex items-center justify-between">
                    <div className="space-y-0.5">
                      <span className="font-black text-amber-600 dark:text-amber-400 flex items-center gap-1.5 text-xs">
                        <Compass className="w-4 h-4" />
                        {isAmharic ? 'የቦታ ዳሰሳ እና ልኬት ያስፈልገዋል?' : 'Site Survey & Dimension Measurement Required?'}
                      </span>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {isAmharic
                          ? 'የቦታው ልኬት፣ የኤሌክትሪክ መስመር እና የህንፃ ግድግዳ ጥንካሬ በቴክኒሻን እንዲጠና ምልክት ያድርጉ'
                          : 'Flags the lead for the technical site survey team to conduct physical laser measurements and facade checks.'}
                      </p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer ml-4">
                      <input
                        type="checkbox"
                        checked={siteSurveyRequired}
                        onChange={(e) => setSiteSurveyRequired(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-300 peer-focus:outline-hidden rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
                    </label>
                  </div>
                </div>
              )}

              {/* TAB 4: Manufacturing Interests & Budget */}
              {activeTab === 'interests' && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የምርት አይነት *' : 'Signage / Fabrication Category *'}
                      </label>
                      <select
                        value={productCategory}
                        onChange={(e) => setProductCategory(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-bold outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      >
                        {ADVERTISING_PRODUCT_CATEGORIES.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የብርሃን አሰራር' : 'Illumination Method'}
                      </label>
                      <select
                        value={illuminationType}
                        onChange={(e) => setIlluminationType(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-bold outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      >
                        {ILLUMINATION_TYPES.map((il) => (
                          <option key={il.value} value={il.value}>
                            {il.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Dimensions Box */}
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#152238]/60 border border-slate-200/80 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 text-xs">
                        <Ruler className="w-4 h-4 text-[#00ced1]" />
                        {isAmharic ? 'የተገመተ ልኬት' : 'Estimated Sign Dimensions'}
                      </span>
                      <select
                        value={dimUnit}
                        onChange={(e) => setDimUnit(e.target.value)}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#152238] text-[11px] font-black"
                      >
                        <option value="meter">Meters (ሜትር)</option>
                        <option value="cm">Centimeters (ሳ.ሜ)</option>
                        <option value="inch">Inches (ኢንች)</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">{isAmharic ? 'ስፋት' : 'Width'}</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={dimWidth}
                          onChange={(e) => setDimWidth(e.target.value)}
                          placeholder="e.g. 4.5"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-mono font-medium outline-hidden"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">{isAmharic ? 'ቁመት' : 'Height'}</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={dimHeight}
                          onChange={(e) => setDimHeight(e.target.value)}
                          placeholder="e.g. 1.2"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-mono font-medium outline-hidden"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 mb-1">{isAmharic ? 'ጥልቀት' : 'Depth / Thickness'}</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={dimDepth}
                          onChange={(e) => setDimDepth(e.target.value)}
                          placeholder="e.g. 0.12"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-mono font-medium outline-hidden"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                      {isAmharic ? 'የስፔስፊኬሽን እና የቁሳቁስ ማስታወሻ' : 'Specifications & Material Preferences'}
                    </label>
                    <textarea
                      rows={2}
                      value={specsSummary}
                      onChange={(e) => setSpecsSummary(e.target.value)}
                      placeholder="e.g. 3mm cast acrylic face with Samsung high-output LED modules, brushed stainless side returns..."
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                    />
                  </div>

                  {/* Budget Section */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የተገመተ ዋጋ (ETB)' : 'Estimated Budget (ETB)'}
                      </label>
                      <div className="relative">
                        <Banknote className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="number"
                          min="0"
                          value={estimatedBudget}
                          onChange={(e) => setEstimatedBudget(e.target.value)}
                          placeholder="e.g. 150000"
                          className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-mono font-bold outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                        />
                      </div>
                    </div>

                    <div className="flex items-center pt-6">
                      <label className="inline-flex items-center gap-2 font-bold cursor-pointer text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={isFlexibleBudget}
                          onChange={(e) => setIsFlexibleBudget(e.target.checked)}
                          className="w-4 h-4 rounded-sm accent-[#00ced1]"
                        />
                        <span>{isAmharic ? 'ተለዋዋጭ በጀት ነው' : 'Flexible / Negotiable Budget'}</span>
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {/* Modal Footer */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 font-bold cursor-pointer"
                >
                  {isAmharic ? 'ሰርዝ' : 'Cancel'}
                </button>

                <div className="flex items-center gap-2">
                  {activeTab !== 'info' && (
                    <button
                      type="button"
                      onClick={() => {
                        const tabs = ['info', 'contact', 'location', 'interests'];
                        const idx = tabs.indexOf(activeTab);
                        if (idx > 0) setActiveTab(tabs[idx - 1]);
                      }}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {isAmharic ? 'ወደ ኋላ' : 'Back'}
                    </button>
                  )}

                  {activeTab !== 'interests' ? (
                    <button
                      key="next-btn"
                      type="button"
                      onClick={() => {
                        const tabs = ['info', 'contact', 'location', 'interests'];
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
                        <span>{isAmharic ? 'እየተመዘገበ ነው...' : 'Saving...'}</span>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{editingLead ? (isAmharic ? 'አሻሽል አስቀምጥ' : 'Update Lead') : (isAmharic ? 'Lead መዝግብ' : 'Save Lead')}</span>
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
      {/* Convert Lead to Client Confirmation Modal */}
      {convertModalLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-[#00ced1]" />
                <span>{isAmharic ? 'ወደ ደንበኛ መቀየር' : 'Convert Lead to Client'}</span>
              </h3>
              <button
                type="button"
                onClick={() => !converting && setConvertModalLead(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-3 text-sm text-slate-600 dark:text-slate-300">
              <p>
                {isAmharic
                  ? `"${convertModalLead.name}" ን ወደ ቋሚ ደንበኛ መቀየር ይፈልጋሉ?`
                  : `Convert lead "${convertModalLead.name}" into an official Client profile?`}
              </p>
              {convertModalLead.companyName && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isAmharic ? 'ድርጅት፡ ' : 'Company: '}
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {convertModalLead.companyName}
                  </span>
                </p>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50/50 dark:bg-[#152238]/30">
              <button
                type="button"
                disabled={converting}
                onClick={() => setConvertModalLead(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
              >
                {isAmharic ? 'ሰርዝ' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={converting}
                onClick={confirmConvertToClient}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-xs font-black shadow-md shadow-[#00ced1]/20 cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {converting
                    ? isAmharic
                      ? 'እየተቀየረ ነው...'
                      : 'Converting...'
                    : isAmharic
                    ? 'ወደ ደንበኛ ቀይር'
                    : 'Convert to Client'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}