import React, { useEffect, useMemo, useState } from 'react';
import {
  AppNotification,
  Batch,
  Course,
  LiveClass,
  NotificationCategory,
  NotificationDeepLink,
  NotificationLegacyType
} from '../../types';
import { api } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import {
  COMMON_TIMEZONES,
  formatDateTimeInTz,
  splitIsoToLocalDateTimeInTz,
  utcIsoFromDateTimeInTz
} from '../../utils/time';
import {
  Megaphone,
  Plus,
  Clock,
  Users,
  Send,
  Edit2,
  Copy,
  XCircle,
  Pause,
  Archive,
  Play,
  Radio,
  Search
} from 'lucide-react';

interface TeacherAnnouncementsTabProps {
  scopedBatches: Batch[];
  scopedCourses: Course[];
  scopedLiveClasses: LiveClass[];
  studentOptions: { id: string; name: string; email?: string }[];
  notifications: AppNotification[];
  onRefresh: () => void;
  onToast: (msg: string) => void;
}

export const TeacherAnnouncementsTab: React.FC<TeacherAnnouncementsTabProps> = ({
  scopedBatches = [],
  scopedCourses = [],
  scopedLiveClasses = [],
  studentOptions = [],
  notifications = [],
  onRefresh,
  onToast
}) => {
  const { t, lang } = useLanguage();
  const { user, hasPermission } = useAuth();

  const canCreate = hasPermission('notifications.create') || hasPermission('announcements.manage');
  const canPublish = hasPermission('notifications.publish') || hasPermission('announcements.manage');
  const canSchedule = hasPermission('notifications.schedule') || hasPermission('announcements.manage');
  const canCancel = hasPermission('notifications.cancel') || hasPermission('announcements.manage');

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busy, setBusy] = useState(false);

  // Composer state
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [targetType, setTargetType] = useState<'batch' | 'course' | 'individual'>('batch');
  const [targetId, setTargetId] = useState<string>(scopedBatches[0]?.id || scopedCourses[0]?.id || '');
  const [category, setCategory] = useState<NotificationCategory>('academic');
  const [notifType, setNotifType] = useState<NotificationLegacyType>('announcement');
  const [title, setTitle] = useState('');
  const [titleBn, setTitleBn] = useState('');
  const [message, setMessage] = useState('');
  const [messageBn, setMessageBn] = useState('');
  const [priority, setPriority] = useState<'normal' | 'important'>('normal');
  const [timezone, setTimezone] = useState<string>('Asia/Kolkata');
  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleTime, setScheduleTime] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [expiryTime, setExpiryTime] = useState('');
  const [deepLinkSection, setDeepLinkSection] = useState<NonNullable<NotificationDeepLink['section']>>('notifications');
  const [recipientPreview, setRecipientPreview] = useState<{ count: number; sampleNames: string[] } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  useEffect(() => {
    if (!targetId) {
      if (targetType === 'batch' && scopedBatches[0]) setTargetId(scopedBatches[0].id);
      else if (targetType === 'course' && scopedCourses[0]) setTargetId(scopedCourses[0].id);
      else if (targetType === 'individual' && studentOptions[0]) setTargetId(studentOptions[0].id);
    }
  }, [targetType, scopedBatches, scopedCourses, studentOptions, targetId]);

  // Filter announcements authored by teacher or scoped to teacher's courses/batches
  const myAnnouncements = useMemo(() => {
    const batchIds = new Set(scopedBatches.map(b => b.id));
    const courseIds = new Set(scopedCourses.map(c => c.id));
    return (notifications || [])
      .filter(n => {
        const isAuthor = n.createdBy === user?.id;
        const inScope =
          (n.target === 'batch' && n.targetId && batchIds.has(n.targetId)) ||
          (n.target === 'course' && n.targetId && courseIds.has(n.targetId));
        return isAuthor || inScope;
      })
      .filter(n => {
        const st = n.status || 'published';
        if (statusFilter !== 'all' && st !== statusFilter) return false;
        const q = searchQuery.trim().toLowerCase();
        if (!q) return true;
        return (
          (n.title || '').toLowerCase().includes(q) ||
          (n.titleBn || '').toLowerCase().includes(q) ||
          (n.message || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [notifications, user?.id, scopedBatches, scopedCourses, statusFilter, searchQuery]);

  const upcomingClassReminders = useMemo(() => {
    const now = Date.now();
    return (scopedLiveClasses || [])
      .filter(lc => {
        const st = lc.effectiveStatus || lc.lifecycleStatus || lc.status;
        if (st === 'cancelled' || st === 'completed') return false;
        const startMs = new Date(lc.scheduledStartTime || lc.scheduledAt).getTime();
        return !Number.isNaN(startMs) && startMs >= now - 15 * 60000;
      })
      .sort(
        (a, b) =>
          new Date(a.scheduledStartTime || a.scheduledAt).getTime() -
          new Date(b.scheduledStartTime || b.scheduledAt).getTime()
      )
      .slice(0, 5);
  }, [scopedLiveClasses]);

  const resetForm = () => {
    setEditingId(null);
    setTargetType('batch');
    setTargetId(scopedBatches[0]?.id || scopedCourses[0]?.id || '');
    setCategory('academic');
    setNotifType('announcement');
    setTitle('');
    setTitleBn('');
    setMessage('');
    setMessageBn('');
    setPriority('normal');
    setScheduleDate('');
    setScheduleTime('');
    setExpiryDate('');
    setExpiryTime('');
    setDeepLinkSection('notifications');
    setDeepLinkSection('notifications');
    setRecipientPreview(null);
  };

  const openEdit = (n: AppNotification, asDuplicate = false) => {
    setEditingId(asDuplicate ? null : n.id);
    const tType = n.target === 'course' || n.target === 'individual' ? n.target : 'batch';
    setTargetType(tType);
    setTargetId(n.targetId || (tType === 'batch' ? scopedBatches[0]?.id || '' : scopedCourses[0]?.id || ''));
    setCategory(n.category || 'academic');
    setNotifType(n.type || 'announcement');
    setTitle(asDuplicate ? `${n.title} (Copy)` : n.title);
    setTitleBn(n.titleBn || '');
    setMessage(n.message || '');
    setMessageBn(n.messageBn || '');
    setPriority(n.priority === 'important' ? 'important' : 'normal');
    const tz = n.timezone || 'Asia/Kolkata';
    setTimezone(tz);
    if (n.scheduledAt && !asDuplicate) {
      const sp = splitIsoToLocalDateTimeInTz(n.scheduledAt, tz);
      setScheduleDate(sp.date);
      setScheduleTime(sp.time);
    } else {
      setScheduleDate('');
      setScheduleTime('');
    }
    if (n.expiresAt && !asDuplicate) {
      const ex = splitIsoToLocalDateTimeInTz(n.expiresAt, tz);
      setExpiryDate(ex.date);
      setExpiryTime(ex.time);
    } else {
      setExpiryDate('');
      setExpiryTime('');
    }
    setDeepLinkSection(n.deepLink?.section || 'notifications');
    setRecipientPreview(null);
    setShowForm(true);
  };

  const handlePreviewAudience = async () => {
    if (!targetId) {
      onToast(t('প্রাপক ব্যাচ/কোর্স/শিক্ষার্থী নির্বাচন করুন।', 'Select a target batch, course, or student first.'));
      return;
    }
    setPreviewLoading(true);
    try {
      const res = await api.previewNotificationAudience({
        target: targetType,
        targetId
      });
      setRecipientPreview({
        count: res.count ?? 0,
        sampleNames: []
      });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Preview failed');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleSubmit = async (desiredAction: 'draft' | 'schedule' | 'publish') => {
    if (!title.trim() || !message.trim()) {
      onToast(t('শিরোনাম ও বার্তা লিখুন।', 'Title and message are required.'));
      return;
    }
    if (!targetId) {
      onToast(t('টার্গেট নির্বাচন করুন।', 'Please select an assigned batch, course, or student.'));
      return;
    }
    const scheduledIso =
      desiredAction === 'schedule' && scheduleDate && scheduleTime
        ? utcIsoFromDateTimeInTz(scheduleDate, scheduleTime, timezone)
        : undefined;
    if (desiredAction === 'schedule' && !scheduledIso) {
      onToast(t('শিডিউল তারিখ ও সময় দিন।', 'Schedule date and time are required.'));
      return;
    }
    const expiresIso = expiryDate
      ? utcIsoFromDateTimeInTz(expiryDate, expiryTime || '23:59', timezone)
      : undefined;

    setBusy(true);
    try {
      await api.saveNotification({
        id: editingId || undefined,
        title: title.trim(),
        titleBn: (titleBn || title).trim(),
        message: message.trim(),
        messageBn: (messageBn || message).trim(),
        category,
        type: notifType,
        target: targetType,
        targetId,
        priority,
        status:
          desiredAction === 'draft' ? 'draft' : desiredAction === 'schedule' ? 'scheduled' : 'published',
        scheduledAt: scheduledIso,
        expiresAt: expiresIso,
        timezone,
        channels: ['in_app', 'web'],
        deepLink: deepLinkSection
          ? {
              section: deepLinkSection,
              courseId: targetType === 'course' ? targetId : undefined,
              batchId: targetType === 'batch' ? targetId : undefined
            }
          : undefined
      });
      onToast(
        desiredAction === 'draft'
          ? t('খসড়া সংরক্ষিত হয়েছে।', 'Draft saved.')
          : desiredAction === 'schedule'
          ? t('ঘোষণা শিডিউল করা হয়েছে।', 'Announcement scheduled.')
          : t('ঘোষণা নির্বাচিত ব্যাচ/কোর্সে প্রকাশিত হয়েছে!', 'Announcement published to assigned audience!')
      );
      resetForm();
      setShowForm(false);
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save announcement');
    } finally {
      setBusy(false);
    }
  };

  const handleWorkflow = async (
    id: string,
    action: 'publish' | 'unpublish' | 'cancel' | 'archive'
  ) => {
    setBusy(true);
    try {
      await api.notificationWorkflow(id, { action });
      onToast(`Announcement status updated (${action}).`);
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Workflow action failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-[#161616] p-5 rounded-3xl border border-neutral-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-black text-neutral-900 dark:text-white flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-[#FF9933]" />
            <span>{t('শিক্ষক ঘোষণা ও ক্লাস নোটিশ', 'Teacher Announcements & Scoped Notices')}</span>
          </h3>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            {t(
              'শুধুমাত্র আপনার নির্ধারিত ব্যাচ, কোর্স ও শিক্ষার্থীদের জন্য ঘোষণা তৈরি ও শিডিউল করুন',
              'Author, preview recipients, schedule, or publish notices scoped strictly to your assigned batches, courses & enrolled students'
            )}
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => {
              if (showForm) {
                resetForm();
                setShowForm(false);
              } else {
                resetForm();
                setShowForm(true);
              }
            }}
            className="px-4 py-2 rounded-xl bg-[#FF9933] text-black text-xs font-extrabold flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{showForm ? t('বন্ধ করুন', 'Close Form') : t('নতুন ঘোষণা তৈরি করুন', 'New Scoped Notice')}</span>
          </button>
        )}
      </div>

      {/* Upcoming Class Reminders Preview */}
      {upcomingClassReminders.length > 0 && (
        <div className="bg-white dark:bg-[#161616] p-4 rounded-2xl border border-neutral-200 dark:border-white/10 space-y-2">
          <p className="text-[11px] font-black uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 text-[#FF9933]" />
            <span>{t('আসন্ন লাইভ ক্লাস রিমাইন্ডার সক্রিয়', 'Upcoming Class Auto-Reminders Scheduled')}</span>
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {upcomingClassReminders.map(lc => (
              <div
                key={lc.id}
                className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-white/10 text-xs flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="font-bold text-neutral-900 dark:text-white truncate">
                    {lang === 'bn' && lc.titleBn ? lc.titleBn : lc.title}
                  </p>
                  <p className="text-[10px] text-neutral-500 font-mono">
                    {formatDateTimeInTz(lc.scheduledStartTime || lc.scheduledAt, lc.timezone || 'Asia/Kolkata')}
                  </p>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded bg-orange-100 dark:bg-orange-950/50 text-[#FF9933] font-bold shrink-0">
                  {lc.effectiveStatus || lc.lifecycleStatus || lc.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Composer Modal / Card */}
      {showForm && (
        <div className="bg-white dark:bg-[#161616] p-5 rounded-3xl border border-[#FF9933]/50 space-y-4 text-xs shadow-sm">
          <div className="flex items-center justify-between">
            <h4 className="font-black text-sm text-neutral-900 dark:text-white">
              {editingId ? t('ঘোষণা সম্পাদনা করুন', 'Edit Scoped Notice') : t('নতুন ঘোষণা লিখুন', 'Compose Scoped Notice')}
            </h4>
            <span className="text-[10px] text-neutral-500">
              {t('সর্বজনীন (Global) বা জরুরি ব্রডকাস্ট অ্যাডমিনের জন্য সংরক্ষিত', 'Global & emergency alerts are restricted to Admins')}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block font-bold text-neutral-600 dark:text-neutral-300 mb-1">
                {t('লক্ষ্য গ্রুপ', 'Target Scope')}
              </label>
              <select
                value={targetType}
                onChange={e => {
                  const val = e.target.value as 'batch' | 'course' | 'individual';
                  setTargetType(val);
                  if (val === 'batch') setTargetId(scopedBatches[0]?.id || '');
                  else if (val === 'course') setTargetId(scopedCourses[0]?.id || '');
                  else setTargetId(studentOptions[0]?.id || '');
                  setRecipientPreview(null);
                }}
                className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
              >
                <option value="batch">Assigned Batch</option>
                <option value="course">Assigned Course</option>
                <option value="individual">Enrolled Student</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-neutral-600 dark:text-neutral-300 mb-1">
                {t('ব্যাচ / কোর্স / শিক্ষার্থী', 'Select Assigned Target')}
              </label>
              {targetType === 'batch' ? (
                <select
                  value={targetId}
                  onChange={e => {
                    setTargetId(e.target.value);
                    setRecipientPreview(null);
                  }}
                  className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                >
                  {scopedBatches.filter(b => !b.archived).map(b => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              ) : targetType === 'course' ? (
                <select
                  value={targetId}
                  onChange={e => {
                    setTargetId(e.target.value);
                    setRecipientPreview(null);
                  }}
                  className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                >
                  {scopedCourses.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={targetId}
                  onChange={e => {
                    setTargetId(e.target.value);
                    setRecipientPreview(null);
                  }}
                  className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                >
                  {studentOptions.length === 0 ? (
                    <option value="">No assigned students</option>
                  ) : (
                    studentOptions.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.email || s.id.slice(-6)})
                      </option>
                    ))
                  )}
                </select>
              )}
            </div>

            <div>
              <label className="block font-bold text-neutral-600 dark:text-neutral-300 mb-1">
                {t('শ্রেণি', 'Category & Type')}
              </label>
              <div className="flex gap-1.5">
                <select
                  value={category}
                  onChange={e => setCategory(e.target.value as NotificationCategory)}
                  className="w-1/2 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                >
                  <option value="academic">Academic</option>
                  <option value="live_class">Live Class</option>
                  <option value="enrollment">Enrollment</option>
                </select>
                <select
                  value={notifType}
                  onChange={e => setNotifType(e.target.value as NotificationLegacyType)}
                  className="w-1/2 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                >
                  <option value="announcement">Announcement</option>
                  <option value="live">Live Update</option>
                  <option value="assignment">Assignment</option>
                  <option value="exam">Exam Notice</option>
                  <option value="material">Material</option>
                </select>
              </div>
            </div>

            <div className="flex flex-col justify-end">
              <button
                type="button"
                disabled={previewLoading}
                onClick={handlePreviewAudience}
                className="w-full p-2.5 rounded-xl bg-neutral-900 dark:bg-neutral-800 text-white font-bold flex items-center justify-center gap-1.5"
              >
                <Users className="w-3.5 h-3.5 text-[#FF9933]" />
                <span>{previewLoading ? '...' : t('প্রাপক যাচাই করুন', 'Preview Audience')}</span>
              </button>
            </div>
          </div>

          {recipientPreview && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold">
                {t(`যোগ্য প্রাপক: ${recipientPreview.count} জন`, `Verified Eligible Recipients: ${recipientPreview.count}`)}
              </span>
              {recipientPreview.sampleNames.length > 0 && (
                <span className="text-[11px] opacity-80">
                  {recipientPreview.sampleNames.slice(0, 4).join(', ')}
                </span>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-neutral-600 dark:text-neutral-300 mb-1">Title (English) *</label>
              <input
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="e.g., Extra Electrostatics Doubt Class Tomorrow"
                className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
              />
            </div>
            <div>
              <label className="block font-bold text-neutral-600 dark:text-neutral-300 mb-1">Title (Bengali)</label>
              <input
                type="text"
                value={titleBn}
                onChange={e => setTitleBn(e.target.value)}
                placeholder="যেমন: আগামীকাল অতিরিক্ত ডাউট ক্লাস"
                className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
              />
            </div>
            <div>
              <label className="block font-bold text-neutral-600 dark:text-neutral-300 mb-1">Message (English) *</label>
              <textarea
                rows={3}
                value={message}
                onChange={e => setMessage(e.target.value)}
                placeholder="Write clear instructions for your students..."
                className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
              />
            </div>
            <div>
              <label className="block font-bold text-neutral-600 dark:text-neutral-300 mb-1">Message (Bengali)</label>
              <textarea
                rows={3}
                value={messageBn}
                onChange={e => setMessageBn(e.target.value)}
                placeholder="বাংলায় বিস্তারিত বার্তা..."
                className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block font-bold text-neutral-600 dark:text-neutral-300 mb-1">Timezone</label>
              <select
                value={timezone}
                onChange={e => setTimezone(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
              >
                {COMMON_TIMEZONES.map(tz => (
                  <option key={tz.value} value={tz.value}>
                    {tz.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-neutral-600 dark:text-neutral-300 mb-1">Schedule Date</label>
              <input
                type="date"
                value={scheduleDate}
                onChange={e => setScheduleDate(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
              />
            </div>
            <div>
              <label className="block font-bold text-neutral-600 dark:text-neutral-300 mb-1">Schedule Time</label>
              <input
                type="time"
                value={scheduleTime}
                onChange={e => setScheduleTime(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
              />
            </div>
            <div>
              <label className="block font-bold text-neutral-600 dark:text-neutral-300 mb-1">Expires On (Optional)</label>
              <input
                type="date"
                value={expiryDate}
                onChange={e => setExpiryDate(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
              />
            </div>
            <div>
              <label className="block font-bold text-neutral-600 dark:text-neutral-300 mb-1">Deep Link Target</label>
              <select
                value={deepLinkSection}
                onChange={e => setDeepLinkSection(e.target.value as NonNullable<NotificationDeepLink['section']>)}
                className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
              >
                <option value="notifications">Notifications</option>
                <option value="live">Live Classes</option>
                <option value="courses">Courses</option>
                <option value="assignments">Assignments</option>
                <option value="exams">Exams</option>
                <option value="materials">Study Materials</option>
                <option value="batches">My Batches</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-neutral-200 dark:border-white/10">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleSubmit('draft')}
              className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-white/20 font-bold"
            >
              {t('খসড়া সংরক্ষণ', 'Save Draft')}
            </button>
            {canSchedule && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSubmit('schedule')}
                className="px-4 py-2 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-800 dark:text-amber-200 font-bold flex items-center gap-1"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{t('শিডিউল করুন', 'Schedule')}</span>
              </button>
            )}
            {canPublish && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSubmit('publish')}
                className="px-5 py-2 rounded-xl bg-[#FF9933] text-black font-black flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{t('এখনই প্রকাশ করুন', 'Publish Now')}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Filter Strip */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex items-center gap-1.5 flex-wrap text-xs">
          {['all', 'published', 'scheduled', 'draft', 'cancelled', 'expired', 'archived'].map(st => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl font-bold capitalize border ${
                statusFilter === st
                  ? 'bg-[#FF9933] text-black border-[#FF9933]'
                  : 'bg-white dark:bg-[#161616] border-neutral-200 dark:border-white/10 text-neutral-600 dark:text-neutral-300'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder={t('খুঁজুন...', 'Search notices...')}
            className="w-full pl-8 pr-3 py-2 rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#161616] text-xs"
          />
        </div>
      </div>

      {/* Announcements List */}
      <div className="space-y-3">
        {myAnnouncements.length === 0 ? (
          <div className="bg-white dark:bg-[#161616] p-8 rounded-2xl border border-neutral-200 dark:border-white/10 text-center text-xs text-neutral-500">
            {t('কোনো ঘোষণা পাওয়া যায়নি।', 'No scoped announcements match your filter.')}
          </div>
        ) : (
          myAnnouncements.map(n => {
            const st = n.status || 'published';
            const statusColor =
              st === 'published'
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                : st === 'scheduled'
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                : st === 'cancelled' || st === 'expired'
                ? 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                : 'bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300';

            return (
              <div
                key={n.id}
                className="bg-white dark:bg-[#161616] p-4 rounded-2xl border border-neutral-200 dark:border-white/10 space-y-2 text-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2 py-0.5 rounded font-black uppercase text-[10px] ${statusColor}`}>
                      {st}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-orange-50 dark:bg-orange-950/40 text-[#FF9933] font-bold uppercase text-[10px]">
                      {n.target}: {n.targetId || '—'}
                    </span>
                    <span className="text-[10px] text-neutral-400 font-mono">
                      {n.scheduledAt && st === 'scheduled'
                        ? `Scheduled: ${formatDateTimeInTz(n.scheduledAt, n.timezone || 'Asia/Kolkata')}`
                        : formatDateTimeInTz(n.publishedAt || n.createdAt, n.timezone || 'Asia/Kolkata')}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {canCreate && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(n, false)}
                          className="px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-white/15 font-bold flex items-center gap-1"
                        >
                          <Edit2 className="w-3 h-3" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(n, true)}
                          className="px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-white/15 font-bold flex items-center gap-1"
                        >
                          <Copy className="w-3 h-3" /> Duplicate
                        </button>
                      </>
                    )}
                    {canPublish && (st === 'draft' || st === 'scheduled' || st === 'unpublished') && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleWorkflow(n.id, 'publish')}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1"
                      >
                        <Play className="w-3 h-3" /> Publish
                      </button>
                    )}
                    {canPublish && st === 'published' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleWorkflow(n.id, 'unpublish')}
                        className="px-2.5 py-1 rounded-lg bg-neutral-200 dark:bg-neutral-800 font-bold flex items-center gap-1"
                      >
                        <Pause className="w-3 h-3" /> Unpublish
                      </button>
                    )}
                    {canCancel && st === 'scheduled' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleWorkflow(n.id, 'cancel')}
                        className="px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 font-bold flex items-center gap-1"
                      >
                        <XCircle className="w-3 h-3" /> Cancel
                      </button>
                    )}
                    {st !== 'archived' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleWorkflow(n.id, 'archive')}
                        className="px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-white/15 text-neutral-500 font-bold flex items-center gap-1"
                      >
                        <Archive className="w-3 h-3" /> Archive
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <h4 className="font-black text-sm text-neutral-900 dark:text-white">
                    {lang === 'bn' && n.titleBn ? n.titleBn : n.title}
                  </h4>
                  <p className="text-neutral-600 dark:text-neutral-300 mt-0.5">
                    {lang === 'bn' && n.messageBn ? n.messageBn : n.message}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
