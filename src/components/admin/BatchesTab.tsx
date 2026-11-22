import React, { useState, useEffect } from 'react';
import { Batch, BatchWorkflowStatus, Board, ClassLevel, Course, Medium, Program, Subject, User } from '../../types';
import { api } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import {
  Plus,
  CheckCircle2,
  XCircle,
  Edit2,
  Trash2,
  Search,
  ExternalLink,
  Users,
  Video,
  Clock,
  BookOpen,
  Copy,
  Archive,
  ArrowUp,
  ArrowDown,
  Megaphone,
  Check,
  GripVertical,
  UserPlus,
  X
} from 'lucide-react';
import { CriticalConfirmModal, CriticalConfirmConfig } from './CriticalConfirmModal';

interface BatchesTabProps {
  batches: Batch[];
  courses: Course[];
  programs: Program[];
  onRefreshData?: () => void;
}

const WORKFLOW_BADGE_MAP: Record<BatchWorkflowStatus, string> = {
  draft: 'bg-neutral-100 dark:bg-white/10 text-neutral-600 dark:text-gray-300',
  published: 'bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300',
  active: 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  completed: 'bg-neutral-200 dark:bg-white/15 text-neutral-800 dark:text-gray-200',
  archived: 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300'
};

export const BatchesTab: React.FC<BatchesTabProps> = ({
  batches = [],
  courses = [],
  programs = [],
  onRefreshData
}) => {
  const { t, lang } = useLanguage();
  const [selectedProgramFilter, setSelectedProgramFilter] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | BatchWorkflowStatus>('all');
  const [sortBy, setSortBy] = useState<'order' | 'name' | 'enrolled'>('order');
  const [searchQuery, setSearchQuery] = useState('');
  const [teachers, setTeachers] = useState<User[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [boards, setBoards] = useState<Board[]>([]);
  const [mediums, setMediums] = useState<Medium[]>([]);
  const [classes, setClasses] = useState<ClassLevel[]>([]);
  const [students, setStudents] = useState<User[]>([]);

  // Modal & Feedback State
  const [showModal, setShowModal] = useState(false);
  const [editingBatch, setEditingBatch] = useState<Batch | null>(null);
  const [draggedBatchId, setDraggedBatchId] = useState<string | null>(null);
  const [criticalConfirm, setCriticalConfirm] = useState<CriticalConfirmConfig | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Student Roster Modal State
  const [rosterBatch, setRosterBatch] = useState<Batch | null>(null);
  const [rosterStudentIds, setRosterStudentIds] = useState<string[]>([]);
  const [rosterSearch, setRosterSearch] = useState('');
  const [savingRoster, setSavingRoster] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  useEffect(() => {
    Promise.all([
      api.getTeachers().catch(() => []),
      api.getSubjects().catch(() => []),
      api.getBoards().catch(() => []),
      api.getMediums().catch(() => []),
      api.getClasses().catch(() => []),
      api.getStudents().catch(() => [])
    ]).then(([tData, sData, bData, mData, cData, stData]) => {
      if (Array.isArray(tData)) setTeachers(tData);
      if (Array.isArray(sData)) setSubjects(sData);
      if (Array.isArray(bData)) setBoards(bData);
      if (Array.isArray(mData)) setMediums(mData);
      if (Array.isArray(cData)) setClasses(cData);
      if (Array.isArray(stData)) setStudents(stData);
    });
  }, []);

  // Form Fields
  const [name, setName] = useState('');
  const [nameBn, setNameBn] = useState('');
  const [programId, setProgramId] = useState('');
  const [boardId, setBoardId] = useState('');
  const [mediumId, setMediumId] = useState('');
  const [classId, setClassId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([]);
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>(['sub-phy']);
  const [selectedTeacherIds, setSelectedTeacherIds] = useState<string[]>([]);
  const [schedule, setSchedule] = useState('Mon, Wed, Fri 7:00 PM - 8:30 PM');
  const [scheduleBn, setScheduleBn] = useState('সোম, বুধ, শুক্র সন্ধ্যা ৭:০০ - ৮:৩০');
  const [classTiming, setClassTiming] = useState('07:00 PM - 08:30 PM');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('2026-12-31');
  const [capacity, setCapacity] = useState('60');
  const [price, setPrice] = useState('1999');
  const [enrollmentOpen, setEnrollmentOpen] = useState(true);
  const [enrollmentRule, setEnrollmentRule] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [teacherName, setTeacherName] = useState('Subrata Acharya, M.Sc.');
  const [meetUrl, setMeetUrl] = useState('https://meet.google.com/pfd-live-room');
  const [bannerUrl, setBannerUrl] = useState('');
  const [description, setDescription] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const [workflowStatus, setWorkflowStatus] = useState<BatchWorkflowStatus>('active');
  const [status, setStatus] = useState<'upcoming' | 'ongoing' | 'completed'>('ongoing');

  const sortedPrograms = [...programs].sort((a, b) => (a.order || 999) - (b.order || 999));

  const getCoursesForProgram = (pid: string) => {
    const matched = courses.filter(c => c.programId === pid);
    return matched.length > 0 ? matched : courses;
  };

  const resetForm = () => {
    const defaultProg = sortedPrograms[0];
    const defaultProgId = defaultProg?.id || defaultProg?.code || 'prog-class-9';
    const defaultCourses = getCoursesForProgram(defaultProgId);
    const defaultCourseId = defaultCourses[0]?.id || '';
    const defaultTeacher = teachers[0];

    setEditingBatch(null);
    setName('');
    setNameBn('');
    setProgramId(defaultProgId);
    setBoardId(boards[0]?.id || 'board-wbbse');
    setMediumId(mediums[0]?.id || 'med-bn');
    setClassId(classes[0]?.id || 'class-10');
    setCourseId(defaultCourseId);
    setSelectedCourseIds(defaultCourseId ? [defaultCourseId] : []);
    setSelectedSubjectIds(defaultProg?.subjectIds && defaultProg.subjectIds.length > 0 ? defaultProg.subjectIds : ['sub-phy']);
    setSelectedTeacherIds(defaultTeacher?.id ? [defaultTeacher.id] : []);
    setSchedule('Mon, Wed, Fri 7:00 PM - 8:30 PM');
    setScheduleBn('সোম, বুধ, শুক্র সন্ধ্যা ৭:০০ - ৮:৩০');
    setClassTiming('07:00 PM - 08:30 PM');
    setStartDate(new Date().toISOString().split('T')[0]);
    setEndDate('2026-12-31');
    setCapacity('60');
    setPrice((defaultProg?.basePrice || 1999).toString());
    setEnrollmentOpen(true);
    setEnrollmentRule('');
    setTeacherId(defaultTeacher?.id || '');
    setTeacherName(defaultTeacher?.name || 'Subrata Acharya, M.Sc.');
    setMeetUrl('https://meet.google.com/pfd-live-room');
    setBannerUrl('');
    setDescription('');
    setAnnouncement('');
    setWorkflowStatus('active');
    setStatus('ongoing');
  };

  const handleOpenCreate = () => {
    resetForm();
    setShowModal(true);
  };

  const handleOpenEdit = (b: Batch) => {
    const matchedTeacher = teachers.find(
      tch => tch.id === b.teacherId || tch.name === b.teacherName
    );
    const matchedProg = programs.find(p => p.id === b.programId || p.code === b.programId);
    const initialCourseId = b.courseId || getCoursesForProgram(b.programId || '')[0]?.id || '';
    const initialCourseIds = b.courseIds && b.courseIds.length > 0 ? b.courseIds : initialCourseId ? [initialCourseId] : [];
    const initialTeacherIds = b.teacherIds && b.teacherIds.length > 0
      ? b.teacherIds
      : b.teacherId
      ? [b.teacherId]
      : matchedTeacher?.id
      ? [matchedTeacher.id]
      : [];
    const derivedWorkflow: BatchWorkflowStatus = b.workflowStatus
      || (b.archived ? 'archived' : b.status === 'completed' ? 'completed' : b.status === 'upcoming' ? 'published' : 'active');

    setEditingBatch(b);
    setName(b.name);
    setNameBn(b.nameBn || b.name);
    setProgramId(b.programId || sortedPrograms[0]?.id || '');
    setBoardId(b.boardId || '');
    setMediumId(b.mediumId || '');
    setClassId(b.classId || '');
    setCourseId(initialCourseId);
    setSelectedCourseIds(initialCourseIds);
    setSelectedSubjectIds(
      b.subjectIds && b.subjectIds.length > 0
        ? b.subjectIds
        : matchedProg?.subjectIds && matchedProg.subjectIds.length > 0
        ? matchedProg.subjectIds
        : ['sub-phy']
    );
    setSelectedTeacherIds(initialTeacherIds);
    setSchedule(b.schedule);
    setScheduleBn(b.scheduleBn || b.schedule);
    setClassTiming(b.classTiming || '');
    setStartDate(b.startDate || new Date().toISOString().split('T')[0]);
    setEndDate(b.endDate || '2026-12-31');
    setCapacity(b.capacity.toString());
    setPrice((b.price ?? matchedProg?.basePrice ?? 1999).toString());
    setEnrollmentOpen(b.enrollmentOpen !== false);
    setEnrollmentRule(b.enrollmentRule || '');
    setTeacherId(b.teacherId || matchedTeacher?.id || '');
    setTeacherName(b.teacherName || matchedTeacher?.name || '');
    setMeetUrl(b.meetUrl || 'https://meet.google.com/pfd-live-room');
    setBannerUrl(b.bannerUrl || '');
    setDescription(b.description || '');
    setAnnouncement(b.announcement || '');
    setWorkflowStatus(derivedWorkflow);
    setStatus(b.status || 'ongoing');
    setShowModal(true);
  };

  const handleProgramChangeInModal = (newProgId: string) => {
    setProgramId(newProgId);
    const matchedProg = programs.find(p => p.id === newProgId || p.code === newProgId);
    if (matchedProg?.subjectIds && matchedProg.subjectIds.length > 0) {
      setSelectedSubjectIds(matchedProg.subjectIds);
    }
    if (matchedProg?.basePrice && !editingBatch) {
      setPrice(matchedProg.basePrice.toString());
    }
    const progCourses = courses.filter(c => c.programId === newProgId);
    if (progCourses.length > 0 && !progCourses.some(c => c.id === courseId)) {
      setCourseId(progCourses[0].id);
      setSelectedCourseIds([progCourses[0].id]);
    }
  };

  const handleWorkflowChange = async (b: Batch, nextWorkflow: BatchWorkflowStatus) => {
    try {
      await api.updateBatchWorkflow(b.id, nextWorkflow);
      showToast(t(`ব্যাচ স্ট্যাটাস "${nextWorkflow}" করা হয়েছে।`, `Batch workflow updated to ${nextWorkflow}.`));
      onRefreshData?.();
    } catch (err) {
      console.error('Failed to change batch workflow:', err);
    }
  };

  const openRosterModal = (b: Batch) => {
    const linked = new Set<string>(b.studentIds || []);
    students.forEach(s => {
      if (s.currentBatchId === b.id) linked.add(s.id);
    });
    setRosterBatch(b);
    setRosterStudentIds(Array.from(linked));
    setRosterSearch('');
  };

  const handleSaveRoster = async () => {
    if (!rosterBatch) return;
    setSavingRoster(true);
    try {
      await api.updateBatchStudents(rosterBatch.id, rosterStudentIds, 'set');
      showToast(t('ব্যাচের শিক্ষার্থী তালিকা আপডেট হয়েছে।', 'Batch student roster saved!'));
      setRosterBatch(null);
      onRefreshData?.();
    } catch (err) {
      console.error('Failed to update batch roster:', err);
    } finally {
      setSavingRoster(false);
    }
  };

  const handleToggleStatus = async (b: Batch) => {
    try {
      await api.toggleBatchStatus(b.id);
      showToast(t('ব্যাচের স্ট্যাটাস আপডেট হয়েছে।', 'Batch status updated.'));
      onRefreshData?.();
    } catch (err) {
      console.error('Failed to toggle batch status:', err);
    }
  };

  const handleDuplicateBatch = async (b: Batch) => {
    try {
      await api.duplicateBatch(b.id);
      showToast(t('ব্যাচের ডুপ্লিকেট কপি তৈরি হয়েছে!', 'Batch duplicated cleanly!'));
      onRefreshData?.();
    } catch (err) {
      console.error('Failed to duplicate batch:', err);
    }
  };

  const handleArchiveToggle = async (b: Batch) => {
    try {
      await api.archiveBatch(b.id);
      showToast(t('ব্যাচ আর্কাইভ স্থিতি আপডেট হয়েছে।', 'Batch archive status updated.'));
      onRefreshData?.();
    } catch (err) {
      console.error('Failed to archive batch:', err);
    }
  };

  const handleMoveOrder = async (b: Batch, direction: 'up' | 'down') => {
    const sorted = [...batches].sort((a, x) => (a.order || 999) - (x.order || 999));
    const currIdx = sorted.findIndex(item => item.id === b.id);
    if (currIdx === -1) return;
    if (direction === 'up' && currIdx === 0) return;
    if (direction === 'down' && currIdx === sorted.length - 1) return;
    const targetIdx = direction === 'up' ? currIdx - 1 : currIdx + 1;
    const tmp = sorted[currIdx];
    sorted[currIdx] = sorted[targetIdx];
    sorted[targetIdx] = tmp;
    try {
      await api.reorderBatches(sorted.map(item => item.id));
      onRefreshData?.();
    } catch (err) {
      console.error('Failed to reorder batches:', err);
    }
  };

  const handleDropBatch = async (targetBatchId: string) => {
    if (!draggedBatchId || draggedBatchId === targetBatchId) {
      setDraggedBatchId(null);
      return;
    }
    const sorted = [...batches].sort((a, x) => (a.order || 999) - (x.order || 999));
    const fromIdx = sorted.findIndex(item => item.id === draggedBatchId);
    const toIdx = sorted.findIndex(item => item.id === targetBatchId);
    if (fromIdx === -1 || toIdx === -1) {
      setDraggedBatchId(null);
      return;
    }
    const [moved] = sorted.splice(fromIdx, 1);
    sorted.splice(toIdx, 0, moved);
    setDraggedBatchId(null);
    try {
      await api.reorderBatches(sorted.map(item => item.id));
      showToast(t('ব্যাচের ক্রম আপডেট হয়েছে।', 'Batch display order updated.'));
      onRefreshData?.();
    } catch (err) {
      console.error('Failed to reorder batches:', err);
    }
  };

  const requestDeleteBatch = (b: Batch) => {
    setCriticalConfirm({
      title: t('ব্যাচ মুছে ফেলুন', `Delete Batch: ${b.name}`),
      description: t(
        `আপনি কি "${b.name}" ব্যাচটি মুছে ফেলতে চান? লাইভ ক্লাস, অ্যাসাইনমেন্ট বা ভর্তি থাকা শিক্ষার্থী যুক্ত থাকলে আর্কাইভ করাই নিরাপদ।`,
        `Are you sure you want to delete "${b.name}"? If live classes, assignments, or students are linked, archiving is safer.`
      ),
      confirmLabel: t('মুছে ফেলুন', 'Delete Batch'),
      dangerTone: 'danger',
      secondaryActionLabel: t('ব্যাচ আর্কাইভ করুন', 'Archive Instead'),
      onSecondaryAction: async () => {
        if (!b.archived) await api.archiveBatch(b.id);
        showToast(t('ব্যাচ আর্কাইভ করা হয়েছে।', 'Batch archived safely.'));
        onRefreshData?.();
      },
      onConfirm: async () => {
        try {
          await api.deleteBatch(b.id, false);
          showToast(t('ব্যাচ মুছে ফেলা হয়েছে।', 'Batch deleted successfully.'));
          onRefreshData?.();
        } catch (err) {
          const apiErr = err as Error & { code?: string; dependencies?: { label: string; count: number }[] };
          if (apiErr.code === 'HAS_DEPENDENCIES') {
            setCriticalConfirm({
              title: t('নির্ভরশীল ডেটা রয়েছে — জোরপূর্বক মুছবেন?', `Force Delete "${b.name}"?`),
              description: t(
                'এই ব্যাচের সাথে নিচের রেকর্ডগুলো যুক্ত আছে। স্থায়ীভাবে মুছতে আপনার অ্যাডমিন পাসওয়ার্ড নিশ্চিত করুন।',
                'This batch has linked records below. Confirm your administrator password to permanently force-delete it.'
              ),
              confirmLabel: t('স্থায়ীভাবে মুছুন', 'Force Delete Permanently'),
              dangerTone: 'danger',
              requireReauth: true,
              dependencies: apiErr.dependencies || [],
              secondaryActionLabel: t('নিরাপদে আর্কাইভ করুন', 'Archive Safely'),
              onSecondaryAction: async () => {
                if (!b.archived) await api.archiveBatch(b.id);
                showToast(t('ব্যাচ আর্কাইভ করা হয়েছে।', 'Batch archived safely.'));
                onRefreshData?.();
              },
              onConfirm: async () => {
                await api.deleteBatch(b.id, true);
                showToast(t('ব্যাচ স্থায়ীভাবে মুছে ফেলা হয়েছে।', 'Batch force-deleted.'));
                onRefreshData?.();
              }
            });
            throw new Error(apiErr.message);
          }
          throw err;
        }
      }
    });
  };

  const handleSaveBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const matchedProgram = programs.find(p => p.id === programId || p.code === programId);
    const resolvedCourseIds = selectedCourseIds.length > 0
      ? selectedCourseIds
      : courseId
      ? [courseId]
      : editingBatch?.courseId
      ? [editingBatch.courseId]
      : courses[0]?.id
      ? [courses[0].id]
      : [];
    const primaryCourseId = courseId || resolvedCourseIds[0] || '';
    const matchedCourse = courses.find(c => c.id === primaryCourseId);
    const resolvedTeacherIds = selectedTeacherIds.length > 0
      ? selectedTeacherIds
      : teacherId
      ? [teacherId]
      : [];
    const primaryTeacherId = resolvedTeacherIds[0] || teacherId;
    const matchedTeacher = teachers.find(tch => tch.id === primaryTeacherId);
    const resolvedTeacherNames = resolvedTeacherIds.length > 0
      ? resolvedTeacherIds.map(id => teachers.find(tch => tch.id === id)?.name).filter(Boolean).join(', ')
      : matchedTeacher?.name || teacherName.trim() || 'Subrata Acharya, M.Sc.';

    const mappedStatus: 'upcoming' | 'ongoing' | 'completed' =
      workflowStatus === 'draft' || workflowStatus === 'published'
        ? 'upcoming'
        : workflowStatus === 'completed'
        ? 'completed'
        : workflowStatus === 'active'
        ? 'ongoing'
        : status;

    const batchData: Partial<Batch> = {
      id: editingBatch ? editingBatch.id : 'batch-' + Date.now(),
      name: name.trim(),
      nameBn: nameBn.trim() || name.trim(),
      programId: programId || matchedProgram?.id,
      subjectIds: selectedSubjectIds.length > 0 ? selectedSubjectIds : ['sub-phy'],
      boardId: boardId || matchedCourse?.boardId || editingBatch?.boardId || undefined,
      classId: classId || matchedCourse?.classId || editingBatch?.classId || undefined,
      mediumId: mediumId || matchedCourse?.mediumId || editingBatch?.mediumId || undefined,
      courseId: primaryCourseId || matchedCourse?.id || editingBatch?.courseId || courses[0]?.id || 'course-1',
      courseIds: resolvedCourseIds,
      teacherId: primaryTeacherId || matchedTeacher?.id || editingBatch?.teacherId,
      teacherIds: resolvedTeacherIds,
      teacherName: resolvedTeacherNames,
      studentIds: editingBatch?.studentIds || [],
      startDate: startDate || editingBatch?.startDate || new Date().toISOString().split('T')[0],
      endDate: endDate || editingBatch?.endDate || '2026-12-31',
      schedule: schedule.trim(),
      scheduleBn: scheduleBn.trim() || schedule.trim(),
      classTiming: classTiming.trim() || undefined,
      capacity: parseInt(capacity, 10) || 60,
      price: parseInt(price, 10) || 0,
      enrollmentOpen,
      enrollmentRule: enrollmentRule.trim(),
      description: description.trim(),
      announcement: announcement.trim(),
      bannerUrl: bannerUrl.trim() || undefined,
      enrolledCount: editingBatch?.enrolledCount || 0,
      order: editingBatch?.order || batches.length + 1,
      archived: workflowStatus === 'archived',
      workflowStatus,
      status: mappedStatus,
      meetUrl: meetUrl.trim()
    };

    try {
      await api.saveBatch(batchData);
      setShowModal(false);
      resetForm();
      showToast(t('ব্যাচ সফলভাবে সংরক্ষিত হয়েছে!', 'Batch saved successfully!'));
      onRefreshData?.();
    } catch (err) {
      console.error('Failed to save batch:', err);
    }
  };

  const getEffectiveWorkflow = (b: Batch): BatchWorkflowStatus => {
    if (b.workflowStatus) return b.workflowStatus;
    if (b.archived) return 'archived';
    if (b.status === 'completed') return 'completed';
    if (b.status === 'upcoming') return 'published';
    return 'active';
  };

  const sortedBatches = [...batches].sort((a, b) => {
    if (sortBy === 'name') return a.name.localeCompare(b.name);
    if (sortBy === 'enrolled') return (b.enrolledCount || 0) - (a.enrolledCount || 0);
    return (a.order || 999) - (b.order || 999);
  });

  const filteredBatches = sortedBatches.filter(b => {
    const selectedProg = programs.find(p => p.id === selectedProgramFilter);
    const matchesProgram =
      selectedProgramFilter === 'all' ||
      b.programId === selectedProgramFilter ||
      (selectedProg && b.programId === selectedProg.code);

    const wf = getEffectiveWorkflow(b);
    const matchesStatus =
      (filterStatus === 'all' && wf !== 'archived') ||
      wf === filterStatus;

    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !searchQuery ||
      b.name.toLowerCase().includes(q) ||
      (b.nameBn && b.nameBn.toLowerCase().includes(q)) ||
      b.teacherName.toLowerCase().includes(q);

    return matchesProgram && matchesStatus && matchesSearch;
  });

  const getProgramBadge = (b: Batch) => {
    const prog = programs.find(p => p.id === b.programId || p.code === b.programId);
    return prog ? prog.name : (b.programId || 'PROGRAM');
  };

  const getCourseTitle = (cId?: string) => {
    const c = courses.find(item => item.id === cId);
    return c ? (c.titleBn || c.title) : null;
  };

  const modalCourses = getCoursesForProgram(programId);

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-neutral-900 text-white text-xs font-bold shadow-xl border border-neutral-700 flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-[#FF9933]" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Top Filter & Actions Bar */}
      <div className="space-y-3 bg-white dark:bg-[#161616] p-4 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs">
        {/* Academic Program Filters */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="text-xs font-bold text-neutral-400 uppercase tracking-wider shrink-0 mr-1">
            {t('প্রোগ্রাম:', 'Program:')}
          </span>
          <button
            onClick={() => setSelectedProgramFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
              selectedProgramFilter === 'all'
                ? 'bg-[#FF9933] text-[#111111] shadow-xs'
                : 'bg-neutral-100 dark:bg-white/5 text-neutral-600 dark:text-gray-300 hover:text-black dark:hover:text-white'
            }`}
          >
            {t('সকল ব্যাচ', 'All Batches')} ({batches.length})
          </button>
          {sortedPrograms.map(prog => (
            <button
              key={prog.id}
              onClick={() => setSelectedProgramFilter(prog.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                selectedProgramFilter === prog.id
                  ? 'bg-[#FF9933] text-[#111111] shadow-xs'
                  : 'bg-neutral-100 dark:bg-white/5 text-neutral-600 dark:text-gray-300 hover:text-black dark:hover:text-white'
              }`}
            >
              {prog.name}
            </button>
          ))}
        </div>

        {/* Search, 5-Stage Workflow Filter & Add Button */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 pt-2 border-t border-neutral-100 dark:border-white/10">
          <div className="flex items-center gap-2 overflow-x-auto">
            <div className="flex bg-neutral-100 dark:bg-white/5 p-1 rounded-xl text-xs font-bold">
              {(['all', 'draft', 'published', 'active', 'completed', 'archived'] as const).map(st => (
                <button
                  key={st}
                  onClick={() => setFilterStatus(st)}
                  className={`px-3 py-1 rounded-lg capitalize whitespace-nowrap transition-colors ${
                    filterStatus === st
                      ? st === 'active'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : st === 'published'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : st === 'archived'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'bg-white dark:bg-[#111111] text-neutral-900 dark:text-white shadow-xs'
                      : 'text-neutral-500 dark:text-gray-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  {st === 'all' ? t('সকল', 'All') : st}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:w-52">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder={t('ব্যাচ বা শিক্ষক খুঁজুন...', 'Search batch or teacher...')}
                className="w-full pl-9 pr-3 py-2 bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10 rounded-xl text-xs text-neutral-900 dark:text-white focus:outline-none focus:border-[#FF9933]"
              />
            </div>

            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as 'order' | 'name' | 'enrolled')}
              className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-[#111111] text-xs font-bold text-neutral-700 dark:text-gray-200"
              aria-label="Sort batches"
            >
              <option value="order">{t('ক্রম অনুসারে', 'Sort: Order')}</option>
              <option value="name">{t('নাম অনুসারে (A-Z)', 'Sort: Name')}</option>
              <option value="enrolled">{t('শিক্ষার্থী সংখ্যা', 'Sort: Enrolled')}</option>
            </select>

            <button
              onClick={handleOpenCreate}
              className="px-4 py-2 bg-[#FF9933] text-[#111111] font-extrabold text-xs rounded-xl hover:bg-[#ffaa55] transition-all flex items-center gap-1.5 shrink-0 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>{t('নতুন ব্যাচ তৈরি', 'Create Batch')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Batches Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredBatches.map((b, idx) => {
          const wf = getEffectiveWorkflow(b);
          const linkedCourseIds = Array.from(new Set([...(b.courseIds || []), ...(b.courseId ? [b.courseId] : [])]));
          const linkedCourseTitles = linkedCourseIds.map(cid => getCourseTitle(cid)).filter(Boolean) as string[];
          const batchSubjects =
            b.subjectIds && b.subjectIds.length > 0 && subjects.length > 0
              ? subjects.filter(s => b.subjectIds!.includes(s.id)).map(s => s.name.split(' / ')[0])
              : [];
          const rosterCount = Math.max(b.enrolledCount || 0, b.studentIds?.length || 0);
          return (
            <div
              key={b.id}
              draggable={sortBy === 'order'}
              onDragStart={() => setDraggedBatchId(b.id)}
              onDragOver={e => {
                if (sortBy === 'order') e.preventDefault();
              }}
              onDrop={() => {
                if (sortBy === 'order') handleDropBatch(b.id);
              }}
              onDragEnd={() => setDraggedBatchId(null)}
              className={`bg-white dark:bg-[#161616] rounded-2xl p-5 border transition-all duration-200 shadow-xs flex flex-col justify-between ${
                draggedBatchId === b.id ? 'opacity-50 ring-2 ring-[#FF9933]' : ''
              } ${
                wf === 'active'
                  ? 'border-neutral-200 dark:border-white/10 hover:border-[#FF9933]'
                  : wf === 'archived'
                  ? 'border-amber-200 dark:border-amber-500/30 bg-amber-50/20 dark:bg-amber-950/10 opacity-85'
                  : 'border-neutral-200 dark:border-white/10 opacity-90'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap text-[11px] font-bold text-neutral-500 dark:text-gray-400">
                    {sortBy === 'order' && (
                      <span
                        className="p-1 text-neutral-400 cursor-grab active:cursor-grabbing"
                        title={t('টেনে ক্রম পরিবর্তন করুন', 'Drag to reorder')}
                      >
                        <GripVertical className="w-3.5 h-3.5" />
                      </span>
                    )}
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#FF9933]">
                      {getProgramBadge(b)}
                    </span>
                    <span className="font-mono tabular-nums">· #{b.order || idx + 1}</span>
                    {typeof b.price === 'number' && b.price > 0 && (
                      <span className="text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                        · ₹{b.price}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center gap-0.5 bg-neutral-100 dark:bg-white/5 p-0.5 rounded-lg">
                      <button
                        onClick={() => handleMoveOrder(b, 'up')}
                        disabled={idx === 0}
                        className="p-1 text-neutral-600 dark:text-gray-300 hover:text-black dark:hover:text-white hover:bg-white dark:hover:bg-white/10 rounded disabled:opacity-30"
                        title={t('উপরে সরান', 'Move Up')}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleMoveOrder(b, 'down')}
                        disabled={idx === filteredBatches.length - 1}
                        className="p-1 text-neutral-600 dark:text-gray-300 hover:text-black dark:hover:text-white hover:bg-white dark:hover:bg-white/10 rounded disabled:opacity-30"
                        title={t('নিচে সরান', 'Move Down')}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <select
                      value={wf}
                      onChange={e => handleWorkflowChange(b, e.target.value as BatchWorkflowStatus)}
                      aria-label={`Workflow status for ${b.name}`}
                      className={`text-[10px] font-bold uppercase px-2 py-1 rounded-lg border border-transparent cursor-pointer ${WORKFLOW_BADGE_MAP[wf]}`}
                    >
                      <option value="draft">Draft</option>
                      <option value="published">Published</option>
                      <option value="active">Active</option>
                      <option value="completed">Completed</option>
                      <option value="archived">Archived</option>
                    </select>
                  </div>
                </div>

                <div>
                  <h4 className="text-base font-bold text-neutral-900 dark:text-white leading-snug">
                    {b.nameBn || b.name}
                  </h4>
                  {b.nameBn && b.nameBn !== b.name && (
                    <p className="text-xs text-neutral-500 dark:text-gray-400 font-mono mt-0.5">{b.name}</p>
                  )}
                  {batchSubjects.length > 0 && (
                    <p className="text-[11px] font-semibold text-blue-700 dark:text-blue-300 mt-1">
                      {batchSubjects.join(' · ')}
                    </p>
                  )}
                  {linkedCourseTitles.length > 0 && (
                    <p className="text-[11px] text-neutral-600 dark:text-gray-300 mt-1 flex items-center gap-1">
                      <BookOpen className="w-3 h-3 text-[#FF9933] shrink-0" />
                      <span className="truncate font-medium">{linkedCourseTitles.join(' · ')}</span>
                    </p>
                  )}
                  <p className="text-xs text-neutral-600 dark:text-gray-300 mt-1">
                    {t('শিক্ষক:', 'Faculty:')} <span className="font-semibold text-neutral-900 dark:text-white">{b.teacherName}</span>
                  </p>
                </div>

                {b.announcement && (
                  <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-500/20 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-1.5">
                    <Megaphone className="w-3.5 h-3.5 text-[#FF9933] shrink-0 mt-0.5" />
                    <span className="line-clamp-2">{b.announcement}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-xs text-neutral-500 dark:text-gray-400 pt-1">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                    <span className="truncate">{b.classTiming || b.scheduleBn || b.schedule}</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono tabular-nums">
                    <Users className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                    <span>{rosterCount} / {b.capacity} {t('শিক্ষার্থী', 'students')}</span>
                  </div>
                </div>
              </div>

              <div className="pt-4 mt-3 border-t border-neutral-100 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openRosterModal(b)}
                    className="px-3 py-1.5 rounded-xl bg-neutral-100 dark:bg-white/5 hover:bg-neutral-200 dark:hover:bg-white/10 text-neutral-800 dark:text-gray-200 font-bold text-xs flex items-center gap-1.5"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-[#FF9933]" />
                    <span>{t('ছাত্র তালিকা', 'Students')} ({b.studentIds?.length || rosterCount})</span>
                  </button>
                  {b.meetUrl && (
                    <a
                      href={b.meetUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1.5 rounded-xl bg-orange-50 dark:bg-[#FF9933]/15 text-[#FF9933] font-bold text-xs hover:bg-orange-100 flex items-center gap-1"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleToggleStatus(b)}
                    className={`px-2.5 py-1.5 rounded-xl font-bold text-xs transition-all ${
                      b.status === 'ongoing'
                        ? 'bg-neutral-100 dark:bg-white/5 text-neutral-700 dark:text-gray-200 hover:bg-neutral-200'
                        : 'bg-emerald-600 text-white hover:bg-emerald-700'
                    }`}
                  >
                    {b.status === 'ongoing' ? t('সমাপ্ত', 'Complete') : t('সক্রিয়', 'Activate')}
                  </button>
                  <button
                    onClick={() => handleDuplicateBatch(b)}
                    className="p-1.5 rounded-xl border border-neutral-200 dark:border-white/10 hover:bg-neutral-50 dark:hover:bg-white/5 text-neutral-700 dark:text-gray-300"
                    title={t('ডুপ্লিকেট করুন', 'Duplicate Batch')}
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleArchiveToggle(b)}
                    className={`p-1.5 rounded-xl border transition-all ${
                      b.archived
                        ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-300'
                        : 'bg-white dark:bg-white/5 text-neutral-600 dark:text-gray-300 border-neutral-200 dark:border-white/10 hover:bg-neutral-100'
                    }`}
                    title={b.archived ? t('আন-আর্কাইভ', 'Unarchive') : t('আর্কাইভ', 'Archive')}
                  >
                    <Archive className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleOpenEdit(b)}
                    className="p-1.5 rounded-xl border border-neutral-200 dark:border-white/10 hover:bg-neutral-50 dark:hover:bg-white/5 text-neutral-700 dark:text-gray-300"
                    title={t('সম্পাদনা', 'Edit')}
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => requestDeleteBatch(b)}
                    className="p-1.5 rounded-xl bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-400 hover:bg-red-100 transition-all"
                    title={t('মুছুন', 'Delete')}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create / Edit Batch Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-[#161616] rounded-3xl max-w-2xl w-full p-6 sm:p-8 border border-neutral-200 dark:border-white/10 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-white/10">
              <h3 className="text-xl font-black text-neutral-900 dark:text-white">
                {editingBatch
                  ? t('ব্যাচ সম্পাদনা করুন', 'Edit Batch')
                  : t('নতুন ব্যাচ তৈরি করুন', 'Create New Batch')}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-full hover:bg-neutral-100 dark:hover:bg-white/10 text-neutral-500"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBatch} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('প্রোগ্রাম নির্বাচন করুন *', 'Academic Program *')}
                  </label>
                  <select
                    value={programId}
                    onChange={e => handleProgramChangeInModal(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 text-xs bg-white dark:bg-[#111111] text-neutral-900 dark:text-white font-semibold focus:outline-none focus:border-[#FF9933]"
                  >
                    {sortedPrograms.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} {p.nameBn ? `(${p.nameBn})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('প্রধান কোর্স *', 'Primary Course *')}
                  </label>
                  <select
                    value={courseId}
                    onChange={e => {
                      const nextId = e.target.value;
                      setCourseId(nextId);
                      if (nextId && !selectedCourseIds.includes(nextId)) {
                        setSelectedCourseIds(prev => [...prev, nextId]);
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 text-xs bg-white dark:bg-[#111111] text-neutral-900 dark:text-white font-semibold focus:outline-none focus:border-[#FF9933]"
                  >
                    {modalCourses.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.titleBn || c.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Board / Medium / Class Optional Hierarchy */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('বোর্ড (প্রযোজ্য ক্ষেত্রে)', 'Board (Optional)')}
                  </label>
                  <select
                    value={boardId}
                    onChange={e => setBoardId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 text-xs bg-white dark:bg-[#111111] text-neutral-900 dark:text-white"
                  >
                    <option value="">-- Any Board --</option>
                    {boards.map(bd => (
                      <option key={bd.id} value={bd.id}>{bd.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('মাধ্যম (Medium)', 'Medium')}
                  </label>
                  <select
                    value={mediumId}
                    onChange={e => setMediumId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 text-xs bg-white dark:bg-[#111111] text-neutral-900 dark:text-white"
                  >
                    <option value="">-- Any Medium --</option>
                    {mediums.map(md => (
                      <option key={md.id} value={md.id}>{md.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('শ্রেণি (Class)', 'Class Level')}
                  </label>
                  <select
                    value={classId}
                    onChange={e => setClassId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 text-xs bg-white dark:bg-[#111111] text-neutral-900 dark:text-white"
                  >
                    <option value="">-- Any Class --</option>
                    {classes.map(cl => (
                      <option key={cl.id} value={cl.id}>{cl.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('ব্যাচের নাম (English) *', 'Batch Name (English) *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="e.g. WBJEE 2026 Physics Fast-Track Batch"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs font-semibold focus:outline-none focus:border-[#FF9933]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('ব্যাচের নাম (বাংলা)', 'Batch Name (Bengali)')}
                  </label>
                  <input
                    type="text"
                    value={nameBn}
                    onChange={e => setNameBn(e.target.value)}
                    placeholder="যেমন: জেইই মেইন মর্নিং স্পেশাল ব্যাচ"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs font-semibold focus:outline-none focus:border-[#FF9933]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('সময়সূচী (English)', 'Schedule Days')}
                  </label>
                  <input
                    type="text"
                    value={schedule}
                    onChange={e => setSchedule(e.target.value)}
                    placeholder="Mon, Wed, Fri"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('সময়সূচী (বাংলা)', 'Schedule (Bengali)')}
                  </label>
                  <input
                    type="text"
                    value={scheduleBn}
                    onChange={e => setScheduleBn(e.target.value)}
                    placeholder="সোম, বুধ, শুক্র"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('ক্লাস টাইমিং', 'Class Timing')}
                  </label>
                  <input
                    type="text"
                    value={classTiming}
                    onChange={e => setClassTiming(e.target.value)}
                    placeholder="07:00 PM - 08:30 PM"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('শুরুর তারিখ', 'Start Date')}
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={e => setStartDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('শেষের তারিখ', 'End Date')}
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={e => setEndDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                  />
                </div>
              </div>

              {/* Multi-teacher Assignment */}
              <div className="p-3 bg-neutral-50 dark:bg-white/5 rounded-xl border border-neutral-200 dark:border-white/10 space-y-2">
                <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300">
                  {t('দায়িত্বপ্রাপ্ত শিক্ষক(গণ) নির্বাচন করুন', 'Assign Faculty Teacher(s)')}
                </label>
                {teachers.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {teachers.map(tch => {
                      const activeTch = selectedTeacherIds.includes(tch.id);
                      return (
                        <button
                          key={tch.id}
                          type="button"
                          onClick={() => {
                            const next = activeTch
                              ? selectedTeacherIds.filter(id => id !== tch.id)
                              : [...selectedTeacherIds, tch.id];
                            setSelectedTeacherIds(next);
                            setTeacherId(next[0] || '');
                            const firstTch = teachers.find(item => item.id === next[0]);
                            if (firstTch) setTeacherName(firstTch.name);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all flex items-center gap-1 ${
                            activeTch
                              ? 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-[#111111] border-[#111111] dark:border-[#FF9933]'
                              : 'bg-white dark:bg-white/5 text-neutral-700 dark:text-gray-300 border-neutral-300 dark:border-white/10'
                          }`}
                        >
                          {activeTch && <Check className="w-3 h-3" />}
                          <span>{tch.name}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <input
                    type="text"
                    value={teacherName}
                    onChange={e => setTeacherName(e.target.value)}
                    placeholder="Subrata Acharya, M.Sc."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-xs font-semibold"
                  />
                )}
              </div>

              {/* Linked Courses Multi-Select */}
              {courses.filter(c => !c.archived).length > 0 && (
                <div className="p-3 bg-neutral-50 dark:bg-white/5 rounded-xl border border-neutral-200 dark:border-white/10 space-y-2">
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300">
                    {t('যুক্ত কোর্সসমূহ', 'Linked Courses')}
                  </label>
                  <div className="max-h-24 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {courses.filter(c => !c.archived).map(c => (
                      <label key={c.id} className="flex items-center gap-2 text-[11px] text-neutral-800 dark:text-gray-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedCourseIds.includes(c.id)}
                          onChange={() => {
                            const next = selectedCourseIds.includes(c.id)
                              ? selectedCourseIds.filter(id => id !== c.id)
                              : [...selectedCourseIds, c.id];
                            setSelectedCourseIds(next);
                            if (next.length > 0 && !next.includes(courseId)) setCourseId(next[0]);
                          }}
                          className="rounded accent-[#FF9933]"
                        />
                        <span className="truncate">{c.title}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('ধারণক্ষমতা', 'Capacity')}
                  </label>
                  <input
                    type="number"
                    value={capacity}
                    onChange={e => setCapacity(e.target.value)}
                    placeholder="60"
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs font-semibold font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('ব্যাচ মূল্য (₹)', 'Batch Fee (₹)')}
                  </label>
                  <input
                    type="number"
                    value={price}
                    onChange={e => setPrice(e.target.value)}
                    placeholder="2499"
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs font-semibold font-mono focus:outline-none focus:border-[#FF9933]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('ওয়ার্কফ্লো স্থিতি', 'Workflow Stage')}
                  </label>
                  <select
                    value={workflowStatus}
                    onChange={e => setWorkflowStatus(e.target.value as BatchWorkflowStatus)}
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 text-xs bg-white dark:bg-[#111111] text-neutral-900 dark:text-white font-semibold"
                  >
                    <option value="draft">Draft (Hidden)</option>
                    <option value="published">Published (Upcoming)</option>
                    <option value="active">Active (Ongoing)</option>
                    <option value="completed">Completed</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('ভর্তির নিয়ম', 'Enrollment Rule')}
                  </label>
                  <input
                    type="text"
                    value={enrollmentRule}
                    onChange={e => setEnrollmentRule(e.target.value)}
                    placeholder="Open / Invite"
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                  />
                </div>
              </div>

              {subjects.length > 0 && (
                <div className="p-3 bg-neutral-50 dark:bg-white/5 rounded-xl border border-neutral-200 dark:border-white/10 space-y-2">
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300">
                    {t('ব্যাচের বিষয়সমূহ নির্বাচন করুন', 'Subjects Covered in Batch')}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {subjects.map(subItem => {
                      const activeSub = selectedSubjectIds.includes(subItem.id);
                      return (
                        <button
                          key={subItem.id}
                          type="button"
                          onClick={() =>
                            setSelectedSubjectIds(prev =>
                              activeSub ? prev.filter(id => id !== subItem.id) : [...prev, subItem.id]
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all flex items-center gap-1 ${
                            activeSub
                              ? 'bg-[#FF9933] text-[#111111] border-[#FF9933]'
                              : 'bg-white dark:bg-white/5 text-neutral-600 dark:text-gray-300 border-neutral-300 dark:border-white/10'
                          }`}
                        >
                          {activeSub && <Check className="w-3 h-3" />}
                          <span>{subItem.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('গুগল মিট রুম URL *', 'Live Class Room URL *')}
                  </label>
                  <input
                    type="url"
                    required
                    value={meetUrl}
                    onChange={e => setMeetUrl(e.target.value)}
                    placeholder="https://meet.google.com/..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs font-mono focus:outline-none focus:border-[#FF9933]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('ব্যানার ইমেজ URL (ঐচ্ছিক)', 'Banner Image URL (Optional)')}
                  </label>
                  <input
                    type="text"
                    value={bannerUrl}
                    onChange={e => setBannerUrl(e.target.value)}
                    placeholder="/api/uploads/... or https://..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs font-mono focus:outline-none focus:border-[#FF9933]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('ব্যাচের বিবরণ', 'Batch Description')}
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    placeholder="Key highlights of this batch..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('ঘোষণা / নোটিশ (Announcement)', 'Batch Announcement')}
                  </label>
                  <input
                    type="text"
                    value={announcement}
                    onChange={e => setAnnouncement(e.target.value)}
                    placeholder="Important batch notice..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 bg-neutral-50 dark:bg-white/5 rounded-xl border border-neutral-200 dark:border-white/10">
                <input
                  type="checkbox"
                  id="batch-enrollment-check"
                  checked={enrollmentOpen}
                  onChange={e => setEnrollmentOpen(e.target.checked)}
                  className="w-4 h-4 text-[#FF9933] rounded accent-[#FF9933]"
                />
                <label
                  htmlFor="batch-enrollment-check"
                  className="text-xs font-bold text-neutral-800 dark:text-gray-200 cursor-pointer"
                >
                  {t(
                    'নতুন শিক্ষার্থীদের ভর্তি (Enrollment) খোলা রাখুন',
                    'Enrollment Open for Students'
                  )}
                </label>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-neutral-100 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 text-xs font-bold text-neutral-700 dark:text-gray-300 hover:bg-neutral-50 dark:hover:bg-white/5"
                >
                  {t('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-[#FF9933] text-[#111111] font-extrabold text-xs rounded-xl hover:bg-[#ffaa55] transition-all shadow-sm"
                >
                  {t('সংরক্ষণ করুন', 'Save Batch')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage Batch Students Roster Modal */}
      {rosterBatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-[#161616] rounded-3xl max-w-lg w-full p-6 border border-neutral-200 dark:border-white/10 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-white/10">
              <div>
                <h3 className="text-base font-black text-neutral-900 dark:text-white">
                  {t('ব্যাচ শিক্ষার্থী রোস্টার পরিচালনা', 'Manage Batch Students')}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-gray-400">
                  {rosterBatch.nameBn || rosterBatch.name} · {rosterStudentIds.length} Selected
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRosterBatch(null)}
                className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-white/10 text-neutral-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={rosterSearch}
                onChange={e => setRosterSearch(e.target.value)}
                placeholder={t('নাম, ইমেল বা ফোন খুঁজুন...', 'Search student by name, email or phone...')}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-neutral-50 dark:bg-white/5 text-xs text-neutral-900 dark:text-white"
              />
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-neutral-100 dark:divide-white/10 border border-neutral-200 dark:border-white/10 rounded-xl">
              {students
                .filter(s => {
                  const q = rosterSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    s.name.toLowerCase().includes(q) ||
                    s.email.toLowerCase().includes(q) ||
                    s.phone.toLowerCase().includes(q)
                  );
                })
                .map(st => {
                  const checked = rosterStudentIds.includes(st.id);
                  return (
                    <label
                      key={st.id}
                      className="flex items-center justify-between gap-3 p-3 hover:bg-neutral-50 dark:hover:bg-white/5 cursor-pointer text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setRosterStudentIds(prev =>
                              checked ? prev.filter(id => id !== st.id) : [...prev, st.id]
                            )
                          }
                          className="rounded accent-[#FF9933]"
                        />
                        <div className="min-w-0">
                          <p className="font-bold text-neutral-900 dark:text-white truncate">{st.name}</p>
                          <p className="text-[11px] text-neutral-500 dark:text-gray-400 truncate font-mono">
                            {st.phone} · {st.email}
                          </p>
                        </div>
                      </div>
                      {st.currentBatchName && st.currentBatchId !== rosterBatch.id && (
                        <span className="text-[10px] text-neutral-400 shrink-0 truncate max-w-[120px]">
                          {st.currentBatchName}
                        </span>
                      )}
                    </label>
                  );
                })}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRosterBatch(null)}
                className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-white/10 text-xs font-bold text-neutral-700 dark:text-gray-300"
              >
                {t('বাতিল', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={savingRoster}
                onClick={handleSaveRoster}
                className="px-5 py-2 rounded-xl bg-[#FF9933] text-[#111111] font-extrabold text-xs hover:bg-[#ffaa55] disabled:opacity-50"
              >
                {savingRoster ? t('সংরক্ষণ হচ্ছে...', 'Saving...') : t('রোস্টার সংরক্ষণ করুন', 'Save Batch Roster')}
              </button>
            </div>
          </div>
        </div>
      )}

      <CriticalConfirmModal
        config={criticalConfirm}
        lang={lang}
        onClose={() => setCriticalConfirm(null)}
      />
    </div>
  );
};

