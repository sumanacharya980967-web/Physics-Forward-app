import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  LiveClass,
  RecordedClass,
  StudyMaterial,
  Exam,
  ExamAttempt,
  Assignment,
  AssignmentQuestion,
  AssignmentSubmission,
  Batch,
  Course,
  StudentDoubt,
  Subject,
  AcademicTopic,
  MaterialCategory,
  AccessRule,
  PublicationStatus,
  AppSettings,
  AppNotification,
  AttendanceStatus,
  AttendanceRecord,
  TeacherDashboardData,
  TeacherPerformanceReport,
  User
} from '../../types';
import { api } from '../../services/api';
import { SocialPlatformIcon } from '../social/OfficialSocialChannels';
import { OFFICIAL_SOCIAL_CHANNELS } from '../../data/mockData';
import { CourseExperienceView } from '../student/CourseExperienceView';
import {
  Video,
  Radio,
  FileText,
  Award,
  MessageSquare,
  Users,
  Plus,
  Play,
  CheckCircle2,
  Clock,
  ExternalLink,
  BookOpen,
  Calendar,
  Send,
  TrendingUp,
  Trash2,
  Sparkles,
  RefreshCw,
  Layers,
  Eye,
  ArrowUp,
  ArrowDown,
  Edit2,
  Lock,
  Unlock,
  Upload,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  Sigma,
  ClipboardCheck,
  LayoutDashboard,
  UserCheck,
  Megaphone,
  BarChart3,
  Check
} from 'lucide-react';

interface TeacherPanelProps {
  courses: Course[];
  batches: Batch[];
  liveClasses: LiveClass[];
  recordedClasses: RecordedClass[];
  studyMaterials: StudyMaterial[];
  exams: Exam[];
  settings?: AppSettings;
  onRefreshData?: () => void;
}

type TeacherTab =
  | 'dashboard'
  | 'batches'
  | 'attendance'
  | 'live_classes'
  | 'curriculum'
  | 'assignments'
  | 'recordings'
  | 'materials'
  | 'analytics'
  | 'doubts'
  | 'profile';

type BatchDetailSubTab =
  | 'overview'
  | 'students'
  | 'attendance'
  | 'live'
  | 'materials'
  | 'assignments'
  | 'exams'
  | 'announcements';

interface BatchOverviewPayload {
  batch: Batch;
  courses: Course[];
  students: User[];
  attendanceRecords: AttendanceRecord[];
  liveClasses: LiveClass[];
  studyMaterials: StudyMaterial[];
  assignments: Assignment[];
  submissions: AssignmentSubmission[];
  exams: Exam[];
  announcements: AppNotification[];
}

export const TeacherPanel: React.FC<TeacherPanelProps> = ({
  courses = [],
  batches = [],
  liveClasses = [],
  recordedClasses = [],
  studyMaterials = [],
  exams = [],
  settings,
  onRefreshData
}) => {
  const { user, hasPermission, isAdminRole, refreshUser } = useAuth();
  const { t } = useLanguage();

  const isPrivilegedAdmin = isAdminRole();
  const hasScopedCourses =
    !isPrivilegedAdmin && Array.isArray(user?.assignedCourseIds) && user.assignedCourseIds.length > 0;
  const hasScopedBatches =
    !isPrivilegedAdmin && Array.isArray(user?.assignedBatchIds) && user.assignedBatchIds.length > 0;
  const hasScopedSubjects =
    !isPrivilegedAdmin && Array.isArray(user?.assignedSubjectNames) && user.assignedSubjectNames.length > 0;

  const scopedCourses = useMemo(() => {
    if (hasScopedCourses) {
      return courses.filter(c => user!.assignedCourseIds!.includes(c.id));
    }
    return courses;
  }, [courses, hasScopedCourses, user]);

  const scopedBatches = useMemo(() => {
    if (hasScopedBatches) {
      return batches.filter(b => user!.assignedBatchIds!.includes(b.id));
    }
    return batches;
  }, [batches, hasScopedBatches, user]);

  const scopedBatchIdSet = useMemo(() => new Set(scopedBatches.map(b => b.id)), [scopedBatches]);
  const scopedCourseIdSet = useMemo(() => new Set(scopedCourses.map(c => c.id)), [scopedCourses]);
  const scopedProgramIdSet = useMemo(
    () =>
      new Set([
        ...scopedCourses.map(c => c.programId).filter(Boolean),
        ...scopedBatches.map(b => b.programId).filter(Boolean),
        ...(user?.assignedProgramIds || [])
      ]),
    [scopedCourses, scopedBatches, user]
  );

  const scopedLiveClasses = useMemo(
    () =>
      hasScopedBatches || hasScopedCourses
        ? liveClasses.filter(
            lc =>
              (lc.batchId && scopedBatchIdSet.has(lc.batchId)) ||
              (lc.courseId && scopedCourseIdSet.has(lc.courseId)) ||
              (lc.programId && scopedProgramIdSet.has(lc.programId)) ||
              (user?.id && lc.teacherId === user.id)
          )
        : liveClasses,
    [liveClasses, hasScopedBatches, hasScopedCourses, scopedBatchIdSet, scopedCourseIdSet, scopedProgramIdSet, user]
  );

  const scopedRecordedClasses = useMemo(
    () =>
      hasScopedCourses || hasScopedBatches
        ? recordedClasses.filter(
            rc =>
              (rc.courseId && scopedCourseIdSet.has(rc.courseId)) ||
              (rc.programId && scopedProgramIdSet.has(rc.programId))
          )
        : recordedClasses,
    [recordedClasses, hasScopedCourses, hasScopedBatches, scopedCourseIdSet, scopedProgramIdSet]
  );

  const scopedStudyMaterials = useMemo(
    () =>
      hasScopedCourses || hasScopedBatches
        ? studyMaterials.filter(
            sm =>
              (sm.courseId && scopedCourseIdSet.has(sm.courseId)) ||
              (sm.programId && scopedProgramIdSet.has(sm.programId))
          )
        : studyMaterials,
    [studyMaterials, hasScopedCourses, hasScopedBatches, scopedCourseIdSet, scopedProgramIdSet]
  );

  const canScheduleLive =
    isPrivilegedAdmin || hasPermission('live_classes') || hasPermission('manage_assigned_live_classes');
  const canManageContent =
    isPrivilegedAdmin || hasPermission('course_manage') || hasPermission('manage_authorized_lessons');
  const canUploadMaterial =
    isPrivilegedAdmin || hasPermission('upload_authorized_materials') || hasPermission('course_manage');
  const canReplyDoubts = isPrivilegedAdmin || hasPermission('doubts_reply');
  const canGrade = isPrivilegedAdmin || hasPermission('grading');
  const canViewAnalytics =
    isPrivilegedAdmin || hasPermission('view_permitted_student_performance') || hasPermission('grading');
  const canViewRosters =
    isPrivilegedAdmin ||
    hasPermission('view_assigned_batches') ||
    hasPermission('live_classes') ||
    hasPermission('manage_assigned_live_classes');

  const [activeTab, setActiveTab] = useState<TeacherTab>('dashboard');

  // Central Teacher Dashboard, Performance, Submissions, Assignments, Attempts & Doubts state
  const [dashboardData, setDashboardData] = useState<TeacherDashboardData | null>(null);
  const [performanceReport, setPerformanceReport] = useState<TeacherPerformanceReport | null>(null);
  const [perfBatchFilter, setPerfBatchFilter] = useState<string>('');
  const [examAttempts, setExamAttempts] = useState<ExamAttempt[]>([]);
  const [assignmentsList, setAssignmentsList] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<AssignmentSubmission[]>([]);
  const [doubts, setDoubts] = useState<StudentDoubt[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [topics, setTopics] = useState<AcademicTopic[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Batch Detail Workspace State
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);
  const [batchOverview, setBatchOverview] = useState<BatchOverviewPayload | null>(null);
  const [batchOverviewLoading, setBatchOverviewLoading] = useState(false);
  const [batchSubTab, setBatchSubTab] = useState<BatchDetailSubTab>('overview');
  const [batchAnnTitle, setBatchAnnTitle] = useState('');
  const [batchAnnMsg, setBatchAnnMsg] = useState('');

  // Attendance Studio State
  const todayStr = new Date().toISOString().split('T')[0];
  const [attBatchId, setAttBatchId] = useState<string>(scopedBatches[0]?.id || batches[0]?.id || '');
  const [attDate, setAttDate] = useState<string>(todayStr);
  const [attTopic, setAttTopic] = useState<string>('');
  const [attLiveClassId, setAttLiveClassId] = useState<string>('');
  const [attStudents, setAttStudents] = useState<User[]>([]);
  const [attStatusMap, setAttStatusMap] = useState<Record<string, AttendanceStatus>>({});
  const [attNoteMap, setAttNoteMap] = useState<Record<string, string>>({});
  const [attHistory, setAttHistory] = useState<AttendanceRecord[]>([]);
  const [attLoading, setAttLoading] = useState(false);

  // Scoped Curriculum & Lessons Editor State
  const [selectedCurrCourseId, setSelectedCurrCourseId] = useState<string>(
    scopedCourses[0]?.id || courses[0]?.id || ''
  );
  const [currCourseDetail, setCurrCourseDetail] = useState<Course | null>(null);
  const [currLoading, setCurrLoading] = useState(false);
  const [previewCourseId, setPreviewCourseId] = useState<string | null>(null);
  const [expandedChapIds, setExpandedChapIds] = useState<Record<string, boolean>>({});
  const [editingChapId, setEditingChapId] = useState<string | null>(null);
  const [chapTitle, setChapTitle] = useState('');
  const [chapTitleBn, setChapTitleBn] = useState('');
  const [chapDesc, setChapDesc] = useState('');
  const [chapMins, setChapMins] = useState('90');
  const [chapStatus, setChapStatus] = useState<PublicationStatus>('published');

  // Lesson Editor Form State
  const [lessonTargetChapId, setLessonTargetChapId] = useState<string | null>(null);
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [lTitle, setLTitle] = useState('');
  const [lTitleBn, setLTitleBn] = useState('');
  const [lDesc, setLDesc] = useState('');
  const [lTopicId, setLTopicId] = useState('');
  const [lDuration, setLDuration] = useState('45 min');
  const [lVideoUrl, setLVideoUrl] = useState('');
  const [lVideoAssetId, setLVideoAssetId] = useState('');
  const [lNotes, setLNotes] = useState('');
  const [lFormulaRefs, setLFormulaRefs] = useState('');
  const [lFreePreview, setLFreePreview] = useState(false);
  const [lStatus, setLStatus] = useState<PublicationStatus>('published');
  const [lUploadingVideo, setLUploadingVideo] = useState(false);

  // Live Class Studio State
  const [liveViewMode, setLiveViewMode] = useState<'cards' | 'agenda'>('cards');
  const [liveStatusFilter, setLiveStatusFilter] = useState<'all' | 'upcoming' | 'live' | 'completed'>('all');
  const [liveTitle, setLiveTitle] = useState('');
  const [liveSubject, setLiveSubject] = useState('Physics');
  const [liveChapter, setLiveChapter] = useState('Current Electricity');
  const [liveTopic, setLiveTopic] = useState('');
  const [liveBatchId, setLiveBatchId] = useState(scopedBatches[0]?.id || batches[0]?.id || '');
  const [liveCourseId, setLiveCourseId] = useState(scopedCourses[0]?.id || '');
  const [liveScheduledAt, setLiveScheduledAt] = useState('');
  const [liveDuration, setLiveDuration] = useState('90');
  const [liveMeetUrl, setLiveMeetUrl] = useState('https://meet.google.com/pfd-live-room');
  const [liveProvider, setLiveProvider] = useState<'google_meet' | 'zoom' | 'youtube_live' | 'custom'>('google_meet');
  const [livePasscode, setLivePasscode] = useState('');
  const [liveJoinNotes, setLiveJoinNotes] = useState('');
  const [liveReminder, setLiveReminder] = useState(true);
  const [showLiveModal, setShowLiveModal] = useState(false);

  // Attach Recording to Live Class Modal
  const [recordingTargetLiveClass, setRecordingTargetLiveClass] = useState<LiveClass | null>(null);
  const [attachRecTitle, setAttachRecTitle] = useState('');
  const [attachRecUrl, setAttachRecUrl] = useState('');
  const [attachRecDuration, setAttachRecDuration] = useState('60');
  const [attachRecCourseId, setAttachRecCourseId] = useState('');
  const [attachRecSummary, setAttachRecSummary] = useState('');
  const [attachRecUploading, setAttachRecUploading] = useState(false);

  // Recorded Lecture Form
  const [recTitle, setRecTitle] = useState('');
  const [recSubject, setRecSubject] = useState('Physics');
  const [recChapter, setRecChapter] = useState('Current Electricity');
  const [recCourseId, setRecCourseId] = useState(scopedCourses[0]?.id || courses[0]?.id || '');
  const [recDuration, setRecDuration] = useState('45');
  const [recVideoUrl, setRecVideoUrl] = useState('');
  const [recSummary, setRecSummary] = useState('');
  const [showRecModal, setShowRecModal] = useState(false);

  // Study Material Form
  const [matTitle, setMatTitle] = useState('');
  const [matSubject, setMatSubject] = useState('Physics');
  const [matCourseId, setMatCourseId] = useState('');
  const [matChapter, setMatChapter] = useState('Current Electricity');
  const [matCategory, setMatCategory] = useState<MaterialCategory>('formula_sheet');
  const [matAccessRule, setMatAccessRule] = useState<AccessRule>('enrolled');
  const [matProtected, setMatProtected] = useState(true);
  const [matFileSize, setMatFileSize] = useState('3.8 MB');
  const [matDownloadUrl, setMatDownloadUrl] = useState('');
  const [matUploading, setMatUploading] = useState(false);
  const [showMatModal, setShowMatModal] = useState(false);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  // Assignment Builder + Grading State
  const [showAsgBuilder, setShowAsgBuilder] = useState(false);
  const [editingAsgId, setEditingAsgId] = useState<string | null>(null);
  const [asgTitle, setAsgTitle] = useState('');
  const [asgTitleBn, setAsgTitleBn] = useState('');
  const [asgBatchId, setAsgBatchId] = useState(scopedBatches[0]?.id || batches[0]?.id || '');
  const [asgCourseId, setAsgCourseId] = useState(scopedCourses[0]?.id || '');
  const [asgSubject, setAsgSubject] = useState('Physics');
  const [asgDeadline, setAsgDeadline] = useState('');
  const [asgTotalMarks, setAsgTotalMarks] = useState('25');
  const [asgRule, setAsgRule] = useState<'file_or_text' | 'file_only' | 'text_only' | 'allow_late'>('file_or_text');
  const [asgStatus, setAsgStatus] = useState<'open' | 'closed'>('open');
  const [asgDesc, setAsgDesc] = useState('');
  const [asgInstructions, setAsgInstructions] = useState('');
  const [asgAttachmentUrl, setAsgAttachmentUrl] = useState('');
  const [asgQuestions, setAsgQuestions] = useState<AssignmentQuestion[]>([]);
  const [gradingMarksMap, setGradingMarksMap] = useState<Record<string, string>>({});
  const [gradingFeedbackMap, setGradingFeedbackMap] = useState<Record<string, string>>({});

  // Doubt Reply & Scoped Announcement Composer State
  const [replyTextMap, setReplyTextMap] = useState<Record<string, string>>({});
  const [annTargetType, setAnnTargetType] = useState<'batch' | 'course' | 'individual'>('batch');
  const [annTargetId, setAnnTargetId] = useState<string>(scopedBatches[0]?.id || '');
  const [annNotifType, setAnnNotifType] = useState<'announcement' | 'live' | 'exam' | 'material'>('announcement');
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [scopedAnnouncements, setScopedAnnouncements] = useState<AppNotification[]>([]);

  // Teacher Self-Profile State
  const [profName, setProfName] = useState(user?.name || '');
  const [profPhone, setProfPhone] = useState(user?.phone || '');
  const [profCity, setProfCity] = useState(user?.city || '');
  const [profQual, setProfQual] = useState(user?.qualification || '');
  const [profExp, setProfExp] = useState(user?.experience || '');
  const [profSchedule, setProfSchedule] = useState(user?.teachingSchedule || '');
  const [profSubjects, setProfSubjects] = useState((user?.assignedSubjectNames || []).join(', '));
  const [profBio, setProfBio] = useState(user?.bio || '');
  const [profBioBn, setProfBioBn] = useState(user?.bioBn || '');
  const [profAvatar, setProfAvatar] = useState(user?.avatar || '');
  const [profUploadingAvatar, setProfUploadingAvatar] = useState(false);

  const triggerToast = (msg: string) => {
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(null), 4000);
  };

  // Sync user fields to profile editor when user changes
  useEffect(() => {
    setProfName(user?.name || '');
    setProfPhone(user?.phone || '');
    setProfCity(user?.city || '');
    setProfQual(user?.qualification || '');
    setProfExp(user?.experience || '');
    setProfSchedule(user?.teachingSchedule || '');
    setProfSubjects((user?.assignedSubjectNames || []).join(', '));
    setProfBio(user?.bio || '');
    setProfBioBn(user?.bioBn || '');
    setProfAvatar(user?.avatar || '');
  }, [user]);

  useEffect(() => {
    if (!attBatchId && scopedBatches[0]?.id) {
      setAttBatchId(scopedBatches[0].id);
    }
    if (!liveBatchId && scopedBatches[0]?.id) {
      setLiveBatchId(scopedBatches[0].id);
    }
    if (!asgBatchId && scopedBatches[0]?.id) {
      setAsgBatchId(scopedBatches[0].id);
    }
    if (!annTargetId && scopedBatches[0]?.id) {
      setAnnTargetId(scopedBatches[0].id);
    }
  }, [scopedBatches]);

  const loadTeacherData = async () => {
    try {
      const [dash, attemptsData, subsData, doubtsData, asgData, notifsData] = await Promise.all([
        api.getTeacherDashboard().catch(() => null),
        api.getAllExamAttempts().catch(() => []),
        api.getAssignmentSubmissions().catch(() => []),
        api.getDoubts().catch(() => []),
        api.getAssignments().catch(() => []),
        api.getNotifications().catch(() => [])
      ]);
      if (dash) setDashboardData(dash);
      setExamAttempts(Array.isArray(attemptsData) ? attemptsData : []);
      setSubmissions(Array.isArray(subsData) ? subsData : []);
      setDoubts(Array.isArray(doubtsData) ? doubtsData : []);
      setAssignmentsList(Array.isArray(asgData) ? asgData : []);
      setScopedAnnouncements(Array.isArray(notifsData) ? notifsData : []);
    } catch (err) {
      console.warn('Teacher data load warning', err);
    }
  };

  useEffect(() => {
    loadTeacherData();
    api.getSubjects().then(s => Array.isArray(s) && setSubjects(s)).catch(console.warn);
    api.getTopics().then(tp => Array.isArray(tp) && setTopics(tp)).catch(console.warn);
    const interval = setInterval(loadTeacherData, 10000);
    return () => clearInterval(interval);
  }, [user?.id]);

  // Load Performance Analytics when viewing analytics tab or changing batch filter
  useEffect(() => {
    if (activeTab === 'analytics' && canViewAnalytics) {
      api
        .getTeacherPerformance(perfBatchFilter || undefined)
        .then(setPerformanceReport)
        .catch(() => setPerformanceReport(null));
    }
  }, [activeTab, perfBatchFilter, canViewAnalytics]);

  // Load Batch Overview when opening a batch detail workspace
  const loadBatchOverview = async (batchId: string) => {
    setBatchOverviewLoading(true);
    try {
      const data = await api.getBatchOverview(batchId);
      setBatchOverview(data);
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : 'Failed to load batch overview');
      setBatchOverview(null);
    } finally {
      setBatchOverviewLoading(false);
    }
  };

  // Load Attendance roster & existing session records when Attendance tab or batch/date changes
  const loadAttendanceSession = async (targetBatchId: string, targetDate: string) => {
    if (!targetBatchId) return;
    setAttLoading(true);
    try {
      const [overviewRes, attRes] = await Promise.all([
        api.getBatchOverview(targetBatchId).catch(() => null),
        api.getAttendance({ batchId: targetBatchId }).catch(() => ({ records: [], summary: null }))
      ]);
      const roster = overviewRes?.students || [];
      setAttStudents(roster);
      const records = attRes?.records || [];
      setAttHistory(records);

      const existingForDate = records.find(r => r.date === targetDate);
      const nextStatus: Record<string, AttendanceStatus> = {};
      const nextNotes: Record<string, string> = {};
      roster.forEach(st => {
        const found = (existingForDate?.entries || []).find(e => e.studentId === st.id);
        nextStatus[st.id] = found?.status || 'present';
        nextNotes[st.id] = found?.remarks || '';
      });
      setAttStatusMap(nextStatus);
      setAttNoteMap(nextNotes);
      if (existingForDate) {
        setAttTopic(existingForDate.topic || '');
        setAttLiveClassId(existingForDate.liveClassId || '');
      }
    } finally {
      setAttLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'attendance' && attBatchId) {
      loadAttendanceSession(attBatchId, attDate);
    }
  }, [activeTab, attBatchId, attDate]);

  useEffect(() => {
    if (selectedBatchId && batchSubTab === 'attendance') {
      loadAttendanceSession(selectedBatchId, attDate);
    }
  }, [selectedBatchId, batchSubTab, attDate]);

  // Curriculum detail loader
  useEffect(() => {
    const activeId = selectedCurrCourseId || scopedCourses[0]?.id;
    if (!activeId) {
      setCurrCourseDetail(null);
      return;
    }
    if (!selectedCurrCourseId) setSelectedCurrCourseId(activeId);
    setCurrLoading(true);
    api
      .getCourse(activeId)
      .then(courseObj => {
        setCurrCourseDetail(courseObj);
        if (courseObj.syllabus?.[0]) {
          setExpandedChapIds(prev => (Object.keys(prev).length === 0 ? { [courseObj.syllabus[0].id]: true } : prev));
        }
      })
      .catch(() => {
        const fallback = scopedCourses.find(c => c.id === activeId) || null;
        setCurrCourseDetail(fallback);
      })
      .finally(() => setCurrLoading(false));
  }, [selectedCurrCourseId, courses.length]);

  // Handlers
  const handleScheduleLiveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveTitle.trim()) return;
    setIsSubmitting(true);
    try {
      const targetBatchId = liveBatchId || scopedBatches[0]?.id || batches[0]?.id;
      const matchedBatch = scopedBatches.find(b => b.id === targetBatchId) || batches.find(b => b.id === targetBatchId);
      const matchedCourse =
        scopedCourses.find(c => c.id === liveCourseId) || courses.find(c => c.id === liveCourseId);
      const newClass: Partial<LiveClass> = {
        title: liveTitle.trim(),
        titleBn: liveTitle.trim(),
        teacherId: user?.id,
        teacherName: user?.name || 'Faculty',
        subject: liveSubject || matchedCourse?.subject || 'Physics',
        chapter: liveChapter.trim(),
        chapterBn: liveChapter.trim(),
        topic: liveTopic.trim() || undefined,
        batchId: targetBatchId,
        courseId: liveCourseId || undefined,
        programId: matchedCourse?.programId || matchedBatch?.programId,
        scheduledAt: liveScheduledAt ? new Date(liveScheduledAt).toISOString() : new Date(Date.now() + 3600000 * 2).toISOString(),
        durationMinutes: parseInt(liveDuration) || 90,
        meetUrl: liveMeetUrl.trim(),
        provider: liveProvider,
        meetingPasscode: livePasscode.trim() || undefined,
        joinNotes: liveJoinNotes.trim() || undefined,
        reminderEnabled: liveReminder,
        status: 'upcoming'
      };
      await api.createLiveClass(newClass);
      triggerToast(t('লাইভ ক্লাস নির্ধারিত ও শিক্ষার্থীদের জানানো হয়েছে!', 'Live class scheduled and students notified!'));
      setLiveTitle('');
      setLiveTopic('');
      setLivePasscode('');
      setLiveJoinNotes('');
      setShowLiveModal(false);
      loadTeacherData();
      onRefreshData?.();
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : t('লাইভ ক্লাস নির্ধারণ ব্যর্থ হয়েছে।', 'Failed to schedule live class.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const openAttachRecordingModal = (lc: LiveClass) => {
    setRecordingTargetLiveClass(lc);
    setAttachRecTitle(lc.titleBn || lc.title);
    setAttachRecUrl(lc.recordingUrl || '');
    setAttachRecDuration(String(lc.durationMinutes || 60));
    setAttachRecCourseId(lc.courseId || scopedCourses[0]?.id || '');
    setAttachRecSummary('');
  };

  const handleAttachRecordingFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachRecUploading(true);
    try {
      const res = await api.uploadFile(file, {
        visibility: 'protected',
        courseId: attachRecCourseId || undefined
      });
      if (res?.asset?.url) {
        setAttachRecUrl(res.asset.url);
        triggerToast(t('রেকর্ডিং ফাইল আপলোড সম্পন্ন!', 'Recording video uploaded!'));
      }
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setAttachRecUploading(false);
    }
  };

  const handleAttachRecordingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recordingTargetLiveClass || !attachRecUrl.trim()) return;
    setIsSubmitting(true);
    try {
      await api.attachLiveClassRecording(recordingTargetLiveClass.id, {
        videoUrl: attachRecUrl.trim(),
        title: attachRecTitle.trim() || recordingTargetLiveClass.title,
        titleBn: attachRecTitle.trim() || recordingTargetLiveClass.titleBn,
        durationMinutes: parseInt(attachRecDuration) || recordingTargetLiveClass.durationMinutes || 60,
        summaryBn: attachRecSummary.trim() || undefined,
        courseId: attachRecCourseId || recordingTargetLiveClass.courseId
      });
      triggerToast(t('লাইভ ক্লাস রেকর্ডিং যুক্ত হয়েছে!', 'Recording attached to live class & synced to library!'));
      setRecordingTargetLiveClass(null);
      if (selectedBatchId) loadBatchOverview(selectedBatchId);
      loadTeacherData();
      onRefreshData?.();
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : 'Failed to attach recording');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveAttendance = async (targetBatchId: string) => {
    if (!targetBatchId || attStudents.length === 0) return;
    setIsSubmitting(true);
    try {
      await api.saveAttendance({
        batchId: targetBatchId,
        date: attDate,
        topic: attTopic.trim() || undefined,
        liveClassId: attLiveClassId || undefined,
        entries: attStudents.map(st => ({
          studentId: st.id,
          status: attStatusMap[st.id] || 'present',
          remarks: attNoteMap[st.id]?.trim() || undefined
        }))
      });
      triggerToast(t('উপস্থিতি সফলভাবে সংরক্ষিত হয়েছে!', 'Attendance saved & student attendance rate updated!'));
      await loadAttendanceSession(targetBatchId, attDate);
      if (selectedBatchId === targetBatchId) {
        loadBatchOverview(targetBatchId);
      }
      loadTeacherData();
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : 'Failed to save attendance');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUploadRecording = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recTitle.trim() || !recVideoUrl.trim()) return;
    setIsSubmitting(true);
    try {
      const targetCourseId = recCourseId || scopedCourses[0]?.id || courses[0]?.id;
      const matchedCourse = scopedCourses.find(c => c.id === targetCourseId) || courses.find(c => c.id === targetCourseId);
      const newRec: Partial<RecordedClass> = {
        title: recTitle.trim(),
        titleBn: recTitle.trim(),
        subject: recSubject || matchedCourse?.subject || 'Physics',
        chapter: recChapter.trim(),
        chapterBn: recChapter.trim(),
        courseId: targetCourseId,
        programId: matchedCourse?.programId,
        durationMinutes: parseInt(recDuration) || 45,
        videoUrl: recVideoUrl.trim(),
        thumbnail: '',
        views: 0,
        notesAvailable: true,
        summaryBn: recSummary.trim() || `${recChapter} discussion & numericals.`
      };
      await api.addRecordedClass(newRec);
      triggerToast(t('লেকচার ভিডিও যুক্ত হয়েছে!', 'Lecture video uploaded to central library!'));
      setRecTitle('');
      setRecVideoUrl('');
      setRecSummary('');
      setShowRecModal(false);
      onRefreshData?.();
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : t('রেকর্ডিং আপলোড ব্যর্থ হয়েছে।', 'Failed to upload recording.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMaterialFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMatUploading(true);
    try {
      const res = await api.uploadFile(file, {
        visibility: matProtected ? 'protected' : 'public',
        courseId: matCourseId || undefined
      });
      if (res?.asset?.url) {
        setMatDownloadUrl(res.asset.url);
        const kb = Math.max(1, Math.round(res.asset.sizeBytes / 1024));
        setMatFileSize(kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`);
        if (!matTitle.trim()) {
          setMatTitle(file.name.replace(/\.[^.]+$/, ''));
        }
        triggerToast(
          matProtected
            ? t('সুরক্ষিত ফাইল আপলোড হয়েছে!', 'Protected file uploaded with signed access!')
            : t('ফাইল আপলোড হয়েছে!', 'File uploaded to server storage!')
        );
      }
    } catch {
      triggerToast(t('ফাইল আপলোড ব্যর্থ হয়েছে।', 'File upload failed.'));
    } finally {
      setMatUploading(false);
    }
  };

  const handleUploadMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matTitle.trim()) return;
    setIsSubmitting(true);
    try {
      const matchedCourse = scopedCourses.find(c => c.id === matCourseId) || courses.find(c => c.id === matCourseId);
      const newMat: Partial<StudyMaterial> = {
        title: matTitle.trim(),
        titleBn: matTitle.trim(),
        category: matCategory,
        accessRule: matAccessRule,
        publicationStatus: 'published',
        programId: matchedCourse?.programId,
        courseId: matCourseId || undefined,
        subject: matSubject || matchedCourse?.subject || 'Physics',
        chapter: matChapter.trim(),
        chapterBn: matChapter.trim(),
        classLevel: matchedCourse?.title || 'Assigned Program',
        language: 'both',
        fileSize: matFileSize,
        downloadUrl: matDownloadUrl.trim() || '#',
        pages: 12
      };
      await api.addStudyMaterial(newMat);
      triggerToast(t('স্টাডি মেটেরিয়াল যুক্ত হয়েছে!', 'Study material added!'));
      setMatTitle('');
      setMatDownloadUrl('');
      setShowMatModal(false);
      if (selectedBatchId) loadBatchOverview(selectedBatchId);
      onRefreshData?.();
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : t('মেটেরিয়াল আপলোড ব্যর্থ হয়েছে।', 'Failed to upload material.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Curriculum Chapter & Lesson Helpers
  const resetChapterForm = () => {
    setEditingChapId(null);
    setChapTitle('');
    setChapTitleBn('');
    setChapDesc('');
    setChapMins('90');
    setChapStatus('published');
  };

  const resetLessonForm = () => {
    setLessonTargetChapId(null);
    setEditingLessonId(null);
    setLTitle('');
    setLTitleBn('');
    setLDesc('');
    setLTopicId('');
    setLDuration('45 min');
    setLVideoUrl('');
    setLVideoAssetId('');
    setLNotes('');
    setLFormulaRefs('');
    setLFreePreview(false);
    setLStatus('published');
  };

  const handleSaveChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currCourseDetail || !chapTitle.trim()) return;
    setIsSubmitting(true);
    try {
      const updated = await api.saveCourseChapter(currCourseDetail.id, {
        action: 'save',
        chapter: {
          id: editingChapId || undefined,
          title: chapTitle.trim(),
          titleBn: chapTitleBn.trim() || chapTitle.trim(),
          description: chapDesc.trim(),
          estimatedMinutes: parseInt(chapMins) || 90,
          publicationStatus: chapStatus
        }
      });
      setCurrCourseDetail(updated);
      resetChapterForm();
      triggerToast(t('অধ্যায় সংরক্ষিত হয়েছে!', 'Chapter saved to central curriculum!'));
      onRefreshData?.();
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : t('অধ্যায় সংরক্ষণ ব্যর্থ হয়েছে।', 'Failed to save chapter.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMoveChapter = async (chapId: string, dir: -1 | 1) => {
    if (!currCourseDetail) return;
    const sorted = [...(currCourseDetail.syllabus || [])].sort((a, b) => (a.order || 999) - (b.order || 999));
    const idx = sorted.findIndex(c => c.id === chapId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= sorted.length) return;
    const [item] = sorted.splice(idx, 1);
    sorted.splice(target, 0, item);
    try {
      const updated = await api.reorderCourseChapters(
        currCourseDetail.id,
        sorted.map(c => c.id)
      );
      setCurrCourseDetail(updated);
      onRefreshData?.();
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : 'Reorder failed');
    }
  };

  const handleLessonVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currCourseDetail) return;
    setLUploadingVideo(true);
    try {
      const res = await api.uploadFile(file, {
        visibility: 'protected',
        courseId: currCourseDetail.id
      });
      if (res?.asset?.url) {
        setLVideoUrl(res.asset.url);
        setLVideoAssetId(res.asset.id);
        triggerToast(t('লেকচার ভিডিও সুরক্ষিত স্টোরেজে আপলোড হয়েছে!', 'Protected lecture video uploaded!'));
      }
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : 'Video upload failed');
    } finally {
      setLUploadingVideo(false);
    }
  };

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currCourseDetail || !lessonTargetChapId || !lTitle.trim()) return;
    setIsSubmitting(true);
    try {
      const formulaList = lFormulaRefs
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);
      const updated = await api.saveCourseLesson(currCourseDetail.id, {
        chapterId: lessonTargetChapId,
        action: 'save',
        lesson: {
          id: editingLessonId || undefined,
          title: lTitle.trim(),
          titleBn: lTitleBn.trim() || lTitle.trim(),
          description: lDesc.trim(),
          topicId: lTopicId || undefined,
          duration: lDuration.trim() || '45 min',
          videoUrl: lVideoUrl.trim(),
          videoAssetId: lVideoAssetId || undefined,
          notes: lNotes.trim(),
          formulaRefs: formulaList.length > 0 ? formulaList : undefined,
          isFreePreview: lFreePreview,
          publicationStatus: lStatus
        }
      });
      setCurrCourseDetail(updated);
      resetLessonForm();
      triggerToast(t('পাঠ (Lesson) সংরক্ষিত হয়েছে!', 'Lesson saved to syllabus!'));
      onRefreshData?.();
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : t('পাঠ সংরক্ষণ ব্যর্থ হয়েছে।', 'Failed to save lesson.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Assignment Builder Helpers
  const resetAsgForm = () => {
    setEditingAsgId(null);
    setAsgTitle('');
    setAsgTitleBn('');
    setAsgBatchId(scopedBatches[0]?.id || batches[0]?.id || '');
    setAsgCourseId(scopedCourses[0]?.id || '');
    setAsgSubject('Physics');
    setAsgDeadline('');
    setAsgTotalMarks('25');
    setAsgRule('file_or_text');
    setAsgStatus('open');
    setAsgDesc('');
    setAsgInstructions('');
    setAsgAttachmentUrl('');
    setAsgQuestions([]);
  };

  const handleSaveAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!asgTitle.trim()) return;
    setIsSubmitting(true);
    try {
      const updated = await api.saveAssignment({
        id: editingAsgId || undefined,
        batchId: asgBatchId,
        courseId: asgCourseId || undefined,
        title: asgTitle.trim(),
        titleBn: asgTitleBn.trim() || asgTitle.trim(),
        subject: asgSubject || 'Physics',
        deadline: asgDeadline || new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
        totalMarks: Number(asgTotalMarks) || 25,
        submissionRule: asgRule,
        status: asgStatus,
        description: asgDesc.trim(),
        descriptionBn: asgDesc.trim(),
        instructions: asgInstructions.trim() || undefined,
        attachmentUrl: asgAttachmentUrl.trim() || undefined,
        questions: asgQuestions.filter(q => q.prompt.trim().length > 0)
      });
      setAssignmentsList(updated);
      resetAsgForm();
      setShowAsgBuilder(false);
      triggerToast(t('অ্যাসাইনমেন্ট সংরক্ষিত হয়েছে!', 'Assignment saved & synced to students!'));
      loadTeacherData();
      onRefreshData?.();
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : 'Failed to save assignment');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Answer Student Doubt
  const handleReplyDoubt = async (doubtId: string) => {
    const text = replyTextMap[doubtId];
    if (!text || !text.trim()) return;
    try {
      const res = await api.replyDoubt(doubtId, text, user?.name || 'Faculty');
      if (res.doubts) setDoubts(res.doubts);
      setReplyTextMap(prev => ({ ...prev, [doubtId]: '' }));
      triggerToast(t('উত্তর সরাসরি স্টুডেন্ট পোর্টালে পাঠানো হয়েছে!', 'Doubt answer delivered to student portal & app!'));
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : t('উত্তর পাঠানো যায়নি।', 'Failed to publish doubt reply.'));
    }
  };

  // Send Scoped Announcement
  const handleSendScopedAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annMessage.trim() || !annTargetId) return;
    setIsSubmitting(true);
    try {
      const res = await api.sendNotification({
        title: annTitle.trim(),
        titleBn: annTitle.trim(),
        message: annMessage.trim(),
        messageBn: annMessage.trim(),
        type: annNotifType,
        target: annTargetType,
        targetId: annTargetId
      });
      setScopedAnnouncements(res);
      setAnnTitle('');
      setAnnMessage('');
      triggerToast(t('ঘোষণা নির্বাচিত ব্যাচ/কোর্সে পাঠানো হয়েছে!', 'Scoped announcement published!'));
      loadTeacherData();
      onRefreshData?.();
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : 'Failed to send announcement');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Grade Assignment Submission
  const handleGradeSubmission = async (submId: string) => {
    const marksStr = gradingMarksMap[submId];
    const feedback = gradingFeedbackMap[submId] || 'Reviewed by faculty.';
    if (!marksStr) return;
    const marks = Number(marksStr);
    try {
      const res = await api.gradeAssignment({
        submissionId: submId,
        marksAwarded: marks,
        feedback
      });
      if (res.submissions) setSubmissions(res.submissions);
      triggerToast(t('অ্যাসাইনমেন্ট গ্রেডিং সম্পন্ন হয়েছে!', 'Assignment successfully graded!'));
      loadTeacherData();
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : t('গ্রেডিং সংরক্ষণ ব্যর্থ হয়েছে।', 'Failed to submit grade.'));
    }
  };

  // Save Teacher Self Profile
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await api.updateTeacherProfile({
        name: profName.trim(),
        phone: profPhone.trim(),
        city: profCity.trim(),
        qualification: profQual.trim(),
        experience: profExp.trim(),
        teachingSchedule: profSchedule.trim(),
        assignedSubjectNames: profSubjects
          .split(',')
          .map(s => s.trim())
          .filter(Boolean),
        bio: profBio.trim(),
        bioBn: profBioBn.trim(),
        avatar: profAvatar.trim() || undefined
      });
      await refreshUser();
      triggerToast(t('শিক্ষক প্রোফাইল আপডেট হয়েছে!', 'Teacher profile updated!'));
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : 'Failed to update profile');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfUploadingAvatar(true);
    try {
      const res = await api.uploadFile(file, { visibility: 'public' });
      if (res?.asset?.url) {
        setProfAvatar(res.asset.url);
        triggerToast(t('প্রোফাইল ছবি আপলোড সম্পন্ন!', 'Profile photo uploaded!'));
      }
    } catch (err) {
      triggerToast(err instanceof Error ? err.message : 'Avatar upload failed');
    } finally {
      setProfUploadingAvatar(false);
    }
  };

  const pendingDoubtsCount = dashboardData?.pendingDoubtsCount ?? doubts.filter(d => d.status === 'pending').length;
  const pendingSubmissionsCount =
    dashboardData?.ungradedSubmissions?.length ?? submissions.filter(s => s.status === 'submitted').length;
  const computedAvgExam =
    examAttempts.length > 0
      ? Math.round(examAttempts.reduce((acc, a) => acc + a.percentage, 0) / examAttempts.length)
      : null;
  const computedAvgAttendance = useMemo(() => {
    const rates = (dashboardData?.studentActivity || [])
      .map(a => a.attendanceRate)
      .filter((v): v is number => typeof v === 'number');
    return rates.length > 0 ? Math.round(rates.reduce((a, b) => a + b, 0) / rates.length) : null;
  }, [dashboardData]);

  const initials = useMemo(() => {
    const raw = (user?.name || 'Faculty').trim();
    const parts = raw.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return raw.slice(0, 2).toUpperCase();
  }, [user?.name]);

  const filteredLiveClasses = useMemo(() => {
    return scopedLiveClasses.filter(lc => liveStatusFilter === 'all' || lc.status === liveStatusFilter);
  }, [scopedLiveClasses, liveStatusFilter]);

  const workflowBadgeClass = (wf?: string) => {
    switch (wf) {
      case 'active':
        return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300';
      case 'published':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300';
      case 'completed':
        return 'bg-neutral-200 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200';
      case 'archived':
        return 'bg-neutral-200 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400';
      default:
        return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Banner */}
      {successToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#111111] text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border border-emerald-500/40 animate-in slide-in-from-bottom-4">
          <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
            ✓
          </div>
          <div>
            <p className="text-xs font-bold text-white">{successToast}</p>
            <p className="text-[10px] text-emerald-400">Synced to Central Database · Live across Website & App</p>
          </div>
        </div>
      )}

      {/* Faculty Profile & Central Connected Node Banner */}
      <div className="bg-gradient-to-r from-neutral-900 via-neutral-800 to-black text-white p-6 sm:p-8 rounded-3xl shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#FF9933]/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            {user?.avatar ? (
              <img
                src={user.avatar}
                alt={user.name}
                className="w-16 h-16 rounded-2xl object-cover border-2 border-[#FF9933] shadow-lg shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#FF9933] to-amber-500 text-black flex items-center justify-center font-black text-2xl shadow-lg shadow-orange-500/30 shrink-0">
                {initials}
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="bg-[#FF9933]/20 border border-[#FF9933]/40 text-[#FF9933] text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full">
                  Faculty Teaching Portal
                </span>
                <span className="flex items-center gap-1 text-[11px] text-emerald-400 bg-emerald-950/60 border border-emerald-800/40 px-2 py-0.5 rounded-full">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                  Central DB Live
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black mt-1">{user?.name || 'Faculty'}</h2>
              <p className="text-xs text-neutral-400">
                {user?.qualification || 'Academic Faculty'} · Courses: {scopedCourses.length} · Batches:{' '}
                {scopedBatches.length}
                {(hasScopedCourses || hasScopedBatches || hasScopedSubjects) && (
                  <span className="ml-2 text-[#FF9933] font-semibold">· Scoped Access Active</span>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-stretch sm:self-auto justify-end">
            <button
              onClick={() => {
                loadTeacherData();
                onRefreshData?.();
                triggerToast(t('সেন্ট্রাল ডেটা রিফ্রেশ করা হয়েছে!', 'Central ecosystem synced!'));
              }}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold border border-neutral-700 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t('সিঙ্ক', 'Sync')}</span>
            </button>
            <button
              onClick={() => setActiveTab('profile')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold border border-neutral-700 transition-colors"
            >
              <Edit2 className="w-3.5 h-3.5 text-[#FF9933]" />
              <span>{t('প্রোফাইল', 'My Profile')}</span>
            </button>
            {canScheduleLive && (
              <button
                onClick={() => setShowLiveModal(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FF9933] hover:bg-[#ffaa55] text-black text-xs font-bold shadow-lg shadow-orange-500/20 transition-all"
              >
                <Radio className="w-4 h-4" />
                <span>{t('লাইভ ক্লাস', 'Schedule Live')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Real-time KPI Ribbon */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-neutral-800 text-neutral-300">
          <div className="bg-neutral-800/50 p-3 rounded-2xl border border-neutral-700/50">
            <p className="text-[11px] text-neutral-400">My Courses & Batches</p>
            <p className="text-xl font-black text-white mt-0.5 tabular-nums">
              {dashboardData?.courses?.length ?? scopedCourses.length} ·{' '}
              {dashboardData?.batches?.length ?? scopedBatches.length}
            </p>
          </div>
          <div className="bg-neutral-800/50 p-3 rounded-2xl border border-neutral-700/50">
            <p className="text-[11px] text-neutral-400">Today / Upcoming Live</p>
            <p className="text-xl font-black text-white mt-0.5 tabular-nums">
              {dashboardData?.todaysClasses?.length ?? 0} /{' '}
              {dashboardData?.upcomingLiveClasses?.length ?? scopedLiveClasses.length}
            </p>
          </div>
          <div className="bg-neutral-800/50 p-3 rounded-2xl border border-neutral-700/50">
            <p className="text-[11px] text-neutral-400">Ungraded Work & Doubts</p>
            <div className="flex items-center gap-2 mt-0.5">
              <p className="text-xl font-black text-white tabular-nums">
                {pendingSubmissionsCount + pendingDoubtsCount}
              </p>
              {pendingDoubtsCount > 0 && (
                <span className="text-[10px] bg-red-500/20 text-red-300 px-1.5 py-0.5 rounded-full font-bold">
                  {pendingDoubtsCount} Doubts
                </span>
              )}
            </div>
          </div>
          <div className="bg-neutral-800/50 p-3 rounded-2xl border border-neutral-700/50">
            <p className="text-[11px] text-neutral-400">Avg Batch Exam Score</p>
            <p className="text-xl font-black text-emerald-400 mt-0.5 tabular-nums">
              {computedAvgExam !== null ? `${computedAvgExam}%` : '—'}
            </p>
          </div>
        </div>
      </div>

      {/* Official Student Community & Doubt Channels Strip */}
      {(() => {
        const teacherSocialChannels = (
          settings?.socialChannels && settings.socialChannels.length > 0
            ? settings.socialChannels
            : OFFICIAL_SOCIAL_CHANNELS
        )
          .filter(ch => ch.enabled !== false && ch.placements?.teacherPanel !== false)
          .sort((a, b) => (a.order || 99) - (b.order || 99));

        if (teacherSocialChannels.length === 0) return null;

        return (
          <div className="bg-white dark:bg-[#161616] p-4 rounded-2xl border border-neutral-200 dark:border-white/10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-900/40 flex items-center justify-center text-[#FF9933] shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-neutral-900 dark:text-white">
                  {t('অফিসিয়াল কমিউনিটি ও ডাউট চ্যানেল', 'Official Student Communities & Channels')}
                </h4>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  {t(
                    'ডাউট ক্লিয়ারিং গ্রুপ, নোটিশ চ্যানেল ও লেকচার প্ল্যাটফর্ম',
                    'Student doubt groups, announcement broadcasts & video lectures'
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {teacherSocialChannels.map(ch => (
                <a
                  key={ch.id}
                  href={ch.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`${ch.name} - ${ch.buttonText}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-neutral-50 dark:bg-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-800 border border-neutral-200 dark:border-white/10 transition-all text-neutral-800 dark:text-neutral-200 shadow-2xs"
                >
                  <SocialPlatformIcon platformId={ch.id} size={16} />
                  <span>{ch.platform}</span>
                  <ExternalLink className="w-3 h-3 text-neutral-400" />
                </a>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Tabs Bar */}
      <div className="flex items-center gap-1 overflow-x-auto pb-2 scrollbar-none bg-white dark:bg-[#161616] p-1.5 rounded-2xl border border-neutral-200 dark:border-white/10">
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 whitespace-nowrap ${
            activeTab === 'dashboard'
              ? 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black shadow-sm'
              : 'text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/5'
          }`}
        >
          <LayoutDashboard className="w-3.5 h-3.5 text-[#FF9933]" />
          <span>{t('ড্যাশবোর্ড', 'Dashboard')}</span>
        </button>

        {canViewRosters && (
          <button
            onClick={() => setActiveTab('batches')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 whitespace-nowrap ${
              activeTab === 'batches'
                ? 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black shadow-sm'
                : 'text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/5'
            }`}
          >
            <Users className="w-3.5 h-3.5 text-[#FF9933]" />
            <span>{t('আমার ব্যাচসমূহ', 'My Batches')} ({scopedBatches.length})</span>
          </button>
        )}

        {canViewRosters && (
          <button
            onClick={() => setActiveTab('attendance')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 whitespace-nowrap ${
              activeTab === 'attendance'
                ? 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black shadow-sm'
                : 'text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/5'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5 text-[#FF9933]" />
            <span>{t('উপস্থিতি', 'Attendance')}</span>
          </button>
        )}

        <button
          onClick={() => setActiveTab('live_classes')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 whitespace-nowrap ${
            activeTab === 'live_classes'
              ? 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black shadow-sm'
              : 'text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/5'
          }`}
        >
          <Radio className="w-3.5 h-3.5 text-[#FF9933]" />
          <span>{t('লাইভ ক্লাস', 'Live Classes')} ({scopedLiveClasses.length})</span>
        </button>

        {canManageContent && (
          <button
            onClick={() => setActiveTab('curriculum')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 whitespace-nowrap ${
              activeTab === 'curriculum'
                ? 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black shadow-sm'
                : 'text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/5'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-[#FF9933]" />
            <span>{t('পাঠ্যক্রম', 'Curriculum')} ({scopedCourses.length})</span>
          </button>
        )}

        {canGrade && (
          <button
            onClick={() => setActiveTab('assignments')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 whitespace-nowrap ${
              activeTab === 'assignments'
                ? 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black shadow-sm'
                : 'text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/5'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-[#FF9933]" />
            <span>{t('অ্যাসাইনমেন্ট', 'Assignments')}</span>
            {pendingSubmissionsCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-amber-500 text-black text-[10px] flex items-center justify-center font-bold">
                {pendingSubmissionsCount}
              </span>
            )}
          </button>
        )}

        {canViewAnalytics && (
          <button
            onClick={() => setActiveTab('analytics')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 whitespace-nowrap ${
              activeTab === 'analytics'
                ? 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black shadow-sm'
                : 'text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/5'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5 text-[#FF9933]" />
            <span>{t('পারফরম্যান্স', 'Performance')}</span>
          </button>
        )}

        {canReplyDoubts && (
          <button
            onClick={() => setActiveTab('doubts')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 whitespace-nowrap ${
              activeTab === 'doubts'
                ? 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black shadow-sm'
                : 'text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/5'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#FF9933]" />
            <span>{t('ডাউট ও ঘোষণা', 'Doubts & Notices')}</span>
            {pendingDoubtsCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-red-500 text-white text-[10px] flex items-center justify-center font-bold">
                {pendingDoubtsCount}
              </span>
            )}
          </button>
        )}

        <button
          onClick={() => setActiveTab('recordings')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 whitespace-nowrap ${
            activeTab === 'recordings'
              ? 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black shadow-sm'
              : 'text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/5'
          }`}
        >
          <Video className="w-3.5 h-3.5 text-[#FF9933]" />
          <span>{t('রেকর্ডিং', 'Recordings')} ({scopedRecordedClasses.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('materials')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 whitespace-nowrap ${
            activeTab === 'materials'
              ? 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black shadow-sm'
              : 'text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/5'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5 text-[#FF9933]" />
          <span>{t('মেটেরিয়ালস', 'Materials')} ({scopedStudyMaterials.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('profile')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 whitespace-nowrap ${
            activeTab === 'profile'
              ? 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black shadow-sm'
              : 'text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/5'
          }`}
        >
          <UserCheck className="w-3.5 h-3.5 text-[#FF9933]" />
          <span>{t('প্রোফাইল', 'Profile')}</span>
        </button>
      </div>

      {/* 0. TEACHER DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {/* Dynamic Stats Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {[
              { label: t('আমার কোর্স', 'My Courses'), value: dashboardData?.courses?.length ?? scopedCourses.length },
              { label: t('আমার ব্যাচ', 'My Batches'), value: dashboardData?.batches?.length ?? scopedBatches.length },
              {
                label: t('মোট শিক্ষার্থী', 'My Students'),
                value: dashboardData?.totalStudentsInScope ?? scopedBatches.reduce((sum, b) => sum + (b.enrolledCount || 0), 0)
              },
              { label: t('আজকের ক্লাস', "Today's Classes"), value: dashboardData?.todaysClasses?.length ?? 0 },
              {
                label: t('অমূল্যায়িত খাতা', 'Pending Grading'),
                value: dashboardData?.ungradedSubmissions?.length ?? pendingSubmissionsCount
              },
              {
                label: t('গড় উপস্থিতি', 'Avg Attendance'),
                value: computedAvgAttendance !== null ? `${computedAvgAttendance}%` : '—'
              }
            ].map((kpi, idx) => (
              <div
                key={idx}
                className="bg-white dark:bg-[#161616] p-4 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs"
              >
                <p className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">{kpi.label}</p>
                <p className="text-xl font-black text-neutral-900 dark:text-white mt-1 tabular-nums">{kpi.value}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Today's & Upcoming Live Classes */}
            <div className="bg-white dark:bg-[#161616] p-5 rounded-3xl border border-neutral-200 dark:border-white/10 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-black text-base text-neutral-900 dark:text-white flex items-center gap-2">
                  <Radio className="w-4 h-4 text-[#FF9933]" />
                  <span>{t('আজকের ও আসন্ন লাইভ ক্লাস', "Today's & Upcoming Live Classes")}</span>
                </h3>
                <button
                  onClick={() => setActiveTab('live_classes')}
                  className="text-xs font-bold text-[#FF9933] hover:underline"
                >
                  {t('সকল দেখুন', 'View All')} →
                </button>
              </div>

              {(dashboardData?.upcomingLiveClasses || scopedLiveClasses.filter(l => l.status !== 'completed'))
                .length === 0 ? (
                <p className="text-xs text-neutral-500 dark:text-neutral-400 py-4 text-center">
                  {t('কোনো আসন্ন লাইভ ক্লাস নেই।', 'No upcoming live sessions scheduled.')}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {(dashboardData?.upcomingLiveClasses || scopedLiveClasses.filter(l => l.status !== 'completed'))
                    .slice(0, 4)
                    .map(lc => (
                      <div
                        key={lc.id}
                        className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold text-[#FF9933]">
                            {lc.subject} · {lc.chapter}
                          </p>
                          <h4 className="font-bold text-xs text-neutral-900 dark:text-white truncate">
                            {lc.titleBn || lc.title}
                          </h4>
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                            {new Date(lc.scheduledAt).toLocaleString()} · {lc.durationMinutes}m
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <a
                            href={lc.meetUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 rounded-xl bg-[#FF9933] text-black text-[11px] font-bold"
                          >
                            Host
                          </a>
                          <button
                            onClick={() => {
                              if (lc.batchId) setAttBatchId(lc.batchId);
                              setAttLiveClassId(lc.id);
                              setActiveTab('attendance');
                            }}
                            className="px-3 py-1.5 rounded-xl border border-neutral-300 dark:border-white/15 text-neutral-700 dark:text-neutral-200 text-[11px] font-bold"
                          >
                            Attendance
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* Recent Student Activity */}
            <div className="bg-white dark:bg-[#161616] p-5 rounded-3xl border border-neutral-200 dark:border-white/10 space-y-4">
              <h3 className="font-black text-base text-neutral-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#FF9933]" />
                <span>{t('সাম্প্রতিক শিক্ষার্থী কার্যকলাপ', 'Recent Student Activity')}</span>
              </h3>

              {(!dashboardData?.studentActivity || dashboardData.studentActivity.length === 0) ? (
                <p className="text-xs text-neutral-500 dark:text-neutral-400 py-4 text-center">
                  {t('এখনো কোনো সাম্প্রতিক কার্যকলাপ নেই।', 'No recent student activity recorded yet.')}
                </p>
              ) : (
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {dashboardData.studentActivity.slice(0, 6).map(act => (
                    <div
                      key={act.studentId}
                      className="p-3 rounded-2xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-white/10 text-xs flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-neutral-900 dark:text-white truncate">
                          {act.studentName} · <span className="text-[#FF9933]">{act.batchName || 'Enrolled'}</span>
                        </p>
                        <p className="text-neutral-700 dark:text-neutral-300 truncate tabular-nums">
                          {act.lessonsCompleted} Lessons Completed · Avg Exam: {act.avgExamScore !== null ? `${act.avgExamScore}%` : '—'}
                        </p>
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                          Attendance: {typeof act.attendanceRate === 'number' ? `${act.attendanceRate}%` : '—'}
                        </p>
                      </div>
                      <span className="text-[10px] text-neutral-400 whitespace-nowrap shrink-0 tabular-nums">
                        {act.lastActive || 'Active'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* My Batches & Upcoming Exams + Recent Announcements */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white dark:bg-[#161616] p-5 rounded-3xl border border-neutral-200 dark:border-white/10 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-black text-base text-neutral-900 dark:text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#FF9933]" />
                  <span>{t('আমার নির্ধারিত ব্যাচসমূহ', 'My Active Batches')}</span>
                </h3>
                <button
                  onClick={() => setActiveTab('batches')}
                  className="text-xs font-bold text-[#FF9933] hover:underline"
                >
                  {t('ব্যাচ ওয়ার্কস্পেস', 'Open Batch Manager')} →
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(dashboardData?.batches || scopedBatches).filter(b => !b.archived).slice(0, 4).map(b => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      setSelectedBatchId(b.id);
                      setBatchSubTab('overview');
                      setActiveTab('batches');
                      loadBatchOverview(b.id);
                    }}
                    className="text-left p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-white/10 hover:border-[#FF9933] transition-all space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${workflowBadgeClass(b.workflowStatus || 'active')}`}>
                        {b.workflowStatus || b.status}
                      </span>
                      <span className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400 tabular-nums">
                        {(b.studentIds?.length ?? b.enrolledCount ?? 0)}/{b.capacity}
                      </span>
                    </div>
                    <h4 className="font-bold text-sm text-neutral-900 dark:text-white truncate">{b.nameBn || b.name}</h4>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">{b.scheduleBn || b.schedule}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-[#161616] p-5 rounded-3xl border border-neutral-200 dark:border-white/10 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-black text-base text-neutral-900 dark:text-white flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-[#FF9933]" />
                  <span>{t('সাম্প্রতিক ঘোষণা ও পরীক্ষা', 'Notices & Upcoming Exams')}</span>
                </h3>
              </div>
              <div className="space-y-2.5 text-xs">
                {(dashboardData?.upcomingExams || exams.filter(ex => ex.status !== 'completed')).slice(0, 2).map(ex => (
                  <div
                    key={ex.id}
                    className="p-3 rounded-2xl bg-orange-50/70 dark:bg-orange-950/20 border border-orange-200/70 dark:border-orange-900/40"
                  >
                    <p className="text-[10px] font-bold uppercase text-[#FF9933]">Upcoming Exam · {ex.subject}</p>
                    <p className="font-bold text-neutral-900 dark:text-white">{ex.titleBn || ex.title}</p>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                      {ex.durationMinutes} mins · {ex.totalMarks} marks
                    </p>
                  </div>
                ))}
                {(dashboardData?.recentAnnouncements || scopedAnnouncements).slice(0, 3).map(ann => (
                  <div
                    key={ann.id}
                    className="p-3 rounded-2xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-white/10"
                  >
                    <p className="font-bold text-neutral-900 dark:text-white truncate">{ann.titleBn || ann.title}</p>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 line-clamp-2">
                      {ann.messageBn || ann.message}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 1. MY BATCHES & BATCH DETAIL WORKSPACE */}
      {activeTab === 'batches' && canViewRosters && (
        <div className="space-y-4">
          {!selectedBatchId ? (
            <>
              <div className="bg-white dark:bg-[#161616] p-5 rounded-3xl border border-neutral-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-black text-lg text-neutral-900 dark:text-white">
                    {t('আমার দায়িত্বপ্রাপ্ত ব্যাচসমূহ', 'My Assigned Batches & Rosters')}
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    {t(
                      'যেকোনো ব্যাচ খুলে শিক্ষার্থী তালিকা, উপস্থিতি, ক্লাস, নোট ও পরীক্ষা পরিচালনা করুন।',
                      'Select any assigned batch to open its students, attendance, live classes, assignments & announcements.'
                    )}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {scopedBatches.filter(b => !b.archived).map(b => {
                  const linkedCount = (b.courseIds?.length || (b.courseId ? 1 : 0));
                  const rosterCount = b.studentIds?.length ?? b.enrolledCount ?? 0;
                  return (
                    <div
                      key={b.id}
                      className="bg-white dark:bg-[#161616] p-6 rounded-3xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-4 hover:border-[#FF9933] transition-all"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${workflowBadgeClass(b.workflowStatus || 'active')}`}>
                          {b.workflowStatus || b.status}
                        </span>
                        <span className="text-xs font-bold text-neutral-900 dark:text-white tabular-nums">
                          {rosterCount} / {b.capacity} Students
                        </span>
                      </div>

                      <div>
                        <h4 className="font-black text-base text-neutral-900 dark:text-white">{b.nameBn || b.name}</h4>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                          {b.scheduleBn || b.schedule}
                          {b.classTiming ? ` · ${b.classTiming}` : ''}
                        </p>
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1">
                          Faculty: {b.teacherName} · {linkedCount} Linked Courses
                        </p>
                      </div>

                      <div className="pt-3 border-t border-neutral-100 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                        <button
                          onClick={() => {
                            setSelectedBatchId(b.id);
                            setBatchSubTab('overview');
                            loadBatchOverview(b.id);
                          }}
                          className="px-4 py-2 rounded-xl bg-[#FF9933] hover:bg-[#ffaa55] text-black text-xs font-extrabold transition-colors"
                        >
                          {t('ব্যাচ ওয়ার্কস্পেস খুলুন', 'Open Batch Detail')}
                        </button>
                        <button
                          onClick={() => {
                            setAttBatchId(b.id);
                            setActiveTab('attendance');
                          }}
                          className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/15 text-neutral-700 dark:text-neutral-200 text-xs font-bold hover:bg-neutral-50 dark:hover:bg-white/5"
                        >
                          {t('উপস্থিতি নিন', 'Take Attendance')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="space-y-4">
              {/* Batch Detail Header */}
              <div className="bg-white dark:bg-[#161616] p-5 rounded-3xl border border-neutral-200 dark:border-white/10 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => {
                        setSelectedBatchId(null);
                        setBatchOverview(null);
                      }}
                      className="p-2 rounded-xl border border-neutral-200 dark:border-white/10 hover:bg-neutral-100 dark:hover:bg-white/5 text-neutral-700 dark:text-neutral-200"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <div>
                      <h3 className="font-black text-lg text-neutral-900 dark:text-white">
                        {batchOverview?.batch?.nameBn || batchOverview?.batch?.name || 'Batch Detail'}
                      </h3>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        {batchOverview?.batch?.scheduleBn || batchOverview?.batch?.schedule}
                        {batchOverview?.batch?.classTiming ? ` · ${batchOverview.batch.classTiming}` : ''}
                      </p>
                    </div>
                  </div>
                  {batchOverview?.batch && (
                    <span className={`text-[11px] font-bold uppercase px-3 py-1 rounded-full self-start sm:self-auto ${workflowBadgeClass(batchOverview.batch.workflowStatus)}`}>
                      {batchOverview.batch.workflowStatus || batchOverview.batch.status}
                    </span>
                  )}
                </div>

                {/* Sub-tabs inside Batch Detail */}
                <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-none">
                  {(
                    [
                      ['overview', 'Overview & Courses'],
                      ['students', `Students (${batchOverview?.students?.length || 0})`],
                      ['attendance', 'Attendance'],
                      ['live', `Live Classes (${batchOverview?.liveClasses?.length || 0})`],
                      ['materials', `Materials (${batchOverview?.studyMaterials?.length || 0})`],
                      ['assignments', `Assignments (${batchOverview?.assignments?.length || 0})`],
                      ['exams', `Exams (${batchOverview?.exams?.length || 0})`],
                      ['announcements', `Announcements (${batchOverview?.announcements?.length || 0})`]
                    ] as [BatchDetailSubTab, string][]
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      onClick={() => setBatchSubTab(key)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                        batchSubTab === key
                          ? 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black'
                          : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/5'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {batchOverviewLoading || !batchOverview ? (
                <div className="bg-white dark:bg-[#161616] p-8 rounded-3xl border border-neutral-200 dark:border-white/10 text-center text-xs text-neutral-500">
                  {t('ব্যাচের বিস্তারিত তথ্য লোড হচ্ছে...', 'Loading batch overview...')}
                </div>
              ) : (
                <>
                  {batchSubTab === 'overview' && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div className="bg-white dark:bg-[#161616] p-5 rounded-3xl border border-neutral-200 dark:border-white/10 space-y-3 text-xs">
                        <h4 className="font-black text-sm text-neutral-900 dark:text-white">Batch Metadata</h4>
                        <p className="text-neutral-600 dark:text-neutral-300">
                          {batchOverview.batch.description || 'Active structured academic batch.'}
                        </p>
                        <div className="grid grid-cols-2 gap-3 pt-2">
                          <div className="p-3 rounded-2xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-white/10">
                            <span className="text-neutral-400">Tenure</span>
                            <p className="font-bold text-neutral-900 dark:text-white mt-0.5">
                              {batchOverview.batch.startDate} → {batchOverview.batch.endDate}
                            </p>
                          </div>
                          <div className="p-3 rounded-2xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-white/10">
                            <span className="text-neutral-400">Enrollment</span>
                            <p className="font-bold text-neutral-900 dark:text-white mt-0.5 tabular-nums">
                              {batchOverview.students.length} / {batchOverview.batch.capacity}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="bg-white dark:bg-[#161616] p-5 rounded-3xl border border-neutral-200 dark:border-white/10 space-y-3">
                        <h4 className="font-black text-sm text-neutral-900 dark:text-white">
                          Linked Courses ({batchOverview.courses.length})
                        </h4>
                        {batchOverview.courses.length === 0 ? (
                          <p className="text-xs text-neutral-500">No courses linked to this batch yet.</p>
                        ) : (
                          <div className="space-y-2">
                            {batchOverview.courses.map(c => (
                              <div
                                key={c.id}
                                className="p-3 rounded-2xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-white/10 flex items-center justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <p className="font-bold text-neutral-900 dark:text-white truncate">
                                    {c.titleBn || c.title}
                                  </p>
                                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                                    {c.subject} · {(c.syllabus || []).length} Chapters
                                  </p>
                                </div>
                                {canManageContent && (
                                  <button
                                    onClick={() => {
                                      setSelectedCurrCourseId(c.id);
                                      setActiveTab('curriculum');
                                    }}
                                    className="px-3 py-1.5 rounded-xl bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black font-bold text-[11px] shrink-0"
                                  >
                                    Manage Syllabus
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {batchSubTab === 'students' && (
                    <div className="bg-white dark:bg-[#161616] rounded-3xl border border-neutral-200 dark:border-white/10 overflow-hidden">
                      <div className="p-4 border-b border-neutral-100 dark:border-white/10 flex items-center justify-between">
                        <h4 className="font-black text-sm text-neutral-900 dark:text-white">
                          Enrolled Students ({batchOverview.students.length})
                        </h4>
                        <button
                          onClick={() => setBatchSubTab('attendance')}
                          className="px-3 py-1.5 rounded-xl bg-[#FF9933] text-black text-xs font-bold"
                        >
                          Mark Attendance
                        </button>
                      </div>
                      {batchOverview.students.length === 0 ? (
                        <p className="p-6 text-center text-xs text-neutral-500">
                          No students enrolled in this batch yet.
                        </p>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-neutral-50 dark:bg-neutral-900 text-neutral-500 dark:text-neutral-400 uppercase font-bold text-[10px]">
                              <tr>
                                <th className="px-4 py-3">Student</th>
                                <th className="px-4 py-3">Phone</th>
                                <th className="px-4 py-3">City / School</th>
                                <th className="px-4 py-3">Attendance</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-100 dark:divide-white/10">
                              {batchOverview.students.map(st => (
                                <tr key={st.id}>
                                  <td className="px-4 py-3 font-bold text-neutral-900 dark:text-white">
                                    {st.name}
                                    <span className="block text-[10px] text-neutral-400 font-normal">{st.email}</span>
                                  </td>
                                  <td className="px-4 py-3 text-neutral-600 dark:text-neutral-300 font-mono">
                                    {st.phone || '—'}
                                  </td>
                                  <td className="px-4 py-3 text-neutral-600 dark:text-neutral-300">
                                    {st.school || st.city || '—'}
                                  </td>
                                  <td className="px-4 py-3 font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                    {typeof st.attendanceRate === 'number' ? `${st.attendanceRate}%` : '—'}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}

                  {batchSubTab === 'attendance' && (
                    <div className="bg-white dark:bg-[#161616] p-5 rounded-3xl border border-neutral-200 dark:border-white/10 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <h4 className="font-black text-sm text-neutral-900 dark:text-white">
                          Quick Batch Attendance ({attDate})
                        </h4>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="date"
                            value={attDate}
                            onChange={e => setAttDate(e.target.value)}
                            className="px-3 py-1.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const next: Record<string, AttendanceStatus> = {};
                              attStudents.forEach(s => {
                                next[s.id] = 'present';
                              });
                              setAttStatusMap(next);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 text-xs font-bold"
                          >
                            Mark All Present
                          </button>
                          <button
                            type="button"
                            disabled={isSubmitting || attStudents.length === 0}
                            onClick={() => handleSaveAttendance(batchOverview.batch.id)}
                            className="px-4 py-1.5 rounded-xl bg-[#FF9933] text-black text-xs font-extrabold disabled:opacity-50"
                          >
                            Save Attendance
                          </button>
                        </div>
                      </div>

                      {attStudents.length === 0 ? (
                        <p className="text-xs text-neutral-500">No students assigned to mark attendance.</p>
                      ) : (
                        <div className="divide-y divide-neutral-100 dark:divide-white/10">
                          {attStudents.map(st => {
                            const status = attStatusMap[st.id] || 'present';
                            return (
                              <div key={st.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                                <span className="font-bold text-neutral-900 dark:text-white">{st.name}</span>
                                <div className="flex items-center gap-1.5">
                                  {(['present', 'late', 'absent', 'excused'] as AttendanceStatus[]).map(opt => (
                                    <button
                                      key={opt}
                                      type="button"
                                      onClick={() => setAttStatusMap(prev => ({ ...prev, [st.id]: opt }))}
                                      className={`px-2.5 py-1 rounded-lg font-bold capitalize ${
                                        status === opt
                                          ? opt === 'present'
                                            ? 'bg-emerald-600 text-white'
                                            : opt === 'absent'
                                            ? 'bg-red-600 text-white'
                                            : opt === 'late'
                                            ? 'bg-amber-500 text-black'
                                            : 'bg-blue-600 text-white'
                                          : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
                                      }`}
                                    >
                                      {opt}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {batchSubTab === 'live' && (
                    <div className="space-y-3">
                      {batchOverview.liveClasses.length === 0 ? (
                        <div className="bg-white dark:bg-[#161616] p-6 rounded-3xl border border-neutral-200 dark:border-white/10 text-center text-xs text-neutral-500">
                          No live classes linked to this batch yet.
                        </div>
                      ) : (
                        batchOverview.liveClasses.map(lc => (
                          <div
                            key={lc.id}
                            className="bg-white dark:bg-[#161616] p-4 rounded-2xl border border-neutral-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                          >
                            <div>
                              <span className="text-[10px] font-bold uppercase text-[#FF9933]">{lc.status} · {lc.chapter}</span>
                              <h5 className="font-bold text-sm text-neutral-900 dark:text-white">{lc.titleBn || lc.title}</h5>
                              <p className="text-neutral-500 dark:text-neutral-400">
                                {new Date(lc.scheduledAt).toLocaleString()} · {lc.durationMinutes} mins
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <a
                                href={lc.meetUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="px-3 py-1.5 rounded-xl bg-[#FF9933] text-black font-bold"
                              >
                                Join
                              </a>
                              {canScheduleLive && (
                                <button
                                  onClick={() => openAttachRecordingModal(lc)}
                                  className="px-3 py-1.5 rounded-xl bg-neutral-900 dark:bg-neutral-800 text-white font-bold"
                                >
                                  {lc.recordingAvailable ? 'Update Recording' : 'Attach Recording'}
                                </button>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {batchSubTab === 'materials' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {batchOverview.studyMaterials.length === 0 ? (
                        <div className="md:col-span-2 bg-white dark:bg-[#161616] p-6 rounded-3xl border border-neutral-200 dark:border-white/10 text-center text-xs text-neutral-500">
                          No study materials linked to this batch courses yet.
                        </div>
                      ) : (
                        batchOverview.studyMaterials.map(mat => (
                          <div
                            key={mat.id}
                            className="bg-white dark:bg-[#161616] p-4 rounded-2xl border border-neutral-200 dark:border-white/10 flex items-center justify-between text-xs"
                          >
                            <div>
                              <span className="text-[10px] font-bold uppercase text-[#FF9933]">{mat.category}</span>
                              <p className="font-bold text-neutral-900 dark:text-white">{mat.titleBn || mat.title}</p>
                              <p className="text-neutral-500 dark:text-neutral-400">{mat.chapter} · {mat.fileSize}</p>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {batchSubTab === 'assignments' && (
                    <div className="space-y-3">
                      {batchOverview.assignments.length === 0 ? (
                        <div className="bg-white dark:bg-[#161616] p-6 rounded-3xl border border-neutral-200 dark:border-white/10 text-center text-xs text-neutral-500">
                          No assignments created for this batch yet.
                        </div>
                      ) : (
                        batchOverview.assignments.map(a => {
                          const subCount = batchOverview.submissions.filter(s => s.assignmentId === a.id).length;
                          return (
                            <div
                              key={a.id}
                              className="bg-white dark:bg-[#161616] p-4 rounded-2xl border border-neutral-200 dark:border-white/10 flex items-center justify-between text-xs"
                            >
                              <div>
                                <span className="text-[10px] font-bold uppercase text-[#FF9933]">
                                  {a.status} · Due {a.deadline}
                                </span>
                                <h5 className="font-bold text-sm text-neutral-900 dark:text-white">{a.titleBn || a.title}</h5>
                                <p className="text-neutral-500 dark:text-neutral-400">
                                  {a.totalMarks} Marks · {subCount} Submissions
                                </p>
                              </div>
                              <button
                                onClick={() => setActiveTab('assignments')}
                                className="px-3 py-1.5 rounded-xl bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black font-bold"
                              >
                                Manage & Grade
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}

                  {batchSubTab === 'exams' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {batchOverview.exams.length === 0 ? (
                        <div className="md:col-span-2 bg-white dark:bg-[#161616] p-6 rounded-3xl border border-neutral-200 dark:border-white/10 text-center text-xs text-neutral-500">
                          No exams linked to this batch yet.
                        </div>
                      ) : (
                        batchOverview.exams.map(ex => (
                          <div
                            key={ex.id}
                            className="bg-white dark:bg-[#161616] p-4 rounded-2xl border border-neutral-200 dark:border-white/10 space-y-1 text-xs"
                          >
                            <span className="text-[10px] font-bold uppercase text-[#FF9933]">
                              {ex.status} · {ex.subject}
                            </span>
                            <h5 className="font-bold text-sm text-neutral-900 dark:text-white">{ex.titleBn || ex.title}</h5>
                            <p className="text-neutral-500 dark:text-neutral-400 tabular-nums">
                              {ex.durationMinutes} mins · {ex.totalMarks} marks · {ex.questions.length} Qs
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {batchSubTab === 'announcements' && (
                    <div className="space-y-4">
                      <form
                        onSubmit={async e => {
                          e.preventDefault();
                          if (!batchAnnTitle.trim() || !batchAnnMsg.trim()) return;
                          setIsSubmitting(true);
                          try {
                            await api.sendNotification({
                              title: batchAnnTitle.trim(),
                              titleBn: batchAnnTitle.trim(),
                              message: batchAnnMsg.trim(),
                              messageBn: batchAnnMsg.trim(),
                              type: 'announcement',
                              target: 'batch',
                              targetId: batchOverview.batch.id
                            });
                            setBatchAnnTitle('');
                            setBatchAnnMsg('');
                            triggerToast(t('ব্যাচে ঘোষণা পাঠানো হয়েছে!', 'Batch announcement sent!'));
                            loadBatchOverview(batchOverview.batch.id);
                          } catch (err) {
                            triggerToast(err instanceof Error ? err.message : 'Failed to post announcement');
                          } finally {
                            setIsSubmitting(false);
                          }
                        }}
                        className="bg-white dark:bg-[#161616] p-5 rounded-3xl border border-neutral-200 dark:border-white/10 space-y-3 text-xs"
                      >
                        <h4 className="font-black text-sm text-neutral-900 dark:text-white">
                          Post Announcement to {batchOverview.batch.name}
                        </h4>
                        <input
                          type="text"
                          required
                          placeholder="Announcement Title"
                          value={batchAnnTitle}
                          onChange={e => setBatchAnnTitle(e.target.value)}
                          className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                        />
                        <textarea
                          rows={2}
                          required
                          placeholder="Message for students in this batch..."
                          value={batchAnnMsg}
                          onChange={e => setBatchAnnMsg(e.target.value)}
                          className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                        />
                        <button
                          type="submit"
                          disabled={isSubmitting}
                          className="px-4 py-2 rounded-xl bg-[#FF9933] text-black font-bold"
                        >
                          Publish to Batch
                        </button>
                      </form>

                      <div className="space-y-2">
                        {batchOverview.announcements.map(a => (
                          <div
                            key={a.id}
                            className="bg-white dark:bg-[#161616] p-4 rounded-2xl border border-neutral-200 dark:border-white/10 text-xs"
                          >
                            <p className="font-bold text-neutral-900 dark:text-white">{a.titleBn || a.title}</p>
                            <p className="text-neutral-600 dark:text-neutral-300 mt-1">{a.messageBn || a.message}</p>
                            <p className="text-[10px] text-neutral-400 mt-1 tabular-nums">
                              {new Date(a.createdAt).toLocaleString()}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* 2. ATTENDANCE STUDIO */}
      {activeTab === 'attendance' && canViewRosters && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-[#161616] p-5 rounded-3xl border border-neutral-200 dark:border-white/10 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-black text-lg text-neutral-900 dark:text-white">
                  {t('ব্যাচ উপস্থিতি রেজিস্টার (Attendance)', 'Batch Attendance Register')}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  {t(
                    'তারিখ, ব্যাচ ও টপিক অনুযায়ী উপস্থিতি সংরক্ষণ করলে শিক্ষার্থীর প্রোফাইলে স্বয়ংক্রিয়ভাবে আপডেট হয়।',
                    'Mark present, late, absent or excused per session. Student attendance percentages recalculate automatically.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next: Record<string, AttendanceStatus> = {};
                  attStudents.forEach(s => {
                    next[s.id] = 'present';
                  });
                  setAttStatusMap(next);
                }}
                className="px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 text-xs font-bold"
              >
                {t('সবাইকে উপস্থিত চিহ্নিত করুন', 'Mark All Present')}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="font-bold text-neutral-700 dark:text-neutral-300 block mb-1">Select Batch</label>
                <select
                  value={attBatchId}
                  onChange={e => setAttBatchId(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                >
                  {scopedBatches.filter(b => !b.archived).map(b => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-neutral-700 dark:text-neutral-300 block mb-1">Session Date</label>
                <input
                  type="date"
                  value={attDate}
                  onChange={e => setAttDate(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                />
              </div>
              <div>
                <label className="font-bold text-neutral-700 dark:text-neutral-300 block mb-1">Topic / Session Title</label>
                <input
                  type="text"
                  placeholder="e.g. Kirchhoff's Laws Numericals"
                  value={attTopic}
                  onChange={e => setAttTopic(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                />
              </div>
              <div>
                <label className="font-bold text-neutral-700 dark:text-neutral-300 block mb-1">Linked Live Class (Optional)</label>
                <select
                  value={attLiveClassId}
                  onChange={e => setAttLiveClassId(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                >
                  <option value="">General Session</option>
                  {scopedLiveClasses
                    .filter(lc => !attBatchId || lc.batchId === attBatchId)
                    .map(lc => (
                      <option key={lc.id} value={lc.id}>
                        {lc.title}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            {attLoading ? (
              <p className="text-xs text-neutral-400 py-6 text-center">Loading batch roster...</p>
            ) : attStudents.length === 0 ? (
              <p className="text-xs text-neutral-500 py-6 text-center">
                {t('এই ব্যাচে এখনো কোনো শিক্ষার্থী নথিভুক্ত নেই।', 'No students currently enrolled in this batch.')}
              </p>
            ) : (
              <div className="space-y-3">
                <div className="divide-y divide-neutral-100 dark:divide-white/10 border border-neutral-200 dark:border-white/10 rounded-2xl overflow-hidden">
                  {attStudents.map(st => {
                    const currentStatus = attStatusMap[st.id] || 'present';
                    return (
                      <div
                        key={st.id}
                        className="p-3.5 bg-white dark:bg-[#161616] flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <p className="font-bold text-neutral-900 dark:text-white">{st.name}</p>
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                            {st.phone || st.email} · Current Rate:{' '}
                            <span className="font-bold tabular-nums">
                              {typeof st.attendanceRate === 'number' ? `${st.attendanceRate}%` : '—'}
                            </span>
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {(['present', 'late', 'absent', 'excused'] as AttendanceStatus[]).map(opt => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => setAttStatusMap(prev => ({ ...prev, [st.id]: opt }))}
                              className={`px-3 py-1.5 rounded-xl font-bold capitalize transition-colors ${
                                currentStatus === opt
                                  ? opt === 'present'
                                    ? 'bg-emerald-600 text-white'
                                    : opt === 'absent'
                                    ? 'bg-red-600 text-white'
                                    : opt === 'late'
                                    ? 'bg-amber-500 text-black'
                                    : 'bg-blue-600 text-white'
                                  : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                          <input
                            type="text"
                            placeholder="Remark..."
                            value={attNoteMap[st.id] || ''}
                            onChange={e => setAttNoteMap(prev => ({ ...prev, [st.id]: e.target.value }))}
                            className="px-2.5 py-1.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900 text-[11px] w-36"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex flex-wrap gap-3 text-xs font-bold tabular-nums">
                    <span className="text-emerald-600">
                      Present: {attStudents.filter(s => (attStatusMap[s.id] || 'present') === 'present').length}
                    </span>
                    <span className="text-amber-600">
                      Late: {attStudents.filter(s => attStatusMap[s.id] === 'late').length}
                    </span>
                    <span className="text-red-600">
                      Absent: {attStudents.filter(s => attStatusMap[s.id] === 'absent').length}
                    </span>
                    <span className="text-blue-600">
                      Excused: {attStudents.filter(s => attStatusMap[s.id] === 'excused').length}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleSaveAttendance(attBatchId)}
                    className="px-5 py-2.5 rounded-xl bg-[#FF9933] hover:bg-[#ffaa55] text-black text-xs font-extrabold disabled:opacity-50"
                  >
                    {isSubmitting ? 'Saving...' : t('উপস্থিতি সংরক্ষণ করুন', 'Save Attendance Record')}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Attendance Session History */}
          <div className="bg-white dark:bg-[#161616] p-5 rounded-3xl border border-neutral-200 dark:border-white/10 space-y-3">
            <h4 className="font-black text-sm text-neutral-900 dark:text-white">
              {t('পূর্ববর্তী উপস্থিতি ইতিহাস', 'Attendance Session History')} ({attHistory.length})
            </h4>
            {attHistory.length === 0 ? (
              <p className="text-xs text-neutral-500">No attendance sessions recorded for this batch yet.</p>
            ) : (
              <div className="space-y-2">
                {attHistory.map(rec => {
                  const presentN = (rec.entries || []).filter(r => r.status === 'present' || r.status === 'late').length;
                  return (
                    <div
                      key={rec.id}
                      className="p-3 rounded-2xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-bold text-neutral-900 dark:text-white">
                          {rec.date} · {rec.topic || 'Class Session'}
                        </p>
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                          Marked by {rec.markedByName}
                        </p>
                      </div>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {presentN} / {(rec.entries || []).length} Present
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. LIVE CLASSES STUDIO */}
      {activeTab === 'live_classes' && (
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 bg-white dark:bg-[#161616] p-5 rounded-3xl border border-neutral-200 dark:border-white/10">
            <div>
              <h3 className="font-black text-lg text-neutral-900 dark:text-white">
                {t('লাইভ ক্লাস শিডিউলার ও পরিচালনা', 'Live Class Studio & Schedule')}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {t(
                  'নির্ধারিত লাইভ ক্লাস স্টুডেন্ট অ্যাপ ও ওয়েবসাইটে প্রদর্শিত হয় এবং পরে রেকর্ডিং সংযুক্ত করা যায়।',
                  'Classes scheduled here sync to Student Website & Mobile App, and allow recording attachment afterward.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center bg-neutral-100 dark:bg-neutral-900 p-1 rounded-xl text-xs font-bold">
                {(['all', 'upcoming', 'live', 'completed'] as const).map(st => (
                  <button
                    key={st}
                    onClick={() => setLiveStatusFilter(st)}
                    className={`px-2.5 py-1 rounded-lg capitalize ${
                      liveStatusFilter === st
                        ? 'bg-white dark:bg-neutral-800 text-black dark:text-white shadow-xs'
                        : 'text-neutral-500'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <div className="flex items-center bg-neutral-100 dark:bg-neutral-900 p-1 rounded-xl text-xs font-bold">
                <button
                  onClick={() => setLiveViewMode('cards')}
                  className={`px-2.5 py-1 rounded-lg ${
                    liveViewMode === 'cards' ? 'bg-white dark:bg-neutral-800 text-black dark:text-white' : 'text-neutral-500'
                  }`}
                >
                  Cards
                </button>
                <button
                  onClick={() => setLiveViewMode('agenda')}
                  className={`px-2.5 py-1 rounded-lg ${
                    liveViewMode === 'agenda' ? 'bg-white dark:bg-neutral-800 text-black dark:text-white' : 'text-neutral-500'
                  }`}
                >
                  Agenda
                </button>
              </div>
              {canScheduleLive && (
                <button
                  onClick={() => setShowLiveModal(true)}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black text-xs font-bold hover:opacity-90 transition-colors"
                >
                  <Plus className="w-4 h-4 text-[#FF9933] dark:text-black" />
                  <span>{t('নতুন ক্লাস', 'Schedule Class')}</span>
                </button>
              )}
            </div>
          </div>

          {liveViewMode === 'agenda' ? (
            <div className="bg-white dark:bg-[#161616] rounded-3xl border border-neutral-200 dark:border-white/10 divide-y divide-neutral-100 dark:divide-white/10">
              {filteredLiveClasses
                .slice()
                .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())
                .map(lc => (
                  <div key={lc.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-bold uppercase text-[#FF9933]">
                        {new Date(lc.scheduledAt).toLocaleString()} · {lc.status} · {lc.durationMinutes}m
                      </span>
                      <h4 className="font-bold text-sm text-neutral-900 dark:text-white">{lc.titleBn || lc.title}</h4>
                      <p className="text-neutral-500 dark:text-neutral-400">
                        {lc.subject} · {lc.chapter}
                        {lc.topic ? ` · ${lc.topic}` : ''} · {lc.provider || 'google_meet'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={lc.meetUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-xl bg-[#FF9933] text-black font-bold"
                      >
                        Host / Join
                      </a>
                      {canScheduleLive && (
                        <button
                          onClick={() => openAttachRecordingModal(lc)}
                          className="px-3 py-1.5 rounded-xl border border-neutral-300 dark:border-white/15 font-bold text-neutral-800 dark:text-neutral-200"
                        >
                          {lc.recordingAvailable ? 'Recording Linked' : 'Attach Recording'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredLiveClasses.map(lc => (
                <div
                  key={lc.id}
                  className="bg-white dark:bg-[#161616] p-5 rounded-3xl border border-neutral-200 dark:border-white/10 shadow-xs flex flex-col justify-between space-y-4 hover:border-neutral-300 dark:hover:border-white/25 transition-all"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#FF9933] bg-orange-50 dark:bg-orange-950/40 px-2 py-0.5 rounded-md">
                        {lc.subject} · {lc.chapter}
                      </span>
                      <span className="flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-md">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                        {lc.status.toUpperCase()}
                      </span>
                    </div>
                    <h4 className="font-black text-base text-neutral-900 dark:text-white mt-2">
                      {lc.titleBn || lc.title}
                    </h4>
                    <div className="mt-3 space-y-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                      <div className="flex items-center gap-2 tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-neutral-400" />
                        <span>
                          {new Date(lc.scheduledAt).toLocaleString()} ({lc.durationMinutes} mins)
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Users className="w-3.5 h-3.5 text-neutral-400" />
                        <span>
                          Faculty: {lc.teacherName}
                          {lc.recordingAvailable ? ' · Recording Attached' : ''}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-neutral-100 dark:border-white/10">
                    <div className="flex items-center gap-2">
                      <a
                        href={lc.meetUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FF9933] text-black text-xs font-bold hover:bg-[#ffaa55] transition-all"
                      >
                        <Radio className="w-3.5 h-3.5" />
                        <span>{t('ক্লাস চালু করো', 'Start / Join')}</span>
                      </a>
                      {canScheduleLive && (
                        <button
                          onClick={() => openAttachRecordingModal(lc)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 text-xs font-bold hover:bg-neutral-200 dark:hover:bg-neutral-700"
                        >
                          <Video className="w-3.5 h-3.5 text-[#FF9933]" />
                          <span>{lc.recordingAvailable ? 'Update Rec' : 'Attach Recording'}</span>
                        </button>
                      )}
                    </div>

                    {canScheduleLive &&
                      (confirmDeleteKey === `live:${lc.id}` ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={async () => {
                              try {
                                await api.deleteLiveClass(lc.id);
                                setConfirmDeleteKey(null);
                                triggerToast(t('লাইভ ক্লাস বাতিল করা হয়েছে।', 'Live class deleted.'));
                                onRefreshData?.();
                              } catch (err) {
                                triggerToast(err instanceof Error ? err.message : 'Delete failed');
                              }
                            }}
                            className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-[10px] font-bold"
                          >
                            {t('নিশ্চিত?', 'Confirm?')}
                          </button>
                          <button
                            onClick={() => setConfirmDeleteKey(null)}
                            className="px-2 py-1 rounded-lg bg-neutral-200 text-neutral-700 text-[10px] font-bold"
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmDeleteKey(`live:${lc.id}`)}
                          className="p-2 text-neutral-400 hover:text-red-600 transition-colors"
                          title="Cancel class"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 4. CURRICULUM & LESSONS STUDIO */}
      {activeTab === 'curriculum' && canManageContent && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#161616] p-5 rounded-3xl border border-neutral-200 dark:border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h3 className="font-black text-lg text-neutral-900 dark:text-white">
                {t('কোর্স পাঠ্যক্রম, অধ্যায় ও লেকচার ম্যানেজার', 'Course Curriculum & Lesson Builder')}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {t(
                  'আপনার নির্ধারিত কোর্সের অধ্যায় ও পাঠ সম্পাদনা, রিঅর্ডার এবং সুরক্ষিত ভিডিও যুক্ত করুন।',
                  'Manage chapters, topics, lessons, formula notes, and protected videos for your assigned courses.'
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedCurrCourseId}
                onChange={e => {
                  setSelectedCurrCourseId(e.target.value);
                  resetChapterForm();
                  resetLessonForm();
                }}
                className="px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900 text-xs font-bold text-neutral-900 dark:text-white focus:outline-hidden focus:border-[#FF9933]"
              >
                {scopedCourses.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.publicationStatus || (c.published ? 'published' : 'draft')})
                  </option>
                ))}
              </select>

              {currCourseDetail && (
                <button
                  onClick={() => setPreviewCourseId(currCourseDetail.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-neutral-900 dark:bg-[#FF9933] hover:opacity-90 text-white dark:text-black text-xs font-bold transition-colors whitespace-nowrap"
                >
                  <Eye className="w-3.5 h-3.5 text-[#FF9933] dark:text-black" />
                  <span>{t('স্টুডেন্ট প্রিভিউ', 'Student Preview')}</span>
                </button>
              )}
            </div>
          </div>

          {scopedCourses.length === 0 ? (
            <div className="bg-white dark:bg-[#161616] p-8 rounded-3xl border border-dashed border-neutral-300 dark:border-white/15 text-center text-xs text-neutral-500">
              {t('আপনার অ্যাকাউন্টে এখনো কোনো কোর্স বরাদ্দ করা হয়নি।', 'No courses are assigned to your teaching scope yet.')}
            </div>
          ) : currLoading ? (
            <div className="bg-white dark:bg-[#161616] p-8 rounded-3xl border border-neutral-200 dark:border-white/10 text-center text-xs text-neutral-400">
              {t('পাঠ্যক্রম লোড হচ্ছে...', 'Loading course curriculum...')}
            </div>
          ) : currCourseDetail ? (
            <div className="space-y-4">
              <form
                onSubmit={handleSaveChapter}
                className="bg-white dark:bg-[#161616] p-5 rounded-3xl border border-neutral-200 dark:border-white/10 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-wider text-[#FF9933]">
                    {editingChapId ? t('অধ্যায় সম্পাদনা করুন', 'Edit Chapter') : t('নতুন অধ্যায় যোগ করুন', 'Add New Chapter')}
                  </h4>
                  {editingChapId && (
                    <button
                      type="button"
                      onClick={resetChapterForm}
                      className="text-xs font-bold text-neutral-500 hover:text-black dark:hover:text-white"
                    >
                      {t('বাতিল', 'Cancel Edit')}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <input
                    type="text"
                    required
                    placeholder="Chapter Title (English)"
                    value={chapTitle}
                    onChange={e => setChapTitle(e.target.value)}
                    className="p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                  />
                  <input
                    type="text"
                    placeholder="অধ্যায়ের নাম (বাংলা)"
                    value={chapTitleBn}
                    onChange={e => setChapTitleBn(e.target.value)}
                    className="p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                  />
                  <input
                    type="number"
                    placeholder="Est. Minutes"
                    value={chapMins}
                    onChange={e => setChapMins(e.target.value)}
                    className="p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                  />
                  <select
                    value={chapStatus}
                    onChange={e => setChapStatus(e.target.value as PublicationStatus)}
                    className="p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="unpublished">Unpublished</option>
                  </select>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 text-xs">
                  <input
                    type="text"
                    placeholder="Short chapter description / learning goals (Optional)"
                    value={chapDesc}
                    onChange={e => setChapDesc(e.target.value)}
                    className="flex-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                  />
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2.5 rounded-xl bg-[#FF9933] hover:bg-[#ffaa55] text-black font-extrabold whitespace-nowrap disabled:opacity-50"
                  >
                    {editingChapId ? t('অধ্যায় আপডেট', 'Update Chapter') : t('+ অধ্যায় যুক্ত করুন', '+ Add Chapter')}
                  </button>
                </div>
              </form>

              <div className="space-y-3">
                {[...(currCourseDetail.syllabus || [])]
                  .sort((a, b) => (a.order || 999) - (b.order || 999))
                  .map((chap, chapIdx, arr) => {
                    const isExpanded = Boolean(expandedChapIds[chap.id]);
                    const lessons = [...(chap.lessons || [])].sort((a, b) => (a.order || 999) - (b.order || 999));
                    return (
                      <div
                        key={chap.id}
                        className="bg-white dark:bg-[#161616] rounded-3xl border border-neutral-200 dark:border-white/10 overflow-hidden shadow-xs"
                      >
                        <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-neutral-50/70 dark:bg-neutral-900/50 border-b border-neutral-100 dark:border-white/10">
                          <button
                            type="button"
                            onClick={() => setExpandedChapIds(prev => ({ ...prev, [chap.id]: !prev[chap.id] }))}
                            className="flex items-center gap-3 text-left flex-1 min-w-0"
                          >
                            <span className="w-7 h-7 rounded-xl bg-[#111111] text-[#FF9933] font-mono text-xs font-black flex items-center justify-center shrink-0">
                              {chapIdx + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h5 className="font-bold text-sm text-neutral-900 dark:text-white truncate">
                                  {chap.titleBn || chap.title}
                                </h5>
                                <span
                                  className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md whitespace-nowrap ${
                                    chap.publicationStatus === 'draft'
                                      ? 'bg-amber-100 text-amber-800'
                                      : chap.publicationStatus === 'unpublished'
                                      ? 'bg-neutral-200 text-neutral-700'
                                      : 'bg-emerald-100 text-emerald-800'
                                  }`}
                                >
                                  {chap.publicationStatus || 'published'}
                                </span>
                              </div>
                              <p className="text-[11px] text-neutral-500 font-mono tabular-nums">
                                {lessons.length} Lessons · {chap.estimatedMinutes || 90} min
                              </p>
                            </div>
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4 text-neutral-400 shrink-0" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-neutral-400 shrink-0" />
                            )}
                          </button>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={chapIdx === 0}
                              onClick={() => handleMoveChapter(chap.id, -1)}
                              className="p-1.5 rounded-lg border border-neutral-200 dark:border-white/15 text-neutral-600 dark:text-neutral-300 disabled:opacity-30"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={chapIdx === arr.length - 1}
                              onClick={() => handleMoveChapter(chap.id, 1)}
                              className="p-1.5 rounded-lg border border-neutral-200 dark:border-white/15 text-neutral-600 dark:text-neutral-300 disabled:opacity-30"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingChapId(chap.id);
                                setChapTitle(chap.title);
                                setChapTitleBn(chap.titleBn || '');
                                setChapDesc(chap.description || '');
                                setChapMins(String(chap.estimatedMinutes || 90));
                                setChapStatus(chap.publicationStatus || 'published');
                              }}
                              className="p-1.5 rounded-lg border border-neutral-200 dark:border-white/15 text-neutral-600 dark:text-neutral-300"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                resetLessonForm();
                                setLessonTargetChapId(chap.id);
                                setExpandedChapIds(prev => ({ ...prev, [chap.id]: true }));
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-[#FF9933] hover:bg-[#ffaa55] text-black text-[11px] font-bold whitespace-nowrap"
                            >
                              + Lesson
                            </button>
                            {confirmDeleteKey === `chap:${chap.id}` ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  const updated = await api.saveCourseChapter(currCourseDetail.id, {
                                    action: 'delete',
                                    chapter: { id: chap.id }
                                  });
                                  setCurrCourseDetail(updated);
                                  setConfirmDeleteKey(null);
                                  onRefreshData?.();
                                }}
                                className="px-2 py-1 rounded-lg bg-red-600 text-white text-[10px] font-bold"
                              >
                                Confirm
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(`chap:${chap.id}`)}
                                className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="p-4 space-y-3">
                            {lessonTargetChapId === chap.id && (
                              <form
                                onSubmit={handleSaveLesson}
                                className="p-4 rounded-2xl bg-orange-50/70 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-900/40 space-y-3 text-xs"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-black text-neutral-900 dark:text-white">
                                    {editingLessonId ? t('লেকচার সম্পাদনা', 'Edit Lesson') : t('নতুন লেকচার যোগ করুন', 'Add New Lesson')}
                                  </span>
                                  <button type="button" onClick={resetLessonForm} className="text-neutral-500 font-bold">
                                    ✕
                                  </button>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  <input
                                    type="text"
                                    required
                                    placeholder="Lesson Title (English)"
                                    value={lTitle}
                                    onChange={e => setLTitle(e.target.value)}
                                    className="p-2 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                                  />
                                  <input
                                    type="text"
                                    placeholder="পাঠের নাম (বাংলা)"
                                    value={lTitleBn}
                                    onChange={e => setLTitleBn(e.target.value)}
                                    className="p-2 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                                  />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                  <select
                                    value={lTopicId}
                                    onChange={e => setLTopicId(e.target.value)}
                                    className="p-2 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                                  >
                                    <option value="">Topic (Optional)</option>
                                    {topics
                                      .filter(tp => !tp.courseId || tp.courseId === currCourseDetail.id)
                                      .map(tp => (
                                        <option key={tp.id} value={tp.id}>
                                          {tp.titleBn || tp.title}
                                        </option>
                                      ))}
                                  </select>
                                  <input
                                    type="text"
                                    placeholder="Duration (e.g. 45 min)"
                                    value={lDuration}
                                    onChange={e => setLDuration(e.target.value)}
                                    className="p-2 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                                  />
                                  <select
                                    value={lStatus}
                                    onChange={e => setLStatus(e.target.value as PublicationStatus)}
                                    className="p-2 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                                  >
                                    <option value="published">Published</option>
                                    <option value="draft">Draft</option>
                                    <option value="unpublished">Unpublished</option>
                                  </select>
                                </div>

                                <div className="flex flex-col sm:flex-row gap-2">
                                  <input
                                    type="text"
                                    placeholder="Video URL (YouTube / Signed Asset / MP4)"
                                    value={lVideoUrl}
                                    onChange={e => setLVideoUrl(e.target.value)}
                                    className="flex-1 p-2 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900 font-mono"
                                  />
                                  <label className="px-3 py-2 rounded-xl bg-neutral-900 text-white font-bold cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
                                    <Upload className="w-3.5 h-3.5 text-[#FF9933]" />
                                    <span>{lUploadingVideo ? 'Uploading...' : 'Upload Protected MP4'}</span>
                                    <input
                                      type="file"
                                      accept="video/mp4,video/webm,.mp4,.webm"
                                      onChange={handleLessonVideoUpload}
                                      className="hidden"
                                    />
                                  </label>
                                </div>

                                <input
                                  type="text"
                                  placeholder="Formula References (comma separated, e.g. V = IR, F = ma)"
                                  value={lFormulaRefs}
                                  onChange={e => setLFormulaRefs(e.target.value)}
                                  className="w-full p-2 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900 font-mono"
                                />

                                <textarea
                                  rows={2}
                                  placeholder="Lesson description & study summary..."
                                  value={lDesc}
                                  onChange={e => setLDesc(e.target.value)}
                                  className="w-full p-2 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                                />

                                <textarea
                                  rows={2}
                                  placeholder="Teacher lecture notes & key derivations..."
                                  value={lNotes}
                                  onChange={e => setLNotes(e.target.value)}
                                  className="w-full p-2 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                                />

                                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                  <label className="flex items-center gap-2 font-bold text-neutral-800 dark:text-neutral-200 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={lFreePreview}
                                      onChange={e => setLFreePreview(e.target.checked)}
                                      className="rounded text-[#FF9933]"
                                    />
                                    <span>{t('ফ্রি প্রিভিউ লেকচার', 'Free Preview Lesson')}</span>
                                  </label>

                                  <button
                                    type="submit"
                                    disabled={isSubmitting || lUploadingVideo}
                                    className="px-4 py-2 rounded-xl bg-[#FF9933] hover:bg-[#ffaa55] text-black font-extrabold disabled:opacity-50"
                                  >
                                    {editingLessonId ? t('পাঠ আপডেট করুন', 'Save Lesson') : t('পাঠ যুক্ত করুন', 'Add Lesson')}
                                  </button>
                                </div>
                              </form>
                            )}

                            {lessons.length === 0 ? (
                              <p className="text-xs text-neutral-400 py-2">
                                {t('এই অধ্যায়ে এখনো কোনো লেকচার যোগ করা হয়নি।', 'No lessons in this chapter yet.')}
                              </p>
                            ) : (
                              <div className="divide-y divide-neutral-100 dark:divide-white/10">
                                {lessons.map((les, lIdx) => (
                                  <div
                                    key={les.id}
                                    className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                                  >
                                    <div className="flex items-start gap-2.5 min-w-0">
                                      <span className="font-mono text-neutral-400 font-bold mt-0.5">{lIdx + 1}.</span>
                                      <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <span className="font-bold text-neutral-900 dark:text-white truncate">
                                            {les.titleBn || les.title}
                                          </span>
                                          {les.isFreePreview && (
                                            <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded whitespace-nowrap">
                                              Free Preview
                                            </span>
                                          )}
                                          {les.videoAssetId && (
                                            <span className="text-[10px] font-bold bg-neutral-900 text-[#FF9933] px-1.5 py-0.5 rounded inline-flex items-center gap-1 whitespace-nowrap">
                                              <Lock className="w-2.5 h-2.5" /> Protected
                                            </span>
                                          )}
                                          {les.formulaRefs && les.formulaRefs.length > 0 && (
                                            <span className="text-[10px] font-bold bg-orange-50 text-[#FF9933] px-1.5 py-0.5 rounded inline-flex items-center gap-1 whitespace-nowrap">
                                              <Sigma className="w-2.5 h-2.5" /> {les.formulaRefs.length} Formulas
                                            </span>
                                          )}
                                        </div>
                                        <p className="text-[11px] text-neutral-500 font-mono">
                                          {les.duration} · {les.publicationStatus || 'published'}
                                        </p>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          const updated = await api.saveCourseLesson(currCourseDetail.id, {
                                            chapterId: chap.id,
                                            action: 'save',
                                            lesson: { ...les, isFreePreview: !les.isFreePreview }
                                          });
                                          setCurrCourseDetail(updated);
                                          onRefreshData?.();
                                        }}
                                        className="p-1.5 rounded-lg border border-neutral-200 dark:border-white/15 text-neutral-600 dark:text-neutral-300"
                                      >
                                        {les.isFreePreview ? (
                                          <Unlock className="w-3.5 h-3.5 text-emerald-600" />
                                        ) : (
                                          <Lock className="w-3.5 h-3.5" />
                                        )}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setLessonTargetChapId(chap.id);
                                          setEditingLessonId(les.id);
                                          setLTitle(les.title);
                                          setLTitleBn(les.titleBn || '');
                                          setLDesc(les.description || '');
                                          setLTopicId(les.topicId || '');
                                          setLDuration(les.duration || '45 min');
                                          setLVideoUrl(les.videoUrl || '');
                                          setLVideoAssetId(les.videoAssetId || '');
                                          setLNotes(les.notes || '');
                                          setLFormulaRefs((les.formulaRefs || []).join(', '));
                                          setLFreePreview(Boolean(les.isFreePreview));
                                          setLStatus(les.publicationStatus || 'published');
                                        }}
                                        className="p-1.5 rounded-lg border border-neutral-200 dark:border-white/15 text-neutral-600 dark:text-neutral-300"
                                      >
                                        <Edit2 className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          const updated = await api.saveCourseLesson(currCourseDetail.id, {
                                            chapterId: chap.id,
                                            action: 'delete',
                                            lesson: { id: les.id }
                                          });
                                          setCurrCourseDetail(updated);
                                          onRefreshData?.();
                                        }}
                                        className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* 5. ASSIGNMENTS BUILDER & GRADING DESK */}
      {activeTab === 'assignments' && canGrade && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#161616] p-5 rounded-3xl border border-neutral-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-black text-lg text-neutral-900 dark:text-white">
                {t('অ্যাসাইনমেন্ট তৈরি ও খাতা মূল্যায়ন ডেস্ক', 'Assignments Builder & Grading Desk')}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {t(
                  'ব্যাচ/কোর্স অনুযায়ী প্রশ্নপত্র সহ অ্যাসাইনমেন্ট তৈরি করুন এবং শিক্ষার্থীদের উত্তর মূল্যায়ন করুন।',
                  'Create assignments with problem sets & instructions, and grade student submissions with feedback.'
                )}
              </p>
            </div>
            <button
              onClick={() => {
                if (showAsgBuilder) {
                  resetAsgForm();
                  setShowAsgBuilder(false);
                } else {
                  resetAsgForm();
                  setShowAsgBuilder(true);
                }
              }}
              className="px-4 py-2.5 rounded-xl bg-[#FF9933] hover:bg-[#ffaa55] text-black text-xs font-extrabold flex items-center gap-1.5 shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{showAsgBuilder ? t('ফর্ম বন্ধ করুন', 'Close Builder') : t('নতুন অ্যাসাইনমেন্ট তৈরি', 'Create Assignment')}</span>
            </button>
          </div>

          {showAsgBuilder && (
            <form
              onSubmit={handleSaveAssignment}
              className="bg-white dark:bg-[#161616] p-5 rounded-3xl border border-[#FF9933]/50 space-y-3 text-xs"
            >
              <h4 className="font-black text-sm text-neutral-900 dark:text-white">
                {editingAsgId ? 'Edit Assignment' : 'New Assignment'}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Assignment Title (English)"
                  value={asgTitle}
                  onChange={e => setAsgTitle(e.target.value)}
                  className="p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                />
                <input
                  type="text"
                  placeholder="অ্যাসাইনমেন্ট শিরোনাম (বাংলা)"
                  value={asgTitleBn}
                  onChange={e => setAsgTitleBn(e.target.value)}
                  className="p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <select
                  value={asgBatchId}
                  onChange={e => setAsgBatchId(e.target.value)}
                  className="p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                >
                  {scopedBatches.filter(b => !b.archived).map(b => (
                    <option key={b.id} value={b.id}>
                      Batch: {b.name}
                    </option>
                  ))}
                </select>
                <select
                  value={asgCourseId}
                  onChange={e => setAsgCourseId(e.target.value)}
                  className="p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                >
                  <option value="">Course (Optional)</option>
                  {scopedCourses.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  required
                  value={asgDeadline}
                  onChange={e => setAsgDeadline(e.target.value)}
                  className="p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                />
                <input
                  type="number"
                  required
                  placeholder="Total Marks"
                  value={asgTotalMarks}
                  onChange={e => setAsgTotalMarks(e.target.value)}
                  className="p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  placeholder="Subject (e.g. Physics)"
                  value={asgSubject}
                  onChange={e => setAsgSubject(e.target.value)}
                  className="p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                />
                <select
                  value={asgRule}
                  onChange={e => setAsgRule(e.target.value as 'file_or_text' | 'file_only' | 'text_only' | 'allow_late')}
                  className="p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                >
                  <option value="file_or_text">File or Text Submission</option>
                  <option value="file_only">PDF / Image File Only</option>
                  <option value="text_only">Written Text Only</option>
                  <option value="allow_late">Allow Late Submission</option>
                </select>
                <select
                  value={asgStatus}
                  onChange={e => setAsgStatus(e.target.value as 'open' | 'closed')}
                  className="p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                >
                  <option value="open">Open for Submissions</option>
                  <option value="closed">Closed</option>
                </select>
              </div>

              <textarea
                rows={2}
                placeholder="Assignment description & problem context..."
                value={asgDesc}
                onChange={e => setAsgDesc(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
              />
              <input
                type="text"
                placeholder="Submission instructions (optional)"
                value={asgInstructions}
                onChange={e => setAsgInstructions(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
              />

              {/* Dynamic Questions List */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-neutral-700 dark:text-neutral-300">
                    Questions ({asgQuestions.length})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setAsgQuestions(prev => [...prev, { id: `aq-${Date.now()}`, prompt: '', marks: 5 }])
                    }
                    className="px-2.5 py-1 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 font-bold"
                  >
                    + Add Question
                  </button>
                </div>
                {asgQuestions.map((q, qi) => (
                  <div key={q.id} className="flex gap-2 items-center">
                    <input
                      type="text"
                      placeholder={`Question ${qi + 1} prompt...`}
                      value={q.prompt}
                      onChange={e => {
                        const val = e.target.value;
                        setAsgQuestions(prev => prev.map((it, idx) => (idx === qi ? { ...it, prompt: val } : it)));
                      }}
                      className="flex-1 p-2 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                    />
                    <input
                      type="number"
                      placeholder="Marks"
                      value={q.marks ?? 5}
                      onChange={e => {
                        const m = Number(e.target.value);
                        setAsgQuestions(prev => prev.map((it, idx) => (idx === qi ? { ...it, marks: m } : it)));
                      }}
                      className="w-20 p-2 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                    />
                    <button
                      type="button"
                      onClick={() => setAsgQuestions(prev => prev.filter((_, idx) => idx !== qi))}
                      className="p-1.5 text-red-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    resetAsgForm();
                    setShowAsgBuilder(false);
                  }}
                  className="px-4 py-2 rounded-xl text-neutral-600 dark:text-neutral-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-[#FF9933] text-black font-extrabold disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving...' : editingAsgId ? 'Update Assignment' : 'Publish Assignment'}
                </button>
              </div>
            </form>
          )}

          {/* Created Assignments List */}
          {assignmentsList.length > 0 && (
            <div className="space-y-3">
              <h4 className="font-black text-sm text-neutral-900 dark:text-white">
                Active & Closed Assignments ({assignmentsList.length})
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {assignmentsList.map(a => {
                  const subCount = submissions.filter(s => s.assignmentId === a.id).length;
                  return (
                    <div
                      key={a.id}
                      className="bg-white dark:bg-[#161616] p-4 rounded-2xl border border-neutral-200 dark:border-white/10 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                            a.status === 'open' ? 'bg-emerald-100 text-emerald-800' : 'bg-neutral-200 text-neutral-700'
                          }`}
                        >
                          {a.status} · Due {a.deadline}
                        </span>
                        <span className="font-bold text-neutral-500 tabular-nums">
                          {a.totalMarks} Marks · {subCount} Submissions
                        </span>
                      </div>
                      <h5 className="font-bold text-sm text-neutral-900 dark:text-white">{a.titleBn || a.title}</h5>
                      <p className="text-neutral-500 dark:text-neutral-400 line-clamp-2">{a.descriptionBn || a.description}</p>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          onClick={() => {
                            setEditingAsgId(a.id);
                            setAsgTitle(a.title);
                            setAsgTitleBn(a.titleBn || '');
                            setAsgBatchId(a.batchId);
                            setAsgCourseId(a.courseId || '');
                            setAsgSubject(a.subject || 'Physics');
                            setAsgDeadline(a.deadline);
                            setAsgTotalMarks(String(a.totalMarks));
                            setAsgRule(a.submissionRule || 'file_or_text');
                            setAsgStatus(a.status);
                            setAsgDesc(a.description || '');
                            setAsgInstructions(a.instructions || '');
                            setAsgAttachmentUrl(a.attachmentUrl || '');
                            setAsgQuestions(a.questions || []);
                            setShowAsgBuilder(true);
                          }}
                          className="px-3 py-1 rounded-lg border border-neutral-200 dark:border-white/15 font-bold"
                        >
                          Edit
                        </button>
                        <button
                          onClick={async () => {
                            const updated = await api.saveAssignment({
                              ...a,
                              status: a.status === 'open' ? 'closed' : 'open'
                            });
                            setAssignmentsList(updated);
                          }}
                          className="px-3 py-1 rounded-lg border border-neutral-200 dark:border-white/15 font-bold"
                        >
                          {a.status === 'open' ? 'Close' : 'Reopen'}
                        </button>
                        <button
                          onClick={async () => {
                            const updated = await api.deleteAssignment(a.id);
                            setAssignmentsList(updated);
                            triggerToast('Assignment deleted.');
                          }}
                          className="px-2.5 py-1 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 font-bold"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Student Submissions Grading Desk */}
          <div className="space-y-3">
            <h4 className="font-black text-sm text-neutral-900 dark:text-white">
              Student Submissions ({submissions.length})
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {submissions.map(sub => (
                <div
                  key={sub.id}
                  className="bg-white dark:bg-[#161616] p-5 rounded-3xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center font-bold text-xs text-neutral-700 dark:text-neutral-200">
                        {sub.studentName.charAt(0)}
                      </div>
                      <div>
                        <h4 className="font-bold text-xs text-neutral-900 dark:text-white">{sub.studentName}</h4>
                        <p className="text-[10px] text-neutral-400">
                          {new Date(sub.submittedAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        sub.status === 'graded' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {sub.status === 'graded' ? `Graded (${sub.marksAwarded} Marks)` : 'Pending Grading'}
                    </span>
                  </div>

                  <div>
                    <p className="text-xs font-bold text-neutral-800 dark:text-neutral-200">{sub.assignmentTitle}</p>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 italic">
                      "{sub.notes || 'Solution attached'}"
                    </p>
                    <div className="mt-2 flex items-center gap-2 text-[11px] text-[#FF9933] font-bold">
                      <FileText className="w-3.5 h-3.5" />
                      {sub.fileUrl ? (
                        <a
                          href={sub.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="underline inline-flex items-center gap-1"
                        >
                          <span>{sub.fileName}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span>{sub.fileName}</span>
                      )}
                    </div>
                  </div>

                  {sub.status === 'graded' ? (
                    <div className="bg-neutral-50 dark:bg-neutral-900/60 p-3 rounded-2xl border border-neutral-200 dark:border-white/10 text-xs">
                      <p className="font-bold text-neutral-900 dark:text-white">Marks: {sub.marksAwarded}</p>
                      <p className="text-neutral-600 dark:text-neutral-300 mt-0.5 text-[11px]">
                        Feedback: {sub.feedback}
                      </p>
                    </div>
                  ) : (
                    <div className="pt-2 border-t border-neutral-100 dark:border-white/10 space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-neutral-600 dark:text-neutral-300">
                            Marks Awarded
                          </label>
                          <input
                            type="number"
                            placeholder="e.g. 18"
                            value={gradingMarksMap[sub.id] || ''}
                            onChange={e =>
                              setGradingMarksMap(prev => ({ ...prev, [sub.id]: e.target.value }))
                            }
                            className="w-full text-xs p-2 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-neutral-600 dark:text-neutral-300">
                            Teacher Remarks
                          </label>
                          <input
                            type="text"
                            placeholder="Well done / remarks..."
                            value={gradingFeedbackMap[sub.id] || ''}
                            onChange={e =>
                              setGradingFeedbackMap(prev => ({ ...prev, [sub.id]: e.target.value }))
                            }
                            className="w-full text-xs p-2 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                          />
                        </div>
                      </div>
                      <button
                        onClick={() => handleGradeSubmission(sub.id)}
                        className="w-full py-2 rounded-xl bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black text-xs font-bold hover:opacity-90 transition-colors"
                      >
                        {t('মূল্যায়ন সংরক্ষণ করুন', 'Submit Grade to Student')}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 6. PERFORMANCE ANALYTICS & EXAM RESULTS */}
      {activeTab === 'analytics' && canViewAnalytics && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#161616] p-5 rounded-3xl border border-neutral-200 dark:border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-black text-lg text-neutral-900 dark:text-white">
                {t('শিক্ষার্থী পারফরম্যান্স ও পরীক্ষার ফলাফল', 'Student Performance & Exam Analytics')}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {t(
                  'সিলেবাস অগ্রগতি, পরীক্ষা নম্বর, অ্যাসাইনমেন্ট ও উপস্থিতির সমন্বিত প্রতিবেদন।',
                  'Aggregated course progress, exam scores, assignment completion & attendance from central backend.'
                )}
              </p>
            </div>
            <select
              value={perfBatchFilter}
              onChange={e => setPerfBatchFilter(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900 text-xs font-bold"
            >
              <option value="">All Assigned Batches</option>
              {scopedBatches.filter(b => !b.archived).map(b => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          {performanceReport && (() => {
            const perfStudents = performanceReport.students || [];
            const avgCourseProgressPct =
              perfStudents.length > 0
                ? Math.round(perfStudents.reduce((acc, s) => acc + s.courseProgressPercent, 0) / perfStudents.length)
                : 0;
            const examScores = perfStudents.map(s => s.avgExamScore).filter((v): v is number => v !== null);
            const avgExamScorePct =
              examScores.length > 0 ? Math.round(examScores.reduce((acc, v) => acc + v, 0) / examScores.length) : null;
            const totalSub = perfStudents.reduce((acc, s) => acc + s.assignmentsSubmitted, 0);
            const totalAsg = perfStudents.reduce((acc, s) => acc + s.assignmentsTotal, 0);
            const assignmentCompletionPct = totalAsg > 0 ? Math.round((totalSub / totalAsg) * 100) : null;
            const attRates = perfStudents.map(s => s.attendanceRate).filter((v): v is number => v !== null);
            const avgAttendancePct =
              attRates.length > 0 ? Math.round(attRates.reduce((acc, v) => acc + v, 0) / attRates.length) : null;

            return (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div className="bg-white dark:bg-[#161616] p-4 rounded-2xl border border-neutral-200 dark:border-white/10">
                    <p className="text-[11px] text-neutral-500">Students Tracked</p>
                    <p className="text-xl font-black text-neutral-900 dark:text-white tabular-nums mt-0.5">
                      {perfStudents.length}
                    </p>
                  </div>
                  <div className="bg-white dark:bg-[#161616] p-4 rounded-2xl border border-neutral-200 dark:border-white/10">
                    <p className="text-[11px] text-neutral-500">Avg Course Progress</p>
                    <p className="text-xl font-black text-[#FF9933] tabular-nums mt-0.5">
                      {avgCourseProgressPct}%
                    </p>
                  </div>
                  <div className="bg-white dark:bg-[#161616] p-4 rounded-2xl border border-neutral-200 dark:border-white/10">
                    <p className="text-[11px] text-neutral-500">Avg Exam Score</p>
                    <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                      {avgExamScorePct !== null ? `${avgExamScorePct}%` : '—'}
                    </p>
                  </div>
                  <div className="bg-white dark:bg-[#161616] p-4 rounded-2xl border border-neutral-200 dark:border-white/10">
                    <p className="text-[11px] text-neutral-500">Assignment Completion</p>
                    <p className="text-xl font-black text-neutral-900 dark:text-white tabular-nums mt-0.5">
                      {assignmentCompletionPct !== null ? `${assignmentCompletionPct}%` : '—'}
                    </p>
                  </div>
                  <div className="bg-white dark:bg-[#161616] p-4 rounded-2xl border border-neutral-200 dark:border-white/10">
                    <p className="text-[11px] text-neutral-500">Avg Attendance</p>
                    <p className="text-xl font-black text-neutral-900 dark:text-white tabular-nums mt-0.5">
                      {avgAttendancePct !== null ? `${avgAttendancePct}%` : '—'}
                    </p>
                  </div>
                </div>

                {(performanceReport.batchComparisons || []).length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {performanceReport.batchComparisons.map(bc => (
                      <div
                        key={bc.batchId}
                        className="bg-white dark:bg-[#161616] p-4 rounded-2xl border border-neutral-200 dark:border-white/10 text-xs space-y-1.5"
                      >
                        <p className="font-bold text-neutral-900 dark:text-white truncate">{bc.batchName}</p>
                        <div className="flex flex-wrap gap-3 text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                          <span>Students: <strong className="text-neutral-900 dark:text-white">{bc.studentCount}</strong></span>
                          <span>Progress: <strong className="text-[#FF9933]">{bc.avgCourseProgress}%</strong></span>
                          <span>Exam: <strong className="text-emerald-600">{bc.avgExamScore !== null ? `${bc.avgExamScore}%` : '—'}</strong></span>
                          <span>Att: <strong>{bc.avgAttendanceRate !== null ? `${bc.avgAttendanceRate}%` : '—'}</strong></span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Per-student breakdown table */}
                <div className="bg-white dark:bg-[#161616] rounded-3xl border border-neutral-200 dark:border-white/10 overflow-hidden shadow-xs">
                  <div className="p-4 border-b border-neutral-100 dark:border-white/10 font-black text-sm text-neutral-900 dark:text-white">
                    Per-Student Progress & Performance ({perfStudents.length})
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-neutral-50 dark:bg-neutral-900 border-b border-neutral-200 dark:border-white/10 text-neutral-500 uppercase font-bold text-[10px]">
                        <tr>
                          <th className="px-4 py-3">Student</th>
                          <th className="px-4 py-3">Batch</th>
                          <th className="px-4 py-3">Course Progress</th>
                          <th className="px-4 py-3">Exam Avg</th>
                          <th className="px-4 py-3">Assignments</th>
                          <th className="px-4 py-3">Attendance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100 dark:divide-white/10">
                        {perfStudents.map(st => (
                          <tr key={st.studentId}>
                            <td className="px-4 py-3 font-bold text-neutral-900 dark:text-white">
                              {st.studentName}
                            </td>
                            <td className="px-4 py-3 text-neutral-600 dark:text-neutral-300">{st.batchName || '—'}</td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <div className="w-20 h-1.5 bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-[#FF9933] rounded-full"
                                    style={{ width: `${st.courseProgressPercent}%` }}
                                  />
                                </div>
                                <span className="font-bold tabular-nums text-neutral-800 dark:text-neutral-200">
                                  {st.courseProgressPercent}% ({st.completedLessons}/{st.totalLessons})
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3 font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                              {st.avgExamScore !== null
                                ? `${st.avgExamScore}% (${st.examAttemptsCount})`
                                : '—'}
                            </td>
                            <td className="px-4 py-3 tabular-nums text-neutral-700 dark:text-neutral-300">
                              {st.assignmentsSubmitted}/{st.assignmentsTotal}
                            </td>
                            <td className="px-4 py-3 font-bold tabular-nums text-neutral-900 dark:text-white">
                              {st.attendanceRate !== null ? `${st.attendanceRate}%` : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            );
          })()}

          {/* Exam Attempts Breakdown */}
          <div className="bg-white dark:bg-[#161616] rounded-3xl border border-neutral-200 dark:border-white/10 overflow-hidden shadow-xs">
            <div className="p-4 border-b border-neutral-100 dark:border-white/10 font-black text-sm text-neutral-900 dark:text-white">
              Evaluated Exam Submissions ({examAttempts.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50 dark:bg-neutral-900 border-b border-neutral-200 dark:border-white/10 text-neutral-500 uppercase font-bold text-[10px]">
                  <tr>
                    <th className="px-4 py-3">Student Name</th>
                    <th className="px-4 py-3">Exam Title</th>
                    <th className="px-4 py-3">Score / Total</th>
                    <th className="px-4 py-3">Percentage</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Accuracy</th>
                    <th className="px-4 py-3">Submitted At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-white/10">
                  {examAttempts.map(att => (
                    <tr key={att.id} className="hover:bg-neutral-50/80 dark:hover:bg-white/5 transition-colors">
                      <td className="px-4 py-3.5 font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-[#FF9933]/20 text-[#FF9933] flex items-center justify-center text-xs font-black">
                          {att.studentName.charAt(0)}
                        </div>
                        <span>{att.studentName}</span>
                      </td>
                      <td className="px-4 py-3.5 text-neutral-700 dark:text-neutral-300 max-w-xs truncate">
                        {att.examTitle}
                      </td>
                      <td className="px-4 py-3.5 font-black text-neutral-900 dark:text-white tabular-nums">
                        {att.score} / {att.totalMarks}
                      </td>
                      <td className="px-4 py-3.5 font-bold tabular-nums">
                        <span
                          className={
                            att.percentage >= 80
                              ? 'text-emerald-600'
                              : att.percentage >= 50
                              ? 'text-amber-600'
                              : 'text-red-600'
                          }
                        >
                          {att.percentage}%
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            att.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {att.passed ? 'PASSED' : 'NEEDS REVISION'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-neutral-600 dark:text-neutral-300 tabular-nums">
                        <span className="text-emerald-600 font-bold">{att.correctCount}✓</span> /{' '}
                        <span className="text-red-500 font-bold">{att.incorrectCount}✗</span>
                      </td>
                      <td className="px-4 py-3.5 text-neutral-400 text-[11px] tabular-nums">
                        {new Date(att.submittedAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 7. DOUBTS DESK & SCOPED ANNOUNCEMENTS */}
      {activeTab === 'doubts' && canReplyDoubts && (
        <div className="space-y-6">
          {/* Scoped Announcement Composer */}
          <form
            onSubmit={handleSendScopedAnnouncement}
            className="bg-white dark:bg-[#161616] p-5 rounded-3xl border border-neutral-200 dark:border-white/10 space-y-3 text-xs"
          >
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#FF9933]" />
              <h3 className="font-black text-base text-neutral-900 dark:text-white">
                {t('ব্যাচ/কোর্স ঘোষণা পাঠান', 'Publish Scoped Announcement (Assigned Batches & Courses)')}
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={annTargetType}
                onChange={e => {
                  const val = e.target.value as 'batch' | 'course' | 'individual';
                  setAnnTargetType(val);
                  if (val === 'batch') setAnnTargetId(scopedBatches[0]?.id || '');
                  else if (val === 'course') setAnnTargetId(scopedCourses[0]?.id || '');
                  else setAnnTargetId(performanceReport?.students[0]?.studentId || '');
                }}
                className="p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
              >
                <option value="batch">Target: Specific Batch</option>
                <option value="course">Target: Specific Course</option>
                <option value="individual">Target: Individual Student</option>
              </select>

              {annTargetType === 'batch' ? (
                <select
                  value={annTargetId}
                  onChange={e => setAnnTargetId(e.target.value)}
                  className="p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                >
                  {scopedBatches.filter(b => !b.archived).map(b => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              ) : annTargetType === 'course' ? (
                <select
                  value={annTargetId}
                  onChange={e => setAnnTargetId(e.target.value)}
                  className="p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                >
                  {scopedCourses.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  placeholder="Student ID (e.g. user-student-rahul)"
                  value={annTargetId}
                  onChange={e => setAnnTargetId(e.target.value)}
                  className="p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                />
              )}

              <select
                value={annNotifType}
                onChange={e => setAnnNotifType(e.target.value as 'announcement' | 'live' | 'exam' | 'material')}
                className="p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
              >
                <option value="announcement">General Announcement</option>
                <option value="live">Live Class Update</option>
                <option value="exam">Exam Notice</option>
                <option value="material">New Material Alert</option>
              </select>
            </div>
            <input
              type="text"
              required
              placeholder="Announcement Title"
              value={annTitle}
              onChange={e => setAnnTitle(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
            />
            <textarea
              rows={2}
              required
              placeholder="Write your notice for students..."
              value={annMessage}
              onChange={e => setAnnMessage(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2 rounded-xl bg-[#FF9933] text-black font-extrabold"
              >
                Publish Scoped Notice
              </button>
            </div>
          </form>

          {/* Doubts List */}
          <div className="bg-white dark:bg-[#161616] p-5 rounded-3xl border border-neutral-200 dark:border-white/10">
            <h3 className="font-black text-lg text-neutral-900 dark:text-white">
              {t('স্টুডেন্ট ডাউট ও প্রশ্ন সমাধান ডেস্ক', 'Student Physics Doubts Desk')}
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              {t(
                'শিক্ষার্থীরা মোবাইল অ্যাপ বা ওয়েবসাইট থেকে যে প্রশ্ন পাঠিয়েছে, এখানে উত্তর দিলে তা সরাসরি তাদের অ্যাকাউন্টে পৌঁছে যায়।',
                'Questions asked by students from Mobile App or Website. Replies sync immediately to student accounts.'
              )}
            </p>
          </div>

          <div className="space-y-4">
            {doubts.map(d => (
              <div
                key={d.id}
                className={`bg-white dark:bg-[#161616] p-5 sm:p-6 rounded-3xl border transition-all ${
                  d.status === 'pending'
                    ? 'border-amber-300 dark:border-amber-700/60 shadow-sm'
                    : 'border-neutral-200 dark:border-white/10'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-neutral-100 dark:border-white/10">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-neutral-900 dark:text-white">{d.studentName}</span>
                    <span className="text-[11px] text-neutral-400">({d.studentPhone || 'Student'})</span>
                    <span className="text-[10px] font-bold bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 px-2 py-0.5 rounded-full">
                      {d.chapter}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        d.status === 'answered' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {d.status === 'answered' ? '✓ Answered' : '● Needs Reply'}
                    </span>
                    <span className="text-[10px] text-neutral-400 tabular-nums">
                      {new Date(d.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                <div className="py-4">
                  <p className="text-sm font-semibold text-neutral-800 dark:text-neutral-200 leading-relaxed">
                    "{d.questionText}"
                  </p>
                </div>

                {d.teacherReply ? (
                  <div className="bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/40 p-4 rounded-2xl">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900 dark:text-emerald-300 mb-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{t('শিক্ষকের সমাধান (Sent to Student)', 'Faculty Explanation (Delivered)')}</span>
                    </div>
                    <p className="text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">{d.teacherReply}</p>
                    <p className="text-[10px] text-neutral-400 mt-2">
                      Replied by {d.teacherName} · {d.repliedAt ? new Date(d.repliedAt).toLocaleString() : 'Recently'}
                    </p>
                  </div>
                ) : (
                  <div className="pt-2 space-y-2">
                    <label className="text-xs font-bold text-neutral-700 dark:text-neutral-300">
                      {t('পদার্থবিজ্ঞান সমাধান বা ব্যাখ্যা লিখুন:', 'Write Explanation / Derivation:')}
                    </label>
                    <textarea
                      rows={3}
                      value={replyTextMap[d.id] || ''}
                      onChange={e => setReplyTextMap(prev => ({ ...prev, [d.id]: e.target.value }))}
                      placeholder={t('সূত্র, যুক্তি ও ধাপসমূহ বিস্তারিত লিখুন...', 'Explain formula, steps, and reasoning clearly...')}
                      className="w-full text-xs p-3 rounded-2xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                    />
                    <div className="flex justify-end">
                      <button
                        onClick={() => handleReplyDoubt(d.id)}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black text-xs font-bold transition-colors"
                      >
                        <Send className="w-3.5 h-3.5 text-[#FF9933] dark:text-black" />
                        <span>{t('উত্তর পাঠাও', 'Publish Answer & Notify')}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 8. RECORDED LECTURES */}
      {activeTab === 'recordings' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white dark:bg-[#161616] p-5 rounded-3xl border border-neutral-200 dark:border-white/10">
            <div>
              <h3 className="font-black text-lg text-neutral-900 dark:text-white">
                {t('লেকচার ভিডিও লাইব্রেরি আপলোড ও পরিচালনা', 'Lecture Video Management')}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {t(
                  'আপলোড করা ক্লাস রেকর্ডিং সরাসরি মোবাইল অ্যাপ ও স্টুডেন্ট পোর্টালে যুক্ত হয়।',
                  'Videos uploaded here are immediately playable on the Student Mobile App and Website.'
                )}
              </p>
            </div>
            {canManageContent && (
              <button
                onClick={() => setShowRecModal(true)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black text-xs font-bold transition-colors"
              >
                <Plus className="w-4 h-4 text-[#FF9933] dark:text-black" />
                <span>{t('নতুন ভিডিও যুক্ত করো', 'Upload Recording')}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {scopedRecordedClasses.map(rc => (
              <div
                key={rc.id}
                className="bg-white dark:bg-[#161616] rounded-3xl border border-neutral-200 dark:border-white/10 overflow-hidden shadow-xs flex flex-col justify-between"
              >
                <div className="relative aspect-video bg-gradient-to-br from-neutral-900 via-neutral-800 to-black">
                  {rc.thumbnail ? (
                    <img src={rc.thumbnail} alt={rc.title} className="w-full h-full object-cover opacity-80" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#FF9933]/30">
                      <Video className="w-12 h-12" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                    <div className="w-10 h-10 rounded-full bg-[#FF9933] text-black flex items-center justify-center font-bold shadow-md">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </div>
                  </div>
                  <span className="absolute bottom-2 right-2 bg-black/80 text-white text-[10px] font-mono tabular-nums px-2 py-0.5 rounded">
                    {rc.durationMinutes} mins
                  </span>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#FF9933] bg-orange-50 dark:bg-orange-950/40 px-2 py-0.5 rounded-md">
                      {rc.chapter}
                    </span>
                    <h4 className="font-bold text-sm text-neutral-900 dark:text-white mt-1 line-clamp-2">
                      {rc.titleBn || rc.title}
                    </h4>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 line-clamp-2">{rc.summaryBn}</p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-neutral-100 dark:border-white/10 text-xs">
                    <span className="text-neutral-400 text-[11px] tabular-nums">{rc.views} Views</span>
                    {canManageContent &&
                      (confirmDeleteKey === `rec:${rc.id}` ? (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={async () => {
                              try {
                                await api.deleteRecordedClass(rc.id);
                                setConfirmDeleteKey(null);
                                triggerToast(t('রেকর্ডিং মুছে ফেলা হয়েছে।', 'Recording deleted.'));
                                onRefreshData?.();
                              } catch (err) {
                                triggerToast(err instanceof Error ? err.message : 'Delete failed');
                              }
                            }}
                            className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold"
                          >
                            {t('নিশ্চিত?', 'Confirm?')}
                          </button>
                          <button
                            onClick={() => setConfirmDeleteKey(null)}
                            className="px-1.5 py-0.5 rounded bg-neutral-200 text-neutral-700 text-[10px] font-bold"
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmDeleteKey(`rec:${rc.id}`)}
                          className="text-neutral-400 hover:text-red-600 transition-colors p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 9. STUDY MATERIALS */}
      {activeTab === 'materials' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white dark:bg-[#161616] p-5 rounded-3xl border border-neutral-200 dark:border-white/10">
            <div>
              <h3 className="font-black text-lg text-neutral-900 dark:text-white">
                {t('নোটস, ফর্মুলা শিট ও হ্যান্ডআউট আপলোড', 'Study Notes & Formula Sheets')}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {t(
                  'এখানে আপলোড করা পিডিএফ সমস্ত শিক্ষার্থী ডাউনলোড করতে পারবে।',
                  'PDFs published here are available for download in Student Website and Mobile App.'
                )}
              </p>
            </div>
            {canUploadMaterial && (
              <button
                onClick={() => setShowMatModal(true)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black text-xs font-bold transition-colors"
              >
                <Plus className="w-4 h-4 text-[#FF9933] dark:text-black" />
                <span>{t('নতুন মেটেরিয়াল আপলোড', 'Upload Material')}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {scopedStudyMaterials.map(mat => (
              <div
                key={mat.id}
                className="bg-white dark:bg-[#161616] p-5 rounded-3xl border border-neutral-200 dark:border-white/10 shadow-xs flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-orange-50 dark:bg-orange-950/40 text-[#FF9933] flex items-center justify-center shrink-0">
                    <FileText className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      {mat.category} · {mat.chapter}
                    </span>
                    <h4 className="font-bold text-sm text-neutral-900 dark:text-white">{mat.titleBn || mat.title}</h4>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 tabular-nums">
                      {mat.fileSize} · {mat.downloadCount} Downloads
                    </p>
                  </div>
                </div>

                {canUploadMaterial &&
                  (confirmDeleteKey === `mat:${mat.id}` ? (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={async () => {
                          try {
                            await api.deleteStudyMaterial(mat.id);
                            setConfirmDeleteKey(null);
                            triggerToast(t('মেটেরিয়াল মুছে ফেলা হয়েছে।', 'Material deleted.'));
                            onRefreshData?.();
                          } catch (err) {
                            triggerToast(err instanceof Error ? err.message : 'Delete failed');
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-[10px] font-bold"
                      >
                        {t('নিশ্চিত?', 'Confirm?')}
                      </button>
                      <button
                        onClick={() => setConfirmDeleteKey(null)}
                        className="px-2 py-1 rounded-lg bg-neutral-200 text-neutral-700 text-[10px] font-bold"
                      >
                        ✕
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmDeleteKey(`mat:${mat.id}`)}
                      className="p-2 text-neutral-400 hover:text-red-600 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 10. TEACHER SELF PROFILE & ASSIGNED SCOPE */}
      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-2 bg-white dark:bg-[#161616] p-6 rounded-3xl border border-neutral-200 dark:border-white/10 space-y-4 text-xs"
          >
            <h3 className="font-black text-lg text-neutral-900 dark:text-white">
              {t('শিক্ষক প্রোফাইল ও পরিচিতি', 'Edit Teacher Profile')}
            </h3>

            <div className="flex flex-wrap items-center gap-4">
              {profAvatar ? (
                <img src={profAvatar} alt={profName} className="w-16 h-16 rounded-2xl object-cover border border-neutral-200" />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-[#FF9933] text-black flex items-center justify-center font-black text-xl">
                  {initials}
                </div>
              )}
              <label className="px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 font-bold cursor-pointer">
                {profUploadingAvatar ? 'Uploading...' : 'Upload Profile Photo'}
                <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-neutral-700 dark:text-neutral-300">Full Name</label>
                <input
                  type="text"
                  required
                  value={profName}
                  onChange={e => setProfName(e.target.value)}
                  className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                />
              </div>
              <div>
                <label className="font-bold text-neutral-700 dark:text-neutral-300">Phone</label>
                <input
                  type="text"
                  value={profPhone}
                  onChange={e => setProfPhone(e.target.value)}
                  className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                />
              </div>
              <div>
                <label className="font-bold text-neutral-700 dark:text-neutral-300">Qualification</label>
                <input
                  type="text"
                  value={profQual}
                  onChange={e => setProfQual(e.target.value)}
                  className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                />
              </div>
              <div>
                <label className="font-bold text-neutral-700 dark:text-neutral-300">Experience</label>
                <input
                  type="text"
                  value={profExp}
                  onChange={e => setProfExp(e.target.value)}
                  className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                />
              </div>
              <div>
                <label className="font-bold text-neutral-700 dark:text-neutral-300">City</label>
                <input
                  type="text"
                  value={profCity}
                  onChange={e => setProfCity(e.target.value)}
                  className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                />
              </div>
              <div>
                <label className="font-bold text-neutral-700 dark:text-neutral-300">Teaching Schedule</label>
                <input
                  type="text"
                  placeholder="e.g. Mon-Sat 6:00 PM - 9:30 PM"
                  value={profSchedule}
                  onChange={e => setProfSchedule(e.target.value)}
                  className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                />
              </div>
            </div>

            <div>
              <label className="font-bold text-neutral-700 dark:text-neutral-300">Subject Specializations (comma separated)</label>
              <input
                type="text"
                value={profSubjects}
                onChange={e => setProfSubjects(e.target.value)}
                className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-neutral-700 dark:text-neutral-300">Bio (English)</label>
                <textarea
                  rows={3}
                  value={profBio}
                  onChange={e => setProfBio(e.target.value)}
                  className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                />
              </div>
              <div>
                <label className="font-bold text-neutral-700 dark:text-neutral-300">পরিচিতি (বাংলা)</label>
                <textarea
                  rows={3}
                  value={profBioBn}
                  onChange={e => setProfBioBn(e.target.value)}
                  className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 rounded-xl bg-[#FF9933] hover:bg-[#ffaa55] text-black font-extrabold disabled:opacity-50"
              >
                {isSubmitting ? 'Saving...' : t('প্রোফাইল সংরক্ষণ করুন', 'Save Profile')}
              </button>
            </div>
          </form>

          {/* Assigned Academic Scope Summary (Read-Only) */}
          <div className="bg-white dark:bg-[#161616] p-6 rounded-3xl border border-neutral-200 dark:border-white/10 space-y-4 text-xs">
            <h4 className="font-black text-sm text-neutral-900 dark:text-white">
              Admin-Assigned Teaching Scope
            </h4>
            <div className="space-y-3">
              <div className="p-3 rounded-2xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-white/10">
                <p className="text-[10px] font-bold uppercase text-neutral-400">Assigned Programs</p>
                <p className="font-bold text-neutral-900 dark:text-white mt-0.5">
                  {user?.assignedProgramIds?.length || scopedProgramIdSet.size} Programs
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-white/10">
                <p className="text-[10px] font-bold uppercase text-neutral-400">Assigned Courses ({scopedCourses.length})</p>
                <ul className="mt-1 space-y-1 text-neutral-700 dark:text-neutral-300">
                  {scopedCourses.map(c => (
                    <li key={c.id} className="flex items-center gap-1.5">
                      <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                      <span className="truncate">{c.title}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="p-3 rounded-2xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-white/10">
                <p className="text-[10px] font-bold uppercase text-neutral-400">Assigned Batches ({scopedBatches.length})</p>
                <ul className="mt-1 space-y-1 text-neutral-700 dark:text-neutral-300">
                  {scopedBatches.map(b => (
                    <li key={b.id} className="flex items-center gap-1.5">
                      <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                      <span className="truncate">{b.name}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="p-3 rounded-2xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-white/10">
                <p className="text-[10px] font-bold uppercase text-neutral-400">Permissions</p>
                <p className="text-[11px] font-mono text-neutral-600 dark:text-neutral-400 mt-1 break-words">
                  {(user?.permissions || []).join(', ') || 'Standard Faculty'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: SCHEDULE LIVE CLASS */}
      {showLiveModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#161616] rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-neutral-200 dark:border-white/10">
            <div className="flex items-center justify-between border-b border-neutral-100 dark:border-white/10 pb-3">
              <h3 className="font-black text-base text-neutral-900 dark:text-white">
                {t('নতুন লাইভ ক্লাস নির্ধারণ করুন', 'Schedule New Live Class')}
              </h3>
              <button onClick={() => setShowLiveModal(false)} className="text-neutral-400 hover:text-black dark:hover:text-white font-bold text-sm">
                ✕
              </button>
            </div>

            <form onSubmit={handleScheduleLiveClass} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-neutral-700 dark:text-neutral-300">Class Title (বাংলা বা English)</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. চলতড়িৎ ও রোধের সমবায় স্পেশাল লাইভ ক্লাস"
                  value={liveTitle}
                  onChange={e => setLiveTitle(e.target.value)}
                  className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-neutral-700 dark:text-neutral-300">Assigned Batch</label>
                  <select
                    value={liveBatchId}
                    onChange={e => setLiveBatchId(e.target.value)}
                    className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                  >
                    {scopedBatches.filter(b => !b.archived).map(b => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-neutral-700 dark:text-neutral-300">Linked Course</label>
                  <select
                    value={liveCourseId}
                    onChange={e => {
                      setLiveCourseId(e.target.value);
                      const mc = scopedCourses.find(c => c.id === e.target.value);
                      if (mc?.subject) setLiveSubject(mc.subject);
                    }}
                    className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                  >
                    <option value="">Optional Course</option>
                    {scopedCourses.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-neutral-700 dark:text-neutral-300">Chapter</label>
                  <input
                    type="text"
                    required
                    value={liveChapter}
                    onChange={e => setLiveChapter(e.target.value)}
                    className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                  />
                </div>
                <div>
                  <label className="font-bold text-neutral-700 dark:text-neutral-300">Topic (Optional)</label>
                  <input
                    type="text"
                    placeholder="Specific topic..."
                    value={liveTopic}
                    onChange={e => setLiveTopic(e.target.value)}
                    className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-neutral-700 dark:text-neutral-300">Subject</label>
                  <select
                    value={liveSubject}
                    onChange={e => setLiveSubject(e.target.value)}
                    className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                  >
                    {(subjects.length > 0
                      ? subjects
                      : [
                          { id: 'sub-phy', name: 'Physics' },
                          { id: 'sub-math', name: 'Mathematics' },
                          { id: 'sub-chem', name: 'Chemistry' }
                        ]
                    ).map(sub => (
                      <option key={sub.id} value={sub.name}>
                        {sub.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-neutral-700 dark:text-neutral-300">Date & Time</label>
                  <input
                    type="datetime-local"
                    value={liveScheduledAt}
                    onChange={e => setLiveScheduledAt(e.target.value)}
                    className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                  />
                </div>
                <div>
                  <label className="font-bold text-neutral-700 dark:text-neutral-300">Duration (Min)</label>
                  <input
                    type="number"
                    value={liveDuration}
                    onChange={e => setLiveDuration(e.target.value)}
                    className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-neutral-700 dark:text-neutral-300">Provider</label>
                  <select
                    value={liveProvider}
                    onChange={e => setLiveProvider(e.target.value as 'google_meet' | 'zoom' | 'youtube_live' | 'custom')}
                    className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                  >
                    <option value="google_meet">Google Meet</option>
                    <option value="zoom">Zoom</option>
                    <option value="youtube_live">YouTube Live</option>
                    <option value="custom">Custom Stream</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-neutral-700 dark:text-neutral-300">Passcode (Optional)</label>
                  <input
                    type="text"
                    placeholder="Meeting passcode"
                    value={livePasscode}
                    onChange={e => setLivePasscode(e.target.value)}
                    className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-neutral-700 dark:text-neutral-300">Meeting / Stream URL</label>
                <input
                  type="url"
                  required
                  value={liveMeetUrl}
                  onChange={e => setLiveMeetUrl(e.target.value)}
                  className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                />
              </div>

              <div>
                <label className="font-bold text-neutral-700 dark:text-neutral-300">Join Notes (Optional)</label>
                <input
                  type="text"
                  placeholder="Keep notebook & formula sheet ready..."
                  value={liveJoinNotes}
                  onChange={e => setLiveJoinNotes(e.target.value)}
                  className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                />
              </div>

              <label className="flex items-center gap-2 font-bold text-neutral-700 dark:text-neutral-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={liveReminder}
                  onChange={e => setLiveReminder(e.target.checked)}
                  className="rounded text-[#FF9933]"
                />
                <span>Send automatic student notification & reminder</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowLiveModal(false)} className="px-4 py-2 rounded-xl text-neutral-600 dark:text-neutral-300">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-[#FF9933] text-black font-bold hover:bg-[#ffaa55]"
                >
                  {isSubmitting ? 'Scheduling...' : 'Schedule & Broadcast'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 1B: ATTACH RECORDING TO LIVE CLASS */}
      {recordingTargetLiveClass && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#161616] rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-neutral-200 dark:border-white/10">
            <div className="flex items-center justify-between border-b border-neutral-100 dark:border-white/10 pb-3">
              <h3 className="font-black text-base text-neutral-900 dark:text-white">
                {t('লাইভ ক্লাস রেকর্ডিং সংযুক্ত করুন', 'Attach Recording to Live Class')}
              </h3>
              <button
                onClick={() => setRecordingTargetLiveClass(null)}
                className="text-neutral-400 hover:text-black dark:hover:text-white font-bold text-sm"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleAttachRecordingSubmit} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-neutral-700 dark:text-neutral-300">Recording Title</label>
                <input
                  type="text"
                  required
                  value={attachRecTitle}
                  onChange={e => setAttachRecTitle(e.target.value)}
                  className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-neutral-700 dark:text-neutral-300">Course</label>
                  <select
                    value={attachRecCourseId}
                    onChange={e => setAttachRecCourseId(e.target.value)}
                    className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                  >
                    <option value="">General</option>
                    {scopedCourses.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-neutral-700 dark:text-neutral-300">Duration (Min)</label>
                  <input
                    type="number"
                    value={attachRecDuration}
                    onChange={e => setAttachRecDuration(e.target.value)}
                    className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold text-neutral-700 dark:text-neutral-300">Recording Video URL or Upload</label>
                <div className="flex gap-2 mt-1">
                  <input
                    type="text"
                    required
                    placeholder="https://... or /api/uploads/..."
                    value={attachRecUrl}
                    onChange={e => setAttachRecUrl(e.target.value)}
                    className="flex-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900 font-mono"
                  />
                  <label className="px-3 py-2 rounded-xl bg-neutral-900 text-white font-bold cursor-pointer shrink-0">
                    {attachRecUploading ? '...' : 'Upload'}
                    <input type="file" accept="video/mp4,video/webm,.mp4,.webm" onChange={handleAttachRecordingFile} className="hidden" />
                  </label>
                </div>
              </div>
              <div>
                <label className="font-bold text-neutral-700 dark:text-neutral-300">Session Summary (Optional)</label>
                <textarea
                  rows={2}
                  value={attachRecSummary}
                  onChange={e => setAttachRecSummary(e.target.value)}
                  className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setRecordingTargetLiveClass(null)} className="px-4 py-2 rounded-xl text-neutral-500">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || attachRecUploading}
                  className="px-5 py-2 rounded-xl bg-[#FF9933] text-black font-extrabold"
                >
                  {isSubmitting ? 'Saving...' : 'Attach & Publish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: UPLOAD RECORDING */}
      {showRecModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#161616] rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-neutral-200 dark:border-white/10">
            <div className="flex items-center justify-between border-b border-neutral-100 dark:border-white/10 pb-3">
              <h3 className="font-black text-base text-neutral-900 dark:text-white">
                {t('নতুন ক্লাস রেকর্ডিং আপলোড করুন', 'Upload Recorded Lecture')}
              </h3>
              <button onClick={() => setShowRecModal(false)} className="text-neutral-400 hover:text-black dark:hover:text-white font-bold text-sm">
                ✕
              </button>
            </div>

            <form onSubmit={handleUploadRecording} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-neutral-700 dark:text-neutral-300">Lecture Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. ওহমের সূত্র ও তুল্য রোধ নির্ণয় - পার্ট ১"
                  value={recTitle}
                  onChange={e => setRecTitle(e.target.value)}
                  className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-neutral-700 dark:text-neutral-300">Course</label>
                  <select
                    value={recCourseId}
                    onChange={e => {
                      const nextId = e.target.value;
                      setRecCourseId(nextId);
                      const matched = courses.find(c => c.id === nextId);
                      if (matched?.subject) setRecSubject(matched.subject);
                    }}
                    className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                  >
                    <option value="">Select Course</option>
                    {scopedCourses.filter(c => !c.archived).map(c => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-neutral-700 dark:text-neutral-300">Subject</label>
                  <select
                    value={recSubject}
                    onChange={e => setRecSubject(e.target.value)}
                    className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                  >
                    {(subjects.length > 0
                      ? subjects
                      : [
                          { id: 'sub-phy', name: 'Physics' },
                          { id: 'sub-math', name: 'Mathematics' },
                          { id: 'sub-chem', name: 'Chemistry' }
                        ]
                    ).map(sub => (
                      <option key={sub.id} value={sub.name}>
                        {sub.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-neutral-700 dark:text-neutral-300">Chapter</label>
                  <input
                    type="text"
                    required
                    value={recChapter}
                    onChange={e => setRecChapter(e.target.value)}
                    className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                  />
                </div>
                <div>
                  <label className="font-bold text-neutral-700 dark:text-neutral-300">Duration (Minutes)</label>
                  <input
                    type="number"
                    value={recDuration}
                    onChange={e => setRecDuration(e.target.value)}
                    className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-neutral-700 dark:text-neutral-300">Video Stream URL</label>
                <input
                  type="url"
                  required
                  placeholder="https://..."
                  value={recVideoUrl}
                  onChange={e => setRecVideoUrl(e.target.value)}
                  className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                />
              </div>

              <div>
                <label className="font-bold text-neutral-700 dark:text-neutral-300">Lecture Summary & Notes</label>
                <textarea
                  rows={2}
                  value={recSummary}
                  onChange={e => setRecSummary(e.target.value)}
                  placeholder="Summary of topics covered..."
                  className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowRecModal(false)} className="px-4 py-2 rounded-xl text-neutral-600 dark:text-neutral-300">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black font-bold"
                >
                  {isSubmitting ? 'Uploading...' : 'Publish Video'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: UPLOAD MATERIAL */}
      {showMatModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#161616] rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-neutral-200 dark:border-white/10">
            <div className="flex items-center justify-between border-b border-neutral-100 dark:border-white/10 pb-3">
              <h3 className="font-black text-base text-neutral-900 dark:text-white">
                {t('স্টাডি মেটেরিয়াল বা ফর্মুলা শিট যোগ করুন', 'Add Study Material')}
              </h3>
              <button onClick={() => setShowMatModal(false)} className="text-neutral-400 hover:text-black dark:hover:text-white font-bold text-sm">
                ✕
              </button>
            </div>

            <form onSubmit={handleUploadMaterial} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-neutral-700 dark:text-neutral-300">Material Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. চলতড়িৎ হ্যান্ডরিটেন ফর্মুলা শিট"
                  value={matTitle}
                  onChange={e => setMatTitle(e.target.value)}
                  className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-neutral-700 dark:text-neutral-300">Linked Course (Optional)</label>
                  <select
                    value={matCourseId}
                    onChange={e => {
                      const nextId = e.target.value;
                      setMatCourseId(nextId);
                      const matched = courses.find(c => c.id === nextId);
                      if (matched?.subject) setMatSubject(matched.subject);
                    }}
                    className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                  >
                    <option value="">General / All</option>
                    {scopedCourses.filter(c => !c.archived).map(c => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-neutral-700 dark:text-neutral-300">Subject</label>
                  <select
                    value={matSubject}
                    onChange={e => setMatSubject(e.target.value)}
                    className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                  >
                    {(subjects.length > 0
                      ? subjects
                      : [
                          { id: 'sub-phy', name: 'Physics' },
                          { id: 'sub-math', name: 'Mathematics' },
                          { id: 'sub-chem', name: 'Chemistry' }
                        ]
                    ).map(sub => (
                      <option key={sub.id} value={sub.name}>
                        {sub.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-neutral-700 dark:text-neutral-300">Chapter</label>
                  <input
                    type="text"
                    required
                    value={matChapter}
                    onChange={e => setMatChapter(e.target.value)}
                    className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                  />
                </div>
                <div>
                  <label className="font-bold text-neutral-700 dark:text-neutral-300">Category</label>
                  <select
                    value={matCategory}
                    onChange={e => setMatCategory(e.target.value as MaterialCategory)}
                    className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                  >
                    <option value="formula_sheet">Formula Sheet</option>
                    <option value="notes">Class Notes</option>
                    <option value="pyq">PYQ Solutions</option>
                    <option value="worksheet">Practice Worksheet</option>
                    <option value="revision">Revision Material</option>
                    <option value="question_paper">Question Paper</option>
                    <option value="image">Diagram / Image</option>
                    <option value="document">Reference Document</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-neutral-700 dark:text-neutral-300">Access Rule</label>
                  <select
                    value={matAccessRule}
                    onChange={e => setMatAccessRule(e.target.value as AccessRule)}
                    className="w-full mt-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900"
                  >
                    <option value="enrolled">Enrolled Students</option>
                    <option value="public">Public (All Visitors)</option>
                    <option value="preview">Free Preview</option>
                    <option value="course">Course Only</option>
                    <option value="batch">Batch Only</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="font-bold text-neutral-700 dark:text-neutral-300">
                    {t('পিডিএফ আপলোড অথবা লিংক দিন', 'Upload PDF / Notes File or Enter URL')}
                  </label>
                  <label className="flex items-center gap-1.5 text-[11px] font-bold text-neutral-700 dark:text-neutral-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={matProtected}
                      onChange={e => setMatProtected(e.target.checked)}
                      className="rounded text-[#FF9933]"
                    />
                    <span>{t('সুরক্ষিত (Signed Token)', 'Protected (Signed Token)')}</span>
                  </label>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <label className="px-3.5 py-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 text-neutral-800 dark:text-neutral-200 font-bold cursor-pointer text-center border border-neutral-300 dark:border-white/15 shrink-0">
                    {matUploading ? t('আপলোড হচ্ছে...', 'Uploading...') : t('ফাইল নির্বাচন করুন', 'Choose File')}
                    <input
                      type="file"
                      accept=".pdf,.txt,.doc,.docx,.png,.jpg"
                      onChange={handleMaterialFileSelect}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    placeholder="https://... or uploaded asset path"
                    value={matDownloadUrl}
                    onChange={e => setMatDownloadUrl(e.target.value)}
                    className="flex-1 p-2.5 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900 font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowMatModal(false)} className="px-4 py-2 rounded-xl text-neutral-600 dark:text-neutral-300">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || matUploading}
                  className="px-5 py-2 rounded-xl bg-[#FF9933] text-black font-bold hover:bg-[#ffaa55] disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving...' : 'Publish Material'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* STUDENT PREVIEW SIMULATION OVERLAY */}
      {previewCourseId && (
        <div className="fixed inset-0 z-50 bg-neutral-950/90 overflow-y-auto p-3 sm:p-6">
          <div className="max-w-7xl mx-auto">
            <CourseExperienceView courseId={previewCourseId} mode="preview" onBack={() => setPreviewCourseId(null)} />
          </div>
        </div>
      )}
    </div>
  );
};
