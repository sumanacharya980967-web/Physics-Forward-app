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
  TeacherPerformanceReport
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
  updateCmsWorkflow: (target: 'website' | 'mobile', status: 'draft' | 'published' | 'archived', scheduledAt?: string) =>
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
  logout: () =>
    fetchJson<{ success: boolean }>('/api/auth/logout', { method: 'POST' }),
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
  getLiveClasses: () => fetchJson<LiveClass[]>('/api/live-classes', undefined, INITIAL_LIVE_CLASSES),
  addLiveClass: (live: Partial<LiveClass>) =>
    fetchJson<LiveClass[]>('/api/live-classes', { method: 'POST', body: JSON.stringify(live) }),
  createLiveClass: (live: Partial<LiveClass>) =>
    fetchJson<LiveClass[]>('/api/live-classes', { method: 'POST', body: JSON.stringify(live) }),
  attachLiveClassRecording: (
    liveClassId: string,
    data: { videoUrl: string; title?: string; titleBn?: string; durationMinutes?: number; summaryBn?: string; courseId?: string }
  ) =>
    fetchJson<{ success: boolean; liveClass: LiveClass; recording: RecordedClass; liveClasses: LiveClass[] }>(
      `/api/live-classes/${encodeURIComponent(liveClassId)}/attach-recording`,
      { method: 'POST', body: JSON.stringify(data) }
    ),
  deleteLiveClass: (liveId: string) =>
    fetchJson<LiveClass[]>(`/api/live-classes/${liveId}`, { method: 'DELETE' }),

  getRecordedClasses: () => fetchJson<RecordedClass[]>('/api/recorded-classes', undefined, INITIAL_RECORDED_CLASSES),
  addRecordedClass: (rec: Partial<RecordedClass>) =>
    fetchJson<RecordedClass[]>('/api/recorded-classes', { method: 'POST', body: JSON.stringify(rec) }),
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
  getSignedContentUrl: (params: { type: 'lesson' | 'recording' | 'material' | 'asset'; id: string; courseId?: string }) => {
    const qs = new URLSearchParams({ type: params.type, id: params.id });
    if (params.courseId) qs.append('courseId', params.courseId);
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
    completed?: boolean;
    positionSeconds?: number;
    lessonTitle?: string;
    platform?: 'web' | 'mobile';
    bookmarkAction?: 'add' | 'remove';
    bookmark?: Partial<ProgressBookmark>;
    lessonNote?: { lessonId: string; text: string };
  }) =>
    fetchJson<StudentProgress>('/api/progress', { method: 'POST', body: JSON.stringify(payload) }),

  // Exams
  getExams: () => fetchJson<Exam[]>('/api/exams', undefined, INITIAL_EXAMS),
  startExam: (examId: string) =>
    fetchJson<{ success: boolean; session: ExamSession; exam: Exam; remainingSeconds: number }>(
      `/api/exams/${encodeURIComponent(examId)}/start`,
      { method: 'POST' }
    ),
  saveExamState: (examId: string, answers: Record<string, unknown>, markedForReview: Record<string, boolean>) =>
    fetchJson<{ success: boolean; remainingSeconds: number }>(
      `/api/exams/${encodeURIComponent(examId)}/save-state`,
      { method: 'POST', body: JSON.stringify({ answers, markedForReview }) }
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
  submitExam: (data: { examId: string; studentId: string; studentName: string; answers: Record<string, unknown> }) =>
    fetchJson<{ success: boolean; attempt: ExamAttempt; questionsWithSolutions?: Question[] }>('/api/exams/submit', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  getExamAttempts: (studentId: string) => fetchJson<ExamAttempt[]>(`/api/exam-attempts/${studentId}`, undefined, []),
  getAllExamAttempts: (examId?: string, studentId?: string) => {
    const params = new URLSearchParams();
    if (examId) params.append('examId', examId);
    if (studentId) params.append('studentId', studentId);
    const queryString = params.toString() ? `?${params.toString()}` : '';
    return fetchJson<ExamAttempt[]>(`/api/exam-attempts${queryString}`, undefined, []);
  },

  // Assignments
  getAssignments: () => fetchJson<Assignment[]>('/api/assignments', undefined, INITIAL_ASSIGNMENTS),
  saveAssignment: (asg: Partial<Assignment>) =>
    fetchJson<Assignment[]>('/api/assignments', { method: 'POST', body: JSON.stringify(asg) }),
  deleteAssignment: (id: string) =>
    fetchJson<Assignment[]>(`/api/assignments/${id}`, { method: 'DELETE' }),
  getAssignmentSubmissions: () => fetchJson<AssignmentSubmission[]>('/api/assignments/submissions', undefined, []),
  submitAssignment: (data: Record<string, unknown>) =>
    fetchJson<{ success: boolean; submission: AssignmentSubmission }>('/api/assignments/submit', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  gradeAssignment: (data: { submissionId: string; marksAwarded: number; feedback?: string }) =>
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

  // Coupons & Orders & Refunds
  getCoupons: () => fetchJson<Coupon[]>('/api/coupons', undefined, []),
  saveCoupon: (coupon: Partial<Coupon>) =>
    fetchJson<Coupon[]>('/api/coupons', { method: 'POST', body: JSON.stringify(coupon) }),
  deleteCoupon: (code: string) =>
    fetchJson<Coupon[]>(`/api/coupons/${encodeURIComponent(code)}`, { method: 'DELETE' }),
  validateCoupon: (code: string) =>
    fetchJson<{ valid: boolean; coupon?: Coupon; message?: string }>('/api/coupons/validate', {
      method: 'POST',
      body: JSON.stringify({ code })
    }),

  getOrders: () => fetchJson<PaymentOrder[]>('/api/orders', undefined, INITIAL_ORDERS),
  checkoutCourse: (data: Record<string, unknown>) =>
    fetchJson<{
      success: boolean;
      gatewayConfigured?: boolean;
      requiresVerification?: boolean;
      order: PaymentOrder;
    }>('/api/orders/checkout', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  createOrder: (data: Record<string, unknown>) =>
    fetchJson<{
      success: boolean;
      gatewayConfigured?: boolean;
      requiresVerification?: boolean;
      order: PaymentOrder;
    }>('/api/orders/checkout', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  verifyOrder: (orderId: string, transactionId?: string) =>
    fetchJson<{ success: boolean; order: PaymentOrder; orders: PaymentOrder[] }>(`/api/orders/${orderId}/verify`, {
      method: 'POST',
      body: JSON.stringify({ transactionId })
    }),
  refundOrder: (orderId: string, reason: string) =>
    fetchJson<{ success: boolean; order: PaymentOrder; orders: PaymentOrder[] }>(`/api/orders/${orderId}/refund`, {
      method: 'POST',
      body: JSON.stringify({ reason })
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

  // Notifications
  getNotifications: () => fetchJson<AppNotification[]>('/api/notifications', undefined, INITIAL_NOTIFICATIONS),
  markNotificationsRead: (payload: { notificationId?: string; all?: boolean }) =>
    fetchJson<{ success: boolean; notifications: AppNotification[] }>('/api/notifications/mark-read', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  getAnnouncements: () => fetchJson<AppNotification[]>('/api/notifications', undefined, INITIAL_NOTIFICATIONS),
  sendNotification: (notif: Partial<AppNotification>) =>
    fetchJson<AppNotification[]>('/api/notifications', { method: 'POST', body: JSON.stringify(notif) }),
  createAnnouncement: (notif: Partial<AppNotification>) =>
    fetchJson<AppNotification[]>('/api/notifications', { method: 'POST', body: JSON.stringify(notif) }),

  // Practice Question Bank & Global Student Search
  getPracticeQuestions: (filters?: {
    programId?: string;
    classLevel?: string;
    subject?: string;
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
    if (filters?.topic) qs.append('topic', filters.topic);
    if (filters?.difficulty) qs.append('difficulty', filters.difficulty);
    if (filters?.type) qs.append('type', filters.type);
    if (filters?.examId) qs.append('examId', filters.examId);
    if (filters?.search) qs.append('search', filters.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return fetchJson<PracticeQuestionItem[]>(`/api/practice/questions${suffix}`, undefined, []);
  },
  getPracticeState: () => fetchJson<StudentPracticeState>('/api/practice/state'),
  togglePracticeBookmark: (questionId: string) =>
    fetchJson<{ success: boolean; state: StudentPracticeState }>('/api/practice/bookmark', {
      method: 'POST',
      body: JSON.stringify({ questionId })
    }),
  checkPracticeAnswer: (questionId: string, answer: unknown) =>
    fetchJson<{
      success: boolean;
      isCorrect: boolean;
      correctAnswerLabel: string;
      explanationBn: string;
      explanationEn: string;
      state: StudentPracticeState;
    }>('/api/practice/check', {
      method: 'POST',
      body: JSON.stringify({ questionId, answer })
    }),
  searchStudentContent: (q: string) =>
    fetchJson<StudentSearchResults>(`/api/student/search?q=${encodeURIComponent(q)}`),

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
