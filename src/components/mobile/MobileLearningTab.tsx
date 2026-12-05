import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { api } from '../../services/api';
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
  LiveClassReminder,
  AcademicCalendarEvent,
  StudentMyProgressReport
} from '../../types';
import { COMMON_TIMEZONES, formatDateTimeInTz, getBrowserTimezone } from '../../utils/time';
import {
  Radio,
  Play,
  Download,
  TrendingUp,
  CalendarCheck,
  MessageSquare,
  Bookmark,
  Send,
  Bell,
  BellOff,
  Calendar,
  RefreshCw,
  Globe,
  Search,
  AlertCircle,
  Paperclip,
  Eye,
  X
} from 'lucide-react';

export type MobileLearningSubTab =
  | 'courses'
  | 'progress'
  | 'batches'
  | 'live'
  | 'calendar'
  | 'recorded'
  | 'materials'
  | 'assignments'
  | 'exams'
  | 'results'
  | 'attendance'
  | 'doubts'
  | 'saved';

interface MobileLearningTabProps {
  initialSubTab?: MobileLearningSubTab;
  subTabTrigger?: number;
  programs: Program[];
  courses: Course[];
  batches: Batch[];
  liveClasses: LiveClass[];
  recordedClasses: RecordedClass[];
  studyMaterials: StudyMaterial[];
  assignments: Assignment[];
  exams: Exam[];
  progress: StudentProgress | null;
  attendanceSummary: StudentAttendanceSummary | null;
  attendanceRecords: AttendanceRecord[];
  submissions: AssignmentSubmission[];
  examAttempts: ExamAttempt[];
  doubts: StudentDoubt[];
  onRefreshStudentState: () => Promise<void>;
  onRefreshData?: () => void;
  onOpenCourse: (courseId: string, lessonId?: string) => void;
  onOpenExam: (exam: Exam) => void;
  onOpenVideo: (rec: RecordedClass, playlist?: RecordedClass[]) => void;
  onOpenLiveDetail: (liveClass: LiveClass) => void;
  onSelectCourseToEnroll: (course: Course) => void;
}

function sanitizeHref(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith('/api/') || trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return null;
}

function formatDurationSeconds(secs?: number): string {
  if (secs === undefined || secs === null) return '—';
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}m ${s}s`;
}

export const MobileLearningTab: React.FC<MobileLearningTabProps> = ({
  initialSubTab = 'courses',
  subTabTrigger = 0,
  programs,
  courses,
  batches,
  liveClasses,
  recordedClasses,
  studyMaterials,
  assignments,
  exams,
  progress,
  attendanceSummary,
  attendanceRecords,
  submissions,
  examAttempts,
  doubts,
  onRefreshStudentState,
  onRefreshData,
  onOpenCourse,
  onOpenExam,
  onOpenVideo,
  onOpenLiveDetail,
  onSelectCourseToEnroll
}) => {
  const { user } = useAuth();
  const { t } = useLanguage();

  const [subTab, setSubTab] = useState<MobileLearningSubTab>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab, subTabTrigger]);

  // Live class filter, timezone & centralized reminder state
  const [mobileTz, setMobileTz] = useState<string>(() => getBrowserTimezone() || 'Asia/Kolkata');
  const [liveFilter, setLiveFilter] = useState<'all' | 'live' | 'upcoming' | 'completed' | 'cancelled'>('all');
  const [remindersMap, setRemindersMap] = useState<Record<string, LiveClassReminder>>({});
  const [reminderBusyId, setReminderBusyId] = useState<string | null>(null);
  const [reminderNotice, setReminderNotice] = useState<string | null>(null);

  // Calendar tab state
  const [calendarEvents, setCalendarEvents] = useState<AcademicCalendarEvent[]>([]);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const [calendarFilter, setCalendarFilter] = useState<'all' | 'live_class' | 'exam' | 'assignment'>('all');

  // Recorded filters
  const [recSearch, setRecSearch] = useState('');
  const [recCourseFilter, setRecCourseFilter] = useState('all');
  const [recChapterFilter, setRecChapterFilter] = useState('all');
  const [recTeacherFilter, setRecTeacherFilter] = useState('all');
  const [recCompletedOnly, setRecCompletedOnly] = useState(false);

  // Materials filter & status
  const [matCategory, setMatCategory] = useState('all');
  const [matSubject, setMatSubject] = useState('all');
  const [matError, setMatError] = useState<string | null>(null);

  // Assignment submit state
  const [submittingAsgId, setSubmittingAsgId] = useState<string | null>(null);
  const [asgNote, setAsgNote] = useState('');
  const [asgFileName, setAsgFileName] = useState('');
  const [asgFileUrl, setAsgFileUrl] = useState('');
  const [asgFiles, setAsgFiles] = useState<{ name: string; url: string; mimeType?: string; sizeBytes?: number }[]>([]);
  const [asgUploading, setAsgUploading] = useState(false);
  const [asgBusy, setAsgBusy] = useState(false);
  const [asgConfirmFinal, setAsgConfirmFinal] = useState(false);
  const [asgError, setAsgError] = useState<string | null>(null);
  const [selectedResultAttempt, setSelectedResultAttempt] = useState<ExamAttempt | null>(null);
  const [myProgressReport, setMyProgressReport] = useState<StudentMyProgressReport | null>(null);
  const [loadingProgress, setLoadingProgress] = useState(false);
  const [progressRange, setProgressRange] = useState<'today' | '7d' | '30d' | 'all'>('30d');

  const publishedAttempts = examAttempts.filter(a => !a.resultStatus || a.resultStatus === 'published');

  const handleDownloadOwnSubFile = async (submissionId: string, fileUrl?: string, fileName?: string) => {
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
      setAsgError(err instanceof Error ? err.message : t('ফাইল ডাউনলোড ব্যর্থ হয়েছে।', 'Could not download file.'));
    }
  };

  // Doubt submit state
  const [doubtChapter, setDoubtChapter] = useState('Current Electricity');
  const [doubtText, setDoubtText] = useState('');
  const [doubtBusy, setDoubtBusy] = useState(false);
  const [doubtSuccess, setDoubtSuccess] = useState(false);

  const syncReminderMap = (list: LiveClassReminder[]) => {
    const map: Record<string, LiveClassReminder> = {};
    list.forEach(item => {
      map[item.liveClassId] = item;
    });
    setRemindersMap(map);
  };

  useEffect(() => {
    if (!user?.id) return;
    api.getLiveReminders().then(list => {
      if (Array.isArray(list)) syncReminderMap(list);
    }).catch(() => {});
  }, [user?.id]);

  const loadCalendar = async () => {
    setCalendarLoading(true);
    setCalendarError(null);
    try {
      const ev = await api.getCalendarEvents();
      setCalendarEvents(Array.isArray(ev) ? ev : []);
    } catch (err) {
      setCalendarError(err instanceof Error ? err.message : t('ক্যালেন্ডার লোড ব্যর্থ হয়েছে।', 'Could not load calendar.'));
    } finally {
      setCalendarLoading(false);
    }
  };

  const loadMyProgress = async () => {
    if (!user?.id) return;
    setLoadingProgress(true);
    try {
      const rep = await api.getStudentMyProgress({ range: progressRange, tz: mobileTz });
      setMyProgressReport(rep);
    } catch {
      // ignore fallback
    } finally {
      setLoadingProgress(false);
    }
  };

  useEffect(() => {
    if (subTab === 'calendar' && user?.id) {
      loadCalendar();
    }
    if ((subTab === 'progress' || subTab === 'saved') && user?.id) {
      loadMyProgress();
    }
  }, [subTab, user?.id, progressRange, mobileTz]);

  const toggleLiveReminder = async (liveId: string, title: string, leadMinutes?: number) => {
    if (!user?.id) return;
    setReminderBusyId(liveId);
    try {
      const existing = remindersMap[liveId];
      const nextEnabled = leadMinutes !== undefined ? true : !existing?.enabled;
      const res = await api.toggleLiveReminder(liveId, {
        enabled: nextEnabled,
        leadMinutes: leadMinutes ?? existing?.leadMinutes ?? 15
      });
      if (Array.isArray(res?.reminders)) {
        syncReminderMap(res.reminders);
      } else if (res?.reminder) {
        setRemindersMap(prev => ({ ...prev, [liveId]: res.reminder }));
      }
      setReminderNotice(
        nextEnabled
          ? t(`রিমাইন্ডার সেট হয়েছে: ${title}`, `Reminder synced for ${title}`)
          : t(`রিমাইন্ডার বন্ধ হয়েছে`, `Reminder turned off`)
      );
      setTimeout(() => setReminderNotice(null), 2500);
    } catch (err) {
      setReminderNotice(err instanceof Error ? err.message : t('রিমাইন্ডার আপডেট ব্যর্থ হয়েছে।', 'Failed to update reminder.'));
      setTimeout(() => setReminderNotice(null), 2500);
    } finally {
      setReminderBusyId(null);
    }
  };

  const myCourses = courses.filter(
    c =>
      !c.archived &&
      (Boolean(c.isFree || c.price === 0) ||
        Boolean(user?.enrolledCourseIds?.includes(c.id)) ||
        Boolean(c.programId && user?.enrolledProgramIds?.includes(c.programId)))
  );

  const activeBatches = batches.filter(b => !b.archived);
  const filteredLive = liveClasses.filter(l => {
    const eff = l.effectiveStatus || l.lifecycleStatus || l.status;
    if (liveFilter === 'all') return true;
    if (liveFilter === 'upcoming') return eff === 'upcoming' || eff === 'published' || eff === 'scheduled' || eff === 'rescheduled' || l.status === 'upcoming';
    return eff === liveFilter || l.status === liveFilter;
  });

  const recChapters = Array.from(new Set(recordedClasses.map(r => r.chapter).filter(Boolean)));
  const recTeachers = Array.from(new Set(recordedClasses.map(r => r.teacherName).filter(Boolean))) as string[];

  const filteredRecorded = recordedClasses.filter(r => {
    const matchesCourse = recCourseFilter === 'all' || r.courseId === recCourseFilter;
    const matchesChapter = recChapterFilter === 'all' || r.chapter === recChapterFilter;
    const matchesTeacher = recTeacherFilter === 'all' || r.teacherName === recTeacherFilter;
    const matchesCompleted = !recCompletedOnly || Boolean(progress?.completedRecordingIds?.includes(r.id));
    const q = recSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      r.title.toLowerCase().includes(q) ||
      r.titleBn.toLowerCase().includes(q) ||
      r.chapter.toLowerCase().includes(q) ||
      (r.topic || '').toLowerCase().includes(q) ||
      (r.teacherName || '').toLowerCase().includes(q);
    return matchesCourse && matchesChapter && matchesTeacher && matchesCompleted && matchesSearch;
  });

  const publishedMaterials = studyMaterials.filter(m => !m.archived && m.published !== false);
  const materialSubjects = Array.from(new Set(publishedMaterials.map(m => m.subject).filter(Boolean)));
  const filteredMaterials = publishedMaterials.filter(m => {
    const catOk = matCategory === 'all' || m.category === matCategory;
    const subOk = matSubject === 'all' || m.subject === matSubject;
    return catOk && subOk;
  });

  const handleDownloadMat = async (m: StudyMaterial) => {
    setMatError(null);
    try {
      await api.downloadMaterial(m.id, `${m.title.replace(/[^a-z0-9]/gi, '_')}.pdf`);
    } catch (err) {
      setMatError(err instanceof Error ? err.message : 'Unable to download material.');
    }
  };

  const handleSubmitDoubt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doubtText.trim()) return;
    setDoubtBusy(true);
    try {
      await api.submitDoubt({
        studentId: user?.id,
        studentName: user?.name || 'Student',
        studentPhone: user?.phone || '',
        chapter: doubtChapter.trim() || 'Physics',
        subject: 'Physics',
        questionText: doubtText.trim()
      });
      setDoubtText('');
      setDoubtSuccess(true);
      await onRefreshStudentState();
      setTimeout(() => setDoubtSuccess(false), 3000);
    } finally {
      setDoubtBusy(false);
    }
  };

  const tabs: { id: MobileLearningSubTab; label: string }[] = [
    { id: 'courses', label: t('কোর্স', 'Courses') },
    { id: 'progress', label: t('প্রগতি', 'My Progress') },
    { id: 'batches', label: t('ব্যাচ', 'Batches') },
    { id: 'live', label: t('লাইভ', 'Live') },
    { id: 'calendar', label: t('ক্যালেন্ডার', 'Calendar') },
    { id: 'recorded', label: t('ভিডিও', 'Recorded') },
    { id: 'materials', label: t('নোটস', 'Materials') },
    { id: 'assignments', label: t('অ্যাসাইনমেন্ট', 'Tasks') },
    { id: 'exams', label: t('পরীক্ষা', 'Exams') },
    { id: 'results', label: t('ফলাফল', 'Results') },
    { id: 'attendance', label: t('উপস্থিতি', 'Attendance') },
    { id: 'doubts', label: t('ডাউট', 'Doubts') },
    { id: 'saved', label: t('বুকমার্ক', 'Saved') }
  ];

  return (
    <div className="space-y-3">
      {/* Horizontal Scrollable Learning Sub-Nav */}
      <div className="flex gap-1.5 overflow-x-auto pb-1.5 scrollbar-none -mx-0.5 px-0.5">
        {tabs.map(tab => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`min-h-[40px] px-3 rounded-xl text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors ${
              subTab === tab.id
                ? 'bg-[#111111] dark:bg-[#FF9933] text-[#FF9933] dark:text-black font-black'
                : 'bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 1B. MOBILE MY PROGRESS */}
      {subTab === 'progress' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-extrabold text-neutral-900 dark:text-white flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-[#FF9933]" />
              <span>{t('আমার প্রগতি ও বিশ্লেষণ', 'My Progress Report')}</span>
            </h4>
            <div className="flex items-center gap-1.5">
              <select
                value={progressRange}
                onChange={e => setProgressRange(e.target.value as typeof progressRange)}
                className="px-2 py-1 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-[10px] font-bold"
              >
                <option value="today">{t('আজ', 'Today')}</option>
                <option value="7d">{t('৭ দিন', '7d')}</option>
                <option value="30d">{t('৩০ দিন', '30d')}</option>
                <option value="all">{t('সর্বমোট', 'All')}</option>
              </select>
              <button
                type="button"
                onClick={loadMyProgress}
                className="p-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800"
                aria-label="Refresh progress"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#FF9933] ${loadingProgress ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {loadingProgress && !myProgressReport ? (
            <div className="p-6 text-center text-xs text-neutral-500">
              {t('প্রগতি লোড হচ্ছে...', 'Loading synced progress...')}
            </div>
          ) : myProgressReport ? (
            <>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800">
                  <p className="text-[10px] text-neutral-500">{t('কোর্স অগ্রগতি', 'Course Progress')}</p>
                  <p className="text-lg font-black text-[#FF9933] tabular-nums">
                    {myProgressReport.summary.overallCourseCompletionPct !== null
                      ? `${myProgressReport.summary.overallCourseCompletionPct}%`
                      : '—'}
                  </p>
                  <p className="text-[10px] text-neutral-500 tabular-nums">
                    {myProgressReport.summary.completedLessonsCount}/{myProgressReport.summary.totalLessonsCount} {t('পাঠ', 'lessons')}
                  </p>
                </div>
                <div className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800">
                  <p className="text-[10px] text-neutral-500">{t('দেখার সময়', 'Watch Time')}</p>
                  <p className="text-lg font-black text-neutral-900 dark:text-white tabular-nums">
                    {myProgressReport.summary.totalWatchMinutes}m
                  </p>
                  <p className="text-[10px] text-neutral-500 tabular-nums">
                    {myProgressReport.summary.activeDaysInRange}d {t('সক্রিয়', 'active')}
                  </p>
                </div>
                <div className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800">
                  <p className="text-[10px] text-neutral-500">{t('প্র্যাকটিস দক্ষতা', 'Practice Accuracy')}</p>
                  <p className="text-lg font-black text-emerald-600 tabular-nums">
                    {myProgressReport.summary.practiceAccuracyPct !== null
                      ? `${myProgressReport.summary.practiceAccuracyPct}%`
                      : '—'}
                  </p>
                  <p className="text-[10px] text-neutral-500">
                    {myProgressReport.summary.practiceAttemptedCount > 0
                      ? `${myProgressReport.summary.practiceAttemptedCount} Qs`
                      : t('ডাটা নেই', 'No practice data yet')}
                  </p>
                </div>
                <div className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800">
                  <p className="text-[10px] text-neutral-500">{t('পরীক্ষার গড়', 'Exam Avg')}</p>
                  <p className="text-lg font-black text-neutral-900 dark:text-white tabular-nums">
                    {myProgressReport.summary.examAvgPct !== null ? `${myProgressReport.summary.examAvgPct}%` : '—'}
                  </p>
                  <p className="text-[10px] text-neutral-500 tabular-nums">
                    {myProgressReport.summary.publishedExamsCount} {t('প্রকাশিত', 'published')}
                  </p>
                </div>
              </div>

              {myProgressReport.courses.length > 0 && (
                <div className="space-y-2">
                  {myProgressReport.courses.map(cb => (
                    <div
                      key={cb.courseId}
                      className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold truncate">{t(cb.courseTitleBn || cb.courseTitle, cb.courseTitle)}</span>
                        <span className="font-mono font-black text-[#FF9933] tabular-nums shrink-0">
                          {cb.completionPercentage}%
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden">
                        <div className="h-full bg-[#FF9933] rounded-full" style={{ width: `${cb.completionPercentage}%` }} />
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-neutral-500 tabular-nums">
                        <span>{cb.completedLessons}/{cb.totalLessons} {t('পাঠ সম্পন্ন', 'lessons done')}</span>
                        <button
                          type="button"
                          onClick={() => onOpenCourse(cb.courseId)}
                          className="font-bold text-[#FF9933]"
                        >
                          {t('চালিয়ে যান →', 'Resume →')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {myProgressReport.recentActivity.length > 0 && (
                <div className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-2">
                  <p className="text-[11px] font-black text-neutral-700 dark:text-neutral-300">
                    {t('সাম্প্রতিক অ্যাক্টিভিটি', 'Recent Activity')}
                  </p>
                  <div className="space-y-1.5">
                    {myProgressReport.recentActivity.slice(0, 6).map(ev => (
                      <div key={ev.id} className="flex items-center justify-between text-[11px] gap-2">
                        <span className="truncate text-neutral-800 dark:text-neutral-200">
                          {ev.title || ev.eventType.replace(/_/g, ' ')}
                        </span>
                        <span className="text-[10px] font-mono text-neutral-500 shrink-0 tabular-nums">
                          {new Date(ev.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>
      )}

      {/* 1. MY COURSES */}
      {subTab === 'courses' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-extrabold text-neutral-900 dark:text-white">
              {t('আমার কোর্সসমূহ', 'My Learning Courses')} ({myCourses.length})
            </h4>
            <span className="text-[10px] font-mono tabular-nums text-neutral-500">
              {progress?.completedLessonIds?.length || 0} {t('লেসন সম্পন্ন', 'Lessons Done')}
            </span>
          </div>

          {myCourses.length === 0 ? (
            <div className="p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-dashed border-neutral-300 dark:border-neutral-700 text-center space-y-2">
              <p className="text-xs text-neutral-500">
                {t('এখনো কোনো কোর্সে এনরোল করা হয়নি।', 'No active courses unlocked yet.')}
              </p>
              {courses[0] && (
                <button
                  type="button"
                  onClick={() => onSelectCourseToEnroll(courses[0])}
                  className="min-h-[40px] px-4 rounded-xl bg-[#FF9933] text-black text-xs font-black"
                >
                  {t('কোর্সে এনরোল করুন', 'Explore First Course')}
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {myCourses.map(c => {
                const allLessons = (c.syllabus || []).flatMap(ch => ch.lessons || []);
                const doneCount = allLessons.filter(l => progress?.completedLessonIds?.includes(l.id)).length;
                const totalCount = allLessons.length || c.totalLessons || 1;
                const pct = Math.min(100, Math.round((doneCount / totalCount) * 100));
                const currentChapter = (c.syllabus || []).find(ch =>
                  (ch.lessons || []).some(l => !progress?.completedLessonIds?.includes(l.id))
                ) || c.syllabus?.[0];

                return (
                  <div
                    key={c.id}
                    className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold text-[#FF9933] uppercase">
                          {c.subject || 'Physics'}
                        </span>
                        <h5 className="text-xs font-extrabold text-neutral-900 dark:text-white leading-snug">
                          {t(c.titleBn || c.title, c.title)}
                        </h5>
                        {currentChapter && (
                          <p className="text-[10px] text-neutral-500 truncate mt-0.5">
                            {t('বর্তমান অধ্যায়:', 'Current Chapter:')} {t(currentChapter.titleBn || currentChapter.title, currentChapter.title)}
                          </p>
                        )}
                      </div>
                      <span className="text-xs font-black font-mono tabular-nums text-[#FF9933] shrink-0">
                        {pct}%
                      </span>
                    </div>

                    <div className="w-full h-1.5 rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
                      <div className="h-full bg-[#FF9933] rounded-full" style={{ width: `${pct}%` }} />
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-neutral-500">
                      <span className="tabular-nums">
                        {doneCount}/{totalCount} {t('লেসন সম্পন্ন', 'Lessons Completed')}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenCourse(c.id)}
                        className="min-h-[38px] px-3 rounded-xl bg-[#111111] dark:bg-[#FF9933] text-[#FF9933] dark:text-black font-extrabold text-[11px]"
                      >
                        {t('শেখা শুরু করো', 'Open Course')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Recently Viewed Lessons */}
          {progress?.learningHistory && progress.learningHistory.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
              <p className="text-[11px] font-bold text-neutral-500 uppercase">
                {t('সম্প্রতি দেখা হয়েছে', 'Recently Viewed')}
              </p>
              {progress.learningHistory.slice(0, 4).map((h, i) => (
                <button
                  key={`${h.itemId}-${i}`}
                  type="button"
                  onClick={() => {
                    if (h.courseId) {
                      onOpenCourse(h.courseId, h.itemType === 'lesson' ? h.itemId : undefined);
                    } else if (h.itemType === 'recording') {
                      const rec = recordedClasses.find(r => r.id === h.itemId);
                      if (rec) onOpenVideo(rec);
                    }
                  }}
                  className="w-full min-h-[44px] p-2.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-left text-xs"
                >
                  <div className="min-w-0 pr-2">
                    <p className="font-bold truncate">{h.title}</p>
                    <p className="text-[10px] text-neutral-500">
                      {new Date(h.accessedAt).toLocaleDateString()} · {h.platform}
                    </p>
                  </div>
                  <Play className="w-3.5 h-3.5 text-[#FF9933] shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. BATCHES */}
      {subTab === 'batches' && (
        <div className="space-y-2.5">
          <h4 className="text-xs font-extrabold text-neutral-900 dark:text-white">
            {t('আমার ব্যাচসমূহ', 'Active Batches')} ({activeBatches.length})
          </h4>
          {activeBatches.map(b => {
            const prog = programs.find(p => p.id === b.programId);
            const meetSafe = sanitizeHref(b.meetUrl);
            return (
              <div
                key={b.id}
                className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-2 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    {prog && <span className="text-[10px] font-bold text-[#FF9933] uppercase">{prog.name}</span>}
                    <h5 className="font-extrabold text-neutral-900 dark:text-white">{t(b.nameBn || b.name, b.name)}</h5>
                  </div>
                  <span className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400">
                    {b.status}
                  </span>
                </div>
                <p className="text-[11px] text-neutral-500">{t(b.scheduleBn || b.schedule, b.schedule)}</p>
                <div className="flex items-center justify-between text-[10px] text-neutral-500 tabular-nums">
                  <span>{t('শিক্ষক:', 'Teacher:')} {b.teacherName}</span>
                  <span>{b.enrolledCount}/{b.capacity}</span>
                </div>
                {b.announcement && (
                  <p className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-[10px] text-amber-900 dark:text-amber-200">
                    {b.announcement}
                  </p>
                )}
                {meetSafe && (
                  <a
                    href={meetSafe}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[40px] flex items-center justify-center rounded-xl bg-[#FF9933] text-black font-bold text-[11px]"
                  >
                    {t('ব্যাচ ক্লাসরুমে যোগ দিন', 'Open Classroom Link')}
                  </a>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 3. LIVE CLASSES */}
      {subTab === 'live' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-extrabold">{t('লাইভ ক্লাসসমূহ', 'Live Classes')}</h4>
            <div className="flex items-center gap-1 text-[10px] text-neutral-500">
              <Globe className="w-3 h-3 text-[#FF9933]" />
              <select
                value={mobileTz}
                onChange={e => setMobileTz(e.target.value)}
                className="bg-transparent font-semibold text-neutral-700 dark:text-neutral-300 max-w-[130px]"
              >
                {COMMON_TIMEZONES.map(tz => (
                  <option key={tz.value} value={tz.value} className="bg-white dark:bg-neutral-900">
                    {tz.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex gap-1 overflow-x-auto pb-1 scrollbar-none">
            {(['all', 'live', 'upcoming', 'completed', 'cancelled'] as const).map(st => (
              <button
                key={st}
                type="button"
                onClick={() => setLiveFilter(st)}
                className={`min-h-[36px] px-2.5 rounded-lg text-[10px] font-bold capitalize whitespace-nowrap ${
                  liveFilter === st
                    ? 'bg-[#FF9933] text-black'
                    : 'bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-500'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {reminderNotice && (
            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              {reminderNotice}
            </div>
          )}

          {filteredLive.length === 0 ? (
            <p className="text-xs text-neutral-500 text-center py-6">{t('কোনো লাইভ ক্লাস নেই।', 'No live classes in this filter.')}</p>
          ) : (
            filteredLive.map(l => {
              const attRecord = attendanceRecords.find(r => r.liveClassId === l.id);
              const myEntry = attRecord?.entries.find(e => e.studentId === user?.id);
              const serverRem = remindersMap[l.id];
              const isReminded = serverRem ? serverRem.enabled : Boolean(l.myReminderEnabled);
              const remLead = serverRem?.leadMinutes || l.myReminderLeadMinutes || 15;
              const eff = l.effectiveStatus || l.lifecycleStatus || l.status;

              return (
                <div
                  key={l.id}
                  className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold text-[#FF9933]">{t(l.chapterBn || l.chapter, l.chapter)}</span>
                    <span
                      className={`text-[10px] font-bold uppercase ${
                        eff === 'live'
                          ? 'text-red-600 dark:text-red-400'
                          : eff === 'cancelled'
                          ? 'text-neutral-500'
                          : eff === 'completed'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-blue-600 dark:text-blue-400'
                      }`}
                    >
                      {eff === 'live' ? '● LIVE NOW' : eff}
                    </span>
                  </div>
                  <h5 className="font-extrabold text-neutral-900 dark:text-white">{t(l.titleBn || l.title, l.title)}</h5>
                  <div className="flex items-center justify-between text-[10px] text-neutral-500 tabular-nums gap-2">
                    <span className="truncate">{l.teacherName}</span>
                    <span className="shrink-0">
                      {formatDateTimeInTz(l.scheduledStartTime || l.scheduledAt, mobileTz)} · {l.durationMinutes}m
                    </span>
                  </div>

                  {eff === 'cancelled' && l.cancelledReason && (
                    <p className="text-[10px] text-red-600 dark:text-red-400">{l.cancelledReason}</p>
                  )}

                  {myEntry && (
                    <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                      {t('উপস্থিতি:', 'Attendance:')} <span className="uppercase">{myEntry.status}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {eff !== 'completed' && eff !== 'cancelled' && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={reminderBusyId === l.id}
                          onClick={() => toggleLiveReminder(l.id, l.title)}
                          className={`min-h-[44px] px-3 rounded-xl border text-[11px] font-bold flex items-center gap-1 ${
                            isReminded
                              ? 'bg-amber-50 dark:bg-amber-950/30 border-[#FF9933] text-[#FF9933]'
                              : 'border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300'
                          }`}
                        >
                          {isReminded ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                          <span>{isReminded ? `${remLead}m` : t('রিমাইন্ড', 'Remind')}</span>
                        </button>
                        {isReminded && (
                          <select
                            value={remLead}
                            onChange={e => toggleLiveReminder(l.id, l.title, Number(e.target.value))}
                            className="min-h-[44px] px-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-[10px] font-bold"
                          >
                            <option value={15}>15m</option>
                            <option value={60}>1h</option>
                            <option value={1440}>1d</option>
                          </select>
                        )}
                      </div>
                    )}

                    {eff === 'completed' && (l.recordingId || l.recordingAvailable) ? (
                      <button
                        type="button"
                        onClick={() => {
                          const matched = recordedClasses.find(r => r.id === l.recordingId);
                          if (matched) onOpenVideo(matched, recordedClasses);
                          else onOpenLiveDetail(l);
                        }}
                        className="flex-1 min-h-[44px] rounded-xl bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black font-bold text-[11px] flex items-center justify-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>{t('রেকর্ডিং দেখুন', 'Watch Recording')}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenLiveDetail(l)}
                        className="flex-1 min-h-[44px] rounded-xl bg-[#FF9933] text-black font-black text-[11px] flex items-center justify-center gap-1.5"
                      >
                        <Radio className="w-3.5 h-3.5" />
                        <span>
                          {eff === 'cancelled'
                            ? t('বিস্তারিত', 'View Details')
                            : l.canJoinNow
                            ? t('ক্লাসে যোগ দিন', 'Join Verified Room')
                            : t('বিস্তারিত ও জয়েন', 'Details & Join')}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 3B. ACADEMIC CALENDAR */}
      {subTab === 'calendar' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-extrabold flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#FF9933]" />
              <span>{t('একাডেমিক ক্যালেন্ডার', 'Academic Calendar')}</span>
            </h4>
            <button
              type="button"
              onClick={loadCalendar}
              className="min-h-[36px] px-2.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-[10px] font-bold flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" />
              <span>{t('রিফ্রেশ', 'Refresh')}</span>
            </button>
          </div>

          <div className="flex gap-1 overflow-x-auto scrollbar-none">
            {(['all', 'live_class', 'exam', 'assignment'] as const).map(tp => (
              <button
                key={tp}
                type="button"
                onClick={() => setCalendarFilter(tp)}
                className={`min-h-[36px] px-2.5 rounded-lg text-[10px] font-bold capitalize whitespace-nowrap ${
                  calendarFilter === tp
                    ? 'bg-[#FF9933] text-black'
                    : 'bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-500'
                }`}
              >
                {tp === 'all' ? t('সকল', 'All') : tp.replace('_', ' ')}
              </button>
            ))}
          </div>

          {calendarError && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center justify-between">
              <span>{calendarError}</span>
              <button type="button" onClick={loadCalendar} className="font-bold underline">
                Retry
              </button>
            </div>
          )}

          {calendarLoading ? (
            <p className="text-xs text-neutral-500 text-center py-6">{t('লোড হচ্ছে...', 'Loading events...')}</p>
          ) : (() => {
            const list = calendarEvents
              .filter(ev => calendarFilter === 'all' || ev.type === calendarFilter)
              .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
            if (list.length === 0) {
              return <p className="text-xs text-neutral-500 text-center py-6">{t('কোনো ইভেন্ট পাওয়া যায়নি।', 'No upcoming events scheduled.')}</p>;
            }
            return (
              <div className="space-y-2">
                {list.map(ev => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => {
                      if (ev.type === 'live_class') {
                        const match = liveClasses.find(l => l.id === ev.refId);
                        onOpenLiveDetail(match || {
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
                      } else if (ev.type === 'exam') {
                        const found = exams.find(ex => ex.id === ev.refId);
                        if (found) onOpenExam(found);
                        else setSubTab('exams');
                      } else if (ev.type === 'assignment') {
                        setSubTab('assignments');
                      }
                    }}
                    className="w-full min-h-[52px] text-left bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-bold uppercase text-[#FF9933]">{ev.type.replace('_', ' ')}</span>
                      <span className="font-bold uppercase text-neutral-500">{ev.status}</span>
                    </div>
                    <p className="font-extrabold truncate">{t(ev.titleBn || ev.title, ev.title)}</p>
                    <p className="text-[10px] text-neutral-500 tabular-nums">
                      {formatDateTimeInTz(ev.startAt, mobileTz)} {ev.teacherName ? `· ${ev.teacherName}` : ''}
                    </p>
                  </button>
                ))}
              </div>
            );
          })()}
        </div>
      )}

      {/* 4. RECORDED CLASSES */}
      {subTab === 'recorded' && (
        <div className="space-y-3">
          <div className="space-y-2">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={recSearch}
                  onChange={e => setRecSearch(e.target.value)}
                  placeholder={t('ভিডিও, অধ্যায় বা শিক্ষক খুঁজুন...', 'Filter videos...')}
                  className="w-full min-h-[44px] pl-8 pr-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() => setRecCompletedOnly(v => !v)}
                className={`min-h-[44px] px-3 rounded-xl text-[10px] font-bold border ${
                  recCompletedOnly
                    ? 'bg-[#FF9933] text-black border-[#FF9933]'
                    : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300'
                }`}
              >
                {t('সম্পন্ন', 'Completed')}
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <select
                value={recCourseFilter}
                onChange={e => setRecCourseFilter(e.target.value)}
                className="min-h-[40px] px-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-[10px]"
              >
                <option value="all">{t('সকল কোর্স', 'Courses')}</option>
                {courses.map(c => (
                  <option key={c.id} value={c.id}>{c.title}</option>
                ))}
              </select>
              <select
                value={recChapterFilter}
                onChange={e => setRecChapterFilter(e.target.value)}
                className="min-h-[40px] px-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-[10px]"
              >
                <option value="all">{t('সকল অধ্যায়', 'Chapters')}</option>
                {recChapters.map(ch => (
                  <option key={ch} value={ch}>{ch}</option>
                ))}
              </select>
              <select
                value={recTeacherFilter}
                onChange={e => setRecTeacherFilter(e.target.value)}
                className="min-h-[40px] px-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-[10px]"
              >
                <option value="all">{t('সকল শিক্ষক', 'Teachers')}</option>
                {recTeachers.map(tr => (
                  <option key={tr} value={tr}>{tr}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2.5">
            {filteredRecorded.length === 0 ? (
              <p className="text-xs text-neutral-500 text-center py-6">
                {t('কোনো রেকর্ডেড ভিডিও পাওয়া যায়নি।', 'No recorded videos match your filters.')}
              </p>
            ) : (
              filteredRecorded.map(r => {
                const savedPos = progress?.videoPositions?.[r.id] || 0;
                return (
                  <div
                    key={r.id}
                    className="bg-white dark:bg-neutral-900 p-2.5 rounded-2xl border border-neutral-200 dark:border-neutral-800 flex items-center gap-3"
                  >
                    <div className="w-16 h-12 rounded-xl bg-neutral-900 overflow-hidden relative shrink-0 flex items-center justify-center">
                      {r.thumbnail && <img src={r.thumbnail} alt="" className="w-full h-full object-cover opacity-80" />}
                      <Play className="w-4 h-4 text-[#FF9933] absolute" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-bold text-[#FF9933] truncate">
                        {t(r.chapterBn || r.chapter, r.chapter)}
                        {r.teacherName ? ` · ${r.teacherName}` : ''}
                      </p>
                      <h5 className="text-xs font-extrabold truncate">{t(r.titleBn || r.title, r.title)}</h5>
                      <p className="text-[10px] text-neutral-500 tabular-nums">
                        {r.durationMinutes} min · Audio: {(r.audioLanguage || r.videoLanguage || 'bn').toUpperCase()} · {r.subtitleLanguages?.length ? `Sub: ${r.subtitleLanguages.join(',').toUpperCase()}` : t('সাবটাইটেল নেই', 'No subtitles')} {savedPos > 0 ? `· Resume ${formatDurationSeconds(savedPos)}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenVideo(r, filteredRecorded)}
                      className="min-h-[44px] px-3 rounded-xl bg-[#FF9933] text-black font-black text-[11px] shrink-0"
                    >
                      {savedPos > 0 ? t('চালান', 'Resume') : t('দেখুন', 'Watch')}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* 5. STUDY MATERIALS */}
      {subTab === 'materials' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <select
              value={matCategory}
              onChange={e => setMatCategory(e.target.value)}
              className="min-h-[40px] px-2.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs"
            >
              <option value="all">{t('সকল ক্যাটাগরি', 'All Categories')}</option>
              <option value="notes">Notes</option>
              <option value="formula_sheet">Formula Sheets</option>
              <option value="pyq">PYQs</option>
              <option value="worksheet">Worksheets</option>
              <option value="revision">Revision</option>
              <option value="question_paper">Question Papers</option>
            </select>
            <select
              value={matSubject}
              onChange={e => setMatSubject(e.target.value)}
              className="min-h-[40px] px-2.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs"
            >
              <option value="all">{t('সকল বিষয়', 'All Subjects')}</option>
              {materialSubjects.map(sub => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>

          {matError && (
            <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {matError}
            </div>
          )}

          <div className="space-y-2">
            {filteredMaterials.map(m => (
              <div
                key={m.id}
                className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2.5"
              >
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold uppercase text-[#FF9933]">
                    {m.category.replace('_', ' ')} · {m.subject}
                  </span>
                  <h5 className="text-xs font-extrabold truncate">{t(m.titleBn || m.title, m.title)}</h5>
                  <p className="text-[10px] text-neutral-500 tabular-nums">
                    {t(m.chapterBn || m.chapter, m.chapter)} · {m.fileSize} · {m.pages} pages · File: {(m.fileLanguage || (m.language === 'bn' ? 'bn' : 'en')).toUpperCase()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadMat(m)}
                  className="min-h-[42px] px-3 rounded-xl bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black font-bold text-[11px] flex items-center gap-1 shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PDF</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. ASSIGNMENTS */}
      {subTab === 'assignments' && (
        <div className="space-y-2.5">
          <h4 className="text-xs font-extrabold">{t('অ্যাসাইনমেন্টসমূহ', 'Assignments')} ({assignments.length})</h4>
          {assignments.map(a => {
            const mySub = submissions.find(s => s.assignmentId === a.id && s.studentId === user?.id);
            const isOpen = submittingAsgId === a.id;
            const deadlineMs = a.deadline ? new Date(a.deadline).getTime() : NaN;
            const isPastDeadline = !Number.isNaN(deadlineMs) && Date.now() > deadlineMs;
            const canEditSubmission =
              a.status !== 'closed' &&
              (!isPastDeadline || a.lateSubmissionAllowed || a.submissionRule === 'allow_late' || mySub?.status === 'draft') &&
              (mySub?.status !== 'graded' || a.resubmissionRule === 'multiple' || mySub?.resubmissionRequested);
            const subFiles = mySub?.files && mySub.files.length > 0
              ? mySub.files
              : mySub?.fileUrl
              ? [{ name: mySub.fileName || 'Submitted File', url: mySub.fileUrl }]
              : [];

            return (
              <div
                key={a.id}
                className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold text-[#FF9933] uppercase">
                    {a.subject}
                    {a.submissionType ? ` · ${a.submissionType.replace('_', ' ')}` : ''}
                  </span>
                  <span
                    className={`text-[10px] font-bold font-mono tabular-nums ${
                      mySub?.status === 'graded'
                        ? 'text-emerald-600'
                        : mySub?.status === 'resubmission_requested'
                        ? 'text-amber-600'
                        : mySub?.status === 'evaluating'
                        ? 'text-purple-600'
                        : mySub?.status === 'submitted'
                        ? 'text-blue-600'
                        : 'text-neutral-500'
                    }`}
                  >
                    {mySub?.status === 'graded'
                      ? `✓ ${mySub.marksAwarded ?? 0}/${a.totalMarks}`
                      : mySub?.status === 'resubmission_requested'
                      ? t('↻ পুনরায় জমা', '↻ Resubmit Req')
                      : mySub?.status === 'evaluating'
                      ? t('⏳ মূল্যায়নাধীন', '⏳ Reviewing')
                      : mySub?.status === 'submitted'
                      ? t('✓ জমা দেওয়া হয়েছে', '✓ Submitted')
                      : mySub?.status === 'draft'
                      ? t('✎ খসড়া', '✎ Draft')
                      : `${t('শেষ তারিখ:', 'Due:')} ${a.deadline}`}
                  </span>
                </div>
                <h5 className="font-extrabold text-neutral-900 dark:text-white">{t(a.titleBn || a.title, a.title)}</h5>
                <p className="text-[11px] text-neutral-600 dark:text-neutral-400">
                  {t(a.instructionsBn || a.instructions || a.descriptionBn || a.description, a.instructions || a.description)}
                </p>

                {a.questions && a.questions.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 space-y-1">
                    {a.questions.map((q, idx) => (
                      <p key={q.id} className="text-[11px]">
                        <strong>{idx + 1}.</strong> {t(q.promptBn || q.prompt, q.prompt)}{' '}
                        {q.marks ? <span className="text-[10px] text-neutral-500">({q.marks}m)</span> : null}
                      </p>
                    ))}
                  </div>
                )}

                {mySub?.status === 'resubmission_requested' && mySub.resubmissionNote && (
                  <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-[11px] text-amber-900 dark:text-amber-200">
                    <strong>{t('নির্দেশনা:', 'Resubmission Note:')}</strong> {mySub.resubmissionNote}
                  </div>
                )}

                {mySub?.status === 'graded' && mySub.feedback && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-[11px] text-emerald-900 dark:text-emerald-200">
                    <strong>{t('শিক্ষকের মতামত:', 'Feedback:')}</strong> {mySub.feedback}
                  </div>
                )}

                {subFiles.length > 0 && mySub && !isOpen && (
                  <div className="flex flex-wrap gap-1.5">
                    {subFiles.map((f, idx) => (
                      <button
                        key={`${f.name}-${idx}`}
                        type="button"
                        onClick={() => handleDownloadOwnSubFile(mySub.id, f.url, f.name)}
                        className="px-2 py-1 rounded-lg bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-[10px] font-semibold flex items-center gap-1"
                      >
                        <Paperclip className="w-3 h-3 text-[#FF9933]" />
                        <span className="truncate max-w-[140px]">{f.name}</span>
                        <Download className="w-3 h-3 text-neutral-400" />
                      </button>
                    ))}
                  </div>
                )}

                {canEditSubmission && (
                  isOpen ? (
                    <div className="space-y-2.5 pt-1 border-t border-neutral-100 dark:border-neutral-800">
                      {asgError && (
                        <div className="p-2 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-[11px] text-red-700 dark:text-red-300 flex items-center gap-1.5">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{asgError}</span>
                        </div>
                      )}

                      {a.submissionType !== 'text' && a.submissionType !== 'online_response' && (
                        <div className="space-y-1.5">
                          <label className="block p-2.5 rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 text-center text-[11px] font-semibold cursor-pointer bg-neutral-50 dark:bg-neutral-800/50">
                            {asgUploading
                              ? t('আপলোড হচ্ছে...', 'Uploading protected file(s)...')
                              : t('ফাইল নির্বাচন করুন (PDF/ছবি)', 'Select PDF / Image File(s)')}
                            <input
                              type="file"
                              multiple={a.submissionType === 'multiple_files' || a.submissionType === 'mixed' || !a.submissionType}
                              accept={
                                a.submissionType === 'pdf'
                                  ? '.pdf'
                                  : a.submissionType === 'image'
                                  ? '.jpg,.jpeg,.png,.webp'
                                  : '.pdf,.jpg,.jpeg,.png,.webp,.doc,.docx'
                              }
                              onChange={async evt => {
                                const picked = Array.from<File>(evt.target.files || []);
                                if (picked.length === 0) return;
                                const maxAllowed = a.maxFiles || (a.submissionType === 'multiple_files' ? 5 : 3);
                                const allowMulti = a.submissionType === 'multiple_files' || a.submissionType === 'mixed' || !a.submissionType;
                                if (allowMulti && asgFiles.length + picked.length > maxAllowed) {
                                  setAsgError(t(`সর্বোচ্চ ${maxAllowed}টি ফাইল অনুমোদিত।`, `Maximum ${maxAllowed} file(s) allowed.`));
                                  return;
                                }
                                setAsgError(null);
                                setAsgUploading(true);
                                try {
                                  const uploaded: { name: string; url: string; mimeType?: string; sizeBytes?: number }[] = [];
                                  for (const file of picked) {
                                    const res = await api.uploadFile(file, { visibility: 'protected', courseId: a.courseId });
                                    if (res?.asset?.url) {
                                      uploaded.push({ name: file.name, url: res.asset.url, mimeType: file.type, sizeBytes: file.size });
                                    }
                                  }
                                  if (uploaded.length > 0) {
                                    const next = allowMulti ? [...asgFiles, ...uploaded] : [uploaded[0]];
                                    setAsgFiles(next);
                                    setAsgFileUrl(next[0].url);
                                    setAsgFileName(next[0].name);
                                  }
                                } catch (err) {
                                  setAsgError(err instanceof Error ? err.message : t('আপলোড ব্যর্থ হয়েছে।', 'Upload failed.'));
                                } finally {
                                  setAsgUploading(false);
                                  evt.target.value = '';
                                }
                              }}
                              className="hidden"
                            />
                          </label>
                          {asgFiles.length > 0 && (
                            <div className="space-y-1">
                              {asgFiles.map((f, idx) => (
                                <div key={`${f.name}-${idx}`} className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-[11px]">
                                  <span className="truncate">{f.name}</span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = asgFiles.filter((_, i) => i !== idx);
                                      setAsgFiles(next);
                                      setAsgFileUrl(next[0]?.url || '');
                                      setAsgFileName(next[0]?.name || '');
                                    }}
                                    className="text-red-500 p-0.5"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      <textarea
                        rows={2}
                        placeholder={t('উত্তর বা নোট লিখুন...', 'Write solution notes or answer...')}
                        value={asgNote}
                        onChange={e => setAsgNote(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs"
                      />

                      {asgConfirmFinal ? (
                        <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-2 text-[11px]">
                          <p className="font-bold text-amber-900 dark:text-amber-200">
                            {t('চূড়ান্ত জমা নিশ্চিত করুন?', 'Confirm final submission to teacher?')}
                          </p>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setAsgConfirmFinal(false)}
                              className="flex-1 min-h-[40px] rounded-xl border border-neutral-300 dark:border-neutral-700 font-bold"
                            >
                              {t('পেছনে', 'Back')}
                            </button>
                            <button
                              type="button"
                              disabled={asgBusy || asgUploading}
                              onClick={async () => {
                                setAsgError(null);
                                setAsgBusy(true);
                                try {
                                  await api.submitAssignment({
                                    assignmentId: a.id,
                                    studentId: user?.id,
                                    studentName: user?.name || 'Student',
                                    notes: asgNote,
                                    responseText: asgNote,
                                    fileName: asgFiles[0]?.name || asgFileName || 'Mobile_Solution.pdf',
                                    fileUrl: asgFiles[0]?.url || asgFileUrl || undefined,
                                    files: asgFiles,
                                    isDraft: false
                                  });
                                  setSubmittingAsgId(null);
                                  setAsgConfirmFinal(false);
                                  setAsgNote('');
                                  setAsgFileName('');
                                  setAsgFileUrl('');
                                  setAsgFiles([]);
                                  await onRefreshStudentState();
                                  onRefreshData?.();
                                } catch (err) {
                                  setAsgError(err instanceof Error ? err.message : t('জমা দিতে ব্যর্থ।', 'Submission failed.'));
                                } finally {
                                  setAsgBusy(false);
                                }
                              }}
                              className="flex-1 min-h-[40px] rounded-xl bg-[#FF9933] text-black font-black"
                            >
                              {asgBusy ? '...' : t('নিশ্চিত করুন', 'Confirm')}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSubmittingAsgId(null);
                              setAsgError(null);
                              setAsgConfirmFinal(false);
                            }}
                            className="px-3 min-h-[42px] rounded-xl border border-neutral-300 dark:border-neutral-700 font-bold"
                          >
                            {t('বাতিল', 'Cancel')}
                          </button>
                          <button
                            type="button"
                            disabled={asgBusy || asgUploading}
                            onClick={async () => {
                              setAsgError(null);
                              setAsgBusy(true);
                              try {
                                await api.submitAssignment({
                                  assignmentId: a.id,
                                  studentId: user?.id,
                                  studentName: user?.name || 'Student',
                                  notes: asgNote,
                                  responseText: asgNote,
                                  fileName: asgFiles[0]?.name || asgFileName || 'Draft',
                                  fileUrl: asgFiles[0]?.url || asgFileUrl || undefined,
                                  files: asgFiles,
                                  isDraft: true
                                });
                                setSubmittingAsgId(null);
                                await onRefreshStudentState();
                                onRefreshData?.();
                              } catch (err) {
                                setAsgError(err instanceof Error ? err.message : t('খসড়া সংরক্ষণ ব্যর্থ।', 'Could not save draft.'));
                              } finally {
                                setAsgBusy(false);
                              }
                            }}
                            className="flex-1 min-h-[42px] rounded-xl border border-[#FF9933] text-[#FF9933] font-bold"
                          >
                            {asgBusy ? '...' : t('খসড়া রাখুন', 'Save Draft')}
                          </button>
                          <button
                            type="button"
                            disabled={asgBusy || asgUploading}
                            onClick={() => setAsgConfirmFinal(true)}
                            className="flex-1 min-h-[42px] rounded-xl bg-[#FF9933] text-black font-black"
                          >
                            {t('জমা দিন', 'Submit')}
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSubmittingAsgId(a.id);
                        setAsgNote(mySub?.responseText || mySub?.notes || '');
                        const initFiles =
                          mySub?.files && mySub.files.length > 0
                            ? mySub.files
                            : mySub?.fileUrl
                            ? [{ name: mySub.fileName || 'Submitted_File', url: mySub.fileUrl }]
                            : [];
                        setAsgFiles(initFiles);
                        setAsgFileName(initFiles[0]?.name || '');
                        setAsgFileUrl(initFiles[0]?.url || '');
                        setAsgConfirmFinal(false);
                        setAsgError(null);
                      }}
                      className="w-full min-h-[44px] rounded-xl bg-[#FF9933] text-black font-black text-xs"
                    >
                      {mySub?.status === 'draft'
                        ? t('খসড়া সম্পূর্ণ করুন', 'Continue Draft')
                        : mySub
                        ? t('উত্তর আপডেট করুন', 'Update Submission')
                        : t('উত্তর জমা দিন', 'Submit Assignment')}
                    </button>
                  )
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 7. EXAMS */}
      {subTab === 'exams' && (
        <div className="space-y-2.5">
          <h4 className="text-xs font-extrabold">{t('পরীক্ষা ও মক টেস্ট', 'Exams & Mock Tests')} ({exams.length})</h4>
          {exams.filter(e => !e.archived).map(e => {
            const attemptsForExam = examAttempts.filter(a => a.examId === e.id);
            const maxAttempts = e.maxAttempts && e.maxAttempts > 0 ? e.maxAttempts : null;
            const limitReached = maxAttempts !== null && attemptsForExam.length >= maxAttempts;
            return (
              <div
                key={e.id}
                className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold text-[#FF9933] uppercase">{e.subject}</span>
                  <span className="text-[10px] font-bold uppercase text-emerald-600">
                    {e.status}
                    {maxAttempts ? ` · ${attemptsForExam.length}/${maxAttempts}` : ''}
                  </span>
                </div>
                <h5 className="font-extrabold text-neutral-900 dark:text-white">{t(e.titleBn || e.title, e.title)}</h5>
                <div className="flex items-center justify-between text-[11px] text-neutral-500 tabular-nums">
                  <span>{e.durationMinutes} min · {e.questions?.length || 0} Qs</span>
                  <span>{e.totalMarks} Marks (-{e.negativeMarking})</span>
                </div>
                <button
                  type="button"
                  disabled={limitReached}
                  onClick={() => onOpenExam(e)}
                  className={`w-full min-h-[44px] rounded-xl font-black text-xs ${
                    limitReached
                      ? 'bg-neutral-200 dark:bg-neutral-800 text-neutral-500 cursor-not-allowed'
                      : 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black'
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

      {/* 8. RESULTS */}
      {subTab === 'results' && (
        <div className="space-y-3">
          <h4 className="text-xs font-extrabold">{t('আমার পরীক্ষার ফলাফল', 'Results & Performance')} ({examAttempts.length})</h4>
          {examAttempts.length === 0 ? (
            <p className="text-xs text-neutral-500 text-center py-6">
              {t('এখনো কোনো পরীক্ষার ফলাফল নেই।', 'No exam attempts recorded yet.')}
            </p>
          ) : (
            <>
              {/* Score Trend SVG Chart */}
              <div className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-[#FF9933]" />
                    <span>{t('স্কোর গ্রাফ', 'Score Trend (%)')}</span>
                  </span>
                  <span className="font-mono tabular-nums font-bold text-[#FF9933]">
                    {publishedAttempts.length > 0
                      ? `Avg ${Math.round(publishedAttempts.reduce((acc, a) => acc + a.percentage, 0) / publishedAttempts.length)}%`
                      : t('ফলাফল মুলতুবি', 'Pending Release')}
                  </span>
                </div>
                {publishedAttempts.length === 0 ? (
                  <p className="text-[11px] text-neutral-500 py-3 text-center">
                    {t('জমা দেওয়া পরীক্ষার ফল মূল্যায়ন ও প্রকাশের অপেক্ষায় আছে।', 'Submitted exams are pending evaluation/publication.')}
                  </p>
                ) : (
                  <svg viewBox="0 0 280 76" className="w-full h-18">
                    {publishedAttempts.slice(0, 6).reverse().map((att, idx, arr) => {
                      const barW = Math.max(20, Math.floor(240 / Math.max(arr.length, 1)) - 8);
                      const x = 16 + idx * (barW + 8);
                      const h = Math.max(6, Math.round((Math.min(100, att.percentage) / 100) * 48));
                      const y = 56 - h;
                      return (
                        <g key={att.id}>
                          <rect x={x} y={y} width={barW} height={h} rx="4" fill={att.passed ? '#FF9933' : '#ef4444'} />
                          <text
                            x={x + barW / 2}
                            y={70}
                            textAnchor="middle"
                            fontSize="8"
                            fill="#888888"
                          >
                            {att.percentage}%
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                )}
              </div>

              {examAttempts.map(att => {
                const isPublished = !att.resultStatus || att.resultStatus === 'published';
                return (
                  <div
                    key={att.id}
                    className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h5 className="font-extrabold truncate">{att.examTitle}</h5>
                        <p className="text-[10px] text-neutral-500">
                          {new Date(att.submittedAt).toLocaleDateString()} · {t('সময়:', 'Time:')} {formatDurationSeconds(att.timeTakenSeconds)}
                        </p>
                      </div>
                      {isPublished ? (
                        <div className="text-right tabular-nums shrink-0">
                          <span className="text-sm font-black text-[#FF9933] block">
                            {att.score}/{att.totalMarks}
                          </span>
                          <span className={`text-[10px] font-bold ${att.passed ? 'text-emerald-600' : 'text-red-500'}`}>
                            {att.percentage}% ({att.passed ? t('উত্তীর্ণ', 'Passed') : t('অনুত্তীর্ণ', 'Below Pass')})
                          </span>
                        </div>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-300 shrink-0">
                          ⏳ {t('মূল্যায়নাধীন', 'Pending')}
                        </span>
                      )}
                    </div>

                    {isPublished ? (
                      <>
                        <div className="grid grid-cols-3 gap-1.5 text-center text-[10px] tabular-nums bg-neutral-50 dark:bg-neutral-800/70 p-2 rounded-xl">
                          <div className="text-emerald-600 font-bold">✓ {att.correctCount} {t('সঠিক', 'Right')}</div>
                          <div className="text-red-500 font-bold">✕ {att.incorrectCount} {t('ভুল', 'Wrong')}</div>
                          <div className="text-neutral-500 font-bold">— {att.unattemptedCount} {t('বাদ', 'Skipped')}</div>
                        </div>
                        {att.topicPerformance && att.topicPerformance.length > 0 && (
                          <div className="space-y-1 pt-1">
                            {att.topicPerformance.map(tp => {
                              const pct = tp.total > 0 ? Math.max(0, Math.round((tp.score / tp.total) * 100)) : 0;
                              return (
                                <div key={tp.topic} className="text-[10px] flex items-center justify-between gap-2">
                                  <span className="truncate text-neutral-600 dark:text-neutral-300">{tp.topic}</span>
                                  <span className="font-mono tabular-nums font-bold">{tp.score}/{tp.total} ({pct}%)</span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedResultAttempt(att)}
                          className="w-full min-h-[40px] rounded-xl border border-neutral-200 dark:border-neutral-700 font-bold text-[11px] flex items-center justify-center gap-1.5"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#FF9933]" />
                          <span>{t('সমাধান ও মন্তব্য দেখুন', 'View Solutions & Notes')}</span>
                        </button>
                      </>
                    ) : (
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        {t('শিক্ষক/অ্যাডমিন ফল প্রকাশ করলে স্কোর ও সমাধান দেখা যাবে।', 'Scores and explanations will unlock once published.')}
                      </p>
                    )}
                  </div>
                );
              })}

              {selectedResultAttempt && (
                <div className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-2">
                  <div className="bg-white dark:bg-neutral-900 rounded-2xl w-full max-w-md max-h-[82vh] overflow-y-auto p-4 space-y-3 border border-neutral-200 dark:border-neutral-800">
                    <div className="flex items-start justify-between gap-2 border-b border-neutral-100 dark:border-neutral-800 pb-2">
                      <div>
                        <h5 className="text-xs font-black">{selectedResultAttempt.examTitle}</h5>
                        <p className="text-[10px] font-mono text-[#FF9933] tabular-nums">
                          {selectedResultAttempt.score}/{selectedResultAttempt.totalMarks} ({selectedResultAttempt.percentage}%)
                          {selectedResultAttempt.timeTakenSeconds > 0
                            ? ` · ${formatDurationSeconds(selectedResultAttempt.timeTakenSeconds)}`
                            : ''}
                          {selectedResultAttempt.questionSnapshots?.length && selectedResultAttempt.timeTakenSeconds > 0
                            ? ` · ${Math.round(selectedResultAttempt.timeTakenSeconds / selectedResultAttempt.questionSnapshots.length)}s/Q`
                            : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedResultAttempt(null)}
                        className="p-1 rounded-lg text-neutral-400"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    {selectedResultAttempt.questionSnapshots && selectedResultAttempt.questionSnapshots.length > 0 ? (
                      <div className="space-y-2.5">
                        {selectedResultAttempt.questionSnapshots.map((q, qi) => {
                          const given = selectedResultAttempt.answers?.[q.id];
                          const mGrade = selectedResultAttempt.manualGrades?.[q.id];
                          const correctOpt = q.options?.find(o => o.id === q.correctOptionId);
                          const givenStr = Array.isArray(given)
                            ? given.join(', ')
                            : given !== undefined && given !== ''
                            ? String(q.options?.find(o => o.id === String(given))?.text || given)
                            : t('বাদ', 'Skipped');
                          return (
                            <div key={q.id} className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 space-y-1 text-[11px]">
                              <div className="flex justify-between font-bold text-[#FF9933]">
                                <span>Q{qi + 1} · {q.topic}</span>
                                {mGrade && <span className="text-emerald-600">{mGrade.marksAwarded}/{q.marks}</span>}
                              </div>
                              <p className="font-semibold text-neutral-900 dark:text-white">
                                {t(q.questionTextBn || q.questionText, q.questionText)}
                              </p>
                              <p><strong>{t('উত্তর:', 'Yours:')}</strong> {givenStr}</p>
                              {q.type !== 'short_answer' && (
                                <p className="text-emerald-600 dark:text-emerald-400">
                                  <strong>{t('সঠিক:', 'Correct:')}</strong>{' '}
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
                                <p className="text-purple-600 dark:text-purple-300">
                                  <strong>{t('মন্তব্য:', 'Note:')}</strong> {mGrade.feedback}
                                </p>
                              )}
                              {(q.explanationEn || q.explanationBn) && (
                                <p className="text-neutral-500 dark:text-neutral-400">
                                  {t(q.explanationBn || q.explanationEn, q.explanationEn)}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-neutral-500">{t('সমাধান তথ্য পাওয়া যায়নি।', 'No snapshot breakdown stored.')}</p>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* 9. ATTENDANCE */}
      {subTab === 'attendance' && (
        <div className="space-y-3">
          <div className="bg-white dark:bg-neutral-900 p-3.5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold flex items-center gap-1.5">
                <CalendarCheck className="w-4 h-4 text-[#FF9933]" />
                <span>{t('সামগ্রিক উপস্থিতি', 'Attendance Overview')}</span>
              </span>
              <span className="text-lg font-black text-[#FF9933] tabular-nums">
                {attendanceSummary?.attendanceRate !== null && attendanceSummary?.attendanceRate !== undefined
                  ? `${attendanceSummary.attendanceRate}%`
                  : typeof user?.attendanceRate === 'number'
                  ? `${user.attendanceRate}%`
                  : '—'}
              </span>
            </div>
            {attendanceSummary && (
              <div className="grid grid-cols-4 gap-1.5 text-center text-[10px] tabular-nums">
                <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 font-bold">
                  P: {attendanceSummary.presentCount}
                </div>
                <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 font-bold">
                  L: {attendanceSummary.lateCount}
                </div>
                <div className="p-2 rounded-xl bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 font-bold">
                  A: {attendanceSummary.absentCount}
                </div>
                <div className="p-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 font-bold">
                  E: {attendanceSummary.excusedCount}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2">
            {(attendanceSummary?.recentRecords || []).length === 0 ? (
              <p className="text-xs text-neutral-500 text-center py-6">
                {t('কোনো সেশন রেকর্ড পাওয়া যায়নি।', 'No attendance sessions recorded yet.')}
              </p>
            ) : (
              attendanceSummary?.recentRecords?.map(rec => (
                <div
                  key={rec.recordId}
                  className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-bold">{rec.topic || rec.batchName || 'Physics Session'}</p>
                    <p className="text-[10px] text-neutral-500">{rec.date}</p>
                  </div>
                  <span
                    className={`text-[10px] font-black uppercase ${
                      rec.status === 'present'
                        ? 'text-emerald-600'
                        : rec.status === 'late'
                        ? 'text-amber-600'
                        : 'text-red-500'
                    }`}
                  >
                    {rec.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 10. DOUBTS DESK */}
      {subTab === 'doubts' && (
        <div className="space-y-3">
          {doubtSuccess && (
            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              {t('প্রশ্ন পাঠানো হয়েছে! শিক্ষক উত্তর দিলে এখানে দেখতে পাবেন।', 'Doubt sent to faculty.')}
            </div>
          )}

          <form
            onSubmit={handleSubmitDoubt}
            className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-2 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-[#FF9933]" />
                <span>{t('শিক্ষককে প্রশ্ন করুন', 'Ask Faculty Doubt')}</span>
              </span>
              <input
                type="text"
                value={doubtChapter}
                onChange={e => setDoubtChapter(e.target.value)}
                placeholder="Chapter"
                className="w-28 min-h-[34px] px-2 rounded-lg bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-[11px]"
              />
            </div>
            <textarea
              rows={2}
              required
              value={doubtText}
              onChange={e => setDoubtText(e.target.value)}
              placeholder={t('আপনার প্রশ্ন লিখুন...', 'Describe your physics question...')}
              className="w-full p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs"
            />
            <button
              type="submit"
              disabled={doubtBusy}
              className="w-full min-h-[42px] rounded-xl bg-[#FF9933] text-black font-black text-xs flex items-center justify-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{doubtBusy ? '...' : t('প্রশ্ন পাঠাও', 'Send Doubt')}</span>
            </button>
          </form>

          <div className="space-y-2">
            {doubts.map(d => (
              <div
                key={d.id}
                className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-1.5 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-[#FF9933]">{d.chapter}</span>
                  <span className={`text-[10px] font-bold ${d.status === 'answered' ? 'text-emerald-600' : 'text-amber-600'}`}>
                    {d.status === 'answered' ? t('উত্তর এসেছে', 'Answered') : t('অপেক্ষমাণ', 'Pending')}
                  </span>
                </div>
                <p className="font-medium">{d.questionText}</p>
                {d.teacherReply && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-[11px] text-emerald-950 dark:text-emerald-200">
                    <p className="font-bold">{d.teacherName || 'Faculty'}:</p>
                    <p className="mt-0.5">{d.teacherReply}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 11. BOOKMARKS & RECENT */}
      {subTab === 'saved' && (
        <div className="space-y-3">
          <h4 className="text-xs font-extrabold">{t('সংরক্ষিত বুকমার্ক (পাঠ, ভিডিও ও প্রশ্ন)', 'Unified Saved Bookmarks')}</h4>
          {(!progress?.bookmarks || progress.bookmarks.length === 0) &&
          (!myProgressReport?.bookmarks?.bookmarkedQuestions || myProgressReport.bookmarks.bookmarkedQuestions.length === 0) ? (
            <p className="text-xs text-neutral-500 text-center py-6">
              {t('এখনো কোনো বুকমার্ক যোগ করা হয়নি।', 'No saved bookmarks yet.')}
            </p>
          ) : (
            <div className="space-y-2">
              {(progress?.bookmarks || []).map(bm => (
                <button
                  key={bm.id}
                  type="button"
                  onClick={() => {
                    if (bm.courseId) {
                      onOpenCourse(bm.courseId, bm.itemType === 'lesson' ? bm.itemId : undefined);
                    } else if (bm.itemType === 'recording') {
                      const rec = recordedClasses.find(r => r.id === bm.itemId);
                      if (rec) onOpenVideo(rec);
                    }
                  }}
                  className="w-full min-h-[44px] p-3 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-left text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Bookmark className="w-4 h-4 text-[#FF9933] shrink-0" />
                    <div className="min-w-0">
                      <p className="font-bold truncate">{bm.title || bm.itemId}</p>
                      <p className="text-[10px] text-neutral-500">
                        {bm.itemType} {bm.timestampSeconds ? `· ${formatDurationSeconds(bm.timestampSeconds)}` : ''}
                      </p>
                    </div>
                  </div>
                  <Play className="w-3.5 h-3.5 text-[#FF9933] shrink-0" />
                </button>
              ))}
              {(myProgressReport?.bookmarks?.bookmarkedQuestions || []).map(q => (
                <div
                  key={q.id}
                  className="w-full p-3 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-left text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Bookmark className="w-4 h-4 text-[#FF9933] shrink-0" />
                    <div className="min-w-0">
                      <p className="font-bold truncate">{q.questionText}</p>
                      <p className="text-[10px] text-neutral-500">
                        Question · {q.topic} · {q.difficulty}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
