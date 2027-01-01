/**
 * Vector Advert ERP - Role-Based Access Control (RBAC) Definitions & Helpers
 * Streamlined 11 Core Enterprise Roles
 * - Executive Leadership (covers general management & administration): CEO (Top Admin), CAO, COO
 * - Functional Specialists: HR Manager, Finance, Purchasing, Storekeeper, Designer, Front Desk
 * - Operations & Training: Employee, Intern
 */

export const ROLES = {
  // Core Active Roles
  CEO: 'ceo', // Chief Executive Officer (Top Admin / System Owner)
  CAO: 'cao', // Chief Administrative Officer
  COO: 'coo', // Chief Operating Officer
  HR_MANAGER: 'hrmanager', // Human Resources Manager
  FINANCE: 'finance', // Finance & Accounting Lead
  PURCHASING: 'purchasing', // Procurement Lead
  STOREKEEPER: 'storekeeper', // Inventory & Material Storekeeper
  DESIGNER: 'designer', // Graphic & Creative Designer
  FRONTDESK: 'frontdesk', // Front Desk, Leads & Customer Intake
  MARKETING_HEAD: 'marketinghead', // Marketing Department Head
  MARKETING_STAFF: 'marketingstaff', // Marketing Staff
  IT_MANAGER: 'itmanager', // IT Department & Service Desk Manager
  IT_STAFF: 'itstaff', // IT Support & Infrastructure Technician
  SECURITY_OFFICER: 'securityofficer', // IT Security & Access Control Officer
  DRIVER: 'driver', // Fleet & Logistics Driver
  EMPLOYEE: 'employee', // Operational & Technical Staff
  INTERN: 'intern', // Interns & Trainees

  // Backward compatibility aliases
  SUPER_ADMIN: 'superadmin',
  HR_OFFICER: 'hrofficer',
  DEPARTMENT_HEAD: 'departmenthead',
  MANAGER: 'manager'
};

// Official 13 Active Roles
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
  ROLES.IT_MANAGER,
  ROLES.IT_STAFF,
  ROLES.SECURITY_OFFICER,
  ROLES.DRIVER,
  ROLES.EMPLOYEE,
  ROLES.INTERN
];

export const ALL_ROLES = [
  ...ACTIVE_ROLES,
  'superadmin',
  'hrofficer',
  'departmenthead',
  'manager'
];

export const CREATIVE_MAKER_ROLES = [
  ROLES.CEO,
  ROLES.COO,
  ROLES.DESIGNER,
  'superadmin',
  'manager',
  'departmenthead'
];

export const CREATIVE_REVIEW_ROLES = [
  ROLES.CEO,
  ROLES.COO,
  'superadmin',
  'manager',
  'departmenthead'
];

export const CREATIVE_STOCK_ROLES = [
  ROLES.CEO,
  ROLES.COO,
  ROLES.DESIGNER,
  ROLES.STOREKEEPER,
  ROLES.PURCHASING,
  'superadmin',
  'manager',
  'departmenthead'
];

// HR Leadership: Full administrative access to HR subsystem (CAO, CEO, HR Manager — never COO)
export const HR_ADMIN_ROLES = [
  ROLES.CEO,
  ROLES.CAO,
  ROLES.HR_MANAGER,
  'superadmin',
  'hrofficer'
];

// Executive Leadership: Authorized for destructive / strategic actions
export const EXECUTIVE_ROLES = [
  ROLES.CEO,
  ROLES.CAO,
  ROLES.COO,
  'superadmin'
];

// Management: Covered by CEO, CAO, and HR/functional leads (COO accesses HR as employee)
export const MANAGEMENT_ROLES = [
  ROLES.CEO,
  ROLES.CAO,
  ROLES.HR_MANAGER,
  'superadmin',
  'departmenthead',
  'manager'
];

// Financial Privacy: Authorized to view and manage salaries and bank accounts
export const FINANCIAL_VIEW_ROLES = [
  ROLES.CEO,
  ROLES.CAO,
  ROLES.FINANCE,
  ROLES.HR_MANAGER,
  'superadmin'
];

// Roles authorized to register new user accounts
export const CAN_REGISTER_ROLES = [
  ROLES.CEO,
  ROLES.CAO,
  ROLES.COO,
  ROLES.HR_MANAGER,
  'superadmin'
];

// Store management & catalog roles (regular employees only see Staff Requisitions; COO & Purchasing excluded)
export const STORE_ADMIN_ROLES = [
  ROLES.CEO,
  ROLES.CAO,
  ROLES.STOREKEEPER,
  'superadmin',
  'manager',
  'departmenthead'
];

// Store Marketing Stock roles (Storekeeper, CEO, CAO, COO, Marketing Head, Marketing Staff)
export const STORE_MARKETING_ROLES = [
  ROLES.STOREKEEPER,
  ROLES.CEO,
  ROLES.CAO,
  ROLES.COO,
  ROLES.MARKETING_HEAD,
  ROLES.MARKETING_STAFF,
  'superadmin'
];

export const MARKETING_ACCESS_ROLES = [
  ROLES.CEO,
  ROLES.COO,
  ROLES.MARKETING_HEAD,
  ROLES.MARKETING_STAFF,
  'superadmin'
];

export const MARKETING_LEAD_ROLES = [
  ROLES.CEO,
  ROLES.COO,
  ROLES.MARKETING_HEAD,
  'superadmin'
];

export const MARKETING_EXECUTIVE_APPROVERS = [
  ROLES.CEO,
  ROLES.COO,
  'superadmin'
];

// Fleet & Driver Management: CAO (and CEO/superadmin) holds ALL management & approval authority
export const FLEET_ADMIN_ROLES = [
  ROLES.CEO,
  ROLES.CAO,
  'superadmin'
];

export const FLEET_DRIVER_ROLES = [
  ROLES.DRIVER,
  ...FLEET_ADMIN_ROLES
];

export const IT_TEAM_ROLES = [
  ROLES.CEO,
  ROLES.CAO,
  ROLES.IT_MANAGER,
  ROLES.IT_STAFF,
  ROLES.SECURITY_OFFICER,
  'superadmin'
];

export const IT_APPROVER_ROLES = [
  ROLES.CEO,
  ROLES.CAO,
  ROLES.COO,
  ROLES.IT_MANAGER,
  'superadmin'
];

export const IT_SECURITY_ROLES = [
  ROLES.CEO,
  ROLES.IT_MANAGER,
  ROLES.SECURITY_OFFICER,
  'superadmin'
];

// Enterprise Module RBAC Role Matrix (matching backend authorization routes)
export const MODULE_ALLOWED_ROLES = {
  hr: ALL_ROLES, // All employees (including COO) access self-service; HR admin tabs restricted via HR_ADMIN_ROLES
  frontdesk: [
    ROLES.CEO,
    ROLES.COO,
    ROLES.FRONTDESK,
    'superadmin',
    'manager',
    'departmenthead'
  ],
  design: [
    ROLES.CEO,
    ROLES.COO,
    ROLES.DESIGNER,
    'superadmin',
    'manager',
    'departmenthead'
  ],
  machine: [
    ROLES.CEO,
    ROLES.COO,
    ROLES.EMPLOYEE,
    'superadmin',
    'manager',
    'departmenthead'
  ],
  marketing: MARKETING_ACCESS_ROLES,
  store: ALL_ROLES, // All staff (including COO) access Staff Requisitions; store admin tabs restricted via STORE_ADMIN_ROLES
  purchaser: [
    ROLES.CEO,
    ROLES.CAO,
    ROLES.PURCHASING,
    ROLES.FINANCE,
    'superadmin',
    'manager',
    'departmenthead'
  ],
  finishing: [
    ROLES.CEO,
    ROLES.COO,
    ROLES.EMPLOYEE,
    'superadmin',
    'manager',
    'departmenthead'
  ],
  finance: [
    ROLES.CEO,
    ROLES.CAO,
    ROLES.COO,
    ROLES.FINANCE,
    'superadmin',
    'manager'
  ],
  creative: [
    ROLES.CEO,
    ROLES.COO,
    ROLES.DESIGNER,
    ROLES.EMPLOYEE,
    ROLES.STOREKEEPER,
    ROLES.PURCHASING,
    'superadmin',
    'manager',
    'departmenthead'
  ],
  logistics: ALL_ROLES, // All employees can request vehicles; Drivers get driver access; CAO/CEO manage everything
  it: ALL_ROLES, // All staff submit & track own IT requests; queue, assets & security restricted via IT_*_ROLES
  reports: [
    ROLES.CEO,
    ROLES.CAO,
    ROLES.COO,
    ROLES.HR_MANAGER,
    ROLES.FINANCE,
    'superadmin',
    'manager',
    'departmenthead'
  ],
  communication: ALL_ROLES,
  settings: ALL_ROLES
};

/**
 * Check if the user has any of the specified roles
 */
export const hasAnyRole = (user, allowedRoles) => {
  if (!user) return false;
  const userRoles = (
    Array.isArray(user.roles)
      ? user.roles
      : user.role
        ? [user.role]
        : []
  ).map((r) => String(r).toLowerCase().trim());

  const normalizedAllowed = (Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles])
    .flat(Infinity)
    .map((r) => String(r).toLowerCase().trim());

  return userRoles.some((r) => normalizedAllowed.includes(r));
};

/**
 * Granular RBAC Permissions for the Employee Subsystem
 */
export const canCreateEmployee = (user) => hasAnyRole(user, HR_ADMIN_ROLES);
export const canEditEmployee = (user) => hasAnyRole(user, HR_ADMIN_ROLES);
export const canDeleteEmployee = (user) => hasAnyRole(user, EXECUTIVE_ROLES);
export const canChangeEmploymentStatus = (user) => hasAnyRole(user, HR_ADMIN_ROLES);
export const canManageUserAccount = (user) => hasAnyRole(user, HR_ADMIN_ROLES);
export const canApproveNationalId = (user) => hasAnyRole(user, HR_ADMIN_ROLES);
export const canApproveDocuments = (user) => hasAnyRole(user, HR_ADMIN_ROLES);
export const canViewFinancials = (user) => hasAnyRole(user, FINANCIAL_VIEW_ROLES);
export const canViewAllEmployees = (user) => hasAnyRole(user, MANAGEMENT_ROLES);
export const canViewAllAttendance = (user) => hasAnyRole(user, MANAGEMENT_ROLES);
export const canAdjustAttendance = (user) => hasAnyRole(user, HR_ADMIN_ROLES);
export const canConfigureAttendance = (user) => hasAnyRole(user, HR_ADMIN_ROLES);
export const canViewAllLeave = (user) => hasAnyRole(user, MANAGEMENT_ROLES);
export const canReviewLeave = (user) => hasAnyRole(user, MANAGEMENT_ROLES);
export const canAdjustLeaveBalance = (user) => hasAnyRole(user, HR_ADMIN_ROLES);
export const canInitializeLeave = (user) => hasAnyRole(user, HR_ADMIN_ROLES);
export const canViewAllOvertime = (user) => hasAnyRole(user, MANAGEMENT_ROLES);
export const canReviewOvertime = (user) => hasAnyRole(user, MANAGEMENT_ROLES);
export const canConfigureOvertime = (user) => hasAnyRole(user, HR_ADMIN_ROLES);
export const canManageFieldVisits = (user) => hasAnyRole(user, MANAGEMENT_ROLES);
export const canCreateFieldVisit = (user) => hasAnyRole(user, MANAGEMENT_ROLES);
export const canEditFieldVisit = (user) => hasAnyRole(user, MANAGEMENT_ROLES);
export const canDeleteFieldVisit = (user) => hasAnyRole(user, HR_ADMIN_ROLES);
export const canManageRecruitment = (user) => hasAnyRole(user, HR_ADMIN_ROLES);
export const canPostJob = (user) => hasAnyRole(user, HR_ADMIN_ROLES);
export const canManageApplications = (user) => hasAnyRole(user, HR_ADMIN_ROLES);
export const canConvertApplicant = (user) => hasAnyRole(user, HR_ADMIN_ROLES);
export const canAccessPayroll = (user) => hasAnyRole(user, [...HR_ADMIN_ROLES, ROLES.FINANCE]);
export const canAccessPlans = (user) => hasAnyRole(user, MANAGEMENT_ROLES);
export const canAccessInternships = (user) => hasAnyRole(user, [...HR_ADMIN_ROLES, ROLES.DEPARTMENT_HEAD, ROLES.MANAGER]);
export const canAccessRegistration = (user) => hasAnyRole(user, CAN_REGISTER_ROLES);
export const canManageFleet = (user) => hasAnyRole(user, FLEET_ADMIN_ROLES);
export const isFleetDriver = (user) => hasAnyRole(user, [ROLES.DRIVER]);
export const canAccessDriverOps = (user) => hasAnyRole(user, FLEET_DRIVER_ROLES);
export const canManageITQueue = (user) => hasAnyRole(user, IT_TEAM_ROLES);
export const canApproveITRequests = (user) => hasAnyRole(user, IT_APPROVER_ROLES);
export const canViewConfidentialIT = (user) => hasAnyRole(user, IT_SECURITY_ROLES);
export const canManageITAssets = (user) => hasAnyRole(user, IT_TEAM_ROLES);

/**
 * Check whether a user is authorized to access a given ERP module
 */
export const canAccessModule = (user, moduleKey) => {
  const allowed = MODULE_ALLOWED_ROLES[moduleKey];
  if (!allowed) return true; // If not strictly defined, allow authenticated
  return hasAnyRole(user, allowed);
};

export const DEPARTMENTS = [
  'Global (Entire ERP)',
  'Executive Leadership',
  'Human Resources',
  'Finance & Accounting',
  'Purchasing & Logistics',
  'Creative & Design',
  'Printing & Production',
  'Operations & Quality',
  'Sales & Marketing',
  'Front Desk & Customer Support',
  'IT & Systems Control'
];

export const EMPLOYMENT_STATUSES = [
  { value: 'active', label: 'Active', amLabel: 'ንቁ (Active)' },
  { value: 'probation', label: 'Probation', amLabel: 'የሙከራ ጊዜ (Probation)' },
  { value: 'suspended', label: 'Suspended', amLabel: 'የታገደ (Suspended)' },
  { value: 'on_leave', label: 'On Leave', amLabel: 'በፈቃድ ላይ (On Leave)' },
  { value: 'terminated', label: 'Terminated', amLabel: 'የተሰናበተ (Terminated)' },
  { value: 'resigned', label: 'Resigned', amLabel: 'የለቀቀ (Resigned)' }
];

export const EMPLOYMENT_TYPES = [
  { value: 'full-time', label: 'Full-Time', amLabel: 'ሙሉ ሰዓት (Full-Time)' },
  { value: 'part-time', label: 'Part-Time', amLabel: 'የትርፍ ሰዓት (Part-Time)' },
  { value: 'contract', label: 'Contract', amLabel: 'የውል (Contract)' },
  { value: 'freelance', label: 'Freelance', amLabel: 'ፍሪላንስ (Freelance)' },
  { value: 'internship', label: 'Internship', amLabel: 'ልምምድ (Internship)' }
];

export const RELIGIONS = [
  { value: 'Orthodox', label: 'Orthodox Christian', amLabel: 'ኦርቶዶክስ ተዋህዶ' },
  { value: 'Muslim', label: 'Muslim', amLabel: 'እስልምና' },
  { value: 'Protestant', label: 'Protestant', amLabel: 'ፕሮቴስታንት' },
  { value: 'Catholic', label: 'Catholic', amLabel: 'ካቶሊክ' },
  { value: 'Traditional', label: 'Traditional / Waaqeffanna', amLabel: 'ባህላዊ / ዋቄፈና' },
  { value: 'Other', label: 'Other', amLabel: 'ሌላ' }
];

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'];

export const EDUCATION_LEVELS = [
  { value: 'High School', label: 'High School / 12th Grade', amLabel: 'የሁለተኛ ደረጃ' },
  { value: 'TVET / Diploma', label: 'TVET / Diploma (Level 1-4)', amLabel: 'ዲፕሎማ / ቴክኒክና ሙያ' },
  { value: "Bachelor's Degree", label: "Bachelor's Degree (BSc / BA)", amLabel: 'የመጀመሪያ ዲግሪ' },
  { value: "Master's Degree", label: "Master's Degree (MSc / MA / MBA)", amLabel: 'ሁለተኛ ዲግሪ (ማስተርስ)' },
  { value: 'PhD / Doctorate', label: 'PhD / Doctorate', amLabel: 'የዶክትሬት ዲግሪ' },
  { value: 'Professional Certificate', label: 'Professional Certificate', amLabel: 'የሙያ ማረጋገጫ ምስክር ወረቀት' },
  { value: 'Other', label: 'Other', amLabel: 'ሌላ' }
];

export const WORK_LOCATIONS = [
  { value: 'Headquarters (HQ)', label: 'Headquarters (HQ)', amLabel: 'ዋና መ/ቤት (HQ)' },
  { value: 'Printing & Production Plant', label: 'Printing & Production Plant', amLabel: 'ማተሚያና ማምረቻ ፋብሪካ' },
  { value: 'Design & Creative Studio', label: 'Design & Creative Studio', amLabel: 'ዲዛይንና ፈጠራ ስቱዲዮ' },
  { value: 'Central Warehouse & Store', label: 'Central Warehouse & Store', amLabel: 'ዋና መጋዘንና እቃ ግምጃ ቤት' },
  { value: 'Field / On-Site Operations', label: 'Field / On-Site Operations', amLabel: 'የሜዳና የውጭ ስራዎች' },
  { value: 'Remote / Work from Home', label: 'Remote / Work from Home', amLabel: 'ከቤት ሆኖ የሚሰራ' }
];

export const BRANCHES = [
  { value: 'wesen', label: 'Wesen', amLabel: 'ወሰን (Wesen)' },
  { value: 'mexico', label: 'Mexico', amLabel: 'ሜክሲኮ (Mexico)' },
  { value: 'megenagna', label: 'Megenagna', amLabel: 'መገናኛ (Megenagna)' }
];

export const RELATIONSHIP_OPTIONS = [
  { value: 'Father', label: 'Father', amLabel: 'አባት' },
  { value: 'Mother', label: 'Mother', amLabel: 'እናት' },
  { value: 'Brother', label: 'Brother', amLabel: 'ወንድም' },
  { value: 'Sister', label: 'Sister', amLabel: 'እህት' },
  { value: 'Husband', label: 'Husband', amLabel: 'ባል' },
  { value: 'Wife', label: 'Wife', amLabel: 'ሚስት' },
  { value: 'Son', label: 'Son', amLabel: 'ወንድ ልጅ' },
  { value: 'Daughter', label: 'Daughter', amLabel: 'ሴት ልጅ' },
  { value: 'Uncle', label: 'Uncle', amLabel: 'አጎት' },
  { value: 'Aunt', label: 'Aunt', amLabel: 'አክስት' },
  { value: 'Grandfather', label: 'Grandfather', amLabel: 'አያት (ወንድ)' },
  { value: 'Grandmother', label: 'Grandmother', amLabel: 'አያት (ሴት)' },
  { value: 'Cousin', label: 'Cousin', amLabel: 'የአጎት/የአክስት ልጅ' },
  { value: 'Nephew', label: 'Nephew', amLabel: 'የወንድም/የእህት ወንድ ልጅ' },
  { value: 'Niece', label: 'Niece', amLabel: 'የወንድም/የእህት ሴት ልጅ' },
  { value: 'Colleague', label: 'Colleague / Business Associate', amLabel: 'የስራ ባልደረባ' },
  { value: 'Friend', label: 'Friend', amLabel: 'ጓደኛ' },
  { value: 'Other', label: 'Other', amLabel: 'ሌላ' }
];

export const GUARANTOR_RELATIONSHIPS = RELATIONSHIP_OPTIONS;
export const EMERGENCY_RELATIONSHIPS = RELATIONSHIP_OPTIONS;

/**
 * Universal helper to safely format employee name from string or object { first, middle, last }
 */
export const getEmployeeFullName = (emp) => {
  if (!emp) return 'Staff Member';
  if (typeof emp === 'string') return emp;
  if (typeof emp.name === 'string') return emp.name;
  if (emp.name && typeof emp.name === 'object') {
    const full = `${emp.name.first || ''} ${emp.name.middle || ''} ${emp.name.last || ''}`.trim();
    if (full) return full;
  }
  return emp.employeeNumber || emp.email || 'Staff Member';
};

export const getEmployeeInitial = (emp) => {
  const name = getEmployeeFullName(emp);
  return name ? name.charAt(0).toUpperCase() : 'E';
};
