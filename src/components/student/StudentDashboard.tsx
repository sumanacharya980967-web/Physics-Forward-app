import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  Program,
  Board,
  ClassLevel,
  Medium,
  Course,
  Batch,
  LiveClass,
  RecordedClass,
  StudyMaterial,
  Exam,
  ExamAttempt,
  Assignment,
  AssignmentSubmission,
  AttendanceRecord,
  StudentAttendanceSummary,
  PaymentOrder,
  StudentProgress,
  AppSettings,
  AppNotification,
  UserSession,
  LiveClassReminder,
  AcademicCalendarEvent,
  StudentMyProgressReport,
  Enrollment,
  InvoiceRecord,
  RefundRecord
} from '../../types';
import { ExamPortal } from './ExamPortal';
import { VideoPlayerModal } from './VideoPlayerModal';
import { LiveClassDetailModal } from './LiveClassDetailModal';
import { CourseExperienceView } from './CourseExperienceView';
import { PhysicsTools } from './PhysicsTools';
import { NotificationPreferencesPanel } from './NotificationPreferencesPanel';
import { MobilePracticeTab } from '../mobile/MobilePracticeTab';
import { api, getAuthToken } from '../../services/api';
import { COMMON_TIMEZONES, formatDateTimeInTz, getBrowserTimezone } from '../../utils/time';
import { SocialPlatformIcon } from '../social/OfficialSocialChannels';
import { OFFICIAL_SOCIAL_CHANNELS } from '../../data/mockData';
import {
  BookOpen,
  Video,
  Play,
  Clock,
  FileText,
  Award,
  CheckCircle2,
  Download,
  Upload,
  CreditCard,
  Settings,
  Bell,
  Sparkles,
  ChevronRight,
  Zap,
  HelpCircle,
  BarChart3,
  ShieldCheck,
  Tag,
  GraduationCap,
  Layers,
  Lock,
  Monitor,
  LogOut,
  Bookmark,
  Search,
  Check,
  Calendar,
  TrendingUp,
  UserCheck,
  Globe,
  RefreshCw,
  BellOff,
  Radio,
  AlertCircle,
  Eye,
  Paperclip,
  X
} from 'lucide-react';

interface StudentDashboardProps {
  programs: Program[];
  courses: Course[];
  batches: Batch[];
  liveClasses: LiveClass[];
  recordedClasses: RecordedClass[];
  studyMaterials: StudyMaterial[];
  exams: Exam[];
  assignments: Assignment[];
  orders: PaymentOrder[];
  notifications?: AppNotification[];
  boards?: Board[];
  classes?: ClassLevel[];
  mediums?: Medium[];
  settings?: AppSettings;
  onOpenCourse: (course: Course) => void;
  onOpenSearch?: () => void;
  onRefreshData?: () => void;
  activeSection?: string;
}

function safeExternalUrl(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.toString();
  } catch {
    return null;
  }
  return null;
}

function formatDurationSeconds(seconds?: number): string {
  if (!seconds || seconds < 0) return '—';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}m ${secs < 10 ? '0' : ''}${secs}s`;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  programs = [],
  courses = [],
  batches = [],
  liveClasses = [],
  recordedClasses = [],
  studyMaterials = [],
  exams = [],
  assignments = [],
  orders = [],
  notifications: propNotifications = [],
  boards = [],
  classes = [],
  mediums = [],
  settings,
  onOpenCourse,
  onOpenSearch,
  onRefreshData,
  activeSection = 'overview'
}) => {
  const { user, authReady, isAuthenticated, refreshUser, logout } = useAuth();
  const { t, lang, languages, setLanguage } = useLanguage();

  const [currentSection, setCurrentSection] = useState<string>(activeSection);

  useEffect(() => {
    if (activeSection) setCurrentSection(activeSection);
  }, [activeSection]);

  // Active Learning Views
  const [activeExam, setActiveExam] = useState<Exam | null>(null);
  const [activeCourseView, setActiveCourseView] = useState<{ courseId: string; lessonId?: string } | null>(null);
  const [activeVideo, setActiveVideo] = useState<RecordedClass | null>(null);

  // Filters & Live/Recorded/Calendar State
  const [studentTz, setStudentTz] = useState<string>(() => getBrowserTimezone() || 'Asia/Kolkata');
  const [selectedLiveDetail, setSelectedLiveDetail] = useState<LiveClass | null>(null);
  const [liveFilter, setLiveFilter] = useState<'all' | 'live' | 'upcoming' | 'completed' | 'cancelled'>('all');
  const [recSearch, setRecSearch] = useState('');
  const [recCourseFilter, setRecCourseFilter] = useState('all');
  const [recBatchFilter, setRecBatchFilter] = useState('all');
  const [recChapterFilter, setRecChapterFilter] = useState('all');
  const [recTopicFilter, setRecTopicFilter] = useState('all');
  const [recTeacherFilter, setRecTeacherFilter] = useState('all');
  const [recViewFilter, setRecViewFilter] = useState<'all' | 'completed' | 'bookmarked'>('all');
  const [materialFilter, setMaterialFilter] = useState('all');
  const [materialSubjectFilter, setMaterialSubjectFilter] = useState('all');
  const [materialSearch, setMaterialSearch] = useState('');
  const [notifOnlyUnread, setNotifOnlyUnread] = useState(false);
  const [notifCategoryFilter, setNotifCategoryFilter] = useState<string>('all');
  const [notifSearch, setNotifSearch] = useState('');
  const [notifPage, setNotifPage] = useState(1);
  const [showNotifPrefs, setShowNotifPrefs] = useState(false);

  // Centralized live class reminders synced with backend
  const [liveRemindersMap, setLiveRemindersMap] = useState<Record<string, LiveClassReminder>>({});
  const [reminderBusyId, setReminderBusyId] = useState<string | null>(null);

  // Academic Calendar state
  const [calendarEvents, setCalendarEvents] = useState<AcademicCalendarEvent[]>([]);
  const [loadingCalendar, setLoadingCalendar] = useState(false);
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const [calendarTypeFilter, setCalendarTypeFilter] = useState<'all' | 'live_class' | 'exam' | 'assignment'>('all');

  const syncRemindersFromList = (list: LiveClassReminder[]) => {
    const map: Record<string, LiveClassReminder> = {};
    list.forEach(r => {
      map[r.liveClassId] = r;
    });
    setLiveRemindersMap(map);
  };

  const handleToggleLiveReminder = async (liveClassId: string, leadMinutes?: number) => {
    if (!user?.id) return;
    setReminderBusyId(liveClassId);
    try {
      const existing = liveRemindersMap[liveClassId];
      const nextEnabled = leadMinutes !== undefined ? true : !existing?.enabled;
      const res = await api.toggleLiveReminder(liveClassId, {
        enabled: nextEnabled,
        leadMinutes: leadMinutes ?? existing?.leadMinutes ?? 15
      });
      if (Array.isArray(res?.reminders)) {
        syncRemindersFromList(res.reminders);
      } else if (res?.reminder) {
        setLiveRemindersMap(prev => ({ ...prev, [liveClassId]: res.reminder }));
      }
      showToast(
        nextEnabled
          ? t('লাইভ ক্লাস রিমাইন্ডার সেট হয়েছে।', 'Live class reminder saved & synced.')
          : t('লাইভ ক্লাস রিমাইন্ডার বন্ধ হয়েছে।', 'Live class reminder disabled.')
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('রিমাইন্ডার সেট করা যায়নি।', 'Failed to update reminder.'));
    } finally {
      setReminderBusyId(null);
    }
  };

  const loadCalendarEvents = async () => {
    setLoadingCalendar(true);
    setCalendarError(null);
    try {
      const events = await api.getCalendarEvents();
      setCalendarEvents(Array.isArray(events) ? events : []);
    } catch (err) {
      setCalendarError(err instanceof Error ? err.message : t('ক্যালেন্ডার লোড ব্যর্থ হয়েছে।', 'Failed to load academic calendar.'));
    } finally {
      setLoadingCalendar(false);
    }
  };

  // Student Enrolled Program Scope
  const enrolledProgramIds = user?.enrolledProgramIds && user.enrolledProgramIds.length > 0
    ? user.enrolledProgramIds
    : [];

  const enrolledPrograms = useMemo(
    () =>
      (programs || [])
        .filter(p => p && !p.archived && p.active && enrolledProgramIds.includes(p.id))
        .sort((a, b) => (a.order || 999) - (b.order || 999)),
    [programs, enrolledProgramIds]
  );

  const [selectedDashboardProgram, setSelectedDashboardProgram] = useState<string>('all');
  const [dashboardToast, setDashboardToast] = useState<string | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<PaymentOrder | null>(null);
  const [studentEnrollments, setStudentEnrollments] = useState<Enrollment[]>([]);
  const [studentInvoices, setStudentInvoices] = useState<InvoiceRecord[]>([]);
  const [studentRefunds, setStudentRefunds] = useState<RefundRecord[]>([]);
  const [activeInvoiceDetail, setActiveInvoiceDetail] = useState<InvoiceRecord | null>(null);
  const [confirmCancelOrder, setConfirmCancelOrder] = useState<PaymentOrder | null>(null);
  const [orderActionBusyId, setOrderActionBusyId] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setDashboardToast(msg);
    setTimeout(() => setDashboardToast(null), 3200);
  };

  const hasProgramOrCourseMatch = (progId?: string, courseId?: string) => {
    if (selectedDashboardProgram !== 'all' && progId !== selectedDashboardProgram) return false;
    if (courseId && (user?.enrolledCourseIds || []).includes(courseId)) return true;
    if (progId && enrolledProgramIds.includes(progId)) return true;
    return enrolledProgramIds.length === 0 && (user?.enrolledCourseIds || []).length === 0;
  };

  const enrolledCourses = useMemo(
    () =>
      (courses || []).filter(c => {
        if (!c || c.archived || c.published === false) return false;
        if (selectedDashboardProgram !== 'all' && c.programId !== selectedDashboardProgram) return false;
        const explicitEnrolled = (user?.enrolledCourseIds || []).includes(c.id);
        const viaProg = Boolean(c.programId && enrolledProgramIds.includes(c.programId));
        return explicitEnrolled || viaProg;
      }),
    [courses, selectedDashboardProgram, user?.enrolledCourseIds, enrolledProgramIds]
  );

  const enrolledCourseIdSet = useMemo(() => new Set(enrolledCourses.map(c => c.id)), [enrolledCourses]);

  const enrolledBatches = useMemo(
    () =>
      (batches || []).filter(
        b =>
          b &&
          !b.archived &&
          b.workflowStatus !== 'draft' &&
          (b.studentIds?.includes(user?.id || '') ||
            b.id === user?.currentBatchId ||
            hasProgramOrCourseMatch(b.programId, b.courseId))
      ),
    [batches, user?.id, user?.currentBatchId, selectedDashboardProgram, enrolledProgramIds]
  );

  const enrolledLiveClasses = useMemo(
    () =>
      (liveClasses || []).filter(
        l => l && (hasProgramOrCourseMatch(l.programId, l.courseId) || enrolledCourseIdSet.has(l.courseId || ''))
      ),
    [liveClasses, selectedDashboardProgram, enrolledProgramIds, enrolledCourseIdSet]
  );

  const enrolledRecordings = useMemo(
    () =>
      (recordedClasses || []).filter(
        r =>
          r &&
          (r.isFreePreview ||
            r.accessRule === 'public' ||
            hasProgramOrCourseMatch(r.programId, r.courseId) ||
            enrolledCourseIdSet.has(r.courseId || ''))
      ),
    [recordedClasses, selectedDashboardProgram, enrolledProgramIds, enrolledCourseIdSet]
  );

  const enrolledExams = useMemo(
    () =>
      (exams || []).filter(
        e =>
          e &&
          !e.archived &&
          (hasProgramOrCourseMatch(e.programId, e.courseId) || enrolledCourseIdSet.has(e.courseId || ''))
      ),
    [exams, selectedDashboardProgram, enrolledProgramIds, enrolledCourseIdSet]
  );

  const enrolledMaterials = useMemo(
    () =>
      (studyMaterials || []).filter(
        m =>
          m &&
          !m.archived &&
          m.published !== false &&
          (m.accessRule === 'public' ||
            hasProgramOrCourseMatch(m.programId, m.courseId) ||
            enrolledCourseIdSet.has(m.courseId || ''))
      ),
    [studyMaterials, selectedDashboardProgram, enrolledProgramIds, enrolledCourseIdSet]
  );

  const enrolledAssignments = useMemo(
    () =>
      (assignments || []).filter(
        a =>
          a &&
          !a.archived &&
          (hasProgramOrCourseMatch(a.programId, a.courseId) ||
            enrolledCourseIdSet.has(a.courseId || '') ||
            enrolledBatches.some(b => b.id === a.batchId))
      ),
    [assignments, enrolledCourseIdSet, enrolledBatches, selectedDashboardProgram, enrolledProgramIds]
  );

  // Live Student Data from Backend
  const [progress, setProgress] = useState<StudentProgress | null>(null);
  const [examAttempts, setExamAttempts] = useState<ExamAttempt[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [attendanceSummary, setAttendanceSummary] = useState<StudentAttendanceSummary | null>(null);
  const [submissions, setSubmissions] = useState<AssignmentSubmission[]>([]);
  const [localNotifications, setLocalNotifications] = useState<AppNotification[]>([]);

  // Profile & Security State
  const [editName, setEditName] = useState(user?.name || '');
  const [editPhone, setEditPhone] = useState(user?.phone || '');
  const [editSchool, setEditSchool] = useState(user?.school || '');
  const [editCity, setEditCity] = useState(user?.city || '');
  const [editBoardId, setEditBoardId] = useState(user?.boardId || '');
  const [editMediumId, setEditMediumId] = useState(user?.mediumId || '');
  const [editClassId, setEditClassId] = useState(user?.classId || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  const [otpChallengeSent, setOtpChallengeSent] = useState(false);
  const [otpPreview, setOtpPreview] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [verifyingEmail, setVerifyingEmail] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [revokeOthersOnPwChange, setRevokeOthersOnPwChange] = useState(true);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwFeedback, setPwFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [activeSessions, setActiveSessions] = useState<UserSession[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [revokingSessionId, setRevokingSessionId] = useState<string | null>(null);

  // Assignment Upload State
  const [uploadModalAsg, setUploadModalAsg] = useState<Assignment | null>(null);
  const [uploadNote, setUploadNote] = useState('');
  const [uploadFileUrl, setUploadFileUrl] = useState('');
  const [uploadFileName, setUploadFileName] = useState('');
  const [uploadFiles, setUploadFiles] = useState<{ name: string; url: string; mimeType?: string; sizeBytes?: number }[]>([]);
  const [uploadingAsgFile, setUploadingAsgFile] = useState(false);
  const [submittingAsg, setSubmittingAsg] = useState(false);
  const [confirmFinalSubmit, setConfirmFinalSubmit] = useState(false);
  const [uploadActionError, setUploadActionError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [selectedResultAttempt, setSelectedResultAttempt] = useState<ExamAttempt | null>(null);

  // Step 10 My Progress & Results Filter State
  const [myProgressReport, setMyProgressReport] = useState<StudentMyProgressReport | null>(null);
  const [loadingProgressReport, setLoadingProgressReport] = useState(false);
  const [progFilterProgram, setProgFilterProgram] = useState('all');
  const [progFilterCourse, setProgFilterCourse] = useState('all');
  const [progFilterSubject, setProgFilterSubject] = useState('all');
  const [progFilterRange, setProgFilterRange] = useState<'today' | '7d' | '30d' | 'this_month' | 'all'>('30d');
  const [resultsSearch, setResultsSearch] = useState('');
  const [resultsRange, setResultsRange] = useState<'all' | '30d' | '7d'>('all');

  // Coupon State
  const [couponInput, setCouponInput] = useState('');
  const [couponMessage, setCouponMessage] = useState('');

  const effectiveNotifications = localNotifications.length > 0 ? localNotifications : propNotifications;
  const unreadNotifCount = effectiveNotifications.filter(n => !n.read).length;

  const loadSessions = async () => {
    try {
      setLoadingSessions(true);
      const list = await api.getSessions();
      setActiveSessions(Array.isArray(list) ? list : []);
    } catch {
      setActiveSessions([]);
    } finally {
      setLoadingSessions(false);
    }
  };

  const refreshStudentMetrics = async () => {
    if (!user?.id) return;
    try {
      const [progData, attemptsData, attData, subData, notifData, remData, enrData, invData, refData] = await Promise.all([
        api.getProgress(user.id).catch(() => null),
        api.getExamAttempts(user.id).catch(() => []),
        api.getAttendance({ studentId: user.id }).catch(() => ({ records: [], summary: null })),
        api.getAssignmentSubmissions().catch(() => []),
        api.getNotifications().catch(() => []),
        api.getLiveReminders().catch(() => []),
        api.getEnrollments().catch(() => []),
        api.getInvoices().catch(() => []),
        api.getRefunds().catch(() => [])
      ]);
      if (progData) setProgress(progData);
      if (Array.isArray(attemptsData)) setExamAttempts(attemptsData);
      if (attData) {
        setAttendanceRecords(Array.isArray(attData.records) ? attData.records : []);
        setAttendanceSummary(attData.summary || null);
      }
      if (Array.isArray(subData)) setSubmissions(subData);
      if (Array.isArray(notifData)) setLocalNotifications(notifData);
      if (Array.isArray(remData)) syncRemindersFromList(remData);
      if (Array.isArray(enrData)) setStudentEnrollments(enrData);
      if (Array.isArray(invData)) setStudentInvoices(invData);
      if (Array.isArray(refData)) setStudentRefunds(refData);
    } catch (err) {
      console.warn('Student metrics load warning', err);
    }
  };

  useEffect(() => {
    setEditName(user?.name || '');
    setEditPhone(user?.phone || '');
    setEditSchool(user?.school || '');
    setEditCity(user?.city || '');
    setEditBoardId(user?.boardId || '');
    setEditMediumId(user?.mediumId || '');
    setEditClassId(user?.classId || '');
    if (!authReady || !isAuthenticated || !getAuthToken()) return;
    refreshStudentMetrics();
  }, [authReady, isAuthenticated, user?.id]);

  const loadMyProgressReport = async () => {
    if (!user?.id || !authReady || !getAuthToken()) return;
    setLoadingProgressReport(true);
    try {
      const report = await api.getStudentMyProgress({
        programId: progFilterProgram,
        courseId: progFilterCourse,
        subject: progFilterSubject,
        range: progFilterRange,
        tz: studentTz
      });
      setMyProgressReport(report);
    } catch {
      // ignore fallback gracefully
    } finally {
      setLoadingProgressReport(false);
    }
  };

  useEffect(() => {
    if (!authReady || !isAuthenticated || !getAuthToken() || !user?.id) return;
    if (currentSection === 'profile') {
      loadSessions();
    }
    if (currentSection === 'calendar') {
      loadCalendarEvents();
    }
    if (currentSection === 'progress') {
      loadMyProgressReport();
    }
  }, [currentSection, authReady, isAuthenticated, user?.id, progFilterProgram, progFilterCourse, progFilterSubject, progFilterRange, studentTz]);

  // Derived Progress & Analytics
  const completedLessonsCount =
    (progress?.completedLessonIds?.length || 0) + (progress?.completedRecordingIds?.length || 0);
  const totalCurriculumItems =
    enrolledCourses.reduce(
      (sum, c) => sum + (c.syllabus || []).reduce((s, ch) => s + (ch.lessons?.length || 0), 0),
      0
    ) + enrolledRecordings.length;
  const syllabusDonePercent =
    totalCurriculumItems > 0 ? Math.min(100, Math.round((completedLessonsCount / totalCurriculumItems) * 100)) : 0;

  const attendancePercent = attendanceSummary?.attendanceRate ?? user?.attendanceRate ?? null;
  const publishedAttempts = useMemo(
    () => examAttempts.filter(a => !a.resultStatus || a.resultStatus === 'published'),
    [examAttempts]
  );
  const avgExamPercentage =
    publishedAttempts.length > 0
      ? Math.round(publishedAttempts.reduce((acc, a) => acc + a.percentage, 0) / publishedAttempts.length)
      : null;

  const topicMasteryList = useMemo(() => {
    const map: Record<string, { score: number; total: number }> = {};
    publishedAttempts.forEach(a => {
      (a.topicPerformance || []).forEach(tp => {
        if (!map[tp.topic]) map[tp.topic] = { score: 0, total: 0 };
        map[tp.topic].score += tp.score;
        map[tp.topic].total += tp.total;
      });
    });
    return Object.entries(map).map(([topic, data]) => ({
      topic,
      pct: data.total > 0 ? Math.max(0, Math.min(100, Math.round((data.score / data.total) * 100))) : 0,
      score: data.score,
      total: data.total
    }));
  }, [publishedAttempts]);

  const sortedAttemptsChronological = useMemo(
    () =>
      [...publishedAttempts].sort(
        (a, b) => new Date(a.submittedAt || a.startedAt).getTime() - new Date(b.submittedAt || b.startedAt).getTime()
      ),
    [publishedAttempts]
  );

  // Continue Learning Resolution (cross-platform Web + Mobile App)
  const continueCourse =
    enrolledCourses.find(c => c.id === progress?.lastCourseId) || enrolledCourses[0];
  const continueCourseLesson = useMemo(() => {
    if (!continueCourse) return undefined;
    const allLessons = (continueCourse.syllabus || []).flatMap(ch => ch.lessons || []);
    return (
      allLessons.find(l => l.id === progress?.lastLessonId) ||
      allLessons.find(l => !progress?.completedLessonIds?.includes(l.id)) ||
      allLessons[0]
    );
  }, [continueCourse, progress?.lastLessonId, progress?.completedLessonIds]);

  const continueRec =
    enrolledRecordings.find(r => r.id === progress?.lastWatchedRecordingId) || enrolledRecordings[0];

  const nextLive =
    enrolledLiveClasses.find(l => l.status === 'live') ||
    enrolledLiveClasses.find(l => l.status === 'upcoming') ||
    enrolledLiveClasses[0];

  const pendingAssignmentsCount = enrolledAssignments.filter(a => {
    const mySub = submissions.find(s => s.assignmentId === a.id && s.studentId === user?.id);
    return (
      a.status !== 'closed' &&
      (!mySub || mySub.status === 'draft' || mySub.status === 'resubmission_requested')
    );
  }).length;

  const getCourseProgressStats = (course: Course) => {
    const allLessons = (course.syllabus || [])
      .filter(ch => !ch.publicationStatus || ch.publicationStatus === 'published')
      .flatMap(ch => (ch.lessons || []).filter(l => !l.publicationStatus || l.publicationStatus === 'published'));
    const total = allLessons.length;
    const completed = allLessons.filter(l => progress?.completedLessonIds?.includes(l.id)).length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    const nextLesson = allLessons.find(l => !progress?.completedLessonIds?.includes(l.id)) || allLessons[0];
    return { total, completed, percent, nextLesson };
  };

  const handleToggleBookmark = async (payload: {
    itemType: 'lesson' | 'recording' | 'material';
    itemId: string;
    courseId?: string;
    title?: string;
    timestampSeconds?: number;
  }) => {
    try {
      const existing = progress?.bookmarks?.find(b => b.itemId === payload.itemId);
      const updated = await api.saveProgress({
        studentId: user?.id,
        platform: 'web',
        bookmarkAction: existing ? 'remove' : 'add',
        bookmark: existing ? { id: existing.id } : payload
      });
      if (updated) setProgress(updated);
      showToast(
        existing
          ? t('বুকমার্ক সরানো হয়েছে।', 'Bookmark removed.')
          : t('বুকমার্ক সংরক্ষিত হয়েছে।', 'Bookmark saved.')
      );
    } catch {
      showToast(t('বুকমার্ক আপডেট ব্যর্থ হয়েছে।', 'Could not update bookmark.'));
    }
  };

  const handleMarkNotificationRead = async (payload: {
    notificationId?: string;
    notificationIds?: string[];
    all?: boolean;
    read?: boolean;
  }) => {
    try {
      const res = await api.markNotificationsRead({ ...payload, portal: 'web' });
      if (res?.notifications) setLocalNotifications(res.notifications);
      onRefreshData?.();
    } catch {
      showToast(t('নোটিফিকেশন আপডেট করা যায়নি।', 'Failed to update notification status.'));
    }
  };

  const handleDismissNotification = async (notificationId: string) => {
    try {
      const res = await api.dismissNotification({ notificationId, dismissed: true, portal: 'web' });
      if (res?.notifications) setLocalNotifications(res.notifications);
      onRefreshData?.();
      showToast(t('নোটিফিকেশন বাতিল করা হয়েছে।', 'Notification dismissed.'));
    } catch {
      showToast(t('নোটিফিকেশন সরানো যায়নি।', 'Could not dismiss notification.'));
    }
  };

  const handleOpenNotificationDeepLink = (n: AppNotification) => {
    if (!n.read) handleMarkNotificationRead({ notificationId: n.id, read: true });
    const dl = n.deepLink;
    if (dl?.courseId && (dl.section === 'courses' || dl.lessonId)) {
      const foundCourse = enrolledCourses.find(c => c.id === dl.courseId) || courses.find(c => c.id === dl.courseId);
      if (!foundCourse) {
        showToast(t('সংশ্লিষ্ট কোর্সটি বর্তমানে উপলব্ধ নয়।', 'Target course is currently unavailable or access ended.'));
        return;
      }
      setActiveCourseView({ courseId: foundCourse.id, lessonId: dl.lessonId });
      return;
    }
    const fallbackSection =
      n.type === 'live'
        ? 'live'
        : n.type === 'exam'
        ? 'exams'
        : n.type === 'assignment'
        ? 'assignments'
        : n.type === 'material'
        ? 'materials'
        : n.type === 'result'
        ? 'results'
        : n.type === 'payment'
        ? 'payments'
        : n.category === 'live_class'
        ? 'live'
        : n.category === 'commerce'
        ? 'payments'
        : n.category === 'enrollment'
        ? 'batches'
        : 'overview';

    const targetSection = dl?.section || fallbackSection;
    if (targetSection === 'live' && dl?.liveClassId) {
      const lc =
        enrolledLiveClasses.find(l => l.id === dl.liveClassId) ||
        liveClasses.find(l => l.id === dl.liveClassId);
      if (lc) {
        setSelectedLiveDetail(lc);
        return;
      }
    }
    if (targetSection === 'exams' && dl?.examId) {
      const ex = enrolledExams.find(e => e.id === dl.examId);
      if (!ex && exams.some(e => e.id === dl.examId)) {
        showToast(t('এই পরীক্ষাটি আপনার এনরোল করা কোর্সের বাইরে।', 'Exam is outside your active enrollment access.'));
        return;
      }
    }
    setCurrentSection(targetSection === 'dashboard' ? 'overview' : targetSection);
  };

  const handleDownloadOwnSubmissionFile = async (submissionId: string, fileUrl?: string, fileName?: string) => {
    try {
      const res = await api.getSignedContentUrl({
        type: 'assignment_submission',
        id: submissionId,
        fileUrl
      });
      if (res?.url) {
        const a = document.createElement('a');
        a.href = res.url;
        a.download = fileName || 'submission_file';
        a.rel = 'noopener noreferrer';
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('ফাইল ডাউনলোড ব্যর্থ হয়েছে।', 'Could not download submitted file.'));
    }
  };

  const handleAssignmentFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from<File>(e.target.files || []);
    if (selectedFiles.length === 0 || !uploadModalAsg) return;
    const maxAllowed = uploadModalAsg.maxFiles || (uploadModalAsg.submissionType === 'multiple_files' ? 5 : 3);
    const allowMultiple = uploadModalAsg.submissionType === 'multiple_files' || uploadModalAsg.submissionType === 'mixed' || !uploadModalAsg.submissionType;
    if (allowMultiple && uploadFiles.length + selectedFiles.length > maxAllowed) {
      setUploadActionError(t(`সর্বোচ্চ ${maxAllowed}টি ফাইল আপলোড করা যাবে।`, `Maximum ${maxAllowed} file(s) allowed per submission.`));
      return;
    }
    setUploadActionError(null);
    setUploadingAsgFile(true);
    try {
      const uploadedBatch: { name: string; url: string; mimeType?: string; sizeBytes?: number }[] = [];
      for (const file of selectedFiles) {
        const res = await api.uploadFile(file, {
          visibility: 'protected',
          courseId: uploadModalAsg.courseId
        });
        if (res?.asset?.url) {
          uploadedBatch.push({
            name: file.name,
            url: res.asset.url,
            mimeType: file.type,
            sizeBytes: file.size
          });
        }
      }
      if (uploadedBatch.length > 0) {
        const nextList = allowMultiple ? [...uploadFiles, ...uploadedBatch] : [uploadedBatch[0]];
        setUploadFiles(nextList);
        setUploadFileUrl(nextList[0].url);
        setUploadFileName(nextList[0].name);
        showToast(t('সমাধান ফাইল আপলোড সম্পন্ন!', 'Solution file(s) uploaded!'));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('ফাইল আপলোড ব্যর্থ হয়েছে।', 'File upload failed.');
      setUploadActionError(msg);
      showToast(msg);
    } finally {
      setUploadingAsgFile(false);
      e.target.value = '';
    }
  };

  const handleSaveOrSubmitAssignment = async (isDraft: boolean) => {
    if (!uploadModalAsg || !user?.id) return;
    setUploadActionError(null);
    setSubmittingAsg(true);
    try {
      await api.submitAssignment({
        assignmentId: uploadModalAsg.id,
        studentId: user.id,
        studentName: user.name,
        notes: uploadNote,
        responseText: uploadNote,
        fileName: uploadFiles[0]?.name || uploadFileName || (isDraft ? 'Draft' : `${user.name.replace(/\s+/g, '_')}_Solution.pdf`),
        fileUrl: uploadFiles[0]?.url || uploadFileUrl || undefined,
        files: uploadFiles,
        isDraft
      });
      await refreshStudentMetrics();
      setConfirmFinalSubmit(false);
      if (isDraft) {
        showToast(t('খসড়া সংরক্ষিত হয়েছে!', 'Draft saved! You can continue editing before submitting.'));
      } else {
        setUploadSuccess(true);
        setTimeout(() => {
          setUploadModalAsg(null);
          setUploadSuccess(false);
          setUploadNote('');
          setUploadFileUrl('');
          setUploadFileName('');
          setUploadFiles([]);
          setConfirmFinalSubmit(false);
        }, 1200);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('জমা দিতে সমস্যা হয়েছে।', 'Failed to submit assignment.');
      setUploadActionError(msg);
      showToast(msg);
    } finally {
      setSubmittingAsg(false);
    }
  };

  const handleApplyCoupon = async () => {
    if (!couponInput.trim()) return;
    try {
      const res = await api.validateCoupon(couponInput.trim());
      if (res.valid && res.coupon) {
        const desc =
          res.coupon.discountType === 'fixed'
            ? `₹${res.coupon.fixedAmount || 0}`
            : `${res.coupon.discountPercent}%`;
        setCouponMessage(t(`কুপন বৈধ! ${desc} ছাড় প্রযোজ্য`, `Coupon valid! ${desc} discount`));
      } else {
        setCouponMessage(res.message || t('কুপনটি সঠিক নয়।', 'Coupon is invalid or expired.'));
      }
    } catch {
      setCouponMessage(t('ত্রুটি হয়েছে।', 'Error validating coupon.'));
    }
  };

  const handleRetryOrder = async (orderId: string) => {
    setOrderActionBusyId(orderId);
    try {
      await api.retryOrder(orderId);
      await refreshStudentMetrics();
      onRefreshData?.();
      showToast(t('নতুন পেমেন্ট প্রচেষ্টা রেকর্ড হয়েছে।', 'New payment retry initiated cleanly.'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('রিট্রাই করা যায়নি।', 'Failed to retry payment.'));
    } finally {
      setOrderActionBusyId(null);
    }
  };

  const handleConfirmCancelOrder = async () => {
    if (!confirmCancelOrder) return;
    setOrderActionBusyId(confirmCancelOrder.id);
    try {
      await api.cancelOrder(confirmCancelOrder.id, 'Cancelled by student');
      setConfirmCancelOrder(null);
      await refreshStudentMetrics();
      onRefreshData?.();
      showToast(t('অর্ডার বাতিল করা হয়েছে।', 'Order cancelled cleanly.'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('অর্ডার বাতিল ব্যর্থ হয়েছে।', 'Failed to cancel order.'));
    } finally {
      setOrderActionBusyId(null);
    }
  };

  const handleOpenInvoiceForOrder = async (ord: PaymentOrder) => {
    const localInv = studentInvoices.find(i => i.orderId === ord.id || i.invoiceNumber === ord.invoiceNumber);
    if (localInv) {
      setActiveInvoiceDetail(localInv);
      return;
    }
    if (ord.invoiceId) {
      try {
        const fetched = await api.getInvoiceById(ord.invoiceId);
        setActiveInvoiceDetail(fetched);
        return;
      } catch {
        // fallback to legacy receipt
      }
    }
    setReceiptOrder(ord);
  };

  if (activeCourseView) {
    return (
      <CourseExperienceView
        courseId={activeCourseView.courseId}
        initialLessonId={activeCourseView.lessonId}
        platform="web"
        onStartExam={ex => setActiveExam(ex)}
        onBack={() => {
          setActiveCourseView(null);
          refreshStudentMetrics();
        }}
        onEnrollCourse={onOpenCourse}
      />
    );
  }

  if (activeExam) {
    return (
      <ExamPortal
        exam={activeExam}
        onExit={() => {
          setActiveExam(null);
          refreshStudentMetrics();
        }}
      />
    );
  }

  const navItems = [
    { id: 'overview', labelBn: 'ড্যাশবোর্ড ওভারভিউ', labelEn: 'Overview', icon: BookOpen },
    { id: 'learning', labelBn: 'আমার লার্নিং', labelEn: 'My Learning', icon: GraduationCap },
    { id: 'progress', labelBn: 'আমার প্রগতি ও বিশ্লেষণ', labelEn: 'My Progress', icon: TrendingUp },
    { id: 'batches', labelBn: 'আমার ব্যাচ ও রুটিন', labelEn: 'Batches & Schedule', icon: Award },
    { id: 'live', labelBn: 'লাইভ ক্লাসসমূহ', labelEn: 'Live Classes', icon: Video },
    { id: 'calendar', labelBn: 'একাডেমিক ক্যালেন্ডার', labelEn: 'Academic Calendar', icon: Calendar },
    { id: 'recorded', labelBn: 'রেকর্ডেড লেকচার', labelEn: 'Recorded Classes', icon: Play },
    { id: 'materials', labelBn: 'স্টাডি মেটেরিয়ালস', labelEn: 'Study Materials', icon: FileText },
    { id: 'assignments', labelBn: 'হোমওয়ার্ক ও অ্যাসাইনমেন্ট', labelEn: 'Assignments', icon: Upload, badge: pendingAssignmentsCount || undefined },
    { id: 'exams', labelBn: 'অনলাইন মক টেস্ট', labelEn: 'Exams & Tests', icon: CheckCircle2 },
    { id: 'results', labelBn: 'রেজাল্ট ও বিশ্লেষণ', labelEn: 'Results & Analytics', icon: BarChart3 },
    { id: 'attendance', labelBn: 'উপস্থিতি রেকর্ড', labelEn: 'Attendance', icon: UserCheck },
    { id: 'qbank', labelBn: 'প্র্যাকটিস প্রশ্নব্যাঙ্ক', labelEn: 'Practice Bank', icon: HelpCircle },
    { id: 'tools', labelBn: 'ফিজিক্স টুলস ও ফর্মুলা', labelEn: 'Physics Tools', icon: Zap },
    { id: 'notifications', labelBn: 'নোটিফিকেশন সেন্টার', labelEn: 'Notifications', icon: Bell, badge: unreadNotifCount || undefined },
    { id: 'payments', labelBn: 'পেমেন্ট ও রসিদ', labelEn: 'Payments & Receipts', icon: CreditCard },
    { id: 'profile', labelBn: 'প্রোফাইল ও নিরাপত্তা', labelEn: 'Profile & Settings', icon: Settings }
  ];

  const isBookmarked = (itemId: string) =>
    Boolean(progress?.bookmarks?.some(b => b.itemId === itemId));

  const recChapters = Array.from(new Set(enrolledRecordings.map(r => r.chapter).filter(Boolean)));
  const recTopics = Array.from(new Set(enrolledRecordings.map(r => r.topic).filter(Boolean))) as string[];
  const recTeachers = Array.from(new Set(enrolledRecordings.map(r => r.teacherName).filter(Boolean))) as string[];

  const filteredRecordings = enrolledRecordings.filter(r => {
    if (recCourseFilter !== 'all' && r.courseId !== recCourseFilter) return false;
    if (recBatchFilter !== 'all' && r.batchId !== recBatchFilter) return false;
    if (recChapterFilter !== 'all' && r.chapter !== recChapterFilter) return false;
    if (recTopicFilter !== 'all' && r.topic !== recTopicFilter) return false;
    if (recTeacherFilter !== 'all' && r.teacherName !== recTeacherFilter) return false;
    if (recViewFilter === 'completed' && !progress?.completedRecordingIds?.includes(r.id)) return false;
    if (recViewFilter === 'bookmarked' && !isBookmarked(r.id)) return false;
    const q = recSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      r.title.toLowerCase().includes(q) ||
      (r.titleBn || '').toLowerCase().includes(q) ||
      r.chapter.toLowerCase().includes(q) ||
      (r.chapterBn || '').toLowerCase().includes(q) ||
      (r.topic || '').toLowerCase().includes(q) ||
      (r.teacherName || '').toLowerCase().includes(q) ||
      r.subject.toLowerCase().includes(q)
    );
  });

  const materialSubjects = Array.from(new Set(enrolledMaterials.map(m => m.subject).filter(Boolean)));
  const filteredMaterials = enrolledMaterials.filter(m => {
    if (materialFilter !== 'all' && m.category !== materialFilter) return false;
    if (materialSubjectFilter !== 'all' && m.subject !== materialSubjectFilter) return false;
    const q = materialSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      m.title.toLowerCase().includes(q) ||
      (m.titleBn || '').toLowerCase().includes(q) ||
      m.chapter.toLowerCase().includes(q) ||
      m.subject.toLowerCase().includes(q)
    );
  });

  const filteredLiveClasses = enrolledLiveClasses.filter(lc => {
    const eff = lc.effectiveStatus || lc.lifecycleStatus || lc.status;
    if (liveFilter === 'all') return true;
    if (liveFilter === 'upcoming') return eff === 'upcoming' || eff === 'published' || eff === 'scheduled' || eff === 'rescheduled' || lc.status === 'upcoming';
    return eff === liveFilter || lc.status === liveFilter;
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
      {/* Sidebar Navigation */}
      <aside className="lg:col-span-3 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 shadow-xs space-y-4">
        <div className="p-3.5 bg-neutral-900 dark:bg-black text-white rounded-xl flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#FF9933] text-black font-extrabold text-lg flex items-center justify-center shrink-0 overflow-hidden">
            {user?.avatar ? (
              <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
            ) : (
              user?.name.charAt(0) || 'S'
            )}
          </div>
          <div className="overflow-hidden min-w-0">
            <h4 className="font-bold text-xs sm:text-sm truncate">{user?.name}</h4>
            <p className="text-[11px] text-neutral-400 truncate">
              {user?.currentBatchName || `ID: ${user?.id?.slice(-6).toUpperCase()}`}
            </p>
          </div>
        </div>

        {/* Quick Dashboard Tools */}
        <div className="grid grid-cols-2 gap-2">
          {onOpenSearch && (
            <button
              type="button"
              onClick={onOpenSearch}
              className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:border-[#FF9933] border border-neutral-200 dark:border-neutral-700 text-xs font-bold text-neutral-800 dark:text-neutral-200"
            >
              <Search className="w-3.5 h-3.5 text-[#FF9933]" />
              <span>{t('খুঁজুন', 'Search')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={logout}
            className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-xs font-bold text-red-700 dark:text-red-300 hover:opacity-90"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t('লগ আউট', 'Logout')}</span>
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Student Dashboard Navigation" className="space-y-1">
          {navItems.map(item => {
            const Icon = item.icon;
            const isActive = currentSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setCurrentSection(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                  isActive
                    ? 'bg-[#FF9933] text-black font-extrabold'
                    : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-black dark:hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-black' : 'text-neutral-500 dark:text-neutral-400'}`} />
                  <span className="truncate">{t(item.labelBn, item.labelEn)}</span>
                </div>
                {item.badge ? (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold tabular-nums ${
                      isActive ? 'bg-black text-[#FF9933]' : 'bg-[#FF9933]/20 text-[#FF9933]'
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : (
                  isActive && <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 bg-orange-50/70 dark:bg-orange-950/30 border border-orange-200/60 dark:border-orange-900/60 rounded-xl text-xs space-y-1">
          <p className="font-bold text-neutral-900 dark:text-white flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#FF9933]" />
            <span>{t('শিক্ষার্থী হেল্পলাইন:', 'Student Support:')}</span>
          </p>
          <a
            href={`tel:${settings?.contactPhone || '8972263462'}`}
            className="block font-bold text-[#111111] dark:text-[#FF9933] hover:underline"
          >
            {settings?.contactPhone || '8972263462'}
          </a>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="lg:col-span-9 space-y-6">
        {/* 1. OVERVIEW SECTION */}
        {currentSection === 'overview' && (
          <div className="space-y-6">
            {/* Pinned Active Important / Emergency Banners */}
            {effectiveNotifications
              .filter(
                n =>
                  (!n.status || n.status === 'published') &&
                  (n.isEmergency || n.isBannerPinned || n.priority === 'high')
              )
              .slice(0, 2)
              .map(banner => (
                <div
                  key={banner.id}
                  className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                    banner.isEmergency
                      ? 'bg-red-950 text-white border-red-500/60'
                      : 'bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-100 border-[#FF9933]/50'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={`px-2 py-0.5 rounded font-black uppercase text-[10px] shrink-0 mt-0.5 ${
                        banner.isEmergency ? 'bg-red-600 text-white' : 'bg-[#FF9933] text-black'
                      }`}
                    >
                      {banner.isEmergency ? t('জরুরি', 'Emergency') : t('গুরুত্বপূর্ণ', 'Important')}
                    </span>
                    <div className="min-w-0">
                      <p className="font-black text-sm truncate">
                        {t(banner.titleBn || banner.title, banner.title)}
                      </p>
                      <p className="opacity-90 line-clamp-2 mt-0.5">
                        {t(banner.messageBn || banner.message, banner.message)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenNotificationDeepLink(banner)}
                      className="px-3 py-1.5 rounded-xl bg-[#FF9933] text-black font-bold"
                    >
                      {t('বিস্তারিত দেখুন', 'Open')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDismissNotification(banner.id)}
                      className="px-2.5 py-1.5 rounded-xl bg-black/10 dark:bg-white/10 font-bold"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}

            {/* Welcome + Continue Learning Split Hero */}
            <div className="bg-neutral-950 text-white rounded-3xl p-6 sm:p-8 border border-neutral-800 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-7 space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#FF9933]">
                  {t('স্টুডেন্ট ড্যাশবোর্ড · ওয়েব ও মোবাইল সিঙ্ক', 'Student Learning Portal · Web + App Synced')}
                </p>
                <h2 className="text-2xl sm:text-3xl font-black">
                  {t(`স্বাগতম, ${user?.name}!`, `Welcome back, ${user?.name}!`)}
                </h2>
                <p className="text-neutral-300 text-xs sm:text-sm leading-relaxed">
                  {enrolledCourses.length > 0
                    ? t(
                        `তোমার ${enrolledCourses.length}টি কোর্স ও ${enrolledBatches.length}টি ব্যাচ সক্রিয় আছে। যেখান থেকে শেষ করেছিলে সেখান থেকেই পড়া শুরু করো।`,
                        `You have ${enrolledCourses.length} active course(s) and ${enrolledBatches.length} batch(es). Resume right where you left off.`
                      )
                    : t(
                        'শুরু করতে নিচের ক্যাটালগ থেকে একটি কোর্সে এনরোল করো বা ফিজিক্স টুলস ব্যবহার করো।',
                        'Enroll in a physics program from the catalog to unlock full classes, tests, and study notes.'
                      )}
                </p>
                <div className="pt-1 flex flex-wrap gap-2.5">
                  {continueCourse ? (
                    <button
                      type="button"
                      onClick={() =>
                        setActiveCourseView({
                          courseId: continueCourse.id,
                          lessonId: continueCourseLesson?.id
                        })
                      }
                      className="px-4 py-2.5 bg-[#FF9933] text-black font-black text-xs rounded-xl hover:bg-[#ffaa55] flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{t('পড়া চালিয়ে যাও', 'Continue Learning')}</span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setCurrentSection('qbank')}
                    className="px-4 py-2.5 bg-neutral-800 text-white font-bold text-xs rounded-xl hover:bg-neutral-700 border border-neutral-700 flex items-center gap-1.5"
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-[#FF9933]" />
                    <span>{t('প্র্যাকটিস শুরু করো', 'Practice Questions')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentSection('tools')}
                    className="px-4 py-2.5 bg-neutral-900 text-neutral-200 font-bold text-xs rounded-xl hover:bg-neutral-800 border border-neutral-700 flex items-center gap-1.5"
                  >
                    <Zap className="w-3.5 h-3.5 text-[#FF9933]" />
                    <span>{t('ফর্মুলা টুলস', 'Physics Toolkit')}</span>
                  </button>
                </div>
              </div>

              {/* Continue Learning Highlight Box */}
              <div className="lg:col-span-5 bg-neutral-900/90 border border-neutral-800 rounded-2xl p-4 space-y-2.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#FF9933]">
                  {t('সর্বশেষ অধ্যায়', 'Resume Lesson')}
                </span>
                {continueCourse && continueCourseLesson ? (
                  <>
                    <h3 className="text-sm font-bold text-white line-clamp-1">
                      {t(continueCourseLesson.titleBn || continueCourseLesson.title, continueCourseLesson.title)}
                    </h3>
                    <p className="text-xs text-neutral-400 line-clamp-1">
                      {t(continueCourse.titleBn || continueCourse.title, continueCourse.title)} · {continueCourseLesson.duration}
                    </p>
                    <div className="w-full h-1.5 bg-neutral-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#FF9933] rounded-full"
                        style={{ width: `${getCourseProgressStats(continueCourse).percent}%` }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveCourseView({ courseId: continueCourse.id, lessonId: continueCourseLesson.id })
                      }
                      className="w-full py-2 rounded-xl bg-white text-black font-bold text-xs hover:bg-neutral-200 flex items-center justify-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{t('ক্লাস খুলুন', 'Open Lesson')}</span>
                    </button>
                  </>
                ) : continueRec ? (
                  <>
                    <h3 className="text-sm font-bold text-white line-clamp-1">
                      {t(continueRec.titleBn || continueRec.title, continueRec.title)}
                    </h3>
                    <p className="text-xs text-neutral-400 font-mono tabular-nums">
                      {continueRec.durationMinutes}m · {continueRec.subject}
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveVideo(continueRec)}
                      className="w-full py-2 rounded-xl bg-white text-black font-bold text-xs hover:bg-neutral-200 flex items-center justify-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{t('ভিডিও চালু করুন', 'Resume Video')}</span>
                    </button>
                  </>
                ) : (
                  <p className="text-xs text-neutral-400">
                    {t('এখনো কোনো লেকচার শুরু করা হয়নি।', 'Start a lesson to track your resume checkpoint.')}
                  </p>
                )}
              </div>
            </div>

            {/* Real Computed Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <button
                type="button"
                onClick={() => setCurrentSection('attendance')}
                className="text-left bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 hover:border-[#FF9933] transition-colors"
              >
                <p className="text-xs text-neutral-500 dark:text-neutral-400 font-semibold">{t('উপস্থিতি', 'Attendance')}</p>
                <p className="text-2xl font-black text-neutral-900 dark:text-white mt-1 tabular-nums">
                  {attendancePercent !== null ? `${attendancePercent}%` : '—'}
                </p>
                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">
                  {attendanceSummary && attendanceSummary.totalSessions > 0
                    ? `${attendanceSummary.presentCount}/${attendanceSummary.totalSessions} ${t('সেশন', 'sessions')}`
                    : t('কোনো রেকর্ড নেই', 'No sessions yet')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCurrentSection('learning')}
                className="text-left bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 hover:border-[#FF9933] transition-colors"
              >
                <p className="text-xs text-neutral-500 dark:text-neutral-400 font-semibold">{t('কোর্স অগ্রগতি', 'Overall Progress')}</p>
                <p className="text-2xl font-black text-[#FF9933] mt-1 tabular-nums">{syllabusDonePercent}%</p>
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                  {completedLessonsCount}/{totalCurriculumItems} {t('সম্পন্ন', 'done')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCurrentSection('results')}
                className="text-left bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 hover:border-[#FF9933] transition-colors"
              >
                <p className="text-xs text-neutral-500 dark:text-neutral-400 font-semibold">{t('গড় পরীক্ষার স্কোর', 'Avg Test Score')}</p>
                <p className="text-2xl font-black text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
                  {avgExamPercentage !== null ? `${avgExamPercentage}%` : '—'}
                </p>
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                  {examAttempts.length} {t('টি পরীক্ষা সম্পন্ন', 'attempts')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCurrentSection('notifications')}
                className="text-left bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 hover:border-[#FF9933] transition-colors"
              >
                <p className="text-xs text-neutral-500 dark:text-neutral-400 font-semibold">{t('নোটিফিকেশন', 'Notifications')}</p>
                <p className="text-2xl font-black text-neutral-900 dark:text-white mt-1 tabular-nums">
                  {unreadNotifCount}
                </p>
                <span className="text-[11px] text-[#FF9933] font-bold">
                  {t('অপঠিত বার্তা', 'Unread updates')}
                </span>
              </button>
            </div>

            {/* My Enrolled Courses Quick Grid */}
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-black text-neutral-900 dark:text-white flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-[#FF9933]" />
                    <span>{t('আমার কোর্সসমূহ', 'My Enrolled Courses')}</span>
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    {t('সিলেবাস, ভিডিও লেকচার ও অধ্যায়ভিত্তিক নোট খুলুন', 'Access structured modules, recorded classes, and mock tests')}
                  </p>
                </div>
                {enrolledPrograms.length > 1 && (
                  <select
                    value={selectedDashboardProgram}
                    onChange={e => setSelectedDashboardProgram(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-bold text-neutral-800 dark:text-neutral-200"
                  >
                    <option value="all">{t('সকল প্রোগ্রাম', 'All Programs')}</option>
                    {enrolledPrograms.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                )}
              </div>

              {enrolledCourses.length === 0 ? (
                <div className="p-6 rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700 text-center space-y-2">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    {t('তুমি এখনো কোনো কোর্সে এনরোল করোনি।', 'You are not enrolled in any course yet.')}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {enrolledCourses.map(c => {
                    const stats = getCourseProgressStats(c);
                    return (
                      <div
                        key={c.id}
                        className="p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-800/40 flex flex-col justify-between gap-3 hover:border-[#FF9933] transition-colors"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] font-bold">
                            <span className="text-[#FF9933] uppercase">{c.subject || 'Physics'}</span>
                            <span className="font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                              {stats.completed}/{stats.total} ({stats.percent}%)
                            </span>
                          </div>
                          <h4 className="font-bold text-sm text-neutral-900 dark:text-white line-clamp-1">
                            {t(c.titleBn || c.title, c.title)}
                          </h4>
                          <div className="w-full h-1.5 bg-neutral-200 dark:bg-neutral-700 rounded-full overflow-hidden">
                            <div className="h-full bg-[#FF9933] rounded-full" style={{ width: `${stats.percent}%` }} />
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setActiveCourseView({
                              courseId: c.id,
                              lessonId: progress?.lastCourseId === c.id && progress?.lastLessonId ? progress.lastLessonId : stats.nextLesson?.id
                            })
                          }
                          className="w-full py-2 px-3 rounded-xl bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black font-bold text-xs flex items-center justify-center gap-1.5 hover:opacity-90"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>{stats.completed > 0 ? t('পড়া চালিয়ে যাও', 'Continue Course') : t('কোর্স খুলুন', 'Start Course')}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Next Live Class + Upcoming Exam + Announcements */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Next Live Class */}
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-neutral-900 dark:text-white flex items-center gap-1.5">
                      <Video className="w-4 h-4 text-[#FF9933]" />
                      <span>{t('পরবর্তী লাইভ ক্লাস', 'Upcoming Live Class')}</span>
                    </span>
                    {nextLive && (
                      <span className="font-mono text-[11px] font-bold uppercase text-[#FF9933]">
                        {nextLive.effectiveStatus || nextLive.lifecycleStatus || nextLive.status}
                      </span>
                    )}
                  </div>
                  {nextLive ? (
                    <>
                      <h4 className="text-sm font-bold text-neutral-900 dark:text-white">
                        {t(nextLive.titleBn || nextLive.title, nextLive.title)}
                      </h4>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
                        {nextLive.teacherName} · {formatDateTimeInTz(nextLive.scheduledStartTime || nextLive.scheduledAt, studentTz)} · {nextLive.durationMinutes}m
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      {t('বর্তমানে কোনো নির্ধারিত লাইভ ক্লাস নেই।', 'No upcoming live classes scheduled right now.')}
                    </p>
                  )}
                </div>
                {nextLive ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedLiveDetail(nextLive)}
                      className="flex-1 py-2.5 bg-[#FF9933] text-black font-bold text-xs rounded-xl hover:bg-[#ffaa55] text-center flex items-center justify-center gap-1.5"
                    >
                      <Radio className="w-3.5 h-3.5" />
                      <span>
                        {nextLive.canJoinNow
                          ? t('লাইভ ক্লাসে যোগ দিন', 'Join Verified Room')
                          : t('সেশন বিস্তারিত দেখুন', 'Open Class Room')}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCurrentSection('live')}
                      className="px-3 py-2.5 bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 font-bold text-xs rounded-xl"
                    >
                      {t('সব সূচী', 'All')}
                    </button>
                  </div>
                ) : null}
              </div>

              {/* Recent Results & Upcoming Exam Summary */}
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-neutral-900 dark:text-white flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-[#FF9933]" />
                      <span>{t('সাম্প্রতিক পরীক্ষা ও ফলাফল', 'Exams & Recent Results')}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setCurrentSection('results')}
                      className="text-[#FF9933] font-bold hover:underline"
                    >
                      {t('সব দেখুন', 'All Results')}
                    </button>
                  </div>
                  {examAttempts.length > 0 ? (
                    <div className="space-y-2">
                      {examAttempts.slice(0, 2).map(att => {
                        const isPublished = !att.resultStatus || att.resultStatus === 'published';
                        return (
                          <div
                            key={att.id}
                            className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 flex items-center justify-between text-xs gap-2"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-neutral-900 dark:text-white truncate">{att.examTitle}</p>
                              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                                {new Date(att.submittedAt).toLocaleDateString()}
                              </p>
                            </div>
                            {isPublished ? (
                              <span className="font-mono font-black text-[#FF9933] tabular-nums shrink-0">
                                {att.percentage}%
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-300 shrink-0">
                                {t('মূল্যায়নাধীন', 'Pending Review')}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : enrolledExams.length > 0 ? (
                    <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 text-xs">
                      <p className="font-bold text-neutral-900 dark:text-white">
                        {t(enrolledExams[0].titleBn || enrolledExams[0].title, enrolledExams[0].title)}
                      </p>
                      <p className="text-neutral-500 dark:text-neutral-400 mt-0.5 tabular-nums">
                        {enrolledExams[0].durationMinutes}m · {enrolledExams[0].totalMarks} marks
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      {t('এখনো কোনো পরীক্ষার ফলাফল নেই।', 'Complete an online test to see performance insights.')}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setCurrentSection('exams')}
                  className="w-full py-2.5 bg-neutral-900 dark:bg-neutral-800 text-white font-bold text-xs rounded-xl hover:opacity-90"
                >
                  {t('সকল পরীক্ষা দেখুন', 'Open Online Exams')}
                </button>
              </div>
            </div>

            {/* Official Community Channels */}
            {(() => {
              const studentSocialChannels = (
                settings?.socialChannels && settings.socialChannels.length > 0
                  ? settings.socialChannels
                  : OFFICIAL_SOCIAL_CHANNELS
              )
                .filter(ch => ch.enabled !== false && ch.placements?.studentDashboard !== false)
                .sort((a, b) => (a.order || 99) - (b.order || 99));

              if (studentSocialChannels.length === 0) return null;

              return (
                <div className="bg-neutral-900 text-white p-5 rounded-3xl border border-neutral-800 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <Sparkles className="w-5 h-5 text-[#FF9933] shrink-0" />
                      <div>
                        <h4 className="text-sm font-bold text-white">
                          {t('অফিসিয়াল কমিউনিটি ও ডাউট গ্রুপ', 'Official Student Community & Doubt Channels')}
                        </h4>
                        <p className="text-xs text-neutral-400">
                          {t('হোয়াটসঅ্যাপ ও টেলিগ্রাম চ্যানেলে সরাসরি যুক্ত থাকো', 'Verified WhatsApp, Telegram & YouTube channels')}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                    {studentSocialChannels.map(ch => {
                      const cleanUrl = safeExternalUrl(ch.url);
                      if (!cleanUrl) return null;
                      return (
                        <a
                          key={ch.id}
                          href={cleanUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2.5 rounded-2xl bg-neutral-800/80 hover:bg-neutral-700 border border-neutral-700 flex flex-col items-center text-center transition-colors"
                        >
                          <SocialPlatformIcon platformId={ch.id} size={22} />
                          <span className="text-[11px] font-bold text-white mt-1.5 truncate w-full">{ch.platform}</span>
                        </a>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* 2. DEDICATED MY LEARNING VIEW */}
        {currentSection === 'learning' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-xl font-black text-neutral-900 dark:text-white">
                {t('আমার লার্নিং, বুকমার্ক ও ইতিহাস', 'My Learning Hub')}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                {t('ওয়েব ও মোবাইল অ্যাপ থেকে সম্পূর্ণ সিঙ্ক করা প্রগতি', 'Cross-device synced course completion, bookmarks & learning history')}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800">
                <p className="text-xs text-neutral-500 dark:text-neutral-400">{t('এনরোলড কোর্স', 'Enrolled Courses')}</p>
                <p className="text-2xl font-black text-neutral-900 dark:text-white tabular-nums mt-1">{enrolledCourses.length}</p>
              </div>
              <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800">
                <p className="text-xs text-neutral-500 dark:text-neutral-400">{t('সম্পন্ন লেকচার', 'Lessons Completed')}</p>
                <p className="text-2xl font-black text-[#FF9933] tabular-nums mt-1">{completedLessonsCount}</p>
              </div>
              <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800">
                <p className="text-xs text-neutral-500 dark:text-neutral-400">{t('সংরক্ষিত বুকমার্ক', 'Saved Bookmarks')}</p>
                <p className="text-2xl font-black text-neutral-900 dark:text-white tabular-nums mt-1">
                  {progress?.bookmarks?.length || 0}
                </p>
              </div>
              <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800">
                <p className="text-xs text-neutral-500 dark:text-neutral-400">{t('সক্রিয় ব্যাচ', 'Active Batches')}</p>
                <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">
                  {enrolledBatches.length}
                </p>
              </div>
            </div>

            {/* Course Cards with Progress */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {enrolledCourses.map(course => {
                const stats = getCourseProgressStats(course);
                return (
                  <div
                    key={course.id}
                    className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#FF9933] uppercase">{course.subject || 'Physics'}</span>
                      <span className="font-mono font-bold text-neutral-600 dark:text-neutral-300 tabular-nums">
                        {stats.percent}%
                      </span>
                    </div>
                    <h4 className="text-base font-extrabold text-neutral-900 dark:text-white">
                      {t(course.titleBn || course.title, course.title)}
                    </h4>
                    <div className="w-full h-2 bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden">
                      <div className="h-full bg-[#FF9933] rounded-full" style={{ width: `${stats.percent}%` }} />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveCourseView({
                          courseId: course.id,
                          lessonId: progress?.lastCourseId === course.id && progress?.lastLessonId ? progress.lastLessonId : stats.nextLesson?.id
                        })
                      }
                      className="w-full py-2.5 rounded-xl bg-[#FF9933] text-black font-black text-xs hover:bg-[#ffaa55]"
                    >
                      {stats.completed > 0 ? t('পড়া চালিয়ে যাও', 'Continue Learning') : t('কোর্স শুরু করো', 'Open Course')}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Centralized Enrollment Lifecycle Records */}
            {studentEnrollments.length > 0 && (
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-neutral-700 dark:text-neutral-300 flex items-center justify-between">
                  <span>{t('আমার এনরোলমেন্ট স্ট্যাটাস ও মেয়াদ', 'My Enrollment Records & Validity')}</span>
                  <span className="font-mono text-neutral-500">{studentEnrollments.length} records</span>
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {studentEnrollments.map(enr => {
                    const matchedCourse = courses.find(c => c.id === enr.courseId);
                    const badgeColor =
                      enr.status === 'active' || enr.status === 'completed'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : enr.status === 'pending'
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                        : 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300';
                    return (
                      <div key={enr.id} className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 text-xs flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-neutral-900 dark:text-white truncate">
                            {matchedCourse ? t(matchedCourse.titleBn || matchedCourse.title, matchedCourse.title) : enr.courseId}
                          </p>
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                            {enr.batchName ? `${enr.batchName} · ` : ''}{enr.source || 'paid'} · {enr.enrolledAt.split('T')[0]}
                            {enr.expiresAt ? ` → Exp ${enr.expiresAt.split('T')[0]}` : ''}
                          </p>
                        </div>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase shrink-0 ${badgeColor}`}>
                          {enr.status}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Bookmarks & Learning History */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                  <Bookmark className="w-4 h-4 text-[#FF9933]" />
                  <span>{t('বুকমার্ক করা পাঠ ও নোটস', 'Saved Bookmarks')}</span>
                </h4>
                {!progress?.bookmarks || progress.bookmarks.length === 0 ? (
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    {t('এখনো কোনো বুকমার্ক সংরক্ষণ করা হয়নি।', 'Bookmark lessons or videos while studying to revisit quickly.')}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {progress.bookmarks.map(bm => (
                      <button
                        key={bm.id}
                        type="button"
                        onClick={() => {
                          if (bm.itemType === 'lesson' && bm.courseId) {
                            setActiveCourseView({ courseId: bm.courseId, lessonId: bm.itemId });
                          } else if (bm.itemType === 'recording') {
                            const rec = recordedClasses.find(r => r.id === bm.itemId);
                            if (rec) setActiveVideo(rec);
                          } else if (bm.itemType === 'material') {
                            setCurrentSection('materials');
                          }
                        }}
                        className="w-full p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 hover:border-[#FF9933] flex items-center justify-between text-left text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-neutral-900 dark:text-white truncate">{bm.title || bm.itemId}</p>
                          <p className="text-[11px] text-[#FF9933] font-mono uppercase">{bm.itemType}</p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[#FF9933]" />
                  <span>{t('সম্প্রতি দেখা ইতিহাস', 'Learning History')}</span>
                </h4>
                {!progress?.learningHistory || progress.learningHistory.length === 0 ? (
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    {t('সম্প্রতি দেখা কোনো ইতিহাস এখনো নেই।', 'Your lesson & video history will appear here.')}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {progress.learningHistory.slice(0, 8).map((entry, idx) => (
                      <button
                        key={`${entry.itemId}-${idx}`}
                        type="button"
                        onClick={() => {
                          if (entry.itemType === 'lesson' && entry.courseId) {
                            setActiveCourseView({ courseId: entry.courseId, lessonId: entry.itemId });
                          } else if (entry.itemType === 'recording') {
                            const rec = recordedClasses.find(r => r.id === entry.itemId);
                            if (rec) setActiveVideo(rec);
                          }
                        }}
                        className="w-full p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 hover:border-[#FF9933] flex items-center justify-between text-left text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-neutral-900 dark:text-white truncate">{entry.title || entry.itemId}</p>
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-mono">
                            {entry.platform === 'mobile' ? 'Mobile App' : 'Web'} · {new Date(entry.accessedAt).toLocaleString()}
                          </p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#FF9933] shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 2B. DEDICATED MY PROGRESS & LEARNING ANALYTICS HUB */}
        {currentSection === 'progress' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="text-xl font-black text-neutral-900 dark:text-white">
                  {t('আমার প্রগতি ও লার্নিং বিশ্লেষণ', 'My Progress & Learning Analytics')}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  {t(
                    'কোর্স ও অধ্যায় সমাপ্তি, প্র্যাকটিস দক্ষতা, অ্যাসাইনমেন্ট, পরীক্ষা ও দৈনিক লার্নিং অ্যাক্টিভিটি',
                    'Real-time course & chapter completion, practice accuracy, assignments, exams & learning timeline'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={loadMyProgressReport}
                disabled={loadingProgressReport}
                className="px-3.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-bold text-neutral-800 dark:text-neutral-200 hover:border-[#FF9933] inline-flex items-center gap-1.5 self-start"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#FF9933] ${loadingProgressReport ? 'animate-spin' : ''}`} />
                <span>{t('রিফ্রেশ', 'Refresh')}</span>
              </button>
            </div>

            {/* Filters Bar */}
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-neutral-500 dark:text-neutral-400 mb-1">
                  {t('প্রোগ্রাম', 'Program')}
                </label>
                <select
                  value={progFilterProgram}
                  onChange={e => setProgFilterProgram(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-white font-semibold"
                >
                  <option value="all">{t('সকল প্রোগ্রাম', 'All Programs')}</option>
                  {programs.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-neutral-500 dark:text-neutral-400 mb-1">
                  {t('কোর্স', 'Course')}
                </label>
                <select
                  value={progFilterCourse}
                  onChange={e => setProgFilterCourse(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-white font-semibold"
                >
                  <option value="all">{t('সকল এনরোলড কোর্স', 'All Enrolled Courses')}</option>
                  {enrolledCourses.map(c => (
                    <option key={c.id} value={c.id}>{t(c.titleBn || c.title, c.title)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-neutral-500 dark:text-neutral-400 mb-1">
                  {t('বিষয়', 'Subject')}
                </label>
                <select
                  value={progFilterSubject}
                  onChange={e => setProgFilterSubject(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-white font-semibold"
                >
                  <option value="all">{t('সকল বিষয়', 'All Subjects')}</option>
                  {Array.from(new Set(enrolledCourses.map(c => c.subject).filter(Boolean))).map(sub => (
                    <option key={sub} value={sub}>{sub}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-neutral-500 dark:text-neutral-400 mb-1">
                  {t('সময়কাল', 'Date Range')}
                </label>
                <select
                  value={progFilterRange}
                  onChange={e => setProgFilterRange(e.target.value as typeof progFilterRange)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-white font-semibold"
                >
                  <option value="today">{t('আজ', 'Today')}</option>
                  <option value="7d">{t('গত ৭ দিন', 'Last 7 Days')}</option>
                  <option value="30d">{t('গত ৩০ দিন', 'Last 30 Days')}</option>
                  <option value="this_month">{t('এই মাস', 'This Month')}</option>
                  <option value="all">{t('সর্বমোট', 'All Time')}</option>
                </select>
              </div>
            </div>

            {loadingProgressReport && !myProgressReport ? (
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-10 text-center text-xs text-neutral-500">
                {t('বাস্তবসম্মত প্রগতি রিপোর্ট লোড হচ্ছে...', 'Computing your real learning progress report...')}
              </div>
            ) : myProgressReport ? (
              <>
                {/* Continue Learning Card */}
                {myProgressReport.continueLearning && (
                  <div className="bg-neutral-950 text-white rounded-2xl border border-neutral-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#FF9933]">
                        {t('শেখা চালিয়ে যাও · সিঙ্কড চেকপয়েন্ট', 'Continue Learning · Synced Checkpoint')}
                      </span>
                      <h4 className="text-base font-black text-white truncate">
                        {myProgressReport.continueLearning.title}
                      </h4>
                      <p className="text-xs text-neutral-400 tabular-nums">
                        {myProgressReport.continueLearning.courseTitle}
                        {myProgressReport.continueLearning.chapterTitle ? ` · ${myProgressReport.continueLearning.chapterTitle}` : ''}
                        {' · '}
                        {myProgressReport.continueLearning.completionPercentage}%
                        {myProgressReport.continueLearning.platform ? ` (${myProgressReport.continueLearning.platform})` : ''}
                      </p>
                    </div>
                    {myProgressReport.continueLearning.courseId && (
                      <button
                        type="button"
                        onClick={() =>
                          setActiveCourseView({
                            courseId: myProgressReport.continueLearning!.courseId!,
                            lessonId: myProgressReport.continueLearning!.itemId
                          })
                        }
                        className="px-4 py-2.5 rounded-xl bg-[#FF9933] text-black font-black text-xs hover:bg-[#ffaa55] inline-flex items-center gap-1.5 shrink-0"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>{t('পুনরায় শুরু করুন', 'Resume Lesson')}</span>
                      </button>
                    )}
                  </div>
                )}

                {/* 5 Summary KPI Tiles */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800">
                    <p className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                      {t('কোর্স অগ্রগতি', 'Course Completion')}
                    </p>
                    <p className="text-2xl font-black text-[#FF9933] tabular-nums mt-1">
                      {myProgressReport.summary.overallCourseCompletionPct !== null
                        ? `${myProgressReport.summary.overallCourseCompletionPct}%`
                        : '—'}
                    </p>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums mt-0.5">
                      {myProgressReport.summary.completedLessonsCount}/{myProgressReport.summary.totalLessonsCount} {t('পাঠ', 'lessons')}
                    </p>
                  </div>

                  <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800">
                    <p className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                      {t('দেখার সময়', 'Watch Time')}
                    </p>
                    <p className="text-2xl font-black text-neutral-900 dark:text-white tabular-nums mt-1">
                      {myProgressReport.summary.totalWatchMinutes}m
                    </p>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums mt-0.5">
                      {myProgressReport.summary.recordingsWatchedCount} {t('রেকর্ডিং', 'recordings')}
                    </p>
                  </div>

                  <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800">
                    <p className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                      {t('প্র্যাকটিস দক্ষতা', 'Practice Accuracy')}
                    </p>
                    <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">
                      {myProgressReport.summary.practiceAccuracyPct !== null
                        ? `${myProgressReport.summary.practiceAccuracyPct}%`
                        : '—'}
                    </p>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums mt-0.5">
                      {myProgressReport.summary.practiceAttemptedCount > 0
                        ? `${myProgressReport.summary.practiceAttemptedCount} ${t('প্রশ্ন', 'attempted')}`
                        : t('এখনো প্র্যাকটিস নেই', 'No practice data yet')}
                    </p>
                  </div>

                  <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800">
                    <p className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                      {t('অ্যাসাইনমেন্ট গড়', 'Assignment Avg')}
                    </p>
                    <p className="text-2xl font-black text-neutral-900 dark:text-white tabular-nums mt-1">
                      {myProgressReport.summary.assignmentAvgPct !== null
                        ? `${myProgressReport.summary.assignmentAvgPct}%`
                        : '—'}
                    </p>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums mt-0.5">
                      {myProgressReport.summary.assignmentsSubmittedCount}/{myProgressReport.summary.assignmentsTotalCount} {t('জমা', 'submitted')}
                    </p>
                  </div>

                  <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800">
                    <p className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                      {t('প্রকাশিত পরীক্ষার গড়', 'Published Exam Avg')}
                    </p>
                    <p className="text-2xl font-black text-neutral-900 dark:text-white tabular-nums mt-1">
                      {myProgressReport.summary.examAvgPct !== null
                        ? `${myProgressReport.summary.examAvgPct}%`
                        : '—'}
                    </p>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums mt-0.5">
                      {myProgressReport.summary.publishedExamsCount} {t('প্রকাশিত', 'published')} · {myProgressReport.summary.activeDaysInRange}d {t('সক্রিয়', 'active')}
                    </p>
                  </div>
                </div>

                {/* Course & Chapter Completion Breakdown */}
                <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-4">
                  <h4 className="text-sm font-black text-neutral-900 dark:text-white">
                    {t('কোর্স ও অধ্যায়ভিত্তিক প্রগতি', 'Course & Chapter Completion Breakdown')}
                  </h4>
                  {myProgressReport.courses.length === 0 ? (
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      {t('নির্বাচিত ফিল্টারে কোনো এনরোলড কোর্স পাওয়া যায়নি।', 'No enrolled courses match the selected filters.')}
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {myProgressReport.courses.map(cb => (
                        <div
                          key={cb.courseId}
                          className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/40 border border-neutral-200 dark:border-neutral-800 space-y-3"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                              <h5 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                                {t(cb.courseTitleBn || cb.courseTitle, cb.courseTitle)}
                              </h5>
                              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                                {cb.completedLessons}/{cb.totalLessons} {t('সম্পন্ন', 'completed')} · {cb.inProgressLessons} {t('চলমান', 'in progress')} · {cb.completionRule.replace(/_/g, ' ')}
                              </p>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="font-mono font-black text-sm text-[#FF9933] tabular-nums">
                                {cb.completionPercentage}%
                              </span>
                              <button
                                type="button"
                                onClick={() => setActiveCourseView({ courseId: cb.courseId })}
                                className="px-3 py-1.5 rounded-lg bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black text-[11px] font-bold"
                              >
                                {t('কোর্স খুলুন', 'Open Course')}
                              </button>
                            </div>
                          </div>
                          <div className="w-full h-1.5 bg-neutral-200 dark:bg-neutral-700 rounded-full overflow-hidden">
                            <div className="h-full bg-[#FF9933] rounded-full" style={{ width: `${cb.completionPercentage}%` }} />
                          </div>
                          {cb.chapters.length > 0 && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                              {cb.chapters.map(ch => (
                                <div
                                  key={ch.chapterId}
                                  className="px-3 py-2 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200/70 dark:border-neutral-700/70 text-xs flex items-center justify-between gap-2"
                                >
                                  <span className="truncate font-medium text-neutral-800 dark:text-neutral-200">
                                    {t(ch.titleBn || ch.title, ch.title)}
                                  </span>
                                  <span className="font-mono text-[11px] font-bold text-neutral-600 dark:text-neutral-300 tabular-nums shrink-0">
                                    {ch.completedLessons}/{ch.totalLessons} ({ch.completionPercentage}%)
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Practice Performance & Assignment Performance */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Practice Breakdown */}
                  <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-black text-neutral-900 dark:text-white">
                        {t('প্র্যাকটিস প্রশ্নব্যাঙ্ক বিশ্লেষণ', 'Practice Performance')}
                      </h4>
                      <button
                        type="button"
                        onClick={() => setCurrentSection('qbank')}
                        className="text-xs font-bold text-[#FF9933] hover:underline"
                      >
                        {t('প্র্যাকটিস করুন →', 'Open Practice →')}
                      </button>
                    </div>
                    {myProgressReport.practiceStats.attemptedCount === 0 ? (
                      <div className="p-5 rounded-xl bg-neutral-50 dark:bg-neutral-800/40 text-center space-y-2 text-xs text-neutral-500 dark:text-neutral-400">
                        <p>{t('নির্বাচিত সময়ে এখনো কোনো প্র্যাকটিস প্রশ্ন সমাধান করা হয়নি।', 'No practice data yet for this time period.')}</p>
                        <button
                          type="button"
                          onClick={() => setCurrentSection('qbank')}
                          className="px-3.5 py-1.5 rounded-lg bg-[#FF9933] text-black font-bold text-xs"
                        >
                          {t('প্র্যাকটিস শুরু করুন', 'Start Practice Set')}
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3 text-xs">
                        <div className="grid grid-cols-3 gap-2">
                          {myProgressReport.practiceStats.difficultyAccuracy.map(d => (
                            <div
                              key={d.difficulty}
                              className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-700"
                            >
                              <p className="uppercase text-[10px] font-bold text-neutral-500">{d.difficulty}</p>
                              <p className="text-base font-black text-neutral-900 dark:text-white tabular-nums mt-0.5">
                                {d.accuracyPct !== null ? `${d.accuracyPct}%` : '—'}
                              </p>
                              <p className="text-[10px] text-neutral-500 tabular-nums">{d.attempted} Qs</p>
                            </div>
                          ))}
                        </div>
                        {myProgressReport.practiceStats.topicAccuracy.length > 0 && (
                          <div className="space-y-2 pt-1">
                            {myProgressReport.practiceStats.topicAccuracy.slice(0, 5).map(tp => (
                              <div key={tp.topic} className="space-y-1">
                                <div className="flex justify-between font-semibold">
                                  <span className="truncate text-neutral-800 dark:text-neutral-200">{tp.topic}</span>
                                  <span className="font-mono text-[#FF9933] tabular-nums">
                                    {tp.accuracyPct}% ({tp.attempted})
                                  </span>
                                </div>
                                <div className="w-full h-1.5 bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden">
                                  <div className="h-full bg-[#FF9933] rounded-full" style={{ width: `${tp.accuracyPct}%` }} />
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Assignment Performance */}
                  <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-black text-neutral-900 dark:text-white">
                        {t('অ্যাসাইনমেন্ট অগ্রগতি ও ফলাফল', 'Assignment Performance')}
                      </h4>
                      <button
                        type="button"
                        onClick={() => setCurrentSection('assignments')}
                        className="text-xs font-bold text-[#FF9933] hover:underline"
                      >
                        {t('সব দেখুন →', 'View All →')}
                      </button>
                    </div>
                    {myProgressReport.assignmentStats.items.length === 0 ? (
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        {t('কোনো অ্যাসাইনমেন্ট এখনো নির্ধারিত নেই।', 'No assignments assigned yet.')}
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                        {myProgressReport.assignmentStats.items.map(asg => (
                          <div
                            key={asg.assignmentId}
                            className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-700 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-neutral-900 dark:text-white truncate">{asg.title}</p>
                              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-mono">
                                Due: {asg.deadline}
                                {asg.isLate ? ' · Late' : ''}
                                {asg.gradeRevisionsCount ? ` · ${asg.gradeRevisionsCount} revision(s)` : ''}
                              </p>
                              {asg.feedback && (
                                <p className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-0.5 line-clamp-1">
                                  {asg.feedback}
                                </p>
                              )}
                            </div>
                            <div className="text-right shrink-0 font-mono tabular-nums">
                              {asg.percentage !== undefined ? (
                                <>
                                  <span className="font-black text-emerald-600 dark:text-emerald-400">
                                    {asg.marksAwarded}/{asg.totalMarks}
                                  </span>
                                  <p className="text-[10px] text-neutral-500">{asg.percentage}%</p>
                                </>
                              ) : (
                                <span className="text-[11px] font-bold uppercase text-amber-600 dark:text-amber-400">
                                  {asg.submissionStatus === 'evaluating'
                                    ? t('মূল্যায়নাধীন', 'Evaluating')
                                    : asg.submissionStatus === 'submitted'
                                    ? t('জমা হয়েছে', 'Submitted')
                                    : t('অসম্পূর্ণ', 'Pending')}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Unified Bookmarks + Recent Learning Activity Timeline */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Unified Bookmarks */}
                  <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
                    <h4 className="text-sm font-black text-neutral-900 dark:text-white flex items-center gap-1.5">
                      <Bookmark className="w-4 h-4 text-[#FF9933]" />
                      <span>{t('সংরক্ষিত বুকমার্ক (পাঠ, ভিডিও ও প্রশ্ন)', 'Unified Bookmarks')}</span>
                    </h4>
                    {myProgressReport.bookmarks.contentBookmarks.length === 0 &&
                    myProgressReport.bookmarks.bookmarkedQuestions.length === 0 ? (
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        {t('এখনো কোনো পাঠ, ভিডিও বা প্রশ্ন বুকমার্ক করা হয়নি।', 'No bookmarked lessons, videos, or practice questions yet.')}
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-72 overflow-y-auto pr-1 text-xs">
                        {myProgressReport.bookmarks.contentBookmarks.map(bm => (
                          <button
                            key={bm.id}
                            type="button"
                            onClick={() => {
                              if (bm.itemType === 'lesson' && bm.courseId) {
                                setActiveCourseView({ courseId: bm.courseId, lessonId: bm.itemId });
                              } else if (bm.itemType === 'recording') {
                                const rec = recordedClasses.find(r => r.id === bm.itemId);
                                if (rec) setActiveVideo(rec);
                              } else {
                                setCurrentSection('materials');
                              }
                            }}
                            className="w-full p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-700 hover:border-[#FF9933] flex items-center justify-between text-left"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-neutral-900 dark:text-white truncate">{bm.title || bm.itemId}</p>
                              <p className="text-[10px] font-mono uppercase text-[#FF9933]">{bm.itemType}</p>
                            </div>
                            <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                          </button>
                        ))}
                        {myProgressReport.bookmarks.bookmarkedQuestions.map(q => (
                          <button
                            key={q.id}
                            type="button"
                            onClick={() => setCurrentSection('qbank')}
                            className="w-full p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-700 hover:border-[#FF9933] flex items-center justify-between text-left"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-neutral-900 dark:text-white truncate">{q.questionText}</p>
                              <p className="text-[10px] font-mono text-neutral-500">
                                Question · {q.topic} · {q.difficulty}
                              </p>
                            </div>
                            <ChevronRight className="w-4 h-4 text-[#FF9933] shrink-0" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Learning Activity Stream */}
                  <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
                    <h4 className="text-sm font-black text-neutral-900 dark:text-white flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-[#FF9933]" />
                      <span>{t('সাম্প্রতিক লার্নিং অ্যাক্টিভিটি', 'Recent Learning Activity')}</span>
                    </h4>
                    {myProgressReport.recentActivity.length === 0 ? (
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        {t('এই সময়ে কোনো লার্নিং অ্যাক্টিভিটি রেকর্ড হয়নি।', 'No recent learning activity recorded in this period.')}
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-72 overflow-y-auto pr-1 text-xs">
                        {myProgressReport.recentActivity.slice(0, 20).map(ev => (
                          <div
                            key={ev.id}
                            className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-700 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-neutral-900 dark:text-white truncate">
                                {ev.title || ev.eventType.replace(/_/g, ' ')}
                              </p>
                              <p className="text-[10px] font-mono text-neutral-500">
                                {ev.eventType.replace(/_/g, ' ')} {ev.platform ? `· ${ev.platform}` : ''}
                              </p>
                            </div>
                            <span className="text-[10px] font-mono text-neutral-500 shrink-0 tabular-nums">
                              {new Date(ev.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </>
            ) : null}
          </div>
        )}

        {/* 3. MY BATCHES */}
        {currentSection === 'batches' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-xl font-black text-neutral-900 dark:text-white">
                {t('আমার বর্তমান ব্যাচ ও রুটিন', 'My Enrolled Batches & Schedule')}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                {t('ক্লাসের সময়সূচী, শিক্ষক ও ব্যাচের বিস্তারিত', 'Live batch routines, teachers, and active program linkage')}
              </p>
            </div>

            {enrolledBatches.length === 0 ? (
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-8 text-center text-neutral-500 dark:text-neutral-400 text-xs">
                {t('কোনো সক্রিয় ব্যাচ পাওয়া যায়নি।', 'No active batch assigned yet.')}
              </div>
            ) : (
              <div className="space-y-4">
                {enrolledBatches.map(batch => (
                  <div
                    key={batch.id}
                    className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-100 dark:border-neutral-800 pb-3">
                      <div>
                        <span className="text-[11px] font-bold uppercase text-[#FF9933]">
                          {programs.find(p => p.id === batch.programId || p.code === batch.programId)?.name || 'Batch'} · {batch.status}
                        </span>
                        <h4 className="text-lg font-bold text-neutral-900 dark:text-white mt-0.5">
                          {t(batch.nameBn || batch.name, batch.name)}
                        </h4>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">
                          {t('শিক্ষক:', 'Teacher:')} {batch.teacherName}
                        </p>
                      </div>
                      <div className="sm:text-right text-xs">
                        <p className="text-neutral-500 dark:text-neutral-400">{t('সময়সূচী', 'Schedule')}</p>
                        <p className="font-bold text-neutral-900 dark:text-white">
                          {t(batch.scheduleBn || batch.schedule, batch.schedule)} {batch.classTiming ? `· ${batch.classTiming}` : ''}
                        </p>
                      </div>
                    </div>
                    {batch.announcement && (
                      <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-900 dark:text-amber-200">
                        {batch.announcement}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 4. LIVE CLASSES */}
        {currentSection === 'live' && (
          <div className="space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="text-xl font-black text-neutral-900 dark:text-white">
                  {t('লাইভ ক্লাস ও সেশন সূচী', 'Live Classes & Schedule')}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  {t('ভেরিফায়েড সেশনে যোগ দিন, সিঙ্কড রিমাইন্ডার সেট করুন বা রেকর্ডিং দেখুন', 'Verified room join, synced reminders & instant replay when published')}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                  <Globe className="w-3.5 h-3.5 text-[#FF9933]" />
                  <select
                    value={studentTz}
                    onChange={e => setStudentTz(e.target.value)}
                    className="bg-transparent text-xs font-semibold text-neutral-800 dark:text-neutral-200 focus:outline-none"
                    aria-label="Timezone selector"
                  >
                    {COMMON_TIMEZONES.map(tz => (
                      <option key={tz.value} value={tz.value} className="bg-white dark:bg-neutral-900">
                        {tz.label}
                      </option>
                    ))}
                  </select>
                </div>
                {(['all', 'live', 'upcoming', 'completed', 'cancelled'] as const).map(st => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setLiveFilter(st)}
                    className={`px-3 py-1.5 rounded-xl font-bold capitalize transition-colors ${
                      liveFilter === st
                        ? 'bg-[#FF9933] text-black'
                        : 'bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300'
                    }`}
                  >
                    {st === 'all' ? t('সকল', 'All') : st}
                  </button>
                ))}
              </div>
            </div>

            {filteredLiveClasses.length === 0 ? (
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-8 text-center text-xs text-neutral-500 dark:text-neutral-400">
                {t('এই ফিল্টারে কোনো লাইভ ক্লাস নেই।', 'No live sessions match this status filter.')}
              </div>
            ) : (
              <div className="space-y-4">
                {filteredLiveClasses.map(lc => {
                  const sessionAttendance = attendanceRecords.find(ar => ar.liveClassId === lc.id);
                  const myAttEntry = sessionAttendance?.entries.find(en => en.studentId === user?.id);
                  const serverReminder = liveRemindersMap[lc.id];
                  const reminded = serverReminder ? serverReminder.enabled : Boolean(lc.myReminderEnabled);
                  const reminderLead = serverReminder?.leadMinutes || lc.myReminderLeadMinutes || 15;
                  const eff = lc.effectiveStatus || lc.lifecycleStatus || lc.status;
                  const batchName = batches.find(b => b.id === lc.batchId)?.name;

                  return (
                    <div
                      key={lc.id}
                      className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span
                            className={`font-bold uppercase ${
                              eff === 'live'
                                ? 'text-red-600 dark:text-red-400'
                                : eff === 'cancelled'
                                ? 'text-neutral-500'
                                : eff === 'completed'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-[#FF9933]'
                            }`}
                          >
                            {eff === 'live' ? '● LIVE' : eff}
                          </span>
                          <span className="text-neutral-400">·</span>
                          <span className="font-semibold text-neutral-600 dark:text-neutral-300">
                            {t(lc.chapterBn || lc.chapter, lc.chapter)}
                          </span>
                          {batchName && (
                            <>
                              <span className="text-neutral-400">·</span>
                              <span className="text-neutral-500 dark:text-neutral-400">{batchName}</span>
                            </>
                          )}
                          {myAttEntry && (
                            <>
                              <span className="text-neutral-400">·</span>
                              <span className="font-bold text-emerald-600 dark:text-emerald-400 uppercase">
                                Attendance: {myAttEntry.status}
                              </span>
                            </>
                          )}
                        </div>
                        <h4 className="text-base font-bold text-neutral-900 dark:text-white">
                          {t(lc.titleBn || lc.title, lc.title)}
                        </h4>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400 font-mono tabular-nums">
                          {lc.teacherName} · {formatDateTimeInTz(lc.scheduledStartTime || lc.scheduledAt, studentTz)} · {lc.durationMinutes} min
                        </p>
                        {eff === 'cancelled' && lc.cancelledReason && (
                          <p className="text-xs text-red-600 dark:text-red-400">
                            {t('বাতিলের কারণ:', 'Cancelled:')} {lc.cancelledReason}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {eff !== 'completed' && eff !== 'cancelled' && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={reminderBusyId === lc.id}
                              onClick={() => handleToggleLiveReminder(lc.id)}
                              className={`px-3 py-2 rounded-xl border text-xs font-bold transition-colors flex items-center gap-1.5 ${
                                reminded
                                  ? 'bg-orange-50 dark:bg-orange-950/40 border-[#FF9933] text-[#FF9933]'
                                  : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200'
                              }`}
                            >
                              {reminded ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                              <span>{reminded ? `${t('রিমাইন্ডার', 'Reminder')} (${reminderLead}m)` : t('রিমাইন্ডার দিন', 'Remind Me')}</span>
                            </button>
                            {reminded && (
                              <select
                                value={reminderLead}
                                onChange={e => handleToggleLiveReminder(lc.id, Number(e.target.value))}
                                className="px-2 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-semibold text-neutral-800 dark:text-neutral-200"
                                aria-label="Reminder lead time"
                              >
                                <option value={15}>15m</option>
                                <option value={60}>1h</option>
                                <option value={1440}>1d</option>
                              </select>
                            )}
                          </div>
                        )}

                        {eff !== 'completed' && eff !== 'cancelled' ? (
                          <button
                            type="button"
                            onClick={() => setSelectedLiveDetail(lc)}
                            className="px-4 py-2 bg-[#FF9933] text-black font-bold text-xs rounded-xl hover:bg-[#ffaa55] flex items-center gap-1.5"
                          >
                            <Video className="w-4 h-4" />
                            <span>{lc.canJoinNow ? t('ভেরিফাইড জয়েন', 'Join Verified') : t('বিস্তারিত ও জয়েন', 'Details & Join')}</span>
                          </button>
                        ) : lc.recordingId || lc.recordingAvailable ? (
                          <button
                            type="button"
                            onClick={() => {
                              const matched = recordedClasses.find(r => r.id === lc.recordingId);
                              if (matched) setActiveVideo(matched);
                              else setSelectedLiveDetail(lc);
                            }}
                            className="px-4 py-2 bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white font-bold text-xs rounded-xl hover:border-[#FF9933] border border-transparent flex items-center gap-1.5"
                          >
                            <Play className="w-3.5 h-3.5 text-[#FF9933]" />
                            <span>{t('রেকর্ডিং দেখুন', 'Watch Recording')}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSelectedLiveDetail(lc)}
                            className="px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-bold text-neutral-700 dark:text-neutral-300"
                          >
                            {t('বিস্তারিত', 'Details')}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 4B. ACADEMIC CALENDAR SECTION */}
        {currentSection === 'calendar' && (
          <div className="space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="text-xl font-black text-neutral-900 dark:text-white">
                  {t('একাডেমিক ক্যালেন্ডার', 'Academic Calendar')}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  {t('লাইভ ক্লাস, মক টেস্ট ও অ্যাসাইনমেন্ট ডেডলাইনের সমন্বিত সময়সূচী', 'Unified timeline for Live Classes, Exams & Assignment Deadlines')}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  value={studentTz}
                  onChange={e => setStudentTz(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-semibold"
                >
                  {COMMON_TIMEZONES.map(tz => (
                    <option key={tz.value} value={tz.value}>{tz.label}</option>
                  ))}
                </select>
                {(['all', 'live_class', 'exam', 'assignment'] as const).map(tp => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => setCalendarTypeFilter(tp)}
                    className={`px-3 py-1.5 rounded-xl font-bold capitalize ${
                      calendarTypeFilter === tp
                        ? 'bg-[#FF9933] text-black'
                        : 'bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300'
                    }`}
                  >
                    {tp === 'all' ? t('সকল', 'All') : tp.replace('_', ' ')}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={loadCalendarEvents}
                  className="p-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800"
                  title="Refresh Calendar"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {calendarError && (
              <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center justify-between">
                <span>{calendarError}</span>
                <button type="button" onClick={loadCalendarEvents} className="font-bold underline">
                  {t('পুনরায় চেষ্টা', 'Retry')}
                </button>
              </div>
            )}

            {loadingCalendar ? (
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-8 text-center text-xs text-neutral-500">
                {t('ক্যালেন্ডার লোড হচ্ছে...', 'Loading academic events...')}
              </div>
            ) : (() => {
              const events = calendarEvents
                .filter(ev => calendarTypeFilter === 'all' || ev.type === calendarTypeFilter)
                .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());

              if (events.length === 0) {
                return (
                  <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-8 text-center text-xs text-neutral-500">
                    {t('ক্যালেন্ডারে কোনো নির্ধারিত ইভেন্ট পাওয়া যায়নি।', 'No scheduled events in your enrolled courses right now.')}
                  </div>
                );
              }

              return (
                <div className="space-y-3">
                  {events.map(ev => (
                    <div
                      key={ev.id}
                      className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-bold uppercase text-[#FF9933]">{ev.type.replace('_', ' ')}</span>
                          <span className="text-neutral-400">·</span>
                          <span className="uppercase font-semibold text-neutral-500">{ev.status}</span>
                        </div>
                        <h4 className="text-sm font-bold text-neutral-900 dark:text-white">
                          {t(ev.titleBn || ev.title, ev.title)}
                        </h4>
                        <p className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                          {formatDateTimeInTz(ev.startAt, studentTz)} {ev.teacherName ? `· ${ev.teacherName}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {ev.type === 'live_class' && (
                          <button
                            type="button"
                            onClick={() => {
                              const match = enrolledLiveClasses.find(l => l.id === ev.refId);
                              setSelectedLiveDetail(match || {
                                id: ev.refId,
                                batchId: ev.batchId || '',
                                title: ev.title,
                                titleBn: ev.titleBn,
                                teacherName: ev.teacherName || 'Faculty',
                                subject: 'Physics',
                                chapter: '',
                                chapterBn: '',
                                scheduledAt: ev.startAt,
                                durationMinutes: 60,
                                meetUrl: '',
                                status: 'upcoming'
                              });
                            }}
                            className="px-4 py-2 rounded-xl bg-[#FF9933] text-black font-bold text-xs"
                          >
                            {t('সেশন খুলুন', 'Open Session')}
                          </button>
                        )}
                        {ev.type === 'exam' && (
                          <button
                            type="button"
                            onClick={() => {
                              const found = enrolledExams.find(ex => ex.id === ev.refId);
                              if (found) setActiveExam(found);
                              else setCurrentSection('exams');
                            }}
                            className="px-4 py-2 rounded-xl bg-neutral-900 dark:bg-neutral-800 text-white font-bold text-xs"
                          >
                            {t('পরীক্ষা দেখুন', 'Go to Exam')}
                          </button>
                        )}
                        {ev.type === 'assignment' && (
                          <button
                            type="button"
                            onClick={() => setCurrentSection('assignments')}
                            className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 font-bold text-xs"
                          >
                            {t('টাস্ক খুলুন', 'Open Task')}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        )}

        {/* 5. RECORDED CLASSES */}
        {currentSection === 'recorded' && (
          <div className="space-y-6">
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-xl font-black text-neutral-900 dark:text-white">
                    {t('রেকর্ডেড লেকচার লাইব্রেরি', 'Recorded Video Archive')}
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                    {t('কোর্স, অধ্যায়, টপিক বা শিক্ষক অনুযায়ী খুঁজুন এবং নোটস ও প্লেলিস্টসহ দেখুন', 'Filter by course, batch, chapter, topic, teacher & track resume checkpoints')}
                  </p>
                </div>
                <div className="flex gap-1.5 text-xs">
                  {(['all', 'completed', 'bookmarked'] as const).map(vf => (
                    <button
                      key={vf}
                      type="button"
                      onClick={() => setRecViewFilter(vf)}
                      className={`px-3 py-1.5 rounded-xl font-bold capitalize ${
                        recViewFilter === vf
                          ? 'bg-[#FF9933] text-black'
                          : 'bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300'
                      }`}
                    >
                      {vf === 'all' ? t('সকল', 'All') : vf === 'completed' ? t('সম্পন্ন', 'Completed') : t('বুকমার্ক', 'Bookmarked')}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                <input
                  type="text"
                  value={recSearch}
                  onChange={e => setRecSearch(e.target.value)}
                  placeholder={t('শিরোনাম বা অধ্যায় খুঁজুন...', 'Search recordings...')}
                  className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs text-neutral-900 dark:text-white focus:outline-none focus:border-[#FF9933]"
                />
                <select
                  value={recCourseFilter}
                  onChange={e => setRecCourseFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs text-neutral-900 dark:text-white"
                >
                  <option value="all">{t('সকল কোর্স', 'All Courses')}</option>
                  {enrolledCourses.map(c => (
                    <option key={c.id} value={c.id}>{c.titleBn || c.title}</option>
                  ))}
                </select>
                <select
                  value={recBatchFilter}
                  onChange={e => setRecBatchFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs text-neutral-900 dark:text-white"
                >
                  <option value="all">{t('সকল ব্যাচ', 'All Batches')}</option>
                  {enrolledBatches.map(b => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
                <select
                  value={recChapterFilter}
                  onChange={e => setRecChapterFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs text-neutral-900 dark:text-white"
                >
                  <option value="all">{t('সকল অধ্যায়', 'All Chapters')}</option>
                  {recChapters.map(ch => (
                    <option key={ch} value={ch}>{ch}</option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <select
                    value={recTopicFilter}
                    onChange={e => setRecTopicFilter(e.target.value)}
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs text-neutral-900 dark:text-white"
                  >
                    <option value="all">{t('সকল টপিক', 'All Topics')}</option>
                    {recTopics.map(tp => (
                      <option key={tp} value={tp}>{tp}</option>
                    ))}
                  </select>
                  {recTeachers.length > 0 && (
                    <select
                      value={recTeacherFilter}
                      onChange={e => setRecTeacherFilter(e.target.value)}
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs text-neutral-900 dark:text-white"
                    >
                      <option value="all">{t('সকল শিক্ষক', 'All Teachers')}</option>
                      {recTeachers.map(tr => (
                        <option key={tr} value={tr}>{tr}</option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            </div>

            {filteredRecordings.length === 0 ? (
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-8 text-center text-xs text-neutral-500 dark:text-neutral-400">
                {t('কোনো রেকর্ডেড ক্লাস পাওয়া যায়নি।', 'No matching recorded lectures found.')}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {filteredRecordings.map(rec => {
                  const pos = progress?.videoPositions?.[rec.id] || 0;
                  const completed = progress?.completedRecordingIds?.includes(rec.id);
                  const saved = isBookmarked(rec.id);

                  return (
                    <div
                      key={rec.id}
                      className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden shadow-xs hover:border-[#FF9933]/60 transition-colors flex flex-col justify-between"
                    >
                      <div>
                        <div
                          onClick={() => setActiveVideo(rec)}
                          className="relative h-44 overflow-hidden cursor-pointer bg-neutral-900 group"
                        >
                          {rec.thumbnail ? (
                            <img src={rec.thumbnail} alt={rec.title} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-neutral-950">
                              <Play className="w-10 h-10 text-[#FF9933]/50" />
                            </div>
                          )}
                          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                            <div className="w-11 h-11 rounded-full bg-[#FF9933] text-black flex items-center justify-center shadow-lg">
                              <Play className="w-5 h-5 ml-0.5" />
                            </div>
                          </div>
                          <div className="absolute bottom-2 right-2 bg-black/80 text-white font-mono text-[11px] px-2 py-0.5 rounded tabular-nums">
                            {rec.durationMinutes} min
                          </div>
                        </div>

                        <div className="p-4 space-y-2">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-bold text-[#FF9933]">
                              {t(rec.chapterBn || rec.chapter, rec.chapter)}
                              {rec.topic ? ` · ${rec.topic}` : ''}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleToggleBookmark({
                                  itemType: 'recording',
                                  itemId: rec.id,
                                  courseId: rec.courseId,
                                  title: rec.titleBn || rec.title,
                                  timestampSeconds: pos
                                })
                              }
                              className={`p-1.5 rounded-lg ${saved ? 'text-[#FF9933]' : 'text-neutral-400 hover:text-[#FF9933]'}`}
                              title="Bookmark Recording"
                            >
                              <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
                            </button>
                          </div>
                          <h4 className="text-sm font-bold text-neutral-900 dark:text-white line-clamp-2">
                            {t(rec.titleBn || rec.title, rec.title)}
                          </h4>
                          <p className="text-xs text-neutral-500 dark:text-neutral-400 line-clamp-2">
                            {rec.teacherName ? `${rec.teacherName} · ` : ''}{rec.summaryBn}
                          </p>
                          <p className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
                            {t('অডিও:', 'Audio:')} {(rec.audioLanguage || rec.videoLanguage || 'bn').toUpperCase()} ·{' '}
                            {rec.subtitleLanguages && rec.subtitleLanguages.length > 0
                              ? `${t('সাবটাইটেল:', 'Subtitles:')} ${rec.subtitleLanguages.join(', ').toUpperCase()}`
                              : t('সাবটাইটেল নেই', 'No subtitles')}
                          </p>
                        </div>
                      </div>

                      <div className="p-4 pt-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between text-xs">
                        <span className="text-neutral-500 dark:text-neutral-400 font-mono tabular-nums">
                          {completed
                            ? t('সম্পন্ন ✓', 'Completed ✓')
                            : pos > 0
                            ? `${t('রিজিউম:', 'Resume')} ${formatDurationSeconds(pos)}`
                            : `${rec.views} ${t('বার দেখা', 'views')}`}
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveVideo(rec)}
                          className="font-bold text-[#FF9933] hover:underline flex items-center gap-1"
                        >
                          <span>{t('প্লেয়ার খুলুন', 'Watch Video')}</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 6. STUDY MATERIALS */}
        {currentSection === 'materials' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="text-xl font-black text-neutral-900 dark:text-white">
                  {t('স্টাডি মেটেরিয়ালস ও নোটস', 'Study Materials & Handouts')}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  {t('অনুমোদিত পিডিএফ নোট, ফর্মুলা শিট ও প্রশ্নপত্র ডাউনলোড করুন', 'Download authorized handwritten notes, formula sheets & PYQs')}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <input
                  type="text"
                  value={materialSearch}
                  onChange={e => setMaterialSearch(e.target.value)}
                  placeholder={t('নোট খুঁজুন...', 'Search notes...')}
                  className="px-3 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white"
                />
                {materialSubjects.length > 1 && (
                  <select
                    value={materialSubjectFilter}
                    onChange={e => setMaterialSubjectFilter(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white"
                  >
                    <option value="all">{t('সকল বিষয়', 'All Subjects')}</option>
                    {materialSubjects.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            <div className="flex gap-1.5 overflow-x-auto text-xs pb-1">
              {['all', 'notes', 'formula_sheet', 'pyq', 'worksheet', 'revision'].map(cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setMaterialFilter(cat)}
                  className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-colors ${
                    materialFilter === cat
                      ? 'bg-[#FF9933] text-black'
                      : 'bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300'
                  }`}
                >
                  {cat === 'all' ? t('সকল', 'All') : cat.replace('_', ' ').toUpperCase()}
                </button>
              ))}
            </div>

            {filteredMaterials.length === 0 ? (
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-8 text-center text-xs text-neutral-500 dark:text-neutral-400">
                {t('কোনো মেটেরিয়াল পাওয়া যায়নি।', 'No matching study materials found.')}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredMaterials.map(mat => {
                  const saved = isBookmarked(mat.id);
                  return (
                    <div
                      key={mat.id}
                      className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 flex items-start justify-between gap-4 hover:border-[#FF9933]/60 transition-colors"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <span className="text-[11px] font-bold uppercase text-[#FF9933] block">
                          {mat.classLevel} · {t(mat.chapterBn || mat.chapter, mat.chapter)}
                        </span>
                        <h4 className="text-sm font-bold text-neutral-900 dark:text-white">
                          {t(mat.titleBn || mat.title, mat.title)}
                        </h4>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 font-mono tabular-nums">
                          <span>{mat.fileSize}</span>
                          <span>·</span>
                          <span>{mat.pages} {t('পৃষ্ঠা', 'pages')}</span>
                          <span>·</span>
                          <span>
                            {t('ফাইল:', 'File:')} {(mat.fileLanguage || (mat.language === 'bn' ? 'bn' : 'en')).toUpperCase()}
                          </span>
                          <span>·</span>
                          <span>
                            {t('বিবরণ:', 'Meta:')} {(mat.metadataLanguage || (mat.language === 'both' ? 'BN/EN' : mat.language || 'EN')).toUpperCase()}
                          </span>
                          <span>·</span>
                          <span>{mat.downloadCount} {t('ডাউনলোড', 'downloads')}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleBookmark({
                              itemType: 'material',
                              itemId: mat.id,
                              courseId: mat.courseId,
                              title: mat.titleBn || mat.title
                            })
                          }
                          className={`p-2 rounded-xl border border-neutral-200 dark:border-neutral-700 ${
                            saved ? 'text-[#FF9933]' : 'text-neutral-400 hover:text-[#FF9933]'
                          }`}
                          title="Bookmark Material"
                        >
                          <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await api.downloadMaterial(mat.id, `${mat.title || mat.id}.pdf`);
                              showToast(t(`${mat.titleBn || mat.title} ডাউনলোড সম্পন্ন!`, `Downloaded ${mat.title}`));
                            } catch (err) {
                              showToast(err instanceof Error ? err.message : t('ডাউনলোড ব্যর্থ হয়েছে।', 'Download failed.'));
                            }
                          }}
                          className="p-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-[#FF9933] hover:text-black text-neutral-800 dark:text-neutral-200 transition-colors"
                          title="Download PDF"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 7. ASSIGNMENTS */}
        {currentSection === 'assignments' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-xl font-black text-neutral-900 dark:text-white">
                {t('হোমওয়ার্ক ও অ্যাসাইনমেন্ট', 'Assignments & Homework')}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                {t('নির্ধারিত সময়ের মধ্যে উত্তর জমা দিন এবং শিক্ষকের মূল্যায়ন দেখুন', 'Submit work by deadline and review teacher grading & feedback')}
              </p>
            </div>

            {enrolledAssignments.length === 0 ? (
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-8 text-center text-xs text-neutral-500 dark:text-neutral-400">
                {t('কোনো অ্যাসাইনমেন্ট এখনো নেই।', 'No assignments assigned yet.')}
              </div>
            ) : (
              <div className="space-y-4">
                {enrolledAssignments.map(asg => {
                  const mySub = submissions.find(s => s.assignmentId === asg.id && s.studentId === user?.id);
                  const deadlineMs = asg.deadline ? new Date(asg.deadline).getTime() : NaN;
                  const isPastDeadline = !Number.isNaN(deadlineMs) && Date.now() > deadlineMs;
                  const isLateUnstarted = (!mySub || mySub.status === 'draft') && isPastDeadline && asg.status !== 'closed';
                  const canEditSubmission =
                    asg.status !== 'closed' &&
                    (!isPastDeadline || asg.lateSubmissionAllowed || asg.submissionRule === 'allow_late' || mySub?.status === 'draft') &&
                    (mySub?.status !== 'graded' || asg.resubmissionRule === 'multiple' || mySub?.resubmissionRequested);
                  const subFiles = mySub?.files && mySub.files.length > 0
                    ? mySub.files
                    : mySub?.fileUrl
                    ? [{ name: mySub.fileName || 'Submitted File', url: mySub.fileUrl }]
                    : [];

                  return (
                    <div
                      key={asg.id}
                      className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
                    >
                      <div className="space-y-2 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                          <span
                            className={
                              mySub?.status === 'graded'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : mySub?.status === 'resubmission_requested'
                                ? 'text-amber-600 dark:text-amber-400'
                                : mySub?.status === 'evaluating'
                                ? 'text-purple-600 dark:text-purple-400'
                                : mySub?.status === 'submitted'
                                ? 'text-blue-600 dark:text-blue-400'
                                : mySub?.status === 'draft'
                                ? 'text-neutral-600 dark:text-neutral-300'
                                : isLateUnstarted
                                ? 'text-red-600 dark:text-red-400'
                                : asg.status === 'closed'
                                ? 'text-neutral-500 dark:text-neutral-400'
                                : 'text-[#FF9933]'
                            }
                          >
                            {mySub?.status === 'graded'
                              ? t(`✓ মূল্যায়িত (${mySub.marksAwarded ?? 0}/${asg.totalMarks})`, `✓ Evaluated (${mySub.marksAwarded ?? 0}/${asg.totalMarks})`)
                              : mySub?.status === 'resubmission_requested'
                              ? t('↻ পুনরায় জমা অনুরোধ', '↻ Resubmission Requested')
                              : mySub?.status === 'evaluating'
                              ? t('⏳ মূল্যায়নাধীন', '⏳ Under Teacher Review')
                              : mySub?.status === 'submitted'
                              ? t('✓ জমা দেওয়া হয়েছে', '✓ Submitted · Awaiting Review')
                              : mySub?.status === 'draft'
                              ? t('✎ খসড়া সংরক্ষিত', '✎ Draft Saved (Not Final Submitted)')
                              : asg.status === 'closed'
                              ? t('বন্ধ', 'Closed')
                              : isLateUnstarted
                              ? t('সময় অতিক্রান্ত (Late)', 'Past Due / Late')
                              : t('জমা বাকি (Pending)', 'Pending Submission')}
                          </span>
                          <span className="text-neutral-400">·</span>
                          <span className="text-neutral-600 dark:text-neutral-300">{asg.subject}</span>
                          {asg.submissionType && (
                            <>
                              <span className="text-neutral-400">·</span>
                              <span className="text-[11px] uppercase font-mono text-neutral-500">
                                {asg.submissionType.replace('_', ' ')}
                              </span>
                            </>
                          )}
                          {mySub?.isLate && (
                            <span className="px-2 py-0.5 rounded bg-red-500/10 text-red-600 dark:text-red-400 text-[10px]">
                              Late{mySub.penaltyApplied ? ` (-${mySub.penaltyApplied})` : ''}
                            </span>
                          )}
                        </div>

                        <h4 className="text-base font-bold text-neutral-900 dark:text-white">
                          {t(asg.titleBn || asg.title, asg.title)}
                        </h4>
                        <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed max-w-2xl">
                          {t(asg.instructionsBn || asg.instructions || asg.descriptionBn || asg.description, asg.instructions || asg.description)}
                        </p>

                        {asg.questions && asg.questions.length > 0 && (
                          <ul className="list-disc list-inside text-xs text-neutral-700 dark:text-neutral-300 space-y-0.5 pt-1">
                            {asg.questions.map((q, qi) => (
                              <li key={q.id || qi}>
                                {t(q.promptBn || q.prompt, q.prompt)} {q.marks ? `(${q.marks}m)` : ''}
                              </li>
                            ))}
                          </ul>
                        )}

                        {mySub?.status === 'resubmission_requested' && mySub.resubmissionNote && (
                          <div className="p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 text-xs flex items-start gap-2">
                            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                            <div>
                              <span className="font-bold text-amber-800 dark:text-amber-300">
                                {t('শিক্ষকের পুনরায় জমার নির্দেশনা:', 'Resubmission Note:')}{' '}
                              </span>
                              <span className="text-neutral-700 dark:text-neutral-200">{mySub.resubmissionNote}</span>
                            </div>
                          </div>
                        )}

                        {mySub?.status === 'graded' && mySub.feedback && (
                          <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 text-xs">
                            <span className="font-bold text-emerald-800 dark:text-emerald-300">
                              {t('শিক্ষকের মন্তব্য:', 'Teacher Feedback:')}{' '}
                            </span>
                            <span className="text-neutral-700 dark:text-neutral-200">{mySub.feedback}</span>
                          </div>
                        )}

                        {subFiles.length > 0 && mySub && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {subFiles.map((f, idx) => (
                              <button
                                key={`${f.name}-${idx}`}
                                type="button"
                                onClick={() => handleDownloadOwnSubmissionFile(mySub.id, f.url, f.name)}
                                className="px-2.5 py-1 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:border-[#FF9933] border border-neutral-200 dark:border-neutral-700 text-[11px] font-semibold flex items-center gap-1.5 text-neutral-700 dark:text-neutral-200"
                              >
                                <Paperclip className="w-3 h-3 text-[#FF9933]" />
                                <span className="truncate max-w-[180px]">{f.name}</span>
                                <Download className="w-3 h-3 text-neutral-400" />
                              </button>
                            ))}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-500 dark:text-neutral-400 pt-1 tabular-nums">
                          <span>{t('মান:', 'Total Marks:')} {asg.totalMarks}</span>
                          <span>·</span>
                          <span>{t('শেষ তারিখ:', 'Deadline:')} {asg.deadline}</span>
                          {asg.lateSubmissionAllowed && (
                            <>
                              <span>·</span>
                              <span>
                                {t('বিলম্ব জরিমানা:', 'Late Penalty:')} {asg.latePenaltyPercent || 0}%
                              </span>
                            </>
                          )}
                          {mySub?.submissionCount ? (
                            <>
                              <span>·</span>
                              <span>v{mySub.submissionCount}</span>
                            </>
                          ) : null}
                        </div>
                      </div>

                      {canEditSubmission && (
                        <button
                          type="button"
                          onClick={() => {
                            setUploadModalAsg(asg);
                            setUploadNote(mySub?.responseText || mySub?.notes || '');
                            const initialFiles =
                              mySub?.files && mySub.files.length > 0
                                ? mySub.files
                                : mySub?.fileUrl
                                ? [{ name: mySub.fileName || 'Submitted_File', url: mySub.fileUrl }]
                                : [];
                            setUploadFiles(initialFiles);
                            setUploadFileName(initialFiles[0]?.name || '');
                            setUploadFileUrl(initialFiles[0]?.url || '');
                            setConfirmFinalSubmit(false);
                            setUploadActionError(null);
                          }}
                          className="px-5 py-2.5 bg-neutral-900 dark:bg-[#FF9933] text-white dark:text-black font-bold text-xs rounded-xl hover:opacity-90 flex items-center gap-1.5 shrink-0"
                        >
                          <Upload className="w-4 h-4" />
                          <span>
                            {mySub?.status === 'draft'
                              ? t('খসড়া সম্পূর্ণ করুন', 'Continue Draft')
                              : mySub
                              ? t('পুনরায় জমা দিন', 'Update Submission')
                              : t('সমাধান জমা দিন', 'Submit Work')}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {uploadModalAsg && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-lg w-full p-6 border border-neutral-200 dark:border-neutral-800 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-neutral-900 dark:text-white">
                        {t('অ্যাসাইনমেন্ট জমা দিন', 'Submit Assignment Solution')}
                      </h3>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                        {t(uploadModalAsg.titleBn || uploadModalAsg.title, uploadModalAsg.title)} · {uploadModalAsg.totalMarks} {t('নম্বর', 'marks')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setUploadModalAsg(null)}
                      className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {uploadActionError && (
                    <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{uploadActionError}</span>
                    </div>
                  )}

                  {uploadSuccess ? (
                    <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-center text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-2">
                      <CheckCircle2 className="w-5 h-5" />
                      <span>{t('সফলভাবে জমা দেওয়া হয়েছে!', 'Submitted successfully!')}</span>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {uploadModalAsg.submissionType !== 'text' && uploadModalAsg.submissionType !== 'online_response' && (
                        <div className="space-y-2">
                          <label className="block border-2 border-dashed border-neutral-300 dark:border-neutral-700 rounded-xl p-5 text-center space-y-1.5 hover:border-[#FF9933] cursor-pointer bg-neutral-50 dark:bg-neutral-800/50">
                            <Upload className="w-7 h-7 text-neutral-400 mx-auto" />
                            <p className="text-xs font-semibold text-neutral-700 dark:text-neutral-200">
                              {uploadingAsgFile
                                ? t('সুরক্ষিত সার্ভারে আপলোড হচ্ছে...', 'Uploading securely...')
                                : uploadModalAsg.submissionType === 'pdf'
                                ? t('পিডিএফ (PDF) সিলেক্ট করো', 'Upload PDF Document')
                                : uploadModalAsg.submissionType === 'image'
                                ? t('ছবি (JPG/PNG) সিলেক্ট করো', 'Upload Solution Image(s)')
                                : t('পিডিএফ বা ছবি সিলেক্ট করো', 'Upload PDF, Image or Multiple Files')}
                            </p>
                            <p className="text-[11px] text-neutral-500">
                              Max {uploadModalAsg.maxFiles || 5} file(s) · Protected student upload
                            </p>
                            <input
                              type="file"
                              multiple={uploadModalAsg.submissionType === 'multiple_files' || uploadModalAsg.submissionType === 'mixed' || !uploadModalAsg.submissionType}
                              accept={
                                uploadModalAsg.submissionType === 'pdf'
                                  ? '.pdf'
                                  : uploadModalAsg.submissionType === 'image'
                                  ? '.jpg,.jpeg,.png,.webp'
                                  : '.pdf,.jpg,.jpeg,.png,.webp,.doc,.docx'
                              }
                              onChange={handleAssignmentFileSelect}
                              className="hidden"
                            />
                          </label>

                          {uploadFiles.length > 0 && (
                            <div className="space-y-1.5">
                              {uploadFiles.map((f, idx) => (
                                <div
                                  key={`${f.name}-${idx}`}
                                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-xs"
                                >
                                  <span className="truncate font-medium text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5">
                                    <Paperclip className="w-3.5 h-3.5 text-[#FF9933] shrink-0" />
                                    <span className="truncate">{f.name}</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = uploadFiles.filter((_, i) => i !== idx);
                                      setUploadFiles(next);
                                      setUploadFileUrl(next[0]?.url || '');
                                      setUploadFileName(next[0]?.name || '');
                                    }}
                                    className="text-neutral-500 hover:text-red-500 p-1"
                                    title="Remove file"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                          {t('উত্তর বা মন্তব্য:', 'Written Answer / Notes:')}
                        </label>
                        <textarea
                          rows={4}
                          value={uploadNote}
                          onChange={e => setUploadNote(e.target.value)}
                          placeholder={t('উত্তর বা মন্তব্য লিখুন...', 'Enter your written answers, steps, or notes...')}
                          className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-xs focus:outline-none focus:border-[#FF9933]"
                        />
                      </div>

                      {confirmFinalSubmit ? (
                        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-2.5 text-xs">
                          <p className="font-bold text-amber-900 dark:text-amber-200">
                            {t('চূড়ান্ত জমা নিশ্চিত করবেন?', 'Confirm Final Submission?')}
                          </p>
                          <p className="text-amber-800 dark:text-amber-300">
                            {t(
                              'জমা দেওয়ার পর শিক্ষক মূল্যায়নের জন্য ফাইল ও উত্তর প্রেরণ করা হবে।',
                              'Once submitted, your work will be sent to your teacher for grading.'
                            )}
                          </p>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setConfirmFinalSubmit(false)}
                              disabled={submittingAsg}
                              className="px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 font-semibold"
                            >
                              {t('ফিরে যান', 'Back')}
                            </button>
                            <button
                              type="button"
                              disabled={submittingAsg || uploadingAsgFile}
                              onClick={() => handleSaveOrSubmitAssignment(false)}
                              className="px-4 py-2 rounded-xl bg-[#FF9933] text-black font-black disabled:opacity-50"
                            >
                              {submittingAsg ? '...' : t('নিশ্চিত জমা দিন', 'Confirm & Submit')}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap justify-end gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => setUploadModalAsg(null)}
                            className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200"
                          >
                            {t('বাতিল', 'Cancel')}
                          </button>
                          <button
                            type="button"
                            disabled={uploadingAsgFile || submittingAsg}
                            onClick={() => handleSaveOrSubmitAssignment(true)}
                            className="px-4 py-2 rounded-xl border border-[#FF9933] text-[#FF9933] font-bold text-xs hover:bg-[#FF9933]/10 disabled:opacity-50"
                          >
                            {submittingAsg ? '...' : t('খসড়া রাখুন', 'Save Draft')}
                          </button>
                          <button
                            type="button"
                            disabled={uploadingAsgFile || submittingAsg}
                            onClick={() => setConfirmFinalSubmit(true)}
                            className="px-5 py-2 bg-[#FF9933] text-black font-bold text-xs rounded-xl hover:bg-[#ffaa55] disabled:opacity-50"
                          >
                            {t('জমা দিন →', 'Final Submit →')}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 8. ONLINE EXAMS */}
        {currentSection === 'exams' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-xl font-black text-neutral-900 dark:text-white">
                {t('অনলাইন মক টেস্ট ও পরীক্ষা', 'Online Mock Tests & Exams')}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                {t('সময়বদ্ধ পরীক্ষা, অটো-গ্র্যাডিং এবং বিস্তারিত বিশ্লেষণ', 'Timed server-graded exams with negative marking & detailed results')}
              </p>
            </div>

            {enrolledExams.length === 0 ? (
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-8 text-center text-xs text-neutral-500 dark:text-neutral-400">
                {t('কোনো পরীক্ষা উপলব্ধ নেই।', 'No active exams available right now.')}
              </div>
            ) : (
              <div className="space-y-4">
                {enrolledExams.map(ex => {
                  const attemptsForExam = examAttempts.filter(a => a.examId === ex.id);
                  const maxAttempts = ex.maxAttempts && ex.maxAttempts > 0 ? ex.maxAttempts : null;
                  const limitReached = maxAttempts !== null && attemptsForExam.length >= maxAttempts;
                  return (
                    <div
                      key={ex.id}
                      className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                          <span className="text-emerald-600 dark:text-emerald-400 uppercase">{ex.status}</span>
                          <span className="text-neutral-400">·</span>
                          <span className="text-neutral-600 dark:text-neutral-300">{ex.subject} · {ex.classLevel}</span>
                          {ex.resultPublicationMode === 'manual' && (
                            <>
                              <span className="text-neutral-400">·</span>
                              <span className="text-neutral-500 text-[11px]">
                                {t('শিক্ষকের মূল্যায়নের পর ফল', 'Manual Result Release')}
                              </span>
                            </>
                          )}
                          {(attemptsForExam.length > 0 || maxAttempts) && (
                            <>
                              <span className="text-neutral-400">·</span>
                              <span className="text-[#FF9933] tabular-nums">
                                {attemptsForExam.length}
                                {maxAttempts ? `/${maxAttempts}` : ''} {t('বার সম্পন্ন', 'attempt(s)')}
                              </span>
                            </>
                          )}
                        </div>
                        <h4 className="text-lg font-bold text-neutral-900 dark:text-white">
                          {t(ex.titleBn || ex.title, ex.title)}
                        </h4>
                        <div className="flex flex-wrap gap-4 text-xs text-neutral-600 dark:text-neutral-300 font-medium tabular-nums">
                          <span>{ex.durationMinutes} {t('মিনিট', 'Minutes')}</span>
                          <span>·</span>
                          <span>{ex.totalMarks} {t('নম্বর', 'Marks')}</span>
                          <span>·</span>
                          <span className="text-red-600 dark:text-red-400">
                            {t(`নেগেটিভ: -${ex.negativeMarking}`, `Negative: -${ex.negativeMarking}`)}
                          </span>
                          <span>·</span>
                          <span>{ex.questions.length} {t('প্রশ্ন', 'Questions')}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={limitReached}
                        onClick={() => setActiveExam(ex)}
                        className={`px-6 py-3 font-black text-xs rounded-xl shrink-0 ${
                          limitReached
                            ? 'bg-neutral-200 dark:bg-neutral-800 text-neutral-500 cursor-not-allowed'
                            : 'bg-[#FF9933] text-black hover:bg-[#ffaa55]'
                        }`}
                      >
                        {limitReached
                          ? t('সর্বোচ্চ প্রচেষ্টা শেষ', 'Max Attempts Reached')
                          : attemptsForExam.length > 0
                          ? t('পুনরায় পরীক্ষা দিন', 'Retake / Resume Exam')
                          : t('পরীক্ষা শুরু করো', 'Start Exam')}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 9. DEDICATED RESULTS & ANALYTICS SECTION */}
        {currentSection === 'results' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xl font-black text-neutral-900 dark:text-white">
                  {t('পরীক্ষার ফলাফল ও টপিক বিশ্লেষণ', 'Exam Results & Performance Analytics')}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  {t('সঠিক স্কোর, সময় ব্যয়, বিষয়ভিত্তিক দক্ষতা ও স্কোরের ধারা', 'Verified scores, time spent, topic mastery & progress chart')}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <input
                  type="text"
                  value={resultsSearch}
                  onChange={e => setResultsSearch(e.target.value)}
                  placeholder={t('পরীক্ষা খুঁজুন...', 'Search exam...')}
                  className="px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white"
                />
                <select
                  value={resultsRange}
                  onChange={e => setResultsRange(e.target.value as typeof resultsRange)}
                  className="px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white font-semibold"
                >
                  <option value="all">{t('সকল সময়', 'All Time')}</option>
                  <option value="30d">{t('গত ৩০ দিন', 'Last 30 Days')}</option>
                  <option value="7d">{t('গত ৭ দিন', 'Last 7 Days')}</option>
                </select>
              </div>
            </div>

            {examAttempts.length === 0 ? (
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-10 text-center space-y-3">
                <BarChart3 className="w-8 h-8 text-[#FF9933] mx-auto" />
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  {t('বিশ্লেষণ দেখার জন্য অন্তত ১টি মক টেস্ট সম্পন্ন করুন।', 'Complete at least one exam attempt to view your real score analytics.')}
                </p>
                <button
                  type="button"
                  onClick={() => setCurrentSection('exams')}
                  className="px-4 py-2 rounded-xl bg-[#FF9933] text-black font-bold text-xs"
                >
                  {t('পরীক্ষা দেখুন', 'Go to Exams')}
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Score Trend Chart */}
                  <div className="lg:col-span-7 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-black text-neutral-900 dark:text-white flex items-center gap-1.5">
                        <TrendingUp className="w-4 h-4 text-[#FF9933]" />
                        <span>{t('স্কোরের ধারাবাহিকতা (%)', 'Score Progression (%)')}</span>
                      </span>
                      <span className="font-mono font-bold text-[#FF9933] tabular-nums">
                        {avgExamPercentage !== null ? `Avg ${avgExamPercentage}%` : t('ফলাফল মুলতুবি', 'Pending Release')}
                      </span>
                    </div>

                    {sortedAttemptsChronological.length < 2 ? (
                      <div className="h-36 flex items-center justify-center rounded-xl bg-neutral-50 dark:bg-neutral-800/50 text-xs text-neutral-500 dark:text-neutral-400 px-4 text-center">
                        {publishedAttempts.length === 0
                          ? t('প্রকাশিত ফলাফল এখনো তৈরি হয়নি।', 'Your submitted attempt(s) are awaiting evaluation or publication.')
                          : t('ট্রেন্ড গ্রাফ দেখতে কমপক্ষে ২টি প্রকাশিত পরীক্ষার ফল প্রয়োজন।', 'Complete at least 2 published exam results to plot your progression trend.')}
                      </div>
                    ) : (
                      <svg viewBox="0 0 360 120" className="w-full h-36 overflow-visible">
                        <line x1="16" y1="100" x2="344" y2="100" stroke="currentColor" strokeOpacity="0.15" />
                        <line x1="16" y1="55" x2="344" y2="55" stroke="currentColor" strokeOpacity="0.1" />
                        <polyline
                          fill="none"
                          stroke="#FF9933"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={sortedAttemptsChronological
                            .map((att, idx) => {
                              const x = 16 + (idx * 328) / Math.max(1, sortedAttemptsChronological.length - 1);
                              const y = 100 - (Math.max(0, Math.min(100, att.percentage)) / 100) * 84;
                              return `${x},${y}`;
                            })
                            .join(' ')}
                        />
                        {sortedAttemptsChronological.map((att, idx) => {
                          const x = 16 + (idx * 328) / Math.max(1, sortedAttemptsChronological.length - 1);
                          const y = 100 - (Math.max(0, Math.min(100, att.percentage)) / 100) * 84;
                          return (
                            <g key={att.id}>
                              <circle cx={x} cy={y} r="4.5" fill="#FF9933" />
                              <text x={x} y={y - 9} textAnchor="middle" fontSize="10" fill="currentColor" className="font-mono font-bold">
                                {att.percentage}%
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    )}
                  </div>

                  {/* Topic Mastery */}
                  <div className="lg:col-span-5 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
                    <h4 className="text-xs font-black uppercase tracking-wider text-neutral-700 dark:text-neutral-300">
                      {t('অধ্যায়ভিত্তিক দক্ষতা', 'Topic-Wise Accuracy')}
                    </h4>
                    {topicMasteryList.length === 0 ? (
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        {t('কোনো প্রকাশিত টপিক ডেটা এখনো নেই।', 'No published topic breakdown available yet.')}
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {topicMasteryList.map(tm => (
                          <div key={tm.topic} className="space-y-1 text-xs">
                            <div className="flex justify-between font-semibold">
                              <span className="text-neutral-800 dark:text-neutral-200 truncate">{tm.topic}</span>
                              <span className="font-mono text-[#FF9933] tabular-nums">{tm.pct}%</span>
                            </div>
                            <div className="w-full h-1.5 bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden">
                              <div className="h-full bg-[#FF9933] rounded-full" style={{ width: `${tm.pct}%` }} />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Attempts History Table */}
                <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
                  <div className="p-4 border-b border-neutral-100 dark:border-neutral-800 font-bold text-xs text-neutral-900 dark:text-white">
                    {t('পূর্ববর্তী সকল পরীক্ষার ফলাফল', 'All Exam Attempts')}
                  </div>
                  <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                    {examAttempts
                      .filter(att => {
                        const q = resultsSearch.trim().toLowerCase();
                        if (q && !att.examTitle.toLowerCase().includes(q)) return false;
                        if (resultsRange !== 'all') {
                          const days = resultsRange === '7d' ? 7 : 30;
                          const cutoff = Date.now() - days * 86400000;
                          if (new Date(att.submittedAt).getTime() < cutoff) return false;
                        }
                        return true;
                      })
                      .map(att => {
                        const isPublished = !att.resultStatus || att.resultStatus === 'published';
                        return (
                          <div key={att.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-neutral-900 dark:text-white">{att.examTitle}</span>
                                {isPublished ? (
                                  <span className={`font-bold uppercase text-[10px] ${att.passed ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                                    {att.passed ? '✓ PASSED' : '✕ BELOW PASS'}
                                  </span>
                                ) : (
                                  <span className="font-bold uppercase text-[10px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-300">
                                    ⏳ {t('মূল্যায়নাধীন / অপ্রকাশিত', 'Pending Evaluation / Publication')}
                                  </span>
                                )}
                                {att.attemptNumber ? (
                                  <span className="text-[10px] font-mono text-neutral-500">#{att.attemptNumber}</span>
                                ) : null}
                                {att.resultRevisions && att.resultRevisions.length > 0 && (
                                  <span className="text-[10px] font-bold text-sky-600 dark:text-sky-400">
                                    · Revised ({att.resultRevisions.length})
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-mono tabular-nums">
                                {new Date(att.submittedAt).toLocaleString()} · Time: {formatDurationSeconds(att.timeTakenSeconds)}
                                {isPublished ? ` · ✓${att.correctCount} ✕${att.incorrectCount} —${att.unattemptedCount}` : ''}
                              </p>
                            </div>

                            {isPublished ? (
                              <div className="flex items-center gap-3 shrink-0">
                                <div className="sm:text-right font-mono tabular-nums">
                                  <span className="text-base font-black text-neutral-900 dark:text-white">
                                    {att.score}/{att.totalMarks}
                                  </span>
                                  <p className="text-[11px] font-bold text-[#FF9933]">{att.percentage}%</p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setSelectedResultAttempt(att)}
                                  className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 font-bold text-[11px] hover:border-[#FF9933] flex items-center gap-1"
                                >
                                  <Eye className="w-3.5 h-3.5 text-[#FF9933]" />
                                  <span>{t('বিশ্লেষণ', 'Review')}</span>
                                </button>
                              </div>
                            ) : (
                              <div className="text-[11px] text-neutral-500 dark:text-neutral-400 font-semibold">
                                {t('শিক্ষক/অ্যাডমিন ফল প্রকাশ করলে দেখা যাবে', 'Will unlock once results are published')}
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                </div>

                {/* Published Result Solution & Feedback Review Modal */}
                {selectedResultAttempt && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
                    <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-3xl w-full max-h-[88vh] overflow-y-auto p-6 border border-neutral-200 dark:border-neutral-800 shadow-2xl space-y-4">
                      <div className="flex items-start justify-between gap-3 border-b border-neutral-100 dark:border-neutral-800 pb-3">
                        <div>
                          <h4 className="text-base font-black text-neutral-900 dark:text-white">
                            {selectedResultAttempt.examTitle}
                          </h4>
                          <p className="text-xs text-neutral-500 dark:text-neutral-400 font-mono tabular-nums mt-0.5">
                            {selectedResultAttempt.score}/{selectedResultAttempt.totalMarks} ({selectedResultAttempt.percentage}%) ·{' '}
                            {selectedResultAttempt.passed ? 'PASSED' : 'BELOW PASS'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedResultAttempt(null)}
                          className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Result Summary Metrics + Avg Time / Question */}
                      {(() => {
                        const qTotal =
                          selectedResultAttempt.questionSnapshots?.length ||
                          selectedResultAttempt.correctCount +
                            selectedResultAttempt.incorrectCount +
                            selectedResultAttempt.unattemptedCount;
                        const avgSecPerQ =
                          qTotal > 0 && selectedResultAttempt.timeTakenSeconds > 0
                            ? Math.round(selectedResultAttempt.timeTakenSeconds / qTotal)
                            : null;
                        return (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                            <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700">
                              <span className="text-[10px] text-neutral-500 block">{t('সঠিক / ভুল / বাদ', 'Correct / Wrong / Skipped')}</span>
                              <span className="font-mono font-bold text-neutral-900 dark:text-white tabular-nums">
                                ✓{selectedResultAttempt.correctCount} · ✕{selectedResultAttempt.incorrectCount} · —{selectedResultAttempt.unattemptedCount}
                              </span>
                            </div>
                            <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700">
                              <span className="text-[10px] text-neutral-500 block">{t('মোট সময়', 'Time Taken')}</span>
                              <span className="font-mono font-bold text-neutral-900 dark:text-white tabular-nums">
                                {formatDurationSeconds(selectedResultAttempt.timeTakenSeconds)}
                              </span>
                            </div>
                            <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700">
                              <span className="text-[10px] text-neutral-500 block">{t('প্রশ্নপ্রতি গড় সময়', 'Avg Time / Question')}</span>
                              <span className="font-mono font-bold text-[#FF9933] tabular-nums">
                                {avgSecPerQ !== null ? `${avgSecPerQ}s` : '—'}
                              </span>
                            </div>
                            <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700">
                              <span className="text-[10px] text-neutral-500 block">{t('সংশোধন ইতিহাস', 'Result Revisions')}</span>
                              <span className="font-mono font-bold text-neutral-900 dark:text-white tabular-nums">
                                {selectedResultAttempt.resultRevisions?.length || 0}
                              </span>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Topic Breakdown */}
                      {selectedResultAttempt.topicPerformance && selectedResultAttempt.topicPerformance.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {selectedResultAttempt.topicPerformance.map(tp => {
                            const pct = tp.total > 0 ? Math.max(0, Math.min(100, Math.round((tp.score / tp.total) * 100))) : 0;
                            return (
                              <span
                                key={tp.topic}
                                className="px-2.5 py-1 rounded-lg bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-[11px] font-semibold tabular-nums"
                              >
                                {tp.topic}: <strong className="text-[#FF9933]">{pct}%</strong> ({tp.score}/{tp.total})
                              </span>
                            );
                          })}
                        </div>
                      )}

                      {selectedResultAttempt.questionSnapshots && selectedResultAttempt.questionSnapshots.length > 0 ? (
                        <div className="space-y-3">
                          {selectedResultAttempt.questionSnapshots.map((q, qi) => {
                            const given = selectedResultAttempt.answers?.[q.id];
                            const mGrade = selectedResultAttempt.manualGrades?.[q.id];
                            const correctOpt = q.options?.find(o => o.id === q.correctOptionId);
                            const isUnattempted = given === undefined || given === '' || (Array.isArray(given) && given.length === 0);
                            const givenStr = Array.isArray(given)
                              ? given.join(', ')
                              : !isUnattempted
                              ? String(q.options?.find(o => o.id === String(given))?.text || given)
                              : t('উত্তর দেওয়া হয়নি', 'Not answered');
                            return (
                              <div
                                key={q.id}
                                className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/40 space-y-2 text-xs"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-[#FF9933]">
                                    Q{qi + 1} · {q.topic} ({q.marks}m)
                                  </span>
                                  {mGrade ? (
                                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                      Awarded: {mGrade.marksAwarded}/{q.marks}
                                    </span>
                                  ) : isUnattempted ? (
                                    <span className="font-mono text-[11px] text-neutral-500">Skipped</span>
                                  ) : null}
                                </div>
                                <p className="font-semibold text-neutral-900 dark:text-white">
                                  {t(q.questionTextBn || q.questionText, q.questionText)}
                                </p>
                                <p className="text-neutral-600 dark:text-neutral-300">
                                  <strong>{t('আপনার উত্তর:', 'Your Answer:')}</strong> {givenStr}
                                </p>
                                {q.type !== 'short_answer' && (
                                  <p className="text-emerald-700 dark:text-emerald-300">
                                    <strong>{t('সঠিক উত্তর:', 'Correct Answer:')}</strong>{' '}
                                    {correctOpt
                                      ? t(correctOpt.textBn || correctOpt.text, correctOpt.text)
                                      : q.numericalAnswer !== undefined
                                      ? String(q.numericalAnswer)
                                      : q.trueFalseAnswer !== undefined
                                      ? String(q.trueFalseAnswer)
                                      : q.correctOptionIds?.join(', ') || '—'}
                                  </p>
                                )}
                                {mGrade?.feedback && (
                                  <p className="text-purple-700 dark:text-purple-300 bg-purple-500/10 p-2 rounded-lg">
                                    <strong>{t('শিক্ষকের মন্তব্য:', 'Evaluator Note:')}</strong> {mGrade.feedback}
                                  </p>
                                )}
                                {(q.explanationEn || q.explanationBn) && (
                                  <p className="text-neutral-600 dark:text-neutral-400 bg-white dark:bg-neutral-900 p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800">
                                    <strong>{t('ব্যাখ্যা:', 'Explanation:')}</strong>{' '}
                                    {t(q.explanationBn || q.explanationEn, q.explanationEn)}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">
                          {t('এই পরীক্ষার সমাধান বা প্রশ্ন স্ন্যাপশট এখনো প্রকাশিত নয়।', 'Question solutions are hidden or not snapshot-recorded for this attempt.')}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* 10. DEDICATED READ-ONLY ATTENDANCE SECTION */}
        {currentSection === 'attendance' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-xl font-black text-neutral-900 dark:text-white">
                {t('উপস্থিতির বিবরণ', 'Class Attendance Records')}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                {t('শিক্ষকদের দ্বারা রেকর্ডকৃত ব্যাচ ও লাইভ ক্লাসের উপস্থিতি (Read-Only)', 'Teacher-verified attendance log across batches & live sessions')}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800">
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">{t('মোট হার', 'Overall Rate')}</p>
                <p className="text-2xl font-black text-[#FF9933] tabular-nums mt-1">
                  {attendancePercent !== null ? `${attendancePercent}%` : '—'}
                </p>
              </div>
              <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800">
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">{t('উপস্থিত', 'Present')}</p>
                <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">
                  {attendanceSummary?.presentCount || 0}
                </p>
              </div>
              <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800">
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">{t('দেরি', 'Late')}</p>
                <p className="text-2xl font-black text-amber-600 dark:text-amber-400 tabular-nums mt-1">
                  {attendanceSummary?.lateCount || 0}
                </p>
              </div>
              <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800">
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">{t('অনুপস্থিত', 'Absent')}</p>
                <p className="text-2xl font-black text-red-600 dark:text-red-400 tabular-nums mt-1">
                  {attendanceSummary?.absentCount || 0}
                </p>
              </div>
              <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800">
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">{t('ছুটি অনুমোদিত', 'Excused')}</p>
                <p className="text-2xl font-black text-blue-600 dark:text-blue-400 tabular-nums mt-1">
                  {attendanceSummary?.excusedCount || 0}
                </p>
              </div>
            </div>

            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
              {attendanceRecords.length === 0 ? (
                <div className="p-8 text-center text-xs text-neutral-500 dark:text-neutral-400">
                  {t('এখনো কোনো উপস্থিতি রেকর্ড করা হয়নি।', 'No attendance sessions recorded yet.')}
                </div>
              ) : (
                <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {attendanceRecords.map(rec => {
                    const entry = rec.entries.find(en => en.studentId === user?.id);
                    const st = entry?.status || 'present';
                    return (
                      <div key={rec.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="font-bold text-neutral-900 dark:text-white">
                            {rec.topic || rec.batchName || rec.batchId}
                          </p>
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-mono">
                            {rec.date} · {rec.batchName || rec.batchId} {entry?.remarks ? `· ${entry.remarks}` : ''}
                          </p>
                        </div>
                        <span
                          className={`uppercase font-extrabold text-[11px] ${
                            st === 'present'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : st === 'late'
                              ? 'text-amber-600 dark:text-amber-400'
                              : st === 'excused'
                              ? 'text-blue-600 dark:text-blue-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {st}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 11. QUESTION BANK (REAL SERVER-BACKED PRACTICE) */}
        {currentSection === 'qbank' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-xl font-black text-neutral-900 dark:text-white">
                {t('অধ্যায়ভিত্তিক প্র্যাকটিস প্রশ্নব্যাঙ্ক', 'Interactive Practice & Question Bank')}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                {t('সার্ভার-যাচাইকৃত উত্তর, বুকমার্ক ও ভুল প্রশ্নের তালিকা (ওয়েব ও অ্যাপে সিঙ্কড)', 'Filter by program, difficulty or question type with real-time server answer verification')}
              </p>
            </div>
            <MobilePracticeTab programs={programs} classes={classes} />
          </div>
        )}

        {/* 12. PHYSICS TOOLS */}
        {currentSection === 'tools' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-xl font-black text-neutral-900 dark:text-white">
                {t('ফিজিক্স টুলস, ফর্মুলা ব্যাঙ্ক ও ক্যালকুলেটর', 'Physics Formula Bank & Solvers')}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                {t('সূত্র সন্ধান, একক রূপান্তর ও গাণিতিক সমীকরণের সমাধান', 'Interactive formulas, unit conversion, and equation solvers')}
              </p>
            </div>
            <PhysicsTools
              onOpenCourse={(courseId, lessonId) => setActiveCourseView({ courseId, lessonId })}
              onPracticeTopic={() => setCurrentSection('qbank')}
              onOpenExam={examId => {
                const found = exams.find(e => e.id === examId);
                if (found) setActiveExam(found);
                else setCurrentSection('exams');
              }}
            />
          </div>
        )}

        {/* 13. DEDICATED NOTIFICATIONS CENTER */}
        {currentSection === 'notifications' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="text-xl font-black text-neutral-900 dark:text-white">
                  {t('নোটিফিকেশন ও ঘোষণা কেন্দ্র', 'Notifications & Announcements Center')}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  {t('ওয়েব ও মোবাইল অ্যাপে পঠিত অবস্থা তাৎক্ষণিকভাবে সিঙ্ক হয়', 'Categorized alerts synced in real time across Student Website & Mobile App')}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setShowNotifPrefs(v => !v)}
                  className={`px-3 py-1.5 rounded-xl border font-bold ${
                    showNotifPrefs
                      ? 'bg-[#111111] dark:bg-white text-white dark:text-black border-neutral-900 dark:border-white'
                      : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200'
                  }`}
                >
                  {showNotifPrefs ? t('তালিকায় ফিরে যান', 'Back to Inbox') : t('পছন্দ ও ডিভাইস সেটিংস', 'Preferences & Devices')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNotifOnlyUnread(v => !v);
                    setNotifPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-xl border font-bold ${
                    notifOnlyUnread
                      ? 'bg-[#FF9933] text-black border-[#FF9933]'
                      : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200'
                  }`}
                >
                  {t('শুধু অপঠিত', 'Unread Only')} ({unreadNotifCount})
                </button>
                {unreadNotifCount > 0 && (
                  <button
                    type="button"
                    onClick={() => handleMarkNotificationRead({ all: true, read: true })}
                    className="px-3 py-1.5 rounded-xl bg-neutral-900 dark:bg-neutral-800 text-white font-bold flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5 text-[#FF9933]" />
                    <span>{t('সব পঠিত করুন', 'Mark All Read')}</span>
                  </button>
                )}
              </div>
            </div>

            {showNotifPrefs ? (
              <NotificationPreferencesPanel platform="web" onToast={showToast} />
            ) : (
              <>
                {/* Category Filter Tabs & Search */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {[
                      { id: 'all', label: t('সকল', 'All') },
                      { id: 'academic', label: t('একাডেমিক', 'Academic') },
                      { id: 'live_class', label: t('লাইভ ক্লাস', 'Live Classes') },
                      { id: 'enrollment', label: t('ব্যাচ ও এনরোলমেন্ট', 'Enrollments') },
                      { id: 'commerce', label: t('পেমেন্ট ও ইনভয়েস', 'Payments') },
                      { id: 'administrative', label: t('ঘোষণা', 'Announcements') }
                    ].map(cat => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setNotifCategoryFilter(cat.id);
                          setNotifPage(1);
                        }}
                        className={`px-3 py-1.5 rounded-xl border font-bold ${
                          notifCategoryFilter === cat.id
                            ? 'bg-[#FF9933] text-black border-[#FF9933]'
                            : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={notifSearch}
                      onChange={e => {
                        setNotifSearch(e.target.value);
                        setNotifPage(1);
                      }}
                      placeholder={t('নোটিফিকেশন খুঁজুন...', 'Search notifications...')}
                      className="w-full pl-8 pr-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-xs"
                    />
                  </div>
                </div>

                {(() => {
                  const q = notifSearch.trim().toLowerCase();
                  const filtered = effectiveNotifications.filter(n => {
                    if (notifOnlyUnread && n.read) return false;
                    const resolvedCat =
                      n.category ||
                      (n.type === 'live' || n.type === 'live_class'
                        ? 'live_class'
                        : n.type === 'payment'
                        ? 'commerce'
                        : n.type === 'enrollment'
                        ? 'enrollment'
                        : n.type === 'announcement'
                        ? 'administrative'
                        : 'academic');
                    if (notifCategoryFilter !== 'all' && resolvedCat !== notifCategoryFilter) return false;
                    if (!q) return true;
                    return (
                      (n.title || '').toLowerCase().includes(q) ||
                      (n.titleBn || '').toLowerCase().includes(q) ||
                      (n.message || '').toLowerCase().includes(q) ||
                      (n.messageBn || '').toLowerCase().includes(q)
                    );
                  });

                  const pageSize = 12;
                  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
                  const safePage = Math.min(notifPage, totalPages);
                  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

                  if (filtered.length === 0) {
                    return (
                      <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-8 text-center text-xs text-neutral-500 dark:text-neutral-400">
                        {t('নির্বাচিত ফিল্টারে কোনো নোটিফিকেশন নেই।', 'No notifications match your current filter.')}
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-3">
                      {paged.map(n => (
                        <div
                          key={n.id}
                          className={`p-4 rounded-2xl border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                            n.isEmergency
                              ? 'bg-red-50/60 dark:bg-red-950/20 border-red-400/60'
                              : n.read
                              ? 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800'
                              : 'bg-orange-50/50 dark:bg-orange-950/20 border-[#FF9933]/50'
                          }`}
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                              <span className="uppercase text-[#FF9933]">{n.category || n.type}</span>
                              {n.isEmergency && (
                                <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[9px] uppercase">
                                  Emergency
                                </span>
                              )}
                              {!n.read && (
                                <span className="text-emerald-600 dark:text-emerald-400">· {t('নতুন', 'Unread')}</span>
                              )}
                              <span className="text-neutral-400 font-mono">
                                {formatDateTimeInTz(n.publishedAt || n.createdAt, studentTz)}
                              </span>
                            </div>
                            <h4 className="text-sm font-bold text-neutral-900 dark:text-white">
                              {t(n.titleBn || n.title, n.title)}
                            </h4>
                            <p className="text-xs text-neutral-600 dark:text-neutral-300">
                              {t(n.messageBn || n.message, n.message)}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs">
                            <button
                              type="button"
                              onClick={() => handleOpenNotificationDeepLink(n)}
                              className="px-3 py-1.5 rounded-xl bg-[#FF9933] text-black font-bold"
                            >
                              {t('খুলুন', 'Open')}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMarkNotificationRead({ notificationId: n.id, read: !n.read })}
                              className="px-2.5 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 font-bold text-neutral-700 dark:text-neutral-200"
                            >
                              {n.read ? t('অপঠিত করুন', 'Mark Unread') : t('পঠিত', 'Mark Read')}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDismissNotification(n.id)}
                              className="px-2.5 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-800 text-neutral-500 font-bold"
                              title="Dismiss"
                            >
                              ✕
                            </button>
                          </div>
                        </div>
                      ))}

                      {totalPages > 1 && (
                        <div className="flex items-center justify-between pt-2 text-xs">
                          <span className="text-neutral-500">
                            Page {safePage} / {totalPages} ({filtered.length} total)
                          </span>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={safePage <= 1}
                              onClick={() => setNotifPage(p => Math.max(1, p - 1))}
                              className="px-3 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 disabled:opacity-40 font-bold"
                            >
                              Prev
                            </button>
                            <button
                              type="button"
                              disabled={safePage >= totalPages}
                              onClick={() => setNotifPage(p => Math.min(totalPages, p + 1))}
                              className="px-3 py-1 rounded-lg border border-neutral-300 dark:border-neutral-700 disabled:opacity-40 font-bold"
                            >
                              Next
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </>
            )}
          </div>
        )}

        {/* 14. PAYMENTS, PURCHASES & OFFICIAL INVOICES */}
        {currentSection === 'payments' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-xl font-black text-neutral-900 dark:text-white">
                {t('আমার ক্রয়, এনরোলমেন্ট ও ইনভয়েস', 'My Purchases, Enrollments & Official Receipts')}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                {t('অর্ডার স্ট্যাটাস, পেন্ডিং পেমেন্ট পুনরায় চেষ্টা, রিফান্ড এবং অফিসিয়াল ইনভয়েস দেখুন', 'Track order & payment status, retry or cancel pending orders, view refunds & official invoices')}
              </p>
            </div>

            {/* Enrollment Status Overview */}
            {studentEnrollments.length > 0 && (
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-neutral-800 dark:text-neutral-200">
                  {t('সক্রিয় ও পেন্ডিং এনরোলমেন্টসমূহ', 'Enrollment Access Records')}
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {studentEnrollments.map(enr => {
                    const matchedCourse = courses.find(c => c.id === enr.courseId);
                    const badgeColor =
                      enr.status === 'active' || enr.status === 'completed'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : enr.status === 'pending'
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                        : 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300';
                    return (
                      <div key={enr.id} className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 text-xs flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-neutral-900 dark:text-white truncate">
                            {matchedCourse ? t(matchedCourse.titleBn || matchedCourse.title, matchedCourse.title) : enr.courseId}
                          </p>
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                            {enr.batchName ? `${enr.batchName} · ` : ''}{enr.source || 'paid'} · {enr.enrolledAt.split('T')[0]}
                            {enr.expiresAt ? ` → Exp ${enr.expiresAt.split('T')[0]}` : ''}
                          </p>
                        </div>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase shrink-0 ${badgeColor}`}>
                          {enr.status}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
              <h4 className="text-xs font-bold text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-[#FF9933]" />
                <span>{t('ডিসকাউন্ট কুপন যাচাই করুন', 'Validate Discount Coupon')}</span>
              </h4>
              <div className="flex gap-2 max-w-md">
                <input
                  type="text"
                  value={couponInput}
                  onChange={e => setCouponInput(e.target.value)}
                  placeholder="Enter coupon code"
                  className="flex-1 px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-xs uppercase font-mono focus:outline-none focus:border-[#FF9933]"
                />
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  className="px-4 py-2 bg-[#FF9933] text-black font-bold text-xs rounded-xl hover:bg-[#ffaa55]"
                >
                  {t('যাচাই', 'Check')}
                </button>
              </div>
              {couponMessage && <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">{couponMessage}</p>}
            </div>

            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
              <div className="p-4 border-b border-neutral-100 dark:border-neutral-800 font-bold text-xs text-neutral-900 dark:text-white flex items-center justify-between">
                <span>{t('আমার অর্ডার ও পেমেন্ট লেজার', 'My Purchases & Orders')}</span>
                <span className="font-mono text-neutral-500">{orders.length} orders</span>
              </div>
              {orders.length === 0 ? (
                <div className="p-8 text-center text-xs text-neutral-500 dark:text-neutral-400">
                  {t('কোনো পেমেন্ট অর্ডার নেই।', 'No purchase records found.')}
                </div>
              ) : (
                <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {orders.map(ord => {
                    const isUnpaidPending = ['pending', 'initiated', 'failed'].includes(ord.status);
                    const statusStyle =
                      ord.status === 'completed'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : ord.status === 'refunded' || ord.status === 'partially_refunded'
                        ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300'
                        : ord.status === 'cancelled' || ord.status === 'expired' || ord.status === 'failed'
                        ? 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300';

                    return (
                      <div key={ord.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-neutral-900 dark:text-white">{ord.courseTitle}</span>
                            {ord.batchName && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300">
                                {ord.batchName}
                              </span>
                            )}
                            <span className={`px-2 py-0.5 rounded font-black uppercase text-[10px] ${statusStyle}`}>
                              {ord.status}
                            </span>
                            {ord.paymentStatus && ord.paymentStatus !== ord.status && (
                              <span className="text-[10px] font-mono text-neutral-500 uppercase">
                                pay: {ord.paymentStatus}
                              </span>
                            )}
                          </div>
                          <p className="text-neutral-500 dark:text-neutral-400 font-mono text-[11px]">
                            Inv: {ord.invoiceNumber} · Ref: {ord.transactionId} · {ord.paymentMethod} · {ord.createdAt.split('T')[0]}
                          </p>
                          {(ord.refundedAmount ?? 0) > 0 && (
                            <p className="text-[11px] font-bold text-purple-600 dark:text-purple-400 tabular-nums">
                              {t(`রিফান্ড হয়েছে: ₹${ord.refundedAmount}`, `Refunded: ₹${ord.refundedAmount}`)}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                          <div className="text-right font-mono tabular-nums mr-1">
                            <span className="text-base font-black text-neutral-900 dark:text-white">₹{ord.amount}</span>
                            {ord.discountAmount > 0 && (
                              <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">Saved ₹{ord.discountAmount}</p>
                            )}
                            {(ord.taxAmount ?? 0) > 0 && (
                              <p className="text-[10px] text-neutral-500">Tax ₹{ord.taxAmount}</p>
                            )}
                          </div>

                          {isUnpaidPending && (
                            <>
                              <button
                                type="button"
                                disabled={orderActionBusyId === ord.id}
                                onClick={() => handleRetryOrder(ord.id)}
                                className="px-3 py-1.5 rounded-xl bg-[#FF9933] text-black text-xs font-extrabold hover:bg-[#ffaa55] disabled:opacity-50"
                              >
                                {t('পুনরায় চেষ্টা', 'Retry')}
                              </button>
                              <button
                                type="button"
                                disabled={orderActionBusyId === ord.id}
                                onClick={() => setConfirmCancelOrder(ord)}
                                className="px-3 py-1.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-bold"
                              >
                                {t('বাতিল', 'Cancel')}
                              </button>
                            </>
                          )}

                          <button
                            type="button"
                            onClick={() => handleOpenInvoiceForOrder(ord)}
                            className="px-3 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 text-xs font-bold hover:border-[#FF9933] flex items-center gap-1"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{t('ইনভয়েস', 'Invoice')}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Refund Records Section */}
            {studentRefunds.length > 0 && (
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
                <div className="p-4 border-b border-neutral-100 dark:border-neutral-800 font-bold text-xs text-neutral-900 dark:text-white">
                  {t('রিফান্ড ইতিহাস', 'Refund Ledger')}
                </div>
                <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {studentRefunds.map(rf => (
                    <div key={rf.id} className="p-4 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-bold text-neutral-900 dark:text-white">
                          {rf.refundType === 'partial' ? t('আংশিক রিফান্ড', 'Partial Refund') : t('সম্পূর্ণ রিফান্ড', 'Full Refund')} · {rf.reason}
                        </p>
                        <p className="text-[11px] font-mono text-neutral-500">
                          {rf.id} · Policy: {rf.accessPolicyApplied} · {rf.createdAt.split('T')[0]}
                        </p>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <span className="font-black text-purple-600 dark:text-purple-400">₹{rf.amount}</span>
                        <p className="text-[10px] uppercase text-neutral-500">{rf.status}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 15. PROFILE, ACADEMIC INFO, EMAIL OTP & SESSIONS */}
        {currentSection === 'profile' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-xl font-black text-neutral-900 dark:text-white">
                {t('শিক্ষার্থী প্রোফাইল ও নিরাপত্তা', 'Student Profile & Account Security')}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                {t('ছবি, একাডেমিক প্রোফাইল, ইমেল যাচাই ও লগইন সেশন নিয়ন্ত্রণ করুন', 'Update avatar, contact & academic details, verify email OTP & manage devices')}
              </p>
            </div>

            {/* Avatar & Email OTP Verification */}
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-[#FF9933] text-black font-black text-2xl flex items-center justify-center shrink-0 overflow-hidden border border-neutral-200 dark:border-neutral-700">
                  {user?.avatar ? (
                    <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                  ) : (
                    user?.name.charAt(0) || 'S'
                  )}
                </div>
                <div className="space-y-1.5 text-xs">
                  <p className="font-bold text-neutral-900 dark:text-white">{user?.name}</p>
                  <p className="text-neutral-500 dark:text-neutral-400">{user?.email}</p>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 hover:border-[#FF9933] font-bold text-neutral-800 dark:text-neutral-200 cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#FF9933]" />
                    <span>{uploadingAvatar ? t('আপলোড হচ্ছে...', 'Uploading...') : t('ছবি পরিবর্তন করুন', 'Upload Avatar')}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async e => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setUploadingAvatar(true);
                        try {
                          const up = await api.uploadFile(file, { visibility: 'public' });
                          if (up?.asset?.url) {
                            await api.updateProfile({ avatar: up.asset.url });
                            await refreshUser();
                            showToast(t('প্রোফাইল ছবি আপডেট হয়েছে!', 'Avatar updated!'));
                          }
                        } catch {
                          showToast(t('ছবি আপলোড ব্যর্থ হয়েছে।', 'Avatar upload failed.'));
                        } finally {
                          setUploadingAvatar(false);
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-neutral-800 dark:text-neutral-200">
                    {t('ইমেল যাচাইকরণ স্ট্যাটাস', 'Email Verification')}
                  </span>
                  <span className={`font-extrabold ${user?.emailVerified ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                    {user?.emailVerified ? t('যাচাইকৃত ✓', 'Verified ✓') : t('অযাচাইকৃত', 'Not Verified')}
                  </span>
                </div>

                {!user?.emailVerified && (
                  <div className="space-y-2">
                    {!otpChallengeSent ? (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const res = await api.requestEmailVerifyOtp();
                            setOtpChallengeSent(true);
                            setOtpPreview(res.devOtpPreview || null);
                            showToast(res.message || t('OTP পাঠানো হয়েছে।', 'Verification OTP sent.'));
                          } catch (err) {
                            showToast(err instanceof Error ? err.message : 'Failed to request OTP');
                          }
                        }}
                        className="px-3.5 py-2 rounded-xl bg-[#FF9933] text-black font-bold text-xs"
                      >
                        {t('ভেরিফিকেশন OTP পাঠান', 'Send Email Verify OTP')}
                      </button>
                    ) : (
                      <div className="space-y-2">
                        {otpPreview && (
                          <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300">
                            OTP Preview: {otpPreview}
                          </p>
                        )}
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={otpInput}
                            onChange={e => setOtpInput(e.target.value)}
                            placeholder="Enter 6-digit OTP"
                            className="flex-1 px-3 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white font-mono"
                          />
                          <button
                            type="button"
                            disabled={verifyingEmail}
                            onClick={async () => {
                              if (!otpInput.trim()) return;
                              setVerifyingEmail(true);
                              try {
                                await api.confirmEmailVerifyOtp(otpInput.trim());
                                await refreshUser();
                                setOtpChallengeSent(false);
                                setOtpInput('');
                                showToast(t('ইমেল সফলভাবে যাচাই হয়েছে!', 'Email verified!'));
                              } catch (err) {
                                showToast(err instanceof Error ? err.message : 'Invalid OTP');
                              } finally {
                                setVerifyingEmail(false);
                              }
                            }}
                            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white font-bold"
                          >
                            {t('যাচাই', 'Confirm')}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Read-only Academic Summary + Editable Profile Form */}
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-6">
              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-neutral-500 dark:text-neutral-400 block">{t('এনরোলড প্রোগ্রাম', 'Enrolled Programs')}</span>
                  <span className="font-bold text-neutral-900 dark:text-white">
                    {enrolledPrograms.length > 0 ? enrolledPrograms.map(p => p.name).join(', ') : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-500 dark:text-neutral-400 block">{t('বর্তমান ব্যাচ', 'Assigned Batch')}</span>
                  <span className="font-bold text-neutral-900 dark:text-white">
                    {user?.currentBatchName || enrolledBatches[0]?.name || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-500 dark:text-neutral-400 block">{t('সক্রিয় কোর্স', 'Active Courses')}</span>
                  <span className="font-bold text-[#FF9933] tabular-nums">{enrolledCourses.length}</span>
                </div>
              </div>

              {profileSaved && (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold rounded-xl flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{t('প্রোফাইল সফলভাবে সংরক্ষিত হয়েছে!', 'Profile updated successfully!')}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                    {t('শিক্ষার্থীর পুরো নাম', 'Full Name')}
                  </label>
                  <input
                    type="text"
                    value={editName}
                    onChange={e => setEditName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:border-[#FF9933]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                    {t('মোবাইল নম্বর', 'Phone Number')}
                  </label>
                  <input
                    type="tel"
                    value={editPhone}
                    onChange={e => setEditPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:border-[#FF9933]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                    {t('বিদ্যালয়ের নাম', 'School / Institution')}
                  </label>
                  <input
                    type="text"
                    value={editSchool}
                    onChange={e => setEditSchool(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:border-[#FF9933]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                    {t('শহর / জেলা', 'City / District')}
                  </label>
                  <input
                    type="text"
                    value={editCity}
                    onChange={e => setEditCity(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:border-[#FF9933]"
                  />
                </div>

                {boards.length > 0 && (
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                      {t('বোর্ড', 'Academic Board')}
                    </label>
                    <select
                      value={editBoardId}
                      onChange={e => setEditBoardId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:border-[#FF9933]"
                    >
                      <option value="">{t('বোর্ড নির্বাচন...', 'Select Board...')}</option>
                      {boards.filter(b => b.active !== false).map(b => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                  </div>
                )}

                {mediums.length > 0 && (
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                      {t('মাধ্যম', 'Medium')}
                    </label>
                    <select
                      value={editMediumId}
                      onChange={e => setEditMediumId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:border-[#FF9933]"
                    >
                      <option value="">{t('মাধ্যম নির্বাচন...', 'Select Medium...')}</option>
                      {mediums.filter(m => m.active !== false).map(m => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>
                  </div>
                )}

                {classes.length > 0 && (
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                      {t('শ্রেণী', 'Class')}
                    </label>
                    <select
                      value={editClassId}
                      onChange={e => setEditClassId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:border-[#FF9933]"
                    >
                      <option value="">{t('শ্রেণী নির্বাচন...', 'Select Class...')}</option>
                      {classes.filter(c => c.active !== false).map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                    {t('পছন্দের প্ল্যাটফর্ম ভাষা (ওয়েব ও মোবাইল সিঙ্ক)', 'Preferred Account Language (Synced Web & Mobile)')}
                  </label>
                  <select
                    value={lang}
                    onChange={e => {
                      setLanguage(e.target.value, 'web');
                      showToast(t('ভাষার পছন্দ সংরক্ষিত ও সিঙ্ক হয়েছে।', 'Language preference saved across Web & Mobile.'));
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:border-[#FF9933]"
                  >
                    {languages.filter(l => l.active).map(l => (
                      <option key={l.code} value={l.code}>
                        {l.nativeName} ({l.name})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 flex justify-end">
                <button
                  type="button"
                  disabled={savingProfile}
                  onClick={async () => {
                    if (!user?.id) return;
                    setSavingProfile(true);
                    try {
                      await api.updateProfile({
                        name: editName.trim(),
                        phone: editPhone.trim(),
                        school: editSchool.trim(),
                        city: editCity.trim(),
                        boardId: editBoardId || undefined,
                        mediumId: editMediumId || undefined,
                        classId: editClassId || undefined
                      });
                      await refreshUser();
                      setProfileSaved(true);
                      showToast(t('প্রোফাইল সংরক্ষিত হয়েছে!', 'Profile updated!'));
                      setTimeout(() => setProfileSaved(false), 3000);
                    } catch (err) {
                      showToast(err instanceof Error ? err.message : 'Failed to update profile.');
                    } finally {
                      setSavingProfile(false);
                    }
                  }}
                  className="px-6 py-2.5 bg-[#FF9933] text-black font-bold text-xs rounded-xl hover:bg-[#ffaa55] disabled:opacity-50"
                >
                  {savingProfile ? t('সংরক্ষণ হচ্ছে...', 'Saving...') : t('পরিবর্তন সংরক্ষণ করুন', 'Save Changes')}
                </button>
              </div>
            </div>

            {/* Notification Preferences & Registered Devices */}
            <NotificationPreferencesPanel platform="web" onToast={showToast} />

            {/* Password Security */}
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#FF9933]" />
                <h4 className="text-sm font-black text-neutral-900 dark:text-white">
                  {t('পাসওয়ার্ড পরিবর্তন', 'Change Password')}
                </h4>
              </div>
              {pwFeedback && (
                <div
                  className={`p-3 rounded-xl text-xs font-bold border ${
                    pwFeedback.type === 'success'
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                      : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
                  }`}
                >
                  {pwFeedback.text}
                </div>
              )}
              <form
                onSubmit={async e => {
                  e.preventDefault();
                  setPwFeedback(null);
                  if (newPassword.length < 6) {
                    setPwFeedback({ type: 'error', text: t('নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।', 'Password min 6 chars.') });
                    return;
                  }
                  if (newPassword !== confirmNewPassword) {
                    setPwFeedback({ type: 'error', text: t('পাসওয়ার্ড মেলেনি।', 'Passwords do not match.') });
                    return;
                  }
                  setPwSaving(true);
                  try {
                    const res = await api.changePassword(currentPassword, newPassword, revokeOthersOnPwChange);
                    setPwFeedback({ type: 'success', text: res.message || t('পাসওয়ার্ড আপডেট হয়েছে।', 'Password updated.') });
                    setCurrentPassword('');
                    setNewPassword('');
                    setConfirmNewPassword('');
                    if (revokeOthersOnPwChange) loadSessions();
                  } catch (err) {
                    setPwFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Failed to update password.' });
                  } finally {
                    setPwSaving(false);
                  }
                }}
                className="space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={e => setCurrentPassword(e.target.value)}
                    placeholder={t('বর্তমান পাসওয়ার্ড', 'Current Password')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    placeholder={t('নতুন পাসওয়ার্ড', 'New Password')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmNewPassword}
                    onChange={e => setConfirmNewPassword(e.target.value)}
                    placeholder={t('পুনরায় লিখুন', 'Confirm Password')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm"
                  />
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={revokeOthersOnPwChange}
                      onChange={e => setRevokeOthersOnPwChange(e.target.checked)}
                      className="accent-[#FF9933]"
                    />
                    <span>{t('অন্যান্য ডিভাইস সাইন আউট করুন', 'Sign out other devices')}</span>
                  </label>
                  <button
                    type="submit"
                    disabled={pwSaving}
                    className="px-5 py-2.5 bg-neutral-900 dark:bg-[#FF9933] text-white dark:text-black font-bold text-xs rounded-xl disabled:opacity-50"
                  >
                    {pwSaving ? t('আপডেট হচ্ছে...', 'Updating...') : t('পাসওয়ার্ড পরিবর্তন করুন', 'Update Password')}
                  </button>
                </div>
              </form>
            </div>

            {/* Active Sessions */}
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Monitor className="w-4 h-4 text-[#FF9933]" />
                  <h4 className="text-sm font-black text-neutral-900 dark:text-white">
                    {t('সক্রিয় লগইন সেশন ও ডিভাইস', 'Active Sessions & Devices')}
                  </h4>
                </div>
                <button type="button" onClick={loadSessions} className="text-xs font-bold text-[#FF9933] hover:underline">
                  {t('রিফ্রেশ', 'Refresh')}
                </button>
              </div>
              {loadingSessions ? (
                <p className="text-xs text-neutral-400">{t('লোড হচ্ছে...', 'Loading...')}</p>
              ) : activeSessions.length === 0 ? (
                <p className="text-xs text-neutral-400">{t('কোনো সক্রিয় সেশন নেই।', 'No active sessions found.')}</p>
              ) : (
                <div className="space-y-2.5">
                  {activeSessions.map(sess => (
                    <div
                      key={sess.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-neutral-900 dark:text-white truncate">{sess.deviceLabel}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-neutral-200 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-200 font-bold uppercase">
                            {sess.portal}
                          </span>
                          {sess.isCurrent && (
                            <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold">
                              {t('বর্তমান ডিভাইস', 'Current Device')}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-mono">
                          IP: {sess.ipAddress} · Last active: {new Date(sess.lastSeenAt).toLocaleString()}
                        </p>
                      </div>
                      {!sess.isCurrent && (
                        <button
                          type="button"
                          disabled={revokingSessionId === sess.id}
                          onClick={async () => {
                            setRevokingSessionId(sess.id);
                            try {
                              await api.revokeSession(sess.id);
                              await loadSessions();
                              showToast(t('ডিভাইস সাইন-আউট হয়েছে।', 'Session revoked.'));
                            } catch (err) {
                              showToast(err instanceof Error ? err.message : 'Failed to revoke.');
                            } finally {
                              setRevokingSessionId(null);
                            }
                          }}
                          className="px-3 py-1.5 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800 font-bold text-[11px] flex items-center gap-1.5 shrink-0"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>{revokingSessionId === sess.id ? '...' : t('লগআউট করান', 'Revoke')}</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Live Class Detail & Verified Room Modal */}
      {selectedLiveDetail && (
        <LiveClassDetailModal
          liveClassId={selectedLiveDetail.id}
          initialClass={selectedLiveDetail}
          batches={batches}
          courses={courses}
          timezone={studentTz}
          onClose={() => setSelectedLiveDetail(null)}
          onWatchRecording={(recId, fallbackUrl) => {
            setSelectedLiveDetail(null);
            const matched = recordedClasses.find(r => r.id === recId) || ({
              id: recId,
              title: selectedLiveDetail.title,
              titleBn: selectedLiveDetail.titleBn || selectedLiveDetail.title,
              subject: selectedLiveDetail.subject || 'Physics',
              chapter: selectedLiveDetail.chapter,
              chapterBn: selectedLiveDetail.chapterBn || selectedLiveDetail.chapter,
              durationMinutes: selectedLiveDetail.durationMinutes,
              videoUrl: fallbackUrl || '',
              thumbnail: '',
              views: 1,
              notesAvailable: false,
              summaryBn: selectedLiveDetail.chapterBn || selectedLiveDetail.chapter,
              courseId: selectedLiveDetail.courseId,
              batchId: selectedLiveDetail.batchId
            } as RecordedClass);
            setActiveVideo(matched);
          }}
          onUpdated={refreshStudentMetrics}
        />
      )}

      {/* Video Player Modal */}
      {activeVideo && (
        <VideoPlayerModal
          recordedClass={activeVideo}
          initialPositionSeconds={progress?.videoPositions?.[activeVideo.id] || 0}
          platform="web"
          playlist={filteredRecordings.length > 0 ? filteredRecordings : enrolledRecordings}
          onSelectRecording={rec => setActiveVideo(rec)}
          onClose={() => {
            setActiveVideo(null);
            refreshStudentMetrics();
          }}
          onMarkCompleted={refreshStudentMetrics}
          onProgressSaved={p => setProgress(p)}
        />
      )}

      {/* Cancel Order Inline Confirm Modal */}
      {confirmCancelOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-sm w-full p-5 border border-neutral-200 dark:border-neutral-800 shadow-2xl space-y-4">
            <h4 className="text-base font-black text-neutral-900 dark:text-white">
              {t('অর্ডার বাতিল করবেন?', 'Cancel Pending Order?')}
            </h4>
            <p className="text-xs text-neutral-600 dark:text-neutral-300">
              {t(
                `অর্ডার ${confirmCancelOrder.invoiceNumber} (₹${confirmCancelOrder.amount}) বাতিল করতে চান?`,
                `Are you sure you want to cancel order ${confirmCancelOrder.invoiceNumber} (₹${confirmCancelOrder.amount})?`
              )}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmCancelOrder(null)}
                className="px-4 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-xs font-bold text-neutral-700 dark:text-neutral-300"
              >
                {t('না', 'Keep Order')}
              </button>
              <button
                type="button"
                disabled={orderActionBusyId === confirmCancelOrder.id}
                onClick={handleConfirmCancelOrder}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-black"
              >
                {t('হ্যাঁ, বাতিল করুন', 'Confirm Cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Official Structured Invoice Modal */}
      {activeInvoiceDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-lg w-full p-6 border border-neutral-200 dark:border-neutral-800 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-neutral-100 dark:border-neutral-800 pb-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-[#FF9933]">
                  {activeInvoiceDetail.issuerName}
                </p>
                <h4 className="text-base font-black text-neutral-900 dark:text-white">
                  {t('অফিসিয়াল ট্যাক্স ও ফি ইনভয়েস', 'Official Fee Invoice')}
                </h4>
                <p className="text-[11px] text-neutral-500">{activeInvoiceDetail.issuerAddress}</p>
                {activeInvoiceDetail.issuerGstin && (
                  <p className="text-[10px] font-mono text-neutral-500">GSTIN / Tax ID: {activeInvoiceDetail.issuerGstin}</p>
                )}
              </div>
              <span className="px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-[10px] font-mono font-black uppercase text-neutral-800 dark:text-neutral-200">
                {activeInvoiceDetail.status}
              </span>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-neutral-500">Invoice Number:</span>
                <span className="font-mono font-bold text-neutral-900 dark:text-white">{activeInvoiceDetail.invoiceNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Issued Date:</span>
                <span className="font-mono text-neutral-800 dark:text-neutral-200">{activeInvoiceDetail.issuedAt.split('T')[0]}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Student:</span>
                <span className="font-bold text-neutral-900 dark:text-white">{activeInvoiceDetail.studentName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Item:</span>
                <span className="font-bold text-neutral-900 dark:text-white text-right max-w-[260px]">
                  {activeInvoiceDetail.courseTitle}
                  {activeInvoiceDetail.batchName ? ` (${activeInvoiceDetail.batchName})` : ''}
                </span>
              </div>
            </div>

            <div className="bg-neutral-50 dark:bg-neutral-800/60 rounded-xl p-3.5 border border-neutral-200 dark:border-neutral-700 space-y-1.5 text-xs font-mono tabular-nums">
              <div className="flex justify-between">
                <span className="text-neutral-500 font-sans">Course / Sale Price:</span>
                <span>₹{activeInvoiceDetail.salePrice ?? activeInvoiceDetail.subtotal}</span>
              </div>
              {(activeInvoiceDetail.discountAmount ?? 0) > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span className="font-sans">Coupon Discount:</span>
                  <span>-₹{activeInvoiceDetail.discountAmount}</span>
                </div>
              )}
              {(activeInvoiceDetail.taxAmount ?? 0) > 0 && (
                <div className="flex justify-between">
                  <span className="text-neutral-500 font-sans">
                    {activeInvoiceDetail.taxName || 'Tax'} ({activeInvoiceDetail.taxPercent || 0}%):
                  </span>
                  <span>₹{activeInvoiceDetail.taxAmount}</span>
                </div>
              )}
              {(activeInvoiceDetail.platformFee ?? 0) > 0 && (
                <div className="flex justify-between">
                  <span className="text-neutral-500 font-sans">Platform Fee:</span>
                  <span>₹{activeInvoiceDetail.platformFee}</span>
                </div>
              )}
              <div className="flex justify-between font-black text-sm text-neutral-900 dark:text-white pt-1.5 border-t border-neutral-200 dark:border-neutral-700">
                <span className="font-sans">Total Payable:</span>
                <span>₹{activeInvoiceDetail.totalAmount}</span>
              </div>
              {(activeInvoiceDetail.refundedAmount ?? 0) > 0 && (
                <div className="flex justify-between font-bold text-purple-600 dark:text-purple-400">
                  <span className="font-sans">Refunded:</span>
                  <span>-₹{activeInvoiceDetail.refundedAmount}</span>
                </div>
              )}
              <div className="flex justify-between text-[11px] text-neutral-500 pt-1">
                <span className="font-sans">Gateway Mode:</span>
                <span className="uppercase">{activeInvoiceDetail.gatewayMode || 'live'}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-bold text-neutral-800 dark:text-neutral-200"
              >
                {t('প্রিন্ট করুন', 'Print')}
              </button>
              <button
                type="button"
                onClick={() => setActiveInvoiceDetail(null)}
                className="px-5 py-2 rounded-xl bg-[#FF9933] text-black text-xs font-extrabold"
              >
                {t('বন্ধ করুন', 'Close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Legacy Invoice Receipt Fallback Modal */}
      {receiptOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-md w-full p-6 border border-neutral-200 dark:border-neutral-800 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-neutral-100 dark:border-neutral-800 pb-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-[#FF9933]">PHYSICS FORWARD</p>
                <h4 className="text-base font-black text-neutral-900 dark:text-white">
                  {t('অফিসিয়াল পেমেন্ট রসিদ', 'Official Fee Receipt')}
                </h4>
              </div>
              <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 uppercase">
                {receiptOrder.status}
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-neutral-500 dark:text-neutral-400">{t('ইনভয়েস নং:', 'Invoice No:')}</span>
                <span className="font-mono font-bold text-neutral-900 dark:text-white">{receiptOrder.invoiceNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500 dark:text-neutral-400">{t('শিক্ষার্থী:', 'Student:')}</span>
                <span className="font-bold text-neutral-900 dark:text-white">{receiptOrder.studentName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500 dark:text-neutral-400">{t('কোর্স:', 'Course:')}</span>
                <span className="font-bold text-neutral-900 dark:text-white text-right max-w-[220px]">{receiptOrder.courseTitle}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500 dark:text-neutral-400">{t('ট্রানজ্যাকশন আইডি:', 'Transaction ID:')}</span>
                <span className="font-mono text-neutral-800 dark:text-neutral-200">{receiptOrder.transactionId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500 dark:text-neutral-400">{t('তারিখ:', 'Date:')}</span>
                <span className="text-neutral-800 dark:text-neutral-200">{receiptOrder.createdAt.split('T')[0]}</span>
              </div>
              <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 flex justify-between items-center font-mono tabular-nums">
                <span className="font-sans font-bold text-neutral-700 dark:text-neutral-300">{t('মোট প্রদত্ত:', 'Amount Paid:')}</span>
                <span className="text-lg font-black text-emerald-700 dark:text-emerald-400">₹{receiptOrder.amount}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-bold text-neutral-800 dark:text-neutral-200"
              >
                {t('প্রিন্ট করুন', 'Print')}
              </button>
              <button
                type="button"
                onClick={() => setReceiptOrder(null)}
                className="px-5 py-2 rounded-xl bg-[#FF9933] text-black text-xs font-extrabold"
              >
                {t('বন্ধ করুন', 'Close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Non-blocking Toast */}
      {dashboardToast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-neutral-900 text-white text-xs font-bold shadow-xl border border-neutral-700 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#FF9933]" />
          <span>{dashboardToast}</span>
        </div>
      )}
    </div>
  );
};
