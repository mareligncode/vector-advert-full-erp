import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from './AuthContext';
import { CommunicationContext } from './communicationContextObject';
import communicationService from '../services/communicationService';

const EMPTY_COUNTS = {
  unreadNotifications: 0,
  unreadMessages: 0,
  overdueReminders: 0,
  todayReminders: 0,
  dueReminders: 0,
  pinnedNotes: 0,
  todayEvents: 0
};

export function CommunicationProvider({ children }) {
  const { isAuthenticated, user } = useAuth();
  const [counts, setCounts] = useState(EMPTY_COUNTS);
  const [recentNotifications, setRecentNotifications] = useState([]);
  const [dueReminders, setDueReminders] = useState([]);
  const [lastEvent, setLastEvent] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(false);

  const sinceRef = useRef(new Date().toISOString());

  const refreshSummary = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      setLoadingSummary(true);
      const res = await communicationService.getDashboard();
      if (res?.success && res.data) {
        setCounts(res.data.counts || EMPTY_COUNTS);
        setRecentNotifications(res.data.recentNotifications || []);
        setDueReminders(res.data.dueReminders || []);
      }
    } catch {
      // Silently ignore background refresh failures
    } finally {
      setLoadingSummary(false);
    }
  }, [isAuthenticated]);

  const markNotificationRead = useCallback(async (id) => {
    const res = await communicationService.markNotificationRead(id);
    if (res?.success) {
      await refreshSummary();
    }
    return res;
  }, [refreshSummary]);

  const markAllNotificationsRead = useCallback(async (category) => {
    const res = await communicationService.markAllNotificationsRead(category);
    if (res?.success) {
      await refreshSummary();
    }
    return res;
  }, [refreshSummary]);

  // Single HTTP Long-Polling loop (one connection per authenticated browser tab)
  useEffect(() => {
    if (!isAuthenticated || !user?._id) {
      return undefined;
    }

    let cancelled = false;
    const controller = new AbortController();
    sinceRef.current = new Date().toISOString();

    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    const run = async () => {
      await refreshSummary();

      let backoffMs = 2000;
      while (!cancelled) {
        try {
          const res = await communicationService.pollEvents(sinceRef.current, controller.signal);
          if (cancelled) break;
          backoffMs = 2000;

          const events = res?.data?.events || [];
          if (res?.data?.serverTime) {
            sinceRef.current = res.data.serverTime;
          }

          if (events.length > 0) {
            setLastEvent({ ...events[events.length - 1], receivedAt: Date.now() });
            await refreshSummary();
          }
        } catch (err) {
          if (cancelled || err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') {
            break;
          }
          await sleep(backoffMs);
          backoffMs = Math.min(30_000, backoffMs * 2);
        }
      }
    };

    run();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [isAuthenticated, user?._id, refreshSummary]);

  return (
    <CommunicationContext.Provider
      value={{
        counts: isAuthenticated ? counts : EMPTY_COUNTS,
        recentNotifications: isAuthenticated ? recentNotifications : [],
        dueReminders: isAuthenticated ? dueReminders : [],
        lastEvent: isAuthenticated ? lastEvent : null,
        loadingSummary,
        refreshSummary,
        markNotificationRead,
        markAllNotificationsRead
      }}
    >
      {children}
    </CommunicationContext.Provider>
  );
}
