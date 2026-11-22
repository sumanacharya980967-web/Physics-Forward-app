import React, { useState, useEffect, useRef } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { Header } from './components/common/Header';
import { Footer } from './components/common/Footer';
import { SeoManager } from './components/common/SeoManager';
import { SiteSearchModal } from './components/common/SiteSearchModal';
import { AuthModal } from './components/auth/AuthModal';
import { WebsiteHome } from './components/website/WebsiteHome';
import { ProgramDetailView } from './components/website/ProgramDetailView';
import { StudentDashboard } from './components/student/StudentDashboard';
import { AdminPanel } from './components/admin/AdminPanel';
import { TeacherPanel } from './components/teacher/TeacherPanel';
import { PhysicsTools } from './components/student/PhysicsTools';
import { ExamPortal } from './components/student/ExamPortal';
import { VideoPlayerModal } from './components/student/VideoPlayerModal';
import { CourseExperienceView } from './components/student/CourseExperienceView';
import { EnrollmentModal } from './components/checkout/EnrollmentModal';
import { MobileAppView } from './components/mobile/MobileAppView';
import { api } from './services/api';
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
  AppSettings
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
  const { user, isAuthenticated, isAdminRole, switchRole } = useAuth();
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
  const [activeCourseExperience, setActiveCourseExperience] = useState<{ courseId: string; lessonId?: string } | null>(null);
  const [activeProgramPage, setActiveProgramPage] = useState<Program | null>(null);
  const [dashboardSection, setDashboardSection] = useState<string>('overview');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [activeExam, setActiveExam] = useState<Exam | null>(null);
  const [activeVideo, setActiveVideo] = useState<RecordedClass | null>(null);
  const [videoPlatform, setVideoPlatform] = useState<'web' | 'mobile'>('web');
  const [lastSyncTime, setLastSyncTime] = useState<string>(new Date().toLocaleTimeString());
  const urlDeepLinkApplied = useRef(false);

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
        facultyData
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
        isAuthenticated ? api.getOrders().catch(() => []) : Promise.resolve([]),
        api.getNotifications().catch(() => INITIAL_ANNOUNCEMENTS),
        userIsAdmin ? api.getEnquiries().catch(() => INITIAL_ENQUIRIES) : Promise.resolve([]),
        userIsAdmin ? api.getCoupons().catch(() => INITIAL_COUPONS) : Promise.resolve([]),
        api.getFaculty().catch(() => [])
      ]);

      if (settingsData && typeof settingsData === 'object') {
        setSettings(settingsData);
        syncFromSettings(settingsData.themeMode);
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
  }, [userIsAdmin, isAuthenticated, user?.id]);

  // Support bookmarkable sitemap URLs (?program=... or ?course=...) once loaded
  useEffect(() => {
    if (urlDeepLinkApplied.current) return;
    const params = new URLSearchParams(window.location.search);
    const programId = params.get('program');
    const courseId = params.get('course');
    if (programId && programs.length > 0) {
      const matched = programs.find(p => p.id === programId || p.code === programId);
      if (matched) {
        setActiveProgramPage(matched);
        urlDeepLinkApplied.current = true;
      }
    } else if (courseId && courses.length > 0) {
      const matched = courses.find(c => c.id === courseId);
      if (matched) {
        setActiveCourseExperience({ courseId: matched.id });
        urlDeepLinkApplied.current = true;
      }
    }
  }, [programs, courses]);

  const handleOpenAuth = (mode: 'login' | 'register' = 'login') => {
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  };

  const handleEnrollSuccess = (order: PaymentOrder) => {
    setOrders(prev => [order, ...prev]);
    setSelectedCourseForEnroll(null);
    if (activeView !== 'mobile_app') {
      setActiveView('student_dashboard');
    } else {
      loadData();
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
          onOpenVideo={v => {
            setVideoPlatform('mobile');
            setActiveVideo(v);
          }}
          onExitMobile={() => setActiveView('website')}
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
            onClose={() => setSelectedCourseForEnroll(null)}
            onSuccess={handleEnrollSuccess}
          />
        )}
        {activeVideo && (
          <VideoPlayerModal
            recordedClass={activeVideo}
            platform={videoPlatform}
            onClose={() => setActiveVideo(null)}
          />
        )}
      </>
    );
  }

  const activeSeoCourse = activeCourseExperience
    ? courses.find(c => c.id === activeCourseExperience.courseId) || null
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#FBFBFB] dark:bg-[#0b0b0c] text-[#111111] dark:text-zinc-100 font-sans selection:bg-[#FF9933]/30 overflow-x-hidden transition-colors">
      <SeoManager
        activeView={activeView}
        settings={settings}
        activeProgram={activeProgramPage}
        activeCourse={activeSeoCourse}
      />

      {/* Main Navigation Header */}
      <Header
        activeView={activeView}
        onViewChange={v => {
          if (v === 'admin_panel' && !userIsAdmin) {
            switchRole('super_admin');
          } else if (v === 'teacher_panel' && user?.role === 'student') {
            switchRole('teacher');
          }
          setActiveView(v);
        }}
        onOpenAuthModal={() => handleOpenAuth('login')}
        onOpenSearch={() => setIsSearchOpen(true)}
        onMarkNotificationRead={async id => {
          await api.markNotificationsRead({ notificationId: id }).catch(() => {});
          loadData();
        }}
        onOpenDashboardSection={sec => {
          setDashboardSection(sec);
          setActiveView('student_dashboard');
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
              onClick={() => setActiveView('website')}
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
              onClick={() => setActiveView('mobile_app')}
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
              onClick={() => {
                if (user?.role === 'student') switchRole('teacher');
                setActiveView('teacher_panel');
              }}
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
              onClick={() => {
                if (user?.role === 'student') switchRole('super_admin');
                setActiveView('admin_panel');
              }}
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
          activeCourseExperience ? (
            <CourseExperienceView
              courseId={activeCourseExperience.courseId}
              initialLessonId={activeCourseExperience.lessonId}
              platform="web"
              onBack={() => setActiveCourseExperience(null)}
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
              onBack={() => setActiveProgramPage(null)}
              onSelectProgram={p => setActiveProgramPage(p)}
              onSelectCourse={c => {
                if (!isAuthenticated) {
                  handleOpenAuth('register');
                } else {
                  setSelectedCourseForEnroll(c);
                }
              }}
              onExploreCourse={c => {
                setActiveProgramPage(null);
                setActiveCourseExperience({ courseId: c.id });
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
                  setSelectedCourseForEnroll(c);
                }
              }}
              onExploreCourse={c => setActiveCourseExperience({ courseId: c.id })}
              onExploreProgram={p => setActiveProgramPage(p)}
              onOpenSearch={() => setIsSearchOpen(true)}
              onOpenAuth={() => handleOpenAuth('login')}
              onOpenMobileApp={() => setActiveView('mobile_app')}
              onOpenTools={() => setActiveView('physics_tools')}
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
          />
        )}

        {activeView === 'physics_tools' && (
          <div className="space-y-6">
            <div className="bg-white dark:bg-neutral-900 p-6 rounded-3xl border border-neutral-200 dark:border-neutral-800 shadow-sm space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#FF9933] bg-orange-50 dark:bg-orange-950/40 px-2.5 py-0.5 rounded-full">
                Interactive Physics Toolkit
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-neutral-900 dark:text-white">
                {t('পদার্থবিজ্ঞান সূত্র ব্যাঙ্ক, ক্যালকুলেটর ও একক রূপান্তরকারী', 'Physics Formula Bank & Solver Suite')}
              </h2>
              <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400">
                {t('মাধ্যমিক ও উচ্চমাধ্যমিকের সমস্ত অধ্যায়ের গাণিতিক সূত্র, এসআই একক এবং সমীকরণ সমাধান', 'Search formulas, calculate kinematics & lens equations, convert CGS to SI units instantly')}
              </p>
            </div>

            <PhysicsTools />
          </div>
        )}
      </main>

      {/* Main Website Footer */}
      <Footer settings={settings} boards={boards} programs={programs} />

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
          onClose={() => setSelectedCourseForEnroll(null)}
          onSuccess={handleEnrollSuccess}
        />
      )}

      {/* Video Player Modal */}
      {activeVideo && (
        <VideoPlayerModal
          recordedClass={activeVideo}
          platform={videoPlatform}
          onClose={() => setActiveVideo(null)}
        />
      )}

      {/* Global Site Search Modal */}
      <SiteSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onOpenProgram={pid => {
          const p = programs.find(x => x.id === pid);
          if (p) {
            setActiveCourseExperience(null);
            setActiveProgramPage(p);
            setActiveView('website');
          }
        }}
        onOpenCourse={(cid, lid) => {
          setActiveProgramPage(null);
          setActiveCourseExperience({ courseId: cid, lessonId: lid });
          setActiveView('website');
        }}
        onOpenVideo={vid => {
          const rec = recordedClasses.find(r => r.id === vid);
          if (rec) {
            setVideoPlatform('web');
            setActiveVideo(rec);
          } else {
            setDashboardSection('recorded');
            setActiveView('student_dashboard');
          }
        }}
        onOpenMaterial={() => {
          setDashboardSection('materials');
          setActiveView('student_dashboard');
        }}
        onOpenExam={eid => {
          const ex = exams.find(x => x.id === eid);
          if (ex && isAuthenticated) {
            setActiveExam(ex);
          } else {
            setDashboardSection('exams');
            setActiveView('student_dashboard');
          }
        }}
        onOpenPractice={() => {
          setDashboardSection('qbank');
          setActiveView('student_dashboard');
        }}
        onOpenNotifications={() => {
          setDashboardSection('notifications');
          setActiveView('student_dashboard');
        }}
      />
    </div>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <MainAppContent />
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
