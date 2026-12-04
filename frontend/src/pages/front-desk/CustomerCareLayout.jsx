import React from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MessageSquare, AlertTriangle, ShieldCheck } from 'lucide-react';

const CUSTOMER_CARE_TABS = [
  {
    key: 'feedback',
    to: '/front-desk/customer-care',
    end: true,
    label: 'Feedback',
    amLabel: 'አስተያየት',
    icon: MessageSquare
  },
  {
    key: 'complaint',
    to: '/front-desk/customer-care/complaint',
    label: 'Complaint',
    amLabel: 'ቅሬታ',
    icon: AlertTriangle
  },
  {
    key: 'warranty',
    to: '/front-desk/customer-care/warranty',
    label: 'Warranty',
    amLabel: 'ዋስትና',
    icon: ShieldCheck
  }
];

export default function CustomerCareLayout() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  return (
    <div className="space-y-6">
      {/* Customer Care Sub-Topbar */}
      <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-[#0e1626] border border-slate-200/80 dark:border-slate-800/90 w-fit overflow-x-auto max-w-full">
        {CUSTOMER_CARE_TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#00ced1] text-slate-950 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
                }`
              }
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{isAmharic ? tab.amLabel : tab.label}</span>
            </NavLink>
          );
        })}
      </div>

      <Outlet />
    </div>
  );
}
