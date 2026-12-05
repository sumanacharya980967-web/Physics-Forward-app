import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  Program,
  Course,
  Batch,
  LiveClass,
  RecordedClass,
  StudyMaterial,
  Exam,
  PaymentOrder,
  Announcement,
  ContactEnquiry,
  Coupon,
  Board,
  ClassLevel,
  AppSettings,
  AdminOverviewStats
} from '../../types';
import { api, getAuthToken } from '../../services/api';
import { BrandIdentityTab } from './BrandIdentityTab';
import { ProgramsTab } from './ProgramsTab';
import { AcademicStructureTab } from './AcademicStructureTab';
import { CoursesTab } from './CoursesTab';
import { BatchesTab } from './BatchesTab';
import { LiveClassesTab } from './LiveClassesTab';
import { StudyMaterialsTab } from './StudyMaterialsTab';
import { ExamsTab } from './ExamsTab';
import { StudentsTab } from './StudentsTab';
import { TeachersTab } from './TeachersTab';
import { WebsiteCmsTab } from './WebsiteCmsTab';
import { MobileCmsTab } from './MobileCmsTab';
import { SocialSettingsTab } from './SocialSettingsTab';
import { AdminAnalyticsTab } from './AdminAnalyticsTab';
import { AdminCommerceTab } from './AdminCommerceTab';
import { AdminNotificationsTab } from './AdminNotificationsTab';
import { AdminToolkitTab } from './AdminToolkitTab';
import { AdminLocalizationTab } from './AdminLocalizationTab';
import {
  AdminsTab,
  AuditLogsTab
} from './OperationsTabs';
import {
  Users,
  BookOpen,
  Calendar,
  Video,
  FileText,
  Award,
  Bell,
  CreditCard,
  CheckCircle2,
  MessageSquare,
  Sparkles,
  DollarSign,
  Palette,
  Layers,
  FolderTree,
  Radio,
  Globe,
  Smartphone,
  Share2,
  GraduationCap,
  ShieldCheck,
  Activity,
  Lock,
  AlertTriangle,
  RefreshCw,
  ClipboardCheck,
  TrendingUp,
  Atom,
  Languages
} from 'lucide-react';

interface AdminPanelProps {
  programs: Program[];
  courses: Course[];
  batches: Batch[];
  liveClasses: LiveClass[];
  recordedClasses: RecordedClass[];
  studyMaterials: StudyMaterial[];
  exams: Exam[];
  orders: PaymentOrder[];
  announcements: Announcement[];
  enquiries: ContactEnquiry[];
  coupons: Coupon[];
  boards?: Board[];
  classes?: ClassLevel[];
  settings?: AppSettings | null;
  onRefreshData?: () => void;
  onPreviewPage?: (slug: string, previewToken: string) => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  programs = [],
  courses = [],
  batches = [],
  liveClasses = [],
  recordedClasses = [],
  studyMaterials = [],
  exams = [],
  orders = [],
  announcements = [],
  enquiries = [],
  boards = [],
  classes = [],
  settings,
  onRefreshData,
  onPreviewPage
}) => {
  const { user, authReady, isAdminRole, hasPermission, switchRole } = useAuth();
  const { language, languages, setLanguage, t } = useLanguage();
  const adminAuthorized = isAdminRole();

  const [activeTab, setActiveTab] = useState<
    | 'overview'
    | 'brand_identity'
    | 'programs'
    | 'academic_structure'
    | 'courses'
    | 'batches'
    | 'live_classes'
    | 'study_materials'
    | 'exams'
    | 'students'
    | 'teachers'
    | 'website_cms'
    | 'mobile_cms'
    | 'social_settings'
    | 'payments_coupons'
    | 'admins_rbac'
    | 'audit_logs'
    | 'announcements'
    | 'physics_toolkit'
    | 'enquiries'
    | 'analytics'
    | 'localization'
  >('overview');

  const [studentsCount, setStudentsCount] = useState<number>(0);
  const [overview, setOverview] = useState<AdminOverviewStats | null>(null);
  const [loadingOverview, setLoadingOverview] = useState<boolean>(false);
  const [contactedIds, setContactedIds] = useState<Record<string, boolean>>({});
  const [adminToast, setAdminToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setAdminToast(msg);
    setTimeout(() => setAdminToast(null), 3500);
  };

  const loadOverview = async () => {
    if (!authReady || !adminAuthorized || !getAuthToken()) return;
    try {
      setLoadingOverview(true);
      const data = await api.getAdminOverview();
      setOverview(data);
      setStudentsCount(data.totalStudents);
    } catch {
      if (hasPermission('student_database') || hasPermission('academic_structure')) {
        api.getStudents()
          .then(list => {
            if (Array.isArray(list)) setStudentsCount(list.length);
          })
          .catch(() => {});
      }
    } finally {
      setLoadingOverview(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, [authReady, adminAuthorized, user?.id, programs.length, courses.length, batches.length, exams.length, orders.length, enquiries.length]);

  if (!adminAuthorized) {
    return (
      <div className="bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-800 p-8 text-center space-y-4 max-w-xl mx-auto my-8">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-100 dark:bg-amber-900/40 text-[#FF9933] flex items-center justify-center">
          <Lock className="w-7 h-7" />
        </div>
        <h3 className="text-xl font-black text-neutral-900 dark:text-white">
          {t('অ্যাডমিন অনুমোদন প্রয়োজন', 'Administrator Access Required')}
        </h3>
        <p className="text-xs text-neutral-600 dark:text-neutral-400">
          {t(
            'বর্তমান সেশনটি অ্যাডমিন অ্যাকাউন্ট নয়। সেন্ট্রাল CMS ব্যবহার করতে সুপার অ্যাডমিন হিসেবে সাইন ইন বা সুইচ করুন।',
            'Your active session does not have an Administrator role. Switch to Super Admin to manage platform CMS controls.'
          )}
        </p>
        <button
          onClick={() => switchRole('super_admin')}
          className="px-5 py-2.5 bg-[#FF9933] text-black font-extrabold text-xs rounded-xl hover:bg-[#ffaa55] transition-all"
        >
          {t('সুপার অ্যাডমিন হিসেবে প্রবেশ করুন', 'Sign in as Super Admin')}
        </button>
      </div>
    );
  }

  const completedRevenue = orders
    .filter(o => o.status === 'completed')
    .reduce((acc, curr) => acc + curr.amount, 0);

  const allTabsConfig: {
    id: typeof activeTab;
    labelBn: string;
    labelEn: string;
    icon: React.ComponentType<{ className?: string }>;
    perms?: string[];
  }[] = [
    { id: 'overview', labelBn: 'ওভারভিউ', labelEn: 'Overview', icon: Sparkles },
    { id: 'brand_identity', labelBn: '১. ব্র্যান্ড ও থিম', labelEn: '1. Brand & Theme', icon: Palette, perms: ['system_settings', 'content_manage'] },
    { id: 'programs', labelBn: '২. প্রোগ্রাম', labelEn: '2. Programs', icon: Layers, perms: ['academic_structure', 'content_manage'] },
    { id: 'academic_structure', labelBn: '৩. একাডেমিক হায়ারার্কি', labelEn: '3. Academic Hierarchy', icon: FolderTree, perms: ['academic_structure', 'content_manage'] },
    { id: 'courses', labelBn: '৪. কোর্স ও সিলেবাস', labelEn: '4. Courses', icon: BookOpen, perms: ['academic_structure', 'content_manage'] },
    { id: 'batches', labelBn: '৫. ব্যাচ', labelEn: '5. Batches', icon: Calendar, perms: ['academic_structure', 'content_manage'] },
    { id: 'live_classes', labelBn: '৬. লাইভ ও রেকর্ডেড', labelEn: '6. Live & Videos', icon: Video, perms: ['academic_structure', 'content_manage', 'live_classes'] },
    { id: 'study_materials', labelBn: '৭. স্টাডি মেটেরিয়াল', labelEn: '7. Materials', icon: FileText, perms: ['academic_structure', 'content_manage'] },
    { id: 'exams', labelBn: '৮. পরীক্ষা ও প্রশ্ন', labelEn: '8. Exams', icon: Award, perms: ['academic_structure', 'content_manage'] },
    { id: 'students', labelBn: '৯. শিক্ষার্থী', labelEn: '9. Students', icon: Users, perms: ['student_database', 'academic_structure'] },
    { id: 'teachers', labelBn: '১০. শিক্ষক', labelEn: '10. Teachers', icon: GraduationCap, perms: ['academic_structure', 'security_config'] },
    { id: 'website_cms', labelBn: '১১. ওয়েবসাইট CMS', labelEn: '11. Website CMS', icon: Globe, perms: ['website.view', 'website.edit', 'website.publish', 'website.unpublish', 'website.archive', 'website.schedule', 'website.manage_navigation', 'website.manage_seo', 'website.manage_media', 'cms_publish', 'content_manage'] },
    { id: 'mobile_cms', labelBn: '১২. মোবাইল CMS', labelEn: '12. Mobile CMS', icon: Smartphone, perms: ['cms_publish', 'content_manage'] },
    { id: 'social_settings', labelBn: '১৩. সোশ্যাল', labelEn: '13. Social Links', icon: Share2, perms: ['system_settings', 'content_manage'] },
    { id: 'payments_coupons', labelBn: '১৪. পেমেন্ট ও রিফান্ড', labelEn: '14. Payments & Coupons', icon: CreditCard, perms: ['financial_reports', 'refund_orders'] },
    { id: 'announcements', labelBn: '১৫. নোটিফিকেশন', labelEn: '15. Notifications', icon: Bell, perms: ['notifications.view', 'notifications.create', 'announcements.manage', 'content_manage', 'student_database', 'support_enquiries'] },
    { id: 'physics_toolkit', labelBn: '১৬. ফিজিক্স টুলকিট CMS', labelEn: '16. Physics Toolkit CMS', icon: Atom, perms: ['toolkit.manage', 'toolkit.review', 'toolkit.publish', 'content_manage', 'academic_structure'] },
    { id: 'enquiries', labelBn: '১৭. ভর্তি জিজ্ঞাসা', labelEn: '17. Enquiries CRM', icon: MessageSquare, perms: ['support_enquiries', 'student_database'] },
    { id: 'admins_rbac', labelBn: '১৮. অ্যাডমিন ও RBAC', labelEn: '18. Admins & RBAC', icon: ShieldCheck, perms: ['security_config'] },
    { id: 'audit_logs', labelBn: '১৯. অডিট লগ', labelEn: '19. Audit Logs', icon: Activity, perms: ['security_config', 'financial_reports'] },
    { id: 'analytics', labelBn: '২০. অ্যানালিটিক্স ও রিপোর্ট', labelEn: '20. Analytics & Reports', icon: TrendingUp, perms: ['academic_structure', 'student_database', 'financial_reports', 'security_config'] },
    { id: 'localization', labelBn: '২১. ভাষা ও অনুবাদ CMS', labelEn: '21. Localization', icon: Languages, perms: ['content_manage', 'system_settings', 'cms_publish'] }
  ];

  const tabsConfig = allTabsConfig.filter(tab => !tab.perms || tab.perms.some(p => hasPermission(p)));
  const currentTabAllowed = tabsConfig.some(t => t.id === activeTab);
  const resolvedTab = currentTabAllowed ? activeTab : 'overview';

  return (
    <div className="space-y-6">
      {/* Top Admin Header */}
      <div className="bg-neutral-900 dark:bg-black text-white rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-neutral-800">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF9933]"></span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#FF9933]">
              {(user?.role || 'super_admin').replace('_', ' ')} Console
            </span>
            <span className="text-[10px] text-neutral-400">· Centralized Real-Time CMS</span>
          </div>
          <h2 className="text-2xl font-black text-white mt-1">
            {t('ফিজিক্স ফরওয়ার্ড সেন্ট্রাল অ্যাডমিন কন্ট্রোল সেন্টার', 'PHYSICS FORWARD Central Platform CMS')}
          </h2>
          <p className="text-xs text-neutral-400 mt-1">
            {t(
              `লগইন আছেন: ${user?.name} (${user?.email}) · সেন্ট্রাল রেস্ট এপিআই ও SSE সিঙ্ক`,
              `Logged in as: ${user?.name} (${user?.email}) · Central API & SSE Sync Active`
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-neutral-800 rounded-xl p-1 border border-neutral-700 text-xs font-bold">
            {languages.map(langItem => (
              <button
                key={langItem.code}
                type="button"
                onClick={() => setLanguage(langItem.code, 'admin')}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  language === langItem.code ? 'bg-[#FF9933] text-black' : 'text-neutral-300 hover:text-white'
                }`}
              >
                {langItem.nativeName}
              </button>
            ))}
          </div>
          {tabsConfig.some(tab => tab.id === 'live_classes') && (
            <button
              onClick={() => setActiveTab('live_classes')}
              className="px-4 py-2 bg-[#FF9933] text-black font-extrabold text-xs rounded-xl hover:bg-[#ffaa55] transition-all flex items-center gap-1.5 shadow-sm"
            >
              <Radio className="w-3.5 h-3.5 text-black" />
              <span>{t('লাইভ সেশন রুম', 'Live Room Hub')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Comprehensive CMS Navigation Tabs */}
      <div className="flex gap-1.5 overflow-x-auto border-b border-neutral-200 dark:border-neutral-800 pb-3 text-xs font-bold scrollbar-thin">
        {tabsConfig.map(tab => {
          const Icon = tab.icon;
          const isActive = resolvedTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all whitespace-nowrap ${
                isActive
                  ? 'bg-[#FF9933] text-black font-black shadow-xs'
                  : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white hover:bg-neutral-200/70 dark:hover:bg-neutral-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t(tab.labelBn, tab.labelEn)}</span>
            </button>
          );
        })}
      </div>

      {/* 0. OVERVIEW TAB */}
      {resolvedTab === 'overview' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-black text-neutral-900 dark:text-white">
                {t('রিয়েল-টাইম প্ল্যাটফর্ম ওভারভিউ', 'Real-Time Operations Dashboard')}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {t('কেন্দ্রীয় ডেটাবেস থেকে সরাসরি গণনাকৃত পরিসংখ্যান ও সিস্টেম অ্যালার্ট', 'Live database metrics & system health alerts')}
                {overview?.generatedAt ? ` · ${new Date(overview.generatedAt).toLocaleTimeString()}` : ''}
              </p>
            </div>
            <button
              onClick={() => {
                loadOverview();
                onRefreshData?.();
              }}
              className="px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-xs font-bold text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingOverview ? 'animate-spin' : ''}`} />
              <span>{t('তথ্য রিফ্রেশ করুন', 'Refresh Stats')}</span>
            </button>
          </div>

          {/* Primary KPI Matrix */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs">
              <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400 mb-1">
                <span className="text-[11px] font-bold">{t('মোট শিক্ষার্থী', 'Total Students')}</span>
                <Users className="w-4 h-4 text-[#FF9933]" />
              </div>
              <p className="text-2xl font-black text-neutral-900 dark:text-white font-mono tabular-nums">
                {overview ? overview.totalStudents : studentsCount}
              </p>
              <span className="text-[10px] text-emerald-600 font-bold tabular-nums">
                {overview ? `${overview.activeStudents} active · ${overview.suspendedStudents} inactive` : `${courses.length} courses`}
              </span>
            </div>

            <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs">
              <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400 mb-1">
                <span className="text-[11px] font-bold">{t('শিক্ষক মণ্ডলী', 'Teachers')}</span>
                <GraduationCap className="w-4 h-4 text-indigo-500" />
              </div>
              <p className="text-2xl font-black text-neutral-900 dark:text-white font-mono tabular-nums">
                {overview ? overview.totalTeachers : '—'}
              </p>
              <span className="text-[10px] text-indigo-500 font-bold tabular-nums">
                {overview ? `${overview.activeTeachers} active faculty` : 'Faculty pool'}
              </span>
            </div>

            <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs">
              <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400 mb-1">
                <span className="text-[11px] font-bold">{t('প্রোগ্রাম', 'Programs')}</span>
                <Layers className="w-4 h-4 text-[#FF9933]" />
              </div>
              <p className="text-2xl font-black text-neutral-900 dark:text-white font-mono tabular-nums">
                {overview ? overview.totalPrograms : programs.filter(p => !p.archived).length}
              </p>
              <span className="text-[10px] text-neutral-500 font-bold tabular-nums">
                {overview ? overview.activePrograms : programs.filter(p => p.active && !p.archived).length} active on web/app
              </span>
            </div>

            <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs">
              <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400 mb-1">
                <span className="text-[11px] font-bold">{t('বোর্ড ও ক্লাস', 'Boards & Classes')}</span>
                <FolderTree className="w-4 h-4 text-teal-500" />
              </div>
              <p className="text-2xl font-black text-neutral-900 dark:text-white font-mono tabular-nums">
                {overview ? `${overview.totalBoards} / ${overview.totalClasses}` : `${boards.length} / ${classes.length}`}
              </p>
              <span className="text-[10px] text-teal-600 font-bold tabular-nums">
                {overview ? `${overview.totalSubjects} subjects configured` : 'Dynamic hierarchy'}
              </span>
            </div>

            <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs">
              <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400 mb-1">
                <span className="text-[11px] font-bold">{t('কোর্স ও এনরোলমেন্ট', 'Courses & Enrollments')}</span>
                <BookOpen className="w-4 h-4 text-blue-500" />
              </div>
              <p className="text-2xl font-black text-neutral-900 dark:text-white font-mono tabular-nums">
                {overview ? overview.totalCourses : courses.length}
              </p>
              <span className="text-[10px] text-blue-600 font-bold tabular-nums">
                {overview ? `${overview.publishedCourses} live · ${overview.totalEnrollments} enrollments` : `${courses.filter(c => c.published).length} published`}
              </span>
            </div>

            <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs">
              <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400 mb-1">
                <span className="text-[11px] font-bold">{t('সক্রিয় ব্যাচ', 'Batches')}</span>
                <Calendar className="w-4 h-4 text-amber-500" />
              </div>
              <p className="text-2xl font-black text-neutral-900 dark:text-white font-mono tabular-nums">
                {overview ? overview.totalBatches : batches.length}
              </p>
              <span className="text-[10px] text-amber-600 font-bold tabular-nums">
                {overview ? overview.activeBatches : batches.filter(b => b.status === 'ongoing').length} ongoing/upcoming
              </span>
            </div>

            <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs">
              <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400 mb-1">
                <span className="text-[11px] font-bold">{t('লাইভ ও রেকর্ডেড', 'Live & Recorded')}</span>
                <Video className="w-4 h-4 text-rose-500" />
              </div>
              <p className="text-2xl font-black text-neutral-900 dark:text-white font-mono tabular-nums">
                {overview ? overview.totalLiveClasses : liveClasses.length}
              </p>
              <span className="text-[10px] text-rose-500 font-bold tabular-nums block">
                {overview
                  ? `${overview.liveTodayCount ?? 0} today · ${overview.liveNowCount} live · ${overview.completedClassesCount ?? 0} done · ${overview.cancelledClassesCount ?? 0} cancelled`
                  : `${liveClasses.filter(l => l.status === 'upcoming').length} upcoming`}
              </span>
              {overview && (
                <span className="text-[10px] text-neutral-500 dark:text-neutral-400 font-semibold tabular-nums block mt-0.5">
                  {overview.publishedRecordingsCount ?? recordedClasses.length} published rec · {overview.pendingRecordingsCount ?? 0} pending
                </span>
              )}
            </div>

            <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs">
              <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400 mb-1">
                <span className="text-[11px] font-bold">{t('পরীক্ষা, অ্যাসাইনমেন্ট ও প্রশ্নব্যাংক', 'Assessments & Bank')}</span>
                <ClipboardCheck className="w-4 h-4 text-violet-500" />
              </div>
              <p className="text-2xl font-black text-neutral-900 dark:text-white font-mono tabular-nums">
                {overview ? `${overview.totalExams} / ${overview.totalAssignmentsCount ?? 0}` : exams.length}
              </p>
              <span className="text-[10px] text-violet-500 font-bold tabular-nums block">
                {overview ? overview.activeExams : exams.filter(e => e.status === 'active').length} active · {overview?.upcomingExamsCount ?? 0} upcoming
              </span>
              {overview && (
                <span className="text-[10px] text-neutral-500 dark:text-neutral-400 font-semibold tabular-nums block mt-0.5">
                  Bank: {overview.questionBankSize ?? 0} ({overview.questionsAwaitingReviewCount ?? 0} review) · {(overview.pendingEvaluationsCount ?? 0) + (overview.pendingManualExamGradingsCount ?? 0)} to grade
                </span>
              )}
            </div>

            {hasPermission('financial_reports') ? (
              <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs">
                <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400 mb-1">
                  <span className="text-[11px] font-bold">{t('পেমেন্ট ও আয়', 'Payments Revenue')}</span>
                  <DollarSign className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="text-2xl font-black text-emerald-600 font-mono tabular-nums">
                  ₹{(overview?.completedRevenue ?? completedRevenue).toLocaleString()}
                </p>
                <span className="text-[10px] text-emerald-600 font-bold tabular-nums">
                  {overview?.completedOrdersCount ?? orders.filter(o => o.status === 'completed').length} paid · {overview?.pendingOrdersCount ?? orders.filter(o => o.status === 'pending').length} pending
                </span>
              </div>
            ) : (
              <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs">
                <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400 mb-1">
                  <span className="text-[11px] font-bold">{t('স্টাডি মেটেরিয়াল', 'Study Materials')}</span>
                  <FileText className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="text-2xl font-black text-neutral-900 dark:text-white font-mono tabular-nums">
                  {studyMaterials.length}
                </p>
                <span className="text-[10px] text-emerald-600 font-bold tabular-nums">
                  {recordedClasses.length} recorded lectures
                </span>
              </div>
            )}

            <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs">
              <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400 mb-1">
                <span className="text-[11px] font-bold">{t('পেন্ডিং জিজ্ঞাসা', 'Pending Enquiries')}</span>
                <MessageSquare className="w-4 h-4 text-purple-500" />
              </div>
              <p className="text-2xl font-black text-neutral-900 dark:text-white font-mono tabular-nums">
                {overview ? overview.pendingEnquiriesCount : enquiries.filter(e => e.status === 'new').length}
              </p>
              <span className="text-[10px] text-amber-600 font-bold tabular-nums">
                {enquiries.length} total leads · {overview?.pendingDoubtsCount ?? 0} doubts
              </span>
            </div>
          </div>

          {/* System Alerts Center */}
          {overview && (
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-black text-neutral-900 dark:text-white flex items-center gap-2">
                  <AlertTriangle className={`w-4 h-4 ${overview.alerts.length > 0 ? 'text-amber-500' : 'text-emerald-500'}`} />
                  <span>{t('গুরুত্বপূর্ণ সিস্টেম অ্যালার্ট ও অ্যাকশন আইটেম', 'System Alerts & Action Queue')}</span>
                </h4>
                <span className="text-[11px] font-bold font-mono px-2.5 py-0.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                  {overview.alerts.length} {t('সক্রিয় সতর্কতা', 'alerts')}
                </span>
              </div>

              {overview.alerts.length === 0 ? (
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-500/20 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{t('সব সিস্টেম স্বাভাবিক রয়েছে — কোনো অমীমাংসিত অ্যালার্ট নেই।', 'All systems operational — no pending administrative alerts.')}</span>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {overview.alerts.map(alert => {
                    const targetTabId =
                      alert.targetTab === 'payments' ? 'payments_coupons' : (alert.targetTab as typeof activeTab | undefined);
                    const canNavigate = targetTabId && tabsConfig.some(tb => tb.id === targetTabId);
                    const badgeStyle =
                      alert.severity === 'critical'
                        ? 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300 border-red-200 dark:border-red-500/30'
                        : alert.severity === 'warning'
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 border-amber-200 dark:border-amber-500/30'
                        : 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300 border-blue-200 dark:border-blue-500/30';
                    return (
                      <div key={alert.id} className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase border ${badgeStyle}`}>
                              {alert.category}
                            </span>
                            <span className="text-xs font-bold text-neutral-900 dark:text-white">
                              {t(alert.titleBn, alert.title)}
                            </span>
                          </div>
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">{alert.message}</p>
                        </div>
                        {canNavigate && targetTabId && (
                          <button
                            onClick={() => setActiveTab(targetTabId)}
                            className="px-2.5 py-1 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-600 text-[11px] font-bold text-neutral-800 dark:text-neutral-200 hover:border-[#FF9933] shrink-0"
                          >
                            {t('দেখুন →', 'Open →')}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Quick Summaries */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {hasPermission('financial_reports') ? (
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 shadow-xs space-y-3">
                <h4 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center justify-between">
                  <span>{t('সাম্প্রতিক এনরোলমেন্ট ও পেমেন্ট', 'Recent Course Enrollments & Payments')}</span>
                  <button
                    onClick={() => setActiveTab('payments_coupons')}
                    className="text-xs text-[#FF9933] font-bold hover:underline"
                  >
                    {orders.length} orders →
                  </button>
                </h4>
                <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {orders.slice(0, 5).map(ord => (
                    <div key={ord.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-bold text-neutral-900 dark:text-white">{ord.studentName}</p>
                        <p className="text-neutral-500 dark:text-neutral-400 text-[11px]">{ord.courseTitle}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono font-bold text-neutral-900 dark:text-white tabular-nums">₹{ord.amount}</p>
                        <span className={`text-[10px] font-bold uppercase ${ord.status === 'refunded' ? 'text-red-500' : ord.status === 'pending' ? 'text-amber-500' : 'text-emerald-600'}`}>
                          {ord.status}
                        </span>
                      </div>
                    </div>
                  ))}
                  {orders.length === 0 && (
                    <p className="py-6 text-center text-xs text-neutral-400">{t('কোনো পেমেন্ট অর্ডার নেই।', 'No payment orders recorded yet.')}</p>
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 shadow-xs space-y-3">
                <h4 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center justify-between">
                  <span>{t('সক্রিয় কোর্সসমূহ', 'Published Courses Summary')}</span>
                  {tabsConfig.some(tb => tb.id === 'courses') && (
                    <button
                      onClick={() => setActiveTab('courses')}
                      className="text-xs text-[#FF9933] font-bold hover:underline"
                    >
                      {courses.length} courses →
                    </button>
                  )}
                </h4>
                <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {courses.slice(0, 5).map(c => (
                    <div key={c.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-bold text-neutral-900 dark:text-white">{c.title}</p>
                        <p className="text-neutral-500 dark:text-neutral-400 text-[11px]">{c.duration} · {c.syllabus?.length || 0} chapters</p>
                      </div>
                      <span className={`text-[10px] font-bold uppercase ${c.published ? 'text-emerald-600' : 'text-amber-600'}`}>
                        {c.published ? 'Published' : 'Draft'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 shadow-xs space-y-3">
              <h4 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center justify-between">
                <span>{t('ওয়েবসাইট থেকে আসা ভর্তি জিজ্ঞাসা', 'Recent Admission Leads')}</span>
                {tabsConfig.some(tb => tb.id === 'enquiries') && (
                  <button
                    onClick={() => setActiveTab('enquiries')}
                    className="text-xs text-neutral-500 dark:text-neutral-400 font-bold hover:underline"
                  >
                    {enquiries.length} leads →
                  </button>
                )}
              </h4>
              <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                {enquiries.slice(0, 5).map(enq => (
                  <div key={enq.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-neutral-900 dark:text-white">{enq.name}</p>
                      <p className="text-neutral-500 dark:text-neutral-400 text-[11px]">{enq.subject} • {enq.phone}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${enq.status === 'resolved' ? 'bg-emerald-100 text-emerald-700' : enq.status === 'contacted' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'}`}>
                      {enq.status}
                    </span>
                  </div>
                ))}
                {enquiries.length === 0 && (
                  <p className="py-6 text-center text-xs text-neutral-400">{t('কোনো নতুন জিজ্ঞাসা নেই।', 'No admission enquiries yet.')}</p>
                )}
              </div>
            </div>
          </div>

          {overview?.recentAssessmentActivity && overview.recentAssessmentActivity.length > 0 && (
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-neutral-900 dark:text-white">
                  {t('সাম্প্রতিক অ্যাসেসমেন্ট ও প্রশ্ন ব্যাংক কার্যক্রম', 'Recent Assessment & Question Bank Activity')}
                </h4>
                {tabsConfig.some(tb => tb.id === 'exams') && (
                  <button
                    onClick={() => setActiveTab('exams')}
                    className="text-xs text-[#FF9933] font-bold hover:underline"
                  >
                    {t('কন্ট্রোল সেন্টারে যান →', 'Open Assessment Center →')}
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                {overview.recentAssessmentActivity.slice(0, 6).map(item => (
                  <div key={item.id} className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-neutral-900 dark:text-white truncate">{item.title}</p>
                      <p className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase font-semibold">{item.type}</p>
                    </div>
                    <span className="text-[10px] text-neutral-400 font-mono shrink-0">
                      {new Date(item.timestamp).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Quick Launch Shortcuts */}
          <div className="bg-neutral-50 dark:bg-neutral-900/50 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-neutral-500 mr-2 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-[#FF9933]" />
              {t('দ্রুত শর্টকাট:', 'Quick Jump:')}
            </span>
            {tabsConfig.filter(tb => tb.id !== 'overview').slice(0, 8).map(tb => (
              <button
                key={tb.id}
                onClick={() => setActiveTab(tb.id)}
                className="px-3 py-1.5 rounded-xl bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-[11px] font-bold text-neutral-700 dark:text-neutral-200 hover:border-[#FF9933] hover:text-[#FF9933] transition-colors"
              >
                {t(tb.labelBn, tb.labelEn)}
              </button>
            ))}
          </div>
        </div>
      )}

      {resolvedTab !== 'overview' && !authReady ? (
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-8 text-center text-xs text-neutral-500">
          {t('অ্যাডমিন সেশন যাচাই করা হচ্ছে...', 'Verifying administrator session...')}
        </div>
      ) : (
        <>
      {resolvedTab === 'brand_identity' && <BrandIdentityTab />}
      {resolvedTab === 'programs' && <ProgramsTab programs={programs} onRefreshData={onRefreshData} />}
      {resolvedTab === 'academic_structure' && <AcademicStructureTab />}
      {resolvedTab === 'courses' && <CoursesTab courses={courses} programs={programs} onRefreshData={onRefreshData} />}
      {resolvedTab === 'batches' && <BatchesTab batches={batches} courses={courses} programs={programs} onRefreshData={onRefreshData} />}
      {resolvedTab === 'live_classes' && (
        <LiveClassesTab
          liveClasses={liveClasses}
          recordedClasses={recordedClasses}
          batches={batches}
          courses={courses}
          programs={programs}
          boards={boards}
          classes={classes}
          onRefreshData={onRefreshData}
        />
      )}
      {resolvedTab === 'study_materials' && (
        <StudyMaterialsTab
          studyMaterials={studyMaterials}
          programs={programs}
          courses={courses}
          onRefreshData={onRefreshData}
        />
      )}
      {resolvedTab === 'exams' && <ExamsTab exams={exams} programs={programs} courses={courses} batches={batches} onRefreshData={onRefreshData} />}
      {resolvedTab === 'students' && <StudentsTab courses={courses} programs={programs} batches={batches} onRefreshData={onRefreshData} />}
      {resolvedTab === 'teachers' && <TeachersTab courses={courses} batches={batches} programs={programs} onRefreshData={onRefreshData} />}
      {resolvedTab === 'website_cms' && (
        <WebsiteCmsTab
          programs={programs}
          courses={courses}
          settings={settings}
          onRefreshData={onRefreshData}
          onPreviewPage={onPreviewPage}
        />
      )}
      {resolvedTab === 'mobile_cms' && <MobileCmsTab courses={courses} programs={programs} />}
      {resolvedTab === 'social_settings' && <SocialSettingsTab />}
      {resolvedTab === 'payments_coupons' && (
        <AdminCommerceTab
          courses={courses}
          batches={batches}
          programs={programs}
          classes={classes}
          orders={orders}
          onRefreshData={onRefreshData}
        />
      )}
      {resolvedTab === 'admins_rbac' && <AdminsTab />}
      {resolvedTab === 'audit_logs' && <AuditLogsTab />}
      {resolvedTab === 'analytics' && (
        <AdminAnalyticsTab
          programs={programs}
          courses={courses}
          batches={batches}
          exams={exams}
          boards={boards}
          classes={classes}
        />
      )}

      {resolvedTab === 'localization' && <AdminLocalizationTab onRefreshParent={onRefreshData} />}

      {resolvedTab === 'announcements' && (
        <AdminNotificationsTab
          programs={programs}
          courses={courses}
          batches={batches}
          boards={boards}
          classes={classes}
          announcements={announcements}
          onRefreshData={onRefreshData}
        />
      )}

      {resolvedTab === 'physics_toolkit' && (
        <AdminToolkitTab
          programs={programs}
          courses={courses}
          onRefreshData={onRefreshData}
        />
      )}

      {resolvedTab === 'enquiries' && (
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden shadow-xs space-y-2">
          <div className="p-4 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between">
            <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
              {t('ভর্তি সংক্রান্ত অনুসন্ধানসমূহ (Student Admission Leads)', 'Admission Leads CRM')}
            </h3>
            <span className="text-xs text-neutral-400">{enquiries.length} total entries</span>
          </div>

          <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {enquiries.map(enq => {
              const isResolved = enq.status === 'resolved';
              const isContacted = contactedIds[enq.id] || enq.status === 'contacted' || isResolved;
              return (
                <div key={enq.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-neutral-900 dark:text-white">{enq.name}</span>
                      <span className="text-neutral-500 font-mono">({enq.phone})</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                          isResolved
                            ? 'bg-emerald-100 text-emerald-800'
                            : isContacted
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {isResolved ? 'resolved' : isContacted ? 'contacted' : enq.status}
                      </span>
                    </div>
                    <p className="text-neutral-700 dark:text-neutral-300 font-semibold">{enq.subject}</p>
                    <p className="text-neutral-500 dark:text-neutral-400">{enq.message}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={`tel:${enq.phone}`}
                      className="px-3 py-1.5 rounded-xl bg-[#FF9933] text-black font-bold hover:bg-[#ffaa55]"
                    >
                      Call Now
                    </a>
                    <button
                      onClick={async () => {
                        const nextStatus = isResolved ? 'contacted' : 'resolved';
                        setContactedIds(prev => ({ ...prev, [enq.id]: true }));
                        try {
                          await api.updateEnquiryStatus(enq.id, nextStatus);
                          showToast(`Marked ${enq.name} as ${nextStatus}.`);
                          onRefreshData?.();
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : 'Failed to update enquiry status');
                        }
                      }}
                      className="px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-semibold"
                    >
                      {isResolved ? 'Resolved ✓' : 'Mark Resolved'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
        </>
      )}

      {adminToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-neutral-900 text-white px-5 py-3 rounded-2xl shadow-2xl border border-neutral-700 flex items-center gap-2.5 text-xs font-bold animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-[#FF9933]" />
          <span>{adminToast}</span>
        </div>
      )}
    </div>
  );
};

