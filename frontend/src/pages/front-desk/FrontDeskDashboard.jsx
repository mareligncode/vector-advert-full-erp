import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Headphones,
  UserPlus,
  Building2,
  PhoneCall,
  Compass,
  ClipboardList,
  ArrowRight,
  TrendingUp
} from 'lucide-react';
import {
  leadService,
  clientService,
  followUpService,
  siteSurveyService,
  clientOrderService
} from '../../services/frontDeskService';
import StatusBadge from '../../components/hr/StatusBadge';
import { DonutChart, GradientBarChart } from '../../components/common/DashboardCharts';

export default function FrontDeskDashboard() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [leads, setLeads] = useState([]);
  const [clients, setClients] = useState([]);
  const [followUps, setFollowUps] = useState([]);
  const [surveys, setSurveys] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadSummary = async () => {
      try {
        setLoading(true);
        const [lRes, cRes, fRes, sRes, oRes] = await Promise.allSettled([
          leadService.getLeads({ limit: 50 }),
          clientService.getClients({ limit: 50 }),
          followUpService.getFollowUps({ limit: 50 }),
          siteSurveyService.getSiteSurveys({ limit: 50 }),
          clientOrderService.getClientOrders({ limit: 50 })
        ]);
        if (lRes.status === 'fulfilled' && lRes.value?.success) setLeads(lRes.value.data || []);
        if (cRes.status === 'fulfilled' && cRes.value?.success) setClients(cRes.value.data || []);
        if (fRes.status === 'fulfilled' && fRes.value?.success) setFollowUps(fRes.value.data || []);
        if (sRes.status === 'fulfilled' && sRes.value?.success) setSurveys(sRes.value.data || []);
        if (oRes.status === 'fulfilled' && oRes.value?.success) setOrders(oRes.value.data || []);
      } finally {
        setLoading(false);
      }
    };
    loadSummary();
  }, []);

  const cards = [
    {
      title: isAmharic ? 'አዳዲስ ደንበኞች (Leads)' : 'Active Leads',
      count: leads.length,
      sub: `${leads.filter((l) => l.status === 'new').length} ${isAmharic ? 'አዲስ' : 'new'}`,
      to: '/front-desk/leads',
      icon: UserPlus,
      color: 'text-[#00ced1] bg-[#00ced1]/15'
    },
    {
      title: isAmharic ? 'የተመዘገቡ ደንበኞች' : 'Registered Clients',
      count: clients.length,
      sub: isAmharic ? 'ንቁ የደንበኛ መዝገቦች' : 'Active accounts',
      to: '/front-desk/clients',
      icon: Building2,
      color: 'text-blue-500 bg-blue-500/15'
    },
    {
      title: isAmharic ? 'የቦታ ጥናቶች (Surveys)' : 'Site Surveys',
      count: surveys.length,
      sub: `${surveys.filter((s) => s.status === 'scheduled').length} ${isAmharic ? 'የተቀጠሩ' : 'scheduled'}`,
      to: '/front-desk/site-surveys',
      icon: Compass,
      color: 'text-amber-500 bg-amber-500/15'
    },
    {
      title: isAmharic ? 'የደንበኛ ትዕዛዞች' : 'Client Orders',
      count: orders.length,
      sub: `${followUps.length} ${isAmharic ? 'ክትትሎች' : 'follow-ups'}`,
      to: '/front-desk/orders',
      icon: ClipboardList,
      color: 'text-emerald-500 bg-emerald-500/15'
    }
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Banner */}
      <div className="p-6 rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#00ced1]/15 text-[#00ced1] flex items-center justify-center shrink-0">
            <Headphones className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
              {isAmharic ? 'የፊት ጠረጴዛ እና የደንበኛ መቀበያ' : 'Front Desk & Client Intake'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {isAmharic
                ? 'ደንበኞችን፣ የቦታ ጥናቶችን፣ ክትትሎችን እና የስራ ትዕዛዞችን ከመነሻ እስከ ዲዛይን ያስተዳድሩ።'
                : 'Manage leads, client onboarding, follow-ups, site surveys, and order intake.'}
            </p>
          </div>
        </div>
        <Link
          to="/front-desk/leads"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 font-black text-xs shadow-lg shadow-[#00ced1]/20 self-start sm:self-auto"
        >
          <UserPlus className="w-4 h-4" />
          <span>{isAmharic ? 'አዲስ ደንበኛ መዝግብ' : 'New Lead Intake'}</span>
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.to}
              to={c.to}
              className="p-5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 hover:border-[#00ced1]/50 transition-all shadow-xs group"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">{c.title}</span>
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${c.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                {loading ? '—' : c.count}
              </div>
              <div className="text-[11px] text-slate-400 mt-1 flex items-center justify-between">
                <span>{c.sub}</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#00ced1] opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Visual Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <DonutChart
          title={isAmharic ? 'የደንበኞች (Leads) ሁኔታ ስርጭት' : 'Lead Pipeline Status'}
          subtitle={isAmharic ? 'በየደረጃው ያሉ ደንበኞች' : 'Active leads grouped by qualification stage'}
          centerLabel={isAmharic ? 'ጠቅላላ' : 'Leads'}
          data={[
            { label: isAmharic ? 'አዲስ' : 'New', value: leads.filter((l) => l.status === 'new').length, color: '#3b82f6' },
            { label: isAmharic ? 'የተገናኙ' : 'Contacted', value: leads.filter((l) => l.status === 'contacted').length, color: '#eab308' },
            { label: isAmharic ? 'ብቁ' : 'Qualified', value: leads.filter((l) => l.status === 'qualified').length, color: '#a855f7' },
            { label: isAmharic ? 'የተቀየሩ' : 'Converted', value: leads.filter((l) => l.status === 'converted').length, color: '#22c55e' },
            {
              label: isAmharic ? 'ሌላ' : 'Other',
              value: leads.filter((l) => !['new', 'contacted', 'qualified', 'converted'].includes(l.status)).length,
              color: '#ef4444'
            }
          ]}
        />

        <GradientBarChart
          title={isAmharic ? 'የፊት ጠረጴዛ የስራ ፍሰት' : 'Client Intake Funnel'}
          subtitle={isAmharic ? 'ከመጀመሪያ ጥያቄ እስከ ትዕዛዝ' : 'Volume across front desk intake stages'}
          orientation="vertical"
          data={[
            { label: isAmharic ? 'Leads' : 'Leads', value: leads.length, color: '#ef4444' },
            { label: isAmharic ? 'ክትትሎች' : 'Follow-ups', value: followUps.length, color: '#eab308' },
            { label: isAmharic ? 'ጥናቶች' : 'Surveys', value: surveys.length, color: '#3b82f6' },
            { label: isAmharic ? 'ደንበኞች' : 'Clients', value: clients.length, color: '#a855f7' },
            { label: isAmharic ? 'ትዕዛዞች' : 'Orders', value: orders.length, color: '#22c55e' }
          ]}
        />
      </div>

      {/* Recent Leads & Surveys */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#00ced1]" />
              <span>{isAmharic ? 'የቅርብ ጊዜ ደንበኞች (Leads)' : 'Recent Leads'}</span>
            </h2>
            <Link to="/front-desk/leads" className="text-xs font-bold text-[#00ced1] hover:underline">
              {isAmharic ? 'ሁሉንም ይመልከቱ' : 'View All'}
            </Link>
          </div>
          {leads.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              {isAmharic ? 'ምንም የተመዘገበ Lead የለም።' : 'No leads recorded yet.'}
            </p>
          ) : (
            <div className="space-y-2">
              {leads.slice(0, 5).map((l) => (
                <div
                  key={l._id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#152238] flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">
                      {l.name} {l.companyName ? `(${l.companyName})` : ''}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {l.leadNumber} • {l.phone?.primary}
                    </div>
                  </div>
                  <StatusBadge status={l.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200/90 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Compass className="w-4 h-4 text-amber-500" />
              <span>{isAmharic ? 'የቅርብ ጊዜ የቦታ ጥናቶች' : 'Recent Site Surveys'}</span>
            </h2>
            <Link to="/front-desk/site-surveys" className="text-xs font-bold text-[#00ced1] hover:underline">
              {isAmharic ? 'ሁሉንም ይመልከቱ' : 'View All'}
            </Link>
          </div>
          {surveys.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              {isAmharic ? 'ምንም የቦታ ጥናት የለም።' : 'No site surveys scheduled yet.'}
            </p>
          ) : (
            <div className="space-y-2">
              {surveys.slice(0, 5).map((s) => (
                <div
                  key={s._id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#152238] flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">{s.surveyTitle}</div>
                    <div className="text-[11px] text-slate-400">
                      {s.surveyCode} • {s.siteAddress?.subcity} •{' '}
                      {new Date(s.scheduledDate).toLocaleDateString()}
                    </div>
                  </div>
                  <StatusBadge status={s.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
