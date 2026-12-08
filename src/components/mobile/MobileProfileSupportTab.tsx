import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import { api, getAuthToken } from '../../services/api';
import { MobileSocialConnect } from '../social/OfficialSocialChannels';
import { NotificationPreferencesPanel } from '../student/NotificationPreferencesPanel';
import {
  AppSettings,
  Board,
  ClassLevel,
  Medium,
  Course,
  UserSession,
  Enrollment,
  PaymentOrder,
  InvoiceRecord
} from '../../types';
import {
  User as UserIcon,
  ShieldCheck,
  MailCheck,
  LogOut,
  MonitorSmartphone,
  Phone,
  Mail,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Send,
  KeyRound,
  Camera,
  Sun,
  Moon,
  Receipt,
  RefreshCw,
  X
} from 'lucide-react';

interface MobileProfileSupportTabProps {
  settings?: AppSettings;
  boards: Board[];
  classes: ClassLevel[];
  mediums: Medium[];
  courses: Course[];
}

export const MobileProfileSupportTab: React.FC<MobileProfileSupportTabProps> = ({
  settings,
  boards,
  classes,
  mediums,
  courses
}) => {
  const { user, authReady, isAuthenticated, logout, refreshUser } = useAuth();
  const { t, lang, languages, setLanguage } = useLanguage();
  const { resolvedTheme, toggleTheme } = useTheme();

  // Editable Profile State
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [city, setCity] = useState(user?.city || '');
  const [school, setSchool] = useState(user?.school || '');
  const [boardId, setBoardId] = useState(user?.boardId || '');
  const [mediumId, setMediumId] = useState(user?.mediumId || '');
  const [classId, setClassId] = useState(user?.classId || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  // Email Verification OTP State
  const [verifyOtpOpen, setVerifyOtpOpen] = useState(false);
  const [verifyOtpCode, setVerifyOtpCode] = useState('');
  const [verifyDevHint, setVerifyDevHint] = useState<string | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  // Sessions & Password
  const [sessions, setSessions] = useState<UserSession[]>([]);
  const [currPwd, setCurrPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);

  // Support / FAQ / Enquiry
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const [enqSubject, setEnqSubject] = useState('');
  const [enqMsg, setEnqMsg] = useState('');
  const [enqSent, setEnqSent] = useState(false);

  // Commerce History (Enrollments, Orders, Invoices)
  const [myEnrollments, setMyEnrollments] = useState<Enrollment[]>([]);
  const [myOrders, setMyOrders] = useState<PaymentOrder[]>([]);
  const [myInvoices, setMyInvoices] = useState<InvoiceRecord[]>([]);
  const [commerceBusyId, setCommerceBusyId] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRecord | null>(null);
  const [commerceMsg, setCommerceMsg] = useState<string | null>(null);

  useEffect(() => {
    setName(user?.name || '');
    setPhone(user?.phone || '');
    setCity(user?.city || '');
    setSchool(user?.school || '');
    setBoardId(user?.boardId || '');
    setMediumId(user?.mediumId || '');
    setClassId(user?.classId || '');
  }, [user]);

  const loadSessions = async () => {
    if (!authReady || !isAuthenticated || !getAuthToken()) return;
    try {
      const list = await api.getSessions();
      setSessions(list);
    } catch {
      // ignore
    }
  };

  const loadCommerce = async () => {
    if (!authReady || !isAuthenticated || !getAuthToken()) return;
    try {
      const [enr, ords, invs] = await Promise.all([
        api.getEnrollments().catch(() => []),
        api.getOrders().catch(() => []),
        api.getInvoices().catch(() => [])
      ]);
      setMyEnrollments(Array.isArray(enr) ? enr : []);
      setMyOrders(Array.isArray(ords) ? ords : []);
      setMyInvoices(Array.isArray(invs) ? invs : []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadSessions();
    loadCommerce();
  }, [authReady, isAuthenticated, user?.id]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileNotice(null);
    try {
      await api.updateProfile({
        name: name.trim(),
        phone: phone.trim(),
        city: city.trim(),
        school: school.trim(),
        boardId: boardId || undefined,
        mediumId: mediumId || undefined,
        classId: classId || undefined
      });
      await refreshUser();
      setProfileNotice(t('প্রোফাইল আপডেট হয়েছে।', 'Profile updated cleanly.'));
    } catch (err) {
      setProfileNotice(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarUpload = async (file: File) => {
    try {
      const res = await api.uploadFile(file, { visibility: 'public' });
      if (res?.asset?.url) {
        await api.updateProfile({ avatar: res.asset.url });
        await refreshUser();
      }
    } catch {
      // ignore
    }
  };

  const handleRequestEmailOtp = async () => {
    setVerifyError(null);
    try {
      const res = await api.requestEmailVerifyOtp();
      if (res.devOtpPreview) setVerifyDevHint(res.devOtpPreview);
      setVerifyOtpOpen(true);
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : 'Failed to send OTP.');
    }
  };

  const handleConfirmEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyError(null);
    try {
      await api.confirmEmailVerifyOtp(verifyOtpCode.trim());
      setVerifyOtpOpen(false);
      setVerifyOtpCode('');
      await refreshUser();
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : 'Invalid OTP.');
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    try {
      const res = await api.revokeSession(sessionId);
      if (res?.sessions) setSessions(res.sessions);
    } catch {
      // ignore
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg(null);
    if (!currPwd || newPwd.length < 6) {
      setPwdMsg(t('বর্তমান ও কমপক্ষে ৬ অক্ষরের নতুন পাসওয়ার্ড দিন।', 'Provide current and min 6-char new password.'));
      return;
    }
    try {
      await api.changePassword(currPwd, newPwd, false);
      setCurrPwd('');
      setNewPwd('');
      setPwdMsg(t('পাসওয়ার্ড পরিবর্তন হয়েছে।', 'Password changed cleanly.'));
    } catch (err) {
      setPwdMsg(err instanceof Error ? err.message : 'Password change failed.');
    }
  };

  const handleSendEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enqMsg.trim()) return;
    await api.submitEnquiry({
      name: user?.name || 'Mobile Student',
      email: user?.email || '',
      phone: user?.phone || '',
      subject: enqSubject.trim() || 'Mobile App Help Request',
      message: enqMsg.trim()
    });
    setEnqSubject('');
    setEnqMsg('');
    setEnqSent(true);
    setTimeout(() => setEnqSent(false), 3500);
  };

  const enrolledCourseTitles = courses
    .filter(c => user?.enrolledCourseIds?.includes(c.id))
    .map(c => t(c.titleBn || c.title, c.title));

  const helplinePhone = settings?.mobileCms?.supportPhone || settings?.contactPhone || '8972263462';
  const supportEmail = settings?.contactEmail || 'suman.acharya.980967@outlook.com';
  const faqs = settings?.websiteCms?.faqs || [];

  return (
    <div className="space-y-4">
      {/* 1. Student Identity Card & Avatar Upload */}
      <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3">
        <div className="flex items-center gap-3">
          <div className="relative w-14 h-14 rounded-2xl bg-[#FF9933]/15 text-[#FF9933] flex items-center justify-center overflow-hidden shrink-0">
            {user?.avatar ? (
              <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
            ) : (
              <UserIcon className="w-7 h-7" />
            )}
            <label className="absolute bottom-0 right-0 w-6 h-6 rounded-tl-lg bg-[#111111] text-white flex items-center justify-center cursor-pointer">
              <Camera className="w-3 h-3" />
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={e => {
                  const f = e.target.files?.[0];
                  if (f) handleAvatarUpload(f);
                }}
              />
            </label>
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="text-sm font-black truncate">{user?.name || 'Student'}</h4>
            <p className="text-[11px] text-neutral-500 truncate">{user?.email}</p>
            <p className="text-[10px] font-mono text-neutral-400">ID: {user?.id}</p>
          </div>
        </div>

        {/* Email OTP Verification */}
        <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <MailCheck className={`w-4 h-4 ${user?.emailVerified ? 'text-emerald-600' : 'text-amber-500'}`} />
            <span className="font-bold">
              {user?.emailVerified ? t('ইমেইল ভেরিফাইড', 'Email Verified') : t('ইমেইল ভেরিফাই বাকি', 'Email Unverified')}
            </span>
          </div>
          {!user?.emailVerified && (
            <button
              type="button"
              onClick={handleRequestEmailOtp}
              className="min-h-[34px] px-2.5 rounded-lg bg-[#FF9933] text-black font-bold text-[11px]"
            >
              {t('OTP দিয়ে যাচাই', 'Verify OTP')}
            </button>
          )}
        </div>

        {verifyOtpOpen && (
          <form onSubmit={handleConfirmEmailOtp} className="space-y-2 p-2.5 rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 text-xs">
            {verifyDevHint && (
              <p className="text-[10px] font-mono">
                OTP Preview: <strong>{verifyDevHint}</strong>
              </p>
            )}
            {verifyError && <p className="text-[11px] text-red-600">{verifyError}</p>}
            <div className="flex gap-2">
              <input
                type="text"
                value={verifyOtpCode}
                onChange={e => setVerifyOtpCode(e.target.value)}
                placeholder="Enter 6-digit OTP"
                className="flex-1 min-h-[38px] px-2.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 font-mono text-xs"
              />
              <button type="submit" className="min-h-[38px] px-3 rounded-lg bg-[#111111] text-white font-bold text-[11px]">
                Verify
              </button>
            </div>
          </form>
        )}

        {/* Academic Enrollment Read-Only Card */}
        <div className="p-2.5 rounded-xl bg-orange-50/60 dark:bg-orange-950/20 border border-orange-200/70 dark:border-orange-900/50 text-[11px] space-y-1">
          <p className="font-bold text-[#FF9933] uppercase text-[10px]">
            {t('বর্তমান ব্যাচ ও এনরোলমেন্ট (শুধু পাঠযোগ্য)', 'Academic Enrollment (Read-only)')}
          </p>
          <p>
            <strong>{t('ব্যাচ:', 'Batch:')}</strong> {user?.currentBatchName || t('নির্ধারিত নয়', 'Not assigned')}
          </p>
          <p>
            <strong>{t('কোর্সসমূহ:', 'Courses:')}</strong>{' '}
            {enrolledCourseTitles.length > 0 ? enrolledCourseTitles.join(', ') : t('ফ্রি অ্যাক্সেস', 'Open Access')}
          </p>
        </div>

        {/* App Theme & Synced Language Controls */}
        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={toggleTheme}
            className="w-full min-h-[40px] px-3 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-xs font-bold flex items-center justify-center gap-1.5"
          >
            {resolvedTheme === 'dark' ? <Sun className="w-3.5 h-3.5 text-[#FF9933]" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{resolvedTheme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
          </button>
          <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-bold text-neutral-500">
              <span>{t('অ্যাপ ও ওয়েবসাইটের ভাষা', 'Preferred Account Language')}</span>
              <span>{t('ওয়েব + অ্যাপে সিঙ্ক', 'Synced')}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {languages.filter(l => l.active).map(l => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => setLanguage(l.code, 'mobile')}
                  className={`flex-1 min-h-[36px] px-2.5 rounded-lg text-xs font-bold transition-colors ${
                    lang === l.code
                      ? 'bg-[#FF9933] text-black'
                      : 'bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200'
                  }`}
                >
                  {l.nativeName}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 1B. My Enrollments & Purchases (Synced with Web) */}
      <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3 text-xs">
        <div className="flex items-center justify-between">
          <h5 className="font-extrabold flex items-center gap-1.5">
            <Receipt className="w-4 h-4 text-[#FF9933]" />
            <span>{t('আমার এনরোলমেন্ট ও অর্ডার', 'My Enrollments & Purchases')}</span>
          </h5>
          <button
            type="button"
            onClick={loadCommerce}
            className="p-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-neutral-500"
            title="Refresh purchases"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>

        {commerceMsg && <p className="text-[11px] font-bold text-[#FF9933]">{commerceMsg}</p>}

        {myEnrollments.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[10px] font-bold uppercase text-neutral-500">{t('এনরোলমেন্ট স্ট্যাটাস', 'Enrollments')}</p>
            {myEnrollments.map(enr => {
              const c = courses.find(x => x.id === enr.courseId);
              return (
                <div key={enr.id} className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 flex items-center justify-between gap-2 text-[11px]">
                  <div className="min-w-0">
                    <p className="font-bold truncate">{c ? t(c.titleBn || c.title, c.title) : enr.courseId}</p>
                    <p className="text-[10px] text-neutral-500">
                      {enr.batchName ? `${enr.batchName} · ` : ''}{enr.source || 'paid'}
                    </p>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                    enr.status === 'active' || enr.status === 'completed'
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : enr.status === 'pending'
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                      : 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                  }`}>
                    {enr.status}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase text-neutral-500">{t('পেমেন্ট ও ইনভয়েস', 'Orders & Invoices')} ({myOrders.length})</p>
          {myOrders.length === 0 ? (
            <p className="text-[11px] text-neutral-500">{t('কোনো অর্ডার পাওয়া যায়নি।', 'No purchase records yet.')}</p>
          ) : (
            myOrders.map(ord => {
              const isUnpaid = ['pending', 'initiated', 'failed'].includes(ord.status);
              const inv = myInvoices.find(i => i.orderId === ord.id || i.invoiceNumber === ord.invoiceNumber);
              return (
                <div key={ord.id} className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 space-y-2 text-[11px]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold truncate">{ord.courseTitle}</p>
                      <p className="text-[10px] font-mono text-neutral-500">
                        {ord.invoiceNumber} · {ord.status.toUpperCase()}
                      </p>
                    </div>
                    <span className="font-mono font-black text-neutral-900 dark:text-white tabular-nums shrink-0">
                      ₹{ord.amount}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {isUnpaid && (
                      <>
                        <button
                          type="button"
                          disabled={commerceBusyId === ord.id}
                          onClick={async () => {
                            setCommerceBusyId(ord.id);
                            try {
                              await api.retryOrder(ord.id);
                              setCommerceMsg(t('পেমেন্ট পুনরায় শুরু হয়েছে।', 'Payment attempt retried.'));
                              await loadCommerce();
                            } catch (err) {
                              setCommerceMsg(err instanceof Error ? err.message : 'Retry failed');
                            } finally {
                              setCommerceBusyId(null);
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#FF9933] text-black font-black text-[10px]"
                        >
                          {t('রিট্রাই', 'Retry')}
                        </button>
                        {confirmCancelId === ord.id ? (
                          <button
                            type="button"
                            disabled={commerceBusyId === ord.id}
                            onClick={async () => {
                              setCommerceBusyId(ord.id);
                              try {
                                await api.cancelOrder(ord.id, 'Cancelled in mobile app');
                                setConfirmCancelId(null);
                                setCommerceMsg(t('অর্ডার বাতিল হয়েছে।', 'Order cancelled.'));
                                await loadCommerce();
                              } catch (err) {
                                setCommerceMsg(err instanceof Error ? err.message : 'Cancel failed');
                              } finally {
                                setCommerceBusyId(null);
                              }
                            }}
                            className="px-2.5 py-1 rounded-lg bg-red-600 text-white font-black text-[10px]"
                          >
                            {t('নিশ্চিত বাতিল', 'Confirm Cancel')}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(ord.id)}
                            className="px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 font-bold text-[10px]"
                          >
                            {t('বাতিল', 'Cancel')}
                          </button>
                        )}
                      </>
                    )}
                    {inv && (
                      <button
                        type="button"
                        onClick={() => setSelectedInvoice(inv)}
                        className="px-2.5 py-1 rounded-lg border border-neutral-300 dark:border-neutral-600 font-bold text-[10px]"
                      >
                        {t('ইনভয়েস দেখুন', 'View Invoice')}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {selectedInvoice && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-3">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl w-full max-w-sm p-4 border border-neutral-200 dark:border-neutral-800 space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-neutral-100 dark:border-neutral-800 pb-2">
              <div>
                <p className="text-[10px] font-black text-[#FF9933] uppercase">{selectedInvoice.issuerName}</p>
                <p className="font-black text-sm">{selectedInvoice.invoiceNumber}</p>
              </div>
              <button type="button" onClick={() => setSelectedInvoice(null)} className="p-1 text-neutral-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1 font-mono text-[11px] tabular-nums">
              <div className="flex justify-between"><span>Course:</span><span className="font-sans font-bold text-right">{selectedInvoice.courseTitle}</span></div>
              <div className="flex justify-between"><span>Status:</span><span className="uppercase font-bold">{selectedInvoice.status}</span></div>
              <div className="flex justify-between"><span>Discount:</span><span>-₹{selectedInvoice.discountAmount}</span></div>
              <div className="flex justify-between"><span>Tax:</span><span>₹{selectedInvoice.taxAmount}</span></div>
              <div className="flex justify-between font-black text-sm pt-1 border-t border-neutral-200 dark:border-neutral-700">
                <span>Total:</span><span>₹{selectedInvoice.totalAmount}</span>
              </div>
              {(selectedInvoice.refundedAmount ?? 0) > 0 && (
                <div className="flex justify-between text-purple-600">
                  <span>Refunded:</span><span>-₹{selectedInvoice.refundedAmount}</span>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSelectedInvoice(null)}
              className="w-full py-2.5 rounded-xl bg-[#FF9933] text-black font-black text-xs"
            >
              {t('বন্ধ করুন', 'Close')}
            </button>
          </div>
        </div>
      )}

      {/* 2. Edit Contact & Academic Info */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-2.5 text-xs"
      >
        <h5 className="font-extrabold">{t('প্রোফাইল তথ্য এডিট করুন', 'Edit Personal Details')}</h5>
        {profileNotice && <p className="text-[11px] font-bold text-emerald-600">{profileNotice}</p>}
        <input
          type="text"
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="Name"
          className="w-full min-h-[40px] px-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700"
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            type="tel"
            value={phone}
            onChange={e => setPhone(e.target.value)}
            placeholder="Phone"
            className="w-full min-h-[40px] px-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700"
          />
          <input
            type="text"
            value={city}
            onChange={e => setCity(e.target.value)}
            placeholder="City"
            className="w-full min-h-[40px] px-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700"
          />
        </div>
        <input
          type="text"
          value={school}
          onChange={e => setSchool(e.target.value)}
          placeholder="School / Institution"
          className="w-full min-h-[40px] px-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700"
        />
        <div className="grid grid-cols-3 gap-1.5">
          <select
            value={boardId}
            onChange={e => setBoardId(e.target.value)}
            className="min-h-[38px] px-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-[11px]"
          >
            <option value="">Board</option>
            {boards.map(b => (
              <option key={b.id} value={b.id}>
                {b.code || b.name}
              </option>
            ))}
          </select>
          <select
            value={mediumId}
            onChange={e => setMediumId(e.target.value)}
            className="min-h-[38px] px-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-[11px]"
          >
            <option value="">Medium</option>
            {mediums.map(m => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <select
            value={classId}
            onChange={e => setClassId(e.target.value)}
            className="min-h-[38px] px-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-[11px]"
          >
            <option value="">Class</option>
            {classes.map(c => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          disabled={savingProfile}
          className="w-full min-h-[42px] rounded-xl bg-[#FF9933] text-black font-black"
        >
          {savingProfile ? '...' : t('পরিবর্তন সেভ করুন', 'Save Profile')}
        </button>
      </form>

      {/* 2B. Notification Preferences & Registered Devices */}
      <NotificationPreferencesPanel compact platform="android" />

      {/* 3. Active Sessions & Password */}
      <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3 text-xs">
        <h5 className="font-extrabold flex items-center gap-1.5">
          <MonitorSmartphone className="w-4 h-4 text-[#FF9933]" />
          <span>{t('সক্রিয় সেশন ও ডিভাইস', 'Active Devices & Sessions')} ({sessions.length})</span>
        </h5>
        <div className="space-y-2">
          {sessions.map(s => (
            <div
              key={s.id}
              className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 flex items-center justify-between gap-2 text-[11px]"
            >
              <div className="min-w-0">
                <p className="font-bold truncate">
                  {s.portal} {s.isCurrent ? '(This Device)' : ''}
                </p>
                <p className="text-[10px] text-neutral-500 truncate">{s.deviceLabel}</p>
              </div>
              {!s.isCurrent && (
                <button
                  type="button"
                  onClick={() => handleRevokeSession(s.id)}
                  className="min-h-[34px] px-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 font-bold text-[10px]"
                >
                  Revoke
                </button>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={handleChangePassword} className="space-y-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
          <p className="font-bold flex items-center gap-1.5">
            <KeyRound className="w-3.5 h-3.5 text-[#FF9933]" />
            <span>{t('পাসওয়ার্ড পরিবর্তন', 'Change Password')}</span>
          </p>
          {pwdMsg && <p className="text-[11px] font-bold text-[#FF9933]">{pwdMsg}</p>}
          <input
            type="password"
            value={currPwd}
            onChange={e => setCurrPwd(e.target.value)}
            placeholder={t('বর্তমান পাসওয়ার্ড', 'Current Password')}
            className="w-full min-h-[38px] px-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700"
          />
          <input
            type="password"
            value={newPwd}
            onChange={e => setNewPwd(e.target.value)}
            placeholder={t('নতুন পাসওয়ার্ড', 'New Password')}
            className="w-full min-h-[38px] px-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700"
          />
          <button
            type="submit"
            className="w-full min-h-[40px] rounded-xl bg-neutral-900 dark:bg-neutral-800 text-white font-bold"
          >
            {t('পাসওয়ার্ড আপডেট করো', 'Update Password')}
          </button>
        </form>

        <button
          type="button"
          onClick={logout}
          className="w-full min-h-[44px] rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 font-black flex items-center justify-center gap-2"
        >
          <LogOut className="w-4 h-4" />
          <span>{t('লগআউট করুন', 'Logout from App')}</span>
        </button>
      </div>

      {/* 4. Support & Helpline & FAQs */}
      <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3 text-xs">
        <h5 className="font-extrabold flex items-center gap-1.5">
          <HelpCircle className="w-4 h-4 text-[#FF9933]" />
          <span>{t('সাপোর্ট ও হেল্পডেস্ক', 'Helpdesk & Support')}</span>
        </h5>
        <div className="grid grid-cols-1 gap-2">
          <a
            href={`tel:${helplinePhone}`}
            className="min-h-[42px] px-3 rounded-xl bg-orange-50 dark:bg-orange-950/30 text-[#FF9933] font-bold flex items-center justify-center gap-2"
          >
            <Phone className="w-3.5 h-3.5" />
            <span>{helplinePhone}</span>
          </a>
          <a
            href={`mailto:${supportEmail}`}
            className="min-h-[42px] px-3 rounded-xl bg-neutral-100 dark:bg-neutral-800 font-bold flex items-center justify-center gap-2"
          >
            <Mail className="w-3.5 h-3.5" />
            <span className="truncate">{supportEmail}</span>
          </a>
        </div>

        {/* FAQs Accordion */}
        {faqs.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-neutral-200 dark:border-neutral-800">
            <p className="font-bold text-[11px] uppercase text-neutral-500">FAQs</p>
            {faqs.map(faq => {
              const expanded = openFaqId === faq.id;
              return (
                <div key={faq.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaqId(expanded ? null : faq.id)}
                    className="w-full min-h-[40px] p-2.5 flex items-center justify-between text-left font-bold text-[11px]"
                  >
                    <span>{t(faq.questionBn || faq.question, faq.question)}</span>
                    {expanded ? <ChevronUp className="w-3.5 h-3.5 shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                  {expanded && (
                    <div className="px-2.5 pb-2.5 text-[11px] text-neutral-600 dark:text-neutral-400">
                      {t(faq.answerBn || faq.answer, faq.answer)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Enquiry Ticket Form */}
        <form onSubmit={handleSendEnquiry} className="space-y-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
          <p className="font-bold flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#FF9933]" />
            <span>{t('সরাসরি সাপোর্ট মেসেজ পাঠান', 'Submit Support Ticket')}</span>
          </p>
          {enqSent && (
            <p className="text-[11px] font-bold text-emerald-600">
              {t('আপনার মেসেজ অ্যাডমিন টিমের কাছে পৌঁছে গেছে!', 'Ticket received by support team!')}
            </p>
          )}
          <input
            type="text"
            value={enqSubject}
            onChange={e => setEnqSubject(e.target.value)}
            placeholder={t('বিষয় (যেমন: পেমেন্ট বা ব্যাচ)', 'Subject (e.g., Course Access)')}
            className="w-full min-h-[38px] px-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700"
          />
          <textarea
            rows={2}
            required
            value={enqMsg}
            onChange={e => setEnqMsg(e.target.value)}
            placeholder={t('বিস্তারিত লিখুন...', 'Describe your issue...')}
            className="w-full p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700"
          />
          <button
            type="submit"
            className="w-full min-h-[42px] rounded-xl bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black font-black flex items-center justify-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{t('মেসেজ পাঠান', 'Send Ticket')}</span>
          </button>
        </form>
      </div>

      {/* Official Social Channels */}
      <MobileSocialConnect channels={settings?.socialChannels} mode="full" />
    </div>
  );
};
