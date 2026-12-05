import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { api } from '../../services/api';
import { X, Lock, Mail, Phone, User as UserIcon, Sparkles, CheckCircle2, KeyRound, ArrowLeft } from 'lucide-react';
import { Board, ClassLevel, Medium, UserRole } from '../../types';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultRole?: UserRole;
  initialMode?: 'login' | 'register';
  boards?: Board[];
  classes?: ClassLevel[];
  mediums?: Medium[];
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  initialMode = 'login',
  boards = [],
  classes = [],
  mediums = []
}) => {
  const { login, register, switchRole, authError } = useAuth();
  const { t } = useLanguage();
  const [tab, setTab] = useState<'login' | 'register' | 'forgot'>(initialMode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setTab(initialMode);
      setError('');
      setSuccessMsg('');
    }
  }, [isOpen, initialMode]);

  useEffect(() => {
    if (authError) {
      setError(authError);
    }
  }, [authError]);

  // Login form state
  const [loginIdentifier, setLoginIdentifier] = useState(import.meta.env.DEV ? 'rahul.das@physicsforward.in' : '');
  const [loginPassword, setLoginPassword] = useState(import.meta.env.DEV ? 'physics123' : '');
  const [showAdminMfa, setShowAdminMfa] = useState(false);
  const [adminMfaOtp, setAdminMfaOtp] = useState('');
  const [mfaPreview, setMfaPreview] = useState<string | null>(null);

  // Forgot / Reset state
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');

  // Registration form state
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regBoard, setRegBoard] = useState(boards[0]?.id || 'board-wbbse');
  const [regClass, setRegClass] = useState(classes[0]?.id || 'class-10');
  const [regMedium, setRegMedium] = useState(mediums[0]?.id || 'med-bn');
  const [regSchool, setRegSchool] = useState('');
  const [regCity, setRegCity] = useState('');
  const [regPassword, setRegPassword] = useState('');

  if (!isOpen) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const ok = await login(loginIdentifier, loginPassword, undefined, adminMfaOtp || undefined);
      if (ok) {
        onClose();
      } else {
        setError(authError || t('লগইন ব্যর্থ হয়েছে। ফোন নম্বর, ইমেল বা পাসওয়ার্ড চেক করুন।', 'Login failed. Please check credentials or password.'));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRequestAdminMfa = async () => {
    setError('');
    setSuccessMsg('');
    try {
      const res = await api.requestAdminMfa(loginIdentifier);
      setShowAdminMfa(true);
      setMfaPreview(res.devOtpPreview || null);
      setSuccessMsg(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to initiate Admin MFA challenge.');
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!regName || !regPhone) {
      setError(t('নাম এবং ফোন নম্বর প্রদান করা আবশ্যক।', 'Name and Phone number are required.'));
      return;
    }
    if (!regPassword || regPassword.length < 6 || regPassword.length > 128) {
      setError(t('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।', 'Password must be between 6 and 128 characters.'));
      return;
    }
    setLoading(true);
    try {
      const ok = await register({
        name: regName,
        phone: regPhone,
        email: regEmail,
        password: regPassword,
        boardId: regBoard,
        classId: regClass,
        mediumId: regMedium,
        school: regSchool,
        city: regCity
      });
      if (ok) {
        onClose();
      } else {
        setError(authError || t('রেজিস্ট্রেশন সম্পূর্ণ করা সম্ভব হয়নি।', 'Registration failed. Try again.'));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const res = await api.forgotPassword(forgotIdentifier);
      setOtpSent(true);
      setDevOtpHint(res.devOtpPreview || null);
      setSuccessMsg(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const res = await api.resetPassword(forgotIdentifier, otpInput, newPasswordInput);
      setSuccessMsg(res.message);
      setOtpSent(false);
      setDevOtpHint(null);
      setLoginIdentifier(forgotIdentifier);
      setLoginPassword(newPasswordInput);
      setTimeout(() => setTab('login'), 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemo = async (role: UserRole) => {
    await switchRole(role);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-neutral-900 rounded-3xl w-full max-w-lg shadow-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden relative max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-neutral-900 to-neutral-800 text-white p-5 sm:p-6 relative shrink-0">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-[#FF9933]"></span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#FF9933]">PHYSICS FORWARD</span>
          </div>
          <h2 className="text-lg sm:text-xl font-black text-white">
            {tab === 'login'
              ? t('স্টুডেন্ট / অ্যাডমিন লগইন', 'Portal Sign In')
              : tab === 'register'
              ? t('নতুন শিক্ষার্থী রেজিস্ট্রেশন', 'New Student Registration')
              : t('পাসওয়ার্ড রিসেট ওটিপি', 'Password Recovery')}
          </h2>
          <p className="text-neutral-400 text-xs mt-0.5">
            {t('পদার্থবিজ্ঞান বোঝো, এগিয়ে চলো।', 'Understand Physics. Move Forward.')}
          </p>
        </div>

        {/* Quick Demo Login Bar */}
        <div className="bg-amber-50/70 dark:bg-amber-950/30 border-b border-amber-200/60 dark:border-amber-900/50 px-4 sm:px-6 py-2.5 shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs">
            <span className="font-semibold text-neutral-700 dark:text-neutral-300 flex items-center gap-1 text-[11px] sm:text-xs">
              <Sparkles className="w-3.5 h-3.5 text-[#FF9933]" />
              {t('১-ক্লিকে টেস্টিং লগইন:', '1-Click Demo Login:')}
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => handleQuickDemo('student')}
                className="px-2 sm:px-2.5 py-1 rounded bg-white dark:bg-neutral-800 text-[11px] font-bold text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 hover:bg-emerald-50"
              >
                {t('শিক্ষার্থী', 'Student')}
              </button>
              <button
                type="button"
                onClick={() => handleQuickDemo('teacher')}
                className="px-2 sm:px-2.5 py-1 rounded bg-white dark:bg-neutral-800 text-[11px] font-bold text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-800 hover:bg-blue-50"
              >
                {t('শিক্ষক', 'Teacher')}
              </button>
              <button
                type="button"
                onClick={() => handleQuickDemo('super_admin')}
                className="px-2 sm:px-2.5 py-1 rounded bg-white dark:bg-neutral-800 text-[11px] font-bold text-amber-900 dark:text-amber-300 border border-amber-400 dark:border-amber-800 hover:bg-amber-100"
              >
                {t('সুপার অ্যাডমিন', 'Admin')}
              </button>
            </div>
          </div>
        </div>

        {/* Tab switch */}
        {tab !== 'forgot' && (
          <div className="flex border-b border-neutral-200 dark:border-neutral-800 shrink-0">
            <button
              onClick={() => { setTab('login'); setError(''); setSuccessMsg(''); }}
              className={`flex-1 py-2.5 sm:py-3 text-center text-xs font-bold transition-all ${
                tab === 'login'
                  ? 'text-[#FF9933] border-b-2 border-[#FF9933] bg-orange-50/20 dark:bg-orange-950/20'
                  : 'text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white'
              }`}
            >
              {t('লগইন করুন', 'Login')}
            </button>
            <button
              onClick={() => { setTab('register'); setError(''); setSuccessMsg(''); }}
              className={`flex-1 py-2.5 sm:py-3 text-center text-xs font-bold transition-all ${
                tab === 'register'
                  ? 'text-[#FF9933] border-b-2 border-[#FF9933] bg-orange-50/20 dark:bg-orange-950/20'
                  : 'text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white'
              }`}
            >
              {t('নতুন অ্যাকাউন্ট তৈরি', 'Register Account')}
            </button>
          </div>
        )}

        {(error || authError) && (
          <div className="m-4 mb-0 p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs rounded-xl shrink-0">
            {error || authError}
          </div>
        )}

        {successMsg && (
          <div className="m-4 mb-0 p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-xs rounded-xl shrink-0 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Content */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          {tab === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                  {t('মোবাইল নম্বর অথবা ইমেল', 'Mobile Number or Email')}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-neutral-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    value={loginIdentifier}
                    onChange={e => setLoginIdentifier(e.target.value)}
                    placeholder="8972263462 or student@physicsforward.in"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:border-[#FF9933]"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                    {t('পাসওয়ার্ড', 'Password')}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotIdentifier(loginIdentifier);
                      setError('');
                      setSuccessMsg('');
                      setTab('forgot');
                    }}
                    className="text-xs text-[#FF9933] hover:underline font-medium"
                  >
                    {t('পাসওয়ার্ড ভুলে গেছেন?', 'Forgot Password?')}
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-neutral-400 absolute left-3 top-3" />
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={e => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:border-[#FF9933]"
                  />
                </div>
                {import.meta.env.DEV && (
                  <p className="text-[11px] text-neutral-400 mt-1">
                    Demo password: <span className="font-mono text-neutral-600 dark:text-neutral-300">physics123</span>
                  </p>
                )}
              </div>

              <div className="pt-1">
                {!showAdminMfa ? (
                  <button
                    type="button"
                    onClick={handleRequestAdminMfa}
                    className="text-[11px] font-semibold text-neutral-500 hover:text-[#FF9933] flex items-center gap-1"
                  >
                    <KeyRound className="w-3 h-3" />
                    <span>{t('অ্যাডমিন MFA OTP যাচাই চালু করুন (ঐচ্ছিক)', 'Verify with Admin MFA OTP Challenge (Optional)')}</span>
                  </button>
                ) : (
                  <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-neutral-800 dark:text-neutral-200">Admin MFA 6-Digit OTP</span>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAdminMfa(false);
                          setAdminMfaOtp('');
                          setMfaPreview(null);
                        }}
                        className="text-neutral-400 hover:text-neutral-700"
                      >
                        Cancel
                      </button>
                    </div>
                    {mfaPreview && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-300 font-mono">
                        Dev MFA Preview OTP: <strong>{mfaPreview}</strong>
                      </p>
                    )}
                    <input
                      type="text"
                      value={adminMfaOtp}
                      onChange={e => setAdminMfaOtp(e.target.value)}
                      placeholder="Enter 6-digit MFA OTP"
                      className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-mono"
                    />
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-[#FF9933] text-black font-bold text-sm rounded-xl hover:bg-[#ffaa55] transition-all shadow-md shadow-orange-500/20 disabled:opacity-50"
              >
                {loading ? t('যাচাই করা হচ্ছে...', 'Verifying...') : t('লগইন সম্পূর্ণ করুন', 'Login to Account')}
              </button>
            </form>
          )}

          {tab === 'forgot' && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => { setTab('login'); setError(''); setSuccessMsg(''); }}
                className="inline-flex items-center gap-1 text-xs font-bold text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t('লগইনে ফিরে যান', 'Back to Login')}</span>
              </button>

              {!otpSent ? (
                <form onSubmit={handleSendOtp} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                      {t('রেজিস্টার্ড ইমেল বা ফোন নম্বর', 'Registered Email or Phone Number')}
                    </label>
                    <input
                      type="text"
                      required
                      value={forgotIdentifier}
                      onChange={e => setForgotIdentifier(e.target.value)}
                      placeholder="rahul.das@physicsforward.in or 9876543210"
                      className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:border-[#FF9933]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 bg-[#FF9933] text-black font-bold text-sm rounded-xl hover:bg-[#ffaa55]"
                  >
                    {loading ? t('পাঠানো হচ্ছে...', 'Generating OTP...') : t('ওটিপি পাঠান', 'Send Recovery OTP')}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetPassword} className="space-y-4">
                  {devOtpHint && (
                    <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
                      Dev Preview OTP (SMTP unconfigured): <strong className="font-mono text-sm">{devOtpHint}</strong>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                      {t('৬-অঙ্কের ওটিপি কোড', '6-Digit OTP Code')}
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-neutral-400 absolute left-3 top-3" />
                      <input
                        type="text"
                        required
                        value={otpInput}
                        onChange={e => setOtpInput(e.target.value)}
                        placeholder="123456"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                      {t('নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)', 'New Password (min 6 chars)')}
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newPasswordInput}
                      onChange={e => setNewPasswordInput(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 bg-[#FF9933] text-black font-bold text-sm rounded-xl hover:bg-[#ffaa55]"
                  >
                    {loading ? t('আপডেট হচ্ছে...', 'Updating...') : t('পাসওয়ার্ড পরিবর্তন করুন', 'Update Password')}
                  </button>
                </form>
              )}
            </div>
          )}

          {tab === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                  {t('শিক্ষার্থীর পুরো নাম *', 'Full Name *')}
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-neutral-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={e => setRegName(e.target.value)}
                    placeholder="e.g. Rahul Das"
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:border-[#FF9933]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                    {t('মোবাইল নম্বর *', 'Mobile Number *')}
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-neutral-400 absolute left-3 top-3" />
                    <input
                      type="tel"
                      required
                      value={regPhone}
                      onChange={e => setRegPhone(e.target.value)}
                      placeholder="8972263462"
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                    {t('ইমেল (ঐচ্ছিক)', 'Email (Optional)')}
                  </label>
                  <input
                    type="email"
                    value={regEmail}
                    onChange={e => setRegEmail(e.target.value)}
                    placeholder="student@gmail.com"
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                  {t('পাসওয়ার্ড তৈরি করুন *', 'Set Password *')}
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  maxLength={128}
                  value={regPassword}
                  onChange={e => setRegPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                    {t('শিক্ষা পর্ষদ', 'Board')}
                  </label>
                  <select
                    value={regBoard}
                    onChange={e => setRegBoard(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-xs"
                  >
                    {(boards.length > 0 ? boards.filter(b => b.active) : [
                      { id: 'board-wbbse', code: 'WBBSE' },
                      { id: 'board-wbchse', code: 'WBCHSE' },
                      { id: 'board-cbse', code: 'CBSE' }
                    ]).map(b => (
                      <option key={b.id} value={b.id}>{b.code}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                    {t('শ্রেণী', 'Class')}
                  </label>
                  <select
                    value={regClass}
                    onChange={e => setRegClass(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-xs"
                  >
                    {(classes.length > 0 ? classes : [
                      { id: 'class-9', name: 'Class 9' },
                      { id: 'class-10', name: 'Class 10' },
                      { id: 'class-11', name: 'Class 11' },
                      { id: 'class-12', name: 'Class 12' }
                    ]).map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                    {t('মাধ্যম', 'Medium')}
                  </label>
                  <select
                    value={regMedium}
                    onChange={e => setRegMedium(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-xs"
                  >
                    {(mediums.length > 0 ? mediums : [
                      { id: 'med-bn', name: 'Bengali' },
                      { id: 'med-en', name: 'English' }
                    ]).map(m => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                    {t('বিদ্যালয়ের নাম', 'School Name')}
                  </label>
                  <input
                    type="text"
                    value={regSchool}
                    onChange={e => setRegSchool(e.target.value)}
                    placeholder="e.g. Contai High School"
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                    {t('শহর / জেলা', 'City / District')}
                  </label>
                  <input
                    type="text"
                    value={regCity}
                    onChange={e => setRegCity(e.target.value)}
                    placeholder="e.g. Contai"
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-3 bg-[#FF9933] text-black font-bold text-sm rounded-xl hover:bg-[#ffaa55] transition-all shadow-md shadow-orange-500/20 disabled:opacity-50"
              >
                {loading ? t('নিবন্ধন করা হচ্ছে...', 'Registering...') : t('অ্যাকাউন্ট তৈরি সম্পন্ন করুন', 'Complete Registration')}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
