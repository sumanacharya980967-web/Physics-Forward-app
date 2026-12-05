export type Language = 'bn' | 'en' | (string & {});

export type PublicationStatus = 'draft' | 'published' | 'unpublished' | 'archived';

export type AccessRule = 'public' | 'preview' | 'enrolled' | 'batch' | 'course' | 'program' | 'specific_user';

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
  // Step 15: Faculty Website CMS showcase fields
  designation?: string;
  designationBn?: string;
  subjects?: string[];
  programs?: string[];
  classes?: string[];
  languages?: string[];
  socialLinks?: { youtube?: string; linkedin?: string; website?: string; instagram?: string };
  displayOrder?: number;
  showOnWebsite?: boolean;
  activeStatus?: 'active' | 'inactive' | 'archived';
  // Student metrics
  attendanceRate?: number;
  examAttemptsCount?: number;
  lastActive?: string;
  // Step 14: Centralized Language Preference (shared Mobile <-> Website)
  preferredLanguage?: string;
  fallbackLanguage?: string;
  languageUpdatedAt?: string;
}

export interface CmsEntitySeoMeta {
  seoTitle?: string;
  seoTitleBn?: string;
  metaDescription?: string;
  metaDescriptionBn?: string;
  canonicalUrl?: string;
  ogTitle?: string;
  ogTitleBn?: string;
  ogDescription?: string;
  ogDescriptionBn?: string;
  ogImageUrl?: string;
  twitterCard?: 'summary' | 'summary_large_image';
  robotsDirective?: string;
  autoRedirectOnSlugChange?: boolean;
}

export interface Program {
  id: string;
  code: string;
  slug?: string;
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
  seo?: CmsEntitySeoMeta;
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
  isRequired?: boolean;
  completionThresholdPercent?: number;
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
  isRequired?: boolean;
  completionThresholdPercent?: number;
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
  completionRule?: 'all_lessons' | 'required_lessons' | 'lessons_and_exam';
  completionExamId?: string;
  minWatchPercent?: number;
  pricingConfig?: PricingConfig;
  slug?: string;
  seo?: CmsEntitySeoMeta;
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
  originalPrice?: number;
  isFree?: boolean;
  enrollmentOpen?: boolean;
  enrollmentRule?: string;
  bannerUrl?: string;
  meetUrl?: string;
  description?: string;
  announcement?: string;
  createdAt?: string;
  updatedAt?: string;
  updatedBy?: string;
  pricingConfig?: PricingConfig;
}

export type LiveClassLifecycleStatus =
  | 'draft'
  | 'scheduled'
  | 'published'
  | 'live'
  | 'completed'
  | 'cancelled'
  | 'rescheduled'
  | 'archived';

export type RecordingWorkflowStatus =
  | 'processing'
  | 'draft'
  | 'ready'
  | 'submitted'
  | 'approved'
  | 'published'
  | 'unpublished'
  | 'archived'
  | 'failed';

export interface LiveClassHistoryItem {
  action: string;
  actorId?: string;
  actorName: string;
  timestamp: string;
  details: string;
}

export interface LiveClass {
  id: string;
  programId?: string;
  boardId?: string;
  mediumId?: string;
  classId?: string;
  subjectId?: string;
  courseId?: string;
  chapterId?: string;
  batchId: string;
  topicId?: string;
  teacherId?: string;
  additionalTeacherIds?: string[];
  title: string;
  titleBn: string;
  description?: string;
  descriptionBn?: string;
  teacherName: string;
  subject: string;
  chapter: string;
  chapterBn: string;
  topic?: string;
  scheduledAt: string;
  scheduledStartTime?: string;
  scheduledEndTime?: string;
  durationMinutes: number;
  timezone?: string;
  provider?: 'google_meet' | 'zoom' | 'youtube_live' | 'custom';
  providerClassId?: string;
  meetUrl: string;
  meetingPasscode?: string;
  joinNotes?: string;
  joinWindowMinutesBefore?: number;
  reminderEnabled?: boolean;
  reminderMinutesBefore?: number;
  attendanceEnabled?: boolean;
  attendanceMode?: 'manual' | 'provider_import';
  status: 'upcoming' | 'live' | 'completed';
  lifecycleStatus?: LiveClassLifecycleStatus;
  effectiveStatus?: LiveClassLifecycleStatus;
  publicationStatus?: PublicationStatus;
  recordingAvailable?: boolean;
  recordingUrl?: string;
  recordingId?: string;
  visibility?: 'enrolled' | 'public' | 'batch';
  cancelledReason?: string;
  cancelledAt?: string;
  rescheduledFrom?: string;
  rescheduledAt?: string;
  rescheduleCount?: number;
  classNotes?: string;
  classNotesBn?: string;
  history?: LiveClassHistoryItem[];
  canJoinNow?: boolean;
  joinBlockedReason?: string;
  myReminderEnabled?: boolean;
  myReminderLeadMinutes?: number;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface RecordedClass {
  id: string;
  programId?: string;
  batchId?: string;
  courseId?: string;
  liveClassId?: string;
  lessonId?: string;
  chapterId?: string;
  topicId?: string;
  topic?: string;
  teacherId?: string;
  teacherName?: string;
  title: string;
  titleBn: string;
  description?: string;
  descriptionBn?: string;
  subject: string;
  chapter: string;
  chapterBn: string;
  durationMinutes: number;
  videoProvider?: 'uploaded' | 'youtube' | 'vimeo' | 'external' | 'hls';
  providerRecordingId?: string;
  videoUrl: string;
  assetId?: string;
  thumbnail: string;
  transcriptText?: string;
  captionsUrl?: string;
  videoLanguage?: string;
  audioLanguage?: string;
  subtitleLanguages?: string[];
  transcriptLanguages?: string[];
  views: number;
  notesAvailable: boolean;
  summaryBn: string;
  isFreePreview?: boolean;
  accessRule?: AccessRule;
  visibility?: AccessRule;
  allowedUserIds?: string[];
  recordingStatus?: RecordingWorkflowStatus;
  processingError?: string;
  publicationStatus?: PublicationStatus;
  requiresAdminApproval?: boolean;
  approvedBy?: string;
  approvedAt?: string;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
  publishedAt?: string;
}

export interface LiveClassReminder {
  id: string;
  studentId: string;
  liveClassId: string;
  leadMinutes: number;
  enabled: boolean;
  notifiedAt?: string;
  updatedAt: string;
}

export interface LiveProviderStatus {
  provider: 'google_meet' | 'zoom' | 'youtube_live' | 'custom';
  label: string;
  enabled: boolean;
  configured: boolean;
  hasApiSecret: boolean;
  accountEmail?: string;
  defaultTimezone: string;
  joinWindowMinutesBefore: number;
  defaultReminderLeadMinutes: number;
  updatedAt?: string;
}

export interface ScheduleConflictWarning {
  type: 'teacher_overlap' | 'batch_overlap' | 'duplicate_session';
  message: string;
  conflictingClassId: string;
  conflictingTitle: string;
  scheduledAt: string;
}

export interface AcademicCalendarEvent {
  id: string;
  type: 'live_class' | 'exam' | 'assignment';
  title: string;
  titleBn: string;
  startAt: string;
  endAt: string;
  courseId?: string;
  batchId?: string;
  teacherName?: string;
  status: string;
  refId: string;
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
  metadataLanguage?: string;
  fileLanguage?: string;
  availableTranslations?: string[];
  description?: string;
  descriptionBn?: string;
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

export type QuestionBankStatus = 'draft' | 'in_review' | 'approved' | 'published' | 'deprecated' | 'archived';

export interface AssessmentTypeConfig {
  id: string;
  code: string;
  label: string;
  labelBn: string;
  category: 'assignment' | 'practice' | 'exam';
  active: boolean;
  order: number;
  description?: string;
}

export interface DifficultyLevelConfig {
  id: string;
  code: string;
  label: string;
  labelBn: string;
  order: number;
  active: boolean;
}

export interface Question {
  id: string;
  examId?: string;
  bankQuestionId?: string;
  version?: number;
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
  solutionBn?: string;
  solutionEn?: string;
  hintBn?: string;
  hintEn?: string;
  marks: number;
  negativeMarks?: number;
  timeEstimateSeconds?: number;
  topic: string;
  chapter?: string;
  difficulty: 'easy' | 'medium' | 'hard' | string;
}

export interface BankQuestion extends Question {
  subjectId?: string;
  subject: string;
  programId?: string;
  boardId?: string;
  mediumId?: string;
  classId?: string;
  classLevel?: string;
  examType?: string;
  courseId?: string;
  chapterId?: string;
  topicId?: string;
  tags?: string[];
  source?: string;
  year?: number;
  status: QuestionBankStatus;
  createdBy?: string;
  createdByName?: string;
  reviewedBy?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNotes?: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface QuestionVersionRecord {
  id: string;
  questionId: string;
  version: number;
  changedBy: string;
  changedByName: string;
  changedAt: string;
  changeSummary: string;
  oldSummary?: string;
  newSummary?: string;
  snapshot: BankQuestion;
}

export interface ExamBlueprintRule {
  chapter?: string;
  topic?: string;
  difficulty?: string;
  count: number;
}

export type ExamResultStatus = 'hidden' | 'pending' | 'published';

export interface Exam {
  id: string;
  programId?: string;
  courseId?: string;
  subjectId?: string;
  chapterId?: string;
  topicId?: string;
  batchId?: string;
  assessmentType?: string;
  title: string;
  titleBn: string;
  description?: string;
  descriptionBn?: string;
  subject: string;
  classLevel: string;
  board: string;
  durationMinutes: number;
  totalMarks: number;
  passMarks: number;
  negativeMarking: number;
  maxAttempts?: number;
  randomizeQuestions?: boolean;
  shuffleOptions?: boolean;
  allowedNavigation?: 'free' | 'sequential';
  questionSelectionMode?: 'manual' | 'random' | 'blueprint';
  blueprintRules?: ExamBlueprintRule[];
  randomPoolCount?: number;
  selectedBankQuestionIds?: string[];
  resultPublicationMode?: 'immediate' | 'manual' | 'scheduled';
  resultStatus?: ExamResultStatus;
  resultPublishedAt?: string;
  showExplanations?: boolean;
  showResults?: boolean;
  publicationStatus?: PublicationStatus;
  accessRule?: AccessRule;
  scheduledStart: string;
  scheduledEnd: string;
  status: 'upcoming' | 'active' | 'completed';
  archived?: boolean;
  cancelledReason?: string;
  questions: Question[];
  instructionsBn: string[];
  instructionsEn: string[];
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ExamManualGradeEntry {
  marksAwarded: number;
  feedback?: string;
  finalized: boolean;
  gradedBy?: string;
  gradedByName?: string;
  gradedAt?: string;
}

export interface ExamAuditEvent {
  event: string;
  timestamp: string;
  actorId?: string;
  actorName?: string;
  details?: string;
}

export interface ExamAttempt {
  id: string;
  sessionId?: string;
  attemptNumber?: number;
  examId: string;
  examTitle: string;
  studentId: string;
  studentName: string;
  startedAt: string;
  submittedAt: string;
  timeTakenSeconds?: number;
  autoSubmitted?: boolean;
  score: number;
  totalMarks: number;
  percentage: number;
  passed: boolean;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  answers: Record<string, string | number | boolean | string[]>;
  topicPerformance: { topic: string; score: number; total: number }[];
  questionVersions?: Record<string, number>;
  questionSnapshots?: Question[];
  manualGrades?: Record<string, ExamManualGradeEntry>;
  evaluationStatus?: 'auto_graded' | 'pending_manual' | 'manual_draft' | 'finalized';
  resultStatus?: ExamResultStatus;
  resultPublishedAt?: string;
  overriddenBy?: string;
  overrideReason?: string;
  auditEvents?: ExamAuditEvent[];
  resultRevisions?: ResultRevision[];
}

export interface ResultRevision {
  version: number;
  entityType: 'exam_attempt' | 'assignment_submission';
  entityId?: string;
  targetName?: string;
  previousScore: number;
  newScore: number;
  previousPercentage?: number;
  newPercentage?: number;
  reason: string;
  changedBy: string;
  changedByName: string;
  changedAt: string;
}

export interface ExamSession {
  id: string;
  examId: string;
  studentId: string;
  attemptNumber?: number;
  status?: 'active' | 'submitted' | 'auto_submitted';
  startedAt: string;
  expiresAt: number;
  lastSavedAt?: string;
  activeDeviceId?: string;
  questionSnapshots?: Question[];
  optionOrders?: Record<string, string[]>;
  answers: Record<string, string | number | boolean | string[]>;
  answerTimestamps?: Record<string, string>;
  markedForReview: Record<string, boolean>;
  submittedAt?: string;
  securityEvents?: ExamAuditEvent[];
}

export interface PracticeQuestionItem extends Question {
  programId?: string;
  boardId?: string;
  mediumId?: string;
  classId?: string;
  courseId?: string;
  chapterId?: string;
  topicId?: string;
  examType?: string;
  tags?: string[];
  source?: string;
  year?: number;
  status?: QuestionBankStatus;
  classLevel: string;
  subject: string;
  examTitle: string;
}

export type PracticeMode = 'practice' | 'test' | 'mistake' | 'bookmarked' | 'revision';

export interface PracticeHistoryEntry {
  id: string;
  questionId: string;
  questionVersion?: number;
  questionText: string;
  topic: string;
  subject: string;
  difficulty: string;
  isCorrect: boolean;
  givenAnswer: string | number | boolean | string[];
  mode?: PracticeMode;
  timeSpentSeconds?: number;
  explanationViewed?: boolean;
  attemptedAt: string;
}

export interface PracticeMistakeStat {
  attempts: number;
  wrongCount: number;
  lastAttemptedAt: string;
  explanationViewed?: boolean;
  lastTimeSpentSeconds?: number;
}

export interface StudentPracticeState {
  studentId: string;
  bookmarkedQuestionIds: string[];
  mistakeQuestionIds: string[];
  mistakeStats?: Record<string, PracticeMistakeStat>;
  history: PracticeHistoryEntry[];
}

export interface PublicFacultyCard {
  id: string;
  name: string;
  avatar?: string;
  designation?: string;
  designationBn?: string;
  qualification?: string;
  experience?: string;
  bio?: string;
  bioBn?: string;
  assignedSubjectNames?: string[];
  subjects?: string[];
  programs?: string[];
  classes?: string[];
  languages?: string[];
  courseIds?: string[];
  batchIds?: string[];
  socialLinks?: { youtube?: string; linkedin?: string; website?: string; instagram?: string };
  displayOrder?: number;
  showOnWebsite?: boolean;
  activeStatus?: 'active' | 'inactive' | 'archived';
  teachingSchedule?: string;
  roleTitle?: string;
}

export interface StudentSearchResults {
  query: string;
  programs?: { id: string; code: string; slug?: string; name: string; nameBn: string; subject: string }[];
  courses: { id: string; slug?: string; title: string; titleBn: string; subject: string; programId?: string; enrolled: boolean }[];
  chapters: { id: string; courseId: string; courseTitle: string; title: string; titleBn: string }[];
  lessons: { id: string; courseId: string; courseTitle: string; chapterTitle: string; title: string; titleBn: string; duration: string; unlocked: boolean }[];
  videos: { id: string; title: string; titleBn: string; subject: string; chapter: string; durationMinutes: number; courseId?: string }[];
  materials: { id: string; title: string; titleBn: string; subject: string; chapter: string; category: string; fileSize: string }[];
  exams: { id: string; title: string; titleBn: string; subject: string; durationMinutes: number; totalMarks: number }[];
  questions: { id: string; examId: string; questionText: string; questionTextBn: string; topic: string; subject: string; difficulty: string }[];
  announcements?: { id: string; title: string; titleBn: string; type: string; createdAt: string }[];
  toolkit?: {
    id: string;
    itemType: ToolkitItemType | 'calculator';
    subject: string;
    title: string;
    titleBn: string;
    chapter?: string;
    subtitle?: string;
  }[];
  pages?: { id: string; slug: string; title: string; titleBn: string; excerpt?: string }[];
  faqs?: { id: string; question: string; questionBn: string; category?: string }[];
  faculty?: { id: string; name: string; designation?: string; qualification?: string }[];
}

export interface AssignmentQuestion {
  id: string;
  prompt: string;
  promptBn?: string;
  marks?: number;
}

export type AssignmentSubmissionType =
  | 'text'
  | 'file_upload'
  | 'image'
  | 'pdf'
  | 'multiple_files'
  | 'online_response'
  | 'mixed';

export type AssignmentResubmissionRule =
  | 'none'
  | 'one'
  | 'multiple'
  | 'until_deadline'
  | 'teacher_request';

export type AssignmentLifecycleStatus = 'draft' | 'published' | 'open' | 'closed' | 'archived';

export interface Assignment {
  id: string;
  batchId: string;
  programId?: string;
  courseId?: string;
  subjectId?: string;
  chapterId?: string;
  topicId?: string;
  chapterTitle?: string;
  topicTitle?: string;
  lessonId?: string;
  teacherId?: string;
  teacherName?: string;
  createdBy?: string;
  title: string;
  titleBn: string;
  description: string;
  descriptionBn: string;
  instructions?: string;
  instructionsBn?: string;
  questions?: AssignmentQuestion[];
  attachments?: { name: string; url: string; assetId?: string }[];
  submissionRule?: 'file_or_text' | 'file_only' | 'text_only' | 'allow_late';
  submissionType?: AssignmentSubmissionType;
  resubmissionRule?: AssignmentResubmissionRule;
  maxFileSizeMb?: number;
  maxFiles?: number;
  availableFrom?: string;
  lateSubmissionAllowed?: boolean;
  latePenaltyPercent?: number;
  subject: string;
  deadline: string;
  totalMarks: number;
  status: 'open' | 'closed';
  lifecycleStatus?: AssignmentLifecycleStatus;
  publicationStatus?: PublicationStatus;
  visibility?: AccessRule;
  archived?: boolean;
  attachmentUrl?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AssignmentSubmissionHistoryItem {
  version: number;
  submittedAt: string;
  notes: string;
  fileName?: string;
  fileUrl?: string;
  files?: { name: string; url: string; mimeType?: string; sizeBytes?: number }[];
  isDraft?: boolean;
  isLate?: boolean;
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
  files?: { name: string; url: string; mimeType?: string; sizeBytes?: number }[];
  notes: string;
  responseText?: string;
  isDraft?: boolean;
  isLate?: boolean;
  penaltyApplied?: number;
  submissionCount?: number;
  resubmissionRequested?: boolean;
  resubmissionNote?: string;
  marksAwarded?: number;
  feedback?: string;
  evaluationStatus?: 'pending' | 'draft' | 'evaluated' | 'published';
  evaluationPublished?: boolean;
  gradedBy?: string;
  gradedByName?: string;
  gradedAt?: string;
  overriddenBy?: string;
  overrideReason?: string;
  history?: AssignmentSubmissionHistoryItem[];
  gradeRevisions?: ResultRevision[];
  status: 'draft' | 'submitted' | 'evaluating' | 'graded' | 'resubmission_requested';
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
  activeExams?: Exam[];
  pendingManualGradings?: ExamAttempt[];
  recentlyPublishedResults?: ExamAttempt[];
  recentSubmissions?: AssignmentSubmission[];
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

export interface AssessmentAnalyticsReport {
  generatedAt: string;
  summary: {
    totalExams: number;
    activeExams: number;
    totalAttempts: number;
    completionRate: number;
    avgScorePercent: number;
    avgTimeSeconds: number;
    questionBankSize: number;
    questionsAwaitingReview: number;
    assignmentsCount: number;
    pendingAssignmentEvaluations: number;
    pendingManualExamEvaluations: number;
  };
  difficultyPerformance: { difficulty: string; attempts: number; accuracyPercent: number }[];
  topicPerformance: { topic: string; attempts: number; accuracyPercent: number; avgMarksPercent: number }[];
  commonMistakes: { questionId: string; questionText: string; topic: string; wrongCount: number; attempts: number }[];
  recentActivity: { id: string; type: 'exam' | 'assignment' | 'question'; title: string; actorName: string; timestamp: string; summary: string }[];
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

export type EnrollmentStatus = 'active' | 'pending' | 'expired' | 'cancelled' | 'completed' | 'suspended';

export type EnrollmentSource =
  | 'paid_purchase'
  | 'free_enrollment'
  | 'admin_manual'
  | 'teacher_manual'
  | 'promotional'
  | 'imported';

export interface Enrollment {
  id: string;
  studentId: string;
  studentName?: string;
  courseId: string;
  courseTitle?: string;
  programId?: string;
  classId?: string;
  subject?: string;
  batchId?: string;
  batchName?: string;
  status: EnrollmentStatus;
  source?: EnrollmentSource;
  enrolledAt: string;
  startDate?: string;
  endDate?: string;
  expiresAt?: string;
  completedAt?: string;
  accessRevokedAt?: string;
  accessGraceUntil?: string;
  sourceOrderId?: string;
  paymentId?: string;
  manualReason?: string;
  capacityOverride?: boolean;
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

export type LessonProgressStatus = 'not_started' | 'started' | 'in_progress' | 'completed';

export interface LessonProgressRecord {
  lessonId: string;
  courseId?: string;
  chapterId?: string;
  topicId?: string;
  status: LessonProgressStatus;
  positionSeconds: number;
  durationWatchedSeconds: number;
  videoDurationSeconds?: number;
  completionPercentage: number;
  startedAt?: string;
  completedAt?: string;
  lastAccessedAt: string;
  platform: 'web' | 'mobile';
  version: number;
}

export interface StudentProgress {
  studentId: string;
  completedLessonIds: string[];
  completedRecordingIds: string[];
  completedChapterIds?: string[];
  videoPositions?: Record<string, number>;
  lessonProgress?: Record<string, LessonProgressRecord>;
  recordingProgress?: Record<string, LessonProgressRecord>;
  lessonNotes?: Record<string, string>;
  bookmarks?: ProgressBookmark[];
  learningHistory?: LearningHistoryEntry[];
  lastLessonId?: string;
  lastChapterId?: string;
  lastTopicId?: string;
  lastWatchedRecordingId?: string;
  lastCourseId?: string;
  lastPlatform?: 'web' | 'mobile';
  version?: number;
  updatedAt: string;
}

export type LearningActivityEventType =
  | 'LESSON_STARTED'
  | 'LESSON_COMPLETED'
  | 'VIDEO_PROGRESS_UPDATED'
  | 'MATERIAL_VIEWED'
  | 'PRACTICE_COMPLETED'
  | 'ASSIGNMENT_SUBMITTED'
  | 'ASSIGNMENT_EVALUATED'
  | 'EXAM_STARTED'
  | 'EXAM_SUBMITTED'
  | 'RESULT_PUBLISHED'
  | 'LIVE_CLASS_ATTENDED'
  | 'RECORDING_WATCHED';

export interface LearningActivityEvent {
  id: string;
  studentId: string;
  courseId?: string;
  chapterId?: string;
  topicId?: string;
  lessonId?: string;
  batchId?: string;
  programId?: string;
  eventType: LearningActivityEventType;
  title?: string;
  platform?: 'web' | 'mobile';
  metadata?: Record<string, string | number | boolean>;
  createdAt: string;
}

export interface CourseChapterProgressItem {
  chapterId: string;
  title: string;
  titleBn: string;
  totalLessons: number;
  completedLessons: number;
  completionPercentage: number;
  status: 'not_started' | 'in_progress' | 'completed';
  lessons: {
    lessonId: string;
    title: string;
    titleBn: string;
    duration: string;
    isRequired: boolean;
    status: LessonProgressStatus;
    positionSeconds: number;
    durationWatchedSeconds: number;
    videoDurationSeconds?: number;
    completionPercentage: number;
    completedAt?: string;
    lastAccessedAt?: string;
  }[];
}

export interface CourseProgressBreakdown {
  courseId: string;
  courseTitle: string;
  courseTitleBn: string;
  subject: string;
  programId?: string;
  completionRule: 'all_lessons' | 'required_lessons' | 'lessons_and_exam';
  totalLessons: number;
  completedLessons: number;
  inProgressLessons: number;
  startedLessons: number;
  completionPercentage: number;
  completed: boolean;
  chapters: CourseChapterProgressItem[];
}

export interface StudentMyProgressReport {
  generatedAt: string;
  studentId: string;
  range: string;
  from: string;
  to: string;
  timezone: string;
  summary: {
    overallCourseCompletionPct: number | null;
    enrolledCoursesCount: number;
    completedCoursesCount: number;
    totalLessonsCount: number;
    completedLessonsCount: number;
    totalWatchMinutes: number;
    recordingsWatchedCount: number;
    practiceAttemptedCount: number;
    practiceAccuracyPct: number | null;
    assignmentsTotalCount: number;
    assignmentsSubmittedCount: number;
    assignmentsGradedCount: number;
    assignmentAvgPct: number | null;
    examsTakenCount: number;
    publishedExamsCount: number;
    examAvgPct: number | null;
    attendanceRatePct: number | null;
    attendanceSessionsCount: number;
    activeDaysInRange: number;
  };
  continueLearning: {
    itemType: 'lesson' | 'recording';
    itemId: string;
    title: string;
    courseId?: string;
    courseTitle?: string;
    chapterTitle?: string;
    positionSeconds: number;
    completionPercentage: number;
    lastAccessedAt?: string;
    platform?: 'web' | 'mobile';
  } | null;
  courses: CourseProgressBreakdown[];
  practiceStats: {
    attemptedCount: number;
    correctCount: number;
    accuracyPct: number | null;
    mistakeCount: number;
    bookmarkedQuestionsCount: number;
    topicAccuracy: { topic: string; attempted: number; accuracyPct: number }[];
    difficultyAccuracy: { difficulty: string; attempted: number; accuracyPct: number | null }[];
  };
  assignmentStats: {
    items: {
      assignmentId: string;
      title: string;
      courseId?: string;
      deadline: string;
      totalMarks: number;
      status: string;
      submissionStatus: string;
      marksAwarded?: number;
      percentage?: number;
      feedback?: string;
      isLate?: boolean;
      gradeRevisionsCount?: number;
    }[];
  };
  examResults: {
    publishedCount: number;
    pendingCount: number;
    avgPercentage: number | null;
    trend: { attemptId: string; examTitle: string; percentage: number; submittedAt: string }[];
    attempts: ExamAttempt[];
  };
  attendance: StudentAttendanceSummary;
  bookmarks: {
    contentBookmarks: ProgressBookmark[];
    bookmarkedQuestions: {
      id: string;
      questionText: string;
      topic: string;
      subject: string;
      difficulty: string;
    }[];
  };
  recentActivity: LearningActivityEvent[];
}

export interface TeacherAnalyticsReport {
  generatedAt: string;
  teacherId: string;
  range: string;
  from: string;
  to: string;
  timezone: string;
  summary: {
    studentsCount: number;
    activeStudentsCount: number;
    inactiveStudentsCount: number;
    avgCourseProgressPct: number | null;
    avgExamScorePct: number | null;
    assignmentCompletionPct: number | null;
    avgAttendancePct: number | null;
    lessonsCompletedCount: number;
    recordingsWatchedCount: number;
    practiceSubmissionsCount: number;
    pendingEvaluationsCount: number;
  };
  batchOverview: {
    batchId: string;
    batchName: string;
    courseTitle?: string;
    studentCount: number;
    activeCount: number;
    avgCourseProgressPct: number;
    avgExamScorePct: number | null;
    avgAttendancePct: number | null;
    assignmentCompletionPct: number | null;
  }[];
  scoreDistribution: { label: string; count: number }[];
  topicAnalytics: { topic: string; attemptedCount: number; accuracyPct: number | null }[];
  questionPerformance: { questionId: string; questionText: string; topic: string; attempts: number; accuracyPct: number }[];
  activitySummary: { eventType: string; count: number }[];
  students: (TeacherStudentPerformanceItem & {
    activityState: 'active_learning' | 'no_recent_activity' | 'assessment_pending' | 'completed_recent';
    assignmentStateLabel: string;
    examStateLabel: string;
    lastActivityAt?: string;
    practiceAttemptedCount: number;
    practiceAccuracyPct: number | null;
    learningEventsCount: number;
  })[];
  statusMessage: string;
}

export interface AdminAnalyticsReport {
  generatedAt: string;
  cacheAgeSeconds: number;
  range: string;
  from: string;
  to: string;
  timezone: string;
  students: {
    totalStudents: number;
    activeStudents: number;
    enrolledStudents: number;
    activeLearnersInRange: number;
    inactiveLearnersInRange: number;
  };
  courses: {
    totalCourses: number;
    publishedCourses: number;
    totalEnrollments: number;
    activeEnrollments: number;
    completedEnrollments: number;
    avgCourseCompletionPct: number | null;
    topCourses: {
      courseId: string;
      title: string;
      enrolledCount: number;
      avgCompletionPct: number;
      completedCount: number;
    }[];
  };
  learning: {
    totalEventsInRange: number;
    lessonStarts: number;
    lessonCompletions: number;
    recordingsWatched: number;
    materialDownloads: number;
    practiceAttempts: number;
    eventBreakdown: { eventType: string; count: number }[];
  };
  assessments: {
    totalExams: number;
    attemptsInRange: number;
    publishedAttemptsInRange: number;
    pendingEvaluationCount: number;
    avgExamScorePct: number | null;
    assignmentsCount: number;
    assignmentSubmissionsInRange: number;
    assignmentsPendingGrading: number;
    questionBankSize: number;
    scoreDistribution: { label: string; count: number }[];
    examStats: {
      examId: string;
      title: string;
      attemptsCount: number;
      publishedCount: number;
      avgScorePct: number | null;
      passRatePct: number | null;
    }[];
  };
  attendance: {
    totalSessionsInRange: number;
    avgAttendanceRatePct: number | null;
    liveClassesScheduled: number;
    liveClassesCompleted: number;
  };
  financial: {
    completedRevenue: number | null;
    completedOrdersCount: number | null;
    pendingOrdersCount: number | null;
    refundedOrdersCount: number | null;
    refundedAmount: number | null;
  } | null;
  studentRows: {
    items: {
      studentId: string;
      studentName: string;
      email: string;
      programName?: string;
      batchName?: string;
      enrolledCoursesCount: number;
      avgCourseProgressPct: number;
      avgExamScorePct: number | null;
      examsTakenCount: number;
      assignmentsSubmittedCount: number;
      attendanceRatePct: number | null;
      practiceAttemptsCount: number;
      lastActiveAt?: string;
      statusLabel: string;
    }[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  recentResultRevisions: ResultRevision[];
}

export type PricingCurrency = 'INR' | 'USD';
export type PricingStatus = 'draft' | 'active' | 'scheduled' | 'expired' | 'archived';

export interface PricingConfig {
  basePrice: number;
  salePrice: number;
  currency: PricingCurrency;
  discountPercent: number;
  isFree: boolean;
  pricingStatus: PricingStatus;
  effectiveStart?: string;
  effectiveEnd?: string;
  accessDurationDays?: number;
  enrollmentFee?: number;
  taxInclusive?: boolean;
  taxRatePercent?: number;
  pricingVersion: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface PricingVersionRecord {
  id: string;
  targetType: 'course' | 'batch';
  targetId: string;
  targetTitle: string;
  version: number;
  basePrice: number;
  salePrice: number;
  currency: PricingCurrency;
  discountPercent: number;
  isFree: boolean;
  pricingStatus: PricingStatus;
  accessDurationDays?: number;
  enrollmentFee?: number;
  effectiveStart?: string;
  effectiveEnd?: string;
  reason?: string;
  changedBy: string;
  changedByName: string;
  createdAt: string;
}

export type RefundAccessPolicy = 'immediate_revoke' | 'delayed_revoke' | 'retain_access';

export interface CommerceSettings {
  defaultCurrency: PricingCurrency;
  taxEnabled: boolean;
  taxName: string;
  taxPercent: number;
  taxInclusive: boolean;
  platformFeePercent: number;
  platformFeeFlat: number;
  gatewayProvider: 'razorpay' | 'stripe' | 'unconfigured';
  orderExpiryMinutes: number;
  refundAccessPolicy: RefundAccessPolicy;
  refundGraceHours: number;
  invoicePrefix: string;
  legalEntityName: string;
  gstin?: string;
  billingAddress: string;
  supportEmail: string;
  supportPhone: string;
  updatedAt?: string;
  updatedBy?: string;
}

export type OrderStatus =
  | 'draft'
  | 'pending_payment'
  | 'payment_initiated'
  | 'paid'
  | 'failed'
  | 'cancelled'
  | 'expired'
  | 'refund_pending'
  | 'partially_refunded'
  | 'refunded';

export type PaymentAttemptStatus =
  | 'created'
  | 'authorized'
  | 'captured'
  | 'failed'
  | 'cancelled'
  | 'refunded';

export interface OrderPricingSnapshot {
  targetType: 'course' | 'batch';
  targetId: string;
  targetTitle: string;
  pricingVersion: number;
  basePrice: number;
  salePrice: number;
  discountAmount: number;
  enrollmentFee: number;
  subtotal: number;
  taxPercent: number;
  taxAmount: number;
  platformFee: number;
  totalAmount: number;
  currency: string;
  couponCode?: string;
  accessDurationDays?: number;
}

export interface PaymentOrder {
  id: string;
  orderNumber?: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  studentPhone: string;
  courseId: string;
  courseTitle: string;
  batchId?: string;
  batchName?: string;
  programId?: string;
  classId?: string;
  productType?: 'course' | 'batch';
  amount: number;
  originalAmount: number;
  subtotal?: number;
  taxAmount?: number;
  platformFee?: number;
  enrollmentFee?: number;
  currency?: string;
  couponCode?: string;
  discountAmount: number;
  status: 'completed' | 'pending' | 'failed' | 'refunded';
  orderStatus?: OrderStatus;
  paymentStatus?: PaymentAttemptStatus;
  enrollmentStatus?: EnrollmentStatus;
  pricingVersion?: number;
  pricingSnapshot?: OrderPricingSnapshot;
  gateway?: string;
  gatewayOrderId?: string;
  gatewayMode?: 'live' | 'unconfigured' | 'free';
  paidAmount?: number;
  refundedAmount?: number;
  expiresAt?: string;
  idempotencyKey?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  failureReason?: string;
  cancelledAt?: string;
  cancelledReason?: string;
  refundReason?: string;
  refundedAt?: string;
  transactionId: string;
  paymentMethod: string;
  createdAt: string;
  updatedAt?: string;
  invoiceNumber: string;
  invoiceId?: string;
  platform?: 'web' | 'mobile' | 'admin';
}

export interface PaymentTransaction {
  id: string;
  orderId: string;
  orderNumber?: string;
  studentId: string;
  studentName: string;
  courseId: string;
  batchId?: string;
  gateway: string;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  amount: number;
  currency: string;
  status: PaymentAttemptStatus;
  verificationStatus: 'pending' | 'webhook_verified' | 'signature_verified' | 'admin_verified' | 'failed' | 'not_required';
  safeMethodMeta?: {
    channel?: string;
    upiHandleMasked?: string;
    cardLast4?: string;
    bankCode?: string;
  };
  failureCode?: string;
  failureReason?: string;
  webhookEventIds?: string[];
  reconciliationStatus?: 'unreconciled' | 'matched' | 'mismatch' | 'resolved';
  attemptNumber: number;
  createdAt: string;
  updatedAt: string;
}

export interface RefundRecord {
  id: string;
  orderId: string;
  paymentId?: string;
  invoiceId?: string;
  studentId: string;
  studentName: string;
  courseId: string;
  batchId?: string;
  refundType: 'full' | 'partial';
  amount: number;
  currency: string;
  reason: string;
  status: 'requested' | 'processing' | 'completed' | 'failed';
  gatewayRefundId?: string;
  gatewayMode: 'live' | 'manual_admin';
  accessPolicyApplied: RefundAccessPolicy;
  accessRevokedAt?: string;
  accessGraceUntil?: string;
  initiatedBy: string;
  initiatedByName: string;
  processedAt?: string;
  createdAt: string;
}

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string;
  orderId: string;
  paymentId?: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  studentPhone: string;
  courseId: string;
  courseTitle: string;
  batchId?: string;
  batchName?: string;
  issuerName: string;
  issuerAddress: string;
  issuerGstin?: string;
  issuerEmail: string;
  issuerPhone: string;
  currency: string;
  basePrice: number;
  salePrice: number;
  enrollmentFee: number;
  discountAmount: number;
  couponCode?: string;
  subtotal: number;
  taxName: string;
  taxPercent: number;
  taxAmount: number;
  platformFee: number;
  totalAmount: number;
  refundedAmount: number;
  status: 'unpaid' | 'paid' | 'partially_refunded' | 'refunded' | 'void';
  paymentMode: string;
  gatewayMode: 'live' | 'unconfigured' | 'free';
  transactionRef: string;
  issuedAt: string;
  paidAt?: string;
  pricingVersion: number;
  notes?: string;
}

export interface WebhookEventRecord {
  id: string;
  provider: string;
  eventType: string;
  orderId?: string;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  signatureVerified: boolean;
  processingStatus: 'processed' | 'ignored_duplicate' | 'rejected';
  receivedAt: string;
  processedAt: string;
  summary: string;
}

export interface BatchWaitlistEntry {
  id: string;
  batchId: string;
  batchName: string;
  courseId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  studentPhone: string;
  status: 'waiting' | 'notified' | 'promoted' | 'cancelled';
  position: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  promotedAt?: string;
  promotedBy?: string;
}

export interface ReconciliationItem {
  id: string;
  runId: string;
  orderId?: string;
  paymentId?: string;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  internalAmount?: number;
  gatewayAmount?: number;
  internalStatus?: string;
  gatewayStatus?: string;
  mismatchType:
    | 'matched'
    | 'missing_in_internal'
    | 'missing_in_gateway'
    | 'amount_mismatch'
    | 'status_mismatch'
    | 'duplicate_payment'
    | 'refund_mismatch';
  resolutionStatus: 'open' | 'resolved' | 'ignored';
  resolutionNote?: string;
  resolvedBy?: string;
  resolvedAt?: string;
  createdAt: string;
}

export interface CheckoutQuote {
  targetType: 'course' | 'batch';
  courseId: string;
  batchId?: string;
  targetTitle: string;
  pricingVersion: number;
  currency: string;
  basePrice: number;
  salePrice: number;
  enrollmentFee: number;
  subtotal: number;
  couponCode?: string;
  couponValid?: boolean;
  couponMessage?: string;
  discountAmount: number;
  taxName: string;
  taxPercent: number;
  taxInclusive: boolean;
  taxAmount: number;
  platformFee: number;
  finalAmount: number;
  accessDurationDays?: number;
  alreadyEnrolled: boolean;
  batchCapacity?: number;
  batchOccupied?: number;
  batchFull: boolean;
  waitlistAllowed: boolean;
  gatewayConfigured: boolean;
  gatewayProvider: string;
}

export interface FinanceDashboardReport {
  summary: {
    grossRevenue: number;
    netRevenue: number;
    totalRefunded: number;
    totalOrders: number;
    paidOrders: number;
    pendingOrders: number;
    failedOrders: number;
    refundedOrders: number;
    cancelledOrders: number;
    totalDiscountGiven: number;
    totalTaxCollected: number;
    activeEnrollments: number;
    expiredEnrollments: number;
    waitlistCount: number;
    openMismatches: number;
  };
  gatewayStatus: {
    configured: boolean;
    webhookConfigured: boolean;
    provider: string;
  };
  revenueByCourse: { courseId: string; courseTitle: string; orders: number; netRevenue: number }[];
  revenueByBatch: { batchId: string; batchName: string; orders: number; netRevenue: number }[];
  revenueByProgram: { programId: string; programName: string; orders: number; netRevenue: number }[];
  revenueByDate: { date: string; orders: number; revenue: number; refunded: number }[];
  couponStats: { code: string; usageCount: number; discountTotal: number; active: boolean }[];
}

export interface Coupon {
  code: string;
  discountPercent: number;
  discountType?: 'percent' | 'fixed';
  fixedAmount?: number;
  maxDiscount: number;
  minOrderValue?: number;
  startDate?: string;
  validUntil: string;
  active: boolean;
  description: string;
  usageLimit?: number;
  perUserLimit?: number;
  usageCount?: number;
  userUsageCounts?: Record<string, number>;
  applicableCourseIds?: string[];
  applicableBatchIds?: string[];
  applicableProgramIds?: string[];
  applicableClassIds?: string[];
  applicableProductTypes?: ('course' | 'batch')[];
  updatedAt?: string;
  updatedBy?: string;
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

export type NotificationCategory =
  | 'academic'
  | 'live_class'
  | 'enrollment'
  | 'commerce'
  | 'administrative';

export type NotificationLegacyType =
  | 'live'
  | 'exam'
  | 'material'
  | 'announcement'
  | 'payment'
  | 'assignment'
  | 'result'
  | 'enrollment'
  | 'system';

export type NotificationEventType =
  | 'new_lesson'
  | 'new_material'
  | 'new_assignment'
  | 'assignment_deadline'
  | 'assignment_result'
  | 'new_practice_set'
  | 'new_question_bank'
  | 'exam_scheduled'
  | 'exam_reminder'
  | 'exam_result'
  | 'course_update'
  | 'live_class_scheduled'
  | 'live_class_reminder'
  | 'live_class_starting_soon'
  | 'live_class_rescheduled'
  | 'live_class_cancelled'
  | 'recording_available'
  | 'enrollment_confirmed'
  | 'enrollment_cancelled'
  | 'batch_assigned'
  | 'batch_changed'
  | 'course_access_activated'
  | 'course_access_expiring'
  | 'payment_successful'
  | 'payment_failed'
  | 'payment_retry_available'
  | 'refund_requested'
  | 'refund_completed'
  | 'refund_failed'
  | 'invoice_available'
  | 'important_announcement'
  | 'maintenance_notice'
  | 'platform_update'
  | 'policy_update'
  | 'emergency_notice'
  | 'welcome';

export type NotificationStatus =
  | 'draft'
  | 'scheduled'
  | 'published'
  | 'unpublished'
  | 'processing'
  | 'completed'
  | 'cancelled'
  | 'expired'
  | 'archived';

export type NotificationPriority = 'normal' | 'important' | 'high';

export type NotificationChannel = 'in_app' | 'web' | 'push' | 'email' | 'sms' | 'whatsapp';

export type NotificationTargetType =
  | 'all'
  | 'board'
  | 'class'
  | 'medium'
  | 'program'
  | 'subject'
  | 'course'
  | 'batch'
  | 'enrollment'
  | 'individual'
  | 'teacher_batches';

export interface NotificationDeepLink {
  section?:
    | 'live'
    | 'exams'
    | 'assignments'
    | 'results'
    | 'materials'
    | 'payments'
    | 'courses'
    | 'batches'
    | 'notifications'
    | 'dashboard';
  courseId?: string;
  batchId?: string;
  lessonId?: string;
  liveClassId?: string;
  recordedClassId?: string;
  materialId?: string;
  examId?: string;
  assignmentId?: string;
  attemptId?: string;
  orderId?: string;
  invoiceId?: string;
  url?: string;
}

export interface NotificationAudience {
  target: NotificationTargetType;
  targetId?: string;
  targetIds?: string[];
  boardId?: string;
  classId?: string;
  mediumId?: string;
  programId?: string;
  subjectId?: string;
  courseId?: string;
  batchId?: string;
  enrollmentId?: string;
  studentId?: string;
  includePublicVisitors?: boolean;
  excludeInactiveEnrollments?: boolean;
}

export interface AppNotification {
  id: string;
  kind?: 'notification' | 'announcement';
  title: string;
  titleBn: string;
  shortMessage?: string;
  shortMessageBn?: string;
  message: string;
  messageBn: string;
  type: NotificationLegacyType;
  category?: NotificationCategory;
  eventType?: NotificationEventType;
  priority?: NotificationPriority;
  status?: NotificationStatus;
  languageScope?: 'both' | 'bn' | 'en';
  imageUrl?: string;
  bannerUrl?: string;
  icon?: string;
  deepLink?: NotificationDeepLink;
  relatedEntityType?: string;
  relatedEntityId?: string;
  target: NotificationTargetType;
  targetId?: string;
  audience?: NotificationAudience;
  channels?: NotificationChannel[];
  isBannerPinned?: boolean;
  isEmergency?: boolean;
  isPermanent?: boolean;
  timezone?: string;
  scheduledAt?: string;
  publishedAt?: string;
  startsAt?: string;
  expiresAt?: string;
  idempotencyKey?: string;
  eligibleRecipientIds?: string[];
  recipientCount?: number;
  metadata?: Record<string, unknown>;
  createdBy?: string;
  createdByName?: string;
  createdByRole?: UserRole;
  createdAt: string;
  updatedAt?: string;
  updatedBy?: string;
  updatedByName?: string;
  read?: boolean;
  readAt?: string;
  dismissed?: boolean;
  readBy?: string[];
}

export type Announcement = AppNotification;

export interface NotificationReadState {
  id: string;
  userId: string;
  notificationId: string;
  read: boolean;
  readAt?: string;
  dismissed: boolean;
  dismissedAt?: string;
  syncedPortal?: 'web' | 'mobile' | 'admin' | 'teacher';
  updatedAt: string;
}

export type NotificationDeliveryStatus =
  | 'pending'
  | 'queued'
  | 'sent'
  | 'delivered'
  | 'failed'
  | 'skipped'
  | 'cancelled';

export interface NotificationDeliveryRecord {
  id: string;
  notificationId: string;
  notificationTitle?: string;
  recipientId: string;
  recipientName?: string;
  channel: NotificationChannel;
  provider: string;
  status: NotificationDeliveryStatus;
  attemptCount: number;
  providerReference?: string;
  failureReason?: string;
  createdAt: string;
  sentAt?: string;
  deliveredAt?: string;
  lastAttemptAt?: string;
}

export interface UserDeviceRegistration {
  id: string;
  userId: string;
  platform: 'android' | 'ios' | 'web';
  pushTokenRef: string;
  appVersion?: string;
  deviceLabel?: string;
  active: boolean;
  lastActiveAt: string;
  createdAt: string;
  deactivatedAt?: string;
  deactivatedReason?: string;
}

export interface NotificationPreferences {
  userId: string;
  liveClassReminders: boolean;
  assignmentReminders: boolean;
  examReminders: boolean;
  results: boolean;
  courseUpdates: boolean;
  generalAnnouncements: boolean;
  promotional: boolean;
  essentialCommerceMandatory: boolean;
  securityMandatory: boolean;
  preferredLanguage: 'auto' | 'bn' | 'en';
  channels: {
    inApp: boolean;
    web: boolean;
    push: boolean;
    email: boolean;
    sms: boolean;
    whatsapp: boolean;
  };
  updatedAt: string;
}

export interface NotificationTemplate {
  id: string;
  key: string;
  name: string;
  eventType: NotificationEventType;
  category: NotificationCategory;
  titleEn: string;
  titleBn: string;
  shortMessageEn?: string;
  shortMessageBn?: string;
  messageEn: string;
  messageBn: string;
  variables: string[];
  enabled: boolean;
  defaultChannels: NotificationChannel[];
  isMandatoryTransactional?: boolean;
  updatedAt: string;
  updatedBy?: string;
}

export interface NotificationSystemConfig {
  liveClassLeadMinutes: number[];
  assignmentLeadHours: number[];
  examLeadHours: number[];
  courseExpiryLeadDays: number[];
  defaultFallbackLanguage: 'bn' | 'en';
  defaultTimezone: string;
  retentionDays: number;
  schedulerActive: boolean;
  lastSchedulerRunAt?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface DispatchedReminderRecord {
  id: string;
  reminderKey: string;
  entityType: 'live_class' | 'assignment' | 'exam' | 'enrollment';
  entityId: string;
  leadUnit: string;
  notificationId: string;
  cancelled?: boolean;
  createdAt: string;
}

export interface NotificationAnalyticsReport {
  totalCreated: number;
  announcementsCount: number;
  systemNotificationsCount: number;
  byStatus: Record<string, number>;
  byCategory: Record<string, number>;
  readTracking: {
    totalReadEvents: number;
    uniqueNotificationsRead: number;
    unreadDeliveriesEstimate: number;
    dismissedCount: number;
  };
  deliveryByChannel: Record<
    string,
    {
      total: number;
      sent: number;
      delivered: number;
      queued: number;
      pending: number;
      failed: number;
      skipped: number;
      cancelled: number;
    }
  >;
  providerReadiness: Record<string, { configured: boolean; mode: 'live' | 'unconfigured'; provider: string; requiredEnvVars?: string[] }>;
  recentSystemEvents: AppNotification[];
  generatedAt: string;
}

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
  altText?: string;
  altTextBn?: string;
  caption?: string;
  category?: 'hero' | 'banner' | 'faculty' | 'program' | 'course' | 'seo' | 'general';
  width?: number;
  height?: number;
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

export interface CmsTestimonialItem {
  id: string;
  name: string;
  exam: string;
  score: string;
  text: string;
  textBn: string;
  avatar?: string;
  programId?: string;
  language?: 'en' | 'bn' | 'both';
  status?: 'draft' | 'published' | 'unpublished' | 'archived';
  consentObtained?: boolean;
  order?: number;
  date?: string;
}

export interface CmsFaqItem {
  id: string;
  question: string;
  questionBn: string;
  answer: string;
  answerBn: string;
  category?: string;
  programId?: string;
  language?: 'en' | 'bn' | 'both';
  published?: boolean;
  order?: number;
  placements?: ('home' | 'program' | 'course' | 'support' | 'faq')[];
}

export interface CmsHomepageSectionConfig {
  id: string;
  name: string;
  nameBn?: string;
  type?: string;
  enabled: boolean;
  order: number;
  scheduledAt?: string;
  unpublishAt?: string;
}

export interface CmsStatItem {
  id: string;
  label: string;
  labelBn: string;
  valueSource: 'students' | 'programs' | 'courses' | 'lessons' | 'faculty' | 'tests' | 'custom';
  customValue?: string;
  enabled: boolean;
}

export interface CmsNavItem {
  id: string;
  label: string;
  labelBn: string;
  target: string; // e.g. '/', '/programs', '/courses', '/about', '/contact', '/faq', '/faculty', '/batches', '/p/slug', or 'https://...'
  targetType: 'internal' | 'program' | 'course' | 'cms_page' | 'external';
  openInNewTab?: boolean;
  visible: boolean;
  order: number;
  children?: CmsNavItem[];
}

export interface CmsFooterColumn {
  id: string;
  title: string;
  titleBn: string;
  order: number;
  links: {
    id: string;
    label: string;
    labelBn: string;
    target: string;
    openInNewTab?: boolean;
    visible: boolean;
  }[];
}

export interface CmsFooterConfig {
  columns: CmsFooterColumn[];
  showContact?: boolean;
  showSocial?: boolean;
  showNewsletterOrNotice?: boolean;
  taglineOverride?: string;
  taglineOverrideBn?: string;
}

export interface RobotsConfig {
  allowIndexing: boolean;
  disallowPaths: string[];
  customRules?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface WebsiteAnalyticsConfig {
  provider: 'none' | 'ga4' | 'plausible' | 'custom';
  measurementId?: string;
  scriptHost?: string;
  enabled: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export interface WebsiteCmsConfig {
  publishStatus?: 'draft' | 'published' | 'unpublished' | 'archived';
  scheduledAt?: string;
  unpublishAt?: string;
  heroHeadline: string;
  heroHeadlineBn: string;
  heroSubheadline: string;
  heroSubheadlineBn: string;
  heroDescription?: string;
  heroDescriptionBn?: string;
  heroBadge: string;
  heroBadgeBn: string;
  heroPrimaryCtaText?: string;
  heroPrimaryCtaTextBn?: string;
  heroPrimaryCtaUrl?: string;
  heroSecondaryCtaText?: string;
  heroSecondaryCtaTextBn?: string;
  heroSecondaryCtaUrl?: string;
  heroBannerImage?: string;
  heroBannerAlt?: string;
  heroBannerAltBn?: string;
  heroIllustrationUrl?: string;
  heroMobileImageUrl?: string;
  aboutTitle?: string;
  aboutTitleBn?: string;
  aboutText?: string;
  aboutTextBn?: string;
  whyChooseUs?: { id: string; title: string; titleBn: string; desc: string; descBn: string; icon: string }[];
  testimonials?: CmsTestimonialItem[];
  faqs?: CmsFaqItem[];
  statsItems?: CmsStatItem[];
  appPromo?: {
    enabled: boolean;
    badge: string;
    badgeBn: string;
    title: string;
    titleBn: string;
    description: string;
    descriptionBn: string;
    ctaText: string;
    ctaTextBn: string;
    ctaUrl: string;
  };
  legalPages?: {
    privacyPolicy: string;
    privacyPolicyBn?: string;
    termsOfService: string;
    termsOfServiceBn?: string;
    refundPolicy: string;
    refundPolicyBn?: string;
    userGuidelines?: string;
    userGuidelinesBn?: string;
    reviewStatus?: Record<'privacyPolicy' | 'termsOfService' | 'refundPolicy' | 'userGuidelines', TranslationStatus>;
  };
  seoTitle?: string;
  seoTitleBn?: string;
  metaDescription?: string;
  metaDescriptionBn?: string;
  canonicalUrl?: string;
  ogTitle?: string;
  ogTitleBn?: string;
  ogDescription?: string;
  ogDescriptionBn?: string;
  ogImageUrl?: string;
  twitterCard?: 'summary' | 'summary_large_image';
  robotsDirective?: string;
  promoBanner?: {
    enabled: boolean;
    text: string;
    textBn: string;
    linkUrl?: string;
  };
  sections?: CmsHomepageSectionConfig[];
  navigationMenu?: CmsNavItem[];
  footerConfig?: CmsFooterConfig;
  robotsConfig?: RobotsConfig;
  analyticsConfig?: WebsiteAnalyticsConfig;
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
  maintenanceMode?: boolean;
  launchMode?: 'development' | 'staging' | 'limited_verification' | 'public';
  defaultLanguage: string;
  fallbackLanguage?: string;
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
  liveTodayCount?: number;
  completedClassesCount?: number;
  cancelledClassesCount?: number;
  pendingRecordingsCount?: number;
  processingRecordingsCount?: number;
  publishedRecordingsCount?: number;
  totalExams: number;
  activeExams: number;
  upcomingExamsCount?: number;
  totalAssignmentsCount?: number;
  pendingEvaluationsCount?: number;
  pendingManualExamGradingsCount?: number;
  questionBankSize?: number;
  questionsAwaitingReviewCount?: number;
  recentAssessmentActivity?: { id: string; title: string; type: string; timestamp: string }[];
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

// =========================================================================
// STEP 13: EXTENSIBLE PHYSICS & STEM LEARNING TOOLKIT
// =========================================================================

export type ToolkitWorkflowStatus =
  | 'draft'
  | 'in_review'
  | 'approved'
  | 'published'
  | 'needs_revision'
  | 'unpublished'
  | 'archived';

export type ToolkitAccessScope = 'public' | 'logged_in' | 'program' | 'course' | 'enrolled';

export type ToolkitItemType = 'formula' | 'concept' | 'constant' | 'diagram' | 'revision';

export interface ToolkitSeoMeta {
  seoTitle?: string;
  metaDescription?: string;
  slug?: string;
  ogImageUrl?: string;
}

export interface ToolkitContentLinks {
  programIds?: string[];
  classLevels?: string[];
  courseIds?: string[];
  chapterIds?: string[];
  topicIds?: string[];
  lessonIds?: string[];
  recordedClassIds?: string[];
  materialIds?: string[];
  assignmentIds?: string[];
  examIds?: string[];
  practiceTopic?: string;
  relatedFormulaIds?: string[];
  relatedConceptIds?: string[];
  relatedDiagramIds?: string[];
  relatedConstantIds?: string[];
}

export interface ToolkitSubjectConfig {
  id: string;
  name: string;
  nameBn: string;
  enabled: boolean;
  active?: boolean;
  comingSoon?: boolean;
  description?: string;
  descriptionBn?: string;
  displayOrder: number;
}

export interface ToolkitCategory {
  id: string;
  subject: string;
  name: string;
  nameBn: string;
  slug?: string;
  description?: string;
  descriptionBn?: string;
  displayOrder: number;
  active: boolean;
}

export interface ToolkitTag {
  id: string;
  subject: string;
  label: string;
  labelBn: string;
  name?: string;
  nameBn?: string;
  slug?: string;
  active: boolean;
}

export interface ToolkitVariableDef {
  symbol: string;
  meaning: string;
  meaningBn: string;
  unit: string;
}

export interface ToolkitFormula {
  id: string;
  subject: string;
  category: string;
  chapter: string;
  chapterBn: string;
  topic: string;
  topicBn: string;
  programIds: string[];
  classLevels: string[];
  examTags: string[];
  examRelevance?: string | string[];
  difficulty: 'foundational' | 'intermediate' | 'advanced' | 'easy' | 'medium' | 'hard';
  title: string;
  titleBn: string;
  formulaExpression: string;
  formulaUnicode?: string;
  variables: ToolkitVariableDef[];
  siUnits: string;
  conditions: string;
  conditionsBn: string;
  explanation: string;
  explanationBn: string;
  commonMistakes?: string;
  commonMistakesBn?: string;
  exampleProblem: string;
  exampleProblemBn: string;
  relatedFormulaIds: string[];
  tags: string[];
  languageScope: 'en' | 'bn' | 'both';
  accessScope: ToolkitAccessScope;
  allowedProgramIds?: string[];
  allowedCourseIds?: string[];
  links?: ToolkitContentLinks;
  seo?: ToolkitSeoMeta;
  status: ToolkitWorkflowStatus;
  reviewNotes?: string;
  reviewedBy?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  displayOrder: number;
  version: number;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  createdByName?: string;
  updatedBy?: string;
  updatedByName?: string;
}

export interface ToolkitCalculatorInputDef {
  id: string;
  symbol: string;
  label: string;
  labelBn: string;
  unitCategory?: string;
  unitCategoryId?: string;
  defaultUnit?: string;
  defaultUnitId?: string;
  allowedUnits?: string[];
  required?: boolean;
  min?: number;
  max?: number;
  allowZero?: boolean;
  allowNegative?: boolean;
  placeholder?: string;
  defaultValue?: string | number;
}

export type ToolkitCalculatorValidationRule =
  | 'denominator_nonzero'
  | 'positive_mass'
  | 'positive_distance'
  | 'positive_time'
  | 'positive_wavelength'
  | 'kelvin_nonnegative'
  | 'lens_u_plus_f_nonzero'
  | 'parallel_r_sum_nonzero';

export interface ToolkitCalculatorOutputDef {
  id: string;
  label: string;
  labelBn: string;
  symbol: string;
  expression: string; // Evaluated strictly via safe whitelisted math AST evaluator
  resultUnit?: string;
  unit?: string;
  significantFigures?: number;
  substitutionTemplate?: string; // e.g. "{I} A × {R} Ω"
}

export interface ToolkitCalculatorDef {
  id: string;
  subject: string;
  category: 'Mechanics' | 'Gravitation' | 'Electricity' | 'Waves' | 'Optics' | 'Thermal Physics' | 'Modern Physics' | string;
  name: string;
  nameBn: string;
  formulaDisplay: string;
  formulaId?: string;
  inputs: ToolkitCalculatorInputDef[];
  outputs: ToolkitCalculatorOutputDef[];
  validationRules: ToolkitCalculatorValidationRule[];
  constantsUsed?: Record<string, number>;
  precisionDigits?: number;
  assumptions: string;
  assumptionsBn: string;
  explanation: string;
  explanationBn: string;
  example?: string;
  exampleBn?: string;
  programIds: string[];
  classLevels: string[];
  examTags: string[];
  tags: string[];
  languageScope: 'en' | 'bn' | 'both';
  accessScope: ToolkitAccessScope;
  allowedProgramIds?: string[];
  allowedCourseIds?: string[];
  links?: ToolkitContentLinks;
  seo?: ToolkitSeoMeta;
  status: ToolkitWorkflowStatus;
  reviewNotes?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  displayOrder: number;
  version: number;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
  updatedBy?: string;
}

export interface ToolkitUnitDef {
  id: string;
  symbol: string;
  name: string;
  nameBn: string;
  system: 'SI' | 'CGS' | 'Imperial' | 'Other';
  factorToBase: number;
  offsetToBase?: number;
  exactNote?: string;
}

export interface ToolkitUnitCategory {
  id: string;
  subject: string;
  name: string;
  nameBn: string;
  conversionKind?: 'multiplicative' | 'affine_temperature' | 'scale';
  conversionModel?: 'multiplicative' | 'affine_temperature' | 'scale';
  baseUnitId: string;
  safetyNote?: string;
  safetyNoteBn?: string;
  units: ToolkitUnitDef[];
  displayOrder: number;
  status: ToolkitWorkflowStatus;
  version: number;
  updatedAt: string;
}

export interface ToolkitConstant {
  id: string;
  subject: string;
  category?: string;
  name: string;
  nameBn: string;
  symbol: string;
  valueDisplay: string;
  numericValue: number;
  educationalApproximation?: string;
  acceptedPrecision: string;
  isExactByDefinition: boolean;
  unit: string;
  description: string;
  descriptionBn: string;
  sourceReference: string;
  chapter?: string;
  topics: string[];
  programIds: string[];
  classLevels: string[];
  examTags: string[];
  tags: string[];
  languageScope: 'en' | 'bn' | 'both';
  accessScope: ToolkitAccessScope;
  links?: ToolkitContentLinks;
  seo?: ToolkitSeoMeta;
  status: ToolkitWorkflowStatus;
  reviewNotes?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  displayOrder: number;
  version: number;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
  updatedBy?: string;
}

export interface ToolkitConcept {
  id: string;
  subject: string;
  category: string;
  chapter: string;
  chapterBn: string;
  topic: string;
  topicBn: string;
  title: string;
  titleBn: string;
  shortDefinition: string;
  shortDefinitionBn: string;
  quickUnderstanding: string;
  quickUnderstandingBn: string;
  deeperExplanation?: string;
  deeperExplanationBn?: string;
  detailedExplanation?: string;
  detailedExplanationBn?: string;
  keyIdea?: string;
  keyIdeaBn?: string;
  example?: string;
  exampleBn?: string;
  workedExample?: string;
  workedExampleBn?: string;
  commonMisconceptions?: string;
  commonMisconceptionsBn?: string;
  misconceptions?: string;
  misconceptionsBn?: string;
  formulaIds?: string[];
  diagramIds?: string[];
  relatedConceptIds?: string[];
  programIds: string[];
  classLevels: string[];
  examTags: string[];
  tags: string[];
  languageScope: 'en' | 'bn' | 'both';
  accessScope: ToolkitAccessScope;
  allowedProgramIds?: string[];
  allowedCourseIds?: string[];
  links?: ToolkitContentLinks;
  seo?: ToolkitSeoMeta;
  status: ToolkitWorkflowStatus;
  reviewNotes?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  displayOrder: number;
  version: number;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
  updatedBy?: string;
}

export type ToolkitDiagramTemplateKey =
  | 'circuit_ohms'
  | 'convex_lens_rays'
  | 'projectile_trajectory'
  | 'inclined_plane_fbd'
  | 'wave_transverse'
  | 'electromagnetic_induction'
  | 'custom_upload';

export interface ToolkitDiagram {
  id: string;
  subject: string;
  category: string;
  chapter: string;
  chapterBn: string;
  topic: string;
  topicBn?: string;
  title: string;
  titleBn: string;
  description: string;
  descriptionBn: string;
  resourceType:
    | 'diagram'
    | 'Physics Diagram'
    | 'Graph'
    | 'Circuit Diagram'
    | 'Ray Diagram'
    | 'Force Diagram'
    | 'Motion Graph'
    | 'Wave Diagram'
    | 'Optics Diagram'
    | 'Electromagnetic Diagram'
    | 'Experimental Setup';
  svgTemplateKey?: ToolkitDiagramTemplateKey;
  imageUrl?: string;
  assetId?: string;
  imageAssetId?: string;
  altText: string;
  altTextBn: string;
  caption: string;
  captionBn: string;
  textExplanation: string;
  textExplanationBn: string;
  sourceMetadata?: string;
  rightsMetadata?: string;
  programIds: string[];
  classLevels: string[];
  examTags: string[];
  tags: string[];
  languageScope: 'en' | 'bn' | 'both';
  accessScope: ToolkitAccessScope;
  allowedProgramIds?: string[];
  allowedCourseIds?: string[];
  links?: ToolkitContentLinks;
  seo?: ToolkitSeoMeta;
  status: ToolkitWorkflowStatus;
  reviewNotes?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  displayOrder: number;
  version: number;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
  updatedBy?: string;
}

export interface ToolkitRevisionCard {
  id: string;
  subject: string;
  category: string;
  chapter: string;
  chapterBn: string;
  topic: string;
  topicBn: string;
  title: string;
  titleBn: string;
  revisionMode: 'chapter' | 'topic' | 'exam' | 'quick_5min';
  keyFormulasSummary: string;
  keyFormulasSummaryBn: string;
  definitionsAndLaws: string;
  definitionsAndLawsBn: string;
  importantRelationships?: string;
  importantRelationshipsBn?: string;
  commonMistakes: string;
  commonMistakesBn: string;
  tipChecklist?: string[];
  tipChecklistBn?: string[];
  estimatedMinutes?: number;
  formulaIds?: string[];
  constantIds?: string[];
  diagramIds?: string[];
  conceptIds?: string[];
  programIds: string[];
  classLevels: string[];
  examTags: string[];
  tags: string[];
  languageScope: 'en' | 'bn' | 'both';
  accessScope: ToolkitAccessScope;
  allowedProgramIds?: string[];
  allowedCourseIds?: string[];
  links?: ToolkitContentLinks;
  seo?: ToolkitSeoMeta;
  status: ToolkitWorkflowStatus;
  reviewNotes?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  displayOrder: number;
  version: number;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
  updatedBy?: string;
}

export interface ToolkitBookmark {
  id: string;
  userId: string;
  itemType: ToolkitItemType;
  itemId: string;
  subject: string;
  createdAt: string;
  platform: 'web' | 'mobile';
}

export interface ToolkitViewedEntry {
  id: string;
  userId: string;
  itemType: ToolkitItemType | 'calculator';
  itemId: string;
  title: string;
  titleBn?: string;
  subject: string;
  chapter?: string;
  viewedAt: string;
  platform: 'web' | 'mobile';
}

export interface ToolkitCalculatorHistoryEntry {
  id: string;
  userId: string;
  calculatorId: string;
  calculatorName: string;
  calculatorNameBn?: string;
  inputs: { id: string; label?: string; value: string | number; unit: string }[];
  outputs: { label: string; symbol?: string; formatted: string; unit: string }[];
  createdAt: string;
  platform: 'web' | 'mobile';
}

export interface ToolkitVersionRecord {
  id: string;
  entityType: ToolkitItemType | 'calculator' | 'unit_category';
  entityId: string;
  version: number;
  title: string;
  changeSummary: string;
  previousSnapshot?: unknown;
  currentSnapshot: unknown;
  actorId: string;
  actorName: string;
  actorRole: string;
  createdAt: string;
}

export interface ToolkitSystemConfig {
  requireScientificReviewBeforePublish: boolean;
  enablePublicToolkitSeo: boolean;
  enableOfflineToolkitCache?: boolean;
  defaultDisplaySigFigs: number;
  defaultPrecisionDigits?: number;
  offlineCacheAllowedScopes: ('public' | 'logged_in')[];
  subjects: ToolkitSubjectConfig[];
  updatedAt?: string;
  updatedBy?: string;
}

export interface ToolkitBundleResponse {
  config: ToolkitSystemConfig;
  categories: ToolkitCategory[];
  tags: ToolkitTag[];
  formulas: ToolkitFormula[];
  calculators: ToolkitCalculatorDef[];
  unitCategories: ToolkitUnitCategory[];
  constants: ToolkitConstant[];
  concepts: ToolkitConcept[];
  diagrams: ToolkitDiagram[];
  revisionCards: ToolkitRevisionCard[];
  bookmarks: ToolkitBookmark[];
  recentlyViewed: ToolkitViewedEntry[];
  calculatorHistory: ToolkitCalculatorHistoryEntry[];
  recommendedTopics: string[];
}

// ==========================================
// STEP 14: BENGALI + ENGLISH MULTILINGUAL ARCHITECTURE
// ==========================================

export type TranslationStatus =
  | 'missing'
  | 'draft'
  | 'in_translation'
  | 'review_required'
  | 'approved'
  | 'published'
  | 'unpublished'
  | 'archived';

export interface LocalizationLanguage {
  id: string;
  code: string; // e.g. 'bn', 'en'
  name: string; // Display name e.g. 'Bengali'
  nativeName: string; // e.g. 'বাংলা'
  locale: string; // e.g. 'bn-IN', 'en-IN'
  direction: 'ltr' | 'rtl';
  active: boolean;
  isDefault: boolean;
  isFallback: boolean;
  displayOrder: number;
  updatedAt: string;
  updatedBy?: string;
}

export type TranslationNamespace =
  | 'common'
  | 'navigation'
  | 'authentication'
  | 'dashboard'
  | 'courses'
  | 'lessons'
  | 'assignments'
  | 'exams'
  | 'results'
  | 'attendance'
  | 'notifications'
  | 'payments'
  | 'enrollment'
  | 'toolkit'
  | 'profile'
  | 'support'
  | 'admin'
  | 'teacher'
  | 'legal';

export interface UiTranslationRecord {
  id: string;
  key: string; // e.g. 'navigation.home', 'common.save'
  namespace: TranslationNamespace;
  values: Record<string, string>; // { bn: '...', en: '...' }
  statuses: Record<string, TranslationStatus>;
  requiredVariables?: string[];
  description?: string;
  updatedAt: string;
  updatedBy?: string;
}

export type LocalizableEntityType =
  | 'program'
  | 'course'
  | 'chapter'
  | 'lesson'
  | 'material'
  | 'recorded_class'
  | 'question'
  | 'exam'
  | 'assignment'
  | 'announcement'
  | 'toolkit_formula'
  | 'toolkit_concept'
  | 'cms_section'
  | 'legal_page'
  | 'cms_page'
  | 'cms_faq'
  | 'cms_testimonial'
  | 'cms_nav';

export interface ContentTranslationRecord {
  id: string;
  entityType: LocalizableEntityType;
  entityId: string;
  entityTitle?: string;
  language: string;
  field: string; // e.g. 'title', 'description', 'instructions'
  value: string;
  status: TranslationStatus;
  translatorId?: string;
  translatorName?: string;
  reviewerId?: string;
  reviewerName?: string;
  reviewNotes?: string;
  reviewedAt?: string;
  publishedAt?: string;
  version: number;
  updatedAt: string;
}

export interface ContentTranslationVersion {
  id: string;
  translationId: string;
  entityType: LocalizableEntityType;
  entityId: string;
  language: string;
  field: string;
  version: number;
  value: string;
  status: TranslationStatus;
  editorId: string;
  editorName: string;
  changeSummary: string;
  createdAt: string;
}

export interface TerminologyGlossaryEntry {
  id: string;
  englishTerm: string;
  bengaliTerm: string;
  subject: string;
  definition: string;
  definitionBn?: string;
  preferredTranslation: string;
  alternativeTranslations: string[];
  status: TranslationStatus;
  updatedAt: string;
  updatedBy?: string;
}

export interface LocalizationSystemConfig {
  defaultLanguage: string;
  fallbackLanguage: string;
  allowContentFallback: boolean;
  autoDetectGuestLocale: boolean;
  firstLaunchPromptEnabled: boolean;
  updatedAt: string;
  updatedBy?: string;
}

export interface LocalizationCoverageReport {
  totalUiKeys: number;
  bengaliTranslatedKeys: number;
  englishTranslatedKeys: number;
  missingBengaliKeys: number;
  missingEnglishKeys: number;
  pendingReviewCount: number;
  publishedTranslationsCount: number;
  totalContentRecords: number;
  glossaryCount: number;
  byEntity: {
    entityType: string;
    total: number;
    bnReady: number;
    enReady: number;
    missingBn: number;
    missingEn: number;
  }[];
}

export interface LocalizationBundleResponse {
  config: LocalizationSystemConfig;
  languages: LocalizationLanguage[];
  activeLanguage: string;
  fallbackLanguage: string;
  uiStrings: Record<string, Record<string, string>>; // keyed by lang -> { [key]: value } (strictly requested + fallback)
  contentOverrides: Record<string, Record<string, Record<string, string>>>; // entityType:entityId -> lang -> field -> val
  glossary: TerminologyGlossaryEntry[];
  userPreference?: {
    preferredLanguage?: string;
    fallbackLanguage?: string;
    languageUpdatedAt?: string;
  };
}

export interface AdminLocalizationDashboardResponse {
  config: LocalizationSystemConfig;
  languages: LocalizationLanguage[];
  uiRecords: UiTranslationRecord[];
  contentTranslations: ContentTranslationRecord[];
  versions: ContentTranslationVersion[];
  glossary: TerminologyGlossaryEntry[];
  coverage: LocalizationCoverageReport;
}

// =========================================================================
// STEP 15: CENTRALIZED WEBSITE CMS, SAFE PAGE BUILDER, REVISIONS & SEO
// =========================================================================

export type WebsitePermission =
  | 'website.view'
  | 'website.create'
  | 'website.edit'
  | 'website.publish'
  | 'website.unpublish'
  | 'website.archive'
  | 'website.schedule'
  | 'website.restore_revision'
  | 'website.manage_navigation'
  | 'website.manage_seo'
  | 'website.manage_media';

export type CmsPageLifecycleStatus = 'draft' | 'published' | 'unpublished' | 'archived';

export type CmsBlockType =
  | 'heading'
  | 'text'
  | 'image'
  | 'banner'
  | 'button'
  | 'card_grid'
  | 'course_grid'
  | 'program_grid'
  | 'faculty_grid'
  | 'faq'
  | 'testimonial'
  | 'announcement_list'
  | 'video_embed'
  | 'cta'
  | 'divider'
  | 'feature_list'
  | 'contact_block';

export interface CmsBlockCardItem {
  id: string;
  title: string;
  titleBn?: string;
  body: string;
  bodyBn?: string;
  badge?: string;
  badgeBn?: string;
  linkUrl?: string;
  linkText?: string;
  linkTextBn?: string;
}

export interface CmsPageBlock {
  id: string;
  type: CmsBlockType;
  visible: boolean;
  order: number;
  title?: string;
  titleBn?: string;
  subtitle?: string;
  subtitleBn?: string;
  body?: string;
  bodyBn?: string;
  imageUrl?: string;
  imageAlt?: string;
  imageAltBn?: string;
  ctaText?: string;
  ctaTextBn?: string;
  ctaUrl?: string;
  secondaryCtaText?: string;
  secondaryCtaTextBn?: string;
  secondaryCtaUrl?: string;
  videoUrl?: string;
  items?: CmsBlockCardItem[];
  listItems?: string[];
  listItemsBn?: string[];
  programId?: string;
  limit?: number;
  accentTone?: 'default' | 'saffron' | 'dark';
}

export interface CmsPage {
  id: string;
  slug: string; // e.g. 'about', 'contact', 'faq', 'faculty', 'batches', 'privacy-policy', or custom 'scholarship-2026'
  routePath: string; // canonical route path e.g. '/about', '/p/scholarship-2026'
  pageType: 'system' | 'custom' | 'legal';
  title: string;
  titleBn: string;
  excerpt?: string;
  excerptBn?: string;
  blocks: CmsPageBlock[];
  status: CmsPageLifecycleStatus;
  scheduledAt?: string;
  unpublishAt?: string;
  publishedAt?: string;
  languageScope: 'en' | 'bn' | 'both';
  showInNav?: boolean;
  showInFooter?: boolean;
  includeInSitemap?: boolean;
  seo?: CmsEntitySeoMeta;
  version: number;
  createdAt: string;
  createdBy?: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface CmsPageRevision {
  id: string;
  pageId: string;
  version: number;
  snapshot: Omit<CmsPage, 'id'>;
  changedFields: string[];
  changeSummary: string;
  actorId: string;
  actorName: string;
  createdAt: string;
}

export interface CmsRedirectRule {
  id: string;
  fromPath: string;
  toPath: string;
  statusCode: 301 | 302;
  active: boolean;
  reason?: string;
  hitCount?: number;
  createdAt: string;
  createdBy?: string;
  updatedAt: string;
}

export type CmsScheduleAction = 'draft' | 'publish' | 'unpublish' | 'archive' | 'schedule';

export interface SeoDiagnosticItem {
  id: string;
  severity: 'error' | 'warning' | 'info';
  entityType: 'page' | 'program' | 'course' | 'redirect' | 'robots' | 'analytics';
  entityId?: string;
  entityTitle: string;
  path?: string;
  message: string;
}

export interface SeoDiagnosticsReport {
  checkedAt: string;
  totalIndexableUrls: number;
  missingTitleCount: number;
  missingDescriptionCount: number;
  duplicateSlugCount: number;
  duplicateTitleCount: number;
  brokenInternalLinksCount: number;
  activeRedirectsCount: number;
  robotsAllowIndexing: boolean;
  analyticsConfigured: boolean;
  analyticsProvider: WebsiteAnalyticsConfig['provider'];
  issues: SeoDiagnosticItem[];
}

export interface CmsPublicBundle {
  etag: string;
  generatedAt: string;
  websiteCms: WebsiteCmsConfig;
  pages: CmsPage[];
  navigationMenu: CmsNavItem[];
  footerConfig: CmsFooterConfig;
  faculty: PublicFacultyCard[];
  programs: Program[];
  redirects: { fromPath: string; toPath: string; statusCode: 301 | 302 }[];
  analyticsConfig: WebsiteAnalyticsConfig;
  robotsAllowIndexing: boolean;
}


