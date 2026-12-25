import { useRef, useState, useEffect, useCallback } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { COMMUNICATION_NAV_ITEMS } from './communicationNav';
import { useCommunication } from '../../hooks/useCommunication';

export default function CommunicationLayout() {
  const { t } = useTranslation();
  const location = useLocation();
  const { counts } = useCommunication();
  const scrollContainerRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 2);
  }, []);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const raf = requestAnimationFrame(checkScroll);
    el.addEventListener('scroll', checkScroll, { passive: true });
    window.addEventListener('resize', checkScroll);
    return () => {
      cancelAnimationFrame(raf);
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
    const raf = requestAnimationFrame(checkScroll);
    return () => cancelAnimationFrame(raf);
  }, [location.pathname, checkScroll]);

  const scrollByAmount = (dir) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 240, behavior: 'smooth' });
  };

  const badgeByKey = {
    notifications: counts.unreadNotifications,
    messages: counts.unreadMessages,
    reminders: counts.dueReminders
  };

  return (
    <div className="flex-1 w-full h-full min-h-0 flex flex-col overflow-hidden bg-slate-50 dark:bg-[#070b12] text-slate-800 dark:text-slate-100 transition-colors duration-200">
      <div className="shrink-0 w-full border-b border-slate-200/80 dark:border-slate-800/90 bg-white/95 dark:bg-[#0e1626]/95 backdrop-blur-md z-20 relative">
        <div className="w-full relative flex items-center">
          {canScrollLeft && (
            <div className="absolute left-0 inset-y-0 z-10 flex items-center pl-2 pr-6 bg-gradient-to-r from-white via-white/95 to-transparent dark:from-[#0e1626] dark:via-[#0e1626]/95 pointer-events-none">
              <button
                type="button"
                onClick={() => scrollByAmount(-1)}
                aria-label="Scroll navigation left"
                className="pointer-events-auto p-1.5 rounded-xl bg-white dark:bg-[#152238] border border-slate-200 dark:border-slate-700 shadow-md hover:border-[#00ced1] transition-colors cursor-pointer"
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
            <nav
              aria-label="Communication navigation"
              className="flex items-center gap-1 sm:gap-1.5 py-2.5 px-3 sm:px-6 lg:px-8 min-w-max"
            >
              {COMMUNICATION_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const badge = badgeByKey[item.key] || 0;
                return (
                  <NavLink
                    key={item.key}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all ${
                        isActive
                          ? 'bg-[#00ced1] text-[#020617] shadow-sm'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{t(`communication.nav.${item.key}`, item.label)}</span>
                        {badge > 0 && (
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none ${
                              isActive
                                ? 'bg-slate-950 text-[#00ced1]'
                                : 'bg-[#00ced1]/15 text-[#008182] dark:text-[#00ced1]'
                            }`}
                          >
                            {badge > 99 ? '99+' : badge}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {canScrollRight && (
            <div className="absolute right-0 inset-y-0 z-10 flex items-center pr-2 pl-6 bg-gradient-to-l from-white via-white/95 to-transparent dark:from-[#0e1626] dark:via-[#0e1626]/95 pointer-events-none">
              <button
                type="button"
                onClick={() => scrollByAmount(1)}
                aria-label="Scroll navigation right"
                className="pointer-events-auto p-1.5 rounded-xl bg-white dark:bg-[#152238] border border-slate-200 dark:border-slate-700 shadow-md hover:border-[#00ced1] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4 text-[#00ced1]" />
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 w-full min-h-0 overflow-y-auto">
        <Outlet />
      </div>
    </div>
  );
}
