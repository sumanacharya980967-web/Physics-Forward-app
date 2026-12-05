import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import { api } from '../../services/api';
import { Board, ClassLevel, Medium } from '../../types';
import {
  Mail,
  Lock,
  User as UserIcon,
  Phone,
  ShieldCheck,
  Sun,
  Moon,
  Languages,
  ArrowRight,
  KeyRound,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

interface MobileAuthScreenProps {
  brandName?: string;
  tagline?: string;
  boards: Board[];
  classes: ClassLevel[];
  mediums: Medium[];
}

export const MobileAuthScreen: React.FC<MobileAuthScreenProps> = ({
  brandName = 'PHYSICS FORWARD',
  tagline = 'Understand Physics. Move Forward.',
  boards = [],
  classes = [],
  mediums = []
}) => {
  const { login, register, authError } = useAuth();
  const { t, lang, setLanguage } = useLanguage();
  const { resolvedTheme, toggleTheme } = useTheme();

  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Login fields
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [password, setPassword] = useState('');

  // Register fields
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regBoardId, setRegBoardId] = useState(boards[0]?.id || 'board-wbbse');
  const [regMediumId, setRegMediumId] = useState(mediums[0]?.id || 'med-bn');
  const [regClassId, setRegClassId] = useState(classes[0]?.id || 'cls-10');
  const [regSchool, setRegSchool] = useState('');
  const [regCity, setRegCity] = useState('');

  // Forgot / Reset fields
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetStep, setResetStep] = useState<1 | 2>(1);
  const [resetOtp, setResetOtp] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setSuccessMsg(null);
    if (!emailOrPhone.trim() || !password) {
      setLocalError(t('ইমেইল/ফোন এবং পাসওয়ার্ড দিন।', 'Enter email/phone and password.'));
      return;
    }
    setLoading(true);
    try {
      await login(emailOrPhone.trim(), password, 'student', undefined, 'student_app');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setSuccessMsg(null);
    if (!regName.trim() || !regEmail.trim() || !regPhone.trim() || regPassword.length < 6) {
      setLocalError(t('নাম, ইমেইল, ফোন ও কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।', 'Provide name, email, phone and at least 6-char password.'));
      return;
    }
    setLoading(true);
    try {
      await register({
        name: regName.trim(),
        email: regEmail.trim(),
        phone: regPhone.trim(),
        password: regPassword,
        role: 'student',
        portal: 'student_app',
        boardId: regBoardId,
        mediumId: regMediumId,
        classId: regClassId,
        school: regSchool.trim(),
        city: regCity.trim()
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRequestResetOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setSuccessMsg(null);
    setDevOtpHint(null);
    if (!resetIdentifier.trim()) {
      setLocalError(t('ইমেইল বা মোবাইল নম্বর লিখুন।', 'Enter your registered email or mobile.'));
      return;
    }
    setLoading(true);
    try {
      const res = await api.forgotPassword(resetIdentifier.trim());
      if (res.devOtpPreview) setDevOtpHint(res.devOtpPreview);
      setSuccessMsg(t('রিসেট OTP পাঠানো হয়েছে।', 'Reset OTP sent to your registered contact.'));
      setResetStep(2);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Failed to send reset OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setSuccessMsg(null);
    if (!resetOtp.trim() || resetNewPassword.length < 6) {
      setLocalError(t('সঠিক OTP এবং কমপক্ষে ৬ অক্ষরের নতুন পাসওয়ার্ড দিন।', 'Enter valid OTP and new password (min 6 chars).'));
      return;
    }
    setLoading(true);
    try {
      await api.resetPassword(resetIdentifier.trim(), resetOtp.trim(), resetNewPassword);
      setSuccessMsg(t('পাসওয়ার্ড আপডেট হয়েছে। এখন লগইন করুন।', 'Password updated. Sign in with your new password.'));
      setMode('login');
      setEmailOrPhone(resetIdentifier.trim());
      setPassword('');
      setResetStep(1);
      setResetOtp('');
      setResetNewPassword('');
      setDevOtpHint(null);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Reset failed.');
    } finally {
      setLoading(false);
    }
  };

  const activeError = localError || authError;

  return (
    <div className="flex-1 flex flex-col bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-zinc-100 overflow-y-auto">
      {/* Compact Brand Header */}
      <div className="bg-[#111111] text-white px-4 pt-5 pb-4 space-y-3 border-b border-neutral-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FF9933] text-black font-black flex items-center justify-center text-base">
              PF
            </div>
            <div>
              <h2 className="text-sm font-black tracking-tight text-white leading-none">{brandName}</h2>
              <p className="text-[10px] text-neutral-400 mt-1">{tagline}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLanguage(lang === 'bn' ? 'en' : 'bn')}
              className="min-h-[36px] px-2 rounded-lg bg-neutral-800 text-neutral-200 text-[10px] font-bold flex items-center gap-1"
              title="Toggle Language"
            >
              <Languages className="w-3.5 h-3.5 text-[#FF9933]" />
              <span>{lang === 'bn' ? 'EN' : 'বাং'}</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="min-h-[36px] min-w-[36px] rounded-lg bg-neutral-800 text-neutral-200 flex items-center justify-center"
              title="Toggle Dark Mode"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4 text-[#FF9933]" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1 bg-neutral-900 p-1 rounded-xl border border-neutral-800">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setLocalError(null);
            }}
            className={`min-h-[40px] rounded-lg text-[11px] font-bold transition-colors ${
              mode === 'login' ? 'bg-[#FF9933] text-black font-extrabold' : 'text-neutral-400 hover:text-white'
            }`}
          >
            {t('লগইন', 'Sign In')}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setLocalError(null);
            }}
            className={`min-h-[40px] rounded-lg text-[11px] font-bold transition-colors ${
              mode === 'register' ? 'bg-[#FF9933] text-black font-extrabold' : 'text-neutral-400 hover:text-white'
            }`}
          >
            {t('নতুন অ্যাকাউন্ট', 'Sign Up')}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('forgot');
              setLocalError(null);
            }}
            className={`min-h-[40px] rounded-lg text-[11px] font-bold transition-colors ${
              mode === 'forgot' ? 'bg-[#FF9933] text-black font-extrabold' : 'text-neutral-400 hover:text-white'
            }`}
          >
            {t('রিসেট', 'Reset')}
          </button>
        </div>
      </div>

      {/* Form Body */}
      <div className="p-4 space-y-3.5 flex-1">
        {activeError && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{activeError}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-xs flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        {mode === 'login' && (
          <form onSubmit={handleLoginSubmit} className="space-y-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-neutral-600 dark:text-neutral-400">
                {t('ইমেইল বা মোবাইল নম্বর', 'Email or Mobile Number')}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={emailOrPhone}
                  onChange={e => setEmailOrPhone(e.target.value)}
                  placeholder="rahul.das@physicsforward.in"
                  className="w-full min-h-[44px] pl-9 pr-3 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-hidden focus:border-[#FF9933]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-neutral-600 dark:text-neutral-400">
                {t('পাসওয়ার্ড', 'Password')}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[44px] pl-9 pr-3 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-hidden focus:border-[#FF9933]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[46px] rounded-xl bg-[#FF9933] hover:bg-[#ffaa55] text-black font-black text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              <span>{loading ? t('লগইন হচ্ছে...', 'Signing in...') : t('অ্যাপে প্রবেশ করো', 'Sign In to App')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="p-3 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-1.5 text-[11px]">
              <p className="font-bold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#FF9933]" />
                <span>{t('ওয়েবসাইট ও অ্যাপ একই অ্যাকাউন্ট', 'Unified Web & Mobile Account')}</span>
              </p>
              <p className="text-neutral-500 dark:text-neutral-400 text-[10px]">
                {t('আপনার ওয়েবসাইটের লগইন তথ্য দিয়েই এখানে লগইন করুন।', 'Use the same student credentials across website and mobile app.')}
              </p>
              {import.meta.env.DEV && (
                <button
                  type="button"
                  onClick={() => {
                    setEmailOrPhone('rahul.das@physicsforward.in');
                    setPassword('physics123');
                  }}
                  className="text-[10px] font-bold text-[#FF9933] hover:underline"
                >
                  {t('ডেমো স্টুডেন্ট তথ্য বসাও (Rahul Das)', 'Fill demo student credentials (Rahul Das)')}
                </button>
              )}
            </div>
          </form>
        )}

        {mode === 'register' && (
          <form onSubmit={handleRegisterSubmit} className="space-y-2.5">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-neutral-600 dark:text-neutral-400">{t('পুরো নাম *', 'Full Name *')}</label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={regName}
                  onChange={e => setRegName(e.target.value)}
                  placeholder="Subhamoy Mondal"
                  className="w-full min-h-[44px] pl-9 pr-3 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-hidden focus:border-[#FF9933]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-neutral-600 dark:text-neutral-400">{t('ইমেইল *', 'Email *')}</label>
                <input
                  type="email"
                  value={regEmail}
                  onChange={e => setRegEmail(e.target.value)}
                  placeholder="student@example.com"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-hidden focus:border-[#FF9933]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-neutral-600 dark:text-neutral-400">{t('মোবাইল *', 'Mobile *')}</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={regPhone}
                    onChange={e => setRegPhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full min-h-[44px] pl-9 pr-3 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-hidden focus:border-[#FF9933]"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-neutral-500">{t('বোর্ড', 'Board')}</label>
                <select
                  value={regBoardId}
                  onChange={e => setRegBoardId(e.target.value)}
                  className="w-full min-h-[42px] px-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-[11px]"
                >
                  {boards.filter(b => b.active !== false && !b.archived).map(b => (
                    <option key={b.id} value={b.id}>
                      {b.code || b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-neutral-500">{t('মাধ্যম', 'Medium')}</label>
                <select
                  value={regMediumId}
                  onChange={e => setRegMediumId(e.target.value)}
                  className="w-full min-h-[42px] px-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-[11px]"
                >
                  {mediums.filter(m => m.active !== false && !m.archived).map(m => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-neutral-500">{t('শ্রেণি', 'Class')}</label>
                <select
                  value={regClassId}
                  onChange={e => setRegClassId(e.target.value)}
                  className="w-full min-h-[42px] px-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-[11px]"
                >
                  {classes.filter(c => c.active !== false && !c.archived).map(c => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={regCity}
                onChange={e => setRegCity(e.target.value)}
                placeholder={t('শহর (ঐচ্ছিক)', 'City (Optional)')}
                className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-xs"
              />
              <input
                type="text"
                value={regSchool}
                onChange={e => setRegSchool(e.target.value)}
                placeholder={t('স্কুল (ঐচ্ছিক)', 'School (Optional)')}
                className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-neutral-600 dark:text-neutral-400">
                {t('পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর) *', 'Password (min 6 chars) *')}
              </label>
              <input
                type="password"
                value={regPassword}
                onChange={e => setRegPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full min-h-[44px] px-3 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-hidden focus:border-[#FF9933]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[46px] rounded-xl bg-[#FF9933] hover:bg-[#ffaa55] text-black font-black text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              <span>{loading ? t('তৈরি হচ্ছে...', 'Creating Account...') : t('রেজিস্ট্রেশন সম্পূর্ণ করো', 'Create Student Account')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        {mode === 'forgot' && (
          <div className="space-y-3">
            {resetStep === 1 ? (
              <form onSubmit={handleRequestResetOtp} className="space-y-3">
                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  {t(
                    'আপনার নিবন্ধিত ইমেইল বা মোবাইল নম্বর দিন — রিসেট OTP পাঠানো হবে।',
                    'Enter your registered email or mobile number to receive a reset OTP.'
                  )}
                </p>
                <input
                  type="text"
                  value={resetIdentifier}
                  onChange={e => setResetIdentifier(e.target.value)}
                  placeholder="rahul.das@physicsforward.in"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-xs"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[44px] rounded-xl bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black font-bold text-xs flex items-center justify-center gap-2"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{loading ? t('পাঠানো হচ্ছে...', 'Sending...') : t('রিসেট OTP পাঠাও', 'Send Reset OTP')}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleConfirmReset} className="space-y-3">
                {devOtpHint && (
                  <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200 font-mono">
                    Dev OTP Preview: <strong>{devOtpHint}</strong>
                  </div>
                )}
                <input
                  type="text"
                  value={resetOtp}
                  onChange={e => setResetOtp(e.target.value)}
                  placeholder={t('৬ সংখ্যার OTP', 'Enter 6-digit OTP')}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-xs font-mono"
                />
                <input
                  type="password"
                  value={resetNewPassword}
                  onChange={e => setResetNewPassword(e.target.value)}
                  placeholder={t('নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)', 'New password (min 6 chars)')}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-xs"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setResetStep(1)}
                    className="flex-1 min-h-[44px] rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-bold"
                  >
                    {t('পিছনে', 'Back')}
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-2 min-h-[44px] px-4 rounded-xl bg-[#FF9933] text-black font-black text-xs"
                  >
                    {loading ? t('আপডেট হচ্ছে...', 'Updating...') : t('পাসওয়ার্ড রিসেট করো', 'Reset Password')}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
