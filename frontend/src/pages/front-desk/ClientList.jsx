import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import EvidenceButton from '../../components/common/EvidenceButton';
import TablePagination from '../../components/common/TablePagination';
import useSearchPagination from '../../hooks/useSearchPagination';
import {
  Building2,
  Plus,
  Search,
  Phone,
  Mail,
  Edit,
  Trash2,
  X,
  AlertCircle,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  CreditCard,
  User,
  Globe,
  FileText,
  BadgeCheck,
  Briefcase,
  Layers,
  ChevronRight
} from 'lucide-react';
import {
  clientService,
  CLIENT_TYPES,
  INDUSTRIES,
  ADDIS_SUBCITIES,
  COMPANY_SCALE_OPTIONS
} from '../../services/frontDeskService';
import { employeeService } from '../../services/hrService';
import StatusBadge from '../../components/hr/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { ROLES, hasAnyRole } from '../../utils/rbac';

export default function ClientList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();

  const canDelete = hasAnyRole(user, [ROLES.CEO, ROLES.COO, ROLES.CAO]);

  const [clients, setClients] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [industryFilter, setIndustryFilter] = useState('all');

  // Modal & Tabs
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const [activeTab, setActiveTab] = useState('general'); // 'general' | 'contacts' | 'address' | 'compliance'

  // Tab 1: General & Classification
  const [displayName, setDisplayName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [clientType, setClientType] = useState('corporate');
  const [industry, setIndustry] = useState('banking_finance');
  const [companyScale, setCompanyScale] = useState('mid_market');
  const [website, setWebsite] = useState('');
  const [officialEmail, setOfficialEmail] = useState('');
  const [brandGuidelinesSummary, setBrandGuidelinesSummary] = useState('');
  const [accountManager, setAccountManager] = useState('');

  // Tab 2: Phones & Primary Contact Person
  const [primaryPhone, setPrimaryPhone] = useState('');
  const [alternativePhone, setAlternativePhone] = useState('');
  const [hotline, setHotline] = useState('');

  const [contactFullName, setContactFullName] = useState('');
  const [contactJobTitle, setContactJobTitle] = useState('');
  const [contactDepartment, setContactDepartment] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactAltPhone, setContactAltPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [telegramUsername, setTelegramUsername] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [preferredContactMethod, setPreferredContactMethod] = useState('phone');
  const [isPrimaryDecisionMaker, setIsPrimaryDecisionMaker] = useState(true);
  const [hasFinancialSignOffAuthority, setHasFinancialSignOffAuthority] = useState(false);
  const [contactNotes, setContactNotes] = useState('');

  // Tab 3: Detailed Address & Logistics
  const [country, setCountry] = useState('Ethiopia');
  const [city, setCity] = useState('Addis Ababa');
  const [subcity, setSubcity] = useState('Bole');
  const [woreda, setWoreda] = useState('');
  const [kebele, setKebele] = useState('');
  const [buildingName, setBuildingName] = useState('');
  const [floorNumber, setFloorNumber] = useState('');
  const [officeNumber, setOfficeNumber] = useState('');
  const [landmark, setLandmark] = useState('');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');

  // Tab 4: Business Compliance & Credit Terms
  const [tin, setTin] = useState('');
  const [isVatRegistered, setIsVatRegistered] = useState(true);
  const [vatRegistrationNumber, setVatRegistrationNumber] = useState('');
  const [businessLicenseNumber, setBusinessLicenseNumber] = useState('');
  const [licenseExpiryDate, setLicenseExpiryDate] = useState('');
  const [isWithholdingExempt, setIsWithholdingExempt] = useState(false);
  const [withholdingExemptionCertNumber, setWithholdingExemptionCertNumber] = useState('');

  const [allowCredit, setAllowCredit] = useState(false);
  const [creditLimit, setCreditLimit] = useState(0);
  const [creditPeriodDays, setCreditPeriodDays] = useState(30);
  const [gracePeriodDays, setGracePeriodDays] = useState(5);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      const [cRes, eRes] = await Promise.allSettled([
        clientService.getClients({ limit: 150 }),
        employeeService.getEmployees({ limit: 150 })
      ]);

      if (cRes.status === 'fulfilled' && cRes.value?.success) {
        setClients(cRes.value.data || []);
      }
      if (eRes.status === 'fulfilled' && eRes.value?.success) {
        setEmployees(eRes.value.data || []);
      }
    } catch (err) {
      console.error('Failed to load clients:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInitialData();
  }, []);

  const openCreate = () => {
    setEditingClient(null);
    setActiveTab('general');

    setDisplayName('');
    setLegalName('');
    setClientType('corporate');
    setIndustry('banking_finance');
    setCompanyScale('mid_market');
    setWebsite('');
    setOfficialEmail('');
    setBrandGuidelinesSummary('');
    setAccountManager('');

    setPrimaryPhone('');
    setAlternativePhone('');
    setHotline('');

    setContactFullName('');
    setContactJobTitle('');
    setContactDepartment('');
    setContactPhone('');
    setContactAltPhone('');
    setContactEmail('');
    setTelegramUsername('');
    setWhatsappNumber('');
    setPreferredContactMethod('phone');
    setIsPrimaryDecisionMaker(true);
    setHasFinancialSignOffAuthority(false);
    setContactNotes('');

    setCountry('Ethiopia');
    setCity('Addis Ababa');
    setSubcity('Bole');
    setWoreda('');
    setKebele('');
    setBuildingName('');
    setFloorNumber('');
    setOfficeNumber('');
    setLandmark('Main Commercial Road');
    setDeliveryInstructions('');

    setTin('');
    setIsVatRegistered(true);
    setVatRegistrationNumber('');
    setBusinessLicenseNumber('');
    setLicenseExpiryDate('');
    setIsWithholdingExempt(false);
    setWithholdingExemptionCertNumber('');

    setAllowCredit(false);
    setCreditLimit(0);
    setCreditPeriodDays(30);
    setGracePeriodDays(5);

    setError('');
    setIsModalOpen(true);
  };

  const openEdit = (c) => {
    setEditingClient(c);
    setActiveTab('general');

    setDisplayName(c.displayName || '');
    setLegalName(c.legalName || '');
    setClientType(c.clientType || 'corporate');
    setIndustry(c.industry || 'other');
    setCompanyScale(c.companyScale || 'mid_market');
    setWebsite(c.website || '');
    setOfficialEmail(c.officialEmail || '');
    setBrandGuidelinesSummary(c.brandGuidelinesSummary || '');
    setAccountManager(c.accountManager?._id || c.accountManager || '');

    setPrimaryPhone(c.primaryPhone || '');
    setAlternativePhone(c.alternativePhone || '');
    setHotline(c.hotline || '');

    const primaryCp = c.contactPersons?.[0] || {};
    setContactFullName(primaryCp.fullName || '');
    setContactJobTitle(primaryCp.jobTitle || '');
    setContactDepartment(primaryCp.department || '');
    setContactPhone(primaryCp.phone || c.primaryPhone || '');
    setContactAltPhone(primaryCp.alternativePhone || '');
    setContactEmail(primaryCp.email || '');
    setTelegramUsername(primaryCp.telegramUsername || '');
    setWhatsappNumber(primaryCp.whatsappNumber || '');
    setPreferredContactMethod(primaryCp.preferredContactMethod || 'phone');
    setIsPrimaryDecisionMaker(primaryCp.isPrimaryDecisionMaker ?? true);
    setHasFinancialSignOffAuthority(Boolean(primaryCp.hasFinancialSignOffAuthority));
    setContactNotes(primaryCp.notes || '');

    setCountry(c.address?.country || 'Ethiopia');
    setCity(c.address?.city || 'Addis Ababa');
    setSubcity(c.address?.subcity || 'Bole');
    setWoreda(c.address?.woreda || '');
    setKebele(c.address?.kebele || '');
    setBuildingName(c.address?.buildingName || '');
    setFloorNumber(c.address?.floorNumber || '');
    setOfficeNumber(c.address?.officeNumber || '');
    setLandmark(c.address?.landmark || 'Main Commercial Road');
    setDeliveryInstructions(c.address?.deliveryInstructions || '');

    setTin(c.businessCompliance?.tin || '');
    setIsVatRegistered(c.businessCompliance?.isVatRegistered ?? true);
    setVatRegistrationNumber(c.businessCompliance?.vatRegistrationNumber || '');
    setBusinessLicenseNumber(c.businessCompliance?.businessLicenseNumber || '');
    setLicenseExpiryDate(
      c.businessCompliance?.licenseExpiryDate
        ? new Date(c.businessCompliance.licenseExpiryDate).toISOString().substring(0, 10)
        : ''
    );
    setIsWithholdingExempt(Boolean(c.businessCompliance?.isWithholdingExempt));
    setWithholdingExemptionCertNumber(
      c.businessCompliance?.withholdingExemptionCertificateNumber || ''
    );

    setAllowCredit(Boolean(c.creditTerms?.allowCredit));
    setCreditLimit(c.creditTerms?.creditLimit ?? 0);
    setCreditPeriodDays(c.creditTerms?.creditPeriodDays ?? 30);
    setGracePeriodDays(c.creditTerms?.gracePeriodDays ?? 5);

    setError('');
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();

    if (!displayName.trim()) {
      setActiveTab('general');
      setError(isAmharic ? 'የደንበኛ ንግድ ስም (Display Name) ማስገባት ግዴታ ነው' : 'Client display name is required');
      return;
    }
    const finalLegalName = (legalName || displayName).trim();
    const finalPhone = (primaryPhone || contactPhone).trim();

    if (!finalPhone) {
      setActiveTab('contacts');
      setError(isAmharic ? 'ዋና የስልክ ቁጥር ማስገባት ግዴታ ነው' : 'Primary phone number is required');
      return;
    }
    if (!landmark.trim()) {
      setActiveTab('address');
      setError(isAmharic ? 'የቦታው ምልክት (Landmark) ማስገባት ግዴታ ነው' : 'Address landmark is required');
      return;
    }

    try {
      setSubmitting(true);
      setError('');

      const payload = {
        displayName: displayName.trim(),
        legalName: finalLegalName,
        clientType,
        industry,
        companyScale,
        website: website.trim() || undefined,
        officialEmail: officialEmail.trim() || undefined,
        brandGuidelinesSummary: brandGuidelinesSummary.trim() || undefined,
        accountManager: accountManager || undefined,

        primaryPhone: finalPhone,
        alternativePhone: alternativePhone.trim() || undefined,
        hotline: hotline.trim() || undefined,

        contactPersons: [
          {
            fullName: (contactFullName || displayName).trim(),
            jobTitle: contactJobTitle.trim() || undefined,
            department: contactDepartment.trim() || undefined,
            phone: (contactPhone || finalPhone).trim(),
            alternativePhone: contactAltPhone.trim() || undefined,
            email: contactEmail.trim() || undefined,
            telegramUsername: telegramUsername.trim() || undefined,
            whatsappNumber: whatsappNumber.trim() || undefined,
            preferredContactMethod,
            isPrimaryDecisionMaker: Boolean(isPrimaryDecisionMaker),
            hasFinancialSignOffAuthority: Boolean(hasFinancialSignOffAuthority),
            notes: contactNotes.trim() || undefined
          }
        ],

        address: {
          country: country.trim() || 'Ethiopia',
          city: city.trim() || 'Addis Ababa',
          subcity: (subcity || 'Bole').trim(),
          woreda: woreda.trim() || undefined,
          kebele: kebele.trim() || undefined,
          buildingName: buildingName.trim() || undefined,
          floorNumber: floorNumber.trim() || undefined,
          officeNumber: officeNumber.trim() || undefined,
          landmark: (landmark || 'Main Commercial Road').trim(),
          deliveryInstructions: deliveryInstructions.trim() || undefined
        },

        businessCompliance: {
          tin: tin.trim() || undefined,
          isVatRegistered: Boolean(isVatRegistered),
          vatRegistrationNumber: vatRegistrationNumber.trim() || undefined,
          businessLicenseNumber: businessLicenseNumber.trim() || undefined,
          licenseExpiryDate: licenseExpiryDate ? new Date(licenseExpiryDate) : undefined,
          isWithholdingExempt: Boolean(isWithholdingExempt),
          withholdingExemptionCertificateNumber: withholdingExemptionCertNumber.trim() || undefined
        },

        creditTerms: {
          allowCredit: Boolean(allowCredit),
          creditLimit: allowCredit ? Number(creditLimit) || 0 : 0,
          creditPeriodDays: allowCredit ? Number(creditPeriodDays) || 30 : 0,
          gracePeriodDays: allowCredit ? Number(gracePeriodDays) || 5 : 5
        }
      };

      const res = editingClient
        ? await clientService.updateClient(editingClient._id, payload)
        : await clientService.createClient(payload);

      if (res.success) {
        setIsModalOpen(false);
        fetchInitialData();
      }
    } catch (err) {
      const errMsg =
        err.response?.data?.errors?.join(', ') ||
        err.response?.data?.message ||
        'Failed to save client';
      setError(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = clients.filter((c) => {
    if (typeFilter !== 'all' && c.clientType !== typeFilter) return false;
    if (industryFilter !== 'all' && c.industry !== industryFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        c.displayName?.toLowerCase().includes(q) ||
        c.legalName?.toLowerCase().includes(q) ||
        c.clientCode?.toLowerCase().includes(q) ||
        c.primaryPhone?.toLowerCase().includes(q) ||
        c.businessCompliance?.tin?.toLowerCase().includes(q) ||
        c.contactPersons?.[0]?.fullName?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const clientPag = useSearchPagination(filtered);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Building2 className="w-6 h-6 text-[#00ced1]" />
            <span>{isAmharic ? 'ቋሚ ደንበኞች እና የኩባንያዎች ዝርዝር (Clients)' : 'Clients & Corporate Directory'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {isAmharic
              ? 'የተመዘገቡ ኮርፖሬት እና ግለሰብ ደንበኞች ሙሉ የህግ፣ የታክስ፣ የአድራሻ እና የብድር መረጃ።'
              : 'Complete profile directory: TIN compliance, credit limits, authorized signatories & delivery sites.'}
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-xs font-black shadow-lg shadow-[#00ced1]/20 cursor-pointer self-start sm:self-auto transition-transform active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>{isAmharic ? 'አዲስ ደንበኛ መዝግብ' : 'Register New Client'}</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder={isAmharic ? 'በስም፣ በህግ ስም፣ በኮድ ወይም በቲን ፈልግ...' : 'Search by name, legal name, code, TIN or phone...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] text-xs font-medium focus:ring-2 focus:ring-[#00ced1] outline-hidden"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] text-xs font-bold text-slate-700 dark:text-slate-300"
        >
          <option value="all">{isAmharic ? 'ሁሉም የደንበኛ አይነቶች' : 'All Client Types'}</option>
          {CLIENT_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>

        <select
          value={industryFilter}
          onChange={(e) => setIndustryFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] text-xs font-bold text-slate-700 dark:text-slate-300"
        >
          <option value="all">{isAmharic ? 'ሁሉም ዘርፎች (All Industries)' : 'All Industries'}</option>
          {INDUSTRIES.map((ind) => (
            <option key={ind} value={ind}>
              {ind.replace(/_/g, ' ').toUpperCase()}
            </option>
          ))}
        </select>
      </div>

      {/* Clients Table */}
      <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-x-auto">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400">{isAmharic ? 'እየተጫነ ነው...' : 'Loading clients...'}</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">
            {isAmharic ? 'ምንም የተገኘ ደንበኛ የለም።' : 'No clients found matching filters.'}
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase font-black text-slate-500">
              <tr>
                <th className="py-3.5 px-4">{isAmharic ? 'ደንበኛ / የህግ ስም' : 'Client / Legal Entity'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ዘርፍ እና ደረጃ' : 'Type & Industry'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ተጠሪ እና ስልክ' : 'Contact & Phone'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'አድራሻ' : 'Location'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ታክስ እና ብድር' : 'Compliance & Credit'}</th>
                <th className="py-3.5 px-4 text-right">{isAmharic ? 'ተግባራት' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {clientPag.paginatedItems.map((c) => {
                const cp = c.contactPersons?.[0];
                return (
                  <tr key={c._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span>{c.displayName}</span>
                        {c.creditTerms?.allowCredit && (
                          <span className="px-1.5 py-0.2 rounded-sm text-[9px] font-black bg-emerald-500/10 text-emerald-500 border border-emerald-500/20" title="Credit Approved">
                            CREDIT
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        <span className="font-mono text-[#00ced1] font-bold">{c.clientCode}</span>
                        {c.legalName && c.legalName !== c.displayName && (
                          <span> • {c.legalName}</span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-bold capitalize text-slate-800 dark:text-slate-200">
                        {c.clientType?.replace(/_/g, ' ')}
                      </div>
                      <div className="text-[10px] text-slate-400 capitalize">
                        {c.industry?.replace(/_/g, ' ')}
                      </div>
                      {c.companyScale && (
                        <div className="text-[9px] text-[#00ced1] font-bold mt-0.5">
                          {c.companyScale.replace(/_/g, ' ').toUpperCase()}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                        <User className="w-3 h-3 text-slate-400" />
                        <span>{cp?.fullName || c.displayName}</span>
                        {cp?.jobTitle && <span className="text-[10px] text-slate-400 font-normal">({cp.jobTitle})</span>}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                        <Phone className="w-3 h-3 text-slate-400" />
                        <span>{c.primaryPhone}</span>
                      </div>
                      {c.officialEmail && (
                        <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <Mail className="w-2.5 h-2.5" />
                          <span>{c.officialEmail}</span>
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800 dark:text-slate-200 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        <span>{c.address?.subcity || 'Bole'}</span>
                        {c.address?.woreda && <span className="text-[10px] text-slate-400 font-normal">W.{c.address.woreda}</span>}
                      </div>
                      {c.address?.landmark && (
                        <div className="text-[10px] text-slate-400 truncate max-w-xs mt-0.5">
                          📍 {c.address.landmark}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      {c.businessCompliance?.tin ? (
                        <div className="text-[11px] font-mono font-bold text-slate-700 dark:text-slate-300">
                          TIN: {c.businessCompliance.tin}
                        </div>
                      ) : (
                        <span className="text-slate-400 italic text-[10px]">No TIN</span>
                      )}
                      <div className="flex items-center gap-1 mt-0.5">
                        {c.businessCompliance?.isVatRegistered ? (
                          <span className="text-[9px] px-1 py-0.2 rounded-sm bg-emerald-500/10 text-emerald-500 font-bold">VAT</span>
                        ) : (
                          <span className="text-[9px] px-1 py-0.2 rounded-sm bg-slate-500/10 text-slate-400">TOT/NO-VAT</span>
                        )}
                        {c.businessCompliance?.isWithholdingExempt && (
                          <span className="text-[9px] px-1 py-0.2 rounded-sm bg-indigo-500/10 text-indigo-400 font-bold">WHT-EXEMPT</span>
                        )}
                      </div>
                      {c.creditTerms?.allowCredit && c.creditTerms.creditLimit > 0 && (
                        <div className="text-[10px] text-emerald-500 font-mono font-bold mt-0.5">
                          Limit: {Number(c.creditTerms.creditLimit).toLocaleString()} ETB ({c.creditTerms.creditPeriodDays}d)
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <EvidenceButton entityType="Client" entityId={c._id} entityTitle={`Client — ${c.displayName || c.legalName || c._id}`} />
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          title="Edit Client Profile"
                          className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Edit className="w-4 h-4" />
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
              totalItems={clientPag.totalItems}
              page={clientPag.page}
              rowsPerPage={clientPag.rowsPerPage}
              onPageChange={clientPag.setPage}
              onRowsPerPageChange={clientPag.setRowsPerPage}
            />
          </div>
        )}
      </div>

      {/* Comprehensive Enterprise Client Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-3xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-[#152238]/60">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-[#00ced1]/15 flex items-center justify-center text-[#00ced1]">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-black text-sm sm:text-base text-slate-900 dark:text-white">
                    {editingClient
                      ? isAmharic
                        ? `የደንበኛ መረጃ አሻሽል (${editingClient.clientCode})`
                        : `Edit Client Profile (${editingClient.clientCode})`
                      : isAmharic
                      ? 'አዲስ ቋሚ ደንበኛ መመዝገቢያ'
                      : 'Register Enterprise Client Profile'}
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    {isAmharic ? 'የህግ፣ የታክስ (TIN/VAT)፣ የባለስልጣናት እና የአድራሻ ሙሉ ቅጽ' : 'Enterprise corporate profile, tax compliance, delivery sites & credit terms'}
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
                onClick={() => setActiveTab('general')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'general'
                    ? 'bg-[#00ced1] text-slate-950 shadow-md shadow-[#00ced1]/20 font-black'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800/50'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>1. {isAmharic ? 'ድርጅት እና ህጋዊ ስም' : 'Entity & Classification'}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('contacts')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'contacts'
                    ? 'bg-[#00ced1] text-slate-950 shadow-md shadow-[#00ced1]/20 font-black'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800/50'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>2. {isAmharic ? 'ስልክ እና ተጠሪ ግለሰቦች' : 'Phones & Signatories'}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('address')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'address'
                    ? 'bg-[#00ced1] text-slate-950 shadow-md shadow-[#00ced1]/20 font-black'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800/50'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>3. {isAmharic ? 'ዝርዝር አድራሻ እና ህንፃ' : 'Address & Delivery Sites'}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('compliance')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'compliance'
                    ? 'bg-[#00ced1] text-slate-950 shadow-md shadow-[#00ced1]/20 font-black'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800/50'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>4. {isAmharic ? 'TIN፣ VAT እና ብድር' : 'Tax & Credit Terms'}</span>
              </button>
            </div>

            {/* Modal Body Form */}
            <form
              onSubmit={(e) => {
                if (activeTab !== 'compliance') {
                  e.preventDefault();
                  const tabs = ['general', 'contacts', 'address', 'compliance'];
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

              {/* TAB 1: General & Classification */}
              {activeTab === 'general' && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የደንበኛ ንግድ / መጠሪያ ስም *' : 'Display / Brand Name *'}
                      </label>
                      <input
                        type="text"
                        required
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="e.g. Dashen Bank S.C."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'ህጋዊ የተመዘገበ ስም (Legal Name) *' : 'Official Registered Legal Name *'}
                      </label>
                      <input
                        type="text"
                        value={legalName}
                        onChange={(e) => setLegalName(e.target.value)}
                        placeholder="e.g. Dashen Bank Share Company"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የደንበኛ አይነት (Client Type) *' : 'Client Classification *'}
                      </label>
                      <select
                        value={clientType}
                        onChange={(e) => setClientType(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-bold outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      >
                        {CLIENT_TYPES.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የስራ ዘርፍ (Industry) *' : 'Industry Sector *'}
                      </label>
                      <select
                        value={industry}
                        onChange={(e) => setIndustry(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-bold outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      >
                        {INDUSTRIES.map((ind) => (
                          <option key={ind} value={ind}>
                            {ind.replace(/_/g, ' ').toUpperCase()}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የኩባንያው መጠን (Scale)' : 'Enterprise Scale'}
                      </label>
                      <select
                        value={companyScale}
                        onChange={(e) => setCompanyScale(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-bold outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      >
                        {COMPANY_SCALE_OPTIONS.map((scale) => (
                          <option key={scale.value} value={scale.value}>
                            {scale.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'ድርጅታዊ ድረ-ገጽ (Website)' : 'Corporate Website URL'}
                      </label>
                      <div className="relative">
                        <Globe className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="url"
                          value={website}
                          onChange={(e) => setWebsite(e.target.value)}
                          placeholder="https://company.com"
                          className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'ዋና የድርጅት ኢሜይል' : 'Corporate Official Email'}
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="email"
                          value={officialEmail}
                          onChange={(e) => setOfficialEmail(e.target.value)}
                          placeholder="info@company.com"
                          className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የተመደበለት አካውንት ማኔጀር' : 'Dedicated Account Manager'}
                      </label>
                      <select
                        value={accountManager}
                        onChange={(e) => setAccountManager(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      >
                        <option value="">{isAmharic ? '-- አልተመረጠም (None) --' : '-- Assign Employee --'}</option>
                        {employees.map((emp) => (
                          <option key={emp._id} value={emp._id}>
                            {emp.firstName} {emp.lastName} ({emp.employeeCode} - {emp.role?.toUpperCase()})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የብራንድ መመሪያ እና የቀለም ኮዶች' : 'Brand Guidelines & Color Specifications'}
                      </label>
                      <input
                        type="text"
                        value={brandGuidelinesSummary}
                        onChange={(e) => setBrandGuidelinesSummary(e.target.value)}
                        placeholder="e.g. Pantone 286C Blue, RAL 9003 White, strict 3:1 aspect ratio"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: Phones & Primary Contact Person */}
              {activeTab === 'contacts' && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  {/* General company phones */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'ዋና የስልክ ቁጥር *' : 'Primary Company Phone *'}
                      </label>
                      <input
                        type="tel"
                        required
                        value={primaryPhone}
                        onChange={(e) => setPrimaryPhone(e.target.value)}
                        placeholder="+251 11 5..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-mono font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'ተጨማሪ ስልክ' : 'Alternative Phone'}
                      </label>
                      <input
                        type="tel"
                        value={alternativePhone}
                        onChange={(e) => setAlternativePhone(e.target.value)}
                        placeholder="+251 91..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-mono font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የደንበኞች አገልግሎት መስመር (Hotline)' : 'Hotline / Call Center'}
                      </label>
                      <input
                        type="tel"
                        value={hotline}
                        onChange={(e) => setHotline(e.target.value)}
                        placeholder="e.g. 9988 or 8080"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-mono font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
                    </div>
                  </div>

                  {/* Primary Contact Person Box */}
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#152238]/60 border border-slate-200/80 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-200/60 dark:border-slate-800 pb-2">
                      <span className="font-black text-slate-900 dark:text-white flex items-center gap-1.5 text-xs">
                        <User className="w-4 h-4 text-[#00ced1]" />
                        {isAmharic ? 'ዋና ተወካይ / ተጠሪ ግለሰብ (Primary Representative)' : 'Key Authorized Representative / Contact Person'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold mb-1 text-slate-600 dark:text-slate-400">
                          {isAmharic ? 'ሙሉ ስም *' : 'Full Name *'}
                        </label>
                        <input
                          type="text"
                          required
                          value={contactFullName}
                          onChange={(e) => setContactFullName(e.target.value)}
                          placeholder="e.g. Meron Tadesse"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-medium outline-hidden"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold mb-1 text-slate-600 dark:text-slate-400">
                          {isAmharic ? 'የስራ ሃላፊነት' : 'Job Title'}
                        </label>
                        <input
                          type="text"
                          value={contactJobTitle}
                          onChange={(e) => setContactJobTitle(e.target.value)}
                          placeholder="e.g. Brand & Communications Manager"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-medium outline-hidden"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold mb-1 text-slate-600 dark:text-slate-400">
                          {isAmharic ? 'ዲፓርትመንት' : 'Department'}
                        </label>
                        <input
                          type="text"
                          value={contactDepartment}
                          onChange={(e) => setContactDepartment(e.target.value)}
                          placeholder="e.g. Marketing & Facilities"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-medium outline-hidden"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold mb-1 text-slate-600 dark:text-slate-400">
                          {isAmharic ? 'የቀጥታ ስልክ ቁጥር *' : 'Direct Mobile Phone *'}
                        </label>
                        <input
                          type="tel"
                          required
                          value={contactPhone}
                          onChange={(e) => setContactPhone(e.target.value)}
                          placeholder="+251 9..."
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-mono font-medium outline-hidden"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold mb-1 text-slate-600 dark:text-slate-400">
                          {isAmharic ? 'ኢሜይል' : 'Direct Email'}
                        </label>
                        <input
                          type="email"
                          value={contactEmail}
                          onChange={(e) => setContactEmail(e.target.value)}
                          placeholder="meron@company.com"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-medium outline-hidden"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold mb-1 text-slate-600 dark:text-slate-400">
                          {isAmharic ? 'የመረጡት የመገናኛ መንገድ' : 'Preferred Communication'}
                        </label>
                        <select
                          value={preferredContactMethod}
                          onChange={(e) => setPreferredContactMethod(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-bold outline-hidden"
                        >
                          <option value="phone">Phone Call</option>
                          <option value="telegram">Telegram</option>
                          <option value="whatsapp">WhatsApp</option>
                          <option value="email">Email</option>
                          <option value="in_person">In Person</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold mb-1 text-slate-600 dark:text-slate-400">
                          Telegram Username
                        </label>
                        <input
                          type="text"
                          value={telegramUsername}
                          onChange={(e) => setTelegramUsername(e.target.value)}
                          placeholder="@username"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-medium outline-hidden"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold mb-1 text-slate-600 dark:text-slate-400">
                          WhatsApp Number
                        </label>
                        <input
                          type="tel"
                          value={whatsappNumber}
                          onChange={(e) => setWhatsappNumber(e.target.value)}
                          placeholder="+251..."
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-mono font-medium outline-hidden"
                        />
                      </div>
                    </div>

                    {/* Authority Toggles */}
                    <div className="flex flex-col sm:flex-row gap-4 pt-2 border-t border-slate-200/60 dark:border-slate-800">
                      <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={isPrimaryDecisionMaker}
                          onChange={(e) => setIsPrimaryDecisionMaker(e.target.checked)}
                          className="w-4 h-4 rounded-sm accent-[#00ced1]"
                        />
                        <span>{isAmharic ? 'ዋና ውሳኔ ሰጪ ነው (Key Decision Maker)' : 'Primary Decision Maker'}</span>
                      </label>

                      <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={hasFinancialSignOffAuthority}
                          onChange={(e) => setHasFinancialSignOffAuthority(e.target.checked)}
                          className="w-4 h-4 rounded-sm accent-[#00ced1]"
                        />
                        <span>{isAmharic ? 'የገንዘብ ክፍያ መፈረም ስልጣን አለው (Financial Sign-Off)' : 'Authorized Financial Signatory'}</span>
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: Detailed Address & Logistics */}
              {activeTab === 'address' && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'ሀገር' : 'Country'}
                      </label>
                      <input
                        type="text"
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
                    </div>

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
                        {isAmharic ? 'ክፍለ ከተማ *' : 'Subcity (ክፍለ ከተማ) *'}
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
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'ቀበሌ' : 'Kebele'}
                      </label>
                      <input
                        type="text"
                        value={kebele}
                        onChange={(e) => setKebele(e.target.value)}
                        placeholder="e.g. Kebele 08"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'የህንፃ ስም' : 'Building / Tower Name'}
                      </label>
                      <input
                        type="text"
                        value={buildingName}
                        onChange={(e) => setBuildingName(e.target.value)}
                        placeholder="e.g. Dembel City Center"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'ፎቅ (Floor)' : 'Floor Number'}
                      </label>
                      <input
                        type="text"
                        value={floorNumber}
                        onChange={(e) => setFloorNumber(e.target.value)}
                        placeholder="e.g. 5th Floor"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
                    </div>

                    <div>
                      <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                        {isAmharic ? 'ቢሮ ቁጥር' : 'Office / Unit Number'}
                      </label>
                      <input
                        type="text"
                        value={officeNumber}
                        onChange={(e) => setOfficeNumber(e.target.value)}
                        placeholder="e.g. Office 502"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                      {isAmharic ? 'ዋና የቦታው ምልክት (Landmark / Location Directions) *' : 'Landmark & Physical Location Directions *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={landmark}
                      onChange={(e) => setLandmark(e.target.value)}
                      placeholder="e.g. Opposite to Edna Mall, near Telecommunications roundabout"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                      {isAmharic ? 'የማስረከቢያ እና የመጫኛ መመሪያ' : 'Delivery & Site Access Instructions'}
                    </label>
                    <textarea
                      rows={2}
                      value={deliveryInstructions}
                      onChange={(e) => setDeliveryInstructions(e.target.value)}
                      placeholder="e.g. Delivery truck entry from basement ramp, crane required for roof installation after 6:00 PM..."
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                    />
                  </div>
                </div>
              )}

              {/* TAB 4: Business Compliance & Credit Terms */}
              {activeTab === 'compliance' && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  {/* Tax & Legal */}
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#152238]/60 border border-slate-200/80 dark:border-slate-800 space-y-3">
                    <span className="font-black text-slate-900 dark:text-white flex items-center gap-1.5 text-xs">
                      <ShieldCheck className="w-4 h-4 text-emerald-500" />
                      {isAmharic ? 'የግብር እና ህጋዊ ፍቃድ (Tax Compliance & Business License)' : 'Tax Compliance & Legal Licensing'}
                    </span>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold mb-1 text-slate-600 dark:text-slate-400">
                          {isAmharic ? 'የግብር ከፋይ መለያ ቁጥር (TIN Number)' : 'Taxpayer Identification Number (TIN)'}
                        </label>
                        <input
                          type="text"
                          value={tin}
                          onChange={(e) => setTin(e.target.value)}
                          placeholder="e.g. 0012345678"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-mono font-bold outline-hidden"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold mb-1 text-slate-600 dark:text-slate-400">
                          {isAmharic ? 'የንግድ ስራ ፍቃድ ቁጥር' : 'Business License Number'}
                        </label>
                        <input
                          type="text"
                          value={businessLicenseNumber}
                          onChange={(e) => setBusinessLicenseNumber(e.target.value)}
                          placeholder="e.g. BL/AA/14/098/2016"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-medium outline-hidden"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                            {isAmharic ? 'የተጨማሪ እሴት ታክስ (VAT Registered)' : 'VAT Registered (15%)?'}
                          </label>
                          <label className="relative inline-flex items-center cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isVatRegistered}
                              onChange={(e) => setIsVatRegistered(e.target.checked)}
                              className="sr-only peer"
                            />
                            <div className="w-9 h-5 bg-slate-300 peer-focus:outline-hidden rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500"></div>
                          </label>
                        </div>
                        {isVatRegistered && (
                          <input
                            type="text"
                            value={vatRegistrationNumber}
                            onChange={(e) => setVatRegistrationNumber(e.target.value)}
                            placeholder="VAT Certificate Number"
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-mono outline-hidden text-[11px]"
                          />
                        )}
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                            {isAmharic ? 'የዊዝሆልዲንግ ታክስ ነፃ ነው (Withholding Exempt)' : 'Withholding Tax Exempt (2%)?'}
                          </label>
                          <label className="relative inline-flex items-center cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isWithholdingExempt}
                              onChange={(e) => setIsWithholdingExempt(e.target.checked)}
                              className="sr-only peer"
                            />
                            <div className="w-9 h-5 bg-slate-300 peer-focus:outline-hidden rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-500"></div>
                          </label>
                        </div>
                        {isWithholdingExempt && (
                          <input
                            type="text"
                            value={withholdingExemptionCertNumber}
                            onChange={(e) => setWithholdingExemptionCertNumber(e.target.value)}
                            placeholder="Exemption Certificate Number"
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-mono outline-hidden text-[11px]"
                          />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Credit Terms */}
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#152238]/60 border border-slate-200/80 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-black text-slate-900 dark:text-white flex items-center gap-1.5 text-xs">
                        <CreditCard className="w-4 h-4 text-[#00ced1]" />
                        {isAmharic ? 'የብድር ሽያጭ ፈቃድ እና ገደብ (Credit Facilities)' : 'Customer Credit Policy & Limits'}
                      </span>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={allowCredit}
                          onChange={(e) => setAllowCredit(e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-slate-300 peer-focus:outline-hidden rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#00ced1]"></div>
                      </label>
                    </div>

                    {allowCredit && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200/60 dark:border-slate-800 animate-in fade-in duration-150">
                        <div>
                          <label className="block text-[11px] font-bold mb-1 text-slate-600 dark:text-slate-400">
                            {isAmharic ? 'የብድር ጣሪያ (Credit Limit ETB)' : 'Credit Limit (ETB)'}
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={creditLimit}
                            onChange={(e) => setCreditLimit(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-mono font-bold outline-hidden"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold mb-1 text-slate-600 dark:text-slate-400">
                            {isAmharic ? 'የመክፈያ ጊዜ (ቀናት)' : 'Credit Period (Days)'}
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={creditPeriodDays}
                            onChange={(e) => setCreditPeriodDays(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-mono font-bold outline-hidden"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold mb-1 text-slate-600 dark:text-slate-400">
                            {isAmharic ? 'የእፎይታ ጊዜ (ቀናት)' : 'Grace Period (Days)'}
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={gracePeriodDays}
                            onChange={(e) => setGracePeriodDays(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] font-mono font-bold outline-hidden"
                          />
                        </div>
                      </div>
                    )}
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
                  {activeTab !== 'general' && (
                    <button
                      type="button"
                      onClick={() => {
                        const tabs = ['general', 'contacts', 'address', 'compliance'];
                        const idx = tabs.indexOf(activeTab);
                        if (idx > 0) setActiveTab(tabs[idx - 1]);
                      }}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {isAmharic ? 'ወደ ኋላ' : 'Back'}
                    </button>
                  )}

                  {activeTab !== 'compliance' ? (
                    <button
                      key="next-btn"
                      type="button"
                      onClick={() => {
                        const tabs = ['general', 'contacts', 'address', 'compliance'];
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
                          <span>{editingClient ? (isAmharic ? 'አሻሽል አስቀምጥ' : 'Update Client') : (isAmharic ? 'ደንበኛ መዝግብ' : 'Save Client')}</span>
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
    </div>
  );
}