import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  X,
  UserPlus,
  Briefcase,
  User,
  Phone,
  Mail,
  FileText,
  Globe,
  GraduationCap,
  Clock,
  CheckCircle2,
  AlertCircle,
  Building
} from 'lucide-react';
import { recruitmentService } from '../../../services/hrService';
import SelectWithOther from '../../common/SelectWithOther';

export default function CreateCandidateModal({ isOpen, onClose, vacancies = [], onSuccess }) {
  const { t, i18n } = useTranslation();
  const isAmharic = i18n.language === 'am';

  const [jobPostingId, setJobPostingId] = useState(vacancies[0]?._id || '');
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [telegramUsername, setTelegramUsername] = useState('');
  const [yearsOfExperience, setYearsOfExperience] = useState(1);
  const [highestEducationLevel, setHighestEducationLevel] = useState("Bachelor's Degree");
  const [source, setSource] = useState('walk_in');
  const [sourceOther, setSourceOther] = useState('');
  const [portfolioLink, setPortfolioLink] = useState('');
  const [linkedInLink, setLinkedInLink] = useState('');
  const [resumeUrl, setResumeUrl] = useState('');
  const [coverLetter, setCoverLetter] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!jobPostingId) {
      setError(isAmharic ? 'እባክዎ የስራ መደቡን ይምረጡ' : 'Please select a job vacancy');
      return;
    }
    if (!firstName.trim() || !lastName.trim()) {
      setError(isAmharic ? 'የአመልካቹ የመጀመሪያ እና የአባት ስም ያስፈልጋል' : 'Candidate first and last name are required');
      return;
    }
    if (!phoneNumber.trim()) {
      setError(isAmharic ? 'የስልክ ቁጥር ማስገባት ግዴታ ነው' : 'Phone number is required');
      return;
    }
    if (source === 'other' && !sourceOther.trim()) {
      setError(isAmharic ? 'እባክዎ የማመልከቻ ምንጩን ይግለጹ' : 'Please specify the application source');
      return;
    }

    try {
      setSubmitting(true);
      setError('');

      const payload = {
        jobPostingId,
        applicantName: {
          first: firstName.trim(),
          middle: middleName.trim() || undefined,
          last: lastName.trim()
        },
        applicantContact: {
          email: email.trim() || `${firstName.toLowerCase()}.${lastName.toLowerCase()}@offline.applicant`,
          phoneNumber: phoneNumber.trim(),
          telegramUsername: telegramUsername.trim() || undefined
        },
        yearsOfExperience: Number(yearsOfExperience) || 0,
        highestEducationLevel,
        source: source === 'other' ? sourceOther.trim() : source,
        portfolioLink: portfolioLink.trim() || undefined,
        linkedInLink: linkedInLink.trim() || undefined,
        resume: resumeUrl.trim() || undefined,
        coverLetter: coverLetter.trim() || undefined
      };

      const res = await recruitmentService.submitApplication(payload);
      if (res.success) {
        if (onSuccess) onSuccess(res.data);
        onClose();
      } else {
        setError(res.message || 'Failed to register candidate');
      }
    } catch (err) {
      console.error('Candidate registration error:', err);
      setError(err.response?.data?.message || err.message || 'Error submitting application');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs">
      <div className="bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-[#152238]/60">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#00ced1]/15 text-[#00ced1] flex items-center justify-center">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-black text-sm sm:text-base text-slate-900 dark:text-white">
                {isAmharic ? 'አዲስ አመልካች / Candidate መዝግብ' : 'Register Candidate / Offline Applicant'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {isAmharic
                  ? 'በአካል (Walk-In)፣ በቴሌግራም ወይም በኢሜይል የመጡ አመልካቾችን ይመዝግቡ'
                  : 'Manually capture walk-in CVs, Telegram submissions, and referred candidates'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
          {error && (
            <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span className="font-semibold">{error}</span>
            </div>
          )}

          {/* Job Vacancy Selector */}
          <div>
            <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
              {isAmharic ? 'የስራ መደብ (Job Vacancy) *' : 'Target Job Vacancy *'}
            </label>
            <div className="relative">
              <Briefcase className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <select
                required
                value={jobPostingId}
                onChange={(e) => setJobPostingId(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-bold outline-hidden focus:ring-2 focus:ring-[#00ced1]"
              >
                <option value="">{isAmharic ? '-- የስራ መደብ ይምረጡ --' : '-- Select Vacancy --'}</option>
                {vacancies.map((v) => (
                  <option key={v._id} value={v._id}>
                    {v.jobTitle} ({v.department} - {v.employmentType})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Candidate Names */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                {isAmharic ? 'የመጀመሪያ ስም *' : 'First Name *'}
              </label>
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="e.g. Solomon"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
              />
            </div>
            <div>
              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                {isAmharic ? 'የአባት ስም' : 'Middle Name'}
              </label>
              <input
                type="text"
                value={middleName}
                onChange={(e) => setMiddleName(e.target.value)}
                placeholder="e.g. Kebede"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
              />
            </div>
            <div>
              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                {isAmharic ? 'የአያት ስም *' : 'Last Name *'}
              </label>
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="e.g. Desta"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden focus:ring-2 focus:ring-[#00ced1]"
              />
            </div>
          </div>

          {/* Contact Details */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                {isAmharic ? 'ስልክ ቁጥር *' : 'Phone Number *'}
              </label>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="tel"
                  required
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+251 9..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-mono outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                {isAmharic ? 'ኢሜይል' : 'Email Address'}
              </label>
              <div className="relative">
                <Mail className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="solomon@gmail.com"
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden focus:ring-2 focus:ring-[#00ced1]"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                Telegram @username
              </label>
              <input
                type="text"
                value={telegramUsername}
                onChange={(e) => setTelegramUsername(e.target.value)}
                placeholder="@solomon_k"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden focus:ring-2 focus:ring-[#00ced1]"
              />
            </div>
          </div>

          {/* Education & Experience */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                {isAmharic ? 'የስራ ልምድ (ዓመታት)' : 'Experience (Years)'}
              </label>
              <div className="relative">
                <Clock className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="number"
                  min="0"
                  max="40"
                  value={yearsOfExperience}
                  onChange={(e) => setYearsOfExperience(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-bold outline-hidden"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                {isAmharic ? 'የትምህርት ደረጃ' : 'Education Level'}
              </label>
              <select
                value={highestEducationLevel}
                onChange={(e) => setHighestEducationLevel(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-medium outline-hidden"
              >
                <option value="High School">High School</option>
                <option value="TVET / Diploma">TVET / Diploma</option>
                <option value="Bachelor's Degree">Bachelor's Degree</option>
                <option value="Master's Degree">Master's Degree</option>
                <option value="PhD / Doctorate">PhD / Doctorate</option>
                <option value="Other Certification">Other Certification</option>
              </select>
            </div>

            <div>
              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                {isAmharic ? 'የማመልከቻ ምንጭ' : 'Application Source'}
              </label>
              <SelectWithOther
                value={source}
                otherValue={sourceOther}
                otherOptionValue="other"
                onChangeValue={setSource}
                onChangeOther={setSourceOther}
                options={[
                  { value: 'walk_in', label: 'Walk-In (በአካል የቀረበ)' },
                  { value: 'telegram', label: 'Telegram (ቴሌግራም)' },
                  { value: 'direct_email', label: 'Direct Email (ቀጥታ ኢሜይል)' },
                  { value: 'referral', label: 'Internal Referral (ጥቆማ)' },
                  { value: 'linkedin', label: 'LinkedIn' },
                  { value: 'careers_portal', label: 'Careers Portal' },
                  { value: 'other', label: 'Other (ሌላ)' }
                ]}
                otherPlaceholder={isAmharic ? 'እባክዎ የማመልከቻ ምንጭ ይግለጹ *' : 'Please specify source *'}
                backToListTitle={isAmharic ? 'ወደ ዝርዝር ተመለስ' : 'Back to list'}
                otherRequired
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] font-bold outline-hidden"
              />
            </div>
          </div>

          {/* Links & Resume URL */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                {isAmharic ? 'የሲቪ / ሪዙሜ ሊንክ ወይም ሰነድ' : 'Resume / CV Document URL'}
              </label>
              <div className="relative">
                <FileText className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={resumeUrl}
                  onChange={(e) => setResumeUrl(e.target.value)}
                  placeholder="https://... or physical hardcopy filed"
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                {isAmharic ? 'ፖርትፎሊዮ ወይም ሊንክድኢን' : 'Portfolio / LinkedIn URL'}
              </label>
              <div className="relative">
                <Globe className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="url"
                  value={portfolioLink || linkedInLink}
                  onChange={(e) => {
                    setPortfolioLink(e.target.value);
                    setLinkedInLink(e.target.value);
                  }}
                  placeholder="https://behance.net/... or linkedin.com/in/..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden"
                />
              </div>
            </div>
          </div>

          {/* Cover Letter / Notes */}
          <div>
            <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
              {isAmharic ? 'የሽፋን ደብዳቤ / ማስታወሻ' : 'Cover Letter / Initial HR Screening Notes'}
            </label>
            <textarea
              rows={3}
              value={coverLetter}
              onChange={(e) => setCoverLetter(e.target.value)}
              placeholder="Summary of qualifications, previous projects in advertising/signage fabrication, interview availability..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152238] outline-hidden focus:ring-2 focus:ring-[#00ced1] resize-none"
            />
          </div>

          {/* Footer */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 font-bold cursor-pointer"
            >
              {isAmharic ? 'ሰርዝ' : 'Cancel'}
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 font-black shadow-lg shadow-[#00ced1]/20 cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <span>{isAmharic ? 'እየተመዘገበ ነው...' : 'Registering...'}</span>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isAmharic ? 'አመልካች መዝግብ' : 'Register Candidate'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
