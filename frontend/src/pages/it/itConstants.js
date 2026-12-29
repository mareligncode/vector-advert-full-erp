export const IT_CATEGORIES = [
  { value: 'hardware', label: 'Hardware' },
  { value: 'software', label: 'Software' },
  { value: 'security', label: 'Security' }
];

export const IT_SUBCATEGORIES_BY_CATEGORY = {
  hardware: [
    { value: 'maintenance', label: 'Maintenance & Repair' },
    { value: 'new_device', label: 'New Device Request' },
    { value: 'return_device', label: 'Return Device' },
    { value: 'disposal', label: 'Equipment Disposal' },
    { value: 'assignment', label: 'Device Assignment' },
    { value: 'transfer', label: 'Device Transfer' },
    { value: 'inventory', label: 'IT Inventory Check' },
    { value: 'warranty', label: 'Warranty Service' },
    { value: 'network_wiring', label: 'Network Wiring' },
    { value: 'regular_checkup', label: 'Regular Checkup' }
  ],
  software: [
    { value: 'bug_fixing', label: 'ERP / Bug Fixing' },
    { value: 'new_system', label: 'New System Request' },
    { value: 'improvement', label: 'System Improvement' },
    { value: 'os_support', label: 'OS Support' },
    { value: 'installation', label: 'Software Installation' },
    { value: 'update', label: 'Software Update' },
    { value: 'monitoring', label: 'System Monitoring' },
    { value: 'backup', label: 'Data Backup' },
    { value: 'integration', label: 'System Integration' },
    { value: 'performance', label: 'Performance Tuning' }
  ],
  security: [
    { value: 'firewall', label: 'Firewall Configuration' },
    { value: 'cctv', label: 'CCTV Service' },
    { value: 'access_control', label: 'Access Control' },
    { value: 'password', label: 'Password & Account Help' },
    { value: 'vpn', label: 'VPN Access' },
    { value: 'security_incident', label: 'Security Incident' },
    { value: 'device_security', label: 'Device Security' },
    { value: 'network_security', label: 'Network Security' },
    { value: 'account_security', label: 'Account Security' },
    { value: 'visitor_access', label: 'Visitor Access' }
  ]
};

export const IT_APPROVAL_REQUIRED_SUBCATEGORIES = new Set([
  'new_device',
  'disposal',
  'transfer',
  'network_wiring',
  'new_system',
  'improvement',
  'integration',
  'installation',
  'firewall',
  'access_control',
  'vpn',
  'account_security',
  'visitor_access'
]);

export const IT_CONFIDENTIAL_SUBCATEGORIES = new Set([
  'firewall',
  'access_control',
  'vpn',
  'security_incident',
  'device_security',
  'network_security',
  'account_security'
]);

export const IT_PRIORITIES = [
  { value: 'low', label: 'Low (72h SLA)' },
  { value: 'medium', label: 'Medium (24h SLA)' },
  { value: 'high', label: 'High (8h SLA)' },
  { value: 'critical', label: 'Critical (2h SLA)' }
];

export const IT_WAITING_REASONS = [
  { value: 'waiting_on_requester', label: 'Waiting on Requester' },
  { value: 'waiting_on_approval', label: 'Waiting on Approval' },
  { value: 'waiting_on_vendor', label: 'Waiting on Vendor' },
  { value: 'waiting_on_parts', label: 'Waiting on Parts' },
  { value: 'scheduled_window', label: 'Scheduled Maintenance Window' }
];

export const IT_ALLOWED_TRANSITIONS = {
  submitted: ['under_review', 'approved', 'rejected', 'assigned', 'cancelled'],
  under_review: ['approved', 'rejected', 'assigned', 'waiting', 'cancelled'],
  approved: ['assigned', 'in_progress', 'waiting', 'cancelled'],
  rejected: [],
  assigned: ['in_progress', 'waiting', 'completed', 'cancelled'],
  in_progress: ['waiting', 'completed'],
  waiting: ['assigned', 'in_progress', 'completed', 'cancelled'],
  completed: ['verified', 'in_progress'],
  verified: ['closed', 'in_progress'],
  closed: [],
  cancelled: []
};

export const IT_STATUS_STYLES = {
  submitted: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
  under_review: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
  approved: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  rejected: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
  assigned: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
  in_progress: 'bg-[#00ced1]/15 text-[#008182] dark:text-[#00ced1]',
  waiting: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  completed: 'bg-teal-500/15 text-teal-600 dark:text-teal-400',
  verified: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300',
  closed: 'bg-slate-200/80 text-slate-600 dark:bg-slate-800/80 dark:text-slate-400',
  cancelled: 'bg-rose-500/10 text-rose-500'
};

export const IT_PRIORITY_STYLES = {
  low: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  medium: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
  high: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  critical: 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
};

export const IT_APPROVAL_STYLES = {
  not_required: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
  pending: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  approved: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  rejected: 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
};

export const IT_ASSET_TYPES = [
  'desktop',
  'laptop',
  'monitor',
  'printer',
  'scanner',
  'router',
  'switch',
  'firewall',
  'access_point',
  'server',
  'ups',
  'cctv_camera',
  'nvr_dvr',
  'biometric_access',
  'software_license',
  'peripheral',
  'other'
];

export const IT_ASSET_STATUSES = [
  'in_stock',
  'in_use',
  'maintenance',
  'reserved',
  'returned',
  'disposed'
];

export const IT_ASSET_CONDITIONS = [
  'new',
  'good',
  'fair',
  'needs_repair',
  'damaged',
  'obsolete'
];

export const IT_DISPOSAL_METHODS = [
  'recycled',
  'scrapped',
  'sold',
  'donated',
  'written_off'
];

export const IT_MAINTENANCE_TYPES = [
  'preventive',
  'corrective',
  'regular_checkup',
  'warranty_claim',
  'network_wiring',
  'inspection'
];

export const IT_MAINTENANCE_STATUSES = [
  'scheduled',
  'in_progress',
  'completed',
  'cancelled'
];

export const IT_ASSET_STATUS_STYLES = {
  in_stock: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  in_use: 'bg-[#00ced1]/15 text-[#008182] dark:text-[#00ced1]',
  maintenance: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  reserved: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
  returned: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
  disposed: 'bg-rose-500/15 text-rose-500'
};

export const IT_MAINTENANCE_STATUS_STYLES = {
  scheduled: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
  in_progress: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  completed: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  cancelled: 'bg-rose-500/10 text-rose-500'
};

export const formatITLabel = (value) =>
  String(value || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

export const getSubcategoryLabel = (category, subcategory) => {
  const list = IT_SUBCATEGORIES_BY_CATEGORY[category] || [];
  const found = list.find((s) => s.value === subcategory);
  return found ? found.label : formatITLabel(subcategory);
};
