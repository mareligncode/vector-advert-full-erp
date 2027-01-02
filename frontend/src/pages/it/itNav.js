import {
  ClipboardList,
  Inbox,
  CheckSquare,
  Laptop,
  Wrench,
  BarChart3,
  ShieldAlert
} from 'lucide-react';
import {
  ALL_ROLES,
  IT_TEAM_ROLES,
  IT_APPROVER_ROLES,
  IT_SECURITY_ROLES
} from '../../utils/rbac';

export const IT_NAV_ITEMS = [
  {
    key: 'overview',
    to: '/it',
    end: true,
    label: 'Overview',
    icon: BarChart3,
    allowedRoles: [...IT_TEAM_ROLES, ...IT_APPROVER_ROLES]
  },
  {
    key: 'myRequests',
    to: '/it/requests',
    label: 'My Requests',
    icon: ClipboardList,
    allowedRoles: ALL_ROLES
  },
  {
    key: 'queue',
    to: '/it/queue',
    label: 'Service Queue',
    icon: Inbox,
    allowedRoles: IT_TEAM_ROLES
  },
  {
    key: 'approvals',
    to: '/it/approvals',
    label: 'Approvals',
    icon: CheckSquare,
    allowedRoles: IT_APPROVER_ROLES
  },
  {
    key: 'assets',
    to: '/it/assets',
    label: 'IT Assets',
    icon: Laptop,
    allowedRoles: IT_TEAM_ROLES
  },
  {
    key: 'maintenance',
    to: '/it/maintenance',
    label: 'Maintenance',
    icon: Wrench,
    allowedRoles: IT_TEAM_ROLES
  },
  {
    key: 'audit',
    to: '/it/audit-logs',
    label: 'Audit Logs',
    icon: ShieldAlert,
    allowedRoles: [...IT_APPROVER_ROLES, ...IT_SECURITY_ROLES]
  }
];
