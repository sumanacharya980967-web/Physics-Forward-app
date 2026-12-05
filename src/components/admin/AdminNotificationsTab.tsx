import React, { useState, useEffect, useMemo } from 'react';
import {
  Program,
  Course,
  Batch,
  Board,
  ClassLevel,
  Medium,
  Subject,
  AppNotification,
  NotificationCategory,
  NotificationLegacyType,
  NotificationPriority,
  NotificationStatus,
  NotificationChannel,
  NotificationTargetType,
  NotificationDeliveryRecord,
  NotificationTemplate,
  NotificationSystemConfig,
  NotificationAnalyticsReport,
  User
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
  Bell,
  Megaphone,
  BarChart3,
  Clock,
  Send,
  FileCode2,
  Sliders,
  Plus,
  Search,
  Eye,
  Edit2,
  Copy,
  CheckCircle2,
  XCircle,
  Archive,
  RefreshCw,
  AlertTriangle,
  Users,
  Calendar,
  Play,
  Pause,
  X
} from 'lucide-react';

interface AdminNotificationsTabProps {
  programs: Program[];
  courses: Course[];
  batches: Batch[];
  boards?: Board[];
  classes?: ClassLevel[];
  announcements: AppNotification[];
  onRefreshData?: () => void;
}

type SubTab = 'overview' | 'cms' | 'schedule' | 'deliveries' | 'templates';

const CATEGORY_OPTIONS: { value: NotificationCategory; label: string }[] = [
  { value: 'administrative', label: 'Administrative & General' },
  { value: 'academic', label: 'Academic & Coursework' },
  { value: 'live_class', label: 'Live & Recorded Classes' },
  { value: 'enrollment', label: 'Enrollment & Batches' },
  { value: 'commerce', label: 'Payments & Commerce' }
];

const CHANNEL_LIST: { id: NotificationChannel; label: string; external?: boolean }[] = [
  { id: 'in_app', label: 'Mobile In-App' },
  { id: 'web', label: 'Web Center' },
  { id: 'push', label: 'Push (FCM/APNs)', external: true },
  { id: 'email', label: 'Email (SMTP)', external: true },
  { id: 'sms', label: 'SMS Gateway', external: true },
  { id: 'whatsapp', label: 'WhatsApp Cloud', external: true }
];

export const AdminNotificationsTab: React.FC<AdminNotificationsTabProps> = ({
  programs = [],
  courses = [],
  batches = [],
  boards = [],
  classes = [],
  announcements = [],
  onRefreshData
}) => {
  const { t, lang } = useLanguage();
  const { hasPermission } = useAuth();

  const canCreate = hasPermission('notifications.create') || hasPermission('announcements.manage');
  const canEdit = hasPermission('notifications.edit') || hasPermission('announcements.manage');
  const canPublish = hasPermission('notifications.publish') || hasPermission('announcements.manage');
  const canSchedule = hasPermission('notifications.schedule') || hasPermission('announcements.manage');
  const canCancel = hasPermission('notifications.cancel') || hasPermission('announcements.manage');
  const canSendGlobal = hasPermission('notifications.send_global');
  const canManageTemplates = hasPermission('notification_templates.manage');
  const canManageSettings = hasPermission('system_settings') || hasPermission('announcements.manage');

  const [subTab, setSubTab] = useState<SubTab>('cms');
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Catalog helpers for targeting
  const [mediums, setMediums] = useState<Medium[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [students, setStudents] = useState<User[]>([]);

  // Loaded data
  const [allItems, setAllItems] = useState<AppNotification[]>(announcements);
  const [analytics, setAnalytics] = useState<NotificationAnalyticsReport | null>(null);
  const [deliveries, setDeliveries] = useState<NotificationDeliveryRecord[]>([]);
  const [templates, setTemplates] = useState<NotificationTemplate[]>([]);
  const [sysConfig, setSysConfig] = useState<NotificationSystemConfig | null>(null);
  const [providerReadiness, setProviderReadiness] = useState<
    Record<string, { configured: boolean; mode: 'live' | 'unconfigured'; provider: string; requiredEnvVars?: string[] }>
  >({});

  // CMS Filters, Sorting & Pagination
  const [searchQ, setSearchQ] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterTarget, setFilterTarget] = useState<string>('all');
  const [filterPriority, setFilterPriority] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'priority' | 'recipients'>('newest');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 12;

  // Delivery Log Filters
  const [delChannelFilter, setDelChannelFilter] = useState<string>('all');
  const [delStatusFilter, setDelStatusFilter] = useState<string>('all');
  const [delNotifFilter, setDelNotifFilter] = useState<string>('');

  // Composer Modal / Form State
  const [composerOpen, setComposerOpen] = useState(false);
  const [previewModalItem, setPreviewModalItem] = useState<Partial<AppNotification> | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [titleEn, setTitleEn] = useState('');
  const [titleBn, setTitleBn] = useState('');
  const [shortEn, setShortEn] = useState('');
  const [shortBn, setShortBn] = useState('');
  const [msgEn, setMsgEn] = useState('');
  const [msgBn, setMsgBn] = useState('');
  const [category, setCategory] = useState<NotificationCategory>('administrative');
  const [legacyType, setLegacyType] = useState<NotificationLegacyType>('announcement');
  const [priority, setPriority] = useState<NotificationPriority>('normal');
  const [languageScope, setLanguageScope] = useState<'both' | 'bn' | 'en'>('both');
  const [target, setTarget] = useState<NotificationTargetType>('all');
  const [targetId, setTargetId] = useState<string>('');
  const [channels, setChannels] = useState<NotificationChannel[]>(['in_app', 'web']);
  const [isBannerPinned, setIsBannerPinned] = useState(false);
  const [isEmergency, setIsEmergency] = useState(false);
  const [isPermanent, setIsPermanent] = useState(false);
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [schedDate, setSchedDate] = useState('');
  const [schedTime, setSchedTime] = useState('10:00');
  const [expDate, setExpDate] = useState('');
  const [expTime, setExpTime] = useState('23:59');
  const [deepLinkSection, setDeepLinkSection] = useState<string>('notifications');
  const [deepLinkCourseId, setDeepLinkCourseId] = useState('');
  const [deepLinkBatchId, setDeepLinkBatchId] = useState('');
  const [deepLinkUrl, setDeepLinkUrl] = useState('');
  const [audienceCountPreview, setAudienceCountPreview] = useState<number | null>(null);
  const [loadingAudiencePreview, setLoadingAudiencePreview] = useState(false);

  // Settings Editor State
  const [cfgLiveMins, setCfgLiveMins] = useState('60, 15, 5');
  const [cfgAsgHours, setCfgAsgHours] = useState('24, 6');
  const [cfgExamHours, setCfgExamHours] = useState('24, 2');
  const [cfgExpiryDays, setCfgExpiryDays] = useState('7, 3, 1');
  const [cfgFallbackLang, setCfgFallbackLang] = useState<'bn' | 'en'>('bn');
  const [cfgTimezone, setCfgTimezone] = useState('Asia/Kolkata');
  const [cfgRetentionDays, setCfgRetentionDays] = useState('180');
  const [cfgSchedulerActive, setCfgSchedulerActive] = useState(true);

  // Template Editor State
  const [tplEditing, setTplEditing] = useState<NotificationTemplate | null>(null);
  const [tplPreviewResult, setTplPreviewResult] = useState<{
    validation: { valid: boolean; missingInEn: string[]; missingInBn: string[] };
    previewEn: { title: string; message: string };
    previewBn: { title: string; message: string };
  } | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    setAllItems(announcements);
  }, [announcements]);

  const loadAll = async () => {
    try {
      const [notifs, analyticsRes, delRes, tplRes, settingsRes, medRes, subRes, stuRes] = await Promise.all([
        api.getNotifications().catch(() => announcements),
        api.getNotificationAnalytics().catch(() => null),
        api.getNotificationDeliveries({
          channel: delChannelFilter,
          status: delStatusFilter,
          notificationId: delNotifFilter || undefined
        }).catch(() => []),
        api.getNotificationTemplates().catch(() => []),
        api.getNotificationSettings().catch(() => null),
        api.getMediums(true).catch(() => []),
        api.getSubjects(true).catch(() => []),
        api.getStudents().catch(() => [])
      ]);
      if (Array.isArray(notifs)) setAllItems(notifs);
      if (analyticsRes) setAnalytics(analyticsRes);
      if (Array.isArray(delRes)) setDeliveries(delRes);
      if (Array.isArray(tplRes)) setTemplates(tplRes);
      if (settingsRes) {
        setSysConfig(settingsRes.config);
        setProviderReadiness(settingsRes.providerReadiness || {});
        setCfgLiveMins((settingsRes.config.liveClassLeadMinutes || []).join(', '));
        setCfgAsgHours((settingsRes.config.assignmentLeadHours || []).join(', '));
        setCfgExamHours((settingsRes.config.examLeadHours || []).join(', '));
        setCfgExpiryDays((settingsRes.config.courseExpiryLeadDays || []).join(', '));
        setCfgFallbackLang(settingsRes.config.defaultFallbackLanguage || 'bn');
        setCfgTimezone(settingsRes.config.defaultTimezone || 'Asia/Kolkata');
        setCfgRetentionDays(String(settingsRes.config.retentionDays || 180));
        setCfgSchedulerActive(settingsRes.config.schedulerActive !== false);
      }
      if (Array.isArray(medRes)) setMediums(medRes);
      if (Array.isArray(subRes)) setSubjects(subRes);
      if (Array.isArray(stuRes)) setStudents(stuRes);
    } catch {
      // keep existing state
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    api
      .getNotificationDeliveries({
        channel: delChannelFilter,
        status: delStatusFilter,
        notificationId: delNotifFilter || undefined
      })
      .then(d => setDeliveries(Array.isArray(d) ? d : []))
      .catch(() => {});
  }, [delChannelFilter, delStatusFilter, delNotifFilter]);

  const computeAudiencePreview = async (tType: NotificationTargetType, tId: string) => {
    setLoadingAudiencePreview(true);
    try {
      const res = await api.previewNotificationAudience({
        target: tType,
        targetId: tId || undefined
      });
      setAudienceCountPreview(res.count);
    } catch {
      setAudienceCountPreview(null);
    } finally {
      setLoadingAudiencePreview(false);
    }
  };

  useEffect(() => {
    if (composerOpen) {
      computeAudiencePreview(target, targetId);
    }
  }, [composerOpen, target, targetId]);

  const resetComposer = () => {
    setEditId(null);
    setTitleEn('');
    setTitleBn('');
    setShortEn('');
    setShortBn('');
    setMsgEn('');
    setMsgBn('');
    setCategory('administrative');
    setLegacyType('announcement');
    setPriority('normal');
    setLanguageScope('both');
    setTarget(canSendGlobal ? 'all' : 'batch');
    setTargetId(canSendGlobal ? '' : batches[0]?.id || '');
    setChannels(['in_app', 'web']);
    setIsBannerPinned(false);
    setIsEmergency(false);
    setIsPermanent(false);
    setTimezone(sysConfig?.defaultTimezone || 'Asia/Kolkata');
    setSchedDate('');
    setSchedTime('10:00');
    setExpDate('');
    setExpTime('23:59');
    setDeepLinkSection('notifications');
    setDeepLinkCourseId('');
    setDeepLinkBatchId('');
    setDeepLinkUrl('');
  };

  const openEdit = (item: AppNotification) => {
    const tz = item.timezone || 'Asia/Kolkata';
    setEditId(item.id);
    setTitleEn(item.title || '');
    setTitleBn(item.titleBn || item.title || '');
    setShortEn(item.shortMessage || '');
    setShortBn(item.shortMessageBn || '');
    setMsgEn(item.message || '');
    setMsgBn(item.messageBn || item.message || '');
    setCategory(item.category || 'administrative');
    setLegacyType(item.type || 'announcement');
    setPriority(item.priority || 'normal');
    setLanguageScope(item.languageScope || 'both');
    setTarget(item.target || 'all');
    setTargetId(item.targetId || '');
    setChannels(item.channels && item.channels.length > 0 ? item.channels : ['in_app', 'web']);
    setIsBannerPinned(Boolean(item.isBannerPinned));
    setIsEmergency(Boolean(item.isEmergency));
    setIsPermanent(Boolean(item.isPermanent));
    setTimezone(tz);
    if (item.scheduledAt) {
      const sp = splitIsoToLocalDateTimeInTz(item.scheduledAt, tz);
      setSchedDate(sp.date);
      setSchedTime(sp.time);
    } else {
      setSchedDate('');
      setSchedTime('10:00');
    }
    if (item.expiresAt) {
      const ep = splitIsoToLocalDateTimeInTz(item.expiresAt, tz);
      setExpDate(ep.date);
      setExpTime(ep.time);
    } else {
      setExpDate('');
      setExpTime('23:59');
    }
    setDeepLinkSection(item.deepLink?.section || 'notifications');
    setDeepLinkCourseId(item.deepLink?.courseId || '');
    setDeepLinkBatchId(item.deepLink?.batchId || '');
    setDeepLinkUrl(item.deepLink?.url || '');
    setComposerOpen(true);
  };

  const buildComposerPayload = (desiredStatus: NotificationStatus): Partial<AppNotification> => {
    const scheduledIso =
      desiredStatus === 'scheduled' && schedDate
        ? utcIsoFromDateTimeInTz(schedDate, schedTime || '10:00', timezone)
        : undefined;
    const expiresIso = !isPermanent && expDate ? utcIsoFromDateTimeInTz(expDate, expTime || '23:59', timezone) : undefined;
    return {
      id: editId || undefined,
      kind: 'announcement',
      title: titleEn.trim(),
      titleBn: titleBn.trim() || titleEn.trim(),
      shortMessage: shortEn.trim() || undefined,
      shortMessageBn: shortBn.trim() || undefined,
      message: msgEn.trim(),
      messageBn: msgBn.trim() || msgEn.trim(),
      category,
      type: legacyType,
      priority,
      status: desiredStatus,
      languageScope,
      target,
      targetId: target === 'all' ? undefined : targetId || undefined,
      audience: {
        target,
        targetId: target === 'all' ? undefined : targetId || undefined
      },
      channels,
      isBannerPinned,
      isEmergency,
      isPermanent,
      timezone,
      scheduledAt: scheduledIso,
      startsAt: scheduledIso,
      expiresAt: expiresIso,
      deepLink: {
        section: deepLinkSection as NonNullable<AppNotification['deepLink']>['section'],
        courseId: deepLinkCourseId || undefined,
        batchId: deepLinkBatchId || undefined,
        url: deepLinkUrl.trim() || undefined
      }
    };
  };

  const handleSubmitComposer = async (desiredStatus: NotificationStatus) => {
    if (!titleEn.trim() || !msgEn.trim()) {
      showToast(t('শিরোনাম ও মূল বার্তা পূরণ করুন।', 'Title and message are required.'));
      return;
    }
    if (desiredStatus === 'scheduled' && !schedDate) {
      showToast(t('শিডিউল করার জন্য তারিখ নির্ধারণ করুন।', 'Select a scheduled date and time.'));
      return;
    }
    setBusy(true);
    try {
      const payload = buildComposerPayload(desiredStatus);
      const updated = await api.saveNotification(payload);
      setAllItems(updated);
      setComposerOpen(false);
      resetComposer();
      showToast(
        desiredStatus === 'draft'
          ? t('খসড়া সংরক্ষিত হয়েছে।', 'Announcement saved as Draft.')
          : desiredStatus === 'scheduled'
          ? t('সময়মতো প্রকাশের জন্য নির্ধারিত হয়েছে!', 'Announcement scheduled successfully!')
          : t('নোটিশ প্রকাশিত ও নির্বাচিতদের কাছে পাঠানো হয়েছে!', 'Announcement published & synced!')
      );
      await loadAll();
      onRefreshData?.();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save announcement');
    } finally {
      setBusy(false);
    }
  };

  const handleWorkflowAction = async (
    item: AppNotification,
    action: 'publish' | 'unpublish' | 'schedule' | 'cancel' | 'archive' | 'duplicate'
  ) => {
    setBusy(true);
    try {
      await api.notificationWorkflow(item.id, { action });
      showToast(`Notification ${action} completed.`);
      await loadAll();
      onRefreshData?.();
    } catch (err) {
      showToast(err instanceof Error ? err.message : `Failed to ${action}`);
    } finally {
      setBusy(false);
    }
  };

  const handleRunSchedulerNow = async () => {
    setBusy(true);
    try {
      const res = await api.runNotificationScheduler();
      showToast(
        `Scheduler ran: ${res.publishedCount} published, ${res.expiredCount} expired, ${res.remindersCreated} reminders created.`
      );
      await loadAll();
      onRefreshData?.();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Scheduler run failed');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSystemConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const parseNums = (s: string) =>
        s
          .split(',')
          .map(x => Number(x.trim()))
          .filter(n => Number.isFinite(n) && n > 0);
      await api.updateNotificationSettings({
        liveClassLeadMinutes: parseNums(cfgLiveMins),
        assignmentLeadHours: parseNums(cfgAsgHours),
        examLeadHours: parseNums(cfgExamHours),
        courseExpiryLeadDays: parseNums(cfgExpiryDays),
        defaultFallbackLanguage: cfgFallbackLang,
        defaultTimezone: cfgTimezone,
        retentionDays: Math.max(7, Number(cfgRetentionDays) || 180),
        schedulerActive: cfgSchedulerActive
      });
      showToast(t('রিমাইন্ডার ও সিস্টেম সেটিংস সংরক্ষিত হয়েছে!', 'Notification & reminder settings updated!'));
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setBusy(false);
    }
  };

  const handleRetryDelivery = async (deliveryId: string) => {
    setBusy(true);
    try {
      const res = await api.retryNotificationDelivery(deliveryId);
      showToast(`Retry status: ${res.delivery.status} (${res.delivery.failureReason || 'Delivered'})`);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Retry failed');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplEditing) return;
    setBusy(true);
    try {
      const updated = await api.saveNotificationTemplate(tplEditing);
      setTemplates(updated);
      setTplEditing(null);
      setTplPreviewResult(null);
      showToast(t('টেমপ্লেট সংরক্ষিত হয়েছে!', 'Template saved!'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save template');
    } finally {
      setBusy(false);
    }
  };

  const filteredItems = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    const list = (allItems || []).filter(item => {
      const st = item.status || 'published';
      if (filterStatus !== 'all' && st !== filterStatus) return false;
      if (filterCategory !== 'all' && (item.category || 'administrative') !== filterCategory) return false;
      if (filterTarget !== 'all' && item.target !== filterTarget) return false;
      if (filterPriority !== 'all' && (item.priority || 'normal') !== filterPriority) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.titleBn || '').toLowerCase().includes(q) ||
        item.message.toLowerCase().includes(q) ||
        (item.createdByName || '').toLowerCase().includes(q)
      );
    });
    const priorityRank: Record<string, number> = { high: 3, important: 2, normal: 1 };
    return [...list].sort((a, b) => {
      if (sortBy === 'oldest') return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      if (sortBy === 'priority') return (priorityRank[b.priority || 'normal'] || 1) - (priorityRank[a.priority || 'normal'] || 1);
      if (sortBy === 'recipients') return (b.recipientCount || 0) - (a.recipientCount || 0);
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [allItems, searchQ, filterStatus, filterCategory, filterTarget, filterPriority, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const pagedItems = filteredItems.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const scheduledQueue = useMemo(
    () => (allItems || []).filter(i => i.status === 'scheduled' || i.status === 'draft'),
    [allItems]
  );

  const statusBadge = (st?: string) => {
    switch (st) {
      case 'published':
        return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300';
      case 'scheduled':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300';
      case 'draft':
        return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
      case 'expired':
      case 'unpublished':
        return 'bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300';
      case 'cancelled':
      case 'archived':
        return 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300';
      default:
        return 'bg-emerald-100 text-emerald-800';
    }
  };

  return (
    <div className="space-y-5">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-neutral-900 text-white text-xs font-bold shadow-xl border border-[#FF9933]/40 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#FF9933]" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header & Sub-Navigation */}
      <div className="bg-white dark:bg-neutral-900 p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h3 className="font-black text-base text-neutral-900 dark:text-white flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-[#FF9933]" />
            <span>{t('কেন্দ্রীয় নোটিফিকেশন ও ঘোষণা নিয়ন্ত্রণ কেন্দ্র', 'Centralized Notifications & Announcements Control Center')}</span>
          </h3>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            {t(
              'টার্গেটেড ঘোষণা, সময়সূচী, ইভেন্ট রিমাইন্ডার, ডেলিভারি লগ ও দ্বিভাষিক টেমপ্লেট পরিচালনা করুন',
              'Server-targeted announcements, scheduled campaigns, automated reminders, delivery tracking & EN/BN templates'
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadAll}
            className="px-3 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-xs font-bold flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t('রিফ্রেশ', 'Refresh')}</span>
          </button>
          {canCreate && (
            <button
              type="button"
              onClick={() => {
                resetComposer();
                setComposerOpen(true);
              }}
              className="px-4 py-2 rounded-xl bg-[#FF9933] text-black text-xs font-black flex items-center gap-1.5 hover:bg-[#ffaa55]"
            >
              <Plus className="w-4 h-4" />
              <span>{t('নতুন ঘোষণা তৈরি করুন', 'Create Announcement')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Subtabs */}
      <div className="flex flex-wrap gap-1.5 text-xs font-bold">
        {(
          [
            ['cms', t('ঘোষণা CMS ও ইতিহাস', 'Announcements CMS'), Megaphone],
            ['overview', t('বিশ্লেষণ ও প্রোভাইডার', 'Analytics & Readiness'), BarChart3],
            ['schedule', t('শিডিউল ও রিমাইন্ডার', 'Scheduler & Settings'), Sliders],
            ['deliveries', t('ডেলিভারি স্ট্যাটাস ও রিট্রাই', 'Delivery Logs & Retry'), Send],
            ['templates', t('দ্বিভাষিক টেমপ্লেট', 'Bilingual Templates'), FileCode2]
          ] as [SubTab, string, React.ComponentType<{ className?: string }>][]
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-all ${
              subTab === id
                ? 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black font-black'
                : 'bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* SUBTAB 1: OVERVIEW & ANALYTICS */}
      {subTab === 'overview' && analytics && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800">
              <p className="text-[11px] font-bold text-neutral-500">TOTAL NOTIFICATIONS</p>
              <p className="text-2xl font-black text-neutral-900 dark:text-white mt-1 tabular-nums">{analytics.totalCreated}</p>
              <p className="text-[10px] text-neutral-500">
                {analytics.announcementsCount} announcements · {analytics.systemNotificationsCount} automated
              </p>
            </div>
            <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800">
              <p className="text-[11px] font-bold text-neutral-500">READ EVENTS RECORDED</p>
              <p className="text-2xl font-black text-emerald-600 mt-1 tabular-nums">{analytics.readTracking.totalReadEvents}</p>
              <p className="text-[10px] text-neutral-500">
                {analytics.readTracking.uniqueNotificationsRead} unique read · {analytics.readTracking.dismissedCount} dismissed
              </p>
            </div>
            <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800">
              <p className="text-[11px] font-bold text-neutral-500">PUBLISHED VS SCHEDULED</p>
              <p className="text-2xl font-black text-blue-600 mt-1 tabular-nums">
                {analytics.byStatus.published || 0} / {analytics.byStatus.scheduled || 0}
              </p>
              <p className="text-[10px] text-neutral-500">
                {analytics.byStatus.draft || 0} draft · {analytics.byStatus.expired || 0} expired
              </p>
            </div>
            <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800">
              <p className="text-[11px] font-bold text-neutral-500">UNREAD ESTIMATE</p>
              <p className="text-2xl font-black text-amber-600 mt-1 tabular-nums">
                {analytics.readTracking.unreadDeliveriesEstimate}
              </p>
              <p className="text-[10px] text-neutral-500">Calculated directly from central read states</p>
            </div>
          </div>

          {/* Honest Provider Readiness Matrix */}
          <div className="bg-white dark:bg-neutral-900 p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-black text-neutral-900 dark:text-white">
                {t('ডেলিভারি চ্যানেল প্রোভাইডার অবস্থা', 'Notification Delivery Channel & Provider Readiness')}
              </h4>
              <span className="text-[10px] font-bold text-neutral-500">
                External providers report real unconfigured state until server env keys are set
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {Object.entries(analytics.deliveryByChannel || {}).map(([ch, rawStats]) => {
                const stats = rawStats as NotificationAnalyticsReport['deliveryByChannel'][string];
                const readiness = analytics.providerReadiness?.[ch];
                return (
                  <div key={ch} className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/40 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-black uppercase text-neutral-900 dark:text-white">{ch}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          readiness?.configured
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {readiness?.configured ? 'Live' : 'Unconfigured'}
                      </span>
                    </div>
                    <p className="text-[11px] text-neutral-500">Provider: {readiness?.provider || ch}</p>
                    <div className="flex flex-wrap gap-2 text-[10px] font-mono tabular-nums pt-1">
                      <span className="text-emerald-600">Sent: {stats.sent + stats.delivered}</span>
                      <span className="text-red-500">Failed: {stats.failed}</span>
                      <span className="text-amber-600">Skipped: {stats.skipped}</span>
                      <span className="text-neutral-500">Total: {stats.total}</span>
                    </div>
                    {!readiness?.configured && readiness?.requiredEnvVars && readiness.requiredEnvVars.length > 0 && (
                      <p className="text-[10px] font-mono text-neutral-400 break-all">
                        Needs: {readiness.requiredEnvVars.join(', ')}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: ANNOUNCEMENTS CMS */}
      {subTab === 'cms' && (
        <div className="space-y-4">
          {/* Search & Filters */}
          <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
            <div className="relative lg:col-span-2">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                value={searchQ}
                onChange={e => {
                  setSearchQ(e.target.value);
                  setPage(1);
                }}
                placeholder={t('শিরোনাম, বার্তা বা নির্মাতা খুঁজুন...', 'Search title, content, creator...')}
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800"
              />
            </div>
            <select
              value={filterStatus}
              onChange={e => {
                setFilterStatus(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-semibold"
            >
              <option value="all">All Statuses</option>
              <option value="published">Published</option>
              <option value="scheduled">Scheduled</option>
              <option value="draft">Draft</option>
              <option value="unpublished">Unpublished</option>
              <option value="expired">Expired</option>
              <option value="cancelled">Cancelled</option>
              <option value="archived">Archived</option>
            </select>
            <select
              value={filterCategory}
              onChange={e => {
                setFilterCategory(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-semibold"
            >
              <option value="all">All Categories</option>
              {CATEGORY_OPTIONS.map(c => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <select
              value={filterTarget}
              onChange={e => {
                setFilterTarget(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-semibold"
            >
              <option value="all">All Targets</option>
              <option value="all">Global (all)</option>
              <option value="program">Program</option>
              <option value="board">Board</option>
              <option value="class">Class</option>
              <option value="course">Course</option>
              <option value="batch">Batch</option>
              <option value="individual">Individual</option>
            </select>
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as typeof sortBy)}
              className="px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-semibold"
            >
              <option value="newest">Sort: Newest First</option>
              <option value="oldest">Sort: Oldest First</option>
              <option value="priority">Sort: Priority</option>
              <option value="recipients">Sort: Recipients</option>
            </select>
          </div>

          {/* Items List */}
          <div className="space-y-3">
            {pagedItems.length === 0 ? (
              <div className="bg-white dark:bg-neutral-900 p-8 rounded-2xl border border-neutral-200 dark:border-neutral-800 text-center text-xs text-neutral-500">
                {t('কোনো ঘোষণা বা নোটিফিকেশন পাওয়া যায়নি।', 'No notifications match your current filters.')}
              </div>
            ) : (
              pagedItems.map(item => {
                const effStatus = item.status || 'published';
                return (
                  <div
                    key={item.id}
                    className={`bg-white dark:bg-neutral-900 p-4 rounded-2xl border space-y-2.5 text-xs ${
                      item.isEmergency || item.priority === 'high'
                        ? 'border-red-300 dark:border-red-800/70'
                        : item.isBannerPinned
                        ? 'border-[#FF9933]/60'
                        : 'border-neutral-200 dark:border-neutral-800'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${statusBadge(effStatus)}`}>
                            {effStatus}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-[10px] font-bold uppercase text-neutral-700 dark:text-neutral-300">
                            {item.category || 'administrative'} · {item.type}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                            Target: {item.target}{item.targetId ? ` (${item.targetId})` : ''}
                          </span>
                          {typeof item.recipientCount === 'number' && (
                            <span className="text-[10px] font-mono text-neutral-500 flex items-center gap-1">
                              <Users className="w-3 h-3" /> {item.recipientCount} recipients
                            </span>
                          )}
                          {(item.isEmergency || item.priority === 'high') && (
                            <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-black uppercase">
                              Urgent / Pinned
                            </span>
                          )}
                          {item.isBannerPinned && !item.isEmergency && (
                            <span className="px-2 py-0.5 rounded bg-[#FF9933] text-black text-[10px] font-black uppercase">
                              Banner Pinned
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm font-black text-neutral-900 dark:text-white">
                          {lang === 'bn' ? item.titleBn || item.title : item.title}
                        </h4>
                        <p className="text-neutral-600 dark:text-neutral-300 leading-relaxed">
                          {lang === 'bn' ? item.messageBn || item.message : item.message}
                        </p>
                        <div className="flex flex-wrap gap-3 text-[10px] text-neutral-400 font-mono pt-1">
                          <span>By: {item.createdByName || 'System'}</span>
                          <span>Created: {formatDateTimeInTz(item.createdAt, item.timezone || 'Asia/Kolkata')}</span>
                          {item.scheduledAt && (
                            <span className="text-blue-500">
                              Scheduled: {formatDateTimeInTz(item.scheduledAt, item.timezone || 'Asia/Kolkata')}
                            </span>
                          )}
                          {item.expiresAt && !item.isPermanent && (
                            <span>Expires: {formatDateTimeInTz(item.expiresAt, item.timezone || 'Asia/Kolkata')}</span>
                          )}
                          {item.channels && <span>Channels: {item.channels.join(', ')}</span>}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setPreviewModalItem(item)}
                          className="px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 font-bold flex items-center gap-1"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Preview</span>
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            className="px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 font-bold flex items-center gap-1"
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                        )}
                        {canPublish && effStatus !== 'published' && effStatus !== 'archived' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleWorkflowAction(item, 'publish')}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1"
                          >
                            <Play className="w-3 h-3" />
                            <span>Publish</span>
                          </button>
                        )}
                        {canPublish && effStatus === 'published' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleWorkflowAction(item, 'unpublish')}
                            className="px-2.5 py-1.5 rounded-lg bg-neutral-200 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 font-bold flex items-center gap-1"
                          >
                            <Pause className="w-3 h-3" />
                            <span>Unpublish</span>
                          </button>
                        )}
                        {canCreate && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleWorkflowAction(item, 'duplicate')}
                            className="px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 font-bold flex items-center gap-1"
                          >
                            <Copy className="w-3 h-3" />
                            <span>Duplicate</span>
                          </button>
                        )}
                        {canCancel && effStatus !== 'cancelled' && effStatus !== 'archived' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleWorkflowAction(item, 'cancel')}
                            className="px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 font-bold flex items-center gap-1"
                          >
                            <XCircle className="w-3 h-3" />
                            <span>Cancel</span>
                          </button>
                        )}
                        {canEdit && effStatus !== 'archived' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleWorkflowAction(item, 'archive')}
                            className="px-2.5 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/30 text-red-600 font-bold flex items-center gap-1"
                          >
                            <Archive className="w-3 h-3" />
                            <span>Archive</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setDelNotifFilter(item.id);
                            setSubTab('deliveries');
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 font-bold"
                        >
                          Deliveries
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between text-xs pt-2">
              <span className="text-neutral-500">
                Showing page {page} of {totalPages} ({filteredItems.length} total)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 disabled:opacity-40 font-bold"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 disabled:opacity-40 font-bold"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 3: SCHEDULER & REMINDER CONFIG */}
      {subTab === 'schedule' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white dark:bg-neutral-900 p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black text-neutral-900 dark:text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#FF9933]" />
                <span>{t('নির্ধারিত ঘোষণা ও খসড়া কিউ', 'Scheduled & Draft Queue')} ({scheduledQueue.length})</span>
              </h4>
              {canSchedule && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRunSchedulerNow}
                  className="px-3 py-1.5 rounded-xl bg-[#FF9933] text-black font-black flex items-center gap-1"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{t('এখনই শিডিউলার চালান', 'Run Scheduler Sweep')}</span>
                </button>
              )}
            </div>
            <p className="text-[11px] text-neutral-500">
              Last scheduler run:{' '}
              <span className="font-mono">
                {sysConfig?.lastSchedulerRunAt ? new Date(sysConfig.lastSchedulerRunAt).toLocaleString() : 'Background 15s sweep active'}
              </span>
            </p>
            <div className="space-y-2.5 max-h-96 overflow-y-auto">
              {scheduledQueue.length === 0 ? (
                <p className="text-neutral-500 py-6 text-center">No pending scheduled or draft announcements.</p>
              ) : (
                scheduledQueue.map(q => (
                  <div key={q.id} className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${statusBadge(q.status)}`}>
                        {q.status}
                      </span>
                      <p className="font-bold text-neutral-900 dark:text-white truncate mt-1">{q.title}</p>
                      <p className="text-[10px] text-neutral-500 font-mono">
                        {q.scheduledAt ? `Goes live: ${formatDateTimeInTz(q.scheduledAt, q.timezone || 'Asia/Kolkata')}` : 'Unscheduled Draft'}
                      </p>
                    </div>
                    {canPublish && (
                      <button
                        type="button"
                        onClick={() => handleWorkflowAction(q, 'publish')}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold shrink-0"
                      >
                        Publish Now
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <form onSubmit={handleSaveSystemConfig} className="bg-white dark:bg-neutral-900 p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3 text-xs">
            <h4 className="text-sm font-black text-neutral-900 dark:text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#FF9933]" />
              <span>{t('অটোমেটেড রিমাইন্ডার ও রিটেনশন সেটিংস', 'Automated Reminder Timing & Platform Config')}</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold block mb-1">Live Class Lead Times (mins)</label>
                <input
                  type="text"
                  value={cfgLiveMins}
                  onChange={e => setCfgLiveMins(e.target.value)}
                  placeholder="60, 15, 5"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-mono"
                />
              </div>
              <div>
                <label className="font-bold block mb-1">Assignment Deadline Leads (hrs)</label>
                <input
                  type="text"
                  value={cfgAsgHours}
                  onChange={e => setCfgAsgHours(e.target.value)}
                  placeholder="24, 6"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-mono"
                />
              </div>
              <div>
                <label className="font-bold block mb-1">Exam Reminder Leads (hrs)</label>
                <input
                  type="text"
                  value={cfgExamHours}
                  onChange={e => setCfgExamHours(e.target.value)}
                  placeholder="24, 2"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-mono"
                />
              </div>
              <div>
                <label className="font-bold block mb-1">Course Expiry Warning (days)</label>
                <input
                  type="text"
                  value={cfgExpiryDays}
                  onChange={e => setCfgExpiryDays(e.target.value)}
                  placeholder="7, 3, 1"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-mono"
                />
              </div>
              <div>
                <label className="font-bold block mb-1">Fallback Language</label>
                <select
                  value={cfgFallbackLang}
                  onChange={e => setCfgFallbackLang(e.target.value as 'bn' | 'en')}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-semibold"
                >
                  <option value="bn">Bengali (BN)</option>
                  <option value="en">English (EN)</option>
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1">Default Timezone</label>
                <select
                  value={cfgTimezone}
                  onChange={e => setCfgTimezone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-semibold"
                >
                  {COMMON_TIMEZONES.map(tz => (
                    <option key={tz.value} value={tz.value}>
                      {tz.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1">History Retention (days)</label>
                <input
                  type="number"
                  min={7}
                  value={cfgRetentionDays}
                  onChange={e => setCfgRetentionDays(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-mono"
                />
              </div>
              <label className="flex items-center gap-2 pt-5 cursor-pointer font-bold">
                <input
                  type="checkbox"
                  checked={cfgSchedulerActive}
                  onChange={e => setCfgSchedulerActive(e.target.checked)}
                  className="accent-[#FF9933]"
                />
                <span>Background Reminder Scheduler Active</span>
              </label>
            </div>
            {canManageSettings && (
              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2.5 rounded-xl bg-[#FF9933] text-black font-black"
                >
                  {t('কনফিগ সেভ করুন', 'Save Configuration')}
                </button>
              </div>
            )}
          </form>
        </div>
      )}

      {/* SUBTAB 4: DELIVERY LOGS & RETRIES */}
      {subTab === 'deliveries' && (
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden text-xs">
          <div className="p-4 border-b border-neutral-100 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="font-black text-sm text-neutral-900 dark:text-white">
                {t('চ্যানেল ডেলিভারি লগ ও রিট্রাই কিউ', 'Per-Recipient Channel Delivery Logs & Retry Queue')} ({deliveries.length})
              </h4>
              <p className="text-[11px] text-neutral-500">
                Tracks in-app, web, push, email, SMS, and WhatsApp dispatch outcomes honestly without fake confirmations.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {delNotifFilter && (
                <button
                  type="button"
                  onClick={() => setDelNotifFilter('')}
                  className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 font-bold"
                >
                  Filter: {delNotifFilter} ✕
                </button>
              )}
              <select
                value={delChannelFilter}
                onChange={e => setDelChannelFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-semibold"
              >
                <option value="all">All Channels</option>
                {CHANNEL_LIST.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <select
                value={delStatusFilter}
                onChange={e => setDelStatusFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-semibold"
              >
                <option value="all">All Outcomes</option>
                <option value="sent">Sent</option>
                <option value="delivered">Delivered</option>
                <option value="failed">Failed</option>
                <option value="skipped">Skipped (Unconfigured / Opted Out)</option>
                <option value="queued">Queued</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          <div className="divide-y divide-neutral-100 dark:divide-neutral-800 max-h-[520px] overflow-y-auto">
            {deliveries.length === 0 ? (
              <p className="p-8 text-center text-neutral-500">No delivery records found for the selected filter.</p>
            ) : (
              deliveries.map(d => (
                <div key={d.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-black uppercase text-[10px] px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800">
                        {d.channel}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                          d.status === 'sent' || d.status === 'delivered'
                            ? 'bg-emerald-100 text-emerald-800'
                            : d.status === 'failed'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {d.status}
                      </span>
                      <span className="font-bold text-neutral-900 dark:text-white truncate">
                        {d.notificationTitle || d.notificationId}
                      </span>
                    </div>
                    <p className="text-[11px] text-neutral-500">
                      Recipient: <strong>{d.recipientName || d.recipientId}</strong> · Provider: {d.provider} · Attempts:{' '}
                      {d.attemptCount}
                    </p>
                    {d.failureReason && <p className="text-[11px] text-amber-700 dark:text-amber-400">{d.failureReason}</p>}
                  </div>
                  {(d.status === 'failed' || d.status === 'skipped' || d.status === 'queued') && canPublish && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRetryDelivery(d.id)}
                      className="px-3 py-1.5 rounded-xl bg-neutral-900 dark:bg-[#FF9933] text-white dark:text-black font-bold shrink-0"
                    >
                      Retry Delivery
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 5: TEMPLATES MANAGER */}
      {subTab === 'templates' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {templates.map(tpl => (
              <div key={tpl.id} className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-orange-50 dark:bg-orange-950/40 text-[#FF9933] font-bold">
                      {tpl.eventType} · {tpl.category}
                    </span>
                    <h4 className="font-black text-sm text-neutral-900 dark:text-white mt-1">{tpl.name}</h4>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={async () => {
                        const sample: Record<string, string> = {};
                        tpl.variables.forEach(v => {
                          sample[v] = `[${v}]`;
                        });
                        const res = await api.previewNotificationTemplate(tpl.id, sample).catch(() => null);
                        setTplPreviewResult(res);
                        setTplEditing(tpl);
                      }}
                      className="px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 font-bold"
                    >
                      {canManageTemplates ? 'Edit & Preview' : 'Preview'}
                    </button>
                  </div>
                </div>
                <p className="text-neutral-700 dark:text-neutral-300 font-semibold">EN: {tpl.titleEn}</p>
                <p className="text-neutral-500">BN: {tpl.titleBn}</p>
                <div className="flex flex-wrap gap-1 pt-1">
                  {tpl.variables.map(v => (
                    <span key={v} className="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 font-mono text-[10px]">
                      {`{{${v}}}`}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* COMPOSER MODAL */}
      {composerOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-neutral-900 rounded-3xl max-w-3xl w-full p-6 border border-neutral-200 dark:border-neutral-800 shadow-2xl space-y-4 my-auto text-xs max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-neutral-100 dark:border-neutral-800 pb-3">
              <h4 className="text-base font-black text-neutral-900 dark:text-white">
                {editId ? t('ঘোষণা সম্পাদনা করুন', 'Edit Announcement') : t('নতুন ঘোষণা / নোটিফিকেশন তৈরি করুন', 'Create Targeted Announcement')}
              </h4>
              <button type="button" onClick={() => setComposerOpen(false)} className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold block mb-1">English Title *</label>
                <input
                  type="text"
                  value={titleEn}
                  onChange={e => setTitleEn(e.target.value)}
                  placeholder="e.g. WBCHSE Electrostatics Doubt Marathon"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800"
                />
              </div>
              <div>
                <label className="font-bold block mb-1">Bengali Title (বাংলা শিরোনাম)</label>
                <input
                  type="text"
                  value={titleBn}
                  onChange={e => setTitleBn(e.target.value)}
                  placeholder="যেমন: স্থিরতড়িৎ ডাউট সেশন"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800"
                />
              </div>
              <div>
                <label className="font-bold block mb-1">Short Summary (EN)</label>
                <input
                  type="text"
                  value={shortEn}
                  onChange={e => setShortEn(e.target.value)}
                  placeholder="Optional concise summary for banners"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800"
                />
              </div>
              <div>
                <label className="font-bold block mb-1">Short Summary (BN)</label>
                <input
                  type="text"
                  value={shortBn}
                  onChange={e => setShortBn(e.target.value)}
                  placeholder="ব্যানারের জন্য সংক্ষিপ্ত সারসংক্ষেপ"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold block mb-1">Full Message (EN) *</label>
                <textarea
                  rows={3}
                  value={msgEn}
                  onChange={e => setMsgEn(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800"
                />
              </div>
              <div>
                <label className="font-bold block mb-1">Full Message (BN)</label>
                <textarea
                  rows={3}
                  value={msgBn}
                  onChange={e => setMsgBn(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800"
                />
              </div>
            </div>

            {/* Category, Priority, Target Audience */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="font-bold block mb-1">Category</label>
                <select
                  value={category}
                  onChange={e => setCategory(e.target.value as NotificationCategory)}
                  className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800"
                >
                  {CATEGORY_OPTIONS.map(c => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1">Alert Type</label>
                <select
                  value={legacyType}
                  onChange={e => setLegacyType(e.target.value as NotificationLegacyType)}
                  className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800"
                >
                  <option value="announcement">Announcement</option>
                  <option value="live">Live Class</option>
                  <option value="exam">Exam</option>
                  <option value="assignment">Assignment</option>
                  <option value="material">Material</option>
                  <option value="result">Result</option>
                  <option value="enrollment">Enrollment</option>
                  <option value="payment">Payment</option>
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1">Priority</label>
                <select
                  value={priority}
                  onChange={e => setPriority(e.target.value as NotificationPriority)}
                  className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800"
                >
                  <option value="normal">Normal</option>
                  <option value="important">Important</option>
                  {canSendGlobal && <option value="high">High / Urgent</option>}
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1">Language Scope</label>
                <select
                  value={languageScope}
                  onChange={e => setLanguageScope(e.target.value as 'both' | 'bn' | 'en')}
                  className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800"
                >
                  <option value="both">Bilingual (BN + EN)</option>
                  <option value="bn">Bengali Only</option>
                  <option value="en">English Only</option>
                </select>
              </div>
            </div>

            {/* Target Selector & Server Recipient Count */}
            <div className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-700 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-black text-neutral-900 dark:text-white flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#FF9933]" />
                  <span>Target Audience (Server-Resolved Eligibility)</span>
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold text-[11px] tabular-nums">
                  {loadingAudiencePreview
                    ? 'Calculating...'
                    : `${audienceCountPreview ?? 0} eligible recipient(s)`}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={target}
                  onChange={e => {
                    const nextT = e.target.value as NotificationTargetType;
                    setTarget(nextT);
                    if (nextT === 'all') setTargetId('');
                    else if (nextT === 'program') setTargetId(programs[0]?.id || '');
                    else if (nextT === 'board') setTargetId(boards[0]?.id || '');
                    else if (nextT === 'class') setTargetId(classes[0]?.id || '');
                    else if (nextT === 'medium') setTargetId(mediums[0]?.id || '');
                    else if (nextT === 'subject') setTargetId(subjects[0]?.id || 'Physics');
                    else if (nextT === 'course') setTargetId(courses[0]?.id || '');
                    else if (nextT === 'batch') setTargetId(batches[0]?.id || '');
                    else if (nextT === 'individual') setTargetId(students[0]?.id || '');
                  }}
                  className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-semibold"
                >
                  {canSendGlobal && <option value="all">All Users (Global Broadcast)</option>}
                  <option value="program">Specific Program</option>
                  <option value="board">Specific Board</option>
                  <option value="class">Specific Class</option>
                  <option value="medium">Specific Medium</option>
                  <option value="subject">Specific Subject</option>
                  <option value="course">Course Enrolled Students</option>
                  <option value="batch">Batch Students</option>
                  <option value="individual">Individual Student</option>
                </select>

                {target === 'program' && (
                  <select value={targetId} onChange={e => setTargetId(e.target.value)} className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800">
                    {programs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                )}
                {target === 'board' && (
                  <select value={targetId} onChange={e => setTargetId(e.target.value)} className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800">
                    {boards.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                )}
                {target === 'class' && (
                  <select value={targetId} onChange={e => setTargetId(e.target.value)} className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800">
                    {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                )}
                {target === 'medium' && (
                  <select value={targetId} onChange={e => setTargetId(e.target.value)} className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800">
                    {mediums.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                )}
                {target === 'subject' && (
                  <select value={targetId} onChange={e => setTargetId(e.target.value)} className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800">
                    {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                )}
                {target === 'course' && (
                  <select value={targetId} onChange={e => setTargetId(e.target.value)} className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800">
                    {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                  </select>
                )}
                {target === 'batch' && (
                  <select value={targetId} onChange={e => setTargetId(e.target.value)} className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800">
                    {batches.filter(b => !b.archived).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                )}
                {target === 'individual' && (
                  <select value={targetId} onChange={e => setTargetId(e.target.value)} className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800">
                    {students.map(s => <option key={s.id} value={s.id}>{s.name} ({s.email})</option>)}
                  </select>
                )}
              </div>
            </div>

            {/* Channels & Pinning */}
            <div className="space-y-2">
              <label className="font-bold block">Delivery Channels</label>
              <div className="flex flex-wrap gap-2">
                {CHANNEL_LIST.map(ch => {
                  const checked = channels.includes(ch.id);
                  const ready = providerReadiness?.[ch.id]?.configured;
                  return (
                    <label
                      key={ch.id}
                      className={`px-3 py-1.5 rounded-xl border cursor-pointer flex items-center gap-1.5 ${
                        checked
                          ? 'bg-[#FF9933]/15 border-[#FF9933] font-bold'
                          : 'border-neutral-200 dark:border-neutral-700'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setChannels(prev =>
                            prev.includes(ch.id) ? prev.filter(x => x !== ch.id) : [...prev, ch.id]
                          )
                        }
                        className="accent-[#FF9933]"
                      />
                      <span>{ch.label}</span>
                      {ch.external && (
                        <span className={`text-[9px] px-1 rounded ${ready ? 'bg-emerald-100 text-emerald-800' : 'bg-neutral-200 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300'}`}>
                          {ready ? 'Live' : 'No Key'}
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            </div>

            {canSendGlobal && (
              <div className="flex flex-wrap gap-4 pt-1">
                <label className="flex items-center gap-1.5 cursor-pointer font-bold">
                  <input type="checkbox" checked={isBannerPinned} onChange={e => setIsBannerPinned(e.target.checked)} className="accent-[#FF9933]" />
                  <span>Pin as Home/Dashboard Banner</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer font-bold text-red-600">
                  <input type="checkbox" checked={isEmergency} onChange={e => setIsEmergency(e.target.checked)} className="accent-red-600" />
                  <span>Emergency Alert</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer font-bold">
                  <input type="checkbox" checked={isPermanent} onChange={e => setIsPermanent(e.target.checked)} className="accent-[#FF9933]" />
                  <span>No Auto-Expiry</span>
                </label>
              </div>
            )}

            {/* Schedule, Expiry & Deep-Link */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-700">
              <div>
                <label className="font-bold block mb-1">Timezone</label>
                <select value={timezone} onChange={e => setTimezone(e.target.value)} className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800">
                  {COMMON_TIMEZONES.map(tz => (
                    <option key={tz.value} value={tz.value}>{tz.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1">Schedule Date & Time (for Schedule)</label>
                <div className="flex gap-1.5">
                  <input type="date" value={schedDate} onChange={e => setSchedDate(e.target.value)} className="flex-1 px-2 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
                  <input type="time" value={schedTime} onChange={e => setSchedTime(e.target.value)} className="w-24 px-2 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
                </div>
              </div>
              {!isPermanent && (
                <div>
                  <label className="font-bold block mb-1">Auto-Expiry Date & Time</label>
                  <div className="flex gap-1.5">
                    <input type="date" value={expDate} onChange={e => setExpDate(e.target.value)} className="flex-1 px-2 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
                    <input type="time" value={expTime} onChange={e => setExpTime(e.target.value)} className="w-24 px-2 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="font-bold block mb-1">Deep-Link Destination</label>
                <select value={deepLinkSection} onChange={e => setDeepLinkSection(e.target.value)} className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800">
                  <option value="notifications">Notifications Center</option>
                  <option value="courses">Courses / Learning</option>
                  <option value="batches">Batches</option>
                  <option value="live">Live Classes</option>
                  <option value="assignments">Assignments</option>
                  <option value="exams">Exams</option>
                  <option value="results">Results</option>
                  <option value="materials">Materials</option>
                  <option value="payments">Payments & Orders</option>
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1">Optional Linked Course</label>
                <select value={deepLinkCourseId} onChange={e => setDeepLinkCourseId(e.target.value)} className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800">
                  <option value="">None</option>
                  {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1">Safe HTTP/Relative Link (Optional)</label>
                <input
                  type="text"
                  value={deepLinkUrl}
                  onChange={e => setDeepLinkUrl(e.target.value)}
                  placeholder="https://... or /courses"
                  className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800"
                />
              </div>
            </div>

            <div className="flex flex-wrap justify-between items-center gap-2 pt-3 border-t border-neutral-100 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => setPreviewModalItem(buildComposerPayload('draft'))}
                className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 font-bold flex items-center gap-1.5"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview Notice</span>
              </button>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSubmitComposer('draft')}
                  className="px-4 py-2 rounded-xl bg-neutral-200 dark:bg-neutral-800 font-bold"
                >
                  Save Draft
                </button>
                {canSchedule && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleSubmitComposer('scheduled')}
                    className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold flex items-center gap-1"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Schedule</span>
                  </button>
                )}
                {canPublish && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleSubmitComposer('published')}
                    className="px-5 py-2 rounded-xl bg-[#FF9933] text-black font-black flex items-center gap-1"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Publish Now</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PREVIEW MODAL */}
      {previewModalItem && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-neutral-900 rounded-3xl max-w-lg w-full p-6 border border-neutral-200 dark:border-neutral-800 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h4 className="font-black text-sm">Bilingual Preview (Web & Mobile)</h4>
              <button type="button" onClick={() => setPreviewModalItem(null)} className="p-1">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 rounded-2xl border border-[#FF9933]/50 bg-orange-50/40 dark:bg-orange-950/20 space-y-1.5">
              <span className="text-[10px] font-black uppercase text-[#FF9933]">English View</span>
              <h5 className="font-black text-sm text-neutral-900 dark:text-white">{previewModalItem.title || 'Untitled'}</h5>
              <p className="text-neutral-700 dark:text-neutral-300">{previewModalItem.message}</p>
            </div>
            <div className="p-4 rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/50 space-y-1.5">
              <span className="text-[10px] font-black uppercase text-emerald-600">Bengali View (বাংলা)</span>
              <h5 className="font-black text-sm text-neutral-900 dark:text-white">
                {previewModalItem.titleBn || previewModalItem.title || 'শিরোনামহীন'}
              </h5>
              <p className="text-neutral-700 dark:text-neutral-300">
                {previewModalItem.messageBn || previewModalItem.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPreviewModalItem(null)}
              className="w-full py-2.5 rounded-xl bg-neutral-900 dark:bg-[#FF9933] text-white dark:text-black font-black"
            >
              Close Preview
            </button>
          </div>
        </div>
      )}

      {/* TEMPLATE EDITOR & VARIABLE PREVIEW MODAL */}
      {tplEditing && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveTemplate}
            className="bg-white dark:bg-neutral-900 rounded-3xl max-w-xl w-full p-6 border border-neutral-200 dark:border-neutral-800 space-y-3 text-xs my-auto"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-black text-sm">Edit & Validate Bilingual Template</h4>
              <button type="button" onClick={() => setTplEditing(null)} className="p-1">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="font-bold block mb-1">Template Name</label>
                <input
                  type="text"
                  required
                  value={tplEditing.name}
                  onChange={e => setTplEditing({ ...tplEditing, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800"
                />
              </div>
              <div>
                <label className="font-bold block mb-1">Variables (comma-separated)</label>
                <input
                  type="text"
                  value={(tplEditing.variables || []).join(', ')}
                  onChange={e =>
                    setTplEditing({
                      ...tplEditing,
                      variables: e.target.value.split(',').map(s => s.trim()).filter(Boolean)
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-mono"
                />
              </div>
            </div>
            <div>
              <label className="font-bold block mb-1">English Title</label>
              <input
                type="text"
                required
                value={tplEditing.titleEn}
                onChange={e => setTplEditing({ ...tplEditing, titleEn: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">English Message</label>
              <textarea
                rows={2}
                required
                value={tplEditing.messageEn}
                onChange={e => setTplEditing({ ...tplEditing, messageEn: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Bengali Title</label>
              <input
                type="text"
                required
                value={tplEditing.titleBn}
                onChange={e => setTplEditing({ ...tplEditing, titleBn: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Bengali Message</label>
              <textarea
                rows={2}
                required
                value={tplEditing.messageBn}
                onChange={e => setTplEditing({ ...tplEditing, messageBn: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800"
              />
            </div>
            {tplPreviewResult && (
              <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 space-y-1">
                <p className="font-bold text-neutral-900 dark:text-white">
                  Variable Validation: {tplPreviewResult.validation.valid ? '✓ Valid' : 'Missing placeholders'}
                </p>
                <p><strong>EN:</strong> {tplPreviewResult.previewEn.title} — {tplPreviewResult.previewEn.message}</p>
                <p><strong>BN:</strong> {tplPreviewResult.previewBn.title} — {tplPreviewResult.previewBn.message}</p>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setTplEditing(null)} className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 font-bold">
                Close
              </button>
              {canManageTemplates && (
                <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl bg-[#FF9933] text-black font-black">
                  Save Template
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
