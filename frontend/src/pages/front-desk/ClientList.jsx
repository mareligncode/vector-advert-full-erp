import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Building2,
  Plus,
  Search,
  Phone,
  Mail,
  Edit,
  X,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import { clientService, CLIENT_TYPES, INDUSTRIES } from '../../services/frontDeskService';
import StatusBadge from '../../components/hr/StatusBadge';

export default function ClientList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState(null);

  const [displayName, setDisplayName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [primaryPhone, setPrimaryPhone] = useState('');
  const [clientType, setClientType] = useState('corporate');
  const [industry, setIndustry] = useState('other');
  const [subcity, setSubcity] = useState('Bole');
  const [landmark, setLandmark] = useState('');
  const [tinNumber, setTinNumber] = useState('');
  const [website, setWebsite] = useState('');
  const [contactFullName, setContactFullName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const fetchClients = async () => {
    try {
      setLoading(true);
      const res = await clientService.getClients({ limit: 150 });
      if (res.success) setClients(res.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClients();
  }, []);

  const openCreate = () => {
    setEditingClient(null);
    setDisplayName('');
    setLegalName('');
    setPrimaryPhone('');
    setClientType('corporate');
    setIndustry('other');
    setSubcity('Bole');
    setLandmark('Near Main Road');
    setTinNumber('');
    setWebsite('');
    setContactFullName('');
    setContactPhone('');
    setContactEmail('');
    setError('');
    setIsModalOpen(true);
  };

  const openEdit = (c) => {
    setEditingClient(c);
    setDisplayName(c.displayName || '');
    setLegalName(c.legalName || '');
    setPrimaryPhone(c.primaryPhone || c.contactPersons?.[0]?.phone || '');
    setClientType(c.clientType || 'corporate');
    setIndustry(c.industry || 'other');
    setSubcity(c.address?.subcity || 'Bole');
    setLandmark(c.address?.landmark || '');
    setTinNumber(c.businessCompliance?.tin || c.taxProfile?.tinNumber || '');
    setWebsite(c.website || '');
    setContactFullName(c.contactPersons?.[0]?.fullName || c.contacts?.[0]?.fullName || '');
    setContactPhone(c.contactPersons?.[0]?.phone || c.contacts?.[0]?.phone || '');
    setContactEmail(c.contactPersons?.[0]?.email || c.contacts?.[0]?.email || '');
    setError('');
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError('');
      const phoneVal = (primaryPhone || contactPhone).trim();
      const payload = {
        displayName: displayName.trim(),
        legalName: (legalName || displayName).trim(),
        primaryPhone: phoneVal,
        clientType,
        industry,
        website: website.trim() || undefined,
        address: {
          country: 'Ethiopia',
          city: 'Addis Ababa',
          subcity: (subcity || 'Bole').trim(),
          landmark: (landmark || 'Main Commercial Area').trim()
        },
        businessCompliance: tinNumber.trim() ? { tin: tinNumber.trim() } : undefined,
        contactPersons: [
          {
            fullName: (contactFullName || displayName).trim(),
            phone: (contactPhone || phoneVal).trim(),
            email: contactEmail.trim() || undefined,
            isPrimaryDecisionMaker: true
          }
        ]
      };

      const res = editingClient
        ? await clientService.updateClient(editingClient._id, payload)
        : await clientService.createClient(payload);

      if (res.success) {
        setIsModalOpen(false);
        fetchClients();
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
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.displayName?.toLowerCase().includes(q) ||
      c.legalName?.toLowerCase().includes(q) ||
      c.clientCode?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Building2 className="w-6 h-6 text-[#00ced1]" />
            <span>{isAmharic ? 'የደንበኞች መዝገብ' : 'Clients Directory'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {isAmharic
              ? 'የኩባንያ እና የግል ደንበኞችን መረጃ፣ ስልክ እና የታክስ መለያ ያስተዳድሩ።'
              : 'Manage corporate & individual client accounts, contacts, and tax profiles.'}
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-xs font-black shadow-lg shadow-[#00ced1]/20 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{isAmharic ? 'አዲስ ደንበኛ መዝግብ' : 'Add Client'}</span>
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          placeholder={isAmharic ? 'በደንበኛ ስም ወይም መለያ ፈልግ...' : 'Search clients by name or code...'}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e1626] text-xs"
        />
      </div>

      <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-x-auto">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400">Loading clients...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">
            {isAmharic ? 'ምንም የተመዘገበ ደንበኛ የለም።' : 'No clients found.'}
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase font-black text-slate-500">
              <tr>
                <th className="py-3.5 px-4">{isAmharic ? 'ደንበኛ' : 'Client'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ዓይነት እና ዘርፍ' : 'Type & Industry'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'ዋና ተጠሪ' : 'Primary Contact'}</th>
                <th className="py-3.5 px-4">{isAmharic ? 'የብድር ሁኔታ' : 'Credit Status'}</th>
                <th className="py-3.5 px-4 text-right">{isAmharic ? 'አስተካክል' : 'Edit'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filtered.map((c) => {
                const primary = c.contactPersons?.[0] || c.contacts?.[0];
                const phone = c.primaryPhone || primary?.phone;
                return (
                  <tr key={c._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                    <td className="py-3.5 px-4">
                      <div className="font-black text-slate-900 dark:text-white">{c.displayName}</div>
                      <div className="text-[11px] text-slate-400">
                        <span className="font-mono text-[#00ced1] font-bold">{c.clientCode}</span>
                        {c.legalName !== c.displayName && ` • ${c.legalName}`}
                        {c.businessCompliance?.tin && ` • TIN: ${c.businessCompliance.tin}`}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 capitalize">
                      <div className="font-bold">{c.clientType?.replace(/_/g, ' ')}</div>
                      <div className="text-[11px] text-slate-400">
                        {c.industry?.replace(/_/g, ' ')} • {c.address?.subcity || 'Addis Ababa'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      {primary || phone ? (
                        <>
                          <div className="font-bold">{primary?.fullName || 'Contact'}</div>
                          <div className="text-[11px] text-slate-400 flex items-center gap-2">
                            {phone && (
                              <span className="flex items-center gap-1">
                                <Phone className="w-3 h-3 text-[#00ced1]" /> {phone}
                              </span>
                            )}
                            {primary?.email && (
                              <span className="flex items-center gap-1">
                                <Mail className="w-3 h-3" /> {primary.email}
                              </span>
                            )}
                          </div>
                        </>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={c.creditTerms?.creditStatus || 'cash_only'} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg cursor-pointer"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-[#152238]/50">
              <h2 className="font-black text-base text-slate-900 dark:text-white">
                {editingClient ? 'Edit Client' : 'Register Client'}
              </h2>
              <button type="button" onClick={() => setIsModalOpen(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4 text-xs">
              {error && (
                <div className="p-3 rounded-xl bg-rose-500/10 text-rose-500 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Display Name *</label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Legal Name *</label>
                  <input
                    type="text"
                    required
                    value={legalName}
                    onChange={(e) => setLegalName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Client Type</label>
                  <select
                    value={clientType}
                    onChange={(e) => setClientType(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  >
                    {CLIENT_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Industry</label>
                  <select
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  >
                    {INDUSTRIES.map((ind) => (
                      <option key={ind} value={ind}>
                        {ind.replace(/_/g, ' ').toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold mb-1">Primary Contact *</label>
                  <input
                    type="text"
                    required
                    value={contactFullName}
                    onChange={(e) => setContactFullName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Contact Phone *</label>
                  <input
                    type="tel"
                    required
                    value={contactPhone}
                    onChange={(e) => {
                      setContactPhone(e.target.value);
                      if (!primaryPhone) setPrimaryPhone(e.target.value);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">TIN Number</label>
                  <input
                    type="text"
                    value={tinNumber}
                    onChange={(e) => setTinNumber(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Address Subcity *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Bole, Kirkos, Yeka"
                    value={subcity}
                    onChange={(e) => setSubcity(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Landmark / Specific Location *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Near Edna Mall, Behind Commercial Bank"
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#00ced1] text-slate-950 font-black cursor-pointer flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{submitting ? '...' : 'Save Client'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
