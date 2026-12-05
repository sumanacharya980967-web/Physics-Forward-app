import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Course,
  Chapter,
  Lesson,
  StudyMaterial,
  Exam,
  Assignment,
  AppNotification,
  AcademicTopic,
  Enrollment,
  StudentProgress,
  ProgressBookmark,
  CourseProgressBreakdown
} from '../../types';
import { api } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import {
  ArrowLeft,
  Play,
  Pause,
  CheckCircle2,
  Lock,
  Bookmark,
  FileText,
  Download,
  Clock,
  Maximize,
  Volume2,
  VolumeX,
  BookOpen,
  Award,
  Sparkles,
  Bell,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  RefreshCw,
  Eye,
  Trash2,
  ChevronRight,
  Layers,
  Sigma
} from 'lucide-react';

interface CourseExperienceViewProps {
  courseId: string;
  mode?: 'student' | 'preview';
  onBack: () => void;
  onEnrollCourse?: (course: Course) => void;
  onStartExam?: (exam: Exam) => void;
  initialLessonId?: string;
  platform?: 'web' | 'mobile';
}

function getYoutubeEmbedUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v}?rel=0`;
      if (parsed.pathname.startsWith('/embed/')) return url;
    }
    if (parsed.hostname === 'youtu.be') {
      const id = parsed.pathname.replace('/', '').trim();
      if (id) return `https://www.youtube.com/embed/${id}?rel=0`;
    }
  } catch {
    return null;
  }
  return null;
}

function formatClock(secs: number): string {
  const safe = Math.max(0, Math.floor(secs || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const CourseExperienceView: React.FC<CourseExperienceViewProps> = ({
  courseId,
  mode = 'student',
  onBack,
  onEnrollCourse,
  onStartExam,
  initialLessonId,
  platform = 'web'
}) => {
  const { t, lang } = useLanguage();
  const { user, isEnrolled, isAdminRole } = useAuth();
  const normalizedPlatform: 'web' | 'mobile' = platform === 'mobile' ? 'mobile' : 'web';

  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status?: number; message: string } | null>(null);

  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [progress, setProgress] = useState<StudentProgress | null>(null);
  const [courseBreakdown, setCourseBreakdown] = useState<CourseProgressBreakdown | null>(null);
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [topics, setTopics] = useState<AcademicTopic[]>([]);

  const [activeLessonId, setActiveLessonId] = useState<string | null>(initialLessonId || null);
  const [expandedChapters, setExpandedChapters] = useState<Record<string, boolean>>({});
  const [contentTab, setContentTab] = useState<'overview' | 'materials' | 'assessments' | 'bookmarks' | 'announcements'>('overview');

  // Player state
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastSavedPosRef = useRef<number>(0);
  const maxWatchedPosRef = useRef<number>(0);
  const startedLessonsRef = useRef<Set<string>>(new Set());
  const [resolvedStreamUrl, setResolvedStreamUrl] = useState<string>('');
  const [streamLoading, setStreamLoading] = useState(false);
  const [streamLockedReason, setStreamLockedReason] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [downloadingMatId, setDownloadingMatId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [lessonNoteDraft, setLessonNoteDraft] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const loadData = async () => {
    setLoading(true);
    setErrorState(null);
    try {
      const loadedCourse = await api.getCourse(courseId);
      setCourse(loadedCourse);

      const [enrRes, progRes, breakdownRes, matRes, examRes, asgRes, notifRes, topicRes] = await Promise.all([
        user?.id ? api.getEnrollments().catch(() => []) : Promise.resolve([]),
        user?.id ? api.getProgress(user.id).catch(() => null) : Promise.resolve(null),
        user?.id && mode !== 'preview' ? api.getCourseProgress(courseId, user.id).catch(() => null) : Promise.resolve(null),
        api.getStudyMaterials().catch(() => []),
        api.getExams().catch(() => []),
        api.getAssignments().catch(() => []),
        api.getNotifications().catch(() => []),
        api.getTopics(courseId).catch(() => [])
      ]);

      setEnrollments(Array.isArray(enrRes) ? enrRes : []);
      if (progRes) setProgress(progRes);
      if (breakdownRes) setCourseBreakdown(breakdownRes);
      setMaterials(Array.isArray(matRes) ? matRes : []);
      setExams(Array.isArray(examRes) ? examRes : []);
      setAssignments(Array.isArray(asgRes) ? asgRes : []);
      setNotifications(Array.isArray(notifRes) ? notifRes : []);
      setTopics(Array.isArray(topicRes) ? topicRes : []);

      // Expand first chapter and choose initial lesson
      const chapters = (loadedCourse.syllabus || []).filter(
        ch => mode === 'preview' || !ch.publicationStatus || ch.publicationStatus === 'published'
      );
      if (chapters.length > 0) {
        setExpandedChapters({ [chapters[0].id]: true });
      }
      if (!activeLessonId) {
        const allPubLessons = chapters.flatMap(ch =>
          (ch.lessons || []).filter(l => mode === 'preview' || !l.publicationStatus || l.publicationStatus === 'published')
        );
        const resumeId = progRes?.lastCourseId === courseId ? progRes?.lastLessonId : undefined;
        const firstAccessible =
          (initialLessonId && allPubLessons.find(l => l.id === initialLessonId)) ||
          (resumeId && allPubLessons.find(l => l.id === resumeId)) ||
          allPubLessons.find(l => l.isFreePreview) ||
          allPubLessons[0];
        if (firstAccessible) {
          setActiveLessonId(firstAccessible.id);
        }
      }
    } catch (err) {
      const apiErr = err as Error & { status?: number };
      setErrorState({
        status: apiErr.status,
        message: apiErr.message || t('কোর্স লোড করতে ব্যর্থ হয়েছে।', 'Failed to load course details.')
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [courseId, mode]);

  const isStaff = Boolean(user && (isAdminRole(user.role) || user.role === 'teacher'));

  const enrollmentRecord = useMemo(
    () => enrollments.find(e => e.courseId === courseId),
    [enrollments, courseId]
  );

  const hasAccess = useMemo(() => {
    if (mode === 'preview' || isStaff) return true;
    if (course && (course.isFree || course.price === 0)) return true;
    if (enrollmentRecord) {
      return enrollmentRecord.status === 'active' || enrollmentRecord.status === 'completed';
    }
    return isEnrolled(courseId);
  }, [mode, isStaff, course, enrollmentRecord, isEnrolled, courseId]);

  const visibleChapters: Chapter[] = useMemo(() => {
    if (!course) return [];
    return [...(course.syllabus || [])]
      .sort((a, b) => (a.order || 999) - (b.order || 999))
      .filter(ch => mode === 'preview' || isStaff || !ch.publicationStatus || ch.publicationStatus === 'published')
      .map(ch => ({
        ...ch,
        lessons: [...(ch.lessons || [])]
          .sort((a, b) => (a.order || 999) - (b.order || 999))
          .filter(l => mode === 'preview' || isStaff || !l.publicationStatus || l.publicationStatus === 'published')
      }));
  }, [course, mode, isStaff]);

  const flatLessons: Lesson[] = useMemo(
    () => visibleChapters.flatMap(ch => ch.lessons || []),
    [visibleChapters]
  );

  const activeLesson: Lesson | null = useMemo(
    () => flatLessons.find(l => l.id === activeLessonId) || flatLessons[0] || null,
    [flatLessons, activeLessonId]
  );

  const activeChapter: Chapter | null = useMemo(() => {
    if (!activeLesson) return null;
    return visibleChapters.find(ch => ch.lessons.some(l => l.id === activeLesson.id)) || null;
  }, [visibleChapters, activeLesson]);

  useEffect(() => {
    if (activeLesson) {
      setLessonNoteDraft(progress?.lessonNotes?.[activeLesson.id] || '');
    }
  }, [activeLesson?.id, progress?.lessonNotes]);

  // Resolve signed stream URL whenever activeLesson changes
  useEffect(() => {
    let cancelled = false;
    const resolveLessonStream = async () => {
      if (!activeLesson || !course) return;
      setStreamLockedReason(null);
      setResolvedStreamUrl('');
      setIsPlaying(false);
      lastSavedPosRef.current = 0;
      maxWatchedPosRef.current =
        progress?.lessonProgress?.[activeLesson.id]?.durationWatchedSeconds ??
        progress?.videoPositions?.[activeLesson.id] ??
        0;

      const canPlayLesson = hasAccess || Boolean(activeLesson.isFreePreview);
      if (!canPlayLesson) {
        setStreamLockedReason(
          enrollmentRecord?.status === 'pending'
            ? t('আপনার এনরোলমেন্ট যাচাইয়ের অপেক্ষায় রয়েছে। অনুমোদনের পরেই এই পাঠটি আনলক হবে।', 'Your enrollment is pending verification. This lesson will unlock once approved.')
            : enrollmentRecord?.status === 'expired'
            ? t('আপনার এনরোলমেন্টের মেয়াদ শেষ হয়েছে। ক্লাস চালু রাখতে রিনিউ করুন।', 'Your enrollment has expired. Renew your plan to regain access.')
            : t('এই প্রিমিয়াম পাঠটি দেখতে কোর্সে এনরোল করুন।', 'Enroll in this course to unlock this lesson video.')
        );
        return;
      }

      // Track authoritative lesson start (without falsely marking completed)
      if (user?.id && mode !== 'preview' && !startedLessonsRef.current.has(activeLesson.id)) {
        startedLessonsRef.current.add(activeLesson.id);
        const chap = visibleChapters.find(ch => ch.lessons.some(l => l.id === activeLesson.id));
        api
          .saveProgress({
            studentId: user.id,
            lessonId: activeLesson.id,
            courseId: course.id,
            chapterId: chap?.id,
            topicId: activeLesson.topicId,
            action: 'start',
            lessonTitle: lang === 'bn' ? activeLesson.titleBn || activeLesson.title : activeLesson.title,
            platform: normalizedPlatform,
            clientVersion: progress?.version
          })
          .then(updated => {
            if (!cancelled) {
              setProgress(updated);
              api.getCourseProgress(course.id, user.id).then(bd => {
                if (!cancelled) setCourseBreakdown(bd);
              }).catch(() => {});
            }
          })
          .catch(() => {});
      }

      setStreamLoading(true);
      try {
        const res = await api.getSignedContentUrl({
          type: 'lesson',
          id: activeLesson.id,
          courseId: course.id
        });
        if (!cancelled) {
          setResolvedStreamUrl(res.url || activeLesson.videoUrl || '');
        }
      } catch (err) {
        if (!cancelled) {
          if (mode === 'preview' || isStaff) {
            setResolvedStreamUrl(activeLesson.videoUrl || '');
          } else {
            const msg = err instanceof Error ? err.message : 'Access restricted';
            setStreamLockedReason(msg);
          }
        }
      } finally {
        if (!cancelled) setStreamLoading(false);
      }
    };
    resolveLessonStream();
    return () => {
      cancelled = true;
    };
  }, [activeLesson?.id, course?.id, hasAccess, mode, isStaff, enrollmentRecord?.status]);

  // Calculate completion metrics (prefer server-calculated rule-aware CourseProgressBreakdown)
  const completedLessonIds = progress?.completedLessonIds || [];
  const completedInCourseCount = courseBreakdown?.completedLessons ?? flatLessons.filter(l => completedLessonIds.includes(l.id)).length;
  const totalInCourseCount = courseBreakdown?.totalLessons ?? flatLessons.length;
  const completionPct =
    courseBreakdown?.completionPercentage ??
    (flatLessons.length > 0 ? Math.round((completedInCourseCount / flatLessons.length) * 100) : 0);
  const completionRuleLabel =
    (courseBreakdown?.completionRule || course?.completionRule) === 'required_lessons'
      ? t('আবশ্যিক পাঠ ভিত্তিক', 'Required Lessons Rule')
      : (courseBreakdown?.completionRule || course?.completionRule) === 'lessons_and_exam'
      ? t('পাঠ + পরীক্ষা উত্তীর্ণ', 'Lessons + Exam Rule')
      : t('সব পাঠ সম্পন্ন ভিত্তিক', 'All Lessons Rule');

  const courseMaterials = useMemo(
    () =>
      materials.filter(
        m =>
          !m.archived &&
          (m.courseId === courseId || (course?.programId && m.programId === course.programId && !m.courseId))
      ),
    [materials, courseId, course?.programId]
  );

  const courseExams = useMemo(
    () => exams.filter(e => !e.archived && (e.courseId === courseId || e.programId === course?.programId)),
    [exams, courseId, course?.programId]
  );

  const courseAssignments = useMemo(
    () => assignments.filter(a => a.courseId === courseId),
    [assignments, courseId]
  );

  const courseAnnouncements = useMemo(() => {
    const now = Date.now();
    return notifications.filter(n => {
      if (n.status && n.status !== 'published') return false;
      if (n.startsAt && new Date(n.startsAt).getTime() > now) return false;
      if (!n.isPermanent && n.expiresAt && new Date(n.expiresAt).getTime() <= now) return false;
      return (
        n.target === 'all' ||
        (n.target === 'course' && n.targetId === courseId) ||
        (n.target === 'program' && n.targetId === course?.programId)
      );
    });
  }, [notifications, courseId, course?.programId]);

  const courseBookmarks: ProgressBookmark[] = useMemo(
    () => (progress?.bookmarks || []).filter(b => b.courseId === courseId || !b.courseId),
    [progress?.bookmarks, courseId]
  );

  const syncPositionToServer = async (
    pos: number,
    completedFlag?: boolean,
    opts?: { allowBackwardSeek?: boolean; videoDuration?: number }
  ) => {
    if (!user?.id || !activeLesson || !course || mode === 'preview') return;
    if (pos > maxWatchedPosRef.current) maxWatchedPosRef.current = pos;
    try {
      const updated = await api.saveProgress({
        studentId: user.id,
        lessonId: activeLesson.id,
        courseId: course.id,
        chapterId: activeChapter?.id,
        topicId: activeLesson.topicId,
        action: completedFlag ? 'complete' : 'heartbeat',
        completed: completedFlag,
        positionSeconds: pos,
        durationWatchedSeconds: Math.max(maxWatchedPosRef.current, pos),
        videoDurationSeconds: opts?.videoDuration || duration || undefined,
        allowBackwardSeek: opts?.allowBackwardSeek,
        clientVersion: progress?.version,
        lessonTitle: lang === 'bn' ? activeLesson.titleBn || activeLesson.title : activeLesson.title,
        platform: normalizedPlatform
      });
      setProgress(updated);
      if (completedFlag) {
        api.getCourseProgress(course.id, user.id).then(setCourseBreakdown).catch(() => {});
      }
    } catch {
      // silent telemetry sync failure
    }
  };

  const handleToggleLessonComplete = async (lesson: Lesson) => {
    if (!user?.id || !course) {
      showToast(t('প্রগ্রেস সংরক্ষণ করতে লগইন করুন।', 'Sign in to save lesson progress.'));
      return;
    }
    if (mode === 'preview') {
      showToast(t('প্রিভিউ মোড: ডেমো প্রগ্রেস সংরক্ষণ নিষ্ক্রিয়।', 'Preview simulation: student DB untouched.'));
      return;
    }
    const nextDone = !completedLessonIds.includes(lesson.id);
    try {
      const updated = await api.saveProgress({
        studentId: user.id,
        lessonId: lesson.id,
        courseId: course.id,
        chapterId: activeChapter?.id,
        topicId: lesson.topicId,
        action: nextDone ? 'complete' : 'reset',
        completed: nextDone,
        positionSeconds: Math.floor(currentTime),
        durationWatchedSeconds: Math.max(maxWatchedPosRef.current, Math.floor(currentTime)),
        videoDurationSeconds: duration || undefined,
        clientVersion: progress?.version,
        lessonTitle: lang === 'bn' ? lesson.titleBn || lesson.title : lesson.title,
        platform: normalizedPlatform
      });
      setProgress(updated);
      const bd = await api.getCourseProgress(course.id, user.id).catch(() => null);
      if (bd) setCourseBreakdown(bd);
      showToast(
        nextDone
          ? t('পাঠ সম্পন্ন হিসেবে চিহ্নিত হয়েছে!', 'Lesson marked completed!')
          : t('পাঠ অসম্পূর্ণ হিসেবে চিহ্নিত হয়েছে।', 'Lesson marked incomplete.')
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Progress update failed');
    }
  };

  const handleAddBookmark = async () => {
    if (!user?.id || !activeLesson || !course) {
      showToast(t('বুকমার্ক সংরক্ষণ করতে লগইন করুন।', 'Sign in to save bookmarks.'));
      return;
    }
    if (mode === 'preview') {
      showToast(t('প্রিভিউ মোডে বুকমার্ক সংরক্ষিত হয় না।', 'Bookmarks disabled in preview mode.'));
      return;
    }
    try {
      const ts = Math.floor(videoRef.current?.currentTime || currentTime || 0);
      const updated = await api.saveProgress({
        studentId: user.id,
        lessonId: activeLesson.id,
        courseId: course.id,
        platform: normalizedPlatform,
        bookmarkAction: 'add',
        bookmark: {
          itemType: 'lesson',
          itemId: activeLesson.id,
          courseId: course.id,
          title: `${activeLesson.titleBn || activeLesson.title} @ ${formatClock(ts)}`,
          timestampSeconds: ts
        }
      });
      setProgress(updated);
      showToast(t(`টাইমস্ট্যাম্প ${formatClock(ts)}-এ বুকমার্ক সংরক্ষিত হয়েছে!`, `Bookmarked at ${formatClock(ts)}!`));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Bookmark failed');
    }
  };

  const handleRemoveBookmark = async (bmId: string) => {
    if (!user?.id) return;
    try {
      const updated = await api.saveProgress({
        studentId: user.id,
        courseId,
        bookmarkAction: 'remove',
        bookmark: { id: bmId }
      });
      setProgress(updated);
    } catch {
      // ignore
    }
  };

  const handleContinueLearning = () => {
    const resumeLesson =
      (progress?.lastCourseId === courseId &&
        progress?.lastLessonId &&
        flatLessons.find(l => l.id === progress.lastLessonId)) ||
      flatLessons.find(l => !completedLessonIds.includes(l.id) && (hasAccess || l.isFreePreview)) ||
      flatLessons[0];
    if (resumeLesson) {
      setActiveLessonId(resumeLesson.id);
      const ch = visibleChapters.find(c => c.lessons.some(l => l.id === resumeLesson.id));
      if (ch) setExpandedChapters(prev => ({ ...prev, [ch.id]: true }));
    }
  };

  const handleDownloadMaterial = async (mat: StudyMaterial) => {
    setDownloadingMatId(mat.id);
    try {
      await api.downloadMaterial(mat.id, `${mat.title}.pdf`);
      showToast(t('ডাউনলোড শুরু হয়েছে!', 'Download started!'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('ডাউনলোড অনুমোদিত নয়।', 'Enrollment required for download.'));
    } finally {
      setDownloadingMatId(null);
    }
  };

  // Loading skeleton
  if (loading) {
    return (
      <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6 animate-pulse">
        <div className="h-10 w-40 bg-neutral-200 dark:bg-neutral-800 rounded-xl" />
        <div className="h-44 bg-neutral-200 dark:bg-neutral-800 rounded-3xl" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-80 bg-neutral-200 dark:bg-neutral-800 rounded-2xl" />
          <div className="h-80 bg-neutral-200 dark:bg-neutral-800 rounded-2xl" />
        </div>
      </div>
    );
  }

  // Archived / Draft / Not Found / Network Error handling
  if (errorState || !course) {
    return (
      <div className="max-w-2xl mx-auto my-12 p-6 sm:p-8 bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-800 shadow-lg text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-amber-100 dark:bg-amber-900/30 text-amber-600 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-black text-neutral-900 dark:text-white">
          {errorState?.status === 410
            ? t('এই কোর্সটি আর্কাইভ করা হয়েছে', 'Course Archived')
            : errorState?.status === 403
            ? t('কোর্সটি বর্তমানে অপ্রকাশিত', 'Course Unavailable')
            : t('কোর্স লোড করা যায়নি', 'Course Unavailable')}
        </h2>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          {errorState?.message || t('কোর্সটি খুঁজে পাওয়া যায়নি।', 'This course could not be found.')}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            onClick={onBack}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-white font-bold text-xs flex items-center gap-2 whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('ফিরে যান', 'Go Back')}</span>
          </button>
          <button
            onClick={loadData}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#FF9933] text-black font-extrabold text-xs flex items-center gap-2 whitespace-nowrap"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{t('পুনরায় চেষ্টা করুন', 'Retry')}</span>
          </button>
        </div>
      </div>
    );
  }

  const ytEmbed = resolvedStreamUrl ? getYoutubeEmbedUrl(resolvedStreamUrl) : null;
  const bannerUrl = course.banner || course.thumbnail;
  const activeLessonIndex = activeLesson ? flatLessons.findIndex(l => l.id === activeLesson.id) : -1;
  const prevLesson = activeLessonIndex > 0 ? flatLessons[activeLessonIndex - 1] : null;
  const nextLesson =
    activeLessonIndex >= 0 && activeLessonIndex < flatLessons.length - 1
      ? flatLessons[activeLessonIndex + 1]
      : null;

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-[#0B0B0C] text-neutral-900 dark:text-neutral-100 pb-16">
      {/* Preview Mode Ribbon */}
      {mode === 'preview' && (
        <div className="bg-[#111111] text-white border-b border-[#FF9933]/40 px-4 py-2.5">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-bold">
              <Eye className="w-4 h-4 text-[#FF9933]" />
              <span className="text-[#FF9933] uppercase tracking-wider font-black">
                {t('স্টুডেন্ট প্রিভিউ মোড', 'Student Preview Mode')}
              </span>
              <span className="text-neutral-300">
                {t('— পেইড লক সাময়িকভাবে খোলা রয়েছে যাতে প্রকাশের আগে অভিজ্ঞতা যাচাই করতে পারেন।', '— Paid Locks Bypassed so you can verify student UX before publishing.')}
              </span>
            </div>
            <button
              onClick={onBack}
              className="px-3 py-1 rounded-lg bg-[#FF9933] text-black font-extrabold whitespace-nowrap"
            >
              {t('প্রিভিউ বন্ধ করুন', 'Exit Preview')}
            </button>
          </div>
        </div>
      )}

      {/* Top Navigation & Course Hero Header */}
      <div className="bg-white dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              onClick={onBack}
              className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-xs font-bold text-neutral-800 dark:text-white whitespace-nowrap transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t('সব কোর্সে ফিরে যান', 'Back to Courses')}</span>
            </button>

            <div className="flex items-center gap-2">
              {hasAccess ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 text-xs font-bold whitespace-nowrap">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {mode === 'preview'
                      ? t('প্রিভিউ অ্যাক্সেস', 'Preview Access')
                      : enrollmentRecord?.status === 'completed'
                      ? t('কোর্স সম্পন্ন', 'Completed')
                      : t('সক্রিয় এনরোলমেন্ট', 'Enrolled & Active')}
                  </span>
                </span>
              ) : (
                onEnrollCourse && (
                  <button
                    onClick={() => onEnrollCourse(course)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FF9933] hover:bg-[#ffaa55] text-black font-extrabold text-xs whitespace-nowrap shadow-xs"
                  >
                    {t(`এখনই ভর্তি হন · ₹${course.price}`, `Enroll Now · ₹${course.price}`)}
                  </button>
                )
              )}
            </div>
          </div>

          {/* Hero Banner Card */}
          <div className="relative rounded-3xl overflow-hidden border border-neutral-200 dark:border-neutral-800 bg-[#111111] text-white">
            {bannerUrl ? (
              <img
                src={bannerUrl}
                alt={course.title}
                className="w-full h-44 sm:h-52 object-cover opacity-35"
              />
            ) : (
              <div
                className="w-full h-44 sm:h-52 opacity-25"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 20% 30%, #FF9933 0%, transparent 45%), radial-gradient(circle at 80% 70%, #ffffff 0%, transparent 40%)'
                }}
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/70 to-black/30 p-5 sm:p-7 flex flex-col justify-between">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                <span className="px-2.5 py-0.5 rounded-md bg-[#FF9933] text-black uppercase tracking-wider">
                  {course.subject || 'Physics'}
                </span>
                {course.courseType && (
                  <span className="px-2.5 py-0.5 rounded-md bg-white/10 text-neutral-200 uppercase">
                    {course.courseType}
                  </span>
                )}
                <span className="px-2.5 py-0.5 rounded-md bg-white/10 text-neutral-200 font-mono tabular-nums">
                  {visibleChapters.length} {t('অধ্যায়', 'Chapters')} · {flatLessons.length} {t('পাঠ', 'Lessons')}
                </span>
              </div>

              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="space-y-1 max-w-3xl">
                  <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-white">
                    {lang === 'bn' ? course.titleBn || course.title : course.title}
                  </h1>
                  <p className="text-xs sm:text-sm text-neutral-300 line-clamp-2">
                    {lang === 'bn'
                      ? course.shortDescriptionBn || course.descriptionBn || course.description
                      : course.shortDescription || course.description}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-neutral-300">
                    <span className="font-semibold text-[#FF9933]">
                      {course.facultyName || 'Subrata Acharya, M.Sc.'}
                    </span>
                    {course.facultyDesignation && (
                      <span className="text-neutral-400">• {course.facultyDesignation}</span>
                    )}
                    <span className="inline-flex items-center gap-1 text-neutral-400">
                      <Clock className="w-3.5 h-3.5" /> {course.duration}
                    </span>
                  </div>
                </div>

                {/* Progress & Continue Learning */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                  <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl px-4 py-2.5 min-w-[190px]">
                    <div className="flex items-center justify-between text-[11px] text-neutral-300 mb-1">
                      <span>{t('সম্পন্ন প্রগ্রেস', 'Progress')}</span>
                      <span className="font-mono tabular-nums font-black text-[#FF9933]">{completionPct}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-white/20 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#FF9933] transition-all duration-300"
                        style={{ width: `${completionPct}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-neutral-300 mt-1 tabular-nums">
                      {completedInCourseCount}/{totalInCourseCount} {t('পাঠ', 'lessons')} · {completionRuleLabel}
                    </p>
                  </div>
                  <button
                    onClick={handleContinueLearning}
                    className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-[#FF9933] hover:bg-[#ffaa55] text-black font-extrabold text-xs flex items-center justify-center gap-2 whitespace-nowrap shadow-md"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>{t('শেখা চালিয়ে যান', 'Continue Learning')}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Split Workspace: Player + Tabs (Left 2 cols) & Curriculum Tree (Right 1 col) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* LEFT WORKSPACE */}
        <div className="lg:col-span-2 space-y-5">
          {/* Active Lesson Player Stage */}
          <div className="bg-[#111111] rounded-3xl overflow-hidden border border-neutral-800 shadow-lg text-white">
            <div className="relative aspect-video bg-black flex items-center justify-center">
              {streamLoading ? (
                <div className="flex flex-col items-center gap-2 text-xs text-neutral-400">
                  <RefreshCw className="w-6 h-6 animate-spin text-[#FF9933]" />
                  <span>{t('নিরাপদ ভিডিও স্ট্রিম লোড হচ্ছে...', 'Preparing secure lesson stream...')}</span>
                </div>
              ) : streamLockedReason ? (
                <div className="p-6 text-center max-w-md space-y-4">
                  <div className="w-14 h-14 rounded-2xl bg-[#FF9933]/15 text-[#FF9933] flex items-center justify-center mx-auto">
                    <Lock className="w-7 h-7" />
                  </div>
                  <h3 className="text-base font-black text-white">
                    {activeLesson ? (lang === 'bn' ? activeLesson.titleBn || activeLesson.title : activeLesson.title) : t('পাঠ লক করা', 'Lesson Locked')}
                  </h3>
                  <p className="text-xs text-neutral-300 leading-relaxed">{streamLockedReason}</p>
                  {onEnrollCourse && course && (
                    <button
                      onClick={() => onEnrollCourse(course)}
                      className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#FF9933] hover:bg-[#ffaa55] text-black font-extrabold text-xs whitespace-nowrap"
                    >
                      {t('কোর্স আনলক করুন', 'Unlock Full Course')}
                    </button>
                  )}
                </div>
              ) : ytEmbed ? (
                <iframe
                  src={ytEmbed}
                  title={activeLesson?.title || 'Lesson Video'}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : resolvedStreamUrl ? (
                <video
                  ref={videoRef}
                  src={resolvedStreamUrl}
                  poster={course.thumbnail || undefined}
                  muted={isMuted}
                  onLoadedMetadata={() => {
                    if (videoRef.current && activeLesson) {
                      setDuration(videoRef.current.duration || 0);
                      const savedPos = progress?.videoPositions?.[activeLesson.id];
                      if (savedPos && savedPos > 3 && savedPos < (videoRef.current.duration || Infinity) - 2) {
                        videoRef.current.currentTime = savedPos;
                        setCurrentTime(savedPos);
                      }
                    }
                  }}
                  onTimeUpdate={() => {
                    if (!videoRef.current || !activeLesson) return;
                    const tNow = videoRef.current.currentTime;
                    const durNow = videoRef.current.duration || duration || 0;
                    setCurrentTime(tNow);
                    if (durNow) setDuration(durNow);
                    if (Math.abs(tNow - lastSavedPosRef.current) >= 5) {
                      lastSavedPosRef.current = tNow;
                      const threshold = (activeLesson.completionThresholdPercent || course.minWatchPercent || 85) / 100;
                      const nearEnd = durNow > 0 && tNow / durNow >= threshold;
                      syncPositionToServer(tNow, nearEnd ? true : undefined, { videoDuration: durNow });
                    }
                  }}
                  onPause={() => {
                    setIsPlaying(false);
                    if (videoRef.current) {
                      syncPositionToServer(videoRef.current.currentTime, undefined, {
                        videoDuration: videoRef.current.duration || duration
                      });
                    }
                  }}
                  onPlay={() => setIsPlaying(true)}
                  onClick={() => {
                    if (!videoRef.current) return;
                    if (videoRef.current.paused) videoRef.current.play();
                    else videoRef.current.pause();
                  }}
                  className="w-full h-full object-contain bg-black cursor-pointer"
                />
              ) : (
                <div className="p-6 text-center space-y-2 text-neutral-400">
                  <BookOpen className="w-10 h-10 mx-auto text-[#FF9933]" />
                  <p className="text-sm font-bold text-white">
                    {activeLesson
                      ? lang === 'bn'
                        ? activeLesson.titleBn || activeLesson.title
                        : activeLesson.title
                      : t('পাঠ নির্বাচন করুন', 'Select a lesson to begin')}
                  </p>
                  <p className="text-xs text-neutral-400">
                    {t('এই পাঠে পাঠ্য নোট ও ফর্মুলা রেফারেন্স নিচে যুক্ত আছে।', 'Concept notes and formula references for this lesson are available below.')}
                  </p>
                </div>
              )}
            </div>

            {/* Player Controls Bar (for native video / lesson actions) */}
            {activeLesson && !streamLockedReason && (
              <div className="p-3 sm:p-4 bg-neutral-950 border-t border-neutral-800 space-y-2.5 text-xs">
                {!ytEmbed && resolvedStreamUrl && duration > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="font-mono tabular-nums text-[11px] text-neutral-400 w-10">
                      {formatClock(currentTime)}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={Math.floor(duration)}
                      value={Math.min(Math.floor(currentTime), Math.floor(duration))}
                      onChange={e => {
                        const nextSec = Number(e.target.value);
                        setCurrentTime(nextSec);
                        if (videoRef.current) videoRef.current.currentTime = nextSec;
                        lastSavedPosRef.current = nextSec;
                        syncPositionToServer(nextSec, undefined, { allowBackwardSeek: true, videoDuration: duration });
                      }}
                      aria-label="Seek video timeline"
                      className="flex-1 accent-[#FF9933] h-2 cursor-pointer"
                    />
                    <span className="font-mono tabular-nums text-[11px] text-neutral-400 w-10 text-right">
                      {formatClock(duration)}
                    </span>
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5">
                  {!ytEmbed && resolvedStreamUrl && (
                    <>
                      <button
                        onClick={() => {
                          if (!videoRef.current) return;
                          if (videoRef.current.paused) videoRef.current.play();
                          else videoRef.current.pause();
                        }}
                        className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-[#FF9933] text-black font-bold flex items-center justify-center"
                        aria-label={isPlaying ? 'Pause' : 'Play'}
                      >
                        {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      </button>
                      <span className="font-mono tabular-nums text-neutral-300">
                        {formatClock(currentTime)} / {formatClock(duration)}
                      </span>
                    </>
                  )}
                  <button
                    onClick={handleAddBookmark}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Bookmark className="w-3.5 h-3.5 text-[#FF9933]" />
                    <span>{t(`বুকমার্ক ${formatClock(currentTime)}`, `Bookmark @ ${formatClock(currentTime)}`)}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!ytEmbed && resolvedStreamUrl && (
                    <div className="flex items-center gap-1 bg-neutral-900 p-1 rounded-xl">
                      {[0.75, 1, 1.25, 1.5, 2].map(rate => (
                        <button
                          key={rate}
                          onClick={() => {
                            setPlaybackRate(rate);
                            if (videoRef.current) videoRef.current.playbackRate = rate;
                          }}
                          className={`px-2 py-1 rounded-lg text-[11px] font-mono font-bold ${
                            playbackRate === rate
                              ? 'bg-[#FF9933] text-black'
                              : 'text-neutral-400 hover:text-white'
                          }`}
                        >
                          {rate}x
                        </button>
                      ))}
                      <button
                        onClick={() => setIsMuted(!isMuted)}
                        className="p-1.5 text-neutral-400 hover:text-white"
                        aria-label="Toggle Mute"
                      >
                        {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                      </button>
                      <button
                        onClick={() => {
                          if (videoRef.current) {
                            if (document.fullscreenElement) document.exitFullscreen();
                            else videoRef.current.requestFullscreen();
                          }
                        }}
                        className="p-1.5 text-neutral-400 hover:text-white"
                        aria-label="Fullscreen"
                      >
                        <Maximize className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  <button
                    onClick={() => handleToggleLessonComplete(activeLesson)}
                    className={`min-h-[44px] px-4 py-2 rounded-xl font-extrabold text-xs inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                      completedLessonIds.includes(activeLesson.id)
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#FF9933] text-black hover:bg-[#ffaa55]'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {completedLessonIds.includes(activeLesson.id)
                        ? t('সম্পন্ন হয়েছে', 'Completed')
                        : t('সম্পন্ন চিহ্নিত করুন', 'Mark Complete')}
                    </span>
                  </button>
                </div>
                </div>
              </div>
            )}
          </div>

          {/* Active Lesson Info + Next/Prev Navigation */}
          {activeLesson && (
            <div className="bg-white dark:bg-neutral-900 rounded-2xl p-5 border border-neutral-200 dark:border-neutral-800 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#FF9933]">
                    {activeChapter ? (lang === 'bn' ? activeChapter.titleBn || activeChapter.title : activeChapter.title) : course.subject}
                  </p>
                  <h2 className="text-lg font-black text-neutral-900 dark:text-white mt-0.5">
                    {lang === 'bn' ? activeLesson.titleBn || activeLesson.title : activeLesson.title}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  {prevLesson && (
                    <button
                      onClick={() => setActiveLessonId(prevLesson.id)}
                      className="min-h-[44px] px-3 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-xs font-bold whitespace-nowrap"
                    >
                      ← {t('পূর্ববর্তী', 'Previous')}
                    </button>
                  )}
                  {nextLesson && (
                    <button
                      onClick={() => setActiveLessonId(nextLesson.id)}
                      className="min-h-[44px] px-3 py-2 rounded-xl bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black text-xs font-bold whitespace-nowrap"
                    >
                      {t('পরবর্তী পাঠ', 'Next Lesson')} →
                    </button>
                  )}
                </div>
              </div>

              {(activeLesson.description || activeLesson.descriptionBn || activeLesson.notes || activeLesson.notesBn) && (
                <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed whitespace-pre-line">
                  {lang === 'bn'
                    ? activeLesson.notesBn || activeLesson.descriptionBn || activeLesson.notes || activeLesson.description
                    : activeLesson.notes || activeLesson.description || activeLesson.notesBn}
                </div>
              )}

              {activeLesson.formulaRefs && activeLesson.formulaRefs.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-neutral-500">
                    <Sigma className="w-3.5 h-3.5 text-[#FF9933]" />
                    {t('গুরুত্বপূর্ণ সূত্র:', 'Key Formulas:')}
                  </span>
                  {activeLesson.formulaRefs.map((f, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded-lg bg-orange-50 dark:bg-orange-950/40 text-[#c96a00] dark:text-[#FF9933] font-mono text-xs font-bold border border-orange-200 dark:border-orange-900/50"
                    >
                      {f}
                    </span>
                  ))}
                </div>
              )}

              {/* Personal Lesson Notes (Synced to Central Backend) */}
              {mode !== 'preview' && user?.id && (
                <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                      {t('আমার ব্যক্তিগত পাঠ নোট (Synced)', 'My Lesson Notes (Synced)')}
                    </span>
                    <button
                      type="button"
                      disabled={savingNote}
                      onClick={async () => {
                        if (!course || !activeLesson) return;
                        setSavingNote(true);
                        try {
                          const updated = await api.saveProgress({
                            studentId: user.id,
                            lessonId: activeLesson.id,
                            courseId: course.id,
                            platform: normalizedPlatform,
                            lessonNote: { lessonId: activeLesson.id, text: lessonNoteDraft }
                          });
                          setProgress(updated);
                          showToast(t('নোট সংরক্ষিত হয়েছে!', 'Lesson note saved!'));
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : 'Failed to save note');
                        } finally {
                          setSavingNote(false);
                        }
                      }}
                      className="min-h-[36px] px-3 py-1 rounded-lg bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black text-[11px] font-bold"
                    >
                      {savingNote ? t('সংরক্ষণ হচ্ছে...', 'Saving...') : t('নোট সেভ করুন', 'Save Note')}
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={lessonNoteDraft}
                    onChange={e => setLessonNoteDraft(e.target.value)}
                    placeholder={t('এই পাঠের গুরুত্বপূর্ণ পয়েন্ট বা সূত্র নিজের ভাষায় লিখে রাখুন...', 'Write key points or formulas from this lesson...')}
                    className="w-full p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/70 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-[#FF9933]"
                  />
                </div>
              )}
            </div>
          )}

          {/* Workspace Tabs: Overview, Materials, Assessments, Bookmarks, Announcements */}
          <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
            <div className="flex overflow-x-auto border-b border-neutral-200 dark:border-neutral-800 px-3 pt-2 gap-1 text-xs font-bold">
              {[
                { id: 'overview', label: t('কোর্স বিবরণ', 'Overview'), icon: BookOpen },
                { id: 'materials', label: t(`নোটস ও PDF (${courseMaterials.length})`, `Materials (${courseMaterials.length})`), icon: FileText },
                { id: 'assessments', label: t(`পরীক্ষা ও অ্যাসাইনমেন্ট (${courseExams.length + courseAssignments.length})`, `Assessments (${courseExams.length + courseAssignments.length})`), icon: Award },
                { id: 'bookmarks', label: t(`বুকমার্ক (${courseBookmarks.length})`, `Bookmarks (${courseBookmarks.length})`), icon: Bookmark },
                { id: 'announcements', label: t(`ঘোষণা (${courseAnnouncements.length})`, `Announcements (${courseAnnouncements.length})`), icon: Bell }
              ].map(tab => {
                const Icon = tab.icon;
                const active = contentTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setContentTab(tab.id as typeof contentTab)}
                    className={`min-h-[44px] px-3.5 py-2 inline-flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors ${
                      active
                        ? 'border-[#FF9933] text-[#FF9933]'
                        : 'border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="p-5">
              {contentTab === 'overview' && (
                <div className="space-y-4 text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
                  <p>{lang === 'bn' ? course.descriptionBn || course.description : course.description}</p>
                  {course.previewContent && (
                    <div className="p-4 rounded-2xl bg-orange-50/60 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-900/40">
                      <p className="text-xs font-black text-[#FF9933] uppercase tracking-wider mb-1">
                        {t('সিলেবাস প্রিভিউ হাইলাইটস', 'Preview Highlights')}
                      </p>
                      <p className="text-xs">
                        {lang === 'bn' ? course.previewContentBn || course.previewContent : course.previewContent}
                      </p>
                    </div>
                  )}
                  {topics.length > 0 && (
                    <div className="space-y-2 pt-2">
                      <h4 className="text-xs font-black uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-[#FF9933]" />
                        {t('সংযুক্ত টপিক ও মডিউল', 'Linked Academic Topics')}
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {topics.map(tp => (
                          <div
                            key={tp.id}
                            className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 text-xs"
                          >
                            <p className="font-bold text-neutral-900 dark:text-white">
                              {lang === 'bn' ? tp.titleBn || tp.title : tp.title}
                            </p>
                            <p className="text-[11px] text-neutral-500 mt-0.5">
                              {tp.chapterTitle} {tp.difficulty ? `· ${tp.difficulty}` : ''}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {contentTab === 'materials' && (
                <div className="space-y-2.5">
                  {courseMaterials.length === 0 ? (
                    <p className="text-xs text-neutral-500 py-4 text-center">
                      {t('এই কোর্সের জন্য এখনো কোনো নোটস বা PDF আপলোড হয়নি।', 'No study materials linked to this course yet.')}
                    </p>
                  ) : (
                    courseMaterials.map(mat => (
                      <div
                        key={mat.id}
                        className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3 bg-neutral-50/70 dark:bg-neutral-800/40"
                      >
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#FF9933]">
                            {mat.category.replace('_', ' ')} · {mat.chapter}
                          </span>
                          <h4 className="text-xs sm:text-sm font-bold text-neutral-900 dark:text-white truncate">
                            {lang === 'bn' ? mat.titleBn || mat.title : mat.title}
                          </h4>
                          <p className="text-[11px] text-neutral-500 font-mono tabular-nums">
                            {mat.fileSize} · {mat.pages} pages · File: {(mat.fileLanguage || (mat.language === 'bn' ? 'bn' : 'en')).toUpperCase()} · Meta: {(mat.metadataLanguage || (mat.language === 'both' ? 'BN/EN' : mat.language || 'EN')).toUpperCase()} · {mat.accessRule || 'enrolled'}
                          </p>
                        </div>
                        <button
                          onClick={() => handleDownloadMaterial(mat)}
                          disabled={downloadingMatId === mat.id}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{downloadingMatId === mat.id ? t('নামছে...', 'Downloading...') : t('ডাউনলোড', 'Download')}</span>
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}

              {contentTab === 'assessments' && (
                <div className="space-y-3">
                  {courseExams.length === 0 && courseAssignments.length === 0 ? (
                    <p className="text-xs text-neutral-500 py-4 text-center">
                      {t('কোনো পরীক্ষা বা অ্যাসাইনমেন্ট যুক্ত নেই।', 'No linked tests or assignments yet.')}
                    </p>
                  ) : (
                    <>
                      {courseExams.map(ex => (
                        <div
                          key={ex.id}
                          className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3"
                        >
                          <div>
                            <span className="text-[10px] font-bold uppercase text-emerald-600">Exam · {ex.status}</span>
                            <h4 className="text-xs sm:text-sm font-bold text-neutral-900 dark:text-white">
                              {lang === 'bn' ? ex.titleBn || ex.title : ex.title}
                            </h4>
                            <p className="text-[11px] text-neutral-500 font-mono tabular-nums">
                              {ex.durationMinutes} mins · {ex.totalMarks} Marks
                            </p>
                          </div>
                          {onStartExam ? (
                            <button
                              type="button"
                              onClick={() => onStartExam(ex)}
                              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FF9933] text-black text-xs font-black whitespace-nowrap"
                            >
                              {t('পরীক্ষা দিন', 'Start Test')}
                            </button>
                          ) : (
                            <span className="text-[11px] font-bold text-[#FF9933] whitespace-nowrap">
                              {t('ড্যাশবোর্ডে পরীক্ষা দিন', 'Take in Exam Hub')}
                            </span>
                          )}
                        </div>
                      ))}
                      {courseAssignments.map(asg => (
                        <div
                          key={asg.id}
                          className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3"
                        >
                          <div>
                            <span className="text-[10px] font-bold uppercase text-blue-600">Assignment · {asg.status}</span>
                            <h4 className="text-xs sm:text-sm font-bold text-neutral-900 dark:text-white">
                              {lang === 'bn' ? asg.titleBn || asg.title : asg.title}
                            </h4>
                            <p className="text-[11px] text-neutral-500 font-mono tabular-nums">
                              Deadline: {asg.deadline} · {asg.totalMarks} Marks
                            </p>
                          </div>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              )}

              {contentTab === 'bookmarks' && (
                <div className="space-y-2.5">
                  {courseBookmarks.length === 0 ? (
                    <p className="text-xs text-neutral-500 py-4 text-center">
                      {t('এখনো কোনো বুকমার্ক যোগ করা হয়নি। ভিডিও চলাকালীন Bookmark বোতামে ক্লিক করুন।', 'No bookmarks saved yet. Click Bookmark while watching any lesson.')}
                    </p>
                  ) : (
                    courseBookmarks.map(bm => (
                      <div
                        key={bm.id}
                        className="p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3"
                      >
                        <button
                          onClick={() => {
                            setActiveLessonId(bm.itemId);
                            if (typeof bm.timestampSeconds === 'number' && videoRef.current) {
                              videoRef.current.currentTime = bm.timestampSeconds;
                            }
                          }}
                          className="text-left flex-1 min-w-0"
                        >
                          <p className="text-xs font-bold text-neutral-900 dark:text-white truncate">{bm.title}</p>
                          <p className="text-[10px] text-neutral-500 font-mono tabular-nums">
                            {typeof bm.timestampSeconds === 'number' ? `@ ${formatClock(bm.timestampSeconds)}` : ''} · {new Date(bm.createdAt).toLocaleDateString()}
                          </p>
                        </button>
                        <button
                          onClick={() => handleRemoveBookmark(bm.id)}
                          className="p-2 text-neutral-400 hover:text-red-600"
                          aria-label="Remove bookmark"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}

              {contentTab === 'announcements' && (
                <div className="space-y-2.5">
                  {courseAnnouncements.length === 0 ? (
                    <p className="text-xs text-neutral-500 py-4 text-center">
                      {t('কোনো ঘোষণা নেই।', 'No announcements right now.')}
                    </p>
                  ) : (
                    courseAnnouncements.map(n => (
                      <div
                        key={n.id}
                        className="p-3.5 rounded-xl bg-orange-50/50 dark:bg-neutral-800/60 border border-orange-200/70 dark:border-neutral-700"
                      >
                        <h4 className="text-xs font-black text-neutral-900 dark:text-white">
                          {lang === 'bn' ? n.titleBn || n.title : n.title}
                        </h4>
                        <p className="text-xs text-neutral-600 dark:text-neutral-300 mt-1">
                          {lang === 'bn' ? n.messageBn || n.message : n.message}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT SIDEBAR: CHAPTERS & LESSONS ACCORDION */}
        <div className="bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-800 overflow-hidden shadow-xs">
          <div className="p-4 sm:p-5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-black text-neutral-900 dark:text-white">
                {t('কোর্স সিলেবাস ও পাঠক্রম', 'Course Curriculum')}
              </h3>
              <p className="text-[11px] text-neutral-500 font-mono tabular-nums mt-0.5">
                {completedInCourseCount}/{flatLessons.length} {t('পাঠ সম্পন্ন', 'lessons completed')}
              </p>
            </div>
            <Sparkles className="w-4 h-4 text-[#FF9933]" />
          </div>

          <div className="divide-y divide-neutral-200 dark:divide-neutral-800 max-h-[75vh] overflow-y-auto">
            {visibleChapters.length === 0 ? (
              <div className="p-6 text-center text-xs text-neutral-500">
                {t('এই কোর্সে এখনো কোনো অধ্যায় যুক্ত করা হয়নি।', 'No published chapters yet.')}
              </div>
            ) : (
              visibleChapters.map((chap, idx) => {
                const isExp = expandedChapters[chap.id] ?? idx === 0;
                const chapBreakdown = courseBreakdown?.chapters.find(c => c.chapterId === chap.id);
                const chapCompletedCount = chapBreakdown?.completedLessons ?? chap.lessons.filter(l => completedLessonIds.includes(l.id)).length;
                const chapTotalCount = chapBreakdown?.totalLessons ?? chap.lessons.length;
                const chapPct = chapBreakdown?.completionPercentage ?? (chapTotalCount > 0 ? Math.round((chapCompletedCount / chapTotalCount) * 100) : 0);
                const chapDone = chapTotalCount > 0 && chapCompletedCount === chapTotalCount;
                return (
                  <div key={chap.id}>
                    <button
                      onClick={() => setExpandedChapters(prev => ({ ...prev, [chap.id]: !isExp }))}
                      className="w-full p-4 flex items-center justify-between gap-2 text-left hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span
                          className={`w-7 h-7 rounded-xl text-xs font-mono font-black flex items-center justify-center shrink-0 ${
                            chapDone
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                              : chapCompletedCount > 0
                              ? 'bg-orange-100 text-[#c96a00] dark:bg-orange-950/60 dark:text-[#FF9933]'
                              : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200'
                          }`}
                        >
                          {chapDone ? '✓' : idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <h4 className="text-xs font-bold text-neutral-900 dark:text-white truncate">
                            {lang === 'bn' ? chap.titleBn || chap.title : chap.title}
                          </h4>
                          <div className="flex items-center gap-2 mt-0.5">
                            <p className="text-[10px] text-neutral-500 font-mono tabular-nums">
                              {chapCompletedCount}/{chapTotalCount} {t('পাঠ', 'lessons')} · {chapPct}%
                              {chap.estimatedMinutes ? ` · ${chap.estimatedMinutes}m` : ''}
                            </p>
                          </div>
                          <div className="w-full h-1 bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden mt-1.5">
                            <div
                              className={`h-full transition-all ${chapDone ? 'bg-emerald-500' : 'bg-[#FF9933]'}`}
                              style={{ width: `${chapPct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                      {isExp ? (
                        <ChevronUp className="w-4 h-4 text-neutral-400 shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-neutral-400 shrink-0" />
                      )}
                    </button>

                    {isExp && (
                      <div className="bg-neutral-50/70 dark:bg-neutral-950/50 divide-y divide-neutral-100 dark:divide-neutral-800/80">
                        {chap.lessons.map((les, lIdx) => {
                          const isCurrent = activeLesson?.id === les.id;
                          const lesProg = progress?.lessonProgress?.[les.id];
                          const lesBd = chapBreakdown?.lessons.find(item => item.lessonId === les.id);
                          const isDone = completedLessonIds.includes(les.id) || lesBd?.status === 'completed';
                          const lesStatus = isDone
                            ? 'completed'
                            : lesBd?.status || lesProg?.status || 'not_started';
                          const lesPct = lesBd?.completionPercentage ?? lesProg?.completionPercentage ?? 0;
                          const isUnlocked = hasAccess || Boolean(les.isFreePreview);
                          return (
                            <button
                              key={les.id}
                              onClick={() => setActiveLessonId(les.id)}
                              className={`w-full px-4 py-3 min-h-[44px] flex items-center justify-between gap-2 text-left text-xs transition-colors ${
                                isCurrent
                                  ? 'bg-orange-50 dark:bg-orange-950/30 ring-1 ring-inset ring-[#FF9933]/60'
                                  : 'hover:bg-neutral-100/70 dark:hover:bg-neutral-800/40'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {isDone ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                ) : isUnlocked ? (
                                  <Play className={`w-4 h-4 shrink-0 ${isCurrent ? 'text-[#FF9933]' : 'text-neutral-400'}`} />
                                ) : (
                                  <Lock className="w-4 h-4 text-neutral-400 shrink-0" />
                                )}
                                <div className="min-w-0">
                                  <p
                                    className={`font-semibold truncate ${
                                      isCurrent ? 'text-black dark:text-white font-bold' : 'text-neutral-800 dark:text-neutral-200'
                                    }`}
                                  >
                                    {lIdx + 1}. {lang === 'bn' ? les.titleBn || les.title : les.title}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-neutral-500 tabular-nums">
                                    <span className="font-mono">{les.duration}</span>
                                    {lesStatus === 'in_progress' && (
                                      <span className="text-[#c96a00] dark:text-[#FF9933] font-bold">
                                        · {t(`চলমান ${lesPct}%`, `In Progress · ${lesPct}%`)}
                                      </span>
                                    )}
                                    {lesStatus === 'started' && (
                                      <span className="text-sky-600 dark:text-sky-400 font-semibold">
                                        · {t('শুরু হয়েছে', 'Started')}
                                      </span>
                                    )}
                                    {les.isFreePreview && !hasAccess && (
                                      <span className="px-1.5 py-0.2 rounded bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 font-bold">
                                        {t('ফ্রি প্রিভিউ', 'Free Preview')}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                              <ChevronRight className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl bg-[#111111] text-white text-xs font-bold shadow-2xl border border-[#FF9933]/50 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#FF9933]" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
};
