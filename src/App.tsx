import React, { useState, useEffect, useRef } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { Header } from './components/common/Header';
import { Footer } from './components/common/Footer';
import { SeoManager } from './components/common/SeoManager';
import { SiteSearchModal } from './components/common/SiteSearchModal';
import { FirstLaunchLanguageModal } from './components/common/FirstLaunchLanguageModal';
import { AuthModal } from './components/auth/AuthModal';
import { WebsiteHome } from './components/website/WebsiteHome';
import { ProgramDetailView } from './components/website/ProgramDetailView';
import { PublicCmsPageView } from './components/website/PublicCmsPageView';
import { NotFoundView } from './components/website/NotFoundView';
import { StudentDashboard } from './components/student/StudentDashboard';
import { AdminPanel } from './components/admin/AdminPanel';
import { TeacherPanel } from './components/teacher/TeacherPanel';
import { PhysicsTools } from './components/student/PhysicsTools';
import { ExamPortal } from './components/student/ExamPortal';
import { VideoPlayerModal } from './components/student/VideoPlayerModal';
import { CourseExperienceView } from './components/student/CourseExperienceView';
import { EnrollmentModal } from './components/checkout/EnrollmentModal';
import { MobileAppView } from './components/mobile/MobileAppView';
import { api, getAuthToken } from './services/api';
import {
  Program,
  PublicFacultyCard,
  Course,
  Batch,
  LiveClass,
  RecordedClass,
  StudyMaterial,
  Exam,
  Assignment,
  PaymentOrder,
  Announcement,
  ContactEnquiry,
  Coupon,
  Board,
  ClassLevel,
  Medium,
  AppSettings,
  ToolkitItemType,
  CmsPage,
  CmsPublicBundle
} from './types';
import {
  INITIAL_PROGRAMS,
  INITIAL_COURSES,
  INITIAL_BATCHES,
  INITIAL_LIVE_CLASSES,
  INITIAL_RECORDED_CLASSES,
  INITIAL_STUDY_MATERIALS,
  INITIAL_EXAMS,
  INITIAL_ASSIGNMENTS,
  INITIAL_ORDERS,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_ENQUIRIES,
  INITIAL_COUPONS,
  INITIAL_BOARDS,
  INITIAL_CLASSES,
  INITIAL_MEDIUMS,
  INITIAL_SETTINGS
} from './data/mockData';
import {
  Bell,
  ArrowRight,
  ShieldCheck,
  Zap,
  Globe,
  Smartphone,
  Radio,
  RefreshCw,
  Sparkles,
  Database,
  CheckCircle2
} from 'lucide-react';

const MainAppContent: React.FC = () => {
  const { user, isAuthenticated, authReady, isAdminRole, hasPermission, switchRole, refreshUser } = useAuth();
  const userIsAdmin = isAdminRole();
  const { t } = useLanguage();
  const { syncFromSettings } = useTheme();

  // Primary Interconnected Views
  const [activeView, setActiveView] = useState<
    'website' | 'student_dashboard' | 'mobile_app' | 'teacher_panel' | 'admin_panel' | 'physics_tools'
  >('website');

  // Modals & Active Overlays
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [selectedCourseForEnroll, setSelectedCourseForEnroll] = useState<Course | null>(null);
  const [selectedBatchIdForEnroll, setSelectedBatchIdForEnroll] = useState<string | undefined>(undefined);
  const [activeCourseExperience, setActiveCourseExperience] = useState<{ courseId: string; lessonId?: string } | null>(null);
  const [activeProgramPage, setActiveProgramPage] = useState<Program | null>(null);
  const [activeCmsPage, setActiveCmsPage] = useState<(CmsPage & { isPreview?: boolean }) | null>(null);
  const [isNotFound, setIsNotFound] = useState(false);
  const [currentPath, setCurrentPath] = useState<string>(() => window.location.pathname || '/');
  const [cmsPublic, setCmsPublic] = useState<CmsPublicBundle | null>(null);
  const [dashboardSection, setDashboardSection] = useState<string>('overview');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [activeExam, setActiveExam] = useState<Exam | null>(null);
  const [activeVideo, setActiveVideo] = useState<RecordedClass | null>(null);
  const [activePlaylist, setActivePlaylist] = useState<RecordedClass[] | undefined>(undefined);
  const [videoPlatform, setVideoPlatform] = useState<'web' | 'mobile'>('web');
  const [lastSyncTime, setLastSyncTime] = useState<string>(new Date().toLocaleTimeString());
  const [focusedToolkitItem, setFocusedToolkitItem] = useState<{
    itemType: ToolkitItemType | 'calculator';
    itemId: string;
  } | null>(null);
  const [activeToolkitSeo, setActiveToolkitSeo] = useState<{
    title: string;
    description: string;
    itemType: string;
    itemId: string;
  } | null>(null);
  const urlDeepLinkApplied = useRef(false);
  const initialDataLoadedRef = useRef(false);

  // Platform Central Database State
  const [settings, setSettings] = useState<AppSettings>(INITIAL_SETTINGS);
  const [boards, setBoards] = useState<Board[]>(INITIAL_BOARDS);
  const [classes, setClasses] = useState<ClassLevel[]>(INITIAL_CLASSES);
  const [mediums, setMediums] = useState<Medium[]>(INITIAL_MEDIUMS);
  const [programs, setPrograms] = useState<Program[]>(INITIAL_PROGRAMS);
  const [courses, setCourses] = useState<Course[]>(INITIAL_COURSES);
  const [batches, setBatches] = useState<Batch[]>(INITIAL_BATCHES);
  const [liveClasses, setLiveClasses] = useState<LiveClass[]>(INITIAL_LIVE_CLASSES);
  const [recordedClasses, setRecordedClasses] = useState<RecordedClass[]>(INITIAL_RECORDED_CLASSES);
  const [studyMaterials, setStudyMaterials] = useState<StudyMaterial[]>(INITIAL_STUDY_MATERIALS);
  const [exams, setExams] = useState<Exam[]>(INITIAL_EXAMS);
  const [assignments, setAssignments] = useState<Assignment[]>(INITIAL_ASSIGNMENTS);
  const [orders, setOrders] = useState<PaymentOrder[]>(INITIAL_ORDERS);
  const [announcements, setAnnouncements] = useState<Announcement[]>(INITIAL_ANNOUNCEMENTS);
  const [enquiries, setEnquiries] = useState<ContactEnquiry[]>(INITIAL_ENQUIRIES);
  const [coupons, setCoupons] = useState<Coupon[]>(INITIAL_COUPONS);
  const [faculty, setFaculty] = useState<PublicFacultyCard[]>([]);

  // Fetch from Central API on mount, on poll, and on SSE push
  const loadData = async () => {
    try {
      const includeDrafts = Boolean(userIsAdmin || user?.role === 'teacher');
      const hasAuthToken = Boolean(authReady && isAuthenticated && getAuthToken());
      const [
        settingsData,
        boardsData,
        classesData,
        mediumsData,
        programsData,
        coursesData,
        batchesData,
        liveData,
        recordedData,
        materialsData,
        examsData,
        assignmentsData,
        ordersData,
        announcementsData,
        enquiriesData,
        couponsData,
        facultyData,
        cmsPublicData
      ] = await Promise.all([
        api.getSettings().catch(() => INITIAL_SETTINGS),
        api.getBoards().catch(() => INITIAL_BOARDS),
        api.getClasses().catch(() => INITIAL_CLASSES),
        api.getMediums().catch(() => INITIAL_MEDIUMS),
        api.getPrograms(includeDrafts).catch(() => INITIAL_PROGRAMS),
        api.getCourses(includeDrafts).catch(() => INITIAL_COURSES),
        api.getBatches().catch(() => INITIAL_BATCHES),
        api.getLiveClasses().catch(() => INITIAL_LIVE_CLASSES),
        api.getRecordedClasses().catch(() => INITIAL_RECORDED_CLASSES),
        api.getStudyMaterials().catch(() => INITIAL_STUDY_MATERIALS),
        api.getExams().catch(() => INITIAL_EXAMS),
        api.getAssignments().catch(() => INITIAL_ASSIGNMENTS),
        hasAuthToken ? api.getOrders().catch(() => []) : Promise.resolve([]),
        api.getNotifications().catch(() => INITIAL_ANNOUNCEMENTS),
        hasAuthToken && (hasPermission('support_enquiries') || hasPermission('student_database'))
          ? api.getEnquiries().catch(() => INITIAL_ENQUIRIES)
          : Promise.resolve([]),
        hasAuthToken && hasPermission('financial_reports')
          ? api.getCoupons().catch(() => INITIAL_COUPONS)
          : Promise.resolve([]),
        api.getFaculty().catch(() => []),
        api.getCmsPublicBundle().catch(() => null)
      ]);

      if (settingsData && typeof settingsData === 'object') {
        setSettings(settingsData);
        syncFromSettings(settingsData.themeMode);
      }
      if (cmsPublicData && typeof cmsPublicData === 'object') {
        setCmsPublic(cmsPublicData);
        if (cmsPublicData.websiteCms) {
          setSettings(prev => ({
            ...prev,
            websiteCms: { ...(prev.websiteCms || {}), ...cmsPublicData.websiteCms }
          }));
        }
      }
      if (Array.isArray(boardsData)) setBoards(boardsData);
      if (Array.isArray(classesData)) setClasses(classesData);
      if (Array.isArray(mediumsData)) setMediums(mediumsData);
      if (Array.isArray(programsData)) setPrograms(programsData);
      if (Array.isArray(coursesData)) setCourses(coursesData);
      if (Array.isArray(batchesData)) setBatches(batchesData);
      if (Array.isArray(liveData)) setLiveClasses(liveData);
      if (Array.isArray(recordedData)) setRecordedClasses(recordedData);
      if (Array.isArray(materialsData)) setStudyMaterials(materialsData);
      if (Array.isArray(examsData)) setExams(examsData);
      if (Array.isArray(assignmentsData)) setAssignments(assignmentsData);
      if (Array.isArray(ordersData)) setOrders(ordersData);
      if (Array.isArray(announcementsData)) setAnnouncements(announcementsData);
      if (Array.isArray(enquiriesData)) setEnquiries(enquiriesData);
      if (Array.isArray(couponsData)) setCoupons(couponsData);
      if (Array.isArray(facultyData)) setFaculty(facultyData);
      initialDataLoadedRef.current = true;
      setLastSyncTime(new Date().toLocaleTimeString());
    } catch (e) {
      console.warn('Fallback to initial mock data', e);
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 15000);
    let eventSource: EventSource | null = null;
    try {
      eventSource = new EventSource('/api/events');
      eventSource.onmessage = evt => {
        try {
          const parsed = JSON.parse(evt.data);
          if (parsed?.event && parsed.event !== 'connected') {
            loadData();
          }
        } catch {
          // ignore ping/parse errors
        }
      };
    } catch {
      // SSE fallback to polling
    }
    return () => {
      clearInterval(interval);
      eventSource?.close();
    };
  }, [authReady, userIsAdmin, isAuthenticated, user?.id, (user?.permissions || []).join(',')]);

  const resolveRoute = async (
    rawPathname: string,
    rawSearch: string,
    loadedPrograms: Program[],
    loadedCourses: Course[],
    bundle: CmsPublicBundle | null
  ) => {
    const cleanPath = rawPathname.length > 1 && rawPathname.endsWith('/') ? rawPathname.slice(0, -1) : rawPathname || '/';
    const params = new URLSearchParams(rawSearch || '');
    const previewToken = params.get('previewToken') || undefined;

    // Client-side redirect enforcement if matching bundle rule or server redirect API
    const bundleRedir = (bundle?.redirects || []).find(r => r.fromPath === cleanPath);
    if (bundleRedir && !previewToken) {
      if (/^https?:\/\//i.test(bundleRedir.toPath)) {
        window.location.assign(bundleRedir.toPath);
        return;
      }
      window.history.replaceState({}, '', bundleRedir.toPath);
      await resolveRoute(bundleRedir.toPath, '', loadedPrograms, loadedCourses, bundle);
      return;
    }

    setCurrentPath(cleanPath);

    // Portal routes
    if (cleanPath === '/admin') {
      if (!userIsAdmin) await switchRole('super_admin');
      setActiveProgramPage(null);
      setActiveCourseExperience(null);
      setActiveCmsPage(null);
      setIsNotFound(false);
      setActiveView('admin_panel');
      return;
    }
    if (cleanPath === '/teacher') {
      if (user?.role === 'student') await switchRole('teacher');
      setActiveProgramPage(null);
      setActiveCourseExperience(null);
      setActiveCmsPage(null);
      setIsNotFound(false);
      setActiveView('teacher_panel');
      return;
    }
    if (cleanPath === '/dashboard') {
      setActiveProgramPage(null);
      setActiveCourseExperience(null);
      setActiveCmsPage(null);
      setIsNotFound(false);
      setActiveView('student_dashboard');
      return;
    }
    if (cleanPath === '/student-app') {
      setActiveProgramPage(null);
      setActiveCourseExperience(null);
      setActiveCmsPage(null);
      setIsNotFound(false);
      setActiveView('mobile_app');
      return;
    }

    const viewParam = params.get('view');
    const toolkitType = params.get('toolkitType');
    const toolkitId = params.get('toolkitId');
    if (cleanPath === '/physics-tools' || viewParam === 'physics-tools' || (toolkitType && toolkitId)) {
      if (toolkitType && toolkitId) {
        setFocusedToolkitItem({
          itemType: toolkitType as ToolkitItemType | 'calculator',
          itemId: toolkitId
        });
      }
      setActiveProgramPage(null);
      setActiveCourseExperience(null);
      setActiveCmsPage(null);
      setIsNotFound(false);
      setActiveView('physics_tools');
      return;
    }

    // Legacy query params (?program=..., ?course=...)
    const legacyProg = params.get('program');
    if (legacyProg && loadedPrograms.length > 0) {
      const matched = loadedPrograms.find(p => p.id === legacyProg || p.code === legacyProg || p.slug === legacyProg);
      if (matched) {
        setActiveView('website');
        setActiveCourseExperience(null);
        setActiveCmsPage(null);
        setIsNotFound(false);
        setActiveProgramPage(matched);
        return;
      }
    }
    const legacyCourse = params.get('course');
    if (legacyCourse && loadedCourses.length > 0) {
      const matched = loadedCourses.find(c => c.id === legacyCourse || c.slug === legacyCourse);
      if (matched) {
        setActiveView('website');
        setActiveProgramPage(null);
        setActiveCmsPage(null);
        setIsNotFound(false);
        setActiveCourseExperience({ courseId: matched.id });
        return;
      }
    }

    if (cleanPath === '/404') {
      setActiveView('website');
      setActiveProgramPage(null);
      setActiveCourseExperience(null);
      setActiveCmsPage(null);
      setIsNotFound(true);
      return;
    }

    if (cleanPath === '/') {
      setActiveView('website');
      setActiveProgramPage(null);
      setActiveCourseExperience(null);
      setActiveCmsPage(null);
      setIsNotFound(false);
      return;
    }

    // /programs/:slug
    if (cleanPath.startsWith('/programs/')) {
      const slug = decodeURIComponent(cleanPath.slice('/programs/'.length));
      const matched = loadedPrograms.find(
        p => (p.slug && p.slug.toLowerCase() === slug.toLowerCase()) || p.code.toLowerCase() === slug.toLowerCase() || p.id === slug
      );
      if (matched) {
        setActiveView('website');
        setActiveCourseExperience(null);
        setActiveCmsPage(null);
        setIsNotFound(false);
        setActiveProgramPage(matched);
      } else if (initialDataLoadedRef.current) {
        try {
          const redir = await api.resolveCmsRedirect(cleanPath);
          if (redir.matched && redir.toPath) {
            window.history.replaceState({}, '', redir.toPath);
            await resolveRoute(redir.toPath, '', loadedPrograms, loadedCourses, bundle);
            return;
          }
        } catch {
          // ignore
        }
        setActiveView('website');
        setActiveProgramPage(null);
        setActiveCourseExperience(null);
        setActiveCmsPage(null);
        setIsNotFound(true);
      }
      return;
    }

    // /courses/:slug
    if (cleanPath.startsWith('/courses/')) {
      const slug = decodeURIComponent(cleanPath.slice('/courses/'.length));
      const matched = loadedCourses.find(
        c => (c.slug && c.slug.toLowerCase() === slug.toLowerCase()) || c.id === slug
      );
      if (matched) {
        setActiveView('website');
        setActiveProgramPage(null);
        setActiveCmsPage(null);
        setIsNotFound(false);
        setActiveCourseExperience({ courseId: matched.id });
      } else if (initialDataLoadedRef.current) {
        try {
          const redir = await api.resolveCmsRedirect(cleanPath);
          if (redir.matched && redir.toPath) {
            window.history.replaceState({}, '', redir.toPath);
            await resolveRoute(redir.toPath, '', loadedPrograms, loadedCourses, bundle);
            return;
          }
        } catch {
          // ignore
        }
        setActiveView('website');
        setActiveProgramPage(null);
        setActiveCourseExperience(null);
        setActiveCmsPage(null);
        setIsNotFound(true);
      }
      return;
    }

    // CMS pages: /p/:slug or top-level CMS page slug (/about, /programs, /courses, /faculty, /batches, /faq, /contact)
    const cmsSlug = cleanPath.startsWith('/p/')
      ? decodeURIComponent(cleanPath.slice(3))
      : cleanPath.slice(1);

    const localMatch = !previewToken
      ? (bundle?.pages || []).find(p => p.slug === cmsSlug || p.routePath === cleanPath)
      : undefined;

    if (localMatch) {
      setActiveView('website');
      setActiveProgramPage(null);
      setActiveCourseExperience(null);
      setIsNotFound(false);
      setActiveCmsPage(localMatch);
      return;
    }

    try {
      const fetchedPage = await api.getCmsPageBySlug(cmsSlug, previewToken);
      setActiveView('website');
      setActiveProgramPage(null);
      setActiveCourseExperience(null);
      setIsNotFound(false);
      setActiveCmsPage(fetchedPage);
    } catch {
      try {
        const redir = await api.resolveCmsRedirect(cleanPath);
        if (redir.matched && redir.toPath) {
          window.history.replaceState({}, '', redir.toPath);
          await resolveRoute(redir.toPath, '', loadedPrograms, loadedCourses, bundle);
          return;
        }
      } catch {
        // ignore
      }
      setActiveView('website');
      setActiveProgramPage(null);
      setActiveCourseExperience(null);
      setActiveCmsPage(null);
      setIsNotFound(true);
    }
  };

  const navigateTo = (target: string) => {
    const trimmed = (target || '/').trim();
    if (/^https?:\/\//i.test(trimmed)) {
      window.location.assign(trimmed);
      return;
    }
    if (trimmed.startsWith('#')) {
      const hashId = trimmed.slice(1);
      if (activeView !== 'website' || activeProgramPage || activeCourseExperience || activeCmsPage || isNotFound) {
        window.history.pushState({}, '', '/');
        setCurrentPath('/');
        setActiveView('website');
        setActiveProgramPage(null);
        setActiveCourseExperience(null);
        setActiveCmsPage(null);
        setIsNotFound(false);
        setTimeout(() => document.getElementById(hashId)?.scrollIntoView({ behavior: 'smooth' }), 80);
      } else {
        document.getElementById(hashId)?.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }
    const [pathPart, hashPart] = trimmed.split('#');
    const [pathnameOnly, searchOnly] = (pathPart || '/').split('?');
    const fullUrl = searchOnly ? `${pathnameOnly}?${searchOnly}` : pathnameOnly;
    if (window.location.pathname + window.location.search !== fullUrl) {
      window.history.pushState({}, '', fullUrl);
    }
    resolveRoute(pathnameOnly || '/', searchOnly ? `?${searchOnly}` : '', programs, courses, cmsPublic).then(() => {
      if (hashPart) {
        setTimeout(() => document.getElementById(hashPart)?.scrollIntoView({ behavior: 'smooth' }), 80);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  };

  // Initial route sync once programs/courses/cmsPublic arrive + popstate listener
  useEffect(() => {
    if (urlDeepLinkApplied.current) return;
    if (!initialDataLoadedRef.current && window.location.pathname !== '/') return;
    urlDeepLinkApplied.current = true;
    resolveRoute(window.location.pathname, window.location.search, programs, courses, cmsPublic);
  }, [programs, courses, cmsPublic]);

  useEffect(() => {
    const onPopState = () => {
      resolveRoute(window.location.pathname, window.location.search, programs, courses, cmsPublic);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [programs, courses, cmsPublic]);

  const handleOpenAuth = (mode: 'login' | 'register' = 'login') => {
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  };

  const handleEnrollSuccess = (order: PaymentOrder) => {
    setOrders(prev => [order, ...prev.filter(o => o.id !== order.id)]);
    refreshUser().catch(() => {});
    loadData();
    if (activeView !== 'mobile_app' && order.status === 'completed') {
      setDashboardSection('learning');
    }
  };

  // Active full screen exam mode (works for both web & mobile)
  if (activeExam) {
    return (
      <div className="min-h-screen bg-neutral-100 dark:bg-neutral-950 p-3 sm:p-8 flex flex-col justify-center">
        <div className="max-w-5xl mx-auto w-full">
          <ExamPortal
            exam={activeExam}
            compactMobile={activeView === 'mobile_app'}
            onExit={() => {
              setActiveExam(null);
              loadData();
            }}
          />
        </div>
      </div>
    );
  }

  // If Mobile App view is active, render mobile shell + shared modals
  if (activeView === 'mobile_app') {
    return (
      <>
        <MobileAppView
          programs={programs}
          courses={courses}
          batches={batches}
          liveClasses={liveClasses}
          recordedClasses={recordedClasses}
          studyMaterials={studyMaterials}
          exams={exams}
          assignments={assignments}
          boards={boards}
          classes={classes}
          mediums={mediums}
          settings={settings}
          notifications={announcements}
          onRefreshData={loadData}
          onSelectCourse={c => {
            if (!isAuthenticated) {
              handleOpenAuth('register');
            } else {
              setSelectedCourseForEnroll(c);
            }
          }}
          onOpenExam={e => setActiveExam(e)}
          onOpenVideo={(v, playlist) => {
            setVideoPlatform('mobile');
            setActivePlaylist(playlist || recordedClasses);
            setActiveVideo(v);
          }}
          onExitMobile={() => navigateTo('/')}
        />
        <AuthModal
          isOpen={isAuthModalOpen}
          onClose={() => setIsAuthModalOpen(false)}
          initialMode={authModalMode}
          boards={boards}
          classes={classes}
          mediums={mediums}
        />
        {selectedCourseForEnroll && (
          <EnrollmentModal
            course={selectedCourseForEnroll}
            batches={batches}
            initialBatchId={selectedBatchIdForEnroll}
            platform="mobile"
            onClose={() => {
              setSelectedCourseForEnroll(null);
              setSelectedBatchIdForEnroll(undefined);
            }}
            onSuccess={handleEnrollSuccess}
          />
        )}
        {activeVideo && (
          <VideoPlayerModal
            recordedClass={activeVideo}
            platform={videoPlatform}
            playlist={activePlaylist}
            onSelectRecording={rec => setActiveVideo(rec)}
            onClose={() => {
              setActiveVideo(null);
              loadData();
            }}
          />
        )}
        <FirstLaunchLanguageModal />
      </>
    );
  }

  const activeSeoCourse = activeCourseExperience
    ? courses.find(c => c.id === activeCourseExperience.courseId) || null
    : null;

  const switchPortalView = async (v: typeof activeView) => {
    if (v === 'admin_panel' && !userIsAdmin) {
      await switchRole('super_admin');
    } else if (v === 'teacher_panel' && user?.role === 'student') {
      await switchRole('teacher');
    }
    const routeMap: Record<typeof activeView, string> = {
      website: '/',
      student_dashboard: '/dashboard',
      mobile_app: '/student-app',
      teacher_panel: '/teacher',
      admin_panel: '/admin',
      physics_tools: '/physics-tools'
    };
    const nextPath = routeMap[v] || '/';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setCurrentPath(nextPath);
    setActiveProgramPage(null);
    setActiveCourseExperience(null);
    setActiveCmsPage(null);
    setIsNotFound(false);
    setActiveView(v);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FBFBFB] dark:bg-[#0b0b0c] text-[#111111] dark:text-zinc-100 font-sans selection:bg-[#FF9933]/30 overflow-x-hidden transition-colors">
      <SeoManager
        activeView={activeView}
        settings={settings}
        activeProgram={activeProgramPage}
        activeCourse={activeSeoCourse}
        activeCmsPage={activeCmsPage}
        activeToolkitSeo={activeView === 'physics_tools' ? activeToolkitSeo : null}
        isNotFound={isNotFound}
        currentPath={currentPath}
      />

      {/* Main Navigation Header */}
      <Header
        activeView={activeView}
        onViewChange={switchPortalView}
        onNavigatePath={navigateTo}
        currentPath={currentPath}
        onOpenAuthModal={() => handleOpenAuth('login')}
        onOpenSearch={() => setIsSearchOpen(true)}
        onMarkNotificationRead={async id => {
          await api.markNotificationsRead({ notificationId: id, portal: 'web' }).catch(() => {});
          loadData();
        }}
        onOpenDashboardSection={sec => {
          setDashboardSection(sec);
          switchPortalView('student_dashboard');
        }}
        settings={settings}
        notifications={announcements}
      />

      {/* Real-time Central Ecosystem Interconnection Ribbon */}
      <div className="bg-neutral-900 border-b border-neutral-800 text-white text-xs px-3 sm:px-6 py-2.5">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 font-extrabold text-[10px] uppercase px-2.5 py-0.5 rounded-full shrink-0">
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              Central Database Connected
            </span>
            <span className="text-[11px] text-neutral-300">
              1 Central Backend (REST API /api/*) Mutual Sync Across All 4 Portals:
            </span>
          </div>

          {/* Quick 4-Portal Interactive Switcher Nodes */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
            <button
              onClick={() => switchPortalView('website')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition-all ${
                activeView === 'website'
                  ? 'bg-[#FF9933] text-black shadow-xs font-black'
                  : 'bg-neutral-800 text-neutral-300 hover:text-white'
              }`}
            >
              <Globe className="w-3 h-3" />
              <span>Student Website</span>
            </button>

            <span className="text-neutral-600">↕</span>

            <button
              onClick={() => switchPortalView('mobile_app')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition-all ${
                activeView === 'mobile_app'
                  ? 'bg-[#FF9933] text-black shadow-xs font-black'
                  : 'bg-neutral-800 text-neutral-300 hover:text-white'
              }`}
            >
              <Smartphone className="w-3 h-3" />
              <span>Student Mobile App</span>
            </button>

            <span className="text-neutral-600">↕</span>

            <button
              onClick={() => switchPortalView('teacher_panel')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition-all ${
                activeView === 'teacher_panel'
                  ? 'bg-blue-500 text-white shadow-xs font-black'
                  : 'bg-neutral-800 text-neutral-300 hover:text-white'
              }`}
            >
              <Radio className="w-3 h-3 text-blue-300" />
              <span>Teacher Panel</span>
            </button>

            <span className="text-neutral-600">↕</span>

            <button
              onClick={() => switchPortalView('admin_panel')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition-all ${
                activeView === 'admin_panel'
                  ? 'bg-amber-500 text-black shadow-xs font-black'
                  : 'bg-neutral-800 text-neutral-300 hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3 h-3" />
              <span>Admin App</span>
            </button>

            <button
              onClick={() => {
                loadData();
              }}
              title="Poll latest from /api"
              className="p-1 rounded-md bg-neutral-800 text-neutral-400 hover:text-emerald-400 ml-1"
            >
              <RefreshCw className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Page Body with Mobile Bottom Bar Clearance */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-3 sm:px-6 lg:px-8 py-4 sm:py-6 pb-20 md:pb-8 overflow-x-hidden">
        {activeView === 'website' && (
          isNotFound ? (
            <NotFoundView
              requestedPath={currentPath}
              onNavigatePath={navigateTo}
              onOpenSearch={() => setIsSearchOpen(true)}
            />
          ) : activeCourseExperience ? (
            <CourseExperienceView
              courseId={activeCourseExperience.courseId}
              initialLessonId={activeCourseExperience.lessonId}
              platform="web"
              onBack={() => navigateTo('/')}
              onStartExam={ex => setActiveExam(ex)}
              onEnrollCourse={c => {
                if (!isAuthenticated) {
                  handleOpenAuth('register');
                } else {
                  setSelectedCourseForEnroll(c);
                }
              }}
            />
          ) : activeProgramPage ? (
            <ProgramDetailView
              program={activeProgramPage}
              allPrograms={programs}
              courses={courses}
              batches={batches}
              liveClasses={liveClasses}
              faculty={faculty}
              publicMaterials={studyMaterials}
              faqs={(settings.websiteCms?.faqs || []).map(f => ({
                qBn: f.questionBn || f.question,
                qEn: f.question,
                aBn: f.answerBn || f.answer,
                aEn: f.answer
              }))}
              onBack={() => navigateTo('/')}
              onNavigatePrograms={() => navigateTo('/programs')}
              onSelectProgram={p => navigateTo(`/programs/${p.slug || p.code.toLowerCase()}`)}
              onSelectCourse={c => {
                if (!isAuthenticated) {
                  handleOpenAuth('register');
                } else {
                  setSelectedCourseForEnroll(c);
                }
              }}
              onExploreCourse={c => navigateTo(`/courses/${c.slug || c.id}`)}
            />
          ) : activeCmsPage ? (
            <PublicCmsPageView
              page={activeCmsPage}
              programs={programs}
              courses={courses}
              faculty={faculty}
              announcements={announcements}
              settings={settings}
              onBackHome={() => navigateTo('/')}
              onExitPreview={() => navigateTo('/admin')}
              onNavigatePath={navigateTo}
              onExploreProgram={p => navigateTo(`/programs/${p.slug || p.code.toLowerCase()}`)}
              onExploreCourse={c => navigateTo(`/courses/${c.slug || c.id}`)}
              onSelectCourse={c => {
                if (!isAuthenticated) {
                  handleOpenAuth('register');
                } else {
                  setSelectedBatchIdForEnroll(undefined);
                  setSelectedCourseForEnroll(c);
                }
              }}
            />
          ) : (
            <WebsiteHome
              programs={programs}
              courses={courses}
              batches={batches}
              liveClasses={liveClasses}
              recordedClasses={recordedClasses}
              studyMaterials={studyMaterials}
              announcements={announcements}
              faculty={faculty}
              settings={settings}
              onSelectCourse={c => {
                if (!isAuthenticated) {
                  handleOpenAuth('register');
                } else {
                  setSelectedBatchIdForEnroll(undefined);
                  setSelectedCourseForEnroll(c);
                }
              }}
              onSelectBatch={(c, batchId) => {
                if (!isAuthenticated) {
                  handleOpenAuth('register');
                } else {
                  setSelectedBatchIdForEnroll(batchId);
                  setSelectedCourseForEnroll(c);
                }
              }}
              onExploreCourse={c => navigateTo(`/courses/${c.slug || c.id}`)}
              onExploreProgram={p => navigateTo(`/programs/${p.slug || p.code.toLowerCase()}`)}
              onOpenSearch={() => setIsSearchOpen(true)}
              onOpenAuth={() => handleOpenAuth('login')}
              onOpenMobileApp={() => switchPortalView('mobile_app')}
              onOpenTools={() => switchPortalView('physics_tools')}
              onNavigatePath={navigateTo}
            />
          )
        )}

        {activeView === 'student_dashboard' && (
          <StudentDashboard
            programs={programs}
            courses={courses}
            batches={batches}
            liveClasses={liveClasses}
            recordedClasses={recordedClasses}
            studyMaterials={studyMaterials}
            exams={exams}
            assignments={assignments}
            orders={orders}
            notifications={announcements}
            boards={boards}
            classes={classes}
            mediums={mediums}
            settings={settings}
            activeSection={dashboardSection}
            onOpenSearch={() => setIsSearchOpen(true)}
            onRefreshData={loadData}
            onOpenCourse={c => {
              if (!isAuthenticated) {
                handleOpenAuth('register');
              } else {
                setSelectedCourseForEnroll(c);
              }
            }}
          />
        )}

        {activeView === 'teacher_panel' && (
          <TeacherPanel
            courses={courses}
            batches={batches}
            liveClasses={liveClasses}
            recordedClasses={recordedClasses}
            studyMaterials={studyMaterials}
            exams={exams}
            settings={settings}
            onRefreshData={loadData}
          />
        )}

        {activeView === 'admin_panel' && (
          <AdminPanel
            programs={programs}
            courses={courses}
            batches={batches}
            liveClasses={liveClasses}
            recordedClasses={recordedClasses}
            studyMaterials={studyMaterials}
            exams={exams}
            orders={orders}
            announcements={announcements}
            enquiries={enquiries}
            coupons={coupons}
            boards={boards}
            classes={classes}
            settings={settings}
            onRefreshData={loadData}
            onPreviewPage={(slug, token) => navigateTo(`/p/${encodeURIComponent(slug)}?previewToken=${encodeURIComponent(token)}`)}
          />
        )}

        {activeView === 'physics_tools' && (
          <div className="space-y-6">
            <div className="bg-white dark:bg-neutral-900 p-6 rounded-3xl border border-neutral-200 dark:border-neutral-800 shadow-sm space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-widest text-[#FF9933]">
                Interactive Physics Toolkit
              </p>
              <h2 className="text-2xl sm:text-3xl font-black text-neutral-900 dark:text-white">
                {t('পদার্থবিজ্ঞান সূত্র ব্যাঙ্ক, ক্যালকুলেটর ও একক রূপান্তরকারী', 'Physics Formula Bank & Solver Suite')}
              </h2>
              <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400">
                {t('মাধ্যমিক ও উচ্চমাধ্যমিকের সমস্ত অধ্যায়ের গাণিতিক সূত্র, এসআই একক এবং সমীকরণ সমাধান', 'Search formulas, calculate kinematics & lens equations, convert CGS to SI units instantly')}
              </p>
            </div>

            <PhysicsTools
              focusedItem={focusedToolkitItem}
              onSeoItemChange={setActiveToolkitSeo}
              onOpenCourse={(courseId, lessonId) => {
                setActiveProgramPage(null);
                setActiveCourseExperience({ courseId, lessonId });
                setActiveView('website');
              }}
              onPracticeTopic={() => {
                setDashboardSection('qbank');
                setActiveView('student_dashboard');
              }}
              onOpenExam={examId => {
                const ex = exams.find(x => x.id === examId);
                if (ex && isAuthenticated) {
                  setActiveExam(ex);
                } else {
                  setDashboardSection('exams');
                  setActiveView('student_dashboard');
                }
              }}
            />
          </div>
        )}
      </main>

      {/* Main Website Footer */}
      <Footer settings={settings} boards={boards} programs={programs} onNavigatePath={navigateTo} />

      {/* Auth Modal (Login / Register) */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        initialMode={authModalMode}
        boards={boards}
        classes={classes}
        mediums={mediums}
      />

      {/* Course Enrollment & Checkout Modal */}
      {selectedCourseForEnroll && (
        <EnrollmentModal
          course={selectedCourseForEnroll}
          batches={batches}
          initialBatchId={selectedBatchIdForEnroll}
          platform="web"
          onClose={() => {
            setSelectedCourseForEnroll(null);
            setSelectedBatchIdForEnroll(undefined);
          }}
          onSuccess={handleEnrollSuccess}
        />
      )}

      {/* Video Player Modal */}
      {activeVideo && (
        <VideoPlayerModal
          recordedClass={activeVideo}
          platform={videoPlatform}
          playlist={activePlaylist}
          onSelectRecording={rec => setActiveVideo(rec)}
          onClose={() => {
            setActiveVideo(null);
            loadData();
          }}
        />
      )}

      {/* Global Site Search Modal */}
      <SiteSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onOpenProgram={pid => {
          const p = programs.find(x => x.id === pid);
          if (p) {
            navigateTo(`/programs/${p.slug || p.code.toLowerCase()}`);
          }
        }}
        onOpenCourse={(cid, lid) => {
          const c = courses.find(x => x.id === cid);
          if (lid) {
            setActiveProgramPage(null);
            setActiveCmsPage(null);
            setIsNotFound(false);
            setActiveCourseExperience({ courseId: cid, lessonId: lid });
            setActiveView('website');
          } else {
            navigateTo(`/courses/${c?.slug || cid}`);
          }
        }}
        onOpenVideo={vid => {
          const rec = recordedClasses.find(r => r.id === vid);
          if (rec) {
            setVideoPlatform('web');
            setActivePlaylist(recordedClasses);
            setActiveVideo(rec);
          } else {
            setDashboardSection('recorded');
            switchPortalView('student_dashboard');
          }
        }}
        onOpenMaterial={() => {
          setDashboardSection('materials');
          switchPortalView('student_dashboard');
        }}
        onOpenExam={eid => {
          const ex = exams.find(x => x.id === eid);
          if (ex && isAuthenticated) {
            setActiveExam(ex);
          } else {
            setDashboardSection('exams');
            switchPortalView('student_dashboard');
          }
        }}
        onOpenPractice={() => {
          setDashboardSection('qbank');
          switchPortalView('student_dashboard');
        }}
        onOpenNotifications={() => {
          setDashboardSection('notifications');
          switchPortalView('student_dashboard');
        }}
        onOpenToolkitItem={(itemType, itemId) => {
          setFocusedToolkitItem({ itemType: itemType as ToolkitItemType | 'calculator', itemId });
          switchPortalView('physics_tools');
        }}
        onOpenPage={slug => {
          const matchedPage = (cmsPublic?.pages || []).find(p => p.slug === slug);
          navigateTo(matchedPage?.routePath || `/p/${slug}`);
        }}
        onOpenFaq={() => navigateTo('/faq')}
        onOpenFaculty={() => navigateTo('/faculty')}
      />

      <FirstLaunchLanguageModal />
    </div>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <LanguageProvider>
          <MainAppContent />
        </LanguageProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
