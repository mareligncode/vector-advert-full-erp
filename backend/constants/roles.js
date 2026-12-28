export const ROLES = {
  // Core Vector Advert ERP Roles
  CEO: 'ceo', // Chief Executive Officer (Top Admin / System Authority)
  CAO: 'cao', // Chief Administrative Officer
  COO: 'coo', // Chief Operating Officer
  HR_MANAGER: 'hrmanager', // Human Resources Manager
  FINANCE: 'finance', // Finance & Accounting Lead
  PURCHASING: 'purchasing', // Procurement & Purchasing Lead
  STOREKEEPER: 'storekeeper', // Inventory & Material Storekeeper
  DESIGNER: 'designer', // Graphic & Creative Designer
  FRONTDESK: 'frontdesk', // Front Desk, Leads & Client Intake
  MARKETING_HEAD: 'marketinghead', // Marketing Department Head
  MARKETING_STAFF: 'marketingstaff', // Marketing Staff
  DRIVER: 'driver', // Fleet & Logistics Driver
  EMPLOYEE: 'employee', // Operational & Technical Staff
  INTERN: 'intern', // Interns & Trainees

  // Backward compatibility aliases for existing DB records and tests
  SUPER_ADMIN: 'superadmin',
  HR_OFFICER: 'hrofficer',
  DEPARTMENT_HEAD: 'departmenthead',
  MANAGER: 'manager'
};

// Streamlined active roles list (13 non-redundant roles)
export const ACTIVE_ROLES = [
  ROLES.CEO,
  ROLES.CAO,
  ROLES.COO,
  ROLES.HR_MANAGER,
  ROLES.FINANCE,
  ROLES.PURCHASING,
  ROLES.STOREKEEPER,
  ROLES.DESIGNER,
  ROLES.FRONTDESK,
  ROLES.MARKETING_HEAD,
  ROLES.MARKETING_STAFF,
  ROLES.DRIVER,
  ROLES.EMPLOYEE,
  ROLES.INTERN
];

// All roles accepted in Mongoose schema validation (including legacy)
export const ALL_ROLES = [
  ...ACTIVE_ROLES,
  'superadmin',
  'hrofficer',
  'departmenthead',
  'manager'
];

export const EXECUTIVE_ROLES = [
  ROLES.CEO,
  ROLES.CAO,
  ROLES.COO,
  'superadmin'
];

export const HR_ADMIN_ROLES = [
  ROLES.CEO,
  ROLES.CAO,
  ROLES.HR_MANAGER,
  'superadmin',
  'hrofficer'
];

export const MANAGEMENT_ROLES = [
  ROLES.CEO,
  ROLES.CAO,
  ROLES.HR_MANAGER,
  'superadmin',
  'departmenthead',
  'manager'
];

export const STORE_MARKETING_ROLES = [
  ROLES.STOREKEEPER,
  ROLES.CEO,
  ROLES.CAO,
  ROLES.COO,
  ROLES.MARKETING_HEAD,
  ROLES.MARKETING_STAFF,
  'superadmin'
];

// Fleet & Driver Management Authority: ALL management handled by CAO (and CEO/superadmin)
export const FLEET_ADMIN_ROLES = [
  ROLES.CEO,
  ROLES.CAO,
  'superadmin'
];

export const FLEET_DRIVER_ROLES = [
  ROLES.DRIVER,
  ...FLEET_ADMIN_ROLES
];

export const ACCOUNT_STATUS = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
  SUSPENDED: 'suspended',
  PENDING: 'pending'
};

/**
 * Hierarchical Registration Permissions:
 * - CEO: Top Admin / Superadmin, can register all active enterprise roles
 * - CAO: Can register administrative leads (HR Manager, Finance, Purchasing, Storekeeper, Front Desk)
 * - COO: Can register operational staff (Designer, Employee, Intern)
 * - HR Manager: Can register staff & interns (Employee, Intern, Designer)
 */
export const ROLE_REGISTRATION_PERMISSIONS = {
  [ROLES.CEO]: ACTIVE_ROLES,
  'superadmin': ACTIVE_ROLES,
  [ROLES.CAO]: [
    ROLES.HR_MANAGER,
    ROLES.FINANCE,
    ROLES.PURCHASING,
    ROLES.STOREKEEPER,
    ROLES.DRIVER
  ],
  [ROLES.COO]: [
    ROLES.DESIGNER,
    ROLES.FRONTDESK,
    ROLES.MARKETING_HEAD,
    ROLES.MARKETING_STAFF,
    ROLES.EMPLOYEE,
    ROLES.INTERN
  ],
  [ROLES.HR_MANAGER]: [
    ROLES.EMPLOYEE,
    ROLES.INTERN,
    ROLES.DESIGNER,
    ROLES.FRONTDESK,
    ROLES.MARKETING_HEAD,
    ROLES.MARKETING_STAFF,
    ROLES.DRIVER
  ],
  'hrofficer': [
    ROLES.EMPLOYEE,
    ROLES.INTERN,
    ROLES.MARKETING_STAFF
  ]
};

/**
 * Get all roles that a given set of user roles is allowed to register
 * @param {string[]} userRoles - Array of roles held by the registering user
 * @returns {string[]} Array of distinct roles the user is permitted to create
 */
export const getAllowedRegistrationRoles = (userRoles) => {
  if (!userRoles || !Array.isArray(userRoles)) return [];
  const allowedSet = new Set();
  for (const role of userRoles) {
    const permissions = ROLE_REGISTRATION_PERMISSIONS[role];
    if (permissions && Array.isArray(permissions)) {
      permissions.forEach((r) => allowedSet.add(r));
    }
  }
  return Array.from(allowedSet);
};


