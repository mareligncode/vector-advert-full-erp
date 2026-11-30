import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ClipboardList,
  Plus,
  Palette,
  X,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import {
  clientOrderService,
  clientService,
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
  const [loading, setLoading] = useState(true);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [clientId, setClientId] = useState('');
  const [projectTitle, setProjectTitle] = useState('');
  const [orderType, setOrderType] = useState('3d_channel_letters_acrylic');
  const [salesAccountManager, setSalesAccountManager] = useState('');
  const [priority, setPriority] = useState('normal');
  const [estimatedCompletionDate, setEstimatedCompletionDate] = useState('');
  const [itemTitle, setItemTitle] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [widthCm, setWidthCm] = useState(100);
  const [heightCm, setHeightCm] = useState(50);
  const [unitPrice, setUnitPrice] = useState(0);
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
      const [oRes, cRes, eRes] = await Promise.allSettled([
        clientOrderService.getClientOrders({ limit: 100 }),
        clientService.getClients({ limit: 150 }),
        employeeService.getEmployees({ limit: 150, status: 'active' })
      ]);
      if (oRes.status === 'fulfilled' && oRes.value?.success) setOrders(oRes.value.data || []);
      if (cRes.status === 'fulfilled' && cRes.value?.success) setClients(cRes.value.data || []);
      if (eRes.status === 'fulfilled' && eRes.value?.success) {
        const empList = eRes.value.data || [];
        setEmployees(empList);
        if (empList.length > 0) {
          const matched = empList.find((em) => em.user === user?._id || em.email === user?.email);
          setSalesAccountManager(matched ? matched._id : empList[0]._id);
          setDesignerId(empList[0]._id);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError('');
      const qty = Number(quantity) || 1;
      const uPrice = Number(unitPrice) || 0;
      const res = await clientOrderService.createClientOrder({
        clientId,
        projectTitle: projectTitle.trim(),
        orderType,
        priority,
        salesAccountManager: salesAccountManager || undefined,
        estimatedCompletionDate: estimatedCompletionDate || new Date(Date.now() + 7 * 86400000).toISOString(),
        requestedItems: [
          {
            productCategory: orderType,
            itemTitle: (itemTitle || projectTitle).trim(),
            quantity: qty,
            dimensions: {
              widthCm: Number(widthCm) || 10,
              heightCm: Number(heightCm) || 10
            },
            unitPrice: uPrice,
            totalPrice: qty * uPrice
          }
        ]
      });
      if (res.success) {
        setIsCreateOpen(false);
        setProjectTitle('');
        setItemTitle('');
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

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <ClipboardList className="w-6 h-6 text-[#00ced1]" />
            <span>{isAmharic ? 'የደንበኞች የስራ ትዕዛዞች' : 'Client Orders & Job Intake'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {isAmharic
              ? 'የደንበኞችን ትዕዛዝ ይቀበሉ እና ወደ ዲዛይን ስቱዲዮ ያስተላልፉ።'
              : 'Create production orders for clients and route briefs to Design Studio.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsCreateOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-xs font-black shadow-lg shadow-[#00ced1]/20 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{isAmharic ? 'አዲስ ትዕዛዝ ፍጠር' : 'New Client Order'}</span>
        </button>
      </div>

      <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-x-auto">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400">Loading client orders...</div>
        ) : orders.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">No client orders created yet.</div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase font-black text-slate-500">
              <tr>
                <th className="py-3.5 px-4">Order & Project</th>
                <th className="py-3.5 px-4">Client</th>
                <th className="py-3.5 px-4">Category & Due Date</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {orders.map((o) => (
                <tr key={o._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                  <td className="py-3.5 px-4">
                    <div className="font-black text-slate-900 dark:text-white">{o.projectTitle}</div>
                    <div className="text-[11px] font-mono text-[#00ced1] font-bold">{o.orderNumber}</div>
                  </td>
                  <td className="py-3.5 px-4 font-bold">{o.clientId?.displayName || 'Client'}</td>
                  <td className="py-3.5 px-4">
                    <div className="capitalize">{o.orderType?.replace(/_/g, ' ')}</div>
                    <div className="text-[11px] text-slate-400">
                      Due: {new Date(o.estimatedCompletionDate).toLocaleDateString()}
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <StatusBadge status={o.status} />
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => setAssignTarget(o)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#00ced1]/10 text-[#00ced1] font-bold cursor-pointer"
                    >
                      <Palette className="w-3.5 h-3.5" />
                      <span>Send to Design</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Create Order Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-black text-base text-slate-900 dark:text-white">Create Client Order</h2>
              <button type="button" onClick={() => setIsCreateOpen(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-4 text-xs">
              {error && (
                <div className="p-3 rounded-xl bg-rose-500/10 text-rose-500 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Client *</label>
                  <select
                    required
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  >
                    <option value="">-- Select Client --</option>
                    {clients.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.displayName} ({c.clientCode})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Project Title *</label>
                  <input
                    type="text"
                    required
                    value={projectTitle}
                    onChange={(e) => setProjectTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">Account Manager (Sales Rep) *</label>
                <select
                  required
                  value={salesAccountManager}
                  onChange={(e) => setSalesAccountManager(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                >
                  <option value="">-- Select Account Manager --</option>
                  {employees.map((e) => (
                    <option key={e._id} value={e._id}>
                      {[e.name?.first, e.name?.last].filter(Boolean).join(' ') || e.email} ({e.employeeNumber || 'EMP'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold mb-1">Product Category</label>
                  <select
                    value={orderType}
                    onChange={(e) => setOrderType(e.target.value)}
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
                  <label className="block font-bold mb-1">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  >
                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Est. Completion *</label>
                  <input
                    type="date"
                    required
                    value={estimatedCompletionDate}
                    onChange={(e) => setEstimatedCompletionDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="block font-bold mb-1">Qty *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Width (cm)</label>
                  <input
                    type="number"
                    min="0"
                    value={widthCm}
                    onChange={(e) => setWidthCm(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Height (cm)</label>
                  <input
                    type="number"
                    min="0"
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Unit Price</label>
                  <input
                    type="number"
                    min="0"
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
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
                  <span>{submitting ? '...' : 'Create Order'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Design Modal */}
      {assignTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-black text-base text-slate-900 dark:text-white">Assign to Design Studio</h2>
              <button type="button" onClick={() => setAssignTarget(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAssignDesign} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold mb-1">Brief Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 3D Channel Letters Daylight Render"
                  value={briefTitle}
                  onChange={(e) => setBriefTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Designer *</label>
                <select
                  required
                  value={designerId}
                  onChange={(e) => setDesignerId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                >
                  <option value="">-- Select Designer --</option>
                  {employees.map((e) => (
                    <option key={e._id} value={e._id}>
                      {[e.name?.first, e.name?.last].filter(Boolean).join(' ')} ({e.department})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Design Brief *</label>
                <textarea
                  rows={3}
                  required
                  value={designBrief}
                  onChange={(e) => setDesignBrief(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] resize-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAssignTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#00ced1] text-slate-950 font-black cursor-pointer"
                >
                  Assign Design Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
