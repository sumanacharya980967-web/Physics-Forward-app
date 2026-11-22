import React, { useState, useEffect } from 'react';
import {
  StudyMaterial,
  MaterialCategory,
  Program,
  Course,
  Subject,
  Assignment,
  AssignmentSubmission,
  Batch,
  UploadedAsset,
  AcademicTopic,
  AccessRule,
  Enrollment,
  EnrollmentStatus,
  User
} from '../../types';
import { api } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import {
  FileText,
  Plus,
  Trash2,
  Download,
  Search,
  Eye,
  EyeOff,
  CheckCircle2,
  Upload,
  Edit2,
  Archive,
  ClipboardList,
  Image as ImageIcon,
  Copy,
  Award,
  Users,
  ShieldCheck,
  CheckSquare,
  Square
} from 'lucide-react';
import { CriticalConfirmModal, CriticalConfirmConfig } from './CriticalConfirmModal';

interface StudyMaterialsTabProps {
  studyMaterials: StudyMaterial[];
  programs?: Program[];
  courses?: Course[];
  onRefreshData?: () => void;
}

export const StudyMaterialsTab: React.FC<StudyMaterialsTabProps> = ({
  studyMaterials = [],
  programs = [],
  courses = [],
  onRefreshData
}) => {
  const { t, lang } = useLanguage();
  const [subTab, setSubTab] = useState<'materials' | 'assignments' | 'uploads' | 'enrollments'>('materials');

  // Materials filter/sort/edit
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterProgramId, setFilterProgramId] = useState<string>('all');
  const [showArchived, setShowArchived] = useState(false);
  const [sortBy, setSortBy] = useState<'newest' | 'downloads' | 'title'>('newest');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMaterialIds, setSelectedMaterialIds] = useState<string[]>([]);
  const [showMaterialModal, setShowMaterialModal] = useState(false);
  const [editingMaterialId, setEditingMaterialId] = useState<string | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [topics, setTopics] = useState<AcademicTopic[]>([]);

  // Assignments, Submissions, Uploads, Enrollments
  const [batches, setBatches] = useState<Batch[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<AssignmentSubmission[]>([]);
  const [uploads, setUploads] = useState<UploadedAsset[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [students, setStudents] = useState<User[]>([]);
  const [enrStudentId, setEnrStudentId] = useState('');
  const [enrCourseId, setEnrCourseId] = useState('');
  const [enrStatus, setEnrStatus] = useState<EnrollmentStatus>('active');
  const [enrExpiresAt, setEnrExpiresAt] = useState('');
  const [enrNotes, setEnrNotes] = useState('');
  const [enrFilterStatus, setEnrFilterStatus] = useState<'all' | EnrollmentStatus>('all');

  const [showAssignmentModal, setShowAssignmentModal] = useState(false);
  const [editingAsgId, setEditingAsgId] = useState<string | null>(null);
  const [gradingSub, setGradingSub] = useState<AssignmentSubmission | null>(null);
  const [gradeMarks, setGradeMarks] = useState('20');
  const [gradeFeedback, setGradeFeedback] = useState('');

  // Assignment form fields
  const [asgTitle, setAsgTitle] = useState('');
  const [asgTitleBn, setAsgTitleBn] = useState('');
  const [asgDesc, setAsgDesc] = useState('');
  const [asgBatchId, setAsgBatchId] = useState('');
  const [asgSubject, setAsgSubject] = useState('Physics');
  const [asgDeadline, setAsgDeadline] = useState('2026-12-31');
  const [asgTotalMarks, setAsgTotalMarks] = useState('25');
  const [asgStatus, setAsgStatus] = useState<'open' | 'closed'>('open');

  // Study Material Form Fields
  const [title, setTitle] = useState('');
  const [titleBn, setTitleBn] = useState('');
  const [category, setCategory] = useState<MaterialCategory>('formula_sheet');
  const [programId, setProgramId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [chapterId, setChapterId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [lessonId, setLessonId] = useState('');
  const [accessRule, setAccessRule] = useState<AccessRule>('enrolled');
  const [uploadProtected, setUploadProtected] = useState(true);
  const [subject, setSubject] = useState('Physics');
  const [classLevel, setClassLevel] = useState('Class 10');
  const [chapter, setChapter] = useState('Current Electricity');
  const [chapterBn, setChapterBn] = useState('চলতড়িৎ');
  const [downloadUrl, setDownloadUrl] = useState('');
  const [assetId, setAssetId] = useState('');
  const [fileSize, setFileSize] = useState('2.4 MB');
  const [pages, setPages] = useState('8');
  const [language, setLanguage] = useState<'bn' | 'en' | 'both'>('bn');
  const [uploadingFile, setUploadingFile] = useState(false);

  const [criticalConfirm, setCriticalConfirm] = useState<CriticalConfirmConfig | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  useEffect(() => {
    api.getSubjects().then(setSubjects).catch(console.warn);
    api.getTopics().then(setTopics).catch(console.warn);
    loadAuxiliaryData();
  }, []);

  const loadAuxiliaryData = async () => {
    const [asgList, subList, batchList, uploadList, enrList, stuList] = await Promise.all([
      api.getAssignments().catch(() => []),
      api.getAssignmentSubmissions().catch(() => []),
      api.getBatches().catch(() => []),
      api.getUploads().catch(() => []),
      api.getEnrollments().catch(() => []),
      api.getStudents().catch(() => [])
    ]);
    setAssignments(asgList || []);
    setSubmissions(subList || []);
    setBatches(batchList || []);
    setUploads(uploadList || []);
    setEnrollments(enrList || []);
    setStudents(stuList || []);
    if (batchList && batchList.length > 0 && !asgBatchId) {
      setAsgBatchId(batchList[0].id);
    }
    if (stuList && stuList.length > 0 && !enrStudentId) {
      setEnrStudentId(stuList[0].id);
    }
    if (courses && courses.length > 0 && !enrCourseId) {
      setEnrCourseId(courses[0].id);
    }
  };

  const filteredMaterials = (studyMaterials || [])
    .filter(m => {
      if (showArchived ? !m.archived : !!m.archived) return false;
      if (filterCategory !== 'all' && m.category !== filterCategory) return false;
      if (filterProgramId !== 'all' && m.programId !== filterProgramId) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matchTitle = (m.title || '').toLowerCase().includes(q);
        const matchTitleBn = (m.titleBn || '').toLowerCase().includes(q);
        const matchChapter = (m.chapter || '').toLowerCase().includes(q);
        if (!matchTitle && !matchTitleBn && !matchChapter) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'downloads') return (b.downloadCount || 0) - (a.downloadCount || 0);
      if (sortBy === 'title') return (a.title || '').localeCompare(b.title || '');
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    try {
      const res = await api.uploadFile(file, {
        visibility: uploadProtected ? 'protected' : 'public',
        courseId: courseId || undefined
      });
      if (res?.asset?.url) {
        setDownloadUrl(res.asset.url);
        setAssetId(res.asset.id);
        const kb = res.asset.sizeBytes / 1024;
        setFileSize(kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(kb))} KB`);
        showToast(t('ফাইল সফলভাবে আপলোড হয়েছে!', 'File uploaded successfully!'));
        loadAuxiliaryData();
      }
    } catch (err) {
      console.error(err);
      showToast(t('ফাইল আপলোড ব্যর্থ হয়েছে', 'File upload failed'));
    } finally {
      setUploadingFile(false);
    }
  };

  const openCreateMaterial = () => {
    setEditingMaterialId(null);
    setTitle('');
    setTitleBn('');
    setCategory('formula_sheet');
    setProgramId('');
    setCourseId('');
    setChapterId('');
    setTopicId('');
    setLessonId('');
    setAccessRule('enrolled');
    setUploadProtected(true);
    setSubject('Physics');
    setClassLevel('Class 10');
    setChapter('Current Electricity');
    setChapterBn('চলতড়িৎ');
    setDownloadUrl('');
    setAssetId('');
    setFileSize('2.4 MB');
    setPages('8');
    setLanguage('bn');
    setShowMaterialModal(true);
  };

  const openEditMaterial = (mat: StudyMaterial) => {
    setEditingMaterialId(mat.id);
    setTitle(mat.title);
    setTitleBn(mat.titleBn || mat.title);
    setCategory(mat.category);
    setProgramId(mat.programId || '');
    setCourseId(mat.courseId || '');
    setChapterId(mat.chapterId || '');
    setTopicId(mat.topicId || '');
    setLessonId(mat.lessonId || '');
    setAccessRule(mat.accessRule || (mat.courseId ? 'enrolled' : 'public'));
    setUploadProtected(mat.accessRule !== 'public');
    setSubject(mat.subject || 'Physics');
    setClassLevel(mat.classLevel || 'Class 10');
    setChapter(mat.chapter || '');
    setChapterBn(mat.chapterBn || mat.chapter || '');
    setDownloadUrl(mat.downloadUrl || '');
    setAssetId(mat.assetId || '');
    setFileSize(mat.fileSize || '2.0 MB');
    setPages(String(mat.pages || 1));
    setLanguage(mat.language || 'bn');
    setShowMaterialModal(true);
  };

  const handleSaveMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !downloadUrl) return;
    try {
      const matchedCourse = courses.find(c => c.id === courseId);
      const resolvedProgramId = programId || matchedCourse?.programId || undefined;
      await api.addStudyMaterial({
        ...(editingMaterialId ? { id: editingMaterialId } : {}),
        title,
        titleBn: titleBn || title,
        category,
        programId: resolvedProgramId,
        courseId: courseId || undefined,
        chapterId: chapterId || undefined,
        topicId: topicId || undefined,
        lessonId: lessonId || undefined,
        accessRule,
        subject,
        classLevel,
        chapter,
        chapterBn: chapterBn || chapter,
        downloadUrl,
        assetId: assetId || undefined,
        fileSize,
        pages: parseInt(pages, 10) || 1,
        language
      });
      setShowMaterialModal(false);
      setEditingMaterialId(null);
      onRefreshData?.();
      showToast(editingMaterialId ? t('স্টাডি মেটেরিয়াল আপডেট হয়েছে!', 'Study material updated!') : t('স্টাডি মেটেরিয়াল সফলভাবে সংরক্ষিত হয়েছে!', 'Study material saved!'));
    } catch (err) {
      console.error(err);
    }
  };

  const handleBulkMaterialsAction = (action: 'publish' | 'unpublish' | 'archive' | 'restore') => {
    if (selectedMaterialIds.length === 0) return;
    setCriticalConfirm({
      title: t(`${selectedMaterialIds.length}টি ফাইলে "${action}" প্রয়োগ করবেন?`, `Apply "${action}" to ${selectedMaterialIds.length} material(s)?`),
      description: t('নির্বাচিত সব মেটেরিয়াল একযোগে আপডেট হবে।', 'All selected materials will be updated immediately.'),
      confirmLabel: t('নিশ্চিত করুন', 'Apply Action'),
      dangerTone: action === 'archive' ? 'warning' : 'info',
      onConfirm: async () => {
        await api.bulkMaterialsAction({ ids: selectedMaterialIds, action });
        setSelectedMaterialIds([]);
        onRefreshData?.();
        showToast(t('বাল্ক আপডেট সম্পন্ন হয়েছে!', 'Bulk materials action completed!'));
      }
    });
  };

  const handleCreateEnrollment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrStudentId || !enrCourseId) return;
    try {
      const res = await api.saveEnrollment({
        studentId: enrStudentId,
        courseId: enrCourseId,
        status: enrStatus,
        expiresAt: enrExpiresAt || undefined,
        notes: enrNotes.trim() || undefined
      });
      setEnrollments(res.enrollments || []);
      setEnrNotes('');
      onRefreshData?.();
      showToast(t('এনরোলমেন্ট সফলভাবে সংরক্ষিত হয়েছে!', 'Enrollment saved and synced!'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save enrollment');
    }
  };

  const handleChangeEnrollmentStatus = async (enrId: string, status: EnrollmentStatus) => {
    try {
      const res = await api.updateEnrollmentStatus(enrId, { status });
      setEnrollments(res.enrollments || []);
      onRefreshData?.();
      showToast(t(`এনরোলমেন্ট স্থিতি "${status}" এ পরিবর্তিত হয়েছে`, `Enrollment status changed to "${status}"`));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Status update failed');
    }
  };

  const handleToggleMaterialPublish = async (id: string) => {
    try {
      await api.toggleStudyMaterialPublish(id);
      onRefreshData?.();
      showToast(t('প্রকাশের স্থিতি আপডেট হয়েছে।', 'Publish status updated.'));
    } catch (err) {
      console.error(err);
    }
  };

  const handleArchiveMaterial = async (id: string) => {
    try {
      await api.archiveStudyMaterial(id);
      onRefreshData?.();
      showToast(t('আর্কাইভ স্থিতি আপডেট হয়েছে।', 'Archive status updated.'));
    } catch (err) {
      console.error(err);
    }
  };

  const requestDeleteMaterial = (mat: StudyMaterial) => {
    setCriticalConfirm({
      title: t('স্টাডি মেটেরিয়াল মুছে ফেলুন', `Delete "${mat.title}"`),
      description: t('আপনি কি এই পিডিএফ বা ডকুমেন্টটি মুছে ফেলতে চান? চাইলে আর্কাইভ করে রাখতে পারেন।', 'Are you sure you want to delete this study material? You can archive it instead.'),
      confirmLabel: t('মুছে ফেলুন', 'Delete Material'),
      secondaryActionLabel: t('আর্কাইভ করুন', 'Archive Instead'),
      onSecondaryAction: async () => {
        if (!mat.archived) await api.archiveStudyMaterial(mat.id);
        onRefreshData?.();
        showToast(t('আর্কাইভ করা হয়েছে।', 'Material archived.'));
      },
      onConfirm: async () => {
        await api.deleteStudyMaterial(mat.id);
        onRefreshData?.();
        showToast(t('স্টাডি মেটেরিয়াল মুছে ফেলা হয়েছে।', 'Study material deleted.'));
      }
    });
  };

  const handleDownloadMaterial = async (mat: StudyMaterial) => {
    try {
      await api.downloadMaterial(mat.id, `${mat.title.replace(/\s+/g, '_')}.pdf`);
      onRefreshData?.();
    } catch {
      showToast(t('ডাউনলোড শুরু হয়েছে', 'Download started'));
    }
  };

  // Assignments CRUD & Grading
  const openCreateAssignment = () => {
    setEditingAsgId(null);
    setAsgTitle('');
    setAsgTitleBn('');
    setAsgDesc('');
    setAsgBatchId(batches[0]?.id || '');
    setAsgSubject('Physics');
    setAsgDeadline('2026-12-31');
    setAsgTotalMarks('25');
    setAsgStatus('open');
    setShowAssignmentModal(true);
  };

  const openEditAssignment = (asg: Assignment) => {
    setEditingAsgId(asg.id);
    setAsgTitle(asg.title);
    setAsgTitleBn(asg.titleBn || asg.title);
    setAsgDesc(asg.description || '');
    setAsgBatchId(asg.batchId || batches[0]?.id || '');
    setAsgSubject(asg.subject || 'Physics');
    setAsgDeadline(asg.deadline ? asg.deadline.split('T')[0] : '2026-12-31');
    setAsgTotalMarks(String(asg.totalMarks || 25));
    setAsgStatus(asg.status || 'open');
    setShowAssignmentModal(true);
  };

  const handleSaveAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!asgTitle.trim()) return;
    try {
      const updated = await api.saveAssignment({
        ...(editingAsgId ? { id: editingAsgId } : {}),
        title: asgTitle.trim(),
        titleBn: asgTitleBn.trim() || asgTitle.trim(),
        description: asgDesc.trim(),
        descriptionBn: asgDesc.trim(),
        batchId: asgBatchId || batches[0]?.id || 'batch-c10-2026',
        subject: asgSubject,
        deadline: asgDeadline,
        totalMarks: parseInt(asgTotalMarks, 10) || 25,
        status: asgStatus
      });
      setAssignments(updated || []);
      setShowAssignmentModal(false);
      showToast(editingAsgId ? t('অ্যাসাইনমেন্ট আপডেট হয়েছে!', 'Assignment updated!') : t('নতুন অ্যাসাইনমেন্ট তৈরি হয়েছে!', 'Assignment created!'));
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteAssignment = async (asg: Assignment) => {
    setCriticalConfirm({
      title: t('অ্যাসাইনমেন্ট মুছুন', `Delete "${asg.title}"`),
      description: t('এই অ্যাসাইনমেন্টটি মুছে ফেলা হবে।', 'This assignment will be deleted from the platform.'),
      confirmLabel: t('মুছে ফেলুন', 'Delete'),
      onConfirm: async () => {
        const updated = await api.deleteAssignment(asg.id);
        setAssignments(updated || []);
        showToast(t('অ্যাসাইনমেন্ট মুছে ফেলা হয়েছে।', 'Assignment deleted.'));
      }
    });
  };

  const handleGradeSubmission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradingSub) return;
    try {
      const res = await api.gradeAssignment({
        submissionId: gradingSub.id,
        marksAwarded: parseFloat(gradeMarks) || 0,
        feedback: gradeFeedback.trim()
      });
      setSubmissions(res.submissions || []);
      setGradingSub(null);
      showToast(t('মূল্যায়ন ও নম্বর সংরক্ষিত হয়েছে!', 'Grade & feedback saved!'));
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteUpload = async (asset: UploadedAsset) => {
    setCriticalConfirm({
      title: t('আপলোড ফাইল মুছুন', `Delete Asset "${asset.name}"`),
      description: t('এই ফাইলটি মিডিয়া স্টোরেজ থেকে মুছে ফেলা হবে।', 'This uploaded asset will be permanently removed.'),
      confirmLabel: t('মুছে ফেলুন', 'Delete Asset'),
      onConfirm: async () => {
        const next = await api.deleteUpload(asset.id);
        setUploads(next || []);
        showToast(t('মিডিয়া ফাইল মুছে ফেলা হয়েছে।', 'Asset deleted.'));
      }
    });
  };

  const handleCopyUrl = (url: string) => {
    try {
      navigator.clipboard.writeText(url);
      showToast(t('URL কপি করা হয়েছে!', 'Asset URL copied to clipboard!'));
    } catch {
      showToast(url);
    }
  };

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
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF9933]"></span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">CMS Control 07</span>
          </div>
          <h3 className="text-lg font-black text-neutral-900 mt-0.5">
            {t('স্টাডি মেটেরিয়াল, অ্যাসাইনমেন্ট ও মিডিয়া লাইব্রেরি', 'Study Materials, Assignments & Media Assets')}
          </h3>
          <p className="text-xs text-neutral-500 mt-0.5">
            {t('পিডিএফ নোটস, ফর্মুলা শিট, হোমওয়ার্ক অ্যাসাইনমেন্ট এবং আপলোডকৃত মিডিয়া ফাইল পরিচালনা করুন', 'Manage PDF notes, formula sheets, homework assignments/grading, and uploaded image/PDF assets')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {subTab === 'materials' && (
            <button
              onClick={openCreateMaterial}
              className="px-4 py-2.5 bg-[#FF9933] text-black font-extrabold text-xs rounded-xl hover:bg-[#ffaa55] flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>{t('নতুন মেটেরিয়াল আপলোড', 'Upload Study Material')}</span>
            </button>
          )}
          {subTab === 'assignments' && (
            <button
              onClick={openCreateAssignment}
              className="px-4 py-2.5 bg-[#FF9933] text-black font-extrabold text-xs rounded-xl hover:bg-[#ffaa55] flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>{t('নতুন অ্যাসাইনমেন্ট তৈরি', 'Create Assignment')}</span>
            </button>
          )}
        </div>
      </div>

      {/* 4 Sub-Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-neutral-200 pb-2 text-xs font-bold">
        <button
          onClick={() => setSubTab('materials')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all whitespace-nowrap ${
            subTab === 'materials' ? 'bg-neutral-900 text-white shadow-xs' : 'bg-neutral-100 text-neutral-600 hover:text-black'
          }`}
        >
          <FileText className="w-4 h-4 text-[#FF9933]" />
          <span>{t('স্টাডি মেটেরিয়ালস', 'Study Materials')} ({studyMaterials.length})</span>
        </button>
        <button
          onClick={() => setSubTab('assignments')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all whitespace-nowrap ${
            subTab === 'assignments' ? 'bg-neutral-900 text-white shadow-xs' : 'bg-neutral-100 text-neutral-600 hover:text-black'
          }`}
        >
          <ClipboardList className="w-4 h-4 text-[#FF9933]" />
          <span>{t('অ্যাসাইনমেন্ট ও মূল্যায়ন', 'Assignments & Grading')} ({assignments.length})</span>
        </button>
        <button
          onClick={() => setSubTab('uploads')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all whitespace-nowrap ${
            subTab === 'uploads' ? 'bg-neutral-900 text-white shadow-xs' : 'bg-neutral-100 text-neutral-600 hover:text-black'
          }`}
        >
          <ImageIcon className="w-4 h-4 text-[#FF9933]" />
          <span>{t('মিডিয়া ও ইমেজ অ্যাসেট', 'Media & Image Assets')} ({uploads.length})</span>
        </button>
        <button
          onClick={() => setSubTab('enrollments')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all whitespace-nowrap ${
            subTab === 'enrollments' ? 'bg-neutral-900 text-white shadow-xs' : 'bg-neutral-100 text-neutral-600 hover:text-black'
          }`}
        >
          <Users className="w-4 h-4 text-[#FF9933]" />
          <span>{t('এনরোলমেন্ট লাইফসাইকেল', 'Enrollments')} ({enrollments.length})</span>
        </button>
      </div>

      {/* SUBTAB 1: STUDY MATERIALS */}
      {subTab === 'materials' && (
        <>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto text-xs font-bold">
              {[
                { id: 'all', labelBn: 'সকল ফাইল', labelEn: 'All Files' },
                { id: 'formula_sheet', labelBn: 'ফর্মুলা শিট', labelEn: 'Formula Sheets' },
                { id: 'notes', labelBn: 'নোটস', labelEn: 'Notes' },
                { id: 'pyq', labelBn: 'PYQ', labelEn: 'PYQs' },
                { id: 'worksheet', labelBn: 'ওয়ার্কশীট', labelEn: 'Worksheets' },
                { id: 'revision', labelBn: 'রিভিশন', labelEn: 'Revision' },
                { id: 'question_paper', labelBn: 'প্রশ্নপত্র', labelEn: 'Question Papers' },
                { id: 'image', labelBn: 'ইমেজ', labelEn: 'Images' },
                { id: 'document', labelBn: 'ডকুমেন্ট', labelEn: 'Documents' },
                { id: 'other', labelBn: 'অন্যান্য', labelEn: 'Other' }
              ].map(cat => (
                <button
                  key={cat.id}
                  onClick={() => setFilterCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-xl transition-all whitespace-nowrap ${
                    filterCategory === cat.id
                      ? 'bg-neutral-900 text-white font-extrabold shadow-xs'
                      : 'bg-white border border-neutral-200 text-neutral-600 hover:text-black'
                  }`}
                >
                  {t(cat.labelBn, cat.labelEn)}
                </button>
              ))}
              <button
                onClick={() => setShowArchived(prev => !prev)}
                className={`px-3 py-1.5 rounded-xl transition-all whitespace-nowrap ${
                  showArchived ? 'bg-amber-600 text-white' : 'bg-white border border-neutral-200 text-neutral-600'
                }`}
              >
                {t('আর্কাইভ', 'Archived')}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterProgramId}
                onChange={e => setFilterProgramId(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-neutral-200 bg-white text-xs font-bold"
              >
                <option value="all">{t('সকল প্রোগ্রাম', 'All Programs')}</option>
                {programs.filter(p => !p.archived).map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <select
                value={sortBy}
                onChange={e => setSortBy(e.target.value as 'newest' | 'downloads' | 'title')}
                className="px-3 py-1.5 rounded-xl border border-neutral-200 bg-white text-xs font-bold"
              >
                <option value="newest">{t('সর্বশেষ', 'Sort: Newest')}</option>
                <option value="downloads">{t('সর্বাধিক ডাউনলোড', 'Sort: Most Downloaded')}</option>
                <option value="title">{t('শিরোনাম (A-Z)', 'Sort: Title')}</option>
              </select>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder={t('শিরোনাম বা অধ্যায়...', 'Search title or chapter...')}
                  className="pl-8 pr-3 py-1.5 rounded-xl border border-neutral-300 text-xs w-48 sm:w-56 bg-white"
                />
              </div>
            </div>
          </div>

          {selectedMaterialIds.length > 0 && (
            <div className="p-3 bg-[#111111] text-white rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold">
                <span className="text-[#FF9933] font-mono tabular-nums">{selectedMaterialIds.length}</span>{' '}
                {t('টি ফাইল নির্বাচিত', 'material(s) selected')}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => handleBulkMaterialsAction('publish')}
                  className="px-3 py-1 rounded-lg bg-emerald-600 font-bold"
                >
                  Publish
                </button>
                <button
                  onClick={() => handleBulkMaterialsAction('unpublish')}
                  className="px-3 py-1 rounded-lg bg-blue-600 font-bold"
                >
                  Unpublish
                </button>
                <button
                  onClick={() => handleBulkMaterialsAction('archive')}
                  className="px-3 py-1 rounded-lg bg-amber-600 font-bold"
                >
                  Archive
                </button>
                <button
                  onClick={() => handleBulkMaterialsAction('restore')}
                  className="px-3 py-1 rounded-lg bg-neutral-700 font-bold"
                >
                  Restore
                </button>
                <button
                  onClick={() => setSelectedMaterialIds([])}
                  className="px-2.5 py-1 rounded-lg bg-white/10 font-bold"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredMaterials.map(mat => {
              const isSel = selectedMaterialIds.includes(mat.id);
              return (
                <div
                  key={mat.id}
                  className={`bg-white p-5 rounded-2xl border shadow-xs flex flex-col justify-between gap-3 ${
                    isSel
                      ? 'border-[#FF9933] ring-2 ring-[#FF9933]/30'
                      : mat.archived
                      ? 'border-amber-200 bg-amber-50/20'
                      : mat.published === false
                      ? 'border-dashed border-neutral-300 opacity-85'
                      : 'border-neutral-200'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedMaterialIds(prev =>
                              prev.includes(mat.id) ? prev.filter(id => id !== mat.id) : [...prev, mat.id]
                            )
                          }
                          className="text-neutral-400 hover:text-[#FF9933]"
                        >
                          {isSel ? <CheckSquare className="w-4 h-4 text-[#FF9933]" /> : <Square className="w-4 h-4" />}
                        </button>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#FF9933] bg-orange-50 px-2.5 py-0.5 rounded-full">
                          {mat.category.replace('_', ' ')}
                        </span>
                        <span className="text-[10px] font-bold bg-neutral-100 text-neutral-600 px-2 py-0.5 rounded">
                          {mat.accessRule || 'enrolled'}
                        </span>
                        {mat.published === false && (
                          <span className="text-[10px] font-bold bg-neutral-200 text-neutral-700 px-2 py-0.5 rounded">Draft</span>
                        )}
                        {mat.archived && (
                          <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded">Archived</span>
                        )}
                      </div>
                      <span className="text-[10px] text-neutral-400 font-mono tabular-nums">
                        {mat.fileSize} • {mat.pages} pgs
                      </span>
                    </div>

                    <div>
                      <h4 className="text-xs font-bold text-neutral-900 line-clamp-1">{mat.titleBn || mat.title}</h4>
                      <p className="text-[11px] text-neutral-500 line-clamp-1">{mat.title}</p>
                    </div>

                    <div className="text-[11px] text-neutral-600 space-y-0.5">
                      <p>
                        {mat.subject} • {mat.classLevel}
                        {mat.programId ? ` • ${programs.find(p => p.id === mat.programId)?.name || mat.programId}` : ''}
                      </p>
                      <p className="text-neutral-400">{mat.chapterBn || mat.chapter}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-neutral-100">
                    <button
                      type="button"
                      onClick={() => handleDownloadMaterial(mat)}
                      className="text-xs font-bold text-neutral-900 hover:text-[#FF9933] flex items-center gap-1.5 font-mono tabular-nums"
                    >
                      <Download className="w-3.5 h-3.5 text-[#FF9933]" />
                      <span>{mat.downloadCount || 0}</span>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleToggleMaterialPublish(mat.id)}
                        className={`p-1.5 rounded-lg ${mat.published === false ? 'text-neutral-400 hover:text-emerald-600' : 'text-emerald-600 hover:bg-emerald-50'}`}
                        title={mat.published === false ? 'Publish Material' : 'Unpublish Material'}
                      >
                        {mat.published === false ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditMaterial(mat)}
                        className="p-1.5 text-neutral-500 hover:text-black rounded-lg hover:bg-neutral-100"
                        title={t('সম্পাদনা করুন', 'Edit')}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleArchiveMaterial(mat.id)}
                        className={`p-1.5 rounded-lg ${mat.archived ? 'text-amber-600 bg-amber-50' : 'text-neutral-400 hover:text-amber-600'}`}
                        title={mat.archived ? 'Restore' : 'Archive'}
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => requestDeleteMaterial(mat)}
                        className="text-neutral-400 hover:text-red-500 p-1.5 rounded-lg"
                        title="Delete file"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* SUBTAB 2: ASSIGNMENTS & SUBMISSIONS GRADING */}
      {subTab === 'assignments' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-xs space-y-3">
            <h4 className="text-sm font-bold text-neutral-900">
              {t('সক্রিয় অ্যাসাইনমেন্টসমূহ', 'Published Assignments')} ({assignments.length})
            </h4>
            {assignments.length === 0 ? (
              <p className="text-xs text-neutral-400 py-6 text-center">No assignments created yet.</p>
            ) : (
              <div className="space-y-2.5">
                {assignments.map(asg => {
                  const batchName = batches.find(b => b.id === asg.batchId)?.name || asg.batchId;
                  return (
                    <div key={asg.id} className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 text-xs space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-[#FF9933] uppercase text-[10px]">{asg.subject}</span>
                            <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase ${asg.status === 'open' ? 'bg-emerald-100 text-emerald-700' : 'bg-neutral-200 text-neutral-600'}`}>
                              {asg.status}
                            </span>
                          </div>
                          <h5 className="font-bold text-neutral-900 mt-1">{asg.titleBn || asg.title}</h5>
                          <p className="text-[11px] text-neutral-500">{batchName} · Due: {asg.deadline} · {asg.totalMarks} Marks</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => openEditAssignment(asg)}
                            className="p-1.5 text-neutral-500 hover:text-black rounded hover:bg-white"
                            title="Edit Assignment"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteAssignment(asg)}
                            className="p-1.5 text-neutral-400 hover:text-red-600 rounded hover:bg-white"
                            title="Delete Assignment"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-xs space-y-3">
            <h4 className="text-sm font-bold text-neutral-900">
              {t('শিক্ষার্থীদের জমা ও মূল্যায়ন', 'Student Submissions & Grading')} ({submissions.length})
            </h4>
            {submissions.length === 0 ? (
              <p className="text-xs text-neutral-400 py-6 text-center">No student submissions waiting.</p>
            ) : (
              <div className="space-y-2.5">
                {submissions.map(sub => (
                  <div key={sub.id} className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 text-xs flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-neutral-900">{sub.studentName}</span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${sub.status === 'graded' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                          {sub.status}
                        </span>
                      </div>
                      <p className="text-[11px] font-semibold text-neutral-700">{sub.assignmentTitle}</p>
                      <p className="text-[11px] text-neutral-500 font-mono">{sub.fileName} · {sub.submittedAt.split('T')[0]}</p>
                      {sub.status === 'graded' && (
                        <p className="text-[11px] font-bold text-emerald-700">
                          Marks: {sub.marksAwarded} {sub.feedback ? `· "${sub.feedback}"` : ''}
                        </p>
                      )}
                    </div>
                    <button
                      onClick={() => {
                        setGradingSub(sub);
                        setGradeMarks(String(sub.marksAwarded ?? 20));
                        setGradeFeedback(sub.feedback || '');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#FF9933] text-black font-bold text-xs flex items-center gap-1 shrink-0"
                    >
                      <Award className="w-3.5 h-3.5" />
                      <span>{sub.status === 'graded' ? 'Re-grade' : 'Grade'}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 3: MEDIA & IMAGE ASSETS */}
      {subTab === 'uploads' && (
        <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-bold text-neutral-900">{t('আপলোডকৃত মিডিয়া, ইমেজ ও পিডিএফ অ্যাসেট', 'Central Media & Asset Repository')}</h4>
              <p className="text-xs text-neutral-500">Upload banners, thumbnails, or documents once and reuse URLs across Programs, Courses & CMS.</p>
            </div>
            <label className="px-4 py-2 bg-[#FF9933] text-black font-extrabold text-xs rounded-xl hover:bg-[#ffaa55] cursor-pointer inline-flex items-center gap-1.5">
              <Upload className="w-4 h-4" />
              <span>{uploadingFile ? t('আপলোড হচ্ছে...', 'Uploading...') : t('নতুন ফাইল আপলোড', 'Upload New Asset')}</span>
              <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.svg,.doc,.docx" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>

          {uploads.length === 0 ? (
            <div className="p-10 text-center border border-dashed border-neutral-300 rounded-2xl text-xs text-neutral-400">
              No uploaded assets in repository yet. Use "Upload New Asset" above.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {uploads.map(asset => (
                <div key={asset.id} className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 text-xs flex flex-col justify-between gap-2">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-neutral-900 truncate">{asset.name}</p>
                      {asset.visibility === 'protected' && (
                        <span className="px-2 py-0.5 rounded bg-neutral-900 text-[#FF9933] text-[10px] font-bold shrink-0">
                          Protected
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-neutral-500 font-mono">
                      {asset.mimeType} · {(asset.sizeBytes / 1024).toFixed(1)} KB
                    </p>
                    <p className="text-[10px] text-neutral-400 font-mono truncate mt-1">{asset.url}</p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-neutral-200/60">
                    <button
                      type="button"
                      onClick={() => handleCopyUrl(asset.url)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-neutral-200 text-neutral-700 font-bold text-[11px] flex items-center gap-1 hover:bg-neutral-100"
                    >
                      <Copy className="w-3 h-3 text-[#FF9933]" /> Copy URL
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteUpload(asset)}
                      className="p-1.5 text-neutral-400 hover:text-red-600"
                      title="Delete Asset"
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

      {/* SUBTAB 4: ENROLLMENT LIFECYCLE MANAGEMENT */}
      {subTab === 'enrollments' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-xs space-y-4">
            <h4 className="text-sm font-black text-neutral-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#FF9933]" />
              <span>{t('নতুন এনরোলমেন্ট যুক্ত / আপডেট', 'Grant or Manage Enrollment')}</span>
            </h4>
            <form onSubmit={handleCreateEnrollment} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-neutral-700 mb-1">Student *</label>
                <select
                  value={enrStudentId}
                  onChange={e => setEnrStudentId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white"
                >
                  {students.map(st => (
                    <option key={st.id} value={st.id}>
                      {st.name} ({st.phone || st.email})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-neutral-700 mb-1">Course *</label>
                <select
                  value={enrCourseId}
                  onChange={e => setEnrCourseId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white"
                >
                  {courses.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.titleBn || c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-neutral-700 mb-1">Status</label>
                  <select
                    value={enrStatus}
                    onChange={e => setEnrStatus(e.target.value as EnrollmentStatus)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white font-semibold"
                  >
                    <option value="active">Active</option>
                    <option value="pending">Pending</option>
                    <option value="completed">Completed</option>
                    <option value="expired">Expired</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-neutral-700 mb-1">Expires (Opt)</label>
                  <input
                    type="date"
                    value={enrExpiresAt}
                    onChange={e => setEnrExpiresAt(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-neutral-700 mb-1">Admin Notes</label>
                <input
                  type="text"
                  value={enrNotes}
                  onChange={e => setEnrNotes(e.target.value)}
                  placeholder="Manual fee waiver / offline receipt #..."
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#FF9933] hover:bg-[#ffaa55] text-black font-extrabold text-xs"
              >
                {t('এনরোলমেন্ট সংরক্ষণ করুন', 'Save Enrollment Record')}
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-neutral-200 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-black text-neutral-900">
                {t('সমস্ত কোর্স এনরোলমেন্ট', 'All Course Enrollments')} ({enrollments.length})
              </h4>
              <div className="flex gap-1 bg-neutral-100 p-1 rounded-xl text-[11px] font-bold">
                {(['all', 'active', 'pending', 'completed', 'expired', 'cancelled'] as const).map(st => (
                  <button
                    key={st}
                    onClick={() => setEnrFilterStatus(st)}
                    className={`px-2.5 py-1 rounded-lg capitalize ${
                      enrFilterStatus === st ? 'bg-white text-black shadow-xs' : 'text-neutral-500'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 max-h-[540px] overflow-y-auto">
              {enrollments
                .filter(e => enrFilterStatus === 'all' || e.status === enrFilterStatus)
                .map(enr => (
                  <div
                    key={enr.id}
                    className="p-3.5 rounded-xl border border-neutral-200 bg-neutral-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-neutral-900">{enr.studentName || enr.studentId}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            enr.status === 'active'
                              ? 'bg-emerald-100 text-emerald-800'
                              : enr.status === 'completed'
                              ? 'bg-blue-100 text-blue-800'
                              : enr.status === 'pending'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {enr.status}
                        </span>
                      </div>
                      <p className="text-neutral-700 font-semibold mt-0.5">{enr.courseTitle || enr.courseId}</p>
                      <p className="text-[11px] text-neutral-400 font-mono">
                        Enrolled: {enr.enrolledAt?.split('T')[0]}
                        {enr.expiresAt ? ` · Expires: ${enr.expiresAt.split('T')[0]}` : ''}
                      </p>
                    </div>
                    <select
                      value={enr.status}
                      onChange={e => handleChangeEnrollmentStatus(enr.id, e.target.value as EnrollmentStatus)}
                      className="px-3 py-1.5 rounded-xl border border-neutral-300 bg-white font-bold text-xs"
                    >
                      <option value="active">Active</option>
                      <option value="pending">Pending</option>
                      <option value="completed">Completed</option>
                      <option value="expired">Expired</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Study Material Modal */}
      {showMaterialModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-neutral-200 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <h3 className="text-base font-bold text-neutral-900">
              {editingMaterialId ? t('স্টাডি মেটেরিয়াল সম্পাদনা করুন', 'Edit Study Material') : t('নতুন পিডিএফ স্টাডি মেটেরিয়াল যুক্ত করুন', 'Upload Educational Resource')}
            </h3>

            <form onSubmit={handleSaveMaterial} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('শিরোনাম (বাংলা) *', 'Document Title (Bengali) *')}
                </label>
                <input
                  type="text"
                  required
                  value={titleBn}
                  onChange={e => setTitleBn(e.target.value)}
                  placeholder="e.g. চলতড়িৎ সম্পূর্ণ রঙিন ফর্মুলা শিট ও নোটস"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('শিরোনাম (English) *', 'Document Title (English) *')}
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="e.g. Current Electricity Full Color Formula Sheet"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {t('প্রোগ্রাম', 'Program')}
                  </label>
                  <select
                    value={programId}
                    onChange={e => {
                      const nextProgId = e.target.value;
                      setProgramId(nextProgId);
                      const progObj = programs.find(p => p.id === nextProgId);
                      if (progObj) {
                        setClassLevel(progObj.name);
                      }
                      setCourseId('');
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-xs bg-white"
                  >
                    <option value="">{t('সকল / সাধারণ', 'General / All')}</option>
                    {programs.filter(p => !p.archived).map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {t('বিষয় *', 'Subject *')}
                  </label>
                  <select
                    value={subject}
                    onChange={e => setSubject(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-xs bg-white"
                  >
                    {(subjects.length > 0 ? subjects : [{ id: 'sub-phy', name: 'Physics' }, { id: 'sub-math', name: 'Mathematics' }, { id: 'sub-chem', name: 'Chemistry' }]).map(sub => (
                      <option key={sub.id} value={sub.name}>{sub.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('সংশ্লিষ্ট কোর্স (ঐচ্ছিক)', 'Linked Course (Optional)')}
                </label>
                <select
                  value={courseId}
                  onChange={e => {
                    const nextCourseId = e.target.value;
                    setCourseId(nextCourseId);
                    const c = courses.find(item => item.id === nextCourseId);
                    if (c?.programId) setProgramId(c.programId);
                    if (c?.subject) setSubject(c.subject);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-xs bg-white"
                >
                  <option value="">{t('কোনো নির্দিষ্ট কোর্স নয়', 'None / Program-wide')}</option>
                  {courses
                    .filter(c => !c.archived && (!programId || c.programId === programId))
                    .map(c => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {t('ক্যাটাগরি *', 'Category')}
                  </label>
                  <select
                    value={category}
                    onChange={e => setCategory(e.target.value as MaterialCategory)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-xs bg-white"
                  >
                    <option value="formula_sheet">Formula Sheet</option>
                    <option value="notes">Class Notes</option>
                    <option value="pyq">PYQs (Previous Years)</option>
                    <option value="worksheet">Practice Worksheet</option>
                    <option value="revision">Quick Revision</option>
                    <option value="question_paper">Question Paper</option>
                    <option value="image">Diagram / Image</option>
                    <option value="document">Reference Document</option>
                    <option value="other">Other Resource</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {t('অ্যাক্সেস নিয়ম', 'Access Rule')}
                  </label>
                  <select
                    value={accessRule}
                    onChange={e => setAccessRule(e.target.value as AccessRule)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-xs bg-white"
                  >
                    <option value="enrolled">Enrolled Students Only</option>
                    <option value="public">Public (Free Download)</option>
                    <option value="preview">Free Preview</option>
                    <option value="course">Course Specific</option>
                    <option value="batch">Batch Specific</option>
                    <option value="program">Program Specific</option>
                  </select>
                </div>
              </div>

              {/* Optional Syllabus Granular Links */}
              {(() => {
                const linkedCourse = courses.find(c => c.id === courseId);
                const courseChapters = linkedCourse?.syllabus || [];
                const activeChapterObj = courseChapters.find(ch => ch.id === chapterId);
                const chapterLessons = activeChapterObj?.lessons || [];
                return (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-neutral-600 mb-1">Chapter Link</label>
                      <select
                        value={chapterId}
                        onChange={e => {
                          const cid = e.target.value;
                          setChapterId(cid);
                          setLessonId('');
                          const chObj = courseChapters.find(c => c.id === cid);
                          if (chObj) {
                            setChapter(chObj.title);
                            setChapterBn(chObj.titleBn || chObj.title);
                          }
                        }}
                        className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 text-xs bg-white"
                      >
                        <option value="">General Chapter</option>
                        {courseChapters.map(ch => (
                          <option key={ch.id} value={ch.id}>{ch.title}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-neutral-600 mb-1">Topic Link</label>
                      <select
                        value={topicId}
                        onChange={e => setTopicId(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 text-xs bg-white"
                      >
                        <option value="">None</option>
                        {topics.map(tp => (
                          <option key={tp.id} value={tp.id}>{tp.title}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-neutral-600 mb-1">Lesson Link</label>
                      <select
                        value={lessonId}
                        onChange={e => setLessonId(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-xl border border-neutral-300 text-xs bg-white"
                      >
                        <option value="">None</option>
                        {chapterLessons.map(l => (
                          <option key={l.id} value={l.id}>{l.title}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {t('অধ্যায় (Label)', 'Chapter Name')}
                  </label>
                  <input
                    type="text"
                    value={chapter}
                    onChange={e => setChapter(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    {t('ফাইল সাইজ', 'File Size')}
                  </label>
                  <input
                    type="text"
                    value={fileSize}
                    onChange={e => setFileSize(e.target.value)}
                    placeholder="2.4 MB"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-neutral-700">
                    {t('পিডিএফ ফাইল আপলোড অথবা ডাউনলোড লিঙ্ক *', 'Upload File or Paste Download URL *')}
                  </label>
                  <label className="flex items-center gap-1.5 text-[11px] font-bold text-neutral-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={uploadProtected}
                      onChange={e => setUploadProtected(e.target.checked)}
                      className="accent-[#FF9933]"
                    />
                    <span>{t('সুরক্ষিত (Signed Token)', 'Protected (Signed Token)')}</span>
                  </label>
                </div>
                <label className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 hover:border-[#FF9933] cursor-pointer text-xs font-bold text-neutral-700">
                  <Upload className="w-4 h-4 text-[#FF9933]" />
                  <span>
                    {uploadingFile
                      ? t('আপলোড হচ্ছে...', 'Uploading...')
                      : t('কম্পিউটার থেকে PDF / ইমেজ আপলোড করুন', 'Upload PDF / Document from Device')}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
                <input
                  type="text"
                  required
                  value={downloadUrl}
                  onChange={e => setDownloadUrl(e.target.value)}
                  placeholder="https://.../notes.pdf or /api/uploads/..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-xs font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowMaterialModal(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-semibold"
                >
                  {t('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#FF9933] text-black font-extrabold text-xs rounded-xl hover:bg-[#ffaa55]"
                >
                  {editingMaterialId ? t('পরিবর্তন সংরক্ষণ করুন', 'Update Material') : t('আপলোড ও প্রকাশ করুন', 'Upload & Publish')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assignment Modal */}
      {showAssignmentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-neutral-200 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-neutral-900">
              {editingAsgId ? t('অ্যাসাইনমেন্ট সম্পাদনা', 'Edit Assignment') : t('নতুন অ্যাসাইনমেন্ট তৈরি', 'Create Assignment')}
            </h3>
            <form onSubmit={handleSaveAssignment} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Title (English) *</label>
                <input type="text" required value={asgTitle} onChange={e => setAsgTitle(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Title (Bengali)</label>
                <input type="text" value={asgTitleBn} onChange={e => setAsgTitleBn(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Batch</label>
                  <select value={asgBatchId} onChange={e => setAsgBatchId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white">
                    {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Subject</label>
                  <input type="text" value={asgSubject} onChange={e => setAsgSubject(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Deadline</label>
                  <input type="date" value={asgDeadline} onChange={e => setAsgDeadline(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Total Marks</label>
                  <input type="number" value={asgTotalMarks} onChange={e => setAsgTotalMarks(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Status</label>
                  <select value={asgStatus} onChange={e => setAsgStatus(e.target.value as 'open' | 'closed')} className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white">
                    <option value="open">Open</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Instructions / Description</label>
                <textarea rows={2} value={asgDesc} onChange={e => setAsgDesc(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAssignmentModal(false)} className="px-4 py-2 rounded-xl border border-neutral-300 font-semibold">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#FF9933] text-black font-extrabold">Save Assignment</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Grading Modal */}
      {gradingSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-neutral-200 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-neutral-900">Grade Submission: {gradingSub.studentName}</h3>
            <form onSubmit={handleGradeSubmission} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Marks Awarded *</label>
                <input type="number" required value={gradeMarks} onChange={e => setGradeMarks(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300 font-bold" />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Teacher Feedback</label>
                <textarea rows={3} value={gradeFeedback} onChange={e => setGradeFeedback(e.target.value)} placeholder="Clear derivation, good unit conversion..." className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setGradingSub(null)} className="px-4 py-2 rounded-xl border border-neutral-300 font-semibold">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#FF9933] text-black font-extrabold">Save Grade</button>
              </div>
            </form>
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
