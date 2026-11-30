import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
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
  CheckCircle2
} from 'lucide-react';
import {
  leadService,
  ADVERTISING_PRODUCT_CATEGORIES,
  LEAD_SOURCES,
  LEAD_STATUSES
} from '../../services/frontDeskService';
import StatusBadge from '../../components/hr/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { ROLES, hasAnyRole } from '../../utils/rbac';

export default function LeadList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();

  const canDelete = hasAnyRole(user, [ROLES.SUPER_ADMIN, ROLES.CEO, ROLES.COO, ROLES.MANAGER]);

  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Create / Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState(null);

  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactJobTitle, setContactJobTitle] = useState('');
  const [primaryPhone, setPrimaryPhone] = useState('');
  const [hasTelegram, setHasTelegram] = useState(false);
  const [hasWhatsApp, setHasWhatsApp] = useState(false);
  const [email, setEmail] = useState('');
  const [subcity, setSubcity] = useState('');
  const [specificLocation, setSpecificLocation] = useState('');
  const [source, setSource] = useState('walk_in');
  const [status, setStatus] = useState('new');
  const [estimatedValue, setEstimatedValue] = useState('');
  const [productCategory, setProductCategory] = useState('3d_channel_letters_acrylic');
  const [specsSummary, setSpecsSummary] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const fetchLeads = async () => {
    try {
      setLoading(true);
      const res = await leadService.getLeads({ limit: 150 });
      if (res.success) setLeads(res.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeads();
  }, []);

  const openCreate = () => {
    setEditingLead(null);
    setName('');
    setCompanyName('');
    setContactName('');
    setContactJobTitle('');
    setPrimaryPhone('');
    setHasTelegram(false);
    setHasWhatsApp(false);
    setEmail('');
    setSubcity('');
    setSpecificLocation('');
    setSource('walk_in');
    setStatus('new');
    setEstimatedValue('');
    setProductCategory('3d_channel_letters_acrylic');
    setSpecsSummary('');
    setError('');
    setIsModalOpen(true);
  };

  const openEdit = (lead) => {
    setEditingLead(lead);
    setName(lead.name || '');
    setCompanyName(lead.companyName || '');
    setContactName(lead.pointOfContact?.name || '');
    setContactJobTitle(lead.pointOfContact?.jobTitle || '');
    setPrimaryPhone(lead.phone?.primary || '');
    setHasTelegram(Boolean(lead.phone?.hasTelegram));
    setHasWhatsApp(Boolean(lead.phone?.hasWhatsApp));
    setEmail(lead.email || '');
    setSubcity(lead.address?.subcity || '');
    setSpecificLocation(lead.address?.specificLocation || '');
    setSource(lead.source || 'walk_in');
    setStatus(lead.status || 'new');
    setEstimatedValue(lead.estimatedValue || '');
    setProductCategory(lead.manufacturingInterests?.[0]?.productCategory || '3d_channel_letters_acrylic');
    setSpecsSummary(lead.manufacturingInterests?.[0]?.specificationsSummary || '');
    setError('');
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError('');
      const payload = {
        name: name.trim(),
        companyName: companyName.trim(),
        pointOfContact: {
          name: (contactName || name).trim(),
          jobTitle: contactJobTitle.trim()
        },
        phone: {
          primary: primaryPhone.trim(),
          hasTelegram,
          hasWhatsApp
        },
        email: email.trim() || undefined,
        address: {
          city: 'Addis Ababa',
          subcity: subcity.trim(),
          specificLocation: specificLocation.trim()
        },
        source,
        status,
        estimatedValue: estimatedValue ? Number(estimatedValue) : undefined,
        manufacturingInterests: [
          {
            productCategory,
            specificationsSummary: specsSummary.trim()
          }
        ]
      };

      const res = editingLead
        ? await leadService.updateLead(editingLead._id, payload)
        : await leadService.createLead(payload);

      if (res.success) {
        setIsModalOpen(false);
        fetchLeads();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save lead');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConvertToClient = async (lead) => {
    if (
      !window.confirm(
        isAmharic
          ? `${lead.name} ን ወደ ቋሚ ደንበኛ መቀየር ይፈልጋሉ?`
          : `Convert lead "${lead.name}" into an official Client?`
      )
    ) {
      return;
    }
    try {
      const res = await leadService.convertToClient(lead._id, {
        displayName: lead.companyName || lead.name,
        legalName: lead.companyName || lead.name
      });
      if (res.success) {
        fetchLeads();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to convert lead');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm(isAmharic ? 'ይህን Lead መሰረዝ ይፈልጋሉ?' : 'Delete this lead?')) return;
    try {
      await leadService.deleteLead(id);
      fetchLeads();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete lead');
    }
  };

  const filtered = leads.filter((l) => {
    if (statusFilter !== 'all' && l.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        l.name?.toLowerCase().includes(q) ||
        l.companyName?.toLowerCase().includes(q) ||
        l.leadNumber?.toLowerCase().includes(q) ||
        l.phone?.primary?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <UserPlus className="w-6 h-6 text-[#00ced1]" />
            <span>{isAmharic ? 'የደንበኞች መቀበያ እና ጥያቄዎች (Leads)' : 'Leads & Client Inquiries'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {isAmharic
              ? 'በአካል፣ በስልክ እና በማህበራዊ ሚዲያ የሚመጡ ደንበኞችን ይመዝግቡ።'
              : 'Track walk-in, phone, and social inquiries and convert won leads to clients.'}
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-xs font-black shadow-lg shadow-[#00ced1]/20 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{isAmharic ? 'አዲስ Lead መዝግብ' : 'New Lead'}</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder={isAmharic ? 'በስም፣ በኩባንያ ወይም በስልክ ፈልግ...' : 'Search by name, company, code or phone...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] text-xs"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] text-xs font-bold"
        >
          <option value="all">{isAmharic ? 'ሁሉም ሁኔታዎች' : 'All Statuses'}</option>
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, ' ').toUpperCase()}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-x-auto">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400">Loading leads...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">
            {isAmharic ? 'ምንም የተገኘ Lead የለም።' : 'No leads found.'}
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase font-black text-slate-500">
              <tr>
                <th className="py-3.5 px-4">{isAmharic ? 'ደንበኛ / ኩባንያ' : 'Lead / Company'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ስልክ እና አድራሻ' : 'Contact & Location'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ፍላጎት (Product)' : 'Product Interest'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ምንጭ' : 'Source'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ሁኔታ' : 'Status'}</th>
                <th className="py-3.5 px-4 text-right">{isAmharic ? 'ተግባራት' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filtered.map((lead) => (
                <tr key={lead._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                  <td className="py-3.5 px-4">
                    <div className="font-black text-slate-900 dark:text-white">{lead.name}</div>
                    <div className="text-[11px] text-slate-400">
                      <span className="font-mono text-[#00ced1] font-bold">{lead.leadNumber}</span>
                      {lead.companyName && ` • ${lead.companyName}`}
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-bold flex items-center gap-1">
                      <Phone className="w-3 h-3 text-slate-400" />
                      <span>{lead.phone?.primary}</span>
                    </div>
                    {lead.address?.subcity && (
                      <div className="text-[11px] text-slate-400 flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        <span>{lead.address.subcity}</span>
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-4 capitalize">
                    {lead.manufacturingInterests?.[0]?.productCategory?.replace(/_/g, ' ') || 'General'}
                    {lead.estimatedValue > 0 && (
                      <div className="text-[11px] font-bold text-emerald-500">
                        ~{Number(lead.estimatedValue).toLocaleString()} ETB
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-4 capitalize text-slate-500">
                    {lead.source?.replace(/_/g, ' ')}
                  </td>
                  <td className="py-3.5 px-4">
                    <StatusBadge status={lead.status} />
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                      {lead.status !== 'won_converted' && (
                        <button
                          type="button"
                          onClick={() => handleConvertToClient(lead)}
                          title="Convert to Client"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 font-bold cursor-pointer"
                        >
                          <ArrowRightCircle className="w-3.5 h-3.5" />
                          <span>{isAmharic ? 'ወደ ደንበኛ ቀይር' : 'Convert'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEdit(lead)}
                        className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg cursor-pointer"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDelete(lead._id)}
                          className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-[#152238]/50">
              <h2 className="font-black text-base text-slate-900 dark:text-white">
                {editingLead
                  ? isAmharic
                    ? 'Lead አሻሽል'
                    : 'Edit Lead'
                  : isAmharic
                  ? 'አዲስ Lead መመዝገቢያ'
                  : 'Register New Lead'}
              </h2>
              <button type="button" onClick={() => setIsModalOpen(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
              {error && (
                <div className="p-3 rounded-xl bg-rose-500/10 text-rose-500 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">{isAmharic ? 'ስም / ፕሮጀክት *' : 'Lead Name *'}</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Bole Cafe 3D Signage"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">{isAmharic ? 'የድርጅት ስም' : 'Company Name'}</label>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold mb-1">{isAmharic ? 'ተጠሪ ስም *' : 'Contact Person *'}</label>
                  <input
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">{isAmharic ? 'ስልክ ቁጥር *' : 'Primary Phone *'}</label>
                  <input
                    type="tel"
                    required
                    value={primaryPhone}
                    onChange={(e) => setPrimaryPhone(e.target.value)}
                    placeholder="+251 9..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">{isAmharic ? 'ኢሜይል' : 'Email'}</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
              </div>

              <div className="flex gap-4">
                <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasTelegram}
                    onChange={(e) => setHasTelegram(e.target.checked)}
                    className="accent-[#00ced1]"
                  />
                  <span>Has Telegram</span>
                </label>
                <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasWhatsApp}
                    onChange={(e) => setHasWhatsApp(e.target.checked)}
                    className="accent-[#00ced1]"
                  />
                  <span>Has WhatsApp</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold mb-1">{isAmharic ? 'ምንጭ (Source)' : 'Lead Source'}</label>
                  <select
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  >
                    {LEAD_SOURCES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">{isAmharic ? 'የምርት ዓይነት' : 'Product Interest'}</label>
                  <select
                    value={productCategory}
                    onChange={(e) => setProductCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  >
                    {ADVERTISING_PRODUCT_CATEGORIES.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">{isAmharic ? 'ግምታዊ ዋጋ (ብር)' : 'Est. Value (ETB)'}</label>
                  <input
                    type="number"
                    min="0"
                    value={estimatedValue}
                    onChange={(e) => setEstimatedValue(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">{isAmharic ? 'ክፍለ ከተማ' : 'Subcity'}</label>
                  <input
                    type="text"
                    value={subcity}
                    onChange={(e) => setSubcity(e.target.value)}
                    placeholder="e.g. Bole"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">{isAmharic ? 'ልዩ ቦታ' : 'Specific Location'}</label>
                  <input
                    type="text"
                    value={specificLocation}
                    onChange={(e) => setSpecificLocation(e.target.value)}
                    placeholder="Near Edna Mall..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">{isAmharic ? 'ዝርዝር መግለጫ' : 'Specifications Summary'}</label>
                <textarea
                  rows={2}
                  value={specsSummary}
                  onChange={(e) => setSpecsSummary(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold cursor-pointer"
                >
                  {isAmharic ? 'ሰርዝ' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#00ced1] text-slate-950 font-black cursor-pointer flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{submitting ? '...' : isAmharic ? 'አስቀምጥ' : 'Save Lead'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
