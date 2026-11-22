import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  INITIAL_SETTINGS,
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
  INITIAL_COUPONS,
  INITIAL_ORDERS,
  INITIAL_ENQUIRIES,
  INITIAL_NOTIFICATIONS,
  INITIAL_AUDIT_LOGS,
  INITIAL_PROGRAMS
} from '../src/data/mockData';
import {
  User,
  UserRole,
  UserSession,
  Program,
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
  StudentPracticeState,
  Assignment,
  AssignmentSubmission,
  StudentProgress,
  Coupon,
  PaymentOrder,
  ContactEnquiry,
  AppNotification,
  AuditLog,
  AppSettings,
  StudentDoubt,
  UploadedAsset,
  Enrollment,
  ContentRevision,
  AttendanceRecord,
  BatchWorkflowStatus
} from '../src/types';

export interface PasswordRecord {
  salt: string;
  hash: string;
}

export interface DatabaseState {
  seedVersion?: number;
  appSettings: AppSettings;
  programs: Program[];
  users: User[];
  sessions: UserSession[];
  passwords: Record<string, PasswordRecord>;
  boards: Board[];
  mediums: Medium[];
  classes: ClassLevel[];
  subjects: Subject[];
  topics: AcademicTopic[];
  courses: Course[];
  batches: Batch[];
  liveClasses: LiveClass[];
  recordedClasses: RecordedClass[];
  studyMaterials: StudyMaterial[];
  exams: Exam[];
  examAttempts: ExamAttempt[];
  examSessions: ExamSession[];
  practiceStates: StudentPracticeState[];
  assignments: Assignment[];
  assignmentSubmissions: AssignmentSubmission[];
  doubts: StudentDoubt[];
  studentProgress: StudentProgress[];
  coupons: Coupon[];
  orders: PaymentOrder[];
  enquiries: ContactEnquiry[];
  notifications: AppNotification[];
  auditLogs: AuditLog[];
  uploads: UploadedAsset[];
  enrollments: Enrollment[];
  revisions: ContentRevision[];
  attendance: AttendanceRecord[];
}

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'database.json');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');

// Ephemeral per-process fallback secret for local dev when SESSION_SECRET isn't configured
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');
function getSessionSecret(): string {
  return process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : EPHEMERAL_SECRET;
}

function getContentSigningSecret(): string {
  return process.env.CONTENT_SIGNING_SECRET && process.env.CONTENT_SIGNING_SECRET.trim().length >= 16
    ? process.env.CONTENT_SIGNING_SECRET.trim()
    : getSessionSecret();
}

export function signProtectedAssetToken(payload: {
  assetId: string;
  userId: string;
  ttlMs?: number;
}): string {
  const data = {
    aid: payload.assetId,
    uid: payload.userId,
    exp: Date.now() + (payload.ttlMs || 1000 * 60 * 15) // 15 min temporary URL
  };
  const encoded = Buffer.from(JSON.stringify(data), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getContentSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyProtectedAssetToken(
  token: string | undefined | null,
  expectedAssetId: string
): { aid: string; uid: string; exp: number } | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  try {
    const expected = crypto
      .createHmac('sha256', getContentSigningSecret())
      .update(encoded)
      .digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      aid: string;
      uid: string;
      exp: number;
    };
    if (!decoded || decoded.aid !== expectedAssetId || Date.now() > decoded.exp) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function hashPassword(plain: string): PasswordRecord {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(plain, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPassword(plain: string, record?: PasswordRecord): boolean {
  if (!record || !plain) return false;
  try {
    const derived = crypto.scryptSync(plain, record.salt, 64);
    const stored = Buffer.from(record.hash, 'hex');
    if (derived.length !== stored.length) return false;
    return crypto.timingSafeEqual(derived, stored);
  } catch {
    return false;
  }
}

export interface TokenPayload {
  sub: string;
  role: UserRole;
  name: string;
  sid?: string;
  iat: number;
  exp: number;
}

export function signToken(user: User, ttlMs = 1000 * 60 * 60 * 24 * 7, sid?: string): string {
  const payload: TokenPayload = {
    sub: user.id,
    role: user.role,
    name: user.name,
    sid,
    iat: Date.now(),
    exp: Date.now() + ttlMs
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifyToken(token?: string | null): TokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  try {
    const expected = crypto
      .createHmac('sha256', getSessionSecret())
      .update(encoded)
      .digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!decoded.sub || Date.now() > decoded.exp) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function sanitizeString(val: string): string {
  return val
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .trim();
}

export function sanitizePayload<T>(input: T): T {
  if (typeof input === 'string') {
    return sanitizeString(input) as unknown as T;
  }
  if (Array.isArray(input)) {
    return input.map(item => sanitizePayload(item)) as unknown as T;
  }
  if (input && typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      // Skip rewriting binary base64 data fields
      if (k === 'dataBase64') {
        out[k] = v;
      } else {
        out[k] = sanitizePayload(v);
      }
    }
    return out as T;
  }
  return input;
}

export function isAdminRole(role?: UserRole): boolean {
  return (
    role === 'super_admin' ||
    role === 'admin' ||
    role === 'academic_admin' ||
    role === 'finance_admin' ||
    role === 'content_manager' ||
    role === 'support_staff'
  );
}

export const DEFAULT_ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  student: [],
  teacher: [
    'view_assigned_batches',
    'manage_authorized_lessons',
    'upload_authorized_materials',
    'manage_assigned_live_classes',
    'view_permitted_student_performance',
    'course_manage',
    'live_classes',
    'grading',
    'doubts_reply'
  ],
  super_admin: [
    'all_access',
    'security_config',
    'content_manage',
    'academic_structure',
    'financial_reports',
    'refund_orders',
    'student_database',
    'system_settings',
    'cms_publish',
    'support_enquiries'
  ],
  admin: ['content_manage', 'academic_structure', 'student_database', 'cms_publish'],
  academic_admin: ['content_manage', 'academic_structure', 'student_database'],
  finance_admin: ['financial_reports', 'refund_orders'],
  content_manager: ['content_manage', 'academic_structure', 'cms_publish'],
  support_staff: ['student_database', 'support_enquiries']
};

const INITIAL_TOPICS: AcademicTopic[] = [
  {
    id: 'topic-1',
    courseId: 'course-10-madhyamik',
    subjectId: 'sub-phy',
    classId: 'class-10',
    chapterTitle: 'Thermal Phenomena & Gas Laws',
    chapterTitleBn: 'গ্যাসের আচরণ ও তাপীয় ঘটনা',
    title: "Boyle's Law, Charles's Law & Ideal Gas Equation (PV = nRT)",
    titleBn: 'বয়েল ও চার্লসের সূত্র এবং আদর্শ গ্যাস সমীকরণ',
    moduleType: 'chapter',
    difficulty: 'easy',
    durationMinutes: 65,
    order: 1,
    active: true
  },
  {
    id: 'topic-2',
    courseId: 'course-10-madhyamik',
    subjectId: 'sub-phy',
    classId: 'class-10',
    chapterTitle: 'Light & Ray Optics',
    chapterTitleBn: 'আলো ও প্রতিসরণ',
    title: 'Refraction through Prism, Lenses & Total Internal Reflection',
    titleBn: 'প্রিজম ও লেন্সের প্রতিসরণ এবং অভ্যন্তরীণ পূর্ণ প্রতিফলন',
    moduleType: 'topic',
    difficulty: 'medium',
    durationMinutes: 85,
    order: 2,
    active: true
  },
  {
    id: 'topic-3',
    courseId: 'course-10-madhyamik',
    subjectId: 'sub-phy',
    classId: 'class-10',
    chapterTitle: 'Current Electricity',
    chapterTitleBn: 'চলতড়িৎ ও ওহমের সূত্র',
    title: "Ohm's Law, Resistor Combinations & Joule's Heating Law",
    titleBn: 'ওহমের সূত্র, রোধের সমবায় ও জুলের তাপীয় ফল',
    moduleType: 'module',
    difficulty: 'medium',
    durationMinutes: 90,
    order: 3,
    active: true
  },
  {
    id: 'topic-4',
    courseId: 'course-jee-mains',
    subjectId: 'sub-phy',
    classId: 'class-11',
    chapterTitle: 'Rotational Dynamics',
    chapterTitleBn: 'ঘূর্ণন গতিবিদ্যা',
    title: 'Moment of Inertia, Torque & Conservation of Angular Momentum',
    titleBn: 'জড়তা ভ্রামক, টর্ক ও কৌণিক ভরবেগের সংরক্ষণ সূত্র',
    moduleType: 'topic',
    difficulty: 'hard',
    durationMinutes: 110,
    order: 4,
    active: true
  },
  {
    id: 'topic-5',
    courseId: 'course-10-madhyamik',
    subjectId: 'sub-phy',
    classId: 'class-10',
    chapterTitle: 'Current Electricity Assessment',
    chapterTitleBn: 'চলতড়িৎ অধ্যায়ভিত্তিক মূল্যায়ন',
    title: 'Current Electricity Weekly Board Pattern Test',
    titleBn: 'চলতড়িৎ সাপ্তাহিক বোর্ড মক টেস্ট',
    moduleType: 'assessment',
    difficulty: 'medium',
    durationMinutes: 30,
    order: 5,
    active: true
  }
];

function createSeedDatabase(): DatabaseState {
  const passwords: Record<string, PasswordRecord> = {};
  const defaultPass = hashPassword('physics123');
  INITIAL_USERS.forEach(u => {
    passwords[u.id] = { ...defaultPass };
  });

  const seededSettings: AppSettings = {
    ...INITIAL_SETTINGS,
    uploadMaxMb: 15,
    paymentConfigStatus: {
      gatewayConfigured: Boolean(process.env.PAYMENT_GATEWAY_KEY_ID),
      webhookConfigured: Boolean(process.env.PAYMENT_GATEWAY_WEBHOOK_SECRET),
      smtpConfigured: Boolean(process.env.SMTP_HOST)
    },
    websiteCms: {
      publishStatus: 'published',
      aboutTitle: 'About PHYSICS FORWARD',
      aboutTitleBn: 'ফিজিক্স ফরওয়ার্ড সম্পর্কে',
      aboutText:
        'Founded in Contai by Suman Acharya & Subrata Acharya, PHYSICS FORWARD delivers rigorous concept-first physics education for school boards and national entrance exams.',
      aboutTextBn:
        'সুব্রত আচার্য ও সুমন আচার্যের তত্ত্বাবধানে কাঁথি থেকে পরিচালিত ফিজিক্স ফরওয়ার্ড প্রতিটি শিক্ষার্থীকে পদার্থবিজ্ঞানের গভীর ধারণা ও আত্মবিশ্বাস গড়ে তুলতে সহায়তা করে।',
      legalPages: {
        privacyPolicy:
          'PHYSICS FORWARD collects only essential student contact and enrollment records to deliver live classes, study materials, and assessment analytics. Payment credentials are never stored directly on our servers.',
        termsOfService:
          'Enrolled students receive single-user access to recorded lectures, downloadable study handouts, and timed online mock tests for the validity period of their chosen batch.',
        refundPolicy:
          'Course fee refund requests are eligible within 7 days of enrollment prior to accessing 25% of downloadable materials, processed by Finance Admin with an audit invoice.'
      },
      ...INITIAL_SETTINGS.websiteCms
    },
    mobileCms: {
      publishStatus: 'published',
      ...INITIAL_SETTINGS.mobileCms
    }
  };

  const nowIso = new Date().toISOString();

  const seededAttendance: AttendanceRecord[] = [
    {
      id: 'att-rec-1',
      batchId: 'batch-madhyamik-2026',
      batchName: 'Madhyamik 2026 Physics Batch',
      courseId: 'course-10-madhyamik',
      date: '2025-02-12',
      topic: 'Thermal Phenomena & Gas Laws',
      markedBy: 'user-teacher-subrata',
      markedByName: 'Subrata Acharya, M.Sc. (Physics)',
      entries: [
        {
          studentId: 'user-student-rahul',
          studentName: 'Rahul Das',
          status: 'present',
          remarks: 'Active participation in Boyle law numericals'
        }
      ],
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: 'att-rec-2',
      batchId: 'batch-madhyamik-2026',
      batchName: 'Madhyamik 2026 Physics Batch',
      courseId: 'course-10-madhyamik',
      date: '2025-02-14',
      topic: "Current Electricity & Ohm's Law",
      markedBy: 'user-teacher-subrata',
      markedByName: 'Subrata Acharya, M.Sc. (Physics)',
      entries: [
        {
          studentId: 'user-student-rahul',
          studentName: 'Rahul Das',
          status: 'present',
          remarks: 'Submitted classwork circuit diagram'
        }
      ],
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: 'att-rec-3',
      batchId: 'batch-hs-11-core',
      batchName: 'Class 11 HS Core Physics Batch',
      courseId: 'course-11-core',
      date: '2025-02-13',
      topic: 'Rotational Dynamics & Moment of Inertia',
      markedBy: 'user-teacher-subrata',
      markedByName: 'Subrata Acharya, M.Sc. (Physics)',
      entries: [
        {
          studentId: 'user-student-priya',
          studentName: 'Priya Mukherjee',
          status: 'present',
          remarks: 'Completed parallel axis theorem derivation'
        }
      ],
      createdAt: nowIso,
      updatedAt: nowIso
    }
  ];

  const computeInitialRate = (userId: string, fallback?: number): number | undefined => {
    const relevant = seededAttendance.flatMap(r => r.entries.filter(e => e.studentId === userId));
    const countable = relevant.filter(e => e.status !== 'excused');
    if (countable.length === 0) return fallback;
    const attended = countable.filter(e => e.status === 'present' || e.status === 'late').length;
    return Math.round((attended / countable.length) * 100);
  };

  return {
    seedVersion: 7,
    appSettings: seededSettings,
    programs: INITIAL_PROGRAMS.map(p => ({ ...p, createdAt: p.createdAt || nowIso, updatedAt: p.updatedAt || nowIso })),
    users: INITIAL_USERS.map(u => ({
      ...u,
      accountStatus: u.accountStatus || (u.active ? 'active' : 'suspended'),
      emailVerified: u.emailVerified ?? true,
      mfaEnabled: isAdminRole(u.role),
      attendanceRate: u.role === 'student' ? computeInitialRate(u.id, u.attendanceRate) : u.attendanceRate
    })),
    sessions: [],
    passwords,
    boards: INITIAL_BOARDS.map((b, i) => ({ ...b, archived: false, order: i + 1, createdAt: nowIso, updatedAt: nowIso })),
    mediums: INITIAL_MEDIUMS.map((m, i) => ({ ...m, active: true, archived: false, order: i + 1, createdAt: nowIso, updatedAt: nowIso })),
    classes: INITIAL_CLASSES.map((c, i) => ({ ...c, active: true, archived: false, order: i + 1, createdAt: nowIso, updatedAt: nowIso })),
    subjects: INITIAL_SUBJECTS.map((s, i) => ({ ...s, order: s.order ?? i + 1, createdAt: nowIso, updatedAt: nowIso })),
    topics: INITIAL_TOPICS.map(tp => ({ ...tp, archived: false, createdAt: nowIso, updatedAt: nowIso })),
    courses: INITIAL_COURSES.map(c => ({ ...c, createdAt: c.createdAt || nowIso, updatedAt: c.updatedAt || nowIso })),
    batches: INITIAL_BATCHES.map(b => {
      const workflowStatus: BatchWorkflowStatus = b.archived
        ? 'archived'
        : b.status === 'ongoing'
        ? 'active'
        : b.status === 'completed'
        ? 'completed'
        : 'published';
      const studentIds = INITIAL_USERS.filter(u => u.role === 'student' && u.currentBatchId === b.id).map(u => u.id);
      const teacherIds = b.teacherIds && b.teacherIds.length > 0 ? b.teacherIds : b.teacherId ? [b.teacherId] : [];
      return {
        ...b,
        workflowStatus,
        studentIds: b.studentIds && b.studentIds.length > 0 ? b.studentIds : studentIds,
        teacherIds,
        courseIds: b.courseIds && b.courseIds.length > 0 ? b.courseIds : b.courseId ? [b.courseId] : [],
        classTiming: b.classTiming || '7:00 PM - 8:30 PM',
        createdAt: b.createdAt || nowIso,
        updatedAt: b.updatedAt || nowIso
      };
    }),
    liveClasses: INITIAL_LIVE_CLASSES.map(l => ({
      ...l,
      provider: l.provider || 'google_meet',
      teacherId: l.teacherId || 'user-teacher-subrata',
      recordingAvailable: Boolean(l.recordingUrl || l.recordingAvailable),
      createdAt: l.createdAt || nowIso,
      updatedAt: l.updatedAt || nowIso
    })),
    recordedClasses: [...INITIAL_RECORDED_CLASSES],
    studyMaterials: [...INITIAL_STUDY_MATERIALS],
    exams: INITIAL_EXAMS.map(ex => ({
      ...ex,
      maxAttempts: ex.maxAttempts ?? 3,
      randomizeQuestions: ex.randomizeQuestions ?? false
    })),
    examAttempts: [
      {
        id: 'att-101',
        examId: 'exam-elec-weekly',
        examTitle: 'চলতড়িৎ অধ্যায়ভিত্তিক স্পেশাল মক টেস্ট',
        studentId: 'user-student-rahul',
        studentName: 'Rahul Das',
        startedAt: '2025-02-15T14:00:00Z',
        submittedAt: '2025-02-15T14:28:00Z',
        score: 28,
        totalMarks: 30,
        percentage: 93,
        passed: true,
        correctCount: 9,
        incorrectCount: 1,
        unattemptedCount: 0,
        answers: { 'q-1': 'opt-1a', 'q-2': 'opt-2a', 'q-3': 'opt-3b' },
        topicPerformance: [
          { topic: "Ohm's Law & Resistance", score: 10, total: 10 },
          { topic: 'Electric Power & Heating', score: 12, total: 14 },
          { topic: 'Instruments', score: 6, total: 6 }
        ]
      },
      {
        id: 'att-102',
        examId: 'exam-elec-weekly',
        examTitle: 'চলতড়িৎ অধ্যায়ভিত্তিক স্পেশাল মক টেস্ট',
        studentId: 'user-student-priya',
        studentName: 'Priya Mukherjee',
        startedAt: '2025-02-15T15:00:00Z',
        submittedAt: '2025-02-15T15:26:00Z',
        score: 26,
        totalMarks: 30,
        percentage: 87,
        passed: true,
        correctCount: 8,
        incorrectCount: 2,
        unattemptedCount: 0,
        answers: {},
        topicPerformance: [
          { topic: "Ohm's Law & Resistance", score: 8, total: 10 },
          { topic: 'Electric Power & Heating', score: 12, total: 14 },
          { topic: 'Instruments', score: 6, total: 6 }
        ]
      }
    ],
    assignments: INITIAL_ASSIGNMENTS.map(a => {
      const linkedBatch = a.batchId ? INITIAL_BATCHES.find(b => b.id === a.batchId) : undefined;
      return {
        ...a,
        teacherId: a.teacherId || 'user-teacher-subrata',
        courseId: a.courseId || linkedBatch?.courseId || 'course-10-madhyamik',
        submissionRule: a.submissionRule || 'file_or_text',
        createdAt: a.createdAt || nowIso,
        updatedAt: a.updatedAt || nowIso
      };
    }),
    assignmentSubmissions: [
      {
        id: 'subm-1',
        assignmentId: 'asg-1',
        assignmentTitle: 'Current Electricity: 5 Numerical Problems Solution Worksheet',
        studentId: 'user-student-rahul',
        studentName: 'Rahul Das',
        submittedAt: '2025-02-15T11:00:00Z',
        fileName: 'Rahul_Das_Current_Electricity_Solutions.pdf',
        notes: 'Completed all 5 numerical problems with diagrams and BOT unit calculations.',
        status: 'graded',
        marksAwarded: 19,
        feedback: 'Excellent work Rahul! Step-by-step units and Joule heating calculations were accurate. Keep it up.'
      },
      {
        id: 'subm-2',
        assignmentId: 'asg-1',
        assignmentTitle: 'Current Electricity: 5 Numerical Problems Solution Worksheet',
        studentId: 'user-student-priya',
        studentName: 'Priya Mukherjee',
        submittedAt: '2025-02-15T13:40:00Z',
        fileName: 'Priya_Worksheet_Ch4.pdf',
        notes: 'Please review question 4 resistor bridge equation.',
        status: 'submitted'
      }
    ],
    doubts: [
      {
        id: 'doubt-1',
        studentId: 'user-student-rahul',
        studentName: 'Rahul Das',
        studentPhone: '8972263462',
        courseId: 'course-10-madhyamik',
        courseTitle: 'Madhyamik Physical Science Complete Batch 2026',
        chapter: 'Current Electricity',
        subject: 'Physical Science',
        questionText:
          'When resistors are connected in parallel, why does the equivalent resistance become less than the smallest individual resistance? Please explain with numerical proof.',
        status: 'answered',
        teacherReply:
          'In parallel combination, 1/R_eq = 1/R1 + 1/R2. Since each term 1/Ri is positive, 1/R_eq > 1/R_min, which implies R_eq < R_min. Providing more parallel paths increases total conductance.',
        teacherName: 'Subrata Acharya (Physics Faculty)',
        repliedAt: '2025-02-15T15:30:00Z',
        createdAt: '2025-02-15T12:00:00Z'
      },
      {
        id: 'doubt-2',
        studentId: 'user-student-rahul',
        studentName: 'Rahul Das',
        studentPhone: '8972263462',
        courseId: 'course-10-madhyamik',
        courseTitle: 'Madhyamik Physical Science Complete Batch 2026',
        chapter: 'Optics',
        subject: 'Physical Science',
        questionText:
          'Sir, how to determine whether the focal length of a concave mirror should be taken as negative or positive in numerical lens maker problems?',
        status: 'pending',
        createdAt: '2025-02-15T17:15:00Z'
      }
    ],
    studentProgress: [
      {
        studentId: 'user-student-rahul',
        completedLessonIds: ['les-m-1'],
        completedRecordingIds: ['rec-1'],
        completedChapterIds: [],
        videoPositions: { 'rec-2': 140 },
        bookmarks: [
          {
            id: 'bm-seed-1',
            itemType: 'recording',
            itemId: 'rec-1',
            courseId: 'course-10-madhyamik',
            title: "Ohm's Law Derivation Checkpoint",
            timestampSeconds: 185,
            createdAt: nowIso
          }
        ],
        learningHistory: [
          {
            itemType: 'lesson',
            itemId: 'les-m-1',
            courseId: 'course-10-madhyamik',
            title: 'Thermal Expansion & Gas Laws Basics',
            accessedAt: nowIso,
            platform: 'web'
          }
        ],
        lastLessonId: 'les-m-1',
        lastWatchedRecordingId: 'rec-2',
        lastCourseId: 'course-10-madhyamik',
        lastPlatform: 'web',
        updatedAt: nowIso
      }
    ],
    coupons: [...INITIAL_COUPONS],
    orders: [...INITIAL_ORDERS],
    enquiries: [...INITIAL_ENQUIRIES],
    notifications: [...INITIAL_NOTIFICATIONS],
    auditLogs: INITIAL_AUDIT_LOGS.map(l => ({ ...l, status: 'success' })),
    uploads: [],
    enrollments: INITIAL_USERS.filter(u => u.role === 'student').flatMap(st =>
      (st.enrolledCourseIds || []).map((courseId, idx) => {
        const course = INITIAL_COURSES.find(c => c.id === courseId);
        return {
          id: `enr-${st.id}-${courseId}-${idx + 1}`,
          studentId: st.id,
          studentName: st.name,
          courseId,
          courseTitle: course?.title || courseId,
          programId: course?.programId,
          batchId: st.currentBatchId,
          status: 'active' as const,
          enrolledAt: st.createdAt || nowIso,
          updatedAt: nowIso
        };
      })
    ),
    revisions: [],
    attendance: seededAttendance,
    examSessions: [],
    practiceStates: []
  };
}

export function loadDatabase(): DatabaseState {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DatabaseState>;
      const seed = createSeedDatabase();
      // Merge with seed safely so newly introduced top-level keys always exist
      const merged: DatabaseState = {
        ...seed,
        ...parsed,
        appSettings: {
          ...seed.appSettings,
          ...(parsed.appSettings || {}),
          paymentConfigStatus: {
            gatewayConfigured: Boolean(process.env.PAYMENT_GATEWAY_KEY_ID),
            webhookConfigured: Boolean(process.env.PAYMENT_GATEWAY_WEBHOOK_SECRET),
            smtpConfigured: Boolean(process.env.SMTP_HOST)
          }
        }
      };

      // Idempotent v2 migration: ensure WBJEE program, multi-subject defaults, and related seeded records exist
      if ((parsed.seedVersion || 1) < 2) {
        merged.programs = (merged.programs || []).map(p => ({
          ...p,
          subjectIds:
            p.subjectIds && p.subjectIds.length > 0
              ? p.subjectIds
              : p.id === 'prog-wbjee' || p.code === 'wbjee'
              ? ['sub-phy', 'sub-math', 'sub-chem']
              : ['sub-phy']
        }));

        const hasWbjeeProg = merged.programs.some(p => p.id === 'prog-wbjee' || p.code === 'wbjee');
        if (!hasWbjeeProg) {
          const wbjeeProg = seed.programs.find(p => p.id === 'prog-wbjee');
          const foundProg = merged.programs.find(p => p.id === 'prog-foundation' || p.code === 'foundation');
          if (foundProg && foundProg.order === 7) foundProg.order = 8;
          if (wbjeeProg) merged.programs.push(wbjeeProg);
        }
        merged.programs.sort((a, b) => (a.order || 999) - (b.order || 999));

        seed.classes.forEach(seedCls => {
          if (!merged.classes.some(c => c.id === seedCls.id)) {
            merged.classes.push(seedCls);
          }
        });

        const foundCourse = merged.courses.find(c => c.id === 'course-foundation');
        if (foundCourse && foundCourse.order === 7) foundCourse.order = 10;
        seed.courses
          .filter(c => c.programId === 'prog-wbjee')
          .forEach(wbCourse => {
            if (!merged.courses.some(c => c.id === wbCourse.id)) {
              merged.courses.push(wbCourse);
            }
          });
        merged.courses.sort((a, b) => (a.order || 999) - (b.order || 999));

        merged.batches = (merged.batches || []).map((b, idx) => ({
          ...b,
          order: b.order || idx + 1,
          archived: b.archived ?? false,
          enrollmentOpen: b.enrollmentOpen ?? true,
          subjectIds: b.subjectIds || ['sub-phy']
        }));
        const wbjeeBatch = seed.batches.find(b => b.id === 'batch-wbjee-2026');
        if (wbjeeBatch && !merged.batches.some(b => b.id === wbjeeBatch.id)) {
          const fBatch = merged.batches.find(b => b.id === 'batch-foundation-2026');
          if (fBatch && fBatch.order && fBatch.order <= 7) fBatch.order = 8;
          merged.batches.push(wbjeeBatch);
        }
        merged.batches.sort((a, b) => (a.order || 999) - (b.order || 999));

        seed.liveClasses
          .filter(l => l.programId === 'prog-wbjee')
          .forEach(wbLive => {
            if (!merged.liveClasses.some(l => l.id === wbLive.id)) {
              merged.liveClasses.push(wbLive);
            }
          });

        seed.recordedClasses
          .filter(r => r.programId === 'prog-wbjee')
          .forEach(wbRec => {
            if (!merged.recordedClasses.some(r => r.id === wbRec.id)) {
              merged.recordedClasses.push(wbRec);
            }
          });

        seed.studyMaterials
          .filter(m => m.programId === 'prog-wbjee')
          .forEach(wbMat => {
            if (!merged.studyMaterials.some(m => m.id === wbMat.id)) {
              merged.studyMaterials.push(wbMat);
            }
          });

        seed.exams
          .filter(ex => ex.programId === 'prog-wbjee')
          .forEach(wbExam => {
            if (!merged.exams.some(ex => ex.id === wbExam.id)) {
              merged.exams.push(wbExam);
            }
          });

        if (
          merged.appSettings.websiteCms?.seoTitle &&
          !merged.appSettings.websiteCms.seoTitle.includes('WBJEE')
        ) {
          merged.appSettings.websiteCms.seoTitle = seed.appSettings.websiteCms!.seoTitle;
        }

        merged.seedVersion = 2;
        saveDatabase(merged);
      }

      if ((merged.seedVersion || 1) < 3) {
        const defaultPlacements = {
          website: true,
          footer: true,
          mobileApp: true,
          aboutPage: true,
          contactPage: true,
          studentDashboard: true,
          teacherPanel: true
        };
        const existingChannels =
          merged.appSettings?.socialChannels && merged.appSettings.socialChannels.length > 0
            ? merged.appSettings.socialChannels
            : seed.appSettings.socialChannels || [];
        merged.appSettings.socialChannels = existingChannels.map((ch, idx) => ({
          ...ch,
          order: ch.order ?? idx + 1,
          placements: { ...defaultPlacements, ...(ch.placements || {}) }
        }));
        merged.seedVersion = 3;
        saveDatabase(merged);
      }

      // Idempotent v4 migration: ensure future subjects (Biology inactive until activated, Bengali, English, Computer Science) and entity timestamps exist
      if ((merged.seedVersion || 1) < 4) {
        const nowIso = new Date().toISOString();
        const futureInactiveIds = new Set(['sub-bio', 'sub-bn', 'sub-en', 'sub-cs']);
        const bioInUse = (merged.courses || []).some(c => c.subjectId === 'sub-bio');

        merged.subjects = (merged.subjects || []).map((s, idx) => ({
          ...s,
          archived: s.archived ?? false,
          order: s.order ?? idx + 1,
          active:
            s.id === 'sub-bio' && !bioInUse && !s.updatedAt
              ? false
              : s.active !== undefined
              ? s.active
              : !futureInactiveIds.has(s.id),
          createdAt: s.createdAt || nowIso,
          updatedAt: s.updatedAt || nowIso
        }));

        seed.subjects.forEach(seedSub => {
          if (!merged.subjects.some(s => s.id === seedSub.id)) {
            merged.subjects.push(seedSub);
          }
        });
        merged.subjects.sort((a, b) => (a.order || 999) - (b.order || 999));

        merged.boards = (merged.boards || []).map((b, idx) => ({
          ...b,
          active: b.active ?? true,
          archived: b.archived ?? false,
          order: b.order ?? idx + 1,
          createdAt: b.createdAt || nowIso,
          updatedAt: b.updatedAt || nowIso
        }));
        merged.mediums = (merged.mediums || []).map((m, idx) => ({
          ...m,
          active: m.active ?? true,
          archived: m.archived ?? false,
          order: m.order ?? idx + 1,
          createdAt: m.createdAt || nowIso,
          updatedAt: m.updatedAt || nowIso
        }));
        merged.classes = (merged.classes || []).map((c, idx) => ({
          ...c,
          active: c.active ?? true,
          archived: c.archived ?? false,
          order: c.order ?? idx + 1,
          createdAt: c.createdAt || nowIso,
          updatedAt: c.updatedAt || nowIso
        }));
        merged.programs = (merged.programs || []).map(p => ({
          ...p,
          createdAt: p.createdAt || nowIso,
          updatedAt: p.updatedAt || nowIso
        }));
        merged.courses = (merged.courses || []).map(c => ({
          ...c,
          createdAt: c.createdAt || nowIso,
          updatedAt: c.updatedAt || nowIso
        }));
        merged.batches = (merged.batches || []).map(b => ({
          ...b,
          createdAt: b.createdAt || nowIso,
          updatedAt: b.updatedAt || nowIso
        }));

        merged.seedVersion = 4;
        saveDatabase(merged);
      }

      // Idempotent v5 migration: complete 8-role accounts, explicit permissions, AccountStatus, and server session store
      if ((merged.seedVersion || 1) < 5) {
        merged.sessions = Array.isArray(merged.sessions) ? merged.sessions : [];
        merged.passwords = merged.passwords || {};

        seed.users.forEach(seedUser => {
          const existing = merged.users.find(u => u.id === seedUser.id);
          if (!existing) {
            merged.users.push(seedUser);
          } else {
            existing.accountStatus = existing.accountStatus || (existing.active ? 'active' : 'suspended');
            existing.emailVerified = existing.emailVerified ?? true;
            if (isAdminRole(existing.role) && existing.mfaEnabled === undefined) {
              existing.mfaEnabled = true;
            }
            if (!existing.permissions || existing.permissions.length === 0) {
              existing.permissions = [...(seedUser.permissions || DEFAULT_ROLE_PERMISSIONS[existing.role] || [])];
            }
            if (existing.role === 'teacher') {
              existing.assignedCourseIds = existing.assignedCourseIds?.length
                ? existing.assignedCourseIds
                : seedUser.assignedCourseIds;
              existing.assignedBatchIds = existing.assignedBatchIds?.length
                ? existing.assignedBatchIds
                : seedUser.assignedBatchIds;
            }
            if (existing.id === 'user-student-priya' && !existing.enrolledCourseIds.includes('course-11-core')) {
              existing.enrolledCourseIds.push('course-11-core');
            }
          }
          if (!merged.passwords[seedUser.id]) {
            merged.passwords[seedUser.id] = hashPassword('physics123');
          }
        });

        merged.users = merged.users.map(u => ({
          ...u,
          accountStatus: u.accountStatus || (u.active ? 'active' : 'suspended'),
          emailVerified: u.emailVerified ?? true,
          mfaEnabled: isAdminRole(u.role) ? u.mfaEnabled ?? true : false,
          permissions:
            u.permissions && u.permissions.length > 0
              ? u.permissions
              : [...(DEFAULT_ROLE_PERMISSIONS[u.role] || [])]
        }));

        merged.seedVersion = 5;
        saveDatabase(merged);
      }

      // Idempotent v6 migration: Enrollment records, PublicationStatus normalization, Revisions store & cross-platform progress fields
      if ((merged.seedVersion || 1) < 6) {
        const nowIso = new Date().toISOString();
        merged.enrollments = Array.isArray(merged.enrollments) ? merged.enrollments : [];
        merged.revisions = Array.isArray(merged.revisions) ? merged.revisions : [];

        // Sync Enrollment records from users' enrolledCourseIds
        merged.users
          .filter(u => u.role === 'student')
          .forEach(st => {
            (st.enrolledCourseIds || []).forEach(cid => {
              const exists = merged.enrollments.some(
                e => e.studentId === st.id && e.courseId === cid
              );
              if (!exists) {
                const course = merged.courses.find(c => c.id === cid);
                merged.enrollments.push({
                  id: `enr-${st.id}-${cid}`,
                  studentId: st.id,
                  studentName: st.name,
                  courseId: cid,
                  courseTitle: course?.title || cid,
                  programId: course?.programId,
                  batchId: st.currentBatchId,
                  status: 'active',
                  enrolledAt: st.createdAt || nowIso,
                  updatedAt: nowIso
                });
              }
            });
          });

        // Normalize Course publicationStatus
        merged.courses = (merged.courses || []).map(c => {
          const pubStatus = c.archived
            ? 'archived'
            : c.publicationStatus ||
              (c.status === 'draft'
                ? 'draft'
                : c.published === false
                ? 'unpublished'
                : 'published');
          return {
            ...c,
            publicationStatus: pubStatus,
            status: pubStatus,
            courseType: c.courseType || 'hybrid',
            enrollmentRule: c.enrollmentRule || (c.isFree || c.price === 0 ? 'open' : 'paid')
          };
        });

        // Normalize StudyMaterial accessRule & publicationStatus
        merged.studyMaterials = (merged.studyMaterials || []).map(m => ({
          ...m,
          accessRule: m.accessRule || (m.courseId ? 'enrolled' : 'public'),
          publicationStatus: m.archived
            ? 'archived'
            : m.publicationStatus || (m.published === false ? 'unpublished' : 'published')
        }));

        // Normalize StudentProgress extended fields
        merged.studentProgress = (merged.studentProgress || []).map(p => ({
          ...p,
          completedChapterIds: p.completedChapterIds || [],
          videoPositions: p.videoPositions || {},
          bookmarks: p.bookmarks || [],
          learningHistory: p.learningHistory || []
        }));

        merged.seedVersion = 6;
        saveDatabase(merged);
      }

      // Idempotent v7 migration: Attendance store, Batch 5-stage workflow, LiveClass provider & recording links, Assignment scoping
      if ((merged.seedVersion || 1) < 7) {
        const nowIso = new Date().toISOString();
        merged.attendance = Array.isArray(merged.attendance) ? merged.attendance : [];
        if (merged.attendance.length === 0) {
          merged.attendance = [...seed.attendance];
        }

        merged.batches = (merged.batches || []).map(b => {
          const workflowStatus: BatchWorkflowStatus =
            b.workflowStatus ||
            (b.archived
              ? 'archived'
              : b.status === 'ongoing'
              ? 'active'
              : b.status === 'completed'
              ? 'completed'
              : 'published');
          const matchedStudents = (merged.users || [])
            .filter(u => u.role === 'student' && u.currentBatchId === b.id)
            .map(u => u.id);
          const mergedStudentIds = Array.from(new Set([...(b.studentIds || []), ...matchedStudents]));
          const teacherIds =
            b.teacherIds && b.teacherIds.length > 0 ? b.teacherIds : b.teacherId ? [b.teacherId] : [];
          return {
            ...b,
            workflowStatus,
            studentIds: mergedStudentIds,
            teacherIds,
            courseIds: b.courseIds && b.courseIds.length > 0 ? b.courseIds : b.courseId ? [b.courseId] : [],
            classTiming: b.classTiming || '7:00 PM - 8:30 PM',
            updatedAt: b.updatedAt || nowIso
          };
        });

        merged.liveClasses = (merged.liveClasses || []).map(l => ({
          ...l,
          provider: l.provider || 'google_meet',
          teacherId: l.teacherId || 'user-teacher-subrata',
          recordingAvailable: Boolean(l.recordingAvailable || l.recordingUrl),
          updatedAt: l.updatedAt || nowIso
        }));

        merged.assignments = (merged.assignments || []).map(a => {
          const linkedBatch = a.batchId ? merged.batches.find(b => b.id === a.batchId) : undefined;
          return {
            ...a,
            teacherId: a.teacherId || 'user-teacher-subrata',
            courseId: a.courseId || linkedBatch?.courseId || 'course-10-madhyamik',
            submissionRule: a.submissionRule || 'file_or_text',
            updatedAt: a.updatedAt || nowIso
          };
        });

        // Recompute attendanceRate for students who have real attendance records
        merged.users = (merged.users || []).map(u => {
          if (u.role !== 'student') return u;
          const entries = merged.attendance.flatMap(r => r.entries.filter(e => e.studentId === u.id));
          const countable = entries.filter(e => e.status !== 'excused');
          if (countable.length === 0) return u;
          const attended = countable.filter(e => e.status === 'present' || e.status === 'late').length;
          return {
            ...u,
            attendanceRate: Math.round((attended / countable.length) * 100)
          };
        });

        merged.seedVersion = 7;
        saveDatabase(merged);
      }

      return merged;
    }
  } catch (err) {
    console.warn('Could not load persisted DB, using fresh seed:', err);
  }
  const fresh = createSeedDatabase();
  saveDatabase(fresh);
  return fresh;
}

export function saveDatabase(state: DatabaseState): void {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpFile = DB_FILE + '.tmp';
    fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmpFile, DB_FILE);
  } catch (err) {
    console.error('Failed to persist database:', err);
  }
}

export function getUploadDir(): string {
  if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  return UPLOAD_DIR;
}
