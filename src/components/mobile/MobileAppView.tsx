import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import {
  Program,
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
  StudentDoubt,
  StudentProgress,
  Board,
  ClassLevel,
  Medium,
  AppSettings,
  AppNotification,
  ToolkitItemType
} from '../../types';
import { api } from '../../services/api';
import { formatDateTimeInTz, getBrowserTimezone } from '../../utils/time';
import { MobileSocialConnect } from '../social/OfficialSocialChannels';
import { CourseExperienceView } from '../student/CourseExperienceView';
import { LiveClassDetailModal } from '../student/LiveClassDetailModal';
import { PhysicsTools } from '../student/PhysicsTools';
import { MobileAuthScreen } from './MobileAuthScreen';
import { MobileSearchModal } from './MobileSearchModal';
import { MobileLearningTab, MobileLearningSubTab } from './MobileLearningTab';
import { MobilePracticeTab } from './MobilePracticeTab';
import { MobileProfileSupportTab } from './MobileProfileSupportTab';
import {
  Home,
  BookOpen,
  Layers,
  Award,
  Wrench,
  Bell,
  Play,
  Wifi,
  WifiOff,
  Battery,
  ChevronLeft,
  Search,
  MessageSquare,
  FileText,
  Download,
  User as UserIcon,
  Sun,
  Moon,
  RefreshCw,
  CheckCheck,
  Radio,
  ArrowRight
} from 'lucide-react';

type MobileMainTab = 'home' | 'learning' | 'programs' | 'practice' | 'toolkit' | 'profile';

interface MobileAppViewProps {
  programs?: Program[];
  courses: Course[];
  batches: Batch[];
  liveClasses: LiveClass[];
  recordedClasses: RecordedClass[];
  studyMaterials?: StudyMaterial[];
  exams: Exam[];
  assignments?: Assignment[];
  boards?: Board[];
  classes?: ClassLevel[];
  mediums?: Medium[];
  settings?: AppSettings;
  notifications?: AppNotification[];
  onRefreshData?: () => void;
  onSelectCourse: (course: Course) => void;
  onOpenExam: (exam: Exam) => void;
  onOpenVideo: (video: RecordedClass, playlist?: RecordedClass[]) => void;
  onExitMobile: () => void;
}

const OFFLINE_CACHE_KEY = 'pf_mobile_cache_v1';
const OFFLINE_NOTIF_QUEUE_KEY = 'pf_mobile_notif_sync_queue_v1';

interface QueuedNotifSyncOp {
  notificationId: string;
  action: 'mark_read' | 'mark_unread' | 'dismiss';
  queuedAt: string;
}

interface SafeOfflineCache {
  cachedAt: string;
  programs: Program[];
  liveClasses: LiveClass[];
  studyMaterials: Pick<StudyMaterial, 'id' | 'title' | 'titleBn' | 'category' | 'subject' | 'chapter' | 'chapterBn' | 'fileSize' | 'pages' | 'published' | 'archived' | 'language' | 'fileLanguage' | 'metadataLanguage'>[];
}

export const MobileAppView: React.FC<MobileAppViewProps> = ({
  programs = [],
  courses = [],
  batches = [],
  liveClasses = [],
  recordedClasses = [],
  studyMaterials = [],
  exams = [],
  assignments = [],
  boards = [],
  classes = [],
  mediums = [],
  settings,
  notifications = [],
  onRefreshData,
  onSelectCourse,
  onOpenExam,
  onOpenVideo,
  onExitMobile
}) => {
  const { user } = useAuth();
  const { t, lang, languages, setLanguage } = useLanguage();
  const { resolvedTheme, toggleTheme } = useTheme();

  const [mobileTab, setMobileTab] = useState<MobileMainTab>('home');
  const [learningSubTab, setLearningSubTab] = useState<MobileLearningSubTab>('courses');
  const [learningTrigger, setLearningTrigger] = useState(0);

  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notifCategoryFilter, setNotifCategoryFilter] = useState<string>('all');
  const [notifUnreadOnly, setNotifUnreadOnly] = useState(false);
  const [mobileToast, setMobileToast] = useState<string | null>(null);
  const [localNotifications, setLocalNotifications] = useState<AppNotification[]>(notifications);
  const [pendingNotifOps, setPendingNotifOps] = useState<QueuedNotifSyncOp[]>(() => {
    try {
      const raw = localStorage.getItem(OFFLINE_NOTIF_QUEUE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [syncingNotifs, setSyncingNotifs] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedProgramId, setSelectedProgramId] = useState<string>('all');
  const [programCourseSearch, setProgramCourseSearch] = useState('');
  const [activeCourseView, setActiveCourseView] = useState<{ courseId: string; lessonId?: string } | null>(null);
  const [focusedQuestionId, setFocusedQuestionId] = useState<string | null>(null);
  const [focusedToolkitItem, setFocusedToolkitItem] = useState<{
    itemType: ToolkitItemType | 'calculator';
    itemId: string;
  } | null>(null);
  const [selectedLiveDetail, setSelectedLiveDetail] = useState<LiveClass | null>(null);
  const mobileTz = getBrowserTimezone() || 'Asia/Kolkata';

  // Student live data
  const [progress, setProgress] = useState<StudentProgress | null>(null);
  const [attendanceSummary, setAttendanceSummary] = useState<StudentAttendanceSummary | null>(null);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [submissions, setSubmissions] = useState<AssignmentSubmission[]>([]);
  const [examAttempts, setExamAttempts] = useState<ExamAttempt[]>([]);
  const [doubts, setDoubts] = useState<StudentDoubt[]>([]);
  const [studentSyncError, setStudentSyncError] = useState<string | null>(null);

  // Offline awareness (non-sensitive schedule/public metadata only)
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [offlineCache, setOfflineCache] = useState<SafeOfflineCache | null>(() => {
    try {
      const raw = localStorage.getItem(OFFLINE_CACHE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    setLocalNotifications(notifications);
  }, [notifications]);

  const showMobileToast = (msg: string) => {
    setMobileToast(msg);
    setTimeout(() => setMobileToast(null), 3200);
  };

  const persistNotifQueue = (ops: QueuedNotifSyncOp[]) => {
    setPendingNotifOps(ops);
    try {
      localStorage.setItem(OFFLINE_NOTIF_QUEUE_KEY, JSON.stringify(ops));
    } catch {
      // ignore storage errors
    }
  };

  const flushPendingNotificationOps = async () => {
    if (!user?.id || pendingNotifOps.length === 0 || !isOnline || syncingNotifs) return;
    setSyncingNotifs(true);
    try {
      const res = await api.syncNotificationBatch({
        operations: pendingNotifOps.map(op => ({
          notificationId: op.notificationId,
          action: op.action
        })),
        portal: 'mobile'
      });
      const syncedSet = new Set(res?.syncedIds || []);
      const remaining = pendingNotifOps.filter(op => !syncedSet.has(op.notificationId));
      persistNotifQueue(remaining);
      if (Array.isArray(res?.notifications)) setLocalNotifications(res.notifications);
      onRefreshData?.();
    } catch {
      // keep queued items untouched until next online sync
    } finally {
      setSyncingNotifs(false);
    }
  };

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (isOnline && user?.id && pendingNotifOps.length > 0) {
      flushPendingNotificationOps();
    }
  }, [isOnline, user?.id, pendingNotifOps.length]);

  // Cache only non-sensitive metadata cleanly
  useEffect(() => {
    if (programs.length === 0 && liveClasses.length === 0 && studyMaterials.length === 0) return;
    const payload: SafeOfflineCache = {
      cachedAt: new Date().toISOString(),
      programs: programs.filter(p => p.active && !p.archived),
      liveClasses: liveClasses.slice(0, 12),
      studyMaterials: studyMaterials
        .filter(m => !m.archived && m.published !== false)
        .slice(0, 20)
        .map(m => ({
          id: m.id,
          title: m.title,
          titleBn: m.titleBn,
          category: m.category,
          subject: m.subject,
          chapter: m.chapter,
          chapterBn: m.chapterBn,
          fileSize: m.fileSize,
          pages: m.pages,
          published: m.published,
          archived: m.archived,
          language: m.language,
          fileLanguage: m.fileLanguage,
          metadataLanguage: m.metadataLanguage
        }))
    };
    setOfflineCache(payload);
    try {
      localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }, [programs, liveClasses, studyMaterials]);

  const refreshStudentState = async () => {
    if (!user?.id) return;
    setStudentSyncError(null);
    try {
      const [prog, attRes, subRes, attemptsRes, doubtsRes] = await Promise.all([
        api.getProgress(user.id),
        api.getAttendance({ studentId: user.id }),
        api.getAssignmentSubmissions(),
        api.getExamAttempts(user.id),
        api.getDoubts(user.id)
      ]);
      if (prog) setProgress(prog);
      if (attRes?.summary) setAttendanceSummary(attRes.summary);
      if (Array.isArray(attRes?.records)) setAttendanceRecords(attRes.records);
      if (Array.isArray(subRes)) setSubmissions(subRes);
      if (Array.isArray(attemptsRes)) setExamAttempts(attemptsRes);
      if (Array.isArray(doubtsRes)) setDoubts(doubtsRes);
    } catch {
      setStudentSyncError(t('সার্ভারের সাথে সংযোগ বিচ্ছিন্ন রয়েছে।', 'Could not sync student progress right now.'));
    }
  };

  useEffect(() => {
    if (!user?.id) return;
    refreshStudentState();
    const interval = setInterval(() => {
      api.getDoubts(user.id).then(d => setDoubts(d)).catch(() => {});
    }, 10000);
    return () => clearInterval(interval);
  }, [user?.id]);

  const jumpToLearning = (sub: MobileLearningSubTab) => {
    setActiveCourseView(null);
    setLearningSubTab(sub);
    setLearningTrigger(c => c + 1);
    setMobileTab('learning');
  };

  const isSectionEnabled = (sectionId: string) => {
    const secs = settings?.mobileCms?.sections;
    if (!secs || secs.length === 0) return true;
    const match = secs.find(s => s.id === sectionId);
    return match ? match.enabled : true;
  };

  const activePrograms = useMemo(
    () =>
      (programs.length > 0 ? programs : offlineCache?.programs || [])
        .filter(p => p && p.active && !p.archived && p.displayOnApp !== false)
        .sort((a, b) => (a.order || 999) - (b.order || 999)),
    [programs, offlineCache]
  );

  const appCourses = useMemo(
    () =>
      (courses || [])
        .filter(c => !c.archived && c.published !== false && c.displayOnApp !== false)
        .filter(c => (selectedProgramId === 'all' ? true : c.programId === selectedProgramId))
        .filter(c => {
          const q = programCourseSearch.trim().toLowerCase();
          if (!q) return true;
          return (
            c.title.toLowerCase().includes(q) ||
            c.titleBn.toLowerCase().includes(q) ||
            (c.subject || '').toLowerCase().includes(q)
          );
        })
        .sort((a, b) => (a.order || 999) - (b.order || 999)),
    [courses, selectedProgramId, programCourseSearch]
  );

  const selectedProgramObj = activePrograms.find(p => p.id === selectedProgramId);
  const effectiveLive = liveClasses.length > 0 ? liveClasses : offlineCache?.liveClasses || [];
  const nextLive = effectiveLive.find(l => l.status === 'live') || effectiveLive.find(l => l.status === 'upcoming') || effectiveLive[0];
  const pendingOpMap = useMemo(() => {
    const map = new Map<string, QueuedNotifSyncOp>();
    pendingNotifOps.forEach(op => map.set(op.notificationId, op));
    return map;
  }, [pendingNotifOps]);

  const effectiveMobileNotifications = useMemo(() => {
    return (localNotifications || [])
      .map(n => {
        const pending = pendingOpMap.get(n.id);
        if (!pending) return n;
        if (pending.action === 'dismiss') return { ...n, dismissed: true, read: true };
        return { ...n, read: pending.action === 'mark_read' };
      })
      .filter(n => !n.dismissed);
  }, [localNotifications, pendingOpMap]);

  const unreadNotifCount = effectiveMobileNotifications.filter(n => !n.read).length;

  // Derived student metrics
  const enrolledCourses = courses.filter(
    c =>
      !c.archived &&
      (Boolean(c.isFree || c.price === 0) ||
        Boolean(user?.enrolledCourseIds?.includes(c.id)) ||
        Boolean(c.programId && user?.enrolledProgramIds?.includes(c.programId)))
  );
  const totalLessonsAcrossEnrolled = enrolledCourses.reduce(
    (sum, c) => sum + (c.syllabus || []).reduce((s, ch) => s + (ch.lessons?.length || 0), 0),
    0
  );
  const completedLessonsCount = (progress?.completedLessonIds || []).length;
  const overallProgressPct =
    totalLessonsAcrossEnrolled > 0
      ? Math.min(100, Math.round((completedLessonsCount / totalLessonsAcrossEnrolled) * 100))
      : 0;
  const pendingAssignmentsCount = assignments.filter(a => {
    if (a.status === 'closed') return false;
    const sub = submissions.find(s => s.assignmentId === a.id && s.studentId === user?.id);
    return !sub || sub.status === 'draft' || sub.status === 'resubmission_requested';
  }).length;
  const publishedExamAttempts = examAttempts.filter(a => !a.resultStatus || a.resultStatus === 'published');
  const currentClassName =
    classes.find(c => c.id === user?.classId)?.name || user?.currentBatchName || 'WBCHSE / Foundation';

  const queueOrRunNotifAction = async (
    notifId: string,
    action: 'mark_read' | 'mark_unread' | 'dismiss'
  ) => {
    if (!isOnline) {
      const filtered = pendingNotifOps.filter(op => op.notificationId !== notifId);
      persistNotifQueue([...filtered, { notificationId: notifId, action, queuedAt: new Date().toISOString() }]);
      return;
    }
    try {
      const res =
        action === 'dismiss'
          ? await api.dismissNotification({ notificationId: notifId, dismissed: true, portal: 'mobile' })
          : await api.markNotificationsRead({
              notificationId: notifId,
              read: action === 'mark_read',
              portal: 'mobile'
            });
      if (Array.isArray(res?.notifications)) setLocalNotifications(res.notifications);
      onRefreshData?.();
    } catch {
      const filtered = pendingNotifOps.filter(op => op.notificationId !== notifId);
      persistNotifQueue([...filtered, { notificationId: notifId, action, queuedAt: new Date().toISOString() }]);
    }
  };

  const handleOpenNotificationDeepLink = async (notif: AppNotification) => {
    if (!notif.read) {
      await queueOrRunNotifAction(notif.id, 'mark_read');
    }
    setNotificationOpen(false);
    const dl = notif.deepLink;
    if (dl?.courseId && (dl.section === 'courses' || dl.lessonId)) {
      const found = courses.find(c => c.id === dl.courseId);
      if (!found) {
        showMobileToast(t('সংশ্লিষ্ট কোর্সটি বর্তমানে উপলব্ধ নয়।', 'Course unavailable or access ended.'));
        return;
      }
      setActiveCourseView({ courseId: found.id, lessonId: dl.lessonId });
      return;
    }
    const targetSec: string = dl?.section || notif.type;
    if (targetSec === 'live' || notif.type === 'live') {
      if (dl?.liveClassId) {
        const lc = liveClasses.find(l => l.id === dl.liveClassId);
        if (lc) {
          setSelectedLiveDetail(lc);
          return;
        }
      }
      jumpToLearning('live');
    } else if (targetSec === 'exams' || notif.type === 'exam') {
      jumpToLearning('exams');
    } else if (targetSec === 'assignments' || notif.type === 'assignment') {
      jumpToLearning('assignments');
    } else if (targetSec === 'materials' || notif.type === 'material') {
      jumpToLearning('materials');
    } else if (targetSec === 'results' || notif.type === 'result') {
      jumpToLearning('results');
    } else if (targetSec === 'payments' || notif.type === 'payment' || notif.category === 'commerce') {
      setActiveCourseView(null);
      setMobileTab('profile');
    } else if (targetSec === 'courses') {
      setActiveCourseView(null);
      setMobileTab('programs');
    } else if (targetSec === 'dashboard') {
      setActiveCourseView(null);
      setMobileTab('home');
    }
  };

  const handleMarkAllRead = async () => {
    if (!isOnline) {
      const ops = effectiveMobileNotifications
        .filter(n => !n.read)
        .map(n => ({ notificationId: n.id, action: 'mark_read' as const, queuedAt: new Date().toISOString() }));
      persistNotifQueue([...pendingNotifOps, ...ops]);
      return;
    }
    try {
      const res = await api.markNotificationsRead({ all: true, read: true, portal: 'mobile' });
      if (Array.isArray(res?.notifications)) setLocalNotifications(res.notifications);
      onRefreshData?.();
    } catch {
      showMobileToast(t('সব পঠিত করা যায়নি।', 'Could not mark all read right now.'));
    }
  };

  return (
    <div className="flex flex-col items-center justify-center p-0 sm:p-6 bg-neutral-900 min-h-screen">
      {/* Top Preview Frame Controls */}
      <div className="w-full max-w-sm px-4 py-2 sm:p-0 sm:mb-3 flex items-center justify-between text-white text-xs bg-black/60 sm:bg-transparent">
        <button
          type="button"
          onClick={onExitMobile}
          className="flex items-center gap-1 text-[#FF9933] font-bold hover:underline min-h-[36px]"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>{t('ওয়েবসাইটে ফিরে যাও', 'Return to Website')}</span>
        </button>
        <span className={`font-mono text-[10px] flex items-center gap-1 ${isOnline ? 'text-emerald-400' : 'text-amber-400'}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-emerald-400' : 'bg-amber-400'}`} />
          {isOnline ? 'Central API Synced' : 'Offline Mode'}
        </span>
      </div>

      {/* Smartphone Shell */}
      <div className="w-full sm:max-w-[395px] h-screen sm:h-[820px] bg-black sm:rounded-[44px] p-0 sm:p-3 sm:shadow-2xl sm:border-4 sm:border-neutral-700 relative flex flex-col overflow-hidden">
        {/* Desktop Speaker Notch */}
        <div className="hidden sm:flex absolute top-4 left-1/2 -translate-x-1/2 w-28 h-4 bg-neutral-900 rounded-full z-30 items-center justify-center">
          <div className="w-2.5 h-2.5 rounded-full bg-neutral-950 border border-neutral-800" />
        </div>

        {/* Device Status Bar */}
        <div className="h-7 w-full pt-1 px-4 sm:px-5 flex items-center justify-between text-[11px] font-bold text-white z-20 shrink-0 bg-black">
          <span className="tabular-nums">{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
          <div className="flex items-center gap-2 text-neutral-300">
            <span className="text-[9px] text-emerald-400 font-normal">5G</span>
            {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5 text-amber-400" />}
            <Battery className="w-4 h-4 text-emerald-400" />
          </div>
        </div>

        {/* Screen Content Viewport */}
        <div className="flex-1 bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-zinc-100 rounded-none sm:rounded-[32px] overflow-hidden flex flex-col relative">
          {!user ? (
            <MobileAuthScreen
              brandName={settings?.brandName}
              tagline={settings?.tagline}
              boards={boards}
              classes={classes}
              mediums={mediums}
            />
          ) : (
            <>
              {/* Compact App Header */}
              <div className="px-3.5 py-2.5 bg-white dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2 shrink-0 z-10">
                <button
                  type="button"
                  onClick={() => {
                    setActiveCourseView(null);
                    setMobileTab('home');
                  }}
                  className="flex items-center gap-2 min-w-0 text-left"
                >
                  <div className="w-8 h-8 rounded-xl bg-[#FF9933] text-black font-black flex items-center justify-center text-xs shrink-0">
                    PF
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-black text-xs leading-none truncate">
                      {settings?.brandName || 'PHYSICS FORWARD'}
                    </h4>
                    <p className="text-[10px] text-neutral-500 truncate mt-0.5">{currentClassName}</p>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const active = languages.filter(l => l.active);
                      if (active.length <= 1) {
                        setLanguage(lang === 'bn' ? 'en' : 'bn', 'mobile');
                        return;
                      }
                      const idx = active.findIndex(l => l.code === lang);
                      const next = active[(idx + 1) % active.length] || active[0];
                      setLanguage(next.code, 'mobile');
                    }}
                    className="min-h-[38px] px-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-[10px] font-extrabold"
                    title="Language"
                  >
                    {lang === 'bn' ? 'EN' : lang === 'en' ? 'বাং' : lang.toUpperCase()}
                  </button>
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="min-h-[38px] min-w-[38px] rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center"
                    title="Theme"
                  >
                    {resolvedTheme === 'dark' ? <Sun className="w-4 h-4 text-[#FF9933]" /> : <Moon className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSearchOpen(true)}
                    className="min-h-[38px] min-w-[38px] rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center"
                    title="Search"
                  >
                    <Search className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotificationOpen(prev => !prev)}
                    className="min-h-[38px] min-w-[38px] rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center relative"
                    title="Notifications"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadNotifCount > 0 && (
                      <span className="min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-black flex items-center justify-center absolute -top-0.5 -right-0.5 tabular-nums">
                        {unreadNotifCount}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCourseView(null);
                      setMobileTab('profile');
                    }}
                    className={`min-h-[38px] min-w-[38px] rounded-xl overflow-hidden flex items-center justify-center border ${
                      mobileTab === 'profile'
                        ? 'border-[#FF9933] bg-orange-50 dark:bg-orange-950/40'
                        : 'border-neutral-200 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800'
                    }`}
                    title="Profile & Support"
                  >
                    {user.avatar ? (
                      <img src={user.avatar} alt={user.name} className="w-8 h-8 object-cover" />
                    ) : (
                      <UserIcon className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Persistent Categorized Notification Drawer with Offline Sync Queue */}
              {notificationOpen && (
                <div className="absolute top-14 left-2.5 right-2.5 bg-neutral-900 text-white p-3.5 rounded-2xl shadow-2xl z-30 text-xs space-y-2.5 border border-neutral-700 max-h-[75%] flex flex-col">
                  <div className="flex items-center justify-between gap-2 shrink-0">
                    <span className="font-extrabold text-[#FF9933]">
                      {t('নোটিফিকেশন', 'Notifications')} ({unreadNotifCount} unread)
                    </span>
                    <div className="flex items-center gap-2">
                      {unreadNotifCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="text-[10px] font-bold text-emerald-400 flex items-center gap-1"
                        >
                          <CheckCheck className="w-3 h-3" />
                          <span>{t('সব পড়া', 'All read')}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setNotificationOpen(false)}
                        className="text-neutral-400 font-bold px-1"
                      >
                        ✕
                      </button>
                    </div>
                  </div>

                  {/* Pending Offline Sync Queue Indicator */}
                  {pendingNotifOps.length > 0 && (
                    <div className="p-2 rounded-xl bg-amber-950/60 border border-amber-600/50 text-[10px] flex items-center justify-between gap-2 shrink-0">
                      <span className="text-amber-300 font-bold">
                        {pendingNotifOps.length} offline action(s) pending sync
                      </span>
                      {isOnline && (
                        <button
                          type="button"
                          disabled={syncingNotifs}
                          onClick={flushPendingNotificationOps}
                          className="px-2 py-0.5 rounded bg-[#FF9933] text-black font-black"
                        >
                          {syncingNotifs ? '...' : 'Sync'}
                        </button>
                      )}
                    </div>
                  )}

                  {/* Category Filter Pills */}
                  <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-none shrink-0">
                    {[
                      { id: 'all', label: 'All' },
                      { id: 'academic', label: 'Academic' },
                      { id: 'live_class', label: 'Live' },
                      { id: 'enrollment', label: 'Batch' },
                      { id: 'commerce', label: 'Pay' },
                      { id: 'administrative', label: 'Notice' }
                    ].map(cat => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setNotifCategoryFilter(cat.id)}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold shrink-0 ${
                          notifCategoryFilter === cat.id
                            ? 'bg-[#FF9933] text-black'
                            : 'bg-neutral-800 text-neutral-300'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setNotifUnreadOnly(v => !v)}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-bold shrink-0 ${
                        notifUnreadOnly ? 'bg-emerald-500 text-black' : 'bg-neutral-800 text-neutral-300'
                      }`}
                    >
                      Unread
                    </button>
                  </div>

                  <div className="space-y-2 divide-y divide-neutral-800 overflow-y-auto flex-1 pr-0.5">
                    {(() => {
                      const filteredList = effectiveMobileNotifications.filter(n => {
                        if (notifUnreadOnly && n.read) return false;
                        const cat =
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
                        return notifCategoryFilter === 'all' || cat === notifCategoryFilter;
                      });
                      if (filteredList.length === 0) {
                        return (
                          <p className="text-neutral-400 text-[11px] py-3 text-center">
                            {t('কোনো নোটিফিকেশন নেই।', 'No notifications in this category.')}
                          </p>
                        );
                      }
                      return filteredList.slice(0, 20).map(n => {
                        const isPendingSync = pendingOpMap.has(n.id);
                        return (
                          <div key={n.id} className="pt-2 first:pt-0 space-y-1">
                            <button
                              type="button"
                              onClick={() => handleOpenNotificationDeepLink(n)}
                              className="w-full text-left space-y-0.5 block"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <p className={`text-xs font-bold ${n.read ? 'text-neutral-400' : 'text-white'}`}>
                                  {!n.read && <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#FF9933] mr-1.5" />}
                                  {t(n.titleBn || n.title, n.title)}
                                </p>
                                <span className="text-[9px] uppercase text-[#FF9933] shrink-0">
                                  {n.category || n.type}
                                </span>
                              </div>
                              <p className="text-neutral-400 text-[10px] line-clamp-2">
                                {t(n.messageBn || n.message, n.message)}
                              </p>
                            </button>
                            <div className="flex items-center justify-between text-[9px] text-neutral-500">
                              <span className="font-mono">
                                {isPendingSync ? '⏳ Pending Sync' : formatDateTimeInTz(n.createdAt, mobileTz)}
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    queueOrRunNotifAction(n.id, n.read ? 'mark_unread' : 'mark_read')
                                  }
                                  className="text-neutral-300 hover:text-[#FF9933] font-bold"
                                >
                                  {n.read ? 'Mark Unread' : 'Mark Read'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => queueOrRunNotifAction(n.id, 'dismiss')}
                                  className="text-neutral-400 hover:text-red-400 font-bold"
                                >
                                  Dismiss
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>

                  <div className="pt-2 border-t border-neutral-800 flex items-center justify-between text-[10px] shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setNotificationOpen(false);
                        setActiveCourseView(null);
                        setMobileTab('profile');
                      }}
                      className="font-bold text-[#FF9933] hover:underline"
                    >
                      {t('নোটিফিকেশন ও ডিভাইস সেটিংস →', 'Preferences & Devices →')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNotificationOpen(false);
                        onRefreshData?.();
                      }}
                      className="text-neutral-400 hover:text-white font-bold"
                    >
                      Refresh
                    </button>
                  </div>
                </div>
              )}

              {/* Global Authorized Search Overlay */}
              <MobileSearchModal
                isOpen={searchOpen}
                onClose={() => setSearchOpen(false)}
                onOpenCourse={(courseId, lessonId) => setActiveCourseView({ courseId, lessonId })}
                onOpenVideo={videoId => {
                  const found = recordedClasses.find(r => r.id === videoId);
                  if (found) onOpenVideo(found);
                }}
                onDownloadMaterial={matId => {
                  api.downloadMaterial(matId).catch(() => {});
                }}
                onOpenExam={examId => {
                  const found = exams.find(ex => ex.id === examId);
                  if (found) onOpenExam(found);
                }}
                onOpenQuestion={qId => {
                  setActiveCourseView(null);
                  setFocusedQuestionId(qId);
                  setMobileTab('practice');
                }}
                onOpenToolkitItem={(itemType, itemId) => {
                  setActiveCourseView(null);
                  setFocusedToolkitItem({ itemType: itemType as ToolkitItemType | 'calculator', itemId });
                  setMobileTab('toolkit');
                }}
              />

              {/* Scrollable Main Screen Area */}
              {activeCourseView ? (
                <div className="p-2.5 flex-1 overflow-y-auto overflow-x-hidden">
                  <CourseExperienceView
                    courseId={activeCourseView.courseId}
                    initialLessonId={activeCourseView.lessonId}
                    platform="mobile"
                    onBack={() => {
                      setActiveCourseView(null);
                      refreshStudentState();
                    }}
                    onEnrollCourse={onSelectCourse}
                    onStartExam={onOpenExam}
                  />
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto overflow-x-hidden p-3.5 space-y-3.5">
                  {/* Offline / Network Error Status Strip */}
                  {(!isOnline || studentSyncError) && (
                    <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-[11px] flex items-center justify-between gap-2 text-amber-900 dark:text-amber-200">
                      <span className="truncate">
                        {!isOnline
                          ? t('অফলাইন মোড — ক্যাশ করা ডেটা দেখানো হচ্ছে।', 'Offline — showing cached public schedules & toolkit.')
                          : studentSyncError}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          refreshStudentState();
                          onRefreshData?.();
                        }}
                        className="px-2 py-1 rounded-lg bg-white dark:bg-neutral-900 font-bold text-[10px] flex items-center gap-1 shrink-0"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Retry</span>
                      </button>
                    </div>
                  )}

                  {/* TAB 1: HOME DASHBOARD */}
                  {mobileTab === 'home' && (
                    <div className="space-y-3.5">
                      {/* Personalized Welcome Card */}
                      <div className="bg-white dark:bg-neutral-900 p-3.5 rounded-2xl border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase text-[#FF9933] block">
                            {currentClassName}
                          </span>
                          <h3 className="text-sm font-black truncate">
                            {t('স্বাগতম,', 'Welcome back,')} {user.name.split(' ')[0]}
                          </h3>
                          <p className="text-[10px] text-neutral-500 truncate">
                            {user.currentBatchName || t('সমস্ত সিস্টেম সিঙ্ক করা আছে', 'All learning synced across devices')}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setMobileTab('profile')}
                          className="w-11 h-11 rounded-2xl bg-[#FF9933]/15 text-[#FF9933] font-black flex items-center justify-center shrink-0 overflow-hidden"
                        >
                          {user.avatar ? (
                            <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                          ) : (
                            user.name.charAt(0).toUpperCase()
                          )}
                        </button>
                      </div>

                      {/* Mobile Toast Notice */}
                      {mobileToast && (
                        <div className="p-2.5 rounded-xl bg-neutral-900 text-white border border-[#FF9933] text-[11px] font-bold">
                          {mobileToast}
                        </div>
                      )}

                      {/* Active Important / Emergency Banner */}
                      {effectiveMobileNotifications
                        .filter(
                          n =>
                            (!n.status || n.status === 'published') &&
                            (n.isEmergency || n.isBannerPinned || n.priority === 'high')
                        )
                        .slice(0, 1)
                        .map(banner => (
                          <div
                            key={banner.id}
                            className={`p-2.5 rounded-xl border text-[10px] flex items-center justify-between gap-2 ${
                              banner.isEmergency
                                ? 'bg-red-950 text-white border-red-500/60'
                                : 'bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-100 border-[#FF9933]/50'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleOpenNotificationDeepLink(banner)}
                              className="flex items-center gap-1.5 min-w-0 text-left flex-1"
                            >
                              <span
                                className={`px-1.5 py-0.5 rounded font-black uppercase text-[9px] shrink-0 ${
                                  banner.isEmergency ? 'bg-red-600 text-white' : 'bg-[#FF9933] text-black'
                                }`}
                              >
                                {banner.isEmergency ? 'URGENT' : 'PINNED'}
                              </span>
                              <span className="truncate font-bold">
                                {t(banner.titleBn || banner.title, banner.title)}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => queueOrRunNotifAction(banner.id, 'dismiss')}
                              className="font-bold opacity-70 px-1 shrink-0"
                            >
                              ✕
                            </button>
                          </div>
                        ))}

                      {/* Mobile CMS Ticker */}
                      {(settings?.mobileCms?.announcementsTickerBn || settings?.mobileCms?.announcementsTicker) && (
                        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-amber-950 dark:text-amber-200 px-3 py-2 rounded-xl text-[10px] font-semibold flex items-center gap-2">
                          <span className="px-1.5 py-0.5 rounded bg-[#FF9933] text-black font-black uppercase text-[9px] shrink-0">
                            Notice
                          </span>
                          <span className="truncate">
                            {t(
                              settings.mobileCms.announcementsTickerBn || settings.mobileCms.announcementsTicker || '',
                              settings.mobileCms.announcementsTicker || settings.mobileCms.announcementsTickerBn || ''
                            )}
                          </span>
                        </div>
                      )}

                      {/* Prominent Continue Learning Card */}
                      {(() => {
                        const resumeCourse = progress?.lastCourseId
                          ? courses.find(c => c.id === progress.lastCourseId)
                          : enrolledCourses[0];
                        const resumeRec =
                          recordedClasses.find(r => r.id === progress?.lastWatchedRecordingId) ||
                          recordedClasses[0];
                        const resumeLessonTitle =
                          progress?.learningHistory?.[0]?.title || resumeRec?.titleBn || resumeRec?.title;
                        const resumePos = progress?.lastLessonId
                          ? progress?.videoPositions?.[progress.lastLessonId] || 0
                          : resumeRec
                          ? progress?.videoPositions?.[resumeRec.id] || 0
                          : 0;

                        if (!resumeCourse && !resumeRec) return null;

                        return (
                          <button
                            type="button"
                            onClick={() => {
                              if (resumeCourse) {
                                setActiveCourseView({
                                  courseId: resumeCourse.id,
                                  lessonId: progress?.lastLessonId
                                });
                              } else if (resumeRec) {
                                onOpenVideo(resumeRec);
                              }
                            }}
                            className="w-full bg-[#111111] text-white p-3.5 rounded-2xl border border-neutral-800 text-left space-y-2 hover:border-[#FF9933] transition-colors"
                          >
                            <div className="flex items-center justify-between text-[10px]">
                              <span className="font-black uppercase text-[#FF9933] flex items-center gap-1.5">
                                <Play className="w-3.5 h-3.5 fill-current" />
                                <span>{t('পড়া চালিয়ে যাও', 'Continue Learning')}</span>
                              </span>
                              <span className="font-mono tabular-nums text-neutral-400">
                                {resumePos > 0
                                  ? `${Math.floor(resumePos / 60)}m ${resumePos % 60}s`
                                  : t('রিজিউম', 'Resume')}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <h5 className="text-xs font-extrabold truncate">
                                  {resumeLessonTitle || resumeCourse?.titleBn || resumeCourse?.title}
                                </h5>
                                <p className="text-[10px] text-neutral-400 truncate">
                                  {resumeCourse ? t(resumeCourse.titleBn || resumeCourse.title, resumeCourse.title) : resumeRec?.chapterBn}
                                </p>
                              </div>
                              <ArrowRight className="w-4 h-4 text-[#FF9933] shrink-0" />
                            </div>
                          </button>
                        );
                      })()}

                      {/* 2x2 Quick Student Telemetry Cards */}
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => jumpToLearning('progress')}
                          className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 text-left space-y-1 min-h-[76px]"
                        >
                          <span className="text-[10px] font-bold text-neutral-500 uppercase block">
                            {t('কোর্স অগ্রগতি', 'Course Progress')}
                          </span>
                          <span className="text-base font-black text-[#FF9933] tabular-nums block">
                            {overallProgressPct}%
                          </span>
                          <span className="text-[10px] text-neutral-500 tabular-nums">
                            {completedLessonsCount}/{totalLessonsAcrossEnrolled || 0} {t('লেসন', 'Lessons')}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => jumpToLearning('attendance')}
                          className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 text-left space-y-1 min-h-[76px]"
                        >
                          <span className="text-[10px] font-bold text-neutral-500 uppercase block">
                            {t('উপস্থিতি', 'Attendance')}
                          </span>
                          <span className="text-base font-black tabular-nums block">
                            {attendanceSummary?.attendanceRate !== null && attendanceSummary?.attendanceRate !== undefined
                              ? `${attendanceSummary.attendanceRate}%`
                              : typeof user.attendanceRate === 'number'
                              ? `${user.attendanceRate}%`
                              : '—'}
                          </span>
                          <span className="text-[10px] text-neutral-500 tabular-nums">
                            {attendanceSummary ? `${attendanceSummary.presentCount}/${attendanceSummary.totalSessions}` : t('রিপোর্ট', 'View report')}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => jumpToLearning('assignments')}
                          className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 text-left space-y-1 min-h-[76px]"
                        >
                          <span className="text-[10px] font-bold text-neutral-500 uppercase block">
                            {t('বাকি অ্যাসাইনমেন্ট', 'Pending Tasks')}
                          </span>
                          <span className="text-base font-black tabular-nums block">
                            {pendingAssignmentsCount}
                          </span>
                          <span className="text-[10px] text-[#FF9933] font-bold">
                            {t('জমা দিন →', 'Submit →')}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => jumpToLearning('results')}
                          className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 text-left space-y-1 min-h-[76px]"
                        >
                          <span className="text-[10px] font-bold text-neutral-500 uppercase block">
                            {t('সাম্প্রতিক ফলাফল', 'Latest Result')}
                          </span>
                          <span className="text-base font-black tabular-nums block">
                            {publishedExamAttempts[0]
                              ? `${publishedExamAttempts[0].percentage}%`
                              : examAttempts[0]
                              ? t('মুলতুবি', 'Pending')
                              : '—'}
                          </span>
                          <span className="text-[10px] text-neutral-500 truncate block">
                            {publishedExamAttempts[0]
                              ? publishedExamAttempts[0].examTitle
                              : examAttempts[0]
                              ? examAttempts[0].examTitle
                              : t('কোনো পরীক্ষা নেই', 'No attempts')}
                          </span>
                        </button>
                      </div>

                      {/* Today's / Next Live Class */}
                      {isSectionEnabled('sec-live') && nextLive && (
                        <div className="bg-white dark:bg-neutral-900 p-3.5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-2">
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="font-extrabold uppercase text-[#FF9933] flex items-center gap-1">
                              <Radio className="w-3.5 h-3.5" />
                              <span>
                                {(nextLive.effectiveStatus || nextLive.lifecycleStatus || nextLive.status) === 'live'
                                  ? t('এখন লাইভ চলছে', 'Live Now')
                                  : t('পরবর্তী লাইভ ক্লাস', 'Upcoming Live Class')}
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() => jumpToLearning('live')}
                              className="font-bold text-neutral-500 hover:text-[#FF9933]"
                            >
                              {t('সব দেখুন →', 'All Live →')}
                            </button>
                          </div>
                          <h5 className="text-xs font-extrabold">{t(nextLive.titleBn || nextLive.title, nextLive.title)}</h5>
                          <p className="text-[10px] text-neutral-500 tabular-nums">
                            {nextLive.teacherName} · {formatDateTimeInTz(nextLive.scheduledStartTime || nextLive.scheduledAt, mobileTz)} · {nextLive.durationMinutes}m
                          </p>
                          <button
                            type="button"
                            onClick={() => setSelectedLiveDetail(nextLive)}
                            className="w-full min-h-[44px] flex items-center justify-center rounded-xl bg-[#FF9933] text-black font-black text-xs gap-1.5"
                          >
                            <Radio className="w-3.5 h-3.5" />
                            <span>
                              {nextLive.canJoinNow
                                ? t('ক্লাসে যোগ দিন', 'Join Verified Room')
                                : t('সেশন বিস্তারিত ও জয়েন', 'Class Details & Join')}
                            </span>
                          </button>
                        </div>
                      )}

                      {/* Upcoming Exams Strip */}
                      {exams.filter(e => !e.archived && e.status !== 'completed').length > 0 && (
                        <div className="bg-white dark:bg-neutral-900 p-3.5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-2">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-extrabold">{t('আসন্ন পরীক্ষা', 'Upcoming Exams')}</span>
                            <button type="button" onClick={() => jumpToLearning('exams')} className="text-[#FF9933] font-bold">
                              {t('সব পরীক্ষা →', 'All Exams →')}
                            </button>
                          </div>
                          {exams
                            .filter(e => !e.archived && e.status !== 'completed')
                            .slice(0, 2)
                            .map(ex => (
                              <div
                                key={ex.id}
                                className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 flex items-center justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <p className="font-bold truncate">{t(ex.titleBn || ex.title, ex.title)}</p>
                                  <p className="text-[10px] text-neutral-500 tabular-nums">
                                    {ex.durationMinutes} min · {ex.totalMarks} Marks
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => onOpenExam(ex)}
                                  className="min-h-[38px] px-3 rounded-xl bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black font-bold text-[11px] shrink-0"
                                >
                                  {t('শুরু', 'Start')}
                                </button>
                              </div>
                            ))}
                        </div>
                      )}

                      {/* Recent Study Materials */}
                      {(studyMaterials.length > 0 || (offlineCache?.studyMaterials?.length || 0) > 0) && (
                        <div className="bg-white dark:bg-neutral-900 p-3.5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-2">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-extrabold">{t('সাম্প্রতিক নোটস ও PDF', 'Recent Study Materials')}</span>
                            <button type="button" onClick={() => jumpToLearning('materials')} className="text-[#FF9933] font-bold">
                              {t('সব দেখুন →', 'Browse →')}
                            </button>
                          </div>
                          {(studyMaterials.length > 0 ? studyMaterials : offlineCache?.studyMaterials || [])
                            .filter(m => !m.archived && m.published !== false)
                            .slice(0, 2)
                            .map(m => (
                              <div
                                key={m.id}
                                className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 flex items-center justify-between gap-2 text-xs"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <FileText className="w-4 h-4 text-[#FF9933] shrink-0" />
                                  <div className="min-w-0">
                                    <p className="font-bold truncate">{t(m.titleBn || m.title, m.title)}</p>
                                    <p className="text-[10px] text-neutral-500 font-mono">
                                      {m.subject} · {m.fileSize} · File: {(m.fileLanguage || (m.language === 'bn' ? 'bn' : 'en')).toUpperCase()}
                                    </p>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => api.downloadMaterial(m.id).catch(() => {})}
                                  className="min-h-[36px] min-w-[36px] rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 flex items-center justify-center shrink-0"
                                  title="Download"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                        </div>
                      )}

                      {/* Direct Ask Doubt Card */}
                      <button
                        type="button"
                        onClick={() => jumpToLearning('doubts')}
                        className="w-full bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-900 p-3 rounded-2xl text-left flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="text-xs font-extrabold text-neutral-900 dark:text-white flex items-center gap-1.5">
                            <MessageSquare className="w-3.5 h-3.5 text-[#FF9933]" />
                            <span>{t('পদার্থবিজ্ঞানে ডাউট আছে?', 'Have a Physics Doubt?')}</span>
                          </p>
                          <p className="text-[10px] text-neutral-600 dark:text-neutral-400 mt-0.5">
                            {t('সরাসরি শিক্ষকদের প্রশ্ন করুন ও সমাধান পান।', 'Ask faculty directly — synced with Teacher Panel.')}
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#FF9933] shrink-0" />
                      </button>

                      {isSectionEnabled('sec-social') && (
                        <MobileSocialConnect mode="compact" channels={settings?.socialChannels} />
                      )}
                    </div>
                  )}

                  {/* TAB 2: MY LEARNING HUB */}
                  {mobileTab === 'learning' && (
                    <MobileLearningTab
                      initialSubTab={learningSubTab}
                      subTabTrigger={learningTrigger}
                      programs={programs}
                      courses={courses}
                      batches={batches}
                      liveClasses={liveClasses}
                      recordedClasses={recordedClasses}
                      studyMaterials={studyMaterials}
                      assignments={assignments}
                      exams={exams}
                      progress={progress}
                      attendanceSummary={attendanceSummary}
                      attendanceRecords={attendanceRecords}
                      submissions={submissions}
                      examAttempts={examAttempts}
                      doubts={doubts}
                      onRefreshStudentState={refreshStudentState}
                      onRefreshData={onRefreshData}
                      onOpenCourse={(courseId, lessonId) => setActiveCourseView({ courseId, lessonId })}
                      onOpenExam={onOpenExam}
                      onOpenVideo={onOpenVideo}
                      onOpenLiveDetail={lc => setSelectedLiveDetail(lc)}
                      onSelectCourseToEnroll={onSelectCourse}
                    />
                  )}

                  {/* TAB 3: DYNAMIC PROGRAMS & CATALOG */}
                  {mobileTab === 'programs' && (
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-extrabold flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-[#FF9933]" />
                          <span>{t('সকল প্রোগ্রাম ও কোর্স', 'Programs & Courses')}</span>
                        </h4>
                        <span className="text-[10px] font-bold text-neutral-500 tabular-nums">
                          {activePrograms.length} {t('প্রোগ্রাম', 'Programs')}
                        </span>
                      </div>

                      <div className="flex gap-2 overflow-x-auto pb-1.5 scrollbar-none -mx-1 px-1">
                        {activePrograms.map(p => {
                          const isSelected = selectedProgramId === p.id;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setSelectedProgramId(isSelected ? 'all' : p.id)}
                              className={`min-w-[155px] max-w-[155px] p-2.5 rounded-2xl border text-left shrink-0 transition-colors ${
                                isSelected
                                  ? 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black border-[#111111] dark:border-[#FF9933]'
                                  : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800'
                              }`}
                            >
                              <span className={`text-[9px] font-black uppercase ${isSelected ? 'text-[#FF9933] dark:text-black' : 'text-[#FF9933]'}`}>
                                {p.badge || p.code}
                              </span>
                              <h5 className="text-xs font-black truncate mt-0.5">{p.name}</h5>
                              <p className={`text-[10px] truncate ${isSelected ? 'text-neutral-300 dark:text-neutral-800' : 'text-neutral-500'}`}>
                                {p.subject || p.nameBn}
                              </p>
                              <div className="mt-2 flex items-center justify-between text-[10px] font-mono tabular-nums">
                                <span className="font-bold">₹{p.basePrice}</span>
                                <span>{p.duration}</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {selectedProgramObj && (
                        <div className="p-2.5 rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-900 text-[10px] space-y-0.5">
                          <span className="font-bold text-[#FF9933] uppercase">
                            {selectedProgramObj.name}
                          </span>
                          <p className="font-mono text-neutral-700 dark:text-neutral-300 truncate">
                            {selectedProgramObj.flowPath}
                          </p>
                        </div>
                      )}

                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={programCourseSearch}
                          onChange={e => setProgramCourseSearch(e.target.value)}
                          placeholder={t('কোর্স খুঁজুন...', 'Filter courses by title or subject...')}
                          className="w-full min-h-[40px] pl-8 pr-3 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs"
                        />
                      </div>

                      <div className="space-y-2">
                        {appCourses.map(c => {
                          const isUserEnrolled =
                            Boolean(c.isFree || c.price === 0) ||
                            Boolean(user.enrolledCourseIds?.includes(c.id)) ||
                            Boolean(c.programId && user.enrolledProgramIds?.includes(c.programId));
                          const isClosed = c.enrollmentOpen === false;
                          const lessonCount =
                            c.totalLessons || (c.syllabus || []).reduce((acc, ch) => acc + (ch.lessons?.length || 0), 0);
                          const linkedBatch = batches.find(b => !b.archived && b.courseId === c.id);
                          const batchOcc = linkedBatch ? (linkedBatch.enrolledCount ?? linkedBatch.studentIds?.length ?? 0) : 0;
                          const batchCap = linkedBatch?.capacity || 0;
                          const batchFull = Boolean(linkedBatch && batchCap > 0 && batchOcc >= batchCap);

                          return (
                            <div
                              key={c.id}
                              onClick={() => setActiveCourseView({ courseId: c.id })}
                              className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2 cursor-pointer hover:border-[#FF9933]"
                            >
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <span className="text-[10px] font-bold text-[#FF9933] uppercase truncate block">
                                  {c.subject || 'Physics'} · {c.facultyName || 'Faculty'}
                                </span>
                                <p className="text-xs font-extrabold truncate">{t(c.titleBn || c.title, c.title)}</p>
                                <p className="text-[10px] text-neutral-500 font-mono tabular-nums">
                                  {c.isFree || c.price === 0 ? 'FREE' : `₹${c.price}`} · {(c.syllabus || []).length} Ch · {lessonCount} L
                                  {linkedBatch ? ` · ${batchFull ? 'BATCH FULL' : `${batchOcc}/${batchCap || '∞'} seats`}` : ''}
                                </p>
                              </div>
                              <button
                                type="button"
                                disabled={isClosed && !isUserEnrolled}
                                onClick={e => {
                                  e.stopPropagation();
                                  if (isUserEnrolled) setActiveCourseView({ courseId: c.id });
                                  else if (!isClosed) onSelectCourse(c);
                                }}
                                className={`min-h-[42px] px-3 rounded-xl text-[11px] font-black shrink-0 ${
                                  isUserEnrolled
                                    ? 'bg-[#111111] dark:bg-neutral-800 text-[#FF9933]'
                                    : isClosed
                                    ? 'bg-neutral-200 text-neutral-500'
                                    : 'bg-[#FF9933] text-black'
                                }`}
                              >
                                {isUserEnrolled ? t('খুলুন', 'Open') : isClosed ? t('বন্ধ', 'Closed') : t('এনরোল', 'Enroll')}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* TAB 4: QUESTION BANK PRACTICE */}
                  {mobileTab === 'practice' && (
                    <MobilePracticeTab
                      programs={programs}
                      classes={classes}
                      focusedQuestionId={focusedQuestionId}
                    />
                  )}

                  {/* TAB 5: PHYSICS TOOLKIT */}
                  {mobileTab === 'toolkit' && (
                    <PhysicsTools
                      compact
                      focusedItem={focusedToolkitItem}
                      onOpenCourse={(courseId, lessonId) => setActiveCourseView({ courseId, lessonId })}
                      onPracticeTopic={() => {
                        setFocusedQuestionId(null);
                        setMobileTab('practice');
                      }}
                      onOpenExam={examId => {
                        const found = exams.find(e => e.id === examId);
                        if (found) onOpenExam(found);
                        else {
                          setLearningSubTab('exams');
                          setMobileTab('learning');
                        }
                      }}
                    />
                  )}

                  {/* PROFILE & SUPPORT VIEW */}
                  {mobileTab === 'profile' && (
                    <MobileProfileSupportTab
                      settings={settings}
                      boards={boards}
                      classes={classes}
                      mediums={mediums}
                      courses={courses}
                    />
                  )}
                </div>
              )}

              {/* 5-Tab Bottom Navigation Bar */}
              <div className="bg-white dark:bg-neutral-900 border-t border-neutral-200 dark:border-neutral-800 px-1 py-1 grid grid-cols-5 text-neutral-500 dark:text-neutral-400 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setActiveCourseView(null);
                    setMobileTab('home');
                  }}
                  className={`min-h-[46px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold ${
                    mobileTab === 'home' ? 'text-[#FF9933]' : ''
                  }`}
                >
                  <Home className="w-4 h-4" />
                  <span>{t('হোম', 'Home')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCourseView(null);
                    setMobileTab('learning');
                  }}
                  className={`min-h-[46px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold ${
                    mobileTab === 'learning' ? 'text-[#FF9933]' : ''
                  }`}
                >
                  <BookOpen className="w-4 h-4" />
                  <span>{t('পড়াশোনা', 'Learn')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCourseView(null);
                    setMobileTab('programs');
                  }}
                  className={`min-h-[46px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold ${
                    mobileTab === 'programs' ? 'text-[#FF9933]' : ''
                  }`}
                >
                  <Layers className="w-4 h-4" />
                  <span>{t('প্রোগ্রাম', 'Programs')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCourseView(null);
                    setMobileTab('practice');
                  }}
                  className={`min-h-[46px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold ${
                    mobileTab === 'practice' ? 'text-[#FF9933]' : ''
                  }`}
                >
                  <Award className="w-4 h-4" />
                  <span>{t('প্র্যাকটিস', 'Practice')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCourseView(null);
                    setMobileTab('toolkit');
                  }}
                  className={`min-h-[46px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold ${
                    mobileTab === 'toolkit' ? 'text-[#FF9933]' : ''
                  }`}
                >
                  <Wrench className="w-4 h-4" />
                  <span>{t('টুলকিট', 'Toolkit')}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Live Class Detail & Verified Room Modal */}
      {selectedLiveDetail && (
        <LiveClassDetailModal
          liveClassId={selectedLiveDetail.id}
          initialClass={selectedLiveDetail}
          batches={batches}
          courses={courses}
          timezone={mobileTz}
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
            onOpenVideo(matched, recordedClasses);
          }}
          onUpdated={refreshStudentState}
        />
      )}
    </div>
  );
};
