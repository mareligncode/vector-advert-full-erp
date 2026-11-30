import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Compass,
  Plus,
  MapPin,
  CheckCircle2,
  X,
  AlertCircle,
  ShieldCheck
} from 'lucide-react';
import {
  siteSurveyService,
  leadService,
  clientService
} from '../../services/frontDeskService';
import { employeeService } from '../../services/hrService';
import { useAuth } from '../../context/AuthContext';
import { ROLES, hasAnyRole } from '../../utils/rbac';
import StatusBadge from '../../components/hr/StatusBadge';

export default function SiteSurveyList() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();

  const canApproveSurvey = hasAnyRole(user, [
    ROLES.SUPER_ADMIN,
    ROLES.CEO,
    ROLES.COO,
    ROLES.DEPARTMENT_HEAD,
    ROLES.MANAGER
  ]);

  const [surveys, setSurveys] = useState([]);
  const [leads, setLeads] = useState([]);
  const [clients, setClients] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  // Schedule Modal
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [entityType, setEntityType] = useState('Lead');
  const [entityId, setEntityId] = useState('');
  const [surveyTitle, setSurveyTitle] = useState('');
  const [assignedSurveyor, setAssignedSurveyor] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [subcity, setSubcity] = useState('Bole');
  const [specificLocation, setSpecificLocation] = useState('');
  const [lat, setLat] = useState('9.0054');
  const [lng, setLng] = useState('38.7636');
  const [contactPhone, setContactPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Complete Modal
  const [completeTarget, setCompleteTarget] = useState(null);
  const [widthMeters, setWidthMeters] = useState('');
  const [heightMeters, setHeightMeters] = useState('');
  const [groundHeight, setGroundHeight] = useState('');
  const [wallSurfaceType, setWallSurfaceType] = useState('concrete');
  const [findingsNotes, setFindingsNotes] = useState('');

  const fetchAll = async () => {
    try {
      setLoading(true);
      const [sRes, lRes, cRes, eRes] = await Promise.allSettled([
        siteSurveyService.getSiteSurveys({ limit: 100 }),
        leadService.getLeads({ limit: 100 }),
        clientService.getClients({ limit: 100 }),
        employeeService.getEmployees({ limit: 150, status: 'active' })
      ]);
      if (sRes.status === 'fulfilled' && sRes.value?.success) setSurveys(sRes.value.data || []);
      if (lRes.status === 'fulfilled' && lRes.value?.success) setLeads(lRes.value.data || []);
      if (cRes.status === 'fulfilled' && cRes.value?.success) setClients(cRes.value.data || []);
      if (eRes.status === 'fulfilled' && eRes.value?.success) setEmployees(eRes.value.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handleSchedule = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError('');
      const res = await siteSurveyService.scheduleSiteSurvey({
        targetEntity: { entityType, entityId },
        surveyTitle: surveyTitle.trim(),
        assignedSurveyor,
        scheduledDate,
        siteAddress: {
          city: 'Addis Ababa',
          subcity: subcity.trim(),
          specificLocation: specificLocation.trim(),
          gpsCoordinates: {
            latitude: Number(lat) || 9.0054,
            longitude: Number(lng) || 38.7636
          }
        },
        siteContactPerson: {
          phone: contactPhone.trim()
        }
      });
      if (res.success) {
        setIsScheduleOpen(false);
        setSurveyTitle('');
        fetchAll();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to schedule survey');
    } finally {
      setSubmitting(false);
    }
  };

  const handleComplete = async (e) => {
    e.preventDefault();
    try {
      const res = await siteSurveyService.completeSiteSurvey(completeTarget._id, {
        measurements: {
          facadeWidthMeters: Number(widthMeters),
          facadeHeightMeters: Number(heightMeters),
          installationHeightFromGround: Number(groundHeight) || 0
        },
        wallSurfaceType,
        technicalFindings: findingsNotes
      });
      if (res.success) {
        setCompleteTarget(null);
        fetchAll();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to complete survey');
    }
  };

  const handleApprove = async (id) => {
    try {
      const res = await siteSurveyService.approveSiteSurvey(id, { approvalNotes: 'Approved' });
      if (res.success) fetchAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Approval failed');
    }
  };

  const targetOptions = entityType === 'Lead' ? leads : clients;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Compass className="w-6 h-6 text-[#00ced1]" />
            <span>{isAmharic ? 'የቦታ ጥናት እና ልኬት (Site Surveys)' : 'Site Surveys & Measurements'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {isAmharic
              ? 'ለ3D ምልክቶች እና ለቢልቦርዶች የቦታ ልኬት እና የቴክኒክ ጥናት መርሐግብር ያስይዙ።'
              : 'Schedule surveyors, log facade dimensions, and approve site readiness.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsScheduleOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 text-xs font-black shadow-lg shadow-[#00ced1]/20 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{isAmharic ? 'የቦታ ጥናት መድብ' : 'Schedule Site Survey'}</span>
        </button>
      </div>

      <div className="rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-x-auto">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400">Loading site surveys...</div>
        ) : surveys.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">No site surveys scheduled yet.</div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#152238] border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase font-black text-slate-500">
              <tr>
                <th className="py-3.5 px-4">Survey</th>
                <th className="py-3.5 px-4">Location & Date</th>
                <th className="py-3.5 px-4">Measurements</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {surveys.map((s) => (
                <tr key={s._id} className="hover:bg-slate-50/70 dark:hover:bg-[#152238]/50">
                  <td className="py-3.5 px-4">
                    <div className="font-black text-slate-900 dark:text-white">{s.surveyTitle}</div>
                    <div className="text-[11px] text-[#00ced1] font-mono font-bold">{s.surveyCode}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-bold flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-slate-400" />
                      <span>{s.siteAddress?.subcity}</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {new Date(s.scheduledDate).toLocaleDateString()}
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    {s.measurements?.facadeWidthMeters ? (
                      <span className="font-bold">
                        {s.measurements.facadeWidthMeters}m × {s.measurements.facadeHeightMeters}m
                      </span>
                    ) : (
                      <span className="text-slate-400">Pending</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <StatusBadge status={s.status} />
                  </td>
                  <td className="py-3.5 px-4 text-right space-x-1">
                    {s.status === 'scheduled' && (
                      <button
                        type="button"
                        onClick={() => setCompleteTarget(s)}
                        className="px-2.5 py-1 rounded-lg bg-[#00ced1]/10 text-[#00ced1] font-bold cursor-pointer"
                      >
                        Log Measurements
                      </button>
                    )}
                    {s.status === 'completed' && !s.approvedAt && canApproveSurvey && (
                      <button
                        type="button"
                        onClick={() => handleApprove(s._id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500 text-white font-bold cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Schedule Modal */}
      {isScheduleOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-[#152238]/50">
              <h2 className="font-black text-base text-slate-900 dark:text-white">Schedule Site Survey</h2>
              <button type="button" onClick={() => setIsScheduleOpen(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSchedule} className="p-6 space-y-4 text-xs">
              {error && (
                <div className="p-3 rounded-xl bg-rose-500/10 text-rose-500 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Target Type</label>
                  <select
                    value={entityType}
                    onChange={(e) => {
                      setEntityType(e.target.value);
                      setEntityId('');
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  >
                    <option value="Lead">Lead</option>
                    <option value="Client">Client</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Select {entityType} *</label>
                  <select
                    required
                    value={entityId}
                    onChange={(e) => setEntityId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  >
                    <option value="">-- Select --</option>
                    {targetOptions.map((item) => (
                      <option key={item._id} value={item._id}>
                        {item.name || item.displayName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">Survey Title *</label>
                <input
                  type="text"
                  required
                  value={surveyTitle}
                  onChange={(e) => setSurveyTitle(e.target.value)}
                  placeholder="e.g. Rooftop Pylon & Facade Measurement"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Assigned Surveyor *</label>
                  <select
                    required
                    value={assignedSurveyor}
                    onChange={(e) => setAssignedSurveyor(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  >
                    <option value="">-- Select Staff --</option>
                    {employees.map((e) => (
                      <option key={e._id} value={e._id}>
                        {[e.name?.first, e.name?.last].filter(Boolean).join(' ')}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Scheduled Date *</label>
                  <input
                    type="date"
                    required
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Subcity *</label>
                  <input
                    type="text"
                    required
                    value={subcity}
                    onChange={(e) => setSubcity(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Site Contact Phone *</label>
                  <input
                    type="tel"
                    required
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsScheduleOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#00ced1] text-slate-950 font-black cursor-pointer"
                >
                  {submitting ? '...' : 'Schedule Survey'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Complete Measurements Modal */}
      {completeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-black text-base text-slate-900 dark:text-white">Complete Site Survey</h2>
              <button type="button" onClick={() => setCompleteTarget(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleComplete} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold mb-1">Width (m) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={widthMeters}
                    onChange={(e) => setWidthMeters(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Height (m) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={heightMeters}
                    onChange={(e) => setHeightMeters(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Elevation (m)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={groundHeight}
                    onChange={(e) => setGroundHeight(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">Wall Surface Type *</label>
                <select
                  value={wallSurfaceType}
                  onChange={(e) => setWallSurfaceType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238]"
                >
                  <option value="concrete">Concrete</option>
                  <option value="brick_masonry">Brick Masonry</option>
                  <option value="steel_structure">Steel Structure</option>
                  <option value="glass_curtain_wall">Glass Curtain Wall</option>
                  <option value="alucobond_acp">Alucobond (ACP)</option>
                  <option value="corrugated_sheet_metal">Corrugated Sheet Metal</option>
                  <option value="timber_wood">Timber Wood</option>
                  <option value="plasterboard_gypsum">Plasterboard Gypsum</option>
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1">Technical Findings</label>
                <textarea
                  rows={3}
                  value={findingsNotes}
                  onChange={(e) => setFindingsNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] resize-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCompleteTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-500 text-white font-black cursor-pointer"
                >
                  Save Measurements
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
