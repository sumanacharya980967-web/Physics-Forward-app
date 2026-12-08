import {
  User,
  UserRole,
  UserSession,
  AccountStatus,
  Program,
  PublicFacultyCard,
  Board,
  Medium,
  ClassLevel,
  Subject,
  AcademicTopic,
  Course,
  Batch,
  LiveClass,
  RecordedClass,
  StudyMaterial,
  Exam,
  ExamAttempt,
  ExamSession,
  Question,
  PracticeQuestionItem,
  StudentPracticeState,
  StudentSearchResults,
  Assignment,
  AssignmentSubmission,
  PaymentOrder,
  ContactEnquiry,
  AppNotification,
  AuditLog,
  AppSettings,
  PhysicsFormula,
  StudentDoubt,
  StudentProgress,
  Coupon,
  UploadedAsset,
  SocialChannelPlacements,
  AdminOverviewStats,
  Enrollment,
  EnrollmentStatus,
  ContentRevision,
  PublicationStatus,
  ProgressBookmark,
  Chapter,
  Lesson,
  BatchWorkflowStatus,
  AttendanceStatus,
  AttendanceRecord,
  StudentAttendanceSummary,
  TeacherDashboardData,
  TeacherPerformanceReport,
  LiveClassReminder,
  LiveProviderStatus,
  ScheduleConflictWarning,
  AcademicCalendarEvent,
  RecordingWorkflowStatus,
  AssessmentTypeConfig,
  DifficultyLevelConfig,
  BankQuestion,
  QuestionVersionRecord,
  PracticeMode,
  AssessmentAnalyticsReport,
  CourseProgressBreakdown,
  StudentMyProgressReport,
  TeacherAnalyticsReport,
  AdminAnalyticsReport,
  PricingConfig,
  PricingVersionRecord,
  CommerceSettings,
  CheckoutQuote,
  PaymentTransaction,
  RefundRecord,
  RefundAccessPolicy,
  InvoiceRecord,
  BatchWaitlistEntry,
  ReconciliationItem,
  WebhookEventRecord,
  FinanceDashboardReport,
  EnrollmentSource,
  NotificationCategory,
  NotificationStatus,
  NotificationPriority,
  NotificationChannel,
  NotificationAudience,
  NotificationDeliveryRecord,
  UserDeviceRegistration,
  NotificationPreferences,
  NotificationTemplate,
  NotificationSystemConfig,
  NotificationAnalyticsReport,
  ToolkitWorkflowStatus,
  ToolkitItemType,
  ToolkitSystemConfig,
  ToolkitCategory,
  ToolkitTag,
  ToolkitFormula,
  ToolkitCalculatorDef,
  ToolkitUnitCategory,
  ToolkitConstant,
  ToolkitConcept,
  ToolkitDiagram,
  ToolkitRevisionCard,
  ToolkitBookmark,
  ToolkitViewedEntry,
  ToolkitCalculatorHistoryEntry,
  ToolkitVersionRecord,
  ToolkitBundleResponse,
  TranslationStatus,
  TranslationNamespace,
  LocalizationLanguage,
  UiTranslationRecord,
  LocalizableEntityType,
  ContentTranslationRecord,
  TerminologyGlossaryEntry,
  LocalizationSystemConfig,
  LocalizationCoverageReport,
  LocalizationBundleResponse,
  AdminLocalizationDashboardResponse,
  CmsPage,
  CmsPageRevision,
  CmsPublicBundle,
  CmsRedirectRule,
  CmsNavItem,
  CmsFooterConfig,
  CmsHomepageSectionConfig,
  RobotsConfig,
  WebsiteAnalyticsConfig,
  SeoDiagnosticsReport,
  CmsScheduleAction
} from '../types';

import {
  INITIAL_SETTINGS,
  INITIAL_PROGRAMS,
  INITIAL_BOARDS,
  INITIAL_MEDIUMS,
  INITIAL_CLASSES,
  INITIAL_SUBJECTS,
  INITIAL_USERS,
  INITIAL_COURSES,
  INITIAL_BATCHES,
  INITIAL_LIVE_CLASSES,
  INITIAL_RECORDED_CLASSES,
  INITIAL_STUDY_MATERIALS,
  INITIAL_EXAMS,
  INITIAL_ASSIGNMENTS,
  INITIAL_FORMULAS,
  INITIAL_ORDERS,
  INITIAL_ENQUIRIES,
  INITIAL_NOTIFICATIONS,
  INITIAL_AUDIT_LOGS
} from '../data/mockData';

const TOKEN_STORAGE_KEY = 'pfw_auth_token';

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage restriction
  }
}

async function fetchJson<T>(url: string, options?: RequestInit, fallbackData?: T): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options?.headers as Record<string, string> | undefined)
  };

  try {
    const res = await fetch(url, { ...options, headers });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      if (
        res.status === 401 &&
        token &&
        !url.startsWith('/api/auth/login') &&
        !url.startsWith('/api/auth/verify-reauth') &&
        !url.startsWith('/api/auth/change-password')
      ) {
        setAuthToken(null);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('pfw:session-invalid'));
        }
      }
      const msg = data?.error || data?.message || `HTTP error! status: ${res.status}`;
      const apiErr = new Error(msg) as Error & {
        status?: number;
        code?: string;
        dependencies?: { label: string; count: number }[];
      };
      apiErr.status = res.status;
      if (data?.code) apiErr.code = data.code;
      if (Array.isArray(data?.dependencies)) apiErr.dependencies = data.dependencies;
      throw apiErr;
    }
    return data as T;
  } catch (err) {
    // Only use local mock fallback for network errors on explicitly safe reads
    const isNetworkErr = err instanceof TypeError;
    if (isNetworkErr && fallbackData !== undefined && (!options?.method || options.method === 'GET')) {
      console.warn(`API call to ${url} unreachable, using cached defaults`);
      return fallbackData;
    }
    throw err;
  }
}

export const api = {
  getSettings: () => fetchJson<AppSettings>('/api/settings', undefined, INITIAL_SETTINGS),
  updateSettings: (data: Partial<AppSettings>) =>
    fetchJson<AppSettings>('/api/settings', { method: 'POST', body: JSON.stringify(data) }),
  updateCmsWorkflow: (target: 'website' | 'mobile', status: 'draft' | 'published' | 'unpublished' | 'archived', scheduledAt?: string) =>
    fetchJson<AppSettings>('/api/cms/workflow', {
      method: 'POST',
      body: JSON.stringify({ target, status, scheduledAt })
    }),
  updateSocialChannel: (data: {
    id: string;
    url?: string;
    enabled?: boolean;
    name?: string;
    buttonText?: string;
    handle?: string;
    description?: string;
    descriptionBn?: string;
    order?: number;
    placements?: SocialChannelPlacements;
  }) => fetchJson<AppSettings>('/api/settings/social-channel', { method: 'POST', body: JSON.stringify(data) }),
  reorderSocialChannels: (ids: string[]) =>
    fetchJson<AppSettings>('/api/settings/social-channels/reorder', {
      method: 'POST',
      body: JSON.stringify({ ids })
    }),

  // Auth & Sessions
  getMe: () => fetchJson<{ user: User; session?: UserSession }>('/api/auth/me'),
  login: (emailOrPhone: string, password?: string, role?: UserRole, otpCode?: string, portal?: UserSession['portal']) =>
    fetchJson<{ success: boolean; user: User; token: string; session?: UserSession }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ emailOrPhone, password, role, otpCode, portal })
    }),
  logout: (payload?: { deviceId?: string; pushTokenRef?: string }) =>
    fetchJson<{ success: boolean }>('/api/auth/logout', {
      method: 'POST',
      body: JSON.stringify(payload || {})
    }),
  getSessions: (userId?: string) =>
    fetchJson<UserSession[]>(`/api/auth/sessions${userId ? `?userId=${encodeURIComponent(userId)}` : ''}`),
  revokeSession: (sessionId: string) =>
    fetchJson<{ success: boolean; sessions: UserSession[] }>(`/api/auth/sessions/${encodeURIComponent(sessionId)}/revoke`, {
      method: 'POST'
    }),
  changePassword: (currentPassword: string, newPassword: string, revokeOtherSessions = false) =>
    fetchJson<{ success: boolean; message: string }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword, revokeOtherSessions })
    }),
  updateProfile: (data: Partial<Pick<User, 'name' | 'phone' | 'school' | 'city' | 'dob' | 'avatar' | 'boardId' | 'classId' | 'mediumId'>>) =>
    fetchJson<{ success: boolean; user: User }>('/api/auth/profile', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  demoSwitch: (role: UserRole) =>
    fetchJson<{ success: boolean; user: User; token: string; session?: UserSession }>('/api/auth/demo-switch', {
      method: 'POST',
      body: JSON.stringify({ role })
    }),
  register: (userData: Record<string, unknown>) =>
    fetchJson<{ success: boolean; user: User; token: string; session?: UserSession }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData)
    }),
  forgotPassword: (emailOrPhone: string) =>
    fetchJson<{ success: boolean; message: string; devOtpPreview?: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ emailOrPhone })
    }),
  requestAdminMfa: (emailOrPhone: string) =>
    fetchJson<{ success: boolean; message: string; devOtpPreview?: string }>('/api/auth/admin-mfa/challenge', {
      method: 'POST',
      body: JSON.stringify({ emailOrPhone })
    }),
  resetPassword: (emailOrPhone: string, otpCode: string, newPassword: string) =>
    fetchJson<{ success: boolean; message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ emailOrPhone, otpCode, newPassword })
    }),
  requestEmailVerifyOtp: () =>
    fetchJson<{ success: boolean; message: string; devOtpPreview?: string }>('/api/auth/verify-email/challenge', {
      method: 'POST'
    }),
  confirmEmailVerifyOtp: (otpCode: string) =>
    fetchJson<{ success: boolean; user: User }>('/api/auth/verify-email/confirm', {
      method: 'POST',
      body: JSON.stringify({ otpCode })
    }),
  verifyReauth: (password: string) =>
    fetchJson<{ success: boolean }>('/api/auth/verify-reauth', {
      method: 'POST',
      body: JSON.stringify({ password })
    }),
  getAdminOverview: () =>
    fetchJson<AdminOverviewStats>('/api/admin/overview'),

  // Users & Admins (RBAC)
  getUsers: () => fetchJson<User[]>('/api/users', undefined, INITIAL_USERS),
  toggleUserStatus: (userId: string) =>
    fetchJson<User[]>('/api/users/toggle-status', { method: 'POST', body: JSON.stringify({ userId }) }),
  updateUserStatus: (userId: string, accountStatus: AccountStatus) =>
    fetchJson<{ success: boolean; user: User }>(`/api/users/${encodeURIComponent(userId)}/status`, {
      method: 'POST',
      body: JSON.stringify({ accountStatus })
    }),
  updateUserPermissions: (userId: string, permissions: string[]) =>
    fetchJson<{ success: boolean; user: User }>(`/api/users/${encodeURIComponent(userId)}/permissions`, {
      method: 'POST',
      body: JSON.stringify({ permissions })
    }),
  getAdmins: () => fetchJson<User[]>('/api/admins'),
  saveAdmin: (admin: Partial<User> & { password?: string }) =>
    fetchJson<User[]>('/api/admins', { method: 'POST', body: JSON.stringify(admin) }),
  deleteAdmin: (adminId: string) =>
    fetchJson<User[]>(`/api/admins/${adminId}`, { method: 'DELETE' }),

  // Programs
  getPrograms: (all = false) =>
    fetchJson<Program[]>(
      `/api/programs${all ? '?all=true' : ''}`,
      undefined,
      all ? INITIAL_PROGRAMS : INITIAL_PROGRAMS.filter(p => p.active)
    ),
  saveProgram: (program: Partial<Program>) =>
    fetchJson<Program[]>('/api/programs', { method: 'POST', body: JSON.stringify(program) }),
  toggleProgramActive: (programId: string) =>
    fetchJson<Program[]>('/api/programs/toggle', { method: 'POST', body: JSON.stringify({ programId }) }),
  archiveProgram: (programId: string) =>
    fetchJson<Program[]>('/api/programs/archive', { method: 'POST', body: JSON.stringify({ programId }) }),
  reorderPrograms: (programIds: string[]) =>
    fetchJson<Program[]>('/api/programs/reorder', { method: 'POST', body: JSON.stringify({ programIds }) }),
  deleteProgram: (programId: string, force = false) =>
    fetchJson<Program[]>(`/api/programs/${programId}${force ? '?force=true' : ''}`, { method: 'DELETE' }),

  // Academic Hierarchy
  getBoards: (all = false) =>
    fetchJson<Board[]>(
      `/api/boards${all ? '?all=true' : ''}`,
      undefined,
      all ? INITIAL_BOARDS : INITIAL_BOARDS.filter(b => b.active !== false)
    ),
  addBoard: (board: Partial<Board>) =>
    fetchJson<Board[]>('/api/boards', { method: 'POST', body: JSON.stringify(board) }),
  toggleBoardActive: (id: string) =>
    fetchJson<Board[]>('/api/boards/toggle', { method: 'POST', body: JSON.stringify({ id }) }),
  archiveBoard: (id: string) =>
    fetchJson<Board[]>('/api/boards/archive', { method: 'POST', body: JSON.stringify({ id }) }),
  reorderBoards: (ids: string[]) =>
    fetchJson<Board[]>('/api/boards/reorder', { method: 'POST', body: JSON.stringify({ ids }) }),
  deleteBoard: (boardId: string, force = false) =>
    fetchJson<Board[]>(`/api/boards/${boardId}${force ? '?force=true' : ''}`, { method: 'DELETE' }),

  getMediums: (all = false) =>
    fetchJson<Medium[]>(
      `/api/mediums${all ? '?all=true' : ''}`,
      undefined,
      all ? INITIAL_MEDIUMS : INITIAL_MEDIUMS.filter(m => m.active !== false)
    ),
  addMedium: (medium: Partial<Medium>) =>
    fetchJson<Medium[]>('/api/mediums', { method: 'POST', body: JSON.stringify(medium) }),
  toggleMediumActive: (id: string) =>
    fetchJson<Medium[]>('/api/mediums/toggle', { method: 'POST', body: JSON.stringify({ id }) }),
  archiveMedium: (id: string) =>
    fetchJson<Medium[]>('/api/mediums/archive', { method: 'POST', body: JSON.stringify({ id }) }),
  reorderMediums: (ids: string[]) =>
    fetchJson<Medium[]>('/api/mediums/reorder', { method: 'POST', body: JSON.stringify({ ids }) }),
  deleteMedium: (mediumId: string, force = false) =>
    fetchJson<Medium[]>(`/api/mediums/${mediumId}${force ? '?force=true' : ''}`, { method: 'DELETE' }),

  getClasses: (all = false) =>
    fetchJson<ClassLevel[]>(
      `/api/classes${all ? '?all=true' : ''}`,
      undefined,
      all ? INITIAL_CLASSES : INITIAL_CLASSES.filter(c => c.active !== false)
    ),
  addClass: (cls: Partial<ClassLevel>) =>
    fetchJson<ClassLevel[]>('/api/classes', { method: 'POST', body: JSON.stringify(cls) }),
  toggleClassActive: (id: string) =>
    fetchJson<ClassLevel[]>('/api/classes/toggle', { method: 'POST', body: JSON.stringify({ id }) }),
  archiveClass: (id: string) =>
    fetchJson<ClassLevel[]>('/api/classes/archive', { method: 'POST', body: JSON.stringify({ id }) }),
  reorderClasses: (ids: string[]) =>
    fetchJson<ClassLevel[]>('/api/classes/reorder', { method: 'POST', body: JSON.stringify({ ids }) }),
  deleteClass: (classId: string, force = false) =>
    fetchJson<ClassLevel[]>(`/api/classes/${classId}${force ? '?force=true' : ''}`, { method: 'DELETE' }),

  getSubjects: (all = false) =>
    fetchJson<Subject[]>(
      `/api/subjects${all ? '?all=true' : ''}`,
      undefined,
      all ? INITIAL_SUBJECTS : INITIAL_SUBJECTS.filter(s => s.active !== false)
    ),
  addSubject: (sub: Partial<Subject>) =>
    fetchJson<Subject[]>('/api/subjects', { method: 'POST', body: JSON.stringify(sub) }),
  toggleSubjectActive: (id: string) =>
    fetchJson<Subject[]>('/api/subjects/toggle', { method: 'POST', body: JSON.stringify({ id }) }),
  archiveSubject: (id: string) =>
    fetchJson<Subject[]>('/api/subjects/archive', { method: 'POST', body: JSON.stringify({ id }) }),
  reorderSubjects: (ids: string[]) =>
    fetchJson<Subject[]>('/api/subjects/reorder', { method: 'POST', body: JSON.stringify({ ids }) }),
  deleteSubject: (subjectId: string, force = false) =>
    fetchJson<Subject[]>(`/api/subjects/${subjectId}${force ? '?force=true' : ''}`, { method: 'DELETE' }),

  getTopics: (courseId?: string) =>
    fetchJson<AcademicTopic[]>(`/api/topics${courseId ? `?courseId=${encodeURIComponent(courseId)}` : ''}`, undefined, []),
  saveTopic: (topic: Partial<AcademicTopic>) =>
    fetchJson<AcademicTopic[]>('/api/topics', { method: 'POST', body: JSON.stringify(topic) }),
  archiveTopic: (id: string) =>
    fetchJson<AcademicTopic[]>('/api/topics/archive', { method: 'POST', body: JSON.stringify({ id }) }),
  reorderTopics: (ids: string[]) =>
    fetchJson<AcademicTopic[]>('/api/topics/reorder', { method: 'POST', body: JSON.stringify({ ids }) }),
  deleteTopic: (topicId: string) =>
    fetchJson<AcademicTopic[]>(`/api/topics/${topicId}`, { method: 'DELETE' }),

  // Public Faculty Showcase & Staff Teachers
  getFaculty: () =>
    fetchJson<PublicFacultyCard[]>('/api/faculty', undefined, []),
  getTeachers: () =>
    fetchJson<User[]>(
      '/api/teachers',
      undefined,
      INITIAL_USERS.filter(u => u.role === 'teacher' || u.role === 'super_admin')
    ),
  saveTeacher: (teacher: Partial<User>) =>
    fetchJson<User[]>('/api/teachers', { method: 'POST', body: JSON.stringify(teacher) }),
  deleteTeacher: (teacherId: string) =>
    fetchJson<User[]>(`/api/teachers/${teacherId}`, { method: 'DELETE' }),

  // Students
  getStudents: () =>
    fetchJson<User[]>('/api/students', undefined, INITIAL_USERS.filter(u => u.role === 'student')),
  getStudentDetails: (studentId: string) =>
    fetchJson<{
      student: User;
      progress: StudentProgress;
      examAttempts: ExamAttempt[];
      assignmentSubmissions: AssignmentSubmission[];
      doubts: StudentDoubt[];
      orders: PaymentOrder[] | null;
    }>(`/api/students/${encodeURIComponent(studentId)}/details`),
  updateStudent: (studentId: string, data: Partial<User>) =>
    fetchJson<User>(`/api/students/${studentId}/update`, { method: 'POST', body: JSON.stringify(data) }),
  enrollStudent: (studentId: string, payload: { courseId?: string; programId?: string; batchId?: string }) =>
    fetchJson<User>(`/api/students/${studentId}/enroll`, { method: 'POST', body: JSON.stringify(payload) }),
  unenrollStudent: (studentId: string, payload: { courseId?: string; programId?: string; batchId?: string }) =>
    fetchJson<User>(`/api/students/${studentId}/unenroll`, { method: 'POST', body: JSON.stringify(payload) }),

  // Central Enrollment Lifecycle
  getEnrollments: (filters?: { studentId?: string; courseId?: string; status?: EnrollmentStatus }) => {
    const params = new URLSearchParams();
    if (filters?.studentId) params.append('studentId', filters.studentId);
    if (filters?.courseId) params.append('courseId', filters.courseId);
    if (filters?.status) params.append('status', filters.status);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return fetchJson<Enrollment[]>(`/api/enrollments${qs}`, undefined, []);
  },
  saveEnrollment: (payload: {
    studentId: string;
    courseId: string;
    status?: EnrollmentStatus;
    batchId?: string;
    expiresAt?: string;
    notes?: string;
  }) =>
    fetchJson<{ success: boolean; enrollment: Enrollment; enrollments: Enrollment[] }>('/api/enrollments', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  updateEnrollmentStatus: (
    id: string,
    payload: { status: EnrollmentStatus; expiresAt?: string; notes?: string }
  ) =>
    fetchJson<{ success: boolean; enrollment: Enrollment; enrollments: Enrollment[] }>(
      `/api/enrollments/${encodeURIComponent(id)}/status`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  // Courses & Complete Learning Content Management
  getCourses: (all = false) =>
    fetchJson<Course[]>(
      `/api/courses${all ? '?all=true' : ''}`,
      undefined,
      all ? INITIAL_COURSES : INITIAL_COURSES.filter(c => !c.archived)
    ),
  getCourse: (courseId: string) =>
    fetchJson<Course>(`/api/courses/${encodeURIComponent(courseId)}`),
  saveCourse: (course: Partial<Course>) =>
    fetchJson<Course[]>('/api/courses', { method: 'POST', body: JSON.stringify(course) }),
  updateCourseWorkflow: (courseId: string, status: PublicationStatus) =>
    fetchJson<Course[]>(`/api/courses/${encodeURIComponent(courseId)}/workflow`, {
      method: 'POST',
      body: JSON.stringify({ status })
    }),
  bulkCoursesAction: (payload: {
    ids: string[];
    action: 'publish' | 'unpublish' | 'archive' | 'restore' | 'assign_program';
    programId?: string;
  }) =>
    fetchJson<Course[]>('/api/courses/bulk', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  saveCourseChapter: (courseId: string, payload: { action?: 'save' | 'delete'; chapter: Partial<Chapter> }) =>
    fetchJson<Course>(`/api/courses/${encodeURIComponent(courseId)}/chapters`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  reorderCourseChapters: (courseId: string, chapterIds: string[]) =>
    fetchJson<Course>(`/api/courses/${encodeURIComponent(courseId)}/chapters/reorder`, {
      method: 'POST',
      body: JSON.stringify({ chapterIds })
    }),
  saveCourseLesson: (
    courseId: string,
    payload: {
      chapterId: string;
      action?: 'save' | 'delete' | 'reorder';
      lesson?: Partial<Lesson>;
      lessonIds?: string[];
    }
  ) =>
    fetchJson<Course>(`/api/courses/${encodeURIComponent(courseId)}/lessons`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  duplicateCourse: (courseId: string) =>
    fetchJson<Course[]>(`/api/courses/${courseId}/duplicate`, { method: 'POST' }),
  toggleCourseStatus: (courseId: string) =>
    fetchJson<Course[]>('/api/courses/toggle', { method: 'POST', body: JSON.stringify({ courseId }) }),
  archiveCourse: (courseId: string) =>
    fetchJson<Course[]>('/api/courses/archive', { method: 'POST', body: JSON.stringify({ courseId }) }),
  reorderCourses: (courseIds: string[]) =>
    fetchJson<Course[]>('/api/courses/reorder', { method: 'POST', body: JSON.stringify({ courseIds }) }),
  deleteCourse: (courseId: string, force = false) =>
    fetchJson<Course[]>(`/api/courses/${courseId}${force ? '?force=true' : ''}`, { method: 'DELETE' }),

  // Batches
  getBatches: () => fetchJson<Batch[]>('/api/batches', undefined, INITIAL_BATCHES),
  saveBatch: (batch: Partial<Batch>) =>
    fetchJson<Batch[]>('/api/batches', { method: 'POST', body: JSON.stringify(batch) }),
  updateBatchWorkflow: (batchId: string, workflowStatus: BatchWorkflowStatus) =>
    fetchJson<Batch[]>(`/api/batches/${encodeURIComponent(batchId)}/workflow`, {
      method: 'POST',
      body: JSON.stringify({ workflowStatus })
    }),
  updateBatchStudents: (batchId: string, studentIds: string[], action: 'set' | 'add' | 'remove' = 'set') =>
    fetchJson<{ success: boolean; batch: Batch; batches: Batch[] }>(
      `/api/batches/${encodeURIComponent(batchId)}/students`,
      { method: 'POST', body: JSON.stringify({ studentIds, action }) }
    ),
  getBatchOverview: (batchId: string) =>
    fetchJson<{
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
    }>(`/api/batches/${encodeURIComponent(batchId)}/overview`),
  duplicateBatch: (batchId: string) =>
    fetchJson<Batch[]>(`/api/batches/${batchId}/duplicate`, { method: 'POST' }),
  toggleBatchStatus: (batchId: string) =>
    fetchJson<Batch[]>('/api/batches/toggle', { method: 'POST', body: JSON.stringify({ batchId }) }),
  archiveBatch: (batchId: string) =>
    fetchJson<Batch[]>('/api/batches/archive', { method: 'POST', body: JSON.stringify({ batchId }) }),
  reorderBatches: (batchIds: string[]) =>
    fetchJson<Batch[]>('/api/batches/reorder', { method: 'POST', body: JSON.stringify({ batchIds }) }),
  deleteBatch: (batchId: string, force = false) =>
    fetchJson<Batch[]>(`/api/batches/${batchId}${force ? '?force=true' : ''}`, { method: 'DELETE' }),

  // Live & Recorded Classes
  getLiveClasses: (params?: {
    status?: string;
    batchId?: string;
    courseId?: string;
    programId?: string;
    teacherId?: string;
    date?: string;
    chapter?: string;
    q?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.append('status', params.status);
    if (params?.batchId) qs.append('batchId', params.batchId);
    if (params?.courseId) qs.append('courseId', params.courseId);
    if (params?.programId) qs.append('programId', params.programId);
    if (params?.teacherId) qs.append('teacherId', params.teacherId);
    if (params?.date) qs.append('date', params.date);
    if (params?.chapter) qs.append('chapter', params.chapter);
    if (params?.q) qs.append('q', params.q);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return fetchJson<LiveClass[]>(`/api/live-classes${suffix}`, undefined, INITIAL_LIVE_CLASSES);
  },
  getLiveClassDetail: (id: string) =>
    fetchJson<{
      liveClass: LiveClass;
      recording: {
        available: boolean;
        status: string;
        id?: string;
        title?: string;
        durationMinutes?: number;
        accessible?: boolean;
        message?: string;
      };
      myAttendanceStatus: AttendanceStatus | null;
    }>(`/api/live-classes/${encodeURIComponent(id)}`),
  checkLiveClassConflicts: (payload: {
    id?: string;
    teacherId?: string;
    batchId?: string;
    courseId?: string;
    scheduledAt?: string;
    durationMinutes?: number;
  }) =>
    fetchJson<{ warnings: ScheduleConflictWarning[] }>('/api/live-classes/check-conflicts', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  addLiveClass: (live: Partial<LiveClass>) =>
    fetchJson<LiveClass[]>('/api/live-classes', { method: 'POST', body: JSON.stringify(live) }),
  createLiveClass: (live: Partial<LiveClass>) =>
    fetchJson<LiveClass[]>('/api/live-classes', { method: 'POST', body: JSON.stringify(live) }),
  transitionLiveClassLifecycle: (
    id: string,
    payload: {
      action:
        | 'publish'
        | 'unpublish'
        | 'start'
        | 'complete'
        | 'cancel'
        | 'reschedule'
        | 'archive'
        | 'duplicate'
        | 'update_notes';
      scheduledAt?: string;
      durationMinutes?: number;
      meetUrl?: string;
      reason?: string;
      classNotes?: string;
      classNotesBn?: string;
      timezone?: string;
    }
  ) =>
    fetchJson<{ success: boolean; liveClass: LiveClass; liveClasses: LiveClass[] }>(
      `/api/live-classes/${encodeURIComponent(id)}/lifecycle`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  joinLiveClass: (id: string) =>
    fetchJson<{
      success: boolean;
      joinUrl: string;
      passcode?: string;
      provider: string;
      providerClassId?: string;
      joinNotes?: string;
      accessToken: string;
      expiresInSeconds: number;
      liveClass: LiveClass;
    }>(`/api/live-classes/${encodeURIComponent(id)}/join`, { method: 'POST' }),
  getLiveReminders: () =>
    fetchJson<LiveClassReminder[]>('/api/live-reminders', undefined, []),
  toggleLiveReminder: (
    liveClassId: string,
    payload?: { enabled?: boolean; leadMinutes?: number }
  ) =>
    fetchJson<{ success: boolean; reminder: LiveClassReminder; reminders: LiveClassReminder[] }>(
      `/api/live-classes/${encodeURIComponent(liveClassId)}/reminder`,
      { method: 'POST', body: JSON.stringify(payload || {}) }
    ),
  getLiveProviders: () =>
    fetchJson<LiveProviderStatus[]>('/api/live-providers', undefined, []),
  updateLiveProvider: (payload: {
    provider: 'google_meet' | 'zoom' | 'youtube_live' | 'custom';
    label?: string;
    enabled?: boolean;
    apiKey?: string;
    apiSecret?: string;
    accountEmail?: string;
    defaultTimezone?: string;
    joinWindowMinutesBefore?: number;
    defaultReminderLeadMinutes?: number;
  }) =>
    fetchJson<{ success: boolean; providers: LiveProviderStatus[] }>('/api/live-providers', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  getCalendarEvents: () =>
    fetchJson<AcademicCalendarEvent[]>('/api/calendar', undefined, []),
  attachLiveClassRecording: (
    liveClassId: string,
    data: {
      videoUrl?: string;
      title?: string;
      titleBn?: string;
      durationMinutes?: number;
      summaryBn?: string;
      courseId?: string;
      recordingStatus?: RecordingWorkflowStatus;
      submitForApproval?: boolean;
      captionsUrl?: string;
      transcriptText?: string;
      videoLanguage?: 'bn' | 'en' | 'bilingual';
      audioLanguage?: 'bn' | 'en' | 'bilingual';
      subtitleLanguages?: string[];
    }
  ) =>
    fetchJson<{ success: boolean; liveClass: LiveClass; recording: RecordedClass; liveClasses: LiveClass[] }>(
      `/api/live-classes/${encodeURIComponent(liveClassId)}/attach-recording`,
      { method: 'POST', body: JSON.stringify(data) }
    ),
  deleteLiveClass: (liveId: string) =>
    fetchJson<LiveClass[]>(`/api/live-classes/${liveId}`, { method: 'DELETE' }),

  getRecordedClasses: (params?: {
    q?: string;
    courseId?: string;
    batchId?: string;
    chapter?: string;
    topicId?: string;
    teacherId?: string;
    status?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.append('q', params.q);
    if (params?.courseId) qs.append('courseId', params.courseId);
    if (params?.batchId) qs.append('batchId', params.batchId);
    if (params?.chapter) qs.append('chapter', params.chapter);
    if (params?.topicId) qs.append('topicId', params.topicId);
    if (params?.teacherId) qs.append('teacherId', params.teacherId);
    if (params?.status) qs.append('status', params.status);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return fetchJson<RecordedClass[]>(`/api/recorded-classes${suffix}`, undefined, INITIAL_RECORDED_CLASSES);
  },
  addRecordedClass: (rec: Partial<RecordedClass>) =>
    fetchJson<RecordedClass[]>('/api/recorded-classes', { method: 'POST', body: JSON.stringify(rec) }),
  transitionRecordingWorkflow: (
    id: string,
    payload: {
      status?: RecordingWorkflowStatus;
      accessRule?: RecordedClass['accessRule'];
      allowedUserIds?: string[];
      processingError?: string;
    }
  ) =>
    fetchJson<{ success: boolean; recording: RecordedClass; recordedClasses: RecordedClass[] }>(
      `/api/recorded-classes/${encodeURIComponent(id)}/workflow`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  deleteRecordedClass: (recId: string) =>
    fetchJson<RecordedClass[]>(`/api/recorded-classes/${recId}`, { method: 'DELETE' }),

  // Attendance
  getAttendance: (params?: { batchId?: string; date?: string; studentId?: string }) => {
    const qs = new URLSearchParams();
    if (params?.batchId) qs.append('batchId', params.batchId);
    if (params?.date) qs.append('date', params.date);
    if (params?.studentId) qs.append('studentId', params.studentId);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return fetchJson<{ records: AttendanceRecord[]; summary: StudentAttendanceSummary | null }>(
      `/api/attendance${suffix}`,
      undefined,
      { records: [], summary: null }
    );
  },
  saveAttendance: (data: {
    batchId: string;
    date: string;
    topic?: string;
    liveClassId?: string;
    entries: { studentId: string; status: AttendanceStatus; remarks?: string }[];
  }) =>
    fetchJson<{ success: boolean; record: AttendanceRecord }>('/api/attendance', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  // Teacher Dashboard, Performance & Self-Profile
  getTeacherDashboard: (teacherId?: string) => {
    const qs = teacherId ? `?teacherId=${encodeURIComponent(teacherId)}` : '';
    return fetchJson<TeacherDashboardData>(`/api/teacher/dashboard${qs}`);
  },
  getTeacherPerformance: (batchId?: string) => {
    const qs = batchId ? `?batchId=${encodeURIComponent(batchId)}` : '';
    return fetchJson<TeacherPerformanceReport>(`/api/teacher/performance${qs}`);
  },
  updateTeacherProfile: (data: Partial<Pick<User, 'name' | 'avatar' | 'phone' | 'city' | 'qualification' | 'experience' | 'bio' | 'bioBn' | 'teachingSchedule' | 'assignedSubjectNames'>>) =>
    fetchJson<{ success: boolean; user: User }>('/api/teacher/profile', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  // File Uploads & Study Materials & Signed Content
  uploadFile: (file: File, options?: { visibility?: 'public' | 'protected'; courseId?: string }) =>
    new Promise<{ success: boolean; asset: UploadedAsset }>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const dataBase64 = typeof reader.result === 'string' ? reader.result : '';
          const res = await fetchJson<{ success: boolean; asset: UploadedAsset }>('/api/uploads', {
            method: 'POST',
            body: JSON.stringify({
              fileName: file.name,
              mimeType: file.type,
              dataBase64,
              visibility: options?.visibility,
              courseId: options?.courseId
            })
          });
          resolve(res);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(new Error('Failed to read selected file'));
      reader.readAsDataURL(file);
    }),

  getUploads: () => fetchJson<UploadedAsset[]>('/api/uploads', undefined, []),
  deleteUpload: (id: string) => fetchJson<UploadedAsset[]>(`/api/uploads/${id}`, { method: 'DELETE' }),
  getSignedContentUrl: (params: {
    type: 'lesson' | 'recording' | 'material' | 'asset' | 'assignment_submission';
    id: string;
    courseId?: string;
    fileUrl?: string;
  }) => {
    const qs = new URLSearchParams({ type: params.type, id: params.id });
    if (params.courseId) qs.append('courseId', params.courseId);
    if (params.fileUrl) qs.append('fileUrl', params.fileUrl);
    return fetchJson<{ url: string; expiresInSeconds: number }>(`/api/content/signed-access?${qs.toString()}`);
  },

  getStudyMaterials: () => fetchJson<StudyMaterial[]>('/api/study-materials', undefined, INITIAL_STUDY_MATERIALS),
  addStudyMaterial: (mat: Partial<StudyMaterial>) =>
    fetchJson<StudyMaterial[]>('/api/study-materials', { method: 'POST', body: JSON.stringify(mat) }),
  bulkMaterialsAction: (payload: {
    ids: string[];
    action: 'publish' | 'unpublish' | 'archive' | 'restore' | 'assign_course';
    courseId?: string;
  }) =>
    fetchJson<StudyMaterial[]>('/api/materials/bulk', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  toggleStudyMaterialPublish: (id: string) =>
    fetchJson<StudyMaterial[]>('/api/study-materials/toggle', { method: 'POST', body: JSON.stringify({ id }) }),
  archiveStudyMaterial: (id: string) =>
    fetchJson<StudyMaterial[]>('/api/study-materials/archive', { method: 'POST', body: JSON.stringify({ id }) }),
  deleteStudyMaterial: (matId: string) =>
    fetchJson<StudyMaterial[]>(`/api/study-materials/${matId}`, { method: 'DELETE' }),

  // Content Versioning & Revision History
  getRevisions: (entityType?: ContentRevision['entityType'], entityId?: string) => {
    const params = new URLSearchParams();
    if (entityType) params.append('entityType', entityType);
    if (entityId) params.append('entityId', entityId);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return fetchJson<ContentRevision[]>(`/api/revisions${qs}`, undefined, []);
  },
  restoreRevision: (revisionId: string) =>
    fetchJson<{ success: boolean; restored: ContentRevision }>(
      `/api/revisions/${encodeURIComponent(revisionId)}/restore`,
      { method: 'POST' }
    ),

  downloadMaterial: async (materialId: string, filenameFallback?: string) => {
    const token = getAuthToken();
    const res = await fetch(`/api/materials/${materialId}/download`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw new Error(body?.error || 'Download failed');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const disp = res.headers.get('Content-Disposition') || '';
    const match = disp.match(/filename="([^"]+)"/);
    a.download = match?.[1] || filenameFallback || `${materialId}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  // Progress & Cross-Platform Sync
  getProgress: (studentId?: string) =>
    fetchJson<StudentProgress>(`/api/progress${studentId ? `?studentId=${encodeURIComponent(studentId)}` : ''}`),
  saveProgress: (payload: {
    studentId?: string;
    lessonId?: string;
    recordingId?: string;
    courseId?: string;
    chapterId?: string;
    topicId?: string;
    action?: 'start' | 'heartbeat' | 'complete' | 'reset';
    completed?: boolean;
    positionSeconds?: number;
    durationWatchedSeconds?: number;
    videoDurationSeconds?: number;
    allowBackwardSeek?: boolean;
    clientVersion?: number;
    idempotencyKey?: string;
    lessonTitle?: string;
    platform?: 'web' | 'mobile';
    bookmarkAction?: 'add' | 'remove';
    bookmark?: Partial<ProgressBookmark>;
    lessonNote?: { lessonId: string; text: string };
  }) =>
    fetchJson<StudentProgress>('/api/progress', { method: 'POST', body: JSON.stringify(payload) }),
  getCourseProgress: (courseId: string, studentId?: string) =>
    fetchJson<CourseProgressBreakdown>(
      `/api/courses/${encodeURIComponent(courseId)}/progress${studentId ? `?studentId=${encodeURIComponent(studentId)}` : ''}`
    ),
  getStudentMyProgress: (filters?: {
    programId?: string;
    courseId?: string;
    subject?: string;
    batchId?: string;
    range?: string;
    from?: string;
    to?: string;
    tz?: string;
  }) => {
    const qs = new URLSearchParams();
    Object.entries(filters || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== 'all') qs.append(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return fetchJson<StudentMyProgressReport>(`/api/analytics/student/me${suffix}`);
  },
  getStudentAnalyticsById: (
    studentId: string,
    filters?: { programId?: string; courseId?: string; subject?: string; batchId?: string; range?: string; from?: string; to?: string; tz?: string }
  ) => {
    const qs = new URLSearchParams();
    Object.entries(filters || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== 'all') qs.append(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return fetchJson<StudentMyProgressReport>(`/api/analytics/student/${encodeURIComponent(studentId)}${suffix}`);
  },
  getTeacherAnalytics: (filters?: {
    programId?: string;
    courseId?: string;
    batchId?: string;
    activityFilter?: string;
    search?: string;
    range?: string;
    from?: string;
    to?: string;
    tz?: string;
  }) => {
    const qs = new URLSearchParams();
    Object.entries(filters || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== 'all') qs.append(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return fetchJson<TeacherAnalyticsReport>(`/api/analytics/teacher${suffix}`);
  },
  getAdminAnalytics: (filters?: {
    programId?: string;
    boardId?: string;
    mediumId?: string;
    classId?: string;
    subject?: string;
    courseId?: string;
    batchId?: string;
    teacherId?: string;
    examId?: string;
    search?: string;
    page?: number;
    limit?: number;
    range?: string;
    from?: string;
    to?: string;
    tz?: string;
  }) => {
    const qs = new URLSearchParams();
    Object.entries(filters || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== 'all') qs.append(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return fetchJson<AdminAnalyticsReport>(`/api/analytics/admin${suffix}`);
  },
  downloadAnalyticsCsv: async (
    scope: 'teacher' | 'admin',
    filters?: Record<string, string | number | undefined>
  ) => {
    const qs = new URLSearchParams({ scope });
    Object.entries(filters || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== 'all') qs.append(k, String(v));
    });
    const token = getAuthToken();
    const res = await fetch(`/api/analytics/export?${qs.toString()}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw new Error(body?.error || 'Export failed');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const disp = res.headers.get('Content-Disposition') || '';
    const match = disp.match(/filename="([^"]+)"/);
    a.download = match?.[1] || `physics-forward-${scope}-analytics.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  // Configurable Assessment Taxonomy & Question Bank
  getAssessmentTypes: () => fetchJson<AssessmentTypeConfig[]>('/api/assessment-types', undefined, []),
  saveAssessmentType: (payload: Partial<AssessmentTypeConfig>) =>
    fetchJson<AssessmentTypeConfig[]>('/api/assessment-types', { method: 'POST', body: JSON.stringify(payload) }),
  deleteAssessmentType: (id: string) =>
    fetchJson<AssessmentTypeConfig[]>(`/api/assessment-types/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getDifficultyLevels: () => fetchJson<DifficultyLevelConfig[]>('/api/difficulty-levels', undefined, []),
  saveDifficultyLevel: (payload: Partial<DifficultyLevelConfig>) =>
    fetchJson<DifficultyLevelConfig[]>('/api/difficulty-levels', { method: 'POST', body: JSON.stringify(payload) }),

  getQuestionBank: (filters?: {
    programId?: string;
    boardId?: string;
    mediumId?: string;
    classId?: string;
    subject?: string;
    courseId?: string;
    chapter?: string;
    topic?: string;
    difficulty?: string;
    type?: string;
    year?: string | number;
    tags?: string;
    status?: string;
    createdBy?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    Object.entries(filters || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== 'all') qs.append(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return fetchJson<{ items: BankQuestion[]; total: number; page: number; limit: number; totalPages: number }>(
      `/api/question-bank${suffix}`,
      undefined,
      { items: [], total: 0, page: 1, limit: 50, totalPages: 1 }
    );
  },
  getQuestionVersions: (questionId: string) =>
    fetchJson<QuestionVersionRecord[]>(`/api/question-bank/${encodeURIComponent(questionId)}/versions`, undefined, []),
  saveBankQuestion: (payload: Partial<BankQuestion>) =>
    fetchJson<{ success: boolean; question: BankQuestion }>('/api/question-bank', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  reviewBankQuestion: (questionId: string, status: BankQuestion['status'], reviewNotes?: string) =>
    fetchJson<{ success: boolean; question: BankQuestion }>(`/api/question-bank/${encodeURIComponent(questionId)}/review`, {
      method: 'POST',
      body: JSON.stringify({ status, reviewNotes })
    }),
  bulkQuestionBankAction: (payload: {
    ids: string[];
    action: 'publish' | 'unpublish' | 'archive' | 'change_difficulty' | 'change_tags' | 'assign_topic';
    difficulty?: string;
    tags?: string[];
    topic?: string;
    chapter?: string;
  }) =>
    fetchJson<{ success: boolean; updatedCount: number }>('/api/question-bank/bulk', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  importBankQuestions: (payload: { format?: 'json' | 'csv'; rawText?: string; rows?: Record<string, unknown>[] }) =>
    fetchJson<{ success: boolean; importedCount: number; errors: { row: number; reason: string }[] }>(
      '/api/question-bank/import',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  deleteBankQuestion: (questionId: string) =>
    fetchJson<{ success: boolean; archived: boolean }>(`/api/question-bank/${encodeURIComponent(questionId)}`, {
      method: 'DELETE'
    }),

  // Exams
  getExams: () => fetchJson<Exam[]>('/api/exams', undefined, INITIAL_EXAMS),
  selectExamQuestions: (payload: Partial<Exam>) =>
    fetchJson<{ success: boolean; count: number; totalMarks: number; questions: Question[] }>('/api/exams/select-questions', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  startExam: (examId: string, deviceId?: string) =>
    fetchJson<{ success: boolean; resumed?: boolean; session: ExamSession; exam: Exam; remainingSeconds: number }>(
      `/api/exams/${encodeURIComponent(examId)}/start`,
      { method: 'POST', body: JSON.stringify({ deviceId }) }
    ),
  saveExamState: (
    examId: string,
    answers: Record<string, unknown>,
    markedForReview: Record<string, boolean>,
    sessionId?: string
  ) =>
    fetchJson<{ success: boolean; lastSavedAt?: string; remainingSeconds: number }>(
      `/api/exams/${encodeURIComponent(examId)}/save-state`,
      { method: 'POST', body: JSON.stringify({ answers, markedForReview, sessionId }) }
    ),
  saveExam: (exam: Partial<Exam>) =>
    fetchJson<Exam[]>('/api/exams', { method: 'POST', body: JSON.stringify(exam) }),
  toggleExamStatus: (examId: string) =>
    fetchJson<Exam[]>('/api/exams/toggle', { method: 'POST', body: JSON.stringify({ examId }) }),
  archiveExam: (examId: string) =>
    fetchJson<Exam[]>('/api/exams/archive', { method: 'POST', body: JSON.stringify({ examId }) }),
  deleteExam: (examId: string) =>
    fetchJson<Exam[]>(`/api/exams/${examId}`, { method: 'DELETE' }),
  duplicateExam: (examId: string) =>
    fetchJson<Exam>(`/api/exams/${examId}/duplicate`, { method: 'POST' }),
  submitExam: (data: {
    examId: string;
    sessionId?: string;
    studentId: string;
    studentName: string;
    answers: Record<string, unknown>;
  }) =>
    fetchJson<{ success: boolean; attempt: ExamAttempt; questionsWithSolutions?: Question[] }>('/api/exams/submit', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  evaluateExamAttempt: (
    attemptId: string,
    payload: {
      grades: Record<string, { marksAwarded: number; feedback?: string }>;
      finalize?: boolean;
      overrideReason?: string;
    }
  ) =>
    fetchJson<{ success: boolean; attempt: ExamAttempt }>(`/api/exams/attempts/${encodeURIComponent(attemptId)}/evaluate`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  publishExamResults: (examId: string, publish: boolean, forceOverride?: boolean) =>
    fetchJson<{ success: boolean; exam: Exam; updatedAttempts: number }>(
      `/api/exams/${encodeURIComponent(examId)}/publish-results`,
      { method: 'POST', body: JSON.stringify({ publish, forceOverride }) }
    ),
  publishAttemptResult: (attemptId: string, publish: boolean, forceOverride?: boolean) =>
    fetchJson<{ success: boolean; attempt: ExamAttempt }>(
      `/api/exams/attempts/${encodeURIComponent(attemptId)}/publish`,
      { method: 'POST', body: JSON.stringify({ publish, forceOverride }) }
    ),
  getExamAttempts: (studentId: string) => fetchJson<ExamAttempt[]>(`/api/exam-attempts/${studentId}`, undefined, []),
  getAllExamAttempts: (examId?: string, studentId?: string) => {
    const params = new URLSearchParams();
    if (examId) params.append('examId', examId);
    if (studentId) params.append('studentId', studentId);
    const queryString = params.toString() ? `?${params.toString()}` : '';
    return fetchJson<ExamAttempt[]>(`/api/exam-attempts${queryString}`, undefined, []);
  },
  getAssessmentAnalytics: () => fetchJson<AssessmentAnalyticsReport>('/api/assessments/analytics'),

  // Assignments
  getAssignments: () => fetchJson<Assignment[]>('/api/assignments', undefined, INITIAL_ASSIGNMENTS),
  saveAssignment: (asg: Partial<Assignment>) =>
    fetchJson<Assignment[]>('/api/assignments', { method: 'POST', body: JSON.stringify(asg) }),
  notifyAssignmentDeadline: (assignmentId: string) =>
    fetchJson<{ success: boolean }>(`/api/assignments/${encodeURIComponent(assignmentId)}/notify-deadline`, { method: 'POST' }),
  deleteAssignment: (id: string) =>
    fetchJson<Assignment[]>(`/api/assignments/${id}`, { method: 'DELETE' }),
  getAssignmentSubmissions: () => fetchJson<AssignmentSubmission[]>('/api/assignments/submissions', undefined, []),
  submitAssignment: (data: Record<string, unknown>) =>
    fetchJson<{ success: boolean; submission: AssignmentSubmission }>('/api/assignments/submit', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  gradeAssignment: (data: {
    submissionId: string;
    marksAwarded?: number;
    feedback?: string;
    action?: 'save_draft' | 'publish' | 'request_resubmission' | 'override';
    resubmissionNote?: string;
    overrideReason?: string;
  }) =>
    fetchJson<{ success: boolean; submission: AssignmentSubmission; submissions: AssignmentSubmission[] }>(
      '/api/assignments/grade',
      { method: 'POST', body: JSON.stringify(data) }
    ),

  // Doubts
  getDoubts: (studentId?: string) => {
    const query = studentId ? `?studentId=${encodeURIComponent(studentId)}` : '';
    return fetchJson<StudentDoubt[]>(`/api/doubts${query}`, undefined, []);
  },
  submitDoubt: (data: Partial<StudentDoubt>) =>
    fetchJson<{ success: boolean; doubt: StudentDoubt; doubts: StudentDoubt[] }>('/api/doubts', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  replyDoubt: (doubtId: string, teacherReply: string, teacherName?: string) =>
    fetchJson<{ success: boolean; doubt: StudentDoubt; doubts: StudentDoubt[] }>(`/api/doubts/${doubtId}/reply`, {
      method: 'POST',
      body: JSON.stringify({ teacherReply, teacherName })
    }),

  getFormulas: () => fetchJson<PhysicsFormula[]>('/api/formulas', undefined, INITIAL_FORMULAS),

  // Step 11: Pricing, Commerce Settings, Checkout, Orders, Payments, Refunds, Invoices, Waitlist, Finance Analytics & Reconciliation
  getPricing: () =>
    fetchJson<{
      courses: { targetType: 'course'; targetId: string; targetTitle: string; salePrice: number; basePrice: number; currency: string; isFree: boolean; pricingVersion: number }[];
      batches: { targetType: 'batch'; targetId: string; targetTitle: string; salePrice: number; basePrice: number; currency: string; isFree: boolean; pricingVersion: number }[];
    }>('/api/pricing'),
  getPricingHistory: (targetId?: string) => {
    const qs = targetId ? `?targetId=${encodeURIComponent(targetId)}` : '';
    return fetchJson<PricingVersionRecord[]>(`/api/pricing/history${qs}`, undefined, []);
  },
  updateCoursePricing: (courseId: string, patch: Partial<PricingConfig> & { reason?: string }) =>
    fetchJson<{ success: boolean; pricingConfig: PricingConfig; versionRecord: PricingVersionRecord }>(
      `/api/pricing/course/${encodeURIComponent(courseId)}`,
      { method: 'POST', body: JSON.stringify(patch) }
    ),
  updateBatchPricing: (batchId: string, patch: Partial<PricingConfig> & { reason?: string }) =>
    fetchJson<{ success: boolean; pricingConfig: PricingConfig; versionRecord: PricingVersionRecord }>(
      `/api/pricing/batch/${encodeURIComponent(batchId)}`,
      { method: 'POST', body: JSON.stringify(patch) }
    ),
  getCommerceSettings: () =>
    fetchJson<{
      settings: CommerceSettings;
      gatewayStatus: { configured: boolean; webhookConfigured: boolean; provider: string };
    }>('/api/commerce/settings'),
  saveCommerceSettings: (patch: Partial<CommerceSettings>) =>
    fetchJson<{ success: boolean; settings: CommerceSettings }>('/api/commerce/settings', {
      method: 'POST',
      body: JSON.stringify(patch)
    }),

  getCoupons: () => fetchJson<Coupon[]>('/api/coupons', undefined, []),
  saveCoupon: (coupon: Partial<Coupon>) =>
    fetchJson<Coupon[]>('/api/coupons', { method: 'POST', body: JSON.stringify(coupon) }),
  deleteCoupon: (code: string) =>
    fetchJson<Coupon[]>(`/api/coupons/${encodeURIComponent(code)}`, { method: 'DELETE' }),
  validateCoupon: (code: string, opts?: { courseId?: string; batchId?: string; subtotal?: number }) =>
    fetchJson<{ valid: boolean; coupon?: Coupon; discountAmount?: number; message?: string }>('/api/coupons/validate', {
      method: 'POST',
      body: JSON.stringify({ code, ...opts })
    }),

  checkoutPreview: (data: { courseId: string; batchId?: string; couponCode?: string }) =>
    fetchJson<CheckoutQuote>('/api/checkout/preview', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  getOrders: (filters?: Record<string, string>) => {
    const qs = filters ? `?${new URLSearchParams(Object.entries(filters).filter(([, v]) => Boolean(v))).toString()}` : '';
    return fetchJson<PaymentOrder[]>(`/api/orders${qs === '?' ? '' : qs}`, undefined, INITIAL_ORDERS);
  },
  checkoutCourse: (data: Record<string, unknown>) =>
    fetchJson<{
      success: boolean;
      gatewayConfigured?: boolean;
      gatewayProvider?: string;
      gatewayPublicKeyId?: string;
      requiresVerification?: boolean;
      order: PaymentOrder;
      payment?: PaymentTransaction;
      invoice?: InvoiceRecord;
    }>('/api/orders/checkout', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  createOrder: (data: Record<string, unknown>) =>
    fetchJson<{
      success: boolean;
      gatewayConfigured?: boolean;
      gatewayProvider?: string;
      gatewayPublicKeyId?: string;
      requiresVerification?: boolean;
      order: PaymentOrder;
      payment?: PaymentTransaction;
      invoice?: InvoiceRecord;
    }>('/api/orders/checkout', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  retryOrder: (orderId: string, paymentMethod?: string) =>
    fetchJson<{
      success: boolean;
      gatewayConfigured?: boolean;
      order: PaymentOrder;
      payment: PaymentTransaction;
      invoice: InvoiceRecord;
    }>(`/api/orders/${encodeURIComponent(orderId)}/retry`, {
      method: 'POST',
      body: JSON.stringify({ paymentMethod })
    }),
  cancelOrder: (orderId: string, reason?: string) =>
    fetchJson<{ success: boolean; order: PaymentOrder; invoice: InvoiceRecord }>(
      `/api/orders/${encodeURIComponent(orderId)}/cancel`,
      { method: 'POST', body: JSON.stringify({ reason }) }
    ),
  verifyOrder: (orderId: string, transactionId?: string, capacityOverride?: boolean) =>
    fetchJson<{
      success: boolean;
      order: PaymentOrder;
      payment?: PaymentTransaction;
      invoice?: InvoiceRecord;
      orders: PaymentOrder[];
    }>(`/api/orders/${encodeURIComponent(orderId)}/verify`, {
      method: 'POST',
      body: JSON.stringify({ transactionId, capacityOverride })
    }),
  verifyGatewayPayment: (payload: {
    orderId: string;
    gatewayOrderId: string;
    gatewayPaymentId: string;
    signature: string;
  }) =>
    fetchJson<{ success: boolean; order: PaymentOrder; payment?: PaymentTransaction; invoice?: InvoiceRecord }>(
      '/api/payments/verify',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  refundOrder: (orderId: string, reason: string, amount?: number, accessPolicy?: RefundAccessPolicy) =>
    fetchJson<{
      success: boolean;
      order: PaymentOrder;
      refund: RefundRecord;
      invoice: InvoiceRecord;
      orders: PaymentOrder[];
    }>(`/api/orders/${encodeURIComponent(orderId)}/refund`, {
      method: 'POST',
      body: JSON.stringify({ reason, amount, accessPolicy })
    }),

  getPayments: () => fetchJson<PaymentTransaction[]>('/api/payments', undefined, []),
  getRefunds: () => fetchJson<RefundRecord[]>('/api/refunds', undefined, []),
  getInvoices: () => fetchJson<InvoiceRecord[]>('/api/invoices', undefined, []),
  getInvoiceById: (invoiceId: string) => fetchJson<InvoiceRecord>(`/api/invoices/${encodeURIComponent(invoiceId)}`),

  getBatchWaitlist: (batchId: string) =>
    fetchJson<BatchWaitlistEntry[]>(`/api/batches/${encodeURIComponent(batchId)}/waitlist`, undefined, []),
  joinBatchWaitlist: (batchId: string, payload?: { courseId?: string; studentId?: string; notes?: string }) =>
    fetchJson<{ success: boolean; entry: BatchWaitlistEntry; alreadyWaiting?: boolean }>(
      `/api/batches/${encodeURIComponent(batchId)}/waitlist`,
      { method: 'POST', body: JSON.stringify(payload || {}) }
    ),
  promoteWaitlistEntry: (batchId: string, entryId: string, capacityOverride?: boolean) =>
    fetchJson<{ success: boolean; entry: BatchWaitlistEntry; enrollment: Enrollment }>(
      `/api/batches/${encodeURIComponent(batchId)}/waitlist/${encodeURIComponent(entryId)}/promote`,
      { method: 'POST', body: JSON.stringify({ capacityOverride }) }
    ),

  createManualEnrollment: (payload: {
    studentId: string;
    courseId: string;
    batchId?: string;
    status?: EnrollmentStatus;
    startDate?: string;
    endDate?: string;
    expiresAt?: string;
    manualReason: string;
    source?: EnrollmentSource;
    capacityOverride?: boolean;
  }) =>
    fetchJson<{ success: boolean; enrollment: Enrollment; enrollments: Enrollment[] }>('/api/enrollments', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  getFinanceDashboard: (filters?: Record<string, string>) => {
    const qs = filters ? `?${new URLSearchParams(Object.entries(filters).filter(([, v]) => Boolean(v))).toString()}` : '';
    return fetchJson<FinanceDashboardReport>(`/api/finance/dashboard${qs === '?' ? '' : qs}`);
  },
  downloadFinanceExportCsv: async (
    dataset: 'orders' | 'payments' | 'refunds' | 'enrollments' | 'coupons' | 'invoices',
    filters?: Record<string, string>
  ): Promise<{ filename: string; csv: string }> => {
    const params = new URLSearchParams({ dataset });
    if (filters) {
      Object.entries(filters).forEach(([k, v]) => {
        if (v) params.set(k, v);
      });
    }
    const token = getAuthToken();
    const res = await fetch(`/api/finance/export?${params.toString()}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error((err as { error?: string }).error || 'Export failed');
    }
    const csv = await res.text();
    const filename = `physics-forward-${dataset}-${new Date().toISOString().split('T')[0]}.csv`;
    return { filename, csv };
  },
  getReconciliation: () =>
    fetchJson<{
      items: ReconciliationItem[];
      webhookEvents: WebhookEventRecord[];
      gatewayStatus: { configured: boolean; webhookConfigured: boolean; provider: string };
    }>('/api/reconciliation'),
  runReconciliation: (
    externalRecords: {
      gatewayOrderId?: string;
      gatewayPaymentId?: string;
      orderId?: string;
      amount: number;
      status: string;
      refundedAmount?: number;
    }[]
  ) =>
    fetchJson<{ success: boolean; items: ReconciliationItem[]; mismatches: number }>('/api/reconciliation/run', {
      method: 'POST',
      body: JSON.stringify({ externalRecords })
    }),
  resolveReconciliationItem: (id: string, note: string, resolutionStatus: 'resolved' | 'ignored' = 'resolved') =>
    fetchJson<{ success: boolean; item: ReconciliationItem }>(`/api/reconciliation/${encodeURIComponent(id)}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ note, resolutionStatus })
    }),

  // Enquiries
  getEnquiries: () => fetchJson<ContactEnquiry[]>('/api/enquiries', undefined, INITIAL_ENQUIRIES),
  submitEnquiry: (data: { name: string; email?: string; phone: string; subject?: string; message: string }) =>
    fetchJson<{ success: boolean; enquiry: ContactEnquiry }>('/api/enquiries', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  updateEnquiryStatus: (enquiryId: string, status: string) =>
    fetchJson<ContactEnquiry[]>('/api/enquiries/update-status', {
      method: 'POST',
      body: JSON.stringify({ enquiryId, status })
    }),

  // Notifications, Announcements, Preferences, Devices, Delivery & Analytics
  getNotifications: (params?: { category?: string; unreadOnly?: boolean; search?: string; page?: number; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.category && params.category !== 'all') qs.append('category', params.category);
    if (params?.unreadOnly) qs.append('unreadOnly', 'true');
    if (params?.search) qs.append('search', params.search);
    if (params?.page) qs.append('page', String(params.page));
    if (params?.limit) qs.append('limit', String(params.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return fetchJson<AppNotification[]>(`/api/notifications${suffix}`, undefined, INITIAL_NOTIFICATIONS);
  },
  getNotificationCenter: (params?: { category?: string; unreadOnly?: boolean; search?: string; page?: number; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.category && params.category !== 'all') qs.append('category', params.category);
    if (params?.unreadOnly) qs.append('unreadOnly', 'true');
    if (params?.search) qs.append('search', params.search);
    if (params?.page) qs.append('page', String(params.page));
    if (params?.limit) qs.append('limit', String(params.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return fetchJson<{
      items: AppNotification[];
      total: number;
      unreadCount: number;
      page: number;
      limit: number;
      bannerNotices: AppNotification[];
    }>(`/api/notifications/center${suffix}`);
  },
  getNotificationById: (id: string) =>
    fetchJson<AppNotification>(`/api/notifications/${encodeURIComponent(id)}`),
  markNotificationsRead: (payload: {
    notificationId?: string;
    notificationIds?: string[];
    all?: boolean;
    read?: boolean;
    portal?: 'web' | 'mobile' | 'admin' | 'teacher';
  }) =>
    fetchJson<{ success: boolean; unreadCount: number; notifications: AppNotification[] }>('/api/notifications/mark-read', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  dismissNotification: (payload: {
    notificationId: string;
    dismissed?: boolean;
    portal?: 'web' | 'mobile' | 'admin' | 'teacher';
  }) =>
    fetchJson<{ success: boolean; unreadCount: number; notifications: AppNotification[] }>('/api/notifications/dismiss', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  syncNotificationBatch: (payload: {
    operations: { notificationId: string; action: 'mark_read' | 'mark_unread' | 'dismiss' }[];
    portal?: 'web' | 'mobile';
  }) =>
    fetchJson<{
      success: boolean;
      syncedIds: string[];
      unreadCount: number;
      notifications: AppNotification[];
    }>('/api/notifications/sync-batch', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  getAnnouncements: () => fetchJson<AppNotification[]>('/api/notifications', undefined, INITIAL_NOTIFICATIONS),
  saveNotification: (notif: Partial<AppNotification> & {
    category?: NotificationCategory;
    priority?: NotificationPriority;
    status?: NotificationStatus;
    channels?: NotificationChannel[];
    audience?: NotificationAudience;
  }) => fetchJson<AppNotification[]>('/api/notifications', { method: 'POST', body: JSON.stringify(notif) }),
  sendNotification: (notif: Partial<AppNotification>) =>
    fetchJson<AppNotification[]>('/api/notifications', { method: 'POST', body: JSON.stringify(notif) }),
  createAnnouncement: (notif: Partial<AppNotification>) =>
    fetchJson<AppNotification[]>('/api/notifications', { method: 'POST', body: JSON.stringify(notif) }),
  notificationWorkflow: (
    id: string,
    payload: {
      action: 'publish' | 'unpublish' | 'schedule' | 'cancel' | 'archive' | 'duplicate';
      scheduledAt?: string;
      expiresAt?: string;
      timezone?: string;
    }
  ) =>
    fetchJson<{ success: boolean; notification: AppNotification }>(
      `/api/notifications/${encodeURIComponent(id)}/workflow`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  previewNotificationAudience: (audience: NotificationAudience) =>
    fetchJson<{ count: number }>('/api/notifications/preview-audience', {
      method: 'POST',
      body: JSON.stringify({ audience })
    }),
  getNotificationDeliveries: (filters?: { notificationId?: string; channel?: string; status?: string }) => {
    const qs = new URLSearchParams();
    if (filters?.notificationId) qs.append('notificationId', filters.notificationId);
    if (filters?.channel && filters.channel !== 'all') qs.append('channel', filters.channel);
    if (filters?.status && filters.status !== 'all') qs.append('status', filters.status);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return fetchJson<NotificationDeliveryRecord[]>(`/api/notification-deliveries${suffix}`, undefined, []);
  },
  retryNotificationDelivery: (deliveryId: string) =>
    fetchJson<{ success: boolean; delivery: NotificationDeliveryRecord }>(
      `/api/notification-deliveries/${encodeURIComponent(deliveryId)}/retry`,
      { method: 'POST' }
    ),
  getNotificationPreferences: () =>
    fetchJson<NotificationPreferences>('/api/notification-preferences'),
  updateNotificationPreferences: (patch: Partial<NotificationPreferences>) =>
    fetchJson<NotificationPreferences>('/api/notification-preferences', {
      method: 'PUT',
      body: JSON.stringify(patch)
    }),
  getDevices: () =>
    fetchJson<{ devices: UserDeviceRegistration[]; pushConfigured: boolean; webPushConfigured: boolean }>('/api/devices'),
  registerDevice: (payload: {
    platform: 'android' | 'ios' | 'web';
    pushTokenRef: string;
    appVersion?: string;
    deviceLabel?: string;
  }) =>
    fetchJson<{ success: boolean; device: UserDeviceRegistration; pushConfigured: boolean }>('/api/devices/register', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  deactivateDevice: (deviceId: string, reason?: string) =>
    fetchJson<{ success: boolean; device: UserDeviceRegistration }>(
      `/api/devices/${encodeURIComponent(deviceId)}/deactivate`,
      { method: 'POST', body: JSON.stringify({ reason }) }
    ),
  getNotificationTemplates: () =>
    fetchJson<NotificationTemplate[]>('/api/notification-templates', undefined, []),
  saveNotificationTemplate: (tpl: Partial<NotificationTemplate>) =>
    fetchJson<NotificationTemplate[]>('/api/notification-templates', {
      method: 'POST',
      body: JSON.stringify(tpl)
    }),
  previewNotificationTemplate: (id: string, variables?: Record<string, string>) =>
    fetchJson<{
      validation: { valid: boolean; missingInEn: string[]; missingInBn: string[] };
      previewEn: { title: string; message: string };
      previewBn: { title: string; message: string };
    }>(`/api/notification-templates/${encodeURIComponent(id)}/preview`, {
      method: 'POST',
      body: JSON.stringify({ variables: variables || {} })
    }),
  getNotificationSettings: () =>
    fetchJson<{
      config: NotificationSystemConfig;
      providerReadiness: Record<string, { configured: boolean; mode: 'live' | 'unconfigured'; provider: string; requiredEnvVars?: string[] }>;
    }>('/api/notification-settings'),
  updateNotificationSettings: (patch: Partial<NotificationSystemConfig>) =>
    fetchJson<{
      config: NotificationSystemConfig;
      providerReadiness: Record<string, { configured: boolean; mode: 'live' | 'unconfigured'; provider: string; requiredEnvVars?: string[] }>;
    }>('/api/notification-settings', {
      method: 'PUT',
      body: JSON.stringify(patch)
    }),
  runNotificationScheduler: () =>
    fetchJson<{ success: boolean; publishedCount: number; expiredCount: number; remindersCreated: number; ranAt?: string }>(
      '/api/notifications/scheduler/run',
      { method: 'POST' }
    ),
  getNotificationAnalytics: () =>
    fetchJson<NotificationAnalyticsReport>('/api/notification-analytics'),

  // Practice Question Bank & Global Student Search
  getPracticeQuestions: (filters?: {
    programId?: string;
    classLevel?: string;
    subject?: string;
    chapter?: string;
    topic?: string;
    difficulty?: string;
    type?: string;
    examId?: string;
    search?: string;
  }) => {
    const qs = new URLSearchParams();
    if (filters?.programId) qs.append('programId', filters.programId);
    if (filters?.classLevel) qs.append('classLevel', filters.classLevel);
    if (filters?.subject) qs.append('subject', filters.subject);
    if (filters?.chapter) qs.append('chapter', filters.chapter);
    if (filters?.topic) qs.append('topic', filters.topic);
    if (filters?.difficulty) qs.append('difficulty', filters.difficulty);
    if (filters?.type) qs.append('type', filters.type);
    if (filters?.examId) qs.append('examId', filters.examId);
    if (filters?.search) qs.append('search', filters.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return fetchJson<PracticeQuestionItem[]>(`/api/practice/questions${suffix}`, undefined, []);
  },
  generatePracticeSet: (payload: {
    programId?: string;
    subject?: string;
    chapter?: string;
    topic?: string;
    difficulty?: string;
    type?: string;
    count?: number;
    mode?: PracticeMode;
  }) =>
    fetchJson<{ success: boolean; mode: PracticeMode; questions: PracticeQuestionItem[] }>('/api/practice/generate', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  getPracticeState: () => fetchJson<StudentPracticeState>('/api/practice/state'),
  togglePracticeBookmark: (questionId: string) =>
    fetchJson<{ success: boolean; state: StudentPracticeState }>('/api/practice/bookmark', {
      method: 'POST',
      body: JSON.stringify({ questionId })
    }),
  markPracticeExplanationViewed: (questionId: string) =>
    fetchJson<{ success: boolean; state: StudentPracticeState }>('/api/practice/explanation-viewed', {
      method: 'POST',
      body: JSON.stringify({ questionId })
    }),
  checkPracticeAnswer: (
    questionId: string,
    answer: unknown,
    opts?: { mode?: PracticeMode; timeSpentSeconds?: number; explanationViewed?: boolean }
  ) =>
    fetchJson<{
      success: boolean;
      isCorrect: boolean;
      correctAnswerLabel: string;
      explanationBn: string;
      explanationEn: string;
      solutionBn?: string;
      solutionEn?: string;
      state: StudentPracticeState;
    }>('/api/practice/check', {
      method: 'POST',
      body: JSON.stringify({ questionId, answer, ...opts })
    }),
  submitPracticeSet: (payload: {
    answers: Record<string, unknown>;
    mode?: PracticeMode;
    timeSpentSeconds?: number;
  }) =>
    fetchJson<{
      success: boolean;
      correctCount: number;
      incorrectCount: number;
      totalAnswered: number;
      results: {
        questionId: string;
        isCorrect: boolean;
        correctAnswerLabel: string;
        explanationBn: string;
        explanationEn: string;
        solutionBn?: string;
        solutionEn?: string;
      }[];
      state: StudentPracticeState;
    }>('/api/practice/submit-set', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  searchStudentContent: (q: string) =>
    fetchJson<StudentSearchResults>(`/api/student/search?q=${encodeURIComponent(q)}`),

  // Step 13: Physics Toolkit CMS, Calculator, Converter, Bookmarks, History & Sync
  getToolkitBundle: (params?: { subject?: string; includeDrafts?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.subject) qs.append('subject', params.subject);
    if (params?.includeDrafts) qs.append('includeDrafts', 'true');
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return fetchJson<ToolkitBundleResponse>(`/api/toolkit/bundle${suffix}`);
  },
  searchToolkit: (filters?: {
    q?: string;
    subject?: string;
    classLevel?: string;
    programId?: string;
    examTag?: string;
    chapter?: string;
    topic?: string;
    category?: string;
    difficulty?: string;
    itemType?: string;
    language?: string;
    includeDrafts?: boolean;
  }) => {
    const qs = new URLSearchParams();
    Object.entries(filters || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== 'all') qs.append(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return fetchJson<{
      total: number;
      results: {
        id: string;
        itemType: ToolkitItemType | 'calculator';
        subject: string;
        title: string;
        titleBn: string;
        chapter?: string;
        topic?: string;
        category?: string;
        subtitle?: string;
        status: ToolkitWorkflowStatus;
        accessScope: string;
      }[];
    }>(`/api/toolkit/search${suffix}`, undefined, { total: 0, results: [] });
  },
  getToolkitItem: <T = unknown>(itemType: ToolkitItemType | 'calculator', id: string) =>
    fetchJson<{ itemType: ToolkitItemType | 'calculator'; item: T }>(
      `/api/toolkit/item/${encodeURIComponent(itemType)}/${encodeURIComponent(id)}`
    ),
  calculatePhysics: (payload: {
    calculatorId: string;
    inputs: Record<string, { value: unknown; unit?: string }>;
    saveHistory?: boolean;
    platform?: 'web' | 'mobile';
  }) =>
    fetchJson<{
      success: boolean;
      error?: string;
      errorBn?: string;
      normalizedInputs: {
        id: string;
        label: string;
        rawValue: number;
        unit: string;
        baseValue: number;
        baseUnit: string;
      }[];
      outputs: {
        id: string;
        label: string;
        labelBn: string;
        symbol: string;
        value: number;
        formatted: string;
        unit: string;
        substitution: string;
      }[];
      assumptions: string;
      history?: ToolkitCalculatorHistoryEntry[];
    }>('/api/toolkit/calculate', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  convertPhysicsUnit: (payload: {
    categoryId: string;
    value: number | string;
    fromUnitId: string;
    toUnitId: string;
  }) =>
    fetchJson<{
      success: boolean;
      error?: string;
      errorBn?: string;
      inputValue?: number;
      outputValue?: number;
      formatted?: string;
      formulaNote?: string;
      fromSymbol?: string;
      toSymbol?: string;
    }>('/api/toolkit/convert', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  getToolkitBookmarks: () => fetchJson<ToolkitBookmark[]>('/api/toolkit/bookmarks', undefined, []),
  toggleToolkitBookmark: (payload: {
    itemType: ToolkitItemType;
    itemId: string;
    subject?: string;
    platform?: 'web' | 'mobile';
  }) =>
    fetchJson<{ success: boolean; bookmarked: boolean; bookmarks: ToolkitBookmark[] }>('/api/toolkit/bookmarks/toggle', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  recordToolkitViewed: (payload: {
    itemType: ToolkitItemType | 'calculator';
    itemId: string;
    title: string;
    titleBn?: string;
    subject?: string;
    chapter?: string;
    platform?: 'web' | 'mobile';
  }) =>
    fetchJson<{ success: boolean; recentlyViewed: ToolkitViewedEntry[] }>('/api/toolkit/viewed', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  saveToolkitCalculatorHistory: (payload: Omit<ToolkitCalculatorHistoryEntry, 'id' | 'userId' | 'createdAt'>) =>
    fetchJson<{ success: boolean; history: ToolkitCalculatorHistoryEntry[] }>('/api/toolkit/calculator-history', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  deleteToolkitCalculatorHistoryEntry: (id: string) =>
    fetchJson<{ success: boolean; history: ToolkitCalculatorHistoryEntry[] }>(
      `/api/toolkit/calculator-history/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
  clearToolkitCalculatorHistory: () =>
    fetchJson<{ success: boolean; history: ToolkitCalculatorHistoryEntry[] }>('/api/toolkit/calculator-history', {
      method: 'DELETE'
    }),
  syncToolkitBatch: (operations: Record<string, unknown>[]) =>
    fetchJson<{
      success: boolean;
      syncedCount: number;
      bookmarks: ToolkitBookmark[];
      recentlyViewed: ToolkitViewedEntry[];
      calculatorHistory: ToolkitCalculatorHistoryEntry[];
    }>('/api/toolkit/sync-batch', {
      method: 'POST',
      body: JSON.stringify({ operations })
    }),
  getToolkitVersions: (filters?: { entityType?: string; entityId?: string }) => {
    const qs = new URLSearchParams();
    if (filters?.entityType) qs.append('entityType', filters.entityType);
    if (filters?.entityId) qs.append('entityId', filters.entityId);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return fetchJson<ToolkitVersionRecord[]>(`/api/toolkit/versions${suffix}`, undefined, []);
  },
  updateToolkitConfig: (patch: Partial<ToolkitSystemConfig>) =>
    fetchJson<{ success: boolean; config: ToolkitSystemConfig }>('/api/toolkit/config', {
      method: 'PUT',
      body: JSON.stringify(patch)
    }),
  saveToolkitCategory: (payload: Partial<ToolkitCategory>) =>
    fetchJson<{ success: boolean; category: ToolkitCategory; categories: ToolkitCategory[] }>('/api/toolkit/categories', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  deleteToolkitCategory: (id: string) =>
    fetchJson<{ success: boolean; categories: ToolkitCategory[] }>(`/api/toolkit/categories/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    }),
  saveToolkitTag: (payload: Partial<ToolkitTag>) =>
    fetchJson<{ success: boolean; tag: ToolkitTag; tags: ToolkitTag[] }>('/api/toolkit/tags', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  deleteToolkitTag: (id: string) =>
    fetchJson<{ success: boolean; tags: ToolkitTag[] }>(`/api/toolkit/tags/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    }),
  saveToolkitFormula: (payload: Partial<ToolkitFormula>) =>
    fetchJson<{ success: boolean; formula: ToolkitFormula }>('/api/toolkit/formulas', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  saveToolkitCalculator: (payload: Partial<ToolkitCalculatorDef>) =>
    fetchJson<{ success: boolean; calculator: ToolkitCalculatorDef }>('/api/toolkit/calculators', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  saveToolkitConstant: (payload: Partial<ToolkitConstant>) =>
    fetchJson<{ success: boolean; constant: ToolkitConstant }>('/api/toolkit/constants', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  saveToolkitConcept: (payload: Partial<ToolkitConcept>) =>
    fetchJson<{ success: boolean; concept: ToolkitConcept }>('/api/toolkit/concepts', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  saveToolkitDiagram: (payload: Partial<ToolkitDiagram>) =>
    fetchJson<{ success: boolean; diagram: ToolkitDiagram }>('/api/toolkit/diagrams', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  saveToolkitRevisionCard: (payload: Partial<ToolkitRevisionCard>) =>
    fetchJson<{ success: boolean; revisionCard: ToolkitRevisionCard }>('/api/toolkit/revision-cards', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  saveToolkitUnitCategory: (payload: Partial<ToolkitUnitCategory>) =>
    fetchJson<{ success: boolean; unitCategory: ToolkitUnitCategory }>('/api/toolkit/unit-categories', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  toolkitWorkflowAction: (
    collection: 'formulas' | 'calculators' | 'constants' | 'concepts' | 'diagrams' | 'revision-cards' | 'unit-categories',
    payload: { id: string; status: ToolkitWorkflowStatus; reviewNotes?: string }
  ) =>
    fetchJson<{ success: boolean; item: unknown }>(`/api/toolkit/${collection}/workflow`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  toolkitBulkAction: (
    collection: 'formulas' | 'calculators' | 'constants' | 'concepts' | 'diagrams' | 'revision-cards' | 'unit-categories',
    payload: { ids: string[]; action: 'publish' | 'unpublish' | 'archive' | 'delete' }
  ) =>
    fetchJson<{ success: boolean; affectedCount: number }>(`/api/toolkit/${collection}/bulk`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  toolkitReorder: (
    collection: 'formulas' | 'calculators' | 'constants' | 'concepts' | 'diagrams' | 'revision-cards' | 'unit-categories',
    orderedIds: string[]
  ) =>
    fetchJson<{ success: boolean }>(`/api/toolkit/${collection}/reorder`, {
      method: 'POST',
      body: JSON.stringify({ orderedIds })
    }),
  toolkitDuplicate: (
    collection: 'formulas' | 'calculators' | 'constants' | 'concepts' | 'diagrams' | 'revision-cards' | 'unit-categories',
    id: string
  ) =>
    fetchJson<{ success: boolean; item: unknown }>(`/api/toolkit/${collection}/${encodeURIComponent(id)}/duplicate`, {
      method: 'POST'
    }),

  // Step 14: Centralized Localization & Multilingual Management
  getLocalizationBundle: (lang?: string) => {
    const qs = lang ? `?lang=${encodeURIComponent(lang)}` : '';
    return fetchJson<LocalizationBundleResponse>(`/api/localization/bundle${qs}`);
  },
  saveLanguagePreference: (payload: {
    preferredLanguage: string;
    fallbackLanguage?: string;
    sourcePortal?: 'web' | 'mobile' | 'teacher' | 'admin';
  }) =>
    fetchJson<{
      success: boolean;
      preferredLanguage: string;
      fallbackLanguage: string;
      languageUpdatedAt: string;
      authenticated: boolean;
    }>('/api/localization/preference', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  getAdminLocalizationDashboard: () =>
    fetchJson<AdminLocalizationDashboardResponse>('/api/admin/localization/dashboard'),
  saveLocalizationConfig: (payload: Partial<LocalizationSystemConfig>) =>
    fetchJson<{ success: boolean; config: LocalizationSystemConfig; languages: LocalizationLanguage[] }>(
      '/api/admin/localization/config',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  saveLocalizationLanguage: (payload: Partial<LocalizationLanguage>) =>
    fetchJson<{ success: boolean; languages: LocalizationLanguage[] }>(
      '/api/admin/localization/languages',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  toggleLocalizationLanguage: (code: string, active: boolean) =>
    fetchJson<{ success: boolean; language: LocalizationLanguage; languages: LocalizationLanguage[] }>(
      `/api/admin/localization/languages/${encodeURIComponent(code)}/toggle`,
      { method: 'POST', body: JSON.stringify({ active }) }
    ),
  saveUiTranslationKey: (payload: {
    key: string;
    namespace?: TranslationNamespace;
    values: Record<string, string>;
    statuses?: Record<string, TranslationStatus>;
    description?: string;
  }) =>
    fetchJson<{ success: boolean; record: UiTranslationRecord }>('/api/admin/localization/ui-keys', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  saveContentTranslation: (payload: {
    entityType: LocalizableEntityType;
    entityId: string;
    entityTitle?: string;
    language: string;
    field: string;
    value: string;
    status: TranslationStatus;
    reviewNotes?: string;
    changeSummary?: string;
  }) =>
    fetchJson<{ success: boolean; record: ContentTranslationRecord; coverage: LocalizationCoverageReport }>(
      '/api/admin/localization/content',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  bulkUpdateContentTranslationStatus: (ids: string[], status: TranslationStatus) =>
    fetchJson<{ success: boolean; updatedCount: number; coverage: LocalizationCoverageReport }>(
      '/api/admin/localization/bulk-status',
      { method: 'POST', body: JSON.stringify({ ids, status }) }
    ),
  saveGlossaryEntry: (payload: Partial<TerminologyGlossaryEntry>) =>
    fetchJson<{ success: boolean; glossary: TerminologyGlossaryEntry[] }>('/api/admin/localization/glossary', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  deleteGlossaryEntry: (id: string) =>
    fetchJson<{ success: boolean; glossary: TerminologyGlossaryEntry[] }>(
      `/api/admin/localization/glossary/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
  exportLocalizationJson: () =>
    fetchJson<Record<string, unknown>>('/api/admin/localization/export?format=json'),
  exportLocalizationCsvText: async (): Promise<string> => {
    const token = getAuthToken();
    const res = await fetch('/api/admin/localization/export?format=csv', {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (!res.ok) throw new Error('Failed to export translations CSV');
    return res.text();
  },
  importLocalizationRows: (rows: unknown[]) =>
    fetchJson<{
      success: boolean;
      accepted: number;
      rejected: Array<{ index: number; key?: string; reason: string }>;
      coverage: LocalizationCoverageReport;
    }>('/api/admin/localization/import', {
      method: 'POST',
      body: JSON.stringify({ rows })
    }),

  // Step 15: Centralized Website CMS, Page Builder, Revisions, Navigation, Footer & SEO
  getCmsPublicBundle: () => fetchJson<CmsPublicBundle>('/api/cms/public'),
  getCmsPageBySlug: (slug: string, previewToken?: string) => {
    const qs = previewToken ? `?previewToken=${encodeURIComponent(previewToken)}` : '';
    return fetchJson<CmsPage & { isPreview?: boolean }>(`/api/cms/pages/${encodeURIComponent(slug)}${qs}`);
  },
  resolveCmsRedirect: (path: string) =>
    fetchJson<{ matched: boolean; fromPath?: string; toPath?: string; statusCode?: 301 | 302 }>(
      `/api/cms/redirects/resolve?path=${encodeURIComponent(path)}`
    ),
  getAdminCmsPages: () => fetchJson<CmsPage[]>('/api/admin/cms/pages', undefined, []),
  saveAdminCmsPage: (payload: Partial<CmsPage> & { changeSummary?: string }) =>
    fetchJson<{ page: CmsPage; pages: CmsPage[] }>('/api/admin/cms/pages', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  cmsPageWorkflow: (
    pageId: string,
    payload: { action: CmsScheduleAction; scheduledAt?: string; unpublishAt?: string }
  ) =>
    fetchJson<{ page: CmsPage; pages: CmsPage[] }>(`/api/admin/cms/pages/${encodeURIComponent(pageId)}/workflow`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  duplicateAdminCmsPage: (pageId: string) =>
    fetchJson<{ page: CmsPage; pages: CmsPage[] }>(`/api/admin/cms/pages/${encodeURIComponent(pageId)}/duplicate`, {
      method: 'POST'
    }),
  deleteAdminCmsPage: (pageId: string) =>
    fetchJson<{ success: boolean; pages: CmsPage[] }>(`/api/admin/cms/pages/${encodeURIComponent(pageId)}`, {
      method: 'DELETE'
    }),
  getAdminCmsPageRevisions: (pageId: string) =>
    fetchJson<CmsPageRevision[]>(`/api/admin/cms/pages/${encodeURIComponent(pageId)}/revisions`, undefined, []),
  restoreAdminCmsPageRevision: (pageId: string, revisionId: string) =>
    fetchJson<{ page: CmsPage; pages: CmsPage[] }>(`/api/admin/cms/pages/${encodeURIComponent(pageId)}/restore`, {
      method: 'POST',
      body: JSON.stringify({ revisionId })
    }),
  createCmsPreviewToken: (pageIdOrSlug: string) =>
    fetchJson<{ token: string; expiresInSeconds: number }>('/api/admin/cms/preview-token', {
      method: 'POST',
      body: JSON.stringify({ pageIdOrSlug })
    }),
  saveCmsNavigation: (items: CmsNavItem[]) =>
    fetchJson<{ navigationMenu: CmsNavItem[] }>('/api/admin/cms/navigation', {
      method: 'PUT',
      body: JSON.stringify({ items })
    }),
  saveCmsFooter: (footerConfig: CmsFooterConfig) =>
    fetchJson<{ footerConfig: CmsFooterConfig }>('/api/admin/cms/footer', {
      method: 'PUT',
      body: JSON.stringify({ footerConfig })
    }),
  saveCmsSections: (sections: CmsHomepageSectionConfig[]) =>
    fetchJson<{ sections: CmsHomepageSectionConfig[] }>('/api/admin/cms/sections', {
      method: 'PUT',
      body: JSON.stringify({ sections })
    }),
  getAdminCmsFaculty: () =>
    fetchJson<
      Array<
        PublicFacultyCard & {
          assignedCourseIds?: string[];
          assignedBatchIds?: string[];
        }
      >
    >('/api/admin/cms/faculty', undefined, []),
  saveAdminCmsFaculty: (payload: Partial<PublicFacultyCard> & { id: string }) =>
    fetchJson<{ faculty: PublicFacultyCard[] }>('/api/admin/cms/faculty', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  getAdminCmsRedirects: () => fetchJson<CmsRedirectRule[]>('/api/admin/cms/redirects', undefined, []),
  saveAdminCmsRedirect: (payload: Partial<CmsRedirectRule>) =>
    fetchJson<CmsRedirectRule[]>('/api/admin/cms/redirects', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  deleteAdminCmsRedirect: (id: string) =>
    fetchJson<CmsRedirectRule[]>(`/api/admin/cms/redirects/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    }),
  saveCmsRobotsConfig: (payload: Partial<RobotsConfig>) =>
    fetchJson<{ robotsConfig: RobotsConfig }>('/api/admin/cms/robots', {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),
  saveCmsAnalyticsConfig: (payload: Partial<WebsiteAnalyticsConfig>) =>
    fetchJson<{ analyticsConfig: WebsiteAnalyticsConfig }>('/api/admin/cms/analytics', {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),
  getAdminSeoDiagnostics: () => fetchJson<SeoDiagnosticsReport>('/api/admin/cms/seo-diagnostics'),
  getAdminCmsMedia: () => fetchJson<UploadedAsset[]>('/api/admin/cms/media', undefined, []),
  updateAdminCmsMediaMeta: (
    id: string,
    payload: { altText?: string; altTextBn?: string; caption?: string; category?: UploadedAsset['category'] }
  ) =>
    fetchJson<{ asset: UploadedAsset }>(`/api/admin/cms/media/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),

  // Audit Logs & System Integration Readiness
  getAuditLogs: () => fetchJson<AuditLog[]>('/api/audit-logs', undefined, INITIAL_AUDIT_LOGS),
  getIntegrationReadiness: () =>
    fetchJson<{
      items: {
        key: string;
        name: string;
        category: string;
        configured: boolean;
        mode: 'live' | 'foundation_local' | 'unconfigured';
        requiredEnvVars: string[];
        notes: string;
      }[];
      securityNotice: string;
    }>('/api/system/integrations')
};
