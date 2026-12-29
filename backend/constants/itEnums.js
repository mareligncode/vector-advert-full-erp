export const IT_CATEGORY_ENUM = ['hardware', 'software', 'security'];

export const IT_SUBCATEGORIES_BY_CATEGORY = {
  hardware: [
    'maintenance',
    'new_device',
    'return_device',
    'disposal',
    'assignment',
    'transfer',
    'inventory',
    'warranty',
    'network_wiring',
    'regular_checkup'
  ],
  software: [
    'bug_fixing',
    'new_system',
    'improvement',
    'os_support',
    'installation',
    'update',
    'monitoring',
    'backup',
    'integration',
    'performance'
  ],
  security: [
    'firewall',
    'cctv',
    'access_control',
    'password',
    'vpn',
    'security_incident',
    'device_security',
    'network_security',
    'account_security',
    'visitor_access'
  ]
};

export const IT_SUBCATEGORY_ENUM = Object.values(IT_SUBCATEGORIES_BY_CATEGORY).flat();

export const isValidITCategorySubcategory = (category, subcategory) => {
  const allowed = IT_SUBCATEGORIES_BY_CATEGORY[category];
  return Array.isArray(allowed) && allowed.includes(subcategory);
};

export const IT_PRIORITY_ENUM = ['low', 'medium', 'high', 'critical'];

export const IT_SLA_HOURS_BY_PRIORITY = {
  low: 72,
  medium: 24,
  high: 8,
  critical: 2
};

export const IT_REQUEST_STATUS_ENUM = [
  'submitted',
  'under_review',
  'approved',
  'rejected',
  'assigned',
  'in_progress',
  'waiting',
  'completed',
  'verified',
  'closed',
  'cancelled'
];

export const IT_APPROVAL_STATUS_ENUM = ['not_required', 'pending', 'approved', 'rejected'];

export const IT_WAITING_REASON_ENUM = [
  'waiting_on_requester',
  'waiting_on_approval',
  'waiting_on_vendor',
  'waiting_on_parts',
  'scheduled_window'
];

export const IT_SECURITY_CLASSIFICATION_ENUM = ['standard', 'restricted', 'critical_incident'];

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

export const IT_ASSET_TYPE_ENUM = [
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

export const IT_ASSET_STATUS_ENUM = [
  'in_stock',
  'in_use',
  'maintenance',
  'reserved',
  'returned',
  'disposed'
];

export const IT_ASSET_CONDITION_ENUM = [
  'new',
  'good',
  'fair',
  'needs_repair',
  'damaged',
  'obsolete'
];

export const IT_ASSET_HISTORY_ACTION_ENUM = ['assigned', 'transferred', 'returned', 'disposed'];

export const IT_DISPOSAL_METHOD_ENUM = ['recycled', 'scrapped', 'sold', 'donated', 'written_off'];

export const IT_MAINTENANCE_TYPE_ENUM = [
  'preventive',
  'corrective',
  'regular_checkup',
  'warranty_claim',
  'network_wiring',
  'inspection'
];

export const IT_MAINTENANCE_STATUS_ENUM = ['scheduled', 'in_progress', 'completed', 'cancelled'];

export const IT_AUDIT_ENTITY_TYPE_ENUM = [
  'ITServiceRequest',
  'ITAsset',
  'ITAssetMaintenance'
];
