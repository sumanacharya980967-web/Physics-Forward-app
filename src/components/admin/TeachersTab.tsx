import React, { useState, useEffect } from 'react';
import { User, Course, Batch, Program, Subject, AccountStatus, UserSession } from '../../types';
import { api, getAuthToken } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { CriticalConfirmModal, CriticalConfirmConfig } from './CriticalConfirmModal';
import {
  Plus,
  Trash2,
  Edit2,
  CheckCircle2,
  BookOpen,
  Phone,
  Mail,
  Shield,
  Clock,
  Users,
  Search,
  Monitor,
  LogOut,
  KeyRound,
  X
} from 'lucide-react';

const TEACHER_PERMISSION_OPTIONS = [
  { id: 'live_classes', label: 'Schedule & Host Live Classes' },
  { id: 'course_manage', label: 'Manage Lectures & Course Content' },
  { id: 'upload_authorized_materials', label: 'Upload Study Materials' },
  { id: 'manage_authorized_lessons', label: 'Manage Authorized Lessons' },
  { id: 'grading', label: 'Evaluate & Grade Assignments' },
  { id: 'doubts_reply', label: 'Reply to Student Doubts' },
  { id: 'view_assigned_batches', label: 'View Assigned Batches & Rosters' },
  { id: 'view_permitted_student_performance', label: 'View Exam Results & Analytics' }
];

const DEFAULT_TEACHER_PERMS = TEACHER_PERMISSION_OPTIONS.map(p => p.id);

interface TeachersTabProps {
  courses?: Course[];
  batches?: Batch[];
  programs?: Program[];
  onRefreshData?: () => void;
}

export const TeachersTab: React.FC<TeachersTabProps> = ({
  courses = [],
  batches = [],
  programs: propPrograms = [],
  onRefreshData
}) => {
  const { t, lang } = useLanguage();
  const { authReady, isAuthenticated, user, hasPermission } = useAuth();
  const canInspectSessions = hasPermission('security_config');

  const [teachers, setTeachers] = useState<User[]>([]);
  const [subjectsList, setSubjectsList] = useState<Subject[]>([]);
  const [programsList, setProgramsList] = useState<Program[]>(propPrograms);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended' | 'disabled'>('all');

  const [showModal, setShowModal] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<User | null>(null);

  // Form Fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('8972263462');
  const [password, setPassword] = useState('');
  const [qualification, setQualification] = useState('');
  const [experience, setExperience] = useState('');
  const [bio, setBio] = useState('');
  const [bioBn, setBioBn] = useState('');
  const [subjectsString, setSubjectsString] = useState('Physics');
  const [teachingSchedule, setTeachingSchedule] = useState('');
  const [assignedProgramIds, setAssignedProgramIds] = useState<string[]>([]);
  const [assignedSubjectIds, setAssignedSubjectIds] = useState<string[]>([]);
  const [assignedCourseIds, setAssignedCourseIds] = useState<string[]>([]);
  const [assignedChapterIds, setAssignedChapterIds] = useState<string[]>([]);
  const [assignedBatchIds, setAssignedBatchIds] = useState<string[]>([]);
  const [permissions, setPermissions] = useState<string[]>(DEFAULT_TEACHER_PERMS);
  const [accountStatus, setAccountStatus] = useState<AccountStatus>('active');
  const [active, setActive] = useState(true);
  const [formError, setFormError] = useState('');

  // Critical Delete & Sessions Drawer State
  const [criticalConfirm, setCriticalConfirm] = useState<CriticalConfirmConfig | null>(null);
  const [sessionsTarget, setSessionsTarget] = useState<User | null>(null);
  const [sessionsList, setSessionsList] = useState<UserSession[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  useEffect(() => {
    if (propPrograms.length > 0) setProgramsList(propPrograms);
  }, [propPrograms]);

  useEffect(() => {
    if (!authReady || !isAuthenticated || !getAuthToken()) return;
    loadTeachers();
    api.getSubjects(true).then(res => setSubjectsList(res || [])).catch(() => {});
    if (propPrograms.length === 0) {
      api.getPrograms(true).then(res => setProgramsList(res || [])).catch(() => {});
    }
  }, [authReady, isAuthenticated, user?.id]);

  const loadTeachers = async () => {
    if (!authReady || !isAuthenticated || !getAuthToken()) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await api.getTeachers();
      setTeachers(res || []);
    } catch (err) {
      const apiErr = err as Error & { status?: number };
      if (apiErr?.status !== 401 && apiErr?.status !== 403) {
        showToast(apiErr?.message || 'Failed to load teachers');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleOpenAdd = () => {
    setEditingTeacher(null);
    setName('');
    setEmail('');
    setPhone('8972263462');
    setPassword('');
    setQualification('M.Sc. in Physics');
    setExperience('10+ Years');
    setBio('');
    setBioBn('');
    setSubjectsString('Physics');
    setTeachingSchedule('Monday, Wednesday, Friday: 6:00 PM - 8:00 PM');
    setAssignedProgramIds([]);
    setAssignedSubjectIds(['sub-phy']);
    setAssignedCourseIds([]);
    setAssignedChapterIds([]);
    setAssignedBatchIds([]);
    setPermissions(DEFAULT_TEACHER_PERMS);
    setAccountStatus('active');
    setActive(true);
    setFormError('');
    setShowModal(true);
  };

  const handleOpenEdit = (teacher: User) => {
    setEditingTeacher(teacher);
    setName(teacher.name);
    setEmail(teacher.email);
    setPhone(teacher.phone || '');
    setPassword('');
    setQualification(teacher.qualification || '');
    setExperience(teacher.experience || '');
    setBio(teacher.bio || '');
    setBioBn(teacher.bioBn || '');
    setSubjectsString((teacher.assignedSubjectNames || ['Physics']).join(', '));
    setTeachingSchedule(teacher.teachingSchedule || '');
    setAssignedProgramIds(teacher.assignedProgramIds || []);
    setAssignedSubjectIds(teacher.assignedSubjectIds || []);
    setAssignedCourseIds(teacher.assignedCourseIds || []);
    setAssignedChapterIds(teacher.assignedChapterIds || []);
    setAssignedBatchIds(teacher.assignedBatchIds || []);
    setPermissions(
      teacher.permissions && teacher.permissions.length > 0
        ? teacher.permissions
        : DEFAULT_TEACHER_PERMS
    );
    const st = teacher.accountStatus || (teacher.active ? 'active' : 'suspended');
    setAccountStatus(st);
    setActive(st === 'active');
    setFormError('');
    setShowModal(true);
  };

  const toggleItem = (list: string[], id: string, setter: (next: string[]) => void) => {
    setter(list.includes(id) ? list.filter(item => item !== id) : [...list, id]);
  };

  const handleSaveTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return;
    setFormError('');
    try {
      const subjectNamesFromIds = assignedSubjectIds
        .map(sid => subjectsList.find(s => s.id === sid)?.name)
        .filter(Boolean) as string[];
      const subjectArray = Array.from(
        new Set([
          ...subjectNamesFromIds,
          ...subjectsString.split(',').map(s => s.trim()).filter(Boolean)
        ])
      );
      const isActive = accountStatus === 'active' && active;
      await api.saveTeacher({
        id: editingTeacher?.id,
        name,
        email: email || `teacher.${Date.now()}@physicsforward.in`,
        phone,
        qualification,
        experience,
        bio,
        bioBn,
        assignedSubjectNames: subjectArray,
        assignedSubjectIds,
        assignedProgramIds,
        assignedChapterIds,
        assignedCourseIds,
        assignedBatchIds,
        permissions,
        accountStatus: isActive ? 'active' : accountStatus === 'active' ? 'suspended' : accountStatus,
        teachingSchedule,
        active: isActive,
        role: 'teacher',
        ...(password.trim() ? { password: password.trim() } : {})
      } as Partial<User> & { password?: string });
      setShowModal(false);
      loadTeachers();
      onRefreshData?.();
      showToast(t('শিক্ষক প্রোফাইল সফলভাবে সংরক্ষিত হয়েছে!', 'Faculty profile saved successfully!'));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t('শিক্ষক প্রোফাইল সংরক্ষণ ব্যর্থ হয়েছে।', 'Failed to save faculty profile.'));
    }
  };

  const requestDeleteTeacher = (teacher: User) => {
    setCriticalConfirm({
      title: t('শিক্ষক অ্যাকাউন্ট অপসারণ', 'Remove Faculty Member'),
      description: t(
        `আপনি কি "${teacher.name}"-কে স্থায়ীভাবে মুছে ফেলতে চান? তাদের অ্যাক্টিভ সেশন বন্ধ হয়ে যাবে।`,
        `Are you sure you want to permanently remove "${teacher.name}" from faculty access? This will revoke their active sessions.`
      ),
      confirmLabel: t('স্থায়ীভাবে মুছুন', 'Delete Faculty'),
      dangerTone: 'danger',
      requireReauth: true,
      onConfirm: async () => {
        await api.deleteTeacher(teacher.id);
        showToast(t('শিক্ষক প্রোফাইল মুছে ফেলা হয়েছে।', 'Faculty profile deleted.'));
        loadTeachers();
        onRefreshData?.();
      }
    });
  };

  const openSessionsDrawer = async (teacher: User) => {
    setSessionsTarget(teacher);
    setLoadingSessions(true);
    try {
      const list = await api.getSessions(teacher.id);
      setSessionsList(Array.isArray(list) ? list : []);
    } catch {
      setSessionsList([]);
    } finally {
      setLoadingSessions(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    if (!sessionsTarget) return;
    try {
      await api.revokeSession(sessionId);
      const list = await api.getSessions(sessionsTarget.id);
      setSessionsList(Array.isArray(list) ? list : []);
      showToast(t('সেশন বাতিল করা হয়েছে।', 'Session revoked.'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('সেশন বাতিল করা যায়নি।', 'Failed to revoke session.'));
    }
  };

  const filteredTeachers = teachers.filter(teacher => {
    const q = searchQuery.trim().toLowerCase();
    const effectiveStatus = teacher.accountStatus || (teacher.active ? 'active' : 'suspended');
    const matchesSearch =
      !q ||
      (teacher.name || '').toLowerCase().includes(q) ||
      (teacher.email || '').toLowerCase().includes(q) ||
      (teacher.phone || '').toLowerCase().includes(q) ||
      (teacher.qualification || '').toLowerCase().includes(q) ||
      (teacher.assignedSubjectNames || []).some(s => s.toLowerCase().includes(q));
    const matchesStatus = statusFilter === 'all' || effectiveStatus === statusFilter;
    return matchesSearch && matchesStatus;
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
      <div className="bg-white dark:bg-[#161616] p-6 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF9933]"></span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-gray-400">
              Faculty Directory & RBAC
            </span>
          </div>
          <h3 className="text-lg font-black text-neutral-900 dark:text-white mt-0.5">
            {t('অনুষদ ও শিক্ষক পরিষদ (Faculty & Teacher Directory)', 'Teachers & Faculty Management')}
          </h3>
          <p className="text-xs text-neutral-500 dark:text-gray-400 mt-0.5">
            {t(
              'শিক্ষকদের প্রোফাইল, পাসওয়ার্ড রিসেট, ক্লাস রুটিন, অ্যাক্সেস স্কোপ ও পারমিশন নিয়ন্ত্রণ করুন',
              'Manage faculty profiles, password resets, teaching schedules, permissions, and active sessions'
            )}
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="px-4 py-2.5 bg-[#FF9933] text-[#111111] font-extrabold text-xs rounded-xl hover:bg-[#e88725] flex items-center gap-1.5 shadow-sm shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{t('নতুন শিক্ষক প্রোফাইল যুক্ত করুন', 'Add Faculty Member')}</span>
        </button>
      </div>

      {/* Search & Status Filter */}
      <div className="bg-white dark:bg-[#161616] p-4 rounded-2xl border border-neutral-200 dark:border-white/10 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder={t('শিক্ষকের নাম, বিষয়, ইমেইল বা ফোন খুঁজুন...', 'Search name, subject, email, phone...')}
            className="w-full pl-8 pr-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-neutral-900 dark:text-white outline-none focus:border-[#FF9933]"
          />
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as 'all' | 'active' | 'suspended' | 'disabled')}
            className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-xs font-bold text-neutral-800 dark:text-white outline-none"
          >
            <option value="all">{t('সকল স্ট্যাটাস', 'All Statuses')}</option>
            <option value="active">{t('সক্রিয় (Active)', 'Active')}</option>
            <option value="suspended">{t('স্থগিত (Suspended)', 'Suspended')}</option>
            <option value="disabled">{t('নিষ্ক্রিয় (Disabled)', 'Disabled')}</option>
          </select>
          <span className="text-xs font-mono font-bold text-neutral-500 dark:text-gray-400 px-2">
            {filteredTeachers.length}/{teachers.length}
          </span>
        </div>
      </div>

      {/* Teachers Grid */}
      {loading ? (
        <div className="p-8 text-center bg-white dark:bg-[#161616] rounded-2xl border border-neutral-200 dark:border-white/10 text-xs text-neutral-400">
          {t('শিক্ষক তালিকা লোড হচ্ছে...', 'Loading faculty directory...')}
        </div>
      ) : filteredTeachers.length === 0 ? (
        <div className="p-8 text-center bg-white dark:bg-[#161616] rounded-2xl border border-neutral-200 dark:border-white/10 text-xs text-neutral-400">
          {t('কোনো শিক্ষক পাওয়া যায়নি।', 'No faculty members match your filter.')}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredTeachers.map(teacher => (
            <div
              key={teacher.id}
              className="bg-white dark:bg-[#161616] p-6 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-[#111111] dark:bg-[#FF9933] text-[#FF9933] dark:text-[#111111] font-black text-lg flex items-center justify-center shrink-0">
                      {teacher.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-neutral-900 dark:text-white">{teacher.name}</h4>
                      <p className="text-xs font-semibold text-[#FF9933]">
                        {teacher.qualification || 'Senior Faculty'}
                      </p>
                      <p className="text-[10px] text-neutral-400">{teacher.experience || 'Experienced Educator'}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    {canInspectSessions && (
                      <button
                        onClick={() => openSessionsDrawer(teacher)}
                        className="p-1.5 text-neutral-500 dark:text-gray-400 hover:text-[#FF9933] hover:bg-neutral-100 dark:hover:bg-white/10 rounded-lg"
                        title={t('সেশন দেখুন', 'View Active Sessions')}
                      >
                        <Monitor className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      onClick={() => handleOpenEdit(teacher)}
                      className="p-1.5 text-neutral-500 dark:text-gray-400 hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/10 rounded-lg"
                      title={t('সম্পাদনা', 'Edit')}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    {teacher.id !== 'user-suman' && (
                      <button
                        onClick={() => requestDeleteTeacher(teacher)}
                        className="p-1.5 text-neutral-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg"
                        title={t('মুছে ফেলুন', 'Delete')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {teacher.bioBn && (
                  <p className="text-xs text-neutral-600 dark:text-gray-300 bg-neutral-50 dark:bg-white/5 p-3 rounded-xl border border-neutral-100 dark:border-white/10 leading-relaxed">
                    {teacher.bioBn}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-neutral-600 dark:text-gray-300 pt-1">
                  <div className="flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                    <span className="truncate">{teacher.email}</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono">
                    <Phone className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                    <span>{teacher.phone}</span>
                  </div>
                </div>

                {teacher.teachingSchedule && (
                  <div className="flex items-center gap-1.5 text-[11px] text-neutral-600 dark:text-gray-300">
                    <Clock className="w-3.5 h-3.5 text-[#FF9933] shrink-0" />
                    <span>{teacher.teachingSchedule}</span>
                  </div>
                )}

                {/* Assigned Programs, Subjects, Courses, Chapters & Batches */}
                <div className="space-y-1.5 pt-1">
                  <p className="text-[11px] font-bold text-[#FF9933]">
                    {(teacher.assignedSubjectNames || ['Physics']).join(' · ')}
                    {teacher.permissions ? ` · ${teacher.permissions.length} Permissions` : ''}
                  </p>
                  {((teacher.assignedProgramIds && teacher.assignedProgramIds.length > 0) ||
                    (teacher.assignedCourseIds && teacher.assignedCourseIds.length > 0) ||
                    (teacher.assignedChapterIds && teacher.assignedChapterIds.length > 0) ||
                    (teacher.assignedBatchIds && teacher.assignedBatchIds.length > 0)) && (
                    <div className="text-[11px] text-neutral-500 dark:text-gray-400 space-y-0.5 pt-1">
                      {teacher.assignedProgramIds && teacher.assignedProgramIds.length > 0 && (
                        <p className="truncate">
                          Programs: {teacher.assignedProgramIds.map(pid => programsList.find(p => p.id === pid)?.name || pid).join(', ')}
                        </p>
                      )}
                      {teacher.assignedCourseIds && teacher.assignedCourseIds.length > 0 && (
                        <p className="flex items-center gap-1">
                          <BookOpen className="w-3 h-3 text-neutral-400 shrink-0" />
                          <span className="truncate">
                            Courses:{' '}
                            {(teacher.assignedCourseNames && teacher.assignedCourseNames.length > 0
                              ? teacher.assignedCourseNames
                              : teacher.assignedCourseIds.map(id => courses.find(c => c.id === id)?.title || id)
                            ).join(', ')}
                          </span>
                        </p>
                      )}
                      {teacher.assignedChapterIds && teacher.assignedChapterIds.length > 0 && (
                        <p className="truncate font-mono tabular-nums">
                          Chapters Scoped: {teacher.assignedChapterIds.length}
                        </p>
                      )}
                      {teacher.assignedBatchIds && teacher.assignedBatchIds.length > 0 && (
                        <p className="flex items-center gap-1">
                          <Users className="w-3 h-3 text-neutral-400 shrink-0" />
                          <span className="truncate">
                            Batches:{' '}
                            {(teacher.assignedBatchNames && teacher.assignedBatchNames.length > 0
                              ? teacher.assignedBatchNames
                              : teacher.assignedBatchIds.map(id => batches.find(b => b.id === id)?.name || id)
                            ).join(', ')}
                          </span>
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-neutral-100 dark:border-white/10 text-[11px]">
                {(() => {
                  const st = teacher.accountStatus || (teacher.active ? 'active' : 'suspended');
                  return (
                    <span
                      className={`font-bold uppercase ${
                        st === 'active' ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {st === 'active' ? 'Active Educator' : st}
                    </span>
                  );
                })()}
                <div className="flex items-center gap-3">
                  {canInspectSessions && (
                    <button
                      type="button"
                      onClick={() => openSessionsDrawer(teacher)}
                      className="text-[11px] font-bold text-[#FF9933] hover:underline"
                    >
                      {t('সেশন পরিচালনা', 'Manage Sessions')}
                    </button>
                  )}
                  <span className="text-neutral-400 font-mono">Role: {teacher.role}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Teacher Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-[#161616] rounded-2xl max-w-lg w-full p-6 border border-neutral-200 dark:border-white/10 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <h3 className="text-base font-bold text-neutral-900 dark:text-white">
              {editingTeacher
                ? t('শিক্ষক তথ্য সম্পাদনা', 'Edit Faculty Profile')
                : t('নতুন শিক্ষক যুক্ত করুন', 'Add New Faculty Member')}
            </h3>

            <form onSubmit={handleSaveTeacher} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-gray-300 mb-1">
                  {t('শিক্ষকের পূর্ণ নাম *', 'Full Name *')}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="e.g. Subrata Acharya, M.Sc."
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('শিক্ষাগত যোগ্যতা *', 'Qualification *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={qualification}
                    onChange={e => setQualification(e.target.value)}
                    placeholder="M.Sc. in Physics (Gold Medalist)"
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('অভিজ্ঞতা *', 'Experience *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={experience}
                    onChange={e => setExperience(e.target.value)}
                    placeholder="25+ Years Experience"
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('যোগাযোগ ফোন নম্বর', 'Contact Phone')}
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('ইমেল অ্যাড্রেস', 'Email Address')}
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="faculty@physicsforward.in"
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-gray-300 mb-1 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-[#FF9933]" />
                  <span>
                    {editingTeacher
                      ? t('লগইন পাসওয়ার্ড রিসেট (ঐচ্ছিক — অপরিবর্তিত রাখতে ফাঁকা রাখুন)', 'Reset Login Password (optional — leave blank to keep current)')
                      : t('প্রাথমিক লগইন পাসওয়ার্ড (ঐচ্ছিক)', 'Initial Login Password (optional)')}
                  </span>
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-gray-300 mb-1">
                  {t('পাঠদানের বিষয়সমূহ (কমা দিয়ে পৃথক করুন)', 'Assigned Subjects (comma separated)')}
                </label>
                <input
                  type="text"
                  value={subjectsString}
                  onChange={e => setSubjectsString(e.target.value)}
                  placeholder="Physics, Physical Science, Mechanics"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-gray-300 mb-1">
                  {t('সাপ্তাহিক ক্লাসের সময়সূচী', 'Teaching Schedule Notes')}
                </label>
                <input
                  type="text"
                  value={teachingSchedule}
                  onChange={e => setTeachingSchedule(e.target.value)}
                  placeholder="Tuesday, Thursday, Saturday: 5:00 PM - 7:30 PM"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-gray-300 mb-1">
                  {t('শিক্ষকের সংক্ষিপ্ত পরিচিতি (বাংলা)', 'Faculty Bio (Bengali)')}
                </label>
                <textarea
                  rows={2}
                  value={bioBn}
                  onChange={e => setBioBn(e.target.value)}
                  placeholder="কাঁথি অঞ্চলের স্বনামধন্য পদার্থবিজ্ঞান শিক্ষক..."
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                />
              </div>

              {/* Assigned Programs & Subjects */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-gray-300">
                    {t('দায়িত্বপ্রাপ্ত প্রোগ্রাম', 'Assigned Programs')}
                  </label>
                  <div className="max-h-24 overflow-y-auto p-2 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/5 space-y-1">
                    {programsList.filter(p => !p.archived).map(p => (
                      <label key={p.id} className="flex items-center gap-2 text-xs text-neutral-800 dark:text-gray-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={assignedProgramIds.includes(p.id)}
                          onChange={() => toggleItem(assignedProgramIds, p.id, setAssignedProgramIds)}
                          className="rounded accent-[#FF9933]"
                        />
                        <span className="truncate">{p.name}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-gray-300">
                    {t('দায়িত্বপ্রাপ্ত বিষয় (Subjects)', 'Assigned Subjects')}
                  </label>
                  <div className="max-h-24 overflow-y-auto p-2 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/5 space-y-1">
                    {subjectsList.filter(s => !s.archived).map(s => (
                      <label key={s.id} className="flex items-center gap-2 text-xs text-neutral-800 dark:text-gray-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={assignedSubjectIds.includes(s.id)}
                          onChange={() => toggleItem(assignedSubjectIds, s.id, setAssignedSubjectIds)}
                          className="rounded accent-[#FF9933]"
                        />
                        <span className="truncate">{s.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              {/* Assigned Courses */}
              <div className="space-y-1.5 pt-1">
                <label className="block text-xs font-semibold text-neutral-700 dark:text-gray-300">
                  {t('দায়িত্বপ্রাপ্ত কোর্সসমূহ (স্কোপড অ্যাক্সেস)', 'Assigned Courses (Scoped Access)')}
                </label>
                <div className="max-h-28 overflow-y-auto p-2 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/5 space-y-1">
                  {courses.filter(c => !c.archived).length === 0 ? (
                    <p className="text-[11px] text-neutral-400">No courses available</p>
                  ) : (
                    courses
                      .filter(c => !c.archived)
                      .map(c => (
                        <label key={c.id} className="flex items-center gap-2 text-xs text-neutral-800 dark:text-gray-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={assignedCourseIds.includes(c.id)}
                            onChange={() => toggleItem(assignedCourseIds, c.id, setAssignedCourseIds)}
                            className="rounded accent-[#FF9933]"
                          />
                          <span className="truncate">{c.title}</span>
                        </label>
                      ))
                  )}
                </div>
              </div>

              {/* Assigned Chapters */}
              {(() => {
                const relevantCourses = assignedCourseIds.length > 0
                  ? courses.filter(c => assignedCourseIds.includes(c.id))
                  : courses.filter(c => !c.archived);
                const chapterOptions = relevantCourses.flatMap(c =>
                  (c.syllabus || []).map(ch => ({
                    id: ch.id,
                    label: `${c.title}: ${ch.title}`
                  }))
                );
                if (chapterOptions.length === 0) return null;
                return (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-neutral-700 dark:text-gray-300">
                      {t('নির্দিষ্ট অধ্যায় বরাদ্দ (Chapters)', 'Assigned Chapters (Optional)')}
                    </label>
                    <div className="max-h-24 overflow-y-auto p-2 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/5 space-y-1">
                      {chapterOptions.map(ch => (
                        <label key={ch.id} className="flex items-center gap-2 text-[11px] text-neutral-800 dark:text-gray-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={assignedChapterIds.includes(ch.id)}
                            onChange={() => toggleItem(assignedChapterIds, ch.id, setAssignedChapterIds)}
                            className="rounded accent-[#FF9933]"
                          />
                          <span className="truncate">{ch.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Assigned Batches */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-700 dark:text-gray-300">
                  {t('দায়িত্বপ্রাপ্ত ব্যাচসমূহ', 'Assigned Batches')}
                </label>
                <div className="max-h-28 overflow-y-auto p-2 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/5 space-y-1">
                  {batches.filter(b => !b.archived).length === 0 ? (
                    <p className="text-[11px] text-neutral-400">No batches available</p>
                  ) : (
                    batches
                      .filter(b => !b.archived)
                      .map(b => (
                        <label key={b.id} className="flex items-center gap-2 text-xs text-neutral-800 dark:text-gray-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={assignedBatchIds.includes(b.id)}
                            onChange={() => toggleItem(assignedBatchIds, b.id, setAssignedBatchIds)}
                            className="rounded accent-[#FF9933]"
                          />
                          <span className="truncate">{b.name}</span>
                        </label>
                      ))
                  )}
                </div>
              </div>

              {/* Teacher Permissions */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-700 dark:text-gray-300">
                  {t('শিক্ষক প্যানেলের অনুমতি (RBAC Permissions)', 'Faculty Portal Permissions')}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-2.5 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/5">
                  {TEACHER_PERMISSION_OPTIONS.map(perm => (
                    <label key={perm.id} className="flex items-center gap-2 text-[11px] text-neutral-800 dark:text-gray-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={permissions.includes(perm.id)}
                        onChange={() => toggleItem(permissions, perm.id, setPermissions)}
                        className="rounded accent-[#FF9933]"
                      />
                      <span>{perm.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Account Status & Visibility */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 items-center">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('অ্যাকাউন্ট স্ট্যাটাস', 'Account Status')}
                  </label>
                  <select
                    value={accountStatus}
                    onChange={e => {
                      const val = e.target.value as AccountStatus;
                      setAccountStatus(val);
                      setActive(val === 'active');
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 text-xs font-bold bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                  >
                    <option value="active">Active</option>
                    <option value="suspended">Suspended (Blocked)</option>
                    <option value="disabled">Disabled</option>
                  </select>
                </div>

                <div className="flex items-center gap-2 pt-4">
                  <input
                    type="checkbox"
                    id="teacherActive"
                    checked={active}
                    onChange={e => {
                      const next = e.target.checked;
                      setActive(next);
                      setAccountStatus(next ? 'active' : 'suspended');
                    }}
                    className="rounded accent-[#FF9933]"
                  />
                  <label htmlFor="teacherActive" className="text-xs font-bold text-neutral-800 dark:text-gray-200">
                    {t('পোর্টালে সক্রিয় রাখুন', 'Active across portals')}
                  </label>
                </div>
              </div>

              {formError && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-white/10 text-xs font-semibold text-neutral-700 dark:text-gray-300"
                >
                  {t('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#FF9933] text-[#111111] font-extrabold text-xs rounded-xl hover:bg-[#e88725]"
                >
                  {t('সংরক্ষণ করুন', 'Save Faculty')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Teacher Active Sessions Modal */}
      {sessionsTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-[#161616] rounded-2xl max-w-lg w-full p-6 border border-neutral-200 dark:border-white/10 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-neutral-100 dark:border-white/10 pb-3">
              <div>
                <h4 className="text-sm font-black text-neutral-900 dark:text-white flex items-center gap-2">
                  <Monitor className="w-4 h-4 text-[#FF9933]" />
                  <span>{t(`অ্যাক্টিভ সেশন: ${sessionsTarget.name}`, `Active Sessions: ${sessionsTarget.name}`)}</span>
                </h4>
                <p className="text-[11px] text-neutral-400">{sessionsTarget.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setSessionsTarget(null)}
                className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-white/10 text-neutral-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {loadingSessions ? (
              <p className="text-xs text-neutral-400 py-6 text-center">
                {t('সেশন তথ্য লোড হচ্ছে...', 'Loading active sessions...')}
              </p>
            ) : sessionsList.length === 0 ? (
              <p className="text-xs text-neutral-400 py-6 text-center">
                {t('কোনো সক্রিয় লগইন সেশন নেই।', 'No active sessions found for this faculty member.')}
              </p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {sessionsList.map(sess => (
                  <div
                    key={sess.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-neutral-900 dark:text-white truncate">{sess.deviceLabel}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-200 dark:bg-white/10 font-semibold uppercase">
                          {sess.portal}
                        </span>
                      </div>
                      <p className="text-[11px] text-neutral-500 dark:text-gray-400 mt-0.5">
                        IP: {sess.ipAddress} • {new Date(sess.lastSeenAt).toLocaleString()}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRevokeSession(sess.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-400 hover:bg-red-100 border border-red-200 dark:border-red-500/20 font-bold text-[11px] flex items-center gap-1 shrink-0"
                    >
                      <LogOut className="w-3 h-3" />
                      <span>{t('বাতিল', 'Revoke')}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <CriticalConfirmModal config={criticalConfirm} lang={lang} onClose={() => setCriticalConfirm(null)} />
    </div>
  );
};
