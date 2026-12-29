import { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Pencil, Trash2, X, Check, Ban, RotateCcw, Paperclip, UploadCloud, Banknote } from 'lucide-react';
import { fleetService } from '../../services/fleetService';
import { evidenceService } from '../../services/hrService';
import { FLEET_RESOURCES } from './fleetConfigs';
import { useAuth } from '../../context/AuthContext';
import { canManageFleet, canAccessDriverOps, getEmployeeFullName } from '../../utils/rbac';
import EvidenceDrawer from '../../components/common/EvidenceDrawer';

const isFieldVisible = (field, form) => {
  if (!field.visibleWhen) return true;
  const { field: depField, value } = field.visibleWhen;
  return Array.isArray(value) ? value.includes(form[depField]) : form[depField] === value;
};

const getNestedValue = (obj, path) =>
  path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);

const setNestedValue = (obj, path, value) => {
  const parts = path.split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i += 1) {
    if (!cur[parts[i]] || typeof cur[parts[i]] !== 'object') cur[parts[i]] = {};
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = value;
};

const BADGE_STYLE = {
  available: 'bg-emerald-500/15 text-emerald-500',
  active: 'bg-emerald-500/15 text-emerald-500',
  approved: 'bg-emerald-500/15 text-emerald-500',
  completed: 'bg-emerald-500/15 text-emerald-500',
  delivered: 'bg-emerald-500/15 text-emerald-500',
  paid: 'bg-emerald-500/15 text-emerald-500',
  good: 'bg-emerald-500/15 text-emerald-500',
  closed: 'bg-slate-500/15 text-slate-500',
  pending: 'bg-amber-500/15 text-amber-500',
  unpaid: 'bg-amber-500/15 text-amber-500',
  scheduled: 'bg-indigo-500/15 text-indigo-500',
  assigned: 'bg-cyan-500/15 text-cyan-500',
  in_progress: 'bg-blue-500/15 text-blue-500',
  in_trip: 'bg-blue-500/15 text-blue-500',
  maintenance: 'bg-orange-500/15 text-orange-500',
  rejected: 'bg-rose-500/15 text-rose-500',
  critical: 'bg-rose-500/15 text-rose-500',
  high: 'bg-orange-500/15 text-orange-500',
  suspended: 'bg-rose-500/15 text-rose-500',
  open: 'bg-amber-500/15 text-amber-500',
  returned: 'bg-slate-500/15 text-slate-500',
  cancelled: 'bg-slate-500/15 text-slate-500'
};

export default function FleetCrudPage({ resourceKey }) {
  const { t } = useTranslation();
  const config = FLEET_RESOURCES[resourceKey];
  const { user } = useAuth();
  const isAdmin = canManageFleet(user);
  const isDriverOrAdmin = canAccessDriverOps(user);

  const [rows, setRows] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [evidenceTarget, setEvidenceTarget] = useState(null);
  const [paymentTarget, setPaymentTarget] = useState(null);
  const [paymentForm, setPaymentForm] = useState({ totalamount: '', paymentstatus: 'paid', paidamount: '', paymentdate: '', notes: '' });
  const [uploadFiles, setUploadFiles] = useState([]);
  const [uploadTitle, setUploadTitle] = useState('Driving License / Document');

  const canCreate = !config.readOnly && ((config.adminCreate && isAdmin) || (config.driverCreate && isDriverOrAdmin));
  const canEdit = !config.readOnly && config.adminEdit && isAdmin;
  const canDelete = !config.readOnly && config.adminDelete && isAdmin;

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const svc = fleetService[config.serviceKey];
      const res = await svc.list();
      setRows(res.data || []);

      const refs = [];
      if (config.loadVehicles) refs.push(fleetService.vehicles.list().then((r) => setVehicles(r.data || [])).catch(() => {}));
      if (config.loadDrivers && isAdmin) refs.push(fleetService.drivers.list().then((r) => setDrivers(r.data || [])).catch(() => {}));
      if (config.loadEmployees && isAdmin) refs.push(fleetService.candidateEmployees().then((r) => setEmployees(r.data || [])).catch(() => {}));
      await Promise.all(refs);
    } catch (err) {
      setError(err.response?.data?.message || `Failed to load ${config.title}`);
    } finally {
      setLoading(false);
    }
  }, [config, isAdmin]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    const initial = {};
    for (const f of config.fields) {
      if (f.type === 'select' && f.options?.length) initial[f.name] = f.options[0];
      else if (f.type === 'date') initial[f.name] = new Date().toISOString().slice(0, 10);
      else initial[f.name] = '';
      if (f.allowCustomOther && f.customFieldName) initial[f.customFieldName] = '';
    }
    setForm(initial);
    setUploadFiles([]);
    setUploadTitle('Driving License / Document');
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    const initial = {};
    for (const f of config.fields) {
      let val = f.name.includes('.') ? getNestedValue(row, f.name) : row[f.name];
      if (val && typeof val === 'object' && val._id) val = val._id;
      if (f.type === 'date' && val) val = String(val).slice(0, 10);
      if (f.allowCustomOther && f.options && val && !f.options.includes(val)) {
        initial[f.name] = 'other';
        if (f.customFieldName) initial[f.customFieldName] = val;
      } else {
        initial[f.name] = val ?? '';
        if (f.allowCustomOther && f.customFieldName) {
          const customRaw = f.customFieldName.includes('.') ? getNestedValue(row, f.customFieldName) : row[f.customFieldName];
          initial[f.customFieldName] = customRaw ?? '';
        }
      }
    }
    setForm(initial);
    setUploadFiles([]);
    setUploadTitle('Driving License / Document');
    setModalOpen(true);
  };

  const updateField = (name, value) => {
    setForm((prev) => {
      const updated = { ...prev, [name]: value };
      return typeof config.autoCalculate === 'function' ? config.autoCalculate(updated, name) : updated;
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const payload = {};
      for (const f of config.fields) {
        if (!isFieldVisible(f, form)) continue;
        const val = form[f.name];
        if (val === '' || val === undefined) continue;
        if (f.allowCustomOther && val === 'other') {
          const customVal = (form[f.customFieldName] || '').trim();
          setNestedValue(payload, f.name, customVal || 'other');
          if (f.customFieldName) setNestedValue(payload, f.customFieldName, customVal);
          continue;
        }
        const parsed = f.type === 'number' ? Number(val) : f.booleanValues ? val === 'true' : val;
        setNestedValue(payload, f.name, parsed);
      }
      const svc = fleetService[config.serviceKey];
      const res = editing ? await svc.update(editing._id, payload) : await svc.create(payload);
      const savedId = res?.data?._id || editing?._id;
      if (config.enableDocumentUpload && savedId && uploadFiles.length > 0) {
        await evidenceService.addAttachment(config.entityType, savedId, uploadFiles, {
          title: uploadTitle || 'Driver Document'
        });
      }
      setModalOpen(false);
      setUploadFiles([]);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this record?')) return;
    try {
      await fleetService[config.serviceKey].remove(id);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Delete failed');
    }
  };

  const handleApprove = async (id, status) => {
    try {
      if (config.approvalQueue) {
        await fleetService.approvals.process(id, { status });
      } else {
        await fleetService[config.serviceKey].review(id, { approvalstatus: status });
      }
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Action failed');
    }
  };

  const handleReturn = async (id) => {
    try {
      await fleetService.assignments.returnVehicle(id, { returncondition: 'good' });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Return failed');
    }
  };

  const openPayment = (row) => {
    const pc = config.paymentConfig;
    const total = row[pc.totalField] ?? 0;
    const paid = row[pc.paidField] ?? 0;
    setPaymentTarget(row);
    setPaymentForm({
      totalamount: total,
      paymentstatus: row[pc.statusField] || 'unpaid',
      paidamount: paid,
      paymentdate: row.paymentdate ? String(row.paymentdate).slice(0, 10) : new Date().toISOString().slice(0, 10),
      notes: row.notes || ''
    });
  };

  const handleSavePayment = async (e) => {
    e.preventDefault();
    if (!paymentTarget || !config.paymentConfig) return;
    try {
      setSaving(true);
      const pc = config.paymentConfig;
      const totalVal = Number(paymentForm.totalamount) || 0;
      const paidVal =
        paymentForm.paymentstatus === 'paid'
          ? totalVal
          : paymentForm.paymentstatus === 'unpaid'
          ? 0
          : Number(paymentForm.paidamount) || 0;
      const payload = {
        [pc.totalField]: totalVal,
        [pc.paidField]: paidVal,
        [pc.statusField]: paymentForm.paymentstatus,
        paymentdate: paymentForm.paymentdate || undefined,
        notes: paymentForm.notes
      };
      const svc = fleetService[config.serviceKey];
      await svc[pc.method](paymentTarget._id, payload);
      setPaymentTarget(null);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Payment update failed');
    } finally {
      setSaving(false);
    }
  };

  const filtered = rows.filter((r) => {
    if (!search.trim()) return true;
    return JSON.stringify(r).toLowerCase().includes(search.toLowerCase());
  });

  const showActions = canEdit || canDelete || (isAdmin && (config.approveAction || config.approvalQueue || config.returnAction || config.paymentConfig));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-black text-slate-900 dark:text-white">{t(`fleet.resources.${config.key}.title`, config.title)}</h1>
          <p className="text-xs text-slate-500">{t(`fleet.resources.${config.key}.subtitle`, config.subtitle)}</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('fleet.common.search')}
            className="px-3 py-1.5 rounded-xl text-xs bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
          />
          {canCreate && (
            <button type="button" onClick={openCreate} className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-[#020617] text-xs font-black cursor-pointer">
              <Plus className="w-4 h-4" />{t('fleet.common.add')}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')}><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      <div className="rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238]/60 text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr className="text-left">
                {config.columns.map((col) => (
                  <th key={col.key} className="py-3 px-3">{col.label}</th>
                ))}
                {config.entityType && <th className="py-3 px-3">{t('fleet.common.evidence')}</th>}
                {showActions && <th className="py-3 px-3 text-right">{t('fleet.common.actions')}</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={config.columns.length + 2} className="py-10 text-center text-slate-500">{t('fleet.common.loading')}</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={config.columns.length + 2} className="py-10 text-center text-slate-500">{t('fleet.common.noRecords')}</td></tr>
              ) : (
                filtered.map((row) => (
                  <tr key={row._id} className="border-b border-slate-100 dark:border-slate-800/60 hover:bg-slate-50/50 dark:hover:bg-[#152238]/30">
                    {config.columns.map((col) => {
                      const raw = col.render ? col.render(row) : row[col.key];
                      if (col.isCode) {
                        return <td key={col.key} className="py-3 px-3 font-bold text-[#008182] dark:text-[#00ced1]">{raw || '-'}</td>;
                      }
                      if (col.isBadge) {
                        const st = String(raw || '').toLowerCase();
                        return (
                          <td key={col.key} className="py-3 px-3">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${BADGE_STYLE[st] || 'bg-slate-500/15 text-slate-500'}`}>
                              {t(`fleet.status.${st}`, String(raw || '-').replace('_', ' '))}
                            </span>
                          </td>
                        );
                      }
                      return <td key={col.key} className="py-3 px-3">{raw ?? '-'}</td>;
                    })}
                    {config.entityType && (
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => setEvidenceTarget(row)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-[#152238] hover:bg-[#00ced1]/15 text-slate-600 dark:text-slate-300 hover:text-[#008182] dark:hover:text-[#00ced1] text-[11px] font-bold transition-colors cursor-pointer"
                          title="Manage attachments (Evidence)"
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                          <span>{row.evidenceCount ?? 0}</span>
                          {row.evidencePendingCount > 0 && (
                            <span className="px-1 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 text-[9px]">
                              {row.evidencePendingCount}
                            </span>
                          )}
                        </button>
                      </td>
                    )}
                    {showActions && (
                      <td className="py-3 px-3 text-right space-x-1 whitespace-nowrap">
                        {isAdmin && (config.approvalQueue || config.approveAction) && row.approvalstatus === 'pending' && (
                          <>
                            <button type="button" onClick={() => handleApprove(row._id, 'approved')} className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-500 cursor-pointer" title="Approve">
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" onClick={() => handleApprove(row._id, 'rejected')} className="p-1.5 rounded-lg bg-rose-500/15 text-rose-500 cursor-pointer" title="Reject">
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        {isAdmin && config.paymentConfig && (
                          <button
                            type="button"
                            onClick={() => openPayment(row)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold hover:bg-emerald-500/25 cursor-pointer"
                            title="Manage Payment"
                          >
                            <Banknote className="w-3.5 h-3.5" />{t('fleet.common.pay')}
                          </button>
                        )}
                        {isAdmin && config.returnAction && row.assignmentstatus === 'active' && (
                          <button type="button" onClick={() => handleReturn(row._id)} className="px-2 py-1 rounded-lg bg-amber-500/15 text-amber-500 font-bold cursor-pointer">
                            <RotateCcw className="w-3 h-3 inline mr-1" />{t('fleet.common.return')}
                          </button>
                        )}
                        {canEdit && (
                          <button type="button" onClick={() => openEdit(row)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer" title="Edit">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDelete && (
                          <button type="button" onClick={() => handleDelete(row._id)} className="p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-500 cursor-pointer" title="Delete">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 p-5 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-base font-black">{editing ? `${t('fleet.common.edit')} ${t(`fleet.resources.${config.key}.title`, config.title)}` : `${t('fleet.common.new')} ${t(`fleet.resources.${config.key}.title`, config.title)}`}</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {config.fields.filter((f) => isFieldVisible(f, form)).map((f) => {
                  const full = f.type === 'textarea';
                  return (
                    <label key={f.name} className={full ? 'sm:col-span-2 block' : 'block'}>
                      <span className="font-bold text-slate-500">{f.label}{f.required ? ' *' : ''}</span>
                      {f.type === 'select' ? (
                        <div className="space-y-2 mt-1">
                          <select required={f.required} value={form[f.name] ?? ''} onChange={(e) => updateField(f.name, e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 capitalize">
                            {f.options.map((opt) => <option key={opt} value={opt}>{opt.replace(/_/g, ' ')}</option>)}
                          </select>
                          {f.allowCustomOther && form[f.name] === 'other' && (
                            <input
                              type="text"
                              required
                              placeholder={`Specify custom ${f.label.toLowerCase()}...`}
                              value={form[f.customFieldName] ?? ''}
                              onChange={(e) => setForm({ ...form, [f.customFieldName]: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0e1626] border border-[#00ced1]/60 focus:border-[#00ced1] outline-none"
                            />
                          )}
                        </div>
                      ) : f.type === 'vehicle_select' ? (
                        <select required={f.required} value={form[f.name] ?? ''} onChange={(e) => setForm({ ...form, [f.name]: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700">
                          <option value="">Select vehicle...</option>
                          {vehicles.map((v) => <option key={v._id} value={v._id}>{v.code} - {v.name} ({v.platnumber})</option>)}
                        </select>
                      ) : f.type === 'driver_select' ? (
                        <select required={f.required} value={form[f.name] ?? ''} onChange={(e) => setForm({ ...form, [f.name]: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700">
                          <option value="">Select driver...</option>
                          {drivers.map((d) => <option key={d._id} value={d._id}>{d.code} - {getEmployeeFullName(d.employee)}</option>)}
                        </select>
                      ) : f.type === 'employee_select' ? (
                        <select required={f.required} value={form[f.name] ?? ''} onChange={(e) => setForm({ ...form, [f.name]: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700">
                          <option value="">Select employee...</option>
                          {employees.map((emp) => <option key={emp._id} value={emp._id}>{emp.employeeNumber} - {getEmployeeFullName(emp)}</option>)}
                        </select>
                      ) : f.type === 'textarea' ? (
                        <textarea rows={2} required={f.required} value={form[f.name] ?? ''} onChange={(e) => setForm({ ...form, [f.name]: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
                      ) : (
                        <input type={f.type || 'text'} step={f.type === 'number' ? 'any' : undefined} required={f.required} value={form[f.name] ?? ''} onChange={(e) => updateField(f.name, e.target.value)} className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700" />
                      )}
                    </label>
                  );
                })}
              </div>
              {config.enableDocumentUpload && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#152238]/70 border border-dashed border-[#00ced1]/50 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-[#008182] dark:text-[#00ced1]">
                    <UploadCloud className="w-4 h-4" />
                    <span>{config.documentUploadLabel || 'Upload Supporting Documents'}</span>
                  </div>
                  <input
                    type="text"
                    placeholder="Document title (e.g., Driving License Front & Back)"
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700"
                  />
                  <input
                    type="file"
                    multiple
                    onChange={(e) => {
                      const incoming = Array.from(e.target.files || []);
                      if (incoming.length > 0) {
                        setUploadFiles((prev) => [...prev, ...incoming]);
                      }
                      e.target.value = '';
                    }}
                    className="w-full text-[11px] file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-[#00ced1]/20 file:text-[#008182] dark:file:text-[#00ced1] file:font-bold file:cursor-pointer"
                  />
                  {uploadFiles.length > 0 && (
                    <div className="space-y-1 pt-1">
                      <div className="text-[10px] font-bold text-slate-500">
                        {uploadFiles.length} new file(s) queued (existing saved documents will be kept):
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {uploadFiles.map((f, idx) => (
                          <span
                            key={`${f.name}-${f.size}-${idx}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 text-[10px]"
                          >
                            <span className="max-w-[160px] truncate">{f.name}</span>
                            <button
                              type="button"
                              onClick={() => setUploadFiles((prev) => prev.filter((_, i) => i !== idx))}
                              className="text-rose-500 hover:text-rose-600 cursor-pointer"
                              title="Remove file"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold cursor-pointer">{t('fleet.common.cancel')}</button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-[#020617] font-black cursor-pointer">
                  {saving ? t('fleet.common.saving') : t('fleet.common.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {paymentTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-700 p-5 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-base font-black flex items-center gap-2">
                <Banknote className="w-5 h-5 text-emerald-500" />
                {t('fleet.common.managePayment')} — {paymentTarget.code}
              </h2>
              <button type="button" onClick={() => setPaymentTarget(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSavePayment} className="space-y-3 text-xs">
              <label className="block">
                <span className="font-bold text-slate-500">Total Amount (ETB)</span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={paymentForm.totalamount}
                  onChange={(e) => setPaymentForm({ ...paymentForm, totalamount: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700"
                />
              </label>
              <label className="block">
                <span className="font-bold text-slate-500">Payment Status</span>
                <select
                  value={paymentForm.paymentstatus}
                  onChange={(e) => {
                    const next = e.target.value;
                    setPaymentForm((prev) => ({
                      ...prev,
                      paymentstatus: next,
                      paidamount: next === 'paid' ? prev.totalamount : next === 'unpaid' ? 0 : prev.paidamount
                    }));
                  }}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700"
                >
                  <option value="unpaid">Unpaid</option>
                  <option value="partial">Partial</option>
                  <option value="paid">Paid</option>
                </select>
              </label>
              {paymentForm.paymentstatus === 'partial' && (
                <label className="block">
                  <span className="font-bold text-slate-500">Paid Amount (ETB)</span>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={paymentForm.paidamount}
                    onChange={(e) => setPaymentForm({ ...paymentForm, paidamount: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700"
                  />
                </label>
              )}
              {paymentForm.paymentstatus !== 'unpaid' && (
                <label className="block">
                  <span className="font-bold text-slate-500">Payment Date</span>
                  <input
                    type="date"
                    value={paymentForm.paymentdate}
                    onChange={(e) => setPaymentForm({ ...paymentForm, paymentdate: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700"
                  />
                </label>
              )}
              <label className="block">
                <span className="font-bold text-slate-500">Payment Notes</span>
                <textarea
                  rows={2}
                  value={paymentForm.notes}
                  onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setPaymentTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold cursor-pointer">{t('fleet.common.cancel')}</button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-black cursor-pointer">
                  {saving ? t('fleet.common.saving') : t('fleet.common.savePayment')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {evidenceTarget && (
        <EvidenceDrawer
          isOpen={Boolean(evidenceTarget)}
          onClose={() => {
            setEvidenceTarget(null);
            load();
          }}
          entityType={config.entityType}
          entityId={evidenceTarget._id}
          entityTitle={`${config.title} — ${evidenceTarget.code || evidenceTarget.name || evidenceTarget.title || evidenceTarget._id}`}
        />
      )}
    </div>
  );
}
