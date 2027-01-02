import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  X,
  User,
  Mail,
  Phone,
  Building,
  Briefcase,
  Calendar,
  Banknote,
  Shield,
  Key,
  Copy,
  Check,
  AlertCircle,
  Save,
  UserPlus,
  GraduationCap,
  HeartHandshake,
  MapPin,
  Building2,
  Users
} from 'lucide-react';
import { employeeService } from '../../services/hrService';
import SelectWithOther from '../common/SelectWithOther';
import { useAuth } from '../../context/AuthContext';
import {
  canViewFinancials,
  canManageUserAccount,
  DEPARTMENTS,
  EMPLOYMENT_STATUSES,
  EMPLOYMENT_TYPES,
  ALL_ROLES,
  RELIGIONS,
  BLOOD_GROUPS,
  EDUCATION_LEVELS,
  WORK_LOCATIONS,
  BRANCHES,
  GUARANTOR_RELATIONSHIPS,
  EMERGENCY_RELATIONSHIPS
} from '../../utils/rbac';

export default function EmployeeFormModal({ isOpen, onClose, employee, onSuccess }) {
  const { t, i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';
  const { user } = useAuth();
  const isEditMode = !!employee;
  const showFinancials = canViewFinancials(user);
  const showUserProvisioning = canManageUserAccount(user);
  const hasLinkedUser = Boolean(isEditMode && employee?.user);

  const [activeTab, setActiveTab] = useState('personal');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [createdCredentials, setCreatedCredentials] = useState(null);
  const [copied, setCopied] = useState(false);
  const [managerOptions, setManagerOptions] = useState([]);

  // Form State
  const [formData, setFormData] = useState({
    // Name
    firstName: '',
    middleName: '',
    lastName: '',
    // Personal
    gender: 'male',
    dateOfBirth: '',
    nationality: 'Ethiopian',
    maritalStatus: 'single',
    homeAddress: '',
    religion: '',
    religionOther: '',
    bloodGroup: '',
    // Contact
    primaryPhone: '',
    alternativePhone: '',
    email: '',
    // Job & Org
    employeeNumber: '',
    department: 'Admin',
    jobTitle: '',
    manager: '',
    employmentStatus: 'probation',
    employmentType: 'full-time',
    workLocation: 'Headquarters (HQ)',
    branch: 'wesen',
    hireDate: new Date().toISOString().split('T')[0],
    probationEndDate: '',
    contractEndDate: '',
    // Financial (ETB)
    basicSalary: '',
    bankName: 'Commercial Bank of Ethiopia',
    bankHolderName: '',
    bankAccountNumber: '',
    // Fayda National ID
    fanNumber: '',
    finNumber: '',
    // Warranty / Guarantor
    guarantorName: '',
    guarantorPhone: '',
    guarantorRelationship: 'Father',
    guarantorRelationshipOther: '',
    guarantorOccupation: '',
    guarantorFan: '',
    guarantorFin: '',
    // Current Education Level
    educationLevel: '',
    educationLevelOther: '',
    fieldOfStudy: '',
    institution: '',
    graduationYear: '',
    // Emergency Contact
    emergencyName: '',
    emergencyPhone: '',
    emergencyRelation: 'Mother',
    emergencyRelationOther: '',
    // User Account Provisioning
    createUserAccount: false,
    userRole: 'employee',
    userAccountStatus: 'active',
    customPassword: ''
  });

  // Fetch active employees for manager dropdown
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    const loadPotentialManagers = async () => {
      try {
        const res = await employeeService.getEmployees({ limit: 100, employmentStatus: 'active' });
        if (res.success && res.data && isMounted) {
          // Filter out current employee in edit mode to avoid self-referencing hierarchy
          const filtered = isEditMode
            ? res.data.filter((emp) => emp._id !== employee._id)
            : res.data;
          setManagerOptions(filtered);
        }
      } catch (err) {
        console.error('Failed to load manager candidates:', err);
      }
    };

    loadPotentialManagers();
    return () => {
      isMounted = false;
    };
  }, [isOpen, isEditMode, employee]);

  // Populate form if in edit mode
  useEffect(() => {
    const religionPresets = RELIGIONS.map((r) => r.value);
    const educationPresets = EDUCATION_LEVELS.map((ed) => ed.value);
    const relationshipPresets = GUARANTOR_RELATIONSHIPS.map((rel) => rel.value);

    const resolveSelectAndOther = (rawVal, presets, fallback = '') => {
      if (!rawVal) return { selected: fallback, other: '' };
      if (presets.includes(rawVal)) return { selected: rawVal, other: '' };
      return { selected: 'Other', other: rawVal };
    };

    if (employee) {
      const relInfo = resolveSelectAndOther(employee.religion, religionPresets, '');
      const eduInfo = resolveSelectAndOther(employee.education?.level, educationPresets, '');
      const gRelInfo = resolveSelectAndOther(employee.guarantors?.[0]?.relationship, relationshipPresets, 'Father');
      const eRelInfo = resolveSelectAndOther(employee.emergencyContacts?.[0]?.relationship, relationshipPresets, 'Mother');

      setFormData({
        firstName: employee.name?.first || '',
        middleName: employee.name?.middle || '',
        lastName: employee.name?.last || '',
        gender: employee.gender || 'male',
        dateOfBirth: employee.dateOfBirth ? employee.dateOfBirth.split('T')[0] : '',
        nationality: employee.nationality || 'Ethiopian',
        maritalStatus: employee.maritalStatus || 'single',
        homeAddress: employee.homeAddress || '',
        religion: relInfo.selected,
        religionOther: relInfo.other,
        bloodGroup: employee.bloodGroup || '',
        primaryPhone: employee.primaryPhone || '',
        alternativePhone: employee.alternativePhone || '',
        email: employee.email || '',
        employeeNumber: employee.employeeNumber || '',
        department: employee.department || 'Admin',
        jobTitle: employee.jobTitle || '',
        manager: typeof employee.manager === 'object' && employee.manager?._id ? employee.manager._id : employee.manager || '',
        employmentStatus: employee.employmentStatus || 'probation',
        employmentType: employee.employmentType || 'full-time',
        workLocation: employee.workLocation || 'Headquarters (HQ)',
        branch: employee.branch || 'wesen',
        hireDate: employee.hireDate ? employee.hireDate.split('T')[0] : new Date().toISOString().split('T')[0],
        probationEndDate: employee.probationEndDate ? employee.probationEndDate.split('T')[0] : '',
        contractEndDate: employee.contractEndDate ? employee.contractEndDate.split('T')[0] : '',
        basicSalary: employee.basicSalary != null ? String(employee.basicSalary) : '',
        bankName: employee.bankAccounts?.[0]?.bankName || 'Commercial Bank of Ethiopia',
        bankHolderName: employee.bankAccounts?.[0]?.holderName || '',
        bankAccountNumber: employee.bankAccounts?.[0]?.accountNumber || '',
        fanNumber: employee.nationalId?.fanNumber || '',
        finNumber: employee.nationalId?.finNumber || '',
        // Warranty / Guarantor
        guarantorName: employee.guarantors?.[0]?.name || '',
        guarantorPhone: employee.guarantors?.[0]?.phone || '',
        guarantorRelationship: gRelInfo.selected,
        guarantorRelationshipOther: gRelInfo.other,
        guarantorOccupation: employee.guarantors?.[0]?.occupation || '',
        guarantorFan: employee.guarantors?.[0]?.nationalId?.fanNumber || '',
        guarantorFin: employee.guarantors?.[0]?.nationalId?.finNumber || '',
        // Education
        educationLevel: eduInfo.selected,
        educationLevelOther: eduInfo.other,
        fieldOfStudy: employee.education?.fieldOfStudy || '',
        institution: employee.education?.institution || '',
        graduationYear: employee.education?.graduationYear || '',
        // Emergency
        emergencyName: employee.emergencyContacts?.[0]?.name || '',
        emergencyPhone: employee.emergencyContacts?.[0]?.phone || '',
        emergencyRelation: eRelInfo.selected,
        emergencyRelationOther: eRelInfo.other,
        createUserAccount: false,
        userRole: employee.user?.roles?.[0] || 'employee',
        userAccountStatus: employee.user?.accountStatus || 'active',
        customPassword: ''
      });
    } else {
      // Reset form for create
      setFormData({
        firstName: '',
        middleName: '',
        lastName: '',
        gender: 'male',
        dateOfBirth: '',
        nationality: 'Ethiopian',
        maritalStatus: 'single',
        homeAddress: '',
        religion: '',
        religionOther: '',
        bloodGroup: '',
        primaryPhone: '',
        alternativePhone: '',
        email: '',
        employeeNumber: '',
        department: 'Admin',
        jobTitle: '',
        manager: '',
        employmentStatus: 'probation',
        employmentType: 'full-time',
        workLocation: 'Headquarters (HQ)',
        branch: 'wesen',
        hireDate: new Date().toISOString().split('T')[0],
        probationEndDate: '',
        contractEndDate: '',
        basicSalary: '',
        bankName: 'Commercial Bank of Ethiopia',
        bankHolderName: '',
        bankAccountNumber: '',
        fanNumber: '',
        finNumber: '',
        guarantorName: '',
        guarantorPhone: '',
        guarantorRelationship: 'Father',
        guarantorRelationshipOther: '',
        guarantorOccupation: '',
        guarantorFan: '',
        guarantorFin: '',
        educationLevel: '',
        educationLevelOther: '',
        fieldOfStudy: '',
        institution: '',
        graduationYear: '',
        emergencyName: '',
        emergencyPhone: '',
        emergencyRelation: 'Mother',
        emergencyRelationOther: '',
        createUserAccount: false,
        userRole: 'employee',
        userAccountStatus: 'active',
        customPassword: ''
      });
    }
    setError('');
    setActiveTab('personal');
    setCreatedCredentials(null);
  }, [employee, isOpen]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleCopyCredentials = () => {
    if (!createdCredentials) return;
    const text = `Vector ERP Credentials:\nEmail: ${createdCredentials.email}\nTemporary Password: ${createdCredentials.temporaryPassword}\nLogin at: ${window.location.origin}/login`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.firstName.trim() || !formData.lastName.trim()) {
      setError(t('employee.firstLastMandatory'));
      setActiveTab('personal');
      return;
    }

    if (!formData.primaryPhone.trim()) {
      setError(t('employee.primaryPhoneRequired'));
      setActiveTab('personal');
      return;
    }

    if (formData.religion === 'Other' && !formData.religionOther.trim()) {
      setError(isAmharic ? 'እባክዎ ሌላ ሃይማኖት ይግለጹ' : 'Please specify the religion');
      setActiveTab('personal');
      return;
    }

    if (formData.educationLevel === 'Other' && !formData.educationLevelOther.trim()) {
      setError(isAmharic ? 'እባክዎ ሌላ የትምህርት ደረጃ ይግለጹ' : 'Please specify the education level');
      setActiveTab('warranty');
      return;
    }

    const hasGuarantorCheck = !!(
      formData.guarantorName.trim() ||
      formData.guarantorPhone.trim() ||
      formData.guarantorFan.trim() ||
      formData.guarantorFin.trim()
    );
    if (hasGuarantorCheck && formData.guarantorRelationship === 'Other' && !formData.guarantorRelationshipOther.trim()) {
      setError(isAmharic ? 'እባክዎ የዋሱን ዝምድና ይግለጹ' : 'Please specify the guarantor relationship');
      setActiveTab('warranty');
      return;
    }

    if (
      formData.emergencyName.trim() &&
      formData.emergencyPhone.trim() &&
      formData.emergencyRelation === 'Other' &&
      !formData.emergencyRelationOther.trim()
    ) {
      setError(isAmharic ? 'እባክዎ የአደጋ ጊዜ ተጠሪውን ዝምድና ይግለጹ' : 'Please specify the emergency contact relationship');
      setActiveTab('emergency');
      return;
    }

    const resolvedReligion =
      formData.religion === 'Other' ? formData.religionOther.trim() : formData.religion;
    const resolvedEducationLevel =
      formData.educationLevel === 'Other' ? formData.educationLevelOther.trim() : formData.educationLevel;
    const resolvedGuarantorRelationship =
      formData.guarantorRelationship === 'Other'
        ? formData.guarantorRelationshipOther.trim()
        : formData.guarantorRelationship;
    const resolvedEmergencyRelation =
      formData.emergencyRelation === 'Other'
        ? formData.emergencyRelationOther.trim()
        : formData.emergencyRelation;

    try {
      setLoading(true);

      const payload = {
        name: {
          first: formData.firstName.trim(),
          middle: formData.middleName.trim(),
          last: formData.lastName.trim()
        },
        gender: formData.gender, // strictly 'male' or 'female'
        religion: resolvedReligion || undefined,
        bloodGroup: formData.bloodGroup || undefined,
        education: {
          level: resolvedEducationLevel || undefined,
          fieldOfStudy: formData.fieldOfStudy.trim() || undefined,
          institution: formData.institution.trim() || undefined,
          graduationYear: formData.graduationYear.trim() || undefined
        },
        manager: formData.manager || undefined,
        dateOfBirth: formData.dateOfBirth || undefined,
        nationality: formData.nationality.trim(),
        maritalStatus: formData.maritalStatus,
        homeAddress: formData.homeAddress.trim() || undefined,
        primaryPhone: formData.primaryPhone.trim(),
        alternativePhone: formData.alternativePhone.trim() || undefined,
        email: formData.email.trim() ? formData.email.trim().toLowerCase() : undefined,
        department: formData.department,
        jobTitle: formData.jobTitle.trim() || undefined,
        employmentStatus: formData.employmentStatus,
        employmentType: formData.employmentType,
        workLocation: formData.workLocation.trim() || undefined,
        branch: formData.branch.trim() || undefined,
        hireDate: formData.hireDate || undefined,
        probationEndDate: formData.probationEndDate || undefined,
        contractEndDate: formData.contractEndDate || undefined,
        nationalId: {
          ...(employee?.nationalId || {}),
          fanNumber: formData.fanNumber.trim() || undefined,
          finNumber: formData.finNumber.trim() || undefined,
          status: employee?.nationalId?.status || 'pending',
          frontImageUrl: employee?.nationalId?.frontImageUrl || undefined,
          backImageUrl: employee?.nationalId?.backImageUrl || undefined,
          approvedBy: employee?.nationalId?.approvedBy || undefined,
          approvedAt: employee?.nationalId?.approvedAt || undefined
        }
      };

      // Only pass employeeNumber if explicitly set in edit mode (auto-generated in create mode)
      if (isEditMode && formData.employeeNumber.trim()) {
        payload.employeeNumber = formData.employeeNumber.trim();
      }

      // Warranty / Guarantor
      const hasGuarantorData = !!(
        formData.guarantorName.trim() ||
        formData.guarantorPhone.trim() ||
        formData.guarantorOccupation.trim() ||
        formData.guarantorFan.trim() ||
        formData.guarantorFin.trim()
      );

      if (hasGuarantorData) {
        const existingGuarantor = employee?.guarantors?.[0] || {};
        payload.guarantors = [
          {
            name: formData.guarantorName.trim() || 'Guarantor',
            phone: formData.guarantorPhone.trim() || '',
            relationship: resolvedGuarantorRelationship || 'Father',
            occupation: formData.guarantorOccupation.trim() || undefined,
            nationalId: {
              ...(existingGuarantor.nationalId || {}),
              fanNumber: formData.guarantorFan.trim() || undefined,
              finNumber: formData.guarantorFin.trim() || undefined,
              status: existingGuarantor.nationalId?.status || 'pending',
              frontImageUrl: existingGuarantor.nationalId?.frontImageUrl || undefined,
              backImageUrl: existingGuarantor.nationalId?.backImageUrl || undefined,
              approvedBy: existingGuarantor.nationalId?.approvedBy || undefined,
              approvedAt: existingGuarantor.nationalId?.approvedAt || undefined
            }
          }
        ];
      } else if (isEditMode) {
        payload.guarantors = [];
      }

      // Financials (if permitted)
      if (showFinancials) {
        if (formData.basicSalary !== '') {
          payload.basicSalary = Number(formData.basicSalary);
        }
        if (formData.bankAccountNumber.trim()) {
          const autoHolder = `${formData.firstName} ${formData.middleName ? formData.middleName + ' ' : ''}${formData.lastName}`.trim();
          payload.bankAccounts = [
            {
              bankName: formData.bankName,
              holderName: formData.bankHolderName.trim() || autoHolder,
              accountNumber: formData.bankAccountNumber.trim(),
              isPrimary: true
            }
          ];
        }
      }

      // Emergency Contacts
      if (formData.emergencyName.trim() && formData.emergencyPhone.trim()) {
        payload.emergencyContacts = [
          {
            name: formData.emergencyName.trim(),
            phone: formData.emergencyPhone.trim(),
            relationship: resolvedEmergencyRelation
          }
        ];
      }

      // User account inline provisioning / updates (Create mode or Edit mode for HR/Admin)
      if (showUserProvisioning) {
        if (!hasLinkedUser && formData.createUserAccount) {
          if (!formData.email.trim()) {
            setError(t('employee.emailRequiredForAccount'));
            setActiveTab('personal');
            setLoading(false);
            return;
          }

          payload.createUser = {
            email: formData.email.trim().toLowerCase(),
            roles: [formData.userRole],
            password: formData.customPassword.trim() || undefined
          };
        } else if (hasLinkedUser) {
          payload.updateUser = {
            roles: [formData.userRole],
            accountStatus: formData.userAccountStatus,
            ...(formData.customPassword.trim() ? { password: formData.customPassword.trim() } : {})
          };
        }
      }

      let res;
      if (isEditMode) {
        res = await employeeService.updateEmployee(employee._id, payload);
      } else {
        res = await employeeService.createEmployee(payload);
      }

      if (res.success) {
        if (res.createdUser && res.createdUser.temporaryPassword) {
          setCreatedCredentials({
            email: res.createdUser.email,
            temporaryPassword: res.createdUser.temporaryPassword,
            roles: res.createdUser.roles
          });
          if (onSuccess) onSuccess(res.data);
        } else {
          if (onSuccess) onSuccess(res.data);
          onClose();
        }
      } else {
        setError(res.message || 'Operation failed');
      }
    } catch (err) {
      console.error('Save employee error:', err);
      setError(err.response?.data?.message || err.message || t('employee.saveFailed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-4xl bg-white dark:bg-[#0e1626] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#00ced1]/15 text-[#00ced1] flex items-center justify-center shrink-0">
              {isEditMode ? <User className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {isEditMode
                  ? `${t('employee.editPersonnel', 'Edit Personnel')}: #${employee?.employeeNumber}`
                  : t('employee.registerNew', 'Register New Personnel')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEditMode
                  ? t('employee.editSub')
                  : t('employee.createSub')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Credentials Success Modal Card */}
        {createdCredentials ? (
          <div className="p-6 sm:p-8 space-y-6 overflow-y-auto">
            <div className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-4">
              <div className="flex items-center gap-2.5 text-emerald-700 dark:text-emerald-300">
                <Check className="w-5 h-5 shrink-0" />
                <h3 className="text-sm font-bold">{t('employee.createdWithAccountTitle')}</h3>
              </div>
              <p className="text-xs text-emerald-800 dark:text-emerald-200 leading-relaxed">
                {t('employee.createdWithAccountSub')}
              </p>

              <div className="p-4 rounded-xl bg-white dark:bg-[#0e1626] border border-emerald-300 dark:border-emerald-800/80 space-y-2.5 font-mono text-xs">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-sans font-bold">{t('employee.loginEmail')}</span>
                  <span className="text-slate-900 dark:text-white font-bold">{createdCredentials.email}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-sans font-bold">{t('employee.tempPassword')}</span>
                  <span className="text-[#00ced1] font-bold text-sm tracking-wider select-all">
                    {createdCredentials.temporaryPassword}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-sans font-bold">{t('employee.assignedRole')}</span>
                  <span className="capitalize text-slate-700 dark:text-slate-300">{t(`roles.${createdCredentials.roles?.[0]}`, createdCredentials.roles?.[0])}</span>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleCopyCredentials}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-[#00ced1] text-[#020617] hover:brightness-95 transition-all cursor-pointer shadow-sm"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? t('employee.credentialsCopied') : t('employee.copyCredentials')}</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  {t('common.close', 'Done')}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* Tab Navigation */}
            <div className="flex items-center gap-1 px-4 sm:px-6 pt-3 border-b border-slate-200 dark:border-slate-800 overflow-x-auto scrollbar-none shrink-0 bg-slate-50/50 dark:bg-[#070b12]/40">
              <button
                type="button"
                onClick={() => setActiveTab('personal')}
                className={`px-3 py-2 text-xs font-bold rounded-t-xl transition-all border-b-2 whitespace-nowrap cursor-pointer ${
                  activeTab === 'personal'
                    ? 'border-[#00ced1] text-[#00ced1] bg-white dark:bg-[#0e1626]'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {t('employee.personalTab', '1. Personal & Contact')}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('job')}
                className={`px-3 py-2 text-xs font-bold rounded-t-xl transition-all border-b-2 whitespace-nowrap cursor-pointer ${
                  activeTab === 'job'
                    ? 'border-[#00ced1] text-[#00ced1] bg-white dark:bg-[#0e1626]'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {t('employee.jobTab', '2. Job & Organization')}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('financial')}
                className={`px-3 py-2 text-xs font-bold rounded-t-xl transition-all border-b-2 whitespace-nowrap cursor-pointer ${
                  activeTab === 'financial'
                    ? 'border-[#00ced1] text-[#00ced1] bg-white dark:bg-[#0e1626]'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {t('employee.financialTab', '3. Financial & Fayda ID')}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('warranty')}
                className={`px-3 py-2 text-xs font-bold rounded-t-xl transition-all border-b-2 whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'warranty'
                    ? 'border-[#00ced1] text-[#00ced1] bg-white dark:bg-[#0e1626]'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <HeartHandshake className="w-3.5 h-3.5" />
                <span>{t('employee.warrantyEducationTab', '4. Warranty & Education')}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('emergency')}
                className={`px-3 py-2 text-xs font-bold rounded-t-xl transition-all border-b-2 whitespace-nowrap cursor-pointer ${
                  activeTab === 'emergency'
                    ? 'border-[#00ced1] text-[#00ced1] bg-white dark:bg-[#0e1626]'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {t('employee.emergencyAccountTab', '5. Emergency & Account')}
              </button>
            </div>

            {/* Error Banner */}
            {error && (
              <div className="mx-4 sm:mx-6 mt-4 p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2 shrink-0">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Tab Contents - Scrollable */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-xs">
              {/* TAB 1: Personal & Contact */}
              {activeTab === 'personal' && (
                <div className="space-y-4">
                  {/* Name Fields */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('employee.firstName', 'First Name')} <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        name="firstName"
                        required
                        value={formData.firstName}
                        onChange={handleChange}
                        placeholder={t('employee.firstNamePlaceholder')}
                        className="brand-input"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('employee.middleName', "Father's Name (Middle)")}
                      </label>
                      <input
                        type="text"
                        name="middleName"
                        value={formData.middleName}
                        onChange={handleChange}
                        placeholder={t('employee.middleNamePlaceholder')}
                        className="brand-input"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('employee.lastName', "Grandfather's Name (Last)")} <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        name="lastName"
                        required
                        value={formData.lastName}
                        onChange={handleChange}
                        placeholder={t('employee.lastNamePlaceholder')}
                        className="brand-input"
                      />
                    </div>
                  </div>

                  {/* Phone & Email */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('employee.primaryPhone', 'Primary Phone')} <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="tel"
                        name="primaryPhone"
                        required
                        value={formData.primaryPhone}
                        onChange={handleChange}
                        placeholder={t('employee.phonePlaceholder')}
                        className="brand-input"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('employee.alternativePhone', 'Alternative Phone')}
                      </label>
                      <input
                        type="tel"
                        name="alternativePhone"
                        value={formData.alternativePhone}
                        onChange={handleChange}
                        placeholder={t('employee.altPhonePlaceholder')}
                        className="brand-input"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('employee.email', 'Email Address')}
                      </label>
                      <input
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        placeholder={t('employee.emailPlaceholder')}
                        className="brand-input"
                      />
                    </div>
                  </div>

                  {/* Gender (Male / Female ONLY - other removed), DOB, Marital, Nationality */}
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('employee.gender', 'Gender')} <span className="text-rose-500">*</span>
                      </label>
                      <select name="gender" value={formData.gender} onChange={handleChange} className="brand-input">
                        <option value="male">{t('employee.male', 'Male')}</option>
                        <option value="female">{t('employee.female', 'Female')}</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('employee.dateOfBirth', 'Date of Birth')}
                      </label>
                      <input
                        type="date"
                        name="dateOfBirth"
                        value={formData.dateOfBirth}
                        onChange={handleChange}
                        className="brand-input"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('employee.maritalStatus', 'Marital Status')}
                      </label>
                      <select name="maritalStatus" value={formData.maritalStatus} onChange={handleChange} className="brand-input">
                        <option value="single">{t('employee.maritalOptions.single')}</option>
                        <option value="married">{t('employee.maritalOptions.married')}</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('employee.nationality', 'Nationality')}
                      </label>
                      <input
                        type="text"
                        name="nationality"
                        value={formData.nationality}
                        onChange={handleChange}
                        className="brand-input"
                      />
                    </div>
                  </div>

                  {/* Religion & Blood Group */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('employee.religion', 'Religion')}
                      </label>
                      <SelectWithOther
                        name="religion"
                        value={formData.religion}
                        otherValue={formData.religionOther}
                        otherOptionValue="Other"
                        onChangeValue={(val) => setFormData((prev) => ({ ...prev, religion: val }))}
                        onChangeOther={(val) => setFormData((prev) => ({ ...prev, religionOther: val }))}
                        options={RELIGIONS.map((rel) => ({ value: rel.value, label: isAmharic ? rel.amLabel : rel.label }))}
                        placeholderOption={t('employee.selectReligion', '-- Select Religion --')}
                        otherPlaceholder={isAmharic ? 'እባክዎ ሃይማኖት ይግለጹ *' : 'Please specify religion *'}
                        backToListTitle={isAmharic ? 'ወደ ዝርዝር ተመለስ' : 'Back to list'}
                        otherRequired
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('employee.bloodGroup', 'Blood Group')}
                      </label>
                      <select name="bloodGroup" value={formData.bloodGroup} onChange={handleChange} className="brand-input font-bold">
                        <option value="">{t('employee.selectBloodGroup', '-- Select Blood Group --')}</option>
                        {BLOOD_GROUPS.map((bg) => (
                          <option key={bg} value={bg}>
                            {bg}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Address */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {t('employee.homeAddress', 'Residential Home Address')}
                    </label>
                    <input
                      type="text"
                      name="homeAddress"
                      value={formData.homeAddress}
                      onChange={handleChange}
                      placeholder={t('employee.addressPlaceholder')}
                      className="brand-input"
                    />
                  </div>
                </div>
              )}

              {/* TAB 2: Job & Organization */}
              {activeTab === 'job' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {/* Auto-generation Employee ID */}
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('employee.employeeId', 'Employee ID #')}
                      </label>
                      {isEditMode ? (
                        <div className="px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-bold text-[#00ced1] text-xs">
                          #{formData.employeeNumber}
                        </div>
                      ) : (
                        <div className="px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400 text-xs font-semibold flex items-center gap-1.5">
                          <Check className="w-3.5 h-3.5 shrink-0" />
                          <span>{t('employee.autoGenerated', 'Auto-generated by System (e.g. EMP-0001)')}</span>
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('employee.department', 'Department')} <span className="text-rose-500">*</span>
                      </label>
                      <select name="department" value={formData.department} onChange={handleChange} className="brand-input">
                        {DEPARTMENTS.map((dept) => (
                          <option key={dept} value={dept}>
                            {dept}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('employee.jobTitle', 'Job Title')} <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        name="jobTitle"
                        required
                        value={formData.jobTitle}
                        onChange={handleChange}
                        placeholder={t('employee.jobTitlePlaceholder')}
                        className="brand-input"
                      />
                    </div>
                  </div>

                  {/* Manager / Supervisor Hierarchy */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-[#00ced1]" />
                      <span>{t('employee.manager', 'Direct Manager / Supervisor')}</span>
                    </label>
                    <select
                      name="manager"
                      value={formData.manager}
                      onChange={handleChange}
                      className="brand-input"
                    >
                      <option value="">{t('employee.noManager', 'None / Top Executive')}</option>
                      {managerOptions.map((mgr) => {
                        const mgrName = mgr.name ? `${mgr.name.first} ${mgr.name.last}` : mgr.employeeNumber;
                        return (
                          <option key={mgr._id} value={mgr._id}>
                            #{mgr.employeeNumber} - {mgrName} ({mgr.jobTitle || mgr.department})
                          </option>
                        );
                      })}
                    </select>
                    <p className="text-[10px] text-slate-400 mt-1">
                      {t('employee.managerHelp')}
                    </p>
                  </div>

                  {/* Employment Status & Type */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('employee.employmentStatus', 'Employment Status')}
                      </label>
                      <select name="employmentStatus" value={formData.employmentStatus} onChange={handleChange} className="brand-input">
                        {EMPLOYMENT_STATUSES.map((st) => (
                          <option key={st.value} value={st.value}>
                            {isAmharic ? st.amLabel : st.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('employee.employmentType', 'Employment Type')}
                      </label>
                      <select name="employmentType" value={formData.employmentType} onChange={handleChange} className="brand-input">
                        {EMPLOYMENT_TYPES.map((tItem) => (
                          <option key={tItem.value} value={tItem.value}>
                            {isAmharic ? tItem.amLabel : tItem.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* SEPARATE Work Location & Branch */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-[#152238]/40 border border-slate-200 dark:border-slate-800">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#00ced1]" />
                        <span>{t('employee.workLocation', 'Work Location')}</span>
                      </label>
                      <select
                        name="workLocation"
                        value={formData.workLocation}
                        onChange={handleChange}
                        className="brand-input"
                      >
                        {WORK_LOCATIONS.map((loc) => (
                          <option key={loc.value} value={loc.value}>
                            {isAmharic ? loc.amLabel : loc.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5 text-[#00ced1]" />
                        <span>{t('employee.branch', 'Branch')}</span>
                      </label>
                      <select
                        name="branch"
                        value={formData.branch}
                        onChange={handleChange}
                        className="brand-input"
                      >
                        {BRANCHES.map((br) => (
                          <option key={br.value} value={br.value}>
                            {isAmharic ? br.amLabel : br.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Dates */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('employee.hireDate', 'Hire Date')}
                      </label>
                      <input
                        type="date"
                        name="hireDate"
                        value={formData.hireDate}
                        onChange={handleChange}
                        className="brand-input"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('employee.probationEndDate', 'Probation End Date')}
                      </label>
                      <input
                        type="date"
                        name="probationEndDate"
                        value={formData.probationEndDate}
                        onChange={handleChange}
                        className="brand-input"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {t('employee.contractEndDate', 'Contract Expiry Date')}
                      </label>
                      <input
                        type="date"
                        name="contractEndDate"
                        value={formData.contractEndDate}
                        onChange={handleChange}
                        className="brand-input"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: Financial & Fayda ID */}
              {activeTab === 'financial' && (
                <div className="space-y-4">
                  {/* Financial Section (RBAC Protected) */}
                  {showFinancials ? (
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#152238]/60 border border-slate-200 dark:border-slate-800 space-y-3">
                      <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-xs">
                        <Banknote className="w-4 h-4 text-[#00ced1]" />
                        <span>{t('employee.compensationConfidential')}</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                            {t('employee.basicSalary', 'Basic Monthly Salary (ETB)')}
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="100"
                            name="basicSalary"
                            value={formData.basicSalary}
                            onChange={handleChange}
                            placeholder={t('employee.salaryPlaceholder')}
                            className="brand-input font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                            {t('employee.bankName', 'Bank Name')}
                          </label>
                          <select name="bankName" value={formData.bankName} onChange={handleChange} className="brand-input">
                            <option value="Commercial Bank of Ethiopia">{t('employee.banks.Commercial Bank of Ethiopia')}</option>
                            <option value="Awash Bank">{t('employee.banks.Awash Bank')}</option>
                            <option value="Dashen Bank">{t('employee.banks.Dashen Bank')}</option>
                            <option value="Bank of Abyssinia">{t('employee.banks.Bank of Abyssinia')}</option>
                            <option value="Nib International Bank">{t('employee.banks.Nib International Bank')}</option>
                            <option value="Hibret Bank">{t('employee.banks.Hibret Bank')}</option>
                            <option value="Cooperative Bank of Oromia">{t('employee.banks.Cooperative Bank of Oromia')}</option>
                            <option value="Zemen Bank">{t('employee.banks.Zemen Bank')}</option>
                            <option value="Telebirr">{t('employee.banks.Telebirr')}</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                            {t('employee.bankHolderName', 'Account Holder Name')}
                          </label>
                          <input
                            type="text"
                            name="bankHolderName"
                            value={formData.bankHolderName}
                            onChange={handleChange}
                            placeholder={t('employee.bankHolderPlaceholder')}
                            className="brand-input"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                            {t('employee.bankAccountNumber', 'Account Number')}
                          </label>
                          <input
                            type="text"
                            name="bankAccountNumber"
                            value={formData.bankAccountNumber}
                            onChange={handleChange}
                            placeholder={t('employee.bankAccountPlaceholder')}
                            className="brand-input font-mono"
                          />
                        </div>
                        <div className="flex items-center text-[11px] text-slate-400 pt-5">
                          <span>{t('employee.bankDisbursementNote')}</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-amber-700 dark:text-amber-300 text-xs">
                      {t('employee.financialsRestricted')}
                    </div>
                  )}

                  {/* Fayda National ID Section */}
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#152238]/60 border border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-xs">
                      <Shield className="w-4 h-4 text-[#00ced1]" />
                      <span>{t('employee.faydaNationalId', 'Fayda Ethiopian National ID (Digital Verification)')}</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {t('employee.fanNumber', 'FAN (Fayda Identification Number - 16 Digits)')}
                        </label>
                        <input
                          type="text"
                          name="fanNumber"
                          value={formData.fanNumber}
                          onChange={handleChange}
                          placeholder="e.g. 1234-5678-9012-3456"
                          className="brand-input font-mono font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {t('employee.finNumber', 'FIN (Fayda Individual Number - 12 Digits)')}
                        </label>
                        <input
                          type="text"
                          name="finNumber"
                          value={formData.finNumber}
                          onChange={handleChange}
                          placeholder="e.g. 1234-5678-9012"
                          className="brand-input font-mono font-bold"
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {t('employee.faydaPhotoNote')}
                    </p>
                  </div>
                </div>
              )}

              {/* TAB 4: Warranty & Education */}
              {activeTab === 'warranty' && (
                <div className="space-y-4">
                  {/* WARRANTY / GUARANTOR SECTION */}
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#152238]/60 border border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-xs">
                      <HeartHandshake className="w-4 h-4 text-[#00ced1]" />
                      <span>{t('employee.warrantyTitle', 'Warranty / Guarantor')}</span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {t('employee.warrantySubtitle', 'Guarantor personal information, contact, and Fayda National ID for legal guarantee')}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {t('employee.guarantorName', 'Guarantor Full Name')}
                        </label>
                        <input
                          type="text"
                          name="guarantorName"
                          value={formData.guarantorName}
                          onChange={handleChange}
                          placeholder={t('employee.guarantorNamePlaceholder')}
                          className="brand-input"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {t('employee.guarantorPhone', 'Guarantor Phone Number')}
                        </label>
                        <input
                          type="tel"
                          name="guarantorPhone"
                          value={formData.guarantorPhone}
                          onChange={handleChange}
                          placeholder={t('employee.phonePlaceholder')}
                          className="brand-input"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {t('employee.guarantorRelationship', 'Guarantor Relationship')}
                        </label>
                        <SelectWithOther
                          name="guarantorRelationship"
                          value={formData.guarantorRelationship}
                          otherValue={formData.guarantorRelationshipOther}
                          otherOptionValue="Other"
                          onChangeValue={(val) => setFormData((prev) => ({ ...prev, guarantorRelationship: val }))}
                          onChangeOther={(val) => setFormData((prev) => ({ ...prev, guarantorRelationshipOther: val }))}
                          options={GUARANTOR_RELATIONSHIPS.map((rel) => ({ value: rel.value, label: isAmharic ? rel.amLabel : rel.label }))}
                          otherPlaceholder={isAmharic ? 'እባክዎ ዝምድናውን ይግለጹ *' : 'Please specify relationship *'}
                          backToListTitle={isAmharic ? 'ወደ ዝርዝር ተመለስ' : 'Back to list'}
                          otherRequired={Boolean(
                            formData.guarantorName.trim() ||
                            formData.guarantorPhone.trim() ||
                            formData.guarantorFan.trim() ||
                            formData.guarantorFin.trim()
                          )}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {t('employee.guarantorOccupation', 'Guarantor Work / Job')}
                        </label>
                        <input
                          type="text"
                          name="guarantorOccupation"
                          value={formData.guarantorOccupation}
                          onChange={handleChange}
                          placeholder={isAmharic ? 'ምሳሌ፡ መምህር፣ ነጋዴ፣ መሐንዲስ' : 'e.g. Teacher, Merchant, Engineer'}
                          className="brand-input"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {t('employee.guarantorFan', 'Guarantor Fayda FAN (16 Digits)')}
                        </label>
                        <input
                          type="text"
                          name="guarantorFan"
                          value={formData.guarantorFan}
                          onChange={handleChange}
                          placeholder="e.g. 9876-5432-1098-7654"
                          className="brand-input font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {t('employee.guarantorFin', 'Guarantor Fayda FIN (12 Digits)')}
                        </label>
                        <input
                          type="text"
                          name="guarantorFin"
                          value={formData.guarantorFin}
                          onChange={handleChange}
                          placeholder="e.g. 9876-5432-1098"
                          className="brand-input font-mono"
                        />
                      </div>
                    </div>
                  </div>

                  {/* CURRENT EDUCATION LEVEL SECTION */}
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#152238]/60 border border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-xs">
                      <GraduationCap className="w-4 h-4 text-[#00ced1]" />
                      <span>{t('employee.educationTitle', 'Education Level & Current Qualifications')}</span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {t('employee.educationSubtitle', 'Highest education attained, institution, major field of study, and graduation year')}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {t('employee.educationLevel', 'Education Level')}
                        </label>
                        <SelectWithOther
                          name="educationLevel"
                          value={formData.educationLevel}
                          otherValue={formData.educationLevelOther}
                          otherOptionValue="Other"
                          onChangeValue={(val) => setFormData((prev) => ({ ...prev, educationLevel: val }))}
                          onChangeOther={(val) => setFormData((prev) => ({ ...prev, educationLevelOther: val }))}
                          options={EDUCATION_LEVELS.map((ed) => ({ value: ed.value, label: isAmharic ? ed.amLabel : ed.label }))}
                          placeholderOption={t('employee.selectEducationLevel')}
                          otherPlaceholder={isAmharic ? 'እባክዎ የትምህርት ደረጃ ይግለጹ *' : 'Please specify education level *'}
                          backToListTitle={isAmharic ? 'ወደ ዝርዝር ተመለስ' : 'Back to list'}
                          otherRequired
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {t('employee.fieldOfStudy', 'Field of Study / Major')}
                        </label>
                        <input
                          type="text"
                          name="fieldOfStudy"
                          value={formData.fieldOfStudy}
                          onChange={handleChange}
                          placeholder={t('employee.fieldOfStudyPlaceholder')}
                          className="brand-input"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {t('employee.institution', 'Institution / University')}
                        </label>
                        <input
                          type="text"
                          name="institution"
                          value={formData.institution}
                          onChange={handleChange}
                          placeholder={t('employee.institutionPlaceholder')}
                          className="brand-input"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {t('employee.graduationYear', 'Graduation Date / Year')}
                        </label>
                        <input
                          type="text"
                          name="graduationYear"
                          value={formData.graduationYear}
                          onChange={handleChange}
                          placeholder={t('employee.graduationYearPlaceholder')}
                          className="brand-input"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 5: Emergency Contacts & System Account */}
              {activeTab === 'emergency' && (
                <div className="space-y-4">
                  {/* Emergency Contact */}
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#152238]/60 border border-slate-200 dark:border-slate-800 space-y-3">
                    <h4 className="font-bold text-slate-900 dark:text-white text-xs">
                      {t('employee.emergencyContact', 'Primary Emergency Contact')}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {t('employee.emergencyName', 'Contact Name')}
                        </label>
                        <input
                          type="text"
                          name="emergencyName"
                          value={formData.emergencyName}
                          onChange={handleChange}
                          placeholder={t('employee.emergencyNamePlaceholder')}
                          className="brand-input"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {t('employee.emergencyPhone', 'Contact Phone')}
                        </label>
                        <input
                          type="tel"
                          name="emergencyPhone"
                          value={formData.emergencyPhone}
                          onChange={handleChange}
                          placeholder={t('employee.phonePlaceholder')}
                          className="brand-input"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                          {t('employee.emergencyRelation', 'Relationship')}
                        </label>
                        <SelectWithOther
                          name="emergencyRelation"
                          value={formData.emergencyRelation}
                          otherValue={formData.emergencyRelationOther}
                          otherOptionValue="Other"
                          onChangeValue={(val) => setFormData((prev) => ({ ...prev, emergencyRelation: val }))}
                          onChangeOther={(val) => setFormData((prev) => ({ ...prev, emergencyRelationOther: val }))}
                          options={EMERGENCY_RELATIONSHIPS.map((rel) => ({ value: rel.value, label: isAmharic ? rel.amLabel : rel.label }))}
                          otherPlaceholder={isAmharic ? 'እባክዎ ዝምድናውን ይግለጹ *' : 'Please specify relationship *'}
                          backToListTitle={isAmharic ? 'ወደ ዝርዝር ተመለስ' : 'Back to list'}
                          otherRequired={Boolean(formData.emergencyName.trim() && formData.emergencyPhone.trim())}
                        />
                      </div>
                    </div>
                  </div>

                  {/* System Account Provisioning / Management (Create & Edit modes) */}
                  {showUserProvisioning && (
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#152238]/60 border border-slate-200 dark:border-slate-800 space-y-3">
                      {hasLinkedUser ? (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Key className="w-4 h-4 text-[#00ced1]" />
                              <span className="font-bold text-slate-900 dark:text-white text-xs">
                                {t('employee.systemAccountProvisioning')}
                              </span>
                            </div>
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#00ced1]/15 text-[#008182] dark:text-[#00ced1] font-mono">
                              {employee.user.email}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                                {t('employee.erpSystemRole')}
                              </label>
                              <select
                                name="userRole"
                                value={formData.userRole}
                                onChange={handleChange}
                                className="brand-input"
                              >
                                {ALL_ROLES.filter((r) => r !== 'marketinghead' && r !== 'marketingstaff').map((role) => (
                                  <option key={role} value={role}>
                                    {t(`roles.${role}`, role.toUpperCase())}
                                  </option>
                                ))}
                                <optgroup label={t('modules.marketing.name', 'Marketing')}>
                                  <option value="marketingstaff">{t('roles.marketingstaff', 'Marketing Staff')}</option>
                                  <option value="marketinghead">{t('roles.marketinghead', 'Marketing Head')}</option>
                                </optgroup>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                                {isAmharic ? 'የመለያ ሁኔታ' : 'Account Status'}
                              </label>
                              <select
                                name="userAccountStatus"
                                value={formData.userAccountStatus}
                                onChange={handleChange}
                                className="brand-input"
                              >
                                <option value="active">{isAmharic ? 'ንቁ (Active)' : 'Active'}</option>
                                <option value="inactive">{isAmharic ? 'ቦዘኔ (Inactive)' : 'Inactive'}</option>
                                <option value="suspended">{isAmharic ? 'የታገደ (Suspended)' : 'Suspended'}</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                                {isAmharic ? 'አዲስ የይለፍ ቃል (አማራጭ)' : 'Reset Password (Optional)'}
                              </label>
                              <input
                                type="text"
                                name="customPassword"
                                value={formData.customPassword}
                                onChange={handleChange}
                                placeholder={isAmharic ? 'ያለውን ለማቆየት ባዶ ይተዉ' : 'Leave blank to keep current'}
                                className="brand-input font-mono"
                              />
                            </div>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Key className="w-4 h-4 text-[#00ced1]" />
                              <span className="font-bold text-slate-900 dark:text-white text-xs">
                                {t('employee.systemAccountProvisioning')}
                              </span>
                            </div>
                            <label className="relative inline-flex items-center cursor-pointer">
                              <input
                                type="checkbox"
                                name="createUserAccount"
                                checked={formData.createUserAccount}
                                onChange={handleChange}
                                className="sr-only peer"
                              />
                              <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#00ced1]"></div>
                            </label>
                          </div>

                          {formData.createUserAccount && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                              <div>
                                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                                  {t('employee.erpSystemRole')}
                                </label>
                                <select
                                  name="userRole"
                                  value={formData.userRole}
                                  onChange={handleChange}
                                  className="brand-input"
                                >
                                  {ALL_ROLES.filter((r) => r !== 'marketinghead' && r !== 'marketingstaff').map((role) => (
                                    <option key={role} value={role}>
                                      {t(`roles.${role}`, role.toUpperCase())}
                                    </option>
                                  ))}
                                  <optgroup label={t('modules.marketing.name', 'Marketing')}>
                                    <option value="marketingstaff">{t('roles.marketingstaff', 'Marketing Staff')}</option>
                                    <option value="marketinghead">{t('roles.marketinghead', 'Marketing Head')}</option>
                                  </optgroup>
                                </select>
                              </div>
                              <div>
                                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                                  {t('employee.customPasswordLabel')}
                                </label>
                                <input
                                  type="text"
                                  name="customPassword"
                                  value={formData.customPassword}
                                  onChange={handleChange}
                                  placeholder={t('employee.customPasswordPlaceholder')}
                                  className="brand-input font-mono"
                                />
                              </div>
                              <p className="text-[10px] text-slate-400 sm:col-span-2">
                                {t('employee.firstLoginChangeNote')}
                              </p>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0 bg-slate-50/50 dark:bg-[#070b12]/40">
              <div className="flex items-center gap-2">
                {activeTab !== 'personal' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (activeTab === 'job') setActiveTab('personal');
                      if (activeTab === 'financial') setActiveTab('job');
                      if (activeTab === 'warranty') setActiveTab('financial');
                      if (activeTab === 'emergency') setActiveTab('warranty');
                    }}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold text-xs cursor-pointer"
                  >
                    {t('employee.back', 'Back')}
                  </button>
                )}
                {activeTab !== 'emergency' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (activeTab === 'personal') setActiveTab('job');
                      if (activeTab === 'job') setActiveTab('financial');
                      if (activeTab === 'financial') setActiveTab('warranty');
                      if (activeTab === 'warranty') setActiveTab('emergency');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs cursor-pointer"
                  >
                    {t('employee.nextTab', 'Next Tab')}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {t('employee.cancel', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold shadow-sm transition-all hover:brightness-95 cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: '#00ced1', color: '#020617' }}
                >
                  <Save className="w-4 h-4" style={{ color: '#020617' }} />
                  <span style={{ color: '#020617' }}>
                    {loading
                      ? t('employee.saving', 'Saving...')
                      : isEditMode
                      ? t('employee.update', 'Update Employee')
                      : t('employee.save', 'Save Employee')}
                  </span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
