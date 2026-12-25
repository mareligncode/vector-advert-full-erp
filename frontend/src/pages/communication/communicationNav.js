import {
  LayoutDashboard,
  StickyNote,
  Bell,
  MessageSquare,
  Calendar,
  AlarmClock
} from 'lucide-react';

export const COMMUNICATION_NAV_ITEMS = [
  { key: 'overview', to: '/communication', end: true, label: 'Dashboard', icon: LayoutDashboard },
  { key: 'notes', to: '/communication/notes', label: 'Note', icon: StickyNote },
  { key: 'notifications', to: '/communication/notifications', label: 'Notification', icon: Bell },
  { key: 'messages', to: '/communication/messages', label: 'Message', icon: MessageSquare },
  { key: 'calendar', to: '/communication/calendar', label: 'Calendar', icon: Calendar },
  { key: 'reminders', to: '/communication/reminders', label: 'Reminder', icon: AlarmClock }
];
