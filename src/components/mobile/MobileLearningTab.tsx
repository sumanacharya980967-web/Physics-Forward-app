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
  StudentProgress
} from '../../types';
import {
  BookOpen,
  Layers,
  Radio,
  Play,
  FileText,
  Download,
  Award,
  TrendingUp,
  CalendarCheck,
  MessageSquare,
  Bookmark,
  Send,
  Bell,
  Clock,
  CheckCircle2,
  AlertCircle,
  Search
} from 'lucide-react';

export type MobileLearningSubTab =
  | 'courses'
  | 'batches'
  | 'live'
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
  onOpenVideo: (rec: RecordedClass) => void;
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
  onSelectCourseToEnroll
}) => {
  const { user } = useAuth();
  const { t } = useLanguage();

  const [subTab, setSubTab] = useState<MobileLearningSubTab>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab, subTabTrigger]);

  // Live class filter & reminder state
  const [liveFilter, setLiveFilter] = useState<'all' | 'live' | 'upcoming' | 'completed'>('all');
  const [reminders, setReminders] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(`pf_live_reminders_${user?.id || 'guest'}`);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [reminderNotice, setReminderNotice] = useState<string | null>(null);

  // Recorded filter
  const [recSearch, setRecSearch] = useState('');
  const [recCourseFilter, setRecCourseFilter] = useState('all');

  // Materials filter & status
  const [matCategory, setMatCategory] = useState('all');
  const [matSubject, setMatSubject] = useState('all');
  const [matError, setMatError] = useState<string | null>(null);

  // Assignment submit state
  const [submittingAsgId, setSubmittingAsgId] = useState<string | null>(null);
  const [asgNote, setAsgNote] = useState('');
  const [asgFileName, setAsgFileName] = useState('');
  const [asgFileUrl, setAsgFileUrl] = useState('');
  const [asgBusy, setAsgBusy] = useState(false);

  // Doubt submit state
  const [doubtChapter, setDoubtChapter] = useState('Current Electricity');
  const [doubtText, setDoubtText] = useState('');
  const [doubtBusy, setDoubtBusy] = useState(false);
  const [doubtSuccess, setDoubtSuccess] = useState(false);

  const toggleLiveReminder = (liveId: string, title: string) => {
    const next = { ...reminders, [liveId]: !reminders[liveId] };
    setReminders(next);
    try {
      localStorage.setItem(`pf_live_reminders_${user?.id || 'guest'}`, JSON.stringify(next));
    } catch {
      // ignore
    }
    setReminderNotice(
      next[liveId]
        ? t(`রিমাইন্ডার সেট হয়েছে: ${title}`, `Reminder enabled for ${title}`)
        : t(`রিমাইন্ডার বন্ধ হয়েছে`, `Reminder turned off`)
    );
    setTimeout(() => setReminderNotice(null), 2500);
  };

  const myCourses = courses.filter(
    c =>
      !c.archived &&
      (Boolean(c.isFree || c.price === 0) ||
        Boolean(user?.enrolledCourseIds?.includes(c.id)) ||
        Boolean(c.programId && user?.enrolledProgramIds?.includes(c.programId)))
  );

  const activeBatches = batches.filter(b => !b.archived);
  const filteredLive = liveClasses.filter(l => (liveFilter === 'all' ? true : l.status === liveFilter));

  const filteredRecorded = recordedClasses.filter(r => {
    const matchesCourse = recCourseFilter === 'all' || r.courseId === recCourseFilter;
    const q = recSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      r.title.toLowerCase().includes(q) ||
      r.titleBn.toLowerCase().includes(q) ||
      r.chapter.toLowerCase().includes(q);
    return matchesCourse && matchesSearch;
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
    { id: 'batches', label: t('ব্যাচ', 'Batches') },
    { id: 'live', label: t('লাইভ', 'Live') },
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
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-extrabold">{t('লাইভ ক্লাসসমূহ', 'Live Classes')}</h4>
            <div className="flex gap-1">
              {(['all', 'live', 'upcoming', 'completed'] as const).map(st => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setLiveFilter(st)}
                  className={`min-h-[34px] px-2.5 rounded-lg text-[10px] font-bold capitalize ${
                    liveFilter === st
                      ? 'bg-[#FF9933] text-black'
                      : 'bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-500'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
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
              const safeMeet = sanitizeHref(l.meetUrl);
              const attRecord = attendanceRecords.find(r => r.liveClassId === l.id);
              const myEntry = attRecord?.entries.find(e => e.studentId === user?.id);
              const isReminded = Boolean(reminders[l.id]);
              return (
                <div
                  key={l.id}
                  className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold text-[#FF9933]">{t(l.chapterBn || l.chapter, l.chapter)}</span>
                    <span
                      className={`text-[10px] font-bold uppercase ${
                        l.status === 'live'
                          ? 'text-red-600 dark:text-red-400'
                          : l.status === 'upcoming'
                          ? 'text-blue-600 dark:text-blue-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {l.status === 'live' ? '● LIVE NOW' : l.status}
                    </span>
                  </div>
                  <h5 className="font-extrabold text-neutral-900 dark:text-white">{t(l.titleBn || l.title, l.title)}</h5>
                  <div className="flex items-center justify-between text-[10px] text-neutral-500 tabular-nums">
                    <span>{l.teacherName}</span>
                    <span>
                      {new Date(l.scheduledAt).toLocaleString()} · {l.durationMinutes} min
                    </span>
                  </div>

                  {myEntry && (
                    <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                      {t('উপস্থিতি:', 'Attendance:')} <span className="uppercase">{myEntry.status}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    {l.status !== 'completed' && (
                      <button
                        type="button"
                        onClick={() => toggleLiveReminder(l.id, l.title)}
                        className={`min-h-[42px] px-3 rounded-xl border text-[11px] font-bold flex items-center gap-1 ${
                          isReminded
                            ? 'bg-amber-50 dark:bg-amber-950/30 border-[#FF9933] text-[#FF9933]'
                            : 'border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300'
                        }`}
                      >
                        <Bell className="w-3.5 h-3.5" />
                        <span>{isReminded ? t('রিমাইন্ডার অন', 'Reminded') : t('রিমাইন্ডার', 'Remind')}</span>
                      </button>
                    )}

                    {l.recordingAvailable && (l.recordingUrl || l.recordingId) ? (
                      <button
                        type="button"
                        onClick={() => {
                          const matched =
                            recordedClasses.find(r => r.id === l.recordingId) ||
                            ({
                              id: l.recordingId || `rec-${l.id}`,
                              programId: l.programId,
                              courseId: l.courseId,
                              title: l.title,
                              titleBn: l.titleBn || l.title,
                              subject: l.subject || 'Physics',
                              chapter: l.chapter,
                              chapterBn: l.chapterBn || l.chapter,
                              durationMinutes: l.durationMinutes,
                              videoUrl: l.recordingUrl || '',
                              thumbnail: '',
                              views: 1,
                              notesAvailable: false,
                              summaryBn: l.chapterBn || l.chapter
                            } as RecordedClass);
                          onOpenVideo(matched);
                        }}
                        className="flex-1 min-h-[42px] rounded-xl bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black font-bold text-[11px] flex items-center justify-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>{t('রেকর্ডিং দেখুন', 'Watch Recording')}</span>
                      </button>
                    ) : safeMeet ? (
                      <a
                        href={safeMeet}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 min-h-[42px] rounded-xl bg-[#FF9933] text-black font-black text-[11px] flex items-center justify-center gap-1.5"
                      >
                        <Radio className="w-3.5 h-3.5" />
                        <span>{t('ক্লাসে যোগ দিন', 'Join Class')}</span>
                      </a>
                    ) : null}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 4. RECORDED CLASSES */}
      {subTab === 'recorded' && (
        <div className="space-y-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={recSearch}
                onChange={e => setRecSearch(e.target.value)}
                placeholder={t('ভিডিও খুঁজুন...', 'Filter videos...')}
                className="w-full min-h-[40px] pl-8 pr-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs"
              />
            </div>
            <select
              value={recCourseFilter}
              onChange={e => setRecCourseFilter(e.target.value)}
              className="min-h-[40px] px-2 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-[11px] max-w-[130px]"
            >
              <option value="all">{t('সকল কোর্স', 'All Courses')}</option>
              {courses.map(c => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5">
            {filteredRecorded.map(r => {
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
                    <p className="text-[10px] font-bold text-[#FF9933] truncate">{t(r.chapterBn || r.chapter, r.chapter)}</p>
                    <h5 className="text-xs font-extrabold truncate">{t(r.titleBn || r.title, r.title)}</h5>
                    <p className="text-[10px] text-neutral-500 tabular-nums">
                      {r.durationMinutes} min {savedPos > 0 ? `· Resume ${formatDurationSeconds(savedPos)}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenVideo(r)}
                    className="min-h-[40px] px-3 rounded-xl bg-[#FF9933] text-black font-black text-[11px] shrink-0"
                  >
                    {savedPos > 0 ? t('চালান', 'Resume') : t('দেখুন', 'Watch')}
                  </button>
                </div>
              );
            })}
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
                    {t(m.chapterBn || m.chapter, m.chapter)} · {m.fileSize} · {m.pages} pages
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
            return (
              <div
                key={a.id}
                className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold text-[#FF9933] uppercase">{a.subject}</span>
                  <span className="text-[10px] font-bold font-mono tabular-nums text-neutral-500">
                    {mySub?.status === 'graded'
                      ? `${mySub.marksAwarded}/${a.totalMarks}`
                      : mySub?.status === 'submitted'
                      ? t('জমা দেওয়া হয়েছে', 'Submitted')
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

                {mySub?.feedback && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-[11px] text-emerald-900 dark:text-emerald-200">
                    <strong>{t('শিক্ষকের মতামত:', 'Feedback:')}</strong> {mySub.feedback}
                  </div>
                )}

                {a.status !== 'closed' && (
                  isOpen ? (
                    <form
                      onSubmit={async evt => {
                        evt.preventDefault();
                        setAsgBusy(true);
                        try {
                          await api.submitAssignment({
                            assignmentId: a.id,
                            studentId: user?.id,
                            studentName: user?.name || 'Student',
                            notes: asgNote,
                            fileName: asgFileName || 'Mobile_Solution.pdf',
                            fileUrl: asgFileUrl || undefined
                          });
                          setSubmittingAsgId(null);
                          setAsgNote('');
                          setAsgFileName('');
                          setAsgFileUrl('');
                          await onRefreshStudentState();
                          onRefreshData?.();
                        } finally {
                          setAsgBusy(false);
                        }
                      }}
                      className="space-y-2 pt-1"
                    >
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        onChange={async evt => {
                          const file = evt.target.files?.[0];
                          if (!file) return;
                          const res = await api.uploadFile(file, { visibility: 'protected', courseId: a.courseId });
                          if (res?.asset?.url) {
                            setAsgFileUrl(res.asset.url);
                            setAsgFileName(file.name);
                          }
                        }}
                        className="w-full text-[11px]"
                      />
                      <textarea
                        rows={2}
                        placeholder={t('উত্তর বা নোট লিখুন...', 'Write solution notes...')}
                        value={asgNote}
                        onChange={e => setAsgNote(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setSubmittingAsgId(null)}
                          className="flex-1 min-h-[42px] rounded-xl border border-neutral-300 dark:border-neutral-700 font-bold"
                        >
                          {t('বাতিল', 'Cancel')}
                        </button>
                        <button
                          type="submit"
                          disabled={asgBusy}
                          className="flex-1 min-h-[42px] rounded-xl bg-[#FF9933] text-black font-black"
                        >
                          {asgBusy ? '...' : t('জমা দিন', 'Submit')}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSubmittingAsgId(a.id)}
                      className="w-full min-h-[42px] rounded-xl bg-[#FF9933] text-black font-black text-xs"
                    >
                      {mySub ? t('উত্তর আপডেট করুন', 'Update Submission') : t('উত্তর জমা দিন', 'Submit Assignment')}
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
          {exams.filter(e => !e.archived).map(e => (
            <div
              key={e.id}
              className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-2 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-[#FF9933] uppercase">{e.subject}</span>
                <span className="text-[10px] font-bold uppercase text-emerald-600">{e.status}</span>
              </div>
              <h5 className="font-extrabold text-neutral-900 dark:text-white">{t(e.titleBn || e.title, e.title)}</h5>
              <div className="flex items-center justify-between text-[11px] text-neutral-500 tabular-nums">
                <span>{e.durationMinutes} min · {e.questions?.length || 0} Qs</span>
                <span>{e.totalMarks} Marks (-{e.negativeMarking})</span>
              </div>
              <button
                type="button"
                onClick={() => onOpenExam(e)}
                className="w-full min-h-[44px] rounded-xl bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black font-black text-xs"
              >
                {t('পরীক্ষা শুরু করো', 'Start Exam')}
              </button>
            </div>
          ))}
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
                    Avg {Math.round(examAttempts.reduce((acc, a) => acc + a.percentage, 0) / examAttempts.length)}%
                  </span>
                </div>
                <svg viewBox="0 0 280 76" className="w-full h-18">
                  {examAttempts.slice(0, 6).reverse().map((att, idx, arr) => {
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
              </div>

              {examAttempts.map(att => (
                <div
                  key={att.id}
                  className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-2 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h5 className="font-extrabold">{att.examTitle}</h5>
                      <p className="text-[10px] text-neutral-500">
                        {new Date(att.submittedAt).toLocaleDateString()} · {t('সময়:', 'Time:')} {formatDurationSeconds(att.timeTakenSeconds)}
                      </p>
                    </div>
                    <div className="text-right tabular-nums">
                      <span className="text-sm font-black text-[#FF9933] block">
                        {att.score}/{att.totalMarks}
                      </span>
                      <span className={`text-[10px] font-bold ${att.passed ? 'text-emerald-600' : 'text-red-500'}`}>
                        {att.percentage}% ({att.passed ? t('উত্তীর্ণ', 'Passed') : t('অনুত্তীর্ণ', 'Below Pass')})
                      </span>
                    </div>
                  </div>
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
                </div>
              ))}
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
          <h4 className="text-xs font-extrabold">{t('সংরক্ষিত বুকমার্ক', 'Bookmarked Lessons & Videos')}</h4>
          {!progress?.bookmarks || progress.bookmarks.length === 0 ? (
            <p className="text-xs text-neutral-500 text-center py-6">
              {t('এখনো কোনো বুকমার্ক যোগ করা হয়নি।', 'No saved bookmarks yet.')}
            </p>
          ) : (
            <div className="space-y-2">
              {progress.bookmarks.map(bm => (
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
            </div>
          )}
        </div>
      )}
    </div>
  );
};
