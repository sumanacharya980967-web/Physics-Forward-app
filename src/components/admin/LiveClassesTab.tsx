import React, { useState, useEffect } from 'react';
import { AcademicTopic, LiveClass, RecordedClass, Batch, Course, Program, Subject, User } from '../../types';
import { api } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import {
  Video,
  Play,
  Plus,
  Trash2,
  Edit2,
  Clock,
  ExternalLink,
  Users,
  CheckCircle2,
  Search,
  Radio,
  Film,
  X
} from 'lucide-react';

interface LiveClassesTabProps {
  liveClasses: LiveClass[];
  recordedClasses: RecordedClass[];
  batches: Batch[];
  courses: Course[];
  programs?: Program[];
  onRefreshData?: () => void;
}

export const LiveClassesTab: React.FC<LiveClassesTabProps> = ({
  liveClasses = [],
  recordedClasses = [],
  batches = [],
  courses = [],
  programs = [],
  onRefreshData
}) => {
  const { t } = useLanguage();
  const [sectionMode, setSectionMode] = useState<'live' | 'recorded'>('live');
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [teachers, setTeachers] = useState<User[]>([]);
  const [topics, setTopics] = useState<AcademicTopic[]>([]);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [batchFilter, setBatchFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'upcoming' | 'live' | 'completed'>('all');

  // Live Class Modal Form (Create & Edit)
  const [showLiveModal, setShowLiveModal] = useState(false);
  const [editingLiveId, setEditingLiveId] = useState<string | null>(null);
  const [liveTitle, setLiveTitle] = useState('');
  const [liveTitleBn, setLiveTitleBn] = useState('');
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [teacherName, setTeacherName] = useState('Subrata Acharya, M.Sc.');
  const [selectedBatchId, setSelectedBatchId] = useState(batches[0]?.id || '');
  const [selectedCourseId, setSelectedCourseId] = useState(courses[0]?.id || '');
  const [selectedTopicId, setSelectedTopicId] = useState('');
  const [liveSubject, setLiveSubject] = useState('Physics');
  const [chapter, setChapter] = useState('Current Electricity');
  const [chapterBn, setChapterBn] = useState('চলতড়িৎ');
  const [scheduledDate, setScheduledDate] = useState(new Date().toISOString().split('T')[0]);
  const [scheduledTime, setScheduledTime] = useState('19:00');
  const [durationMinutes, setDurationMinutes] = useState('90');
  const [provider, setProvider] = useState<'google_meet' | 'zoom' | 'youtube_live' | 'custom'>('google_meet');
  const [meetUrl, setMeetUrl] = useState('https://meet.google.com/pfd-physics-lecture');
  const [meetingPasscode, setMeetingPasscode] = useState('');
  const [joinNotes, setJoinNotes] = useState('');
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [reminderMinutesBefore, setReminderMinutesBefore] = useState('15');
  const [liveStatus, setLiveStatus] = useState<'upcoming' | 'live' | 'completed'>('upcoming');

  // Attach Recording Modal State
  const [attachTarget, setAttachTarget] = useState<LiveClass | null>(null);
  const [attachUrl, setAttachUrl] = useState('');
  const [attachTitle, setAttachTitle] = useState('');
  const [attachDuration, setAttachDuration] = useState('60');
  const [attachSummary, setAttachSummary] = useState('');
  const [attaching, setAttaching] = useState(false);

  // Recorded Video Modal Form (Create & Edit)
  const [showRecModal, setShowRecModal] = useState(false);
  const [editingRecId, setEditingRecId] = useState<string | null>(null);
  const [recTitle, setRecTitle] = useState('');
  const [recTitleBn, setRecTitleBn] = useState('');
  const [recSubject, setRecSubject] = useState('Physics');
  const [recCourseId, setRecCourseId] = useState(courses[0]?.id || '');
  const [recChapter, setRecChapter] = useState('Optics');
  const [recChapterBn, setRecChapterBn] = useState('আলো');
  const [recVideoUrl, setRecVideoUrl] = useState('');
  const [recThumbnail, setRecThumbnail] = useState('');
  const [recDuration, setRecDuration] = useState('60');

  useEffect(() => {
    api.getSubjects().then(setSubjects).catch(console.warn);
    api.getTeachers().then(setTeachers).catch(console.warn);
    api.getTopics().then(setTopics).catch(console.warn);
  }, []);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const openCreateLive = () => {
    const defaultBatch = batches[0];
    setEditingLiveId(null);
    setLiveTitle('');
    setLiveTitleBn('');
    setSelectedTeacherId(defaultBatch?.teacherId || teachers[0]?.id || '');
    setTeacherName(defaultBatch?.teacherName || teachers[0]?.name || 'Subrata Acharya, M.Sc.');
    setSelectedBatchId(defaultBatch?.id || '');
    setSelectedCourseId(defaultBatch?.courseId || courses[0]?.id || '');
    setSelectedTopicId('');
    setLiveSubject('Physics');
    setChapter('Current Electricity');
    setChapterBn('চলতড়িৎ');
    setScheduledDate(new Date().toISOString().split('T')[0]);
    setScheduledTime('19:00');
    setDurationMinutes('90');
    setProvider('google_meet');
    setMeetUrl(defaultBatch?.meetUrl || 'https://meet.google.com/pfd-physics-lecture');
    setMeetingPasscode('');
    setJoinNotes('');
    setReminderEnabled(true);
    setReminderMinutesBefore('15');
    setLiveStatus('upcoming');
    setShowLiveModal(true);
  };

  const openEditLive = (lc: LiveClass) => {
    const dt = new Date(lc.scheduledAt);
    const datePart = Number.isNaN(dt.getTime()) ? new Date().toISOString().split('T')[0] : dt.toISOString().split('T')[0];
    const timePart = Number.isNaN(dt.getTime()) ? '19:00' : dt.toISOString().slice(11, 16);
    setEditingLiveId(lc.id);
    setLiveTitle(lc.title);
    setLiveTitleBn(lc.titleBn || lc.title);
    setSelectedTeacherId(lc.teacherId || '');
    setTeacherName(lc.teacherName);
    setSelectedBatchId(lc.batchId || batches[0]?.id || '');
    setSelectedCourseId(lc.courseId || '');
    setSelectedTopicId(lc.topicId || '');
    setLiveSubject(lc.subject || 'Physics');
    setChapter(lc.chapter || '');
    setChapterBn(lc.chapterBn || lc.chapter || '');
    setScheduledDate(datePart);
    setScheduledTime(timePart);
    setDurationMinutes(String(lc.durationMinutes || 90));
    setProvider(lc.provider || 'google_meet');
    setMeetUrl(lc.meetUrl || '');
    setMeetingPasscode(lc.meetingPasscode || '');
    setJoinNotes(lc.joinNotes || '');
    setReminderEnabled(lc.reminderEnabled !== false);
    setReminderMinutesBefore(String(lc.reminderMinutesBefore ?? 15));
    setLiveStatus(lc.status || 'upcoming');
    setShowLiveModal(true);
  };

  const handleScheduleLive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveTitle || !meetUrl) return;
    try {
      const targetBatchId = selectedBatchId || batches[0]?.id || 'batch-c10-2026';
      const matchedBatch = batches.find(b => b.id === targetBatchId);
      const scheduledDateTime = new Date(`${scheduledDate}T${scheduledTime}:00Z`).toISOString();
      await api.createLiveClass({
        ...(editingLiveId ? { id: editingLiveId } : {}),
        title: liveTitle,
        titleBn: liveTitleBn || liveTitle,
        teacherId: selectedTeacherId || matchedBatch?.teacherId || undefined,
        teacherName,
        batchId: targetBatchId,
        courseId: selectedCourseId || matchedBatch?.courseId || undefined,
        topicId: selectedTopicId || undefined,
        programId: matchedBatch?.programId,
        subject: liveSubject || 'Physics',
        chapter,
        chapterBn: chapterBn || chapter,
        scheduledAt: scheduledDateTime,
        durationMinutes: parseInt(durationMinutes, 10) || 90,
        provider,
        meetUrl,
        meetingPasscode: meetingPasscode.trim() || undefined,
        joinNotes: joinNotes.trim() || undefined,
        reminderEnabled,
        reminderMinutesBefore: parseInt(reminderMinutesBefore, 10) || 15,
        status: liveStatus
      });
      setShowLiveModal(false);
      setEditingLiveId(null);
      setLiveTitle('');
      setLiveTitleBn('');
      onRefreshData?.();
      showToast(editingLiveId ? t('লাইভ ক্লাস আপডেট হয়েছে!', 'Live class updated!') : t('লাইভ ক্লাস সফলভাবে শিডিউল করা হয়েছে!', 'Live class scheduled successfully!'));
    } catch (err) {
      console.error(err);
      showToast(t('লাইভ ক্লাস সংরক্ষণে ত্রুটি হয়েছে', 'Failed to schedule live class'));
    }
  };

  const openAttachRecording = (lc: LiveClass) => {
    setAttachTarget(lc);
    setAttachUrl(lc.recordingUrl || '');
    setAttachTitle(`${lc.title} (Recording)`);
    setAttachDuration(String(lc.durationMinutes || 60));
    setAttachSummary('');
  };

  const handleAttachRecording = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!attachTarget || !attachUrl.trim()) return;
    setAttaching(true);
    try {
      await api.attachLiveClassRecording(attachTarget.id, {
        videoUrl: attachUrl.trim(),
        title: attachTitle.trim() || undefined,
        durationMinutes: parseInt(attachDuration, 10) || attachTarget.durationMinutes,
        summaryBn: attachSummary.trim() || undefined,
        courseId: attachTarget.courseId
      });
      setAttachTarget(null);
      onRefreshData?.();
      showToast(t('রেকর্ডিং লাইভ ক্লাসের সাথে যুক্ত হয়েছে!', 'Recording attached and published to library!'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('রেকর্ডিং যুক্ত করতে ত্রুটি হয়েছে', 'Failed to attach recording'));
    } finally {
      setAttaching(false);
    }
  };

  const handleQuickStatusChange = async (lc: LiveClass, nextStatus: 'upcoming' | 'live' | 'completed') => {
    try {
      await api.createLiveClass({ ...lc, status: nextStatus });
      onRefreshData?.();
      showToast(t(`স্ট্যাটাস "${nextStatus}" করা হয়েছে`, `Live class marked ${nextStatus}`));
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteLive = async (id: string) => {
    try {
      await api.deleteLiveClass(id);
      setConfirmDeleteId(null);
      onRefreshData?.();
      showToast(t('লাইভ ক্লাস মুছে ফেলা হয়েছে।', 'Live class deleted.'));
    } catch (err) {
      console.error(err);
    }
  };

  const openCreateRecorded = () => {
    setEditingRecId(null);
    setRecTitle('');
    setRecTitleBn('');
    setRecSubject('Physics');
    setRecCourseId(courses[0]?.id || '');
    setRecChapter('Optics');
    setRecChapterBn('আলো');
    setRecVideoUrl('');
    setRecThumbnail('');
    setRecDuration('60');
    setShowRecModal(true);
  };

  const openEditRecorded = (rc: RecordedClass) => {
    setEditingRecId(rc.id);
    setRecTitle(rc.title);
    setRecTitleBn(rc.titleBn || rc.title);
    setRecSubject(rc.subject || 'Physics');
    setRecCourseId(rc.courseId || '');
    setRecChapter(rc.chapter || '');
    setRecChapterBn(rc.chapterBn || rc.chapter || '');
    setRecVideoUrl(rc.videoUrl || '');
    setRecThumbnail(rc.thumbnail || '');
    setRecDuration(String(rc.durationMinutes || 60));
    setShowRecModal(true);
  };

  const handleAddRecorded = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recTitle || !recVideoUrl) return;
    try {
      const matchedCourse = courses.find(c => c.id === recCourseId);
      await api.addRecordedClass({
        ...(editingRecId ? { id: editingRecId } : {}),
        title: recTitle,
        titleBn: recTitleBn || recTitle,
        programId: matchedCourse?.programId,
        courseId: recCourseId || undefined,
        subject: recSubject || matchedCourse?.subject || 'Physics',
        chapter: recChapter,
        chapterBn: recChapterBn || recChapter,
        durationMinutes: parseInt(recDuration, 10) || 60,
        videoUrl: recVideoUrl,
        thumbnail: recThumbnail,
        views: editingRecId ? undefined : 1,
        notesAvailable: true,
        summaryBn: 'সম্পূর্ণ অধ্যায়ের গভীর কনসেপ্ট আলোচনা ও গাণিতিক সমস্যা সমাধান।'
      });
      setShowRecModal(false);
      setEditingRecId(null);
      setRecTitle('');
      setRecTitleBn('');
      setRecVideoUrl('');
      onRefreshData?.();
      showToast(editingRecId ? t('রেকর্ডেড ক্লাস আপডেট হয়েছে!', 'Recorded lecture updated!') : t('ভিডিও লেকচার লাইব্রেরিতে যুক্ত হয়েছে!', 'Recorded class added to library!'));
    } catch (err) {
      console.error(err);
      showToast(t('ভিডিও যুক্ত করতে ত্রুটি হয়েছে', 'Failed to add recorded lecture'));
    }
  };

  const handleDeleteRecorded = async (id: string) => {
    try {
      await api.deleteRecordedClass(id);
      setConfirmDeleteId(null);
      onRefreshData?.();
      showToast(t('রেকর্ডেড ক্লাস মুছে ফেলা হয়েছে।', 'Recorded class deleted.'));
    } catch (err) {
      console.error(err);
    }
  };

  const q = searchQuery.trim().toLowerCase();
  const filteredLiveClasses = liveClasses.filter(lc => {
    if (batchFilter !== 'all' && lc.batchId !== batchFilter) return false;
    if (statusFilter !== 'all' && lc.status !== statusFilter) return false;
    if (!q) return true;
    return (
      (lc.title || '').toLowerCase().includes(q) ||
      (lc.titleBn || '').toLowerCase().includes(q) ||
      (lc.chapter || '').toLowerCase().includes(q) ||
      (lc.teacherName || '').toLowerCase().includes(q)
    );
  });

  const filteredRecordedClasses = recordedClasses.filter(rc => {
    if (!q) return true;
    return (
      (rc.title || '').toLowerCase().includes(q) ||
      (rc.titleBn || '').toLowerCase().includes(q) ||
      (rc.chapter || '').toLowerCase().includes(q) ||
      (rc.subject || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-neutral-900 text-white text-xs font-bold shadow-xl border border-neutral-700 flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-[#FF9933]" />
          <span>{toastMsg}</span>
        </div>
      )}
      {/* Top Header */}
      <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-[#FF9933]" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">CMS Control 06</span>
          </div>
          <h3 className="text-lg font-black text-neutral-900 mt-0.5">
            {t('লাইভ ও রেকর্ডেড ক্লাস ম্যানেজমেন্ট', 'Live & Recorded Classes Manager')}
          </h3>
          <p className="text-xs text-neutral-500 mt-0.5">
            {t('গুগল মিট / জুম লিঙ্ক শিডিউল করুন, ভিডিও লেকচার যুক্ত করুন এবং শিক্ষার্থীদের নোটিফিকেশন পাঠান', 'Schedule live classes with Google Meet/Zoom, upload recordings, and notify students')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {sectionMode === 'live' ? (
            <button
              onClick={openCreateLive}
              className="px-4 py-2 bg-[#FF9933] text-black font-extrabold text-xs rounded-xl hover:bg-[#ffaa55] flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>{t('নতুন লাইভ ক্লাস শিডিউল', 'Schedule Live Class')}</span>
            </button>
          ) : (
            <button
              onClick={openCreateRecorded}
              className="px-4 py-2 bg-neutral-900 text-white font-extrabold text-xs rounded-xl hover:bg-black flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4 text-[#FF9933]" />
              <span>{t('ভিডিও লেকচার আপলোড', 'Add Recorded Lecture')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Mode Switcher + Search & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-neutral-200 pb-3">
        <div className="flex gap-2">
          <button
            onClick={() => setSectionMode('live')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              sectionMode === 'live'
                ? 'bg-[#FF9933] text-black shadow-xs font-black'
                : 'bg-neutral-100 text-neutral-600 hover:text-black'
            }`}
          >
            <Video className="w-4 h-4" />
            <span>{t('আসন্ন লাইভ ক্লাসসমূহ', 'Live Sessions')} ({filteredLiveClasses.length})</span>
          </button>
          <button
            onClick={() => setSectionMode('recorded')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              sectionMode === 'recorded'
                ? 'bg-neutral-900 text-white shadow-xs font-black'
                : 'bg-neutral-100 text-neutral-600 hover:text-black'
            }`}
          >
            <Play className="w-4 h-4 text-[#FF9933]" />
            <span>{t('রেকর্ডেড ভিডিও লাইব্রেরি', 'Recorded Lectures Library')} ({filteredRecordedClasses.length})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {sectionMode === 'live' && (
            <>
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value as 'all' | 'upcoming' | 'live' | 'completed')}
                className="px-3 py-1.5 rounded-xl border border-neutral-200 bg-white text-xs font-bold"
              >
                <option value="all">{t('সকল স্ট্যাটাস', 'All Status')}</option>
                <option value="upcoming">Upcoming</option>
                <option value="live">Live Now</option>
                <option value="completed">Completed</option>
              </select>
              <select
                value={batchFilter}
                onChange={e => setBatchFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-neutral-200 bg-white text-xs font-bold max-w-[180px]"
              >
                <option value="all">{t('সকল ব্যাচ', 'All Batches')}</option>
                {batches.map(b => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </>
          )}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={t('ক্লাস, অধ্যায় বা শিক্ষক...', 'Search class or chapter...')}
              className="pl-8 pr-3 py-1.5 rounded-xl border border-neutral-200 bg-white text-xs w-48 sm:w-56"
            />
          </div>
        </div>
      </div>

      {/* LIVE CLASSES LIST */}
      {sectionMode === 'live' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredLiveClasses.map(lc => {
            const batch = batches.find(b => b.id === lc.batchId);
            return (
              <div key={lc.id} className="bg-white dark:bg-[#161616] p-5 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#FF9933]">
                      {lc.chapterBn || lc.chapter}
                      {lc.provider ? ` · ${lc.provider.replace('_', ' ')}` : ''}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${lc.status === 'live' ? 'bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-300' : 'bg-neutral-100 dark:bg-white/10 text-neutral-600 dark:text-gray-300'}`}>
                      {lc.status.toUpperCase()}
                    </span>
                  </div>

                  <h4 className="text-sm font-bold text-neutral-900 dark:text-white">{lc.titleBn || lc.title}</h4>
                  <p className="text-xs text-neutral-500 dark:text-gray-400">{lc.title}</p>

                  <div className="text-xs text-neutral-600 dark:text-gray-300 space-y-1 pt-1">
                    <p className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-neutral-400" />
                      <span>{lc.teacherName} {batch ? `· ${batch.name}` : ''}</span>
                    </p>
                    <p className="flex items-center gap-1.5 font-mono tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-neutral-400" />
                      <span>{new Date(lc.scheduledAt).toLocaleString()} · {lc.durationMinutes} mins</span>
                    </p>
                    {lc.recordingAvailable && (
                      <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                        <Film className="w-3.5 h-3.5" />
                        <span>Recording Attached</span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-neutral-100 dark:border-white/10">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <a
                      href={lc.meetUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-neutral-900 dark:bg-[#FF9933] text-white dark:text-[#111111] hover:opacity-90 font-bold text-xs flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-[#FF9933] dark:text-[#111111]" />
                      <span>Join Room</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => openAttachRecording(lc)}
                      className="px-2.5 py-1.5 rounded-xl bg-orange-50 dark:bg-[#FF9933]/15 text-[#FF9933] hover:bg-orange-100 font-bold text-xs flex items-center gap-1"
                    >
                      <Film className="w-3.5 h-3.5" />
                      <span>{lc.recordingAvailable ? t('রেকর্ডিং আপডেট', 'Update Rec') : t('রেকর্ডিং যুক্ত', 'Attach Rec')}</span>
                    </button>
                    {lc.status === 'upcoming' && (
                      <button
                        type="button"
                        onClick={() => handleQuickStatusChange(lc, 'live')}
                        className="px-2.5 py-1.5 rounded-xl bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300 hover:bg-red-100 font-bold text-xs"
                      >
                        Go Live
                      </button>
                    )}
                    {lc.status === 'live' && (
                      <button
                        type="button"
                        onClick={() => handleQuickStatusChange(lc, 'completed')}
                        className="px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 font-bold text-xs"
                      >
                        Mark Completed
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditLive(lc)}
                      className="p-1.5 text-neutral-500 dark:text-gray-400 hover:text-black dark:hover:text-white rounded-lg hover:bg-neutral-100 dark:hover:bg-white/10"
                      title={t('সম্পাদনা করুন', 'Edit session')}
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    {confirmDeleteId === lc.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleDeleteLive(lc.id)}
                          className="px-2 py-1 bg-red-600 text-white font-bold text-[10px] rounded-lg"
                        >
                          {t('নিশ্চিত?', 'Confirm?')}
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-1.5 py-1 bg-neutral-200 text-neutral-700 text-[10px] rounded-lg"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setConfirmDeleteId(lc.id)}
                        className="p-1.5 text-neutral-400 hover:text-red-500 rounded-lg hover:bg-neutral-50 dark:hover:bg-white/10"
                        title="Delete session"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* RECORDED CLASSES LIST */}
      {sectionMode === 'recorded' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {filteredRecordedClasses.map(rc => (
            <div key={rc.id} className="bg-white dark:bg-[#161616] rounded-2xl border border-neutral-200 dark:border-white/10 overflow-hidden shadow-xs flex flex-col justify-between">
              <div className="relative aspect-video bg-gradient-to-br from-[#111111] via-[#1c1c1c] to-[#2a1a08]">
                {rc.thumbnail ? (
                  <img
                    src={rc.thumbnail}
                    alt={rc.title}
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

              <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-bold text-[#FF9933] uppercase">{rc.chapterBn || rc.chapter}</span>
                  <h4 className="text-xs font-bold text-neutral-900 dark:text-white line-clamp-2 mt-0.5">{rc.titleBn || rc.title}</h4>
                  <p className="text-[11px] text-neutral-500 dark:text-gray-400 line-clamp-1">{rc.title}</p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-neutral-100 text-xs">
                  <span className="text-neutral-400 text-[11px] font-mono tabular-nums">{rc.views || 0} views</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditRecorded(rc)}
                      className="text-neutral-500 hover:text-black p-1 rounded hover:bg-neutral-100"
                      title={t('সম্পাদনা করুন', 'Edit lecture')}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    {confirmDeleteId === rc.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleDeleteRecorded(rc.id)}
                          className="px-2 py-0.5 bg-red-600 text-white font-bold text-[10px] rounded"
                        >
                          {t('নিশ্চিত?', 'Confirm?')}
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-1.5 py-0.5 bg-neutral-200 text-neutral-700 text-[10px] rounded"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setConfirmDeleteId(rc.id)}
                        className="text-neutral-400 hover:text-red-500 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Schedule / Edit Live Modal */}
      {showLiveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-neutral-200 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <h3 className="text-base font-bold text-neutral-900">
              {editingLiveId ? t('লাইভ ক্লাস সম্পাদনা করুন', 'Edit Live Lecture') : t('নতুন লাইভ ফিজিক্স ক্লাস শিডিউল করুন', 'Schedule Live Physics Lecture')}
            </h3>

            <form onSubmit={handleScheduleLive} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('লেকচার টপিক / অধ্যায় শিরোনাম (বাংলা) *', 'Topic Title (Bengali) *')}
                </label>
                <input
                  type="text"
                  required
                  value={liveTitleBn}
                  onChange={e => setLiveTitleBn(e.target.value)}
                  placeholder="e.g. চলতড়িৎ: সমান্তরাল ও শ্রেণি সমবায়ের বিশেষ গাণিতিক বিশ্লেষণ"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('লেকচার শিরোনাম (English) *', 'Topic Title (English) *')}
                </label>
                <input
                  type="text"
                  required
                  value={liveTitle}
                  onChange={e => setLiveTitle(e.target.value)}
                  placeholder="e.g. Current Electricity: Resistor Combinations and Advanced Numericals"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {t('শিক্ষক *', 'Faculty / Teacher')}
                  </label>
                  <select
                    value={selectedTeacherId}
                    onChange={e => {
                      const tch = teachers.find(item => item.id === e.target.value);
                      setSelectedTeacherId(e.target.value);
                      if (tch) setTeacherName(tch.name);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-xs bg-white"
                  >
                    <option value="">-- Select Teacher --</option>
                    {teachers.map(tch => (
                      <option key={tch.id} value={tch.id}>{tch.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {t('ব্যাচ নির্বাচন *', 'Target Batch')}
                  </label>
                  <select
                    value={selectedBatchId}
                    onChange={e => {
                      const nextB = batches.find(b => b.id === e.target.value);
                      setSelectedBatchId(e.target.value);
                      if (nextB?.courseId) setSelectedCourseId(nextB.courseId);
                      if (nextB?.meetUrl) setMeetUrl(nextB.meetUrl);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-xs bg-white"
                  >
                    {batches.filter(b => !b.archived).map(b => (
                      <option key={b.id} value={b.id}>
                        {b.name} {programs.find(p => p.id === b.programId) ? `(${programs.find(p => p.id === b.programId)?.name})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {t('কোর্স (Course)', 'Course')}
                  </label>
                  <select
                    value={selectedCourseId}
                    onChange={e => setSelectedCourseId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-xs bg-white"
                  >
                    <option value="">-- Optional Course --</option>
                    {courses.filter(c => !c.archived).map(c => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {t('টপিক (Topic)', 'Topic (Optional)')}
                  </label>
                  <select
                    value={selectedTopicId}
                    onChange={e => setSelectedTopicId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-xs bg-white"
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
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {t('বিষয়', 'Subject')}
                  </label>
                  <select
                    value={liveSubject}
                    onChange={e => setLiveSubject(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-xs bg-white"
                  >
                    {(subjects.length > 0 ? subjects : [{ id: 'sub-phy', name: 'Physics' }, { id: 'sub-math', name: 'Mathematics' }, { id: 'sub-chem', name: 'Chemistry' }]).map(sub => (
                      <option key={sub.id} value={sub.name}>{sub.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {t('অধ্যায়', 'Chapter')}
                  </label>
                  <input
                    type="text"
                    value={chapter}
                    onChange={e => setChapter(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {t('তারিখ *', 'Date')}
                  </label>
                  <input
                    type="date"
                    required
                    value={scheduledDate}
                    onChange={e => setScheduledDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {t('সময় *', 'Start Time')}
                  </label>
                  <input
                    type="time"
                    required
                    value={scheduledTime}
                    onChange={e => setScheduledTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {t('সময়কাল (মিনিট)', 'Duration')}
                  </label>
                  <input
                    type="number"
                    value={durationMinutes}
                    onChange={e => setDurationMinutes(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {t('প্রোভাইডার *', 'Live Provider')}
                  </label>
                  <select
                    value={provider}
                    onChange={e => setProvider(e.target.value as 'google_meet' | 'zoom' | 'youtube_live' | 'custom')}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs bg-white"
                  >
                    <option value="google_meet">Google Meet</option>
                    <option value="zoom">Zoom Video</option>
                    <option value="youtube_live">YouTube Live</option>
                    <option value="custom">Custom Link</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {t('স্থিতি', 'Status')}
                  </label>
                  <select
                    value={liveStatus}
                    onChange={e => setLiveStatus(e.target.value as 'upcoming' | 'live' | 'completed')}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs bg-white font-bold"
                  >
                    <option value="upcoming">Upcoming</option>
                    <option value="live">Live Now</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {t('পাসকোড (ঐচ্ছিক)', 'Passcode')}
                  </label>
                  <input
                    type="text"
                    value={meetingPasscode}
                    onChange={e => setMeetingPasscode(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('মিটিং / রুম লিঙ্ক *', 'Meeting Link *')}
                </label>
                <input
                  type="url"
                  required
                  value={meetUrl}
                  onChange={e => setMeetUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-mono"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {t('জয়েনিং নির্দেশনা', 'Join Notes')}
                  </label>
                  <input
                    type="text"
                    value={joinNotes}
                    onChange={e => setJoinNotes(e.target.value)}
                    placeholder="Keep notebook & formula sheet ready"
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs"
                  />
                </div>
                <div className="flex items-center gap-3 pt-4">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={reminderEnabled}
                      onChange={e => setReminderEnabled(e.target.checked)}
                      className="rounded accent-[#FF9933]"
                    />
                    <span>Reminder</span>
                  </label>
                  {reminderEnabled && (
                    <select
                      value={reminderMinutesBefore}
                      onChange={e => setReminderMinutesBefore(e.target.value)}
                      className="px-2 py-1.5 rounded-lg border border-neutral-300 text-xs bg-white"
                    >
                      <option value="10">10 min before</option>
                      <option value="15">15 min before</option>
                      <option value="30">30 min before</option>
                    </select>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowLiveModal(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-semibold"
                >
                  {t('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#FF9933] text-black font-extrabold text-xs rounded-xl hover:bg-[#ffaa55]"
                >
                  {editingLiveId ? t('পরিবর্তন সংরক্ষণ করুন', 'Update Session') : t('শিডিউল ও নোটিফাই করুন', 'Schedule & Broadcast')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Recorded Video Modal */}
      {showRecModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-neutral-200 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-neutral-900">
              {editingRecId ? t('রেকর্ডেড ক্লাস সম্পাদনা করুন', 'Edit Recorded Lecture') : t('নতুন রেকর্ডেড ক্লাস যুক্ত করুন', 'Add Recorded Lecture Video')}
            </h3>

            <form onSubmit={handleAddRecorded} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('ভিডিও শিরোনাম (বাংলা) *', 'Title (Bengali) *')}
                </label>
                <input
                  type="text"
                  required
                  value={recTitleBn}
                  onChange={e => setRecTitleBn(e.target.value)}
                  placeholder="e.g. আলোর প্রতিফলন ও দর্পণের সমীকরণ সম্পূর্ণ লেকচার"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('ভিডিও শিরোনাম (English) *', 'Title (English) *')}
                </label>
                <input
                  type="text"
                  required
                  value={recTitle}
                  onChange={e => setRecTitle(e.target.value)}
                  placeholder="e.g. Reflection of Light and Mirror Formula Deep Dive"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {t('কোর্স', 'Course')}
                  </label>
                  <select
                    value={recCourseId}
                    onChange={e => {
                      const nextId = e.target.value;
                      setRecCourseId(nextId);
                      const matched = courses.find(c => c.id === nextId);
                      if (matched?.subject) setRecSubject(matched.subject);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs bg-white"
                  >
                    <option value="">{t('সাধারণ / কোর্স নির্বাচন', 'Select Course (Optional)')}</option>
                    {courses.filter(c => !c.archived).map(c => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {t('বিষয়', 'Subject')}
                  </label>
                  <select
                    value={recSubject}
                    onChange={e => setRecSubject(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs bg-white"
                  >
                    {(subjects.length > 0 ? subjects : [{ id: 'sub-phy', name: 'Physics' }, { id: 'sub-math', name: 'Mathematics' }, { id: 'sub-chem', name: 'Chemistry' }]).map(sub => (
                      <option key={sub.id} value={sub.name}>{sub.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {t('অধ্যায়', 'Chapter')}
                  </label>
                  <input
                    type="text"
                    value={recChapter}
                    onChange={e => setRecChapter(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {t('সময়কাল (মিনিট)', 'Duration (Mins)')}
                  </label>
                  <input
                    type="number"
                    value={recDuration}
                    onChange={e => setRecDuration(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('ভিডিও URL (YouTube Embed / MP4 / Vimeo) *', 'Video Stream URL *')}
                </label>
                <input
                  type="url"
                  required
                  value={recVideoUrl}
                  onChange={e => setRecVideoUrl(e.target.value)}
                  placeholder="https://www.youtube.com/embed/..."
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('থাম্বনেইল ইমেজ URL', 'Thumbnail Image URL')}
                </label>
                <input
                  type="url"
                  value={recThumbnail}
                  onChange={e => setRecThumbnail(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowRecModal(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-semibold"
                >
                  {t('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#FF9933] text-black font-extrabold text-xs rounded-xl hover:bg-[#ffaa55]"
                >
                  {t('সংরক্ষণ করুন', 'Save Video')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Attach Recording to Live Class Modal */}
      {attachTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-[#161616] rounded-2xl max-w-md w-full p-6 border border-neutral-200 dark:border-white/10 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-neutral-100 dark:border-white/10">
              <div>
                <h3 className="text-base font-bold text-neutral-900 dark:text-white">
                  {t('লাইভ ক্লাস রেকর্ডিং যুক্ত করুন', 'Attach Session Recording')}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-gray-400 truncate max-w-xs">{attachTarget.title}</p>
              </div>
              <button type="button" onClick={() => setAttachTarget(null)} className="p-1 text-neutral-400 hover:text-black">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAttachRecording} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-700 dark:text-gray-300 mb-1">
                  {t('রেকর্ডিং ভিডিও URL *', 'Recording Video URL (Embed / MP4 / /api/uploads/) *')}
                </label>
                <input
                  type="text"
                  required
                  value={attachUrl}
                  onChange={e => setAttachUrl(e.target.value)}
                  placeholder="https://www.youtube.com/embed/..."
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white font-mono"
                />
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-2">
                  <label className="block font-semibold text-neutral-700 dark:text-gray-300 mb-1">Title</label>
                  <input
                    type="text"
                    value={attachTitle}
                    onChange={e => setAttachTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 dark:text-gray-300 mb-1">Mins</label>
                  <input
                    type="number"
                    value={attachDuration}
                    onChange={e => setAttachDuration(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 dark:text-gray-300 mb-1">Summary</label>
                <textarea
                  rows={2}
                  value={attachSummary}
                  onChange={e => setAttachSummary(e.target.value)}
                  placeholder="Key takeaways from this live session..."
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAttachTarget(null)}
                  className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-white/10 font-semibold text-neutral-700 dark:text-gray-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={attaching}
                  className="px-4 py-2 rounded-xl bg-[#FF9933] text-[#111111] font-extrabold hover:bg-[#ffaa55] disabled:opacity-50"
                >
                  {attaching ? 'Saving...' : 'Publish Recording'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
