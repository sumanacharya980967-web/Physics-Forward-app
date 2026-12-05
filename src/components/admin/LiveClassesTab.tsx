import React, { useState, useEffect, useMemo } from 'react';
import {
  AcademicCalendarEvent,
  AcademicTopic,
  Batch,
  Board,
  ClassLevel,
  Course,
  LiveClass,
  LiveClassLifecycleStatus,
  LiveProviderStatus,
  Medium,
  Program,
  PublicationStatus,
  RecordedClass,
  RecordingWorkflowStatus,
  ScheduleConflictWarning,
  Subject,
  User
} from '../../types';
import { api } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import {
  COMMON_TIMEZONES,
  formatDateOnlyInTz,
  formatDateTimeInTz,
  formatTimeOnlyInTz,
  getBrowserTimezone,
  splitIsoToLocalDateTimeInTz,
  utcIsoFromDateTimeInTz
} from '../../utils/time';
import { LiveClassDetailModal } from '../student/LiveClassDetailModal';
import {
  Video,
  Play,
  Plus,
  Trash2,
  Edit2,
  Clock,
  Users,
  CheckCircle2,
  Search,
  Radio,
  Film,
  X,
  Calendar,
  AlertTriangle,
  Settings,
  Copy,
  Archive,
  Upload,
  Ban,
  Eye,
  FileText
} from 'lucide-react';

interface LiveClassesTabProps {
  liveClasses: LiveClass[];
  recordedClasses: RecordedClass[];
  batches: Batch[];
  courses: Course[];
  programs?: Program[];
  boards?: Board[];
  classes?: ClassLevel[];
  onRefreshData?: () => void;
}

export const LiveClassesTab: React.FC<LiveClassesTabProps> = ({
  liveClasses = [],
  recordedClasses = [],
  batches = [],
  courses = [],
  programs = [],
  boards = [],
  classes = [],
  onRefreshData
}) => {
  const { t, lang } = useLanguage();
  const [sectionMode, setSectionMode] = useState<'live' | 'recorded'>('live');
  const [viewLayout, setViewLayout] = useState<'list' | 'calendar'>('list');
  const [displayTz, setDisplayTz] = useState<string>(getBrowserTimezone() || 'Asia/Kolkata');

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [teachers, setTeachers] = useState<User[]>([]);
  const [topics, setTopics] = useState<AcademicTopic[]>([]);
  const [mediums, setMediums] = useState<Medium[]>([]);
  const [providers, setProviders] = useState<LiveProviderStatus[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<AcademicCalendarEvent[]>([]);

  // Live Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [teacherFilter, setTeacherFilter] = useState('all');
  const [programFilter, setProgramFilter] = useState('all');
  const [courseFilter, setCourseFilter] = useState('all');
  const [batchFilter, setBatchFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Recorded Filters
  const [recCourseFilter, setRecCourseFilter] = useState('all');
  const [recBatchFilter, setRecBatchFilter] = useState('all');
  const [recChapterFilter, setRecChapterFilter] = useState('all');
  const [recTeacherFilter, setRecTeacherFilter] = useState('all');
  const [recStatusFilter, setRecStatusFilter] = useState('all');

  // Detail & Provider Drawer State
  const [detailClass, setDetailClass] = useState<LiveClass | null>(null);
  const [showProviderDrawer, setShowProviderDrawer] = useState(false);
  const [editingProvider, setEditingProvider] = useState<LiveProviderStatus['provider']>('google_meet');
  const [provEnabled, setProvEnabled] = useState(true);
  const [provEmail, setProvEmail] = useState('');
  const [provTimezone, setProvTimezone] = useState('Asia/Kolkata');
  const [provJoinWindow, setProvJoinWindow] = useState('15');
  const [provReminderLead, setProvReminderLead] = useState('15');
  const [provApiKey, setProvApiKey] = useState('');
  const [provApiSecret, setProvApiSecret] = useState('');
  const [savingProvider, setSavingProvider] = useState(false);

  // Live Class Modal Form (Create & Edit)
  const [showLiveModal, setShowLiveModal] = useState(false);
  const [editingLiveId, setEditingLiveId] = useState<string | null>(null);
  const [liveTitle, setLiveTitle] = useState('');
  const [liveTitleBn, setLiveTitleBn] = useState('');
  const [liveDesc, setLiveDesc] = useState('');
  const [liveClassNotes, setLiveClassNotes] = useState('');
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [teacherName, setTeacherName] = useState('Subrata Acharya, M.Sc.');
  const [selectedBoardId, setSelectedBoardId] = useState('');
  const [selectedMediumId, setSelectedMediumId] = useState('');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedProgramId, setSelectedProgramId] = useState('');
  const [selectedBatchId, setSelectedBatchId] = useState(batches[0]?.id || '');
  const [selectedCourseId, setSelectedCourseId] = useState(courses[0]?.id || '');
  const [selectedTopicId, setSelectedTopicId] = useState('');
  const [liveSubject, setLiveSubject] = useState('Physics');
  const [chapter, setChapter] = useState('Current Electricity');
  const [chapterBn, setChapterBn] = useState('চলতড়িৎ');
  const [scheduledDate, setScheduledDate] = useState(new Date().toISOString().split('T')[0]);
  const [scheduledTime, setScheduledTime] = useState('19:00');
  const [liveTimezone, setLiveTimezone] = useState('Asia/Kolkata');
  const [durationMinutes, setDurationMinutes] = useState('90');
  const [joinWindowBefore, setJoinWindowBefore] = useState('15');
  const [provider, setProvider] = useState<'google_meet' | 'zoom' | 'youtube_live' | 'custom'>('google_meet');
  const [meetUrl, setMeetUrl] = useState('https://meet.google.com/pfd-physics-lecture');
  const [meetingPasscode, setMeetingPasscode] = useState('');
  const [joinNotes, setJoinNotes] = useState('');
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [reminderMinutesBefore, setReminderMinutesBefore] = useState('15');
  const [publicationStatus, setPublicationStatus] = useState<PublicationStatus>('published');
  const [conflictWarnings, setConflictWarnings] = useState<ScheduleConflictWarning[]>([]);

  // Reschedule / Cancel / Notes Modals
  const [rescheduleTarget, setRescheduleTarget] = useState<LiveClass | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [rescheduleDuration, setRescheduleDuration] = useState('90');
  const [rescheduleTz, setRescheduleTz] = useState('Asia/Kolkata');
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [rescheduleConflicts, setRescheduleConflicts] = useState<ScheduleConflictWarning[]>([]);

  const [cancelTarget, setCancelTarget] = useState<LiveClass | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Attach Recording Modal State
  const [attachTarget, setAttachTarget] = useState<LiveClass | null>(null);
  const [attachUrl, setAttachUrl] = useState('');
  const [attachTitle, setAttachTitle] = useState('');
  const [attachDuration, setAttachDuration] = useState('60');
  const [attachSummary, setAttachSummary] = useState('');
  const [attachStatus, setAttachStatus] = useState<RecordingWorkflowStatus>('published');
  const [attachCaptionsUrl, setAttachCaptionsUrl] = useState('');
  const [attachTranscript, setAttachTranscript] = useState('');
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [attaching, setAttaching] = useState(false);

  // Recorded Video Modal Form (Create & Edit)
  const [showRecModal, setShowRecModal] = useState(false);
  const [editingRecId, setEditingRecId] = useState<string | null>(null);
  const [recTitle, setRecTitle] = useState('');
  const [recTitleBn, setRecTitleBn] = useState('');
  const [recSubject, setRecSubject] = useState('Physics');
  const [recCourseId, setRecCourseId] = useState(courses[0]?.id || '');
  const [recBatchId, setRecBatchId] = useState('');
  const [recTopicId, setRecTopicId] = useState('');
  const [recTeacherId, setRecTeacherId] = useState('');
  const [recChapter, setRecChapter] = useState('Optics');
  const [recChapterBn, setRecChapterBn] = useState('আলো');
  const [recVideoUrl, setRecVideoUrl] = useState('');
  const [recThumbnail, setRecThumbnail] = useState('');
  const [recDuration, setRecDuration] = useState('60');
  const [recStatus, setRecStatus] = useState<RecordingWorkflowStatus>('published');
  const [recAccessRule, setRecAccessRule] = useState<RecordedClass['accessRule']>('course');
  const [recCaptionsUrl, setRecCaptionsUrl] = useState('');
  const [recTranscript, setRecTranscript] = useState('');
  const [recSummaryBn, setRecSummaryBn] = useState('');
  const [uploadingThumb, setUploadingThumb] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const loadMetadata = async () => {
    api.getSubjects().then(setSubjects).catch(console.warn);
    api.getTeachers().then(setTeachers).catch(console.warn);
    api.getTopics().then(setTopics).catch(console.warn);
    api.getMediums().then(setMediums).catch(console.warn);
    api.getLiveProviders().then(list => {
      setProviders(list);
      if (list[0]) selectProviderForEdit(list[0]);
    }).catch(console.warn);
    api.getCalendarEvents().then(setCalendarEvents).catch(console.warn);
  };

  useEffect(() => {
    loadMetadata();
  }, [liveClasses.length]);

  const selectProviderForEdit = (p: LiveProviderStatus) => {
    setEditingProvider(p.provider);
    setProvEnabled(p.enabled);
    setProvEmail(p.accountEmail || '');
    setProvTimezone(p.defaultTimezone || 'Asia/Kolkata');
    setProvJoinWindow(String(p.joinWindowMinutesBefore || 15));
    setProvReminderLead(String(p.defaultReminderLeadMinutes || 15));
    setProvApiKey('');
    setProvApiSecret('');
  };

  // Real-time conflict check in Schedule/Edit modal
  useEffect(() => {
    if (!showLiveModal || !scheduledDate || !scheduledTime) {
      setConflictWarnings([]);
      return;
    }
    const scheduledIso = utcIsoFromDateTimeInTz(scheduledDate, scheduledTime, liveTimezone);
    const timer = setTimeout(() => {
      api
        .checkLiveClassConflicts({
          id: editingLiveId || undefined,
          teacherId: selectedTeacherId || undefined,
          batchId: selectedBatchId || undefined,
          courseId: selectedCourseId || undefined,
          scheduledAt: scheduledIso,
          durationMinutes: parseInt(durationMinutes, 10) || 90
        })
        .then(res => setConflictWarnings(res.warnings || []))
        .catch(() => setConflictWarnings([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [
    showLiveModal,
    editingLiveId,
    selectedTeacherId,
    selectedBatchId,
    selectedCourseId,
    scheduledDate,
    scheduledTime,
    liveTimezone,
    durationMinutes
  ]);

  // Real-time conflict check in Reschedule modal
  useEffect(() => {
    if (!rescheduleTarget || !rescheduleDate || !rescheduleTime) {
      setRescheduleConflicts([]);
      return;
    }
    const scheduledIso = utcIsoFromDateTimeInTz(rescheduleDate, rescheduleTime, rescheduleTz);
    const timer = setTimeout(() => {
      api
        .checkLiveClassConflicts({
          id: rescheduleTarget.id,
          teacherId: rescheduleTarget.teacherId,
          batchId: rescheduleTarget.batchId,
          courseId: rescheduleTarget.courseId,
          scheduledAt: scheduledIso,
          durationMinutes: parseInt(rescheduleDuration, 10) || rescheduleTarget.durationMinutes
        })
        .then(res => setRescheduleConflicts(res.warnings || []))
        .catch(() => setRescheduleConflicts([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [rescheduleTarget, rescheduleDate, rescheduleTime, rescheduleTz, rescheduleDuration]);

  // Dynamic KPIs
  const kpis = useMemo(() => {
    const todayLocal = splitIsoToLocalDateTimeInTz(new Date().toISOString(), displayTz).date;
    let liveToday = 0;
    let upcoming = 0;
    let completed = 0;
    let cancelled = 0;
    liveClasses.forEach(lc => {
      const eff = lc.effectiveStatus || lc.lifecycleStatus || lc.status;
      if (eff === 'archived') return;
      const clsDate = splitIsoToLocalDateTimeInTz(lc.scheduledStartTime || lc.scheduledAt, displayTz).date;
      if (clsDate === todayLocal && eff !== 'cancelled') liveToday++;
      if (eff === 'live' || eff === 'published' || eff === 'scheduled' || eff === 'rescheduled') upcoming++;
      if (eff === 'completed') completed++;
      if (eff === 'cancelled') cancelled++;
    });
    const pendingRecs = recordedClasses.filter(r =>
      ['processing', 'draft', 'submitted'].includes(r.recordingStatus || 'published')
    ).length;
    const publishedRecs = recordedClasses.filter(r => (r.recordingStatus || 'published') === 'published').length;
    return { liveToday, upcoming, completed, cancelled, pendingRecs, publishedRecs };
  }, [liveClasses, recordedClasses, displayTz]);

  const openCreateLive = () => {
    const defaultBatch = batches[0];
    const nowParts = splitIsoToLocalDateTimeInTz(new Date(Date.now() + 3600000).toISOString(), 'Asia/Kolkata');
    setEditingLiveId(null);
    setLiveTitle('');
    setLiveTitleBn('');
    setLiveDesc('');
    setLiveClassNotes('');
    setSelectedTeacherId(defaultBatch?.teacherId || teachers[0]?.id || '');
    setTeacherName(defaultBatch?.teacherName || teachers[0]?.name || 'Subrata Acharya, M.Sc.');
    setSelectedBoardId(defaultBatch?.boardId || '');
    setSelectedMediumId(defaultBatch?.mediumId || '');
    setSelectedClassId(defaultBatch?.classId || '');
    setSelectedProgramId(defaultBatch?.programId || '');
    setSelectedBatchId(defaultBatch?.id || '');
    setSelectedCourseId(defaultBatch?.courseId || courses[0]?.id || '');
    setSelectedTopicId('');
    setLiveSubject('Physics');
    setChapter('Current Electricity');
    setChapterBn('চলতড়িৎ');
    setScheduledDate(nowParts.date);
    setScheduledTime('19:00');
    setLiveTimezone('Asia/Kolkata');
    setDurationMinutes('90');
    setJoinWindowBefore('15');
    setProvider('google_meet');
    setMeetUrl(defaultBatch?.meetUrl || 'https://meet.google.com/pfd-physics-lecture');
    setMeetingPasscode('');
    setJoinNotes('');
    setReminderEnabled(true);
    setReminderMinutesBefore('15');
    setPublicationStatus('published');
    setShowLiveModal(true);
  };

  const openEditLive = (lc: LiveClass) => {
    const tz = lc.timezone || 'Asia/Kolkata';
    const parts = splitIsoToLocalDateTimeInTz(lc.scheduledStartTime || lc.scheduledAt, tz);
    setEditingLiveId(lc.id);
    setLiveTitle(lc.title);
    setLiveTitleBn(lc.titleBn || lc.title);
    setLiveDesc(lc.description || '');
    setLiveClassNotes(lc.classNotes || '');
    setSelectedTeacherId(lc.teacherId || '');
    setTeacherName(lc.teacherName);
    setSelectedBoardId(lc.boardId || '');
    setSelectedMediumId(lc.mediumId || '');
    setSelectedClassId(lc.classId || '');
    setSelectedProgramId(lc.programId || '');
    setSelectedBatchId(lc.batchId || batches[0]?.id || '');
    setSelectedCourseId(lc.courseId || '');
    setSelectedTopicId(lc.topicId || '');
    setLiveSubject(lc.subject || 'Physics');
    setChapter(lc.chapter || '');
    setChapterBn(lc.chapterBn || lc.chapter || '');
    setScheduledDate(parts.date);
    setScheduledTime(parts.time);
    setLiveTimezone(tz);
    setDurationMinutes(String(lc.durationMinutes || 90));
    setJoinWindowBefore(String(lc.joinWindowMinutesBefore ?? 15));
    setProvider(lc.provider || 'google_meet');
    setMeetUrl(lc.meetUrl || '');
    setMeetingPasscode(lc.meetingPasscode || '');
    setJoinNotes(lc.joinNotes || '');
    setReminderEnabled(lc.reminderEnabled !== false);
    setReminderMinutesBefore(String(lc.reminderMinutesBefore ?? 15));
    setPublicationStatus(lc.publicationStatus || 'published');
    setShowLiveModal(true);
  };

  const handleScheduleLive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveTitle || !meetUrl) return;
    try {
      const targetBatchId = selectedBatchId || batches[0]?.id || '';
      const matchedBatch = batches.find(b => b.id === targetBatchId);
      const scheduledDateTime = utcIsoFromDateTimeInTz(scheduledDate, scheduledTime, liveTimezone);
      await api.createLiveClass({
        ...(editingLiveId ? { id: editingLiveId } : {}),
        title: liveTitle,
        titleBn: liveTitleBn || liveTitle,
        description: liveDesc || undefined,
        classNotes: liveClassNotes || undefined,
        teacherId: selectedTeacherId || matchedBatch?.teacherId || undefined,
        teacherName,
        boardId: selectedBoardId || matchedBatch?.boardId || undefined,
        mediumId: selectedMediumId || matchedBatch?.mediumId || undefined,
        classId: selectedClassId || matchedBatch?.classId || undefined,
        programId: selectedProgramId || matchedBatch?.programId || undefined,
        batchId: targetBatchId,
        courseId: selectedCourseId || matchedBatch?.courseId || undefined,
        topicId: selectedTopicId || undefined,
        subject: liveSubject || 'Physics',
        chapter,
        chapterBn: chapterBn || chapter,
        scheduledAt: scheduledDateTime,
        timezone: liveTimezone,
        durationMinutes: parseInt(durationMinutes, 10) || 90,
        joinWindowMinutesBefore: parseInt(joinWindowBefore, 10) || 15,
        provider,
        meetUrl,
        meetingPasscode: meetingPasscode.trim() || undefined,
        joinNotes: joinNotes.trim() || undefined,
        reminderEnabled,
        reminderMinutesBefore: parseInt(reminderMinutesBefore, 10) || 15,
        publicationStatus,
        lifecycleStatus: publicationStatus === 'draft' ? 'draft' : undefined
      });
      setShowLiveModal(false);
      setEditingLiveId(null);
      onRefreshData?.();
      api.getCalendarEvents().then(setCalendarEvents).catch(() => {});
      showToast(
        editingLiveId
          ? t('লাইভ ক্লাস আপডেট হয়েছে!', 'Live class updated!')
          : t('লাইভ ক্লাস শিডিউল করা হয়েছে!', 'Live class scheduled!')
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('লাইভ ক্লাস সংরক্ষণে ত্রুটি', 'Failed to save live class'));
    }
  };

  const handleLifecycleAction = async (
    lc: LiveClass,
    action: 'publish' | 'unpublish' | 'start' | 'complete' | 'archive' | 'duplicate'
  ) => {
    try {
      await api.transitionLiveClassLifecycle(lc.id, { action });
      onRefreshData?.();
      api.getCalendarEvents().then(setCalendarEvents).catch(() => {});
      showToast(t(`ক্লাস স্ট্যাটাস আপডেট (${action}) সম্পন্ন হয়েছে।`, `Live class action "${action}" completed.`));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed');
    }
  };

  const openReschedule = (lc: LiveClass) => {
    const tz = lc.timezone || displayTz || 'Asia/Kolkata';
    const parts = splitIsoToLocalDateTimeInTz(lc.scheduledStartTime || lc.scheduledAt, tz);
    setRescheduleTarget(lc);
    setRescheduleDate(parts.date);
    setRescheduleTime(parts.time);
    setRescheduleDuration(String(lc.durationMinutes || 90));
    setRescheduleTz(tz);
    setRescheduleReason('');
  };

  const handleSubmitReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    try {
      const nextIso = utcIsoFromDateTimeInTz(rescheduleDate, rescheduleTime, rescheduleTz);
      await api.transitionLiveClassLifecycle(rescheduleTarget.id, {
        action: 'reschedule',
        scheduledAt: nextIso,
        durationMinutes: parseInt(rescheduleDuration, 10) || rescheduleTarget.durationMinutes,
        timezone: rescheduleTz,
        reason: rescheduleReason.trim() || undefined
      });
      setRescheduleTarget(null);
      onRefreshData?.();
      api.getCalendarEvents().then(setCalendarEvents).catch(() => {});
      showToast(t('সময়সূচী সফলভাবে পরিবর্তন হয়েছে!', 'Live class rescheduled & students notified!'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Reschedule failed');
    }
  };

  const handleSubmitCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    try {
      await api.transitionLiveClassLifecycle(cancelTarget.id, {
        action: 'cancel',
        reason: cancelReason.trim() || 'Session cancelled by administration'
      });
      setCancelTarget(null);
      setCancelReason('');
      onRefreshData?.();
      api.getCalendarEvents().then(setCalendarEvents).catch(() => {});
      showToast(t('ক্লাস বাতিল করা হয়েছে এবং শিক্ষার্থীদের জানানো হয়েছে।', 'Class cancelled & students notified.'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Cancel failed');
    }
  };

  const openAttachRecording = (lc: LiveClass) => {
    setAttachTarget(lc);
    setAttachUrl(lc.recordingUrl || '');
    setAttachTitle(`${lc.title} (Recording)`);
    setAttachDuration(String(lc.durationMinutes || 60));
    setAttachSummary('');
    setAttachStatus('published');
    setAttachCaptionsUrl('');
    setAttachTranscript('');
  };

  const handleUploadAttachVideo = async (file: File) => {
    setUploadingVideo(true);
    try {
      const res = await api.uploadFile(file, {
        visibility: 'protected',
        courseId: attachTarget?.courseId
      });
      setAttachUrl(res.asset.url);
      showToast(t('ভিডিও আপলোড সম্পন্ন!', 'Video uploaded to central storage!'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleAttachRecording = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!attachTarget) return;
    if (attachStatus !== 'processing' && !attachUrl.trim()) {
      showToast(t('ভিডিও URL বা ফাইল আপলোড দিন।', 'Provide video URL or set status to Processing.'));
      return;
    }
    setAttaching(true);
    try {
      await api.attachLiveClassRecording(attachTarget.id, {
        videoUrl: attachUrl.trim() || undefined,
        title: attachTitle.trim() || undefined,
        durationMinutes: parseInt(attachDuration, 10) || attachTarget.durationMinutes,
        summaryBn: attachSummary.trim() || undefined,
        courseId: attachTarget.courseId,
        recordingStatus: attachStatus,
        captionsUrl: attachCaptionsUrl.trim() || undefined,
        transcriptText: attachTranscript.trim() || undefined
      });
      setAttachTarget(null);
      onRefreshData?.();
      showToast(t('রেকর্ডিং সংরক্ষিত হয়েছে!', 'Recording saved!'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('রেকর্ডিং যুক্ত করতে ত্রুটি', 'Failed to attach recording'));
    } finally {
      setAttaching(false);
    }
  };

  const handleDeleteLive = async (id: string) => {
    try {
      await api.deleteLiveClass(id);
      setConfirmDeleteId(null);
      onRefreshData?.();
      showToast(t('লাইভ ক্লাস মুছে ফেলা হয়েছে।', 'Live class deleted.'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const openCreateRecorded = () => {
    setEditingRecId(null);
    setRecTitle('');
    setRecTitleBn('');
    setRecSubject('Physics');
    setRecCourseId(courses[0]?.id || '');
    setRecBatchId('');
    setRecTopicId('');
    setRecTeacherId(teachers[0]?.id || '');
    setRecChapter('Optics');
    setRecChapterBn('আলো');
    setRecVideoUrl('');
    setRecThumbnail('');
    setRecDuration('60');
    setRecStatus('published');
    setRecAccessRule('course');
    setRecCaptionsUrl('');
    setRecTranscript('');
    setRecSummaryBn('');
    setShowRecModal(true);
  };

  const openEditRecorded = (rc: RecordedClass) => {
    setEditingRecId(rc.id);
    setRecTitle(rc.title);
    setRecTitleBn(rc.titleBn || rc.title);
    setRecSubject(rc.subject || 'Physics');
    setRecCourseId(rc.courseId || '');
    setRecBatchId(rc.batchId || '');
    setRecTopicId(rc.topicId || '');
    setRecTeacherId(rc.teacherId || '');
    setRecChapter(rc.chapter || '');
    setRecChapterBn(rc.chapterBn || rc.chapter || '');
    setRecVideoUrl(rc.videoUrl && rc.videoUrl !== '__SIGNED_REQUIRED__' ? rc.videoUrl : '');
    setRecThumbnail(rc.thumbnail || '');
    setRecDuration(String(rc.durationMinutes || 60));
    setRecStatus(rc.recordingStatus || 'published');
    setRecAccessRule(rc.accessRule || 'course');
    setRecCaptionsUrl(rc.captionsUrl || '');
    setRecTranscript(rc.transcriptText || '');
    setRecSummaryBn(rc.summaryBn || '');
    setShowRecModal(true);
  };

  const handleAddRecorded = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recTitle) return;
    try {
      const matchedCourse = courses.find(c => c.id === recCourseId);
      const matchedTeacher = teachers.find(tch => tch.id === recTeacherId);
      await api.addRecordedClass({
        ...(editingRecId ? { id: editingRecId } : {}),
        title: recTitle,
        titleBn: recTitleBn || recTitle,
        programId: matchedCourse?.programId,
        courseId: recCourseId || undefined,
        batchId: recBatchId || undefined,
        topicId: recTopicId || undefined,
        teacherId: recTeacherId || undefined,
        teacherName: matchedTeacher?.name,
        subject: recSubject || matchedCourse?.subject || 'Physics',
        chapter: recChapter,
        chapterBn: recChapterBn || recChapter,
        durationMinutes: parseInt(recDuration, 10) || 60,
        videoUrl: recVideoUrl || undefined,
        thumbnail: recThumbnail,
        recordingStatus: recStatus,
        accessRule: recAccessRule,
        captionsUrl: recCaptionsUrl.trim() || undefined,
        transcriptText: recTranscript.trim() || undefined,
        notesAvailable: true,
        summaryBn: recSummaryBn.trim() || 'সম্পূর্ণ অধ্যায়ের গভীর কনসেপ্ট আলোচনা ও গাণিতিক সমস্যা সমাধান।'
      });
      setShowRecModal(false);
      setEditingRecId(null);
      onRefreshData?.();
      showToast(
        editingRecId
          ? t('রেকর্ডেড ক্লাস আপডেট হয়েছে!', 'Recorded lecture updated!')
          : t('ভিডিও লেকচার লাইব্রেরিতে যুক্ত হয়েছে!', 'Recorded class saved!')
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('ভিডিও সংরক্ষণে ত্রুটি', 'Failed to save lecture'));
    }
  };

  const handleRecordingWorkflow = async (
    rc: RecordedClass,
    payload: { status?: RecordingWorkflowStatus; accessRule?: RecordedClass['accessRule'] }
  ) => {
    try {
      await api.transitionRecordingWorkflow(rc.id, payload);
      onRefreshData?.();
      showToast(t('রেকর্ডিং ওয়ার্কফ্লো আপডেট হয়েছে।', 'Recording workflow updated.'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Workflow update failed');
    }
  };

  const handleDeleteRecorded = async (id: string) => {
    try {
      await api.deleteRecordedClass(id);
      setConfirmDeleteId(null);
      onRefreshData?.();
      showToast(t('রেকর্ডেড ক্লাস মুছে ফেলা হয়েছে।', 'Recorded class deleted.'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleSaveProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProvider(true);
    try {
      const res = await api.updateLiveProvider({
        provider: editingProvider,
        enabled: provEnabled,
        accountEmail: provEmail.trim() || undefined,
        defaultTimezone: provTimezone,
        joinWindowMinutesBefore: parseInt(provJoinWindow, 10) || 15,
        defaultReminderLeadMinutes: parseInt(provReminderLead, 10) || 15,
        apiKey: provApiKey.trim() || undefined,
        apiSecret: provApiSecret.trim() || undefined
      });
      setProviders(res.providers);
      setProvApiKey('');
      setProvApiSecret('');
      showToast(t('লাইভ প্রোভাইডার সেটিংস সংরক্ষিত হয়েছে!', 'Provider configuration saved!'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save provider');
    } finally {
      setSavingProvider(false);
    }
  };

  const q = searchQuery.trim().toLowerCase();

  const filteredLiveClasses = liveClasses.filter(lc => {
    const eff: LiveClassLifecycleStatus = lc.effectiveStatus || lc.lifecycleStatus || lc.status;
    if (statusFilter === 'all' && eff === 'archived') return false;
    if (statusFilter !== 'all') {
      if (statusFilter === 'upcoming') {
        if (!['upcoming', 'published', 'scheduled', 'rescheduled'].includes(eff)) return false;
      } else if (eff !== statusFilter) {
        return false;
      }
    }
    if (batchFilter !== 'all' && lc.batchId !== batchFilter) return false;
    if (courseFilter !== 'all' && lc.courseId !== courseFilter) return false;
    if (programFilter !== 'all' && lc.programId !== programFilter) return false;
    if (teacherFilter !== 'all' && lc.teacherId !== teacherFilter && lc.teacherName !== teacherFilter) return false;
    if (dateFilter) {
      const dStr = splitIsoToLocalDateTimeInTz(lc.scheduledStartTime || lc.scheduledAt, displayTz).date;
      if (dStr !== dateFilter) return false;
    }
    if (!q) return true;
    return (
      (lc.title || '').toLowerCase().includes(q) ||
      (lc.titleBn || '').toLowerCase().includes(q) ||
      (lc.chapter || '').toLowerCase().includes(q) ||
      (lc.teacherName || '').toLowerCase().includes(q)
    );
  });

  const uniqueRecChapters = Array.from(new Set(recordedClasses.map(r => r.chapter).filter(Boolean)));

  const filteredRecordedClasses = recordedClasses.filter(rc => {
    const rStatus = rc.recordingStatus || 'published';
    if (recStatusFilter === 'all' && rStatus === 'archived') return false;
    if (recStatusFilter !== 'all' && rStatus !== recStatusFilter) return false;
    if (recCourseFilter !== 'all' && rc.courseId !== recCourseFilter) return false;
    if (recBatchFilter !== 'all' && rc.batchId !== recBatchFilter) return false;
    if (recChapterFilter !== 'all' && rc.chapter !== recChapterFilter) return false;
    if (recTeacherFilter !== 'all' && rc.teacherId !== recTeacherFilter) return false;
    if (!q) return true;
    return (
      (rc.title || '').toLowerCase().includes(q) ||
      (rc.titleBn || '').toLowerCase().includes(q) ||
      (rc.chapter || '').toLowerCase().includes(q) ||
      (rc.subject || '').toLowerCase().includes(q)
    );
  });

  const groupedCalendar = useMemo(() => {
    const groups: Record<string, AcademicCalendarEvent[]> = {};
    calendarEvents.forEach(ev => {
      const dateKey = splitIsoToLocalDateTimeInTz(ev.startAt, displayTz).date;
      groups[dateKey] = groups[dateKey] || [];
      groups[dateKey].push(ev);
    });
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [calendarEvents, displayTz]);

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-neutral-900 text-white text-xs font-bold shadow-xl border border-neutral-700 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#FF9933]" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Top Header */}
      <div className="bg-white dark:bg-neutral-900 p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
            <Radio className="w-4 h-4 text-[#FF9933]" />
            <span className="font-bold text-[#FF9933]">{t('কেন্দ্রীয় নিয়ন্ত্রণ কেন্দ্র', 'Central Live & Recording Hub')}</span>
          </div>
          <h3 className="text-lg font-black text-neutral-900 dark:text-white mt-0.5">
            {t('লাইভ ও রেকর্ডেড ক্লাস ম্যানেজমেন্ট', 'Live & Recorded Classes Control Center')}
          </h3>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            {t(
              'সময়সূচী, কনফ্লিক্ট যাচাই, লাইভ প্রোভাইডার, রেকর্ডিং অনুমোদন ও একাডেমিক ক্যালেন্ডার পরিচালনা করুন',
              'Manage live lifecycle, conflict detection, providers, recording approvals, and academic calendar'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={t('প্রদর্শনের টাইমজোন', 'Display timezone')}
            value={displayTz}
            onChange={e => setDisplayTz(e.target.value)}
            className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-medium"
          >
            {COMMON_TIMEZONES.map(tz => (
              <option key={tz.value} value={tz.value}>
                {tz.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowProviderDrawer(true)}
            className="px-3.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:border-[#FF9933] text-xs font-bold text-neutral-800 dark:text-neutral-200 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Settings className="w-3.5 h-3.5 text-[#FF9933]" />
            <span>{t('লাইভ প্রোভাইডার', 'Providers')}</span>
          </button>

          {sectionMode === 'live' ? (
            <button
              type="button"
              onClick={openCreateLive}
              className="px-4 py-2 bg-[#FF9933] text-black font-extrabold text-xs rounded-xl hover:bg-[#ffaa55] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{t('নতুন লাইভ ক্লাস', 'Schedule Live Class')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={openCreateRecorded}
              className="px-4 py-2 bg-neutral-900 dark:bg-[#FF9933] text-white dark:text-black font-extrabold text-xs rounded-xl hover:opacity-90 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{t('নতুন রেকর্ডিং', 'Add Recording')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Real KPI Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: t('আজকের ক্লাস', 'Live Today'), value: kpis.liveToday },
          { label: t('আসন্ন/সক্রিয়', 'Active & Upcoming'), value: kpis.upcoming },
          { label: t('সম্পন্ন ক্লাস', 'Completed'), value: kpis.completed },
          { label: t('বাতিল ক্লাস', 'Cancelled'), value: kpis.cancelled },
          { label: t('পেন্ডিং রেকর্ডিং', 'Pending Recordings'), value: kpis.pendingRecs },
          { label: t('প্রকাশিত রেকর্ডিং', 'Published Recordings'), value: kpis.publishedRecs }
        ].map(stat => (
          <div
            key={stat.label}
            className="bg-white dark:bg-neutral-900 p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800"
          >
            <p className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">{stat.label}</p>
            <p className="text-xl font-black text-neutral-900 dark:text-white font-mono tabular-nums mt-0.5">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* Mode Switcher + List/Calendar Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 dark:border-neutral-800 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSectionMode('live')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
              sectionMode === 'live'
                ? 'bg-[#FF9933] text-black font-black'
                : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
            }`}
          >
            <Video className="w-4 h-4" />
            <span>{t('লাইভ সেশন', 'Live Sessions')} ({filteredLiveClasses.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSectionMode('recorded')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
              sectionMode === 'recorded'
                ? 'bg-neutral-900 dark:bg-white text-white dark:text-black font-black'
                : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
            }`}
          >
            <Play className="w-4 h-4 text-[#FF9933]" />
            <span>{t('রেকর্ডেড লাইব্রেরি', 'Recorded Library')} ({filteredRecordedClasses.length})</span>
          </button>
        </div>

        {sectionMode === 'live' && (
          <div className="flex items-center gap-1 p-1 bg-neutral-100 dark:bg-neutral-800 rounded-xl text-xs">
            <button
              type="button"
              onClick={() => setViewLayout('list')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                viewLayout === 'list'
                  ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              {t('তালিকা', 'List View')}
            </button>
            <button
              type="button"
              onClick={() => setViewLayout('calendar')}
              className={`px-3 py-1.5 rounded-lg font-bold inline-flex items-center gap-1.5 transition-colors ${
                viewLayout === 'calendar'
                  ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>{t('ক্যালেন্ডার', 'Calendar')}</span>
            </button>
          </div>
        )}
      </div>

      {/* Filters Row */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder={t('শিরোনাম, অধ্যায় বা শিক্ষক...', 'Search title, chapter, teacher...')}
            className="pl-8 pr-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs w-52"
          />
        </div>

        {sectionMode === 'live' ? (
          <>
            <input
              type="date"
              aria-label={t('তারিখ ফিল্টার', 'Filter by date')}
              value={dateFilter}
              onChange={e => setDateFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="text-xs text-[#FF9933] font-semibold px-2"
              >
                {t('তারিখ মুছুন', 'Clear date')}
              </button>
            )}
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-semibold"
            >
              <option value="all">{t('সকল স্ট্যাটাস', 'All Active Status')}</option>
              <option value="live">Live Now</option>
              <option value="upcoming">Scheduled / Upcoming</option>
              <option value="rescheduled">Rescheduled</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
            <select
              value={teacherFilter}
              onChange={e => setTeacherFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-semibold max-w-[160px]"
            >
              <option value="all">{t('সকল শিক্ষক', 'All Teachers')}</option>
              {teachers.map(tch => (
                <option key={tch.id} value={tch.id}>{tch.name}</option>
              ))}
            </select>
            <select
              value={programFilter}
              onChange={e => setProgramFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-semibold max-w-[160px]"
            >
              <option value="all">{t('সকল প্রোগ্রাম', 'All Programs')}</option>
              {programs.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <select
              value={courseFilter}
              onChange={e => setCourseFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-semibold max-w-[160px]"
            >
              <option value="all">{t('সকল কোর্স', 'All Courses')}</option>
              {courses.map(c => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>
            <select
              value={batchFilter}
              onChange={e => setBatchFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-semibold max-w-[160px]"
            >
              <option value="all">{t('সকল ব্যাচ', 'All Batches')}</option>
              {batches.map(b => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </>
        ) : (
          <>
            <select
              value={recStatusFilter}
              onChange={e => setRecStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-semibold"
            >
              <option value="all">{t('সকল স্ট্যাটাস', 'All Active Status')}</option>
              <option value="submitted">Pending Admin Approval</option>
              <option value="processing">Processing</option>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="unpublished">Unpublished</option>
              <option value="failed">Failed</option>
              <option value="archived">Archived</option>
            </select>
            <select
              value={recCourseFilter}
              onChange={e => setRecCourseFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-semibold max-w-[170px]"
            >
              <option value="all">{t('সকল কোর্স', 'All Courses')}</option>
              {courses.map(c => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>
            <select
              value={recBatchFilter}
              onChange={e => setRecBatchFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-semibold max-w-[160px]"
            >
              <option value="all">{t('সকল ব্যাচ', 'All Batches')}</option>
              {batches.map(b => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
            <select
              value={recChapterFilter}
              onChange={e => setRecChapterFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-semibold max-w-[160px]"
            >
              <option value="all">{t('সকল অধ্যায়', 'All Chapters')}</option>
              {uniqueRecChapters.map(ch => (
                <option key={ch} value={ch}>{ch}</option>
              ))}
            </select>
            <select
              value={recTeacherFilter}
              onChange={e => setRecTeacherFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-semibold max-w-[160px]"
            >
              <option value="all">{t('সকল শিক্ষক', 'All Teachers')}</option>
              {teachers.map(tch => (
                <option key={tch.id} value={tch.id}>{tch.name}</option>
              ))}
            </select>
          </>
        )}
      </div>

      {/* LIVE CLASSES: LIST VIEW */}
      {sectionMode === 'live' && viewLayout === 'list' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredLiveClasses.length === 0 ? (
            <div className="md:col-span-2 bg-white dark:bg-neutral-900 p-10 rounded-2xl border border-neutral-200 dark:border-neutral-800 text-center text-xs text-neutral-500">
              {t('ফিল্টার অনুযায়ী কোনো লাইভ ক্লাস পাওয়া যায়নি।', 'No live classes match the selected filters.')}
            </div>
          ) : (
            filteredLiveClasses.map(lc => {
              const eff: LiveClassLifecycleStatus = lc.effectiveStatus || lc.lifecycleStatus || lc.status;
              const batch = batches.find(b => b.id === lc.batchId);
              const course = courses.find(c => c.id === lc.courseId);
              const startIso = lc.scheduledStartTime || lc.scheduledAt;

              return (
                <div
                  key={lc.id}
                  className="bg-white dark:bg-neutral-900 p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#FF9933] truncate">
                        {lc.chapterBn || lc.chapter}
                        {lc.provider ? ` · ${lc.provider.replace('_', ' ')}` : ''}
                      </span>
                      <span
                        className={`font-bold uppercase text-[11px] shrink-0 ${
                          eff === 'live'
                            ? 'text-red-600 dark:text-red-400'
                            : eff === 'cancelled'
                            ? 'text-red-500'
                            : eff === 'completed'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : eff === 'draft'
                            ? 'text-neutral-500'
                            : 'text-blue-600 dark:text-blue-400'
                        }`}
                      >
                        {eff}
                      </span>
                    </div>

                    <h4 className="text-sm font-bold text-neutral-900 dark:text-white leading-snug">
                      {t(lc.titleBn || lc.title, lc.title)}
                    </h4>

                    <div className="text-xs text-neutral-600 dark:text-neutral-400 space-y-1">
                      <p className="flex flex-wrap items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                        <span>{lc.teacherName}</span>
                        {batch && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{batch.name}</span>
                          </>
                        )}
                        {course && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{course.title}</span>
                          </>
                        )}
                      </p>
                      <p className="flex items-center gap-1.5 font-mono tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                        <span>
                          {formatDateTimeInTz(startIso, displayTz, lang)} · {lc.durationMinutes}m
                        </span>
                      </p>
                      {lc.recordingAvailable && (
                        <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                          <Film className="w-3.5 h-3.5" />
                          <span>{t('রেকর্ডিং যুক্ত আছে', 'Recording Linked')}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Action Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-neutral-100 dark:border-neutral-800">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setDetailClass(lc)}
                        className="px-2.5 py-1.5 rounded-lg bg-neutral-900 dark:bg-[#FF9933] text-white dark:text-black font-bold inline-flex items-center gap-1 hover:opacity-90"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{t('বিস্তারিত', 'Room & History')}</span>
                      </button>

                      {eff === 'draft' && (
                        <button
                          type="button"
                          onClick={() => handleLifecycleAction(lc, 'publish')}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-bold"
                        >
                          Publish
                        </button>
                      )}

                      {['published', 'scheduled', 'rescheduled'].includes(eff) && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleLifecycleAction(lc, 'start')}
                            className="px-2.5 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 font-bold"
                          >
                            Go Live
                          </button>
                          <button
                            type="button"
                            onClick={() => openReschedule(lc)}
                            className="px-2.5 py-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 font-semibold"
                          >
                            Reschedule
                          </button>
                          <button
                            type="button"
                            onClick={() => setCancelTarget(lc)}
                            className="px-2.5 py-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-red-600 dark:text-red-400 font-semibold"
                          >
                            Cancel
                          </button>
                        </>
                      )}

                      {eff === 'live' && (
                        <button
                          type="button"
                          onClick={() => handleLifecycleAction(lc, 'complete')}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-bold"
                        >
                          Mark Complete
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openAttachRecording(lc)}
                        className="px-2.5 py-1.5 rounded-lg bg-orange-50 dark:bg-[#FF9933]/15 text-[#FF9933] font-bold inline-flex items-center gap-1"
                      >
                        <Film className="w-3.5 h-3.5" />
                        <span>{lc.recordingAvailable ? t('রেকর্ডিং আপডেট', 'Update Rec') : t('রেকর্ডিং যুক্ত', 'Attach Rec')}</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleLifecycleAction(lc, 'duplicate')}
                        aria-label="Duplicate session"
                        title="Duplicate session"
                        className="p-1.5 text-neutral-500 hover:text-black dark:hover:text-white rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {eff !== 'archived' && (
                        <button
                          type="button"
                          onClick={() => handleLifecycleAction(lc, 'archive')}
                          aria-label="Archive session"
                          title="Archive session"
                          className="p-1.5 text-neutral-500 hover:text-black dark:hover:text-white rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditLive(lc)}
                        aria-label="Edit session"
                        className="p-1.5 text-neutral-500 hover:text-black dark:hover:text-white rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      {confirmDeleteId === lc.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteLive(lc.id)}
                            className="px-2 py-1 bg-red-600 text-white font-bold text-[10px] rounded-lg"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-1.5 py-1 bg-neutral-200 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-200 text-[10px] rounded-lg"
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(lc.id)}
                          aria-label="Delete session"
                          className="p-1.5 text-neutral-400 hover:text-red-500 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* LIVE CLASSES: CALENDAR VIEW */}
      {sectionMode === 'live' && viewLayout === 'calendar' && (
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#FF9933]" />
              <span>{t('প্ল্যাটফর্ম একাডেমিক ক্যালেন্ডার', 'Platform Academic Calendar')}</span>
            </h4>
            <span className="text-xs text-neutral-500 tabular-nums">
              {calendarEvents.length} {t('ইভেন্ট', 'events')}
            </span>
          </div>

          {groupedCalendar.length === 0 ? (
            <p className="py-10 text-center text-xs text-neutral-500">
              {t('ক্যালেন্ডারে কোনো নির্ধারিত ইভেন্ট নেই।', 'No scheduled calendar events found.')}
            </p>
          ) : (
            <div className="space-y-4">
              {groupedCalendar.map(([dateKey, items]) => (
                <div key={dateKey} className="space-y-2">
                  <h5 className="text-xs font-bold text-neutral-500 dark:text-neutral-400 border-b border-neutral-100 dark:border-neutral-800 pb-1">
                    {formatDateOnlyInTz(`${dateKey}T12:00:00Z`, displayTz, lang)}
                  </h5>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {items.map(ev => (
                      <div
                        key={ev.id}
                        onClick={() => {
                          if (ev.type === 'live_class') {
                            const found = liveClasses.find(l => l.id === ev.refId);
                            if (found) setDetailClass(found);
                          }
                        }}
                        className={`p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950/50 flex items-center justify-between gap-3 text-xs ${
                          ev.type === 'live_class' ? 'cursor-pointer hover:border-[#FF9933]' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-[11px] text-neutral-500">
                            <span className="font-bold text-[#FF9933] uppercase">{ev.type.replace('_', ' ')}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {formatTimeOnlyInTz(ev.startAt, displayTz, lang)}
                            </span>
                            {ev.teacherName && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate">{ev.teacherName}</span>
                              </>
                            )}
                          </div>
                          <p className="font-bold text-neutral-900 dark:text-white truncate mt-0.5">
                            {t(ev.titleBn || ev.title, ev.title)}
                          </p>
                        </div>
                        <span className="text-[11px] font-semibold uppercase text-neutral-500 shrink-0">
                          {ev.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* RECORDED CLASSES LIST */}
      {sectionMode === 'recorded' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredRecordedClasses.length === 0 ? (
            <div className="md:col-span-2 lg:col-span-3 bg-white dark:bg-neutral-900 p-10 rounded-2xl border border-neutral-200 dark:border-neutral-800 text-center text-xs text-neutral-500">
              {t('কোনো রেকর্ডেড লেকচার পাওয়া যায়নি।', 'No recorded lectures match these filters.')}
            </div>
          ) : (
            filteredRecordedClasses.map(rc => {
              const rStatus: RecordingWorkflowStatus = rc.recordingStatus || 'published';
              return (
                <div
                  key={rc.id}
                  className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden shadow-xs flex flex-col justify-between"
                >
                  <div className="relative aspect-video bg-gradient-to-br from-[#111111] via-[#1c1c1c] to-[#2a1a08]">
                    {rc.thumbnail ? (
                      <img
                        src={rc.thumbnail}
                        alt={rc.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover opacity-80"
                      />
                    ) : null}
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-10 h-10 rounded-full bg-[#FF9933] flex items-center justify-center text-[#111111]">
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      </div>
                    </div>
                    <span className="absolute bottom-2 right-2 bg-black/80 text-white text-[10px] font-mono tabular-nums px-2 py-0.5 rounded">
                      {rc.durationMinutes} mins
                    </span>
                  </div>

                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold text-[#FF9933] truncate">
                          {rc.chapterBn || rc.chapter}
                          {rc.liveClassId ? ' · From Live' : ''}
                        </span>
                        <span
                          className={`font-bold uppercase shrink-0 ${
                            rStatus === 'published'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : rStatus === 'submitted'
                              ? 'text-[#FF9933]'
                              : rStatus === 'failed'
                              ? 'text-red-500'
                              : 'text-neutral-500'
                          }`}
                        >
                          {rStatus}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-neutral-900 dark:text-white line-clamp-2">
                        {t(rc.titleBn || rc.title, rc.title)}
                      </h4>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                        {rc.subject} · {rc.views || 0} views
                      </p>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-neutral-100 dark:border-neutral-800 text-xs">
                      {/* Access Rule + Approval Actions */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <select
                          aria-label="Recording access rule"
                          value={rc.accessRule || 'course'}
                          onChange={e =>
                            handleRecordingWorkflow(rc, {
                              accessRule: e.target.value as RecordedClass['accessRule']
                            })
                          }
                          className="px-2 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-[11px] font-semibold"
                        >
                          <option value="public">Public</option>
                          <option value="preview">Free Preview</option>
                          <option value="enrolled">Enrolled Only</option>
                          <option value="course">Course Scoped</option>
                          <option value="batch">Batch Scoped</option>
                          <option value="program">Program Scoped</option>
                          <option value="specific_user">Specific Users</option>
                        </select>

                        <div className="flex items-center gap-1">
                          {rStatus !== 'published' && (
                            <button
                              type="button"
                              onClick={() => handleRecordingWorkflow(rc, { status: 'published' })}
                              className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold"
                            >
                              {rStatus === 'submitted' ? 'Approve & Publish' : 'Publish'}
                            </button>
                          )}
                          {rStatus === 'published' && (
                            <button
                              type="button"
                              onClick={() => handleRecordingWorkflow(rc, { status: 'unpublished' })}
                              className="px-2 py-1 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-[11px] font-semibold"
                            >
                              Unpublish
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => handleRecordingWorkflow(rc, { status: 'archived' })}
                          className="text-[11px] text-neutral-500 hover:text-neutral-900 dark:hover:text-white inline-flex items-center gap-1"
                        >
                          <Archive className="w-3 h-3" />
                          <span>Archive</span>
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditRecorded(rc)}
                            className="text-neutral-500 hover:text-black dark:hover:text-white p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800"
                            title={t('সম্পাদনা করুন', 'Edit lecture')}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          {confirmDeleteId === rc.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteRecorded(rc.id)}
                                className="px-2 py-0.5 bg-red-600 text-white font-bold text-[10px] rounded"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-1.5 py-0.5 bg-neutral-200 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-200 text-[10px] rounded"
                              >
                                ✕
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(rc.id)}
                              className="text-neutral-400 hover:text-red-500 p-1.5"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* DETAIL MODAL */}
      {detailClass && (
        <LiveClassDetailModal
          liveClassId={detailClass.id}
          initialClass={detailClass}
          batches={batches}
          courses={courses}
          timezone={displayTz}
          showHistory
          isStaff
          onClose={() => setDetailClass(null)}
          onUpdated={() => onRefreshData?.()}
        />
      )}

      {/* SCHEDULE / EDIT LIVE CLASS MODAL */}
      {showLiveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-2xl w-full p-6 border border-neutral-200 dark:border-neutral-800 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-neutral-900 dark:text-white">
                {editingLiveId ? t('লাইভ ক্লাস সম্পাদনা', 'Edit Live Session') : t('নতুন লাইভ ক্লাস শিডিউল', 'Schedule Live Session')}
              </h3>
              <button type="button" onClick={() => setShowLiveModal(false)} className="p-1 text-neutral-500">
                <X className="w-5 h-5" />
              </button>
            </div>

            {conflictWarnings.length > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-1 text-xs">
                <div className="flex items-center gap-2 font-bold text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{t('সময়সূচীতে কনফ্লিক্ট শনাক্ত হয়েছে:', 'Schedule Conflict Detected:')}</span>
                </div>
                {conflictWarnings.map((w, idx) => (
                  <p key={idx} className="text-amber-800/90 dark:text-amber-200/90">
                    • {w.message}
                  </p>
                ))}
              </div>
            )}

            <form onSubmit={handleScheduleLive} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{t('শিরোনাম (বাংলা) *', 'Title (Bengali) *')}</label>
                  <input
                    type="text"
                    required
                    value={liveTitleBn}
                    onChange={e => setLiveTitleBn(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t('শিরোনাম (English) *', 'Title (English) *')}</label>
                  <input
                    type="text"
                    required
                    value={liveTitle}
                    onChange={e => setLiveTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  />
                </div>
              </div>

              {/* Academic Metadata */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1">Board</label>
                  <select
                    value={selectedBoardId}
                    onChange={e => setSelectedBoardId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  >
                    <option value="">Any Board</option>
                    {boards.map(b => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Medium</label>
                  <select
                    value={selectedMediumId}
                    onChange={e => setSelectedMediumId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  >
                    <option value="">Any Medium</option>
                    {mediums.map(m => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Class</label>
                  <select
                    value={selectedClassId}
                    onChange={e => setSelectedClassId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  >
                    <option value="">Any Class</option>
                    {classes.map(cl => (
                      <option key={cl.id} value={cl.id}>{cl.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Program</label>
                  <select
                    value={selectedProgramId}
                    onChange={e => setSelectedProgramId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  >
                    <option value="">Any Program</option>
                    {programs.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{t('শিক্ষক *', 'Teacher')}</label>
                  <select
                    value={selectedTeacherId}
                    onChange={e => {
                      const tch = teachers.find(item => item.id === e.target.value);
                      setSelectedTeacherId(e.target.value);
                      if (tch) setTeacherName(tch.name);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  >
                    <option value="">-- Select Teacher --</option>
                    {teachers.map(tch => (
                      <option key={tch.id} value={tch.id}>{tch.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t('ব্যাচ *', 'Batch')}</label>
                  <select
                    value={selectedBatchId}
                    onChange={e => {
                      const nextB = batches.find(b => b.id === e.target.value);
                      setSelectedBatchId(e.target.value);
                      if (nextB?.courseId) setSelectedCourseId(nextB.courseId);
                      if (nextB?.programId) setSelectedProgramId(nextB.programId);
                      if (nextB?.meetUrl) setMeetUrl(nextB.meetUrl);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  >
                    {batches.filter(b => !b.archived).map(b => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Course</label>
                  <select
                    value={selectedCourseId}
                    onChange={e => setSelectedCourseId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  >
                    <option value="">-- Optional Course --</option>
                    {courses.filter(c => !c.archived).map(c => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Subject</label>
                  <select
                    value={liveSubject}
                    onChange={e => setLiveSubject(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  >
                    {(subjects.length > 0 ? subjects : [{ id: 'sub-phy', name: 'Physics' }]).map(sub => (
                      <option key={sub.id} value={sub.name}>{sub.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Topic</label>
                  <select
                    value={selectedTopicId}
                    onChange={e => setSelectedTopicId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  >
                    <option value="">-- Optional Topic --</option>
                    {topics.filter(tp => !selectedCourseId || tp.courseId === selectedCourseId).map(tp => (
                      <option key={tp.id} value={tp.id}>{tp.title}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Chapter (EN)</label>
                  <input
                    type="text"
                    value={chapter}
                    onChange={e => setChapter(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Chapter (BN)</label>
                  <input
                    type="text"
                    value={chapterBn}
                    onChange={e => setChapterBn(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1">Date *</label>
                  <input
                    type="date"
                    required
                    value={scheduledDate}
                    onChange={e => setScheduledDate(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Start Time *</label>
                  <input
                    type="time"
                    required
                    value={scheduledTime}
                    onChange={e => setScheduledTime(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Timezone</label>
                  <select
                    value={liveTimezone}
                    onChange={e => setLiveTimezone(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  >
                    {COMMON_TIMEZONES.map(tz => (
                      <option key={tz.value} value={tz.value}>{tz.value}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Duration (Min)</label>
                  <input
                    type="number"
                    value={durationMinutes}
                    onChange={e => setDurationMinutes(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1">Provider</label>
                  <select
                    value={provider}
                    onChange={e => setProvider(e.target.value as 'google_meet' | 'zoom' | 'youtube_live' | 'custom')}
                    className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  >
                    <option value="google_meet">Google Meet</option>
                    <option value="zoom">Zoom</option>
                    <option value="youtube_live">YouTube Live</option>
                    <option value="custom">Custom Link</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Publication</label>
                  <select
                    value={publicationStatus}
                    onChange={e => setPublicationStatus(e.target.value as PublicationStatus)}
                    className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Join Window (m)</label>
                  <input
                    type="number"
                    value={joinWindowBefore}
                    onChange={e => setJoinWindowBefore(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Passcode</label>
                  <input
                    type="text"
                    value={meetingPasscode}
                    onChange={e => setMeetingPasscode(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Meeting Link *</label>
                <input
                  type="url"
                  required
                  value={meetUrl}
                  onChange={e => setMeetUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 font-mono"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Join Instructions</label>
                  <input
                    type="text"
                    value={joinNotes}
                    onChange={e => setJoinNotes(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Session Notes</label>
                  <input
                    type="text"
                    value={liveClassNotes}
                    onChange={e => setLiveClassNotes(e.target.value)}
                    placeholder="Homework / pre-reading notes..."
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowLiveModal(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 font-semibold"
                >
                  {t('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#FF9933] text-black font-extrabold rounded-xl hover:bg-[#ffaa55]"
                >
                  {editingLiveId ? t('আপডেট করুন', 'Save Changes') : t('শিডিউল করুন', 'Schedule Session')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESCHEDULE MODAL */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-md w-full p-6 border border-neutral-200 dark:border-neutral-800 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-neutral-900 dark:text-white">
              {t('ক্লাস পুনঃনির্ধারণ করুন', 'Reschedule Live Class')}
            </h3>
            {rescheduleConflicts.length > 0 && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{t('সময়সূচীতে কনফ্লিক্ট:', 'Conflict Warning:')}</span>
                </p>
                {rescheduleConflicts.map((w, i) => (
                  <p key={i}>• {w.message}</p>
                ))}
              </div>
            )}
            <form onSubmit={handleSubmitReschedule} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1">New Date *</label>
                  <input
                    type="date"
                    required
                    value={rescheduleDate}
                    onChange={e => setRescheduleDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">New Time *</label>
                  <input
                    type="time"
                    required
                    value={rescheduleTime}
                    onChange={e => setRescheduleTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1">Timezone</label>
                  <select
                    value={rescheduleTz}
                    onChange={e => setRescheduleTz(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  >
                    {COMMON_TIMEZONES.map(tz => (
                      <option key={tz.value} value={tz.value}>{tz.value}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Duration (m)</label>
                  <input
                    type="number"
                    value={rescheduleDuration}
                    onChange={e => setRescheduleDuration(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Reason for students</label>
                <input
                  type="text"
                  value={rescheduleReason}
                  onChange={e => setRescheduleReason(e.target.value)}
                  placeholder="Optional note sent in reschedule alert..."
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setRescheduleTarget(null)} className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 font-semibold">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#FF9933] text-black font-extrabold">
                  Confirm Reschedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CANCEL MODAL */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-md w-full p-6 border border-neutral-200 dark:border-neutral-800 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-red-600 flex items-center gap-2">
              <Ban className="w-4 h-4" />
              <span>{t('লাইভ ক্লাস বাতিল করুন', 'Cancel Live Class')}</span>
            </h3>
            <p className="text-xs text-neutral-600 dark:text-neutral-300">
              {cancelTarget.title}
            </p>
            <form onSubmit={handleSubmitCancel} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Cancellation Reason *</label>
                <textarea
                  rows={3}
                  required
                  value={cancelReason}
                  onChange={e => setCancelReason(e.target.value)}
                  placeholder="Explain why this class is cancelled..."
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setCancelTarget(null)} className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 font-semibold">
                  Keep Session
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-red-600 text-white font-extrabold">
                  Confirm Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ATTACH RECORDING MODAL */}
      {attachTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-lg w-full p-6 border border-neutral-200 dark:border-neutral-800 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-neutral-100 dark:border-neutral-800">
              <div>
                <h3 className="text-base font-bold text-neutral-900 dark:text-white">
                  {t('লাইভ ক্লাস রেকর্ডিং যুক্ত করুন', 'Attach Session Recording')}
                </h3>
                <p className="text-xs text-neutral-500 truncate max-w-xs">{attachTarget.title}</p>
              </div>
              <button type="button" onClick={() => setAttachTarget(null)} className="p-1 text-neutral-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAttachRecording} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1">Recording Workflow Status</label>
                  <select
                    value={attachStatus}
                    onChange={e => setAttachStatus(e.target.value as RecordingWorkflowStatus)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  >
                    <option value="published">Published (Live Now)</option>
                    <option value="processing">Processing (Pending Ready)</option>
                    <option value="submitted">Submitted for Review</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Duration (Mins)</label>
                  <input
                    type="number"
                    value={attachDuration}
                    onChange={e => setAttachDuration(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Video URL or Upload Protected MP4</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={attachUrl}
                    onChange={e => setAttachUrl(e.target.value)}
                    placeholder="https://... or /api/uploads/..."
                    className="flex-1 px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 font-mono"
                  />
                  <label className="px-3 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 font-bold cursor-pointer inline-flex items-center gap-1.5 shrink-0">
                    <Upload className="w-3.5 h-3.5 text-[#FF9933]" />
                    <span>{uploadingVideo ? 'Uploading...' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="video/*"
                      className="hidden"
                      onChange={e => e.target.files?.[0] && handleUploadAttachVideo(e.target.files[0])}
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Recording Title</label>
                <input
                  type="text"
                  value={attachTitle}
                  onChange={e => setAttachTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Captions / Subtitles VTT URL (Optional)</label>
                <input
                  type="text"
                  value={attachCaptionsUrl}
                  onChange={e => setAttachCaptionsUrl(e.target.value)}
                  placeholder="https://.../captions.vtt"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Lecture Summary</label>
                <textarea
                  rows={2}
                  value={attachSummary}
                  onChange={e => setAttachSummary(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Transcript Text (Optional)</label>
                <textarea
                  rows={3}
                  value={attachTranscript}
                  onChange={e => setAttachTranscript(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setAttachTarget(null)} className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 font-semibold">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={attaching}
                  className="px-4 py-2 rounded-xl bg-[#FF9933] text-black font-extrabold disabled:opacity-50"
                >
                  {attaching ? 'Saving...' : 'Save Recording'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE / EDIT RECORDED CLASS MODAL */}
      {showRecModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-lg w-full p-6 border border-neutral-200 dark:border-neutral-800 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-neutral-900 dark:text-white">
                {editingRecId ? t('রেকর্ডিং সম্পাদনা করুন', 'Edit Recorded Lecture') : t('নতুন রেকর্ডিং যুক্ত করুন', 'Add Recorded Lecture')}
              </h3>
              <button type="button" onClick={() => setShowRecModal(false)} className="p-1 text-neutral-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddRecorded} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Title (Bengali) *</label>
                  <input
                    type="text"
                    required
                    value={recTitleBn}
                    onChange={e => setRecTitleBn(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Title (English) *</label>
                  <input
                    type="text"
                    required
                    value={recTitle}
                    onChange={e => setRecTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Course</label>
                  <select
                    value={recCourseId}
                    onChange={e => setRecCourseId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  >
                    <option value="">-- Optional Course --</option>
                    {courses.filter(c => !c.archived).map(c => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Batch (Optional)</label>
                  <select
                    value={recBatchId}
                    onChange={e => setRecBatchId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  >
                    <option value="">-- Any Batch --</option>
                    {batches.map(b => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1">Subject</label>
                  <select
                    value={recSubject}
                    onChange={e => setRecSubject(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  >
                    {(subjects.length > 0 ? subjects : [{ id: 'sub-phy', name: 'Physics' }]).map(sub => (
                      <option key={sub.id} value={sub.name}>{sub.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Teacher</label>
                  <select
                    value={recTeacherId}
                    onChange={e => setRecTeacherId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  >
                    <option value="">Faculty</option>
                    {teachers.map(tch => (
                      <option key={tch.id} value={tch.id}>{tch.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Topic</label>
                  <select
                    value={recTopicId}
                    onChange={e => setRecTopicId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  >
                    <option value="">Optional</option>
                    {topics.map(tp => (
                      <option key={tp.id} value={tp.id}>{tp.title}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1">Chapter</label>
                  <input
                    type="text"
                    value={recChapter}
                    onChange={e => setRecChapter(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Status</label>
                  <select
                    value={recStatus}
                    onChange={e => setRecStatus(e.target.value as RecordingWorkflowStatus)}
                    className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  >
                    <option value="published">Published</option>
                    <option value="processing">Processing</option>
                    <option value="draft">Draft</option>
                    <option value="unpublished">Unpublished</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Duration (m)</label>
                  <input
                    type="number"
                    value={recDuration}
                    onChange={e => setRecDuration(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Access Rule</label>
                  <select
                    value={recAccessRule}
                    onChange={e => setRecAccessRule(e.target.value as RecordedClass['accessRule'])}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  >
                    <option value="public">Public</option>
                    <option value="preview">Free Preview</option>
                    <option value="enrolled">Enrolled Students</option>
                    <option value="course">Course Scoped</option>
                    <option value="batch">Batch Scoped</option>
                    <option value="program">Program Scoped</option>
                    <option value="specific_user">Specific Users</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Captions VTT URL</label>
                  <input
                    type="text"
                    value={recCaptionsUrl}
                    onChange={e => setRecCaptionsUrl(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Video Stream URL / Upload MP4</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={recVideoUrl}
                    onChange={e => setRecVideoUrl(e.target.value)}
                    placeholder="https://www.youtube.com/embed/... or /api/uploads/..."
                    className="flex-1 px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 font-mono"
                  />
                  <label className="px-3 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 font-bold cursor-pointer inline-flex items-center gap-1.5 shrink-0">
                    <Upload className="w-3.5 h-3.5 text-[#FF9933]" />
                    <span>Upload</span>
                    <input
                      type="file"
                      accept="video/*"
                      className="hidden"
                      onChange={async e => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        try {
                          const res = await api.uploadFile(f, { visibility: 'protected', courseId: recCourseId });
                          setRecVideoUrl(res.asset.url);
                          showToast('Video uploaded!');
                        } catch {
                          showToast('Upload failed');
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Thumbnail URL / Upload</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={recThumbnail}
                    onChange={e => setRecThumbnail(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 font-mono"
                  />
                  <label className="px-3 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 font-bold cursor-pointer inline-flex items-center gap-1.5 shrink-0">
                    <Upload className="w-3.5 h-3.5 text-[#FF9933]" />
                    <span>{uploadingThumb ? '...' : 'Image'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async e => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        setUploadingThumb(true);
                        try {
                          const res = await api.uploadFile(f, { visibility: 'public' });
                          setRecThumbnail(res.asset.url);
                        } catch {
                          showToast('Thumbnail upload failed');
                        } finally {
                          setUploadingThumb(false);
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Summary</label>
                <textarea
                  rows={2}
                  value={recSummaryBn}
                  onChange={e => setRecSummaryBn(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Transcript</label>
                <textarea
                  rows={2}
                  value={recTranscript}
                  onChange={e => setRecTranscript(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowRecModal(false)} className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 font-semibold">
                  Cancel
                </button>
                <button type="submit" className="px-5 py-2 bg-[#FF9933] text-black font-extrabold rounded-xl">
                  Save Lecture
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* LIVE PROVIDER CONFIG DRAWER */}
      {showProviderDrawer && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-neutral-900 w-full max-w-md h-full p-6 border-l border-neutral-200 dark:border-neutral-800 shadow-2xl flex flex-col justify-between overflow-y-auto">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3">
                <div>
                  <h3 className="text-base font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                    <Settings className="w-4 h-4 text-[#FF9933]" />
                    <span>{t('লাইভ ক্লাস প্রোভাইডার কনফিগারেশন', 'Live Provider Configuration')}</span>
                  </h3>
                  <p className="text-[11px] text-neutral-500">
                    {t('কী ও সিক্রেট কেবল সার্ভার-সাইডে সংরক্ষিত হয়।', 'API secrets remain encrypted on the server and are never sent back.')}
                  </p>
                </div>
                <button type="button" onClick={() => setShowProviderDrawer(false)} className="p-1.5 text-neutral-500">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {providers.map(p => (
                  <button
                    key={p.provider}
                    type="button"
                    onClick={() => selectProviderForEdit(p)}
                    className={`p-3 rounded-xl border text-left text-xs transition-colors ${
                      editingProvider === p.provider
                        ? 'border-[#FF9933] bg-orange-50 dark:bg-[#FF9933]/10'
                        : 'border-neutral-200 dark:border-neutral-800'
                    }`}
                  >
                    <p className="font-bold text-neutral-900 dark:text-white">{p.label}</p>
                    <p className="text-[11px] text-neutral-500 mt-0.5">
                      {p.enabled ? 'Enabled' : 'Disabled'} · {p.hasApiSecret ? 'Secret Set' : 'Link Mode'}
                    </p>
                  </button>
                ))}
              </div>

              <form onSubmit={handleSaveProvider} className="space-y-3 text-xs">
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={provEnabled}
                    onChange={e => setProvEnabled(e.target.checked)}
                    className="accent-[#FF9933]"
                  />
                  <span>Enable {editingProvider.replace('_', ' ')} for Live Scheduling</span>
                </label>

                <div>
                  <label className="block font-semibold mb-1">Host / Account Email</label>
                  <input
                    type="email"
                    value={provEmail}
                    onChange={e => setProvEmail(e.target.value)}
                    placeholder="faculty@physicsforward.in"
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-semibold mb-1">Default Timezone</label>
                    <select
                      value={provTimezone}
                      onChange={e => setProvTimezone(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                    >
                      {COMMON_TIMEZONES.map(tz => (
                        <option key={tz.value} value={tz.value}>{tz.value}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Join Window (Mins)</label>
                    <input
                      type="number"
                      value={provJoinWindow}
                      onChange={e => setProvJoinWindow(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold mb-1">Default Reminder Lead Time</label>
                  <select
                    value={provReminderLead}
                    onChange={e => setProvReminderLead(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  >
                    <option value="15">15 minutes before</option>
                    <option value="60">1 hour before</option>
                    <option value="1440">24 hours before</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold mb-1">API Key (Write-only, optional)</label>
                  <input
                    type="password"
                    value={provApiKey}
                    onChange={e => setProvApiKey(e.target.value)}
                    placeholder="Leave blank to keep existing"
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">API Secret (Write-only, optional)</label>
                  <input
                    type="password"
                    value={provApiSecret}
                    onChange={e => setProvApiSecret(e.target.value)}
                    placeholder="Leave blank to keep existing"
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 font-mono"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingProvider}
                  className="w-full py-2.5 rounded-xl bg-[#FF9933] text-black font-extrabold hover:bg-[#ffaa55] disabled:opacity-50"
                >
                  {savingProvider ? 'Saving...' : 'Save Provider Settings'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
