import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  UserPlus,
  Building2,
  PhoneCall,
  Compass,
  ClipboardList,
  FileText,
  Receipt,
  CreditCard,
  Banknote,
  Headphones,
  FileSpreadsheet,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { hasAnyRole } from '../../utils/rbac';

export const FRONTDESK_NAV_ITEMS = [
  { key: 'overview', to: '/front-desk', end: true, label: 'Overview', amLabel: 'አጠቃላይ እይታ', icon: LayoutDashboard },
  { key: 'leads', to: '/front-desk/leads', label: 'Leads & Inquiries', amLabel: 'ደንበኛ ፍለጋ (Leads)', icon: UserPlus },
  { key: 'clients', to: '/front-desk/clients', label: 'Clients Directory', amLabel: 'የደንበኞች መዝገብ', icon: Building2 },
  { key: 'followUps', to: '/front-desk/follow-ups', label: 'Follow-Ups', amLabel: 'ክትትሎች', icon: PhoneCall },
  { key: 'siteSurveys', to: '/front-desk/site-surveys', label: 'Site Surveys', amLabel: 'የቦታ ጥናት (Survey)', icon: Compass },
  { key: 'orders', to: '/front-desk/orders', label: 'Client Orders', amLabel: 'የደንበኛ ትዕዛዞች', icon: ClipboardList },
  { key: 'proforma', to: '/front-desk/proforma', label: 'Proforma', amLabel: 'ፕሮፎርማ', icon: FileText },
  { key: 'invoice', to: '/front-desk/invoice', label: 'Invoice', amLabel: 'ደረሰኝ (Invoice)', icon: Receipt },
  { key: 'credit', to: '/front-desk/credit', label: 'Credit', amLabel: 'ብድር (Credit)', icon: CreditCard },
  { key: 'paymentCollection', to: '/front-desk/payment-collection', label: 'Payment Collection', amLabel: 'የክፍያ አሰባሰብ', icon: Banknote },
  { key: 'customerCare', to: '/front-desk/customer-care', label: 'Customer Care', amLabel: 'የደንበኞች አገልግሎት', icon: Headphones },
  { key: 'plans', to: '/front-desk/plans', label: 'Plans', amLabel: 'እቅዶች', icon: FileSpreadsheet }
];

export default function FrontDeskLayout() {
  const { i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();
  const location = useLocation();
  const scrollContainerRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const visibleNavItems = FRONTDESK_NAV_ITEMS.filter(
    (item) => !item.allowedRoles || hasAnyRole(user, item.allowedRoles)
  );

  const checkScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 2);
  }, []);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    checkScroll();
    el.addEventListener('scroll', checkScroll, { passive: true });
    window.addEventListener('resize', checkScroll);
    return () => {
      el.removeEventListener('scroll', checkScroll);
      window.removeEventListener('resize', checkScroll);
    };
  }, [checkScroll]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const activeEl = el.querySelector('a[aria-current="page"]');
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }
    checkScroll();
  }, [location.pathname, checkScroll]);

  const scrollByAmount = (dir) => {
    scrollContainerRef.current?.scrollBy({ left: dir === 'left' ? -240 : 240, behavior: 'smooth' });
  };

  return (
    <div className="flex-1 w-full h-full min-h-0 flex flex-col overflow-hidden bg-slate-50 dark:bg-[#070b12] text-slate-800 dark:text-slate-100 transition-colors duration-200">
      {/* Front Desk Top Tab Bar */}
      <div className="shrink-0 w-full border-b border-slate-200/80 dark:border-slate-800/90 bg-white/95 dark:bg-[#0e1626]/95 backdrop-blur-md z-20 relative">
        <div className="w-full relative flex items-center">
          {canScrollLeft && (
            <div className="absolute left-0 inset-y-0 z-10 flex items-center pl-2 pr-6 bg-gradient-to-r from-white via-white/95 to-transparent dark:from-[#0e1626] dark:via-[#0e1626]/95 pointer-events-none">
              <button
                type="button"
                onClick={() => scrollByAmount('left')}
                className="pointer-events-auto p-1.5 rounded-xl bg-white dark:bg-[#152238] border border-slate-200 dark:border-slate-700 shadow-md cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4 text-[#00ced1]" />
              </button>
            </div>
          )}

          <div
            ref={scrollContainerRef}
            className="w-full overflow-x-auto no-scrollbar scroll-smooth"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          >
            <nav className="flex items-center gap-1 sm:gap-1.5 py-2.5 px-3 sm:px-6 lg:px-8 min-w-max">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-[#00ced1] text-slate-950 shadow-sm'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
                      }`
                    }
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{isAmharic ? item.amLabel : item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {canScrollRight && (
            <div className="absolute right-0 inset-y-0 z-10 flex items-center pr-2 pl-6 bg-gradient-to-l from-white via-white/95 to-transparent dark:from-[#0e1626] dark:via-[#0e1626]/95 pointer-events-none">
              <button
                type="button"
                onClick={() => scrollByAmount('right')}
                className="pointer-events-auto p-1.5 rounded-xl bg-white dark:bg-[#152238] border border-slate-200 dark:border-slate-700 shadow-md cursor-pointer"
              >
                <ChevronRight className="w-4 h-4 text-[#00ced1]" />
              </button>
            </div>
          )}
        </div>
      </div>

      <main className="flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden px-3 sm:px-6 lg:px-8 py-5 sm:py-7">
        <div className="max-w-7xl mx-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
