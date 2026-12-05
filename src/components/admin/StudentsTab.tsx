import React, { useState, useEffect } from 'react';
import {
  User,
  Course,
  Program,
  Batch,
  AccountStatus,
  UserSession,
  StudentProgress,
  ExamAttempt,
  AssignmentSubmission,
  StudentDoubt,
  PaymentOrder
} from '../../types';
import { api, getAuthToken } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  Users,
  Search,
  CheckCircle2,
  XCircle,
  BookOpen,
  Award,
  UserCheck,
  UserX,
  Edit2,
  Plus,
  Monitor,
  LogOut,
  Clock,
  FileText,
  CreditCard,
  TrendingUp,
  HelpCircle,
  X
} from 'lucide-react';

interface StudentsTabProps {
  courses?: Course[];
  programs?: Program[];
  batches?: Batch[];
  onRefreshData?: () => void;
}

type DetailTabKey = 'profile' | 'progress' | 'exams' | 'assignments' | 'payments' | 'sessions';

interface StudentDetailsPayload {
  student: User;
  progress: StudentProgress;
  examAttempts: ExamAttempt[];
  assignmentSubmissions: AssignmentSubmission[];
  doubts: StudentDoubt[];
  orders: PaymentOrder[] | null;
}

export const StudentsTab: React.FC<StudentsTabProps> = ({
  courses = [],
  programs = [],
  batches = [],
  onRefreshData
}) => {
  const { t } = useLanguage();
  const { authReady, isAuthenticated, user } = useAuth();
  const [students, setStudents] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AccountStatus>('all');
  const [programFilter, setProgramFilter] = useState<string>('all');
  const [batchFilter, setBatchFilter] = useState<string>('all');
  const [selectedStudent, setSelectedStudent] = useState<User | null>(null);
  const [activeDetailTab, setActiveDetailTab] = useState<DetailTabKey>('profile');

  // Detailed analytics state from backend
  const [studentDetails, setStudentDetails] = useState<StudentDetailsPayload | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Enrollment Modal State
  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [enrollProgramId, setEnrollProgramId] = useState('');
  const [enrollCourseId, setEnrollCourseId] = useState('');
  const [enrollBatchId, setEnrollBatchId] = useState('');

  // Edit Profile Modal State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editSchool, setEditSchool] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editBatchId, setEditBatchId] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Sessions State
  const [studentSessions, setStudentSessions] = useState<UserSession[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  useEffect(() => {
    if (!authReady || !isAuthenticated || !getAuthToken()) return;
    loadStudents();
  }, [authReady, isAuthenticated, user?.id]);

  useEffect(() => {
    if (!selectedStudent?.id || !authReady || !isAuthenticated || !getAuthToken()) {
      setStudentDetails(null);
      setStudentSessions([]);
      return;
    }
    loadStudentDetails(selectedStudent.id);
    loadStudentSessions(selectedStudent.id);
  }, [selectedStudent?.id, authReady, isAuthenticated, user?.id]);

  const loadStudents = async () => {
    if (!authReady || !isAuthenticated || !getAuthToken()) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await api.getStudents();
      const list = res || [];
      setStudents(list);
      if (list.length > 0) {
        setSelectedStudent(prev => {
          if (!prev) return list[0];
          return list.find(s => s.id === prev.id) || list[0];
        });
      }
    } catch (err) {
      const apiErr = err as Error & { status?: number };
      if (apiErr?.status !== 401 && apiErr?.status !== 403) {
        showToast(apiErr?.message || 'Failed to load students');
      }
    } finally {
      setLoading(false);
    }
  };

  const loadStudentDetails = async (studentId: string) => {
    try {
      setLoadingDetails(true);
      const details = await api.getStudentDetails(studentId);
      setStudentDetails(details);
      if (details?.orders === null && activeDetailTab === 'payments') {
        setActiveDetailTab('profile');
      }
    } catch {
      setStudentDetails(null);
    } finally {
      setLoadingDetails(false);
    }
  };

  const loadStudentSessions = async (studentId: string) => {
    try {
      setLoadingSessions(true);
      const list = await api.getSessions(studentId);
      setStudentSessions(Array.isArray(list) ? list : []);
    } catch {
      setStudentSessions([]);
    } finally {
      setLoadingSessions(false);
    }
  };

  const getEffectiveStatus = (u: User): AccountStatus => {
    if (u.accountStatus) return u.accountStatus;
    return u.active ? 'active' : 'suspended';
  };

  const handleUpdateAccountStatus = async (studentId: string, nextStatus: AccountStatus) => {
    try {
      const res = await api.updateUserStatus(studentId, nextStatus);
      const updatedUser = res?.user;
      const isActive = nextStatus === 'active';
      setStudents(prev =>
        prev.map(s => (s.id === studentId ? (updatedUser || { ...s, accountStatus: nextStatus, active: isActive }) : s))
      );
      if (selectedStudent?.id === studentId) {
        setSelectedStudent(prev => (prev ? (updatedUser || { ...prev, accountStatus: nextStatus, active: isActive }) : null));
      }
      loadStudentSessions(studentId);
      onRefreshData?.();
      showToast(t(`অ্যাকাউন্ট স্ট্যাটাস "${nextStatus}" করা হয়েছে।`, `Account status updated to ${nextStatus}.`));
    } catch (err) {
      console.error(err);
      showToast(err instanceof Error ? err.message : t('স্ট্যাটাস আপডেট ব্যর্থ হয়েছে।', 'Failed to update status.'));
    }
  };

  const handleRevokeStudentSession = async (sessionId: string) => {
    try {
      await api.revokeSession(sessionId);
      if (selectedStudent?.id) {
        await loadStudentSessions(selectedStudent.id);
      }
      showToast(t('সেশনটি সফলভাবে লগআউট করা হয়েছে।', 'Session revoked successfully.'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('সেশন বাতিল করা যায়নি।', 'Failed to revoke session.'));
    }
  };

  const openEnrollModal = () => {
    setEnrollProgramId('');
    setEnrollCourseId(courses.find(c => !c.archived)?.id || '');
    setEnrollBatchId('');
    setShowEnrollModal(true);
  };

  const handleEnrollSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) return;
    if (!enrollCourseId && !enrollProgramId && !enrollBatchId) {
      showToast(t('কমপক্ষে একটি প্রোগ্রাম, কোর্স বা ব্যাচ নির্বাচন করুন।', 'Select at least one program, course, or batch.'));
      return;
    }
    try {
      const updated = await api.enrollStudent(selectedStudent.id, {
        ...(enrollCourseId ? { courseId: enrollCourseId } : {}),
        ...(enrollProgramId ? { programId: enrollProgramId } : {}),
        ...(enrollBatchId ? { batchId: enrollBatchId } : {})
      });
      setStudents(prev => prev.map(s => (s.id === selectedStudent.id ? updated : s)));
      setSelectedStudent(updated);
      setShowEnrollModal(false);
      loadStudentDetails(selectedStudent.id);
      onRefreshData?.();
      showToast(t('শিক্ষার্থী সফলভাবে এনরোল হয়েছে!', 'Student enrollment updated successfully!'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('এনরোলমেন্ট ব্যর্থ হয়েছে।', 'Failed to enroll student.'));
    }
  };

  const handleUnenroll = async (payload: { courseId?: string; programId?: string; batchId?: string }) => {
    if (!selectedStudent) return;
    try {
      const updated = await api.unenrollStudent(selectedStudent.id, payload);
      setStudents(prev => prev.map(s => (s.id === selectedStudent.id ? updated : s)));
      setSelectedStudent(updated);
      loadStudentDetails(selectedStudent.id);
      onRefreshData?.();
      showToast(t('এনরোলমেন্ট সরানো হয়েছে।', 'Enrollment removed.'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('অপসারণ ব্যর্থ হয়েছে।', 'Failed to remove enrollment.'));
    }
  };

  const openEditProfile = () => {
    if (!selectedStudent) return;
    setEditName(selectedStudent.name || '');
    setEditEmail(selectedStudent.email || '');
    setEditPhone(selectedStudent.phone || '');
    setEditSchool(selectedStudent.school || '');
    setEditCity(selectedStudent.city || '');
    setEditBatchId(selectedStudent.currentBatchId || '');
    setShowEditModal(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || !editName.trim()) return;
    try {
      setSavingProfile(true);
      const matchedBatch = batches.find(b => b.id === editBatchId);
      const updated = await api.updateStudent(selectedStudent.id, {
        name: editName.trim(),
        email: editEmail.trim(),
        phone: editPhone.trim(),
        school: editSchool.trim(),
        city: editCity.trim(),
        currentBatchId: editBatchId || undefined,
        currentBatchName: matchedBatch ? matchedBatch.name : undefined
      });
      setStudents(prev => prev.map(s => (s.id === selectedStudent.id ? updated : s)));
      setSelectedStudent(updated);
      setShowEditModal(false);
      loadStudentDetails(selectedStudent.id);
      onRefreshData?.();
      showToast(t('শিক্ষার্থীর প্রোফাইল আপডেট হয়েছে!', 'Student profile updated!'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('প্রোফাইল আপডেট ব্যর্থ হয়েছে।', 'Failed to update profile.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const filteredStudents = students.filter(s => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (s.name || '').toLowerCase().includes(q) ||
      (s.phone || '').toLowerCase().includes(q) ||
      (s.email || '').toLowerCase().includes(q) ||
      (s.school || '').toLowerCase().includes(q) ||
      (s.city || '').toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'all' || getEffectiveStatus(s) === statusFilter;
    const matchesProgram =
      programFilter === 'all' ||
      (s.enrolledProgramIds || []).includes(programFilter) ||
      (s.enrolledCourseIds || []).some(cid => courses.find(c => c.id === cid)?.programId === programFilter);
    const matchesBatch = batchFilter === 'all' || s.currentBatchId === batchFilter;
    return matchesSearch && matchesStatus && matchesProgram && matchesBatch;
  });

  const resolvedBatchName = selectedStudent
    ? batches.find(b => b.id === selectedStudent.currentBatchId)?.name ||
      selectedStudent.currentBatchName ||
      t('ব্যাচ নির্ধারিত নেই', 'Unassigned')
    : '';

  const completedLessonsCount = studentDetails?.progress?.completedLessonIds?.length ?? 0;
  const completedRecordingsCount = studentDetails?.progress?.completedRecordingIds?.length ?? 0;
  const realExamsCount = studentDetails?.examAttempts?.length ?? selectedStudent?.examAttemptsCount ?? 0;
  const realEnrolledCount = selectedStudent?.enrolledCourseIds?.length ?? 0;
  const realSubmissionsCount = studentDetails?.assignmentSubmissions?.length ?? 0;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-neutral-900 text-white text-xs font-bold shadow-xl border border-neutral-700 flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-[#FF9933]" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Top Header */}
      <div className="bg-white dark:bg-[#161616] p-6 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF9933]"></span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-gray-400">
              Student Registry & Access
            </span>
          </div>
          <h3 className="text-lg font-black text-neutral-900 dark:text-white mt-0.5">
            {t('শিক্ষার্থী ও অ্যাডমিশন পোর্টাল (Student Manager)', 'Student Database & Enrollment Hub')}
          </h3>
          <p className="text-xs text-neutral-500 dark:text-gray-400 mt-0.5">
            {t(
              'শিক্ষার্থীদের প্রোফাইল, কোর্স/প্রোগ্রাম/ব্যাচ অ্যাক্সেস, অগ্রগতি, পরীক্ষা ও সেশন নিয়ন্ত্রণ করুন',
              'Manage student profiles, enrollments, real learning progress, exam records, payments, and sessions'
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="text-xs font-mono font-bold bg-neutral-100 dark:bg-white/5 text-neutral-700 dark:text-gray-300 px-3 py-1.5 rounded-xl">
            {t('মোট নিবন্ধিত:', 'Total Registered:')} {students.length}
          </div>
          <div className="text-xs font-mono font-bold bg-orange-50 dark:bg-[#FF9933]/10 text-[#FF9933] px-3 py-1.5 rounded-xl">
            {t('প্রদর্শিত:', 'Filtered:')} {filteredStudents.length}
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white dark:bg-[#161616] p-4 rounded-2xl border border-neutral-200 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder={t('নাম, ফোন, ইমেইল বা স্কুল...', 'Search name, phone, email, school...')}
            className="w-full pl-8 pr-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 text-xs bg-white dark:bg-white/5 text-neutral-900 dark:text-white outline-none focus:border-[#FF9933]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value as 'all' | AccountStatus)}
          className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 text-xs font-bold bg-white dark:bg-white/5 text-neutral-800 dark:text-white outline-none"
        >
          <option value="all">{t('সকল স্ট্যাটাস', 'All Account Statuses')}</option>
          <option value="active">{t('সক্রিয় (Active)', 'Active')}</option>
          <option value="suspended">{t('স্থগিত (Suspended)', 'Suspended')}</option>
          <option value="disabled">{t('নিষ্ক্রিয় (Disabled)', 'Disabled')}</option>
          <option value="pending_verification">{t('যাচাই বাকি (Pending)', 'Pending Verification')}</option>
        </select>

        <select
          value={programFilter}
          onChange={e => setProgramFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 text-xs font-bold bg-white dark:bg-white/5 text-neutral-800 dark:text-white outline-none"
        >
          <option value="all">{t('সকল প্রোগ্রাম', 'All Programs')}</option>
          {programs.map(p => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <select
          value={batchFilter}
          onChange={e => setBatchFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 text-xs font-bold bg-white dark:bg-white/5 text-neutral-800 dark:text-white outline-none"
        >
          <option value="all">{t('সকল ব্যাচ', 'All Batches')}</option>
          {batches.filter(b => !b.archived).map(b => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Col: Students List */}
        <div className="space-y-2 max-h-[720px] overflow-y-auto pr-1">
          {loading ? (
            <div className="p-8 text-center bg-white dark:bg-[#161616] rounded-2xl border border-neutral-200 dark:border-white/10 text-xs text-neutral-400">
              {t('শিক্ষার্থী তালিকা লোড হচ্ছে...', 'Loading student directory...')}
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="p-8 text-center bg-white dark:bg-[#161616] rounded-2xl border border-neutral-200 dark:border-white/10 text-xs text-neutral-400">
              {t('কোনো শিক্ষার্থী পাওয়া যায়নি।', 'No students match the current filters.')}
            </div>
          ) : (
            filteredStudents.map(student => {
              const isSelected = selectedStudent?.id === student.id;
              const st = getEffectiveStatus(student);
              const badgeCls =
                st === 'active'
                  ? isSelected
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400'
                  : st === 'pending_verification'
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                  : 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400';

              return (
                <div
                  key={student.id}
                  onClick={() => setSelectedStudent(student)}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#111111] text-white border-[#FF9933] shadow-md'
                      : 'bg-white dark:bg-[#161616] text-neutral-900 dark:text-white border-neutral-200 dark:border-white/10 hover:border-[#FF9933]/60 shadow-xs'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1 gap-2">
                    <span className="font-bold text-xs truncate">{student.name}</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase shrink-0 ${badgeCls}`}>
                      {st.replace('_', ' ')}
                    </span>
                  </div>

                  <p className={`text-[11px] truncate ${isSelected ? 'text-neutral-300' : 'text-neutral-500 dark:text-gray-400'}`}>
                    {student.school || t('স্কুল উল্লেখ নেই', 'No School')} • {student.city || t('শহর উল্লেখ নেই', 'No City')}
                  </p>
                  <div className="flex items-center justify-between text-[10px] font-mono mt-1.5 text-neutral-400">
                    <span>{student.phone}</span>
                    <span>{student.enrolledCourseIds?.length ?? 0} {t('কোর্স', 'Courses')}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right 2 Cols: Detailed Student Inspection & Actions */}
        <div className="lg:col-span-2 space-y-4">
          {selectedStudent ? (
            <div className="bg-white dark:bg-[#161616] p-6 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-5">
              {/* Student Header & Action Buttons */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-100 dark:border-white/10">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#FF9933] text-[#111111] font-black text-lg flex items-center justify-center shrink-0">
                    {selectedStudent.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="text-base font-black text-neutral-900 dark:text-white">{selectedStudent.name}</h3>
                    <p className="text-xs text-neutral-500 dark:text-gray-400 font-mono">
                      ID: {selectedStudent.id} · Joined {(selectedStudent.createdAt || '').split('T')[0] || 'N/A'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={getEffectiveStatus(selectedStudent)}
                    onChange={e => handleUpdateAccountStatus(selectedStudent.id, e.target.value as AccountStatus)}
                    className="px-2.5 py-1.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-xs font-bold text-neutral-800 dark:text-white"
                    title="Account Status"
                  >
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                    <option value="disabled">Disabled</option>
                    <option value="pending_verification">Pending Verification</option>
                  </select>

                  <button
                    onClick={() =>
                      handleUpdateAccountStatus(
                        selectedStudent.id,
                        getEffectiveStatus(selectedStudent) === 'active' ? 'suspended' : 'active'
                      )
                    }
                    className={`px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all ${
                      getEffectiveStatus(selectedStudent) === 'active'
                        ? 'bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-400 hover:bg-red-100 border border-red-200 dark:border-red-500/20'
                        : 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-500/20'
                    }`}
                  >
                    {getEffectiveStatus(selectedStudent) === 'active' ? (
                      <UserX className="w-3.5 h-3.5" />
                    ) : (
                      <UserCheck className="w-3.5 h-3.5" />
                    )}
                    <span>{getEffectiveStatus(selectedStudent) === 'active' ? t('স্থগিত করুন', 'Suspend') : t('সক্রিয় করুন', 'Activate')}</span>
                  </button>

                  <button
                    onClick={openEditProfile}
                    className="px-3 py-1.5 rounded-xl border border-neutral-300 dark:border-white/10 hover:bg-neutral-50 dark:hover:bg-white/5 text-neutral-700 dark:text-gray-200 font-bold text-xs flex items-center gap-1"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>{t('সম্পাদনা', 'Edit')}</span>
                  </button>

                  <button
                    onClick={openEnrollModal}
                    className="px-3 py-1.5 rounded-xl bg-[#FF9933] text-[#111111] hover:bg-[#e88725] font-extrabold text-xs flex items-center gap-1 shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t('এনরোল / ব্যাচ', 'Enroll / Assign')}</span>
                  </button>
                </div>
              </div>

              {/* Real Database Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 bg-neutral-50 dark:bg-white/5 rounded-xl border border-neutral-200 dark:border-white/10 text-center">
                  <span className="text-[10px] uppercase font-bold text-neutral-500 dark:text-gray-400">
                    {t('সম্পন্ন লেসন ও ক্লাস', 'Completed Lessons')}
                  </span>
                  <p className="text-xl font-black text-neutral-900 dark:text-white mt-0.5 font-mono tabular-nums">
                    {selectedStudent.attendanceRate !== undefined
                      ? `${selectedStudent.attendanceRate}%`
                      : `${completedLessonsCount + completedRecordingsCount}`}
                  </p>
                </div>
                <div className="p-3.5 bg-neutral-50 dark:bg-white/5 rounded-xl border border-neutral-200 dark:border-white/10 text-center">
                  <span className="text-[10px] uppercase font-bold text-neutral-500 dark:text-gray-400">
                    {t('পরীক্ষায় অংশগ্রহণ', 'Exams Taken')}
                  </span>
                  <p className="text-xl font-black text-neutral-900 dark:text-white mt-0.5 font-mono tabular-nums">
                    {realExamsCount}
                  </p>
                </div>
                <div className="p-3.5 bg-neutral-50 dark:bg-white/5 rounded-xl border border-neutral-200 dark:border-white/10 text-center">
                  <span className="text-[10px] uppercase font-bold text-neutral-500 dark:text-gray-400">
                    {t('এনরোল্ড কোর্স', 'Enrolled Courses')}
                  </span>
                  <p className="text-xl font-black text-emerald-700 dark:text-emerald-400 mt-0.5 font-mono tabular-nums">
                    {realEnrolledCount}
                  </p>
                </div>
                <div className="p-3.5 bg-neutral-50 dark:bg-white/5 rounded-xl border border-neutral-200 dark:border-white/10 text-center">
                  <span className="text-[10px] uppercase font-bold text-neutral-500 dark:text-gray-400">
                    {t('অ্যাসাইনমেন্ট জমা', 'Submissions')}
                  </span>
                  <p className="text-xl font-black text-[#FF9933] mt-0.5 font-mono tabular-nums">
                    {realSubmissionsCount}
                  </p>
                </div>
              </div>

              {/* Tab Navigation */}
              <div className="flex flex-wrap gap-1.5 border-b border-neutral-200 dark:border-white/10 pb-2">
                {(
                  [
                    { id: 'profile', label: t('প্রোফাইল ও এনরোলমেন্ট', 'Profile & Enrollments'), icon: Users },
                    { id: 'progress', label: t('উপস্থিতি ও অগ্রগতি', 'Attendance & Progress'), icon: TrendingUp },
                    { id: 'exams', label: t('পরীক্ষার ইতিহাস', 'Exam History'), icon: Award },
                    { id: 'assignments', label: t('অ্যাসাইনমেন্ট', 'Assignments'), icon: FileText },
                    ...(studentDetails?.orders !== null
                      ? [{ id: 'payments', label: t('পেমেন্ট ও অর্ডার', 'Payments'), icon: CreditCard }]
                      : []),
                    { id: 'sessions', label: t('নিরাপত্তা ও সেশন', 'Security & Sessions'), icon: Monitor }
                  ] as { id: DetailTabKey; label: string; icon: React.ComponentType<{ className?: string }> }[]
                ).map(tab => {
                  const Icon = tab.icon;
                  const active = activeDetailTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveDetailTab(tab.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                        active
                          ? 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-[#111111]'
                          : 'bg-neutral-100 dark:bg-white/5 text-neutral-600 dark:text-gray-300 hover:bg-neutral-200 dark:hover:bg-white/10'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Tab Content */}
              {activeDetailTab === 'profile' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="space-y-1">
                      <span className="text-neutral-400 font-semibold">{t('যোগাযোগ ইমেইল:', 'Contact Email:')}</span>
                      <p className="font-bold text-neutral-800 dark:text-white">{selectedStudent.email}</p>
                    </div>
                    <div className="space-y-1">
                      <span className="text-neutral-400 font-semibold">{t('ফোন নম্বর:', 'Phone Number:')}</span>
                      <p className="font-bold text-neutral-800 dark:text-white font-mono">{selectedStudent.phone}</p>
                    </div>
                    <div className="space-y-1">
                      <span className="text-neutral-400 font-semibold">{t('স্কুল ও শহর:', 'School & Location:')}</span>
                      <p className="font-bold text-neutral-800 dark:text-white">
                        {selectedStudent.school || t('উল্লেখ নেই', 'Not specified')}
                        {selectedStudent.city ? `, ${selectedStudent.city}` : ''}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <span className="text-neutral-400 font-semibold">{t('নির্ধারিত ব্যাচ:', 'Assigned Batch:')}</span>
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-neutral-800 dark:text-white">{resolvedBatchName}</p>
                        {selectedStudent.currentBatchId && (
                          <button
                            type="button"
                            onClick={() => handleUnenroll({ batchId: selectedStudent.currentBatchId })}
                            className="text-[10px] text-red-600 hover:underline font-bold"
                          >
                            {t('সরান', 'Unassign')}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Enrolled Programs */}
                  <div className="space-y-2 pt-2 border-t border-neutral-100 dark:border-white/10">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-gray-400">
                      {t('এনরোল্ড প্রোগ্রামসমূহ', 'Enrolled Programs')}
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {selectedStudent.enrolledProgramIds && selectedStudent.enrolledProgramIds.length > 0 ? (
                        selectedStudent.enrolledProgramIds.map(pId => {
                          const p = programs.find(prog => prog.id === pId);
                          return (
                            <span
                              key={pId}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-orange-50 dark:bg-[#FF9933]/15 border border-orange-200 dark:border-[#FF9933]/30 rounded-xl text-xs font-bold text-neutral-900 dark:text-white"
                            >
                              <span>{p ? p.name : pId}</span>
                              <button
                                type="button"
                                onClick={() => handleUnenroll({ programId: pId })}
                                className="text-neutral-400 hover:text-red-600"
                                title={t('প্রোগ্রাম থেকে সরান', 'Remove program')}
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          );
                        })
                      ) : (
                        <span className="text-xs text-neutral-400">
                          {t('কোনো প্রোগ্রাম সরাসরি যুক্ত নেই।', 'No programs assigned directly.')}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Enrolled Courses */}
                  <div className="space-y-2 pt-2 border-t border-neutral-100 dark:border-white/10">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-gray-400">
                      {t('এনরোল্ড কোর্সসমূহ', 'Enrolled Courses & Active Syllabi')}
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {selectedStudent.enrolledCourseIds && selectedStudent.enrolledCourseIds.length > 0 ? (
                        selectedStudent.enrolledCourseIds.map(cId => {
                          const c = courses.find(course => course.id === cId);
                          return (
                            <span
                              key={cId}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-neutral-100 dark:bg-white/5 border border-neutral-200 dark:border-white/10 rounded-xl text-xs font-bold text-neutral-800 dark:text-gray-200"
                            >
                              <BookOpen className="w-3 h-3 text-[#FF9933]" />
                              <span>{c ? c.titleBn || c.title : cId}</span>
                              <button
                                type="button"
                                onClick={() => handleUnenroll({ courseId: cId })}
                                className="text-neutral-400 hover:text-red-600"
                                title={t('কোর্স আন-এনরোল করুন', 'Unenroll course')}
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          );
                        })
                      ) : (
                        <span className="text-xs text-neutral-400">
                          {t('এখনো কোনো কোর্স অ্যাসাইন করা হয়নি।', 'No courses assigned yet.')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {activeDetailTab === 'progress' && (
                <div className="space-y-4 text-xs">
                  {loadingDetails ? (
                    <p className="text-neutral-400">{t('অগ্রগতির তথ্য লোড হচ্ছে...', 'Loading learning progress...')}</p>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10">
                          <span className="text-[11px] text-neutral-500 dark:text-gray-400">
                            {t('সম্পন্ন লেসন সংখ্যা', 'Completed Syllabus Lessons')}
                          </span>
                          <p className="text-lg font-black text-neutral-900 dark:text-white mt-0.5 font-mono">
                            {completedLessonsCount}
                          </p>
                        </div>
                        <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10">
                          <span className="text-[11px] text-neutral-500 dark:text-gray-400">
                            {t('রেকর্ডেড ক্লাস দেখা হয়েছে', 'Recorded Classes Watched')}
                          </span>
                          <p className="text-lg font-black text-neutral-900 dark:text-white mt-0.5 font-mono">
                            {completedRecordingsCount}
                          </p>
                        </div>
                        <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10">
                          <span className="text-[11px] text-neutral-500 dark:text-gray-400">
                            {t('জিজ্ঞাসিত প্রশ্ন (Doubts)', 'Submitted Doubts')}
                          </span>
                          <p className="text-lg font-black text-[#FF9933] mt-0.5 font-mono">
                            {studentDetails?.doubts?.length ?? 0}
                          </p>
                        </div>
                      </div>

                      {studentDetails?.doubts && studentDetails.doubts.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="font-bold text-neutral-700 dark:text-gray-300 flex items-center gap-1.5">
                            <HelpCircle className="w-3.5 h-3.5 text-[#FF9933]" />
                            <span>{t('সাম্প্রতিক ডাউটসমূহ', 'Recent Student Doubts')}</span>
                          </h4>
                          {studentDetails.doubts.slice(0, 5).map(d => (
                            <div
                              key={d.id}
                              className="p-3 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10 space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-neutral-900 dark:text-white">{d.subject} · {d.chapter}</span>
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                                    d.status === 'answered'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {d.status}
                                </span>
                              </div>
                              <p className="text-neutral-600 dark:text-gray-300">{d.questionText}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {activeDetailTab === 'exams' && (
                <div className="space-y-2 text-xs">
                  {loadingDetails ? (
                    <p className="text-neutral-400">{t('পরীক্ষার ফলাফল লোড হচ্ছে...', 'Loading exam attempts...')}</p>
                  ) : !studentDetails?.examAttempts || studentDetails.examAttempts.length === 0 ? (
                    <p className="text-neutral-400 py-4 text-center">
                      {t('এই শিক্ষার্থী এখনো কোনো পরীক্ষায় অংশ নেয়নি।', 'No exam attempts recorded yet.')}
                    </p>
                  ) : (
                    studentDetails.examAttempts.map(attempt => (
                      <div
                        key={attempt.id}
                        className="p-3.5 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <p className="font-bold text-neutral-900 dark:text-white">{attempt.examTitle}</p>
                          <p className="text-[11px] text-neutral-500 dark:text-gray-400 font-mono mt-0.5">
                            {new Date(attempt.submittedAt).toLocaleString()} · ✓{attempt.correctCount} / ✕{attempt.incorrectCount}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-black text-sm text-neutral-900 dark:text-white font-mono">
                            {attempt.score}/{attempt.totalMarks} ({attempt.percentage}%)
                          </p>
                          <span
                            className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                              attempt.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {attempt.passed ? 'Passed' : 'Needs Review'}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeDetailTab === 'assignments' && (
                <div className="space-y-2 text-xs">
                  {loadingDetails ? (
                    <p className="text-neutral-400">{t('অ্যাসাইনমেন্ট তথ্য লোড হচ্ছে...', 'Loading assignments...')}</p>
                  ) : !studentDetails?.assignmentSubmissions || studentDetails.assignmentSubmissions.length === 0 ? (
                    <p className="text-neutral-400 py-4 text-center">
                      {t('কোনো অ্যাসাইনমেন্ট জমা পাওয়া যায়নি।', 'No assignment submissions found.')}
                    </p>
                  ) : (
                    studentDetails.assignmentSubmissions.map(sub => (
                      <div
                        key={sub.id}
                        className="p-3.5 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <p className="font-bold text-neutral-900 dark:text-white">{sub.assignmentTitle}</p>
                          <p className="text-[11px] text-neutral-500 dark:text-gray-400 mt-0.5">
                            {sub.fileName} · {new Date(sub.submittedAt).toLocaleDateString()}
                          </p>
                          {sub.feedback && <p className="text-[11px] text-[#FF9933] mt-0.5">Feedback: {sub.feedback}</p>}
                        </div>
                        <div className="text-right">
                          <span
                            className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                              sub.status === 'graded' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {sub.status}
                          </span>
                          {sub.marksAwarded !== undefined && (
                            <p className="font-black text-sm text-neutral-900 dark:text-white font-mono mt-0.5">
                              {sub.marksAwarded} Marks
                            </p>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeDetailTab === 'payments' && studentDetails?.orders !== null && (
                <div className="space-y-2 text-xs">
                  {loadingDetails ? (
                    <p className="text-neutral-400">{t('পেমেন্ট তথ্য লোড হচ্ছে...', 'Loading payment history...')}</p>
                  ) : !studentDetails?.orders || studentDetails.orders.length === 0 ? (
                    <p className="text-neutral-400 py-4 text-center">
                      {t('এই শিক্ষার্থীর কোনো পেমেন্ট অর্ডার নেই।', 'No payment orders recorded for this student.')}
                    </p>
                  ) : (
                    studentDetails.orders.map(ord => (
                      <div
                        key={ord.id}
                        className="p-3.5 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <p className="font-bold text-neutral-900 dark:text-white">{ord.courseTitle}</p>
                          <p className="text-[11px] text-neutral-500 dark:text-gray-400 font-mono mt-0.5">
                            {ord.invoiceNumber} · {ord.paymentMethod} · {(ord.createdAt || '').split('T')[0]}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-black text-sm text-neutral-900 dark:text-white font-mono">₹{ord.amount}</p>
                          <span
                            className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                              ord.status === 'completed'
                                ? 'bg-emerald-100 text-emerald-800'
                                : ord.status === 'refunded'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {ord.status}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeDetailTab === 'sessions' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-gray-400 flex items-center gap-1.5">
                      <Monitor className="w-3.5 h-3.5 text-[#FF9933]" />
                      <span>{t('সক্রিয় সেশন ও ডিভাইসসমূহ', 'Active Sessions & Devices')}</span>
                    </h4>
                    <span className="text-[11px] font-mono text-neutral-400">{studentSessions.length} active</span>
                  </div>
                  {loadingSessions ? (
                    <p className="text-xs text-neutral-400">{t('সেশন লোড হচ্ছে...', 'Loading sessions...')}</p>
                  ) : studentSessions.length === 0 ? (
                    <p className="text-xs text-neutral-400 py-4 text-center">
                      {t('কোনো সক্রিয় সেশন পাওয়া যায়নি।', 'No active login sessions for this student.')}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {studentSessions.map(sess => (
                        <div
                          key={sess.id}
                          className="flex items-center justify-between gap-3 p-3 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-neutral-900 dark:text-white truncate">{sess.deviceLabel}</span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-200 dark:bg-white/10 text-neutral-700 dark:text-gray-200 font-semibold uppercase">
                                {sess.portal}
                              </span>
                            </div>
                            <p className="text-[11px] text-neutral-500 dark:text-gray-400 flex items-center gap-2 mt-0.5">
                              <span>IP: {sess.ipAddress}</span>
                              <span>•</span>
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                Last seen {new Date(sess.lastSeenAt).toLocaleString()}
                              </span>
                            </p>
                          </div>
                          <button
                            onClick={() => handleRevokeStudentSession(sess.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-400 hover:bg-red-100 border border-red-200 dark:border-red-500/20 font-bold text-[11px] flex items-center gap-1 shrink-0"
                          >
                            <LogOut className="w-3 h-3" />
                            <span>{t('লগআউট করান', 'Revoke')}</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="p-12 text-center bg-white dark:bg-[#161616] rounded-2xl border border-neutral-200 dark:border-white/10 text-xs text-neutral-500 dark:text-gray-400">
              {t('তালিকা থেকে একজন শিক্ষার্থী নির্বাচন করুন।', 'Select a student from the list.')}
            </div>
          )}
        </div>
      </div>

      {/* Enroll / Assign Program, Course & Batch Modal */}
      {showEnrollModal && selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-[#161616] rounded-2xl max-w-md w-full p-6 border border-neutral-200 dark:border-white/10 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-neutral-900 dark:text-white">
              {t(`এনরোলমেন্ট পরিচালনা: ${selectedStudent.name}`, `Assign Enrollment for ${selectedStudent.name}`)}
            </h3>

            <form onSubmit={handleEnrollSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-700 dark:text-gray-300 mb-1">
                  {t('প্রোগ্রাম যুক্ত করুন (ঐচ্ছিক)', 'Assign Program (Optional)')}
                </label>
                <select
                  value={enrollProgramId}
                  onChange={e => setEnrollProgramId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                >
                  <option value="">-- {t('কোনোটি নয়', 'None')} --</option>
                  {programs.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-neutral-700 dark:text-gray-300 mb-1">
                  {t('কোর্স নির্বাচন করুন (ঐচ্ছিক)', 'Enroll Course (Optional)')}
                </label>
                <select
                  value={enrollCourseId}
                  onChange={e => setEnrollCourseId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                >
                  <option value="">-- {t('কোনোটি নয়', 'None')} --</option>
                  {courses.filter(c => !c.archived).map(c => (
                    <option key={c.id} value={c.id}>
                      {c.titleBn || c.title} (₹{c.price})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-neutral-700 dark:text-gray-300 mb-1">
                  {t('ব্যাচ নির্ধারণ করুন (ঐচ্ছিক)', 'Assign Batch (Optional)')}
                </label>
                <select
                  value={enrollBatchId}
                  onChange={e => setEnrollBatchId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                >
                  <option value="">-- {t('অপরিবর্তিত রাখুন', 'Keep Unchanged')} --</option>
                  {batches.filter(b => !b.archived).map(b => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.enrolledCount}/{b.capacity})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEnrollModal(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-white/10 font-semibold text-neutral-700 dark:text-gray-300"
                >
                  {t('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#FF9933] text-[#111111] font-extrabold rounded-xl hover:bg-[#e88725]"
                >
                  {t('সংরক্ষণ ও এনরোল করুন', 'Confirm Enrollment')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Student Profile Modal */}
      {showEditModal && selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-[#161616] rounded-2xl max-w-md w-full p-6 border border-neutral-200 dark:border-white/10 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-neutral-900 dark:text-white">
              {t('শিক্ষার্থীর প্রোফাইল সম্পাদনা', 'Edit Student Profile')}
            </h3>

            <form onSubmit={handleSaveProfile} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-700 dark:text-gray-300 mb-1">
                  {t('পূর্ণ নাম *', 'Full Name *')}
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('ইমেইল', 'Email')}
                  </label>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={e => setEditEmail(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('ফোন নম্বর', 'Phone')}
                  </label>
                  <input
                    type="text"
                    value={editPhone}
                    onChange={e => setEditPhone(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('স্কুল / কলেজ', 'School')}
                  </label>
                  <input
                    type="text"
                    value={editSchool}
                    onChange={e => setEditSchool(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('শহর', 'City')}
                  </label>
                  <input
                    type="text"
                    value={editCity}
                    onChange={e => setEditCity(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-neutral-700 dark:text-gray-300 mb-1">
                  {t('বর্তমান ব্যাচ', 'Assigned Batch')}
                </label>
                <select
                  value={editBatchId}
                  onChange={e => setEditBatchId(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                >
                  <option value="">-- {t('নির্ধারিত নেই', 'Unassigned')} --</option>
                  {batches.filter(b => !b.archived).map(b => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-white/10 font-semibold text-neutral-700 dark:text-gray-300"
                >
                  {t('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-5 py-2 bg-[#FF9933] text-[#111111] font-extrabold rounded-xl hover:bg-[#e88725] disabled:opacity-50"
                >
                  {savingProfile ? t('সংরক্ষণ হচ্ছে...', 'Saving...') : t('সংরক্ষণ করুন', 'Save Profile')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
