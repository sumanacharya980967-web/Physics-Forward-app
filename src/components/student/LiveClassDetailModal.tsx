import React, { useEffect, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { api } from '../../services/api';
import {
  AttendanceStatus,
  Batch,
  Course,
  LiveClass,
  LiveClassLifecycleStatus
} from '../../types';
import {
  COMMON_TIMEZONES,
  formatDateTimeInTz,
  formatTimeOnlyInTz,
  getBrowserTimezone,
  safeHttpUrl
} from '../../utils/time';
import {
  X,
  Calendar,
  Clock,
  Video,
  Bell,
  BellOff,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Copy,
  RefreshCw,
  PlayCircle,
  Lock,
  History,
  FileText,
  Radio,
  Ban
} from 'lucide-react';

interface LiveClassDetailModalProps {
  liveClassId: string;
  initialClass?: LiveClass;
  batches?: Batch[];
  courses?: Course[];
  timezone?: string;
  showHistory?: boolean;
  isStaff?: boolean;
  onClose: () => void;
  onWatchRecording?: (recordingId: string, fallbackUrl?: string) => void;
  onUpdated?: () => void;
}

export const LiveClassDetailModal: React.FC<LiveClassDetailModalProps> = ({
  liveClassId,
  initialClass,
  batches = [],
  courses = [],
  timezone,
  showHistory = false,
  isStaff = false,
  onClose,
  onWatchRecording,
  onUpdated
}) => {
  const { t, lang } = useLanguage();
  const [liveClass, setLiveClass] = useState<LiveClass | null>(initialClass || null);
  const [recordingInfo, setRecordingInfo] = useState<{
    available: boolean;
    status: string;
    id?: string;
    title?: string;
    durationMinutes?: number;
    accessible?: boolean;
    message?: string;
  } | null>(null);
  const [myAttendanceStatus, setMyAttendanceStatus] = useState<AttendanceStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'history'>('overview');
  const [displayTz, setDisplayTz] = useState<string>(
    timezone || initialClass?.timezone || getBrowserTimezone() || 'Asia/Kolkata'
  );

  // Join room state
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joinSession, setJoinSession] = useState<{
    joinUrl: string;
    passcode?: string;
    provider: string;
    providerClassId?: string;
    joinNotes?: string;
    expiresInSeconds: number;
  } | null>(null);
  const [copiedPasscode, setCopiedPasscode] = useState(false);

  // Reminder state
  const [reminderEnabled, setReminderEnabled] = useState<boolean>(
    Boolean(initialClass?.myReminderEnabled)
  );
  const [reminderLead, setReminderLead] = useState<number>(
    initialClass?.myReminderLeadMinutes || initialClass?.reminderMinutesBefore || 15
  );
  const [savingReminder, setSavingReminder] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const loadDetail = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getLiveClassDetail(liveClassId);
      setLiveClass(res.liveClass);
      setRecordingInfo(res.recording);
      setMyAttendanceStatus(res.myAttendanceStatus);
      setReminderEnabled(Boolean(res.liveClass.myReminderEnabled));
      setReminderLead(
        res.liveClass.myReminderLeadMinutes || res.liveClass.reminderMinutesBefore || 15
      );
      if (!timezone && res.liveClass.timezone) {
        setDisplayTz(res.liveClass.timezone);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('লাইভ ক্লাসের তথ্য লোড করা যায়নি।', 'Failed to load live class details.')
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [liveClassId]);

  const handleJoin = async () => {
    if (!liveClass) return;
    setJoining(true);
    setJoinError(null);
    try {
      const res = await api.joinLiveClass(liveClass.id);
      setJoinSession({
        joinUrl: res.joinUrl,
        passcode: res.passcode,
        provider: res.provider,
        providerClassId: res.providerClassId,
        joinNotes: res.joinNotes,
        expiresInSeconds: res.expiresInSeconds
      });
      setLiveClass(res.liveClass);
    } catch (err) {
      setJoinError(
        err instanceof Error
          ? err.message
          : t('লাইভ ক্লাসে যোগ দেওয়া যায়নি।', 'Unable to verify join session.')
      );
    } finally {
      setJoining(false);
    }
  };

  const handleToggleReminder = async (nextEnabled: boolean, nextLead: number) => {
    if (!liveClass) return;
    setSavingReminder(true);
    setStatusFeedback(null);
    try {
      const res = await api.toggleLiveReminder(liveClass.id, {
        enabled: nextEnabled,
        leadMinutes: nextLead
      });
      setReminderEnabled(res.reminder.enabled);
      setReminderLead(res.reminder.leadMinutes);
      setStatusFeedback(
        res.reminder.enabled
          ? t(
              `${res.reminder.leadMinutes} মিনিট আগে রিমাইন্ডার চালু হয়েছে (ওয়েব ও অ্যাপ সিঙ্ক)।`,
              `Reminder active (${res.reminder.leadMinutes}m before) across Web & Mobile.`
            )
          : t('রিমাইন্ডার বন্ধ করা হয়েছে।', 'Reminder turned off.')
      );
      onUpdated?.();
    } catch (err) {
      setStatusFeedback(
        err instanceof Error
          ? err.message
          : t('রিমাইন্ডার আপডেট করা যায়নি।', 'Could not update reminder.')
      );
    } finally {
      setSavingReminder(false);
    }
  };

  const effStatus: LiveClassLifecycleStatus =
    liveClass?.effectiveStatus ||
    liveClass?.lifecycleStatus ||
    (liveClass?.status === 'live'
      ? 'live'
      : liveClass?.status === 'completed'
      ? 'completed'
      : 'published');

  const batchObj = batches.find(b => b.id === liveClass?.batchId);
  const courseObj = courses.find(c => c.id === liveClass?.courseId || c.id === batchObj?.courseId);
  const startIso = liveClass?.scheduledStartTime || liveClass?.scheduledAt;
  const endIso =
    liveClass?.scheduledEndTime ||
    (startIso && liveClass?.durationMinutes
      ? new Date(new Date(startIso).getTime() + liveClass.durationMinutes * 60000).toISOString()
      : undefined);

  const safeJoinHref = safeHttpUrl(joinSession?.joinUrl);

  const getStatusLabel = (status: LiveClassLifecycleStatus) => {
    switch (status) {
      case 'live':
        return {
          text: t('এখন লাইভ চলছে', 'Live Now'),
          cls: 'text-red-600 dark:text-red-400',
          icon: <Radio className="w-4 h-4 shrink-0" />
        };
      case 'cancelled':
        return {
          text: t('বাতিল করা হয়েছে', 'Cancelled'),
          cls: 'text-red-600 dark:text-red-400',
          icon: <Ban className="w-4 h-4 shrink-0" />
        };
      case 'completed':
        return {
          text: t('সম্পন্ন হয়েছে', 'Completed'),
          cls: 'text-emerald-600 dark:text-emerald-400',
          icon: <CheckCircle2 className="w-4 h-4 shrink-0" />
        };
      case 'rescheduled':
        return {
          text: t('পুনঃনির্ধারিত', 'Rescheduled'),
          cls: 'text-[#FF9933]',
          icon: <Calendar className="w-4 h-4 shrink-0" />
        };
      case 'draft':
        return {
          text: t('খসড়া', 'Draft'),
          cls: 'text-neutral-500',
          icon: <FileText className="w-4 h-4 shrink-0" />
        };
      default:
        return {
          text: t('আসন্ন ক্লাস', 'Scheduled'),
          cls: 'text-blue-600 dark:text-blue-400',
          icon: <Clock className="w-4 h-4 shrink-0" />
        };
    }
  };

  const statusMeta = getStatusLabel(effStatus);
  const canSetReminder = !['cancelled', 'completed', 'archived'].includes(effStatus);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t('লাইভ ক্লাস বিবরণ', 'Live Class Details')}
    >
      <div className="bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 rounded-2xl w-full max-w-2xl border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
              <span className={`inline-flex items-center gap-1 font-semibold ${statusMeta.cls}`}>
                {statusMeta.icon}
                <span>{statusMeta.text}</span>
              </span>
              {liveClass?.subject && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{liveClass.subject}</span>
                </>
              )}
              {(liveClass?.chapterBn || liveClass?.chapter) && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{t(liveClass.chapterBn || liveClass.chapter, liveClass.chapter)}</span>
                </>
              )}
            </div>
            <h3 className="text-lg font-bold text-neutral-900 dark:text-white mt-1 leading-snug">
              {liveClass ? t(liveClass.titleBn || liveClass.title, liveClass.title) : t('লোড হচ্ছে...', 'Loading...')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('বন্ধ করুন', 'Close modal')}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Optional History Tab Switch */}
        {(showHistory || isStaff) && liveClass && (
          <div className="px-5 pt-3 border-b border-neutral-200 dark:border-neutral-800 flex items-center gap-6 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`pb-2.5 border-b-2 transition-colors whitespace-nowrap ${
                activeTab === 'overview'
                  ? 'border-[#FF9933] text-neutral-900 dark:text-white'
                  : 'border-transparent text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
              }`}
            >
              {t('সেশন বিবরণ', 'Session Overview')}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`pb-2.5 border-b-2 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'history'
                  ? 'border-[#FF9933] text-neutral-900 dark:text-white'
                  : 'border-transparent text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>{t('অডিট ইতিহাস', 'Audit History')}</span>
              <span className="tabular-nums text-neutral-400">({liveClass.history?.length || 0})</span>
            </button>
          </div>
        )}

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 text-sm">
          {loading && !liveClass ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-neutral-500">
              <RefreshCw className="w-5 h-5 animate-spin text-[#FF9933]" />
              <span>{t('ক্লাসের তথ্য লোড হচ্ছে...', 'Loading live session details...')}</span>
            </div>
          ) : error ? (
            <div className="p-4 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-red-700 dark:text-red-300">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={loadDetail}
                className="px-3 py-1.5 rounded-lg bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-semibold hover:border-[#FF9933] shrink-0"
              >
                {t('পুনরায় চেষ্টা', 'Retry')}
              </button>
            </div>
          ) : liveClass && activeTab === 'overview' ? (
            <>
              {/* Cancelled / Rescheduled Alerts */}
              {effStatus === 'cancelled' && (
                <div className="p-3.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs space-y-1">
                  <div className="flex items-center gap-2 font-bold text-red-700 dark:text-red-300">
                    <Ban className="w-4 h-4 shrink-0" />
                    <span>{t('এই লাইভ ক্লাসটি বাতিল করা হয়েছে', 'This live class has been cancelled')}</span>
                  </div>
                  {liveClass.cancelledReason && (
                    <p className="text-red-700/90 dark:text-red-300/90">{liveClass.cancelledReason}</p>
                  )}
                </div>
              )}

              {effStatus === 'rescheduled' && (
                <div className="p-3.5 rounded-xl border border-orange-200 dark:border-orange-900/60 bg-orange-50 dark:bg-orange-950/30 text-xs space-y-1">
                  <div className="flex items-center gap-2 font-bold text-orange-800 dark:text-orange-300">
                    <Calendar className="w-4 h-4 shrink-0 text-[#FF9933]" />
                    <span>{t('ক্লাসের সময়সূচী পরিবর্তন করা হয়েছে', 'Schedule updated (Rescheduled)')}</span>
                  </div>
                  {liveClass.rescheduledFrom && (
                    <p className="text-neutral-600 dark:text-neutral-300 tabular-nums">
                      {t('পূর্ববর্তী সময়:', 'Previous time:')}{' '}
                      {formatDateTimeInTz(liveClass.rescheduledFrom, displayTz, lang)}
                    </p>
                  )}
                </div>
              )}

              {/* Schedule & Metadata Block */}
              <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950/50 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      {t('নির্ধারিত সময়', 'Scheduled Time')}
                    </p>
                    <p className="font-bold text-neutral-900 dark:text-white tabular-nums mt-0.5">
                      {formatDateTimeInTz(startIso, displayTz, lang)}
                      {endIso ? ` – ${formatTimeOnlyInTz(endIso, displayTz, lang)}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label htmlFor="detail-tz-select" className="text-xs text-neutral-500 sr-only">
                      {t('টাইমজোন', 'Timezone')}
                    </label>
                    <select
                      id="detail-tz-select"
                      value={displayTz}
                      onChange={e => setDisplayTz(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-xs"
                    >
                      {COMMON_TIMEZONES.map(tz => (
                        <option key={tz.value} value={tz.value}>
                          {tz.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-600 dark:text-neutral-400 tabular-nums">
                  <span>
                    {t('শিক্ষক:', 'Teacher:')} <strong className="text-neutral-900 dark:text-white">{liveClass.teacherName}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {liveClass.durationMinutes} {t('মিনিট', 'mins')}
                  </span>
                  {batchObj && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{t(batchObj.nameBn || batchObj.name, batchObj.name)}</span>
                    </>
                  )}
                  {courseObj && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{t(courseObj.titleBn || courseObj.title, courseObj.title)}</span>
                    </>
                  )}
                  {liveClass.topic && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{liveClass.topic}</span>
                    </>
                  )}
                </div>

                {myAttendanceStatus && (
                  <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="text-neutral-600 dark:text-neutral-300">
                      {t('আপনার উপস্থিতি:', 'Your Attendance Status:')}{' '}
                      <strong className="capitalize text-neutral-900 dark:text-white">{myAttendanceStatus}</strong>
                    </span>
                  </div>
                )}
              </div>

              {/* Description / Notes */}
              {(liveClass.description || liveClass.descriptionBn || liveClass.classNotes || liveClass.classNotesBn) && (
                <div className="space-y-2 text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
                  {(liveClass.descriptionBn || liveClass.description) && (
                    <p>{t(liveClass.descriptionBn || liveClass.description || '', liveClass.description || '')}</p>
                  )}
                  {(liveClass.classNotesBn || liveClass.classNotes) && (
                    <div className="p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
                      <p className="font-semibold text-neutral-900 dark:text-white mb-1">
                        {t('ক্লাস নোটস ও নির্দেশিকা', 'Session Notes & Instructions')}
                      </p>
                      <p className="whitespace-pre-wrap">
                        {t(liveClass.classNotesBn || liveClass.classNotes || '', liveClass.classNotes || '')}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Join Live Class & Reminders */}
              {effStatus !== 'completed' && effStatus !== 'cancelled' && effStatus !== 'archived' && (
                <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <p className="font-bold text-neutral-900 dark:text-white text-sm">
                        {t('লাইভ সেশনে যোগ দিন', 'Join Live Session')}
                      </p>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        {liveClass.canJoinNow || isStaff
                          ? t('সার্ভার-যাচাইকৃত মিটিং লিংক প্রস্তুত।', 'Server-verified session access ready.')
                          : liveClass.joinBlockedReason ||
                            t(
                              `ক্লাসের ${liveClass.joinWindowMinutesBefore || 15} মিনিট আগে জয়েন উইন্ডো খুলবে।`,
                              `Join opens ${liveClass.joinWindowMinutesBefore || 15} mins before start.`
                            )}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={joining || (!liveClass.canJoinNow && !isStaff)}
                      onClick={handleJoin}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FF9933] hover:bg-[#e88725] disabled:opacity-50 disabled:cursor-not-allowed text-black font-bold text-xs inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                    >
                      {joining ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : (
                        <Video className="w-4 h-4" />
                      )}
                      <span>{joining ? t('যাচাই হচ্ছে...', 'Verifying...') : t('লাইভ ক্লাসে যোগ দিন', 'Join Live Class')}</span>
                    </button>
                  </div>

                  {joinError && (
                    <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
                      <Lock className="w-4 h-4 shrink-0" />
                      <span>{joinError}</span>
                    </div>
                  )}

                  {joinSession && (
                    <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 space-y-2.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>{t('অ্যাক্সেস যাচাইকৃত হয়েছে', 'Session Verified — Ready to Enter')}</span>
                        </span>
                        <span className="text-neutral-500 tabular-nums">
                          {joinSession.provider} · {Math.round(joinSession.expiresInSeconds / 60)}m token
                        </span>
                      </div>

                      {safeJoinHref ? (
                        <a
                          href={safeJoinHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full min-h-[40px] px-4 py-2 rounded-lg bg-[#111111] dark:bg-white text-white dark:text-black font-bold inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
                        >
                          <ExternalLink className="w-4 h-4" />
                          <span>{t('মিটিং রুম খুলুন', 'Open Live Classroom')}</span>
                        </a>
                      ) : (
                        <p className="text-red-600">{t('বৈধ মিটিং লিংক নেই।', 'Meeting link is invalid.')}</p>
                      )}

                      {joinSession.passcode && (
                        <div className="flex items-center justify-between gap-2 pt-1 text-neutral-700 dark:text-neutral-300">
                          <span className="font-mono tabular-nums">
                            {t('পাসকোড:', 'Passcode:')} <strong>{joinSession.passcode}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(joinSession.passcode || '');
                              setCopiedPasscode(true);
                              setTimeout(() => setCopiedPasscode(false), 2000);
                            }}
                            className="px-2.5 py-1 rounded bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-[11px] font-semibold inline-flex items-center gap-1"
                          >
                            <Copy className="w-3 h-3" />
                            <span>{copiedPasscode ? t('কপি হয়েছে', 'Copied') : t('কপি', 'Copy')}</span>
                          </button>
                        </div>
                      )}

                      {joinSession.joinNotes && (
                        <p className="text-neutral-600 dark:text-neutral-300">{joinSession.joinNotes}</p>
                      )}
                    </div>
                  )}

                  {/* Centralized Reminder Controls */}
                  {canSetReminder && (
                    <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-300">
                        {reminderEnabled ? (
                          <Bell className="w-4 h-4 text-[#FF9933] shrink-0" />
                        ) : (
                          <BellOff className="w-4 h-4 text-neutral-400 shrink-0" />
                        )}
                        <span>{t('রিমাইন্ডার (ওয়েব ও অ্যাপ সিঙ্ক)', 'Synced Reminder (Web & Mobile)')}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          aria-label={t('রিমাইন্ডার সময়', 'Reminder lead time')}
                          value={reminderLead}
                          disabled={savingReminder}
                          onChange={e => {
                            const nextLead = Number(e.target.value);
                            setReminderLead(nextLead);
                            handleToggleReminder(true, nextLead);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-xs tabular-nums"
                        >
                          <option value={15}>{t('১৫ মিনিট আগে', '15 mins before')}</option>
                          <option value={60}>{t('১ ঘণ্টা আগে', '1 hour before')}</option>
                          <option value={1440}>{t('১ দিন আগে', '1 day before')}</option>
                        </select>
                        <button
                          type="button"
                          disabled={savingReminder}
                          onClick={() => handleToggleReminder(!reminderEnabled, reminderLead)}
                          className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                            reminderEnabled
                              ? 'bg-[#111111] dark:bg-white text-white dark:text-black'
                              : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-200 dark:hover:bg-neutral-700'
                          }`}
                        >
                          {reminderEnabled ? t('রিমাইন্ডার চালু', 'Reminder On') : t('রিমাইন্ডার সেট করুন', 'Remind Me')}
                        </button>
                      </div>
                    </div>
                  )}

                  {statusFeedback && (
                    <p className="text-xs text-[#FF9933] font-medium">{statusFeedback}</p>
                  )}
                </div>
              )}

              {/* Linked Recording Section */}
              <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-neutral-900 dark:text-white text-sm">
                      {t('ক্লাস রেকর্ডিং', 'Class Recording')}
                    </p>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      {recordingInfo?.available
                        ? `${recordingInfo.title || liveClass.title} · ${recordingInfo.durationMinutes || liveClass.durationMinutes} min`
                        : recordingInfo?.message || t('রেকর্ডিং এখনও আপলোড করা হয়নি।', 'Recording not uploaded yet.')}
                    </p>
                  </div>

                  {recordingInfo?.available && recordingInfo.id && onWatchRecording && (
                    <button
                      type="button"
                      onClick={() => {
                        onWatchRecording(recordingInfo.id!, liveClass.recordingUrl);
                        onClose();
                      }}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black font-bold text-xs inline-flex items-center gap-2 whitespace-nowrap hover:opacity-90"
                    >
                      <PlayCircle className="w-4 h-4" />
                      <span>{t('রেকর্ডিং দেখুন', 'Watch Recording')}</span>
                    </button>
                  )}
                </div>
              </div>
            </>
          ) : liveClass && activeTab === 'history' ? (
            <div className="space-y-2.5">
              {(liveClass.history || []).length === 0 ? (
                <p className="text-xs text-neutral-500 py-8 text-center">
                  {t('কোনো পরিবর্তনের ইতিহাস নেই।', 'No lifecycle audit history recorded yet.')}
                </p>
              ) : (
                (liveClass.history || []).map((item, idx) => (
                  <div
                    key={`${item.timestamp}-${idx}`}
                    className="p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950/50 text-xs space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold uppercase tracking-wide text-[#FF9933]">
                        {item.action}
                      </span>
                      <span className="text-neutral-500 tabular-nums">
                        {formatDateTimeInTz(item.timestamp, displayTz, lang)}
                      </span>
                    </div>
                    <p className="text-neutral-800 dark:text-neutral-200">{item.details}</p>
                    <p className="text-neutral-500">
                      {t('সম্পাদনকারী:', 'Actor:')} {item.actorName}
                    </p>
                  </div>
                ))
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
