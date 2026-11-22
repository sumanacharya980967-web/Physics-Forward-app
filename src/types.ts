export type Language = 'bn' | 'en';

export type PublicationStatus = 'draft' | 'published' | 'unpublished' | 'archived';

export type AccessRule = 'public' | 'preview' | 'enrolled' | 'batch' | 'course' | 'program';

export type UserRole =
  | 'student'
  | 'teacher'
  | 'admin'
  | 'super_admin'
  | 'academic_admin'
  | 'finance_admin'
  | 'content_manager'
  | 'support_staff';

export type AccountStatus = 'active' | 'suspended' | 'disabled' | 'pending_verification';

export interface UserSession {
  id: string;
  userId: string;
  role: UserRole;
  portal: 'student_web' | 'student_app' | 'teacher_portal' | 'admin_portal';
  deviceLabel: string;
  ipAddress: string;
  mfaVerified?: boolean;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: number;
  revoked?: boolean;
  revokedReason?: string;
  isCurrent?: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  accountStatus?: AccountStatus;
  emailVerified?: boolean;
  boardId?: string;
  mediumId?: string;
  classId?: string;
  school?: string;
  city?: string;
  dob?: string;
  avatar?: string;
  currentBatchId?: string;
  currentBatchName?: string;
  enrolledCourseIds: string[];
  enrolledProgramIds?: string[];
  active: boolean;
  createdAt: string;
  mfaEnabled?: boolean;
  failedLoginAttempts?: number;
  lockedUntil?: string;
  // Teacher / Faculty / Admin specific fields
  qualification?: string;
  experience?: string;
  bio?: string;
  bioBn?: string;
  assignedSubjectNames?: string[];
  assignedSubjectIds?: string[];
  assignedProgramIds?: string[];
  assignedChapterIds?: string[];
  assignedBatchIds?: string[];
  assignedBatchNames?: string[];
  assignedCourseIds?: string[];
  assignedCourseNames?: string[];
  permissions?: string[];
  teachingSchedule?: string;
  // Student metrics
  attendanceRate?: number;
  examAttemptsCount?: number;
  lastActive?: string;
}

export interface Program {
  id: string;
  code: string;
  name: string;
  nameBn: string;
  tagline: string;
  taglineBn: string;
  description: string;
  descriptionBn: string;
  subject: string;
  subjectIds?: string[];
  subjects?: string[];
  category: 'competitive' | 'foundation' | 'school' | 'other';
  active: boolean;
  archived?: boolean;
  order: number;
  badge?: string;
  badgeBn?: string;
  accentColor?: string;
  icon?: string;
  imageUrl?: string;
  bannerUrl?: string;
  thumbnailUrl?: string;
  duration?: string;
  basePrice?: number;
  flowPath: string;
  eligibility?: string;
  eligibilityBn?: string;
  displayOnWebsite?: boolean;
  displayOnApp?: boolean;
  features: string[];
  featuresBn: string[];
  includedItems: string[];
  includedItemsBn: string[];
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string;
  updatedBy?: string;
}

export interface Board {
  id: string;
  code: string;
  name: string;
  nameBn: string;
  active: boolean;
  archived?: boolean;
  order?: number;
  logoUrl?: string;
  description: string;
  createdAt?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface Medium {
  id: string;
  code: string;
  name: string;
  nameBn: string;
  active?: boolean;
  archived?: boolean;
  order?: number;
  createdAt?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ClassLevel {
  id: string;
  code: string;
  name: string;
  nameBn: string;
  boardId: string;
  active?: boolean;
  archived?: boolean;
  order?: number;
  createdAt?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  nameBn: string;
  icon: string;
  description: string;
  descriptionBn: string;
  active: boolean;
  archived?: boolean;
  order?: number;
  createdAt?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface AcademicTopic {
  id: string;
  courseId?: string;
  chapterId?: string;
  subjectId?: string;
  classId?: string;
  chapterTitle: string;
  chapterTitleBn: string;
  title: string;
  titleBn: string;
  description?: string;
  descriptionBn?: string;
  moduleType: 'chapter' | 'topic' | 'module' | 'assessment';
  difficulty?: 'easy' | 'medium' | 'hard';
  durationMinutes?: number;
  order: number;
  active: boolean;
  archived?: boolean;
  publicationStatus?: PublicationStatus;
  relatedLessonIds?: string[];
  relatedMaterialIds?: string[];
  relatedQuestionIds?: string[];
  createdAt?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface Lesson {
  id: string;
  title: string;
  titleBn: string;
  description?: string;
  descriptionBn?: string;
  chapterId?: string;
  topicId?: string;
  teacherId?: string;
  teacherName?: string;
  duration: string;
  videoDurationSeconds?: number;
  videoUrl?: string;
  videoAssetId?: string;
  isFreePreview?: boolean;
  hasNotes?: boolean;
  notes?: string;
  notesBn?: string;
  materialIds?: string[];
  imageUrls?: string[];
  formulaRefs?: string[];
  questionIds?: string[];
  assignmentId?: string;
  relatedLessonIds?: string[];
  publicationStatus?: PublicationStatus;
  order?: number;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Chapter {
  id: string;
  title: string;
  titleBn: string;
  description?: string;
  descriptionBn?: string;
  thumbnailUrl?: string;
  publicationStatus?: PublicationStatus;
  estimatedMinutes?: number;
  order: number;
  lessons: Lesson[];
  createdBy?: string;
  updatedBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Course {
  id: string;
  programId?: string;
  title: string;
  titleBn: string;
  shortDescription?: string;
  shortDescriptionBn?: string;
  description: string;
  descriptionBn: string;
  subjectId: string;
  subject?: string;
  boardId: string;
  classId: string;
  mediumId: string;
  courseType?: 'live' | 'recorded' | 'hybrid' | 'test_series';
  enrollmentRule?: 'open' | 'paid' | 'batch_only' | 'invite_only';
  price: number;
  originalPrice: number;
  discountPrice?: number;
  isFree?: boolean;
  banner?: string;
  duration: string;
  totalLessons?: number;
  totalHours?: number;
  rating?: number;
  facultyName?: string;
  facultyDesignation?: string;
  facultyImage?: string;
  published: boolean;
  featured?: boolean;
  archived?: boolean;
  order?: number;
  displayOnWebsite?: boolean;
  displayOnApp?: boolean;
  status?: PublicationStatus;
  publicationStatus?: PublicationStatus;
  previewContent?: string;
  previewContentBn?: string;
  revisionsCount?: number;
  enrollmentOpen?: boolean;
  assignedTeacherId?: string;
  thumbnail?: string;
  syllabus: Chapter[];
  featuresBn?: string[];
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string;
  updatedBy?: string;
}

export type BatchWorkflowStatus = 'draft' | 'published' | 'active' | 'completed' | 'archived';

export interface Batch {
  id: string;
  programId?: string;
  boardId?: string;
  classId?: string;
  mediumId?: string;
  name: string;
  nameBn: string;
  courseId: string;
  courseIds?: string[];
  subjectIds?: string[];
  teacherId?: string;
  teacherIds?: string[];
  teacherName: string;
  studentIds?: string[];
  startDate: string;
  endDate: string;
  schedule: string;
  scheduleBn: string;
  classTiming?: string;
  capacity: number;
  enrolledCount: number;
  status: 'upcoming' | 'ongoing' | 'completed';
  workflowStatus?: BatchWorkflowStatus;
  order?: number;
  archived?: boolean;
  price?: number;
  enrollmentOpen?: boolean;
  enrollmentRule?: string;
  bannerUrl?: string;
  meetUrl?: string;
  description?: string;
  announcement?: string;
  createdAt?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface LiveClass {
  id: string;
  programId?: string;
  courseId?: string;
  batchId: string;
  topicId?: string;
  teacherId?: string;
  title: string;
  titleBn: string;
  teacherName: string;
  subject: string;
  chapter: string;
  chapterBn: string;
  topic?: string;
  scheduledAt: string;
  durationMinutes: number;
  provider?: 'google_meet' | 'zoom' | 'youtube_live' | 'custom';
  meetUrl: string;
  meetingPasscode?: string;
  joinNotes?: string;
  reminderEnabled?: boolean;
  reminderMinutesBefore?: number;
  status: 'upcoming' | 'live' | 'completed';
  recordingAvailable?: boolean;
  recordingUrl?: string;
  recordingId?: string;
  visibility?: 'enrolled' | 'public';
  createdAt?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface RecordedClass {
  id: string;
  programId?: string;
  batchId?: string;
  courseId?: string;
  title: string;
  titleBn: string;
  subject: string;
  chapter: string;
  chapterBn: string;
  durationMinutes: number;
  videoUrl: string;
  assetId?: string;
  thumbnail: string;
  views: number;
  notesAvailable: boolean;
  summaryBn: string;
  isFreePreview?: boolean;
  accessRule?: AccessRule;
}

export type MaterialCategory =
  | 'notes'
  | 'formula_sheet'
  | 'pyq'
  | 'worksheet'
  | 'revision'
  | 'question_paper'
  | 'image'
  | 'document'
  | 'other';

export interface StudyMaterial {
  id: string;
  programId?: string;
  courseId?: string;
  chapterId?: string;
  topicId?: string;
  lessonId?: string;
  batchId?: string;
  title: string;
  titleBn: string;
  category: MaterialCategory;
  subject: string;
  classLevel: string;
  chapter: string;
  chapterBn: string;
  language: 'bn' | 'en' | 'both';
  fileSize: string;
  downloadUrl: string;
  assetId?: string;
  accessRule?: AccessRule;
  publicationStatus?: PublicationStatus;
  downloadCount: number;
  createdAt: string;
  pages: number;
  published?: boolean;
  archived?: boolean;
  createdBy?: string;
  updatedBy?: string;
  updatedAt?: string;
}

export interface QuestionOption {
  id: string;
  text: string;
  textBn: string;
}

export type QuestionType = 'mcq' | 'multiple_select' | 'numerical' | 'true_false' | 'short_answer';

export interface Question {
  id: string;
  examId?: string;
  questionText: string;
  questionTextBn: string;
  type: QuestionType;
  options?: QuestionOption[];
  correctOptionId?: string;
  correctOptionIds?: string[];
  numericalAnswer?: number;
  tolerance?: number;
  trueFalseAnswer?: boolean;
  acceptableAnswers?: string[];
  explanationBn: string;
  explanationEn: string;
  marks: number;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface Exam {
  id: string;
  programId?: string;
  courseId?: string;
  title: string;
  titleBn: string;
  subject: string;
  classLevel: string;
  board: string;
  durationMinutes: number;
  totalMarks: number;
  passMarks: number;
  negativeMarking: number;
  maxAttempts?: number;
  randomizeQuestions?: boolean;
  scheduledStart: string;
  scheduledEnd: string;
  status: 'upcoming' | 'active' | 'completed';
  archived?: boolean;
  questions: Question[];
  instructionsBn: string[];
  instructionsEn: string[];
}

export interface ExamAttempt {
  id: string;
  examId: string;
  examTitle: string;
  studentId: string;
  studentName: string;
  startedAt: string;
  submittedAt: string;
  timeTakenSeconds?: number;
  score: number;
  totalMarks: number;
  percentage: number;
  passed: boolean;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  answers: Record<string, string | number | boolean | string[]>;
  topicPerformance: { topic: string; score: number; total: number }[];
}

export interface ExamSession {
  id: string;
  examId: string;
  studentId: string;
  startedAt: string;
  expiresAt: number;
  answers: Record<string, string | number | boolean | string[]>;
  markedForReview: Record<string, boolean>;
  submittedAt?: string;
}

export interface PracticeQuestionItem extends Question {
  programId?: string;
  classLevel: string;
  subject: string;
  examTitle: string;
}

export interface PracticeHistoryEntry {
  id: string;
  questionId: string;
  questionText: string;
  topic: string;
  subject: string;
  difficulty: 'easy' | 'medium' | 'hard';
  isCorrect: boolean;
  givenAnswer: string | number | boolean | string[];
  attemptedAt: string;
}

export interface StudentPracticeState {
  studentId: string;
  bookmarkedQuestionIds: string[];
  mistakeQuestionIds: string[];
  history: PracticeHistoryEntry[];
}

export interface PublicFacultyCard {
  id: string;
  name: string;
  avatar?: string;
  qualification?: string;
  experience?: string;
  bio?: string;
  bioBn?: string;
  assignedSubjectNames?: string[];
  teachingSchedule?: string;
  roleTitle?: string;
}

export interface StudentSearchResults {
  query: string;
  programs?: { id: string; code: string; name: string; nameBn: string; subject: string }[];
  courses: { id: string; title: string; titleBn: string; subject: string; programId?: string; enrolled: boolean }[];
  chapters: { id: string; courseId: string; courseTitle: string; title: string; titleBn: string }[];
  lessons: { id: string; courseId: string; courseTitle: string; chapterTitle: string; title: string; titleBn: string; duration: string; unlocked: boolean }[];
  videos: { id: string; title: string; titleBn: string; subject: string; chapter: string; durationMinutes: number; courseId?: string }[];
  materials: { id: string; title: string; titleBn: string; subject: string; chapter: string; category: string; fileSize: string }[];
  exams: { id: string; title: string; titleBn: string; subject: string; durationMinutes: number; totalMarks: number }[];
  questions: { id: string; examId: string; questionText: string; questionTextBn: string; topic: string; subject: string; difficulty: string }[];
  announcements?: { id: string; title: string; titleBn: string; type: string; createdAt: string }[];
}

export interface AssignmentQuestion {
  id: string;
  prompt: string;
  promptBn?: string;
  marks?: number;
}

export interface Assignment {
  id: string;
  batchId: string;
  programId?: string;
  courseId?: string;
  lessonId?: string;
  teacherId?: string;
  createdBy?: string;
  title: string;
  titleBn: string;
  description: string;
  descriptionBn: string;
  instructions?: string;
  instructionsBn?: string;
  questions?: AssignmentQuestion[];
  attachments?: { name: string; url: string }[];
  submissionRule?: 'file_or_text' | 'file_only' | 'text_only' | 'allow_late';
  subject: string;
  deadline: string;
  totalMarks: number;
  status: 'open' | 'closed';
  archived?: boolean;
  attachmentUrl?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AssignmentSubmission {
  id: string;
  assignmentId: string;
  assignmentTitle: string;
  studentId: string;
  studentName: string;
  submittedAt: string;
  fileName: string;
  fileUrl?: string;
  notes: string;
  marksAwarded?: number;
  feedback?: string;
  gradedBy?: string;
  gradedByName?: string;
  gradedAt?: string;
  status: 'submitted' | 'graded';
}

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';

export interface AttendanceEntry {
  studentId: string;
  studentName: string;
  status: AttendanceStatus;
  remarks?: string;
}

export interface AttendanceRecord {
  id: string;
  batchId: string;
  batchName?: string;
  courseId?: string;
  liveClassId?: string;
  date: string;
  topic?: string;
  markedBy: string;
  markedByName: string;
  entries: AttendanceEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface StudentAttendanceSummary {
  studentId?: string;
  totalSessions: number;
  presentCount: number;
  lateCount: number;
  absentCount: number;
  excusedCount: number;
  attendanceRate: number | null;
  recentRecords?: {
    recordId: string;
    batchId: string;
    batchName?: string;
    date: string;
    topic?: string;
    status: AttendanceStatus;
    remarks?: string;
  }[];
}

export interface TeacherDashboardData {
  teacherId: string;
  courses: Course[];
  batches: Batch[];
  todaysClasses: LiveClass[];
  upcomingLiveClasses: LiveClass[];
  pendingAssignments: Assignment[];
  ungradedSubmissions: AssignmentSubmission[];
  upcomingExams: Exam[];
  studentActivity: {
    studentId: string;
    studentName: string;
    batchName?: string;
    attendanceRate?: number;
    lastActive?: string;
    avgExamScore: number | null;
    lessonsCompleted: number;
  }[];
  recentAnnouncements: AppNotification[];
  pendingDoubtsCount: number;
  totalStudentsInScope: number;
  totalLessonsInScope: number;
}

export interface TeacherStudentPerformanceItem {
  studentId: string;
  studentName: string;
  batchId?: string;
  batchName?: string;
  completedLessons: number;
  totalLessons: number;
  courseProgressPercent: number;
  examAttemptsCount: number;
  avgExamScore: number | null;
  assignmentsSubmitted: number;
  assignmentsTotal: number;
  attendanceRate: number | null;
  topicMastery: { topic: string; percentage: number }[];
}

export interface TeacherPerformanceReport {
  teacherId: string;
  students: TeacherStudentPerformanceItem[];
  batchComparisons: {
    batchId: string;
    batchName: string;
    studentCount: number;
    avgExamScore: number | null;
    avgAttendanceRate: number | null;
    avgCourseProgress: number;
  }[];
}

export type EnrollmentStatus = 'active' | 'pending' | 'expired' | 'cancelled' | 'completed';

export interface Enrollment {
  id: string;
  studentId: string;
  studentName?: string;
  courseId: string;
  courseTitle?: string;
  programId?: string;
  batchId?: string;
  status: EnrollmentStatus;
  enrolledAt: string;
  expiresAt?: string;
  completedAt?: string;
  sourceOrderId?: string;
  notes?: string;
  updatedBy?: string;
  updatedAt?: string;
}

export interface ContentRevision {
  id: string;
  entityType: 'course' | 'chapter' | 'topic' | 'lesson' | 'material';
  entityId: string;
  version: number;
  label: string;
  snapshot: Record<string, unknown>;
  modifiedBy: string;
  modifiedByName: string;
  createdAt: string;
}

export interface ProgressBookmark {
  id: string;
  itemType: 'lesson' | 'recording' | 'material';
  itemId: string;
  courseId?: string;
  title?: string;
  timestampSeconds?: number;
  createdAt: string;
}

export interface LearningHistoryEntry {
  itemType: 'lesson' | 'recording';
  itemId: string;
  courseId?: string;
  title: string;
  accessedAt: string;
  platform: 'web' | 'mobile';
}

export interface StudentProgress {
  studentId: string;
  completedLessonIds: string[];
  completedRecordingIds: string[];
  completedChapterIds?: string[];
  videoPositions?: Record<string, number>;
  lessonNotes?: Record<string, string>;
  bookmarks?: ProgressBookmark[];
  learningHistory?: LearningHistoryEntry[];
  lastLessonId?: string;
  lastWatchedRecordingId?: string;
  lastCourseId?: string;
  lastPlatform?: 'web' | 'mobile';
  updatedAt: string;
}

export interface PaymentOrder {
  id: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  studentPhone: string;
  courseId: string;
  courseTitle: string;
  amount: number;
  originalAmount: number;
  couponCode?: string;
  discountAmount: number;
  status: 'completed' | 'pending' | 'failed' | 'refunded';
  refundReason?: string;
  refundedAt?: string;
  transactionId: string;
  paymentMethod: string;
  createdAt: string;
  invoiceNumber: string;
}

export interface Coupon {
  code: string;
  discountPercent: number;
  maxDiscount: number;
  validUntil: string;
  active: boolean;
  description: string;
}

export interface ContactEnquiry {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: 'new' | 'contacted' | 'resolved';
  createdAt: string;
}

export interface AppNotification {
  id: string;
  title: string;
  titleBn: string;
  message: string;
  messageBn: string;
  type: 'live' | 'exam' | 'material' | 'announcement' | 'payment';
  target: 'all' | 'board' | 'class' | 'program' | 'course' | 'batch' | 'individual';
  targetId?: string;
  createdBy?: string;
  createdByName?: string;
  createdAt: string;
  read?: boolean;
  readBy?: string[];
}

export type Announcement = AppNotification;

export interface AuditLog {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  action: string;
  entity: string;
  targetId?: string;
  details: string;
  prevValueSummary?: string;
  newValueSummary?: string;
  status?: 'success' | 'denied' | 'failed';
  ipAddress: string;
  timestamp: string;
}

export interface UploadedAsset {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  visibility?: 'public' | 'protected';
  courseId?: string;
  uploadedBy: string;
  createdAt: string;
}

export interface SocialChannelPlacements {
  website?: boolean;
  footer?: boolean;
  mobileApp?: boolean;
  aboutPage?: boolean;
  contactPage?: boolean;
  studentDashboard?: boolean;
  teacherPanel?: boolean;
}

export interface SocialChannel {
  id: 'youtube' | 'facebook' | 'instagram' | 'telegram' | 'whatsapp_channel' | 'whatsapp_group';
  platform: string;
  name: string;
  handle: string;
  url: string;
  buttonText: string;
  description: string;
  descriptionBn: string;
  enabled: boolean;
  accentColor: string;
  order?: number;
  placements?: SocialChannelPlacements;
}

export interface WebsiteCmsConfig {
  publishStatus?: 'draft' | 'published' | 'archived';
  scheduledAt?: string;
  heroHeadline: string;
  heroHeadlineBn: string;
  heroSubheadline: string;
  heroSubheadlineBn: string;
  heroBadge: string;
  heroBadgeBn: string;
  heroBannerImage?: string;
  aboutTitle?: string;
  aboutTitleBn?: string;
  aboutText?: string;
  aboutTextBn?: string;
  whyChooseUs?: { id: string; title: string; titleBn: string; desc: string; descBn: string; icon: string }[];
  testimonials?: { id: string; name: string; exam: string; score: string; text: string; textBn: string; avatar?: string }[];
  faqs?: { id: string; question: string; questionBn: string; answer: string; answerBn: string }[];
  legalPages?: {
    privacyPolicy: string;
    termsOfService: string;
    refundPolicy: string;
  };
  seoTitle?: string;
  metaDescription?: string;
  ogImageUrl?: string;
  promoBanner?: {
    enabled: boolean;
    text: string;
    textBn: string;
    linkUrl?: string;
  };
  sections?: { id: string; name: string; enabled: boolean; order: number }[];
}

export interface MobileCmsConfig {
  publishStatus?: 'draft' | 'published' | 'archived';
  banners?: { id: string; title: string; titleBn: string; subtitle: string; imageUrl: string; linkUrl: string; active: boolean }[];
  announcementsTicker?: string;
  announcementsTickerBn?: string;
  sections?: { id: string; name: string; enabled: boolean; order: number }[];
  supportPhone?: string;
  supportWhatsapp?: string;
}

export interface AppSettings {
  brandName: string;
  brandLogo?: string;
  brandFavicon?: string;
  tagline: string;
  taglineBn: string;
  contactPhone: string;
  contactEmail: string;
  contactAddress: string;
  primaryColor: string;
  secondaryColor?: string;
  themeMode?: 'light' | 'dark' | 'system';
  appIconUrl?: string;
  splashScreenUrl?: string;
  footerBranding?: string;
  copyrightText?: string;
  copyrightTextBn?: string;
  allowRegistration: boolean;
  defaultLanguage: 'bn' | 'en';
  noticeBn: string;
  noticeEn: string;
  uploadMaxMb?: number;
  paymentConfigStatus?: { gatewayConfigured: boolean; webhookConfigured: boolean; smtpConfigured: boolean };
  socialLinks: {
    youtube: string;
    facebook: string;
    instagram: string;
    telegram: string;
    whatsappChannel: string;
    whatsappGroup: string;
    whatsapp?: string;
  };
  socialChannels?: SocialChannel[];
  websiteCms?: WebsiteCmsConfig;
  mobileCms?: MobileCmsConfig;
}

export interface PhysicsFormula {
  id: string;
  chapter: string;
  chapterBn: string;
  title: string;
  titleBn: string;
  formula: string;
  description: string;
  descriptionBn: string;
  variables: { symbol: string; meaning: string; meaningBn: string; unit: string }[];
}

export interface StudentDoubt {
  id: string;
  studentId: string;
  studentName: string;
  studentPhone?: string;
  courseId?: string;
  courseTitle?: string;
  chapter: string;
  subject: string;
  questionText: string;
  imageUrl?: string;
  status: 'pending' | 'answered';
  teacherReply?: string;
  teacherName?: string;
  repliedAt?: string;
  createdAt: string;
}

export interface SystemAlert {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  category: string;
  title: string;
  titleBn: string;
  message: string;
  targetTab?: string;
  count?: number;
}

export interface AdminOverviewStats {
  totalStudents: number;
  activeStudents: number;
  suspendedStudents: number;
  totalTeachers: number;
  activeTeachers: number;
  totalPrograms: number;
  activePrograms: number;
  totalBoards: number;
  activeBoards: number;
  totalClasses: number;
  activeClasses: number;
  totalSubjects: number;
  activeSubjects: number;
  totalCourses: number;
  publishedCourses: number;
  totalBatches: number;
  activeBatches: number;
  totalLiveClasses: number;
  upcomingLiveClasses: number;
  liveNowCount: number;
  totalExams: number;
  activeExams: number;
  totalEnrollments: number;
  completedRevenue: number | null;
  pendingOrdersCount: number | null;
  completedOrdersCount: number | null;
  refundedOrdersCount: number | null;
  pendingEnquiriesCount: number;
  pendingDoubtsCount: number;
  alerts: SystemAlert[];
  generatedAt: string;
}

export type AppPortalView = 'website' | 'student_dashboard' | 'mobile_app' | 'teacher_panel' | 'admin_panel' | 'physics_tools';
