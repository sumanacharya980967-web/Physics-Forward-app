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
  BatchWorkflowStatus,
  LiveClassReminder,
  AssessmentTypeConfig,
  DifficultyLevelConfig,
  BankQuestion,
  QuestionVersionRecord,
  LearningActivityEvent,
  LessonProgressRecord,
  PricingConfig,
  PricingVersionRecord,
  CommerceSettings,
  PaymentTransaction,
  RefundRecord,
  InvoiceRecord,
  WebhookEventRecord,
  BatchWaitlistEntry,
  ReconciliationItem,
  NotificationReadState,
  NotificationDeliveryRecord,
  UserDeviceRegistration,
  NotificationPreferences,
  NotificationTemplate,
  NotificationSystemConfig,
  DispatchedReminderRecord,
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
  LocalizationSystemConfig,
  LocalizationLanguage,
  UiTranslationRecord,
  ContentTranslationRecord,
  ContentTranslationVersion,
  TerminologyGlossaryEntry,
  CmsPage,
  CmsPageRevision,
  CmsRedirectRule
} from '../src/types';
import {
  DEFAULT_TOOLKIT_CONFIG,
  buildInitialToolkitCategories,
  buildInitialToolkitTags,
  buildInitialToolkitUnitCategories,
  buildInitialToolkitConstants,
  buildInitialToolkitFormulas,
  buildInitialToolkitCalculators,
  buildInitialToolkitConcepts,
  buildInitialToolkitDiagrams,
  buildInitialToolkitRevisionCards
} from './toolkitSeed';
import {
  DEFAULT_LOCALIZATION_CONFIG,
  buildInitialLanguages,
  buildInitialUiTranslations,
  buildInitialTerminologyGlossary,
  buildInitialContentTranslationsFromDb
} from './localization';
import {
  buildDefaultCmsPages,
  normalizeWebsiteCmsConfig,
  slugifyTitle
} from './cms';

export interface LiveProviderRecord {
  provider: 'google_meet' | 'zoom' | 'youtube_live' | 'custom';
  label: string;
  enabled: boolean;
  apiKey?: string;
  apiSecret?: string;
  accountEmail?: string;
  defaultTimezone: string;
  joinWindowMinutesBefore: number;
  defaultReminderLeadMinutes: number;
  updatedAt?: string;
  updatedBy?: string;
}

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
  liveReminders: LiveClassReminder[];
  liveProviders: Record<string, LiveProviderRecord>;
  assessmentTypes: AssessmentTypeConfig[];
  difficultyLevels: DifficultyLevelConfig[];
  questionBank: BankQuestion[];
  questionVersions: QuestionVersionRecord[];
  learningEvents: LearningActivityEvent[];
  payments: PaymentTransaction[];
  refunds: RefundRecord[];
  invoices: InvoiceRecord[];
  pricingVersions: PricingVersionRecord[];
  webhookEvents: WebhookEventRecord[];
  batchWaitlist: BatchWaitlistEntry[];
  reconciliationItems: ReconciliationItem[];
  commerceSettings: CommerceSettings;
  notificationReadStates: NotificationReadState[];
  notificationDeliveries: NotificationDeliveryRecord[];
  userDevices: UserDeviceRegistration[];
  notificationPreferences: NotificationPreferences[];
  notificationTemplates: NotificationTemplate[];
  notificationSystemConfig: NotificationSystemConfig;
  dispatchedReminders: DispatchedReminderRecord[];
  idempotencyKeys?: Record<string, { at: string; summary?: string; result?: unknown }>;
  toolkitConfig: ToolkitSystemConfig;
  toolkitCategories: ToolkitCategory[];
  toolkitTags: ToolkitTag[];
  toolkitFormulas: ToolkitFormula[];
  toolkitCalculators: ToolkitCalculatorDef[];
  toolkitUnitCategories: ToolkitUnitCategory[];
  toolkitConstants: ToolkitConstant[];
  toolkitConcepts: ToolkitConcept[];
  toolkitDiagrams: ToolkitDiagram[];
  toolkitRevisionCards: ToolkitRevisionCard[];
  toolkitBookmarks: ToolkitBookmark[];
  toolkitViewedHistory: ToolkitViewedEntry[];
  toolkitCalculatorHistory: ToolkitCalculatorHistoryEntry[];
  toolkitVersions: ToolkitVersionRecord[];
  localizationConfig: LocalizationSystemConfig;
  localizationLanguages: LocalizationLanguage[];
  uiTranslations: UiTranslationRecord[];
  contentTranslations: ContentTranslationRecord[];
  contentTranslationVersions: ContentTranslationVersion[];
  terminologyGlossary: TerminologyGlossaryEntry[];
  cmsPages: CmsPage[];
  cmsPageRevisions: CmsPageRevision[];
  cmsRedirects: CmsRedirectRule[];
}

const DATA_DIR = process.env.PFW_DATA_DIR?.trim()
  ? path.resolve(process.env.PFW_DATA_DIR.trim())
  : path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'database.json');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');

// Ephemeral per-process fallback secret for local dev when SESSION_SECRET isn't configured
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');
let warnedWeakSecret = false;
function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (process.env.NODE_ENV === 'production' && !warnedWeakSecret) {
    warnedWeakSecret = true;
    console.warn(
      '[SECURITY WARNING] SESSION_SECRET is unset or shorter than 16 characters in production. Using an ephemeral key (sessions will invalidate across restarts).'
    );
  }
  return EPHEMERAL_SECRET;
}

function getContentSigningSecret(): string {
  return process.env.CONTENT_SIGNING_SECRET && process.env.CONTENT_SIGNING_SECRET.trim().length >= 16
    ? process.env.CONTENT_SIGNING_SECRET.trim()
    : getSessionSecret();
}

export function getSessionSecretStatus(): { configured: boolean; strong: boolean } {
  const configured = process.env.SESSION_SECRET?.trim() || '';
  return {
    configured: configured.length > 0,
    strong: configured.length >= 16
  };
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

const BLOCKED_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function sanitizePayload<T>(input: T, depth = 0): T {
  if (depth > 40) return undefined as unknown as T;
  if (typeof input === 'string') {
    return sanitizeString(input) as unknown as T;
  }
  if (Array.isArray(input)) {
    return input.map(item => sanitizePayload(item, depth + 1)) as unknown as T;
  }
  if (input && typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (BLOCKED_OBJECT_KEYS.has(k)) continue;
      // Skip rewriting binary base64 data fields
      if (k === 'dataBase64') {
        out[k] = v;
      } else {
        out[k] = sanitizePayload(v, depth + 1);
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
    'doubts_reply',
    'notifications.view',
    'notifications.create',
    'notifications.edit',
    'notifications.publish',
    'notifications.schedule',
    'notifications.cancel',
    'toolkit.view'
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
    'support_enquiries',
    'notifications.view',
    'notifications.create',
    'notifications.edit',
    'notifications.publish',
    'notifications.schedule',
    'notifications.cancel',
    'notifications.send_global',
    'announcements.manage',
    'notification_templates.manage',
    'notification_analytics.view',
    'toolkit.view',
    'toolkit.manage',
    'toolkit.publish',
    'toolkit.review',
    'toolkit.archive',
    'website.view',
    'website.create',
    'website.edit',
    'website.publish',
    'website.unpublish',
    'website.archive',
    'website.schedule',
    'website.restore_revision',
    'website.manage_navigation',
    'website.manage_seo',
    'website.manage_media'
  ],
  admin: [
    'content_manage',
    'academic_structure',
    'student_database',
    'cms_publish',
    'notifications.view',
    'notifications.create',
    'notifications.edit',
    'notifications.publish',
    'notifications.schedule',
    'notifications.cancel',
    'notifications.send_global',
    'announcements.manage',
    'notification_templates.manage',
    'notification_analytics.view',
    'toolkit.view',
    'toolkit.manage',
    'toolkit.publish',
    'toolkit.review',
    'toolkit.archive',
    'website.view',
    'website.create',
    'website.edit',
    'website.publish',
    'website.unpublish',
    'website.archive',
    'website.schedule',
    'website.restore_revision',
    'website.manage_navigation',
    'website.manage_seo',
    'website.manage_media'
  ],
  academic_admin: [
    'content_manage',
    'academic_structure',
    'student_database',
    'notifications.view',
    'notifications.create',
    'notifications.edit',
    'notifications.publish',
    'notifications.schedule',
    'notifications.cancel',
    'announcements.manage',
    'notification_analytics.view',
    'toolkit.view',
    'toolkit.manage',
    'toolkit.publish',
    'toolkit.review',
    'website.view'
  ],
  finance_admin: [
    'financial_reports',
    'refund_orders',
    'notifications.view',
    'notifications.create'
  ],
  content_manager: [
    'content_manage',
    'academic_structure',
    'cms_publish',
    'notifications.view',
    'notifications.create',
    'notifications.edit',
    'notifications.publish',
    'notifications.schedule',
    'announcements.manage',
    'toolkit.view',
    'toolkit.manage',
    'toolkit.publish',
    'website.view',
    'website.create',
    'website.edit',
    'website.publish',
    'website.unpublish',
    'website.schedule',
    'website.manage_navigation',
    'website.manage_seo',
    'website.manage_media'
  ],
  support_staff: ['student_database', 'support_enquiries', 'notifications.view']
};

export function buildDefaultNotificationTemplates(nowIso: string): NotificationTemplate[] {
  return [
    {
      id: 'tpl-welcome',
      key: 'welcome',
      name: 'Student Welcome',
      eventType: 'welcome',
      category: 'administrative',
      titleEn: 'Welcome to PHYSICS FORWARD, {{studentName}}!',
      titleBn: 'ফিজিক্স ফরওয়ার্ডে স্বাগতম, {{studentName}}!',
      shortMessageEn: 'Your unified learning account is ready across Website & Mobile App.',
      shortMessageBn: 'ওয়েবসাইট ও মোবাইল অ্যাপের জন্য আপনার লার্নিং অ্যাকাউন্ট প্রস্তুত।',
      messageEn: 'Hello {{studentName}}, welcome to PHYSICS FORWARD ("Understand Physics. Move Forward."). Explore free lessons, schedules, and physics tools right away.',
      messageBn: 'স্বাগতম {{studentName}}! ফিজিক্স ফরওয়ার্ডে আপনার অ্যাকাউন্ট সক্রিয় হয়েছে। ফ্রি লেসন, লাইভ ক্লাস ও প্র্যাকটিস প্রশ্ন দেখুন।',
      variables: ['studentName'],
      enabled: true,
      defaultChannels: ['in_app', 'web', 'email'],
      isMandatoryTransactional: false,
      updatedAt: nowIso
    },
    {
      id: 'tpl-enroll-confirm',
      key: 'enrollment_confirmed',
      name: 'Enrollment Confirmation',
      eventType: 'enrollment_confirmed',
      category: 'enrollment',
      titleEn: 'Enrollment Active: {{courseName}}',
      titleBn: 'ভর্তি সক্রিয় হয়েছে: {{courseName}}',
      shortMessageEn: 'Access activated for {{courseName}}.',
      shortMessageBn: '{{courseName}} কোর্সের অ্যাক্সেস সক্রিয় হয়েছে।',
      messageEn: 'Hi {{studentName}}, your enrollment in {{courseName}} ({{batchName}}) is now active. Start learning from your Student Dashboard or Mobile App.',
      messageBn: '{{studentName}}, আপনার {{courseName}} ({{batchName}}) কোর্সে ভর্তি সক্রিয় হয়েছে। এখনই ড্যাশবোর্ড থেকে পড়া শুরু করুন।',
      variables: ['studentName', 'courseName', 'batchName'],
      enabled: true,
      defaultChannels: ['in_app', 'web', 'push', 'email'],
      isMandatoryTransactional: true,
      updatedAt: nowIso
    },
    {
      id: 'tpl-pay-success',
      key: 'payment_successful',
      name: 'Payment Confirmation',
      eventType: 'payment_successful',
      category: 'commerce',
      titleEn: 'Payment Verified ({{orderNumber}})',
      titleBn: 'পেমেন্ট যাচাই সম্পন্ন ({{orderNumber}})',
      shortMessageEn: '₹{{amount}} paid for {{courseName}}.',
      shortMessageBn: '{{courseName}}-এর জন্য ₹{{amount}} পেমেন্ট সম্পন্ন হয়েছে।',
      messageEn: 'Dear {{studentName}}, payment of ₹{{amount}} for {{courseName}} (Order {{orderNumber}}) is verified. Your fee invoice is ready to download.',
      messageBn: '{{studentName}}, {{courseName}}-এর ₹{{amount}} পেমেন্ট (অর্ডার {{orderNumber}}) যাচাই সম্পন্ন হয়েছে। ফি ইনভয়েস ডাউনলোডের জন্য প্রস্তুত।',
      variables: ['studentName', 'amount', 'courseName', 'orderNumber'],
      enabled: true,
      defaultChannels: ['in_app', 'web', 'push', 'email'],
      isMandatoryTransactional: true,
      updatedAt: nowIso
    },
    {
      id: 'tpl-pay-failed',
      key: 'payment_failed',
      name: 'Payment Failure / Cancelled',
      eventType: 'payment_failed',
      category: 'commerce',
      titleEn: 'Payment Incomplete ({{orderNumber}})',
      titleBn: 'পেমেন্ট অসম্পূর্ণ ({{orderNumber}})',
      shortMessageEn: 'Retry payment for {{courseName}}.',
      shortMessageBn: '{{courseName}}-এর পেমেন্ট পুনরায় চেষ্টা করুন।',
      messageEn: 'Hi {{studentName}}, payment for {{courseName}} (Order {{orderNumber}}, ₹{{amount}}) was not completed. You can safely retry from Purchases.',
      messageBn: '{{studentName}}, {{courseName}} (অর্ডার {{orderNumber}}, ₹{{amount}})-এর পেমেন্ট সম্পন্ন হয়নি। আপনি পুনরায় চেষ্টা করতে পারেন।',
      variables: ['studentName', 'courseName', 'orderNumber', 'amount'],
      enabled: true,
      defaultChannels: ['in_app', 'web', 'email'],
      isMandatoryTransactional: true,
      updatedAt: nowIso
    },
    {
      id: 'tpl-refund-complete',
      key: 'refund_completed',
      name: 'Refund Confirmation',
      eventType: 'refund_completed',
      category: 'commerce',
      titleEn: 'Refund Processed: ₹{{amount}}',
      titleBn: 'রিফান্ড সম্পন্ন হয়েছে: ₹{{amount}}',
      shortMessageEn: 'Refund issued for Order {{orderNumber}}.',
      shortMessageBn: 'অর্ডার {{orderNumber}}-এর রিফান্ড প্রক্রিয়া সম্পন্ন।',
      messageEn: 'Dear {{studentName}}, a refund of ₹{{amount}} for {{courseName}} (Order {{orderNumber}}) has been processed.',
      messageBn: '{{studentName}}, {{courseName}} (অর্ডার {{orderNumber}})-এর ₹{{amount}} রিফান্ড প্রক্রিয়া সম্পন্ন হয়েছে।',
      variables: ['studentName', 'amount', 'courseName', 'orderNumber'],
      enabled: true,
      defaultChannels: ['in_app', 'web', 'email'],
      isMandatoryTransactional: true,
      updatedAt: nowIso
    },
    {
      id: 'tpl-live-reminder',
      key: 'live_class_reminder',
      name: 'Live Class Reminder',
      eventType: 'live_class_reminder',
      category: 'live_class',
      titleEn: 'Upcoming Live Class: {{courseName}}',
      titleBn: 'আসন্ন লাইভ ক্লাস: {{courseName}}',
      shortMessageEn: 'Starts on {{date}} at {{time}} with {{teacherName}}.',
      shortMessageBn: '{{date}} তারিখ {{time}}-এ {{teacherName}}-এর ক্লাস শুরু হবে।',
      messageEn: 'Reminder for {{studentName}}: Live Physics session "{{courseName}}" by {{teacherName}} is scheduled at {{time}} ({{date}}).',
      messageBn: 'স্মারক {{studentName}}: {{teacherName}}-এর লাইভ ক্লাস "{{courseName}}" {{date}} তারিখ {{time}}-এ অনুষ্ঠিত হবে।',
      variables: ['studentName', 'courseName', 'teacherName', 'date', 'time'],
      enabled: true,
      defaultChannels: ['in_app', 'web', 'push'],
      isMandatoryTransactional: false,
      updatedAt: nowIso
    },
    {
      id: 'tpl-asg-reminder',
      key: 'assignment_deadline',
      name: 'Assignment Deadline Reminder',
      eventType: 'assignment_deadline',
      category: 'academic',
      titleEn: 'Assignment Due Soon: {{assignmentName}}',
      titleBn: 'অ্যাসাইনমেন্ট জমার শেষ সময় আসন্ন: {{assignmentName}}',
      shortMessageEn: 'Deadline: {{date}} {{time}}.',
      shortMessageBn: 'শেষ সময়: {{date}} {{time}}।',
      messageEn: 'Hi {{studentName}}, please submit "{{assignmentName}}" for {{courseName}} before {{date}} {{time}}.',
      messageBn: '{{studentName}}, অনুগ্রহ করে {{date}} {{time}}-এর আগে "{{assignmentName}}" জমা দিন।',
      variables: ['studentName', 'assignmentName', 'courseName', 'date', 'time'],
      enabled: true,
      defaultChannels: ['in_app', 'web', 'push', 'email'],
      isMandatoryTransactional: false,
      updatedAt: nowIso
    },
    {
      id: 'tpl-exam-reminder',
      key: 'exam_reminder',
      name: 'Exam Reminder',
      eventType: 'exam_reminder',
      category: 'academic',
      titleEn: 'Upcoming Exam: {{examName}}',
      titleBn: 'আসন্ন পরীক্ষা: {{examName}}',
      shortMessageEn: 'Exam starts {{date}} at {{time}}.',
      shortMessageBn: 'পরীক্ষা শুরু {{date}} তারিখ {{time}}-এ।',
      messageEn: 'Hi {{studentName}}, "{{examName}}" ({{courseName}}) starts on {{date}} at {{time}}. Review instructions and ensure a stable connection.',
      messageBn: '{{studentName}}, "{{examName}}" পরীক্ষা {{date}} তারিখ {{time}}-এ শুরু হবে।',
      variables: ['studentName', 'examName', 'courseName', 'date', 'time'],
      enabled: true,
      defaultChannels: ['in_app', 'web', 'push', 'email'],
      isMandatoryTransactional: false,
      updatedAt: nowIso
    },
    {
      id: 'tpl-exam-result',
      key: 'exam_result',
      name: 'Exam Result Available',
      eventType: 'exam_result',
      category: 'academic',
      titleEn: 'Result Published: {{examName}}',
      titleBn: 'পরীক্ষার ফলাফল প্রকাশিত: {{examName}}',
      shortMessageEn: 'View your score & analytics now.',
      shortMessageBn: 'আপনার প্রাপ্ত নম্বর ও বিশ্লেষণ দেখুন।',
      messageEn: 'Hello {{studentName}}, results for "{{examName}}" are now published. Open the Results section to inspect solutions and topic mastery.',
      messageBn: '{{studentName}}, "{{examName}}"-এর ফলাফল প্রকাশিত হয়েছে। উত্তরপত্র ও বিশ্লেষণ দেখতে ফলাফল বিভাগে যান।',
      variables: ['studentName', 'examName'],
      enabled: true,
      defaultChannels: ['in_app', 'web', 'push', 'email'],
      isMandatoryTransactional: false,
      updatedAt: nowIso
    },
    {
      id: 'tpl-important-ann',
      key: 'important_announcement',
      name: 'Important Platform Announcement',
      eventType: 'important_announcement',
      category: 'administrative',
      titleEn: 'Important Notice: {{courseName}}',
      titleBn: 'গুরুত্বপূর্ণ বিজ্ঞপ্তি: {{courseName}}',
      shortMessageEn: 'Please read this official notice from PHYSICS FORWARD.',
      shortMessageBn: 'ফিজিক্স ফরওয়ার্ডের এই গুরুত্বপূর্ণ বিজ্ঞপ্তিটি পড়ুন।',
      messageEn: 'Official update for {{studentName}} regarding {{courseName}} ({{batchName}}).',
      messageBn: '{{studentName}}, {{courseName}} ({{batchName}}) সংক্রান্ত গুরুত্বপূর্ণ বিজ্ঞপ্তি।',
      variables: ['studentName', 'courseName', 'batchName'],
      enabled: true,
      defaultChannels: ['in_app', 'web', 'push', 'email'],
      isMandatoryTransactional: false,
      updatedAt: nowIso
    }
  ];
}

export const DEFAULT_NOTIFICATION_SYSTEM_CONFIG: NotificationSystemConfig = {
  liveClassLeadMinutes: [1440, 60, 15],
  assignmentLeadHours: [24, 3],
  examLeadHours: [24, 2],
  courseExpiryLeadDays: [7, 2],
  defaultFallbackLanguage: 'en',
  defaultTimezone: 'Asia/Kolkata',
  retentionDays: 180,
  schedulerActive: false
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
  const isProd = process.env.NODE_ENV === 'production' || process.env.APP_ENV === 'production';
  const adminEmailOverride = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPasswordOverride = process.env.INITIAL_ADMIN_PASSWORD?.trim();
  const hasAdminPassOverride = Boolean(adminPasswordOverride && adminPasswordOverride.length >= 8);

  if (isProd && !hasAdminPassOverride) {
    console.warn(
      '[SECURITY WARNING] INITIAL_ADMIN_PASSWORD is unset or shorter than 8 characters in production. Set INITIAL_ADMIN_PASSWORD or rotate Super Admin password immediately.'
    );
  }

  const seededUsers = INITIAL_USERS.map(u => ({ ...u }));
  const primaryAdmin = seededUsers.find(u => u.id === 'user-suman') || seededUsers.find(u => u.role === 'super_admin');
  if (primaryAdmin && adminEmailOverride && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmailOverride)) {
    primaryAdmin.email = adminEmailOverride;
  }

  const defaultPass = hashPassword('physics123');
  seededUsers.forEach(u => {
    if (primaryAdmin && u.id === primaryAdmin.id && hasAdminPassOverride) {
      passwords[u.id] = hashPassword(adminPasswordOverride!);
    } else if (isProd && hasAdminPassOverride) {
      // Production with configured INITIAL_ADMIN_PASSWORD: lock non-admin demo accounts with high-entropy CSPRNG secrets
      passwords[u.id] = hashPassword(crypto.randomBytes(24).toString('hex'));
    } else {
      passwords[u.id] = { ...defaultPass };
    }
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

  const seededPages = buildDefaultCmsPages(seededSettings, nowIso);
  const seededWebsiteCms = normalizeWebsiteCmsConfig(seededSettings.websiteCms, seededSettings);
  seededSettings.websiteCms = seededWebsiteCms;

  return {
    seedVersion: 15,
    appSettings: seededSettings,
    programs: INITIAL_PROGRAMS.map(p => ({
      ...p,
      slug: p.slug || slugifyTitle(p.code || p.name),
      createdAt: p.createdAt || nowIso,
      updatedAt: p.updatedAt || nowIso
    })),
    users: seededUsers.map((u, idx) => ({
      ...u,
      accountStatus: u.accountStatus || (u.active ? 'active' : 'suspended'),
      emailVerified: u.emailVerified ?? true,
      mfaEnabled: isAdminRole(u.role),
      showOnWebsite: u.role === 'teacher' ? (u.showOnWebsite ?? true) : undefined,
      activeStatus: u.role === 'teacher' ? (u.active ? 'active' : 'inactive') : undefined,
      displayOrder: u.role === 'teacher' ? (u.displayOrder ?? idx + 1) : undefined,
      designation: u.role === 'teacher' ? (u.designation || 'Senior Physics Faculty') : undefined,
      designationBn: u.role === 'teacher' ? (u.designationBn || 'সিনিয়র পদার্থবিজ্ঞান শিক্ষক') : undefined,
      languages: u.role === 'teacher' ? (u.languages || ['Bengali', 'English']) : undefined,
      attendanceRate: u.role === 'student' ? computeInitialRate(u.id, u.attendanceRate) : u.attendanceRate
    })),
    sessions: [],
    passwords,
    boards: INITIAL_BOARDS.map((b, i) => ({ ...b, archived: false, order: i + 1, createdAt: nowIso, updatedAt: nowIso })),
    mediums: INITIAL_MEDIUMS.map((m, i) => ({ ...m, active: true, archived: false, order: i + 1, createdAt: nowIso, updatedAt: nowIso })),
    classes: INITIAL_CLASSES.map((c, i) => ({ ...c, active: true, archived: false, order: i + 1, createdAt: nowIso, updatedAt: nowIso })),
    subjects: INITIAL_SUBJECTS.map((s, i) => ({ ...s, order: s.order ?? i + 1, createdAt: nowIso, updatedAt: nowIso })),
    topics: INITIAL_TOPICS.map(tp => ({ ...tp, archived: false, createdAt: nowIso, updatedAt: nowIso })),
    courses: INITIAL_COURSES.map(c => ({
      ...c,
      slug: c.slug || slugifyTitle(c.title || c.id),
      createdAt: c.createdAt || nowIso,
      updatedAt: c.updatedAt || nowIso
    })),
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
    practiceStates: [],
    liveReminders: [],
    liveProviders: {
      google_meet: {
        provider: 'google_meet',
        label: 'Google Meet',
        enabled: true,
        defaultTimezone: 'Asia/Kolkata',
        joinWindowMinutesBefore: 15,
        defaultReminderLeadMinutes: 15
      },
      zoom: {
        provider: 'zoom',
        label: 'Zoom Video',
        enabled: false,
        defaultTimezone: 'Asia/Kolkata',
        joinWindowMinutesBefore: 15,
        defaultReminderLeadMinutes: 15
      },
      youtube_live: {
        provider: 'youtube_live',
        label: 'YouTube Live',
        enabled: true,
        defaultTimezone: 'Asia/Kolkata',
        joinWindowMinutesBefore: 15,
        defaultReminderLeadMinutes: 15
      },
      custom: {
        provider: 'custom',
        label: 'Custom Classroom Stream',
        enabled: true,
        defaultTimezone: 'Asia/Kolkata',
        joinWindowMinutesBefore: 15,
        defaultReminderLeadMinutes: 15
      }
    },
    assessmentTypes: [
      { id: 'at-asg', code: 'assignment', label: 'Assignment', labelBn: 'অ্যাসাইনমেন্ট', category: 'assignment', active: true, order: 1 },
      { id: 'at-prac', code: 'practice_set', label: 'Practice Set', labelBn: 'প্র্যাকটিস সেট', category: 'practice', active: true, order: 2 },
      { id: 'at-quiz', code: 'quiz', label: 'Quiz', labelBn: 'কুইজ', category: 'exam', active: true, order: 3 },
      { id: 'at-mock', code: 'mock_test', label: 'Mock Test', labelBn: 'মক টেস্ট', category: 'exam', active: true, order: 4 },
      { id: 'at-chap', code: 'chapter_test', label: 'Chapter Test', labelBn: 'অধ্যায়ভিত্তিক টেস্ট', category: 'exam', active: true, order: 5 },
      { id: 'at-topic', code: 'topic_test', label: 'Topic Test', labelBn: 'টপিক টেস্ট', category: 'exam', active: true, order: 6 },
      { id: 'at-course', code: 'course_test', label: 'Course Test', labelBn: 'কোর্স টেস্ট', category: 'exam', active: true, order: 7 },
      { id: 'at-batch', code: 'batch_test', label: 'Batch Test', labelBn: 'ব্যাচ টেস্ট', category: 'exam', active: true, order: 8 },
      { id: 'at-comp', code: 'competitive_mock', label: 'Competitive Exam Mock', labelBn: 'কম্পিটিটিভ মক', category: 'exam', active: true, order: 9 },
      { id: 'at-full', code: 'full_length_mock', label: 'Full-Length Mock Exam', labelBn: 'পূর্ণাঙ্গ মক পরীক্ষা', category: 'exam', active: true, order: 10 }
    ],
    difficultyLevels: [
      { id: 'diff-easy', code: 'easy', label: 'Easy', labelBn: 'সহজ', order: 1, active: true },
      { id: 'diff-medium', code: 'medium', label: 'Medium', labelBn: 'মাঝারি', order: 2, active: true },
      { id: 'diff-hard', code: 'hard', label: 'Hard', labelBn: 'কঠিন', order: 3, active: true }
    ],
    questionBank: INITIAL_EXAMS.flatMap(ex =>
      (ex.questions || []).map(q => ({
        ...q,
        examId: ex.id,
        subject: ex.subject,
        subjectId: 'sub-phy',
        programId: ex.programId,
        courseId: ex.courseId,
        classLevel: ex.classLevel,
        chapter: q.chapter || q.topic,
        examType: ex.assessmentType || 'mock_test',
        tags: [q.topic, ex.classLevel, ex.board].filter(Boolean),
        source: ex.board || 'PHYSICS FORWARD',
        year: 2025,
        status: 'published' as const,
        createdBy: 'user-suman',
        createdByName: 'Suman Acharya',
        reviewedBy: 'user-suman',
        reviewedByName: 'Suman Acharya',
        reviewedAt: nowIso,
        version: 1,
        createdAt: nowIso,
        updatedAt: nowIso
      }))
    ),
    questionVersions: [],
    learningEvents: [],
    payments: [],
    refunds: [],
    invoices: [],
    pricingVersions: [],
    webhookEvents: [],
    batchWaitlist: [],
    reconciliationItems: [],
    commerceSettings: {
      defaultCurrency: 'INR',
      taxEnabled: false,
      taxName: 'GST',
      taxPercent: 18,
      taxInclusive: true,
      platformFeePercent: 0,
      platformFeeFlat: 0,
      gatewayProvider: Boolean(process.env.PAYMENT_GATEWAY_KEY_ID && process.env.PAYMENT_GATEWAY_KEY_SECRET)
        ? ((process.env.PAYMENT_GATEWAY_PROVIDER || '').toLowerCase() === 'stripe' ? 'stripe' : 'razorpay')
        : 'unconfigured',
      orderExpiryMinutes: 30,
      refundAccessPolicy: 'immediate_revoke',
      refundGraceHours: 24,
      invoicePrefix: 'INV-PFW',
      legalEntityName: 'PHYSICS FORWARD',
      gstin: '',
      billingAddress: 'Contai, Purba Medinipur, West Bengal 721401',
      supportEmail: 'suman.acharya.980967@outlook.com',
      supportPhone: '+91 8972263462',
      updatedAt: nowIso
    },
    notificationReadStates: [],
    notificationDeliveries: [],
    userDevices: [],
    notificationPreferences: [],
    notificationTemplates: buildDefaultNotificationTemplates(nowIso),
    notificationSystemConfig: {
      ...DEFAULT_NOTIFICATION_SYSTEM_CONFIG,
      updatedAt: nowIso
    },
    dispatchedReminders: [],
    idempotencyKeys: {},
    toolkitConfig: DEFAULT_TOOLKIT_CONFIG,
    toolkitCategories: buildInitialToolkitCategories(),
    toolkitTags: buildInitialToolkitTags(),
    toolkitFormulas: buildInitialToolkitFormulas(nowIso),
    toolkitCalculators: buildInitialToolkitCalculators(nowIso),
    toolkitUnitCategories: buildInitialToolkitUnitCategories(nowIso),
    toolkitConstants: buildInitialToolkitConstants(nowIso),
    toolkitConcepts: buildInitialToolkitConcepts(nowIso),
    toolkitDiagrams: buildInitialToolkitDiagrams(nowIso),
    toolkitRevisionCards: buildInitialToolkitRevisionCards(nowIso),
    toolkitBookmarks: [],
    toolkitViewedHistory: [],
    toolkitCalculatorHistory: [],
    toolkitVersions: [],
    localizationConfig: { ...DEFAULT_LOCALIZATION_CONFIG, updatedAt: nowIso },
    localizationLanguages: buildInitialLanguages(nowIso),
    uiTranslations: buildInitialUiTranslations(nowIso),
    contentTranslations: buildInitialContentTranslationsFromDb(
      {
        courses: INITIAL_COURSES,
        exams: INITIAL_EXAMS,
        assignments: INITIAL_ASSIGNMENTS,
        notifications: INITIAL_NOTIFICATIONS,
        toolkitFormulas: buildInitialToolkitFormulas(nowIso),
        toolkitConcepts: buildInitialToolkitConcepts(nowIso),
        appSettings: seededSettings
      },
      nowIso
    ),
    contentTranslationVersions: [],
    terminologyGlossary: buildInitialTerminologyGlossary(nowIso),
    cmsPages: seededPages,
    cmsPageRevisions: seededPages.map(p => {
      const { id: _ignoreId, ...snapshot } = JSON.parse(JSON.stringify(p)) as CmsPage;
      return {
        id: `cms-rev-seed-${p.id}`,
        pageId: p.id,
        version: 1,
        snapshot,
        changedFields: ['created'],
        changeSummary: 'Initial centralized CMS page seed',
        actorId: 'user-suman',
        actorName: 'Suman Acharya',
        createdAt: nowIso
      };
    }),
    cmsRedirects: []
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
            gatewayConfigured: Boolean(
              process.env.PAYMENT_GATEWAY_KEY_ID &&
                process.env.PAYMENT_GATEWAY_KEY_ID.trim() &&
                process.env.PAYMENT_GATEWAY_KEY_SECRET &&
                process.env.PAYMENT_GATEWAY_KEY_SECRET.trim()
            ),
            webhookConfigured: Boolean(
              process.env.PAYMENT_GATEWAY_WEBHOOK_SECRET &&
                process.env.PAYMENT_GATEWAY_WEBHOOK_SECRET.trim()
            ),
            smtpConfigured: Boolean(process.env.SMTP_HOST)
          }
        },
        commerceSettings: {
          ...seed.commerceSettings,
          ...(parsed.commerceSettings || {}),
          gatewayProvider: Boolean(
            process.env.PAYMENT_GATEWAY_KEY_ID &&
              process.env.PAYMENT_GATEWAY_KEY_ID.trim() &&
              process.env.PAYMENT_GATEWAY_KEY_SECRET &&
              process.env.PAYMENT_GATEWAY_KEY_SECRET.trim()
          )
            ? ((process.env.PAYMENT_GATEWAY_PROVIDER || '').toLowerCase() === 'stripe' ? 'stripe' : 'razorpay')
            : 'unconfigured'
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

      // Idempotent v8 migration: Step 8 LiveClass lifecycle, UTC windows, reminders, providers, and Recording workflow fields
      if ((merged.seedVersion || 1) < 8) {
        const nowIso = new Date().toISOString();
        merged.liveReminders = Array.isArray(merged.liveReminders) ? merged.liveReminders : [];
        merged.liveProviders = merged.liveProviders && typeof merged.liveProviders === 'object'
          ? { ...seed.liveProviders, ...merged.liveProviders }
          : { ...seed.liveProviders };

        const seedFutureOffsetsMs: Record<string, number> = {
          'live-jee-1': 1000 * 60 * 45,
          'live-1': 1000 * 60 * 45,
          'live-wbjee-1': 1000 * 60 * 90,
          'live-fnd-1': 1000 * 60 * 60 * 20,
          'live-2': 1000 * 60 * 60 * 24,
          'live-neet-1': 1000 * 60 * 60 * 26,
          'live-c9-1': 1000 * 60 * 60 * 48
        };
        const nowMs = Date.now();
        merged.liveClasses = (merged.liveClasses || []).map(lc => {
          let startIso = lc.scheduledStartTime || lc.scheduledAt || nowIso;
          let startMs = new Date(startIso).getTime();
          if (lc.status === 'upcoming' && seedFutureOffsetsMs[lc.id] && (Number.isNaN(startMs) || startMs < nowMs)) {
            startMs = nowMs + seedFutureOffsetsMs[lc.id];
            startIso = new Date(startMs).toISOString();
          }
          const durMins = lc.durationMinutes || 60;
          const endIso =
            Number.isNaN(startMs) ? nowIso : new Date(startMs + durMins * 60000).toISOString();
          const lifecycleStatus =
            lc.lifecycleStatus ||
            (lc.status === 'live' ? 'live' : lc.status === 'completed' ? 'completed' : 'published');
          return {
            ...lc,
            scheduledAt: startIso,
            scheduledStartTime: startIso,
            scheduledEndTime: endIso,
            timezone: lc.timezone || 'Asia/Kolkata',
            joinWindowMinutesBefore: lc.joinWindowMinutesBefore ?? 15,
            attendanceEnabled: lc.attendanceEnabled ?? true,
            attendanceMode: lc.attendanceMode || 'manual',
            lifecycleStatus,
            publicationStatus: lc.publicationStatus || (lifecycleStatus === 'draft' ? 'draft' : 'published'),
            visibility: lc.visibility || 'enrolled',
            updatedAt: lc.updatedAt || nowIso
          };
        });

        merged.recordedClasses = (merged.recordedClasses || []).map(rc => {
          const matchedCourse = rc.courseId ? merged.courses.find(c => c.id === rc.courseId) : undefined;
          const rawUrl = rc.videoUrl || '';
          const inferredProvider =
            rc.videoProvider ||
            (rawUrl.startsWith('/api/uploads/')
              ? 'uploaded'
              : rawUrl.includes('youtube.com') || rawUrl.includes('youtu.be')
              ? 'youtube'
              : rawUrl.includes('vimeo.com')
              ? 'vimeo'
              : 'external');
          return {
            ...rc,
            programId: rc.programId || matchedCourse?.programId,
            videoProvider: inferredProvider,
            recordingStatus: rc.recordingStatus || 'published',
            publicationStatus: rc.publicationStatus || 'published',
            visibility: rc.visibility || rc.accessRule || 'enrolled',
            accessRule: rc.accessRule || rc.visibility || 'enrolled',
            createdAt: rc.createdAt || nowIso,
            updatedAt: rc.updatedAt || nowIso,
            publishedAt: rc.publishedAt || nowIso
          };
        });

        merged.seedVersion = 8;
        saveDatabase(merged);
      }

      // Idempotent v9 migration: Step 9 Centralized Question Bank, Versioning, Assessment Types, Difficulty Levels & Exam/Assignment defaults
      if ((merged.seedVersion || 1) < 9) {
        const nowIso = new Date().toISOString();
        merged.assessmentTypes =
          Array.isArray(merged.assessmentTypes) && merged.assessmentTypes.length > 0
            ? merged.assessmentTypes
            : [...seed.assessmentTypes];
        merged.difficultyLevels =
          Array.isArray(merged.difficultyLevels) && merged.difficultyLevels.length > 0
            ? merged.difficultyLevels
            : [...seed.difficultyLevels];
        merged.questionVersions = Array.isArray(merged.questionVersions) ? merged.questionVersions : [];

        if (!Array.isArray(merged.questionBank) || merged.questionBank.length === 0) {
          const seenIds = new Set<string>();
          const bankFromExams: BankQuestion[] = [];
          (merged.exams || []).forEach(ex => {
            (ex.questions || []).forEach(q => {
              if (seenIds.has(q.id)) return;
              seenIds.add(q.id);
              bankFromExams.push({
                ...q,
                examId: ex.id,
                subject: ex.subject || 'Physics',
                subjectId: ex.subjectId || 'sub-phy',
                programId: ex.programId,
                courseId: ex.courseId,
                classLevel: ex.classLevel,
                chapter: q.chapter || q.topic,
                examType: ex.assessmentType || 'mock_test',
                tags: [q.topic, ex.classLevel, ex.board].filter(Boolean),
                source: ex.board || 'PHYSICS FORWARD',
                year: 2025,
                status: 'published',
                createdBy: 'user-suman',
                createdByName: 'Suman Acharya',
                reviewedBy: 'user-suman',
                reviewedByName: 'Suman Acharya',
                reviewedAt: nowIso,
                version: 1,
                createdAt: nowIso,
                updatedAt: nowIso
              });
            });
          });
          merged.questionBank = bankFromExams.length > 0 ? bankFromExams : [...seed.questionBank];
        }

        merged.exams = (merged.exams || []).map(ex => ({
          ...ex,
          assessmentType: ex.assessmentType || 'mock_test',
          resultPublicationMode: ex.resultPublicationMode || 'immediate',
          resultStatus: ex.resultStatus || 'published',
          showExplanations: ex.showExplanations ?? true,
          showResults: ex.showResults ?? true,
          allowedNavigation: ex.allowedNavigation || 'free',
          publicationStatus: ex.publicationStatus || (ex.archived ? 'archived' : 'published'),
          createdAt: ex.createdAt || nowIso,
          updatedAt: ex.updatedAt || nowIso
        }));

        merged.examAttempts = (merged.examAttempts || []).map(att => ({
          ...att,
          resultStatus: att.resultStatus || 'published',
          evaluationStatus: att.evaluationStatus || 'auto_graded'
        }));

        merged.assignments = (merged.assignments || []).map(a => ({
          ...a,
          submissionType: a.submissionType || 'mixed',
          resubmissionRule: a.resubmissionRule || 'multiple',
          lateSubmissionAllowed: a.lateSubmissionAllowed ?? a.submissionRule === 'allow_late',
          publicationStatus: a.publicationStatus || (a.archived ? 'archived' : 'published'),
          lifecycleStatus: a.lifecycleStatus || (a.status === 'closed' ? 'closed' : 'open')
        }));

        merged.assignmentSubmissions = (merged.assignmentSubmissions || []).map(s => ({
          ...s,
          evaluationStatus: s.evaluationStatus || (s.status === 'graded' ? 'published' : 'pending'),
          evaluationPublished: s.evaluationPublished ?? s.status === 'graded'
        }));

        merged.seedVersion = 9;
        saveDatabase(merged);
      }

      // Idempotent v10 migration: Step 10 Granular LessonProgress, Learning Events Log, Result Revision arrays & Idempotency Store
      if ((merged.seedVersion || 1) < 10) {
        const nowIso = new Date().toISOString();
        merged.learningEvents = Array.isArray(merged.learningEvents) ? merged.learningEvents : [];
        merged.idempotencyKeys =
          merged.idempotencyKeys && typeof merged.idempotencyKeys === 'object' ? merged.idempotencyKeys : {};

        merged.courses = (merged.courses || []).map(c => ({
          ...c,
          completionRule: c.completionRule || 'all_lessons',
          minWatchPercent: c.minWatchPercent ?? 85
        }));

        merged.studentProgress = (merged.studentProgress || []).map(sp => {
          const lpMap: Record<string, LessonProgressRecord> = { ...(sp.lessonProgress || {}) };
          const completedSet = new Set(sp.completedLessonIds || []);
          const vPos = sp.videoPositions || {};
          const touchedIds = new Set<string>([...completedSet, ...Object.keys(vPos)]);
          touchedIds.forEach(itemId => {
            if (!lpMap[itemId]) {
              const isCompleted = completedSet.has(itemId);
              const pos = Number(vPos[itemId] || 0);
              lpMap[itemId] = {
                lessonId: itemId,
                courseId: sp.lastCourseId,
                status: isCompleted ? 'completed' : pos > 0 ? 'in_progress' : 'started',
                positionSeconds: pos,
                durationWatchedSeconds: pos,
                completionPercentage: isCompleted ? 100 : pos > 0 ? Math.min(95, Math.max(5, Math.round(pos / 6))) : 0,
                startedAt: sp.updatedAt || nowIso,
                completedAt: isCompleted ? sp.updatedAt || nowIso : undefined,
                lastAccessedAt: sp.updatedAt || nowIso,
                platform: sp.lastPlatform || 'web',
                version: 1
              };
            }
          });
          return {
            ...sp,
            lessonProgress: lpMap,
            recordingProgress: sp.recordingProgress || {},
            version: sp.version || 1
          };
        });

        merged.seedVersion = 10;
        saveDatabase(merged);
      }

      // Idempotent v11 migration: Step 11 Commerce, Pricing Versions, Payments Ledger, Invoices, Refunds, Waitlist & Reconciliation
      if ((merged.seedVersion || 1) < 11) {
        const nowIso = new Date().toISOString();
        merged.payments = Array.isArray(merged.payments) ? merged.payments : [];
        merged.refunds = Array.isArray(merged.refunds) ? merged.refunds : [];
        merged.invoices = Array.isArray(merged.invoices) ? merged.invoices : [];
        merged.pricingVersions = Array.isArray(merged.pricingVersions) ? merged.pricingVersions : [];
        merged.webhookEvents = Array.isArray(merged.webhookEvents) ? merged.webhookEvents : [];
        merged.batchWaitlist = Array.isArray(merged.batchWaitlist) ? merged.batchWaitlist : [];
        merged.reconciliationItems = Array.isArray(merged.reconciliationItems) ? merged.reconciliationItems : [];
        merged.commerceSettings = { ...seed.commerceSettings, ...(merged.commerceSettings || {}) };

        // Normalize coupons
        merged.coupons = (merged.coupons || []).map(cp => ({
          ...cp,
          discountType: cp.discountType || 'percent',
          usageCount: cp.usageCount ?? 0,
          userUsageCounts: cp.userUsageCounts || {}
        }));

        // Backfill course pricingConfig & v1 pricingVersions
        merged.courses = (merged.courses || []).map(c => {
          const base = Number(c.originalPrice) > 0 ? Number(c.originalPrice) : Number(c.price) || 0;
          const sale = c.isFree ? 0 : Number(c.price) || 0;
          const discPct = base > 0 && sale < base ? Math.round(((base - sale) / base) * 100) : 0;
          const cfg: PricingConfig = c.pricingConfig || {
            basePrice: base,
            salePrice: sale,
            currency: 'INR',
            discountPercent: discPct,
            isFree: Boolean(c.isFree || sale === 0),
            pricingStatus: c.archived ? 'archived' : c.published ? 'active' : 'draft',
            enrollmentFee: 0,
            pricingVersion: 1,
            updatedAt: c.updatedAt || nowIso
          };
          if (!merged.pricingVersions.some(pv => pv.targetType === 'course' && pv.targetId === c.id)) {
            merged.pricingVersions.push({
              id: `pv-course-${c.id}-1`,
              targetType: 'course',
              targetId: c.id,
              targetTitle: c.title,
              version: 1,
              basePrice: cfg.basePrice,
              salePrice: cfg.salePrice,
              currency: cfg.currency,
              discountPercent: cfg.discountPercent,
              isFree: cfg.isFree,
              pricingStatus: cfg.pricingStatus,
              enrollmentFee: cfg.enrollmentFee || 0,
              reason: 'Initial course pricing baseline',
              changedBy: 'system',
              changedByName: 'System Migration',
              createdAt: c.createdAt || nowIso
            });
          }
          return { ...c, pricingConfig: cfg };
        });

        // Backfill batch pricingConfig & v1 pricingVersions
        merged.batches = (merged.batches || []).map(b => {
          const linkedCourse = merged.courses.find(c => c.id === b.courseId);
          const sale = typeof b.price === 'number' ? b.price : (linkedCourse?.price ?? 0);
          const base = typeof b.originalPrice === 'number' && b.originalPrice > 0 ? b.originalPrice : Math.max(sale, linkedCourse?.originalPrice ?? sale);
          const discPct = base > 0 && sale < base ? Math.round(((base - sale) / base) * 100) : 0;
          const cfg: PricingConfig = b.pricingConfig || {
            basePrice: base,
            salePrice: sale,
            currency: 'INR',
            discountPercent: discPct,
            isFree: Boolean(b.isFree || sale === 0),
            pricingStatus: b.archived ? 'archived' : b.workflowStatus === 'draft' ? 'draft' : 'active',
            enrollmentFee: 0,
            pricingVersion: 1,
            updatedAt: b.updatedAt || nowIso
          };
          if (!merged.pricingVersions.some(pv => pv.targetType === 'batch' && pv.targetId === b.id)) {
            merged.pricingVersions.push({
              id: `pv-batch-${b.id}-1`,
              targetType: 'batch',
              targetId: b.id,
              targetTitle: b.name,
              version: 1,
              basePrice: cfg.basePrice,
              salePrice: cfg.salePrice,
              currency: cfg.currency,
              discountPercent: cfg.discountPercent,
              isFree: cfg.isFree,
              pricingStatus: cfg.pricingStatus,
              enrollmentFee: cfg.enrollmentFee || 0,
              reason: 'Initial batch pricing baseline',
              changedBy: 'system',
              changedByName: 'System Migration',
              createdAt: b.createdAt || nowIso
            });
          }
          return { ...b, pricingConfig: cfg };
        });

        // Backfill structured orders, payments, and invoices cleanly without mutating financial totals
        merged.orders = (merged.orders || []).map((ord, idx) => {
          const matchedCourse = merged.courses.find(c => c.id === ord.courseId);
          const orderNum = ord.orderNumber || `PFW-ORD-${String(1000 + idx).padStart(5, '0')}`;
          const mappedOrderStatus =
            ord.orderStatus ||
            (ord.status === 'completed'
              ? 'paid'
              : ord.status === 'refunded'
              ? 'refunded'
              : ord.status === 'failed'
              ? 'failed'
              : 'pending_payment');
          const mappedPaymentStatus =
            ord.paymentStatus ||
            (ord.status === 'completed'
              ? 'captured'
              : ord.status === 'refunded'
              ? 'refunded'
              : ord.status === 'failed'
              ? 'failed'
              : 'created');
          const invId = ord.invoiceId || `inv-${ord.id}`;
          const gatewayMode = ord.gatewayMode || (ord.amount === 0 ? 'free' : 'unconfigured');

          if (ord.amount > 0 && !merged.payments.some(p => p.orderId === ord.id)) {
            merged.payments.push({
              id: `pay-${ord.id}-1`,
              orderId: ord.id,
              orderNumber: orderNum,
              studentId: ord.studentId,
              studentName: ord.studentName,
              courseId: ord.courseId,
              batchId: ord.batchId,
              gateway: ord.gateway || 'manual_desk',
              gatewayOrderId: ord.gatewayOrderId,
              gatewayPaymentId: ord.status === 'completed' || ord.status === 'refunded' ? ord.transactionId : undefined,
              amount: ord.amount,
              currency: ord.currency || 'INR',
              status: mappedPaymentStatus,
              verificationStatus:
                ord.status === 'completed' || ord.status === 'refunded'
                  ? 'admin_verified'
                  : ord.status === 'failed'
                  ? 'failed'
                  : 'pending',
              safeMethodMeta: { channel: ord.paymentMethod },
              reconciliationStatus: 'unreconciled',
              attemptNumber: 1,
              createdAt: ord.createdAt,
              updatedAt: ord.updatedAt || ord.createdAt
            });
          }

          if (!merged.invoices.some(inv => inv.orderId === ord.id)) {
            merged.invoices.push({
              id: invId,
              invoiceNumber: ord.invoiceNumber,
              orderId: ord.id,
              paymentId: ord.amount > 0 ? `pay-${ord.id}-1` : undefined,
              studentId: ord.studentId,
              studentName: ord.studentName,
              studentEmail: ord.studentEmail,
              studentPhone: ord.studentPhone,
              courseId: ord.courseId,
              courseTitle: ord.courseTitle,
              batchId: ord.batchId,
              batchName: ord.batchName,
              issuerName: merged.commerceSettings.legalEntityName,
              issuerAddress: merged.commerceSettings.billingAddress,
              issuerGstin: merged.commerceSettings.gstin,
              issuerEmail: merged.commerceSettings.supportEmail,
              issuerPhone: merged.commerceSettings.supportPhone,
              currency: ord.currency || 'INR',
              basePrice: ord.originalAmount || ord.amount,
              salePrice: ord.originalAmount || ord.amount,
              enrollmentFee: ord.enrollmentFee || 0,
              discountAmount: ord.discountAmount || 0,
              couponCode: ord.couponCode,
              subtotal: ord.subtotal ?? ord.amount,
              taxName: merged.commerceSettings.taxName,
              taxPercent: 0,
              taxAmount: ord.taxAmount || 0,
              platformFee: ord.platformFee || 0,
              totalAmount: ord.amount,
              refundedAmount: ord.refundedAmount ?? (ord.status === 'refunded' ? ord.amount : 0),
              status:
                ord.status === 'completed'
                  ? 'paid'
                  : ord.status === 'refunded'
                  ? 'refunded'
                  : ord.status === 'failed'
                  ? 'void'
                  : 'unpaid',
              paymentMode: ord.paymentMethod,
              gatewayMode,
              transactionRef: ord.transactionId,
              issuedAt: ord.createdAt,
              paidAt: ord.status === 'completed' ? ord.verifiedAt || ord.createdAt : undefined,
              pricingVersion: ord.pricingVersion || 1
            });
          }

          return {
            ...ord,
            orderNumber: orderNum,
            programId: ord.programId || matchedCourse?.programId,
            classId: ord.classId || matchedCourse?.classId,
            productType: ord.productType || (ord.batchId ? 'batch' : 'course'),
            currency: ord.currency || 'INR',
            subtotal: ord.subtotal ?? ord.amount,
            taxAmount: ord.taxAmount ?? 0,
            platformFee: ord.platformFee ?? 0,
            enrollmentFee: ord.enrollmentFee ?? 0,
            orderStatus: mappedOrderStatus,
            paymentStatus: mappedPaymentStatus,
            enrollmentStatus:
              ord.enrollmentStatus ||
              (ord.status === 'completed' ? 'active' : ord.status === 'refunded' ? 'cancelled' : 'pending'),
            pricingVersion: ord.pricingVersion || 1,
            gateway: ord.gateway || 'manual_desk',
            gatewayMode,
            paidAmount: ord.paidAmount ?? (ord.status === 'completed' || ord.status === 'refunded' ? ord.amount : 0),
            refundedAmount: ord.refundedAmount ?? (ord.status === 'refunded' ? ord.amount : 0),
            invoiceId: invId,
            updatedAt: ord.updatedAt || ord.createdAt
          };
        });

        // Normalize enrollments with source & dates
        merged.enrollments = (merged.enrollments || []).map(enr => {
          const course = merged.courses.find(c => c.id === enr.courseId);
          return {
            ...enr,
            classId: enr.classId || course?.classId,
            subject: enr.subject || course?.subject,
            source: enr.source || (enr.sourceOrderId ? 'paid_purchase' : 'admin_manual'),
            startDate: enr.startDate || enr.enrolledAt
          };
        });

        merged.seedVersion = 11;
        saveDatabase(merged);
      }

      if ((merged.seedVersion || 0) < 12) {
        const nowIso = new Date().toISOString();
        merged.notificationReadStates = Array.isArray(merged.notificationReadStates) ? merged.notificationReadStates : [];
        merged.notificationDeliveries = Array.isArray(merged.notificationDeliveries) ? merged.notificationDeliveries : [];
        merged.userDevices = Array.isArray(merged.userDevices) ? merged.userDevices : [];
        merged.notificationPreferences = Array.isArray(merged.notificationPreferences) ? merged.notificationPreferences : [];
        merged.notificationTemplates =
          Array.isArray(merged.notificationTemplates) && merged.notificationTemplates.length > 0
            ? merged.notificationTemplates
            : buildDefaultNotificationTemplates(nowIso);
        merged.notificationSystemConfig = {
          ...DEFAULT_NOTIFICATION_SYSTEM_CONFIG,
          ...(merged.notificationSystemConfig || {})
        };
        merged.dispatchedReminders = Array.isArray(merged.dispatchedReminders) ? merged.dispatchedReminders : [];

        // Normalize existing notifications & sync legacy readBy into centralized notificationReadStates
        merged.notifications = (merged.notifications || []).map(n => {
          const cat =
            n.category ||
            (n.type === 'live'
              ? 'live_class'
              : n.type === 'payment'
              ? 'commerce'
              : n.type === 'enrollment'
              ? 'enrollment'
              : n.type === 'exam' || n.type === 'material' || n.type === 'assignment' || n.type === 'result'
              ? 'academic'
              : 'administrative');
          const readBy = Array.isArray(n.readBy) ? n.readBy : [];
          readBy.forEach(uid => {
            if (!merged.notificationReadStates.some(rs => rs.userId === uid && rs.notificationId === n.id)) {
              merged.notificationReadStates.push({
                id: `${uid}:${n.id}`,
                userId: uid,
                notificationId: n.id,
                read: true,
                readAt: n.createdAt || nowIso,
                dismissed: false,
                syncedPortal: 'web',
                updatedAt: nowIso
              });
            }
          });
          return {
            ...n,
            kind: n.kind || (n.type === 'announcement' ? 'announcement' : 'notification'),
            category: cat,
            priority: n.priority || 'normal',
            status: n.status || 'published',
            publishedAt: n.publishedAt || n.createdAt || nowIso,
            languageScope: n.languageScope || 'both',
            channels: n.channels || ['in_app', 'web'],
            audience: n.audience || { target: n.target || 'all', targetId: n.targetId }
          };
        });

        merged.seedVersion = 12;
        saveDatabase(merged);
      }

      // Idempotent v13 migration: Step 13 Extensible Physics Toolkit CMS, Safe Calculator Engine, Units, Constants, Concepts, Diagrams & Sync State
      if ((merged.seedVersion || 0) < 13) {
        const nowIso = new Date().toISOString();
        merged.toolkitConfig = {
          ...DEFAULT_TOOLKIT_CONFIG,
          ...(merged.toolkitConfig || {}),
          subjects:
            Array.isArray(merged.toolkitConfig?.subjects) && merged.toolkitConfig.subjects.length > 0
              ? merged.toolkitConfig.subjects
              : DEFAULT_TOOLKIT_CONFIG.subjects
        };
        merged.toolkitCategories =
          Array.isArray(merged.toolkitCategories) && merged.toolkitCategories.length > 0
            ? merged.toolkitCategories
            : buildInitialToolkitCategories();
        merged.toolkitTags =
          Array.isArray(merged.toolkitTags) && merged.toolkitTags.length > 0
            ? merged.toolkitTags
            : buildInitialToolkitTags();
        merged.toolkitFormulas =
          Array.isArray(merged.toolkitFormulas) && merged.toolkitFormulas.length > 0
            ? merged.toolkitFormulas
            : buildInitialToolkitFormulas(nowIso);
        merged.toolkitCalculators =
          Array.isArray(merged.toolkitCalculators) && merged.toolkitCalculators.length > 0
            ? merged.toolkitCalculators
            : buildInitialToolkitCalculators(nowIso);
        merged.toolkitUnitCategories =
          Array.isArray(merged.toolkitUnitCategories) && merged.toolkitUnitCategories.length > 0
            ? merged.toolkitUnitCategories
            : buildInitialToolkitUnitCategories(nowIso);
        merged.toolkitConstants =
          Array.isArray(merged.toolkitConstants) && merged.toolkitConstants.length > 0
            ? merged.toolkitConstants
            : buildInitialToolkitConstants(nowIso);
        merged.toolkitConcepts =
          Array.isArray(merged.toolkitConcepts) && merged.toolkitConcepts.length > 0
            ? merged.toolkitConcepts
            : buildInitialToolkitConcepts(nowIso);
        merged.toolkitDiagrams =
          Array.isArray(merged.toolkitDiagrams) && merged.toolkitDiagrams.length > 0
            ? merged.toolkitDiagrams
            : buildInitialToolkitDiagrams(nowIso);
        merged.toolkitRevisionCards =
          Array.isArray(merged.toolkitRevisionCards) && merged.toolkitRevisionCards.length > 0
            ? merged.toolkitRevisionCards
            : buildInitialToolkitRevisionCards(nowIso);
        merged.toolkitBookmarks = Array.isArray(merged.toolkitBookmarks) ? merged.toolkitBookmarks : [];
        merged.toolkitViewedHistory = Array.isArray(merged.toolkitViewedHistory) ? merged.toolkitViewedHistory : [];
        merged.toolkitCalculatorHistory = Array.isArray(merged.toolkitCalculatorHistory) ? merged.toolkitCalculatorHistory : [];
        merged.toolkitVersions = Array.isArray(merged.toolkitVersions) ? merged.toolkitVersions : [];

        merged.seedVersion = 13;
        saveDatabase(merged);
      }

      // Idempotent v14 migration: Step 14 Centralized Multilingual Architecture (UI packs, Content Translations, Glossary, Language Config)
      if ((merged.seedVersion || 0) < 14) {
        const nowIso = new Date().toISOString();
        merged.localizationConfig = {
          ...DEFAULT_LOCALIZATION_CONFIG,
          ...(merged.localizationConfig || {}),
          defaultLanguage: merged.localizationConfig?.defaultLanguage || merged.appSettings?.defaultLanguage || 'bn',
          fallbackLanguage: merged.localizationConfig?.fallbackLanguage || merged.appSettings?.fallbackLanguage || 'en'
        };
        merged.localizationLanguages =
          Array.isArray(merged.localizationLanguages) && merged.localizationLanguages.length > 0
            ? merged.localizationLanguages
            : buildInitialLanguages(nowIso);

        const defaultUi = buildInitialUiTranslations(nowIso);
        const existingUiMap = new Map<string, UiTranslationRecord>();
        (Array.isArray(merged.uiTranslations) ? merged.uiTranslations : []).forEach(r => {
          if (r?.key) existingUiMap.set(r.key, r);
        });
        defaultUi.forEach(seedUi => {
          if (!existingUiMap.has(seedUi.key)) {
            existingUiMap.set(seedUi.key, seedUi);
          }
        });
        merged.uiTranslations = Array.from(existingUiMap.values());

        merged.terminologyGlossary =
          Array.isArray(merged.terminologyGlossary) && merged.terminologyGlossary.length > 0
            ? merged.terminologyGlossary
            : buildInitialTerminologyGlossary(nowIso);

        merged.contentTranslationVersions = Array.isArray(merged.contentTranslationVersions)
          ? merged.contentTranslationVersions
          : [];

        const initialContent = buildInitialContentTranslationsFromDb(merged, nowIso);
        const existingContentMap = new Map<string, ContentTranslationRecord>();
        (Array.isArray(merged.contentTranslations) ? merged.contentTranslations : []).forEach(cr => {
          existingContentMap.set(`${cr.entityType}:${cr.entityId}:${cr.field}:${cr.language}`, cr);
        });
        initialContent.forEach(seedCr => {
          const k = `${seedCr.entityType}:${seedCr.entityId}:${seedCr.field}:${seedCr.language}`;
          if (!existingContentMap.has(k)) {
            existingContentMap.set(k, seedCr);
          }
        });
        merged.contentTranslations = Array.from(existingContentMap.values());

        // Set language metadata on existing study materials & recorded classes without fabricating Bengali subtitles/files
        merged.recordedClasses = (merged.recordedClasses || []).map(rc => ({
          ...rc,
          videoLanguage: rc.videoLanguage || 'bn',
          audioLanguage: rc.audioLanguage || 'bn',
          subtitleLanguages: Array.isArray(rc.subtitleLanguages) ? rc.subtitleLanguages : [],
          transcriptLanguages: Array.isArray(rc.transcriptLanguages) ? rc.transcriptLanguages : []
        }));

        merged.studyMaterials = (merged.studyMaterials || []).map(sm => ({
          ...sm,
          metadataLanguage: sm.metadataLanguage || 'both',
          fileLanguage: sm.fileLanguage || 'en',
          availableTranslations:
            Array.isArray(sm.availableTranslations) && sm.availableTranslations.length > 0
              ? sm.availableTranslations
              : ['en']
        }));

        merged.appSettings = {
          ...merged.appSettings,
          defaultLanguage: merged.localizationConfig.defaultLanguage || 'bn',
          fallbackLanguage: merged.localizationConfig.fallbackLanguage || 'en'
        };

        merged.seedVersion = 14;
        saveDatabase(merged);
      }

      // Idempotent v15 migration: Step 15 Website CMS Pages, Revisions, Navigation, Footer, Redirects, Faculty Showcase & Slugs
      if ((merged.seedVersion || 0) < 15) {
        const nowIso = new Date().toISOString();
        merged.appSettings = {
          ...merged.appSettings,
          websiteCms: normalizeWebsiteCmsConfig(merged.appSettings?.websiteCms, merged.appSettings)
        };

        // Backfill Program & Course slugs without colliding
        const usedProgramSlugs = new Set<string>();
        merged.programs = (merged.programs || []).map(p => {
          let s = slugifyTitle(p.slug || p.code || p.name) || slugifyTitle(p.id);
          if (usedProgramSlugs.has(s)) s = `${s}-${slugifyTitle(p.id).slice(-4)}`;
          usedProgramSlugs.add(s);
          return {
            ...p,
            slug: s,
            seo: p.seo || {
              seoTitle: `${p.name} | PHYSICS FORWARD`,
              seoTitleBn: `${p.nameBn} | PHYSICS FORWARD`,
              metaDescription: p.tagline || p.description?.slice(0, 155),
              metaDescriptionBn: p.taglineBn || p.descriptionBn?.slice(0, 155),
              robotsDirective: 'index,follow'
            }
          };
        });

        const usedCourseSlugs = new Set<string>();
        merged.courses = (merged.courses || []).map(c => {
          let s = slugifyTitle(c.slug || c.title || c.id) || slugifyTitle(c.id);
          if (usedCourseSlugs.has(s)) s = `${s}-${slugifyTitle(c.id).slice(-4)}`;
          usedCourseSlugs.add(s);
          return {
            ...c,
            slug: s,
            seo: c.seo || {
              seoTitle: `${c.title} | PHYSICS FORWARD`,
              seoTitleBn: `${c.titleBn} | PHYSICS FORWARD`,
              metaDescription: c.shortDescription || c.description?.slice(0, 155),
              metaDescriptionBn: c.shortDescriptionBn || c.descriptionBn?.slice(0, 155),
              robotsDirective: 'index,follow'
            }
          };
        });

        // Backfill teacher website showcase CMS fields safely
        let teacherIdx = 1;
        merged.users = (merged.users || []).map(u => {
          if (u.role !== 'teacher') return u;
          const order = u.displayOrder ?? teacherIdx++;
          return {
            ...u,
            designation: u.designation || 'Senior Physics Faculty',
            designationBn: u.designationBn || 'সিনিয়র পদার্থবিজ্ঞান শিক্ষক',
            subjects: u.subjects?.length ? u.subjects : u.assignedSubjectNames || ['Physics'],
            programs: u.programs?.length ? u.programs : u.assignedProgramIds || [],
            languages: u.languages?.length ? u.languages : ['Bengali', 'English'],
            showOnWebsite: u.showOnWebsite ?? true,
            activeStatus: u.activeStatus || (u.active ? 'active' : 'inactive'),
            displayOrder: order
          };
        });

        // Grant default website.* permissions to existing admin/super_admin/content_manager/academic_admin users if absent
        merged.users = (merged.users || []).map(u => {
          const roleDefaults = DEFAULT_ROLE_PERMISSIONS[u.role] || [];
          const websitePerms = roleDefaults.filter(p => p.startsWith('website.'));
          if (websitePerms.length === 0) return u;
          const current = Array.isArray(u.permissions) ? u.permissions : roleDefaults;
          const next = Array.from(new Set([...current, ...websitePerms]));
          return { ...u, permissions: next };
        });

        const defaultPages = buildDefaultCmsPages(merged.appSettings, nowIso);
        const existingPageMap = new Map<string, CmsPage>();
        (Array.isArray(merged.cmsPages) ? merged.cmsPages : []).forEach(pg => {
          if (pg?.id) existingPageMap.set(pg.id, pg);
        });
        defaultPages.forEach(def => {
          if (!existingPageMap.has(def.id)) existingPageMap.set(def.id, def);
        });
        merged.cmsPages = Array.from(existingPageMap.values());
        merged.cmsPageRevisions = Array.isArray(merged.cmsPageRevisions) ? merged.cmsPageRevisions : [];
        merged.cmsRedirects = Array.isArray(merged.cmsRedirects) ? merged.cmsRedirects : [];

        merged.seedVersion = 15;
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

let dbWriteSeq = 0;

export function saveDatabase(state: DatabaseState): void {
  const tmpFile = `${DB_FILE}.${process.pid}.${++dbWriteSeq}.tmp`;
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(tmpFile, JSON.stringify(state), 'utf8');
    fs.renameSync(tmpFile, DB_FILE);
  } catch (err) {
    try {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    } catch {
      // ignore cleanup failure
    }
    console.error('Failed to persist database:', err);
  }
}

export function getUploadDir(): string {
  if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  return UPLOAD_DIR;
}

export function canAccessPersistence(): { ready: boolean; error?: string } {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.accessSync(DATA_DIR, fs.constants.R_OK | fs.constants.W_OK);
    if (fs.existsSync(DB_FILE)) {
      fs.accessSync(DB_FILE, fs.constants.R_OK | fs.constants.W_OK);
    }
    return { ready: true };
  } catch {
    return { ready: false, error: 'Database persistence directory is not readable/writable.' };
  }
}

export function isUploadStorageReady(): { ready: boolean; error?: string } {
  try {
    const dir = getUploadDir();
    fs.accessSync(dir, fs.constants.R_OK | fs.constants.W_OK);
    return { ready: true };
  } catch {
    return { ready: false, error: 'Upload storage directory is not readable/writable.' };
  }
}
