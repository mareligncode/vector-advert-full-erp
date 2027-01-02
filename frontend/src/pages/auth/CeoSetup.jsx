import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Lock, CheckCircle2, ArrowRight, Loader2, AlertCircle, UserCheck } from 'lucide-react';
import authService from '../../services/authService';

export default function CeoSetup() {
  const [statusLoading, setStatusLoading] = useState(true);
  const [ceoExists, setCeoExists] = useState(false);
  const [createdSuccess, setCreatedSuccess] = useState(false);
  const [createdEmail, setCreatedEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    primaryPhone: '',
    email: '',
    password: '',
    confirmPassword: ''
  });

  useEffect(() => {
    let active = true;
    const checkStatus = async () => {
      try {
        const res = await authService.getCeoSetupStatus();
        if (active) {
          setCeoExists(Boolean(res?.data?.exists));
        }
      } catch (err) {
        if (active) {
          setError(err?.response?.data?.message || 'Unable to verify CEO setup status.');
        }
      } finally {
        if (active) setStatusLoading(false);
      }
    };
    checkStatus();
    return () => {
      active = false;
    };
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.email.trim() || !form.password) {
      setError('Email and password are required.');
      return;
    }
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authService.setupCeo({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        primaryPhone: form.primaryPhone.trim(),
        email: form.email.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword
      });
      setCreatedEmail(res?.data?.email || form.email.trim());
      setCreatedSuccess(true);
      setCeoExists(true);
    } catch (err) {
      const status = err?.response?.status;
      if (status === 409 || err?.response?.data?.exists) {
        setCeoExists(true);
      }
      setError(err?.response?.data?.message || 'Failed to register CEO account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-full w-full flex items-center justify-center p-4 sm:p-8 bg-slate-50 dark:bg-[#070b12]">
      <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#0e1626] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 sm:px-8 pt-8 pb-6 border-b border-slate-200/70 dark:border-slate-800/80 bg-gradient-to-br from-[#00ced1]/10 via-transparent to-indigo-500/5">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-11 h-11 rounded-2xl bg-[#00ced1]/15 border border-[#00ced1]/30 flex items-center justify-center text-[#00ced1]">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
                CEO Setup Portal
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Independent Executive Initialization (Separate from HR Control)
              </p>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-8">
          {statusLoading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
              <Loader2 className="w-7 h-7 animate-spin text-[#00ced1]" />
              <p className="text-xs font-medium">Checking if a CEO account already exists...</p>
            </div>
          ) : createdSuccess ? (
            <div className="text-center space-y-5 py-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-500">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-black text-slate-900 dark:text-white">
                  CEO Account Created
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  The independent CEO account <span className="font-bold text-[#00ced1]">{createdEmail}</span> has been registered. You can now sign in to access the CEO dashboard.
                </p>
              </div>
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-2 w-full px-5 py-3 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 font-black text-sm transition-all"
              >
                <span>Go to Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : ceoExists ? (
            <div className="text-center space-y-5 py-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500">
                <Lock className="w-8 h-8" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-black text-slate-900 dark:text-white">
                  CEO Already Registered
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  A CEO account already exists in the system. This one-time setup page is locked and cannot create another CEO account. Please sign in with your existing CEO credentials.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-2 flex-1 px-5 py-3 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] text-slate-950 font-black text-sm transition-all"
                >
                  <span>Sign In to Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="rounded-xl bg-cyan-500/10 border border-cyan-500/20 px-4 py-3 flex items-start gap-2.5 text-xs text-cyan-700 dark:text-cyan-300">
                <UserCheck className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  No CEO account exists yet. Complete this form to initialize the root CEO account independently from HR control.
                </span>
              </div>

              {error && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 flex items-start gap-2 text-xs text-rose-600 dark:text-rose-400">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    First Name
                  </label>
                  <input
                    type="text"
                    name="firstName"
                    value={form.firstName}
                    onChange={handleChange}
                    placeholder="e.g. Abebe"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00ced1]/50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Last Name
                  </label>
                  <input
                    type="text"
                    name="lastName"
                    value={form.lastName}
                    onChange={handleChange}
                    placeholder="e.g. Bikila"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00ced1]/50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  name="primaryPhone"
                  value={form.primaryPhone}
                  onChange={handleChange}
                  placeholder="+2519..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00ced1]/50"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  CEO Email Address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  name="email"
                  required
                  value={form.email}
                  onChange={handleChange}
                  placeholder="ceo@company.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00ced1]/50"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Password <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="password"
                    name="password"
                    required
                    minLength={6}
                    value={form.password}
                    onChange={handleChange}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00ced1]/50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Confirm Password <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="password"
                    name="confirmPassword"
                    required
                    minLength={6}
                    value={form.confirmPassword}
                    onChange={handleChange}
                    placeholder="Repeat password"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#152238] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00ced1]/50"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#00ced1] hover:bg-[#00b5b8] disabled:opacity-60 text-slate-950 font-black text-sm transition-all cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Creating CEO Account...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Create CEO Account</span>
                  </>
                )}
              </button>

              <p className="text-center text-xs text-slate-500 dark:text-slate-400 pt-1">
                Already have an account?{' '}
                <Link to="/login" className="text-[#00ced1] font-bold hover:underline">
                  Sign In
                </Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
