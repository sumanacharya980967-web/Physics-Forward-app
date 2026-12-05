import express, { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { createServer as createViteServer } from 'vite';
import { INITIAL_FORMULAS } from './src/data/mockData';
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
  LiveClassLifecycleStatus,
  LiveClassReminder,
  LiveProviderStatus,
  ScheduleConflictWarning,
  AcademicCalendarEvent,
  RecordedClass,
  RecordingWorkflowStatus,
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
  StudentDoubt,
  Coupon,
  UploadedAsset,
  AdminOverviewStats,
  SystemAlert,
  Enrollment,
  EnrollmentStatus,
  ContentRevision,
  PublicationStatus,
  AttendanceRecord,
  AttendanceEntry,
  AttendanceStatus,
  BatchWorkflowStatus,
  StudentAttendanceSummary,
  TeacherDashboardData,
  TeacherPerformanceReport,
  TeacherStudentPerformanceItem,
  AssessmentTypeConfig,
  DifficultyLevelConfig,
  BankQuestion,
  QuestionVersionRecord,
  ExamBlueprintRule,
  ExamResultStatus,
  ExamManualGradeEntry,
  ExamAuditEvent,
  PracticeMode,
  AssignmentSubmissionType,
  AssignmentResubmissionRule,
  AssignmentLifecycleStatus,
  AssessmentAnalyticsReport,
  ResultRevision,
  LessonProgressRecord,
  LearningActivityEventType,
  LearningActivityEvent,
  CourseProgressBreakdown,
  CourseChapterProgressItem,
  StudentMyProgressReport,
  TeacherAnalyticsReport,
  AdminAnalyticsReport,
  StudentProgress,
  ProgressBookmark,
  EnrollmentSource,
  PricingConfig,
  CommerceSettings,
  PaymentTransaction,
  RefundAccessPolicy,
  WebhookEventRecord,
  BatchWaitlistEntry,
  NotificationAudience,
  NotificationCategory,
  NotificationChannel,
  NotificationDeepLink,
  NotificationEventType,
  NotificationPriority,
  NotificationStatus,
  NotificationSystemConfig,
  NotificationTemplate,
  ToolkitWorkflowStatus,
  ToolkitFormula,
  ToolkitCalculatorDef,
  ToolkitConstant,
  ToolkitConcept,
  ToolkitDiagram,
  ToolkitRevisionCard,
  ToolkitUnitCategory,
  ToolkitCategory,
  ToolkitTag,
  ToolkitSystemConfig,
  ToolkitItemType,
  ToolkitVersionRecord,
  UiTranslationRecord,
  ContentTranslationRecord,
  CmsPage,
  CmsRedirectRule,
  CmsScheduleAction,
  WebsiteAnalyticsConfig
} from './src/types';
import {
  buildDefaultFooterConfig,
  buildDefaultNavMenu,
  buildDefaultRobotsConfig,
  buildPublicCmsBundle,
  buildPublicFacultyList,
  buildRobotsTxt,
  buildSitemapXml,
  computeSeoDiagnostics,
  createAutoRedirectIfNeeded,
  detectRedirectLoop,
  findSlugCollision,
  hasUnsafeMarkupOrScript,
  invalidateCmsCache,
  normalizeRoutePath,
  normalizeWebsiteCmsConfig,
  recordCmsPageRevision,
  resolveServerMetaForUrl,
  runCmsScheduler,
  sanitizeCmsText,
  sanitizeCmsUrl,
  sanitizeFooterConfig,
  sanitizeNavItems,
  sanitizeSeoMeta,
  signCmsPreviewToken,
  slugifyTitle,
  validateAndSanitizeBlocks,
  verifyCmsPreviewToken
} from './server/cms';
import {
  canUserAccessToolkitItem,
  getToolkitBundleForUser,
  searchToolkitItems,
  recordToolkitVersionSnapshot,
  validateCalculatorDefinitionPayload,
  toggleBookmarkRecord,
  recordViewedEntry,
  addCalculatorHistoryEntry,
  sanitizeToolkitUrl
} from './server/toolkit';
import {
  applyPublishedContentTranslationToEntity,
  computeLocalizationCoverage,
  exportTranslationsAsCsv,
  getLocalizationBundleForRequest,
  validateAndImportUiRows
} from './server/localization';
import {
  expandBilingualSearchQueries,
  extractTemplateVariables,
  sanitizeTranslationText,
  validateTranslationPlaceholders
} from './src/i18n';
import { convertToolkitUnit, executeToolkitCalculator } from './src/utils/toolkitEngine';
import {
  addStudentToBatchRoster,
  buildFinanceCsv,
  buildFinanceDashboardReport,
  buildPricingSnapshot,
  computeCheckoutQuote,
  dispatchCommerceNotification,
  filterOrdersByQuery,
  finalizeOrderActivation,
  FinanceQueryFilters,
  getBatchOccupancyCount,
  getCommerceSettings,
  processOrderRefund,
  recordPricingVersionForTarget,
  removeStudentFromBatchRoster,
  resolveEffectiveTargetPricing,
  runReconciliationCheck,
  sweepExpiredCommerceRecords,
  upsertInvoiceForOrder,
  validateCouponServerSide
} from './server/commerce';
import {
  buildNotificationAnalyticsReport,
  cancelRemindersForEntity,
  createDeliveryRecordsForNotification,
  emitPlatformNotificationEvent,
  getNotificationSystemConfig,
  getOrCreateUserNotificationPreferences,
  getUserNotificationsEnriched,
  interpolateTemplateString,
  isUserEligibleToViewNotification,
  maskDeviceRegistrationForClient,
  resolveEligibleRecipientIds,
  retryDeliveryRecord,
  runNotificationSchedulerAndReminders,
  sanitizeDeepLink,
  sanitizeRichTextInput,
  setNotificationReadState,
  validateTemplateVariables
} from './server/notifications';
import {
  loadDatabase,
  saveDatabase,
  getUploadDir,
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  signProtectedAssetToken,
  verifyProtectedAssetToken,
  sanitizePayload,
  isAdminRole,
  DEFAULT_ROLE_PERMISSIONS,
  canAccessPersistence,
  isUploadStorageReady,
  getSessionSecretStatus
} from './server/store';
import {
  PaymentGatewayAdapter,
  LiveClassProviderAdapter,
  NotificationTransportAdapter,
  getIntegrationReadinessReport
} from './server/integrations';

interface AuthedRequest extends Request {
  authUser?: User;
  authSession?: UserSession;
}

interface SseClient {
  id: string;
  res: Response;
}

const sseClients: Set<SseClient> = new Set();
const otpStore = new Map<string, { code: string; expiresAt: number; userId: string; attempts: number }>();
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function cleanupTransientStores() {
  const now = Date.now();
  for (const [key, entry] of otpStore.entries()) {
    if (now > entry.expiresAt) otpStore.delete(key);
  }
  for (const [key, bucket] of rateBuckets.entries()) {
    if (now > bucket.resetAt) rateBuckets.delete(key);
  }
}

function broadcastEvent(event: string, entity: string, detail?: string) {
  const payload = JSON.stringify({ event, entity, detail, timestamp: new Date().toISOString() });
  for (const client of sseClients) {
    try {
      client.res.write(`data: ${payload}\n\n`);
    } catch {
      sseClients.delete(client);
    }
  }
}

function createRateLimiter(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'local'}:${req.path}`;
    const now = Date.now();
    if (rateBuckets.size > 5000) {
      cleanupTransientStores();
    }
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (bucket.count >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment before retrying.' });
      return;
    }
    bucket.count++;
    next();
  };
}

function sanitizePublicUser(u: User): User {
  const { failedLoginAttempts: _f, lockedUntil: _l, ...safe } = u;
  return safe as User;
}

export async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const APP_ENV = (
    process.env.APP_ENV?.trim() || (process.env.NODE_ENV === 'production' ? 'production' : 'development')
  ).toLowerCase();
  const LAUNCH_MODE = (
    process.env.LAUNCH_MODE?.trim() || (APP_ENV === 'production' ? 'public' : 'development')
  ).toLowerCase();

  const resolveAllowedOrigins = (): Set<string> => {
    const origins = new Set<string>();
    const addCandidate = (raw?: string) => {
      const val = (raw || '').trim();
      if (!val || val === 'MY_APP_URL') return;
      try {
        const parsed = new URL(val);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          origins.add(parsed.origin);
        }
      } catch {
        // Ignore malformed optional origin string
      }
    };
    const rawList = (process.env.ALLOWED_ORIGINS || '').split(',');
    rawList.forEach(addCandidate);
    addCandidate(process.env.APP_URL);
    addCandidate(process.env.WEBSITE_URL);
    addCandidate(process.env.STUDENT_APP_URL);
    addCandidate(process.env.TEACHER_PANEL_URL);
    addCandidate(process.env.ADMIN_PORTAL_URL);
    addCandidate(process.env.API_BASE_URL);
    return origins;
  };
  const configuredAllowedOrigins = resolveAllowedOrigins();

  const getCanonicalOrigin = (req: Request): string => {
    const configuredPublic =
      process.env.WEBSITE_URL?.trim() ||
      (process.env.NODE_ENV === 'production' ? process.env.APP_URL?.trim() : undefined);
    if (configuredPublic && configuredPublic !== 'MY_APP_URL') {
      try {
        const u = new URL(configuredPublic);
        if (u.protocol === 'http:' || u.protocol === 'https:') return u.origin;
      } catch {
        // Fall through to request origin
      }
    }
    const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http')
      .split(',')[0]
      .trim()
      .toLowerCase();
    const proto = rawProto === 'https' ? 'https' : 'http';
    const rawHost = String(req.get('host') || `localhost:${PORT}`).replace(/[^a-zA-Z0-9.:_-]/g, '');
    return `${proto}://${rawHost || `localhost:${PORT}`}`;
  };

  // Explicit CORS policy (same-origin + configured ALLOWED_ORIGINS / portal URLs; dev localhost allowed outside production)
  app.use((req, res, next) => {
    const originHeader = req.headers.origin;
    if (!originHeader) {
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
      next();
      return;
    }

    const requestProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
    const requestHost = req.get('host') || `localhost:${PORT}`;
    const sameOrigin = originHeader === `${requestProto}://${requestHost}`;
    const isExplicitlyAllowed = configuredAllowedOrigins.has(originHeader);
    const isDevLocalAllowed =
      configuredAllowedOrigins.size === 0 &&
      process.env.NODE_ENV !== 'production' &&
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(originHeader);
    const isPermitted =
      sameOrigin ||
      isExplicitlyAllowed ||
      isDevLocalAllowed ||
      (configuredAllowedOrigins.size === 0 && process.env.NODE_ENV !== 'production');

    if (isPermitted) {
      res.setHeader('Access-Control-Allow-Origin', originHeader);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Requested-With,If-None-Match');
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
      next();
      return;
    }

    if (req.method === 'OPTIONS' || req.path.startsWith('/api/')) {
      res.status(403).json({ error: 'Cross-origin request rejected by CORS policy.' });
      return;
    }
    next();
  });

  // Security headers (iFrame-compatible for AI Studio preview; avoids restrictive X-Frame-Options)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; media-src 'self' data: blob: https:; frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://meet.google.com https://*.zoom.us; connect-src 'self' ws: wss:; object-src 'none'; base-uri 'self'"
    );
    next();
  });

  let db = loadDatabase();

  const isMaintenanceModeActive = (): boolean =>
    process.env.MAINTENANCE_MODE === 'true' || Boolean(db.appSettings?.maintenanceMode);

  app.use(
    express.json({
      limit: '15mb',
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      }
    })
  );

  // Global lightweight sanitization on JSON bodies (preserving base64 upload payload & allowing /api/admin/cms explicit 400 rejection)
  app.use((req, _res, next) => {
    if (req.body && typeof req.body === 'object' && !req.path.startsWith('/api/admin/cms')) {
      req.body = sanitizePayload(req.body);
    }
    next();
  });

  // Attach authenticated user & validate server-backed session if Bearer token is valid
  app.use((req: AuthedRequest, _res, next) => {
    const authHeader = req.headers.authorization;
    const token =
      authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    const payload = verifyToken(token);
    if (payload) {
      const found = db.users.find(
        u =>
          u.id === payload.sub &&
          u.active &&
          u.accountStatus !== 'suspended' &&
          u.accountStatus !== 'disabled'
      );
      if (found) {
        if (payload.sid) {
          db.sessions = Array.isArray(db.sessions) ? db.sessions : [];
          const sess = db.sessions.find(s => s.id === payload.sid && s.userId === found.id);
          if (sess && !sess.revoked && Date.now() <= sess.expiresAt) {
            sess.lastSeenAt = new Date().toISOString();
            req.authUser = found;
            req.authSession = sess;
          }
        } else {
          req.authUser = found;
        }
      }
    }
    next();
  });

  // Controlled Maintenance Mode guard: keeps health, auth/login, and Admin Portal active while pausing public signups/checkout/exam-start
  app.use((req: AuthedRequest, res, next) => {
    if (!isMaintenanceModeActive()) {
      next();
      return;
    }
    if (req.authUser && isAdminRole(req.authUser.role)) {
      next();
      return;
    }
    const p = req.path || '';
    const isBlockedMutation =
      req.method === 'POST' &&
      (p === '/api/auth/register' ||
        p === '/api/orders/checkout' ||
        p.startsWith('/api/orders/') ||
        p === '/api/enquiries' ||
        /^\/api\/exams\/[^/]+\/start$/.test(p));
    if (isBlockedMutation) {
      res.status(503).json({
        error: 'PHYSICS FORWARD is temporarily in scheduled maintenance mode. Please try again shortly.',
        maintenanceMode: true
      });
      return;
    }
    next();
  });

  function addAuditLog(params: {
    req?: AuthedRequest;
    userName?: string;
    userRole?: UserRole;
    action: string;
    entity: string;
    targetId?: string;
    details: string;
    prevValueSummary?: string;
    newValueSummary?: string;
    status?: 'success' | 'denied' | 'failed';
  }) {
    const actor = params.req?.authUser;
    const log: AuditLog = {
      id: 'log-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      userId: actor?.id || 'system',
      userName: actor?.name || params.userName || 'System',
      userRole: actor?.role || params.userRole || 'super_admin',
      action: params.action,
      entity: params.entity,
      targetId: params.targetId,
      details: params.details,
      prevValueSummary: params.prevValueSummary,
      newValueSummary: params.newValueSummary,
      status: params.status || 'success',
      ipAddress: params.req?.ip || '127.0.0.1',
      timestamp: new Date().toISOString()
    };
    db.auditLogs.unshift(log);
    if (db.auditLogs.length > 500) {
      db.auditLogs = db.auditLogs.slice(0, 500);
    }
  }

  function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required. Please sign in again.' });
      return;
    }
    next();
  }

  function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
    if (!req.authUser) {
      addAuditLog({
        req,
        userName: 'Anonymous',
        userRole: 'student',
        action: 'UNAUTHORIZED_ADMIN_ATTEMPT',
        entity: req.path,
        details: `Unauthenticated request blocked on ${req.method} ${req.path}`,
        status: 'denied'
      });
      saveDatabase(db);
      res.status(401).json({ error: 'Admin authentication required.' });
      return;
    }
    if (!isAdminRole(req.authUser.role)) {
      addAuditLog({
        req,
        action: 'FORBIDDEN_ADMIN_ATTEMPT',
        entity: req.path,
        details: `Role ${req.authUser.role} denied on ${req.method} ${req.path}`,
        status: 'denied'
      });
      saveDatabase(db);
      res.status(403).json({ error: 'Insufficient administrative privileges.' });
      return;
    }
    next();
  }

  function requireAdminOrTeacher(req: AuthedRequest, res: Response, next: NextFunction) {
    if (!req.authUser) {
      res.status(401).json({ error: 'Faculty or Admin authentication required.' });
      return;
    }
    if (req.authUser.role !== 'teacher' && !isAdminRole(req.authUser.role)) {
      addAuditLog({
        req,
        action: 'FORBIDDEN_FACULTY_ATTEMPT',
        entity: req.path,
        details: `Role ${req.authUser.role} denied faculty write on ${req.path}`,
        status: 'denied'
      });
      saveDatabase(db);
      res.status(403).json({ error: 'Only faculty or authorized administrators can perform this action.' });
      return;
    }
    next();
  }

  function userHasPermission(user: User, perm: string): boolean {
    if (user.role === 'super_admin') return true;
    const perms =
      user.permissions && user.permissions.length > 0
        ? user.permissions
        : DEFAULT_ROLE_PERMISSIONS[user.role] || [];
    return perms.includes('all_access') || perms.includes(perm);
  }

  function requirePermission(...perms: string[]) {
    return (req: AuthedRequest, res: Response, next: NextFunction) => {
      if (!req.authUser) {
        addAuditLog({
          req,
          userName: 'Anonymous',
          userRole: 'student',
          action: 'UNAUTHORIZED_PERMISSION_ATTEMPT',
          entity: req.path,
          details: `Unauthenticated request blocked on ${req.method} ${req.path}`,
          status: 'denied'
        });
        saveDatabase(db);
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      if (!isAdminRole(req.authUser.role) || !perms.some(p => userHasPermission(req.authUser!, p))) {
        addAuditLog({
          req,
          action: 'PERMISSION_DENIED',
          entity: req.path,
          details: `User ${req.authUser.email} (${req.authUser.role}) lacks [${perms.join(' | ')}] on ${req.method} ${req.path}`,
          status: 'denied'
        });
        saveDatabase(db);
        res.status(403).json({
          error: `Permission denied. Required: ${perms.join(' or ')}.`
        });
        return;
      }
      next();
    };
  }

  function teacherHasPermission(user: User, perm: string): boolean {
    if (isAdminRole(user.role)) return true;
    const perms =
      user.permissions && user.permissions.length > 0
        ? user.permissions
        : DEFAULT_ROLE_PERMISSIONS.teacher;
    return perms.includes('all_access') || perms.includes(perm);
  }

  function getTeacherAuthorizedScope(user: User): {
    batchIds: Set<string>;
    courseIds: Set<string>;
    programIds: Set<string>;
    chapterIds: Set<string>;
  } {
    const programIds = new Set<string>((user.assignedProgramIds || []).filter(Boolean));
    const chapterIds = new Set<string>((user.assignedChapterIds || []).filter(Boolean));
    const batchIds = new Set<string>((user.assignedBatchIds || []).filter(Boolean));
    const courseIds = new Set<string>((user.assignedCourseIds || []).filter(Boolean));

    db.batches.forEach(b => {
      if (
        b.teacherId === user.id ||
        (Array.isArray(b.teacherIds) && b.teacherIds.includes(user.id)) ||
        (b.programId && programIds.has(b.programId))
      ) {
        batchIds.add(b.id);
      }
    });

    db.batches.forEach(b => {
      if (batchIds.has(b.id)) {
        if (b.courseId) courseIds.add(b.courseId);
        (b.courseIds || []).forEach(cid => courseIds.add(cid));
      }
    });

    db.courses.forEach(c => {
      if (
        c.assignedTeacherId === user.id ||
        (c.programId && programIds.has(c.programId))
      ) {
        courseIds.add(c.id);
      }
    });

    return { batchIds, courseIds, programIds, chapterIds };
  }

  function teacherCanAccessScope(
    user: User,
    scope: { courseId?: string; batchId?: string; programId?: string; chapterId?: string }
  ): boolean {
    if (isAdminRole(user.role)) return true;
    if (user.role !== 'teacher') return false;

    const hasAnyRequestedScope = Boolean(
      scope.courseId || scope.batchId || scope.programId || scope.chapterId
    );
    if (!hasAnyRequestedScope) return false;

    const auth = getTeacherAuthorizedScope(user);

    if (scope.batchId) {
      const b = db.batches.find(item => item.id === scope.batchId);
      const batchOk =
        auth.batchIds.has(scope.batchId) ||
        Boolean(b?.programId && auth.programIds.has(b.programId));
      if (!batchOk) return false;
    }

    if (scope.courseId) {
      const c = db.courses.find(item => item.id === scope.courseId);
      const courseOk =
        auth.courseIds.has(scope.courseId) ||
        Boolean(c?.programId && auth.programIds.has(c.programId));
      if (!courseOk) return false;
    }

    if (scope.programId && !auth.programIds.has(scope.programId)) {
      const programHasAssignedBatchOrCourse =
        db.batches.some(b => b.programId === scope.programId && auth.batchIds.has(b.id)) ||
        db.courses.some(c => c.programId === scope.programId && auth.courseIds.has(c.id));
      if (!programHasAssignedBatchOrCourse) return false;
    }

    if (scope.chapterId && !auth.chapterIds.has(scope.chapterId)) {
      if (!scope.courseId || !auth.courseIds.has(scope.courseId)) return false;
    }

    return true;
  }

  function canTeacherAccessStudent(teacher: User, student: User): boolean {
    if (isAdminRole(teacher.role)) return true;
    if (teacher.role !== 'teacher') return false;
    const auth = getTeacherAuthorizedScope(teacher);
    if (student.currentBatchId && auth.batchIds.has(student.currentBatchId)) return true;
    if (
      db.batches.some(
        b => auth.batchIds.has(b.id) && Array.isArray(b.studentIds) && b.studentIds.includes(student.id)
      )
    ) {
      return true;
    }
    if ((student.enrolledCourseIds || []).some(cid => auth.courseIds.has(cid))) return true;
    const enrollments = Array.isArray(db.enrollments) ? db.enrollments : [];
    return enrollments.some(
      e =>
        e.studentId === student.id &&
        (e.status === 'active' || e.status === 'completed') &&
        (auth.courseIds.has(e.courseId) || (e.batchId ? auth.batchIds.has(e.batchId) : false))
    );
  }

  function recomputeStudentAttendanceRate(studentId: string): number | undefined {
    const student = db.users.find(u => u.id === studentId && u.role === 'student');
    if (!student) return undefined;
    const records = Array.isArray(db.attendance) ? db.attendance : [];
    const entries = records.flatMap(r => r.entries.filter(e => e.studentId === studentId));
    const countable = entries.filter(e => e.status !== 'excused');
    if (countable.length === 0) return student.attendanceRate;
    const attended = countable.filter(e => e.status === 'present' || e.status === 'late').length;
    const rate = Math.round((attended / countable.length) * 100);
    student.attendanceRate = rate;
    return rate;
  }

  function computeStudentAttendanceSummary(studentId: string): StudentAttendanceSummary {
    const records = [...(Array.isArray(db.attendance) ? db.attendance : [])].sort((a, b) =>
      b.date.localeCompare(a.date)
    );
    const items: StudentAttendanceSummary['recentRecords'] = [];
    let presentCount = 0;
    let absentCount = 0;
    let lateCount = 0;
    let excusedCount = 0;

    for (const rec of records) {
      const entry = rec.entries.find(e => e.studentId === studentId);
      if (!entry) continue;
      if (entry.status === 'present') presentCount++;
      else if (entry.status === 'absent') absentCount++;
      else if (entry.status === 'late') lateCount++;
      else if (entry.status === 'excused') excusedCount++;
      items.push({
        recordId: rec.id,
        batchId: rec.batchId,
        batchName: rec.batchName,
        date: rec.date,
        topic: rec.topic,
        status: entry.status,
        remarks: entry.remarks
      });
    }

    const totalSessions = presentCount + absentCount + lateCount + excusedCount;
    const countable = presentCount + absentCount + lateCount;
    const student = db.users.find(u => u.id === studentId);
    const attendanceRate =
      countable > 0
        ? Math.round(((presentCount + lateCount) / countable) * 100)
        : student?.attendanceRate ?? null;

    return {
      studentId,
      totalSessions,
      presentCount,
      absentCount,
      lateCount,
      excusedCount,
      attendanceRate,
      recentRecords: items
    };
  }

  // Step 10 Analytics Cache, Idempotency, Event Stream & Centralized Progress Helpers
  const analyticsCache = new Map<string, { payload: unknown; createdAt: number }>();
  const ANALYTICS_CACHE_TTL_MS = 15000;

  function invalidateAnalyticsCache() {
    analyticsCache.clear();
  }

  function recordIdempotencyKey(key: unknown, summary?: string): boolean {
    if (!key || typeof key !== 'string' || !key.trim()) return false;
    const trimmed = key.trim().slice(0, 140);
    db.idempotencyKeys = db.idempotencyKeys && typeof db.idempotencyKeys === 'object' ? db.idempotencyKeys : {};
    if (db.idempotencyKeys[trimmed]) return true;
    db.idempotencyKeys[trimmed] = { at: new Date().toISOString(), summary };
    const allKeys = Object.keys(db.idempotencyKeys);
    if (allKeys.length > 5000) {
      allKeys.slice(0, allKeys.length - 4000).forEach(k => delete db.idempotencyKeys![k]);
    }
    return false;
  }

  function emitLearningEvent(params: {
    studentId: string;
    eventType: LearningActivityEventType;
    courseId?: string;
    chapterId?: string;
    topicId?: string;
    lessonId?: string;
    batchId?: string;
    programId?: string;
    title?: string;
    platform?: 'web' | 'mobile';
    metadata?: Record<string, string | number | boolean>;
    createdAt?: string;
  }) {
    if (!params.studentId) return;
    db.learningEvents = Array.isArray(db.learningEvents) ? db.learningEvents : [];
    const evt: LearningActivityEvent = {
      id: 'levt-' + Date.now() + '-' + Math.floor(Math.random() * 10000),
      studentId: params.studentId,
      courseId: params.courseId,
      chapterId: params.chapterId,
      topicId: params.topicId,
      lessonId: params.lessonId,
      batchId: params.batchId,
      programId: params.programId,
      eventType: params.eventType,
      title: params.title,
      platform: params.platform || 'web',
      metadata: params.metadata,
      createdAt: params.createdAt || new Date().toISOString()
    };
    db.learningEvents.unshift(evt);
    if (db.learningEvents.length > 15000) {
      db.learningEvents = db.learningEvents.slice(0, 15000);
    }
    invalidateAnalyticsCache();
  }

  function parseDurationToSeconds(durationStr?: string): number {
    if (!durationStr) return 0;
    const str = String(durationStr).trim().toLowerCase();
    if (/^\d{1,3}:\d{2}(:\d{2})?$/.test(str)) {
      const parts = str.split(':').map(Number);
      if (parts.length === 2) return parts[0] * 60 + parts[1];
      if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    }
    let total = 0;
    const hMatch = str.match(/(\d+(?:\.\d+)?)\s*h/);
    const mMatch = str.match(/(\d+(?:\.\d+)?)\s*m/);
    const sMatch = str.match(/(\d+(?:\.\d+)?)\s*s/);
    if (hMatch) total += Math.round(Number(hMatch[1]) * 3600);
    if (mMatch) total += Math.round(Number(mMatch[1]) * 60);
    if (sMatch) total += Math.round(Number(sMatch[1]));
    if (total === 0 && /^\d+$/.test(str)) total = Number(str) * 60;
    return total;
  }

  function validateAndResolveDateRange(query: Record<string, unknown>): {
    valid: boolean;
    error?: string;
    range: string;
    from: string;
    to: string;
    fromMs: number;
    toMs: number;
    timezone: string;
  } {
    const rawRange = String(query.range || '30d').toLowerCase();
    const allowedRanges = new Set(['today', 'yesterday', '7d', '30d', 'this_month', 'prev_month', 'all', 'custom']);
    if (!allowedRanges.has(rawRange)) {
      return { valid: false, error: `Invalid date range preset: ${rawRange}`, range: rawRange, from: '', to: '', fromMs: 0, toMs: 0, timezone: 'Asia/Kolkata' };
    }
    const tz = String(query.tz || 'Asia/Kolkata');
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date());
    } catch {
      return { valid: false, error: `Invalid timezone identifier: ${tz}`, range: rawRange, from: '', to: '', fromMs: 0, toMs: 0, timezone: 'Asia/Kolkata' };
    }

    const now = new Date();
    const endOfToday = new Date(now);
    endOfToday.setHours(23, 59, 59, 999);
    let start = new Date(now);
    let end = endOfToday;

    if (rawRange === 'today') {
      start.setHours(0, 0, 0, 0);
    } else if (rawRange === 'yesterday') {
      start.setDate(start.getDate() - 1);
      start.setHours(0, 0, 0, 0);
      end = new Date(start);
      end.setHours(23, 59, 59, 999);
    } else if (rawRange === '7d') {
      start.setDate(start.getDate() - 6);
      start.setHours(0, 0, 0, 0);
    } else if (rawRange === '30d') {
      start.setDate(start.getDate() - 29);
      start.setHours(0, 0, 0, 0);
    } else if (rawRange === 'this_month') {
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    } else if (rawRange === 'prev_month') {
      start = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
    } else if (rawRange === 'all') {
      start = new Date('2020-01-01T00:00:00.000Z');
    } else if (rawRange === 'custom') {
      const fromStr = query.from ? String(query.from) : '';
      const toStr = query.to ? String(query.to) : '';
      if (!fromStr || !toStr) {
        return { valid: false, error: 'Custom date range requires both from and to dates.', range: rawRange, from: '', to: '', fromMs: 0, toMs: 0, timezone: tz };
      }
      const parsedFrom = new Date(fromStr.length === 10 ? `${fromStr}T00:00:00.000Z` : fromStr);
      const parsedTo = new Date(toStr.length === 10 ? `${toStr}T23:59:59.999Z` : toStr);
      if (Number.isNaN(parsedFrom.getTime()) || Number.isNaN(parsedTo.getTime())) {
        return { valid: false, error: 'Malformed custom from/to date format.', range: rawRange, from: '', to: '', fromMs: 0, toMs: 0, timezone: tz };
      }
      if (parsedFrom.getTime() > parsedTo.getTime()) {
        return { valid: false, error: 'Start date (from) cannot be after end date (to).', range: rawRange, from: '', to: '', fromMs: 0, toMs: 0, timezone: tz };
      }
      start = parsedFrom;
      end = parsedTo;
    }

    return {
      valid: true,
      range: rawRange,
      from: start.toISOString(),
      to: end.toISOString(),
      fromMs: start.getTime(),
      toMs: end.getTime(),
      timezone: tz
    };
  }

  function csvCell(val: unknown): string {
    const raw = val === null || val === undefined ? '' : String(val);
    const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replace(/"/g, '""')}"`;
  }

  function computeCourseProgressBreakdown(
    studentId: string,
    course: Course,
    progress?: StudentProgress
  ): CourseProgressBreakdown {
    const completionRule = course.completionRule || 'all_lessons';
    const completedSet = new Set(progress?.completedLessonIds || []);
    const lpMap = progress?.lessonProgress || {};
    const vPos = progress?.videoPositions || {};

    const visibleChapters = [...(course.syllabus || [])]
      .filter(ch => !ch.publicationStatus || ch.publicationStatus === 'published')
      .sort((a, b) => (a.order || 999) - (b.order || 999));

    let totalLessons = 0;
    let completedLessons = 0;
    let inProgressLessons = 0;
    let startedLessons = 0;
    let requiredTotal = 0;
    let requiredDone = 0;

    const chapters: CourseChapterProgressItem[] = visibleChapters.map(ch => {
      const pubLessons = [...(ch.lessons || [])]
        .filter(l => !l.publicationStatus || l.publicationStatus === 'published')
        .sort((a, b) => (a.order || 999) - (b.order || 999));
      let chDone = 0;
      let chInProg = 0;
      const lessonsList = pubLessons.map(l => {
        totalLessons++;
        const lp = lpMap[l.id];
        const isReq = l.isRequired !== false;
        if (isReq) requiredTotal++;
        const pos = lp?.positionSeconds ?? Number(vPos[l.id] || 0);
        const estDur = lp?.videoDurationSeconds || parseDurationToSeconds(l.duration) || 0;
        const watched = lp?.durationWatchedSeconds ?? pos;
        const done = completedSet.has(l.id) || lp?.status === 'completed';
        const status: LessonProgressRecord['status'] = done
          ? 'completed'
          : lp?.status === 'in_progress' || pos > 0 || watched > 0
          ? 'in_progress'
          : lp?.status === 'started'
          ? 'started'
          : 'not_started';
        const pct = done
          ? 100
          : lp?.completionPercentage ?? (estDur > 0 && watched > 0 ? Math.min(99, Math.round((watched / estDur) * 100)) : status === 'started' ? 5 : 0);

        if (done) {
          completedLessons++;
          chDone++;
          if (isReq) requiredDone++;
        } else if (status === 'in_progress') {
          inProgressLessons++;
          chInProg++;
        } else if (status === 'started') {
          startedLessons++;
        }

        return {
          lessonId: l.id,
          title: l.title,
          titleBn: l.titleBn || l.title,
          duration: l.duration || '—',
          isRequired: isReq,
          status,
          positionSeconds: pos,
          durationWatchedSeconds: watched,
          videoDurationSeconds: estDur || undefined,
          completionPercentage: pct,
          completedAt: lp?.completedAt,
          lastAccessedAt: lp?.lastAccessedAt
        };
      });

      const chPct = pubLessons.length > 0 ? Math.round((chDone / pubLessons.length) * 100) : 0;
      const chStatus: CourseChapterProgressItem['status'] =
        pubLessons.length > 0 && chDone === pubLessons.length
          ? 'completed'
          : chDone > 0 || chInProg > 0 || lessonsList.some(item => item.status === 'started')
          ? 'in_progress'
          : 'not_started';

      return {
        chapterId: ch.id,
        title: ch.title,
        titleBn: ch.titleBn || ch.title,
        totalLessons: pubLessons.length,
        completedLessons: chDone,
        completionPercentage: chPct,
        status: chStatus,
        lessons: lessonsList
      };
    });

    const pct =
      completionRule === 'required_lessons' && requiredTotal > 0
        ? Math.round((requiredDone / requiredTotal) * 100)
        : totalLessons > 0
        ? Math.round((completedLessons / totalLessons) * 100)
        : 0;

    let courseCompleted = totalLessons > 0 && (completionRule === 'required_lessons' ? requiredDone >= requiredTotal : completedLessons >= totalLessons);
    if (courseCompleted && completionRule === 'lessons_and_exam' && course.completionExamId) {
      const hasPassedExam = db.examAttempts.some(
        a =>
          a.studentId === studentId &&
          a.examId === course.completionExamId &&
          (!a.resultStatus || a.resultStatus === 'published') &&
          a.passed
      );
      courseCompleted = hasPassedExam;
    }

    return {
      courseId: course.id,
      courseTitle: course.title,
      courseTitleBn: course.titleBn || course.title,
      subject: course.subject || 'Physics',
      programId: course.programId,
      completionRule,
      totalLessons,
      completedLessons,
      inProgressLessons,
      startedLessons,
      completionPercentage: pct,
      completed: courseCompleted,
      chapters
    };
  }

  function getStudentEnrolledCourses(student: User): Course[] {
    const activeEnrollIds = new Set(
      (db.enrollments || [])
        .filter(e => e.studentId === student.id && (e.status === 'active' || e.status === 'completed'))
        .map(e => e.courseId)
    );
    const enrolledCourseSet = new Set([...(student.enrolledCourseIds || []), ...activeEnrollIds]);
    const stBatches = db.batches.filter(b => b.id === student.currentBatchId || b.studentIds?.includes(student.id));
    stBatches.forEach(b => {
      if (b.courseId) enrolledCourseSet.add(b.courseId);
      (b.courseIds || []).forEach(cid => enrolledCourseSet.add(cid));
    });
    return db.courses.filter(c => {
      if (c.archived) return false;
      if (enrolledCourseSet.has(c.id)) return true;
      if (c.programId && (student.enrolledProgramIds || []).includes(c.programId)) return true;
      return false;
    });
  }

  function buildStudentMyProgressReport(
    student: User,
    filters: { programId?: string; courseId?: string; subject?: string; batchId?: string; rangeInfo: ReturnType<typeof validateAndResolveDateRange> }
  ): StudentMyProgressReport {
    const { programId, courseId, subject, batchId, rangeInfo } = filters;
    const progress = db.studentProgress.find(p => p.studentId === student.id);
    let enrolledCourses = getStudentEnrolledCourses(student);
    if (programId && programId !== 'all') enrolledCourses = enrolledCourses.filter(c => c.programId === programId);
    if (courseId && courseId !== 'all') enrolledCourses = enrolledCourses.filter(c => c.id === courseId);
    if (subject && subject !== 'all') enrolledCourses = enrolledCourses.filter(c => (c.subject || '').toLowerCase() === subject.toLowerCase());
    if (batchId && batchId !== 'all') {
      const targetBatch = db.batches.find(b => b.id === batchId);
      if (targetBatch) {
        const bCourseIds = new Set([targetBatch.courseId, ...(targetBatch.courseIds || [])].filter(Boolean));
        enrolledCourses = enrolledCourses.filter(c => bCourseIds.has(c.id));
      }
    }

    const courseBreakdowns = enrolledCourses.map(c => computeCourseProgressBreakdown(student.id, c, progress));
    const totalLessonsCount = courseBreakdowns.reduce((s, c) => s + c.totalLessons, 0);
    const completedLessonsCount = courseBreakdowns.reduce((s, c) => s + c.completedLessons, 0);
    const overallCourseCompletionPct =
      totalLessonsCount > 0 ? Math.round((completedLessonsCount / totalLessonsCount) * 100) : courseBreakdowns.length > 0 ? 0 : null;

    const lpRecords = Object.values(progress?.lessonProgress || {});
    const rpRecords = Object.values(progress?.recordingProgress || {});
    const totalWatchSeconds =
      lpRecords.reduce((s, r) => s + (r.durationWatchedSeconds || 0), 0) +
      rpRecords.reduce((s, r) => s + (r.durationWatchedSeconds || 0), 0);
    const recordingsWatchedCount = (progress?.completedRecordingIds || []).length;

    // Practice stats strictly from real studentPracticeState
    const pState = (db.practiceStates || []).find(ps => ps.studentId === student.id);
    const allPHist = (pState?.history || []).filter(h => {
      const ts = new Date(h.attemptedAt).getTime();
      const inRange = ts >= rangeInfo.fromMs && ts <= rangeInfo.toMs;
      if (!inRange) return false;
      if (subject && subject !== 'all' && h.subject.toLowerCase() !== subject.toLowerCase()) return false;
      return true;
    });
    const pAttempted = allPHist.length;
    const pCorrect = allPHist.filter(h => h.isCorrect).length;
    const pTopicMap = new Map<string, { attempted: number; correct: number }>();
    const pDiffMap = new Map<string, { attempted: number; correct: number }>([
      ['easy', { attempted: 0, correct: 0 }],
      ['medium', { attempted: 0, correct: 0 }],
      ['hard', { attempted: 0, correct: 0 }]
    ]);
    allPHist.forEach(h => {
      const tPrev = pTopicMap.get(h.topic) || { attempted: 0, correct: 0 };
      tPrev.attempted++;
      if (h.isCorrect) tPrev.correct++;
      pTopicMap.set(h.topic, tPrev);

      const dKey = (h.difficulty || 'medium').toLowerCase();
      const dPrev = pDiffMap.get(dKey) || { attempted: 0, correct: 0 };
      dPrev.attempted++;
      if (h.isCorrect) dPrev.correct++;
      pDiffMap.set(dKey, dPrev);
    });

    // Assignments scoped to filtered courses/batches
    const courseIdSet = new Set(enrolledCourses.map(c => c.id));
    const stBatchIds = new Set([
      ...(student.currentBatchId ? [student.currentBatchId] : []),
      ...db.batches.filter(b => b.studentIds?.includes(student.id)).map(b => b.id)
    ]);
    const relevantAssignments = db.assignments.filter(a => {
      if (a.archived || a.lifecycleStatus === 'draft' || a.lifecycleStatus === 'archived') return false;
      if (courseId && courseId !== 'all' && a.courseId !== courseId) return false;
      if (programId && programId !== 'all' && a.programId !== programId) return false;
      if (batchId && batchId !== 'all' && a.batchId !== batchId) return false;
      return (a.courseId && courseIdSet.has(a.courseId)) || (a.batchId && stBatchIds.has(a.batchId)) || (!a.courseId && !a.batchId);
    });
    const asgItems = relevantAssignments.map(a => {
      const sub = db.assignmentSubmissions.find(s => s.assignmentId === a.id && s.studentId === student.id);
      const evalPub = sub && sub.status === 'graded' && sub.evaluationPublished !== false;
      const pct = evalPub && sub?.marksAwarded !== undefined && a.totalMarks > 0 ? Math.round((sub.marksAwarded / a.totalMarks) * 100) : undefined;
      return {
        assignmentId: a.id,
        title: a.titleBn || a.title,
        courseId: a.courseId,
        deadline: a.deadline,
        totalMarks: a.totalMarks,
        status: a.status,
        submissionStatus: sub ? (sub.evaluationStatus === 'draft' && !sub.evaluationPublished ? 'evaluating' : sub.status) : 'pending',
        marksAwarded: evalPub ? sub?.marksAwarded : undefined,
        percentage: pct,
        feedback: evalPub ? sub?.feedback : undefined,
        isLate: sub?.isLate,
        gradeRevisionsCount: sub?.gradeRevisions?.length || 0
      };
    });
    const gradedAsgs = asgItems.filter(i => i.percentage !== undefined);
    const assignmentAvgPct =
      gradedAsgs.length > 0 ? Math.round(gradedAsgs.reduce((s, i) => s + (i.percentage || 0), 0) / gradedAsgs.length) : null;

    // Exams (strictly hide unreleased attempt scores!)
    const rawAttempts = db.examAttempts.filter(a => {
      if (a.studentId !== student.id) return false;
      const ex = db.exams.find(e => e.id === a.examId);
      if (courseId && courseId !== 'all' && ex?.courseId !== courseId) return false;
      if (programId && programId !== 'all' && ex?.programId !== programId) return false;
      if (subject && subject !== 'all' && ex?.subject.toLowerCase() !== subject.toLowerCase()) return false;
      if (batchId && batchId !== 'all' && ex?.batchId !== batchId) return false;
      const ts = new Date(a.submittedAt).getTime();
      return ts >= rangeInfo.fromMs && ts <= rangeInfo.toMs;
    });
    const safeAttempts = rawAttempts.map(a => sanitizeAttemptForCaller(a, student));
    const publishedAttempts = safeAttempts.filter(a => !a.resultStatus || a.resultStatus === 'published');
    const examAvgPct =
      publishedAttempts.length > 0
        ? Math.round(publishedAttempts.reduce((s, a) => s + a.percentage, 0) / publishedAttempts.length)
        : null;

    const attSummary = computeStudentAttendanceSummary(student.id);
    if (attSummary.recentRecords) {
      attSummary.recentRecords = attSummary.recentRecords.filter(r => {
        if (batchId && batchId !== 'all' && r.batchId !== batchId) return false;
        const ts = new Date(r.date).getTime();
        return Number.isNaN(ts) || (ts >= rangeInfo.fromMs && ts <= rangeInfo.toMs);
      });
    }

    // Recent Learning Activity events
    const recentEvents = (db.learningEvents || [])
      .filter(e => {
        if (e.studentId !== student.id) return false;
        if (courseId && courseId !== 'all' && e.courseId !== courseId) return false;
        const ts = new Date(e.createdAt).getTime();
        return ts >= rangeInfo.fromMs && ts <= rangeInfo.toMs;
      })
      .slice(0, 60);

    const activeDaySet = new Set(recentEvents.map(e => e.createdAt.split('T')[0]));
    allPHist.forEach(h => activeDaySet.add(h.attemptedAt.split('T')[0]));

    // Continue learning pointer
    let continueLearning: StudentMyProgressReport['continueLearning'] = null;
    if (progress?.lastLessonId) {
      const matchedCourse = courseBreakdowns.find(c => c.chapters.some(ch => ch.lessons.some(l => l.lessonId === progress.lastLessonId))) || courseBreakdowns[0];
      const matchedChap = matchedCourse?.chapters.find(ch => ch.lessons.some(l => l.lessonId === progress.lastLessonId));
      const matchedLes = matchedChap?.lessons.find(l => l.lessonId === progress.lastLessonId);
      if (matchedLes) {
        continueLearning = {
          itemType: 'lesson',
          itemId: matchedLes.lessonId,
          title: matchedLes.title,
          courseId: matchedCourse?.courseId,
          courseTitle: matchedCourse?.courseTitle,
          chapterTitle: matchedChap?.title,
          positionSeconds: matchedLes.positionSeconds,
          completionPercentage: matchedLes.completionPercentage,
          lastAccessedAt: matchedLes.lastAccessedAt || progress.updatedAt,
          platform: progress.lastPlatform
        };
      }
    }
    if (!continueLearning && courseBreakdowns.length > 0) {
      const nextUnfinishedCourse = courseBreakdowns.find(c => !c.completed && c.chapters.some(ch => ch.lessons.length > 0)) || courseBreakdowns[0];
      const nextLes = nextUnfinishedCourse.chapters.flatMap(ch => ch.lessons.map(l => ({ ...l, chapterTitle: ch.title }))).find(l => l.status !== 'completed') ||
        nextUnfinishedCourse.chapters.flatMap(ch => ch.lessons.map(l => ({ ...l, chapterTitle: ch.title })))[0];
      if (nextLes) {
        continueLearning = {
          itemType: 'lesson',
          itemId: nextLes.lessonId,
          title: nextLes.title,
          courseId: nextUnfinishedCourse.courseId,
          courseTitle: nextUnfinishedCourse.courseTitle,
          chapterTitle: nextLes.chapterTitle,
          positionSeconds: nextLes.positionSeconds,
          completionPercentage: nextLes.completionPercentage,
          lastAccessedAt: nextLes.lastAccessedAt,
          platform: progress?.lastPlatform
        };
      }
    }

    const qBank = Array.isArray(db.questionBank) ? db.questionBank : [];
    const bookmarkedQuestions = (pState?.bookmarkedQuestionIds || [])
      .map(qid => qBank.find(q => q.id === qid))
      .filter((q): q is BankQuestion => Boolean(q))
      .map(q => ({
        id: q.id,
        questionText: q.questionTextBn || q.questionText,
        topic: q.topic,
        subject: q.subject,
        difficulty: q.difficulty
      }));

    return {
      generatedAt: new Date().toISOString(),
      studentId: student.id,
      range: rangeInfo.range,
      from: rangeInfo.from,
      to: rangeInfo.to,
      timezone: rangeInfo.timezone,
      summary: {
        overallCourseCompletionPct,
        enrolledCoursesCount: courseBreakdowns.length,
        completedCoursesCount: courseBreakdowns.filter(c => c.completed).length,
        totalLessonsCount,
        completedLessonsCount,
        totalWatchMinutes: Math.round(totalWatchSeconds / 60),
        recordingsWatchedCount,
        practiceAttemptedCount: pAttempted,
        practiceAccuracyPct: pAttempted > 0 ? Math.round((pCorrect / pAttempted) * 100) : null,
        assignmentsTotalCount: asgItems.length,
        assignmentsSubmittedCount: asgItems.filter(a => a.submissionStatus !== 'pending' && a.submissionStatus !== 'draft').length,
        assignmentsGradedCount: gradedAsgs.length,
        assignmentAvgPct,
        examsTakenCount: safeAttempts.length,
        publishedExamsCount: publishedAttempts.length,
        examAvgPct,
        attendanceRatePct: attSummary.attendanceRate,
        attendanceSessionsCount: attSummary.totalSessions,
        activeDaysInRange: activeDaySet.size
      },
      continueLearning,
      courses: courseBreakdowns,
      practiceStats: {
        attemptedCount: pAttempted,
        correctCount: pCorrect,
        accuracyPct: pAttempted > 0 ? Math.round((pCorrect / pAttempted) * 100) : null,
        mistakeCount: pState?.mistakeQuestionIds?.length || 0,
        bookmarkedQuestionsCount: bookmarkedQuestions.length,
        topicAccuracy: Array.from(pTopicMap.entries()).map(([topic, d]) => ({
          topic,
          attempted: d.attempted,
          accuracyPct: d.attempted > 0 ? Math.round((d.correct / d.attempted) * 100) : 0
        })),
        difficultyAccuracy: Array.from(pDiffMap.entries()).map(([difficulty, d]) => ({
          difficulty,
          attempted: d.attempted,
          accuracyPct: d.attempted > 0 ? Math.round((d.correct / d.attempted) * 100) : null
        }))
      },
      assignmentStats: { items: asgItems },
      examResults: {
        publishedCount: publishedAttempts.length,
        pendingCount: safeAttempts.length - publishedAttempts.length,
        avgPercentage: examAvgPct,
        trend: [...publishedAttempts]
          .sort((a, b) => new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime())
          .map(a => ({
            attemptId: a.id,
            examTitle: a.examTitle,
            percentage: a.percentage,
            submittedAt: a.submittedAt
          })),
        attempts: safeAttempts
      },
      attendance: attSummary,
      bookmarks: {
        contentBookmarks: progress?.bookmarks || [],
        bookmarkedQuestions
      },
      recentActivity: recentEvents
    };
  }

  function buildTeacherAnalyticsReport(
    caller: User,
    filters: {
      programId?: string;
      courseId?: string;
      batchId?: string;
      activityFilter?: string;
      search?: string;
      rangeInfo: ReturnType<typeof validateAndResolveDateRange>;
    }
  ): TeacherAnalyticsReport {
    const isAdmin = isAdminRole(caller.role);
    const scope = !isAdmin
      ? getTeacherAuthorizedScope(caller)
      : {
          batchIds: new Set(db.batches.map(b => b.id)),
          courseIds: new Set(db.courses.map(c => c.id)),
          programIds: new Set(db.programs.map(p => p.id)),
          chapterIds: new Set<string>()
        };

    const { programId, courseId, batchId, activityFilter, search, rangeInfo } = filters;

    const scopedCourses = db.courses.filter(
      c =>
        !c.archived &&
        scope.courseIds.has(c.id) &&
        (!programId || programId === 'all' || c.programId === programId) &&
        (!courseId || courseId === 'all' || c.id === courseId)
    );
    const scopedCourseIds = new Set(scopedCourses.map(c => c.id));
    const scopedBatches = db.batches.filter(
      b =>
        !b.archived &&
        scope.batchIds.has(b.id) &&
        (!batchId || batchId === 'all' || b.id === batchId) &&
        (!programId || programId === 'all' || b.programId === programId) &&
        (!courseId || courseId === 'all' || b.courseId === courseId || b.courseIds?.includes(courseId))
    );

    const scopedStudents = db.users.filter(u => {
      if (u.role !== 'student') return false;
      if (!isAdmin && !canTeacherAccessStudent(caller, u)) return false;
      if (batchId && batchId !== 'all') {
        const b = db.batches.find(bt => bt.id === batchId);
        if (u.currentBatchId !== batchId && !b?.studentIds?.includes(u.id)) return false;
      }
      if (courseId && courseId !== 'all') {
        const enrolledCourses = getStudentEnrolledCourses(u);
        if (!enrolledCourses.some(c => c.id === courseId)) return false;
      }
      if (programId && programId !== 'all') {
        if (!(u.enrolledProgramIds || []).includes(programId)) {
          const enrolledCourses = getStudentEnrolledCourses(u);
          if (!enrolledCourses.some(c => c.programId === programId)) return false;
        }
      }
      if (search && search.trim()) {
        const q = search.trim().toLowerCase();
        if (!u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) return false;
      }
      return true;
    });

    const scopedExamIds = new Set(
      db.exams
        .filter(
          ex =>
            !ex.archived &&
            ((ex.courseId && scopedCourseIds.has(ex.courseId)) ||
              (ex.batchId && scope.batchIds.has(ex.batchId)) ||
              (ex.programId && scope.programIds.has(ex.programId)) ||
              isAdmin) &&
            (!courseId || courseId === 'all' || ex.courseId === courseId) &&
            (!batchId || batchId === 'all' || ex.batchId === batchId) &&
            (!programId || programId === 'all' || ex.programId === programId)
        )
        .map(e => e.id)
    );

    const scopedAssignments = db.assignments.filter(
      a =>
        !a.archived &&
        ((a.batchId && scope.batchIds.has(a.batchId)) || (a.courseId && scopedCourseIds.has(a.courseId)) || isAdmin) &&
        (!courseId || courseId === 'all' || a.courseId === courseId) &&
        (!batchId || batchId !== 'all' ? true : true) &&
        (!batchId || batchId === 'all' || a.batchId === batchId)
    );

    const scoreBuckets = [
      { label: '0-39%', count: 0 },
      { label: '40-59%', count: 0 },
      { label: '60-79%', count: 0 },
      { label: '80-100%', count: 0 }
    ];
    const topicAgg = new Map<string, { score: number; total: number; attempts: number }>();
    const questionAgg = new Map<string, { questionId: string; questionText: string; topic: string; attempts: number; correct: number }>();
    const eventCountMap = new Map<string, number>();

    let totalLessonsCompleted = 0;
    let totalRecordingsWatched = 0;
    let totalPracticeSubmissions = 0;
    let pendingEvaluationsCount = 0;

    const studentsList = scopedStudents.map(st => {
      const stCourses = getStudentEnrolledCourses(st).filter(c => scopedCourseIds.size === 0 || scopedCourseIds.has(c.id));
      const prog = db.studentProgress.find(p => p.studentId === st.id);
      const breakdowns = stCourses.map(c => computeCourseProgressBreakdown(st.id, c, prog));
      const completedLessons = breakdowns.reduce((s, b) => s + b.completedLessons, 0);
      const totalLessons = breakdowns.reduce((s, b) => s + b.totalLessons, 0);
      const courseProgressPercent = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
      totalLessonsCompleted += completedLessons;
      totalRecordingsWatched += (prog?.completedRecordingIds || []).length;

      const stEvents = (db.learningEvents || []).filter(e => {
        if (e.studentId !== st.id) return false;
        const ts = new Date(e.createdAt).getTime();
        return ts >= rangeInfo.fromMs && ts <= rangeInfo.toMs;
      });
      stEvents.forEach(e => eventCountMap.set(e.eventType, (eventCountMap.get(e.eventType) || 0) + 1));

      const stAttempts = db.examAttempts.filter(a => {
        if (a.studentId !== st.id) return false;
        if (!scopedExamIds.has(a.examId)) return false;
        const ts = new Date(a.submittedAt).getTime();
        return ts >= rangeInfo.fromMs && ts <= rangeInfo.toMs;
      });
      pendingEvaluationsCount += stAttempts.filter(a => a.evaluationStatus === 'pending_manual' || a.evaluationStatus === 'manual_draft').length;
      const pubAttempts = stAttempts.filter(a => !a.resultStatus || a.resultStatus === 'published');
      const avgExamScore =
        pubAttempts.length > 0 ? Math.round(pubAttempts.reduce((s, a) => s + a.percentage, 0) / pubAttempts.length) : null;

      pubAttempts.forEach(att => {
        if (att.percentage < 40) scoreBuckets[0].count++;
        else if (att.percentage < 60) scoreBuckets[1].count++;
        else if (att.percentage < 80) scoreBuckets[2].count++;
        else scoreBuckets[3].count++;

        (att.topicPerformance || []).forEach(tp => {
          const prev = topicAgg.get(tp.topic) || { score: 0, total: 0, attempts: 0 };
          prev.score += tp.score;
          prev.total += tp.total;
          prev.attempts++;
          topicAgg.set(tp.topic, prev);
        });
      });

      const relevantAsgs = scopedAssignments.filter(
        a => (a.batchId && a.batchId === st.currentBatchId) || (a.courseId && stCourses.some(c => c.id === a.courseId))
      );
      const relevantAsgIds = new Set(relevantAsgs.map(a => a.id));
      const subs = db.assignmentSubmissions.filter(
        s => s.studentId === st.id && relevantAsgIds.has(s.assignmentId) && s.status !== 'draft'
      );
      pendingEvaluationsCount += subs.filter(s => s.status === 'submitted' || s.status === 'evaluating').length;

      const pState = (db.practiceStates || []).find(ps => ps.studentId === st.id);
      const pHist = (pState?.history || []).filter(h => {
        const ts = new Date(h.attemptedAt).getTime();
        return ts >= rangeInfo.fromMs && ts <= rangeInfo.toMs;
      });
      totalPracticeSubmissions += pHist.length;
      pHist.forEach(h => {
        const prev = questionAgg.get(h.questionId) || { questionId: h.questionId, questionText: h.questionText, topic: h.topic, attempts: 0, correct: 0 };
        prev.attempts++;
        if (h.isCorrect) prev.correct++;
        questionAgg.set(h.questionId, prev);
      });
      const pCorrect = pHist.filter(h => h.isCorrect).length;
      const practiceAccuracyPct = pHist.length > 0 ? Math.round((pCorrect / pHist.length) * 100) : null;

      const attSummary = computeStudentAttendanceSummary(st.id);
      const lastActivityAt = stEvents[0]?.createdAt || prog?.updatedAt || st.lastActive;
      const hasRecent = stEvents.length > 0 || pHist.length > 0 || stAttempts.length > 0;
      const hasPendingWork = subs.length < relevantAsgs.length || (relevantAsgs.length > 0 && subs.length === 0);
      const activityState: TeacherAnalyticsReport['students'][number]['activityState'] = !hasRecent
        ? 'no_recent_activity'
        : hasPendingWork
        ? 'assessment_pending'
        : completedLessons > 0 && totalLessons > 0 && completedLessons >= totalLessons
        ? 'completed_recent'
        : 'active_learning';

      const topicMap = new Map<string, { score: number; total: number }>();
      pubAttempts.forEach(att => {
        (att.topicPerformance || []).forEach(tp => {
          const prev = topicMap.get(tp.topic) || { score: 0, total: 0 };
          topicMap.set(tp.topic, { score: prev.score + tp.score, total: prev.total + tp.total });
        });
      });

      return {
        studentId: st.id,
        studentName: st.name,
        batchId: st.currentBatchId,
        batchName: db.batches.find(b => b.id === st.currentBatchId)?.name || st.currentBatchName,
        completedLessons,
        totalLessons,
        courseProgressPercent,
        examAttemptsCount: stAttempts.length,
        avgExamScore,
        assignmentsSubmitted: subs.length,
        assignmentsTotal: relevantAsgs.length,
        attendanceRate: attSummary.attendanceRate,
        topicMastery: Array.from(topicMap.entries()).map(([topic, d]) => ({
          topic,
          percentage: d.total > 0 ? Math.round((d.score / d.total) * 100) : 0
        })),
        activityState,
        assignmentStateLabel:
          relevantAsgs.length === 0
            ? 'No assignments assigned'
            : subs.length === relevantAsgs.length
            ? 'All submitted'
            : 'Assignment pending',
        examStateLabel: stAttempts.length > 0 ? `${stAttempts.length} attempt(s)` : 'Exam pending',
        lastActivityAt,
        practiceAttemptedCount: pHist.length,
        practiceAccuracyPct,
        learningEventsCount: stEvents.length
      };
    });

    const filteredStudents =
      activityFilter && activityFilter !== 'all'
        ? studentsList.filter(s => s.activityState === activityFilter)
        : studentsList;

    const activeStudentsCount = studentsList.filter(s => s.activityState !== 'no_recent_activity').length;
    const inactiveStudentsCount = studentsList.length - activeStudentsCount;

    const batchOverview = scopedBatches.map(b => {
      const bSts = studentsList.filter(s => s.batchId === b.id || (b.studentIds || []).includes(s.studentId));
      const bScores = bSts.map(s => s.avgExamScore).filter((v): v is number => v !== null);
      const bAtts = bSts.map(s => s.attendanceRate).filter((v): v is number => v !== null);
      const bSub = bSts.reduce((s, st) => s + st.assignmentsSubmitted, 0);
      const bTot = bSts.reduce((s, st) => s + st.assignmentsTotal, 0);
      const courseObj = db.courses.find(c => c.id === b.courseId);
      return {
        batchId: b.id,
        batchName: b.name,
        courseTitle: courseObj?.title,
        studentCount: bSts.length,
        activeCount: bSts.filter(s => s.activityState !== 'no_recent_activity').length,
        avgCourseProgressPct:
          bSts.length > 0 ? Math.round(bSts.reduce((s, st) => s + st.courseProgressPercent, 0) / bSts.length) : 0,
        avgExamScorePct: bScores.length > 0 ? Math.round(bScores.reduce((s, v) => s + v, 0) / bScores.length) : null,
        avgAttendancePct: bAtts.length > 0 ? Math.round(bAtts.reduce((s, v) => s + v, 0) / bAtts.length) : null,
        assignmentCompletionPct: bTot > 0 ? Math.round((bSub / bTot) * 100) : null
      };
    });

    const validScores = studentsList.map(s => s.avgExamScore).filter((v): v is number => v !== null);
    const validAtt = studentsList.map(s => s.attendanceRate).filter((v): v is number => v !== null);
    const totalAsgSub = studentsList.reduce((s, st) => s + st.assignmentsSubmitted, 0);
    const totalAsgAll = studentsList.reduce((s, st) => s + st.assignmentsTotal, 0);

    const statusMessage =
      studentsList.length === 0
        ? 'No students matched the selected batch/course filters.'
        : inactiveStudentsCount > 0
        ? `${inactiveStudentsCount} of ${studentsList.length} student(s) have not recorded learning activity in this period.`
        : `All ${studentsList.length} tracked student(s) have recorded learning activity in this period.`;

    return {
      generatedAt: new Date().toISOString(),
      teacherId: caller.id,
      range: rangeInfo.range,
      from: rangeInfo.from,
      to: rangeInfo.to,
      timezone: rangeInfo.timezone,
      summary: {
        studentsCount: studentsList.length,
        activeStudentsCount,
        inactiveStudentsCount,
        avgCourseProgressPct:
          studentsList.length > 0 ? Math.round(studentsList.reduce((s, st) => s + st.courseProgressPercent, 0) / studentsList.length) : null,
        avgExamScorePct: validScores.length > 0 ? Math.round(validScores.reduce((s, v) => s + v, 0) / validScores.length) : null,
        assignmentCompletionPct: totalAsgAll > 0 ? Math.round((totalAsgSub / totalAsgAll) * 100) : null,
        avgAttendancePct: validAtt.length > 0 ? Math.round(validAtt.reduce((s, v) => s + v, 0) / validAtt.length) : null,
        lessonsCompletedCount: totalLessonsCompleted,
        recordingsWatchedCount: totalRecordingsWatched,
        practiceSubmissionsCount: totalPracticeSubmissions,
        pendingEvaluationsCount
      },
      batchOverview,
      scoreDistribution: scoreBuckets,
      topicAnalytics: Array.from(topicAgg.entries()).map(([topic, d]) => ({
        topic,
        attemptedCount: d.attempts,
        accuracyPct: d.total > 0 ? Math.round((d.score / d.total) * 100) : null
      })),
      questionPerformance: Array.from(questionAgg.values())
        .map(q => ({
          questionId: q.questionId,
          questionText: q.questionText,
          topic: q.topic,
          attempts: q.attempts,
          accuracyPct: q.attempts > 0 ? Math.round((q.correct / q.attempts) * 100) : 0
        }))
        .sort((a, b) => b.attempts - a.attempts)
        .slice(0, 15),
      activitySummary: Array.from(eventCountMap.entries()).map(([eventType, count]) => ({ eventType, count })),
      students: filteredStudents,
      statusMessage
    };
  }

  function buildAdminAnalyticsReport(
    caller: User,
    filters: {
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
      rangeInfo: ReturnType<typeof validateAndResolveDateRange>;
    }
  ): AdminAnalyticsReport {
    const { programId, boardId, mediumId, classId, subject, courseId, batchId, teacherId, examId, search, page = 1, limit = 25, rangeInfo } = filters;
    const canFinancial = userHasPermission(caller, 'financial_reports');

    const cacheKey = JSON.stringify({ role: caller.role, canFinancial, filters });
    const cached = analyticsCache.get(cacheKey);
    if (cached && Date.now() - cached.createdAt < ANALYTICS_CACHE_TTL_MS) {
      const payload = cached.payload as AdminAnalyticsReport;
      return {
        ...payload,
        cacheAgeSeconds: Math.round((Date.now() - cached.createdAt) / 1000)
      };
    }

    const filteredCourses = db.courses.filter(c => {
      if (c.archived) return false;
      if (programId && programId !== 'all' && c.programId !== programId) return false;
      if (boardId && boardId !== 'all' && c.boardId !== boardId) return false;
      if (mediumId && mediumId !== 'all' && c.mediumId !== mediumId) return false;
      if (classId && classId !== 'all' && c.classId !== classId) return false;
      if (subject && subject !== 'all' && (c.subject || '').toLowerCase() !== subject.toLowerCase()) return false;
      if (courseId && courseId !== 'all' && c.id !== courseId) return false;
      if (teacherId && teacherId !== 'all' && c.assignedTeacherId !== teacherId) return false;
      return true;
    });
    const filteredCourseIds = new Set(filteredCourses.map(c => c.id));

    const filteredBatches = db.batches.filter(b => {
      if (b.archived) return false;
      if (batchId && batchId !== 'all' && b.id !== batchId) return false;
      if (programId && programId !== 'all' && b.programId !== programId) return false;
      if (courseId && courseId !== 'all' && b.courseId !== courseId && !b.courseIds?.includes(courseId)) return false;
      if (teacherId && teacherId !== 'all' && b.teacherId !== teacherId && !(b.teacherIds || []).includes(teacherId)) return false;
      return true;
    });
    const filteredBatchIds = new Set(filteredBatches.map(b => b.id));

    const allStudents = db.users.filter(u => u.role === 'student');
    const scopedStudents = allStudents.filter(st => {
      if (batchId && batchId !== 'all') {
        const b = db.batches.find(bt => bt.id === batchId);
        if (st.currentBatchId !== batchId && !b?.studentIds?.includes(st.id)) return false;
      }
      if (courseId && courseId !== 'all') {
        if (!getStudentEnrolledCourses(st).some(c => c.id === courseId)) return false;
      } else if (programId && programId !== 'all') {
        if (!(st.enrolledProgramIds || []).includes(programId) && !getStudentEnrolledCourses(st).some(c => c.programId === programId)) return false;
      }
      if (teacherId && teacherId !== 'all') {
        const inTeacherBatch = st.currentBatchId ? filteredBatchIds.has(st.currentBatchId) : false;
        const inTeacherCourse = getStudentEnrolledCourses(st).some(c => filteredCourseIds.has(c.id));
        if (!inTeacherBatch && !inTeacherCourse) return false;
      }
      return true;
    });

    const scopedStudentIds = new Set(scopedStudents.map(s => s.id));
    const eventsInRange = (db.learningEvents || []).filter(e => {
      if (!scopedStudentIds.has(e.studentId)) return false;
      if (courseId && courseId !== 'all' && e.courseId !== courseId) return false;
      const ts = new Date(e.createdAt).getTime();
      return ts >= rangeInfo.fromMs && ts <= rangeInfo.toMs;
    });

    const eventBreakdownMap = new Map<string, number>();
    eventsInRange.forEach(e => eventBreakdownMap.set(e.eventType, (eventBreakdownMap.get(e.eventType) || 0) + 1));

    const activeLearnersInRangeSet = new Set(eventsInRange.map(e => e.studentId));
    (db.practiceStates || []).forEach(ps => {
      if (!scopedStudentIds.has(ps.studentId)) return;
      if ((ps.history || []).some(h => {
        const ts = new Date(h.attemptedAt).getTime();
        return ts >= rangeInfo.fromMs && ts <= rangeInfo.toMs;
      })) {
        activeLearnersInRangeSet.add(ps.studentId);
      }
    });

    const filteredExams = db.exams.filter(ex => {
      if (ex.archived) return false;
      if (examId && examId !== 'all' && ex.id !== examId) return false;
      if (programId && programId !== 'all' && ex.programId !== programId) return false;
      if (courseId && courseId !== 'all' && ex.courseId !== courseId) return false;
      if (batchId && batchId !== 'all' && ex.batchId !== batchId) return false;
      if (subject && subject !== 'all' && (ex.subject || '').toLowerCase() !== subject.toLowerCase()) return false;
      return true;
    });
    const filteredExamIds = new Set(filteredExams.map(e => e.id));

    const attemptsInRange = db.examAttempts.filter(a => {
      if (!scopedStudentIds.has(a.studentId)) return false;
      if (!filteredExamIds.has(a.examId)) return false;
      const ts = new Date(a.submittedAt).getTime();
      return ts >= rangeInfo.fromMs && ts <= rangeInfo.toMs;
    });
    const publishedAttempts = attemptsInRange.filter(a => !a.resultStatus || a.resultStatus === 'published');
    const scoreDistribution = [
      { label: '0-39%', count: 0 },
      { label: '40-59%', count: 0 },
      { label: '60-79%', count: 0 },
      { label: '80-100%', count: 0 }
    ];
    publishedAttempts.forEach(a => {
      if (a.percentage < 40) scoreDistribution[0].count++;
      else if (a.percentage < 60) scoreDistribution[1].count++;
      else if (a.percentage < 80) scoreDistribution[2].count++;
      else scoreDistribution[3].count++;
    });

    const examStats = filteredExams.slice(0, 20).map(ex => {
      const exAtts = attemptsInRange.filter(a => a.examId === ex.id);
      const exPub = exAtts.filter(a => !a.resultStatus || a.resultStatus === 'published');
      return {
        examId: ex.id,
        title: ex.titleBn || ex.title,
        attemptsCount: exAtts.length,
        publishedCount: exPub.length,
        avgScorePct: exPub.length > 0 ? Math.round(exPub.reduce((s, a) => s + a.percentage, 0) / exPub.length) : null,
        passRatePct: exPub.length > 0 ? Math.round((exPub.filter(a => a.passed).length / exPub.length) * 100) : null
      };
    });

    const topCourses = filteredCourses.slice(0, 15).map(c => {
      const enrolledStudentsForCourse = scopedStudents.filter(st => getStudentEnrolledCourses(st).some(ec => ec.id === c.id));
      const bds = enrolledStudentsForCourse.map(st =>
        computeCourseProgressBreakdown(st.id, c, db.studentProgress.find(p => p.studentId === st.id))
      );
      return {
        courseId: c.id,
        title: c.title,
        enrolledCount: enrolledStudentsForCourse.length,
        avgCompletionPct: bds.length > 0 ? Math.round(bds.reduce((s, b) => s + b.completionPercentage, 0) / bds.length) : 0,
        completedCount: bds.filter(b => b.completed).length
      };
    });

    const allCourseCompletions = topCourses.filter(c => c.enrolledCount > 0);
    const avgCourseCompletionPct =
      allCourseCompletions.length > 0
        ? Math.round(allCourseCompletions.reduce((s, c) => s + c.avgCompletionPct, 0) / allCourseCompletions.length)
        : null;

    const filteredAssignments = db.assignments.filter(a => {
      if (a.archived) return false;
      if (courseId && courseId !== 'all' && a.courseId !== courseId) return false;
      if (batchId && batchId !== 'all' && a.batchId !== batchId) return false;
      if (programId && programId !== 'all' && a.programId !== programId) return false;
      return true;
    });
    const asgIdSet = new Set(filteredAssignments.map(a => a.id));
    const asgSubsInRange = db.assignmentSubmissions.filter(s => {
      if (!scopedStudentIds.has(s.studentId) || !asgIdSet.has(s.assignmentId) || s.status === 'draft') return false;
      const ts = new Date(s.submittedAt).getTime();
      return ts >= rangeInfo.fromMs && ts <= rangeInfo.toMs;
    });

    const attendanceRecordsInRange = (db.attendance || []).filter(rec => {
      if (batchId && batchId !== 'all' && rec.batchId !== batchId) return false;
      if (courseId && courseId !== 'all' && rec.courseId !== courseId) return false;
      const ts = new Date(rec.date).getTime();
      return Number.isNaN(ts) || (ts >= rangeInfo.fromMs && ts <= rangeInfo.toMs);
    });
    let attPresent = 0;
    let attCountable = 0;
    attendanceRecordsInRange.forEach(rec => {
      rec.entries.forEach(e => {
        if (!scopedStudentIds.has(e.studentId)) return;
        if (e.status === 'excused') return;
        attCountable++;
        if (e.status === 'present' || e.status === 'late') attPresent++;
      });
    });

    const liveClassesInScope = db.liveClasses.filter(lc => {
      if (batchId && batchId !== 'all' && lc.batchId !== batchId) return false;
      if (courseId && courseId !== 'all' && lc.courseId !== courseId) return false;
      if (programId && programId !== 'all' && lc.programId !== programId) return false;
      if (teacherId && teacherId !== 'all' && lc.teacherId !== teacherId) return false;
      return true;
    });

    // Financial KPIs strictly computed for permitted roles and filtered period
    let financial: AdminAnalyticsReport['financial'] = null;
    if (canFinancial) {
      const ordersInRange = db.orders.filter(o => {
        if (courseId && courseId !== 'all' && o.courseId !== courseId) return false;
        const ts = new Date(o.createdAt).getTime();
        return ts >= rangeInfo.fromMs && ts <= rangeInfo.toMs;
      });
      const completedOrds = ordersInRange.filter(o => o.status === 'completed');
      const refundedOrds = ordersInRange.filter(o => o.status === 'refunded');
      financial = {
        completedRevenue: completedOrds.reduce((s, o) => s + Number(o.amount || 0), 0),
        completedOrdersCount: completedOrds.length,
        pendingOrdersCount: ordersInRange.filter(o => o.status === 'pending').length,
        refundedOrdersCount: refundedOrds.length,
        refundedAmount: refundedOrds.reduce((s, o) => s + Number(o.amount || 0), 0)
      };
    }

    // Searchable & Paginated Student Rows
    const matchingStudents = search && search.trim()
      ? scopedStudents.filter(st => {
          const q = search.trim().toLowerCase();
          return st.name.toLowerCase().includes(q) || st.email.toLowerCase().includes(q) || st.id.toLowerCase().includes(q);
        })
      : scopedStudents;
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.max(5, Math.min(100, Number(limit) || 25));
    const totalRows = matchingStudents.length;
    const totalPages = Math.max(1, Math.ceil(totalRows / safeLimit));
    const pagedStudents = matchingStudents.slice((safePage - 1) * safeLimit, safePage * safeLimit);

    const studentRows = pagedStudents.map(st => {
      const stCourses = getStudentEnrolledCourses(st).filter(c => filteredCourseIds.size === 0 || filteredCourseIds.has(c.id));
      const prog = db.studentProgress.find(p => p.studentId === st.id);
      const bds = stCourses.map(c => computeCourseProgressBreakdown(st.id, c, prog));
      const avgCourseProgressPct = bds.length > 0 ? Math.round(bds.reduce((s, b) => s + b.completionPercentage, 0) / bds.length) : 0;
      const stAtts = attemptsInRange.filter(a => a.studentId === st.id);
      const stPub = stAtts.filter(a => !a.resultStatus || a.resultStatus === 'published');
      const avgExamScorePct = stPub.length > 0 ? Math.round(stPub.reduce((s, a) => s + a.percentage, 0) / stPub.length) : null;
      const stAsgSubs = asgSubsInRange.filter(s => s.studentId === st.id).length;
      const attSum = computeStudentAttendanceSummary(st.id);
      const pState = (db.practiceStates || []).find(ps => ps.studentId === st.id);
      const pCount = (pState?.history || []).filter(h => {
        const ts = new Date(h.attemptedAt).getTime();
        return ts >= rangeInfo.fromMs && ts <= rangeInfo.toMs;
      }).length;
      const lastEvt = eventsInRange.find(e => e.studentId === st.id);
      const batchObj = db.batches.find(b => b.id === st.currentBatchId);
      const progObj = db.programs.find(p => (st.enrolledProgramIds || []).includes(p.id));
      return {
        studentId: st.id,
        studentName: st.name,
        email: st.email,
        programName: progObj?.name,
        batchName: batchObj?.name || st.currentBatchName,
        enrolledCoursesCount: stCourses.length,
        avgCourseProgressPct,
        avgExamScorePct,
        examsTakenCount: stAtts.length,
        assignmentsSubmittedCount: stAsgSubs,
        attendanceRatePct: attSum.attendanceRate,
        practiceAttemptsCount: pCount,
        lastActiveAt: lastEvt?.createdAt || prog?.updatedAt || st.lastActive,
        statusLabel: activeLearnersInRangeSet.has(st.id) ? 'Active learning activity' : 'No recent activity'
      };
    });

    const recentResultRevisions: ResultRevision[] = [
      ...db.examAttempts.flatMap(a => a.resultRevisions || []),
      ...db.assignmentSubmissions.flatMap(s => s.gradeRevisions || [])
    ]
      .sort((a, b) => new Date(b.changedAt).getTime() - new Date(a.changedAt).getTime())
      .slice(0, 20);

    const practiceAttemptsInRange = (db.practiceStates || [])
      .filter(ps => scopedStudentIds.has(ps.studentId))
      .reduce(
        (sum, ps) =>
          sum +
          (ps.history || []).filter(h => {
            const ts = new Date(h.attemptedAt).getTime();
            return ts >= rangeInfo.fromMs && ts <= rangeInfo.toMs;
          }).length,
        0
      );

    const report: AdminAnalyticsReport = {
      generatedAt: new Date().toISOString(),
      cacheAgeSeconds: 0,
      range: rangeInfo.range,
      from: rangeInfo.from,
      to: rangeInfo.to,
      timezone: rangeInfo.timezone,
      students: {
        totalStudents: scopedStudents.length,
        activeStudents: scopedStudents.filter(u => u.active && u.accountStatus !== 'suspended' && u.accountStatus !== 'disabled').length,
        enrolledStudents: scopedStudents.filter(u => getStudentEnrolledCourses(u).length > 0).length,
        activeLearnersInRange: activeLearnersInRangeSet.size,
        inactiveLearnersInRange: Math.max(0, scopedStudents.length - activeLearnersInRangeSet.size)
      },
      courses: {
        totalCourses: filteredCourses.length,
        publishedCourses: filteredCourses.filter(c => c.published !== false && c.publicationStatus !== 'draft' && c.publicationStatus !== 'unpublished').length,
        totalEnrollments: (db.enrollments || []).filter(e => (!courseId || courseId === 'all' || e.courseId === courseId)).length,
        activeEnrollments: (db.enrollments || []).filter(e => e.status === 'active' && (!courseId || courseId === 'all' || e.courseId === courseId)).length,
        completedEnrollments: (db.enrollments || []).filter(e => e.status === 'completed' && (!courseId || courseId === 'all' || e.courseId === courseId)).length,
        avgCourseCompletionPct,
        topCourses
      },
      learning: {
        totalEventsInRange: eventsInRange.length,
        lessonStarts: eventsInRange.filter(e => e.eventType === 'LESSON_STARTED').length,
        lessonCompletions: eventsInRange.filter(e => e.eventType === 'LESSON_COMPLETED').length,
        recordingsWatched: eventsInRange.filter(e => e.eventType === 'RECORDING_WATCHED').length,
        materialDownloads: eventsInRange.filter(e => e.eventType === 'MATERIAL_VIEWED').length,
        practiceAttempts: practiceAttemptsInRange,
        eventBreakdown: Array.from(eventBreakdownMap.entries()).map(([eventType, count]) => ({ eventType, count }))
      },
      assessments: {
        totalExams: filteredExams.length,
        attemptsInRange: attemptsInRange.length,
        publishedAttemptsInRange: publishedAttempts.length,
        pendingEvaluationCount: attemptsInRange.filter(a => a.evaluationStatus === 'pending_manual' || a.evaluationStatus === 'manual_draft').length,
        avgExamScorePct:
          publishedAttempts.length > 0
            ? Math.round(publishedAttempts.reduce((s, a) => s + a.percentage, 0) / publishedAttempts.length)
            : null,
        assignmentsCount: filteredAssignments.length,
        assignmentSubmissionsInRange: asgSubsInRange.length,
        assignmentsPendingGrading: db.assignmentSubmissions.filter(s => asgIdSet.has(s.assignmentId) && (s.status === 'submitted' || s.status === 'evaluating')).length,
        questionBankSize: (db.questionBank || []).filter(q => q.status !== 'archived').length,
        scoreDistribution,
        examStats
      },
      attendance: {
        totalSessionsInRange: attendanceRecordsInRange.length,
        avgAttendanceRatePct: attCountable > 0 ? Math.round((attPresent / attCountable) * 100) : null,
        liveClassesScheduled: liveClassesInScope.length,
        liveClassesCompleted: liveClassesInScope.filter(lc => lc.status === 'completed' || lc.lifecycleStatus === 'completed').length
      },
      financial,
      studentRows: {
        items: studentRows,
        total: totalRows,
        page: safePage,
        limit: safeLimit,
        totalPages
      },
      recentResultRevisions
    };

    analyticsCache.set(cacheKey, { payload: report, createdAt: Date.now() });
    return report;
  }

  function syncBatchWorkflowState(
    batch: Batch,
    requestedWorkflow?: BatchWorkflowStatus,
    requestedStatus?: Batch['status'],
    requestedArchived?: boolean
  ) {
    let wf: BatchWorkflowStatus =
      requestedWorkflow ||
      batch.workflowStatus ||
      (batch.archived
        ? 'archived'
        : batch.status === 'ongoing'
        ? 'active'
        : batch.status === 'completed'
        ? 'completed'
        : 'published');

    if (requestedArchived === true && !requestedWorkflow) wf = 'archived';
    else if (requestedStatus && !requestedWorkflow) {
      if (requestedStatus === 'ongoing') wf = 'active';
      else if (requestedStatus === 'completed') wf = 'completed';
      else if (wf === 'archived' || wf === 'active' || wf === 'completed') wf = 'published';
    }

    batch.workflowStatus = wf;
    if (wf === 'archived') {
      batch.archived = true;
    } else if (wf === 'active') {
      batch.archived = false;
      batch.status = 'ongoing';
    } else if (wf === 'completed') {
      batch.archived = false;
      batch.status = 'completed';
    } else {
      // 'draft' or 'published'
      batch.archived = false;
      batch.status = 'upcoming';
    }
  }

  function recordRevision(params: {
    entityType: ContentRevision['entityType'];
    entityId: string;
    label: string;
    snapshot: Record<string, unknown>;
    user?: User;
  }) {
    db.revisions = Array.isArray(db.revisions) ? db.revisions : [];
    const existingCount = db.revisions.filter(
      r => r.entityType === params.entityType && r.entityId === params.entityId
    ).length;
    const rev: ContentRevision = {
      id: 'rev-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      entityType: params.entityType,
      entityId: params.entityId,
      version: existingCount + 1,
      label: params.label,
      snapshot: JSON.parse(JSON.stringify(params.snapshot)),
      modifiedBy: params.user?.id || 'system',
      modifiedByName: params.user?.name || 'System',
      createdAt: new Date().toISOString()
    };
    db.revisions.unshift(rev);
    if (db.revisions.length > 250) {
      db.revisions = db.revisions.slice(0, 250);
    }
    return rev;
  }

  function syncEnrollmentState(params: {
    studentId: string;
    courseId: string;
    status: EnrollmentStatus;
    programId?: string;
    classId?: string;
    subject?: string;
    batchId?: string;
    expiresAt?: string;
    startDate?: string;
    endDate?: string;
    sourceOrderId?: string;
    paymentId?: string;
    source?: EnrollmentSource;
    manualReason?: string;
    capacityOverride?: boolean;
    notes?: string;
    updatedBy?: string;
  }): Enrollment | null {
    db.enrollments = Array.isArray(db.enrollments) ? db.enrollments : [];
    const student = db.users.find(u => u.id === params.studentId);
    const course = db.courses.find(c => c.id === params.courseId);
    if (!student) return null;

    const batch = params.batchId ? db.batches.find(b => b.id === params.batchId) : undefined;
    const now = new Date().toISOString();
    let enr = db.enrollments.find(
      e => e.studentId === params.studentId && e.courseId === params.courseId
    );
    if (enr) {
      enr.status = params.status;
      enr.courseTitle = course?.title || enr.courseTitle;
      if (params.programId !== undefined) enr.programId = params.programId;
      if (params.classId !== undefined) enr.classId = params.classId;
      if (params.subject !== undefined) enr.subject = params.subject;
      if (params.batchId !== undefined) {
        enr.batchId = params.batchId;
        enr.batchName = batch?.name || enr.batchName;
      }
      if (params.startDate !== undefined) enr.startDate = params.startDate;
      if (params.endDate !== undefined) enr.endDate = params.endDate;
      if (params.expiresAt !== undefined) enr.expiresAt = params.expiresAt;
      if (params.sourceOrderId !== undefined) enr.sourceOrderId = params.sourceOrderId;
      if (params.paymentId !== undefined) enr.paymentId = params.paymentId;
      if (params.source !== undefined) enr.source = params.source;
      if (params.manualReason !== undefined) enr.manualReason = params.manualReason;
      if (params.capacityOverride !== undefined) enr.capacityOverride = params.capacityOverride;
      if (params.notes !== undefined) enr.notes = params.notes;
      if (params.status === 'completed' && !enr.completedAt) enr.completedAt = now;
      if (params.status === 'cancelled' || params.status === 'expired' || params.status === 'suspended') {
        enr.accessRevokedAt = now;
      } else if (params.status === 'active') {
        enr.accessRevokedAt = undefined;
      }
      enr.updatedBy = params.updatedBy;
      enr.updatedAt = now;
    } else {
      enr = {
        id: 'enr-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
        studentId: params.studentId,
        studentName: student.name,
        courseId: params.courseId,
        courseTitle: course?.title || params.courseId,
        programId: params.programId || course?.programId,
        classId: params.classId || course?.classId,
        subject: params.subject || course?.subject,
        batchId: params.batchId || student.currentBatchId,
        batchName: batch?.name || student.currentBatchName,
        status: params.status,
        source: params.source || (params.sourceOrderId ? 'paid_purchase' : 'admin_manual'),
        enrolledAt: now,
        startDate: params.startDate || now,
        endDate: params.endDate || params.expiresAt,
        expiresAt: params.expiresAt,
        completedAt: params.status === 'completed' ? now : undefined,
        sourceOrderId: params.sourceOrderId,
        paymentId: params.paymentId,
        manualReason: params.manualReason,
        capacityOverride: params.capacityOverride,
        notes: params.notes,
        updatedBy: params.updatedBy,
        updatedAt: now
      };
      db.enrollments.unshift(enr);
    }

    const grantsAccess = params.status === 'active' || params.status === 'completed';
    if (grantsAccess) {
      if (!student.enrolledCourseIds.includes(params.courseId)) {
        student.enrolledCourseIds.push(params.courseId);
      }
      if (course?.programId) {
        student.enrolledProgramIds = student.enrolledProgramIds || [];
        if (!student.enrolledProgramIds.includes(course.programId)) {
          student.enrolledProgramIds.push(course.programId);
        }
      }
    } else {
      student.enrolledCourseIds = student.enrolledCourseIds.filter(id => id !== params.courseId);
    }
    invalidateAnalyticsCache();
    return enr;
  }

  function hasActiveCourseAccess(
    user: User | undefined,
    scope: { courseId?: string; batchId?: string; programId?: string }
  ): boolean {
    if (!user) return false;
    if (isAdminRole(user.role)) return true;
    if (user.role === 'teacher') {
      return teacherCanAccessScope(user, { courseId: scope.courseId, batchId: scope.batchId });
    }
    if (!user.active || user.accountStatus === 'suspended' || user.accountStatus === 'disabled') {
      return false;
    }

    const enrollments = Array.isArray(db.enrollments) ? db.enrollments : [];
    const nowMs = Date.now();
    const isRecordValid = (e: Enrollment) =>
      (e.status === 'active' || e.status === 'completed') &&
      (!e.expiresAt || new Date(e.expiresAt).getTime() > nowMs);

    if (scope.courseId) {
      const courseEnrs = enrollments.filter(
        e => e.studentId === user.id && e.courseId === scope.courseId
      );
      if (courseEnrs.length > 0) {
        return courseEnrs.some(isRecordValid);
      }
      return (user.enrolledCourseIds || []).includes(scope.courseId);
    }

    if (scope.batchId) {
      if (user.currentBatchId === scope.batchId) return true;
      const batchObj = db.batches.find(b => b.id === scope.batchId);
      if (batchObj?.studentIds?.includes(user.id)) return true;
      return enrollments.some(
        e => e.studentId === user.id && e.batchId === scope.batchId && isRecordValid(e)
      );
    }

    if (scope.programId) {
      if ((user.enrolledProgramIds || []).includes(scope.programId)) return true;
      return enrollments.some(
        e => e.studentId === user.id && e.programId === scope.programId && isRecordValid(e)
      );
    }

    return (
      enrollments.some(e => e.studentId === user.id && isRecordValid(e)) ||
      (user.enrolledCourseIds || []).length > 0
    );
  }

  function canAccessStudyMaterial(user: User | undefined, mat: StudyMaterial): boolean {
    if (user && isAdminRole(user.role)) return true;
    if (user && user.role === 'teacher') {
      const rule = mat.accessRule || (mat.courseId ? 'enrolled' : 'public');
      if (rule === 'public' || rule === 'preview') return true;
      return teacherCanAccessScope(user, {
        courseId: mat.courseId,
        batchId: mat.batchId,
        programId: mat.programId
      });
    }
    if (mat.archived || mat.publicationStatus === 'archived' || mat.publicationStatus === 'draft' || mat.publicationStatus === 'unpublished' || mat.published === false) {
      return false;
    }
    const rule = mat.accessRule || (mat.courseId ? 'enrolled' : 'public');
    if (rule === 'public' || rule === 'preview') return true;
    if (!user) return false;
    if (rule === 'course') {
      return mat.courseId ? hasActiveCourseAccess(user, { courseId: mat.courseId }) : false;
    }
    if (rule === 'batch') {
      return mat.batchId ? hasActiveCourseAccess(user, { batchId: mat.batchId }) : false;
    }
    if (rule === 'program') {
      return mat.programId ? hasActiveCourseAccess(user, { programId: mat.programId }) : false;
    }
    // 'enrolled'
    if (mat.courseId) return hasActiveCourseAccess(user, { courseId: mat.courseId });
    if (mat.programId) return hasActiveCourseAccess(user, { programId: mat.programId });
    return hasActiveCourseAccess(user, {});
  }

  function computeEffectiveLifecycle(lc: LiveClass): LiveClassLifecycleStatus {
    const raw = lc.lifecycleStatus;
    if (raw === 'cancelled' || raw === 'archived' || raw === 'draft') return raw;
    if (raw === 'completed' || lc.status === 'completed') return 'completed';
    if (raw === 'live' || lc.status === 'live') {
      const endIso = lc.scheduledEndTime || lc.scheduledAt;
      const endMs = endIso ? new Date(endIso).getTime() : NaN;
      // Allow grace of 45m if explicitly set live before expiring to completed
      if (!Number.isNaN(endMs) && lc.scheduledEndTime && Date.now() > endMs + 45 * 60000) {
        return 'completed';
      }
      return 'live';
    }
    const startIso = lc.scheduledStartTime || lc.scheduledAt;
    const startMs = startIso ? new Date(startIso).getTime() : NaN;
    const endIso =
      lc.scheduledEndTime ||
      (!Number.isNaN(startMs) ? new Date(startMs + (lc.durationMinutes || 60) * 60000).toISOString() : '');
    const endMs = endIso ? new Date(endIso).getTime() : NaN;
    const now = Date.now();
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs)) {
      if (now >= startMs && now <= endMs) return 'live';
      if (now > endMs + 15 * 60000) return 'completed';
    }
    if (raw === 'rescheduled') return 'rescheduled';
    return lc.publicationStatus === 'draft' ? 'draft' : raw || 'published';
  }

  function hasLiveClassAccess(user: User | undefined, lc: LiveClass): boolean {
    if (user && isAdminRole(user.role)) return true;
    if (user && user.role === 'teacher') {
      return (
        lc.teacherId === user.id ||
        (lc.additionalTeacherIds || []).includes(user.id) ||
        teacherCanAccessScope(user, { batchId: lc.batchId, courseId: lc.courseId, programId: lc.programId })
      );
    }
    const eff = computeEffectiveLifecycle(lc);
    if (eff === 'draft' || eff === 'archived' || lc.publicationStatus === 'draft' || lc.publicationStatus === 'archived') {
      return false;
    }
    if (lc.visibility === 'public') return true;
    if (!user) return false;
    if (lc.batchId) {
      return hasActiveCourseAccess(user, { batchId: lc.batchId });
    }
    if (lc.courseId) {
      return hasActiveCourseAccess(user, { courseId: lc.courseId });
    }
    if (lc.programId) {
      return hasActiveCourseAccess(user, { programId: lc.programId });
    }
    return hasActiveCourseAccess(user, {});
  }

  function computeJoinWindow(user: User | undefined, lc: LiveClass): { canJoinNow: boolean; reason?: string } {
    const eff = computeEffectiveLifecycle(lc);
    if (eff === 'cancelled') return { canJoinNow: false, reason: 'This live class has been cancelled.' };
    if (eff === 'archived' || eff === 'draft') return { canJoinNow: false, reason: 'This live class is not published.' };
    if (eff === 'completed') return { canJoinNow: false, reason: 'This live class has already ended.' };
    if (!hasLiveClassAccess(user, lc)) return { canJoinNow: false, reason: 'You are not enrolled in this batch or course.' };
    if (!LiveClassProviderAdapter.validateJoinUrl(lc.meetUrl)) {
      return { canJoinNow: false, reason: 'No live classroom link is configured for this session yet.' };
    }
    if (user && (isAdminRole(user.role) || user.role === 'teacher')) {
      return { canJoinNow: true };
    }
    if (eff === 'live') return { canJoinNow: true };
    const startIso = lc.scheduledStartTime || lc.scheduledAt;
    const startMs = new Date(startIso).getTime();
    const durMs = (lc.durationMinutes || 60) * 60000;
    const endMs = lc.scheduledEndTime ? new Date(lc.scheduledEndTime).getTime() : startMs + durMs;
    const joinBeforeMs = (lc.joinWindowMinutesBefore ?? 15) * 60000;
    const now = Date.now();
    if (!Number.isNaN(startMs) && now < startMs - joinBeforeMs) {
      return {
        canJoinNow: false,
        reason: `Join opens ${lc.joinWindowMinutesBefore ?? 15} minutes before start time.`
      };
    }
    if (!Number.isNaN(endMs) && now > endMs + 15 * 60000) {
      return { canJoinNow: false, reason: 'The join window for this session has closed.' };
    }
    return { canJoinNow: true };
  }

  function enrichLiveClassForCaller(lc: LiveClass, caller: User | undefined): LiveClass {
    const effectiveStatus = computeEffectiveLifecycle(lc);
    const derivedLegacyStatus: 'upcoming' | 'live' | 'completed' =
      effectiveStatus === 'live'
        ? 'live'
        : effectiveStatus === 'completed' || effectiveStatus === 'cancelled' || effectiveStatus === 'archived'
        ? 'completed'
        : 'upcoming';
    const isStaff = Boolean(caller && (isAdminRole(caller.role) || caller.role === 'teacher'));
    const joinInfo = computeJoinWindow(caller, lc);
    const reminder = caller
      ? (db.liveReminders || []).find(r => r.studentId === caller.id && r.liveClassId === lc.id)
      : undefined;
    const base: LiveClass = {
      ...lc,
      status: derivedLegacyStatus,
      effectiveStatus,
      lifecycleStatus: lc.lifecycleStatus || effectiveStatus,
      scheduledStartTime: lc.scheduledStartTime || lc.scheduledAt,
      scheduledEndTime:
        lc.scheduledEndTime ||
        new Date(new Date(lc.scheduledAt).getTime() + (lc.durationMinutes || 60) * 60000).toISOString(),
      timezone: lc.timezone || 'Asia/Kolkata',
      canJoinNow: joinInfo.canJoinNow,
      joinBlockedReason: joinInfo.reason,
      myReminderEnabled: reminder ? reminder.enabled : undefined,
      myReminderLeadMinutes: reminder ? reminder.leadMinutes : lc.reminderMinutesBefore ?? 15
    };
    if (!isStaff) {
      // Never leak raw private join link or passcode in listing APIs; clients obtain signed join via POST /api/live-classes/:id/join
      return {
        ...base,
        meetUrl: joinInfo.canJoinNow && caller ? '__PROTECTED__' : '',
        meetingPasscode: undefined
      };
    }
    return base;
  }

  function canAccessRecordedClass(user: User | undefined, rec: RecordedClass): boolean {
    if (user && isAdminRole(user.role)) return true;
    if (user && user.role === 'teacher') {
      return (
        rec.teacherId === user.id ||
        rec.createdBy === user.id ||
        teacherCanAccessScope(user, { courseId: rec.courseId, batchId: rec.batchId, programId: rec.programId })
      );
    }
    const rStatus = rec.recordingStatus || 'published';
    const pStatus = rec.publicationStatus || 'published';
    if (rStatus !== 'published' || pStatus !== 'published') return false;
    const rule = rec.visibility || rec.accessRule || (rec.isFreePreview ? 'preview' : rec.courseId ? 'enrolled' : 'public');
    if (rec.isFreePreview || rule === 'public' || rule === 'preview') return true;
    if (!user) return false;
    if (rule === 'specific_user') {
      return Boolean(rec.allowedUserIds?.includes(user.id));
    }
    if (rule === 'batch') {
      return Boolean(rec.batchId && hasActiveCourseAccess(user, { batchId: rec.batchId }));
    }
    if (rule === 'course') {
      return Boolean(rec.courseId && hasActiveCourseAccess(user, { courseId: rec.courseId }));
    }
    if (rule === 'program') {
      return Boolean(rec.programId && hasActiveCourseAccess(user, { programId: rec.programId }));
    }
    // 'enrolled'
    if (rec.batchId) return hasActiveCourseAccess(user, { batchId: rec.batchId });
    if (rec.courseId) return hasActiveCourseAccess(user, { courseId: rec.courseId });
    if (rec.programId) return hasActiveCourseAccess(user, { programId: rec.programId });
    return hasActiveCourseAccess(user, {});
  }

  function detectLiveClassConflicts(
    candidate: {
      id?: string;
      teacherId?: string;
      batchId?: string;
      courseId?: string;
      scheduledAt: string;
      durationMinutes?: number;
    },
    excludeId?: string
  ): ScheduleConflictWarning[] {
    const warnings: ScheduleConflictWarning[] = [];
    const candStart = new Date(candidate.scheduledAt).getTime();
    if (Number.isNaN(candStart)) return warnings;
    const candEnd = candStart + (candidate.durationMinutes || 60) * 60000;
    const candDate = new Date(candStart).toISOString().split('T')[0];

    for (const existing of db.liveClasses) {
      if (existing.id === (excludeId || candidate.id)) continue;
      const eff = computeEffectiveLifecycle(existing);
      if (eff === 'cancelled' || eff === 'archived') continue;
      const exStart = new Date(existing.scheduledStartTime || existing.scheduledAt).getTime();
      if (Number.isNaN(exStart)) continue;
      const exEnd = existing.scheduledEndTime
        ? new Date(existing.scheduledEndTime).getTime()
        : exStart + (existing.durationMinutes || 60) * 60000;
      const overlaps = candStart < exEnd && exStart < candEnd;
      if (overlaps && candidate.teacherId && existing.teacherId === candidate.teacherId) {
        warnings.push({
          type: 'teacher_overlap',
          message: `Teacher overlap with "${existing.title}" (${new Date(exStart).toLocaleTimeString()})`,
          conflictingClassId: existing.id,
          conflictingTitle: existing.title,
          scheduledAt: existing.scheduledAt
        });
      }
      if (overlaps && candidate.batchId && existing.batchId === candidate.batchId) {
        warnings.push({
          type: 'batch_overlap',
          message: `Batch schedule overlap with "${existing.title}"`,
          conflictingClassId: existing.id,
          conflictingTitle: existing.title,
          scheduledAt: existing.scheduledAt
        });
      } else if (
        candidate.batchId &&
        candidate.courseId &&
        existing.batchId === candidate.batchId &&
        existing.courseId === candidate.courseId &&
        new Date(exStart).toISOString().split('T')[0] === candDate
      ) {
        warnings.push({
          type: 'duplicate_session',
          message: `Same batch & course already has "${existing.title}" on ${candDate}`,
          conflictingClassId: existing.id,
          conflictingTitle: existing.title,
          scheduledAt: existing.scheduledAt
        });
      }
    }
    return warnings;
  }

  function sanitizeProvidersForClient(): LiveProviderStatus[] {
    db.liveProviders = db.liveProviders || {};
    const providers: ('google_meet' | 'zoom' | 'youtube_live' | 'custom')[] = [
      'google_meet',
      'zoom',
      'youtube_live',
      'custom'
    ];
    return providers.map(key => {
      const stored = db.liveProviders[key];
      const envConfigured = Boolean(
        process.env.LIVE_MEET_PROVIDER === key && process.env.LIVE_MEET_API_KEY
      );
      return {
        provider: key,
        label:
          stored?.label ||
          (key === 'google_meet'
            ? 'Google Meet'
            : key === 'zoom'
            ? 'Zoom Video'
            : key === 'youtube_live'
            ? 'YouTube Live'
            : 'Custom Classroom Stream'),
        enabled: stored?.enabled ?? (key !== 'zoom'),
        configured: Boolean(stored?.enabled || stored?.apiKey || stored?.accountEmail || envConfigured),
        hasApiSecret: Boolean(stored?.apiSecret || stored?.apiKey || envConfigured),
        accountEmail: stored?.accountEmail,
        defaultTimezone: stored?.defaultTimezone || 'Asia/Kolkata',
        joinWindowMinutesBefore: stored?.joinWindowMinutesBefore ?? 15,
        defaultReminderLeadMinutes: stored?.defaultReminderLeadMinutes ?? 15,
        updatedAt: stored?.updatedAt
      };
    });
  }

  function sanitizeCourseForCaller(course: Course, user: User | undefined): Course {
    if (user && (isAdminRole(user.role) || user.role === 'teacher')) {
      return course;
    }
    const enrolled = hasActiveCourseAccess(user, { courseId: course.id });
    const safeSyllabus = (course.syllabus || [])
      .filter(ch => !ch.publicationStatus || ch.publicationStatus === 'published')
      .map(ch => ({
        ...ch,
        lessons: (ch.lessons || [])
          .filter(l => !l.publicationStatus || l.publicationStatus === 'published')
          .map(l => {
            if (enrolled || l.isFreePreview) return l;
            return {
              ...l,
              videoUrl: undefined,
              videoAssetId: undefined,
              notes: undefined,
              notesBn: undefined
            };
          })
      }));
    return { ...course, syllabus: safeSyllabus };
  }

  function sanitizeExamForCaller(exam: Exam, user: User | undefined): Exam {
    if (user && (isAdminRole(user.role) || user.role === 'teacher')) {
      return exam;
    }
    return {
      ...exam,
      questions: (exam.questions || []).map(q => ({
        ...q,
        correctOptionId: undefined,
        correctOptionIds: undefined,
        numericalAnswer: undefined,
        trueFalseAnswer: undefined,
        acceptableAnswers: undefined,
        explanationBn: '',
        explanationEn: '',
        solutionBn: undefined,
        solutionEn: undefined
      }))
    };
  }

  function sanitizeQuestionsForStudentSession(questions: Question[], optionOrders?: Record<string, string[]>): Question[] {
    return (questions || []).map(q => {
      let opts = q.options ? [...q.options] : undefined;
      if (opts && optionOrders && optionOrders[q.id]) {
        const order = optionOrders[q.id];
        opts.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
      }
      return {
        ...q,
        options: opts,
        correctOptionId: undefined,
        correctOptionIds: undefined,
        numericalAnswer: undefined,
        trueFalseAnswer: undefined,
        acceptableAnswers: undefined,
        explanationBn: '',
        explanationEn: '',
        solutionBn: undefined,
        solutionEn: undefined
      };
    });
  }

  function sanitizeAttemptForCaller(attempt: ExamAttempt, user: User | undefined): ExamAttempt {
    if (user && (isAdminRole(user.role) || user.role === 'teacher')) {
      return attempt;
    }
    const rStatus = attempt.resultStatus || 'published';
    if (rStatus !== 'published') {
      return {
        ...attempt,
        score: 0,
        percentage: 0,
        passed: false,
        correctCount: 0,
        incorrectCount: 0,
        unattemptedCount: 0,
        topicPerformance: [],
        manualGrades: undefined,
        questionSnapshots: undefined,
        resultStatus: rStatus
      };
    }
    const exam = db.exams.find(e => e.id === attempt.examId);
    if (exam && exam.showExplanations === false && attempt.questionSnapshots) {
      return {
        ...attempt,
        questionSnapshots: attempt.questionSnapshots.map(q => ({
          ...q,
          explanationBn: '',
          explanationEn: '',
          solutionBn: undefined,
          solutionEn: undefined
        }))
      };
    }
    return attempt;
  }

  function studentCanAccessExam(user: User | undefined, exam: Exam): boolean {
    if (!user) return false;
    if (isAdminRole(user.role) || user.role === 'teacher') return true;
    if (exam.archived) return false;
    if (exam.publicationStatus === 'draft' || exam.publicationStatus === 'unpublished' || exam.publicationStatus === 'archived') {
      return false;
    }
    if (exam.accessRule === 'public' || exam.accessRule === 'preview') return true;
    if (exam.batchId) {
      const batch = db.batches.find(b => b.id === exam.batchId);
      const inBatch = user.currentBatchId === exam.batchId || Boolean(batch?.studentIds?.includes(user.id));
      if (inBatch) return true;
    }
    if (exam.courseId || exam.programId) {
      return hasActiveCourseAccess(user, { courseId: exam.courseId, batchId: exam.batchId, programId: exam.programId });
    }
    return true;
  }

  function resolveExamQuestions(examInput: Partial<Exam>): Question[] {
    const mode = examInput.questionSelectionMode || 'manual';
    const eligibleBank = (db.questionBank || []).filter(
      q => q.status === 'published' || q.status === 'approved'
    );

    if (mode === 'random') {
      const pool = eligibleBank.filter(q => {
        if (examInput.programId && q.programId && q.programId !== examInput.programId) return false;
        if (examInput.subject && q.subject && q.subject.toLowerCase() !== examInput.subject.toLowerCase()) return false;
        return true;
      });
      const sourcePool = pool.length > 0 ? pool : eligibleBank;
      const shuffled = [...sourcePool].sort(() => Math.random() - 0.5);
      const count = Math.max(1, Math.min(shuffled.length, Number(examInput.randomPoolCount || 10)));
      return shuffled.slice(0, count).map(q => ({
        ...q,
        bankQuestionId: q.id,
        version: q.version || 1
      }));
    }

    if (mode === 'blueprint' && Array.isArray(examInput.blueprintRules) && examInput.blueprintRules.length > 0) {
      const picked = new Map<string, Question>();
      examInput.blueprintRules.forEach(rule => {
        const candidates = eligibleBank.filter(q => {
          if (picked.has(q.id)) return false;
          if (examInput.programId && q.programId && q.programId !== examInput.programId) return false;
          if (rule.chapter && rule.chapter !== 'all') {
            const chMatch = (q.chapter || '').toLowerCase().includes(rule.chapter.toLowerCase()) || q.topic.toLowerCase().includes(rule.chapter.toLowerCase());
            if (!chMatch) return false;
          }
          if (rule.topic && rule.topic !== 'all' && !q.topic.toLowerCase().includes(rule.topic.toLowerCase())) return false;
          if (rule.difficulty && rule.difficulty !== 'all' && q.difficulty !== rule.difficulty) return false;
          return true;
        });
        const shuffled = [...candidates].sort(() => Math.random() - 0.5);
        shuffled.slice(0, Math.max(0, Number(rule.count || 0))).forEach(q => {
          picked.set(q.id, { ...q, bankQuestionId: q.id, version: q.version || 1 });
        });
      });
      return Array.from(picked.values());
    }

    const fromIds = Array.isArray(examInput.selectedBankQuestionIds) && examInput.selectedBankQuestionIds.length > 0
      ? examInput.selectedBankQuestionIds
          .map(qid => (db.questionBank || []).find(q => q.id === qid))
          .filter((q): q is BankQuestion => Boolean(q && q.status !== 'archived' && q.status !== 'deprecated'))
          .map(q => ({ ...q, bankQuestionId: q.id, version: q.version || 1 }))
      : [];

    if (Array.isArray(examInput.questions) && examInput.questions.length > 0) {
      // Merge explicitly supplied questions + any newly selected bank IDs
      const existingIds = new Set(examInput.questions.map(q => q.id));
      const extras = fromIds.filter(q => !existingIds.has(q.id));
      return [...examInput.questions, ...extras];
    }
    return fromIds;
  }

  function gradeExamSubmission(
    exam: Exam,
    questions: Question[],
    submittedAnswers: Record<string, string | number | boolean | string[]>,
    manualGrades?: Record<string, ExamManualGradeEntry>
  ) {
    let score = 0;
    let correctCount = 0;
    let incorrectCount = 0;
    let unattemptedCount = 0;
    let hasManualPending = false;
    let hasManualDraft = false;
    const topicScores: Record<string, { score: number; total: number }> = {};

    questions.forEach(q => {
      const topicKey = q.topic || exam.subject || 'Physics';
      if (!topicScores[topicKey]) {
        topicScores[topicKey] = { score: 0, total: 0 };
      }
      topicScores[topicKey].total += Number(q.marks || 0);

      const givenAnswer = submittedAnswers?.[q.id];
      const isEmptyArray = Array.isArray(givenAnswer) && givenAnswer.length === 0;
      const isUnattempted = givenAnswer === undefined || givenAnswer === null || givenAnswer === '' || isEmptyArray;

      if (q.type === 'short_answer') {
        const manual = manualGrades?.[q.id];
        if (manual) {
          const awarded = Math.max(0, Math.min(Number(q.marks || 0), Number(manual.marksAwarded || 0)));
          score += awarded;
          topicScores[topicKey].score += awarded;
          if (manual.finalized) {
            if (awarded > 0) correctCount++;
            else if (!isUnattempted) incorrectCount++;
            else unattemptedCount++;
          } else {
            hasManualDraft = true;
            hasManualPending = true;
          }
        } else if (isUnattempted) {
          unattemptedCount++;
        } else {
          hasManualPending = true;
        }
        return;
      }

      if (isUnattempted) {
        unattemptedCount++;
        return;
      }

      let isCorrect = false;
      if (q.type === 'mcq') {
        isCorrect = givenAnswer === q.correctOptionId;
      } else if (q.type === 'multiple_select') {
        const expected = [...(q.correctOptionIds || [])].sort();
        const actual = Array.isArray(givenAnswer) ? [...givenAnswer].map(String).sort() : [];
        isCorrect =
          expected.length > 0 &&
          expected.length === actual.length &&
          expected.every((val, i) => val === actual[i]);
      } else if (q.type === 'numerical') {
        const diff = Math.abs(Number(givenAnswer) - Number(q.numericalAnswer));
        const tol = q.tolerance ?? 0.1;
        isCorrect = !Number.isNaN(diff) && diff <= tol;
      } else if (q.type === 'true_false') {
        isCorrect = givenAnswer === q.trueFalseAnswer;
      }

      if (isCorrect) {
        score += Number(q.marks || 0);
        correctCount++;
        topicScores[topicKey].score += Number(q.marks || 0);
      } else {
        const neg = q.negativeMarks !== undefined ? Number(q.negativeMarks) : Number(exam.negativeMarking || 0);
        score -= neg;
        incorrectCount++;
      }
    });

    const computedTotalMarks = questions.reduce((s, q) => s + Number(q.marks || 0), 0) || exam.totalMarks;
    const effectiveTotal = exam.totalMarks || computedTotalMarks || 100;
    const finalScore = Math.max(0, Math.round(score * 10) / 10);
    const percentage = effectiveTotal > 0 ? Math.round((finalScore / effectiveTotal) * 100) : 0;
    const evaluationStatus: ExamAttempt['evaluationStatus'] = hasManualPending
      ? hasManualDraft
        ? 'manual_draft'
        : 'pending_manual'
      : 'finalized';

    return {
      finalScore,
      totalMarks: effectiveTotal,
      percentage,
      passed: finalScore >= exam.passMarks,
      correctCount,
      incorrectCount,
      unattemptedCount,
      hasManualPending,
      evaluationStatus,
      topicPerformance: Object.entries(topicScores).map(([topic, data]) => ({
        topic,
        score: Math.max(0, Math.round(data.score * 10) / 10),
        total: data.total
      }))
    };
  }

  function finalizeExamSessionAndGrade(params: {
    exam: Exam;
    studentId: string;
    studentName: string;
    session?: ExamSession;
    submittedAnswers?: Record<string, string | number | boolean | string[]>;
    autoSubmitted?: boolean;
    req?: Request;
  }): { attempt: ExamAttempt; questionsWithSolutions: Question[] } {
    const { exam, studentId, studentName, session, submittedAnswers, autoSubmitted, req } = params;
    const nowIso = new Date().toISOString();
    const maxDurationSecs = Math.max(60, exam.durationMinutes * 60);
    const startedAtIso = session?.startedAt || new Date(Date.now() - 1000 * 60 * 5).toISOString();
    const elapsedSecs = session
      ? Math.max(1, Math.min(maxDurationSecs, Math.round((Date.now() - new Date(startedAtIso).getTime()) / 1000)))
      : Math.min(maxDurationSecs, 300);

    const questions = session?.questionSnapshots && session.questionSnapshots.length > 0
      ? session.questionSnapshots
      : exam.questions || [];

    const answersToGrade = submittedAnswers ?? session?.answers ?? {};

    if (session && !session.submittedAt) {
      session.answers = answersToGrade;
      session.submittedAt = nowIso;
      session.status = autoSubmitted ? 'auto_submitted' : 'submitted';
      session.securityEvents = [
        ...(session.securityEvents || []),
        {
          event: autoSubmitted ? 'AUTO_SUBMISSION' : 'SUBMISSION_COMPLETED',
          timestamp: nowIso,
          actorId: studentId,
          actorName: studentName,
          details: autoSubmitted ? 'Server deadline expired; auto-submitted' : 'Submitted by student'
        }
      ];
    }

    const graded = gradeExamSubmission(exam, questions, answersToGrade);
    const pubMode = exam.resultPublicationMode || 'immediate';
    const resultStatus: ExamResultStatus = graded.hasManualPending
      ? 'pending'
      : pubMode === 'manual'
      ? (exam.resultStatus === 'published' ? 'published' : 'hidden')
      : pubMode === 'scheduled'
      ? 'pending'
      : 'published';

    const questionVersions: Record<string, number> = {};
    questions.forEach(q => {
      questionVersions[q.id] = q.version || 1;
    });

    const priorCount = db.examAttempts.filter(a => a.examId === exam.id && a.studentId === studentId).length;
    const attempt: ExamAttempt = {
      id: 'att-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      sessionId: session?.id,
      attemptNumber: priorCount + 1,
      examId: exam.id,
      examTitle: exam.titleBn || exam.title,
      studentId,
      studentName,
      startedAt: startedAtIso,
      submittedAt: nowIso,
      timeTakenSeconds: elapsedSecs,
      autoSubmitted: Boolean(autoSubmitted),
      score: graded.finalScore,
      totalMarks: graded.totalMarks,
      percentage: graded.percentage,
      passed: graded.passed,
      correctCount: graded.correctCount,
      incorrectCount: graded.incorrectCount,
      unattemptedCount: graded.unattemptedCount,
      answers: answersToGrade,
      topicPerformance: graded.topicPerformance,
      questionVersions,
      questionSnapshots: JSON.parse(JSON.stringify(questions)),
      evaluationStatus: graded.hasManualPending ? 'pending_manual' : 'auto_graded',
      resultStatus,
      resultPublishedAt: resultStatus === 'published' ? nowIso : undefined,
      auditEvents: [
        ...(session?.securityEvents || []),
        {
          event: autoSubmitted ? 'AUTO_SUBMISSION' : 'SUBMISSION_COMPLETED',
          timestamp: nowIso,
          actorId: studentId,
          actorName: studentName,
          details: `Finalized score=${graded.finalScore}/${graded.totalMarks}, resultStatus=${resultStatus}`
        }
      ]
    };

    db.examAttempts.unshift(attempt);
    const student = db.users.find(u => u.id === studentId);
    if (student) {
      student.examAttemptsCount = (student.examAttemptsCount || 0) + 1;
    }

    emitLearningEvent({
      studentId,
      eventType: 'EXAM_SUBMITTED',
      courseId: exam.courseId,
      programId: exam.programId,
      batchId: exam.batchId,
      title: exam.titleBn || exam.title,
      metadata: { examId: exam.id, attemptId: attempt.id, autoSubmitted: Boolean(autoSubmitted) },
      createdAt: nowIso
    });
    if (resultStatus === 'published') {
      emitLearningEvent({
        studentId,
        eventType: 'RESULT_PUBLISHED',
        courseId: exam.courseId,
        programId: exam.programId,
        batchId: exam.batchId,
        title: exam.titleBn || exam.title,
        metadata: { examId: exam.id, attemptId: attempt.id, percentage: graded.percentage },
        createdAt: nowIso
      });
    }

    addAuditLog({
      req,
      userName: studentName,
      userRole: 'student',
      action: autoSubmitted ? 'EXAM_AUTO_SUBMISSION' : 'EXAM_SUBMISSION',
      entity: 'ExamAttempt',
      targetId: attempt.id,
      details: `${exam.title}: Scored ${graded.finalScore}/${graded.totalMarks} in ${elapsedSecs}s (${resultStatus})`
    });

    return {
      attempt,
      questionsWithSolutions: resultStatus === 'published' && exam.showExplanations !== false ? questions : []
    };
  }

  function sweepExpiredExamSessions(): number {
    db.examSessions = Array.isArray(db.examSessions) ? db.examSessions : [];
    const nowMs = Date.now();
    const expired = db.examSessions.filter(s => !s.submittedAt && s.expiresAt <= nowMs);
    if (expired.length === 0) return 0;

    let swept = 0;
    expired.forEach(session => {
      const existingAttempt = db.examAttempts.find(a => a.sessionId === session.id);
      if (existingAttempt) {
        session.submittedAt = existingAttempt.submittedAt;
        session.status = 'auto_submitted';
        return;
      }
      const exam = db.exams.find(e => e.id === session.examId);
      if (!exam) {
        session.submittedAt = new Date().toISOString();
        session.status = 'auto_submitted';
        return;
      }
      const st = db.users.find(u => u.id === session.studentId);
      finalizeExamSessionAndGrade({
        exam,
        studentId: session.studentId,
        studentName: st?.name || 'Student',
        session,
        submittedAnswers: session.answers,
        autoSubmitted: true
      });
      swept++;
    });

    if (swept > 0) {
      saveDatabase(db);
      broadcastEvent('created', 'exam-attempts');
    }
    return swept;
  }

  function detectPortal(req: Request, requestedPortal?: unknown): UserSession['portal'] {
    const raw = String(requestedPortal || req.headers['x-portal'] || '').trim();
    if (raw === 'student_app' || raw === 'teacher_portal' || raw === 'admin_portal' || raw === 'student_web') {
      return raw;
    }
    return 'student_web';
  }

  function createUserSession(
    req: Request,
    user: User,
    mfaVerified = false,
    portalOverride?: UserSession['portal']
  ): { token: string; session: UserSession } {
    db.sessions = Array.isArray(db.sessions) ? db.sessions : [];
    const now = new Date().toISOString();
    const ttlMs = isAdminRole(user.role)
      ? 1000 * 60 * 60 * 12 // 12h admin session expiry
      : 1000 * 60 * 60 * 24 * 7; // 7d student/teacher session expiry
    const defaultPortal: UserSession['portal'] = isAdminRole(user.role)
      ? 'admin_portal'
      : user.role === 'teacher'
      ? 'teacher_portal'
      : detectPortal(req);
    const ua = String(req.headers['user-agent'] || 'Web Browser').slice(0, 80);
    const session: UserSession = {
      id: 'sess-' + Date.now() + '-' + crypto.randomBytes(4).toString('hex'),
      userId: user.id,
      role: user.role,
      portal: portalOverride || defaultPortal,
      deviceLabel: ua,
      ipAddress: req.ip || '127.0.0.1',
      mfaVerified,
      createdAt: now,
      lastSeenAt: now,
      expiresAt: Date.now() + ttlMs,
      revoked: false
    };
    db.sessions.unshift(session);
    if (db.sessions.length > 200) {
      db.sessions = db.sessions.slice(0, 200);
    }
    const token = signToken(user, ttlMs, session.id);
    return { token, session };
  }

  // Real-time SSE Push Stream
  app.get('/api/events', (req, res) => {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive'
    });
    res.write(`data: ${JSON.stringify({ event: 'connected', entity: 'system', timestamp: new Date().toISOString() })}\n\n`);
    const client: SseClient = { id: 'sse-' + Date.now() + '-' + Math.random(), res };
    sseClients.add(client);
    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(client);
      }
    }, 25000);
    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(client);
    });
  });

  // Health & Production Readiness Checks (non-leaky: no secrets, paths, PII, or stack traces)
  app.get('/api/health', (_req, res) => {
    const maintenance = isMaintenanceModeActive();
    res.json({
      status: maintenance ? 'maintenance' : 'ok',
      service: 'PHYSICS FORWARD Central API',
      environment: APP_ENV,
      launchMode: db.appSettings.launchMode || LAUNCH_MODE,
      maintenanceMode: maintenance,
      timestamp: new Date().toISOString(),
      branding: db.appSettings.brandName,
      tagline: db.appSettings.tagline,
      persistence: 'atomic-json',
      contact: {
        phone: db.appSettings.contactPhone,
        email: db.appSettings.contactEmail,
        address: db.appSettings.contactAddress
      }
    });
  });

  app.get('/api/health/ready', (_req, res) => {
    const dbAccess = canAccessPersistence();
    const storageAccess = isUploadStorageReady();
    const sessionSecretStatus = getSessionSecretStatus();
    const notifChannels = NotificationTransportAdapter.getChannelReadiness();
    const hasCoreData =
      Array.isArray(db.users) &&
      Array.isArray(db.programs) &&
      Array.isArray(db.courses) &&
      Array.isArray(db.cmsPages);
    const dbReady = dbAccess.ready && hasCoreData;
    const storageReady = storageAccess.ready;
    const cmsReady = (db.cmsPages || []).some(p => p.status === 'published');
    const searchReady = Array.isArray(db.programs) && Array.isArray(db.courses);
    const maintenance = isMaintenanceModeActive();
    const overallReady = dbReady && storageReady;

    res.status(overallReady ? 200 : 503).json({
      status: overallReady ? (maintenance ? 'maintenance' : 'ready') : 'degraded',
      environment: APP_ENV,
      launchMode: db.appSettings.launchMode || LAUNCH_MODE,
      maintenanceMode: maintenance,
      timestamp: new Date().toISOString(),
      checks: {
        api: { status: 'ready' },
        database: {
          status: dbReady ? 'ready' : 'unavailable',
          mode: 'atomic-json'
        },
        storage: {
          status: storageReady ? 'ready' : 'unavailable',
          mode: process.env.OBJECT_STORAGE_BUCKET ? 'cloud_configured' : 'local_disk'
        },
        auth: {
          status: 'ready',
          persistentSessionSecret: sessionSecretStatus.strong,
          mfaSupported: true
        },
        scheduler: {
          status: 'ready',
          intervalSeconds: 15,
          notificationsEngine: 'ready'
        },
        notifications: {
          inApp: notifChannels.inApp.configured,
          web: notifChannels.web.configured,
          emailConfigured: notifChannels.email.configured,
          pushConfigured: notifChannels.push.configured,
          smsConfigured: notifChannels.sms.configured,
          whatsappConfigured: notifChannels.whatsapp.configured
        },
        payments: {
          gatewayConfigured: PaymentGatewayAdapter.isConfigured(),
          webhookSignatureVerificationReady: PaymentGatewayAdapter.hasWebhookSecret()
        },
        cms: {
          status: cmsReady ? 'ready' : 'pending'
        },
        search: {
          status: searchReady ? 'ready' : 'unavailable'
        }
      }
    });
  });

  // Settings, Integrations Readiness & Brand CMS
  app.get('/api/system/integrations', requirePermission('security_config', 'system_settings'), (_req, res) => {
    res.json(getIntegrationReadinessReport());
  });

  app.get('/api/system/integrity', requirePermission('security_config', 'system_settings'), (_req, res) => {
    const userIds = new Set(db.users.map(u => u.id));
    const programIds = new Set(db.programs.map(p => p.id));
    const courseIds = new Set(db.courses.map(c => c.id));
    const batchIds = new Set(db.batches.map(b => b.id));
    const examIds = new Set(db.exams.map(e => e.id));

    const seenEmails = new Set<string>();
    const duplicateEmails: string[] = [];
    const seenPhones = new Set<string>();
    const duplicatePhones: string[] = [];
    db.users.forEach(u => {
      const em = (u.email || '').trim().toLowerCase();
      if (em) {
        if (seenEmails.has(em)) duplicateEmails.push(em);
        seenEmails.add(em);
      }
      const ph = (u.phone || '').trim();
      if (ph && u.role === 'student') {
        if (seenPhones.has(ph)) duplicatePhones.push(ph);
        seenPhones.add(ph);
      }
    });

    const orphanCoursePrograms = db.courses
      .filter(c => c.programId && !programIds.has(c.programId))
      .map(c => ({ courseId: c.id, programId: c.programId }));
    const orphanEnrollments = (db.enrollments || [])
      .filter(e => !userIds.has(e.studentId) || !courseIds.has(e.courseId) || (e.batchId && !batchIds.has(e.batchId)))
      .map(e => ({ enrollmentId: e.id, studentId: e.studentId, courseId: e.courseId, batchId: e.batchId }));
    const orphanOrders = (db.orders || [])
      .filter(o => !userIds.has(o.studentId) || !courseIds.has(o.courseId))
      .map(o => ({ orderId: o.id, studentId: o.studentId, courseId: o.courseId }));
    const orphanExamAttempts = (db.examAttempts || [])
      .filter(a => !userIds.has(a.studentId) || !examIds.has(a.examId))
      .map(a => ({ attemptId: a.id, studentId: a.studentId, examId: a.examId }));
    const capacityExceededBatches = db.batches
      .filter(b => b.capacity > 0 && (b.studentIds?.length || 0) > b.capacity)
      .map(b => ({ batchId: b.id, name: b.name, capacity: b.capacity, assigned: b.studentIds?.length || 0 }));

    const issuesCount =
      duplicateEmails.length +
      duplicatePhones.length +
      orphanCoursePrograms.length +
      orphanEnrollments.length +
      orphanOrders.length +
      orphanExamAttempts.length +
      capacityExceededBatches.length;

    res.json({
      healthy: issuesCount === 0,
      checkedAt: new Date().toISOString(),
      totals: {
        users: db.users.length,
        programs: db.programs.length,
        courses: db.courses.length,
        batches: db.batches.length,
        enrollments: (db.enrollments || []).length,
        orders: (db.orders || []).length,
        exams: db.exams.length,
        examAttempts: (db.examAttempts || []).length,
        cmsPages: (db.cmsPages || []).length,
        auditLogs: (db.auditLogs || []).length
      },
      anomalies: {
        duplicateEmails,
        duplicatePhones,
        orphanCoursePrograms,
        orphanEnrollments,
        orphanOrders,
        orphanExamAttempts,
        capacityExceededBatches
      }
    });
  });

  app.get('/api/settings', (req: AuthedRequest, res) => {
    runCmsScheduler(db);
    db.appSettings.paymentConfigStatus = {
      gatewayConfigured: PaymentGatewayAdapter.isConfigured(),
      webhookConfigured: PaymentGatewayAdapter.hasWebhookSecret(),
      smtpConfigured: Boolean(process.env.SMTP_HOST)
    };
    const normalizedCms = normalizeWebsiteCmsConfig(db.appSettings.websiteCms, db.appSettings);
    const isAdminCaller = Boolean(req.authUser && isAdminRole(req.authUser.role));
    const safeWebsiteCms = isAdminCaller
      ? normalizedCms
      : {
          ...normalizedCms,
          testimonials: (normalizedCms.testimonials || []).filter(t => t.status === 'published'),
          faqs: (normalizedCms.faqs || []).filter(f => f.published !== false)
        };
    res.json({
      ...db.appSettings,
      websiteCms: safeWebsiteCms
    });
  });

  const validateSocialUrl = (rawUrl: unknown): string | null => {
    if (typeof rawUrl !== 'string') return null;
    const trimmed = rawUrl.trim();
    if (!trimmed || trimmed.length > 500) return null;
    if (/[<>]/.test(trimmed) || /javascript:|data:|vbscript:/i.test(trimmed)) return null;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
      return parsed.toString();
    } catch {
      return null;
    }
  };

  const sanitizeSocialText = (raw: unknown): string | undefined => {
    if (typeof raw !== 'string') return undefined;
    return raw.replace(/<[^>]*>?/gm, '').replace(/[<>]/g, '').trim();
  };

  app.post('/api/settings', requirePermission('system_settings', 'content_manage', 'website.edit'), (req: AuthedRequest, res) => {
    const prevSummary = `Brand: ${db.appSettings.brandName}, Theme: ${db.appSettings.themeMode}`;
    const body = { ...(req.body || {}) };
    if (Array.isArray(body.socialChannels)) {
      const sanitizedChannels = [];
      for (const ch of body.socialChannels) {
        const validUrl = validateSocialUrl(ch?.url);
        if (!validUrl) {
          res.status(400).json({ error: `Invalid or unsafe URL for social channel ${ch?.platform || ch?.id}` });
          return;
        }
        sanitizedChannels.push({
          ...ch,
          url: validUrl,
          name: sanitizeSocialText(ch.name) ?? ch.name,
          handle: sanitizeSocialText(ch.handle) ?? ch.handle,
          buttonText: sanitizeSocialText(ch.buttonText) ?? ch.buttonText,
          description: sanitizeSocialText(ch.description) ?? ch.description,
          descriptionBn: sanitizeSocialText(ch.descriptionBn) ?? ch.descriptionBn
        });
      }
      body.socialChannels = sanitizedChannels;
    }
    if (body.websiteCms && typeof body.websiteCms === 'object') {
      const incoming = { ...body.websiteCms };
      const urlFields = [
        'heroPrimaryCtaUrl',
        'heroSecondaryCtaUrl',
        'heroBannerImage',
        'heroIllustrationUrl',
        'heroMobileImageUrl',
        'canonicalUrl',
        'ogImageUrl'
      ];
      for (const uf of urlFields) {
        if (incoming[uf] !== undefined) {
          if (hasUnsafeMarkupOrScript(incoming[uf])) {
            res.status(400).json({ error: `Unsafe script or URL detected in ${uf}.` });
            return;
          }
          incoming[uf] = sanitizeCmsUrl(incoming[uf], uf.includes('CtaUrl')) || undefined;
        }
      }
      if (incoming.promoBanner?.linkUrl && hasUnsafeMarkupOrScript(incoming.promoBanner.linkUrl)) {
        res.status(400).json({ error: 'Unsafe script detected in promo banner link.' });
        return;
      }
      const mergedCms = normalizeWebsiteCmsConfig(
        { ...(db.appSettings.websiteCms || {}), ...incoming },
        db.appSettings
      );
      body.websiteCms = mergedCms;
    }
    delete body.id;
    db.appSettings = { ...db.appSettings, ...body };
    invalidateCmsCache();
    addAuditLog({
      req,
      action: 'SETTINGS_UPDATED',
      entity: 'AppSettings',
      details: 'System brand/CMS settings updated',
      prevValueSummary: prevSummary,
      newValueSummary: `Brand: ${db.appSettings.brandName}, Theme: ${db.appSettings.themeMode}`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'settings');
    broadcastEvent('updated', 'cms');
    res.json(db.appSettings);
  });

  app.post(
    '/api/cms/workflow',
    requirePermission('cms_publish', 'website.publish', 'website.unpublish', 'website.archive', 'website.schedule'),
    (req: AuthedRequest, res) => {
      const { target, status, scheduledAt, unpublishAt } = req.body as {
        target: 'website' | 'mobile';
        status: 'draft' | 'published' | 'unpublished' | 'archived';
        scheduledAt?: string;
        unpublishAt?: string;
      };
      if (target === 'website') {
        db.appSettings.websiteCms = normalizeWebsiteCmsConfig(
          {
            ...(db.appSettings.websiteCms || ({} as any)),
            publishStatus: status,
            ...(scheduledAt !== undefined ? { scheduledAt: scheduledAt || undefined } : {}),
            ...(unpublishAt !== undefined ? { unpublishAt: unpublishAt || undefined } : {})
          },
          db.appSettings
        );
      } else if (target === 'mobile') {
        db.appSettings.mobileCms = {
          ...(db.appSettings.mobileCms || {}),
          publishStatus: status === 'unpublished' ? 'draft' : status
        };
      }
      invalidateCmsCache();
      addAuditLog({
        req,
        action: 'CMS_WORKFLOW_CHANGED',
        entity: target === 'website' ? 'WebsiteCmsConfig' : 'MobileCmsConfig',
        details: `${target} CMS workflow changed to ${status}${scheduledAt ? ` (scheduled ${scheduledAt})` : ''}`,
        newValueSummary: status
      });
      saveDatabase(db);
      broadcastEvent('updated', 'settings');
      broadcastEvent('updated', 'cms');
      res.json(db.appSettings);
    }
  );

  app.post('/api/settings/social-channel', requirePermission('system_settings', 'content_manage'), (req: AuthedRequest, res) => {
    const { id, url, enabled, name, buttonText, handle, description, descriptionBn, order, placements } = req.body || {};
    let validatedUrl: string | undefined;
    if (url !== undefined) {
      const checked = validateSocialUrl(url);
      if (!checked) {
        res.status(400).json({ error: 'Invalid URL. Only clean http:// or https:// links without scripts are allowed.' });
        return;
      }
      validatedUrl = checked;
    }

    const cleanName = sanitizeSocialText(name);
    const cleanButtonText = sanitizeSocialText(buttonText);
    const cleanHandle = sanitizeSocialText(handle);
    const cleanDesc = sanitizeSocialText(description);
    const cleanDescBn = sanitizeSocialText(descriptionBn);

    if (db.appSettings.socialChannels) {
      db.appSettings.socialChannels = db.appSettings.socialChannels
        .map(ch => {
          if (ch.id === id) {
            return {
              ...ch,
              ...(validatedUrl !== undefined ? { url: validatedUrl } : {}),
              ...(enabled !== undefined ? { enabled: Boolean(enabled) } : {}),
              ...(cleanName ? { name: cleanName } : {}),
              ...(cleanButtonText ? { buttonText: cleanButtonText } : {}),
              ...(cleanHandle !== undefined ? { handle: cleanHandle } : {}),
              ...(cleanDesc !== undefined ? { description: cleanDesc } : {}),
              ...(cleanDescBn !== undefined ? { descriptionBn: cleanDescBn } : {}),
              ...(order !== undefined ? { order: Number(order) || ch.order } : {}),
              ...(placements !== undefined ? { placements: { ...(ch.placements || {}), ...placements } } : {})
            };
          }
          return ch;
        })
        .sort((a, b) => (a.order || 99) - (b.order || 99));
    }
    if (db.appSettings.socialLinks && validatedUrl) {
      if (id === 'youtube') db.appSettings.socialLinks.youtube = validatedUrl;
      if (id === 'facebook') db.appSettings.socialLinks.facebook = validatedUrl;
      if (id === 'instagram') db.appSettings.socialLinks.instagram = validatedUrl;
      if (id === 'telegram') db.appSettings.socialLinks.telegram = validatedUrl;
      if (id === 'whatsapp_channel') db.appSettings.socialLinks.whatsappChannel = validatedUrl;
      if (id === 'whatsapp_group') {
        db.appSettings.socialLinks.whatsappGroup = validatedUrl;
        db.appSettings.socialLinks.whatsapp = validatedUrl;
      }
    }
    addAuditLog({
      req,
      action: 'SOCIAL_CHANNEL_UPDATED',
      entity: 'SocialChannel',
      targetId: id,
      details: `Updated ${id} social channel settings`,
      newValueSummary: validatedUrl || (enabled !== undefined ? `enabled=${Boolean(enabled)}` : 'updated metadata')
    });
    saveDatabase(db);
    broadcastEvent('updated', 'settings');
    res.json(db.appSettings);
  });

  app.post('/api/settings/social-channels/reorder', requirePermission('system_settings', 'content_manage'), (req: AuthedRequest, res) => {
    const ids: string[] = Array.isArray(req.body?.ids) ? req.body.ids : [];
    if (db.appSettings.socialChannels && ids.length > 0) {
      db.appSettings.socialChannels = db.appSettings.socialChannels
        .map(ch => {
          const idx = ids.indexOf(ch.id);
          return idx >= 0 ? { ...ch, order: idx + 1 } : ch;
        })
        .sort((a, b) => (a.order || 99) - (b.order || 99));
      addAuditLog({
        req,
        action: 'SOCIAL_CHANNELS_REORDERED',
        entity: 'SocialChannel',
        details: `Reordered social channels: ${ids.join(', ')}`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'settings');
    }
    res.json(db.appSettings);
  });

  // Authentication Endpoints
  const authLimiter = createRateLimiter(30, 60 * 1000);
  const notifLimiter = createRateLimiter(60, 60 * 1000);

  app.get('/api/auth/me', (req: AuthedRequest, res) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    res.json({
      user: sanitizePublicUser(req.authUser),
      session: req.authSession ? { ...req.authSession, isCurrent: true } : undefined
    });
  });

  app.post('/api/auth/login', authLimiter, (req: AuthedRequest, res) => {
    const { emailOrPhone, password, otpCode, portal } = req.body;
    const rawInput = String(emailOrPhone || '').trim();
    const query = rawInput.toLowerCase();

    if (!query) {
      res.status(400).json({ error: 'Email or mobile number is required.' });
      return;
    }
    if (password !== undefined && String(password).length > 128) {
      res.status(400).json({ error: 'Password length exceeds maximum allowed limit.' });
      return;
    }

    const user = db.users.find(
      u => u.email.toLowerCase() === query || u.phone === rawInput
    );
    if (!user) {
      addAuditLog({
        req,
        userName: query || 'Unknown',
        userRole: 'student',
        action: 'LOGIN_FAILED',
        entity: 'User',
        details: `Login attempt for unknown account: ${query}`,
        status: 'failed'
      });
      saveDatabase(db);
      res.status(401).json({ error: 'Invalid email, phone number, or password.' });
      return;
    }

    if (user.accountStatus === 'suspended' || user.accountStatus === 'disabled' || !user.active) {
      addAuditLog({
        req,
        userName: user.name,
        userRole: user.role,
        action: 'LOGIN_BLOCKED_INACTIVE',
        entity: 'User',
        targetId: user.id,
        details: `Blocked sign-in: status=${user.accountStatus || 'inactive'}`,
        status: 'denied'
      });
      saveDatabase(db);
      res.status(403).json({ error: 'This account is suspended or deactivated. Contact PHYSICS FORWARD Admin.' });
      return;
    }

    // Account lockout check
    if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) {
      const minsLeft = Math.max(1, Math.ceil((new Date(user.lockedUntil).getTime() - Date.now()) / 60000));
      res.status(429).json({
        error: `Account temporarily locked due to multiple failed attempts. Try again in ${minsLeft} minute(s).`
      });
      return;
    }

    // Verify password when stored
    const passRecord = db.passwords[user.id];
    if (passRecord && (!password || !verifyPassword(String(password), passRecord))) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
      if (user.failedLoginAttempts >= 5) {
        user.lockedUntil = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      }
      addAuditLog({
        req,
        userName: user.name,
        userRole: user.role,
        action: 'LOGIN_BAD_PASSWORD',
        entity: 'User',
        targetId: user.id,
        details: `Rejected login due to incorrect password (attempt ${user.failedLoginAttempts}/5)`,
        status: 'failed'
      });
      saveDatabase(db);
      res.status(401).json({ error: 'Invalid email, phone number, or password.' });
      return;
    }

    // MFA verification check if otpCode submitted or admin OTP challenge active
    let mfaVerified = false;
    if (otpCode) {
      const challenge = otpStore.get(user.id);
      if (!challenge || Date.now() > challenge.expiresAt) {
        otpStore.delete(user.id);
        res.status(401).json({ error: 'Invalid or expired OTP code.' });
        return;
      }
      if (challenge.code !== String(otpCode).trim()) {
        challenge.attempts = (challenge.attempts || 0) + 1;
        if (challenge.attempts >= 5) {
          otpStore.delete(user.id);
          res.status(429).json({ error: 'Too many invalid OTP attempts. Please request a new code.' });
          return;
        }
        res.status(401).json({ error: 'Invalid or expired OTP code.' });
        return;
      }
      otpStore.delete(user.id);
      mfaVerified = true;
    }

    user.failedLoginAttempts = 0;
    user.lockedUntil = undefined;
    user.lastActive = 'Just now';
    if (!user.permissions || user.permissions.length === 0) {
      user.permissions = [...(DEFAULT_ROLE_PERMISSIONS[user.role] || [])];
    }

    const requestedPortal = portal ? detectPortal(req, portal) : undefined;
    const { token, session } = createUserSession(req, user, mfaVerified, requestedPortal);

    addAuditLog({
      req,
      userName: user.name,
      userRole: user.role,
      action: 'USER_LOGIN',
      entity: 'User',
      targetId: user.id,
      details: `Authenticated sign-in for ${user.role} via ${session.portal}`
    });
    saveDatabase(db);
    res.json({ success: true, user: sanitizePublicUser(user), token, session });
  });

  // Administrator MFA OTP Challenge
  app.post('/api/auth/admin-mfa/challenge', authLimiter, (req: AuthedRequest, res) => {
    const query = String(req.body?.emailOrPhone || '').trim().toLowerCase();
    const user = db.users.find(
      u => (u.email.toLowerCase() === query || u.phone === String(req.body?.emailOrPhone || '').trim()) && isAdminRole(u.role)
    );
    if (!user) {
      res.status(404).json({ error: 'Administrator account not found.' });
      return;
    }
    const code = String(crypto.randomInt(100000, 999999));
    otpStore.set(user.id, { code, expiresAt: Date.now() + 5 * 60 * 1000, userId: user.id, attempts: 0 });
    addAuditLog({
      req,
      userName: user.name,
      userRole: user.role,
      action: 'ADMIN_MFA_CHALLENGE_ISSUED',
      entity: 'User',
      targetId: user.id,
      details: `Issued MFA verification challenge for ${user.role}`
    });
    saveDatabase(db);
    res.json({
      success: true,
      message: process.env.SMTP_HOST
        ? 'MFA verification code dispatched to administrator channel.'
        : 'MFA challenge generated (external SMTP/SMS transport unconfigured in env).',
      devOtpPreview: process.env.NODE_ENV !== 'production' ? code : undefined
    });
  });

  // Explicit demo role switcher issuing genuine signed server Bearer tokens + server session (disabled in production)
  app.post('/api/auth/demo-switch', (req: AuthedRequest, res) => {
    if (process.env.NODE_ENV === 'production') {
      addAuditLog({
        req,
        userName: 'Anonymous',
        userRole: 'student',
        action: 'DEMO_SWITCH_BLOCKED',
        entity: 'Auth',
        details: 'Blocked demo-switch attempt in production environment',
        status: 'denied'
      });
      saveDatabase(db);
      res.status(403).json({ error: 'Demo role switcher is disabled in production mode.' });
      return;
    }
    const { role } = req.body as { role: UserRole };
    let target = db.users.find(
      u => u.role === role && u.active && u.accountStatus !== 'suspended' && u.accountStatus !== 'disabled'
    );
    if (!target) {
      if (isAdminRole(role)) {
        target = db.users.find(u => isAdminRole(u.role) && u.active);
      } else {
        target = db.users.find(u => u.role === 'student' && u.active) || db.users[0];
      }
    }
    if (!target) {
      res.status(404).json({ error: 'Demo persona unavailable' });
      return;
    }
    const { token, session } = createUserSession(req, target, isAdminRole(target.role));
    addAuditLog({
      req,
      userName: target.name,
      userRole: target.role,
      action: 'DEMO_ROLE_SWITCH',
      entity: 'User',
      targetId: target.id,
      details: `Switched workspace preview persona to ${target.role}`
    });
    saveDatabase(db);
    res.json({ success: true, user: sanitizePublicUser(target), token, session });
  });

  app.post('/api/auth/register', authLimiter, (req: AuthedRequest, res) => {
    const { name, email, phone, password, boardId, classId, mediumId, school, city, dob, portal } = req.body;
    if (!name || !phone) {
      res.status(400).json({ error: 'Name and Phone are mandatory' });
      return;
    }
    if (!password || typeof password !== 'string' || password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }
    if (!db.appSettings.allowRegistration) {
      res.status(403).json({ error: 'New registrations are currently paused by Administrator.' });
      return;
    }
    const cleanPhone = String(phone).trim();
    const cleanEmail = (email || `${cleanPhone}@physicsforward.in`).trim().toLowerCase();
    const duplicate = db.users.find(u => u.phone === cleanPhone || u.email.toLowerCase() === cleanEmail);
    if (duplicate) {
      res.status(409).json({ error: 'An account with this phone or email already exists.' });
      return;
    }

    const newUser: User = {
      id: 'user-' + Date.now(),
      name: String(name).trim().slice(0, 120),
      email: cleanEmail,
      phone: cleanPhone,
      role: 'student',
      accountStatus: 'active',
      emailVerified: false,
      permissions: [...DEFAULT_ROLE_PERMISSIONS.student],
      boardId: boardId || 'board-wbbse',
      classId: classId || 'class-10',
      mediumId: mediumId || 'med-bn',
      school: school ? String(school).trim().slice(0, 160) : 'Contai High School',
      city: city ? String(city).trim().slice(0, 100) : 'West Bengal',
      dob,
      active: true,
      enrolledCourseIds: ['course-10-madhyamik'],
      createdAt: new Date().toISOString()
    };
    db.users.push(newUser);
    db.passwords[newUser.id] = hashPassword(String(password));
    const resolvedPortal = portal ? detectPortal(req, portal) : 'student_web';
    const { token, session } = createUserSession(req, newUser, false, resolvedPortal);
    addAuditLog({
      req,
      userName: name,
      userRole: 'student',
      action: 'STUDENT_REGISTERED',
      entity: 'User',
      targetId: newUser.id,
      details: `New student registered (${cleanPhone})`
    });
    void emitPlatformNotificationEvent(db, {
      idempotencyKey: `welcome:${newUser.id}`,
      type: 'system',
      category: 'administrative',
      eventType: 'welcome',
      title: `Welcome to PHYSICS FORWARD, ${newUser.name}!`,
      titleBn: `ফিজিক্স ফরওয়ার্ডে স্বাগতম, ${newUser.name}!`,
      message: `Hello ${newUser.name}, your unified account is ready across Student Website and Mobile App.`,
      messageBn: `স্বাগতম ${newUser.name}! আপনার ওয়েবসাইট ও মোবাইল অ্যাপ অ্যাকাউন্ট এখন প্রস্তুত।`,
      audience: { target: 'individual', targetId: newUser.id, studentId: newUser.id },
      deepLink: { section: 'dashboard' },
      relatedEntityType: 'user',
      relatedEntityId: newUser.id,
      channels: ['in_app', 'web', 'email'],
      actorId: 'system',
      actorName: 'PHYSICS FORWARD'
    });
    saveDatabase(db);
    broadcastEvent('created', 'users');
    res.json({ success: true, user: sanitizePublicUser(newUser), token, session });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    if (req.authSession) {
      req.authSession.revoked = true;
      req.authSession.revokedReason = 'Signed out by user';
    }
    const deviceId = typeof req.body?.deviceId === 'string' ? req.body.deviceId : undefined;
    const pushTokenRef = typeof req.body?.pushTokenRef === 'string' ? req.body.pushTokenRef : undefined;
    if (deviceId || pushTokenRef) {
      db.userDevices = Array.isArray(db.userDevices) ? db.userDevices : [];
      db.userDevices.forEach(d => {
        if (
          d.userId === req.authUser!.id &&
          d.active &&
          ((deviceId && d.id === deviceId) || (pushTokenRef && d.pushTokenRef === pushTokenRef))
        ) {
          d.active = false;
          d.deactivatedAt = new Date().toISOString();
          d.deactivatedReason = 'User signed out';
        }
      });
    }
    addAuditLog({
      req,
      action: 'USER_LOGOUT',
      entity: 'UserSession',
      targetId: req.authSession?.id,
      details: `Signed out from ${req.authSession?.portal || 'web'}`
    });
    saveDatabase(db);
    res.json({ success: true });
  });

  app.get('/api/auth/sessions', requireAuth, (req: AuthedRequest, res) => {
    const requestedUserId = typeof req.query.userId === 'string' ? req.query.userId : undefined;
    if (requestedUserId && requestedUserId !== req.authUser!.id && !userHasPermission(req.authUser!, 'security_config')) {
      res.status(403).json({ error: 'Forbidden to inspect another user sessions.' });
      return;
    }
    const targetUserId = requestedUserId || req.authUser!.id;
    const now = Date.now();
    const list = (db.sessions || [])
      .filter(s => s.userId === targetUserId && !s.revoked && s.expiresAt > now)
      .map(s => ({ ...s, isCurrent: s.id === req.authSession?.id }));
    res.json(list);
  });

  app.post('/api/auth/sessions/:id/revoke', requireAuth, (req: AuthedRequest, res) => {
    const targetSession = (db.sessions || []).find(s => s.id === req.params.id);
    if (!targetSession) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }
    const isOwner = targetSession.userId === req.authUser!.id;
    const canManageSecurity = isAdminRole(req.authUser!.role) && userHasPermission(req.authUser!, 'security_config');
    if (!isOwner && !canManageSecurity) {
      res.status(403).json({ error: 'Forbidden to revoke another user session.' });
      return;
    }
    targetSession.revoked = true;
    targetSession.revokedReason = isOwner ? 'Revoked by account owner' : `Revoked by ${req.authUser!.name}`;
    addAuditLog({
      req,
      action: 'SESSION_REVOKED',
      entity: 'UserSession',
      targetId: targetSession.id,
      details: `Revoked session for user ${targetSession.userId} (${targetSession.portal})`
    });
    saveDatabase(db);
    const now = Date.now();
    const remaining = (db.sessions || [])
      .filter(s => s.userId === targetSession.userId && !s.revoked && s.expiresAt > now)
      .map(s => ({ ...s, isCurrent: s.id === req.authSession?.id }));
    res.json({ success: true, sessions: remaining });
  });

  app.post('/api/auth/change-password', requireAuth, (req: AuthedRequest, res) => {
    const { currentPassword, newPassword, revokeOtherSessions } = req.body || {};
    if (!newPassword || String(newPassword).length < 6 || String(newPassword).length > 128) {
      res.status(400).json({ error: 'New password must be between 6 and 128 characters.' });
      return;
    }
    const passRecord = db.passwords[req.authUser!.id];
    if (passRecord && (!currentPassword || !verifyPassword(String(currentPassword), passRecord))) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    db.passwords[req.authUser!.id] = hashPassword(String(newPassword));
    if (revokeOtherSessions) {
      (db.sessions || []).forEach(s => {
        if (s.userId === req.authUser!.id && s.id !== req.authSession?.id && !s.revoked) {
          s.revoked = true;
          s.revokedReason = 'Revoked on password change';
        }
      });
    }
    addAuditLog({
      req,
      action: 'PASSWORD_CHANGED',
      entity: 'User',
      targetId: req.authUser!.id,
      details: 'Account password updated by authenticated user'
    });
    saveDatabase(db);
    res.json({ success: true, message: 'Password updated successfully.' });
  });

  app.post('/api/auth/profile', requireAuth, (req: AuthedRequest, res) => {
    const { name, avatar, phone, school, city, dob, boardId, classId, mediumId, preferredLanguage, fallbackLanguage } = req.body || {};
    const target = req.authUser!;
    if (typeof name === 'string' && name.trim()) target.name = name.trim();
    if (typeof avatar === 'string') target.avatar = avatar.trim();
    if (typeof phone === 'string' && phone.trim()) target.phone = phone.trim();
    if (typeof school === 'string') target.school = school.trim();
    if (typeof city === 'string') target.city = city.trim();
    if (typeof dob === 'string') target.dob = dob;
    if (typeof boardId === 'string') target.boardId = boardId;
    if (typeof classId === 'string') target.classId = classId;
    if (typeof mediumId === 'string') target.mediumId = mediumId;
    if (typeof preferredLanguage === 'string' && (db.localizationLanguages || []).some(l => l.code === preferredLanguage && l.active)) {
      target.preferredLanguage = preferredLanguage;
      target.languageUpdatedAt = new Date().toISOString();
    }
    if (typeof fallbackLanguage === 'string' && (db.localizationLanguages || []).some(l => l.code === fallbackLanguage && l.active)) {
      target.fallbackLanguage = fallbackLanguage;
    }
    addAuditLog({
      req,
      action: 'SELF_PROFILE_UPDATED',
      entity: 'User',
      targetId: target.id,
      details: `Updated profile details for ${target.name}`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'users');
    res.json({ success: true, user: sanitizePublicUser(target) });
  });

  app.post('/api/auth/forgot-password', authLimiter, (req: AuthedRequest, res) => {
    const { emailOrPhone } = req.body;
    const query = (emailOrPhone || '').trim().toLowerCase();
    const user = db.users.find(u => u.email.toLowerCase() === query || u.phone === (emailOrPhone || '').trim());
    if (!user) {
      res.status(404).json({ error: 'No registered user matched that email or mobile number.' });
      return;
    }
    const code = String(crypto.randomInt(100000, 999999));
    otpStore.set(user.id, { code, expiresAt: Date.now() + 10 * 60 * 1000, userId: user.id, attempts: 0 });
    addAuditLog({
      req,
      userName: user.name,
      userRole: user.role,
      action: 'PASSWORD_RESET_OTP_REQUESTED',
      entity: 'User',
      targetId: user.id,
      details: `Verification OTP generated for ${user.phone || user.email}`
    });
    saveDatabase(db);
    res.json({
      success: true,
      message: process.env.SMTP_HOST
        ? 'Verification OTP sent to your registered email/mobile.'
        : 'Development OTP generated (external SMTP/SMS gateway not configured in env).',
      devOtpPreview: process.env.NODE_ENV !== 'production' ? code : undefined
    });
  });

  app.post('/api/auth/reset-password', authLimiter, (req: AuthedRequest, res) => {
    const { emailOrPhone, otpCode, newPassword } = req.body;
    const query = (emailOrPhone || '').trim().toLowerCase();
    const user = db.users.find(u => u.email.toLowerCase() === query || u.phone === (emailOrPhone || '').trim());
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const challenge = otpStore.get(user.id);
    if (!challenge || Date.now() > challenge.expiresAt) {
      otpStore.delete(user.id);
      res.status(400).json({ error: 'Invalid or expired OTP code.' });
      return;
    }
    if (challenge.code !== String(otpCode).trim()) {
      challenge.attempts = (challenge.attempts || 0) + 1;
      if (challenge.attempts >= 5) {
        otpStore.delete(user.id);
        res.status(429).json({ error: 'Too many invalid OTP attempts. Please request a new reset code.' });
        return;
      }
      res.status(400).json({ error: 'Invalid or expired OTP code.' });
      return;
    }
    if (!newPassword || String(newPassword).length < 6 || String(newPassword).length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }
    db.passwords[user.id] = hashPassword(String(newPassword));
    user.failedLoginAttempts = 0;
    user.lockedUntil = undefined;
    otpStore.delete(user.id);
    // Revoke all active sessions on password reset
    (db.sessions || []).forEach(s => {
      if (s.userId === user.id && !s.revoked) {
        s.revoked = true;
        s.revokedReason = 'Password reset';
      }
    });
    addAuditLog({
      req,
      userName: user.name,
      userRole: user.role,
      action: 'PASSWORD_RESET_COMPLETED',
      entity: 'User',
      targetId: user.id,
      details: 'User password reset via OTP verification (active sessions revoked)'
    });
    saveDatabase(db);
    res.json({ success: true, message: 'Password updated successfully.' });
  });

  app.post('/api/auth/verify-email/challenge', requireAuth, authLimiter, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const code = String(crypto.randomInt(100000, 999999));
    otpStore.set(`verify:${user.id}`, { code, expiresAt: Date.now() + 10 * 60 * 1000, userId: user.id, attempts: 0 });
    addAuditLog({
      req,
      action: 'EMAIL_VERIFICATION_OTP_ISSUED',
      entity: 'User',
      targetId: user.id,
      details: `Issued email verification OTP for ${user.email}`
    });
    saveDatabase(db);
    res.json({
      success: true,
      message: process.env.SMTP_HOST
        ? 'Verification OTP sent to your registered email.'
        : 'Verification OTP generated (SMTP unconfigured in local environment).',
      devOtpPreview: process.env.NODE_ENV !== 'production' ? code : undefined
    });
  });

  app.post('/api/auth/verify-email/confirm', requireAuth, authLimiter, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const otpCode = String(req.body?.otpCode || '').trim();
    const challenge = otpStore.get(`verify:${user.id}`);
    if (!challenge || Date.now() > challenge.expiresAt) {
      otpStore.delete(`verify:${user.id}`);
      res.status(400).json({ error: 'Invalid or expired email verification OTP.' });
      return;
    }
    if (challenge.code !== otpCode) {
      challenge.attempts = (challenge.attempts || 0) + 1;
      if (challenge.attempts >= 5) {
        otpStore.delete(`verify:${user.id}`);
        res.status(429).json({ error: 'Too many invalid OTP attempts. Please request a new code.' });
        return;
      }
      res.status(400).json({ error: 'Invalid or expired email verification OTP.' });
      return;
    }
    otpStore.delete(`verify:${user.id}`);
    user.emailVerified = true;
    addAuditLog({
      req,
      action: 'EMAIL_VERIFIED',
      entity: 'User',
      targetId: user.id,
      details: `Verified email for ${user.email}`
    });
    saveDatabase(db);
    res.json({ success: true, user: sanitizePublicUser(user) });
  });

  app.post('/api/auth/verify-reauth', requireAuth, (req: AuthedRequest, res) => {
    const { password } = req.body || {};
    const passHash = db.passwords[req.authUser!.id];
    if (!password || !passHash || !verifyPassword(String(password), passHash)) {
      addAuditLog({
        req,
        action: 'REAUTH_FAILED',
        entity: 'User',
        targetId: req.authUser!.id,
        details: `Failed re-authentication check for critical operation`,
        status: 'failed'
      });
      saveDatabase(db);
      res.status(401).json({ error: 'Incorrect administrator password.' });
      return;
    }
    addAuditLog({
      req,
      action: 'REAUTH_VERIFIED',
      entity: 'User',
      targetId: req.authUser!.id,
      details: `Administrator password verified for critical operation`,
      status: 'success'
    });
    saveDatabase(db);
    res.json({ success: true });
  });

  app.get('/api/admin/overview', requireAdmin, (req: AuthedRequest, res) => {
    const canFinancial = userHasPermission(req.authUser!, 'financial_reports');
    const canStudents = userHasPermission(req.authUser!, 'student_database');

    const students = db.users.filter(u => u.role === 'student');
    const activeStudents = students.filter(u => u.active && u.accountStatus !== 'suspended' && u.accountStatus !== 'disabled');
    const suspendedStudents = students.filter(u => !u.active || u.accountStatus === 'suspended' || u.accountStatus === 'disabled');
    const teachers = db.users.filter(u => u.role === 'teacher' || u.role === 'super_admin');
    const activeTeachers = teachers.filter(t => t.active && t.accountStatus !== 'suspended');

    const totalEnrollments = students.reduce((acc, s) => acc + (s.enrolledCourseIds?.length || 0), 0);
    const pendingOrders = db.orders.filter(o => o.status === 'pending');
    const completedOrders = db.orders.filter(o => o.status === 'completed');
    const refundedOrders = db.orders.filter(o => o.status === 'refunded');
    const pendingEnquiries = db.enquiries.filter(e => e.status === 'new');
    const pendingDoubts = db.doubts.filter(d => d.status === 'pending');

    const alerts: SystemAlert[] = [];
    if (canFinancial && pendingOrders.length > 0) {
      alerts.push({
        id: 'alert-pending-orders',
        severity: 'warning',
        category: 'Payments',
        title: `${pendingOrders.length} payment order(s) awaiting manual verification`,
        titleBn: `${pendingOrders.length}টি পেমেন্ট অর্ডার যাচাইয়ের অপেক্ষায় রয়েছে`,
        message: 'Review transaction IDs in Orders & Revenue before granting course access.',
        targetTab: 'payments',
        count: pendingOrders.length
      });
    }
    if (pendingEnquiries.length > 0) {
      alerts.push({
        id: 'alert-pending-enquiries',
        severity: 'warning',
        category: 'Enquiries',
        title: `${pendingEnquiries.length} unanswered admission enquiry(s)`,
        titleBn: `${pendingEnquiries.length}টি নতুন ভর্তির অনুসন্ধান পেন্ডিং রয়েছে`,
        message: 'Respond or mark enquiries contacted to keep prospective student SLA healthy.',
        targetTab: 'enquiries',
        count: pendingEnquiries.length
      });
    }
    if (pendingDoubts.length > 0) {
      alerts.push({
        id: 'alert-pending-doubts',
        severity: 'info',
        category: 'Academics',
        title: `${pendingDoubts.length} student doubt(s) waiting for faculty reply`,
        titleBn: `${pendingDoubts.length}টি শিক্ষার্থীর ডাউট উত্তরের অপেক্ষায় রয়েছে`,
        message: 'Assigned teachers or academic admins can resolve these in Doubt Desk.',
        targetTab: 'students',
        count: pendingDoubts.length
      });
    }
    if (canStudents && suspendedStudents.length > 0) {
      alerts.push({
        id: 'alert-suspended-users',
        severity: 'info',
        category: 'Security',
        title: `${suspendedStudents.length} student account(s) currently suspended or inactive`,
        titleBn: `${suspendedStudents.length}টি শিক্ষার্থী অ্যাকাউন্ট বর্তমানে স্থগিত/নিষ্ক্রিয়`,
        message: 'Inspect student account status or review lockouts in Students Management.',
        targetTab: 'students',
        count: suspendedStudents.length
      });
    }
    if (db.appSettings.websiteCms?.publishStatus === 'draft') {
      alerts.push({
        id: 'alert-website-cms-draft',
        severity: 'info',
        category: 'CMS',
        title: 'Website CMS has unpublished draft changes',
        titleBn: 'ওয়েবসাইট CMS-এ অপ্রকাশিত ড্রাফট পরিবর্তন রয়েছে',
        message: 'Preview and publish Website CMS updates when ready to go live.',
        targetTab: 'website_cms'
      });
    }
    if (db.appSettings.mobileCms?.publishStatus === 'draft') {
      alerts.push({
        id: 'alert-mobile-cms-draft',
        severity: 'info',
        category: 'CMS',
        title: 'Mobile App CMS has unpublished draft changes',
        titleBn: 'মোবাইল অ্যাপ CMS-এ অপ্রকাশিত ড্রাফট পরিবর্তন রয়েছে',
        message: 'Publish Mobile App CMS layout updates to sync student mobile screens.',
        targetTab: 'mobile_cms'
      });
    }
    const invalidLiveClasses = db.liveClasses.filter(l => l.status !== 'completed' && !l.meetUrl);
    if (invalidLiveClasses.length > 0) {
      alerts.push({
        id: 'alert-live-url-missing',
        severity: 'critical',
        category: 'Live Classes',
        title: `${invalidLiveClasses.length} active/upcoming live class(es) missing join URL`,
        titleBn: `${invalidLiveClasses.length}টি লাইভ ক্লাসের জয়েন লিংক সেট করা নেই`,
        message: 'Add valid meeting links so enrolled students can join seamlessly.',
        targetTab: 'live_classes',
        count: invalidLiveClasses.length
      });
    }
    const nearFullBatches = db.batches.filter(b => !b.archived && b.capacity > 0 && b.enrolledCount >= b.capacity);
    if (nearFullBatches.length > 0) {
      alerts.push({
        id: 'alert-batch-capacity',
        severity: 'warning',
        category: 'Batches',
        title: `${nearFullBatches.length} batch(es) at maximum capacity`,
        titleBn: `${nearFullBatches.length}টি ব্যাচের সিট পূর্ণ হয়েছে`,
        message: 'Increase capacity or open a new batch to accept new student enrollments.',
        targetTab: 'batches',
        count: nearFullBatches.length
      });
    }

    const totalAssignmentsCount = db.assignments.filter(a => !a.archived && a.lifecycleStatus !== 'archived').length;
    const pendingEvaluationsCount = db.assignmentSubmissions.filter(s => s.status === 'submitted' || s.status === 'evaluating').length;
    const pendingManualExamGradingsCount = db.examAttempts.filter(
      a => a.evaluationStatus === 'pending_manual' || a.evaluationStatus === 'manual_draft'
    ).length;
    const questionBankList = Array.isArray(db.questionBank) ? db.questionBank : [];
    const questionBankSize = questionBankList.filter(q => q.status !== 'archived').length;
    const questionsAwaitingReviewCount = questionBankList.filter(q => q.status === 'in_review').length;

    if (pendingEvaluationsCount > 0) {
      alerts.push({
        id: 'alert-pending-asg-evals',
        severity: 'warning',
        category: 'Assessments',
        title: `${pendingEvaluationsCount} assignment submission(s) awaiting evaluation`,
        titleBn: `${pendingEvaluationsCount}টি অ্যাসাইনমেন্ট মূল্যায়নের অপেক্ষায় রয়েছে`,
        message: 'Review student assignment submissions and publish marks/feedback.',
        targetTab: 'exams',
        count: pendingEvaluationsCount
      });
    }
    if (pendingManualExamGradingsCount > 0) {
      alerts.push({
        id: 'alert-pending-exam-manual',
        severity: 'warning',
        category: 'Assessments',
        title: `${pendingManualExamGradingsCount} exam attempt(s) awaiting manual evaluation`,
        titleBn: `${pendingManualExamGradingsCount}টি পরীক্ষার উত্তরপত্র ম্যানুয়াল মূল্যায়নের অপেক্ষায়`,
        message: 'Evaluate short-answer exam responses before publishing results.',
        targetTab: 'exams',
        count: pendingManualExamGradingsCount
      });
    }
    if (questionsAwaitingReviewCount > 0) {
      alerts.push({
        id: 'alert-qbank-review',
        severity: 'info',
        category: 'Question Bank',
        title: `${questionsAwaitingReviewCount} question bank item(s) awaiting review`,
        titleBn: `${questionsAwaitingReviewCount}টি প্রশ্ন রিভিউ-এর অপেক্ষায় রয়েছে`,
        message: 'Approve and publish reviewed questions in Question Bank.',
        targetTab: 'exams',
        count: questionsAwaitingReviewCount
      });
    }

    const recentAssessmentActivity = db.auditLogs
      .filter(l => ['Exam', 'ExamAttempt', 'BankQuestion', 'Assignment', 'AssignmentSubmission'].includes(l.entity))
      .slice(0, 8)
      .map(l => ({
        id: l.id,
        title: l.details,
        type: l.entity,
        timestamp: l.timestamp
      }));

    const overview: AdminOverviewStats = {
      totalStudents: students.length,
      activeStudents: activeStudents.length,
      suspendedStudents: suspendedStudents.length,
      totalTeachers: teachers.length,
      activeTeachers: activeTeachers.length,
      totalPrograms: db.programs.filter(p => !p.archived).length,
      activePrograms: db.programs.filter(p => p.active && !p.archived).length,
      totalBoards: db.boards.filter(b => !b.archived).length,
      activeBoards: db.boards.filter(b => b.active !== false && !b.archived).length,
      totalClasses: db.classes.filter(c => !c.archived).length,
      activeClasses: db.classes.filter(c => c.active !== false && !c.archived).length,
      totalSubjects: db.subjects.filter(s => !s.archived).length,
      activeSubjects: db.subjects.filter(s => s.active !== false && !s.archived).length,
      totalCourses: db.courses.filter(c => !c.archived).length,
      publishedCourses: db.courses.filter(c => c.published && !c.archived).length,
      totalBatches: db.batches.filter(b => !b.archived).length,
      activeBatches: db.batches.filter(b => !b.archived && (b.status === 'ongoing' || b.status === 'upcoming')).length,
      totalLiveClasses: db.liveClasses.filter(l => computeEffectiveLifecycle(l) !== 'archived').length,
      upcomingLiveClasses: db.liveClasses.filter(l => {
        const eff = computeEffectiveLifecycle(l);
        return eff === 'published' || eff === 'scheduled' || eff === 'rescheduled';
      }).length,
      liveNowCount: db.liveClasses.filter(l => computeEffectiveLifecycle(l) === 'live').length,
      liveTodayCount: db.liveClasses.filter(l => {
        const todayStr = new Date().toISOString().split('T')[0];
        const eff = computeEffectiveLifecycle(l);
        return eff !== 'cancelled' && eff !== 'archived' && (l.scheduledAt || '').startsWith(todayStr);
      }).length,
      completedClassesCount: db.liveClasses.filter(l => computeEffectiveLifecycle(l) === 'completed').length,
      cancelledClassesCount: db.liveClasses.filter(l => computeEffectiveLifecycle(l) === 'cancelled').length,
      pendingRecordingsCount: db.recordedClasses.filter(
        r => r.recordingStatus === 'submitted' || r.recordingStatus === 'draft' || r.recordingStatus === 'ready'
      ).length,
      processingRecordingsCount: db.recordedClasses.filter(r => r.recordingStatus === 'processing').length,
      publishedRecordingsCount: db.recordedClasses.filter(r => (r.recordingStatus || 'published') === 'published').length,
      totalExams: db.exams.filter(e => !e.archived).length,
      activeExams: db.exams.filter(e => !e.archived && e.status === 'active').length,
      upcomingExamsCount: db.exams.filter(e => !e.archived && e.status === 'upcoming').length,
      totalAssignmentsCount,
      pendingEvaluationsCount,
      pendingManualExamGradingsCount,
      questionBankSize,
      questionsAwaitingReviewCount,
      recentAssessmentActivity,
      totalEnrollments,
      completedRevenue: canFinancial
        ? completedOrders.reduce(
            (s, o) => s + Math.max(0, Number(o.paidAmount ?? o.amount ?? 0) - Number(o.refundedAmount ?? 0)),
            0
          )
        : null,
      pendingOrdersCount: canFinancial ? pendingOrders.length : null,
      completedOrdersCount: canFinancial ? completedOrders.length : null,
      refundedOrdersCount: canFinancial ? refundedOrders.length : null,
      pendingEnquiriesCount: pendingEnquiries.length,
      pendingDoubtsCount: pendingDoubts.length,
      alerts,
      generatedAt: new Date().toISOString()
    };
    res.json(overview);
  });

  // Admin & RBAC User Management
  app.get('/api/users', requirePermission('student_database', 'security_config'), (_req, res) => {
    res.json(db.users.map(sanitizePublicUser));
  });

  app.post('/api/users/toggle-status', requirePermission('student_database', 'security_config'), (req: AuthedRequest, res) => {
    const { userId } = req.body;
    const target = db.users.find(u => u.id === userId);
    if (target) {
      if (target.id === 'user-suman') {
        res.status(400).json({ error: 'Primary Super Admin cannot be deactivated.' });
        return;
      }
      const prev = String(target.active);
      target.active = !target.active;
      target.accountStatus = target.active ? 'active' : 'suspended';
      if (!target.active) {
        (db.sessions || []).forEach(s => {
          if (s.userId === target.id && !s.revoked) {
            s.revoked = true;
            s.revokedReason = 'Account suspended by Admin';
          }
        });
      }
      addAuditLog({
        req,
        action: 'USER_STATUS_TOGGLED',
        entity: 'User',
        targetId: target.id,
        details: `User ${target.name} active=${target.active} status=${target.accountStatus}`,
        prevValueSummary: prev,
        newValueSummary: String(target.active)
      });
      saveDatabase(db);
      broadcastEvent('updated', 'users');
    }
    res.json(db.users.map(sanitizePublicUser));
  });

  app.post('/api/users/:id/status', requirePermission('security_config', 'student_database'), (req: AuthedRequest, res) => {
    const target = db.users.find(u => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    if (isAdminRole(target.role) && !userHasPermission(req.authUser!, 'security_config')) {
      res.status(403).json({ error: 'security_config permission required to change administrator status.' });
      return;
    }
    if (target.id === 'user-suman') {
      res.status(400).json({ error: 'Primary Super Admin status cannot be restricted.' });
      return;
    }
    const accountStatus = req.body?.accountStatus as AccountStatus;
    if (!['active', 'suspended', 'disabled', 'pending_verification'].includes(accountStatus)) {
      res.status(400).json({ error: 'Invalid accountStatus value.' });
      return;
    }
    const prev = target.accountStatus || (target.active ? 'active' : 'suspended');
    target.accountStatus = accountStatus;
    target.active = accountStatus === 'active';
    if (!target.active) {
      (db.sessions || []).forEach(s => {
        if (s.userId === target.id && !s.revoked) {
          s.revoked = true;
          s.revokedReason = `Account ${accountStatus} by ${req.authUser!.name}`;
        }
      });
    }
    addAuditLog({
      req,
      action: 'USER_ACCOUNT_STATUS_CHANGED',
      entity: 'User',
      targetId: target.id,
      details: `${target.name} status changed from ${prev} to ${accountStatus}`,
      prevValueSummary: prev,
      newValueSummary: accountStatus
    });
    saveDatabase(db);
    broadcastEvent('updated', 'users');
    res.json({ success: true, user: sanitizePublicUser(target) });
  });

  app.post('/api/users/:id/permissions', requirePermission('security_config'), (req: AuthedRequest, res) => {
    const target = db.users.find(u => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const permissions = Array.isArray(req.body?.permissions)
      ? req.body.permissions.map((p: unknown) => String(p))
      : [];
    const prev = (target.permissions || []).join(', ');
    target.permissions = permissions;
    addAuditLog({
      req,
      action: 'USER_PERMISSIONS_UPDATED',
      entity: 'User',
      targetId: target.id,
      details: `Updated permissions for ${target.name}`,
      prevValueSummary: prev,
      newValueSummary: permissions.join(', ')
    });
    saveDatabase(db);
    broadcastEvent('updated', 'users');
    res.json({ success: true, user: sanitizePublicUser(target) });
  });

  app.get('/api/admins', requirePermission('security_config'), (_req, res) => {
    res.json(db.users.filter(u => isAdminRole(u.role)).map(sanitizePublicUser));
  });

  app.post('/api/admins', requirePermission('security_config'), (req: AuthedRequest, res) => {
    const adminData = req.body as Partial<User> & { password?: string };
    if (!adminData.name || !adminData.email) {
      res.status(400).json({ error: 'Name and Email are required for Admin account.' });
      return;
    }
    if (adminData.id) {
      const idx = db.users.findIndex(u => u.id === adminData.id);
      if (idx !== -1) {
        const prevRole = db.users[idx].role;
        const nextRole = (adminData.role as UserRole) || db.users[idx].role;
        const nextStatus: AccountStatus =
          adminData.accountStatus || (adminData.active === false ? 'suspended' : db.users[idx].accountStatus || 'active');
        const { password: rawAdminPassword, id: _ignoreAdminId, createdAt: _ignoreAdminCreated, failedLoginAttempts: _f, lockedUntil: _l, ...safeAdminPatch } = adminData;
        db.users[idx] = {
          ...db.users[idx],
          ...safeAdminPatch,
          id: db.users[idx].id,
          role: nextRole,
          accountStatus: nextStatus,
          active: nextStatus === 'active'
        };
        if (rawAdminPassword && String(rawAdminPassword).trim().length >= 6 && String(rawAdminPassword).length <= 128) {
          db.passwords[adminData.id] = hashPassword(String(rawAdminPassword));
        }
        if (!db.users[idx].active) {
          (db.sessions || []).forEach(s => {
            if (s.userId === adminData.id && !s.revoked) {
              s.revoked = true;
              s.revokedReason = 'Admin deactivated';
            }
          });
        }
        addAuditLog({
          req,
          action: 'ADMIN_ROLE_UPDATED',
          entity: 'User',
          targetId: adminData.id,
          details: `Updated admin ${adminData.name}`,
          prevValueSummary: prevRole,
          newValueSummary: String(db.users[idx].role)
        });
      }
    } else {
      const id = 'user-admin-' + Date.now();
      const role = (adminData.role as UserRole) || 'admin';
      const nextStatus: AccountStatus = adminData.accountStatus || (adminData.active === false ? 'suspended' : 'active');
      const newAdmin: User = {
        id,
        name: adminData.name,
        email: adminData.email,
        phone: adminData.phone || '8972263462',
        role,
        accountStatus: nextStatus,
        emailVerified: true,
        active: nextStatus === 'active',
        mfaEnabled: true,
        permissions:
          adminData.permissions && adminData.permissions.length > 0
            ? adminData.permissions
            : [...(DEFAULT_ROLE_PERMISSIONS[role] || ['content_manage'])],
        enrolledCourseIds: [],
        createdAt: new Date().toISOString()
      };
      db.users.push(newAdmin);
      const initialAdminPass =
        typeof adminData.password === 'string' && adminData.password.length >= 6
          ? adminData.password.slice(0, 128)
          : crypto.randomBytes(18).toString('base64url');
      db.passwords[id] = hashPassword(initialAdminPass);
      addAuditLog({
        req,
        action: 'ADMIN_CREATED',
        entity: 'User',
        targetId: id,
        details: `Created ${newAdmin.role}: ${newAdmin.name}`
      });
    }
    saveDatabase(db);
    broadcastEvent('updated', 'admins');
    res.json(db.users.filter(u => isAdminRole(u.role)).map(sanitizePublicUser));
  });

  app.delete('/api/admins/:id', requirePermission('security_config'), (req: AuthedRequest, res) => {
    if (req.params.id === 'user-suman') {
      res.status(400).json({ error: 'Primary Super Admin cannot be removed.' });
      return;
    }
    db.users = db.users.filter(u => u.id !== req.params.id);
    (db.sessions || []).forEach(s => {
      if (s.userId === req.params.id && !s.revoked) {
        s.revoked = true;
        s.revokedReason = 'Admin deleted';
      }
    });
    addAuditLog({
      req,
      action: 'ADMIN_DELETED',
      entity: 'User',
      targetId: req.params.id,
      details: `Removed admin user ${req.params.id}`
    });
    saveDatabase(db);
    broadcastEvent('deleted', 'admins');
    res.json(db.users.filter(u => isAdminRole(u.role)).map(sanitizePublicUser));
  });

  // Programs
  app.get('/api/programs', (req: AuthedRequest, res) => {
    const isStaff = Boolean(req.authUser && (isAdminRole(req.authUser.role) || req.authUser.role === 'teacher'));
    const sorted = [...db.programs].sort((a, b) => (a.order || 999) - (b.order || 999));
    if (req.query.all === 'true' && isStaff) {
      res.json(sorted);
    } else {
      res.json(sorted.filter(p => p.active && !p.archived));
    }
  });

  app.get('/api/programs/:id', (req, res) => {
    const key = req.params.id;
    const norm = slugifyTitle(key);
    const program = db.programs.find(
      p => p.id === key || p.code === key || (p.slug && slugifyTitle(p.slug) === norm)
    );
    if (!program) {
      res.status(404).json({ error: 'Program not found' });
      return;
    }
    res.json(program);
  });

  app.post('/api/programs', requirePermission('academic_structure', 'content_manage', 'website.manage_seo'), (req: AuthedRequest, res) => {
    const progData = req.body;
    const existingIdx = progData.id ? db.programs.findIndex(p => p.id === progData.id) : -1;
    const candidateSlug = slugifyTitle(
      progData.slug || progData.code || (existingIdx !== -1 ? db.programs[existingIdx].slug || db.programs[existingIdx].code : progData.name)
    );
    if (!candidateSlug) {
      res.status(400).json({ error: 'A valid program slug/code is required.' });
      return;
    }
    const slugCollision = findSlugCollision(db, candidateSlug, 'program', progData.id);
    if (slugCollision) {
      res.status(409).json({
        error: `Program slug "${candidateSlug}" is already in use by "${slugCollision.title}".`
      });
      return;
    }
    const sanitizedSeo = progData.seo !== undefined ? sanitizeSeoMeta(progData.seo) : undefined;
    const nowIso = new Date().toISOString();

    if (existingIdx !== -1) {
      const prevProg = db.programs[existingIdx];
      const prev = prevProg.name;
      const prevSlug = slugifyTitle(prevProg.slug || prevProg.code);
      if (
        prevSlug &&
        candidateSlug !== prevSlug &&
        Boolean(sanitizedSeo?.autoRedirectOnSlugChange ?? prevProg.seo?.autoRedirectOnSlugChange)
      ) {
        createAutoRedirectIfNeeded(
          db,
          `/programs/${prevSlug}`,
          `/programs/${candidateSlug}`,
          req.authUser?.id || 'admin',
          `Auto-redirect after Program slug change (${prevSlug} → ${candidateSlug})`
        );
      }
      const { id: _ignoreId, createdAt: _ignoreCreatedAt, createdBy: _ignoreCreatedBy, ...safeProgPatch } = progData;
      db.programs[existingIdx] = {
        ...prevProg,
        ...safeProgPatch,
        id: prevProg.id,
        slug: candidateSlug,
        ...(sanitizedSeo ? { seo: { ...(prevProg.seo || {}), ...sanitizedSeo } } : {}),
        updatedAt: nowIso,
        updatedBy: req.authUser?.id
      };
      addAuditLog({
        req,
        action: 'PROGRAM_UPDATED',
        entity: 'Program',
        targetId: progData.id,
        details: `Program updated: ${db.programs[existingIdx].name} (slug: ${candidateSlug})`,
        prevValueSummary: prev,
        newValueSummary: db.programs[existingIdx].name
      });
    } else {
      const newProgram: Program = {
        id: progData.id || 'prog-' + (progData.code || candidateSlug || Date.now()),
        code: progData.code || candidateSlug,
        slug: candidateSlug,
        name: progData.name,
        nameBn: progData.nameBn || progData.name,
        tagline: progData.tagline || '',
        taglineBn: progData.taglineBn || '',
        description: progData.description || '',
        descriptionBn: progData.descriptionBn || '',
        subject: progData.subject || 'Physics',
        subjectIds: progData.subjectIds || ['sub-phy'],
        subjects: progData.subjects,
        category: progData.category || 'competitive',
        active: progData.active !== undefined ? progData.active : true,
        archived: progData.archived !== undefined ? progData.archived : false,
        order: progData.order || db.programs.length + 1,
        badge: progData.badge || 'Program',
        badgeBn: progData.badgeBn || 'প্রোগ্রাম',
        accentColor: progData.accentColor || '#FF9933',
        icon: progData.icon || 'GraduationCap',
        imageUrl: progData.imageUrl || '',
        bannerUrl: progData.bannerUrl || '',
        thumbnailUrl: progData.thumbnailUrl || '',
        duration: progData.duration || '12 Months',
        basePrice: progData.basePrice || 1999,
        eligibility: progData.eligibility || '',
        eligibilityBn: progData.eligibilityBn || '',
        displayOnWebsite: progData.displayOnWebsite !== undefined ? progData.displayOnWebsite : true,
        displayOnApp: progData.displayOnApp !== undefined ? progData.displayOnApp : true,
        flowPath: progData.flowPath || `${progData.name} → Physics → Courses → Chapters → Lessons → Tests`,
        features: progData.features || [],
        featuresBn: progData.featuresBn || [],
        includedItems: progData.includedItems || [],
        includedItemsBn: progData.includedItemsBn || [],
        seo: sanitizedSeo,
        createdAt: nowIso,
        updatedAt: nowIso,
        createdBy: req.authUser?.id,
        updatedBy: req.authUser?.id
      };
      db.programs.push(newProgram);
      addAuditLog({
        req,
        action: 'PROGRAM_CREATED',
        entity: 'Program',
        targetId: newProgram.id,
        details: `New program created: ${newProgram.name}`
      });
    }
    invalidateCmsCache();
    saveDatabase(db);
    broadcastEvent('updated', 'programs');
    broadcastEvent('updated', 'cms');
    res.json([...db.programs].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.post('/api/programs/toggle', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const { programId } = req.body;
    const target = db.programs.find(p => p.id === programId || p.code === programId);
    if (target) {
      target.active = !target.active;
      target.updatedAt = new Date().toISOString();
      invalidateCmsCache();
      addAuditLog({
        req,
        action: 'PROGRAM_STATUS_TOGGLED',
        entity: 'Program',
        targetId: target.id,
        details: `Program ${target.name} active=${target.active}`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'programs');
      broadcastEvent('updated', 'cms');
    }
    res.json([...db.programs].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.post('/api/programs/archive', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const { programId } = req.body;
    const target = db.programs.find(p => p.id === programId || p.code === programId);
    if (target) {
      target.archived = !target.archived;
      target.updatedAt = new Date().toISOString();
      invalidateCmsCache();
      addAuditLog({
        req,
        action: 'PROGRAM_ARCHIVE_TOGGLED',
        entity: 'Program',
        targetId: target.id,
        details: `Program ${target.name} archived=${target.archived}`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'programs');
      broadcastEvent('updated', 'cms');
    }
    res.json([...db.programs].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.post('/api/programs/reorder', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const { programIds } = req.body;
    if (Array.isArray(programIds)) {
      programIds.forEach((id: string, index: number) => {
        const p = db.programs.find(item => item.id === id || item.code === id);
        if (p) p.order = index + 1;
      });
      invalidateCmsCache();
      addAuditLog({
        req,
        action: 'PROGRAMS_REORDERED',
        entity: 'Program',
        details: 'Updated program display ordering'
      });
      saveDatabase(db);
      broadcastEvent('updated', 'programs');
      broadcastEvent('updated', 'cms');
    }
    res.json([...db.programs].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.delete('/api/programs/:id', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const id = req.params.id;
    const target = db.programs.find(p => p.id === id || p.code === id);
    const coursesCount = db.courses.filter(c => c.programId === id || c.programId === target?.id).length;
    const batchesCount = db.batches.filter(b => b.programId === id || b.programId === target?.id).length;
    const studentsCount = db.users.filter(u => u.role === 'student' && (u.enrolledProgramIds || []).includes(id)).length;
    const dependencies = [
      ...(coursesCount > 0 ? [{ label: 'Courses', count: coursesCount }] : []),
      ...(batchesCount > 0 ? [{ label: 'Batches', count: batchesCount }] : []),
      ...(studentsCount > 0 ? [{ label: 'Enrolled Students', count: studentsCount }] : [])
    ];
    if (dependencies.length > 0 && req.query.force !== 'true') {
      res.status(409).json({
        error: 'Cannot delete program while active courses, batches, or students depend on it. Archive instead or confirm forced removal.',
        code: 'HAS_DEPENDENCIES',
        dependencies
      });
      return;
    }
    db.programs = db.programs.filter(p => p.id !== id && p.code !== id);
    invalidateCmsCache();
    addAuditLog({
      req,
      action: 'PROGRAM_DELETED',
      entity: 'Program',
      targetId: id,
      details: `Program deleted: ${target?.name || id}${req.query.force === 'true' ? ' (forced)' : ''}`
    });
    saveDatabase(db);
    broadcastEvent('deleted', 'programs');
    broadcastEvent('updated', 'cms');
    res.json([...db.programs].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  // Boards
  app.get('/api/boards', (req, res) => {
    const sorted = [...db.boards].sort((a, b) => (a.order || 999) - (b.order || 999));
    if (req.query.all === 'true') {
      res.json(sorted);
    } else {
      res.json(sorted.filter(b => b.active !== false && !b.archived));
    }
  });

  app.post('/api/boards', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const boardData = req.body;
    const now = new Date().toISOString();
    const idx = boardData.id ? db.boards.findIndex(b => b.id === boardData.id) : -1;
    if (idx !== -1) {
      const { id: _ignoreId, createdAt: _ignoreCreatedAt, ...safeBoardPatch } = boardData;
      db.boards[idx] = { ...db.boards[idx], ...safeBoardPatch, id: db.boards[idx].id, updatedAt: now, updatedBy: req.authUser?.id };
      addAuditLog({ req, action: 'BOARD_UPDATED', entity: 'Board', targetId: boardData.id, details: `Updated board ${boardData.name}` });
    } else {
      const newBoard: Board = {
        id: 'board-' + Date.now(),
        code: req.body.code,
        name: req.body.name,
        nameBn: req.body.nameBn || req.body.name,
        active: req.body.active !== undefined ? req.body.active : true,
        archived: false,
        order: db.boards.length + 1,
        logoUrl: req.body.logoUrl || '',
        description: req.body.description || '',
        createdAt: now,
        updatedAt: now,
        updatedBy: req.authUser?.id
      };
      db.boards.push(newBoard);
      addAuditLog({ req, action: 'BOARD_ADDED', entity: 'Board', targetId: newBoard.id, details: `Added board ${newBoard.name}` });
    }
    saveDatabase(db);
    broadcastEvent('updated', 'boards');
    res.json([...db.boards].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.post('/api/boards/toggle', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const target = db.boards.find(b => b.id === req.body?.id);
    if (target) {
      target.active = !target.active;
      target.updatedAt = new Date().toISOString();
      target.updatedBy = req.authUser?.id;
      addAuditLog({ req, action: 'BOARD_STATUS_TOGGLED', entity: 'Board', targetId: target.id, details: `Board ${target.name} active=${target.active}` });
      saveDatabase(db);
      broadcastEvent('updated', 'boards');
    }
    res.json([...db.boards].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.post('/api/boards/reorder', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const { ids } = req.body;
    if (Array.isArray(ids)) {
      ids.forEach((id: string, index: number) => {
        const b = db.boards.find(item => item.id === id);
        if (b) b.order = index + 1;
      });
      saveDatabase(db);
      broadcastEvent('updated', 'boards');
    }
    res.json([...db.boards].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.post('/api/boards/archive', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const target = db.boards.find(b => b.id === req.body?.id);
    if (target) {
      target.archived = !target.archived;
      target.updatedAt = new Date().toISOString();
      target.updatedBy = req.authUser?.id;
      addAuditLog({ req, action: 'BOARD_ARCHIVE_TOGGLED', entity: 'Board', targetId: target.id, details: `Board ${target.name} archived=${target.archived}` });
      saveDatabase(db);
      broadcastEvent('updated', 'boards');
    }
    res.json([...db.boards].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.delete('/api/boards/:id', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const id = req.params.id;
    const classesCount = db.classes.filter(c => c.boardId === id).length;
    const coursesCount = db.courses.filter(c => c.boardId === id).length;
    const dependencies = [
      ...(classesCount > 0 ? [{ label: 'Classes', count: classesCount }] : []),
      ...(coursesCount > 0 ? [{ label: 'Courses', count: coursesCount }] : [])
    ];
    if (dependencies.length > 0 && req.query.force !== 'true') {
      res.status(409).json({
        error: 'Cannot delete board while classes or courses reference it. Archive instead or confirm forced removal.',
        code: 'HAS_DEPENDENCIES',
        dependencies
      });
      return;
    }
    db.boards = db.boards.filter(b => b.id !== id);
    addAuditLog({ req, action: 'BOARD_DELETED', entity: 'Board', targetId: id, details: `Deleted board ${id}` });
    saveDatabase(db);
    broadcastEvent('deleted', 'boards');
    res.json([...db.boards].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  // Mediums
  app.get('/api/mediums', (req, res) => {
    const sorted = [...db.mediums].sort((a, b) => (a.order || 999) - (b.order || 999));
    if (req.query.all === 'true') {
      res.json(sorted);
    } else {
      res.json(sorted.filter(m => m.active !== false && !m.archived));
    }
  });

  app.post('/api/mediums', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const medData = req.body;
    const now = new Date().toISOString();
    const idx = medData.id ? db.mediums.findIndex(m => m.id === medData.id) : -1;
    if (idx !== -1) {
      const { id: _ignoreId, createdAt: _ignoreCreatedAt, ...safeMedPatch } = medData;
      db.mediums[idx] = { ...db.mediums[idx], ...safeMedPatch, id: db.mediums[idx].id, updatedAt: now, updatedBy: req.authUser?.id };
    } else {
      db.mediums.push({
        id: 'med-' + Date.now(),
        code: req.body.code,
        name: req.body.name,
        nameBn: req.body.nameBn || req.body.name,
        active: req.body.active !== undefined ? req.body.active : true,
        archived: false,
        order: db.mediums.length + 1,
        createdAt: now,
        updatedAt: now,
        updatedBy: req.authUser?.id
      });
    }
    addAuditLog({ req, action: 'MEDIUM_SAVED', entity: 'Medium', details: `Saved medium ${req.body.name}` });
    saveDatabase(db);
    broadcastEvent('updated', 'mediums');
    res.json([...db.mediums].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.post('/api/mediums/toggle', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const target = db.mediums.find(m => m.id === req.body?.id);
    if (target) {
      target.active = target.active === false;
      target.updatedAt = new Date().toISOString();
      target.updatedBy = req.authUser?.id;
      addAuditLog({ req, action: 'MEDIUM_STATUS_TOGGLED', entity: 'Medium', targetId: target.id, details: `Medium ${target.name} active=${target.active}` });
      saveDatabase(db);
      broadcastEvent('updated', 'mediums');
    }
    res.json([...db.mediums].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.post('/api/mediums/reorder', requirePermission('academic_structure', 'content_manage'), (req, res) => {
    const { ids } = req.body;
    if (Array.isArray(ids)) {
      ids.forEach((id: string, index: number) => {
        const m = db.mediums.find(item => item.id === id);
        if (m) m.order = index + 1;
      });
      saveDatabase(db);
      broadcastEvent('updated', 'mediums');
    }
    res.json([...db.mediums].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.post('/api/mediums/archive', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const target = db.mediums.find(m => m.id === req.body?.id);
    if (target) {
      target.archived = !target.archived;
      target.updatedAt = new Date().toISOString();
      target.updatedBy = req.authUser?.id;
      addAuditLog({ req, action: 'MEDIUM_ARCHIVE_TOGGLED', entity: 'Medium', targetId: target.id, details: `Medium ${target.name} archived=${target.archived}` });
      saveDatabase(db);
      broadcastEvent('updated', 'mediums');
    }
    res.json([...db.mediums].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.delete('/api/mediums/:id', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const id = req.params.id;
    const coursesCount = db.courses.filter(c => c.mediumId === id).length;
    const dependencies = coursesCount > 0 ? [{ label: 'Courses', count: coursesCount }] : [];
    if (dependencies.length > 0 && req.query.force !== 'true') {
      res.status(409).json({
        error: 'Cannot delete medium while courses reference it. Archive instead or confirm forced removal.',
        code: 'HAS_DEPENDENCIES',
        dependencies
      });
      return;
    }
    db.mediums = db.mediums.filter(m => m.id !== id);
    addAuditLog({ req, action: 'MEDIUM_DELETED', entity: 'Medium', targetId: id, details: `Deleted medium ${id}` });
    saveDatabase(db);
    broadcastEvent('deleted', 'mediums');
    res.json([...db.mediums].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  // Classes
  app.get('/api/classes', (req, res) => {
    const sorted = [...db.classes].sort((a, b) => (a.order || 999) - (b.order || 999));
    if (req.query.all === 'true') {
      res.json(sorted);
    } else {
      res.json(sorted.filter(c => c.active !== false && !c.archived));
    }
  });

  app.post('/api/classes', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const classData = req.body;
    const now = new Date().toISOString();
    const idx = classData.id ? db.classes.findIndex(c => c.id === classData.id) : -1;
    if (idx !== -1) {
      const { id: _ignoreId, createdAt: _ignoreCreatedAt, ...safeClassPatch } = classData;
      db.classes[idx] = { ...db.classes[idx], ...safeClassPatch, id: db.classes[idx].id, updatedAt: now, updatedBy: req.authUser?.id };
    } else {
      db.classes.push({
        id: 'class-' + Date.now(),
        code: req.body.code,
        name: req.body.name,
        nameBn: req.body.nameBn || req.body.name,
        boardId: req.body.boardId || 'board-wbbse',
        active: req.body.active !== undefined ? req.body.active : true,
        archived: false,
        order: db.classes.length + 1,
        createdAt: now,
        updatedAt: now,
        updatedBy: req.authUser?.id
      });
    }
    addAuditLog({ req, action: 'CLASS_SAVED', entity: 'ClassLevel', details: `Saved class ${req.body.name}` });
    saveDatabase(db);
    broadcastEvent('updated', 'classes');
    res.json([...db.classes].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.post('/api/classes/toggle', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const target = db.classes.find(c => c.id === req.body?.id);
    if (target) {
      target.active = target.active === false;
      target.updatedAt = new Date().toISOString();
      target.updatedBy = req.authUser?.id;
      addAuditLog({ req, action: 'CLASS_STATUS_TOGGLED', entity: 'ClassLevel', targetId: target.id, details: `Class ${target.name} active=${target.active}` });
      saveDatabase(db);
      broadcastEvent('updated', 'classes');
    }
    res.json([...db.classes].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.post('/api/classes/reorder', requirePermission('academic_structure', 'content_manage'), (req, res) => {
    const { ids } = req.body;
    if (Array.isArray(ids)) {
      ids.forEach((id: string, index: number) => {
        const c = db.classes.find(item => item.id === id);
        if (c) c.order = index + 1;
      });
      saveDatabase(db);
      broadcastEvent('updated', 'classes');
    }
    res.json([...db.classes].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.post('/api/classes/archive', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const target = db.classes.find(c => c.id === req.body?.id);
    if (target) {
      target.archived = !target.archived;
      target.updatedAt = new Date().toISOString();
      target.updatedBy = req.authUser?.id;
      addAuditLog({ req, action: 'CLASS_ARCHIVE_TOGGLED', entity: 'ClassLevel', targetId: target.id, details: `Class ${target.name} archived=${target.archived}` });
      saveDatabase(db);
      broadcastEvent('updated', 'classes');
    }
    res.json([...db.classes].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.delete('/api/classes/:id', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const id = req.params.id;
    const coursesCount = db.courses.filter(c => c.classId === id).length;
    const topicsCount = db.topics.filter(t => t.classId === id).length;
    const dependencies = [
      ...(coursesCount > 0 ? [{ label: 'Courses', count: coursesCount }] : []),
      ...(topicsCount > 0 ? [{ label: 'Topics', count: topicsCount }] : [])
    ];
    if (dependencies.length > 0 && req.query.force !== 'true') {
      res.status(409).json({
        error: 'Cannot delete class level while courses or topics reference it. Archive instead or confirm forced removal.',
        code: 'HAS_DEPENDENCIES',
        dependencies
      });
      return;
    }
    db.classes = db.classes.filter(c => c.id !== id);
    addAuditLog({ req, action: 'CLASS_DELETED', entity: 'ClassLevel', targetId: id, details: `Deleted class ${id}` });
    saveDatabase(db);
    broadcastEvent('deleted', 'classes');
    res.json([...db.classes].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  // Subjects (future subjects remain hidden from non-admin endpoints until active=true)
  app.get('/api/subjects', (req, res) => {
    const sorted = [...db.subjects].sort((a, b) => (a.order || 999) - (b.order || 999));
    if (req.query.all === 'true') {
      res.json(sorted);
    } else {
      res.json(sorted.filter(s => s.active !== false && !s.archived));
    }
  });

  app.post('/api/subjects', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const subData = req.body;
    const now = new Date().toISOString();
    const idx = subData.id ? db.subjects.findIndex(s => s.id === subData.id) : -1;
    if (idx !== -1) {
      const { id: _ignoreId, createdAt: _ignoreCreatedAt, ...safeSubPatch } = subData;
      db.subjects[idx] = { ...db.subjects[idx], ...safeSubPatch, id: db.subjects[idx].id, updatedAt: now, updatedBy: req.authUser?.id };
    } else {
      db.subjects.push({
        id: 'sub-' + Date.now(),
        code: req.body.code,
        name: req.body.name,
        nameBn: req.body.nameBn || req.body.name,
        icon: req.body.icon || 'BookOpen',
        description: req.body.description || '',
        descriptionBn: req.body.descriptionBn || '',
        active: req.body.active !== undefined ? req.body.active : false,
        archived: false,
        order: db.subjects.length + 1,
        createdAt: now,
        updatedAt: now,
        updatedBy: req.authUser?.id
      });
    }
    addAuditLog({ req, action: 'SUBJECT_SAVED', entity: 'Subject', details: `Saved subject ${req.body.name}` });
    saveDatabase(db);
    broadcastEvent('updated', 'subjects');
    res.json([...db.subjects].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.post('/api/subjects/toggle', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const target = db.subjects.find(s => s.id === req.body?.id);
    if (target) {
      target.active = !target.active;
      target.updatedAt = new Date().toISOString();
      target.updatedBy = req.authUser?.id;
      addAuditLog({
        req,
        action: 'SUBJECT_STATUS_TOGGLED',
        entity: 'Subject',
        targetId: target.id,
        details: `Subject ${target.name} active=${target.active}`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'subjects');
    }
    res.json([...db.subjects].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.post('/api/subjects/reorder', requirePermission('academic_structure', 'content_manage'), (req, res) => {
    const { ids } = req.body;
    if (Array.isArray(ids)) {
      ids.forEach((id: string, index: number) => {
        const s = db.subjects.find(item => item.id === id);
        if (s) s.order = index + 1;
      });
      saveDatabase(db);
      broadcastEvent('updated', 'subjects');
    }
    res.json([...db.subjects].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.post('/api/subjects/archive', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const target = db.subjects.find(s => s.id === req.body?.id);
    if (target) {
      target.archived = !target.archived;
      target.updatedAt = new Date().toISOString();
      target.updatedBy = req.authUser?.id;
      addAuditLog({ req, action: 'SUBJECT_ARCHIVE_TOGGLED', entity: 'Subject', targetId: target.id, details: `Subject ${target.name} archived=${target.archived}` });
      saveDatabase(db);
      broadcastEvent('updated', 'subjects');
    }
    res.json([...db.subjects].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.delete('/api/subjects/:id', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const id = req.params.id;
    const coursesCount = db.courses.filter(c => c.subjectId === id).length;
    const topicsCount = db.topics.filter(t => t.subjectId === id).length;
    const dependencies = [
      ...(coursesCount > 0 ? [{ label: 'Courses', count: coursesCount }] : []),
      ...(topicsCount > 0 ? [{ label: 'Topics', count: topicsCount }] : [])
    ];
    if (dependencies.length > 0 && req.query.force !== 'true') {
      res.status(409).json({
        error: 'Cannot delete subject while courses or topics reference it. Archive instead or confirm forced removal.',
        code: 'HAS_DEPENDENCIES',
        dependencies
      });
      return;
    }
    db.subjects = db.subjects.filter(s => s.id !== id);
    addAuditLog({ req, action: 'SUBJECT_DELETED', entity: 'Subject', targetId: id, details: `Deleted subject ${id}` });
    saveDatabase(db);
    broadcastEvent('deleted', 'subjects');
    res.json([...db.subjects].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  // Dynamic Chapters / Topics / Modules / Assessments
  app.get('/api/topics', (req, res) => {
    const sorted = [...db.topics].sort((a, b) => (a.order || 999) - (b.order || 999));
    if (req.query.courseId) {
      res.json(sorted.filter(t => t.courseId === req.query.courseId));
    } else {
      res.json(sorted);
    }
  });

  app.post('/api/topics', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    const data = req.body as Partial<AcademicTopic>;
    if (
      !teacherHasPermission(req.authUser!, 'course_manage') &&
      !teacherHasPermission(req.authUser!, 'manage_authorized_lessons')
    ) {
      res.status(403).json({ error: 'Missing permission to manage curriculum topics.' });
      return;
    }
    if (!teacherCanAccessScope(req.authUser!, { courseId: data.courseId })) {
      res.status(403).json({ error: 'You are not assigned to this course.' });
      return;
    }
    const idx = data.id ? db.topics.findIndex(t => t.id === data.id) : -1;
    if (idx !== -1) {
      const { id: _ignoreId, createdAt: _ignoreCreatedAt, ...safeTopicPatch } = data;
      db.topics[idx] = { ...db.topics[idx], ...safeTopicPatch, id: db.topics[idx].id };
      addAuditLog({ req, action: 'TOPIC_UPDATED', entity: 'AcademicTopic', targetId: data.id, details: `Updated ${data.title}` });
    } else {
      const newTopic: AcademicTopic = {
        id: 'topic-' + Date.now(),
        courseId: data.courseId || db.courses[0]?.id,
        subjectId: data.subjectId || 'sub-phy',
        classId: data.classId || 'class-10',
        chapterTitle: data.chapterTitle || 'General Chapter',
        chapterTitleBn: data.chapterTitleBn || data.chapterTitle || 'সাধারণ অধ্যায়',
        title: data.title || 'New Topic',
        titleBn: data.titleBn || data.title || 'নতুন টপিক',
        moduleType: data.moduleType || 'topic',
        difficulty: data.difficulty || 'medium',
        durationMinutes: data.durationMinutes || 45,
        order: data.order || db.topics.length + 1,
        active: data.active !== undefined ? data.active : true
      };
      db.topics.push(newTopic);
      addAuditLog({ req, action: 'TOPIC_CREATED', entity: 'AcademicTopic', targetId: newTopic.id, details: `Created ${newTopic.title}` });
    }
    saveDatabase(db);
    broadcastEvent('updated', 'topics');
    res.json([...db.topics].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.post('/api/topics/reorder', requireAdminOrTeacher, (req, res) => {
    const { ids } = req.body;
    if (Array.isArray(ids)) {
      ids.forEach((id: string, index: number) => {
        const t = db.topics.find(item => item.id === id);
        if (t) t.order = index + 1;
      });
      saveDatabase(db);
      broadcastEvent('updated', 'topics');
    }
    res.json([...db.topics].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.post('/api/topics/archive', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    const target = db.topics.find(t => t.id === req.body?.id);
    if (target) {
      target.archived = !target.archived;
      target.updatedAt = new Date().toISOString();
      target.updatedBy = req.authUser?.id;
      addAuditLog({ req, action: 'TOPIC_ARCHIVE_TOGGLED', entity: 'AcademicTopic', targetId: target.id, details: `Topic ${target.title} archived=${target.archived}` });
      saveDatabase(db);
      broadcastEvent('updated', 'topics');
    }
    res.json([...db.topics].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.delete('/api/topics/:id', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    db.topics = db.topics.filter(t => t.id !== req.params.id);
    addAuditLog({ req, action: 'TOPIC_DELETED', entity: 'AcademicTopic', targetId: req.params.id, details: `Deleted topic ${req.params.id}` });
    saveDatabase(db);
    broadcastEvent('deleted', 'topics');
    res.json([...db.topics].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  // Public Faculty Showcase (zero PII/contact/credential leaks)
  app.get('/api/faculty', (_req, res) => {
    res.json(buildPublicFacultyList(db));
  });

  // Teachers (staff directory — authenticated staff only)
  app.get('/api/teachers', requireAdminOrTeacher, (_req, res) => {
    res.json(db.users.filter(u => u.role === 'teacher' || u.role === 'super_admin').map(sanitizePublicUser));
  });

  app.post('/api/teachers', requirePermission('academic_structure', 'security_config'), (req: AuthedRequest, res) => {
    const teacherData = req.body;
    const assignedCourseIds = Array.isArray(teacherData.assignedCourseIds) ? teacherData.assignedCourseIds : undefined;
    const assignedBatchIds = Array.isArray(teacherData.assignedBatchIds) ? teacherData.assignedBatchIds : undefined;
    const assignedProgramIds = Array.isArray(teacherData.assignedProgramIds) ? teacherData.assignedProgramIds : undefined;
    const assignedSubjectIds = Array.isArray(teacherData.assignedSubjectIds) ? teacherData.assignedSubjectIds : undefined;
    const assignedChapterIds = Array.isArray(teacherData.assignedChapterIds) ? teacherData.assignedChapterIds : undefined;
    const derivedCourseNames = assignedCourseIds
      ? assignedCourseIds.map((cid: string) => db.courses.find(c => c.id === cid)?.title || cid)
      : teacherData.assignedCourseNames;
    const derivedBatchNames = assignedBatchIds
      ? assignedBatchIds.map((bid: string) => db.batches.find(b => b.id === bid)?.name || bid)
      : teacherData.assignedBatchNames;

    let savedTeacherId = teacherData.id as string | undefined;
    const idx = teacherData.id ? db.users.findIndex(u => u.id === teacherData.id) : -1;
    if (idx !== -1) {
      const nextStatus: AccountStatus =
        teacherData.accountStatus ||
        (teacherData.active === false ? 'suspended' : db.users[idx].accountStatus || 'active');
      const {
        password: rawTeacherPassword,
        id: _ignoreId,
        role: _ignoreRole,
        createdAt: _ignoreCreated,
        failedLoginAttempts: _f,
        lockedUntil: _l,
        ...safeTeacherPatch
      } = teacherData;
      db.users[idx] = {
        ...db.users[idx],
        ...safeTeacherPatch,
        id: db.users[idx].id,
        role: db.users[idx].role,
        ...(assignedCourseIds !== undefined ? { assignedCourseIds } : {}),
        ...(assignedBatchIds !== undefined ? { assignedBatchIds } : {}),
        ...(assignedProgramIds !== undefined ? { assignedProgramIds } : {}),
        ...(assignedSubjectIds !== undefined ? { assignedSubjectIds } : {}),
        ...(assignedChapterIds !== undefined ? { assignedChapterIds } : {}),
        ...(derivedCourseNames !== undefined ? { assignedCourseNames: derivedCourseNames } : {}),
        ...(derivedBatchNames !== undefined ? { assignedBatchNames: derivedBatchNames } : {}),
        accountStatus: nextStatus,
        active: nextStatus === 'active'
      };
      savedTeacherId = db.users[idx].id;
      if (rawTeacherPassword && String(rawTeacherPassword).trim().length >= 6 && String(rawTeacherPassword).length <= 128) {
        db.passwords[db.users[idx].id] = hashPassword(String(rawTeacherPassword).trim());
      }
      if (!db.users[idx].active) {
        (db.sessions || []).forEach(s => {
          if (s.userId === db.users[idx].id && !s.revoked) {
            s.revoked = true;
            s.revokedReason = 'Faculty account deactivated';
          }
        });
      }
      addAuditLog({ req, action: 'TEACHER_UPDATED', entity: 'User', targetId: teacherData.id, details: `Updated teacher ${teacherData.name}` });
    } else {
      const id = 'user-teacher-' + Date.now();
      savedTeacherId = id;
      const nextStatus: AccountStatus =
        teacherData.accountStatus || (teacherData.active === false ? 'suspended' : 'active');
      const newTeacher: User = {
        id,
        name: teacherData.name,
        email: teacherData.email || `faculty.${Date.now()}@physicsforward.in`,
        phone: teacherData.phone || '8972263462',
        role: 'teacher',
        accountStatus: nextStatus,
        emailVerified: true,
        city: teacherData.city || 'Contai',
        school: teacherData.school || 'Physics Forward Academy',
        active: nextStatus === 'active',
        qualification: teacherData.qualification || 'M.Sc. Physics',
        experience: teacherData.experience || '5+ Years',
        bio: teacherData.bio || '',
        bioBn: teacherData.bioBn || '',
        assignedSubjectNames: teacherData.assignedSubjectNames || ['Physics'],
        assignedSubjectIds: assignedSubjectIds || [],
        assignedProgramIds: assignedProgramIds || [],
        assignedChapterIds: assignedChapterIds || [],
        assignedBatchIds: assignedBatchIds || [],
        assignedBatchNames: derivedBatchNames || [],
        assignedCourseIds: assignedCourseIds || [],
        assignedCourseNames: derivedCourseNames || [],
        permissions:
          Array.isArray(teacherData.permissions) && teacherData.permissions.length > 0
            ? teacherData.permissions
            : [...DEFAULT_ROLE_PERMISSIONS.teacher],
        teachingSchedule: teacherData.teachingSchedule || 'Evening sessions',
        enrolledCourseIds: [],
        createdAt: new Date().toISOString()
      };
      db.users.push(newTeacher);
      const initialTeacherPass =
        typeof teacherData.password === 'string' && teacherData.password.length >= 6
          ? teacherData.password.slice(0, 128)
          : crypto.randomBytes(18).toString('base64url');
      db.passwords[id] = hashPassword(initialTeacherPass);
      addAuditLog({ req, action: 'TEACHER_CREATED', entity: 'User', targetId: id, details: `Added faculty ${newTeacher.name}` });
    }

    // Keep Batch <-> Teacher and Course <-> Teacher reverse links consistent on assignment changes
    if (savedTeacherId && assignedBatchIds !== undefined) {
      db.batches.forEach(b => {
        const shouldBeAssigned = assignedBatchIds.includes(b.id);
        const existingTeacherIds = Array.isArray(b.teacherIds)
          ? [...b.teacherIds]
          : b.teacherId
          ? [b.teacherId]
          : [];
        if (shouldBeAssigned) {
          if (!existingTeacherIds.includes(savedTeacherId!)) existingTeacherIds.push(savedTeacherId!);
          b.teacherIds = existingTeacherIds;
          if (!b.teacherId) b.teacherId = savedTeacherId;
        } else {
          if (existingTeacherIds.includes(savedTeacherId!)) {
            b.teacherIds = existingTeacherIds.filter(tid => tid !== savedTeacherId);
          }
          if (b.teacherId === savedTeacherId) {
            b.teacherId = b.teacherIds?.[0];
          }
        }
      });
    }
    if (savedTeacherId && assignedCourseIds !== undefined) {
      db.courses.forEach(c => {
        if (c.assignedTeacherId === savedTeacherId && !assignedCourseIds.includes(c.id)) {
          c.assignedTeacherId = undefined;
        }
      });
    }

    saveDatabase(db);
    broadcastEvent('updated', 'teachers');
    broadcastEvent('updated', 'batches');
    res.json(db.users.filter(u => u.role === 'teacher' || u.role === 'super_admin').map(sanitizePublicUser));
  });

  app.delete('/api/teachers/:id', requirePermission('academic_structure', 'security_config'), (req: AuthedRequest, res) => {
    if (req.params.id === 'user-suman') {
      res.status(400).json({ error: 'Founder Super Admin cannot be deleted.' });
      return;
    }
    db.users = db.users.filter(u => u.id !== req.params.id);
    (db.sessions || []).forEach(s => {
      if (s.userId === req.params.id && !s.revoked) {
        s.revoked = true;
        s.revokedReason = 'Faculty deleted';
      }
    });
    addAuditLog({ req, action: 'TEACHER_DELETED', entity: 'User', targetId: req.params.id, details: `Deleted teacher ${req.params.id}` });
    saveDatabase(db);
    broadcastEvent('deleted', 'teachers');
    res.json(db.users.filter(u => u.role === 'teacher' || u.role === 'super_admin').map(sanitizePublicUser));
  });

  // Students
  app.get('/api/students', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    const allStudents = db.users.filter(u => u.role === 'student');
    if (req.authUser?.role === 'teacher') {
      res.json(allStudents.filter(st => canTeacherAccessStudent(req.authUser!, st)).map(sanitizePublicUser));
      return;
    }
    res.json(allStudents.map(sanitizePublicUser));
  });

  app.post('/api/students/:id/update', requireAuth, (req: AuthedRequest, res) => {
    const target = db.users.find(u => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Student not found' });
      return;
    }
    const isAuthorizedAdmin = isAdminRole(req.authUser!.role) && userHasPermission(req.authUser!, 'student_database');
    if (!isAuthorizedAdmin && req.authUser!.id !== target.id) {
      res.status(403).json({ error: 'Forbidden to modify another student profile.' });
      return;
    }

    const body = req.body || {};
    // Self-service whitelist: students can only edit safe profile attributes, never enrollments/roles/status
    if (typeof body.name === 'string' && body.name.trim()) target.name = body.name.trim().slice(0, 120);
    if (typeof body.phone === 'string' && body.phone.trim()) target.phone = body.phone.trim().slice(0, 32);
    if (typeof body.school === 'string') target.school = body.school.trim().slice(0, 160);
    if (typeof body.city === 'string') target.city = body.city.trim().slice(0, 100);
    if (typeof body.dob === 'string') target.dob = body.dob.trim().slice(0, 32);
    if (typeof body.avatar === 'string') target.avatar = body.avatar.trim().slice(0, 500);
    if (typeof body.boardId === 'string') target.boardId = body.boardId.trim();
    if (typeof body.classId === 'string') target.classId = body.classId.trim();
    if (typeof body.mediumId === 'string') target.mediumId = body.mediumId.trim();
    if (typeof body.preferredLanguage === 'string' && (db.localizationLanguages || []).some(l => l.code === body.preferredLanguage && l.active)) {
      target.preferredLanguage = body.preferredLanguage;
      target.languageUpdatedAt = new Date().toISOString();
    }
    if (typeof body.fallbackLanguage === 'string' && (db.localizationLanguages || []).some(l => l.code === body.fallbackLanguage && l.active)) {
      target.fallbackLanguage = body.fallbackLanguage;
    }

    // Admin-only academic & status fields
    if (isAuthorizedAdmin) {
      if (typeof body.email === 'string' && body.email.trim()) target.email = body.email.trim().toLowerCase();
      if (body.accountStatus) {
        target.accountStatus = body.accountStatus;
        target.active = body.accountStatus === 'active';
      } else if (body.active !== undefined) {
        target.active = Boolean(body.active);
        target.accountStatus = target.active ? 'active' : 'suspended';
      }
      if (Array.isArray(body.enrolledCourseIds)) {
        target.enrolledCourseIds = body.enrolledCourseIds.map((x: unknown) => String(x));
      }
      if (Array.isArray(body.enrolledProgramIds)) {
        target.enrolledProgramIds = body.enrolledProgramIds.map((x: unknown) => String(x));
      }
      if (typeof body.currentBatchId === 'string' || body.currentBatchId === undefined) {
        if (body.currentBatchId !== undefined) target.currentBatchId = body.currentBatchId;
      }
      if (typeof body.currentBatchName === 'string') {
        target.currentBatchName = body.currentBatchName;
      }
    }

    addAuditLog({ req, action: 'STUDENT_UPDATED', entity: 'User', targetId: target.id, details: `Updated profile: ${target.name}` });
    saveDatabase(db);
    broadcastEvent('updated', 'students');
    res.json(sanitizePublicUser(target));
  });

  app.get('/api/students/:id/details', requirePermission('student_database', 'academic_structure'), (req: AuthedRequest, res) => {
    const student = db.users.find(u => u.id === req.params.id && u.role === 'student');
    if (!student) {
      res.status(404).json({ error: 'Student not found' });
      return;
    }
    const canFinancial = userHasPermission(req.authUser!, 'financial_reports');
    const progress = db.studentProgress.find(p => p.studentId === student.id) || {
      studentId: student.id,
      completedLessonIds: [],
      completedRecordingIds: [],
      updatedAt: student.createdAt
    };
    const examAttempts = db.examAttempts.filter(a => a.studentId === student.id);
    const assignmentSubmissions = db.assignmentSubmissions.filter(s => s.studentId === student.id);
    const doubts = db.doubts.filter(d => d.studentId === student.id);
    const orders = canFinancial ? db.orders.filter(o => o.studentId === student.id) : null;
    res.json({
      student: sanitizePublicUser(student),
      progress,
      examAttempts,
      assignmentSubmissions,
      doubts,
      orders
    });
  });

  app.post('/api/students/:id/enroll', requirePermission('student_database', 'academic_structure'), (req: AuthedRequest, res) => {
    const { courseId, programId, batchId } = req.body;
    const target = db.users.find(u => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Student not found' });
      return;
    }
    if (courseId) {
      syncEnrollmentState({
        studentId: target.id,
        courseId,
        status: 'active',
        programId,
        batchId,
        updatedBy: req.authUser?.id
      });
    }
    if (programId) {
      target.enrolledProgramIds = target.enrolledProgramIds || [];
      if (!target.enrolledProgramIds.includes(programId)) {
        target.enrolledProgramIds.push(programId);
      }
    }
    if (batchId) {
      const batch = db.batches.find(b => b.id === batchId);
      if (batch) {
        if (target.currentBatchId !== batchId) {
          batch.enrolledCount = (batch.enrolledCount || 0) + 1;
        }
        target.currentBatchId = batch.id;
        target.currentBatchName = batch.name;
      }
    }
    addAuditLog({
      req,
      action: 'STUDENT_ENROLLED',
      entity: 'User',
      targetId: target.id,
      details: `Enrolled ${target.name} into ${courseId || programId || batchId}`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'students');
    res.json(sanitizePublicUser(target));
  });

  app.post('/api/students/:id/unenroll', requirePermission('student_database', 'academic_structure'), (req: AuthedRequest, res) => {
    const { courseId, programId, batchId } = req.body;
    const target = db.users.find(u => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Student not found' });
      return;
    }
    if (courseId) {
      syncEnrollmentState({
        studentId: target.id,
        courseId,
        status: 'cancelled',
        updatedBy: req.authUser?.id
      });
    }
    if (programId && target.enrolledProgramIds) {
      target.enrolledProgramIds = target.enrolledProgramIds.filter(id => id !== programId);
    }
    if (batchId && target.currentBatchId === batchId) {
      const batch = db.batches.find(b => b.id === batchId);
      if (batch && batch.enrolledCount > 0) batch.enrolledCount -= 1;
      target.currentBatchId = undefined;
      target.currentBatchName = undefined;
    }
    addAuditLog({
      req,
      action: 'STUDENT_UNENROLLED',
      entity: 'User',
      targetId: target.id,
      details: `Removed enrollment ${courseId || programId || batchId} for ${target.name}`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'students');
    res.json(sanitizePublicUser(target));
  });

  // Central Enrollment Lifecycle Endpoints
  app.get('/api/enrollments', requireAuth, (req: AuthedRequest, res) => {
    const isStaff = req.authUser!.role === 'teacher' || isAdminRole(req.authUser!.role);
    let list = Array.isArray(db.enrollments) ? [...db.enrollments] : [];
    if (!isStaff) {
      list = list.filter(e => e.studentId === req.authUser!.id);
    } else if (req.authUser!.role === 'teacher') {
      const scope = getTeacherAuthorizedScope(req.authUser!);
      list = list.filter(
        e => scope.courseIds.has(e.courseId) || (e.batchId ? scope.batchIds.has(e.batchId) : false)
      );
      if (req.query.studentId) list = list.filter(e => e.studentId === req.query.studentId);
      if (req.query.courseId) list = list.filter(e => e.courseId === req.query.courseId);
      if (req.query.status) list = list.filter(e => e.status === req.query.status);
    } else {
      if (req.query.studentId) list = list.filter(e => e.studentId === req.query.studentId);
      if (req.query.courseId) list = list.filter(e => e.courseId === req.query.courseId);
      if (req.query.status) list = list.filter(e => e.status === req.query.status);
    }
    res.json(list);
  });

  app.post(
    '/api/enrollments',
    requirePermission('student_database', 'academic_structure', 'financial_reports'),
    (req: AuthedRequest, res) => {
      const {
        studentId,
        courseId,
        status,
        batchId,
        startDate,
        endDate,
        expiresAt,
        notes,
        manualReason,
        source,
        capacityOverride
      } = req.body as {
        studentId: string;
        courseId: string;
        status?: EnrollmentStatus;
        batchId?: string;
        startDate?: string;
        endDate?: string;
        expiresAt?: string;
        notes?: string;
        manualReason?: string;
        source?: EnrollmentSource;
        capacityOverride?: boolean;
      };
      if (!studentId || !courseId) {
        res.status(400).json({ error: 'studentId and courseId are required.' });
        return;
      }
      const nextStatus: EnrollmentStatus = status || 'active';
      const reasonText = (manualReason || notes || '').trim();
      if (!reasonText) {
        res.status(400).json({ error: 'A clear reason (manualReason or notes) is required for manual enrollment changes.' });
        return;
      }

      if (batchId && (nextStatus === 'active' || nextStatus === 'completed')) {
        const batch = db.batches.find(b => b.id === batchId);
        if (batch && batch.capacity > 0) {
          const occupied = getBatchOccupancyCount(db, batch);
          const alreadyInBatch = (batch.studentIds || []).includes(studentId);
          if (occupied >= batch.capacity && !alreadyInBatch && !capacityOverride) {
            res.status(409).json({
              error: `Batch "${batch.name}" is at full capacity (${occupied}/${batch.capacity}). Enable capacity override with justification or add student to waitlist.`,
              code: 'BATCH_FULL',
              capacity: batch.capacity,
              occupied
            });
            return;
          }
        }
      }

      const enr = syncEnrollmentState({
        studentId,
        courseId,
        status: nextStatus,
        batchId,
        startDate,
        endDate: endDate || expiresAt,
        expiresAt: expiresAt || endDate,
        source: source || 'admin_manual',
        manualReason: reasonText,
        capacityOverride: Boolean(capacityOverride),
        notes: reasonText,
        updatedBy: req.authUser?.id
      });
      if (!enr) {
        res.status(404).json({ error: 'Student not found.' });
        return;
      }
      if (batchId && (nextStatus === 'active' || nextStatus === 'completed')) {
        addStudentToBatchRoster(db, batchId, studentId);
      } else if (batchId && (nextStatus === 'cancelled' || nextStatus === 'expired' || nextStatus === 'suspended')) {
        removeStudentFromBatchRoster(db, batchId, studentId);
      }

      if (nextStatus === 'active') {
        void emitPlatformNotificationEvent(db, {
          idempotencyKey: `enr-act:${enr.id}:${enr.updatedAt}`,
          type: 'enrollment',
          category: 'enrollment',
          eventType: batchId ? 'batch_assigned' : 'enrollment_confirmed',
          priority: 'important',
          title: `Enrollment Active: ${enr.courseTitle}`,
          titleBn: `ভর্তি সক্রিয় হয়েছে: ${enr.courseTitle}`,
          message: `Your enrollment for "${enr.courseTitle}"${enr.batchName ? ` (${enr.batchName})` : ''} is now active.`,
          messageBn: `"${enr.courseTitle}" কোর্সে আপনার ভর্তি এখন সক্রিয় হয়েছে।`,
          audience: { target: 'individual', targetId: enr.studentId, studentId: enr.studentId },
          deepLink: { section: 'courses', courseId: enr.courseId, batchId: enr.batchId },
          relatedEntityType: 'enrollment',
          relatedEntityId: enr.id,
          channels: ['in_app', 'web', 'push', 'email'],
          actorId: req.authUser?.id,
          actorName: req.authUser?.name
        });
      } else if (nextStatus === 'cancelled' || nextStatus === 'expired' || nextStatus === 'suspended') {
        void emitPlatformNotificationEvent(db, {
          idempotencyKey: `enr-cancel:${enr.id}:${enr.updatedAt}`,
          type: 'enrollment',
          category: 'enrollment',
          eventType: 'enrollment_cancelled',
          priority: 'important',
          title: `Enrollment ${nextStatus}: ${enr.courseTitle}`,
          titleBn: `ভর্তি স্থগিত/বাতিল (${nextStatus}): ${enr.courseTitle}`,
          message: `Your enrollment status for "${enr.courseTitle}" changed to ${nextStatus}. Reason: ${reasonText}`,
          messageBn: `"${enr.courseTitle}" কোর্সে আপনার ভর্তির অবস্থা ${nextStatus} হয়েছে।`,
          audience: { target: 'individual', targetId: enr.studentId, studentId: enr.studentId },
          deepLink: { section: 'payments', courseId: enr.courseId },
          relatedEntityType: 'enrollment',
          relatedEntityId: enr.id,
          channels: ['in_app', 'web', 'email'],
          actorId: req.authUser?.id,
          actorName: req.authUser?.name
        });
      }

      addAuditLog({
        req,
        action: capacityOverride ? 'ENROLLMENT_CAPACITY_OVERRIDE' : 'ENROLLMENT_SAVED',
        entity: 'Enrollment',
        targetId: enr.id,
        details: `Manual enrollment (${enr.source}): ${enr.studentName} -> ${enr.courseTitle} (${nextStatus}). Reason: ${reasonText}${capacityOverride ? ' [CAPACITY OVERRIDE]' : ''}`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'enrollments');
      broadcastEvent('updated', 'batches');
      broadcastEvent('updated', 'students');
      broadcastEvent('created', 'notifications');
      res.json({ success: true, enrollment: enr, enrollments: db.enrollments });
    }
  );

  app.post(
    '/api/enrollments/:id/status',
    requirePermission('student_database', 'academic_structure', 'financial_reports'),
    (req: AuthedRequest, res) => {
      const enr = (db.enrollments || []).find(e => e.id === req.params.id);
      if (!enr) {
        res.status(404).json({ error: 'Enrollment not found' });
        return;
      }
      const status = req.body?.status as EnrollmentStatus;
      if (!['active', 'pending', 'expired', 'cancelled', 'completed', 'suspended'].includes(status)) {
        res.status(400).json({ error: 'Invalid enrollment status.' });
        return;
      }
      const prev = enr.status;
      syncEnrollmentState({
        studentId: enr.studentId,
        courseId: enr.courseId,
        status,
        expiresAt: req.body?.expiresAt,
        notes: req.body?.notes,
        manualReason: req.body?.notes || enr.manualReason,
        updatedBy: req.authUser?.id
      });
      if (enr.batchId) {
        if (status === 'active' || status === 'completed') {
          addStudentToBatchRoster(db, enr.batchId, enr.studentId);
        } else {
          removeStudentFromBatchRoster(db, enr.batchId, enr.studentId);
        }
      }
      if (status !== prev && (status === 'active' || status === 'cancelled' || status === 'expired' || status === 'suspended')) {
        void emitPlatformNotificationEvent(db, {
          idempotencyKey: `enr-status:${enr.id}:${status}:${enr.updatedAt}`,
          type: 'enrollment',
          category: 'enrollment',
          eventType: status === 'active' ? 'course_access_activated' : 'enrollment_cancelled',
          priority: 'important',
          title: status === 'active' ? `Course Access Activated: ${enr.courseTitle}` : `Enrollment ${status}: ${enr.courseTitle}`,
          titleBn: status === 'active' ? `কোর্স অ্যাক্সেস সক্রিয় হয়েছে: ${enr.courseTitle}` : `ভর্তির অবস্থা ${status}: ${enr.courseTitle}`,
          message: `Enrollment status for "${enr.courseTitle}" updated from ${prev} to ${status}.`,
          messageBn: `"${enr.courseTitle}" কোর্সে আপনার ভর্তির অবস্থা ${status} হয়েছে।`,
          audience: { target: 'individual', targetId: enr.studentId, studentId: enr.studentId },
          deepLink: { section: status === 'active' ? 'courses' : 'payments', courseId: enr.courseId, batchId: enr.batchId },
          relatedEntityType: 'enrollment',
          relatedEntityId: enr.id,
          channels: ['in_app', 'web', 'email'],
          actorId: req.authUser?.id,
          actorName: req.authUser?.name
        });
      }
      addAuditLog({
        req,
        action: 'ENROLLMENT_STATUS_UPDATED',
        entity: 'Enrollment',
        targetId: enr.id,
        details: `Enrollment status changed from ${prev} to ${status}${req.body?.notes ? ` (${req.body.notes})` : ''}`,
        prevValueSummary: prev,
        newValueSummary: status
      });
      saveDatabase(db);
      broadcastEvent('updated', 'enrollments');
      broadcastEvent('updated', 'batches');
      broadcastEvent('updated', 'students');
      broadcastEvent('created', 'notifications');
      res.json({ success: true, enrollment: enr, enrollments: db.enrollments });
    }
  );

  // Courses & Complete Learning Content Management
  app.get('/api/courses', (req: AuthedRequest, res) => {
    const isAdmin = req.authUser && isAdminRole(req.authUser.role);
    const isTeacher = req.authUser?.role === 'teacher';
    const sorted = [...db.courses].sort((a, b) => (a.order || 999) - (b.order || 999));
    if (req.query.all === 'true' && isAdmin) {
      res.json(sorted);
      return;
    }
    if (req.query.all === 'true' && isTeacher && req.authUser) {
      const scope = getTeacherAuthorizedScope(req.authUser);
      res.json(sorted.filter(c => !c.archived && scope.courseIds.has(c.id)));
      return;
    }
    const visible = sorted
      .filter(c => {
        const pubStatus = c.publicationStatus || (c.archived ? 'archived' : c.published === false ? 'unpublished' : 'published');
        return !c.archived && c.published !== false && pubStatus === 'published';
      })
      .map(c => sanitizeCourseForCaller(c, req.authUser));
    res.json(visible);
  });

  app.get('/api/courses/:id', (req: AuthedRequest, res) => {
    const key = req.params.id;
    const norm = slugifyTitle(key);
    const course = db.courses.find(
      c => c.id === key || (c.slug && slugifyTitle(c.slug) === norm)
    );
    if (!course) {
      res.status(404).json({ error: 'Course not found' });
      return;
    }
    if (req.authUser && isAdminRole(req.authUser.role)) {
      res.json(course);
      return;
    }
    if (req.authUser?.role === 'teacher') {
      if (!teacherCanAccessScope(req.authUser, { courseId: course.id })) {
        res.status(403).json({ error: 'You are not assigned to this course.' });
        return;
      }
      res.json(course);
      return;
    }
    const pubStatus = course.publicationStatus || (course.archived ? 'archived' : course.published === false ? 'unpublished' : 'published');
    if (course.archived || pubStatus === 'archived') {
      res.status(410).json({ error: 'This course has been archived and is no longer active.', code: 'COURSE_ARCHIVED', archived: true });
      return;
    }
    if (pubStatus !== 'published' || course.published === false) {
      res.status(403).json({ error: 'This course is currently unpublished or in draft mode.' });
      return;
    }
    res.json(sanitizeCourseForCaller(course, req.authUser));
  });

  app.post('/api/courses', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    if (!teacherHasPermission(req.authUser!, 'course_manage') && !teacherHasPermission(req.authUser!, 'manage_authorized_lessons')) {
      res.status(403).json({ error: 'Missing course_manage permission.' });
      return;
    }
    const courseData = req.body;
    if (req.authUser!.role === 'teacher') {
      if (!courseData.id) {
        res.status(403).json({ error: 'Only administrators can create new courses.' });
        return;
      }
      if (!teacherCanAccessScope(req.authUser!, { courseId: courseData.id })) {
        res.status(403).json({ error: 'You are not assigned to modify this course.' });
        return;
      }
    }
    const now = new Date().toISOString();
    const idx = courseData.id ? db.courses.findIndex(c => c.id === courseData.id) : -1;
    const candidateSlug = slugifyTitle(
      courseData.slug || (idx !== -1 ? db.courses[idx].slug || courseData.title || db.courses[idx].title : courseData.title) || ''
    );
    if (candidateSlug) {
      const slugCollision = findSlugCollision(db, candidateSlug, 'course', courseData.id);
      if (slugCollision) {
        res.status(409).json({
          error: `Course slug "${candidateSlug}" is already in use by "${slugCollision.title}".`
        });
        return;
      }
    }
    const sanitizedSeo = courseData.seo !== undefined ? sanitizeSeoMeta(courseData.seo) : undefined;
    const requestedPubStatus: PublicationStatus =
      courseData.publicationStatus ||
      courseData.status ||
      (courseData.archived ? 'archived' : courseData.published === false ? 'unpublished' : 'published');

    if (idx !== -1) {
      recordRevision({
        entityType: 'course',
        entityId: db.courses[idx].id,
        label: `Before update (${db.courses[idx].title})`,
        snapshot: db.courses[idx] as unknown as Record<string, unknown>,
        user: req.authUser
      });
      const prevCourse = db.courses[idx];
      const prevSlug = slugifyTitle(prevCourse.slug || prevCourse.title || prevCourse.id);
      if (
        prevSlug &&
        candidateSlug &&
        candidateSlug !== prevSlug &&
        Boolean(sanitizedSeo?.autoRedirectOnSlugChange ?? prevCourse.seo?.autoRedirectOnSlugChange)
      ) {
        createAutoRedirectIfNeeded(
          db,
          `/courses/${prevSlug}`,
          `/courses/${candidateSlug}`,
          req.authUser?.id || 'admin',
          `Auto-redirect after Course slug change (${prevSlug} → ${candidateSlug})`
        );
      }
      const priceChanged =
        Number(courseData.price ?? prevCourse.price) !== Number(prevCourse.price) ||
        Number(courseData.originalPrice ?? prevCourse.originalPrice) !== Number(prevCourse.originalPrice) ||
        Boolean(courseData.isFree ?? prevCourse.isFree) !== Boolean(prevCourse.isFree);
      const revisionsCount = (db.revisions || []).filter(r => r.entityId === prevCourse.id).length;
      const { id: _ignoreId, createdAt: _ignoreCreatedAt, createdBy: _ignoreCreatedBy, revisionsCount: _ignoreRev, ...safeCoursePatch } = courseData;
      db.courses[idx] = {
        ...prevCourse,
        ...safeCoursePatch,
        id: prevCourse.id,
        slug: candidateSlug || prevCourse.slug || slugifyTitle(prevCourse.title || prevCourse.id),
        ...(sanitizedSeo ? { seo: { ...(prevCourse.seo || {}), ...sanitizedSeo } } : {}),
        publicationStatus: requestedPubStatus,
        status: requestedPubStatus,
        published: requestedPubStatus === 'published',
        archived: requestedPubStatus === 'archived',
        revisionsCount,
        updatedAt: now,
        updatedBy: req.authUser?.id
      };
      if (priceChanged) {
        recordPricingVersionForTarget(db, {
          targetType: 'course',
          targetId: db.courses[idx].id,
          patch: {
            basePrice: Number(db.courses[idx].originalPrice ?? db.courses[idx].price ?? 0),
            salePrice: Number(db.courses[idx].price ?? 0),
            isFree: Boolean(db.courses[idx].isFree || db.courses[idx].price === 0),
            pricingStatus: requestedPubStatus === 'published' ? 'active' : requestedPubStatus === 'archived' ? 'archived' : 'draft'
          },
          actorId: req.authUser?.id || 'admin',
          actorName: req.authUser?.name || 'Admin',
          reason: 'Updated via Course Management editor'
        });
      }
      addAuditLog({ req, action: 'COURSE_UPDATED', entity: 'Course', targetId: courseData.id, details: `Updated course ${courseData.title || db.courses[idx].title}` });
    } else {
      const cid = courseData.id || 'course-' + Date.now();
      const newCourse: Course = {
        ...courseData,
        id: cid,
        slug: candidateSlug || slugifyTitle(courseData.title || cid),
        ...(sanitizedSeo ? { seo: sanitizedSeo } : {}),
        order: courseData.order || db.courses.length + 1,
        syllabus: courseData.syllabus || [],
        rating: courseData.rating || 5.0,
        publicationStatus: requestedPubStatus,
        status: requestedPubStatus,
        published: requestedPubStatus === 'published',
        archived: requestedPubStatus === 'archived',
        displayOnWebsite: courseData.displayOnWebsite !== undefined ? courseData.displayOnWebsite : true,
        displayOnApp: courseData.displayOnApp !== undefined ? courseData.displayOnApp : true,
        enrollmentOpen: courseData.enrollmentOpen !== undefined ? courseData.enrollmentOpen : true,
        createdAt: now,
        updatedAt: now,
        createdBy: req.authUser?.id,
        updatedBy: req.authUser?.id
      };
      db.courses.unshift(newCourse);
      recordPricingVersionForTarget(db, {
        targetType: 'course',
        targetId: newCourse.id,
        patch: {
          basePrice: Number(newCourse.originalPrice ?? newCourse.price ?? 0),
          salePrice: Number(newCourse.price ?? 0),
          isFree: Boolean(newCourse.isFree || newCourse.price === 0),
          pricingStatus: requestedPubStatus === 'published' ? 'active' : requestedPubStatus === 'archived' ? 'archived' : 'draft'
        },
        actorId: req.authUser?.id || 'admin',
        actorName: req.authUser?.name || 'Admin',
        reason: 'Initial course pricing'
      });
      recordRevision({
        entityType: 'course',
        entityId: newCourse.id,
        label: `Initial creation (${newCourse.title})`,
        snapshot: newCourse as unknown as Record<string, unknown>,
        user: req.authUser
      });
      addAuditLog({ req, action: 'COURSE_CREATED', entity: 'Course', targetId: newCourse.id, details: `Created course ${newCourse.title}` });
    }
    invalidateCmsCache();
    saveDatabase(db);
    broadcastEvent('updated', 'courses');
    broadcastEvent('updated', 'cms');
    res.json([...db.courses].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.post('/api/courses/:id/workflow', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const course = db.courses.find(c => c.id === req.params.id);
    if (!course) {
      res.status(404).json({ error: 'Course not found' });
      return;
    }
    const status = req.body?.status as PublicationStatus;
    if (!['draft', 'published', 'unpublished', 'archived'].includes(status)) {
      res.status(400).json({ error: 'Invalid publicationStatus.' });
      return;
    }
    const prev = course.publicationStatus || course.status || 'published';
    recordRevision({
      entityType: 'course',
      entityId: course.id,
      label: `Workflow ${prev} → ${status}`,
      snapshot: course as unknown as Record<string, unknown>,
      user: req.authUser
    });
    course.publicationStatus = status;
    course.status = status;
    course.published = status === 'published';
    course.archived = status === 'archived';
    course.updatedAt = new Date().toISOString();
    course.updatedBy = req.authUser?.id;
    addAuditLog({
      req,
      action: 'COURSE_WORKFLOW_CHANGED',
      entity: 'Course',
      targetId: course.id,
      details: `${course.title}: ${prev} -> ${status}`,
      prevValueSummary: prev,
      newValueSummary: status
    });
    saveDatabase(db);
    broadcastEvent('updated', 'courses');
    res.json([...db.courses].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.post('/api/courses/bulk', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const { ids, action, programId } = req.body as {
      ids: string[];
      action: 'publish' | 'unpublish' | 'archive' | 'restore' | 'assign_program';
      programId?: string;
    };
    if (!Array.isArray(ids) || ids.length === 0) {
      res.status(400).json({ error: 'Course ids array is required.' });
      return;
    }
    const now = new Date().toISOString();
    let updatedCount = 0;
    ids.forEach(cid => {
      const c = db.courses.find(item => item.id === cid);
      if (!c) return;
      updatedCount++;
      recordRevision({
        entityType: 'course',
        entityId: c.id,
        label: `Before bulk ${action}`,
        snapshot: c as unknown as Record<string, unknown>,
        user: req.authUser
      });
      if (action === 'publish') {
        c.publicationStatus = 'published';
        c.status = 'published';
        c.published = true;
        c.archived = false;
      } else if (action === 'unpublish') {
        c.publicationStatus = 'unpublished';
        c.status = 'unpublished';
        c.published = false;
        c.archived = false;
      } else if (action === 'archive') {
        c.publicationStatus = 'archived';
        c.status = 'archived';
        c.published = false;
        c.archived = true;
      } else if (action === 'restore') {
        c.publicationStatus = 'draft';
        c.status = 'draft';
        c.published = false;
        c.archived = false;
      } else if (action === 'assign_program' && programId) {
        c.programId = programId;
      }
      c.updatedAt = now;
      c.updatedBy = req.authUser?.id;
    });
    addAuditLog({
      req,
      action: 'COURSES_BULK_ACTION',
      entity: 'Course',
      details: `Bulk ${action} on ${updatedCount} course(s)`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'courses');
    res.json([...db.courses].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.post('/api/courses/:id/chapters', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    const course = db.courses.find(c => c.id === req.params.id);
    if (!course) {
      res.status(404).json({ error: 'Course not found' });
      return;
    }
    if (!teacherCanAccessScope(req.authUser!, { courseId: course.id })) {
      res.status(403).json({ error: 'You are not assigned to this course.' });
      return;
    }
    recordRevision({
      entityType: 'course',
      entityId: course.id,
      label: `Chapter edit (${course.title})`,
      snapshot: course as unknown as Record<string, unknown>,
      user: req.authUser
    });
    const { action, chapter } = req.body as { action?: 'save' | 'delete'; chapter: Partial<Course['syllabus'][number]> };
    const now = new Date().toISOString();
    if (action === 'delete' && chapter?.id) {
      course.syllabus = (course.syllabus || [])
        .filter(ch => ch.id !== chapter.id)
        .map((ch, idx) => ({ ...ch, order: idx + 1 }));
    } else if (chapter) {
      const idx = chapter.id ? (course.syllabus || []).findIndex(ch => ch.id === chapter.id) : -1;
      if (idx !== -1) {
        course.syllabus[idx] = {
          ...course.syllabus[idx],
          ...chapter,
          updatedAt: now,
          updatedBy: req.authUser?.id
        };
      } else {
        course.syllabus = course.syllabus || [];
        course.syllabus.push({
          id: chapter.id || 'chap-' + Date.now(),
          title: chapter.title || 'New Chapter',
          titleBn: chapter.titleBn || chapter.title || 'নতুন অধ্যায়',
          description: chapter.description,
          descriptionBn: chapter.descriptionBn,
          thumbnailUrl: chapter.thumbnailUrl,
          estimatedMinutes: chapter.estimatedMinutes,
          publicationStatus: chapter.publicationStatus || 'published',
          order: course.syllabus.length + 1,
          lessons: chapter.lessons || [],
          createdBy: req.authUser?.id,
          createdAt: now,
          updatedAt: now
        });
      }
    }
    course.totalLessons = (course.syllabus || []).reduce((acc, ch) => acc + (ch.lessons?.length || 0), 0);
    course.updatedAt = now;
    course.updatedBy = req.authUser?.id;
    addAuditLog({ req, action: 'COURSE_CHAPTER_UPDATED', entity: 'Course', targetId: course.id, details: `Updated syllabus chapters for ${course.title}` });
    saveDatabase(db);
    broadcastEvent('updated', 'courses');
    res.json(course);
  });

  app.post('/api/courses/:id/chapters/reorder', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    const course = db.courses.find(c => c.id === req.params.id);
    if (!course) {
      res.status(404).json({ error: 'Course not found' });
      return;
    }
    if (!teacherCanAccessScope(req.authUser!, { courseId: course.id })) {
      res.status(403).json({ error: 'You are not assigned to this course.' });
      return;
    }
    const { chapterIds } = req.body as { chapterIds: string[] };
    if (Array.isArray(chapterIds)) {
      const map = new Map((course.syllabus || []).map(ch => [ch.id, ch]));
      const reordered = chapterIds
        .map((id, i) => {
          const ch = map.get(id);
          return ch ? { ...ch, order: i + 1 } : null;
        })
        .filter(Boolean) as Course['syllabus'];
      (course.syllabus || []).forEach(ch => {
        if (!chapterIds.includes(ch.id)) {
          reordered.push({ ...ch, order: reordered.length + 1 });
        }
      });
      course.syllabus = reordered;
      course.updatedAt = new Date().toISOString();
      saveDatabase(db);
      broadcastEvent('updated', 'courses');
    }
    res.json(course);
  });

  app.post('/api/courses/:id/lessons', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    const course = db.courses.find(c => c.id === req.params.id);
    if (!course) {
      res.status(404).json({ error: 'Course not found' });
      return;
    }
    if (!teacherCanAccessScope(req.authUser!, { courseId: course.id })) {
      res.status(403).json({ error: 'You are not assigned to this course.' });
      return;
    }
    const { chapterId, action, lesson, lessonIds } = req.body as {
      chapterId: string;
      action?: 'save' | 'delete' | 'reorder';
      lesson?: Partial<Course['syllabus'][number]['lessons'][number]>;
      lessonIds?: string[];
    };
    const chapter = (course.syllabus || []).find(ch => ch.id === chapterId);
    if (!chapter) {
      res.status(404).json({ error: 'Chapter not found' });
      return;
    }
    const now = new Date().toISOString();
    recordRevision({
      entityType: 'course',
      entityId: course.id,
      label: `Lesson update in ${chapter.title}`,
      snapshot: course as unknown as Record<string, unknown>,
      user: req.authUser
    });

    let addedLessonId: string | undefined;
    let addedLessonTitle: string | undefined;
    if (action === 'delete' && lesson?.id) {
      chapter.lessons = (chapter.lessons || []).filter(l => l.id !== lesson.id);
    } else if (action === 'reorder' && Array.isArray(lessonIds)) {
      const lMap = new Map((chapter.lessons || []).map(l => [l.id, l]));
      const reordered = lessonIds
        .map((id, idx) => {
          const item = lMap.get(id);
          return item ? { ...item, order: idx + 1 } : null;
        })
        .filter(Boolean) as typeof chapter.lessons;
      (chapter.lessons || []).forEach(l => {
        if (!lessonIds.includes(l.id)) reordered.push({ ...l, order: reordered.length + 1 });
      });
      chapter.lessons = reordered;
    } else if (lesson) {
      const lIdx = lesson.id ? (chapter.lessons || []).findIndex(l => l.id === lesson.id) : -1;
      if (lIdx !== -1) {
        chapter.lessons[lIdx] = {
          ...chapter.lessons[lIdx],
          ...lesson,
          chapterId: chapter.id,
          updatedAt: now
        };
      } else {
        chapter.lessons = chapter.lessons || [];
        const createdLes = {
          id: lesson.id || 'les-' + Date.now(),
          title: lesson.title || 'Untitled Lesson',
          titleBn: lesson.titleBn || lesson.title || 'নতুন পাঠ',
          duration: lesson.duration || '45 min',
          chapterId: chapter.id,
          teacherId: lesson.teacherId || req.authUser?.id,
          teacherName: lesson.teacherName || req.authUser?.name,
          publicationStatus: lesson.publicationStatus || 'published',
          order: chapter.lessons.length + 1,
          createdBy: req.authUser?.id,
          createdAt: now,
          updatedAt: now,
          ...lesson
        };
        chapter.lessons.push(createdLes);
        if (createdLes.publicationStatus === 'published' && course.published !== false && !course.archived) {
          addedLessonId = createdLes.id;
          addedLessonTitle = createdLes.title;
        }
      }
    }
    course.totalLessons = (course.syllabus || []).reduce((acc, ch) => acc + (ch.lessons?.length || 0), 0);
    course.updatedAt = now;
    course.updatedBy = req.authUser?.id;
    if (addedLessonId && addedLessonTitle) {
      void emitPlatformNotificationEvent(db, {
        idempotencyKey: `lesson-pub:${course.id}:${addedLessonId}`,
        type: 'material',
        category: 'academic',
        eventType: 'new_lesson',
        title: `New Lesson Added: ${addedLessonTitle}`,
        titleBn: `নতুন পাঠ যুক্ত হয়েছে: ${addedLessonTitle}`,
        message: `New lesson "${addedLessonTitle}" is now available in "${course.title}".`,
        messageBn: `"${course.titleBn || course.title}" কোর্সে নতুন পাঠ "${addedLessonTitle}" যুক্ত হয়েছে।`,
        audience: { target: 'course', targetId: course.id, courseId: course.id },
        deepLink: { section: 'courses', courseId: course.id, lessonId: addedLessonId },
        relatedEntityType: 'lesson',
        relatedEntityId: addedLessonId,
        channels: ['in_app', 'web', 'push'],
        actorId: req.authUser?.id,
        actorName: req.authUser?.name
      });
    }
    addAuditLog({ req, action: 'COURSE_LESSON_UPDATED', entity: 'Course', targetId: course.id, details: `Updated lesson in ${chapter.title}` });
    saveDatabase(db);
    broadcastEvent('updated', 'courses');
    if (addedLessonId) broadcastEvent('created', 'notifications');
    res.json(course);
  });

  app.post('/api/courses/:id/duplicate', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const source = db.courses.find(c => c.id === req.params.id);
    if (!source) {
      res.status(404).json({ error: 'Course not found' });
      return;
    }
    const copy: Course = {
      ...JSON.parse(JSON.stringify(source)),
      id: 'course-' + Date.now(),
      title: `${source.title} (Copy)`,
      titleBn: `${source.titleBn} (কপি)`,
      published: false,
      status: 'draft',
      publicationStatus: 'draft',
      archived: false,
      order: db.courses.length + 1
    };
    db.courses.unshift(copy);
    addAuditLog({ req, action: 'COURSE_DUPLICATED', entity: 'Course', targetId: copy.id, details: `Duplicated from ${source.title}` });
    saveDatabase(db);
    broadcastEvent('created', 'courses');
    res.json([...db.courses].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.post('/api/courses/toggle', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const { courseId } = req.body;
    const target = db.courses.find(c => c.id === courseId);
    if (target) {
      target.published = !target.published;
      const nextStatus: PublicationStatus = target.published ? 'published' : 'unpublished';
      target.status = nextStatus;
      target.publicationStatus = nextStatus;
      target.updatedAt = new Date().toISOString();
      target.updatedBy = req.authUser?.id;
      addAuditLog({ req, action: 'COURSE_STATUS_TOGGLED', entity: 'Course', targetId: target.id, details: `Course ${target.title} published=${target.published}` });
      saveDatabase(db);
      broadcastEvent('updated', 'courses');
    }
    res.json([...db.courses].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.post('/api/courses/archive', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const { courseId } = req.body;
    const target = db.courses.find(c => c.id === courseId);
    if (target) {
      target.archived = !target.archived;
      const nextStatus: PublicationStatus = target.archived ? 'archived' : target.published ? 'published' : 'draft';
      target.status = nextStatus;
      target.publicationStatus = nextStatus;
      target.updatedAt = new Date().toISOString();
      target.updatedBy = req.authUser?.id;
      addAuditLog({ req, action: 'COURSE_ARCHIVE_TOGGLED', entity: 'Course', targetId: target.id, details: `Course ${target.title} archived=${target.archived}` });
      saveDatabase(db);
      broadcastEvent('updated', 'courses');
    }
    res.json([...db.courses].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.post('/api/courses/reorder', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const { courseIds } = req.body;
    if (Array.isArray(courseIds)) {
      courseIds.forEach((id: string, index: number) => {
        const c = db.courses.find(item => item.id === id);
        if (c) c.order = index + 1;
      });
      addAuditLog({ req, action: 'COURSES_REORDERED', entity: 'Course', details: 'Reordered courses' });
      saveDatabase(db);
      broadcastEvent('updated', 'courses');
    }
    res.json([...db.courses].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.delete('/api/courses/:id', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const id = req.params.id;
    const batchesCount = db.batches.filter(b => b.courseId === id || (b.courseIds || []).includes(id)).length;
    const enrolledCount = db.users.filter(u => u.role === 'student' && (u.enrolledCourseIds || []).includes(id)).length;
    const examsCount = db.exams.filter(e => e.courseId === id).length;
    const dependencies = [
      ...(batchesCount > 0 ? [{ label: 'Batches', count: batchesCount }] : []),
      ...(enrolledCount > 0 ? [{ label: 'Enrolled Students', count: enrolledCount }] : []),
      ...(examsCount > 0 ? [{ label: 'Exams', count: examsCount }] : [])
    ];
    if (dependencies.length > 0 && req.query.force !== 'true') {
      res.status(409).json({
        error: 'Cannot delete course with active batches, enrolled students, or exams. Archive instead or confirm forced removal.',
        code: 'HAS_DEPENDENCIES',
        dependencies
      });
      return;
    }
    db.courses = db.courses.filter(c => c.id !== id);
    addAuditLog({ req, action: 'COURSE_DELETED', entity: 'Course', targetId: id, details: `Course deleted: ${id}${req.query.force === 'true' ? ' (forced)' : ''}` });
    saveDatabase(db);
    broadcastEvent('deleted', 'courses');
    res.json([...db.courses].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  // Batches
  const getSortedBatches = () =>
    [...db.batches].sort((a, b) => (a.order || 999) - (b.order || 999));

  app.get('/api/batches', (req: AuthedRequest, res) => {
    const sorted = getSortedBatches();
    if (req.authUser && isAdminRole(req.authUser.role)) {
      res.json(sorted);
      return;
    }
    if (req.authUser?.role === 'teacher') {
      const scope = getTeacherAuthorizedScope(req.authUser);
      res.json(sorted.filter(b => !b.archived && b.workflowStatus !== 'draft' && scope.batchIds.has(b.id)));
      return;
    }
    res.json(sorted.filter(b => !b.archived && b.workflowStatus !== 'draft'));
  });

  app.post('/api/batches', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const batchData = req.body;
    const now = new Date().toISOString();
    const resolvedTeacherIds: string[] = Array.isArray(batchData.teacherIds) && batchData.teacherIds.length > 0
      ? batchData.teacherIds
      : batchData.teacherId
      ? [batchData.teacherId]
      : [];
    const primaryTeacherId = resolvedTeacherIds[0] || batchData.teacherId;
    const primaryTeacherObj = primaryTeacherId ? db.users.find(u => u.id === primaryTeacherId) : undefined;
    const resolvedTeacherName =
      resolvedTeacherIds.length > 1
        ? resolvedTeacherIds
            .map(tid => db.users.find(u => u.id === tid)?.name)
            .filter(Boolean)
            .join(', ')
        : primaryTeacherObj?.name || batchData.teacherName || 'Faculty';
    const resolvedCourseIds: string[] = Array.isArray(batchData.courseIds) && batchData.courseIds.length > 0
      ? batchData.courseIds
      : batchData.courseId
      ? [batchData.courseId]
      : [];
    const primaryCourseId = resolvedCourseIds[0] || batchData.courseId;

    let savedBatch: Batch;
    const idx = batchData.id ? db.batches.findIndex(b => b.id === batchData.id) : -1;
    let batchPriceChanged = false;
    if (idx !== -1) {
      const prevBatch = db.batches[idx];
      batchPriceChanged =
        Number(batchData.price ?? prevBatch.price ?? 0) !== Number(prevBatch.price ?? 0) ||
        Number(batchData.originalPrice ?? prevBatch.originalPrice ?? 0) !== Number(prevBatch.originalPrice ?? 0) ||
        Boolean(batchData.isFree ?? prevBatch.isFree) !== Boolean(prevBatch.isFree);
      const { id: _ignoreId, createdAt: _ignoreCreatedAt, createdBy: _ignoreCreatedBy, ...safeBatchPatch } = batchData;
      const updated: Batch = {
        ...prevBatch,
        ...safeBatchPatch,
        id: prevBatch.id,
        teacherId: primaryTeacherId ?? prevBatch.teacherId,
        teacherIds: resolvedTeacherIds.length > 0 ? resolvedTeacherIds : prevBatch.teacherIds,
        teacherName: resolvedTeacherName || prevBatch.teacherName,
        courseId: primaryCourseId ?? prevBatch.courseId,
        courseIds: resolvedCourseIds.length > 0 ? resolvedCourseIds : prevBatch.courseIds,
        updatedAt: now
      };
      syncBatchWorkflowState(updated, batchData.workflowStatus, batchData.status, batchData.archived);
      if (Array.isArray(updated.studentIds)) {
        updated.enrolledCount = Math.max(updated.enrolledCount || 0, updated.studentIds.length);
      }
      db.batches[idx] = updated;
      savedBatch = updated;
    } else {
      batchPriceChanged = true;
      const studentIds = Array.isArray(batchData.studentIds) ? batchData.studentIds : [];
      const newBatch: Batch = {
        ...batchData,
        id: batchData.id || 'batch-' + Date.now(),
        teacherId: primaryTeacherId,
        teacherIds: resolvedTeacherIds,
        teacherName: resolvedTeacherName,
        courseId: primaryCourseId,
        courseIds: resolvedCourseIds,
        studentIds,
        enrolledCount: Math.max(Number(batchData.enrolledCount) || 0, studentIds.length),
        status: batchData.status || 'ongoing',
        workflowStatus: batchData.workflowStatus || (batchData.status === 'upcoming' ? 'published' : batchData.status === 'completed' ? 'completed' : 'active'),
        order: batchData.order || db.batches.length + 1,
        archived: batchData.archived ?? false,
        enrollmentOpen: batchData.enrollmentOpen ?? true,
        subjectIds: batchData.subjectIds || ['sub-phy'],
        createdAt: now,
        updatedAt: now
      };
      syncBatchWorkflowState(newBatch, batchData.workflowStatus, batchData.status, batchData.archived);
      db.batches.unshift(newBatch);
      savedBatch = newBatch;
    }

    if (batchPriceChanged) {
      const linkedCourse = db.courses.find(c => c.id === savedBatch.courseId);
      const effectivePrice = Number(savedBatch.price ?? linkedCourse?.price ?? 0);
      recordPricingVersionForTarget(db, {
        targetType: 'batch',
        targetId: savedBatch.id,
        patch: {
          basePrice: Number(savedBatch.originalPrice ?? effectivePrice),
          salePrice: effectivePrice,
          isFree: Boolean(savedBatch.isFree || effectivePrice === 0),
          pricingStatus: savedBatch.archived ? 'archived' : savedBatch.workflowStatus === 'draft' ? 'draft' : 'active'
        },
        actorId: req.authUser?.id || 'admin',
        actorName: req.authUser?.name || 'Admin',
        reason: idx !== -1 ? 'Updated via Batch editor' : 'Initial batch pricing'
      });
    }

    // Keep assigned teachers' assignedBatchIds synced
    if (savedBatch.teacherIds && savedBatch.teacherIds.length > 0) {
      savedBatch.teacherIds.forEach(tid => {
        const tch = db.users.find(u => u.id === tid);
        if (tch) {
          tch.assignedBatchIds = Array.from(new Set([...(tch.assignedBatchIds || []), savedBatch.id]));
          tch.assignedBatchNames = tch.assignedBatchIds.map(
            bid => db.batches.find(b => b.id === bid)?.name || bid
          );
        }
      });
    }

    addAuditLog({ req, action: 'BATCH_SAVED', entity: 'Batch', targetId: savedBatch.id, details: `Saved batch ${savedBatch.name} (${savedBatch.workflowStatus})` });
    saveDatabase(db);
    broadcastEvent('updated', 'batches');
    broadcastEvent('updated', 'teachers');
    res.json(getSortedBatches());
  });

  app.post('/api/batches/:id/workflow', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const batch = db.batches.find(b => b.id === req.params.id);
    if (!batch) {
      res.status(404).json({ error: 'Batch not found' });
      return;
    }
    const workflowStatus = req.body?.workflowStatus as BatchWorkflowStatus;
    if (!['draft', 'published', 'active', 'completed', 'archived'].includes(workflowStatus)) {
      res.status(400).json({ error: 'Invalid workflowStatus. Allowed: draft, published, active, completed, archived.' });
      return;
    }
    const prev = batch.workflowStatus || batch.status;
    syncBatchWorkflowState(batch, workflowStatus);
    batch.updatedAt = new Date().toISOString();
    addAuditLog({
      req,
      action: 'BATCH_WORKFLOW_CHANGED',
      entity: 'Batch',
      targetId: batch.id,
      details: `${batch.name}: ${prev} -> ${workflowStatus}`,
      prevValueSummary: String(prev),
      newValueSummary: workflowStatus
    });
    saveDatabase(db);
    broadcastEvent('updated', 'batches');
    res.json(getSortedBatches());
  });

  app.post('/api/batches/:id/students', requirePermission('academic_structure', 'student_database'), (req: AuthedRequest, res) => {
    const batch = db.batches.find(b => b.id === req.params.id);
    if (!batch) {
      res.status(404).json({ error: 'Batch not found' });
      return;
    }
    const { studentIds, action } = req.body as { studentIds?: string[]; action?: 'set' | 'add' | 'remove' };
    if (!Array.isArray(studentIds)) {
      res.status(400).json({ error: 'studentIds array is required.' });
      return;
    }
    const prevIds = new Set<string>(batch.studentIds || []);
    let nextIds: string[];
    if (action === 'add') {
      nextIds = Array.from(new Set([...prevIds, ...studentIds]));
    } else if (action === 'remove') {
      const removeSet = new Set(studentIds);
      nextIds = Array.from(prevIds).filter(id => !removeSet.has(id));
    } else {
      nextIds = Array.from(new Set(studentIds));
    }

    const nextSet = new Set(nextIds);
    const addedIds = nextIds.filter(id => !prevIds.has(id));
    const removedIds = Array.from(prevIds).filter(id => !nextSet.has(id));

    if (addedIds.length > 0 && batch.capacity > 0 && nextIds.length > batch.capacity) {
      res.status(409).json({
        error: `Batch "${batch.name}" capacity (${batch.capacity}) would be exceeded (${nextIds.length}). Increase capacity or use the waitlist.`
      });
      return;
    }

    addedIds.forEach(sid => {
      const st = db.users.find(u => u.id === sid && u.role === 'student');
      if (st) {
        st.currentBatchId = batch.id;
        st.currentBatchName = batch.name;
        const coursesToSync = Array.from(new Set([...(batch.courseIds || []), ...(batch.courseId ? [batch.courseId] : [])]));
        coursesToSync.forEach(cid => {
          syncEnrollmentState({
            studentId: st.id,
            courseId: cid,
            status: 'active',
            programId: batch.programId,
            batchId: batch.id,
            updatedBy: req.authUser?.id
          });
        });
      }
    });

    removedIds.forEach(sid => {
      const st = db.users.find(u => u.id === sid && u.role === 'student');
      if (st && st.currentBatchId === batch.id) {
        st.currentBatchId = undefined;
        st.currentBatchName = undefined;
      }
    });

    batch.studentIds = nextIds;
    batch.enrolledCount = Math.max(0, (batch.enrolledCount || 0) + addedIds.length - removedIds.length, nextIds.length);
    batch.updatedAt = new Date().toISOString();

    addAuditLog({
      req,
      action: 'BATCH_STUDENTS_UPDATED',
      entity: 'Batch',
      targetId: batch.id,
      details: `Updated roster for ${batch.name}: +${addedIds.length} / -${removedIds.length} (roster size ${nextIds.length})`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'batches');
    broadcastEvent('updated', 'students');
    broadcastEvent('updated', 'enrollments');
    res.json({ success: true, batch, batches: getSortedBatches() });
  });

  app.get('/api/batches/:id/overview', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    const batch = db.batches.find(b => b.id === req.params.id);
    if (!batch) {
      res.status(404).json({ error: 'Batch not found' });
      return;
    }
    if (!teacherCanAccessScope(req.authUser!, { batchId: batch.id })) {
      res.status(403).json({ error: 'You are not assigned to view this batch.' });
      return;
    }

    const linkedCourseIds = Array.from(
      new Set([...(batch.courseIds || []), ...(batch.courseId ? [batch.courseId] : [])])
    );
    const linkedCourses = db.courses.filter(c => linkedCourseIds.includes(c.id));
    const batchStudentIdSet = new Set<string>(batch.studentIds || []);
    const students = db.users
      .filter(
        u =>
          u.role === 'student' &&
          (u.currentBatchId === batch.id || batchStudentIdSet.has(u.id))
      )
      .map(sanitizePublicUser);
    const attendanceRecords = (db.attendance || [])
      .filter(a => a.batchId === batch.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    const liveClasses = db.liveClasses.filter(l => l.batchId === batch.id);
    const studyMaterials = db.studyMaterials.filter(
      m => !m.archived && (m.batchId === batch.id || (m.courseId && linkedCourseIds.includes(m.courseId)))
    );
    const assignments = db.assignments.filter(
      a => a.batchId === batch.id || (a.courseId && linkedCourseIds.includes(a.courseId))
    );
    const asgIds = new Set(assignments.map(a => a.id));
    const submissions = db.assignmentSubmissions.filter(s => asgIds.has(s.assignmentId));
    const exams = db.exams.filter(
      e => !e.archived && ((e.courseId && linkedCourseIds.includes(e.courseId)) || (batch.programId && e.programId === batch.programId))
    );
    const announcements = db.notifications.filter(
      n =>
        n.target === 'all' ||
        (n.target === 'batch' && n.targetId === batch.id) ||
        (n.target === 'course' && n.targetId && linkedCourseIds.includes(n.targetId))
    );

    res.json({
      batch,
      courses: linkedCourses,
      students,
      attendanceRecords,
      liveClasses,
      studyMaterials,
      assignments,
      submissions,
      exams,
      announcements
    });
  });

  app.post('/api/batches/:id/duplicate', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const source = db.batches.find(b => b.id === req.params.id);
    if (!source) {
      res.status(404).json({ error: 'Batch not found' });
      return;
    }
    const copy: Batch = {
      ...JSON.parse(JSON.stringify(source)),
      id: 'batch-' + Date.now(),
      name: `${source.name} (Copy)`,
      nameBn: `${source.nameBn || source.name} (কপি)`,
      status: 'upcoming',
      workflowStatus: 'draft',
      studentIds: [],
      enrolledCount: 0,
      archived: false,
      order: db.batches.length + 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    db.batches.unshift(copy);
    addAuditLog({ req, action: 'BATCH_DUPLICATED', entity: 'Batch', targetId: copy.id, details: `Duplicated batch from ${source.name}` });
    saveDatabase(db);
    broadcastEvent('created', 'batches');
    res.json(getSortedBatches());
  });

  app.post('/api/batches/toggle', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const { batchId } = req.body;
    const target = db.batches.find(b => b.id === batchId);
    if (target) {
      const nextStatus = target.status === 'ongoing' ? 'completed' : 'ongoing';
      syncBatchWorkflowState(target, nextStatus === 'ongoing' ? 'active' : 'completed', nextStatus, false);
      target.updatedAt = new Date().toISOString();
      addAuditLog({ req, action: 'BATCH_STATUS_TOGGLED', entity: 'Batch', targetId: target.id, details: `Batch ${target.name} status=${target.status}` });
      saveDatabase(db);
      broadcastEvent('updated', 'batches');
    }
    res.json(getSortedBatches());
  });

  app.post('/api/batches/archive', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const { batchId } = req.body;
    const target = db.batches.find(b => b.id === batchId);
    if (target) {
      const nextArchived = !target.archived;
      syncBatchWorkflowState(target, nextArchived ? 'archived' : 'published', undefined, nextArchived);
      target.updatedAt = new Date().toISOString();
      addAuditLog({ req, action: 'BATCH_ARCHIVE_TOGGLED', entity: 'Batch', targetId: target.id, details: `Batch ${target.name} archived=${target.archived}` });
      saveDatabase(db);
      broadcastEvent('updated', 'batches');
    }
    res.json(getSortedBatches());
  });

  app.post('/api/batches/reorder', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const { batchIds } = req.body;
    if (Array.isArray(batchIds)) {
      batchIds.forEach((id: string, index: number) => {
        const b = db.batches.find(item => item.id === id);
        if (b) b.order = index + 1;
      });
      addAuditLog({ req, action: 'BATCHES_REORDERED', entity: 'Batch', details: 'Reordered batches' });
      saveDatabase(db);
      broadcastEvent('updated', 'batches');
    }
    res.json(getSortedBatches());
  });

  app.delete('/api/batches/:id', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const id = req.params.id;
    const target = db.batches.find(b => b.id === id);
    const liveCount = db.liveClasses.filter(l => l.batchId === id).length;
    const studentsCount = db.users.filter(u => u.currentBatchId === id).length || target?.enrolledCount || 0;
    const dependencies = [
      ...(studentsCount > 0 ? [{ label: 'Students in Batch', count: studentsCount }] : []),
      ...(liveCount > 0 ? [{ label: 'Live Classes', count: liveCount }] : [])
    ];
    if (dependencies.length > 0 && req.query.force !== 'true') {
      res.status(409).json({
        error: 'Cannot delete batch while students or live classes are assigned. Archive instead or confirm forced removal.',
        code: 'HAS_DEPENDENCIES',
        dependencies
      });
      return;
    }
    db.batches = db.batches.filter(b => b.id !== id);
    addAuditLog({ req, action: 'BATCH_DELETED', entity: 'Batch', targetId: id, details: `Batch deleted: ${id}${req.query.force === 'true' ? ' (forced)' : ''}` });
    saveDatabase(db);
    broadcastEvent('deleted', 'batches');
    res.json(getSortedBatches());
  });

  // Live Classes (Server-Authoritative Lifecycle, Batch-Scoped Access, Signed Join, Rescheduling, Cancellation, Reminders & Providers)
  app.get('/api/live-classes', (req: AuthedRequest, res) => {
    const caller = req.authUser;
    const isAdmin = Boolean(caller && isAdminRole(caller.role));
    const isTeacher = caller?.role === 'teacher';
    const hiddenBatchIds = new Set(
      db.batches.filter(b => b.archived || b.workflowStatus === 'draft').map(b => b.id)
    );

    let list = db.liveClasses.filter(lc => {
      if (isAdmin) return true;
      if (isTeacher) {
        return (
          lc.teacherId === caller!.id ||
          (lc.additionalTeacherIds || []).includes(caller!.id) ||
          teacherCanAccessScope(caller!, {
            batchId: lc.batchId,
            courseId: lc.courseId,
            programId: lc.programId
          })
        );
      }
      if (lc.batchId && hiddenBatchIds.has(lc.batchId)) return false;
      if (caller) {
        return hasLiveClassAccess(caller, lc);
      }
      // Unauthenticated callers see non-draft, non-cancelled, non-archived public schedule cards (without private join links)
      const eff = computeEffectiveLifecycle(lc);
      return eff !== 'draft' && eff !== 'archived' && eff !== 'cancelled' && lc.publicationStatus !== 'draft';
    });

    const { status, batchId, courseId, programId, teacherId, date, chapter, q } = req.query;
    if (status && status !== 'all') {
      const st = String(status);
      list = list.filter(lc => {
        const eff = computeEffectiveLifecycle(lc);
        if (st === 'upcoming') return eff === 'published' || eff === 'scheduled' || eff === 'rescheduled';
        return eff === st;
      });
    }
    if (batchId && batchId !== 'all') list = list.filter(lc => lc.batchId === String(batchId));
    if (courseId && courseId !== 'all') list = list.filter(lc => lc.courseId === String(courseId));
    if (programId && programId !== 'all') list = list.filter(lc => lc.programId === String(programId));
    if (teacherId && teacherId !== 'all') list = list.filter(lc => lc.teacherId === String(teacherId));
    if (date) list = list.filter(lc => (lc.scheduledAt || '').startsWith(String(date)));
    if (chapter) {
      const chQ = String(chapter).toLowerCase();
      list = list.filter(lc => (lc.chapter || '').toLowerCase().includes(chQ));
    }
    if (q) {
      const needle = String(q).trim().toLowerCase();
      list = list.filter(
        lc =>
          (lc.title || '').toLowerCase().includes(needle) ||
          (lc.titleBn || '').toLowerCase().includes(needle) ||
          (lc.teacherName || '').toLowerCase().includes(needle) ||
          (lc.chapter || '').toLowerCase().includes(needle) ||
          (lc.topic || '').toLowerCase().includes(needle)
      );
    }

    const enriched = list.map(lc => enrichLiveClassForCaller(lc, caller));
    if (req.query.paginated === 'true') {
      const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '20'), 10) || 20));
      const start = (page - 1) * limit;
      res.json({
        items: enriched.slice(start, start + limit),
        total: enriched.length,
        page,
        totalPages: Math.max(1, Math.ceil(enriched.length / limit))
      });
      return;
    }
    res.json(enriched);
  });

  app.get('/api/live-classes/:id', (req: AuthedRequest, res) => {
    const lc = db.liveClasses.find(l => l.id === req.params.id);
    if (!lc) {
      res.status(404).json({ error: 'Live class not found.' });
      return;
    }
    if (!hasLiveClassAccess(req.authUser, lc)) {
      res.status(403).json({ error: 'Access denied. This live class belongs to another batch or course.' });
      return;
    }
    const enriched = enrichLiveClassForCaller(lc, req.authUser);
    const linkedRecordingRaw = lc.recordingId
      ? db.recordedClasses.find(r => r.id === lc.recordingId)
      : db.recordedClasses.find(r => r.liveClassId === lc.id);
    let recordingSummary: {
      available: boolean;
      status: string;
      id?: string;
      title?: string;
      durationMinutes?: number;
      accessible?: boolean;
      message?: string;
    } = { available: false, status: 'unavailable', message: 'Recording not available yet.' };

    if (linkedRecordingRaw) {
      const rStatus = linkedRecordingRaw.recordingStatus || 'published';
      const accessible = canAccessRecordedClass(req.authUser, linkedRecordingRaw);
      recordingSummary = {
        available: rStatus === 'published' && accessible,
        status: rStatus,
        id: linkedRecordingRaw.id,
        title: linkedRecordingRaw.title,
        durationMinutes: linkedRecordingRaw.durationMinutes,
        accessible,
        message:
          rStatus === 'processing'
            ? 'Recording is currently processing and will be published soon.'
            : rStatus === 'failed'
            ? linkedRecordingRaw.processingError || 'Recording processing failed.'
            : rStatus !== 'published'
            ? 'Recording is pending review before publication.'
            : undefined
      };
    }

    let myAttendanceStatus: AttendanceStatus | null = null;
    if (req.authUser) {
      const attRec = db.attendance.find(a => a.liveClassId === lc.id || (lc.batchId && a.batchId === lc.batchId && (lc.scheduledAt || '').startsWith(a.date)));
      const entry = attRec?.entries.find(e => e.studentId === req.authUser!.id);
      if (entry) myAttendanceStatus = entry.status;
    }

    res.json({
      liveClass: enriched,
      recording: recordingSummary,
      myAttendanceStatus
    });
  });

  app.post('/api/live-classes/check-conflicts', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    const { id, teacherId, batchId, courseId, scheduledAt, durationMinutes } = req.body as {
      id?: string;
      teacherId?: string;
      batchId?: string;
      courseId?: string;
      scheduledAt?: string;
      durationMinutes?: number;
    };
    if (!scheduledAt) {
      res.json({ warnings: [] });
      return;
    }
    const warnings = detectLiveClassConflicts(
      { id, teacherId, batchId, courseId, scheduledAt, durationMinutes },
      id
    );
    res.json({ warnings });
  });

  app.post('/api/live-classes', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    if (
      !teacherHasPermission(req.authUser!, 'live_classes') &&
      !teacherHasPermission(req.authUser!, 'manage_assigned_live_classes')
    ) {
      res.status(403).json({ error: 'Missing live_classes permission.' });
      return;
    }
    const data = req.body;
    const matchedBatch = data.batchId ? db.batches.find(b => b.id === data.batchId) : undefined;
    const resolvedCourseId = data.courseId || matchedBatch?.courseId;
    if (!teacherCanAccessScope(req.authUser!, { batchId: data.batchId, courseId: resolvedCourseId })) {
      res.status(403).json({ error: 'You are not assigned to this batch or course.' });
      return;
    }
    if (data.meetUrl) {
      const isValidUrl = LiveClassProviderAdapter.validateJoinUrl(String(data.meetUrl));
      if (!isValidUrl) {
        res.status(400).json({ error: 'Invalid meeting join URL (must be http:// or https://)' });
        return;
      }
    }
    const now = new Date().toISOString();
    const resolvedProgramId = data.programId || matchedBatch?.programId;
    const startIso = data.scheduledStartTime || data.scheduledAt || now;
    const startMs = new Date(startIso).getTime();
    const durMins = Number(data.durationMinutes) || 90;
    const endIso =
      data.scheduledEndTime ||
      (Number.isNaN(startMs) ? now : new Date(startMs + durMins * 60000).toISOString());

    const idx = data.id ? db.liveClasses.findIndex(l => l.id === data.id) : -1;
    if (idx !== -1) {
      const prev = db.liveClasses[idx];
      const nextLifecycle =
        data.lifecycleStatus ||
        (data.status === 'live'
          ? 'live'
          : data.status === 'completed'
          ? 'completed'
          : prev.lifecycleStatus || 'published');
      const nextPub: PublicationStatus =
        data.publicationStatus || (nextLifecycle === 'draft' ? 'draft' : nextLifecycle === 'archived' ? 'archived' : 'published');
      const historyEntry = {
        action: 'UPDATED',
        actorId: req.authUser?.id,
        actorName: req.authUser?.name || 'Staff',
        timestamp: now,
        details: `Updated class details (${nextLifecycle})`
      };
      const { id: _ignoreId, createdAt: _ignoreCreatedAt, createdBy: _ignoreCreatedBy, history: _ignoreHistory, ...safeLivePatch } = data;
      db.liveClasses[idx] = {
        ...prev,
        ...safeLivePatch,
        id: prev.id,
        courseId: resolvedCourseId || prev.courseId,
        programId: resolvedProgramId || prev.programId,
        teacherId: data.teacherId || prev.teacherId || req.authUser?.id,
        scheduledAt: startIso,
        scheduledStartTime: startIso,
        scheduledEndTime: endIso,
        durationMinutes: durMins,
        timezone: data.timezone || prev.timezone || 'Asia/Kolkata',
        lifecycleStatus: nextLifecycle,
        publicationStatus: nextPub,
        recordingAvailable: Boolean(data.recordingUrl || data.recordingAvailable || prev.recordingUrl),
        history: [...(prev.history || []), historyEntry].slice(-25),
        updatedAt: now,
        updatedBy: req.authUser?.id
      };
      addAuditLog({
        req,
        action: 'LIVE_CLASS_UPDATED',
        entity: 'LiveClass',
        targetId: data.id,
        prevValueSummary: `${prev.title} (${prev.lifecycleStatus || prev.status})`,
        newValueSummary: `${db.liveClasses[idx].title} (${nextLifecycle})`,
        details: `Updated live class ${db.liveClasses[idx].title}`
      });
    } else {
      const nextLifecycle =
        data.lifecycleStatus ||
        (data.status === 'live' ? 'live' : data.status === 'completed' ? 'completed' : 'published');
      const nextPub: PublicationStatus =
        data.publicationStatus || (nextLifecycle === 'draft' ? 'draft' : 'published');
      const newLive: LiveClass = {
        ...data,
        courseId: resolvedCourseId,
        programId: resolvedProgramId,
        teacherId: data.teacherId || req.authUser?.id,
        teacherName: data.teacherName || req.authUser?.name || 'Faculty',
        provider: data.provider || 'google_meet',
        id: data.id || 'live-' + Date.now(),
        scheduledAt: startIso,
        scheduledStartTime: startIso,
        scheduledEndTime: endIso,
        durationMinutes: durMins,
        timezone: data.timezone || 'Asia/Kolkata',
        joinWindowMinutesBefore: Number(data.joinWindowMinutesBefore) || 15,
        attendanceEnabled: data.attendanceEnabled !== false,
        status: nextLifecycle === 'live' ? 'live' : nextLifecycle === 'completed' ? 'completed' : 'upcoming',
        lifecycleStatus: nextLifecycle,
        publicationStatus: nextPub,
        visibility: data.visibility || 'enrolled',
        recordingAvailable: Boolean(data.recordingUrl || data.recordingAvailable),
        history: [
          {
            action: nextPub === 'published' ? 'SCHEDULED_AND_PUBLISHED' : 'CREATED_DRAFT',
            actorId: req.authUser?.id,
            actorName: req.authUser?.name || 'Staff',
            timestamp: now,
            details: `Class created (${nextLifecycle}) in ${data.timezone || 'Asia/Kolkata'}`
          }
        ],
        createdBy: req.authUser?.id,
        createdAt: now,
        updatedAt: now,
        updatedBy: req.authUser?.id
      };
      db.liveClasses.unshift(newLive);
      addAuditLog({
        req,
        action: nextPub === 'published' ? 'LIVE_CLASS_PUBLISHED' : 'LIVE_CLASS_CREATED',
        entity: 'LiveClass',
        targetId: newLive.id,
        newValueSummary: `${newLive.title} @ ${startIso}`,
        details: `Scheduled live class: ${newLive.title}`
      });

      if (nextPub === 'published') {
        void emitPlatformNotificationEvent(db, {
          idempotencyKey: `live-sched:${newLive.id}`,
          type: 'live',
          category: 'live_class',
          eventType: 'live_class_scheduled',
          priority: 'normal',
          title: `Live Class Scheduled: ${newLive.title}`,
          titleBn: `নতুন লাইভ ক্লাস নির্ধারিত হয়েছে: ${newLive.titleBn || newLive.title}`,
          message: `${newLive.teacherName} scheduled "${newLive.title}" (${newLive.chapter || 'Live Session'}).`,
          messageBn: `শিক্ষক ${newLive.teacherName} "${newLive.titleBn || newLive.title}" লাইভ ক্লাস নির্ধারণ করেছেন।`,
          audience: {
            target: newLive.batchId ? 'batch' : newLive.courseId ? 'course' : 'all',
            targetId: newLive.batchId || newLive.courseId,
            batchId: newLive.batchId,
            courseId: newLive.courseId
          },
          deepLink: { section: 'live', liveClassId: newLive.id, courseId: newLive.courseId, batchId: newLive.batchId },
          relatedEntityType: 'live_class',
          relatedEntityId: newLive.id,
          channels: ['in_app', 'web', 'push'],
          actorId: req.authUser?.id,
          actorName: req.authUser?.name
        });
      }
    }
    saveDatabase(db);
    broadcastEvent('updated', 'live-classes');
    broadcastEvent('created', 'notifications');
    res.json(db.liveClasses.map(lc => enrichLiveClassForCaller(lc, req.authUser)));
  });

  app.post('/api/live-classes/:id/lifecycle', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    if (
      !teacherHasPermission(req.authUser!, 'live_classes') &&
      !teacherHasPermission(req.authUser!, 'manage_assigned_live_classes')
    ) {
      res.status(403).json({ error: 'Missing live_classes permission.' });
      return;
    }
    const lc = db.liveClasses.find(l => l.id === req.params.id);
    if (!lc) {
      res.status(404).json({ error: 'Live class not found.' });
      return;
    }
    if (!teacherCanAccessScope(req.authUser!, { batchId: lc.batchId, courseId: lc.courseId, programId: lc.programId })) {
      res.status(403).json({ error: 'You are not assigned to manage this live class.' });
      return;
    }

    const { action, scheduledAt, durationMinutes, meetUrl, reason, classNotes, classNotesBn, timezone } = req.body as {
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
    };

    const now = new Date().toISOString();
    const prevState = lc.lifecycleStatus || lc.status;

    if (action === 'duplicate') {
      const clone: LiveClass = {
        ...lc,
        id: 'live-' + Date.now(),
        title: `${lc.title} (Copy)`,
        titleBn: `${lc.titleBn || lc.title} (কপি)`,
        status: 'upcoming',
        lifecycleStatus: 'draft',
        publicationStatus: 'draft',
        recordingAvailable: false,
        recordingUrl: undefined,
        recordingId: undefined,
        rescheduleCount: 0,
        cancelledAt: undefined,
        cancelledReason: undefined,
        history: [
          {
            action: 'DUPLICATED',
            actorId: req.authUser?.id,
            actorName: req.authUser?.name || 'Staff',
            timestamp: now,
            details: `Duplicated from ${lc.id}`
          }
        ],
        createdBy: req.authUser?.id,
        createdAt: now,
        updatedAt: now,
        updatedBy: req.authUser?.id
      };
      db.liveClasses.unshift(clone);
      addAuditLog({
        req,
        action: 'LIVE_CLASS_DUPLICATED',
        entity: 'LiveClass',
        targetId: clone.id,
        details: `Duplicated live class from ${lc.id}`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'live-classes');
      res.json({ success: true, liveClass: enrichLiveClassForCaller(clone, req.authUser), liveClasses: db.liveClasses.map(x => enrichLiveClassForCaller(x, req.authUser)) });
      return;
    }

    if (action === 'publish') {
      lc.lifecycleStatus = 'published';
      lc.publicationStatus = 'published';
      lc.status = 'upcoming';
      void emitPlatformNotificationEvent(db, {
        idempotencyKey: `live-pub:${lc.id}`,
        type: 'live',
        category: 'live_class',
        eventType: 'live_class_scheduled',
        title: `Live Class Published: ${lc.title}`,
        titleBn: `লাইভ ক্লাস প্রকাশিত হয়েছে: ${lc.titleBn || lc.title}`,
        message: `${lc.teacherName} scheduled "${lc.title}". Enable a reminder so you don't miss it.`,
        messageBn: `${lc.teacherName} "${lc.titleBn || lc.title}" লাইভ ক্লাস প্রকাশ করেছেন।`,
        audience: {
          target: lc.batchId ? 'batch' : lc.courseId ? 'course' : 'all',
          targetId: lc.batchId || lc.courseId,
          batchId: lc.batchId,
          courseId: lc.courseId
        },
        deepLink: { section: 'live', liveClassId: lc.id, courseId: lc.courseId, batchId: lc.batchId },
        relatedEntityType: 'live_class',
        relatedEntityId: lc.id,
        channels: ['in_app', 'web', 'push'],
        actorId: req.authUser?.id,
        actorName: req.authUser?.name
      });
    } else if (action === 'unpublish') {
      lc.lifecycleStatus = 'draft';
      lc.publicationStatus = 'unpublished';
    } else if (action === 'start') {
      if (!LiveClassProviderAdapter.validateJoinUrl(lc.meetUrl)) {
        res.status(400).json({ error: 'Cannot start live class without a valid provider join URL.' });
        return;
      }
      lc.lifecycleStatus = 'live';
      lc.publicationStatus = 'published';
      lc.status = 'live';
      void emitPlatformNotificationEvent(db, {
        idempotencyKey: `live-start:${lc.id}:${lc.scheduledAt}`,
        type: 'live',
        category: 'live_class',
        eventType: 'live_class_starting_soon',
        priority: 'important',
        title: `Class Starting Now: ${lc.title}`,
        titleBn: `এখনই লাইভ ক্লাস শুরু হয়েছে: ${lc.titleBn || lc.title}`,
        message: `Join ${lc.teacherName}'s live session now.`,
        messageBn: `শিক্ষক ${lc.teacherName}-এর লাইভ সেশনে এখনই যোগ দিন।`,
        audience: {
          target: lc.batchId ? 'batch' : lc.courseId ? 'course' : 'all',
          targetId: lc.batchId || lc.courseId,
          batchId: lc.batchId,
          courseId: lc.courseId
        },
        deepLink: { section: 'live', liveClassId: lc.id, courseId: lc.courseId, batchId: lc.batchId },
        relatedEntityType: 'live_class',
        relatedEntityId: lc.id,
        channels: ['in_app', 'web', 'push'],
        actorId: req.authUser?.id,
        actorName: req.authUser?.name
      });
    } else if (action === 'complete') {
      lc.lifecycleStatus = 'completed';
      lc.status = 'completed';
    } else if (action === 'archive') {
      lc.lifecycleStatus = 'archived';
      lc.publicationStatus = 'archived';
      lc.status = 'completed';
      cancelRemindersForEntity(db, 'live_class', lc.id);
    } else if (action === 'cancel') {
      lc.lifecycleStatus = 'cancelled';
      lc.cancelledAt = now;
      lc.cancelledReason = reason?.trim() || 'Cancelled by faculty/administrator';
      lc.status = 'completed';
      // Disable pending future reminders for this class & suppress reminder queue
      db.liveReminders = (db.liveReminders || []).map(r =>
        r.liveClassId === lc.id ? { ...r, enabled: false, updatedAt: now } : r
      );
      cancelRemindersForEntity(db, 'live_class', lc.id);
      void emitPlatformNotificationEvent(db, {
        idempotencyKey: `live-cancel:${lc.id}:${now}`,
        type: 'live',
        category: 'live_class',
        eventType: 'live_class_cancelled',
        priority: 'important',
        title: `Class Cancelled: ${lc.title}`,
        titleBn: `লাইভ ক্লাস বাতিল হয়েছে: ${lc.titleBn || lc.title}`,
        message: `Session cancelled. ${lc.cancelledReason}`,
        messageBn: `"${lc.titleBn || lc.title}" ক্লাসটি বাতিল করা হয়েছে। কারণ: ${lc.cancelledReason}`,
        audience: {
          target: lc.batchId ? 'batch' : lc.courseId ? 'course' : 'all',
          targetId: lc.batchId || lc.courseId,
          batchId: lc.batchId,
          courseId: lc.courseId
        },
        deepLink: { section: 'live', liveClassId: lc.id, courseId: lc.courseId, batchId: lc.batchId },
        relatedEntityType: 'live_class',
        relatedEntityId: lc.id,
        channels: ['in_app', 'web', 'push', 'email'],
        actorId: req.authUser?.id,
        actorName: req.authUser?.name
      });
    } else if (action === 'reschedule') {
      if (!scheduledAt) {
        res.status(400).json({ error: 'New scheduledAt timestamp is required to reschedule.' });
        return;
      }
      if (meetUrl) {
        if (!LiveClassProviderAdapter.validateJoinUrl(meetUrl)) {
          res.status(400).json({ error: 'Invalid new meeting join URL.' });
          return;
        }
        lc.meetUrl = meetUrl;
      }
      const nextStartMs = new Date(scheduledAt).getTime();
      if (Number.isNaN(nextStartMs)) {
        res.status(400).json({ error: 'Invalid scheduledAt date format.' });
        return;
      }
      const nextDur = durationMinutes ? Number(durationMinutes) : lc.durationMinutes || 60;
      lc.rescheduledFrom = lc.scheduledStartTime || lc.scheduledAt;
      lc.rescheduledAt = now;
      lc.rescheduleCount = (lc.rescheduleCount || 0) + 1;
      lc.scheduledAt = new Date(nextStartMs).toISOString();
      lc.scheduledStartTime = lc.scheduledAt;
      lc.scheduledEndTime = new Date(nextStartMs + nextDur * 60000).toISOString();
      lc.durationMinutes = nextDur;
      if (timezone) lc.timezone = timezone;
      lc.lifecycleStatus = 'rescheduled';
      lc.publicationStatus = 'published';
      lc.status = 'upcoming';
      // Sync reminder notifiedAt reset so students get reminded for new time
      db.liveReminders = (db.liveReminders || []).map(r =>
        r.liveClassId === lc.id ? { ...r, notifiedAt: undefined, updatedAt: now } : r
      );
      cancelRemindersForEntity(db, 'live_class', lc.id);
      void emitPlatformNotificationEvent(db, {
        idempotencyKey: `live-resched:${lc.id}:${lc.rescheduleCount}`,
        type: 'live',
        category: 'live_class',
        eventType: 'live_class_rescheduled',
        priority: 'important',
        title: `Class Rescheduled: ${lc.title}`,
        titleBn: `লাইভ ক্লাসের সময় পরিবর্তিত হয়েছে: ${lc.titleBn || lc.title}`,
        message: `New time: ${new Date(lc.scheduledAt).toLocaleString()} (${lc.timezone || 'Asia/Kolkata'}).`,
        messageBn: `"${lc.titleBn || lc.title}" ক্লাসটি নতুন সময়ে পুনঃনির্ধারিত হয়েছে: ${new Date(lc.scheduledAt).toLocaleString()}।`,
        audience: {
          target: lc.batchId ? 'batch' : lc.courseId ? 'course' : 'all',
          targetId: lc.batchId || lc.courseId,
          batchId: lc.batchId,
          courseId: lc.courseId
        },
        deepLink: { section: 'live', liveClassId: lc.id, courseId: lc.courseId, batchId: lc.batchId },
        relatedEntityType: 'live_class',
        relatedEntityId: lc.id,
        channels: ['in_app', 'web', 'push'],
        actorId: req.authUser?.id,
        actorName: req.authUser?.name
      });
    } else if (action === 'update_notes') {
      if (classNotes !== undefined) lc.classNotes = classNotes;
      if (classNotesBn !== undefined) lc.classNotesBn = classNotesBn;
    }

    lc.updatedAt = now;
    lc.updatedBy = req.authUser?.id;
    lc.history = [
      ...(lc.history || []),
      {
        action: action.toUpperCase(),
        actorId: req.authUser?.id,
        actorName: req.authUser?.name || 'Staff',
        timestamp: now,
        details:
          action === 'reschedule'
            ? `Rescheduled from ${lc.rescheduledFrom} to ${lc.scheduledAt}`
            : action === 'cancel'
            ? `Cancelled: ${lc.cancelledReason}`
            : `Transitioned ${prevState} -> ${lc.lifecycleStatus}`
      }
    ].slice(-25);

    addAuditLog({
      req,
      action: `LIVE_CLASS_${action.toUpperCase()}`,
      entity: 'LiveClass',
      targetId: lc.id,
      prevValueSummary: String(prevState),
      newValueSummary: String(lc.lifecycleStatus),
      details: `Live class ${lc.title}: ${action}`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'live-classes');
    broadcastEvent('created', 'notifications');
    res.json({
      success: true,
      liveClass: enrichLiveClassForCaller(lc, req.authUser),
      liveClasses: db.liveClasses.map(x => enrichLiveClassForCaller(x, req.authUser))
    });
  });

  app.post('/api/live-classes/:id/join', requireAuth, (req: AuthedRequest, res) => {
    const lc = db.liveClasses.find(l => l.id === req.params.id);
    if (!lc) {
      res.status(404).json({ error: 'Live class not found.' });
      return;
    }
    if (!hasLiveClassAccess(req.authUser, lc)) {
      addAuditLog({
        req,
        action: 'LIVE_CLASS_JOIN_DENIED',
        entity: 'LiveClass',
        targetId: lc.id,
        status: 'failed',
        details: `Unauthorized live class join attempt by ${req.authUser?.email || req.authUser?.id}`
      });
      saveDatabase(db);
      res.status(403).json({ error: 'You are not authorized to join this live class.' });
      return;
    }
    const joinStatus = computeJoinWindow(req.authUser, lc);
    if (!joinStatus.canJoinNow) {
      res.status(409).json({ error: joinStatus.reason || 'Live class is not joinable right now.' });
      return;
    }
    const joinToken = signProtectedAssetToken({
      assetId: `live:${lc.id}`,
      userId: req.authUser!.id,
      ttlMs: 1000 * 60 * 30
    });
    addAuditLog({
      req,
      action: 'LIVE_CLASS_JOINED',
      entity: 'LiveClass',
      targetId: lc.id,
      details: `Issued verified join session for ${lc.title}`
    });
    saveDatabase(db);
    res.json({
      success: true,
      joinUrl: lc.meetUrl,
      passcode: lc.meetingPasscode || undefined,
      provider: lc.provider || 'google_meet',
      providerClassId: lc.providerClassId || undefined,
      joinNotes: lc.joinNotes || undefined,
      accessToken: joinToken,
      expiresInSeconds: 1800,
      liveClass: enrichLiveClassForCaller(lc, req.authUser)
    });
  });

  // Centralized Reminders (Synced Across Website & Mobile App)
  app.get('/api/live-reminders', requireAuth, (req: AuthedRequest, res) => {
    const list = (db.liveReminders || []).filter(r => r.studentId === req.authUser!.id);
    res.json(list);
  });

  app.post('/api/live-classes/:id/reminder', requireAuth, (req: AuthedRequest, res) => {
    const lc = db.liveClasses.find(l => l.id === req.params.id);
    if (!lc) {
      res.status(404).json({ error: 'Live class not found.' });
      return;
    }
    if (!hasLiveClassAccess(req.authUser, lc)) {
      res.status(403).json({ error: 'You are not enrolled in this batch or course.' });
      return;
    }
    const eff = computeEffectiveLifecycle(lc);
    if (eff === 'cancelled' || eff === 'completed' || eff === 'archived') {
      res.status(409).json({ error: `Cannot set reminder for ${eff} class.` });
      return;
    }
    const { enabled, leadMinutes } = req.body as { enabled?: boolean; leadMinutes?: number };
    const nextLead = [15, 60, 1440].includes(Number(leadMinutes)) ? Number(leadMinutes) : lc.reminderMinutesBefore || 15;
    const now = new Date().toISOString();
    db.liveReminders = Array.isArray(db.liveReminders) ? db.liveReminders : [];
    const existingIdx = db.liveReminders.findIndex(
      r => r.studentId === req.authUser!.id && r.liveClassId === lc.id
    );
    let savedReminder: LiveClassReminder;
    if (existingIdx !== -1) {
      const prev = db.liveReminders[existingIdx];
      savedReminder = {
        ...prev,
        enabled: enabled !== undefined ? Boolean(enabled) : !prev.enabled,
        leadMinutes: leadMinutes !== undefined ? nextLead : prev.leadMinutes,
        updatedAt: now
      };
      db.liveReminders[existingIdx] = savedReminder;
    } else {
      savedReminder = {
        id: 'rem-' + Date.now() + '-' + req.authUser!.id.slice(-4),
        studentId: req.authUser!.id,
        liveClassId: lc.id,
        leadMinutes: nextLead,
        enabled: enabled !== undefined ? Boolean(enabled) : true,
        updatedAt: now
      };
      db.liveReminders.unshift(savedReminder);
    }

    if (savedReminder.enabled) {
      db.notifications.unshift({
        id: 'notif-rem-' + Date.now(),
        title: `Reminder Active (${savedReminder.leadMinutes}m before): ${lc.title}`,
        titleBn: `লাইভ রিমাইন্ডার চালু হয়েছে (${savedReminder.leadMinutes} মিনিট আগে): ${lc.titleBn || lc.title}`,
        message: `Synced reminder for ${new Date(lc.scheduledAt).toLocaleString()} across Web & Mobile.`,
        messageBn: `${new Date(lc.scheduledAt).toLocaleString()} ক্লাসের রিমাইন্ডার ওয়েব ও মোবাইলে সংরক্ষিত হয়েছে।`,
        type: 'live',
        target: 'individual',
        targetId: req.authUser!.id,
        createdBy: req.authUser!.id,
        createdByName: req.authUser!.name,
        createdAt: now,
        read: false
      });
    }
    saveDatabase(db);
    broadcastEvent('updated', 'live-reminders');
    broadcastEvent('created', 'notifications');
    res.json({
      success: true,
      reminder: savedReminder,
      reminders: db.liveReminders.filter(r => r.studentId === req.authUser!.id)
    });
  });

  // Live Class Provider Settings (Server-Only Secrets)
  app.get('/api/live-providers', requireAdminOrTeacher, (_req, res) => {
    res.json(sanitizeProvidersForClient());
  });

  app.post('/api/live-providers', requirePermission('security_config', 'academic_structure', 'live_classes'), (req: AuthedRequest, res) => {
    const { provider, label, enabled, apiKey, apiSecret, accountEmail, defaultTimezone, joinWindowMinutesBefore, defaultReminderLeadMinutes } = req.body as {
      provider: 'google_meet' | 'zoom' | 'youtube_live' | 'custom';
      label?: string;
      enabled?: boolean;
      apiKey?: string;
      apiSecret?: string;
      accountEmail?: string;
      defaultTimezone?: string;
      joinWindowMinutesBefore?: number;
      defaultReminderLeadMinutes?: number;
    };
    if (!provider || !['google_meet', 'zoom', 'youtube_live', 'custom'].includes(provider)) {
      res.status(400).json({ error: 'Valid live provider key is required.' });
      return;
    }
    db.liveProviders = db.liveProviders || {};
    const existing = db.liveProviders[provider];
    const now = new Date().toISOString();
    db.liveProviders[provider] = {
      provider,
      label: label || existing?.label || provider,
      enabled: enabled !== undefined ? Boolean(enabled) : existing?.enabled ?? true,
      apiKey: apiKey !== undefined ? (apiKey.trim() || existing?.apiKey) : existing?.apiKey,
      apiSecret: apiSecret !== undefined ? (apiSecret.trim() || existing?.apiSecret) : existing?.apiSecret,
      accountEmail: accountEmail !== undefined ? accountEmail.trim() : existing?.accountEmail,
      defaultTimezone: defaultTimezone || existing?.defaultTimezone || 'Asia/Kolkata',
      joinWindowMinutesBefore: Number(joinWindowMinutesBefore) || existing?.joinWindowMinutesBefore || 15,
      defaultReminderLeadMinutes: Number(defaultReminderLeadMinutes) || existing?.defaultReminderLeadMinutes || 15,
      updatedAt: now,
      updatedBy: req.authUser?.id
    };
    addAuditLog({
      req,
      action: 'LIVE_PROVIDER_UPDATED',
      entity: 'LiveProvider',
      targetId: provider,
      details: `Updated provider ${provider} (enabled=${db.liveProviders[provider].enabled})`
    });
    saveDatabase(db);
    res.json({ success: true, providers: sanitizeProvidersForClient() });
  });

  // Centralized Academic Calendar (Role & Batch Scoped)
  app.get('/api/calendar', requireAuth, (req: AuthedRequest, res) => {
    const caller = req.authUser!;
    const events: AcademicCalendarEvent[] = [];

    db.liveClasses
      .filter(lc => {
        if (isAdminRole(caller.role)) return computeEffectiveLifecycle(lc) !== 'archived';
        return hasLiveClassAccess(caller, lc) && computeEffectiveLifecycle(lc) !== 'archived';
      })
      .forEach(lc => {
        const eff = computeEffectiveLifecycle(lc);
        const startIso = lc.scheduledStartTime || lc.scheduledAt;
        const endIso =
          lc.scheduledEndTime ||
          new Date(new Date(startIso).getTime() + (lc.durationMinutes || 60) * 60000).toISOString();
        events.push({
          id: `cal-${lc.id}`,
          type: 'live_class',
          title: lc.title,
          titleBn: lc.titleBn || lc.title,
          startAt: startIso,
          endAt: endIso,
          courseId: lc.courseId,
          batchId: lc.batchId,
          teacherName: lc.teacherName,
          status: eff,
          refId: lc.id
        });
      });

    db.exams
      .filter(ex => {
        if (ex.archived || ex.status !== 'active') return false;
        if (isAdminRole(caller.role)) return true;
        if (caller.role === 'teacher') {
          return teacherCanAccessScope(caller, { courseId: ex.courseId, programId: ex.programId });
        }
        if (ex.courseId) return hasActiveCourseAccess(caller, { courseId: ex.courseId });
        if (ex.programId) return hasActiveCourseAccess(caller, { programId: ex.programId });
        return true;
      })
      .forEach(ex => {
        if (ex.scheduledStart) {
          const endAt =
            ex.scheduledEnd ||
            new Date(new Date(ex.scheduledStart).getTime() + (ex.durationMinutes || 60) * 60000).toISOString();
          events.push({
            id: `cal-${ex.id}`,
            type: 'exam',
            title: ex.title,
            titleBn: ex.titleBn || ex.title,
            startAt: ex.scheduledStart,
            endAt,
            courseId: ex.courseId,
            status: ex.status,
            refId: ex.id
          });
        }
      });

    db.assignments
      .filter(a => {
        if (a.status === 'closed') return false;
        if (isAdminRole(caller.role)) return true;
        if (caller.role === 'teacher') {
          return teacherCanAccessScope(caller, { batchId: a.batchId, courseId: a.courseId, programId: a.programId });
        }
        if (a.batchId) return hasActiveCourseAccess(caller, { batchId: a.batchId });
        if (a.courseId) return hasActiveCourseAccess(caller, { courseId: a.courseId });
        return hasActiveCourseAccess(caller, {});
      })
      .forEach(a => {
        if (a.deadline) {
          const startIso = a.deadline.includes('T') ? a.deadline : `${a.deadline}T23:59:00Z`;
          events.push({
            id: `cal-${a.id}`,
            type: 'assignment',
            title: `Due: ${a.title}`,
            titleBn: `জমা শেষ: ${a.titleBn || a.title}`,
            startAt: startIso,
            endAt: startIso,
            courseId: a.courseId,
            batchId: a.batchId,
            status: a.status,
            refId: a.id
          });
        }
      });

    events.sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
    res.json(events);
  });

  app.post('/api/live-classes/:id/attach-recording', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    if (
      !teacherHasPermission(req.authUser!, 'live_classes') &&
      !teacherHasPermission(req.authUser!, 'manage_assigned_live_classes') &&
      !teacherHasPermission(req.authUser!, 'course_manage')
    ) {
      res.status(403).json({ error: 'Missing permission to attach live class recordings.' });
      return;
    }
    const lc = db.liveClasses.find(l => l.id === req.params.id);
    if (!lc) {
      res.status(404).json({ error: 'Live class not found' });
      return;
    }
    if (!teacherCanAccessScope(req.authUser!, { batchId: lc.batchId, courseId: lc.courseId, programId: lc.programId })) {
      res.status(403).json({ error: 'You are not assigned to this live class or batch.' });
      return;
    }

    const {
      videoUrl,
      title,
      titleBn,
      durationMinutes,
      summaryBn,
      courseId,
      recordingStatus,
      submitForApproval,
      captionsUrl,
      transcriptText,
      videoLanguage,
      audioLanguage,
      subtitleLanguages
    } = req.body as {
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
    };
    const trimmedUrl = (videoUrl || '').trim();
    const isProcessing = recordingStatus === 'processing';
    const isValidRecordingUrl =
      trimmedUrl.startsWith('http://') ||
      trimmedUrl.startsWith('https://') ||
      trimmedUrl.startsWith('/api/uploads/');
    if (!isProcessing && !isValidRecordingUrl) {
      res.status(400).json({ error: 'Valid recording video URL (http://, https://, or uploaded asset path) is required.' });
      return;
    }

    const now = new Date().toISOString();
    const matchedBatch = lc.batchId ? db.batches.find(b => b.id === lc.batchId) : undefined;
    const resolvedCourseId = courseId || lc.courseId || matchedBatch?.courseId;
    const resolvedProgramId = lc.programId || matchedBatch?.programId;

    const canDirectPublish =
      isAdminRole(req.authUser!.role) ||
      teacherHasPermission(req.authUser!, 'manage_assigned_live_classes') ||
      teacherHasPermission(req.authUser!, 'course_manage');
    const resolvedRecStatus: RecordingWorkflowStatus = isProcessing
      ? 'processing'
      : submitForApproval || !canDirectPublish
      ? 'submitted'
      : recordingStatus || 'published';
    const resolvedPubStatus: PublicationStatus = resolvedRecStatus === 'published' ? 'published' : 'draft';

    let rec: RecordedClass | undefined = lc.recordingId
      ? db.recordedClasses.find(r => r.id === lc.recordingId)
      : undefined;

    if (rec) {
      if (trimmedUrl) rec.videoUrl = trimmedUrl;
      if (title) rec.title = title;
      if (titleBn) rec.titleBn = titleBn;
      if (durationMinutes) rec.durationMinutes = Number(durationMinutes);
      if (summaryBn) rec.summaryBn = summaryBn;
      if (captionsUrl !== undefined) rec.captionsUrl = captionsUrl;
      if (transcriptText !== undefined) rec.transcriptText = transcriptText;
      if (videoLanguage) rec.videoLanguage = videoLanguage;
      if (audioLanguage) rec.audioLanguage = audioLanguage;
      if (Array.isArray(subtitleLanguages)) rec.subtitleLanguages = subtitleLanguages;
      rec.courseId = resolvedCourseId || rec.courseId;
      rec.batchId = lc.batchId || rec.batchId;
      rec.programId = resolvedProgramId || rec.programId;
      rec.liveClassId = lc.id;
      rec.recordingStatus = resolvedRecStatus;
      rec.publicationStatus = resolvedPubStatus;
      rec.updatedAt = now;
      if (resolvedRecStatus === 'published' && !rec.publishedAt) rec.publishedAt = now;
    } else {
      rec = {
        id: 'rec-live-' + Date.now(),
        title: title || `${lc.title} (Recording)`,
        titleBn: titleBn || `${lc.titleBn || lc.title} (রেকর্ডিং)`,
        programId: resolvedProgramId,
        courseId: resolvedCourseId,
        batchId: lc.batchId,
        liveClassId: lc.id,
        topicId: lc.topicId,
        topic: lc.topic,
        teacherId: lc.teacherId || req.authUser?.id,
        teacherName: lc.teacherName,
        subject: lc.subject || 'Physics',
        chapter: lc.chapter || 'Live Session',
        chapterBn: lc.chapterBn || lc.chapter || 'লাইভ সেশন',
        durationMinutes: Number(durationMinutes) || lc.durationMinutes || 60,
        videoLanguage: videoLanguage || 'bn',
        audioLanguage: audioLanguage || videoLanguage || 'bn',
        subtitleLanguages: Array.isArray(subtitleLanguages) ? subtitleLanguages : [],
        videoProvider: trimmedUrl.startsWith('/api/uploads/') ? 'uploaded' : trimmedUrl.includes('youtu') ? 'youtube' : 'external',
        videoUrl: trimmedUrl,
        thumbnail: '',
        captionsUrl,
        transcriptText,
        views: 1,
        notesAvailable: true,
        summaryBn: summaryBn || `Recorded archive of live class "${lc.title}" by ${lc.teacherName}.`,
        accessRule: lc.batchId ? 'batch' : 'enrolled',
        visibility: lc.batchId ? 'batch' : 'enrolled',
        isFreePreview: false,
        recordingStatus: resolvedRecStatus,
        publicationStatus: resolvedPubStatus,
        createdBy: req.authUser?.id,
        createdAt: now,
        updatedAt: now,
        publishedAt: resolvedRecStatus === 'published' ? now : undefined
      };
      db.recordedClasses.unshift(rec);
    }

    lc.recordingAvailable = resolvedRecStatus === 'published';
    lc.recordingUrl = resolvedRecStatus === 'published' ? trimmedUrl : '';
    lc.recordingId = rec.id;
    lc.lifecycleStatus = 'completed';
    lc.status = 'completed';
    lc.updatedAt = now;
    lc.updatedBy = req.authUser?.id;

    if (resolvedRecStatus === 'published') {
      db.notifications.unshift({
        id: 'notif-rec-live-' + Date.now(),
        title: `Recording Published: ${lc.title}`,
        titleBn: `লাইভ ক্লাস রেকর্ডিং যুক্ত হয়েছে: ${lc.titleBn || lc.title}`,
        message: `Replay recording is now available for ${lc.chapter}.`,
        messageBn: `${lc.chapterBn || lc.chapter} অধ্যায়ের লাইভ ক্লাস রেকর্ডিং এখন দেখার জন্য উপলব্ধ।`,
        type: 'material',
        target: lc.batchId ? 'batch' : resolvedCourseId ? 'course' : 'all',
        targetId: lc.batchId || resolvedCourseId,
        createdBy: req.authUser?.id,
        createdByName: req.authUser?.name,
        createdAt: now,
        read: false
      });
    }

    addAuditLog({
      req,
      action: 'LIVE_CLASS_RECORDING_ATTACHED',
      entity: 'LiveClass',
      targetId: lc.id,
      details: `Attached recording ${rec.id} (${resolvedRecStatus}) to live class ${lc.title}`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'live-classes');
    broadcastEvent('updated', 'recorded-classes');
    broadcastEvent('created', 'notifications');
    res.json({
      success: true,
      liveClass: enrichLiveClassForCaller(lc, req.authUser),
      recording: rec,
      liveClasses: db.liveClasses.map(x => enrichLiveClassForCaller(x, req.authUser))
    });
  });

  app.delete('/api/live-classes/:id', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    if (
      !teacherHasPermission(req.authUser!, 'live_classes') &&
      !teacherHasPermission(req.authUser!, 'manage_assigned_live_classes')
    ) {
      res.status(403).json({ error: 'Missing live_classes permission.' });
      return;
    }
    const target = db.liveClasses.find(l => l.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Live class not found' });
      return;
    }
    if (!teacherCanAccessScope(req.authUser!, { batchId: target.batchId, courseId: target.courseId, programId: target.programId })) {
      res.status(403).json({ error: 'You are not assigned to delete this live class.' });
      return;
    }
    db.liveClasses = db.liveClasses.filter(l => l.id !== req.params.id);
    addAuditLog({ req, action: 'LIVE_CLASS_DELETED', entity: 'LiveClass', targetId: req.params.id, details: `Deleted live class ${req.params.id}` });
    saveDatabase(db);
    broadcastEvent('deleted', 'live-classes');
    res.json(db.liveClasses.map(x => enrichLiveClassForCaller(x, req.authUser)));
  });

  // Recorded Classes (Workflow Lifecycle, Batch/Course/User Access Control, Search & Pagination)
  app.get('/api/recorded-classes', (req: AuthedRequest, res) => {
    const caller = req.authUser;
    const isAdmin = Boolean(caller && isAdminRole(caller.role));
    const isTeacher = caller?.role === 'teacher';

    let list = db.recordedClasses.filter(rc => {
      if (isAdmin) return true;
      if (isTeacher) {
        return (
          rc.teacherId === caller!.id ||
          rc.createdBy === caller!.id ||
          teacherCanAccessScope(caller!, {
            courseId: rc.courseId,
            batchId: rc.batchId,
            programId: rc.programId
          })
        );
      }
      return canAccessRecordedClass(caller, rc);
    });

    const { q, courseId, batchId, chapter, topicId, teacherId, status } = req.query;
    if (courseId && courseId !== 'all') list = list.filter(r => r.courseId === String(courseId));
    if (batchId && batchId !== 'all') list = list.filter(r => r.batchId === String(batchId));
    if (topicId && topicId !== 'all') list = list.filter(r => r.topicId === String(topicId));
    if (teacherId && teacherId !== 'all') list = list.filter(r => r.teacherId === String(teacherId));
    if (chapter && chapter !== 'all') {
      const ch = String(chapter).toLowerCase();
      list = list.filter(r => (r.chapter || '').toLowerCase().includes(ch));
    }
    if (status && status !== 'all' && (isAdmin || isTeacher)) {
      list = list.filter(r => (r.recordingStatus || 'published') === String(status));
    }
    if (q) {
      const needle = String(q).trim().toLowerCase();
      list = list.filter(
        r =>
          (r.title || '').toLowerCase().includes(needle) ||
          (r.titleBn || '').toLowerCase().includes(needle) ||
          (r.chapter || '').toLowerCase().includes(needle) ||
          (r.teacherName || '').toLowerCase().includes(needle) ||
          (r.topic || '').toLowerCase().includes(needle)
      );
    }

    const sanitized = list.map(rec => {
      if (isAdmin || isTeacher || rec.isFreePreview || rec.accessRule === 'public' || rec.accessRule === 'preview') {
        return rec;
      }
      // Keep direct raw URLs masked on list; playback acquires a short-lived signed access link via /api/content/signed-access
      return { ...rec, videoUrl: rec.videoUrl ? '__SIGNED_REQUIRED__' : '' };
    });

    if (req.query.paginated === 'true') {
      const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '24'), 10) || 24));
      const start = (page - 1) * limit;
      res.json({
        items: sanitized.slice(start, start + limit),
        total: sanitized.length,
        page,
        totalPages: Math.max(1, Math.ceil(sanitized.length / limit))
      });
      return;
    }
    res.json(sanitized);
  });

  app.post('/api/recorded-classes', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    if (
      !teacherHasPermission(req.authUser!, 'course_manage') &&
      !teacherHasPermission(req.authUser!, 'manage_authorized_lessons') &&
      !teacherHasPermission(req.authUser!, 'manage_assigned_live_classes')
    ) {
      res.status(403).json({ error: 'Missing permission to manage lecture recordings.' });
      return;
    }
    if (!teacherCanAccessScope(req.authUser!, { courseId: req.body.courseId, batchId: req.body.batchId, programId: req.body.programId })) {
      res.status(403).json({ error: 'You are not assigned to this course or batch.' });
      return;
    }
    const matchedCourse = req.body.courseId ? db.courses.find(c => c.id === req.body.courseId) : undefined;
    const matchedBatch = req.body.batchId ? db.batches.find(b => b.id === req.body.batchId) : undefined;
    const now = new Date().toISOString();
    const isAdmin = isAdminRole(req.authUser!.role);
    const requestedStatus: RecordingWorkflowStatus = req.body.recordingStatus || (isAdmin ? 'published' : 'submitted');
    const resolvedStatus: RecordingWorkflowStatus =
      !isAdmin && requestedStatus === 'published' && req.body.requiresAdminApproval
        ? 'submitted'
        : requestedStatus;
    const resolvedPub: PublicationStatus =
      resolvedStatus === 'published'
        ? 'published'
        : resolvedStatus === 'archived'
        ? 'archived'
        : resolvedStatus === 'unpublished'
        ? 'unpublished'
        : 'draft';

    const rawUrl = String(req.body.videoUrl || '').trim();
    const newRec: RecordedClass = {
      ...req.body,
      programId: req.body.programId || matchedCourse?.programId || matchedBatch?.programId,
      teacherId: req.body.teacherId || req.authUser?.id,
      teacherName: req.body.teacherName || req.authUser?.name,
      id: req.body.id || 'rec-' + Date.now(),
      views: req.body.views || 1,
      videoUrl: rawUrl === '__SIGNED_REQUIRED__' ? '' : rawUrl,
      videoProvider:
        req.body.videoProvider ||
        (rawUrl.startsWith('/api/uploads/') ? 'uploaded' : rawUrl.includes('youtu') ? 'youtube' : 'external'),
      recordingStatus: resolvedStatus,
      publicationStatus: resolvedPub,
      visibility: req.body.visibility || req.body.accessRule || 'enrolled',
      accessRule: req.body.accessRule || req.body.visibility || 'enrolled',
      videoLanguage: req.body.videoLanguage || 'bn',
      audioLanguage: req.body.audioLanguage || req.body.videoLanguage || 'bn',
      subtitleLanguages: Array.isArray(req.body.subtitleLanguages) ? req.body.subtitleLanguages : [],
      transcriptLanguages: Array.isArray(req.body.transcriptLanguages) ? req.body.transcriptLanguages : [],
      createdBy: req.body.createdBy || req.authUser?.id,
      createdAt: req.body.createdAt || now,
      updatedAt: now,
      publishedAt: resolvedStatus === 'published' ? req.body.publishedAt || now : req.body.publishedAt
    };

    const idx = db.recordedClasses.findIndex(r => r.id === newRec.id);
    if (idx !== -1) {
      const existing = db.recordedClasses[idx];
      const { id: _ignoreId, createdAt: _ignoreCreatedAt, createdBy: _ignoreCreatedBy, views: _ignoreViews, ...safeRecPatch } = newRec;
      db.recordedClasses[idx] = {
        ...existing,
        ...safeRecPatch,
        id: existing.id,
        createdAt: existing.createdAt,
        createdBy: existing.createdBy,
        views: existing.views,
        videoUrl: rawUrl && rawUrl !== '__SIGNED_REQUIRED__' ? rawUrl : existing.videoUrl
      };
      addAuditLog({
        req,
        action: 'RECORDING_UPDATED',
        entity: 'RecordedClass',
        targetId: newRec.id,
        prevValueSummary: existing.recordingStatus || 'published',
        newValueSummary: resolvedStatus,
        details: `Updated recording: ${newRec.title} (${resolvedStatus})`
      });
    } else {
      db.recordedClasses.unshift(newRec);
      if (resolvedStatus === 'published') {
        void emitPlatformNotificationEvent(db, {
          idempotencyKey: `rec-pub:${newRec.id}`,
          type: 'material',
          category: 'live_class',
          eventType: 'recording_available',
          title: `New Lecture Video: ${newRec.title}`,
          titleBn: `নতুন লেকচার ভিডিও আপলোড: ${newRec.titleBn || newRec.title}`,
          message: `Recorded lecture on ${newRec.chapter} is now available.`,
          messageBn: `${newRec.chapterBn || newRec.chapter} অধ্যায়ের লেকচার ভিডিও লাইব্রেরিতে যুক্ত হয়েছে।`,
          audience: {
            target: newRec.batchId ? 'batch' : newRec.courseId ? 'course' : 'all',
            targetId: newRec.batchId || newRec.courseId,
            batchId: newRec.batchId,
            courseId: newRec.courseId
          },
          deepLink: { section: 'materials', recordedClassId: newRec.id, courseId: newRec.courseId, batchId: newRec.batchId },
          relatedEntityType: 'recorded_class',
          relatedEntityId: newRec.id,
          channels: ['in_app', 'web', 'push'],
          actorId: req.authUser?.id,
          actorName: req.authUser?.name
        });
      }
      addAuditLog({
        req,
        action: resolvedStatus === 'published' ? 'RECORDING_PUBLISHED' : 'RECORDING_ADDED',
        entity: 'RecordedClass',
        targetId: newRec.id,
        newValueSummary: resolvedStatus,
        details: `Saved recording: ${newRec.title} (${resolvedStatus})`
      });
    }
    saveDatabase(db);
    broadcastEvent('updated', 'recorded-classes');
    broadcastEvent('created', 'notifications');
    res.json(db.recordedClasses);
  });

  app.post('/api/recorded-classes/:id/workflow', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    const rec = db.recordedClasses.find(r => r.id === req.params.id);
    if (!rec) {
      res.status(404).json({ error: 'Recording not found.' });
      return;
    }
    const isAdmin = isAdminRole(req.authUser!.role);
    if (!isAdmin && !teacherCanAccessScope(req.authUser!, { courseId: rec.courseId, batchId: rec.batchId, programId: rec.programId })) {
      res.status(403).json({ error: 'You are not assigned to this recording.' });
      return;
    }
    const { status, accessRule, allowedUserIds, processingError } = req.body as {
      status?: RecordingWorkflowStatus;
      accessRule?: RecordedClass['accessRule'];
      allowedUserIds?: string[];
      processingError?: string;
    };
    if (status === 'published' || status === 'approved') {
      if (!isAdmin && rec.requiresAdminApproval) {
        res.status(403).json({ error: 'Admin approval is required to publish this recording.' });
        return;
      }
    }
    const now = new Date().toISOString();
    const prev = rec.recordingStatus || 'published';
    if (status) {
      rec.recordingStatus = status;
      rec.publicationStatus =
        status === 'published'
          ? 'published'
          : status === 'archived'
          ? 'archived'
          : status === 'unpublished'
          ? 'unpublished'
          : 'draft';
      if (status === 'approved') {
        rec.approvedBy = req.authUser?.id;
        rec.approvedAt = now;
      }
      if (status === 'published') {
        rec.publishedAt = now;
        if (!rec.approvedBy && isAdmin) {
          rec.approvedBy = req.authUser?.id;
          rec.approvedAt = now;
        }
        // Sync linked LiveClass
        if (rec.liveClassId) {
          const linkedLc = db.liveClasses.find(l => l.id === rec.liveClassId);
          if (linkedLc) {
            linkedLc.recordingAvailable = true;
            linkedLc.recordingId = rec.id;
            linkedLc.recordingUrl = rec.videoUrl;
          }
        }
        void emitPlatformNotificationEvent(db, {
          idempotencyKey: `rec-pub:${rec.id}`,
          type: 'material',
          category: 'live_class',
          eventType: 'recording_available',
          title: `Recording Published: ${rec.title}`,
          titleBn: `নতুন রেকর্ডিং প্রকাশিত: ${rec.titleBn || rec.title}`,
          message: `Recorded class for ${rec.chapter} is ready to watch.`,
          messageBn: `${rec.chapterBn || rec.chapter} অধ্যায়ের ক্লাস রেকর্ডিং দেখার জন্য উন্মুক্ত করা হয়েছে।`,
          audience: {
            target: rec.batchId ? 'batch' : rec.courseId ? 'course' : 'all',
            targetId: rec.batchId || rec.courseId,
            batchId: rec.batchId,
            courseId: rec.courseId
          },
          deepLink: { section: 'materials', recordedClassId: rec.id, courseId: rec.courseId, batchId: rec.batchId },
          relatedEntityType: 'recorded_class',
          relatedEntityId: rec.id,
          channels: ['in_app', 'web', 'push'],
          actorId: req.authUser?.id,
          actorName: req.authUser?.name
        });
      } else if (rec.liveClassId && (status === 'unpublished' || status === 'archived' || status === 'processing')) {
        const linkedLc = db.liveClasses.find(l => l.id === rec.liveClassId);
        if (linkedLc) linkedLc.recordingAvailable = false;
      }
    }
    if (accessRule) {
      rec.accessRule = accessRule;
      rec.visibility = accessRule;
      rec.isFreePreview = accessRule === 'public' || accessRule === 'preview';
    }
    if (allowedUserIds !== undefined) rec.allowedUserIds = allowedUserIds;
    if (processingError !== undefined) rec.processingError = processingError;
    rec.updatedAt = now;

    addAuditLog({
      req,
      action: 'RECORDING_WORKFLOW_CHANGED',
      entity: 'RecordedClass',
      targetId: rec.id,
      prevValueSummary: prev,
      newValueSummary: rec.recordingStatus || prev,
      details: `Recording ${rec.title} transitioned to ${rec.recordingStatus}`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'recorded-classes');
    broadcastEvent('updated', 'live-classes');
    broadcastEvent('created', 'notifications');
    res.json({ success: true, recording: rec, recordedClasses: db.recordedClasses });
  });

  app.delete('/api/recorded-classes/:id', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    if (
      !teacherHasPermission(req.authUser!, 'course_manage') &&
      !teacherHasPermission(req.authUser!, 'manage_authorized_lessons')
    ) {
      res.status(403).json({ error: 'Missing permission to delete lecture recordings.' });
      return;
    }
    const target = db.recordedClasses.find(r => r.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Recording not found' });
      return;
    }
    if (!teacherCanAccessScope(req.authUser!, { courseId: target.courseId, batchId: target.batchId, programId: target.programId })) {
      res.status(403).json({ error: 'You are not assigned to delete this recording.' });
      return;
    }
    db.recordedClasses = db.recordedClasses.filter(r => r.id !== req.params.id);
    addAuditLog({ req, action: 'RECORDING_DELETED', entity: 'RecordedClass', targetId: req.params.id, details: `Deleted recording ${req.params.id}` });
    saveDatabase(db);
    broadcastEvent('deleted', 'recorded-classes');
    res.json(db.recordedClasses);
  });

  // Attendance System (Admin + Teacher Batch Marking + Student Own Summary)
  app.get('/api/attendance', requireAuth, (req: AuthedRequest, res) => {
    db.attendance = Array.isArray(db.attendance) ? db.attendance : [];
    const { batchId, date, studentId } = req.query;

    if (req.authUser!.role === 'student') {
      const mySummary = computeStudentAttendanceSummary(req.authUser!.id);
      const myRecords = db.attendance
        .filter(r => (!batchId || r.batchId === batchId) && (!date || r.date === date))
        .map(r => {
          const ownEntries = r.entries.filter(e => e.studentId === req.authUser!.id);
          return ownEntries.length > 0 ? { ...r, entries: ownEntries } : null;
        })
        .filter(Boolean) as AttendanceRecord[];
      res.json({ records: myRecords, summary: mySummary });
      return;
    }

    let list = [...db.attendance].sort((a, b) => b.date.localeCompare(a.date));
    if (req.authUser!.role === 'teacher') {
      if (
        !teacherHasPermission(req.authUser!, 'view_assigned_batches') &&
        !teacherHasPermission(req.authUser!, 'live_classes') &&
        !teacherHasPermission(req.authUser!, 'view_permitted_student_performance')
      ) {
        res.status(403).json({ error: 'Missing permission to view batch attendance.' });
        return;
      }
      list = list.filter(r =>
        teacherCanAccessScope(req.authUser!, { batchId: r.batchId, courseId: r.courseId })
      );
    }

    if (batchId) list = list.filter(r => r.batchId === String(batchId));
    if (date) list = list.filter(r => r.date === String(date));
    if (studentId) {
      list = list.filter(r => r.entries.some(e => e.studentId === String(studentId)));
    }
    res.json({ records: list, summary: null });
  });

  app.post('/api/attendance', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    if (
      !teacherHasPermission(req.authUser!, 'view_assigned_batches') &&
      !teacherHasPermission(req.authUser!, 'live_classes') &&
      !teacherHasPermission(req.authUser!, 'manage_assigned_live_classes') &&
      !teacherHasPermission(req.authUser!, 'course_manage')
    ) {
      res.status(403).json({ error: 'Missing permission to mark batch attendance.' });
      return;
    }

    const { batchId, date, topic, liveClassId, entries } = req.body as {
      batchId?: string;
      date?: string;
      topic?: string;
      liveClassId?: string;
      entries?: { studentId: string; studentName?: string; status: AttendanceStatus; remarks?: string }[];
    };

    if (!batchId || !date || !Array.isArray(entries)) {
      res.status(400).json({ error: 'batchId, date, and entries array are required.' });
      return;
    }
    const batch = db.batches.find(b => b.id === batchId);
    if (!batch) {
      res.status(404).json({ error: 'Batch not found.' });
      return;
    }
    if (!teacherCanAccessScope(req.authUser!, { batchId: batch.id, courseId: batch.courseId })) {
      res.status(403).json({ error: 'You are not assigned to mark attendance for this batch.' });
      return;
    }

    const validStatuses: AttendanceStatus[] = ['present', 'absent', 'late', 'excused'];
    const normalizedEntries: AttendanceEntry[] = entries
      .filter(e => e && e.studentId && validStatuses.includes(e.status))
      .map(e => {
        const st = db.users.find(u => u.id === e.studentId);
        return {
          studentId: e.studentId,
          studentName: st?.name || e.studentName || e.studentId,
          status: e.status,
          remarks: e.remarks || ''
        };
      });

    if (normalizedEntries.length === 0) {
      res.status(400).json({ error: 'At least one valid attendance entry is required.' });
      return;
    }

    db.attendance = Array.isArray(db.attendance) ? db.attendance : [];
    const now = new Date().toISOString();
    const existingIdx = db.attendance.findIndex(
      r => r.batchId === batchId && r.date === date && (r.liveClassId || '') === (liveClassId || '')
    );

    let savedRecord: AttendanceRecord;
    if (existingIdx !== -1) {
      const existing = db.attendance[existingIdx];
      savedRecord = {
        ...existing,
        topic: topic !== undefined ? topic : existing.topic,
        markedBy: req.authUser!.id,
        markedByName: req.authUser!.name,
        entries: normalizedEntries,
        updatedAt: now
      };
      db.attendance[existingIdx] = savedRecord;
    } else {
      savedRecord = {
        id: 'att-rec-' + Date.now(),
        batchId: batch.id,
        batchName: batch.name,
        courseId: batch.courseId,
        liveClassId: liveClassId || undefined,
        date,
        topic: topic || batch.name,
        markedBy: req.authUser!.id,
        markedByName: req.authUser!.name,
        entries: normalizedEntries,
        createdAt: now,
        updatedAt: now
      };
      db.attendance.unshift(savedRecord);
    }

    normalizedEntries.forEach(entry => {
      recomputeStudentAttendanceRate(entry.studentId);
      if (entry.status === 'present' || entry.status === 'late') {
        emitLearningEvent({
          studentId: entry.studentId,
          eventType: 'LIVE_CLASS_ATTENDED',
          courseId: batch.courseId,
          batchId: batch.id,
          programId: batch.programId,
          title: topic || batch.name,
          metadata: { date, status: entry.status, liveClassId: liveClassId || '' }
        });
      }
    });

    addAuditLog({
      req,
      action: 'ATTENDANCE_SAVED',
      entity: 'AttendanceRecord',
      targetId: savedRecord.id,
      details: `Marked attendance for ${batch.name} on ${date} (${normalizedEntries.length} students)`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'attendance');
    broadcastEvent('updated', 'students');
    res.json({ success: true, record: savedRecord });
  });

  // Teacher Dashboard, Scoped Performance Analytics & Self-Service Profile
  app.get('/api/teacher/dashboard', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    const requestedTeacherId = req.query.teacherId ? String(req.query.teacherId) : undefined;
    let targetTeacher = req.authUser!;
    if (requestedTeacherId && isAdminRole(req.authUser!.role)) {
      const found = db.users.find(u => u.id === requestedTeacherId);
      if (found) targetTeacher = found;
    }

    const scope =
      targetTeacher.role === 'teacher'
        ? getTeacherAuthorizedScope(targetTeacher)
        : {
            batchIds: new Set(db.batches.map(b => b.id)),
            courseIds: new Set(db.courses.map(c => c.id)),
            programIds: new Set(db.programs.map(p => p.id)),
            chapterIds: new Set<string>()
          };

    const courses = db.courses.filter(c => !c.archived && scope.courseIds.has(c.id));
    const batches = db.batches.filter(b => !b.archived && scope.batchIds.has(b.id));
    const todayStr = new Date().toISOString().split('T')[0];

    const scopedLive = db.liveClasses
      .filter(
        lc =>
          lc.teacherId === targetTeacher.id ||
          (lc.additionalTeacherIds || []).includes(targetTeacher.id) ||
          (lc.batchId && scope.batchIds.has(lc.batchId)) ||
          (lc.courseId && scope.courseIds.has(lc.courseId)) ||
          (lc.programId && scope.programIds.has(lc.programId))
      )
      .map(lc => enrichLiveClassForCaller(lc, req.authUser));
    const todaysClasses = scopedLive.filter(
      lc => lc.effectiveStatus === 'live' || (lc.scheduledAt || '').startsWith(todayStr)
    );
    const upcomingLiveClasses = scopedLive
      .filter(lc => lc.status === 'upcoming' || lc.status === 'live')
      .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());

    const scopedAssignments = db.assignments.filter(
      a =>
        (a.batchId && scope.batchIds.has(a.batchId)) ||
        (a.courseId && scope.courseIds.has(a.courseId)) ||
        (a.programId && scope.programIds.has(a.programId))
    );
    const pendingAssignments = scopedAssignments.filter(a => a.status === 'open');
    const scopedAsgIds = new Set(scopedAssignments.map(a => a.id));
    const ungradedSubmissions = db.assignmentSubmissions.filter(
      s => s.status === 'submitted' && scopedAsgIds.has(s.assignmentId)
    );

    const scopedExams = db.exams.filter(
      ex =>
        !ex.archived &&
        (isAdminRole(targetTeacher.role) ||
          ex.createdBy === targetTeacher.id ||
          (ex.batchId && scope.batchIds.has(ex.batchId)) ||
          (ex.courseId && scope.courseIds.has(ex.courseId)) ||
          (ex.programId && scope.programIds.has(ex.programId)))
    );
    const activeExams = scopedExams.filter(ex => ex.status === 'active');
    const upcomingExams = scopedExams.filter(ex => ex.status === 'active' || ex.status === 'upcoming');
    const scopedExamIds = new Set(scopedExams.map(e => e.id));
    const pendingManualGradings = db.examAttempts.filter(
      a =>
        scopedExamIds.has(a.examId) &&
        (a.evaluationStatus === 'pending_manual' || a.evaluationStatus === 'manual_draft')
    );
    const recentlyPublishedResults = db.examAttempts
      .filter(a => scopedExamIds.has(a.examId) && a.resultStatus === 'published')
      .slice(0, 10);
    const recentSubmissions = db.assignmentSubmissions
      .filter(s => scopedAsgIds.has(s.assignmentId) && s.status !== 'draft')
      .slice(0, 10);

    const scopedStudents = db.users.filter(u => {
      if (u.role !== 'student') return false;
      if (isAdminRole(targetTeacher.role)) return true;
      return canTeacherAccessStudent(targetTeacher, u);
    });
    const totalLessonsInScope = courses.reduce(
      (sum, c) => sum + (c.syllabus || []).reduce((s, ch) => s + (ch.lessons || []).length, 0),
      0
    );
    const studentActivity = scopedStudents.slice(0, 20).map(st => {
      const prog = db.studentProgress.find(p => p.studentId === st.id);
      const stAttempts = db.examAttempts.filter(
        a => a.studentId === st.id && (!a.resultStatus || a.resultStatus === 'published') && (scopedExamIds.size === 0 || scopedExamIds.has(a.examId))
      );
      const avgExamScore =
        stAttempts.length > 0
          ? Math.round(stAttempts.reduce((acc, a) => acc + a.percentage, 0) / stAttempts.length)
          : null;
      const batchName = batches.find(b => b.id === st.currentBatchId)?.name || st.currentBatchName;
      const attSummary = computeStudentAttendanceSummary(st.id);
      return {
        studentId: st.id,
        studentName: st.name,
        batchName,
        attendanceRate: attSummary.attendanceRate ?? st.attendanceRate,
        lastActive: prog?.updatedAt || st.lastActive || st.createdAt,
        avgExamScore,
        lessonsCompleted: (prog?.completedLessonIds || []).length
      };
    });
    const recentAnnouncements = db.notifications
      .filter(
        n =>
          n.target === 'all' ||
          (n.target === 'batch' && n.targetId && scope.batchIds.has(n.targetId)) ||
          (n.target === 'course' && n.targetId && scope.courseIds.has(n.targetId)) ||
          (n.target === 'program' && n.targetId && scope.programIds.has(n.targetId))
      )
      .slice(0, 8);
    const scopedStudentIdSet = new Set(scopedStudents.map(s => s.id));
    const pendingDoubtsCount = db.doubts.filter(
      d => d.status === 'pending' && (isAdminRole(targetTeacher.role) || scopedStudentIdSet.has(d.studentId) || (d.courseId && scope.courseIds.has(d.courseId)))
    ).length;

    const payload: TeacherDashboardData = {
      teacherId: targetTeacher.id,
      courses,
      batches,
      todaysClasses,
      upcomingLiveClasses,
      pendingAssignments,
      ungradedSubmissions,
      upcomingExams,
      activeExams,
      pendingManualGradings,
      recentlyPublishedResults,
      recentSubmissions,
      studentActivity,
      recentAnnouncements,
      pendingDoubtsCount,
      totalStudentsInScope: Math.max(
        scopedStudents.length,
        batches.reduce((sum, b) => sum + (b.enrolledCount || 0), 0)
      ),
      totalLessonsInScope
    };
    res.json(payload);
  });

  app.get('/api/teacher/performance', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    if (
      !teacherHasPermission(req.authUser!, 'view_permitted_student_performance') &&
      !teacherHasPermission(req.authUser!, 'grading') &&
      !teacherHasPermission(req.authUser!, 'view_assigned_batches')
    ) {
      res.status(403).json({ error: 'Missing permission to view student performance analytics.' });
      return;
    }

    const user = req.authUser!;
    const scope =
      user.role === 'teacher'
        ? getTeacherAuthorizedScope(user)
        : {
            batchIds: new Set(db.batches.map(b => b.id)),
            courseIds: new Set(db.courses.map(c => c.id)),
            programIds: new Set(db.programs.map(p => p.id)),
            chapterIds: new Set<string>()
          };

    const batchFilter = req.query.batchId ? String(req.query.batchId) : undefined;
    if (batchFilter && user.role === 'teacher' && !scope.batchIds.has(batchFilter)) {
      res.status(403).json({ error: 'You are not assigned to this batch.' });
      return;
    }

    const scopedCourses = db.courses.filter(c => !c.archived && scope.courseIds.has(c.id));
    const scopedBatches = db.batches.filter(
      b => !b.archived && scope.batchIds.has(b.id) && (!batchFilter || b.id === batchFilter)
    );
    const scopedStudents = db.users.filter(u => {
      if (u.role !== 'student') return false;
      if (batchFilter) {
        const targetB = db.batches.find(b => b.id === batchFilter);
        return u.currentBatchId === batchFilter || Boolean(targetB?.studentIds?.includes(u.id));
      }
      return user.role === 'teacher' ? canTeacherAccessStudent(user, u) : true;
    });

    const totalScopeAssignments = db.assignments.filter(
      a => (a.batchId && scope.batchIds.has(a.batchId)) || (a.courseId && scope.courseIds.has(a.courseId))
    );
    const scopedExamIds = new Set(
      db.exams
        .filter(
          ex =>
            (ex.courseId && scope.courseIds.has(ex.courseId)) ||
            (ex.programId && scope.programIds.has(ex.programId))
        )
        .map(ex => ex.id)
    );

    const studentsPerf: TeacherStudentPerformanceItem[] = scopedStudents.map(st => {
      const stCourseIds = (st.enrolledCourseIds || []).filter(cid => scope.courseIds.has(cid));
      const relevantCourses =
        stCourseIds.length > 0
          ? scopedCourses.filter(c => stCourseIds.includes(c.id))
          : scopedCourses.filter(c => {
              const b = scopedBatches.find(bt => bt.id === st.currentBatchId);
              return b && (b.courseId === c.id || b.courseIds?.includes(c.id));
            });
      const lessonIdSet = new Set(
        relevantCourses.flatMap(c => (c.syllabus || []).flatMap(ch => (ch.lessons || []).map(l => l.id)))
      );
      const prog = db.studentProgress.find(p => p.studentId === st.id);
      const completedLessons = (prog?.completedLessonIds || []).filter(lid => lessonIdSet.has(lid)).length;
      const totalLessons = lessonIdSet.size;
      const courseProgressPercent = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

      const stAttempts = db.examAttempts.filter(
        a => a.studentId === st.id && (scopedExamIds.size === 0 || scopedExamIds.has(a.examId) || user.role !== 'teacher')
      );
      const avgExamScore =
        stAttempts.length > 0
          ? Math.round(stAttempts.reduce((acc, a) => acc + a.percentage, 0) / stAttempts.length)
          : null;

      const topicMap = new Map<string, { score: number; total: number }>();
      stAttempts.forEach(att => {
        (att.topicPerformance || []).forEach(tp => {
          const prev = topicMap.get(tp.topic) || { score: 0, total: 0 };
          topicMap.set(tp.topic, { score: prev.score + tp.score, total: prev.total + tp.total });
        });
      });

      const relevantAsgs = totalScopeAssignments.filter(
        a =>
          (a.batchId && a.batchId === st.currentBatchId) ||
          (a.courseId && (st.enrolledCourseIds || []).includes(a.courseId))
      );
      const relevantAsgIds = new Set(relevantAsgs.map(a => a.id));
      const assignmentsSubmitted = db.assignmentSubmissions.filter(
        s => s.studentId === st.id && (relevantAsgIds.size === 0 || relevantAsgIds.has(s.assignmentId))
      ).length;

      const attSummary = computeStudentAttendanceSummary(st.id);

      return {
        studentId: st.id,
        studentName: st.name,
        batchId: st.currentBatchId,
        batchName: st.currentBatchName,
        completedLessons,
        totalLessons,
        courseProgressPercent,
        examAttemptsCount: stAttempts.length,
        avgExamScore,
        assignmentsSubmitted,
        assignmentsTotal: relevantAsgs.length,
        attendanceRate: attSummary.attendanceRate,
        topicMastery: Array.from(topicMap.entries()).map(([topic, d]) => ({
          topic,
          percentage: d.total > 0 ? Math.round((d.score / d.total) * 100) : 0
        }))
      };
    });

    const batchComparisons = scopedBatches.map(b => {
      const bStudents = studentsPerf.filter(
        s => s.batchId === b.id || (b.studentIds || []).includes(s.studentId)
      );
      const examScores = bStudents.map(s => s.avgExamScore).filter((v): v is number => v !== null);
      const attRates = bStudents.map(s => s.attendanceRate).filter((v): v is number => v !== null);
      const avgExamScore =
        examScores.length > 0 ? Math.round(examScores.reduce((a, c) => a + c, 0) / examScores.length) : null;
      const avgAttendanceRate =
        attRates.length > 0 ? Math.round(attRates.reduce((a, c) => a + c, 0) / attRates.length) : null;
      const avgCourseProgress =
        bStudents.length > 0
          ? Math.round(bStudents.reduce((a, c) => a + c.courseProgressPercent, 0) / bStudents.length)
          : 0;
      return {
        batchId: b.id,
        batchName: b.name,
        studentCount: Math.max(bStudents.length, b.enrolledCount || 0),
        avgExamScore,
        avgAttendanceRate,
        avgCourseProgress
      };
    });

    const report: TeacherPerformanceReport = {
      teacherId: user.id,
      students: studentsPerf,
      batchComparisons
    };
    res.json(report);
  });

  app.post('/api/teacher/profile', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    const target = req.authUser!;
    // Strictly whitelist safe self-service teacher fields; ignore role/permissions/scope assignments
    const {
      name,
      avatar,
      phone,
      city,
      qualification,
      experience,
      bio,
      bioBn,
      teachingSchedule,
      assignedSubjectNames
    } = req.body || {};

    if (typeof name === 'string' && name.trim()) target.name = name.trim();
    if (typeof avatar === 'string') target.avatar = avatar.trim();
    if (typeof phone === 'string' && phone.trim()) target.phone = phone.trim();
    if (typeof city === 'string') target.city = city.trim();
    if (typeof qualification === 'string') target.qualification = qualification.trim();
    if (typeof experience === 'string') target.experience = experience.trim();
    if (typeof bio === 'string') target.bio = bio.trim();
    if (typeof bioBn === 'string') target.bioBn = bioBn.trim();
    if (typeof teachingSchedule === 'string') target.teachingSchedule = teachingSchedule.trim();
    if (Array.isArray(assignedSubjectNames)) {
      target.assignedSubjectNames = assignedSubjectNames.map((s: unknown) => String(s).trim()).filter(Boolean);
    }

    addAuditLog({
      req,
      action: 'TEACHER_SELF_PROFILE_UPDATED',
      entity: 'User',
      targetId: target.id,
      details: `Faculty ${target.name} updated own profile`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'teachers');
    broadcastEvent('updated', 'users');
    res.json({ success: true, user: sanitizePublicUser(target) });
  });

  const ALLOWED_UPLOAD_TYPES: Record<string, { canonicalMime: string; allowedMimes: string[] }> = {
    '.pdf': { canonicalMime: 'application/pdf', allowedMimes: ['application/pdf'] },
    '.png': { canonicalMime: 'image/png', allowedMimes: ['image/png'] },
    '.jpg': { canonicalMime: 'image/jpeg', allowedMimes: ['image/jpeg', 'image/jpg'] },
    '.jpeg': { canonicalMime: 'image/jpeg', allowedMimes: ['image/jpeg', 'image/jpg'] },
    '.webp': { canonicalMime: 'image/webp', allowedMimes: ['image/webp'] },
    '.gif': { canonicalMime: 'image/gif', allowedMimes: ['image/gif'] },
    '.mp4': { canonicalMime: 'video/mp4', allowedMimes: ['video/mp4'] },
    '.webm': { canonicalMime: 'video/webm', allowedMimes: ['video/webm', 'audio/webm'] },
    '.mov': { canonicalMime: 'video/quicktime', allowedMimes: ['video/quicktime'] },
    '.txt': { canonicalMime: 'text/plain', allowedMimes: ['text/plain'] },
    '.csv': { canonicalMime: 'text/csv', allowedMimes: ['text/csv', 'text/plain', 'application/vnd.ms-excel'] },
    '.doc': { canonicalMime: 'application/msword', allowedMimes: ['application/msword'] },
    '.docx': {
      canonicalMime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      allowedMimes: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip']
    }
  };

  function verifyUploadMagicBytes(extLower: string, buf: Buffer): boolean {
    if (buf.length === 0) return false;
    if (extLower === '.png') {
      return buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    }
    if (extLower === '.jpg' || extLower === '.jpeg') {
      return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    }
    if (extLower === '.gif') {
      const hdr = buf.subarray(0, 6).toString('ascii');
      return hdr === 'GIF87a' || hdr === 'GIF89a';
    }
    if (extLower === '.webp') {
      return (
        buf.length >= 12 &&
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    }
    if (extLower === '.pdf') {
      return buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-';
    }
    return true;
  }

  function sanitizeSafeFileName(rawName: string): string {
    const base = path.basename(String(rawName || 'file')).replace(/[\r\n"/\\<>:*?|]+/g, '_').trim();
    return base.slice(0, 180) || 'upload.bin';
  }

  function resolveSafeUploadPath(assetId: string, ext: string): string | null {
    const uploadRoot = path.resolve(getUploadDir());
    const safeExt = ext.replace(/[^a-zA-Z0-9.]/g, '') || '.bin';
    const safeId = path.basename(assetId).replace(/[^a-zA-Z0-9._-]/g, '');
    if (!safeId) return null;
    const resolved = path.resolve(uploadRoot, `${safeId}${safeExt}`);
    if (!resolved.startsWith(uploadRoot + path.sep)) return null;
    return resolved;
  }

  // File Upload, Signed URL Minting & Protected Serving
  app.post('/api/uploads', requireAuth, (req: AuthedRequest, res) => {
    const { fileName, mimeType, dataBase64, visibility, courseId, altText, altTextBn, caption, category } = req.body as {
      fileName: string;
      mimeType: string;
      dataBase64: string;
      visibility?: 'public' | 'protected';
      courseId?: string;
      altText?: string;
      altTextBn?: string;
      caption?: string;
      category?: UploadedAsset['category'];
    };
    if (!fileName || !dataBase64 || typeof fileName !== 'string' || typeof dataBase64 !== 'string') {
      res.status(400).json({ error: 'fileName and dataBase64 are required.' });
      return;
    }
    const cleanFileName = sanitizeSafeFileName(fileName);
    const extLower = path.extname(cleanFileName).toLowerCase();
    const normalizedMime = String(mimeType || '').split(';')[0].trim().toLowerCase();

    if (
      !extLower ||
      !ALLOWED_UPLOAD_TYPES[extLower] ||
      normalizedMime.includes('svg') ||
      normalizedMime.includes('html') ||
      normalizedMime.includes('javascript') ||
      normalizedMime.includes('xml')
    ) {
      res.status(400).json({
        error: `Unsupported or unsafe file type (${extLower || normalizedMime || 'unknown'}). Allowed: PDF, PNG, JPG, WEBP, GIF, MP4, WEBM, MOV, TXT, CSV, DOC, DOCX.`
      });
      return;
    }
    const spec = ALLOWED_UPLOAD_TYPES[extLower];
    if (normalizedMime && normalizedMime !== 'application/octet-stream' && !spec.allowedMimes.includes(normalizedMime)) {
      res.status(400).json({ error: `MIME type "${normalizedMime}" does not match file extension ${extLower}.` });
      return;
    }

    const cleanB64 = (dataBase64.includes('base64,') ? dataBase64.split('base64,')[1] : dataBase64).replace(/\s+/g, '');
    if (!cleanB64 || cleanB64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(cleanB64)) {
      res.status(400).json({ error: 'Invalid base64 upload payload.' });
      return;
    }
    const buffer = Buffer.from(cleanB64, 'base64');
    if (buffer.length === 0) {
      res.status(400).json({ error: 'Uploaded file cannot be empty.' });
      return;
    }
    const maxBytes = (db.appSettings.uploadMaxMb || 15) * 1024 * 1024;
    if (buffer.length > maxBytes) {
      res.status(413).json({ error: `File exceeds ${db.appSettings.uploadMaxMb || 15}MB upload limit.` });
      return;
    }
    if (!verifyUploadMagicBytes(extLower, buffer)) {
      res.status(400).json({ error: `File signature does not match ${extLower} format.` });
      return;
    }

    const id = 'up-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
    const diskPath = resolveSafeUploadPath(id, extLower);
    if (!diskPath) {
      res.status(400).json({ error: 'Invalid upload destination path.' });
      return;
    }
    fs.writeFileSync(diskPath, buffer);

    const asset: UploadedAsset = {
      id,
      name: cleanFileName,
      mimeType: spec.canonicalMime,
      sizeBytes: buffer.length,
      url: `/api/uploads/${id}`,
      visibility: visibility === 'protected' ? 'protected' : 'public',
      courseId: courseId || undefined,
      altText: sanitizeCmsText(altText, 200) || undefined,
      altTextBn: sanitizeCmsText(altTextBn, 200) || undefined,
      caption: sanitizeCmsText(caption, 300) || undefined,
      category: category || 'general',
      uploadedBy: req.authUser?.id || 'system',
      createdAt: new Date().toISOString()
    };
    db.uploads.unshift(asset);
    if (req.authUser && isAdminRole(req.authUser.role)) {
      addAuditLog({
        req,
        action: 'MEDIA_UPLOADED',
        entity: 'UploadedAsset',
        targetId: asset.id,
        details: `Uploaded media "${asset.name}" (${asset.category || 'general'})`
      });
    }
    invalidateCmsCache();
    saveDatabase(db);
    res.json({ success: true, asset });
  });

  app.get('/api/uploads', requireAdminOrTeacher, (_req, res) => {
    res.json(db.uploads);
  });

  app.get('/api/content/signed-access', (req: AuthedRequest, res) => {
    const type = String(req.query.type || 'lesson');
    const id = String(req.query.id || '');
    const courseId = req.query.courseId ? String(req.query.courseId) : undefined;
    const isStaff = req.authUser && (isAdminRole(req.authUser.role) || req.authUser.role === 'teacher');

    if (type === 'assignment_submission') {
      const sub = db.assignmentSubmissions.find(s => s.id === id);
      if (!sub) {
        res.status(404).json({ error: 'Assignment submission not found' });
        return;
      }
      const asg = db.assignments.find(a => a.id === sub.assignmentId);
      const isOwner = req.authUser?.id === sub.studentId;
      const isAdmin = req.authUser && isAdminRole(req.authUser.role);
      const isAuthorizedTeacher =
        req.authUser?.role === 'teacher' &&
        asg &&
        teacherCanAccessScope(req.authUser, { batchId: asg.batchId, courseId: asg.courseId, programId: asg.programId });
      if (!isOwner && !isAdmin && !isAuthorizedTeacher) {
        res.status(403).json({ error: 'Forbidden to access another student assignment submission.' });
        return;
      }
      const targetUrl = String(req.query.fileUrl || sub.fileUrl || '');
      if (targetUrl.startsWith('/api/uploads/')) {
        const assetId = targetUrl.replace('/api/uploads/', '').split('?')[0];
        const token = signProtectedAssetToken({ assetId, userId: req.authUser!.id });
        res.json({ url: `/api/uploads/${assetId}?token=${encodeURIComponent(token)}`, expiresInSeconds: 900 });
        return;
      }
      res.json({ url: targetUrl, expiresInSeconds: 900 });
      return;
    }

    if (type === 'material') {
      const mat = db.studyMaterials.find(m => m.id === id);
      if (!mat) {
        res.status(404).json({ error: 'Study material not found' });
        return;
      }
      if (!canAccessStudyMaterial(req.authUser, mat)) {
        res.status(403).json({ error: 'Active enrollment required to access this study material.' });
        return;
      }
      const rawUrl = mat.downloadUrl || '';
      if (rawUrl.startsWith('/api/uploads/')) {
        const assetId = mat.assetId || rawUrl.replace('/api/uploads/', '').split('?')[0];
        const token = signProtectedAssetToken({ assetId, userId: req.authUser?.id || 'preview' });
        res.json({ url: `/api/uploads/${assetId}?token=${encodeURIComponent(token)}`, expiresInSeconds: 900 });
        return;
      }
      const token = signProtectedAssetToken({ assetId: `mat:${mat.id}`, userId: req.authUser?.id || 'preview' });
      res.json({ url: `/api/materials/${mat.id}/download?token=${encodeURIComponent(token)}`, expiresInSeconds: 900 });
      return;
    }

    if (type === 'recording') {
      const rec = db.recordedClasses.find(r => r.id === id);
      if (!rec) {
        res.status(404).json({ error: 'Recording not found' });
        return;
      }
      const rStatus = rec.recordingStatus || 'published';
      if (!isStaff) {
        if (rStatus === 'processing') {
          res.status(409).json({ error: 'This recording is still processing and will be ready soon.', recordingStatus: 'processing' });
          return;
        }
        if (rStatus === 'failed') {
          res.status(409).json({ error: rec.processingError || 'Recording processing failed.', recordingStatus: 'failed' });
          return;
        }
        if (rStatus !== 'published') {
          res.status(403).json({ error: 'This recording is not published yet.' });
          return;
        }
      }
      if (!canAccessRecordedClass(req.authUser, rec)) {
        res.status(403).json({ error: 'You are not authorized to stream this recorded class.' });
        return;
      }
      // Increment authoritative view count safely
      rec.views = (rec.views || 0) + 1;
      saveDatabase(db);
      const rawUrl = rec.videoUrl || '';
      if (rawUrl.startsWith('/api/uploads/')) {
        const assetId = rec.assetId || rawUrl.replace('/api/uploads/', '').split('?')[0];
        const token = signProtectedAssetToken({ assetId, userId: req.authUser?.id || 'preview' });
        res.json({ url: `/api/uploads/${assetId}?token=${encodeURIComponent(token)}`, expiresInSeconds: 900 });
        return;
      }
      res.json({ url: rawUrl, expiresInSeconds: 900 });
      return;
    }

    if (type === 'toolkit_diagram') {
      const diagram = (db.toolkitDiagrams || []).find(d => d.id === id);
      if (!diagram) {
        res.status(404).json({ error: 'Toolkit diagram not found' });
        return;
      }
      if (!canUserAccessToolkitItem(db, req.authUser, diagram, { includeDraftsForStaff: Boolean(isStaff) })) {
        res.status(403).json({ error: 'You are not authorized to access this protected toolkit visual resource.' });
        return;
      }
      const rawUrl = diagram.imageUrl || '';
      if (diagram.imageAssetId || rawUrl.startsWith('/api/uploads/')) {
        const assetId = diagram.imageAssetId || rawUrl.replace('/api/uploads/', '').split('?')[0];
        const token = signProtectedAssetToken({ assetId, userId: req.authUser?.id || 'preview' });
        res.json({ url: `/api/uploads/${assetId}?token=${encodeURIComponent(token)}`, expiresInSeconds: 900 });
        return;
      }
      res.json({ url: sanitizeToolkitUrl(rawUrl) || '', expiresInSeconds: 900 });
      return;
    }

    // Default: course lesson or asset
    const course = courseId ? db.courses.find(c => c.id === courseId) : undefined;
    const lesson = course?.syllabus.flatMap(ch => ch.lessons || []).find(l => l.id === id);
    const isFree = Boolean(lesson?.isFreePreview);
    const allowed =
      isStaff ||
      isFree ||
      (course ? hasActiveCourseAccess(req.authUser, { courseId: course.id }) : Boolean(req.authUser));

    if (!allowed) {
      res.status(403).json({ error: 'Active course enrollment is required to play this paid lesson.' });
      return;
    }
    const rawUrl = lesson?.videoUrl || '';
    if (lesson?.videoAssetId || rawUrl.startsWith('/api/uploads/')) {
      const assetId = lesson?.videoAssetId || rawUrl.replace('/api/uploads/', '').split('?')[0];
      const token = signProtectedAssetToken({ assetId, userId: req.authUser?.id || 'preview' });
      res.json({ url: `/api/uploads/${assetId}?token=${encodeURIComponent(token)}`, expiresInSeconds: 900 });
      return;
    }
    res.json({ url: rawUrl, expiresInSeconds: 900 });
  });

  app.get('/api/uploads/:id', (req: AuthedRequest, res) => {
    const asset = db.uploads.find(u => u.id === req.params.id);
    if (!asset) {
      res.status(404).json({ error: 'Asset not found' });
      return;
    }
    if (asset.visibility === 'protected') {
      const signed = verifyProtectedAssetToken(req.query.token as string | undefined, asset.id);
      const isAdmin = Boolean(req.authUser && isAdminRole(req.authUser.role));
      const isOwner = Boolean(req.authUser && asset.uploadedBy === req.authUser.id);
      const linkedSubmission = db.assignmentSubmissions.find(
        s =>
          (s.fileUrl && s.fileUrl.includes(asset.id)) ||
          (s.files || []).some(f => f.url.includes(asset.id))
      );
      let isAuthorizedTeacherForAsset = false;
      if (req.authUser?.role === 'teacher') {
        if (linkedSubmission) {
          const linkedAsg = db.assignments.find(a => a.id === linkedSubmission.assignmentId);
          isAuthorizedTeacherForAsset = Boolean(
            linkedAsg &&
              teacherCanAccessScope(req.authUser, {
                batchId: linkedAsg.batchId,
                courseId: linkedAsg.courseId,
                programId: linkedAsg.programId
              })
          );
        } else {
          isAuthorizedTeacherForAsset = !asset.courseId || teacherCanAccessScope(req.authUser, { courseId: asset.courseId });
        }
      }
      const linkedAsgAttachment = db.assignments.find(
        a =>
          (a.attachmentUrl && a.attachmentUrl.includes(asset.id)) ||
          (a.attachments || []).some(att => att.assetId === asset.id || att.url.includes(asset.id))
      );
      const hasAssignmentEntitlement = Boolean(
        req.authUser &&
          linkedAsgAttachment &&
          hasActiveCourseAccess(req.authUser, {
            courseId: linkedAsgAttachment.courseId,
            batchId: linkedAsgAttachment.batchId,
            programId: linkedAsgAttachment.programId
          })
      );
      const hasCourseEntitlement = Boolean(
        req.authUser &&
          !linkedSubmission &&
          asset.courseId &&
          hasActiveCourseAccess(req.authUser, { courseId: asset.courseId })
      );
      const linkedToolkitDiagram = (db.toolkitDiagrams || []).find(
        d => d.imageAssetId === asset.id || (d.imageUrl && d.imageUrl.includes(asset.id))
      );
      const hasToolkitEntitlement = Boolean(
        linkedToolkitDiagram &&
          canUserAccessToolkitItem(db, req.authUser, linkedToolkitDiagram, {
            includeDraftsForStaff: Boolean(req.authUser && (isAdmin || req.authUser.role === 'teacher'))
          })
      );
      if (
        !signed &&
        !isAdmin &&
        !isOwner &&
        !isAuthorizedTeacherForAsset &&
        !hasAssignmentEntitlement &&
        !hasCourseEntitlement &&
        !hasToolkitEntitlement
      ) {
        res.status(403).json({ error: 'Protected media requires valid authorization or active enrollment.' });
        return;
      }
    }
    const ext = path.extname(asset.name).toLowerCase();
    const diskPath = resolveSafeUploadPath(asset.id, ext);
    if (!diskPath || !fs.existsSync(diskPath)) {
      res.status(404).json({ error: 'File missing on disk' });
      return;
    }
    const stat = fs.statSync(diskPath);
    const fileSize = stat.size;
    const range = req.headers.range;
    const safeMime = ALLOWED_UPLOAD_TYPES[ext]?.canonicalMime || 'application/octet-stream';
    const safeDisplayName = sanitizeSafeFileName(asset.name);
    res.setHeader('Content-Type', safeMime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Disposition', `inline; filename="${safeDisplayName}"`);
    res.setHeader('Cache-Control', asset.visibility === 'protected' ? 'private, max-age=300' : 'public, max-age=3600');

    if (range && fileSize > 0) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? Math.min(fileSize - 1, parseInt(parts[1], 10)) : fileSize - 1;
      if (Number.isNaN(start) || start >= fileSize || end < start) {
        res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
        return;
      }
      const chunkSize = end - start + 1;
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
      res.setHeader('Content-Length', String(chunkSize));
      fs.createReadStream(diskPath, { start, end }).pipe(res);
      return;
    }
    res.setHeader('Content-Length', String(fileSize));
    fs.createReadStream(diskPath).pipe(res);
  });

  app.delete('/api/uploads/:id', requirePermission('content_manage', 'academic_structure', 'website.manage_media'), (req: AuthedRequest, res) => {
    const asset = db.uploads.find(u => u.id === req.params.id);
    if (asset) {
      const ext = path.extname(asset.name).toLowerCase();
      const diskPath = resolveSafeUploadPath(asset.id, ext);
      if (diskPath && fs.existsSync(diskPath)) {
        try {
          fs.unlinkSync(diskPath);
        } catch {
          // ignore disk unlink error
        }
      }
      db.uploads = db.uploads.filter(u => u.id !== req.params.id);
      invalidateCmsCache();
      addAuditLog({ req, action: 'MEDIA_DELETED', entity: 'UploadedAsset', targetId: asset.id, details: `Deleted media asset ${asset.name}` });
      saveDatabase(db);
    }
    res.json(db.uploads);
  });

  // Study Materials & Protected Download
  app.get('/api/study-materials', (req: AuthedRequest, res) => {
    if (req.authUser && isAdminRole(req.authUser.role)) {
      res.json(db.studyMaterials);
      return;
    }
    if (req.authUser?.role === 'teacher') {
      res.json(
        db.studyMaterials.filter(
          m =>
            !m.archived &&
            (m.accessRule === 'public' ||
              m.accessRule === 'preview' ||
              teacherCanAccessScope(req.authUser!, {
                courseId: m.courseId,
                batchId: m.batchId,
                programId: m.programId
              }))
        )
      );
      return;
    }
    res.json(db.studyMaterials.filter(m => !m.archived && m.published !== false && m.publicationStatus !== 'draft' && m.publicationStatus !== 'unpublished'));
  });

  app.post('/api/study-materials', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    if (
      !teacherHasPermission(req.authUser!, 'upload_authorized_materials') &&
      !teacherHasPermission(req.authUser!, 'course_manage')
    ) {
      res.status(403).json({ error: 'Missing permission to publish study materials.' });
      return;
    }
    const data = req.body;
    if (!teacherCanAccessScope(req.authUser!, { courseId: data.courseId, batchId: data.batchId, programId: data.programId })) {
      res.status(403).json({ error: 'You are not assigned to this course or batch.' });
      return;
    }
    const now = new Date().toISOString();
    const matchedCourse = data.courseId ? db.courses.find(c => c.id === data.courseId) : undefined;
    const resolvedProgramId = data.programId || matchedCourse?.programId;
    const pubStatus: PublicationStatus =
      data.publicationStatus || (data.archived ? 'archived' : data.published === false ? 'unpublished' : 'published');
    const idx = data.id ? db.studyMaterials.findIndex(m => m.id === data.id) : -1;
    if (idx !== -1) {
      recordRevision({
        entityType: 'material',
        entityId: db.studyMaterials[idx].id,
        label: `Before material update (${db.studyMaterials[idx].title})`,
        snapshot: db.studyMaterials[idx] as unknown as Record<string, unknown>,
        user: req.authUser
      });
      const { id: _ignoreId, createdAt: _ignoreCreatedAt, createdBy: _ignoreCreatedBy, downloadCount: _ignoreDownloads, ...safeMatPatch } = data;
      db.studyMaterials[idx] = {
        ...db.studyMaterials[idx],
        ...safeMatPatch,
        id: db.studyMaterials[idx].id,
        programId: resolvedProgramId || db.studyMaterials[idx].programId,
        publicationStatus: pubStatus,
        published: pubStatus === 'published',
        archived: pubStatus === 'archived',
        metadataLanguage: data.metadataLanguage || db.studyMaterials[idx].metadataLanguage || 'both',
        fileLanguage: data.fileLanguage || db.studyMaterials[idx].fileLanguage || 'en',
        availableTranslations: Array.isArray(data.availableTranslations)
          ? data.availableTranslations
          : db.studyMaterials[idx].availableTranslations || [data.fileLanguage || 'en'],
        updatedBy: req.authUser?.id,
        updatedAt: now
      };
      addAuditLog({ req, action: 'MATERIAL_UPDATED', entity: 'StudyMaterial', targetId: data.id, details: `Updated material: ${data.title}` });
    } else {
      const newMat: StudyMaterial = {
        ...data,
        programId: resolvedProgramId,
        id: data.id || 'mat-' + Date.now(),
        accessRule: data.accessRule || (data.courseId ? 'enrolled' : 'public'),
        publicationStatus: pubStatus,
        downloadCount: 0,
        createdAt: now.split('T')[0],
        published: pubStatus === 'published',
        archived: pubStatus === 'archived',
        metadataLanguage: data.metadataLanguage || 'both',
        fileLanguage: data.fileLanguage || 'en',
        availableTranslations: Array.isArray(data.availableTranslations) && data.availableTranslations.length > 0
          ? data.availableTranslations
          : [data.fileLanguage || 'en'],
        createdBy: req.authUser?.id,
        updatedBy: req.authUser?.id,
        updatedAt: now
      };
      db.studyMaterials.unshift(newMat);
      if (pubStatus === 'published') {
        void emitPlatformNotificationEvent(db, {
          idempotencyKey: `mat-pub:${newMat.id}`,
          type: 'material',
          category: 'academic',
          eventType: 'new_material',
          title: `New Study Material: ${newMat.title}`,
          titleBn: `নতুন স্টাডি মেটেরিয়াল: ${newMat.titleBn || newMat.title}`,
          message: `${newMat.category} for ${newMat.chapter} (${newMat.subject}) is now available.`,
          messageBn: `${newMat.subject} — ${newMat.chapterBn || newMat.chapter} অধ্যায়ের নতুন নোটস প্রকাশিত হয়েছে।`,
          audience: {
            target: newMat.batchId ? 'batch' : newMat.courseId ? 'course' : newMat.programId ? 'program' : 'all',
            targetId: newMat.batchId || newMat.courseId || newMat.programId,
            batchId: newMat.batchId,
            courseId: newMat.courseId,
            programId: newMat.programId
          },
          deepLink: { section: 'materials', materialId: newMat.id, courseId: newMat.courseId, batchId: newMat.batchId },
          relatedEntityType: 'material',
          relatedEntityId: newMat.id,
          channels: ['in_app', 'web', 'push'],
          actorId: req.authUser?.id,
          actorName: req.authUser?.name
        });
      }
      addAuditLog({ req, action: 'MATERIAL_UPLOADED', entity: 'StudyMaterial', targetId: newMat.id, details: `Uploaded: ${newMat.title}` });
    }
    saveDatabase(db);
    broadcastEvent('updated', 'study-materials');
    broadcastEvent('created', 'notifications');
    res.json(db.studyMaterials);
  });

  app.post('/api/materials/bulk', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    const { ids, action, courseId } = req.body as {
      ids: string[];
      action: 'publish' | 'unpublish' | 'archive' | 'restore' | 'assign_course';
      courseId?: string;
    };
    if (!Array.isArray(ids) || ids.length === 0) {
      res.status(400).json({ error: 'Material ids array is required.' });
      return;
    }
    const now = new Date().toISOString();
    ids.forEach(mid => {
      const m = db.studyMaterials.find(item => item.id === mid);
      if (!m) return;
      if (action === 'publish') {
        m.published = true;
        m.archived = false;
        m.publicationStatus = 'published';
      } else if (action === 'unpublish') {
        m.published = false;
        m.archived = false;
        m.publicationStatus = 'unpublished';
      } else if (action === 'archive') {
        m.published = false;
        m.archived = true;
        m.publicationStatus = 'archived';
      } else if (action === 'restore') {
        m.archived = false;
        m.published = true;
        m.publicationStatus = 'published';
      } else if (action === 'assign_course' && courseId) {
        m.courseId = courseId;
        m.accessRule = 'enrolled';
      }
      m.updatedBy = req.authUser?.id;
      m.updatedAt = now;
    });
    addAuditLog({ req, action: 'MATERIALS_BULK_ACTION', entity: 'StudyMaterial', details: `Bulk ${action} on ${ids.length} material(s)` });
    saveDatabase(db);
    broadcastEvent('updated', 'study-materials');
    res.json(db.studyMaterials);
  });

  app.get('/api/materials/:id/download', (req: AuthedRequest, res) => {
    const mat = db.studyMaterials.find(m => m.id === req.params.id);
    if (!mat) {
      res.status(404).json({ error: 'Study material not found' });
      return;
    }
    const signedToken = verifyProtectedAssetToken(req.query.token as string | undefined, `mat:${mat.id}`);
    if (!signedToken && !canAccessStudyMaterial(req.authUser, mat)) {
      res.status(403).json({
        error: req.authUser
          ? 'An active course/batch enrollment is required to download this study material.'
          : 'Please log in with an active enrollment to download this protected material.'
      });
      return;
    }
    mat.downloadCount = (mat.downloadCount || 0) + 1;
    if (req.authUser?.id) {
      emitLearningEvent({
        studentId: req.authUser.id,
        eventType: 'MATERIAL_VIEWED',
        courseId: mat.courseId,
        programId: mat.programId,
        batchId: mat.batchId,
        chapterId: mat.chapterId,
        topicId: mat.topicId,
        lessonId: mat.lessonId,
        title: mat.titleBn || mat.title,
        metadata: { materialId: mat.id, category: mat.category }
      });
    }
    saveDatabase(db);
    if (mat.downloadUrl && mat.downloadUrl.startsWith('/api/uploads/')) {
      const upId = mat.downloadUrl.replace('/api/uploads/', '').split('?')[0];
      const asset = db.uploads.find(u => u.id === upId);
      if (asset) {
        const ext = path.extname(asset.name).toLowerCase();
        const diskPath = resolveSafeUploadPath(asset.id, ext);
        if (diskPath && fs.existsSync(diskPath)) {
          const safeMime = ALLOWED_UPLOAD_TYPES[ext]?.canonicalMime || 'application/octet-stream';
          res.setHeader('Content-Type', safeMime);
          res.setHeader('X-Content-Type-Options', 'nosniff');
          res.setHeader('Content-Disposition', `attachment; filename="${sanitizeSafeFileName(asset.name)}"`);
          fs.createReadStream(diskPath).pipe(res);
          return;
        }
      }
    }
    // Serve crisp structured study handout text file if URL is external/default mock
    const summaryContent = [
      `PHYSICS FORWARD — Official Study Handout`,
      `Title: ${mat.title} (${mat.titleBn})`,
      `Category: ${mat.category} | Subject: ${mat.subject} | Chapter: ${mat.chapter}`,
      `Pages: ${mat.pages} | Generated: ${new Date().toISOString()}`,
      `------------------------------------------------------------`,
      `Understand Physics. Move Forward.`,
      `Contai, Purba Medinipur, West Bengal | ${db.appSettings.contactPhone}`
    ].join('\n');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${mat.id}-physics-forward.txt"`);
    res.send(summaryContent);
  });

  app.post('/api/study-materials/toggle', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    const target = db.studyMaterials.find(m => m.id === req.body?.id);
    if (target) {
      if (!teacherCanAccessScope(req.authUser!, { courseId: target.courseId, batchId: target.batchId, programId: target.programId })) {
        res.status(403).json({ error: 'You are not assigned to modify this material.' });
        return;
      }
      target.published = target.published === false;
      target.publicationStatus = target.published ? 'published' : 'unpublished';
      target.updatedAt = new Date().toISOString();
      target.updatedBy = req.authUser?.id;
      addAuditLog({ req, action: 'MATERIAL_PUBLISH_TOGGLED', entity: 'StudyMaterial', targetId: target.id, details: `Material ${target.title} published=${target.published}` });
      saveDatabase(db);
      broadcastEvent('updated', 'study-materials');
    }
    res.json(db.studyMaterials);
  });

  app.post('/api/study-materials/archive', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    const target = db.studyMaterials.find(m => m.id === req.body?.id);
    if (target) {
      if (!teacherCanAccessScope(req.authUser!, { courseId: target.courseId, batchId: target.batchId, programId: target.programId })) {
        res.status(403).json({ error: 'You are not assigned to archive this material.' });
        return;
      }
      target.archived = !target.archived;
      target.publicationStatus = target.archived ? 'archived' : target.published ? 'published' : 'unpublished';
      target.updatedAt = new Date().toISOString();
      target.updatedBy = req.authUser?.id;
      addAuditLog({ req, action: 'MATERIAL_ARCHIVE_TOGGLED', entity: 'StudyMaterial', targetId: target.id, details: `Material ${target.title} archived=${target.archived}` });
      saveDatabase(db);
      broadcastEvent('updated', 'study-materials');
    }
    res.json(db.studyMaterials);
  });

  app.delete('/api/study-materials/:id', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    const target = db.studyMaterials.find(m => m.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Study material not found' });
      return;
    }
    if (!teacherCanAccessScope(req.authUser!, { courseId: target.courseId, batchId: target.batchId, programId: target.programId })) {
      res.status(403).json({ error: 'You are not assigned to delete this study material.' });
      return;
    }
    db.studyMaterials = db.studyMaterials.filter(m => m.id !== req.params.id);
    addAuditLog({ req, action: 'MATERIAL_DELETED', entity: 'StudyMaterial', targetId: req.params.id, details: `Deleted material ${req.params.id}` });
    saveDatabase(db);
    broadcastEvent('deleted', 'study-materials');
    res.json(db.studyMaterials);
  });

  // Content Versioning & Revision History
  app.get('/api/revisions', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    let list = Array.isArray(db.revisions) ? [...db.revisions] : [];
    if (req.query.entityType) list = list.filter(r => r.entityType === req.query.entityType);
    if (req.query.entityId) list = list.filter(r => r.entityId === req.query.entityId);
    res.json(list.slice(0, 60));
  });

  app.post('/api/revisions/:id/restore', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const rev = (db.revisions || []).find(r => r.id === req.params.id);
    if (!rev) {
      res.status(404).json({ error: 'Revision snapshot not found.' });
      return;
    }
    const now = new Date().toISOString();
    if (rev.entityType === 'course') {
      const idx = db.courses.findIndex(c => c.id === rev.entityId);
      if (idx !== -1) {
        recordRevision({
          entityType: 'course',
          entityId: rev.entityId,
          label: `Before restore to v${rev.version}`,
          snapshot: db.courses[idx] as unknown as Record<string, unknown>,
          user: req.authUser
        });
        db.courses[idx] = {
          ...(rev.snapshot as unknown as Course),
          id: rev.entityId,
          updatedAt: now,
          updatedBy: req.authUser?.id
        };
        broadcastEvent('updated', 'courses');
      }
    } else if (rev.entityType === 'material') {
      const idx = db.studyMaterials.findIndex(m => m.id === rev.entityId);
      if (idx !== -1) {
        recordRevision({
          entityType: 'material',
          entityId: rev.entityId,
          label: `Before restore to v${rev.version}`,
          snapshot: db.studyMaterials[idx] as unknown as Record<string, unknown>,
          user: req.authUser
        });
        db.studyMaterials[idx] = {
          ...(rev.snapshot as unknown as StudyMaterial),
          id: rev.entityId,
          updatedAt: now,
          updatedBy: req.authUser?.id
        };
        broadcastEvent('updated', 'study-materials');
      }
    }
    addAuditLog({
      req,
      action: 'CONTENT_REVISION_RESTORED',
      entity: rev.entityType,
      targetId: rev.entityId,
      details: `Restored ${rev.entityType} ${rev.entityId} to v${rev.version}`
    });
    saveDatabase(db);
    res.json({ success: true, restored: rev });
  });

  // Student Progress Tracking (Object-level authorization & Cross-Platform Sync enforced)
  app.get('/api/progress', requireAuth, (req: AuthedRequest, res) => {
    const requestedId = req.query.studentId as string | undefined;
    const isStaff = req.authUser!.role === 'teacher' || isAdminRole(req.authUser!.role);
    if (requestedId && requestedId !== req.authUser!.id && !isStaff) {
      res.status(403).json({ error: 'Forbidden to inspect another student progress record.' });
      return;
    }
    const studentId = requestedId || req.authUser!.id;
    const progress = db.studentProgress.find(p => p.studentId === studentId) || {
      studentId,
      completedLessonIds: [],
      completedRecordingIds: [],
      completedChapterIds: [],
      videoPositions: {},
      bookmarks: [],
      learningHistory: [],
      updatedAt: new Date().toISOString()
    };
    res.json(progress);
  });

  app.post('/api/progress', requireAuth, (req: AuthedRequest, res) => {
    const {
      studentId,
      lessonId,
      recordingId,
      courseId,
      chapterId,
      topicId,
      action,
      completed,
      positionSeconds,
      durationWatchedSeconds,
      videoDurationSeconds,
      allowBackwardSeek,
      clientVersion,
      idempotencyKey,
      lessonTitle,
      platform,
      bookmarkAction,
      bookmark,
      lessonNote
    } = req.body as {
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
    };
    const isStaff = req.authUser!.role === 'teacher' || isAdminRole(req.authUser!.role);
    const targetId = studentId && isStaff ? studentId : req.authUser!.id;
    if (studentId && studentId !== req.authUser!.id && !isStaff) {
      res.status(403).json({ error: 'Forbidden to modify another student progress record.' });
      return;
    }

    // Course enrollment access verification for lesson/course mutations by students
    if (!isStaff && courseId && !bookmarkAction) {
      const targetCourse = db.courses.find(c => c.id === courseId);
      const matchedLesson = targetCourse?.syllabus?.flatMap(ch => ch.lessons || []).find(l => l.id === lessonId);
      const isFreeAccess =
        Boolean(targetCourse && (targetCourse.isFree || targetCourse.price === 0)) ||
        Boolean(matchedLesson?.isFreePreview);
      if (targetCourse && !isFreeAccess && !hasActiveCourseAccess(req.authUser, { courseId: targetCourse.id, programId: targetCourse.programId })) {
        res.status(403).json({ error: 'Active enrollment is required to record progress in this course.' });
        return;
      }
    }

    let record = db.studentProgress.find(p => p.studentId === targetId);
    if (!record) {
      record = {
        studentId: targetId,
        completedLessonIds: [],
        completedRecordingIds: [],
        completedChapterIds: [],
        videoPositions: {},
        lessonProgress: {},
        recordingProgress: {},
        lessonNotes: {},
        bookmarks: [],
        learningHistory: [],
        version: 1,
        updatedAt: new Date().toISOString()
      };
      db.studentProgress.push(record);
    }

    if (idempotencyKey && recordIdempotencyKey(idempotencyKey, `${targetId}:${lessonId || recordingId || 'prog'}`)) {
      res.json(record);
      return;
    }

    record.videoPositions = record.videoPositions || {};
    record.lessonProgress = record.lessonProgress || {};
    record.recordingProgress = record.recordingProgress || {};
    record.lessonNotes = record.lessonNotes || {};
    record.completedChapterIds = record.completedChapterIds || [];
    record.bookmarks = record.bookmarks || [];
    record.learningHistory = record.learningHistory || [];
    record.version = (record.version || 0) + 1;

    if (lessonNote && typeof lessonNote.lessonId === 'string' && typeof lessonNote.text === 'string') {
      record.lessonNotes[lessonNote.lessonId] = lessonNote.text.slice(0, 4000);
    }

    const now = new Date().toISOString();
    const resolvedPlatform: 'web' | 'mobile' = platform === 'mobile' ? 'mobile' : 'web';
    record.lastPlatform = resolvedPlatform;

    const matchedCourse = courseId ? db.courses.find(c => c.id === courseId) : undefined;

    if (lessonId) {
      record.lastLessonId = lessonId;
      if (chapterId) record.lastChapterId = chapterId;
      if (topicId) record.lastTopicId = topicId;

      const matchedChapter = matchedCourse?.syllabus?.find(
        ch => ch.id === chapterId || (ch.lessons || []).some(l => l.id === lessonId)
      );
      const matchedLesson = matchedChapter?.lessons?.find(l => l.id === lessonId);
      const prevLp = record.lessonProgress[lessonId];
      const staleVersionConflict =
        typeof clientVersion === 'number' &&
        prevLp?.version &&
        clientVersion < prevLp.version &&
        completed === undefined &&
        action !== 'complete' &&
        action !== 'reset';

      if (!staleVersionConflict) {
        const incomingPos = typeof positionSeconds === 'number' && !Number.isNaN(positionSeconds) ? Math.max(0, Math.round(positionSeconds)) : undefined;
        const incomingWatched = typeof durationWatchedSeconds === 'number' && !Number.isNaN(durationWatchedSeconds) ? Math.max(0, Math.round(durationWatchedSeconds)) : undefined;
        const knownDuration =
          (typeof videoDurationSeconds === 'number' && videoDurationSeconds > 0 ? Math.round(videoDurationSeconds) : 0) ||
          prevLp?.videoDurationSeconds ||
          parseDurationToSeconds(matchedLesson?.duration) ||
          0;

        const prevPos = prevLp?.positionSeconds ?? Number(record.videoPositions[lessonId] || 0);
        const nextPos =
          incomingPos === undefined
            ? prevPos
            : allowBackwardSeek
            ? incomingPos
            : Math.max(prevPos, incomingPos);

        const prevWatched = prevLp?.durationWatchedSeconds ?? prevPos;
        const nextWatched = Math.max(prevWatched, incomingWatched ?? nextPos);

        const thresholdPct = matchedLesson?.completionThresholdPercent ?? matchedCourse?.minWatchPercent ?? 85;
        let calcPct = knownDuration > 0 ? Math.min(100, Math.round((Math.max(nextPos, nextWatched) / knownDuration) * 100)) : prevLp?.completionPercentage || 0;

        let nextStatus: LessonProgressRecord['status'] = prevLp?.status || 'started';
        if (completed === false || action === 'reset') {
          nextStatus = nextPos > 0 ? 'in_progress' : 'started';
          record.completedLessonIds = record.completedLessonIds.filter(id => id !== lessonId);
          calcPct = knownDuration > 0 ? Math.min(95, calcPct) : 0;
        } else if (completed === true || action === 'complete' || (knownDuration > 0 && calcPct >= thresholdPct)) {
          nextStatus = 'completed';
          calcPct = 100;
          if (!record.completedLessonIds.includes(lessonId)) {
            record.completedLessonIds.push(lessonId);
          }
        } else if (nextPos > 0 || nextWatched > 0 || action === 'heartbeat') {
          if (nextStatus !== 'completed') {
            nextStatus = 'in_progress';
          } else {
            calcPct = 100;
          }
        } else if (!prevLp) {
          nextStatus = 'started';
        }

        const wasNewStart = !prevLp;
        const justCompleted = prevLp?.status !== 'completed' && nextStatus === 'completed';

        record.videoPositions[lessonId] = nextPos;
        record.lessonProgress[lessonId] = {
          lessonId,
          courseId: courseId || prevLp?.courseId,
          chapterId: matchedChapter?.id || chapterId || prevLp?.chapterId,
          topicId: topicId || prevLp?.topicId,
          status: nextStatus,
          positionSeconds: nextPos,
          durationWatchedSeconds: nextWatched,
          videoDurationSeconds: knownDuration || undefined,
          completionPercentage: calcPct,
          startedAt: prevLp?.startedAt || now,
          completedAt: justCompleted ? now : prevLp?.completedAt,
          lastAccessedAt: now,
          platform: resolvedPlatform,
          version: (prevLp?.version || 0) + 1
        };

        if (wasNewStart || action === 'start') {
          emitLearningEvent({
            studentId: targetId,
            eventType: 'LESSON_STARTED',
            courseId: courseId || matchedCourse?.id,
            chapterId: matchedChapter?.id || chapterId,
            topicId,
            lessonId,
            programId: matchedCourse?.programId,
            title: lessonTitle || matchedLesson?.titleBn || matchedLesson?.title,
            platform: resolvedPlatform,
            metadata: { positionSeconds: nextPos },
            createdAt: now
          });
        } else if (justCompleted) {
          emitLearningEvent({
            studentId: targetId,
            eventType: 'LESSON_COMPLETED',
            courseId: courseId || matchedCourse?.id,
            chapterId: matchedChapter?.id || chapterId,
            topicId,
            lessonId,
            programId: matchedCourse?.programId,
            title: lessonTitle || matchedLesson?.titleBn || matchedLesson?.title,
            platform: resolvedPlatform,
            metadata: { completionPercentage: 100 },
            createdAt: now
          });
        } else if (incomingPos !== undefined && Math.abs(nextPos - prevPos) >= 10) {
          emitLearningEvent({
            studentId: targetId,
            eventType: 'VIDEO_PROGRESS_UPDATED',
            courseId: courseId || matchedCourse?.id,
            chapterId: matchedChapter?.id || chapterId,
            lessonId,
            programId: matchedCourse?.programId,
            title: lessonTitle || matchedLesson?.titleBn || matchedLesson?.title,
            platform: resolvedPlatform,
            metadata: { positionSeconds: nextPos, completionPercentage: calcPct },
            createdAt: now
          });
        }
      }

      if (lessonTitle) {
        record.learningHistory = [
          { itemType: 'lesson' as const, itemId: lessonId, courseId, title: String(lessonTitle), accessedAt: now, platform: resolvedPlatform },
          ...record.learningHistory.filter(h => h.itemId !== lessonId)
        ].slice(0, 40);
      }
    }

    if (recordingId) {
      record.lastWatchedRecordingId = recordingId;
      const recObj = db.recordedClasses.find(r => r.id === recordingId);
      const prevRp = record.recordingProgress[recordingId];
      const incomingPos = typeof positionSeconds === 'number' && !Number.isNaN(positionSeconds) ? Math.max(0, Math.round(positionSeconds)) : undefined;
      const prevPos = prevRp?.positionSeconds ?? Number(record.videoPositions[recordingId] || 0);
      const nextPos = incomingPos === undefined ? prevPos : allowBackwardSeek ? incomingPos : Math.max(prevPos, incomingPos);
      const knownDur = (typeof videoDurationSeconds === 'number' && videoDurationSeconds > 0 ? Math.round(videoDurationSeconds) : 0) ||
        (recObj?.durationMinutes ? recObj.durationMinutes * 60 : 0);
      const isDone = completed === true || (knownDur > 0 && nextPos / knownDur >= 0.85) || prevRp?.status === 'completed';

      if (completed === true && !record.completedRecordingIds.includes(recordingId)) {
        record.completedRecordingIds.push(recordingId);
      } else if (completed === false) {
        record.completedRecordingIds = record.completedRecordingIds.filter(id => id !== recordingId);
      } else if (isDone && !record.completedRecordingIds.includes(recordingId)) {
        record.completedRecordingIds.push(recordingId);
      }

      record.videoPositions[recordingId] = nextPos;
      record.recordingProgress[recordingId] = {
        lessonId: recordingId,
        courseId: courseId || recObj?.courseId,
        chapterId: recObj?.chapterId,
        status: completed === false ? 'in_progress' : isDone ? 'completed' : nextPos > 0 ? 'in_progress' : 'started',
        positionSeconds: nextPos,
        durationWatchedSeconds: Math.max(prevRp?.durationWatchedSeconds || 0, nextPos),
        videoDurationSeconds: knownDur || undefined,
        completionPercentage: isDone ? 100 : knownDur > 0 ? Math.min(99, Math.round((nextPos / knownDur) * 100)) : 25,
        startedAt: prevRp?.startedAt || now,
        completedAt: isDone ? prevRp?.completedAt || now : undefined,
        lastAccessedAt: now,
        platform: resolvedPlatform,
        version: (prevRp?.version || 0) + 1
      };

      if (!prevRp || (!prevRp.completedAt && isDone)) {
        emitLearningEvent({
          studentId: targetId,
          eventType: 'RECORDING_WATCHED',
          courseId: courseId || recObj?.courseId,
          batchId: recObj?.batchId,
          programId: recObj?.programId,
          title: lessonTitle || recObj?.titleBn || recObj?.title || recordingId,
          platform: resolvedPlatform,
          metadata: { recordingId, positionSeconds: nextPos, completed: isDone },
          createdAt: now
        });
      }

      if (lessonTitle) {
        record.learningHistory = [
          { itemType: 'recording' as const, itemId: recordingId, courseId, title: String(lessonTitle), accessedAt: now, platform: resolvedPlatform },
          ...record.learningHistory.filter(h => h.itemId !== recordingId)
        ].slice(0, 40);
      }
    }

    if (courseId) {
      record.lastCourseId = courseId;
      if (matchedCourse) {
        (matchedCourse.syllabus || []).forEach(ch => {
          const pubLessons = (ch.lessons || []).filter(l => !l.publicationStatus || l.publicationStatus === 'published');
          if (pubLessons.length > 0 && pubLessons.every(l => record!.completedLessonIds.includes(l.id))) {
            if (!record!.completedChapterIds!.includes(ch.id)) {
              record!.completedChapterIds!.push(ch.id);
            }
          } else {
            record!.completedChapterIds = record!.completedChapterIds!.filter(id => id !== ch.id);
          }
        });
      }
    }
    if (bookmarkAction === 'add' && bookmark) {
      const bmId = bookmark.id || 'bm-' + Date.now();
      record.bookmarks = [
        {
          id: bmId,
          itemType: bookmark.itemType || 'lesson',
          itemId: bookmark.itemId || '',
          courseId: bookmark.courseId || courseId,
          title: bookmark.title || lessonTitle || 'Saved Bookmark',
          timestampSeconds: typeof bookmark.timestampSeconds === 'number' ? Math.round(bookmark.timestampSeconds) : undefined,
          createdAt: now
        },
        ...record.bookmarks.filter(b => b.id !== bmId)
      ].slice(0, 80);
    } else if (bookmarkAction === 'remove' && bookmark?.id) {
      record.bookmarks = record.bookmarks.filter(b => b.id !== bookmark.id);
    }

    record.updatedAt = now;
    invalidateAnalyticsCache();
    saveDatabase(db);
    broadcastEvent('updated', 'progress');
    res.json(record);
  });

  // Configurable Assessment Taxonomy (Assessment Types & Difficulty Levels)
  app.get('/api/assessment-types', (_req, res) => {
    db.assessmentTypes = Array.isArray(db.assessmentTypes) ? db.assessmentTypes : [];
    res.json([...db.assessmentTypes].sort((a, b) => a.order - b.order));
  });

  app.post('/api/assessment-types', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    db.assessmentTypes = Array.isArray(db.assessmentTypes) ? db.assessmentTypes : [];
    const payload = req.body as Partial<AssessmentTypeConfig>;
    if (!payload.code || !payload.label) {
      res.status(400).json({ error: 'code and label are required.' });
      return;
    }
    const idx = payload.id ? db.assessmentTypes.findIndex(t => t.id === payload.id) : -1;
    if (idx !== -1) {
      db.assessmentTypes[idx] = { ...db.assessmentTypes[idx], ...payload } as AssessmentTypeConfig;
      addAuditLog({ req, action: 'ASSESSMENT_TYPE_UPDATED', entity: 'AssessmentType', targetId: payload.id, details: `Updated assessment type ${payload.label}` });
    } else {
      const item: AssessmentTypeConfig = {
        id: payload.id || 'astype-' + Date.now(),
        code: String(payload.code).toLowerCase().replace(/\s+/g, '_'),
        label: payload.label,
        labelBn: payload.labelBn || payload.label,
        category: payload.category || 'exam',
        active: payload.active !== false,
        order: payload.order ?? db.assessmentTypes.length + 1,
        description: payload.description
      };
      db.assessmentTypes.push(item);
      addAuditLog({ req, action: 'ASSESSMENT_TYPE_CREATED', entity: 'AssessmentType', targetId: item.id, details: `Created assessment type ${item.label}` });
    }
    saveDatabase(db);
    res.json([...db.assessmentTypes].sort((a, b) => a.order - b.order));
  });

  app.delete('/api/assessment-types/:id', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    db.assessmentTypes = (db.assessmentTypes || []).filter(t => t.id !== req.params.id);
    addAuditLog({ req, action: 'ASSESSMENT_TYPE_DELETED', entity: 'AssessmentType', targetId: req.params.id, details: `Removed assessment type ${req.params.id}` });
    saveDatabase(db);
    res.json(db.assessmentTypes);
  });

  app.get('/api/difficulty-levels', (_req, res) => {
    db.difficultyLevels = Array.isArray(db.difficultyLevels) ? db.difficultyLevels : [];
    res.json([...db.difficultyLevels].sort((a, b) => a.order - b.order));
  });

  app.post('/api/difficulty-levels', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    db.difficultyLevels = Array.isArray(db.difficultyLevels) ? db.difficultyLevels : [];
    const payload = req.body as Partial<DifficultyLevelConfig>;
    if (!payload.code || !payload.label) {
      res.status(400).json({ error: 'code and label are required.' });
      return;
    }
    const idx = payload.id ? db.difficultyLevels.findIndex(d => d.id === payload.id) : -1;
    if (idx !== -1) {
      db.difficultyLevels[idx] = { ...db.difficultyLevels[idx], ...payload } as DifficultyLevelConfig;
    } else {
      db.difficultyLevels.push({
        id: payload.id || 'diff-' + Date.now(),
        code: String(payload.code).toLowerCase().replace(/\s+/g, '_'),
        label: payload.label,
        labelBn: payload.labelBn || payload.label,
        order: payload.order ?? db.difficultyLevels.length + 1,
        active: payload.active !== false
      });
    }
    addAuditLog({ req, action: 'DIFFICULTY_LEVEL_SAVED', entity: 'DifficultyLevel', targetId: payload.code, details: `Saved difficulty ${payload.label}` });
    saveDatabase(db);
    res.json([...db.difficultyLevels].sort((a, b) => a.order - b.order));
  });

  // Centralized Question Bank (Search, Review, Versioning, Bulk Actions, Validated Import)
  function maskBankQuestionForStudent(q: BankQuestion): BankQuestion {
    return {
      ...q,
      correctOptionId: undefined,
      correctOptionIds: undefined,
      numericalAnswer: undefined,
      trueFalseAnswer: undefined,
      acceptableAnswers: undefined,
      explanationBn: '',
      explanationEn: '',
      solutionBn: undefined,
      solutionEn: undefined
    };
  }

  app.get('/api/question-bank', requireAuth, (req: AuthedRequest, res) => {
    db.questionBank = Array.isArray(db.questionBank) ? db.questionBank : [];
    const isStaff = isAdminRole(req.authUser!.role) || req.authUser!.role === 'teacher';
    const {
      programId,
      boardId,
      mediumId,
      classId,
      subject,
      courseId,
      chapter,
      topic,
      difficulty,
      type,
      year,
      tags,
      status,
      createdBy,
      search,
      page,
      limit
    } = req.query;

    const filtered = db.questionBank.filter(q => {
      if (!isStaff && q.status !== 'published' && q.status !== 'approved') return false;
      if (status && status !== 'all' && q.status !== String(status)) return false;
      if (!status && isStaff && q.status === 'archived') return false;
      if (programId && programId !== 'all' && q.programId !== String(programId)) return false;
      if (boardId && boardId !== 'all' && q.boardId !== String(boardId)) return false;
      if (mediumId && mediumId !== 'all' && q.mediumId !== String(mediumId)) return false;
      if (classId && classId !== 'all' && q.classId !== String(classId)) return false;
      if (courseId && courseId !== 'all' && q.courseId !== String(courseId)) return false;
      if (subject && subject !== 'all' && !(q.subject || '').toLowerCase().includes(String(subject).toLowerCase())) return false;
      if (chapter && chapter !== 'all') {
        const ch = (q.chapter || '').toLowerCase();
        const tp = (q.topic || '').toLowerCase();
        if (!ch.includes(String(chapter).toLowerCase()) && !tp.includes(String(chapter).toLowerCase())) return false;
      }
      if (topic && topic !== 'all' && !(q.topic || '').toLowerCase().includes(String(topic).toLowerCase())) return false;
      if (difficulty && difficulty !== 'all' && q.difficulty !== String(difficulty)) return false;
      if (type && type !== 'all' && q.type !== String(type)) return false;
      if (year && year !== 'all' && String(q.year || '') !== String(year)) return false;
      if (createdBy && createdBy !== 'all' && q.createdBy !== String(createdBy)) return false;
      if (tags && tags !== 'all') {
        const reqTags = String(tags).split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
        const qTags = (q.tags || []).map(t => t.toLowerCase());
        if (reqTags.length > 0 && !reqTags.some(rt => qTags.includes(rt))) return false;
      }
      if (search) {
        const s = String(search).toLowerCase();
        const hit =
          q.questionText.toLowerCase().includes(s) ||
          (q.questionTextBn || '').toLowerCase().includes(s) ||
          (q.topic || '').toLowerCase().includes(s) ||
          (q.chapter || '').toLowerCase().includes(s) ||
          (q.subject || '').toLowerCase().includes(s) ||
          (q.source || '').toLowerCase().includes(s) ||
          (q.tags || []).some(t => t.toLowerCase().includes(s));
        if (!hit) return false;
      }
      return true;
    });

    const total = filtered.length;
    const pageNum = Math.max(1, Number(page || 1));
    const pageSize = Math.max(1, Math.min(200, Number(limit || 50)));
    const paged = page || limit ? filtered.slice((pageNum - 1) * pageSize, pageNum * pageSize) : filtered;
    const safeItems = isStaff ? paged : paged.map(maskBankQuestionForStudent);

    res.json({
      items: safeItems,
      total,
      page: pageNum,
      limit: pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize))
    });
  });

  app.get('/api/question-bank/:id/versions', requireAdminOrTeacher, (req, res) => {
    db.questionVersions = Array.isArray(db.questionVersions) ? db.questionVersions : [];
    const versions = db.questionVersions
      .filter(v => v.questionId === req.params.id)
      .sort((a, b) => b.version - a.version);
    res.json(versions);
  });

  app.post('/api/question-bank', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    if (
      !teacherHasPermission(req.authUser!, 'grading') &&
      !teacherHasPermission(req.authUser!, 'course_manage') &&
      !teacherHasPermission(req.authUser!, 'content_manage')
    ) {
      res.status(403).json({ error: 'Missing permission to create or edit questions.' });
      return;
    }
    db.questionBank = Array.isArray(db.questionBank) ? db.questionBank : [];
    db.questionVersions = Array.isArray(db.questionVersions) ? db.questionVersions : [];
    const body = req.body as Partial<BankQuestion>;
    if (!body.questionText && !body.questionTextBn) {
      res.status(400).json({ error: 'Question statement (English or Bengali) is required.' });
      return;
    }
    const now = new Date().toISOString();
    const isAdmin = isAdminRole(req.authUser!.role);
    const idx = body.id ? db.questionBank.findIndex(q => q.id === body.id) : -1;

    if (idx !== -1) {
      const existing = db.questionBank[idx];
      if (!isAdmin && existing.createdBy && existing.createdBy !== req.authUser!.id && !teacherHasPermission(req.authUser!, 'course_manage')) {
        res.status(403).json({ error: 'Teachers can only edit questions within their authorized scope.' });
        return;
      }
      const materialChanged =
        existing.questionText !== (body.questionText ?? existing.questionText) ||
        existing.questionTextBn !== (body.questionTextBn ?? existing.questionTextBn) ||
        existing.correctOptionId !== body.correctOptionId ||
        existing.numericalAnswer !== body.numericalAnswer ||
        existing.trueFalseAnswer !== body.trueFalseAnswer ||
        JSON.stringify(existing.options || []) !== JSON.stringify(body.options ?? existing.options ?? []) ||
        JSON.stringify(existing.correctOptionIds || []) !== JSON.stringify(body.correctOptionIds ?? existing.correctOptionIds ?? []);

      if (existing.status === 'published' && materialChanged) {
        const snapshotVersion: QuestionVersionRecord = {
          id: 'qv-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
          questionId: existing.id,
          version: existing.version || 1,
          changedBy: req.authUser!.id,
          changedByName: req.authUser!.name,
          changedAt: now,
          changeSummary: 'Edited published question (historical attempts preserved at previous version)',
          oldSummary: existing.questionText.slice(0, 120),
          newSummary: (body.questionText || existing.questionText).slice(0, 120),
          snapshot: JSON.parse(JSON.stringify(existing))
        };
        db.questionVersions.unshift(snapshotVersion);
      }

      const nextVersion = existing.status === 'published' && materialChanged ? (existing.version || 1) + 1 : existing.version || 1;
      const requestedStatus = body.status || existing.status;
      const resolvedStatus: BankQuestion['status'] = !isAdmin && requestedStatus === 'published' ? 'in_review' : requestedStatus;

      db.questionBank[idx] = {
        ...existing,
        ...body,
        id: existing.id,
        status: resolvedStatus,
        version: nextVersion,
        updatedAt: now
      };
      addAuditLog({
        req,
        action: 'QUESTION_UPDATED',
        entity: 'BankQuestion',
        targetId: existing.id,
        details: `Updated question ${existing.id} (v${nextVersion}, status=${resolvedStatus})`
      });
      saveDatabase(db);
      res.json({ success: true, question: db.questionBank[idx] });
      return;
    }

    const initialStatus: BankQuestion['status'] =
      body.status && (isAdmin || body.status === 'draft' || body.status === 'in_review')
        ? body.status
        : isAdmin
        ? 'published'
        : 'in_review';

    const newQ: BankQuestion = {
      id: body.id || 'qb-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      questionText: body.questionText || body.questionTextBn || '',
      questionTextBn: body.questionTextBn || body.questionText || '',
      type: body.type || 'mcq',
      options: body.options || [
        { id: 'a', text: 'Option A', textBn: 'বিকল্প ক' },
        { id: 'b', text: 'Option B', textBn: 'বিকল্প খ' },
        { id: 'c', text: 'Option C', textBn: 'বিকল্প গ' },
        { id: 'd', text: 'Option D', textBn: 'বিকল্প ঘ' }
      ],
      correctOptionId: body.correctOptionId,
      correctOptionIds: body.correctOptionIds,
      numericalAnswer: body.numericalAnswer,
      tolerance: body.tolerance ?? 0.1,
      trueFalseAnswer: body.trueFalseAnswer,
      acceptableAnswers: body.acceptableAnswers,
      explanationBn: body.explanationBn || '',
      explanationEn: body.explanationEn || '',
      solutionBn: body.solutionBn || body.explanationBn || '',
      solutionEn: body.solutionEn || body.explanationEn || '',
      hintBn: body.hintBn,
      hintEn: body.hintEn,
      marks: Number(body.marks || 1),
      negativeMarks: body.negativeMarks !== undefined ? Number(body.negativeMarks) : undefined,
      timeEstimateSeconds: body.timeEstimateSeconds ? Number(body.timeEstimateSeconds) : 60,
      subject: body.subject || 'Physics',
      subjectId: body.subjectId,
      programId: body.programId,
      boardId: body.boardId,
      mediumId: body.mediumId,
      classId: body.classId,
      classLevel: body.classLevel || 'Class 12',
      examType: body.examType,
      courseId: body.courseId,
      chapterId: body.chapterId,
      chapter: body.chapter || body.topic || 'General Physics',
      topicId: body.topicId,
      topic: body.topic || body.chapter || 'General Physics',
      difficulty: body.difficulty || 'medium',
      tags: Array.isArray(body.tags) ? body.tags : [],
      source: body.source,
      year: body.year ? Number(body.year) : undefined,
      status: initialStatus,
      createdBy: req.authUser!.id,
      createdByName: req.authUser!.name,
      reviewedBy: initialStatus === 'published' ? req.authUser!.id : undefined,
      reviewedByName: initialStatus === 'published' ? req.authUser!.name : undefined,
      reviewedAt: initialStatus === 'published' ? now : undefined,
      version: 1,
      createdAt: now,
      updatedAt: now
    };
    db.questionBank.unshift(newQ);
    addAuditLog({
      req,
      action: 'QUESTION_CREATED',
      entity: 'BankQuestion',
      targetId: newQ.id,
      details: `Created question in Question Bank (${newQ.type}, ${newQ.difficulty}, status=${newQ.status})`
    });
    saveDatabase(db);
    res.json({ success: true, question: newQ });
  });

  app.post('/api/question-bank/:id/review', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    const q = (db.questionBank || []).find(item => item.id === req.params.id);
    if (!q) {
      res.status(404).json({ error: 'Question not found.' });
      return;
    }
    const { status, reviewNotes } = req.body as { status: BankQuestion['status']; reviewNotes?: string };
    const isAdmin = isAdminRole(req.authUser!.role);
    if (!isAdmin && (status === 'approved' || status === 'published' || status === 'deprecated')) {
      res.status(403).json({ error: 'Only authorized admins or reviewers can approve or publish questions.' });
      return;
    }
    const prevStatus = q.status;
    q.status = status;
    q.reviewNotes = reviewNotes || q.reviewNotes;
    q.reviewedBy = req.authUser!.id;
    q.reviewedByName = req.authUser!.name;
    q.reviewedAt = new Date().toISOString();
    q.updatedAt = new Date().toISOString();

    addAuditLog({
      req,
      action: 'QUESTION_REVIEW_CHANGED',
      entity: 'BankQuestion',
      targetId: q.id,
      details: `Changed status ${prevStatus} -> ${status}${reviewNotes ? ` (${reviewNotes})` : ''}`
    });
    saveDatabase(db);
    res.json({ success: true, question: q });
  });

  app.post('/api/question-bank/bulk', requirePermission('content_manage', 'academic_structure'), (req: AuthedRequest, res) => {
    const { ids, action, difficulty, tags, topic, chapter } = req.body as {
      ids: string[];
      action: 'publish' | 'unpublish' | 'archive' | 'change_difficulty' | 'change_tags' | 'assign_topic';
      difficulty?: string;
      tags?: string[];
      topic?: string;
      chapter?: string;
    };
    if (!Array.isArray(ids) || ids.length === 0 || !action) {
      res.status(400).json({ error: 'Question ids array and bulk action are required.' });
      return;
    }
    const idSet = new Set(ids);
    let updatedCount = 0;
    const now = new Date().toISOString();

    (db.questionBank || []).forEach(q => {
      if (!idSet.has(q.id)) return;
      updatedCount++;
      q.updatedAt = now;
      if (action === 'publish') q.status = 'published';
      else if (action === 'unpublish') q.status = 'draft';
      else if (action === 'archive') q.status = 'archived';
      else if (action === 'change_difficulty' && difficulty) q.difficulty = difficulty;
      else if (action === 'change_tags' && Array.isArray(tags)) q.tags = tags;
      else if (action === 'assign_topic') {
        if (topic) q.topic = topic;
        if (chapter) q.chapter = chapter;
      }
    });

    addAuditLog({
      req,
      action: 'QUESTION_BULK_ACTION',
      entity: 'BankQuestion',
      targetId: `${updatedCount} items`,
      details: `Executed bulk '${action}' on ${updatedCount} question(s)`
    });
    saveDatabase(db);
    res.json({ success: true, updatedCount });
  });

  app.post('/api/question-bank/import', requirePermission('content_manage', 'academic_structure'), (req: AuthedRequest, res) => {
    const { format, rawText, rows } = req.body as {
      format?: 'json' | 'csv';
      rawText?: string;
      rows?: Record<string, unknown>[];
    };
    let parsedRows: Record<string, unknown>[] = [];
    try {
      if (Array.isArray(rows)) {
        parsedRows = rows;
      } else if (format === 'csv' && rawText) {
        const lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        if (lines.length < 2) {
          res.status(400).json({ error: 'CSV import requires a header row and at least one data row.' });
          return;
        }
        const splitCsvLine = (line: string) => {
          const out: string[] = [];
          let cur = '';
          let inQuotes = false;
          for (let i = 0; i < line.length; i++) {
            const ch = line[i];
            if (ch === '"') {
              inQuotes = !inQuotes;
            } else if (ch === ',' && !inQuotes) {
              out.push(cur.trim());
              cur = '';
            } else {
              cur += ch;
            }
          }
          out.push(cur.trim());
          return out;
        };
        const headers = splitCsvLine(lines[0]);
        parsedRows = lines.slice(1).map(line => {
          const cols = splitCsvLine(line);
          const obj: Record<string, unknown> = {};
          headers.forEach((h, idx) => {
            obj[h] = cols[idx] ?? '';
          });
          return obj;
        });
      } else if (rawText) {
        const parsed = JSON.parse(rawText);
        parsedRows = Array.isArray(parsed) ? parsed : Array.isArray(parsed.questions) ? parsed.questions : [];
      }
    } catch {
      res.status(400).json({ error: 'Failed to parse import payload. Provide valid JSON array or CSV rows.' });
      return;
    }

    if (parsedRows.length === 0) {
      res.status(400).json({ error: 'No question rows found to import.' });
      return;
    }

    const errors: { row: number; reason: string }[] = [];
    const existingTexts = new Set((db.questionBank || []).map(q => q.questionText.trim().toLowerCase()));
    const validQuestions: BankQuestion[] = [];
    const now = new Date().toISOString();

    parsedRows.forEach((row, idx) => {
      const rowNum = idx + 1;
      const qText = String(row.questionText || '').trim();
      const qTextBn = String(row.questionTextBn || qText).trim();
      const type = String(row.type || 'mcq') as BankQuestion['type'];
      const topic = String(row.topic || '').trim();
      const subject = String(row.subject || 'Physics').trim();
      const difficulty = String(row.difficulty || 'medium').trim().toLowerCase();

      if (!qText) {
        errors.push({ row: rowNum, reason: 'Missing questionText.' });
        return;
      }
      if (!topic) {
        errors.push({ row: rowNum, reason: 'Missing topic.' });
        return;
      }
      if (!['mcq', 'multiple_select', 'numerical', 'true_false', 'short_answer'].includes(type)) {
        errors.push({ row: rowNum, reason: `Unsupported question type '${type}'.` });
        return;
      }
      if (existingTexts.has(qText.toLowerCase())) {
        errors.push({ row: rowNum, reason: 'Duplicate question already exists in Question Bank.' });
        return;
      }

      let options = Array.isArray(row.options) ? (row.options as BankQuestion['options']) : undefined;
      if (!options && (type === 'mcq' || type === 'multiple_select')) {
        const optA = String(row.optionA || '').trim();
        const optB = String(row.optionB || '').trim();
        const optC = String(row.optionC || '').trim();
        const optD = String(row.optionD || '').trim();
        if (optA && optB) {
          options = [
            { id: 'a', text: optA, textBn: String(row.optionABn || optA) },
            { id: 'b', text: optB, textBn: String(row.optionBBn || optB) },
            ...(optC ? [{ id: 'c', text: optC, textBn: String(row.optionCBn || optC) }] : []),
            ...(optD ? [{ id: 'd', text: optD, textBn: String(row.optionDBn || optD) }] : [])
          ];
        }
      }
      if ((type === 'mcq' || type === 'multiple_select') && (!options || options.length < 2)) {
        errors.push({ row: rowNum, reason: 'MCQ / Multiple Select requires at least 2 options.' });
        return;
      }

      existingTexts.add(qText.toLowerCase());
      validQuestions.push({
        id: 'qb-imp-' + Date.now() + '-' + rowNum,
        questionText: qText,
        questionTextBn: qTextBn,
        type,
        options,
        correctOptionId: row.correctOptionId ? String(row.correctOptionId).trim().toLowerCase() : undefined,
        correctOptionIds: row.correctOptionIds
          ? Array.isArray(row.correctOptionIds)
            ? row.correctOptionIds.map(String)
            : String(row.correctOptionIds).split('|').map(s => s.trim()).filter(Boolean)
          : undefined,
        numericalAnswer: row.numericalAnswer !== undefined && row.numericalAnswer !== '' ? Number(row.numericalAnswer) : undefined,
        tolerance: row.tolerance !== undefined && row.tolerance !== '' ? Number(row.tolerance) : 0.1,
        trueFalseAnswer:
          typeof row.trueFalseAnswer === 'boolean'
            ? row.trueFalseAnswer
            : row.trueFalseAnswer !== undefined && row.trueFalseAnswer !== ''
            ? String(row.trueFalseAnswer).toLowerCase() === 'true'
            : undefined,
        acceptableAnswers: row.acceptableAnswers
          ? Array.isArray(row.acceptableAnswers)
            ? row.acceptableAnswers.map(String)
            : String(row.acceptableAnswers).split('|').map(s => s.trim()).filter(Boolean)
          : undefined,
        explanationBn: String(row.explanationBn || row.explanationEn || ''),
        explanationEn: String(row.explanationEn || row.explanationBn || ''),
        solutionBn: String(row.solutionBn || row.explanationBn || ''),
        solutionEn: String(row.solutionEn || row.explanationEn || ''),
        hintBn: row.hintBn ? String(row.hintBn) : undefined,
        hintEn: row.hintEn ? String(row.hintEn) : undefined,
        marks: Number(row.marks || 1),
        negativeMarks: row.negativeMarks !== undefined && row.negativeMarks !== '' ? Number(row.negativeMarks) : undefined,
        subject,
        programId: row.programId ? String(row.programId) : undefined,
        classLevel: String(row.classLevel || 'Class 12'),
        chapter: String(row.chapter || topic),
        topic,
        difficulty,
        tags: row.tags
          ? Array.isArray(row.tags)
            ? row.tags.map(String)
            : String(row.tags).split('|').map(s => s.trim()).filter(Boolean)
          : [],
        source: row.source ? String(row.source) : 'Imported',
        year: row.year ? Number(row.year) : undefined,
        status: (row.status as BankQuestion['status']) || 'in_review',
        createdBy: req.authUser!.id,
        createdByName: req.authUser!.name,
        version: 1,
        createdAt: now,
        updatedAt: now
      });
    });

    if (errors.length > 0 && validQuestions.length === 0) {
      res.status(400).json({ success: false, importedCount: 0, errors });
      return;
    }

    db.questionBank = [...validQuestions, ...(db.questionBank || [])];
    addAuditLog({
      req,
      action: 'QUESTION_BANK_IMPORT',
      entity: 'BankQuestion',
      targetId: `${validQuestions.length} rows`,
      details: `Imported ${validQuestions.length} valid question(s); rejected ${errors.length} invalid row(s)`
    });
    saveDatabase(db);
    res.json({ success: true, importedCount: validQuestions.length, errors });
  });

  app.delete('/api/question-bank/:id', requirePermission('content_manage', 'academic_structure'), (req: AuthedRequest, res) => {
    const q = (db.questionBank || []).find(item => item.id === req.params.id);
    if (!q) {
      res.status(404).json({ error: 'Question not found.' });
      return;
    }
    const referencedInAttempts = db.examAttempts.some(a =>
      (a.questionSnapshots || []).some(sq => sq.bankQuestionId === q.id || sq.id === q.id)
    );
    if (referencedInAttempts) {
      // Safe soft-archive when referenced by existing attempts
      q.status = 'archived';
      q.updatedAt = new Date().toISOString();
      addAuditLog({
        req,
        action: 'QUESTION_ARCHIVED',
        entity: 'BankQuestion',
        targetId: q.id,
        details: `Archived question ${q.id} (preserved for historical attempts)`
      });
    } else {
      db.questionBank = (db.questionBank || []).filter(item => item.id !== q.id);
      addAuditLog({
        req,
        action: 'QUESTION_DELETED',
        entity: 'BankQuestion',
        targetId: q.id,
        details: `Deleted unused question ${q.id}`
      });
    }
    saveDatabase(db);
    res.json({ success: true, archived: referencedInAttempts });
  });

  // Exams & Server-Authoritative Grading
  app.get('/api/exams', (req: AuthedRequest, res) => {
    sweepExpiredExamSessions();
    const isStaff = Boolean(req.authUser && (isAdminRole(req.authUser.role) || req.authUser.role === 'teacher'));
    if (isStaff) {
      res.json(db.exams);
      return;
    }
    const list = db.exams
      .filter(
        e =>
          !e.archived &&
          e.publicationStatus !== 'draft' &&
          e.publicationStatus !== 'unpublished' &&
          e.publicationStatus !== 'archived'
      )
      .map(e => {
        const sanitized = sanitizeExamForCaller(e, req.authUser);
        return studentCanAccessExam(req.authUser, e) ? sanitized : { ...sanitized, questions: [] };
      });
    res.json(list);
  });

  app.get('/api/exams/:id', (req: AuthedRequest, res) => {
    sweepExpiredExamSessions();
    const exam = db.exams.find(e => e.id === req.params.id);
    if (!exam) {
      res.status(404).json({ error: 'Exam not found' });
      return;
    }
    const isStaff = Boolean(req.authUser && (isAdminRole(req.authUser.role) || req.authUser.role === 'teacher'));
    if (
      !isStaff &&
      (exam.archived ||
        exam.publicationStatus === 'draft' ||
        exam.publicationStatus === 'unpublished' ||
        exam.publicationStatus === 'archived')
    ) {
      res.status(404).json({ error: 'Exam not found' });
      return;
    }
    if (!isStaff && !studentCanAccessExam(req.authUser, exam)) {
      res.status(403).json({ error: 'Enroll in the associated course or batch to access this exam.' });
      return;
    }
    res.json(sanitizeExamForCaller(exam, req.authUser));
  });

  app.post('/api/exams/select-questions', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    const questions = resolveExamQuestions(req.body || {});
    res.json({
      success: true,
      count: questions.length,
      totalMarks: questions.reduce((sum, q) => sum + Number(q.marks || 0), 0),
      questions
    });
  });

  app.post('/api/exams', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    if (
      !teacherHasPermission(req.authUser!, 'grading') &&
      !teacherHasPermission(req.authUser!, 'course_manage')
    ) {
      res.status(403).json({ error: 'Missing grading or course_manage permission for exams.' });
      return;
    }
    const examData = req.body as Partial<Exam>;
    if (!teacherCanAccessScope(req.authUser!, { courseId: examData.courseId, batchId: examData.batchId, programId: examData.programId })) {
      res.status(403).json({ error: 'You are not assigned to this course, batch, or program.' });
      return;
    }
    const matchedCourse = examData.courseId ? db.courses.find(c => c.id === examData.courseId) : undefined;
    const resolvedProgramId = examData.programId || matchedCourse?.programId;
    const resolvedQuestions = resolveExamQuestions(examData);
    const now = new Date().toISOString();
    const idx = examData.id ? db.exams.findIndex(e => e.id === examData.id) : -1;

    if (idx !== -1) {
      const existing = db.exams[idx];
      const nextQuestions = resolvedQuestions.length > 0 ? resolvedQuestions : existing.questions;
      const calculatedTotal = nextQuestions.reduce((s, q) => s + Number(q.marks || 0), 0);
      const { id: _ignoreId, createdAt: _ignoreCreatedAt, createdBy: _ignoreCreatedBy, ...safeExamPatch } = examData;
      db.exams[idx] = {
        ...existing,
        ...safeExamPatch,
        id: existing.id,
        programId: resolvedProgramId || existing.programId,
        questions: nextQuestions,
        totalMarks: examData.totalMarks || calculatedTotal || existing.totalMarks,
        updatedAt: now
      };
      addAuditLog({ req, action: 'EXAM_UPDATED', entity: 'Exam', targetId: examData.id, details: `Updated exam: ${examData.title || existing.title}` });
    } else {
      const calculatedTotal = resolvedQuestions.reduce((s, q) => s + Number(q.marks || 0), 0);
      const pubMode = examData.resultPublicationMode || 'immediate';
      const newExam: Exam = {
        ...(examData as Exam),
        programId: resolvedProgramId,
        id: 'exam-' + Date.now(),
        assessmentType: examData.assessmentType || 'mock_test',
        scheduledStart: examData.scheduledStart || now,
        scheduledEnd: examData.scheduledEnd || new Date(Date.now() + 86400000 * 7).toISOString(),
        status: examData.status || 'active',
        publicationStatus: examData.publicationStatus || 'published',
        maxAttempts: examData.maxAttempts ?? 3,
        randomizeQuestions: examData.randomizeQuestions ?? false,
        shuffleOptions: examData.shuffleOptions ?? false,
        allowedNavigation: examData.allowedNavigation || 'free',
        questionSelectionMode: examData.questionSelectionMode || 'manual',
        resultPublicationMode: pubMode,
        resultStatus: examData.resultStatus || (pubMode === 'immediate' ? 'published' : 'hidden'),
        showExplanations: examData.showExplanations !== false,
        totalMarks: Number(examData.totalMarks || calculatedTotal || 100),
        passMarks: Number(examData.passMarks || Math.ceil((Number(examData.totalMarks || calculatedTotal || 100)) * 0.4)),
        negativeMarking: Number(examData.negativeMarking || 0),
        questions: resolvedQuestions,
        instructionsBn: examData.instructionsBn || ['প্রতিটি প্রশ্ন মনোযোগ দিয়ে পড়ে উত্তর দাও।'],
        instructionsEn: examData.instructionsEn || ['Read each question carefully before answering.'],
        createdBy: req.authUser!.id,
        createdAt: now,
        updatedAt: now
      };
      db.exams.unshift(newExam);
      addAuditLog({ req, action: 'EXAM_CREATED', entity: 'Exam', targetId: newExam.id, details: `Created exam: ${newExam.title} (${newExam.questions.length} Qs)` });

      if (newExam.publicationStatus !== 'draft') {
        void emitPlatformNotificationEvent(db, {
          idempotencyKey: `exam-sched:${newExam.id}`,
          type: 'exam',
          category: 'academic',
          eventType: 'exam_scheduled',
          priority: 'important',
          title: `Exam Scheduled: ${newExam.title}`,
          titleBn: `নতুন পরীক্ষা প্রকাশিত হয়েছে: ${newExam.titleBn || newExam.title}`,
          message: `${newExam.totalMarks} Marks ${newExam.subject} exam (${newExam.durationMinutes} min) is ${newExam.status}.`,
          messageBn: `${newExam.subject} এর উপর ${newExam.totalMarks} নম্বরের পরীক্ষা (${newExam.durationMinutes} মিনিট) যুক্ত হয়েছে।`,
          audience: {
            target: newExam.batchId ? 'batch' : newExam.courseId ? 'course' : newExam.programId ? 'program' : 'all',
            targetId: newExam.batchId || newExam.courseId || newExam.programId,
            batchId: newExam.batchId,
            courseId: newExam.courseId,
            programId: newExam.programId
          },
          deepLink: { section: 'exams', examId: newExam.id, courseId: newExam.courseId, batchId: newExam.batchId },
          relatedEntityType: 'exam',
          relatedEntityId: newExam.id,
          channels: ['in_app', 'web', 'push', 'email'],
          actorId: req.authUser!.id,
          actorName: req.authUser!.name
        });
      }
    }
    saveDatabase(db);
    broadcastEvent('updated', 'exams');
    broadcastEvent('created', 'notifications');
    res.json(db.exams);
  });

  app.post('/api/exams/toggle', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    const { examId } = req.body;
    const target = db.exams.find(e => e.id === examId);
    if (target) {
      target.status = target.status === 'active' ? 'completed' : 'active';
      addAuditLog({ req, action: 'EXAM_STATUS_TOGGLED', entity: 'Exam', targetId: target.id, details: `Exam ${target.title} status=${target.status}` });
      saveDatabase(db);
      broadcastEvent('updated', 'exams');
    }
    res.json(db.exams);
  });

  app.post('/api/exams/archive', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    const { examId } = req.body;
    const target = db.exams.find(e => e.id === examId);
    if (target) {
      target.archived = !target.archived;
      addAuditLog({ req, action: 'EXAM_ARCHIVE_TOGGLED', entity: 'Exam', targetId: target.id, details: `Exam ${target.title} archived=${target.archived}` });
      saveDatabase(db);
      broadcastEvent('updated', 'exams');
    }
    res.json(db.exams);
  });

  app.delete('/api/exams/:id', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    db.exams = db.exams.filter(e => e.id !== req.params.id);
    addAuditLog({ req, action: 'EXAM_DELETED', entity: 'Exam', targetId: req.params.id, details: `Deleted exam ${req.params.id}` });
    saveDatabase(db);
    broadcastEvent('deleted', 'exams');
    res.json(db.exams);
  });

  app.post('/api/exams/:id/duplicate', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    const sourceExam = db.exams.find(e => e.id === req.params.id);
    if (!sourceExam) {
      res.status(404).json({ error: 'Exam not found' });
      return;
    }
    const duplicatedExam: Exam = {
      ...JSON.parse(JSON.stringify(sourceExam)),
      id: 'exam-' + Date.now(),
      title: `${sourceExam.title} (Copy)`,
      titleBn: `${sourceExam.titleBn} (কপি)`,
      status: 'upcoming',
      questions: sourceExam.questions.map(q => ({
        ...q,
        id: 'q-' + Date.now() + '-' + Math.floor(Math.random() * 1000)
      }))
    };
    db.exams.unshift(duplicatedExam);
    addAuditLog({ req, action: 'EXAM_DUPLICATED', entity: 'Exam', targetId: duplicatedExam.id, details: `Duplicated ${sourceExam.title}` });
    saveDatabase(db);
    broadcastEvent('created', 'exams');
    res.json(duplicatedExam);
  });

  app.post('/api/exams/:id/start', requireAuth, (req: AuthedRequest, res) => {
    sweepExpiredExamSessions();
    const exam = db.exams.find(e => e.id === req.params.id);
    if (!exam || exam.archived) {
      res.status(404).json({ error: 'Exam not found or archived.' });
      return;
    }
    const studentId = req.authUser!.id;
    const isStaff = isAdminRole(req.authUser!.role) || req.authUser!.role === 'teacher';
    const nowMsCheck = Date.now();
    if (!isStaff && exam.status !== 'active') {
      res.status(403).json({ error: 'This exam is not currently active.' });
      return;
    }
    if (!isStaff) {
      const startMs = exam.scheduledStart ? Date.parse(exam.scheduledStart) : NaN;
      const endMs = exam.scheduledEnd ? Date.parse(exam.scheduledEnd) : NaN;
      if (!Number.isNaN(startMs) && nowMsCheck < startMs) {
        res.status(403).json({ error: 'This exam window has not started yet.' });
        return;
      }
      if (!Number.isNaN(endMs) && nowMsCheck > endMs) {
        res.status(403).json({ error: 'This exam window has already closed.' });
        return;
      }
    }
    if (!isStaff && !studentCanAccessExam(req.authUser, exam)) {
      res.status(403).json({ error: 'You are not enrolled or authorized for this exam.' });
      return;
    }

    const existingAttempts = db.examAttempts.filter(
      a => a.examId === exam.id && a.studentId === studentId
    );
    if (!isStaff && exam.maxAttempts && existingAttempts.length >= exam.maxAttempts) {
      res.status(403).json({
        error: `Maximum attempts limit (${exam.maxAttempts}) reached for this exam.`
      });
      return;
    }

    db.examSessions = Array.isArray(db.examSessions) ? db.examSessions : [];
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const deviceId = String(req.body?.deviceId || req.headers['x-portal'] || 'web');

    let session = db.examSessions.find(
      s => s.examId === exam.id && s.studentId === studentId && !s.submittedAt && s.expiresAt > nowMs
    );
    let resumed = false;

    if (!session) {
      let frozenQuestions = JSON.parse(JSON.stringify(exam.questions || [])) as Question[];
      if (exam.randomizeQuestions && frozenQuestions.length > 1) {
        frozenQuestions = [...frozenQuestions].sort(() => Math.random() - 0.5);
      }
      const optionOrders: Record<string, string[]> = {};
      if (exam.shuffleOptions) {
        frozenQuestions.forEach(q => {
          if (q.options && q.options.length > 1) {
            optionOrders[q.id] = [...q.options].sort(() => Math.random() - 0.5).map(o => o.id);
          }
        });
      }

      session = {
        id: 'exsess-' + nowMs + '-' + Math.floor(Math.random() * 1000),
        examId: exam.id,
        studentId,
        attemptNumber: existingAttempts.length + 1,
        status: 'active',
        startedAt: nowIso,
        expiresAt: nowMs + Math.max(1, exam.durationMinutes) * 60 * 1000,
        lastSavedAt: nowIso,
        activeDeviceId: deviceId,
        questionSnapshots: frozenQuestions,
        optionOrders: Object.keys(optionOrders).length > 0 ? optionOrders : undefined,
        answers: {},
        answerTimestamps: {},
        markedForReview: {},
        securityEvents: [
          {
            event: 'ATTEMPT_STARTED',
            timestamp: nowIso,
            actorId: studentId,
            actorName: req.authUser!.name,
            details: `Started attempt #${existingAttempts.length + 1} on ${deviceId}`
          }
        ]
      };
      db.examSessions.unshift(session);
      emitLearningEvent({
        studentId,
        eventType: 'EXAM_STARTED',
        courseId: exam.courseId,
        programId: exam.programId,
        batchId: exam.batchId,
        title: exam.titleBn || exam.title,
        platform: deviceId === 'mobile' ? 'mobile' : 'web',
        metadata: { examId: exam.id, sessionId: session.id, attemptNumber: session.attemptNumber || 1 },
        createdAt: nowIso
      });
      addAuditLog({
        req,
        action: 'ATTEMPT_STARTED',
        entity: 'ExamAttempt',
        targetId: session.id,
        details: `${req.authUser!.name} started ${exam.title} (Attempt #${session.attemptNumber})`
      });
    } else {
      resumed = true;
      session.activeDeviceId = deviceId;
      session.securityEvents = [
        ...(session.securityEvents || []),
        {
          event: 'ATTEMPT_RESUMED',
          timestamp: nowIso,
          actorId: studentId,
          actorName: req.authUser!.name,
          details: `Resumed active session on ${deviceId}`
        }
      ];
    }

    saveDatabase(db);
    const remainingSeconds = Math.max(0, Math.floor((session.expiresAt - Date.now()) / 1000));
    const safeSessionQuestions = sanitizeQuestionsForStudentSession(
      session.questionSnapshots || exam.questions || [],
      session.optionOrders
    );
    const safeExam: Exam = {
      ...sanitizeExamForCaller(exam, req.authUser),
      questions: safeSessionQuestions
    };

    res.json({
      success: true,
      resumed,
      session: {
        ...session,
        questionSnapshots: isStaff ? session.questionSnapshots : safeSessionQuestions
      },
      exam: safeExam,
      remainingSeconds
    });
  });

  app.post('/api/exams/:id/save-state', requireAuth, (req: AuthedRequest, res) => {
    sweepExpiredExamSessions();
    db.examSessions = Array.isArray(db.examSessions) ? db.examSessions : [];
    const studentId = req.authUser!.id;
    const requestedSessionId = req.body?.sessionId ? String(req.body.sessionId) : undefined;
    const session = db.examSessions.find(
      s =>
        s.examId === req.params.id &&
        s.studentId === studentId &&
        !s.submittedAt &&
        (!requestedSessionId || s.id === requestedSessionId)
    );
    if (!session) {
      res.status(409).json({ error: 'No active exam session found or attempt already finalized.' });
      return;
    }
    if (Date.now() > session.expiresAt + 30000) {
      sweepExpiredExamSessions();
      res.status(400).json({ error: 'Exam timer has expired and attempt was finalized.' });
      return;
    }

    const exam = db.exams.find(e => e.id === req.params.id);
    const validQIds = new Set((session.questionSnapshots || exam?.questions || []).map(q => q.id));
    const nowIso = new Date().toISOString();

    if (req.body?.answers !== undefined) {
      if (!req.body.answers || typeof req.body.answers !== 'object' || Array.isArray(req.body.answers)) {
        res.status(400).json({ error: 'answers must be a key-value map.' });
        return;
      }
      const incoming = req.body.answers as Record<string, string | number | boolean | string[]>;
      const invalidIds = Object.keys(incoming).filter(qid => !validQIds.has(qid));
      if (invalidIds.length > 0) {
        res.status(400).json({ error: `Invalid question IDs supplied: ${invalidIds.join(', ')}` });
        return;
      }
      for (const val of Object.values(incoming)) {
        if (typeof val === 'string' && val.length > 20000) {
          res.status(400).json({ error: 'Answer text exceeds maximum allowed length.' });
          return;
        }
      }
      session.answerTimestamps = session.answerTimestamps || {};
      Object.entries(incoming).forEach(([qid, val]) => {
        if (JSON.stringify(session.answers[qid]) !== JSON.stringify(val)) {
          session.answerTimestamps![qid] = nowIso;
        }
      });
      session.answers = incoming;
    }
    if (req.body?.markedForReview && typeof req.body.markedForReview === 'object') {
      session.markedForReview = req.body.markedForReview;
    }
    session.lastSavedAt = nowIso;
    saveDatabase(db);
    res.json({
      success: true,
      lastSavedAt: nowIso,
      remainingSeconds: Math.max(0, Math.floor((session.expiresAt - Date.now()) / 1000))
    });
  });

  app.post('/api/exams/submit', requireAuth, (req: AuthedRequest, res) => {
    const { examId, sessionId, studentId, studentName, answers } = req.body;
    const exam = db.exams.find(e => e.id === examId);
    if (!exam) {
      res.status(404).json({ error: 'Exam not found' });
      return;
    }

    const effectiveStudentId = req.authUser?.id || studentId;
    const isStaff = isAdminRole(req.authUser!.role) || req.authUser!.role === 'teacher';
    if (!isStaff && !studentCanAccessExam(req.authUser, exam)) {
      res.status(403).json({ error: 'Forbidden to submit for unauthorized exam.' });
      return;
    }

    db.examSessions = Array.isArray(db.examSessions) ? db.examSessions : [];
    // Lock against duplicate submission of same sessionId
    if (sessionId) {
      const existingForSession = db.examAttempts.find(a => a.sessionId === sessionId);
      if (existingForSession) {
        res.status(409).json({
          error: 'This exam attempt has already been submitted.',
          attempt: sanitizeAttemptForCaller(existingForSession, req.authUser)
        });
        return;
      }
    }

    const activeSession = db.examSessions.find(
      s =>
        s.examId === examId &&
        s.studentId === effectiveStudentId &&
        !s.submittedAt &&
        (!sessionId || s.id === sessionId)
    );

    const existingAttempts = db.examAttempts.filter(
      a => a.examId === examId && a.studentId === effectiveStudentId
    );
    if (!isStaff && !activeSession && exam.maxAttempts && existingAttempts.length >= exam.maxAttempts) {
      res.status(403).json({
        error: `Maximum attempts limit (${exam.maxAttempts}) reached for this exam.`
      });
      return;
    }

    const validQIds = new Set((activeSession?.questionSnapshots || exam.questions || []).map(q => q.id));
    if (answers !== undefined) {
      if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
        res.status(400).json({ error: 'answers must be a key-value map.' });
        return;
      }
      const invalidQIds = Object.keys(answers).filter(qid => !validQIds.has(qid));
      if (invalidQIds.length > 0) {
        res.status(400).json({ error: `Invalid question IDs in submission: ${invalidQIds.join(', ')}` });
        return;
      }
    }

    const { attempt, questionsWithSolutions } = finalizeExamSessionAndGrade({
      exam,
      studentId: effectiveStudentId,
      studentName: req.authUser?.name || studentName || 'Student',
      session: activeSession,
      submittedAnswers: answers,
      autoSubmitted: false,
      req
    });

    saveDatabase(db);
    broadcastEvent('created', 'exam-attempts');
    res.json({
      success: true,
      attempt: sanitizeAttemptForCaller(attempt, req.authUser),
      questionsWithSolutions: attempt.resultStatus === 'published' ? questionsWithSolutions : []
    });
  });

  // Manual Evaluation Queue & Result Publication Workflow
  app.post('/api/exams/attempts/:attemptId/evaluate', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    if (!teacherHasPermission(req.authUser!, 'grading')) {
      res.status(403).json({ error: 'Missing grading permission.' });
      return;
    }
    const attempt = db.examAttempts.find(a => a.id === req.params.attemptId);
    if (!attempt) {
      res.status(404).json({ error: 'Exam attempt not found.' });
      return;
    }
    const exam = db.exams.find(e => e.id === attempt.examId);
    if (!exam) {
      res.status(404).json({ error: 'Exam not found.' });
      return;
    }
    if (
      req.authUser!.role === 'teacher' &&
      !teacherCanAccessScope(req.authUser!, { courseId: exam.courseId, batchId: exam.batchId, programId: exam.programId })
    ) {
      res.status(403).json({ error: 'You are not assigned to grade this exam.' });
      return;
    }

    const { grades, finalize, overrideReason } = req.body as {
      grades: Record<string, { marksAwarded: number; feedback?: string }>;
      finalize?: boolean;
      overrideReason?: string;
    };
    const questions = attempt.questionSnapshots && attempt.questionSnapshots.length > 0 ? attempt.questionSnapshots : exam.questions;
    const nowIso = new Date().toISOString();

    const manualGrades: Record<string, ExamManualGradeEntry> = { ...(attempt.manualGrades || {}) };
    for (const [qid, entry] of Object.entries(grades || {})) {
      const q = questions.find(item => item.id === qid);
      if (!q) {
        res.status(400).json({ error: `Unknown question ${qid} for attempt.` });
        return;
      }
      const val = Number(entry.marksAwarded);
      if (Number.isNaN(val) || val < 0 || val > Number(q.marks || 0)) {
        res.status(400).json({ error: `Marks for question ${qid} must be between 0 and ${q.marks}.` });
        return;
      }
      manualGrades[qid] = {
        marksAwarded: val,
        feedback: entry.feedback || '',
        finalized: Boolean(finalize),
        gradedBy: req.authUser!.id,
        gradedByName: req.authUser!.name,
        gradedAt: nowIso
      };
    }

    const prevScore = attempt.score;
    const prevPct = attempt.percentage;
    const wasPublished = attempt.resultStatus === 'published';
    const recomputed = gradeExamSubmission(exam, questions, attempt.answers || {}, manualGrades);

    if (wasPublished && recomputed.finalScore !== prevScore) {
      if (!overrideReason || !overrideReason.trim()) {
        res.status(400).json({
          error: 'An overrideReason is required when correcting marks on an already-published exam result.'
        });
        return;
      }
      const nextRevNum = (attempt.resultRevisions?.length || 0) + 1;
      const revision: ResultRevision = {
        version: nextRevNum,
        entityType: 'exam_attempt',
        entityId: attempt.id,
        targetName: `${attempt.studentName} — ${attempt.examTitle}`,
        previousScore: prevScore,
        newScore: recomputed.finalScore,
        previousPercentage: prevPct,
        newPercentage: recomputed.percentage,
        reason: overrideReason.trim(),
        changedBy: req.authUser!.id,
        changedByName: req.authUser!.name,
        changedAt: nowIso
      };
      attempt.resultRevisions = [revision, ...(attempt.resultRevisions || [])];
    }

    attempt.manualGrades = manualGrades;
    attempt.score = recomputed.finalScore;
    attempt.totalMarks = recomputed.totalMarks;
    attempt.percentage = recomputed.percentage;
    attempt.passed = recomputed.passed;
    attempt.correctCount = recomputed.correctCount;
    attempt.incorrectCount = recomputed.incorrectCount;
    attempt.unattemptedCount = recomputed.unattemptedCount;
    attempt.topicPerformance = recomputed.topicPerformance;
    attempt.evaluationStatus = finalize && !recomputed.hasManualPending ? 'finalized' : 'manual_draft';
    if (overrideReason && (isAdminRole(req.authUser!.role) || wasPublished)) {
      attempt.overriddenBy = req.authUser!.name;
      attempt.overrideReason = overrideReason;
    }
    attempt.auditEvents = [
      ...(attempt.auditEvents || []),
      {
        event: wasPublished && attempt.score !== prevScore ? 'PUBLISHED_RESULT_REVISED' : 'EVALUATION_CHANGED',
        timestamp: nowIso,
        actorId: req.authUser!.id,
        actorName: req.authUser!.name,
        details: `Score ${prevScore} -> ${attempt.score} (status=${attempt.evaluationStatus})${overrideReason ? ` | Reason: ${overrideReason}` : ''}`
      }
    ];

    addAuditLog({
      req,
      action: wasPublished && attempt.score !== prevScore ? 'PUBLISHED_RESULT_REVISED' : 'EVALUATION_CHANGED',
      entity: 'ExamAttempt',
      targetId: attempt.id,
      prevValueSummary: `${prevScore}/${attempt.totalMarks} (${prevPct}%)`,
      newValueSummary: `${attempt.score}/${attempt.totalMarks} (${attempt.percentage}%)`,
      details: `${req.authUser!.name} evaluated ${attempt.studentName} (${prevScore} -> ${attempt.score}, finalized=${Boolean(finalize)})`
    });
    invalidateAnalyticsCache();
    saveDatabase(db);
    broadcastEvent('updated', 'exam-attempts');
    res.json({ success: true, attempt });
  });

  app.post('/api/exams/:id/publish-results', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    if (!teacherHasPermission(req.authUser!, 'grading')) {
      res.status(403).json({ error: 'Missing grading permission.' });
      return;
    }
    const exam = db.exams.find(e => e.id === req.params.id);
    if (!exam) {
      res.status(404).json({ error: 'Exam not found.' });
      return;
    }
    const isAdmin = isAdminRole(req.authUser!.role);
    if (
      !isAdmin &&
      !teacherCanAccessScope(req.authUser!, { courseId: exam.courseId, batchId: exam.batchId, programId: exam.programId })
    ) {
      res.status(403).json({ error: 'You are not assigned to publish results for this exam.' });
      return;
    }

    const { publish, forceOverride } = req.body as { publish: boolean; forceOverride?: boolean };
    const targetAttempts = db.examAttempts.filter(a => a.examId === exam.id);
    const pendingManual = targetAttempts.filter(
      a => a.evaluationStatus === 'pending_manual' || a.evaluationStatus === 'manual_draft'
    );
    if (publish && pendingManual.length > 0 && !(isAdmin && forceOverride)) {
      res.status(409).json({
        error: `${pendingManual.length} attempt(s) still require finalized manual evaluation before results can be published.`
      });
      return;
    }

    const nowIso = new Date().toISOString();
    exam.resultStatus = publish ? 'published' : 'hidden';
    exam.resultPublishedAt = publish ? nowIso : undefined;

    const notifiedStudents = new Set<string>();
    targetAttempts.forEach(a => {
      a.resultStatus = publish ? 'published' : 'hidden';
      a.resultPublishedAt = publish ? nowIso : undefined;
      a.auditEvents = [
        ...(a.auditEvents || []),
        {
          event: publish ? 'RESULT_PUBLISHED' : 'RESULT_UNPUBLISHED',
          timestamp: nowIso,
          actorId: req.authUser!.id,
          actorName: req.authUser!.name
        }
      ];
      if (publish) {
        emitLearningEvent({
          studentId: a.studentId,
          eventType: 'RESULT_PUBLISHED',
          courseId: exam.courseId,
          programId: exam.programId,
          batchId: exam.batchId,
          title: exam.titleBn || exam.title,
          metadata: { examId: exam.id, attemptId: a.id, percentage: a.percentage },
          createdAt: nowIso
        });
      }
      if (publish && !notifiedStudents.has(a.studentId)) {
        notifiedStudents.add(a.studentId);
        void emitPlatformNotificationEvent(db, {
          idempotencyKey: `exam-res:${exam.id}:${a.studentId}:${nowIso.slice(0, 13)}`,
          type: 'result',
          category: 'academic',
          eventType: 'exam_result',
          priority: 'important',
          title: `Result Published: ${exam.title}`,
          titleBn: `ফলাফল প্রকাশিত হয়েছে: ${exam.titleBn || exam.title}`,
          message: `Your evaluated score is ${a.score}/${a.totalMarks} (${a.percentage}%).`,
          messageBn: `তোমার মূল্যায়িত নম্বর ${a.score}/${a.totalMarks} (${a.percentage}%)।`,
          audience: { target: 'individual', targetId: a.studentId, studentId: a.studentId },
          deepLink: { section: 'results', examId: exam.id, attemptId: a.id, courseId: exam.courseId },
          relatedEntityType: 'exam_attempt',
          relatedEntityId: a.id,
          channels: ['in_app', 'web', 'push', 'email'],
          actorId: req.authUser!.id,
          actorName: req.authUser!.name
        });
      }
    });

    addAuditLog({
      req,
      action: publish ? 'RESULT_PUBLISHED' : 'RESULT_UNPUBLISHED',
      entity: 'Exam',
      targetId: exam.id,
      details: `${publish ? 'Published' : 'Hidden'} results for ${exam.title} (${targetAttempts.length} attempts)`
    });
    invalidateAnalyticsCache();
    saveDatabase(db);
    broadcastEvent('updated', 'exam-attempts');
    broadcastEvent('updated', 'exams');
    res.json({ success: true, exam, updatedAttempts: targetAttempts.length });
  });

  app.post('/api/exams/attempts/:attemptId/publish', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    if (!teacherHasPermission(req.authUser!, 'grading')) {
      res.status(403).json({ error: 'Missing grading permission.' });
      return;
    }
    const attempt = db.examAttempts.find(a => a.id === req.params.attemptId);
    if (!attempt) {
      res.status(404).json({ error: 'Exam attempt not found.' });
      return;
    }
    const exam = db.exams.find(e => e.id === attempt.examId);
    const isAdmin = isAdminRole(req.authUser!.role);
    if (
      !isAdmin &&
      exam &&
      !teacherCanAccessScope(req.authUser!, { courseId: exam.courseId, batchId: exam.batchId, programId: exam.programId })
    ) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    const { publish, forceOverride } = req.body as { publish: boolean; forceOverride?: boolean };
    if (
      publish &&
      (attempt.evaluationStatus === 'pending_manual' || attempt.evaluationStatus === 'manual_draft') &&
      !(isAdmin && forceOverride)
    ) {
      res.status(409).json({ error: 'Finalize manual grading before publishing this student result.' });
      return;
    }
    const nowIso = new Date().toISOString();
    attempt.resultStatus = publish ? 'published' : 'hidden';
    attempt.resultPublishedAt = publish ? nowIso : undefined;
    attempt.auditEvents = [
      ...(attempt.auditEvents || []),
      {
        event: publish ? 'RESULT_PUBLISHED' : 'RESULT_UNPUBLISHED',
        timestamp: nowIso,
        actorId: req.authUser!.id,
        actorName: req.authUser!.name
      }
    ];
    if (publish) {
      emitLearningEvent({
        studentId: attempt.studentId,
        eventType: 'RESULT_PUBLISHED',
        courseId: exam?.courseId,
        programId: exam?.programId,
        batchId: exam?.batchId,
        title: attempt.examTitle,
        metadata: { examId: attempt.examId, attemptId: attempt.id, percentage: attempt.percentage },
        createdAt: nowIso
      });
      void emitPlatformNotificationEvent(db, {
        idempotencyKey: `att-res:${attempt.id}`,
        type: 'result',
        category: 'academic',
        eventType: 'exam_result',
        priority: 'important',
        title: `Exam Result Published: ${attempt.examTitle}`,
        titleBn: `পরীক্ষার ফলাফল প্রকাশিত হয়েছে: ${attempt.examTitle}`,
        message: `Your score: ${attempt.score}/${attempt.totalMarks} (${attempt.percentage}%).`,
        messageBn: `তোমার প্রাপ্ত নম্বর: ${attempt.score}/${attempt.totalMarks} (${attempt.percentage}%)।`,
        audience: { target: 'individual', targetId: attempt.studentId, studentId: attempt.studentId },
        deepLink: { section: 'results', examId: attempt.examId, attemptId: attempt.id, courseId: exam?.courseId },
        relatedEntityType: 'exam_attempt',
        relatedEntityId: attempt.id,
        channels: ['in_app', 'web', 'push', 'email'],
        actorId: req.authUser!.id,
        actorName: req.authUser!.name
      });
    }
    addAuditLog({
      req,
      action: publish ? 'RESULT_PUBLISHED' : 'RESULT_UNPUBLISHED',
      entity: 'ExamAttempt',
      targetId: attempt.id,
      details: `${publish ? 'Published' : 'Unpublished'} result for ${attempt.studentName}`
    });
    invalidateAnalyticsCache();
    saveDatabase(db);
    broadcastEvent('updated', 'exam-attempts');
    res.json({ success: true, attempt });
  });

  app.get('/api/exam-attempts', requireAuth, (req: AuthedRequest, res) => {
    sweepExpiredExamSessions();
    const { examId, studentId } = req.query;
    const isAdmin = isAdminRole(req.authUser!.role);
    const isTeacher = req.authUser!.role === 'teacher';
    let list = db.examAttempts;
    if (!isAdmin && !isTeacher) {
      list = list.filter(a => a.studentId === req.authUser!.id);
    } else if (isTeacher) {
      const scope = getTeacherAuthorizedScope(req.authUser!);
      list = list.filter(a => {
        const exam = db.exams.find(ex => ex.id === a.examId);
        const st = db.users.find(u => u.id === a.studentId);
        const examOk = exam && ((exam.courseId && scope.courseIds.has(exam.courseId)) || (exam.batchId && scope.batchIds.has(exam.batchId)) || (exam.programId && scope.programIds.has(exam.programId)));
        const stOk = st ? canTeacherAccessStudent(req.authUser!, st) : false;
        return Boolean(examOk || stOk);
      });
      if (studentId) list = list.filter(a => a.studentId === studentId);
    } else if (studentId) {
      list = list.filter(a => a.studentId === studentId);
    }
    if (examId) list = list.filter(a => a.examId === examId);
    res.json(list.map(a => sanitizeAttemptForCaller(a, req.authUser)));
  });

  app.get('/api/exam-attempts/:studentId', requireAuth, (req: AuthedRequest, res) => {
    sweepExpiredExamSessions();
    const isAdmin = isAdminRole(req.authUser!.role);
    const isTeacher = req.authUser!.role === 'teacher';
    if (!isAdmin && !isTeacher && req.params.studentId !== req.authUser!.id) {
      res.status(403).json({ error: 'Forbidden to access another student exam results.' });
      return;
    }
    if (isTeacher) {
      const st = db.users.find(u => u.id === req.params.studentId);
      if (!st || !canTeacherAccessStudent(req.authUser!, st)) {
        res.status(403).json({ error: 'You are not assigned to this student.' });
        return;
      }
    }
    const attempts = db.examAttempts
      .filter(a => a.studentId === req.params.studentId)
      .map(a => sanitizeAttemptForCaller(a, req.authUser));
    res.json(attempts);
  });

  // Assignments
  function studentCanAccessAssignment(user: User, asg: Assignment): boolean {
    if (isAdminRole(user.role) || user.role === 'teacher') return true;
    const life = asg.lifecycleStatus || asg.status;
    if (asg.archived || life === 'draft' || life === 'archived' || asg.publicationStatus === 'draft' || asg.publicationStatus === 'archived') {
      return false;
    }
    if (asg.visibility === 'public' || asg.visibility === 'preview') return true;
    if (!asg.batchId && !asg.courseId && !asg.programId) return true;
    const stBatchIds = new Set([
      ...(user.currentBatchId ? [user.currentBatchId] : []),
      ...db.batches.filter(b => b.studentIds?.includes(user.id)).map(b => b.id)
    ]);
    if (asg.batchId && stBatchIds.has(asg.batchId)) return true;
    if (asg.courseId && hasActiveCourseAccess(user, { courseId: asg.courseId, batchId: asg.batchId, programId: asg.programId })) return true;
    if (asg.programId && (user.enrolledProgramIds || []).includes(asg.programId)) return true;
    return false;
  }

  app.get('/api/assignments', (req: AuthedRequest, res) => {
    if (req.authUser && isAdminRole(req.authUser.role)) {
      res.json(db.assignments);
      return;
    }
    if (req.authUser?.role === 'teacher') {
      res.json(
        db.assignments.filter(a =>
          teacherCanAccessScope(req.authUser!, {
            batchId: a.batchId,
            courseId: a.courseId,
            programId: a.programId
          })
        )
      );
      return;
    }
    if (req.authUser?.role === 'student') {
      res.json(db.assignments.filter(a => studentCanAccessAssignment(req.authUser!, a)));
      return;
    }
    res.json(db.assignments.filter(a => !a.archived && a.lifecycleStatus !== 'draft' && a.visibility === 'public'));
  });

  app.post('/api/assignments', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    if (
      !teacherHasPermission(req.authUser!, 'grading') &&
      !teacherHasPermission(req.authUser!, 'course_manage') &&
      !teacherHasPermission(req.authUser!, 'manage_authorized_lessons')
    ) {
      res.status(403).json({ error: 'Missing permission to manage assignments.' });
      return;
    }
    const asgData = req.body as Partial<Assignment>;
    const matchedBatch = asgData.batchId ? db.batches.find(b => b.id === asgData.batchId) : undefined;
    const resolvedCourseId = asgData.courseId || matchedBatch?.courseId;
    const resolvedProgramId = asgData.programId || matchedBatch?.programId;

    if (!teacherCanAccessScope(req.authUser!, { batchId: asgData.batchId, courseId: resolvedCourseId, programId: resolvedProgramId })) {
      res.status(403).json({ error: 'You are not assigned to this batch, course, or program.' });
      return;
    }
    const now = new Date().toISOString();
    const idx = asgData.id ? db.assignments.findIndex(a => a.id === asgData.id) : -1;
    if (idx !== -1) {
      const existing = db.assignments[idx];
      if (!teacherCanAccessScope(req.authUser!, { batchId: existing.batchId, courseId: existing.courseId, programId: existing.programId })) {
        res.status(403).json({ error: 'You are not assigned to edit this existing assignment.' });
        return;
      }
      const nextLifecycle = asgData.lifecycleStatus || existing.lifecycleStatus || (asgData.status === 'closed' ? 'closed' : 'open');
      const { id: _ignoreId, createdAt: _ignoreCreatedAt, createdBy: _ignoreCreatedBy, ...safeAsgPatch } = asgData;
      db.assignments[idx] = {
        ...existing,
        ...safeAsgPatch,
        id: existing.id,
        courseId: resolvedCourseId || existing.courseId,
        programId: resolvedProgramId || existing.programId,
        lifecycleStatus: nextLifecycle,
        status: nextLifecycle === 'closed' || nextLifecycle === 'archived' ? 'closed' : (asgData.status || existing.status),
        archived: nextLifecycle === 'archived' ? true : (asgData.archived ?? existing.archived),
        updatedAt: now
      };
      addAuditLog({ req, action: 'ASSIGNMENT_UPDATED', entity: 'Assignment', targetId: asgData.id, details: `Updated ${asgData.title || existing.title}` });
    } else {
      const lifecycle: AssignmentLifecycleStatus = asgData.lifecycleStatus || (asgData.status === 'closed' ? 'closed' : 'open');
      const newAsg: Assignment = {
        ...(asgData as Assignment),
        id: asgData.id || 'asg-' + Date.now(),
        courseId: resolvedCourseId,
        programId: resolvedProgramId,
        teacherId: asgData.teacherId || req.authUser?.id,
        teacherName: asgData.teacherName || req.authUser?.name,
        createdBy: req.authUser?.id,
        status: lifecycle === 'closed' || lifecycle === 'archived' ? 'closed' : (asgData.status || 'open'),
        lifecycleStatus: lifecycle,
        publicationStatus: asgData.publicationStatus || (lifecycle === 'draft' ? 'draft' : 'published'),
        submissionRule: asgData.submissionRule || 'file_or_text',
        submissionType: asgData.submissionType || 'mixed',
        resubmissionRule: asgData.resubmissionRule || 'until_deadline',
        lateSubmissionAllowed: asgData.lateSubmissionAllowed ?? false,
        latePenaltyPercent: Number(asgData.latePenaltyPercent || 0),
        maxFileSizeMb: Number(asgData.maxFileSizeMb || 15),
        maxFiles: Number(asgData.maxFiles || 5),
        createdAt: now,
        updatedAt: now
      };
      db.assignments.unshift(newAsg);
      if (lifecycle !== 'draft') {
        void emitPlatformNotificationEvent(db, {
          idempotencyKey: `asg-pub:${newAsg.id}`,
          type: 'assignment',
          category: 'academic',
          eventType: 'new_assignment',
          title: `New Assignment: ${newAsg.title}`,
          titleBn: `নতুন অ্যাসাইনমেন্ট: ${newAsg.titleBn || newAsg.title}`,
          message: `Due by ${newAsg.deadline}. Total marks: ${newAsg.totalMarks}.`,
          messageBn: `জমা দেওয়ার শেষ তারিখ ${newAsg.deadline}। মোট নম্বর: ${newAsg.totalMarks}।`,
          audience: {
            target: newAsg.batchId ? 'batch' : newAsg.courseId ? 'course' : newAsg.programId ? 'program' : 'all',
            targetId: newAsg.batchId || newAsg.courseId || newAsg.programId,
            batchId: newAsg.batchId,
            courseId: newAsg.courseId,
            programId: newAsg.programId
          },
          deepLink: { section: 'assignments', assignmentId: newAsg.id, courseId: newAsg.courseId, batchId: newAsg.batchId },
          relatedEntityType: 'assignment',
          relatedEntityId: newAsg.id,
          channels: ['in_app', 'web', 'push'],
          actorId: req.authUser?.id,
          actorName: req.authUser?.name
        });
      }
      addAuditLog({ req, action: 'ASSIGNMENT_CREATED', entity: 'Assignment', targetId: newAsg.id, details: `Created ${newAsg.title}` });
    }
    saveDatabase(db);
    broadcastEvent('updated', 'assignments');
    broadcastEvent('created', 'notifications');
    res.json(db.assignments);
  });

  app.post('/api/assignments/:id/notify-deadline', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    const asg = db.assignments.find(a => a.id === req.params.id);
    if (!asg) {
      res.status(404).json({ error: 'Assignment not found' });
      return;
    }
    const now = new Date().toISOString();
    void emitPlatformNotificationEvent(db, {
      idempotencyKey: `asg-due:${asg.id}:${now.slice(0, 13)}`,
      type: 'assignment',
      category: 'academic',
      eventType: 'assignment_deadline',
      priority: 'important',
      title: `Deadline Reminder: ${asg.title}`,
      titleBn: `জমা দেওয়ার সময়সীমা স্মারক: ${asg.titleBn || asg.title}`,
      message: `Please submit before ${asg.deadline}.`,
      messageBn: `অনুগ্রহ করে ${asg.deadline}-এর আগে অ্যাসাইনমেন্ট জমা দাও।`,
      audience: {
        target: asg.batchId ? 'batch' : asg.courseId ? 'course' : asg.programId ? 'program' : 'all',
        targetId: asg.batchId || asg.courseId || asg.programId,
        batchId: asg.batchId,
        courseId: asg.courseId,
        programId: asg.programId
      },
      deepLink: { section: 'assignments', assignmentId: asg.id, courseId: asg.courseId, batchId: asg.batchId },
      relatedEntityType: 'assignment',
      relatedEntityId: asg.id,
      channels: ['in_app', 'web', 'push'],
      actorId: req.authUser?.id,
      actorName: req.authUser?.name
    });
    addAuditLog({ req, action: 'ASSIGNMENT_DEADLINE_REMINDER', entity: 'Assignment', targetId: asg.id, details: `Sent deadline reminder for ${asg.title}` });
    saveDatabase(db);
    broadcastEvent('created', 'notifications');
    res.json({ success: true });
  });

  app.delete('/api/assignments/:id', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    if (
      !teacherHasPermission(req.authUser!, 'grading') &&
      !teacherHasPermission(req.authUser!, 'course_manage') &&
      !teacherHasPermission(req.authUser!, 'manage_authorized_lessons')
    ) {
      res.status(403).json({ error: 'Missing permission to delete assignments.' });
      return;
    }
    const target = db.assignments.find(a => a.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Assignment not found' });
      return;
    }
    if (!teacherCanAccessScope(req.authUser!, { batchId: target.batchId, courseId: target.courseId, programId: target.programId })) {
      res.status(403).json({ error: 'You are not assigned to delete this assignment.' });
      return;
    }
    db.assignments = db.assignments.filter(a => a.id !== req.params.id);
    addAuditLog({ req, action: 'ASSIGNMENT_DELETED', entity: 'Assignment', targetId: req.params.id, details: `Deleted assignment ${req.params.id}` });
    saveDatabase(db);
    broadcastEvent('deleted', 'assignments');
    res.json(db.assignments);
  });

  app.get('/api/assignments/submissions', requireAuth, (req: AuthedRequest, res) => {
    const isAdmin = isAdminRole(req.authUser!.role);
    const isTeacher = req.authUser!.role === 'teacher';
    if (!isAdmin && !isTeacher) {
      res.json(
        db.assignmentSubmissions
          .filter(s => s.studentId === req.authUser!.id)
          .map(s => {
            if (s.evaluationStatus === 'draft' && !s.evaluationPublished) {
              return { ...s, marksAwarded: undefined, feedback: undefined, status: 'evaluating' as const };
            }
            return s;
          })
      );
      return;
    }
    if (isTeacher) {
      const authorizedAsgIds = new Set(
        db.assignments
          .filter(a =>
            teacherCanAccessScope(req.authUser!, {
              batchId: a.batchId,
              courseId: a.courseId,
              programId: a.programId
            })
          )
          .map(a => a.id)
      );
      res.json(db.assignmentSubmissions.filter(s => authorizedAsgIds.has(s.assignmentId)));
      return;
    }
    res.json(db.assignmentSubmissions);
  });

  app.post('/api/assignments/submit', requireAuth, (req: AuthedRequest, res) => {
    const { assignmentId, notes, responseText, fileName, fileUrl, files, isDraft } = req.body as {
      assignmentId: string;
      notes?: string;
      responseText?: string;
      fileName?: string;
      fileUrl?: string;
      files?: { name: string; url: string; mimeType?: string; sizeBytes?: number }[];
      isDraft?: boolean;
    };
    const asg = db.assignments.find(a => a.id === assignmentId);
    if (!asg) {
      res.status(404).json({ error: 'Assignment not found' });
      return;
    }
    const isStaff = isAdminRole(req.authUser!.role) || req.authUser!.role === 'teacher';
    if (!isStaff && !studentCanAccessAssignment(req.authUser!, asg)) {
      res.status(403).json({ error: 'You are not authorized or enrolled for this assignment.' });
      return;
    }
    if (asg.status === 'closed' || asg.lifecycleStatus === 'closed' || asg.lifecycleStatus === 'archived' || asg.archived) {
      res.status(400).json({ error: 'This assignment is closed for submissions.' });
      return;
    }
    const nowMs = Date.now();
    if (asg.availableFrom && new Date(asg.availableFrom).getTime() > nowMs) {
      res.status(400).json({ error: `This assignment opens on ${asg.availableFrom}.` });
      return;
    }
    const deadlineMs = asg.deadline ? new Date(asg.deadline).getTime() : NaN;
    const isPastDeadline = !Number.isNaN(deadlineMs) && nowMs > deadlineMs;
    if (isPastDeadline && !asg.lateSubmissionAllowed && asg.submissionRule !== 'allow_late') {
      res.status(400).json({ error: 'Assignment deadline has passed and late submissions are disabled.' });
      return;
    }

    const attachedFiles = Array.isArray(files) && files.length > 0
      ? files
      : fileUrl || fileName
      ? [{ name: fileName || 'Assignment_File', url: fileUrl || '' }]
      : [];

    const maxFiles = asg.maxFiles || 5;
    if (attachedFiles.length > maxFiles) {
      res.status(400).json({ error: `Maximum ${maxFiles} file(s) allowed per submission.` });
      return;
    }
    const subType = asg.submissionType || 'mixed';
    const textVal = String(responseText || notes || '').trim();
    if (!isDraft) {
      if ((subType === 'file_upload' || subType === 'pdf' || subType === 'image' || subType === 'multiple_files') && attachedFiles.length === 0) {
        res.status(400).json({ error: `This assignment requires a ${subType.replace('_', ' ')} attachment.` });
        return;
      }
      if ((subType === 'text' || subType === 'online_response') && !textVal) {
        res.status(400).json({ error: 'Please write your assignment response before submitting.' });
        return;
      }
      if (!textVal && attachedFiles.length === 0) {
        res.status(400).json({ error: 'Provide either a text response or an uploaded file before submitting.' });
        return;
      }
      if (subType === 'pdf' && attachedFiles.some(f => !f.name.toLowerCase().endsWith('.pdf') && !(f.mimeType || '').includes('pdf'))) {
        res.status(400).json({ error: 'This assignment accepts PDF files only.' });
        return;
      }
      if (subType === 'image' && attachedFiles.some(f => !(f.mimeType || '').startsWith('image/') && !/\.(png|jpg|jpeg|webp)$/i.test(f.name))) {
        res.status(400).json({ error: 'This assignment accepts image files only (PNG/JPG/WEBP).' });
        return;
      }
    }

    const studentId = req.authUser!.id;
    const existing = db.assignmentSubmissions.find(s => s.assignmentId === assignmentId && s.studentId === studentId);
    const resubRule = asg.resubmissionRule || 'until_deadline';
    const nowIso = new Date().toISOString();

    if (existing && !existing.isDraft && !isDraft) {
      const priorFinalCount = existing.submissionCount || 1;
      if (resubRule === 'none') {
        res.status(403).json({ error: 'Resubmission is disabled for this assignment.' });
        return;
      }
      if (resubRule === 'one' && priorFinalCount >= 2) {
        res.status(403).json({ error: 'Only one resubmission is allowed for this assignment.' });
        return;
      }
      if (resubRule === 'until_deadline' && isPastDeadline) {
        res.status(403).json({ error: 'Resubmissions are closed after the assignment deadline.' });
        return;
      }
      if (resubRule === 'teacher_request' && !existing.resubmissionRequested) {
        res.status(403).json({ error: 'Resubmission requires teacher approval/request.' });
        return;
      }
    }

    const primaryFileName = attachedFiles[0]?.name || (textVal ? 'Online_Response.txt' : 'Draft');
    const primaryFileUrl = attachedFiles[0]?.url;

    if (existing) {
      const nextVersion = (existing.history?.length || 0) + 1;
      existing.history = [
        ...(existing.history || []),
        {
          version: nextVersion,
          submittedAt: nowIso,
          notes: textVal,
          fileName: primaryFileName,
          fileUrl: primaryFileUrl,
          files: attachedFiles,
          isDraft: Boolean(isDraft),
          isLate: isPastDeadline
        }
      ];
      existing.submittedAt = nowIso;
      existing.fileName = primaryFileName;
      existing.fileUrl = primaryFileUrl;
      existing.files = attachedFiles;
      existing.notes = textVal;
      existing.responseText = responseText || textVal;
      existing.isDraft = Boolean(isDraft);
      existing.isLate = !isDraft ? isPastDeadline : existing.isLate;
      existing.resubmissionRequested = isDraft ? existing.resubmissionRequested : false;
      if (!isDraft) {
        existing.submissionCount = (existing.submissionCount || (existing.status === 'draft' ? 0 : 1)) + 1;
        existing.status = 'submitted';
        existing.evaluationStatus = 'pending';
      } else {
        existing.status = 'draft';
      }
      if (!isDraft) {
        emitLearningEvent({
          studentId,
          eventType: 'ASSIGNMENT_SUBMITTED',
          courseId: asg.courseId,
          batchId: asg.batchId,
          programId: asg.programId,
          title: asg.titleBn || asg.title,
          metadata: { assignmentId: asg.id, submissionId: existing.id },
          createdAt: nowIso
        });
      }
      addAuditLog({
        req,
        action: isDraft ? 'ASSIGNMENT_DRAFT_SAVED' : 'ASSIGNMENT_SUBMITTED',
        entity: 'AssignmentSubmission',
        targetId: existing.id,
        details: `${isDraft ? 'Saved draft' : 'Submitted v' + (existing.submissionCount || 1)}: ${existing.assignmentTitle}`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'assignments');
      res.json({ success: true, submission: existing });
      return;
    }

    const submission: AssignmentSubmission = {
      id: 'subm-' + Date.now(),
      assignmentId,
      assignmentTitle: asg.titleBn || asg.title || 'Assignment',
      studentId,
      studentName: req.authUser!.name,
      submittedAt: nowIso,
      fileName: primaryFileName,
      fileUrl: primaryFileUrl,
      files: attachedFiles,
      notes: textVal,
      responseText: responseText || textVal,
      isDraft: Boolean(isDraft),
      isLate: isPastDeadline,
      submissionCount: isDraft ? 0 : 1,
      evaluationStatus: 'pending',
      evaluationPublished: false,
      history: [
        {
          version: 1,
          submittedAt: nowIso,
          notes: textVal,
          fileName: primaryFileName,
          fileUrl: primaryFileUrl,
          files: attachedFiles,
          isDraft: Boolean(isDraft),
          isLate: isPastDeadline
        }
      ],
      status: isDraft ? 'draft' : 'submitted'
    };
    db.assignmentSubmissions.unshift(submission);
    if (!isDraft) {
      emitLearningEvent({
        studentId,
        eventType: 'ASSIGNMENT_SUBMITTED',
        courseId: asg.courseId,
        batchId: asg.batchId,
        programId: asg.programId,
        title: asg.titleBn || asg.title,
        metadata: { assignmentId: asg.id, submissionId: submission.id },
        createdAt: nowIso
      });
    }
    addAuditLog({
      req,
      action: isDraft ? 'ASSIGNMENT_DRAFT_SAVED' : 'ASSIGNMENT_SUBMITTED',
      entity: 'AssignmentSubmission',
      targetId: submission.id,
      details: `${isDraft ? 'Saved draft' : 'Submitted'}: ${submission.assignmentTitle}`
    });
    saveDatabase(db);
    broadcastEvent('created', 'assignments');
    res.json({ success: true, submission });
  });

  app.post('/api/assignments/grade', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    if (!teacherHasPermission(req.authUser!, 'grading')) {
      res.status(403).json({ error: 'Missing grading permission.' });
      return;
    }
    const { submissionId, marksAwarded, feedback, action, resubmissionNote, overrideReason } = req.body as {
      submissionId: string;
      marksAwarded?: number;
      feedback?: string;
      action?: 'save_draft' | 'publish' | 'request_resubmission' | 'override';
      resubmissionNote?: string;
      overrideReason?: string;
    };
    const sub = db.assignmentSubmissions.find(s => s.id === submissionId);
    if (!sub) {
      res.status(404).json({ error: 'Submission not found' });
      return;
    }
    const asg = db.assignments.find(a => a.id === sub.assignmentId);
    if (
      req.authUser!.role === 'teacher' &&
      (!asg || !teacherCanAccessScope(req.authUser!, { batchId: asg.batchId, courseId: asg.courseId, programId: asg.programId }))
    ) {
      res.status(403).json({ error: 'You are not assigned to grade submissions for this assignment.' });
      return;
    }

    const totalMarks = asg?.totalMarks || 100;
    const nowIso = new Date().toISOString();

    if (action === 'request_resubmission') {
      sub.resubmissionRequested = true;
      sub.resubmissionNote = resubmissionNote || feedback || 'Please revise and resubmit.';
      sub.feedback = resubmissionNote || feedback;
      sub.status = 'resubmission_requested';
      sub.evaluationStatus = 'evaluated';
      sub.evaluationPublished = true;
      sub.gradedBy = req.authUser?.id;
      sub.gradedByName = req.authUser?.name;
      sub.gradedAt = nowIso;

      void emitPlatformNotificationEvent(db, {
        idempotencyKey: `asg-resub:${sub.id}:${nowIso}`,
        type: 'assignment',
        category: 'academic',
        eventType: 'assignment_result',
        priority: 'important',
        title: `Resubmission Requested: ${sub.assignmentTitle}`,
        titleBn: `পুনরায় জমা দেওয়ার অনুরোধ: ${sub.assignmentTitle}`,
        message: sub.resubmissionNote,
        messageBn: sub.resubmissionNote,
        audience: { target: 'individual', targetId: sub.studentId, studentId: sub.studentId },
        deepLink: { section: 'assignments', assignmentId: sub.assignmentId, courseId: asg?.courseId },
        relatedEntityType: 'assignment_submission',
        relatedEntityId: sub.id,
        channels: ['in_app', 'web', 'push'],
        actorId: req.authUser?.id,
        actorName: req.authUser?.name
      });

      addAuditLog({
        req,
        action: 'ASSIGNMENT_RESUBMISSION_REQUESTED',
        entity: 'AssignmentSubmission',
        targetId: sub.id,
        details: `Requested resubmission from ${sub.studentName} for ${sub.assignmentTitle}`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'assignments');
      broadcastEvent('created', 'notifications');
      res.json({ success: true, submission: sub, submissions: db.assignmentSubmissions });
      return;
    }

    const prevMarks = sub.marksAwarded;
    const wasPublishedGrade = Boolean(sub.evaluationPublished && sub.status === 'graded');
    if (marksAwarded !== undefined) {
      const numericMarks = Number(marksAwarded);
      if (Number.isNaN(numericMarks) || numericMarks < 0 || numericMarks > totalMarks) {
        res.status(400).json({ error: `Marks awarded must be between 0 and ${totalMarks}.` });
        return;
      }
      let finalMarks = numericMarks;
      if (sub.isLate && asg?.latePenaltyPercent && asg.latePenaltyPercent > 0 && !sub.penaltyApplied) {
        const penalty = Math.round(((numericMarks * asg.latePenaltyPercent) / 100) * 10) / 10;
        sub.penaltyApplied = penalty;
        finalMarks = Math.max(0, Math.round((numericMarks - penalty) * 10) / 10);
      }
      if (wasPublishedGrade && prevMarks !== undefined && finalMarks !== prevMarks) {
        if (!overrideReason || !overrideReason.trim()) {
          res.status(400).json({
            error: 'An overrideReason is required when changing marks on an already-published assignment grade.'
          });
          return;
        }
        const revision: ResultRevision = {
          version: (sub.gradeRevisions?.length || 0) + 1,
          entityType: 'assignment_submission',
          entityId: sub.id,
          targetName: `${sub.studentName} — ${sub.assignmentTitle}`,
          previousScore: prevMarks,
          newScore: finalMarks,
          previousPercentage: totalMarks > 0 ? Math.round((prevMarks / totalMarks) * 100) : undefined,
          newPercentage: totalMarks > 0 ? Math.round((finalMarks / totalMarks) * 100) : undefined,
          reason: overrideReason.trim(),
          changedBy: req.authUser!.id,
          changedByName: req.authUser!.name,
          changedAt: nowIso
        };
        sub.gradeRevisions = [revision, ...(sub.gradeRevisions || [])];
      }
      sub.marksAwarded = finalMarks;
    }

    sub.feedback = feedback ?? sub.feedback;
    sub.gradedBy = req.authUser?.id;
    sub.gradedByName = req.authUser?.name;
    sub.gradedAt = nowIso;

    if (action === 'save_draft') {
      sub.status = 'evaluating';
      sub.evaluationStatus = 'draft';
      sub.evaluationPublished = false;
    } else {
      sub.status = 'graded';
      sub.evaluationStatus = 'published';
      sub.evaluationPublished = true;
      if (action === 'override' && isAdminRole(req.authUser!.role)) {
        sub.overriddenBy = req.authUser!.name;
        sub.overrideReason = overrideReason || 'Admin score override';
      }
      emitLearningEvent({
        studentId: sub.studentId,
        eventType: 'ASSIGNMENT_EVALUATED',
        courseId: asg?.courseId,
        batchId: asg?.batchId,
        programId: asg?.programId,
        title: sub.assignmentTitle,
        metadata: { assignmentId: sub.assignmentId, marksAwarded: sub.marksAwarded ?? 0, totalMarks },
        createdAt: nowIso
      });
      void emitPlatformNotificationEvent(db, {
        idempotencyKey: `asg-graded:${sub.id}:${sub.marksAwarded ?? 0}`,
        type: 'result',
        category: 'academic',
        eventType: 'assignment_result',
        title: `Assignment Evaluated: ${sub.assignmentTitle}`,
        titleBn: `অ্যাসাইনমেন্ট মূল্যায়িত হয়েছে: ${sub.assignmentTitle}`,
        message: `You scored ${sub.marksAwarded ?? 0}/${totalMarks}. Check teacher feedback.`,
        messageBn: `তুমি ${totalMarks}-এর মধ্যে ${sub.marksAwarded ?? 0} নম্বর পেয়েছ।`,
        audience: { target: 'individual', targetId: sub.studentId, studentId: sub.studentId },
        deepLink: { section: 'assignments', assignmentId: sub.assignmentId, courseId: asg?.courseId },
        relatedEntityType: 'assignment_submission',
        relatedEntityId: sub.id,
        channels: ['in_app', 'web', 'push'],
        actorId: req.authUser?.id,
        actorName: req.authUser?.name
      });
    }

    addAuditLog({
      req,
      action: action === 'save_draft' ? 'ASSIGNMENT_EVALUATION_DRAFT' : 'ASSIGNMENT_GRADED',
      entity: 'AssignmentSubmission',
      targetId: sub.id,
      prevValueSummary: prevMarks !== undefined ? `${prevMarks}/${totalMarks}` : undefined,
      newValueSummary: sub.marksAwarded !== undefined ? `${sub.marksAwarded}/${totalMarks}` : undefined,
      details: `${action === 'save_draft' ? 'Draft graded' : 'Published grade'} ${sub.assignmentTitle} for ${sub.studentName}: ${sub.marksAwarded}/${totalMarks}`
    });
    invalidateAnalyticsCache();
    saveDatabase(db);
    broadcastEvent('updated', 'assignments');
    res.json({ success: true, submission: sub, submissions: db.assignmentSubmissions });
  });

  // Assessment Analytics Endpoint (Permission-gated)
  app.get('/api/assessments/analytics', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    const isAdmin = isAdminRole(req.authUser!.role);
    if (!isAdmin && !teacherHasPermission(req.authUser!, 'view_permitted_student_performance') && !teacherHasPermission(req.authUser!, 'grading')) {
      res.status(403).json({ error: 'Missing permission to view assessment analytics.' });
      return;
    }
    const scope = !isAdmin ? getTeacherAuthorizedScope(req.authUser!) : null;
    const scopedExams = isAdmin
      ? db.exams.filter(e => !e.archived)
      : db.exams.filter(
          e =>
            !e.archived &&
            ((e.courseId && scope!.courseIds.has(e.courseId)) ||
              (e.batchId && scope!.batchIds.has(e.batchId)) ||
              (e.programId && scope!.programIds.has(e.programId)))
        );
    const examIdSet = new Set(scopedExams.map(e => e.id));
    const scopedAttempts = isAdmin ? db.examAttempts : db.examAttempts.filter(a => examIdSet.has(a.examId));
    const scopedAssignments = isAdmin
      ? db.assignments.filter(a => !a.archived)
      : db.assignments.filter(
          a =>
            !a.archived &&
            ((a.batchId && scope!.batchIds.has(a.batchId)) ||
              (a.courseId && scope!.courseIds.has(a.courseId)) ||
              (a.programId && scope!.programIds.has(a.programId)))
        );
    const asgIdSet = new Set(scopedAssignments.map(a => a.id));
    const scopedSubmissions = db.assignmentSubmissions.filter(s => asgIdSet.has(s.assignmentId));

    const totalSessions = (db.examSessions || []).filter(s => examIdSet.has(s.examId)).length;
    const completionRate = totalSessions > 0 ? Math.min(100, Math.round((scopedAttempts.length / totalSessions) * 100)) : 100;
    const avgScorePercent =
      scopedAttempts.length > 0
        ? Math.round(scopedAttempts.reduce((s, a) => s + a.percentage, 0) / scopedAttempts.length)
        : 0;
    const timed = scopedAttempts.filter(a => (a.timeTakenSeconds || 0) > 0);
    const avgTimeSeconds =
      timed.length > 0 ? Math.round(timed.reduce((s, a) => s + (a.timeTakenSeconds || 0), 0) / timed.length) : 0;

    const topicAcc: Record<string, { score: number; total: number; attempts: number }> = {};
    scopedAttempts.forEach(a => {
      (a.topicPerformance || []).forEach(tp => {
        if (!topicAcc[tp.topic]) topicAcc[tp.topic] = { score: 0, total: 0, attempts: 0 };
        topicAcc[tp.topic].score += tp.score;
        topicAcc[tp.topic].total += tp.total;
        topicAcc[tp.topic].attempts++;
      });
    });
    const topicPerformance = Object.entries(topicAcc).map(([topic, d]) => {
      const pct = d.total > 0 ? Math.round((d.score / d.total) * 100) : 0;
      return { topic, attempts: d.attempts, accuracyPercent: pct, avgMarksPercent: pct };
    });

    const diffAcc: Record<string, { attempts: number; correct: number }> = {
      easy: { attempts: 0, correct: 0 },
      medium: { attempts: 0, correct: 0 },
      hard: { attempts: 0, correct: 0 }
    };
    const mistakeMap: Record<string, { questionId: string; questionText: string; topic: string; wrongCount: number; attempts: number }> = {};
    (db.practiceStates || []).forEach(ps => {
      (ps.history || []).forEach(h => {
        const dKey = (h.difficulty || 'medium').toLowerCase();
        if (!diffAcc[dKey]) diffAcc[dKey] = { attempts: 0, correct: 0 };
        diffAcc[dKey].attempts++;
        if (h.isCorrect) diffAcc[dKey].correct++;
        if (!mistakeMap[h.questionId]) {
          mistakeMap[h.questionId] = { questionId: h.questionId, questionText: h.questionText, topic: h.topic, wrongCount: 0, attempts: 0 };
        }
        mistakeMap[h.questionId].attempts++;
        if (!h.isCorrect) mistakeMap[h.questionId].wrongCount++;
      });
    });

    const qBank = Array.isArray(db.questionBank) ? db.questionBank : [];
    const report: AssessmentAnalyticsReport = {
      generatedAt: new Date().toISOString(),
      summary: {
        totalExams: scopedExams.length,
        activeExams: scopedExams.filter(e => e.status === 'active').length,
        totalAttempts: scopedAttempts.length,
        completionRate,
        avgScorePercent,
        avgTimeSeconds,
        questionBankSize: qBank.filter(q => q.status !== 'archived').length,
        questionsAwaitingReview: qBank.filter(q => q.status === 'in_review').length,
        assignmentsCount: scopedAssignments.length,
        pendingAssignmentEvaluations: scopedSubmissions.filter(s => s.status === 'submitted' || s.status === 'evaluating').length,
        pendingManualExamEvaluations: scopedAttempts.filter(a => a.evaluationStatus === 'pending_manual' || a.evaluationStatus === 'manual_draft').length
      },
      difficultyPerformance: Object.entries(diffAcc).map(([difficulty, d]) => ({
        difficulty,
        attempts: d.attempts,
        accuracyPercent: d.attempts > 0 ? Math.round((d.correct / d.attempts) * 100) : 0
      })),
      topicPerformance,
      commonMistakes: Object.values(mistakeMap)
        .filter(m => m.wrongCount > 0)
        .sort((a, b) => b.wrongCount - a.wrongCount)
        .slice(0, 10),
      recentActivity: db.auditLogs
        .filter(l => ['Exam', 'ExamAttempt', 'BankQuestion', 'Assignment', 'AssignmentSubmission'].includes(l.entity))
        .slice(0, 12)
        .map(l => ({
          id: l.id,
          type: l.entity.toLowerCase().includes('question') ? 'question' : l.entity.toLowerCase().includes('assign') ? 'assignment' : 'exam',
          title: l.action,
          actorName: l.userName,
          timestamp: l.timestamp,
          summary: l.details
        }))
    };
    res.json(report);
  });

  // Doubts / Q&A
  app.get('/api/doubts', requireAuth, (req: AuthedRequest, res) => {
    const { studentId } = req.query;
    const isAdmin = isAdminRole(req.authUser!.role);
    const isTeacher = req.authUser!.role === 'teacher';
    if (!isAdmin && !isTeacher) {
      res.json(db.doubts.filter(d => d.studentId === req.authUser!.id));
      return;
    }
    if (isTeacher) {
      const scope = getTeacherAuthorizedScope(req.authUser!);
      const scopedDoubts = db.doubts.filter(d => {
        if (d.courseId && scope.courseIds.has(d.courseId)) return true;
        const st = db.users.find(u => u.id === d.studentId);
        return st ? canTeacherAccessStudent(req.authUser!, st) : false;
      });
      res.json(studentId ? scopedDoubts.filter(d => d.studentId === studentId) : scopedDoubts);
      return;
    }
    res.json(studentId ? db.doubts.filter(d => d.studentId === studentId) : db.doubts);
  });

  app.post('/api/doubts', requireAuth, (req: AuthedRequest, res) => {
    const { courseId, courseTitle, chapter, subject, questionText } = req.body;
    if (!questionText || typeof questionText !== 'string' || !questionText.trim()) {
      res.status(400).json({ error: 'Question text is required' });
      return;
    }
    if (questionText.length > 4000) {
      res.status(400).json({ error: 'Question text exceeds maximum 4000 character limit.' });
      return;
    }
    const newDoubt: StudentDoubt = {
      id: 'doubt-' + Date.now(),
      studentId: req.authUser!.id,
      studentName: req.authUser!.name,
      studentPhone: req.authUser!.phone || '',
      courseId,
      courseTitle,
      chapter: chapter || 'General Physics',
      subject: subject || 'Physics',
      questionText: questionText.trim(),
      status: 'pending',
      createdAt: new Date().toISOString()
    };
    db.doubts.unshift(newDoubt);
    addAuditLog({ req, action: 'DOUBT_SUBMITTED', entity: 'StudentDoubt', targetId: newDoubt.id, details: `Doubt on ${chapter}` });
    saveDatabase(db);
    broadcastEvent('created', 'doubts');
    const isAdmin = isAdminRole(req.authUser!.role);
    const visibleDoubts = isAdmin ? db.doubts : db.doubts.filter(d => d.studentId === req.authUser!.id);
    res.json({ success: true, doubt: newDoubt, doubts: visibleDoubts });
  });

  app.post('/api/doubts/:id/reply', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    if (!teacherHasPermission(req.authUser!, 'doubts_reply')) {
      res.status(403).json({ error: 'Missing doubts_reply permission.' });
      return;
    }
    const { teacherReply, teacherName } = req.body;
    const doubt = db.doubts.find(d => d.id === req.params.id);
    if (!doubt) {
      res.status(404).json({ error: 'Doubt not found' });
      return;
    }
    if (req.authUser!.role === 'teacher') {
      const scope = getTeacherAuthorizedScope(req.authUser!);
      const st = db.users.find(u => u.id === doubt.studentId);
      const allowed =
        (doubt.courseId && scope.courseIds.has(doubt.courseId)) ||
        (st ? canTeacherAccessStudent(req.authUser!, st) : false);
      if (!allowed) {
        res.status(403).json({ error: 'You are not assigned to answer doubts outside your assigned batches/courses.' });
        return;
      }
    }
    doubt.teacherReply = teacherReply;
    doubt.teacherName = req.authUser?.name || teacherName || 'Faculty';
    doubt.status = 'answered';
    doubt.repliedAt = new Date().toISOString();

    db.notifications.unshift({
      id: 'notif-doubt-' + Date.now(),
      title: `Physics Doubt Resolved`,
      titleBn: `তোমার পদার্থবিজ্ঞান প্রশ্নের উত্তর দিয়েছেন শিক্ষক`,
      message: `Teacher answered your question on ${doubt.chapter}: "${doubt.questionText.slice(0, 50)}..."`,
      messageBn: `শিক্ষক তোমার "${doubt.chapter}" অধ্যায়ের প্রশ্নের উত্তর দিয়েছেন।`,
      type: 'announcement',
      target: 'individual',
      targetId: doubt.studentId,
      createdBy: req.authUser?.id,
      createdByName: req.authUser?.name,
      createdAt: new Date().toISOString(),
      read: false
    });
    addAuditLog({ req, action: 'DOUBT_ANSWERED', entity: 'StudentDoubt', targetId: doubt.id, details: `Answered doubt from ${doubt.studentName}` });
    saveDatabase(db);
    broadcastEvent('updated', 'doubts');
    res.json({ success: true, doubt, doubts: db.doubts });
  });

  // Legacy-compatible Formulas endpoint backed by centralized Physics Toolkit CMS
  app.get('/api/formulas', (req: AuthedRequest, res) => {
    const allowed = (db.toolkitFormulas || [])
      .filter(f => canUserAccessToolkitItem(db, req.authUser, f))
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .map(f => ({
        id: f.id,
        chapter: f.chapter,
        chapterBn: f.chapterBn,
        title: f.title,
        titleBn: f.titleBn,
        formula: f.formulaExpression.split('\n')[0] || f.formulaExpression,
        variables: (f.variables || []).map(v => ({
          symbol: v.symbol,
          meaning: v.meaning,
          unit: v.unit
        })),
        examRelevance: f.examRelevance || f.examTags
      }));
    res.json(allowed.length > 0 ? allowed : INITIAL_FORMULAS);
  });

  // =========================================================================
  // STEP 13: CENTRALIZED PHYSICS TOOLKIT APIs (CMS, CALCULATOR, CONVERTER, SYNC)
  // =========================================================================

  app.get('/api/toolkit/bundle', (req: AuthedRequest, res) => {
    const subject = req.query.subject ? String(req.query.subject) : undefined;
    const includeDrafts = req.query.includeDrafts === 'true';
    const isStaff = Boolean(req.authUser && (isAdminRole(req.authUser.role) || req.authUser.role === 'teacher'));
    const bundle = getToolkitBundleForUser(db, req.authUser, {
      subject,
      includeDraftsForStaff: includeDrafts && isStaff
    });
    res.json(bundle);
  });

  app.get('/api/toolkit/search', (req: AuthedRequest, res) => {
    const isStaff = Boolean(req.authUser && (isAdminRole(req.authUser.role) || req.authUser.role === 'teacher'));
    const includeDrafts = req.query.includeDrafts === 'true' && isStaff;
    const out = searchToolkitItems(db, req.authUser, {
      q: req.query.q ? String(req.query.q) : undefined,
      subject: req.query.subject ? String(req.query.subject) : undefined,
      classLevel: req.query.classLevel ? String(req.query.classLevel) : undefined,
      programId: req.query.programId ? String(req.query.programId) : undefined,
      examTag: req.query.examTag ? String(req.query.examTag) : undefined,
      chapter: req.query.chapter ? String(req.query.chapter) : undefined,
      topic: req.query.topic ? String(req.query.topic) : undefined,
      category: req.query.category ? String(req.query.category) : undefined,
      difficulty: req.query.difficulty ? String(req.query.difficulty) : undefined,
      itemType: req.query.itemType ? String(req.query.itemType) : undefined,
      language: req.query.language ? String(req.query.language) : undefined,
      includeDraftsForStaff: includeDrafts
    });
    res.json(out);
  });

  app.get('/api/toolkit/item/:itemType/:id', (req: AuthedRequest, res) => {
    const itemType = String(req.params.itemType) as ToolkitItemType | 'calculator';
    const id = String(req.params.id);
    const isStaff = Boolean(req.authUser && (isAdminRole(req.authUser.role) || req.authUser.role === 'teacher'));

    const collectionMap: Record<string, any[] | undefined> = {
      formula: db.toolkitFormulas,
      concept: db.toolkitConcepts,
      constant: db.toolkitConstants,
      diagram: db.toolkitDiagrams,
      revision: db.toolkitRevisionCards,
      calculator: db.toolkitCalculators
    };
    const arr = collectionMap[itemType];
    if (!arr) {
      res.status(400).json({ error: 'Unknown toolkit item type.' });
      return;
    }
    const found = arr.find(x => x.id === id);
    if (!found) {
      res.status(404).json({ error: 'Toolkit item not found.' });
      return;
    }
    if (!isStaff && found.status !== 'published') {
      res.status(404).json({ error: 'Toolkit item is not published.' });
      return;
    }
    if (!canUserAccessToolkitItem(db, req.authUser, found, { includeDraftsForStaff: isStaff })) {
      res.status(403).json({
        error: req.authUser
          ? 'This toolkit resource requires an active enrollment in the linked course or program.'
          : 'Please sign in to access this protected toolkit resource.'
      });
      return;
    }
    res.json({ itemType, item: found });
  });

  app.post('/api/toolkit/calculate', (req: AuthedRequest, res) => {
    const calculatorId = String(req.body?.calculatorId || '');
    const inputs = (req.body?.inputs && typeof req.body.inputs === 'object' ? req.body.inputs : {}) as Record<
      string,
      { value: unknown; unit?: string }
    >;
    const saveHistory = Boolean(req.body?.saveHistory);
    const platform: 'web' | 'mobile' = req.body?.platform === 'mobile' ? 'mobile' : 'web';

    const calc = (db.toolkitCalculators || []).find(c => c.id === calculatorId);
    if (!calc) {
      res.status(404).json({ error: 'Calculator not found.' });
      return;
    }
    const isStaff = Boolean(req.authUser && (isAdminRole(req.authUser.role) || req.authUser.role === 'teacher'));
    if (!canUserAccessToolkitItem(db, req.authUser, calc, { includeDraftsForStaff: isStaff })) {
      res.status(403).json({ error: 'You are not authorized to use this calculator.' });
      return;
    }

    const result = executeToolkitCalculator(calc, inputs, db.toolkitUnitCategories || []);
    if (!result.success) {
      res.status(400).json(result);
      return;
    }

    let history = req.authUser
      ? (db.toolkitCalculatorHistory || []).filter(h => h.userId === req.authUser!.id).slice(0, 25)
      : undefined;

    if (saveHistory && req.authUser) {
      history = addCalculatorHistoryEntry(db, req.authUser, {
        calculatorId: calc.id,
        calculatorName: calc.name,
        calculatorNameBn: calc.nameBn,
        inputs: result.normalizedInputs.map(ni => ({
          id: ni.id,
          label: ni.label,
          value: ni.rawValue,
          unit: ni.unit
        })),
        outputs: result.outputs.map(o => ({
          label: o.label,
          formatted: o.formatted,
          unit: o.unit
        })),
        platform
      });
      saveDatabase(db);
      broadcastEvent('updated', 'toolkit', req.authUser.id);
    }

    res.json({ ...result, history });
  });

  app.post('/api/toolkit/convert', (req, res) => {
    const categoryId = String(req.body?.categoryId || '');
    const rawValue = req.body?.value;
    const fromUnitId = String(req.body?.fromUnitId || '');
    const toUnitId = String(req.body?.toUnitId || '');
    const out = convertToolkitUnit(db.toolkitUnitCategories || [], {
      categoryId,
      value: rawValue,
      fromUnitId,
      toUnitId
    });
    if (!out.success) {
      res.status(400).json(out);
      return;
    }
    res.json(out);
  });

  app.get('/api/toolkit/bookmarks', requireAuth, (req: AuthedRequest, res) => {
    const list = (db.toolkitBookmarks || []).filter(b => b.userId === req.authUser!.id);
    res.json(list);
  });

  app.post('/api/toolkit/bookmarks/toggle', requireAuth, (req: AuthedRequest, res) => {
    const itemType = String(req.body?.itemType || '') as ToolkitItemType;
    const itemId = String(req.body?.itemId || '');
    const subject = req.body?.subject ? String(req.body.subject) : 'Physics';
    const platform: 'web' | 'mobile' = req.body?.platform === 'mobile' ? 'mobile' : 'web';
    const validTypes: ToolkitItemType[] = ['formula', 'concept', 'constant', 'diagram', 'revision'];
    if (!validTypes.includes(itemType) || !itemId) {
      res.status(400).json({ error: 'Valid itemType and itemId are required.' });
      return;
    }
    const out = toggleBookmarkRecord(db, req.authUser!, { itemType, itemId, subject, platform });
    saveDatabase(db);
    broadcastEvent('updated', 'toolkit', req.authUser!.id);
    res.json({ success: true, ...out });
  });

  app.post('/api/toolkit/viewed', requireAuth, (req: AuthedRequest, res) => {
    const itemType = String(req.body?.itemType || '') as ToolkitItemType | 'calculator';
    const itemId = String(req.body?.itemId || '');
    const title = String(req.body?.title || '');
    if (!itemType || !itemId || !title) {
      res.status(400).json({ error: 'itemType, itemId, and title are required.' });
      return;
    }
    const items = recordViewedEntry(db, req.authUser!, {
      itemType,
      itemId,
      title,
      titleBn: req.body?.titleBn ? String(req.body.titleBn) : undefined,
      subject: req.body?.subject ? String(req.body.subject) : 'Physics',
      chapter: req.body?.chapter ? String(req.body.chapter) : undefined,
      platform: req.body?.platform === 'mobile' ? 'mobile' : 'web'
    });
    saveDatabase(db);
    res.json({ success: true, recentlyViewed: items });
  });

  app.post('/api/toolkit/calculator-history', requireAuth, (req: AuthedRequest, res) => {
    const calculatorId = String(req.body?.calculatorId || '');
    const calculatorName = String(req.body?.calculatorName || '');
    if (!calculatorId || !calculatorName) {
      res.status(400).json({ error: 'calculatorId and calculatorName are required.' });
      return;
    }
    const history = addCalculatorHistoryEntry(db, req.authUser!, {
      calculatorId,
      calculatorName,
      calculatorNameBn: req.body?.calculatorNameBn ? String(req.body.calculatorNameBn) : undefined,
      inputs: Array.isArray(req.body?.inputs) ? req.body.inputs : [],
      outputs: Array.isArray(req.body?.outputs) ? req.body.outputs : [],
      platform: req.body?.platform === 'mobile' ? 'mobile' : 'web'
    });
    saveDatabase(db);
    broadcastEvent('updated', 'toolkit', req.authUser!.id);
    res.json({ success: true, history });
  });

  app.delete('/api/toolkit/calculator-history/:id', requireAuth, (req: AuthedRequest, res) => {
    db.toolkitCalculatorHistory = (db.toolkitCalculatorHistory || []).filter(
      h => !(h.userId === req.authUser!.id && h.id === req.params.id)
    );
    saveDatabase(db);
    broadcastEvent('updated', 'toolkit', req.authUser!.id);
    res.json({
      success: true,
      history: (db.toolkitCalculatorHistory || []).filter(h => h.userId === req.authUser!.id)
    });
  });

  app.delete('/api/toolkit/calculator-history', requireAuth, (req: AuthedRequest, res) => {
    db.toolkitCalculatorHistory = (db.toolkitCalculatorHistory || []).filter(
      h => h.userId !== req.authUser!.id
    );
    saveDatabase(db);
    broadcastEvent('updated', 'toolkit', req.authUser!.id);
    res.json({ success: true, history: [] });
  });

  app.post('/api/toolkit/sync-batch', requireAuth, (req: AuthedRequest, res) => {
    const ops = Array.isArray(req.body?.operations) ? req.body.operations : [];
    let syncedCount = 0;
    for (const op of ops) {
      if (op?.type === 'toggle_bookmark' && op.itemType && op.itemId) {
        const exists = (db.toolkitBookmarks || []).some(
          b => b.userId === req.authUser!.id && b.itemType === op.itemType && b.itemId === op.itemId
        );
        const wantBookmarked = Boolean(op.desiredState);
        if (exists !== wantBookmarked) {
          toggleBookmarkRecord(db, req.authUser!, {
            itemType: op.itemType,
            itemId: op.itemId,
            subject: op.subject || 'Physics',
            platform: op.platform === 'mobile' ? 'mobile' : 'web'
          });
        }
        syncedCount++;
      } else if (op?.type === 'viewed' && op.itemType && op.itemId && op.title) {
        recordViewedEntry(db, req.authUser!, {
          itemType: op.itemType,
          itemId: op.itemId,
          title: String(op.title),
          titleBn: op.titleBn ? String(op.titleBn) : undefined,
          subject: op.subject || 'Physics',
          chapter: op.chapter,
          platform: op.platform === 'mobile' ? 'mobile' : 'web'
        });
        syncedCount++;
      } else if (op?.type === 'calculator_history' && op.calculatorId && op.calculatorName) {
        addCalculatorHistoryEntry(db, req.authUser!, {
          calculatorId: String(op.calculatorId),
          calculatorName: String(op.calculatorName),
          calculatorNameBn: op.calculatorNameBn ? String(op.calculatorNameBn) : undefined,
          inputs: Array.isArray(op.inputs) ? op.inputs : [],
          outputs: Array.isArray(op.outputs) ? op.outputs : [],
          platform: op.platform === 'mobile' ? 'mobile' : 'web'
        });
        syncedCount++;
      }
    }
    if (syncedCount > 0) {
      saveDatabase(db);
      broadcastEvent('updated', 'toolkit', req.authUser!.id);
    }
    res.json({
      success: true,
      syncedCount,
      bookmarks: (db.toolkitBookmarks || []).filter(b => b.userId === req.authUser!.id),
      recentlyViewed: (db.toolkitViewedHistory || []).filter(v => v.userId === req.authUser!.id).slice(0, 20),
      calculatorHistory: (db.toolkitCalculatorHistory || []).filter(h => h.userId === req.authUser!.id).slice(0, 25)
    });
  });

  // --- ADMIN CMS & SCIENTIFIC WORKFLOW ROUTES ---

  app.get('/api/toolkit/versions', requireAdminOrTeacher, (req, res) => {
    const entityId = req.query.entityId ? String(req.query.entityId) : undefined;
    const entityType = req.query.entityType ? String(req.query.entityType) : undefined;
    let list = [...(db.toolkitVersions || [])];
    if (entityId) list = list.filter(v => v.entityId === entityId);
    if (entityType && entityType !== 'all') list = list.filter(v => v.entityType === entityType);
    res.json(list.slice(0, 150));
  });

  app.put(
    '/api/toolkit/config',
    requirePermission('toolkit.manage', 'content_manage', 'system_settings'),
    (req: AuthedRequest, res) => {
      const prev = { ...db.toolkitConfig };
      const patch = req.body as Partial<ToolkitSystemConfig>;
      db.toolkitConfig = {
        ...db.toolkitConfig,
        requireScientificReviewBeforePublish:
          typeof patch.requireScientificReviewBeforePublish === 'boolean'
            ? patch.requireScientificReviewBeforePublish
            : db.toolkitConfig.requireScientificReviewBeforePublish,
        enableOfflineToolkitCache:
          typeof patch.enableOfflineToolkitCache === 'boolean'
            ? patch.enableOfflineToolkitCache
            : db.toolkitConfig.enableOfflineToolkitCache,
        enablePublicToolkitSeo:
          typeof patch.enablePublicToolkitSeo === 'boolean'
            ? patch.enablePublicToolkitSeo
            : db.toolkitConfig.enablePublicToolkitSeo,
        defaultPrecisionDigits:
          typeof patch.defaultPrecisionDigits === 'number' && patch.defaultPrecisionDigits >= 2 && patch.defaultPrecisionDigits <= 10
            ? Math.round(patch.defaultPrecisionDigits)
            : db.toolkitConfig.defaultPrecisionDigits,
        subjects: Array.isArray(patch.subjects) ? patch.subjects : db.toolkitConfig.subjects,
        updatedAt: new Date().toISOString(),
        updatedBy: req.authUser!.name
      };
      addAuditLog({
        req,
        action: 'TOOLKIT_CONFIG_UPDATED',
        entity: 'ToolkitSystemConfig',
        details: `Updated toolkit config (reviewRequired=${db.toolkitConfig.requireScientificReviewBeforePublish}, seo=${db.toolkitConfig.enablePublicToolkitSeo})`,
        prevValueSummary: JSON.stringify({ review: prev.requireScientificReviewBeforePublish }),
        newValueSummary: JSON.stringify({ review: db.toolkitConfig.requireScientificReviewBeforePublish })
      });
      saveDatabase(db);
      broadcastEvent('updated', 'toolkit');
      res.json({ success: true, config: db.toolkitConfig });
    }
  );

  app.post(
    '/api/toolkit/categories',
    requirePermission('toolkit.manage', 'content_manage', 'academic_structure'),
    (req: AuthedRequest, res) => {
      const b = req.body as Partial<ToolkitCategory>;
      if (!b.name?.trim()) {
        res.status(400).json({ error: 'Category name is required.' });
        return;
      }
      db.toolkitCategories = Array.isArray(db.toolkitCategories) ? db.toolkitCategories : [];
      const existingIdx = b.id ? db.toolkitCategories.findIndex(c => c.id === b.id) : -1;
      const item: ToolkitCategory = {
        id: existingIdx >= 0 ? db.toolkitCategories[existingIdx].id : b.id || `tkcat-${Date.now()}`,
        subject: (b.subject || 'Physics').trim(),
        name: sanitizeRichTextInput(b.name),
        nameBn: sanitizeRichTextInput(b.nameBn || b.name),
        slug: (b.slug || b.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')).trim(),
        description: b.description ? sanitizeRichTextInput(b.description) : undefined,
        descriptionBn: b.descriptionBn ? sanitizeRichTextInput(b.descriptionBn) : undefined,
        displayOrder: Number(b.displayOrder ?? db.toolkitCategories.length + 1),
        active: b.active !== false
      };
      if (existingIdx >= 0) db.toolkitCategories[existingIdx] = item;
      else db.toolkitCategories.push(item);
      addAuditLog({ req, action: 'TOOLKIT_CATEGORY_SAVED', entity: 'ToolkitCategory', targetId: item.id, details: `Saved category ${item.name}` });
      saveDatabase(db);
      broadcastEvent('updated', 'toolkit');
      res.json({ success: true, category: item, categories: db.toolkitCategories });
    }
  );

  app.delete(
    '/api/toolkit/categories/:id',
    requirePermission('toolkit.manage', 'content_manage'),
    (req: AuthedRequest, res) => {
      db.toolkitCategories = (db.toolkitCategories || []).filter(c => c.id !== req.params.id);
      addAuditLog({ req, action: 'TOOLKIT_CATEGORY_DELETED', entity: 'ToolkitCategory', targetId: req.params.id, details: `Deleted toolkit category ${req.params.id}` });
      saveDatabase(db);
      broadcastEvent('updated', 'toolkit');
      res.json({ success: true, categories: db.toolkitCategories });
    }
  );

  app.post(
    '/api/toolkit/tags',
    requirePermission('toolkit.manage', 'content_manage', 'academic_structure'),
    (req: AuthedRequest, res) => {
      const b = req.body as Partial<ToolkitTag>;
      const tagName = sanitizeRichTextInput(b.name || b.label || '');
      const tagNameBn = sanitizeRichTextInput(b.nameBn || b.labelBn || tagName);
      if (!tagName) {
        res.status(400).json({ error: 'Tag name is required.' });
        return;
      }
      db.toolkitTags = Array.isArray(db.toolkitTags) ? db.toolkitTags : [];
      const existingIdx = b.id ? db.toolkitTags.findIndex(t => t.id === b.id) : -1;
      const item: ToolkitTag = {
        id: existingIdx >= 0 ? db.toolkitTags[existingIdx].id : b.id || `tktag-${Date.now()}`,
        subject: (b.subject || 'Physics').trim(),
        label: tagName,
        labelBn: tagNameBn,
        name: tagName,
        nameBn: tagNameBn,
        slug: (b.slug || tagName.toLowerCase().replace(/[^a-z0-9]+/g, '-')).trim(),
        active: b.active !== false
      };
      if (existingIdx >= 0) db.toolkitTags[existingIdx] = item;
      else db.toolkitTags.push(item);
      saveDatabase(db);
      broadcastEvent('updated', 'toolkit');
      res.json({ success: true, tag: item, tags: db.toolkitTags });
    }
  );

  app.delete(
    '/api/toolkit/tags/:id',
    requirePermission('toolkit.manage', 'content_manage'),
    (req: AuthedRequest, res) => {
      db.toolkitTags = (db.toolkitTags || []).filter(t => t.id !== req.params.id);
      saveDatabase(db);
      broadcastEvent('updated', 'toolkit');
      res.json({ success: true, tags: db.toolkitTags });
    }
  );

  const normalizeRequestedStatus = (
    reqStatus: ToolkitWorkflowStatus | undefined,
    actor: User,
    prevStatus?: ToolkitWorkflowStatus
  ): { status: ToolkitWorkflowStatus; blockedError?: string } => {
    const requested: ToolkitWorkflowStatus = reqStatus || prevStatus || 'draft';
    if (
      requested === 'published' &&
      db.toolkitConfig?.requireScientificReviewBeforePublish &&
      prevStatus !== 'approved' &&
      prevStatus !== 'published'
    ) {
      const canReview = userHasPermission(actor, 'toolkit.review') || actor.role === 'super_admin';
      if (!canReview) {
        return {
          status: 'draft',
          blockedError:
            'Scientific review is required before publishing. Submit item to In Review and have a reviewer approve it first.'
        };
      }
    }
    return { status: requested };
  };

  app.post(
    '/api/toolkit/formulas',
    requirePermission('toolkit.manage', 'content_manage', 'academic_structure'),
    (req: AuthedRequest, res) => {
      const b = req.body as Partial<ToolkitFormula>;
      if (!b.title?.trim() || !b.formulaExpression?.trim()) {
        res.status(400).json({ error: 'Formula title and expression are required.' });
        return;
      }
      db.toolkitFormulas = Array.isArray(db.toolkitFormulas) ? db.toolkitFormulas : [];
      const idx = b.id ? db.toolkitFormulas.findIndex(f => f.id === b.id) : -1;
      const prev = idx >= 0 ? db.toolkitFormulas[idx] : undefined;
      const statusCheck = normalizeRequestedStatus(b.status, req.authUser!, prev?.status);
      if (statusCheck.blockedError) {
        res.status(400).json({ error: statusCheck.blockedError });
        return;
      }
      const nowIso = new Date().toISOString();
      const nextVer = (prev?.version || 0) + 1;
      const item: ToolkitFormula = {
        id: prev?.id || b.id || `tkf-${Date.now()}`,
        subject: sanitizeRichTextInput(b.subject || 'Physics'),
        category: sanitizeRichTextInput(b.category || 'Mechanics'),
        chapter: sanitizeRichTextInput(b.chapter || 'General Physics'),
        chapterBn: sanitizeRichTextInput(b.chapterBn || b.chapter || 'সাধারণ পদার্থবিজ্ঞান'),
        topic: sanitizeRichTextInput(b.topic || b.chapter || 'Core Topic'),
        topicBn: sanitizeRichTextInput(b.topicBn || b.topic || b.chapterBn || 'মূল বিষয়'),
        programIds: Array.isArray(b.programIds) ? b.programIds : prev?.programIds || [],
        classLevels: Array.isArray(b.classLevels) ? b.classLevels : prev?.classLevels || [],
        examTags: Array.isArray(b.examTags) ? b.examTags : prev?.examTags || [],
        examRelevance: Array.isArray(b.examRelevance) ? b.examRelevance : Array.isArray(b.examTags) ? b.examTags : prev?.examRelevance || [],
        difficulty: b.difficulty || prev?.difficulty || 'medium',
        title: sanitizeRichTextInput(b.title),
        titleBn: sanitizeRichTextInput(b.titleBn || b.title),
        formulaExpression: sanitizeRichTextInput(b.formulaExpression),
        formulaUnicode: b.formulaUnicode ? sanitizeRichTextInput(b.formulaUnicode) : undefined,
        variables: Array.isArray(b.variables)
          ? b.variables.map(v => ({
              symbol: sanitizeRichTextInput(v.symbol),
              meaning: sanitizeRichTextInput(v.meaning),
              meaningBn: sanitizeRichTextInput(v.meaningBn || v.meaning),
              unit: sanitizeRichTextInput(v.unit)
            }))
          : prev?.variables || [],
        siUnits: sanitizeRichTextInput(b.siUnits || prev?.siUnits || ''),
        conditions: sanitizeRichTextInput(b.conditions || prev?.conditions || ''),
        conditionsBn: sanitizeRichTextInput(b.conditionsBn || prev?.conditionsBn || ''),
        explanation: sanitizeRichTextInput(b.explanation || prev?.explanation || ''),
        explanationBn: sanitizeRichTextInput(b.explanationBn || prev?.explanationBn || ''),
        commonMistakes: b.commonMistakes ? sanitizeRichTextInput(b.commonMistakes) : prev?.commonMistakes,
        commonMistakesBn: b.commonMistakesBn ? sanitizeRichTextInput(b.commonMistakesBn) : prev?.commonMistakesBn,
        exampleProblem: b.exampleProblem ? sanitizeRichTextInput(b.exampleProblem) : prev?.exampleProblem,
        exampleProblemBn: b.exampleProblemBn ? sanitizeRichTextInput(b.exampleProblemBn) : prev?.exampleProblemBn,
        relatedFormulaIds: Array.isArray(b.relatedFormulaIds) ? b.relatedFormulaIds : prev?.relatedFormulaIds || [],
        tags: Array.isArray(b.tags) ? b.tags : prev?.tags || [],
        languageScope: b.languageScope || prev?.languageScope || 'both',
        accessScope: b.accessScope || prev?.accessScope || 'public',
        allowedProgramIds: Array.isArray(b.allowedProgramIds) ? b.allowedProgramIds : prev?.allowedProgramIds,
        allowedCourseIds: Array.isArray(b.allowedCourseIds) ? b.allowedCourseIds : prev?.allowedCourseIds,
        status: statusCheck.status,
        reviewNotes: b.reviewNotes ? sanitizeRichTextInput(b.reviewNotes) : prev?.reviewNotes,
        reviewedBy: prev?.reviewedBy,
        reviewedAt: prev?.reviewedAt,
        displayOrder: Number(b.displayOrder ?? prev?.displayOrder ?? db.toolkitFormulas.length + 1),
        version: nextVer,
        seo: b.seo || prev?.seo,
        links: b.links || prev?.links,
        createdAt: prev?.createdAt || nowIso,
        updatedAt: nowIso,
        createdBy: prev?.createdBy || req.authUser!.id,
        updatedBy: req.authUser!.id
      };
      if (idx >= 0) db.toolkitFormulas[idx] = item;
      else db.toolkitFormulas.push(item);

      recordToolkitVersionSnapshot(db, {
        entityType: 'formula',
        entityId: item.id,
        version: item.version,
        title: item.title,
        changeSummary: idx >= 0 ? 'Updated formula' : 'Created formula',
        previousSnapshot: prev,
        currentSnapshot: item,
        actor: req.authUser!
      });
      addAuditLog({
        req,
        action: idx >= 0 ? 'TOOLKIT_FORMULA_UPDATED' : 'TOOLKIT_FORMULA_CREATED',
        entity: 'ToolkitFormula',
        targetId: item.id,
        details: `Formula "${item.title}" v${item.version} (${item.status}, ${item.accessScope})`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'toolkit');
      res.json({ success: true, formula: item });
    }
  );

  app.post(
    '/api/toolkit/calculators',
    requirePermission('toolkit.manage', 'content_manage', 'academic_structure'),
    (req: AuthedRequest, res) => {
      const b = req.body as Partial<ToolkitCalculatorDef>;
      const validation = validateCalculatorDefinitionPayload(b);
      if (!validation.valid) {
        res.status(400).json({ error: validation.error });
        return;
      }
      db.toolkitCalculators = Array.isArray(db.toolkitCalculators) ? db.toolkitCalculators : [];
      const idx = b.id ? db.toolkitCalculators.findIndex(c => c.id === b.id) : -1;
      const prev = idx >= 0 ? db.toolkitCalculators[idx] : undefined;
      const statusCheck = normalizeRequestedStatus(b.status, req.authUser!, prev?.status);
      if (statusCheck.blockedError) {
        res.status(400).json({ error: statusCheck.blockedError });
        return;
      }
      const nowIso = new Date().toISOString();
      const nextVer = (prev?.version || 0) + 1;
      const item: ToolkitCalculatorDef = {
        id: prev?.id || b.id || `tkc-${Date.now()}`,
        subject: sanitizeRichTextInput(b.subject || 'Physics'),
        category: sanitizeRichTextInput(b.category || 'Mechanics'),
        name: sanitizeRichTextInput(b.name!),
        nameBn: sanitizeRichTextInput(b.nameBn || b.name!),
        formulaDisplay: sanitizeRichTextInput(b.formulaDisplay!),
        formulaId: b.formulaId || prev?.formulaId,
        programIds: Array.isArray(b.programIds) ? b.programIds : prev?.programIds || [],
        classLevels: Array.isArray(b.classLevels) ? b.classLevels : prev?.classLevels || [],
        examTags: Array.isArray(b.examTags) ? b.examTags : prev?.examTags || [],
        inputs: b.inputs!,
        outputs: b.outputs!,
        constantsUsed: b.constantsUsed || prev?.constantsUsed,
        validationRules: Array.isArray(b.validationRules) ? b.validationRules : prev?.validationRules || [],
        precisionDigits: Number(b.precisionDigits ?? prev?.precisionDigits ?? 4),
        assumptions: sanitizeRichTextInput(b.assumptions || prev?.assumptions || ''),
        assumptionsBn: sanitizeRichTextInput(b.assumptionsBn || prev?.assumptionsBn || ''),
        explanation: sanitizeRichTextInput(b.explanation || prev?.explanation || ''),
        explanationBn: sanitizeRichTextInput(b.explanationBn || prev?.explanationBn || ''),
        tags: Array.isArray(b.tags) ? b.tags : prev?.tags || [],
        languageScope: b.languageScope || prev?.languageScope || 'both',
        accessScope: b.accessScope || prev?.accessScope || 'public',
        allowedProgramIds: Array.isArray(b.allowedProgramIds) ? b.allowedProgramIds : prev?.allowedProgramIds,
        allowedCourseIds: Array.isArray(b.allowedCourseIds) ? b.allowedCourseIds : prev?.allowedCourseIds,
        status: statusCheck.status,
        reviewNotes: prev?.reviewNotes,
        reviewedBy: prev?.reviewedBy,
        reviewedAt: prev?.reviewedAt,
        displayOrder: Number(b.displayOrder ?? prev?.displayOrder ?? db.toolkitCalculators.length + 1),
        version: nextVer,
        links: b.links || prev?.links,
        createdAt: prev?.createdAt || nowIso,
        updatedAt: nowIso
      };
      if (idx >= 0) db.toolkitCalculators[idx] = item;
      else db.toolkitCalculators.push(item);

      recordToolkitVersionSnapshot(db, {
        entityType: 'calculator',
        entityId: item.id,
        version: item.version,
        title: item.name,
        changeSummary: idx >= 0 ? 'Updated calculator definition' : 'Created calculator definition',
        previousSnapshot: prev,
        currentSnapshot: item,
        actor: req.authUser!
      });
      addAuditLog({
        req,
        action: idx >= 0 ? 'TOOLKIT_CALCULATOR_UPDATED' : 'TOOLKIT_CALCULATOR_CREATED',
        entity: 'ToolkitCalculatorDef',
        targetId: item.id,
        details: `Calculator "${item.name}" v${item.version} (${item.status})`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'toolkit');
      res.json({ success: true, calculator: item });
    }
  );

  app.post(
    '/api/toolkit/constants',
    requirePermission('toolkit.manage', 'content_manage', 'academic_structure'),
    (req: AuthedRequest, res) => {
      const b = req.body as Partial<ToolkitConstant>;
      if (!b.name?.trim() || !b.symbol?.trim() || typeof b.numericValue !== 'number' || !Number.isFinite(b.numericValue)) {
        res.status(400).json({ error: 'Constant name, symbol, and finite numericValue are required.' });
        return;
      }
      db.toolkitConstants = Array.isArray(db.toolkitConstants) ? db.toolkitConstants : [];
      const idx = b.id ? db.toolkitConstants.findIndex(c => c.id === b.id) : -1;
      const prev = idx >= 0 ? db.toolkitConstants[idx] : undefined;
      const statusCheck = normalizeRequestedStatus(b.status, req.authUser!, prev?.status);
      if (statusCheck.blockedError) {
        res.status(400).json({ error: statusCheck.blockedError });
        return;
      }
      const nowIso = new Date().toISOString();
      const nextVer = (prev?.version || 0) + 1;
      const item: ToolkitConstant = {
        id: prev?.id || b.id || `tkcn-${Date.now()}`,
        subject: sanitizeRichTextInput(b.subject || 'Physics'),
        category: sanitizeRichTextInput(b.category || 'Fundamental Constants'),
        chapter: b.chapter ? sanitizeRichTextInput(b.chapter) : prev?.chapter,
        name: sanitizeRichTextInput(b.name),
        nameBn: sanitizeRichTextInput(b.nameBn || b.name),
        symbol: sanitizeRichTextInput(b.symbol),
        numericValue: b.numericValue,
        valueDisplay: sanitizeRichTextInput(b.valueDisplay || String(b.numericValue)),
        unit: sanitizeRichTextInput(b.unit || ''),
        isExactByDefinition: Boolean(b.isExactByDefinition),
        acceptedPrecision: sanitizeRichTextInput(b.acceptedPrecision || prev?.acceptedPrecision || 'CODATA 2022'),
        educationalApproximation: b.educationalApproximation ? sanitizeRichTextInput(b.educationalApproximation) : undefined,
        sourceReference: sanitizeRichTextInput(b.sourceReference || prev?.sourceReference || 'CODATA 2022 / SI'),
        description: sanitizeRichTextInput(b.description || prev?.description || ''),
        descriptionBn: sanitizeRichTextInput(b.descriptionBn || prev?.descriptionBn || ''),
        topics: Array.isArray(b.topics) ? b.topics : prev?.topics || [],
        programIds: Array.isArray(b.programIds) ? b.programIds : prev?.programIds || [],
        classLevels: Array.isArray(b.classLevels) ? b.classLevels : prev?.classLevels || [],
        examTags: Array.isArray(b.examTags) ? b.examTags : prev?.examTags || [],
        tags: Array.isArray(b.tags) ? b.tags : prev?.tags || [],
        languageScope: b.languageScope || prev?.languageScope || 'both',
        accessScope: b.accessScope || prev?.accessScope || 'public',
        status: statusCheck.status,
        displayOrder: Number(b.displayOrder ?? prev?.displayOrder ?? db.toolkitConstants.length + 1),
        version: nextVer,
        seo: b.seo || prev?.seo,
        links: b.links || prev?.links,
        createdAt: prev?.createdAt || nowIso,
        updatedAt: nowIso
      };
      if (idx >= 0) db.toolkitConstants[idx] = item;
      else db.toolkitConstants.push(item);

      recordToolkitVersionSnapshot(db, {
        entityType: 'constant',
        entityId: item.id,
        version: item.version,
        title: `${item.name} (${item.symbol})`,
        changeSummary: idx >= 0 ? 'Updated physical constant' : 'Created physical constant',
        previousSnapshot: prev,
        currentSnapshot: item,
        actor: req.authUser!
      });
      addAuditLog({
        req,
        action: idx >= 0 ? 'TOOLKIT_CONSTANT_UPDATED' : 'TOOLKIT_CONSTANT_CREATED',
        entity: 'ToolkitConstant',
        targetId: item.id,
        details: `Constant ${item.symbol} (${item.valueDisplay} ${item.unit})`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'toolkit');
      res.json({ success: true, constant: item });
    }
  );

  app.post(
    '/api/toolkit/concepts',
    requirePermission('toolkit.manage', 'content_manage', 'academic_structure'),
    (req: AuthedRequest, res) => {
      const b = req.body as Partial<ToolkitConcept>;
      if (!b.title?.trim() || !b.shortDefinition?.trim()) {
        res.status(400).json({ error: 'Concept title and short definition are required.' });
        return;
      }
      db.toolkitConcepts = Array.isArray(db.toolkitConcepts) ? db.toolkitConcepts : [];
      const idx = b.id ? db.toolkitConcepts.findIndex(c => c.id === b.id) : -1;
      const prev = idx >= 0 ? db.toolkitConcepts[idx] : undefined;
      const statusCheck = normalizeRequestedStatus(b.status, req.authUser!, prev?.status);
      if (statusCheck.blockedError) {
        res.status(400).json({ error: statusCheck.blockedError });
        return;
      }
      const nowIso = new Date().toISOString();
      const nextVer = (prev?.version || 0) + 1;
      const item: ToolkitConcept = {
        id: prev?.id || b.id || `tkcp-${Date.now()}`,
        subject: sanitizeRichTextInput(b.subject || 'Physics'),
        category: sanitizeRichTextInput(b.category || 'Mechanics'),
        chapter: sanitizeRichTextInput(b.chapter || 'General Physics'),
        chapterBn: sanitizeRichTextInput(b.chapterBn || b.chapter || 'সাধারণ পদার্থবিজ্ঞান'),
        topic: sanitizeRichTextInput(b.topic || b.chapter || 'Core Concept'),
        topicBn: sanitizeRichTextInput(b.topicBn || b.topic || 'মূল ধারণা'),
        title: sanitizeRichTextInput(b.title),
        titleBn: sanitizeRichTextInput(b.titleBn || b.title),
        shortDefinition: sanitizeRichTextInput(b.shortDefinition),
        shortDefinitionBn: sanitizeRichTextInput(b.shortDefinitionBn || b.shortDefinition),
        quickUnderstanding: sanitizeRichTextInput(b.quickUnderstanding || b.shortDefinition),
        quickUnderstandingBn: sanitizeRichTextInput(b.quickUnderstandingBn || b.shortDefinitionBn || b.shortDefinition),
        detailedExplanation: sanitizeRichTextInput(b.detailedExplanation || b.quickUnderstanding || b.shortDefinition),
        detailedExplanationBn: sanitizeRichTextInput(b.detailedExplanationBn || b.quickUnderstandingBn || b.shortDefinitionBn || b.shortDefinition),
        workedExample: b.workedExample ? sanitizeRichTextInput(b.workedExample) : prev?.workedExample,
        workedExampleBn: b.workedExampleBn ? sanitizeRichTextInput(b.workedExampleBn) : prev?.workedExampleBn,
        misconceptions: b.misconceptions ? sanitizeRichTextInput(b.misconceptions) : prev?.misconceptions,
        misconceptionsBn: b.misconceptionsBn ? sanitizeRichTextInput(b.misconceptionsBn) : prev?.misconceptionsBn,
        programIds: Array.isArray(b.programIds) ? b.programIds : prev?.programIds || [],
        classLevels: Array.isArray(b.classLevels) ? b.classLevels : prev?.classLevels || [],
        examTags: Array.isArray(b.examTags) ? b.examTags : prev?.examTags || [],
        tags: Array.isArray(b.tags) ? b.tags : prev?.tags || [],
        languageScope: b.languageScope || prev?.languageScope || 'both',
        accessScope: b.accessScope || prev?.accessScope || 'public',
        allowedProgramIds: Array.isArray(b.allowedProgramIds) ? b.allowedProgramIds : prev?.allowedProgramIds,
        allowedCourseIds: Array.isArray(b.allowedCourseIds) ? b.allowedCourseIds : prev?.allowedCourseIds,
        status: statusCheck.status,
        reviewNotes: prev?.reviewNotes,
        reviewedBy: prev?.reviewedBy,
        reviewedAt: prev?.reviewedAt,
        displayOrder: Number(b.displayOrder ?? prev?.displayOrder ?? db.toolkitConcepts.length + 1),
        version: nextVer,
        seo: b.seo || prev?.seo,
        links: b.links || prev?.links,
        createdAt: prev?.createdAt || nowIso,
        updatedAt: nowIso
      };
      if (idx >= 0) db.toolkitConcepts[idx] = item;
      else db.toolkitConcepts.push(item);

      recordToolkitVersionSnapshot(db, {
        entityType: 'concept',
        entityId: item.id,
        version: item.version,
        title: item.title,
        changeSummary: idx >= 0 ? 'Updated concept' : 'Created concept',
        previousSnapshot: prev,
        currentSnapshot: item,
        actor: req.authUser!
      });
      addAuditLog({
        req,
        action: idx >= 0 ? 'TOOLKIT_CONCEPT_UPDATED' : 'TOOLKIT_CONCEPT_CREATED',
        entity: 'ToolkitConcept',
        targetId: item.id,
        details: `Concept "${item.title}" v${item.version} (${item.status})`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'toolkit');
      res.json({ success: true, concept: item });
    }
  );

  app.post(
    '/api/toolkit/diagrams',
    requirePermission('toolkit.manage', 'content_manage', 'academic_structure'),
    (req: AuthedRequest, res) => {
      const b = req.body as Partial<ToolkitDiagram>;
      if (!b.title?.trim() || !b.altText?.trim() || !b.textExplanation?.trim()) {
        res.status(400).json({ error: 'Diagram title, altText, and textExplanation are required for accessibility.' });
        return;
      }
      db.toolkitDiagrams = Array.isArray(db.toolkitDiagrams) ? db.toolkitDiagrams : [];
      const idx = b.id ? db.toolkitDiagrams.findIndex(d => d.id === b.id) : -1;
      const prev = idx >= 0 ? db.toolkitDiagrams[idx] : undefined;
      const statusCheck = normalizeRequestedStatus(b.status, req.authUser!, prev?.status);
      if (statusCheck.blockedError) {
        res.status(400).json({ error: statusCheck.blockedError });
        return;
      }
      const nowIso = new Date().toISOString();
      const nextVer = (prev?.version || 0) + 1;
      const item: ToolkitDiagram = {
        id: prev?.id || b.id || `tkd-${Date.now()}`,
        subject: sanitizeRichTextInput(b.subject || 'Physics'),
        category: sanitizeRichTextInput(b.category || 'Optics'),
        chapter: sanitizeRichTextInput(b.chapter || 'General Physics'),
        chapterBn: sanitizeRichTextInput(b.chapterBn || b.chapter || 'সাধারণ পদার্থবিজ্ঞান'),
        topic: sanitizeRichTextInput(b.topic || b.chapter || 'Diagram'),
        title: sanitizeRichTextInput(b.title),
        titleBn: sanitizeRichTextInput(b.titleBn || b.title),
        resourceType: b.resourceType || prev?.resourceType || 'diagram',
        svgTemplateKey: b.svgTemplateKey || prev?.svgTemplateKey,
        imageAssetId: b.imageAssetId || prev?.imageAssetId,
        imageUrl: b.imageUrl ? sanitizeToolkitUrl(b.imageUrl) : prev?.imageUrl,
        caption: sanitizeRichTextInput(b.caption || b.title),
        captionBn: sanitizeRichTextInput(b.captionBn || b.titleBn || b.caption || b.title),
        altText: sanitizeRichTextInput(b.altText),
        altTextBn: sanitizeRichTextInput(b.altTextBn || b.altText),
        description: sanitizeRichTextInput(b.description || b.textExplanation),
        descriptionBn: sanitizeRichTextInput(b.descriptionBn || b.textExplanationBn || b.description || b.textExplanation),
        textExplanation: sanitizeRichTextInput(b.textExplanation),
        textExplanationBn: sanitizeRichTextInput(b.textExplanationBn || b.textExplanation),
        programIds: Array.isArray(b.programIds) ? b.programIds : prev?.programIds || [],
        classLevels: Array.isArray(b.classLevels) ? b.classLevels : prev?.classLevels || [],
        examTags: Array.isArray(b.examTags) ? b.examTags : prev?.examTags || [],
        tags: Array.isArray(b.tags) ? b.tags : prev?.tags || [],
        languageScope: b.languageScope || prev?.languageScope || 'both',
        accessScope: b.accessScope || prev?.accessScope || 'public',
        allowedProgramIds: Array.isArray(b.allowedProgramIds) ? b.allowedProgramIds : prev?.allowedProgramIds,
        allowedCourseIds: Array.isArray(b.allowedCourseIds) ? b.allowedCourseIds : prev?.allowedCourseIds,
        status: statusCheck.status,
        displayOrder: Number(b.displayOrder ?? prev?.displayOrder ?? db.toolkitDiagrams.length + 1),
        version: nextVer,
        seo: b.seo || prev?.seo,
        links: b.links || prev?.links,
        createdAt: prev?.createdAt || nowIso,
        updatedAt: nowIso
      };
      if (idx >= 0) db.toolkitDiagrams[idx] = item;
      else db.toolkitDiagrams.push(item);

      recordToolkitVersionSnapshot(db, {
        entityType: 'diagram',
        entityId: item.id,
        version: item.version,
        title: item.title,
        changeSummary: idx >= 0 ? 'Updated visual resource' : 'Created visual resource',
        previousSnapshot: prev,
        currentSnapshot: item,
        actor: req.authUser!
      });
      addAuditLog({
        req,
        action: idx >= 0 ? 'TOOLKIT_DIAGRAM_UPDATED' : 'TOOLKIT_DIAGRAM_CREATED',
        entity: 'ToolkitDiagram',
        targetId: item.id,
        details: `Diagram "${item.title}" v${item.version} (${item.status})`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'toolkit');
      res.json({ success: true, diagram: item });
    }
  );

  app.post(
    '/api/toolkit/revision-cards',
    requirePermission('toolkit.manage', 'content_manage', 'academic_structure'),
    (req: AuthedRequest, res) => {
      const b = req.body as Partial<ToolkitRevisionCard>;
      if (!b.title?.trim() || !b.keyFormulasSummary?.trim()) {
        res.status(400).json({ error: 'Revision card title and keyFormulasSummary are required.' });
        return;
      }
      db.toolkitRevisionCards = Array.isArray(db.toolkitRevisionCards) ? db.toolkitRevisionCards : [];
      const idx = b.id ? db.toolkitRevisionCards.findIndex(r => r.id === b.id) : -1;
      const prev = idx >= 0 ? db.toolkitRevisionCards[idx] : undefined;
      const statusCheck = normalizeRequestedStatus(b.status, req.authUser!, prev?.status);
      if (statusCheck.blockedError) {
        res.status(400).json({ error: statusCheck.blockedError });
        return;
      }
      const nowIso = new Date().toISOString();
      const nextVer = (prev?.version || 0) + 1;
      const item: ToolkitRevisionCard = {
        id: prev?.id || b.id || `tkr-${Date.now()}`,
        subject: sanitizeRichTextInput(b.subject || 'Physics'),
        category: sanitizeRichTextInput(b.category || 'Mechanics'),
        chapter: sanitizeRichTextInput(b.chapter || 'General Physics'),
        chapterBn: sanitizeRichTextInput(b.chapterBn || b.chapter || 'সাধারণ পদার্থবিজ্ঞান'),
        topic: sanitizeRichTextInput(b.topic || b.chapter || 'Revision'),
        topicBn: sanitizeRichTextInput(b.topicBn || b.topic || 'রিভিশন'),
        revisionMode: b.revisionMode || prev?.revisionMode || 'chapter',
        title: sanitizeRichTextInput(b.title),
        titleBn: sanitizeRichTextInput(b.titleBn || b.title),
        keyFormulasSummary: sanitizeRichTextInput(b.keyFormulasSummary),
        keyFormulasSummaryBn: sanitizeRichTextInput(b.keyFormulasSummaryBn || b.keyFormulasSummary),
        definitionsAndLaws: sanitizeRichTextInput(b.definitionsAndLaws || prev?.definitionsAndLaws || ''),
        definitionsAndLawsBn: sanitizeRichTextInput(b.definitionsAndLawsBn || prev?.definitionsAndLawsBn || ''),
        commonMistakes: sanitizeRichTextInput(b.commonMistakes || prev?.commonMistakes || ''),
        commonMistakesBn: sanitizeRichTextInput(b.commonMistakesBn || prev?.commonMistakesBn || ''),
        tipChecklist: Array.isArray(b.tipChecklist) ? b.tipChecklist.map(sanitizeRichTextInput) : prev?.tipChecklist || [],
        tipChecklistBn: Array.isArray(b.tipChecklistBn) ? b.tipChecklistBn.map(sanitizeRichTextInput) : prev?.tipChecklistBn || [],
        estimatedMinutes: Number(b.estimatedMinutes ?? prev?.estimatedMinutes ?? 5),
        programIds: Array.isArray(b.programIds) ? b.programIds : prev?.programIds || [],
        classLevels: Array.isArray(b.classLevels) ? b.classLevels : prev?.classLevels || [],
        examTags: Array.isArray(b.examTags) ? b.examTags : prev?.examTags || [],
        tags: Array.isArray(b.tags) ? b.tags : prev?.tags || [],
        languageScope: b.languageScope || prev?.languageScope || 'both',
        accessScope: b.accessScope || prev?.accessScope || 'public',
        allowedProgramIds: Array.isArray(b.allowedProgramIds) ? b.allowedProgramIds : prev?.allowedProgramIds,
        allowedCourseIds: Array.isArray(b.allowedCourseIds) ? b.allowedCourseIds : prev?.allowedCourseIds,
        status: statusCheck.status,
        displayOrder: Number(b.displayOrder ?? prev?.displayOrder ?? db.toolkitRevisionCards.length + 1),
        version: nextVer,
        links: b.links || prev?.links,
        createdAt: prev?.createdAt || nowIso,
        updatedAt: nowIso
      };
      if (idx >= 0) db.toolkitRevisionCards[idx] = item;
      else db.toolkitRevisionCards.push(item);

      recordToolkitVersionSnapshot(db, {
        entityType: 'revision',
        entityId: item.id,
        version: item.version,
        title: item.title,
        changeSummary: idx >= 0 ? 'Updated revision card' : 'Created revision card',
        previousSnapshot: prev,
        currentSnapshot: item,
        actor: req.authUser!
      });
      addAuditLog({
        req,
        action: idx >= 0 ? 'TOOLKIT_REVISION_UPDATED' : 'TOOLKIT_REVISION_CREATED',
        entity: 'ToolkitRevisionCard',
        targetId: item.id,
        details: `Revision card "${item.title}" v${item.version} (${item.status})`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'toolkit');
      res.json({ success: true, revisionCard: item });
    }
  );

  app.post(
    '/api/toolkit/unit-categories',
    requirePermission('toolkit.manage', 'content_manage', 'academic_structure'),
    (req: AuthedRequest, res) => {
      const b = req.body as Partial<ToolkitUnitCategory>;
      if (!b.name?.trim() || !b.conversionModel || !Array.isArray(b.units) || b.units.length < 2) {
        res.status(400).json({ error: 'Unit category requires name, conversionModel, and at least 2 units.' });
        return;
      }
      if (b.conversionModel === 'multiplicative') {
        const badUnit = b.units.find(u => typeof u.factorToBase !== 'number' || !Number.isFinite(u.factorToBase) || u.factorToBase <= 0);
        if (badUnit) {
          res.status(400).json({ error: `Unit "${badUnit.name}" must have a positive factorToBase.` });
          return;
        }
      }
      db.toolkitUnitCategories = Array.isArray(db.toolkitUnitCategories) ? db.toolkitUnitCategories : [];
      const idx = b.id ? db.toolkitUnitCategories.findIndex(u => u.id === b.id) : -1;
      const prev = idx >= 0 ? db.toolkitUnitCategories[idx] : undefined;
      const nowIso = new Date().toISOString();
      const item: ToolkitUnitCategory = {
        id: prev?.id || b.id || `tku-${Date.now()}`,
        subject: sanitizeRichTextInput(b.subject || 'Physics'),
        name: sanitizeRichTextInput(b.name),
        nameBn: sanitizeRichTextInput(b.nameBn || b.name),
        baseUnitId: sanitizeRichTextInput(b.baseUnitId || b.units[0].id),
        conversionModel: b.conversionModel,
        units: b.units,
        status: b.status || prev?.status || 'published',
        displayOrder: Number(b.displayOrder ?? prev?.displayOrder ?? db.toolkitUnitCategories.length + 1),
        version: (prev?.version || 0) + 1,
        updatedAt: nowIso
      };
      if (idx >= 0) db.toolkitUnitCategories[idx] = item;
      else db.toolkitUnitCategories.push(item);

      recordToolkitVersionSnapshot(db, {
        entityType: 'unit_category',
        entityId: item.id,
        version: item.version,
        title: item.name,
        changeSummary: idx >= 0 ? 'Updated unit category' : 'Created unit category',
        previousSnapshot: prev,
        currentSnapshot: item,
        actor: req.authUser!
      });
      saveDatabase(db);
      broadcastEvent('updated', 'toolkit');
      res.json({ success: true, unitCategory: item });
    }
  );

  const resolveToolkitCollection = (collection: string): { arr: any[]; entityType: ToolkitVersionRecord['entityType'] } | null => {
    switch (collection) {
      case 'formulas':
        return { arr: db.toolkitFormulas, entityType: 'formula' };
      case 'calculators':
        return { arr: db.toolkitCalculators, entityType: 'calculator' };
      case 'constants':
        return { arr: db.toolkitConstants, entityType: 'constant' };
      case 'concepts':
        return { arr: db.toolkitConcepts, entityType: 'concept' };
      case 'diagrams':
        return { arr: db.toolkitDiagrams, entityType: 'diagram' };
      case 'revision-cards':
        return { arr: db.toolkitRevisionCards, entityType: 'revision' };
      case 'unit-categories':
        return { arr: db.toolkitUnitCategories, entityType: 'unit_category' };
      default:
        return null;
    }
  };

  app.post(
    '/api/toolkit/:collection/workflow',
    requirePermission('toolkit.manage', 'toolkit.review', 'toolkit.publish', 'toolkit.archive', 'content_manage'),
    (req: AuthedRequest, res) => {
      const col = resolveToolkitCollection(req.params.collection);
      if (!col) {
        res.status(404).json({ error: 'Unknown toolkit collection.' });
        return;
      }
      const id = String(req.body?.id || '');
      const nextStatus = String(req.body?.status || '') as ToolkitWorkflowStatus;
      const reviewNotes = req.body?.reviewNotes ? sanitizeRichTextInput(req.body.reviewNotes) : undefined;
      const validStatuses: ToolkitWorkflowStatus[] = [
        'draft',
        'in_review',
        'approved',
        'published',
        'needs_revision',
        'unpublished',
        'archived'
      ];
      if (!id || !validStatuses.includes(nextStatus)) {
        res.status(400).json({ error: 'Valid id and status are required.' });
        return;
      }
      const item = col.arr.find(x => x.id === id);
      if (!item) {
        res.status(404).json({ error: 'Toolkit item not found.' });
        return;
      }
      if (nextStatus === 'approved' || nextStatus === 'needs_revision') {
        if (!userHasPermission(req.authUser!, 'toolkit.review') && req.authUser!.role !== 'super_admin' && !userHasPermission(req.authUser!, 'content_manage')) {
          res.status(403).json({ error: 'Permission toolkit.review required to approve or request revisions.' });
          return;
        }
      }
      if (nextStatus === 'archived' && !userHasPermission(req.authUser!, 'toolkit.archive') && !userHasPermission(req.authUser!, 'content_manage') && req.authUser!.role !== 'super_admin') {
        res.status(403).json({ error: 'Permission toolkit.archive required.' });
        return;
      }
      if (
        nextStatus === 'published' &&
        db.toolkitConfig?.requireScientificReviewBeforePublish &&
        item.status !== 'approved' &&
        item.status !== 'published'
      ) {
        res.status(400).json({
          error: 'Scientific review is required before publishing. Move to In Review and Approve first.'
        });
        return;
      }
      const prevSnap = { ...item };
      item.status = nextStatus;
      if (reviewNotes !== undefined) item.reviewNotes = reviewNotes;
      if (nextStatus === 'approved' || nextStatus === 'needs_revision') {
        item.reviewedBy = req.authUser!.name;
        item.reviewedAt = new Date().toISOString();
      }
      item.version = (item.version || 1) + 1;
      item.updatedAt = new Date().toISOString();

      recordToolkitVersionSnapshot(db, {
        entityType: col.entityType,
        entityId: item.id,
        version: item.version,
        title: item.title || item.name || item.id,
        changeSummary: `Workflow changed: ${prevSnap.status} -> ${nextStatus}`,
        previousSnapshot: prevSnap,
        currentSnapshot: item,
        actor: req.authUser!
      });
      addAuditLog({
        req,
        action: 'TOOLKIT_WORKFLOW_CHANGED',
        entity: col.entityType,
        targetId: item.id,
        details: `${item.title || item.name} status changed ${prevSnap.status} -> ${nextStatus}`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'toolkit');
      res.json({ success: true, item });
    }
  );

  app.post(
    '/api/toolkit/:collection/bulk',
    requirePermission('toolkit.manage', 'toolkit.publish', 'toolkit.archive', 'content_manage'),
    (req: AuthedRequest, res) => {
      const col = resolveToolkitCollection(req.params.collection);
      if (!col) {
        res.status(404).json({ error: 'Unknown toolkit collection.' });
        return;
      }
      const ids = Array.isArray(req.body?.ids) ? (req.body.ids as string[]) : [];
      const action = String(req.body?.action || '');
      if (ids.length === 0 || !['publish', 'unpublish', 'archive', 'delete'].includes(action)) {
        res.status(400).json({ error: 'Valid ids and action are required.' });
        return;
      }
      let affected = 0;
      if (action === 'delete') {
        const before = col.arr.length;
        const filtered = col.arr.filter(it => !ids.includes(it.id));
        affected = before - filtered.length;
        col.arr.length = 0;
        col.arr.push(...filtered);
      } else {
        const targetStatus: ToolkitWorkflowStatus =
          action === 'publish' ? 'published' : action === 'unpublish' ? 'unpublished' : 'archived';
        for (const it of col.arr) {
          if (!ids.includes(it.id)) continue;
          if (
            targetStatus === 'published' &&
            db.toolkitConfig?.requireScientificReviewBeforePublish &&
            it.status !== 'approved' &&
            it.status !== 'published'
          ) {
            continue;
          }
          it.status = targetStatus;
          it.updatedAt = new Date().toISOString();
          affected++;
        }
      }
      addAuditLog({
        req,
        action: 'TOOLKIT_BULK_ACTION',
        entity: col.entityType,
        details: `Bulk ${action} on ${affected} items`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'toolkit');
      res.json({ success: true, affectedCount: affected });
    }
  );

  app.post(
    '/api/toolkit/:collection/reorder',
    requirePermission('toolkit.manage', 'content_manage', 'academic_structure'),
    (req: AuthedRequest, res) => {
      const col = resolveToolkitCollection(req.params.collection);
      if (!col) {
        res.status(404).json({ error: 'Unknown toolkit collection.' });
        return;
      }
      const orderedIds = Array.isArray(req.body?.orderedIds) ? (req.body.orderedIds as string[]) : [];
      const orderMap = new Map<string, number>();
      orderedIds.forEach((id, i) => orderMap.set(id, i + 1));
      col.arr.forEach(it => {
        if (orderMap.has(it.id)) {
          it.displayOrder = orderMap.get(it.id)!;
        }
      });
      saveDatabase(db);
      broadcastEvent('updated', 'toolkit');
      res.json({ success: true });
    }
  );

  app.post(
    '/api/toolkit/:collection/:id/duplicate',
    requirePermission('toolkit.manage', 'content_manage'),
    (req: AuthedRequest, res) => {
      const col = resolveToolkitCollection(req.params.collection);
      if (!col) {
        res.status(404).json({ error: 'Unknown toolkit collection.' });
        return;
      }
      const source = col.arr.find(x => x.id === req.params.id);
      if (!source) {
        res.status(404).json({ error: 'Toolkit item not found.' });
        return;
      }
      const copy = JSON.parse(JSON.stringify(source));
      copy.id = `${source.id.split('-')[0] || 'tk'}-copy-${Date.now()}`;
      if (copy.title) copy.title = `${copy.title} (Copy)`;
      if (copy.name) copy.name = `${copy.name} (Copy)`;
      copy.status = 'draft';
      copy.version = 1;
      copy.displayOrder = col.arr.length + 1;
      copy.createdAt = new Date().toISOString();
      copy.updatedAt = copy.createdAt;
      col.arr.push(copy);
      addAuditLog({
        req,
        action: 'TOOLKIT_ITEM_DUPLICATED',
        entity: col.entityType,
        targetId: copy.id,
        details: `Duplicated ${source.id} -> ${copy.id}`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'toolkit');
      res.json({ success: true, item: copy });
    }
  );

  // =========================================================================
  // STEP 11: PRICING, CHECKOUT, ORDERS, PAYMENTS, WEBHOOKS, REFUNDS, INVOICES, WAITLIST & FINANCE ANALYTICS
  // =========================================================================

  // 1. Pricing & Versioning & Commerce Settings
  app.get('/api/pricing', (_req, res) => {
    const coursePricing = db.courses
      .filter(c => !c.archived && c.published)
      .map(c => ({
        targetType: 'course' as const,
        targetId: c.id,
        targetTitle: c.title,
        ...resolveEffectiveTargetPricing(db, c)
      }));
    const batchPricing = db.batches
      .filter(b => !b.archived && b.workflowStatus !== 'draft')
      .map(b => {
        const course = db.courses.find(c => c.id === b.courseId);
        if (!course) return null;
        return {
          targetType: 'batch' as const,
          targetId: b.id,
          targetTitle: b.name,
          ...resolveEffectiveTargetPricing(db, course, b)
        };
      })
      .filter(Boolean);
    res.json({ courses: coursePricing, batches: batchPricing });
  });

  app.get(
    '/api/pricing/history',
    requirePermission('financial_reports', 'academic_structure'),
    (req, res) => {
      const targetId = req.query.targetId as string | undefined;
      const targetType = req.query.targetType as string | undefined;
      let list = [...(db.pricingVersions || [])];
      if (targetId) list = list.filter(pv => pv.targetId === targetId);
      if (targetType) list = list.filter(pv => pv.targetType === targetType);
      res.json(list);
    }
  );

  app.post(
    '/api/pricing/course/:id',
    requirePermission('financial_reports', 'academic_structure'),
    (req: AuthedRequest, res) => {
      const result = recordPricingVersionForTarget(db, {
        targetType: 'course',
        targetId: req.params.id,
        patch: req.body as Partial<PricingConfig>,
        actorId: req.authUser!.id,
        actorName: req.authUser!.name,
        reason: req.body?.reason
      });
      if (!result) {
        res.status(404).json({ error: 'Course not found.' });
        return;
      }
      addAuditLog({
        req,
        action: 'PRICING_UPDATED',
        entity: 'Course',
        targetId: req.params.id,
        details: `Updated pricing v${result.versionRecord.version} for ${result.versionRecord.targetTitle}: Base ₹${result.pricingConfig.basePrice}, Sale ₹${result.pricingConfig.salePrice} (${result.pricingConfig.currency})`,
        newValueSummary: `v${result.versionRecord.version}: ₹${result.pricingConfig.salePrice}`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'courses');
      res.json({ success: true, ...result });
    }
  );

  app.post(
    '/api/pricing/batch/:id',
    requirePermission('financial_reports', 'academic_structure'),
    (req: AuthedRequest, res) => {
      const result = recordPricingVersionForTarget(db, {
        targetType: 'batch',
        targetId: req.params.id,
        patch: req.body as Partial<PricingConfig>,
        actorId: req.authUser!.id,
        actorName: req.authUser!.name,
        reason: req.body?.reason
      });
      if (!result) {
        res.status(404).json({ error: 'Batch not found.' });
        return;
      }
      addAuditLog({
        req,
        action: 'PRICING_UPDATED',
        entity: 'Batch',
        targetId: req.params.id,
        details: `Updated pricing v${result.versionRecord.version} for batch ${result.versionRecord.targetTitle}: Base ₹${result.pricingConfig.basePrice}, Sale ₹${result.pricingConfig.salePrice}`,
        newValueSummary: `v${result.versionRecord.version}: ₹${result.pricingConfig.salePrice}`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'batches');
      res.json({ success: true, ...result });
    }
  );

  app.get('/api/commerce/settings', requireAuth, (_req, res) => {
    res.json({
      settings: getCommerceSettings(db),
      gatewayStatus: {
        configured: PaymentGatewayAdapter.isConfigured(),
        webhookConfigured: PaymentGatewayAdapter.hasWebhookSecret(),
        provider: PaymentGatewayAdapter.getProvider()
      }
    });
  });

  app.post(
    '/api/commerce/settings',
    requirePermission('financial_reports', 'system_settings'),
    (req: AuthedRequest, res) => {
      const body = req.body as Partial<CommerceSettings>;
      const prev = { ...db.commerceSettings };
      db.commerceSettings = {
        ...db.commerceSettings,
        defaultCurrency: body.defaultCurrency === 'USD' ? 'USD' : 'INR',
        taxEnabled: body.taxEnabled !== undefined ? Boolean(body.taxEnabled) : db.commerceSettings.taxEnabled,
        taxName: (body.taxName || db.commerceSettings.taxName || 'GST').trim().slice(0, 20),
        taxPercent:
          body.taxPercent !== undefined
            ? Math.max(0, Math.min(50, Number(body.taxPercent) || 0))
            : db.commerceSettings.taxPercent,
        taxInclusive:
          body.taxInclusive !== undefined ? Boolean(body.taxInclusive) : db.commerceSettings.taxInclusive,
        platformFeePercent:
          body.platformFeePercent !== undefined
            ? Math.max(0, Math.min(30, Number(body.platformFeePercent) || 0))
            : db.commerceSettings.platformFeePercent,
        platformFeeFlat:
          body.platformFeeFlat !== undefined
            ? Math.max(0, Number(body.platformFeeFlat) || 0)
            : db.commerceSettings.platformFeeFlat,
        orderExpiryMinutes:
          body.orderExpiryMinutes !== undefined
            ? Math.max(5, Math.min(1440, Number(body.orderExpiryMinutes) || 30))
            : db.commerceSettings.orderExpiryMinutes,
        refundAccessPolicy:
          body.refundAccessPolicy &&
          ['immediate_revoke', 'delayed_revoke', 'retain_access'].includes(body.refundAccessPolicy)
            ? body.refundAccessPolicy
            : db.commerceSettings.refundAccessPolicy,
        refundGraceHours:
          body.refundGraceHours !== undefined
            ? Math.max(1, Math.min(720, Number(body.refundGraceHours) || 24))
            : db.commerceSettings.refundGraceHours,
        invoicePrefix: (body.invoicePrefix || db.commerceSettings.invoicePrefix || 'INV-PFW').trim().slice(0, 16),
        legalEntityName: (body.legalEntityName || db.commerceSettings.legalEntityName || 'PHYSICS FORWARD').trim(),
        gstin: body.gstin !== undefined ? String(body.gstin).trim().toUpperCase() : db.commerceSettings.gstin,
        billingAddress: body.billingAddress !== undefined ? String(body.billingAddress).trim() : db.commerceSettings.billingAddress,
        supportEmail: body.supportEmail !== undefined ? String(body.supportEmail).trim() : db.commerceSettings.supportEmail,
        supportPhone: body.supportPhone !== undefined ? String(body.supportPhone).trim() : db.commerceSettings.supportPhone,
        updatedAt: new Date().toISOString(),
        updatedBy: req.authUser?.id
      };
      addAuditLog({
        req,
        action: 'COMMERCE_SETTINGS_UPDATED',
        entity: 'CommerceSettings',
        details: `Tax: ${db.commerceSettings.taxEnabled ? `${db.commerceSettings.taxPercent}%` : 'Off'}, Refund Policy: ${db.commerceSettings.refundAccessPolicy}`,
        prevValueSummary: prev.refundAccessPolicy,
        newValueSummary: db.commerceSettings.refundAccessPolicy
      });
      saveDatabase(db);
      broadcastEvent('updated', 'settings');
      res.json({ success: true, settings: getCommerceSettings(db) });
    }
  );

  // 2. Coupons
  app.get('/api/coupons', requirePermission('financial_reports'), (_req, res) => {
    res.json(db.coupons);
  });

  app.post('/api/coupons', requirePermission('financial_reports'), (req: AuthedRequest, res) => {
    const c = req.body as Coupon;
    if (!c.code) {
      res.status(400).json({ error: 'Coupon code is required' });
      return;
    }
    const upper = c.code.trim().toUpperCase();
    const idx = db.coupons.findIndex(item => item.code.toUpperCase() === upper);
    const existing = idx !== -1 ? db.coupons[idx] : undefined;
    const saved: Coupon = {
      code: upper,
      discountType: c.discountType === 'fixed' ? 'fixed' : 'percent',
      discountPercent: Math.max(0, Math.min(100, Number(c.discountPercent ?? existing?.discountPercent ?? 10))),
      fixedAmount: Math.max(0, Number(c.fixedAmount ?? existing?.fixedAmount ?? 0)),
      maxDiscount: Math.max(0, Number(c.maxDiscount ?? existing?.maxDiscount ?? 500)),
      minOrderValue: c.minOrderValue !== undefined ? Math.max(0, Number(c.minOrderValue) || 0) : existing?.minOrderValue,
      startDate: c.startDate !== undefined ? c.startDate || undefined : existing?.startDate,
      validUntil: c.validUntil || existing?.validUntil || '2026-12-31',
      active: c.active !== undefined ? Boolean(c.active) : true,
      description: c.description || existing?.description || '',
      usageLimit: c.usageLimit !== undefined ? (Number(c.usageLimit) || undefined) : existing?.usageLimit,
      perUserLimit: c.perUserLimit !== undefined ? (Number(c.perUserLimit) || undefined) : existing?.perUserLimit,
      usageCount: existing?.usageCount ?? 0,
      userUsageCounts: existing?.userUsageCounts || {},
      applicableCourseIds: Array.isArray(c.applicableCourseIds) ? c.applicableCourseIds : existing?.applicableCourseIds,
      applicableBatchIds: Array.isArray(c.applicableBatchIds) ? c.applicableBatchIds : existing?.applicableBatchIds,
      applicableProgramIds: Array.isArray(c.applicableProgramIds) ? c.applicableProgramIds : existing?.applicableProgramIds,
      applicableClassIds: Array.isArray(c.applicableClassIds) ? c.applicableClassIds : existing?.applicableClassIds,
      applicableProductTypes: Array.isArray(c.applicableProductTypes) ? c.applicableProductTypes : existing?.applicableProductTypes,
      updatedAt: new Date().toISOString(),
      updatedBy: req.authUser?.id
    };
    if (idx !== -1) {
      db.coupons[idx] = saved;
    } else {
      db.coupons.unshift(saved);
    }
    addAuditLog({
      req,
      action: 'COUPON_SAVED',
      entity: 'Coupon',
      targetId: upper,
      details: `Coupon ${upper} (${saved.discountType === 'fixed' ? `₹${saved.fixedAmount}` : `${saved.discountPercent}%`}) saved`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'coupons');
    res.json(db.coupons);
  });

  app.delete('/api/coupons/:code', requirePermission('financial_reports'), (req: AuthedRequest, res) => {
    const upper = req.params.code.toUpperCase();
    db.coupons = db.coupons.filter(c => c.code.toUpperCase() !== upper);
    addAuditLog({ req, action: 'COUPON_DELETED', entity: 'Coupon', targetId: upper, details: `Deleted coupon ${upper}` });
    saveDatabase(db);
    broadcastEvent('deleted', 'coupons');
    res.json(db.coupons);
  });

  app.post('/api/coupons/validate', requireAuth, (req: AuthedRequest, res) => {
    const { code, courseId, batchId, subtotal } = req.body as {
      code?: string;
      courseId?: string;
      batchId?: string;
      subtotal?: number;
    };
    const course = courseId ? db.courses.find(c => c.id === courseId) : undefined;
    const batch = batchId ? db.batches.find(b => b.id === batchId) : undefined;
    const effectiveSubtotal = course
      ? resolveEffectiveTargetPricing(db, course, batch).salePrice
      : Math.max(0, Number(subtotal || 1000));

    const result = validateCouponServerSide(db, {
      code: code || '',
      userId: req.authUser!.id,
      course,
      batch,
      subtotal: effectiveSubtotal
    });
    if (!result.valid) {
      res.status(400).json({ valid: false, message: result.message });
      return;
    }
    res.json({
      valid: true,
      coupon: result.coupon,
      discountAmount: result.discountAmount,
      message: result.message
    });
  });

  // 3. Checkout Preview, Orders, Retries, Cancels, Payment Verification & Webhooks
  const checkoutLimiter = createRateLimiter(20, 60 * 1000);

  app.post('/api/checkout/preview', requireAuth, (req: AuthedRequest, res) => {
    const { courseId, batchId, couponCode } = req.body as {
      courseId?: string;
      batchId?: string;
      couponCode?: string;
    };
    const course = db.courses.find(c => c.id === courseId);
    if (!course) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }
    const batch = batchId ? db.batches.find(b => b.id === batchId) : undefined;
    if (batchId && !batch) {
      res.status(404).json({ error: 'Selected batch not found.' });
      return;
    }
    const quote = computeCheckoutQuote(db, {
      user: req.authUser!,
      course,
      batch,
      couponCode
    });
    res.json(quote);
  });

  app.get('/api/orders', requireAuth, (req: AuthedRequest, res) => {
    sweepExpiredCommerceRecords(db);
    const canSeeAllFinance = isAdminRole(req.authUser!.role) && userHasPermission(req.authUser!, 'financial_reports');
    if (canSeeAllFinance) {
      const filters = req.query as unknown as FinanceQueryFilters;
      res.json(filterOrdersByQuery(db, filters));
      return;
    }
    res.json(db.orders.filter(o => o.studentId === req.authUser!.id));
  });

  app.post('/api/orders/checkout', requireAuth, checkoutLimiter, async (req: AuthedRequest, res) => {
    sweepExpiredCommerceRecords(db);
    const { courseId, batchId, couponCode, paymentMethod, platform, idempotencyKey: bodyIdemKey } = req.body as {
      courseId?: string;
      batchId?: string;
      couponCode?: string;
      paymentMethod?: string;
      platform?: 'web' | 'mobile' | 'admin';
      idempotencyKey?: string;
    };

    const rawIdem = String(bodyIdemKey || req.headers['idempotency-key'] || '').trim();
    const scopedIdemKey = rawIdem ? `checkout:${req.authUser!.id}:${rawIdem}` : '';
    if (scopedIdemKey && db.idempotencyKeys?.[scopedIdemKey]?.result) {
      res.json(db.idempotencyKeys[scopedIdemKey].result);
      return;
    }

    const course = db.courses.find(c => c.id === courseId);
    if (!course) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }
    if (course.archived || course.enrollmentOpen === false) {
      res.status(400).json({ error: 'Enrollment for this course is currently closed.' });
      return;
    }

    const batch = batchId ? db.batches.find(b => b.id === batchId) : undefined;
    if (batchId && !batch) {
      res.status(404).json({ error: 'Batch not found.' });
      return;
    }
    if (batch && (batch.archived || batch.enrollmentOpen === false || batch.workflowStatus === 'completed')) {
      res.status(400).json({ error: 'Enrollment for this batch is currently closed.' });
      return;
    }

    const quote = computeCheckoutQuote(db, {
      user: req.authUser!,
      course,
      batch,
      couponCode
    });

    if (couponCode && couponCode.trim() && quote.couponValid === false) {
      res.status(400).json({ error: quote.couponMessage || 'Invalid coupon code.' });
      return;
    }
    if (quote.alreadyEnrolled) {
      res.status(409).json({
        error: 'You already have an active enrollment for this course/batch.',
        code: 'ALREADY_ENROLLED'
      });
      return;
    }
    if (quote.batchFull) {
      res.status(409).json({
        error: `Batch "${batch?.name}" is currently full (${quote.batchOccupied}/${quote.batchCapacity}). Join the waitlist instead.`,
        code: 'BATCH_FULL',
        waitlistAllowed: true
      });
      return;
    }

    const now = new Date().toISOString();
    const settings = getCommerceSettings(db);
    const gatewayConfigured = PaymentGatewayAdapter.isConfigured();
    const finalAmount = quote.finalAmount;
    const isFree = finalAmount === 0;
    const orderId = 'ord-' + Date.now() + '-' + Math.floor(Math.random() * 100);
    const orderNumber = `PFW-ORD-${String(1000 + db.orders.length + 1).padStart(5, '0')}`;
    const invoiceNumber = `${settings.invoicePrefix || 'INV-PFW'}-${Math.floor(10000 + Math.random() * 89999)}`;
    const snapshot = buildPricingSnapshot(quote, course.titleBn || course.title);

    let gatewayOrderId: string | undefined;
    let gatewayPublicKeyId: string | undefined;
    let gatewayClientSecret: string | undefined;
    let gatewayCreateError: string | undefined;

    if (!isFree && gatewayConfigured) {
      try {
        const gwRes = await PaymentGatewayAdapter.createGatewayOrder({
          amountMinorUnits: finalAmount * 100,
          currency: quote.currency,
          receipt: orderNumber,
          notes: {
            orderId,
            studentId: req.authUser!.id,
            courseId: course.id,
            ...(batch ? { batchId: batch.id } : {})
          }
        });
        if (gwRes.configured) {
          gatewayOrderId = gwRes.gatewayOrderId;
          gatewayPublicKeyId = gwRes.publicKeyId;
          gatewayClientSecret = gwRes.clientSecret;
        }
      } catch (err) {
        gatewayCreateError = err instanceof Error ? err.message : 'External gateway order creation failed.';
      }
    }

    if (gatewayCreateError) {
      res.status(502).json({
        error: gatewayCreateError,
        gatewayConfigured: true
      });
      return;
    }

    const expiryIso = new Date(Date.now() + (settings.orderExpiryMinutes || 30) * 60000).toISOString();
    const newOrder: PaymentOrder = {
      id: orderId,
      orderNumber,
      studentId: req.authUser!.id,
      studentName: req.authUser!.name,
      studentEmail: req.authUser!.email,
      studentPhone: req.authUser!.phone || '8972263462',
      courseId: course.id,
      courseTitle: course.titleBn || course.title,
      batchId: batch?.id,
      batchName: batch?.name,
      programId: course.programId,
      classId: course.classId,
      productType: batch ? 'batch' : 'course',
      amount: finalAmount,
      originalAmount: quote.basePrice,
      subtotal: quote.subtotal,
      taxAmount: quote.taxAmount,
      platformFee: quote.platformFee,
      enrollmentFee: quote.enrollmentFee,
      currency: quote.currency,
      couponCode: quote.couponCode,
      discountAmount: quote.discountAmount,
      status: isFree ? 'completed' : 'pending',
      orderStatus: isFree ? 'paid' : gatewayConfigured ? 'payment_initiated' : 'pending_payment',
      paymentStatus: isFree ? 'captured' : 'created',
      enrollmentStatus: isFree ? 'active' : 'pending',
      pricingVersion: quote.pricingVersion,
      pricingSnapshot: snapshot,
      gateway: isFree ? 'free' : gatewayConfigured ? PaymentGatewayAdapter.getProvider() : 'manual_desk',
      gatewayOrderId,
      gatewayMode: isFree ? 'free' : gatewayConfigured ? 'live' : 'unconfigured',
      paidAmount: isFree ? 0 : 0,
      refundedAmount: 0,
      expiresAt: isFree ? undefined : expiryIso,
      idempotencyKey: rawIdem || undefined,
      transactionId: isFree ? 'FREE-PFW-' + Date.now() : gatewayOrderId || 'ORD-PFW-' + Math.floor(100000 + Math.random() * 900000),
      paymentMethod: isFree
        ? 'FREE_ENROLLMENT'
        : paymentMethod || (gatewayConfigured ? PaymentGatewayAdapter.getProvider().toUpperCase() : 'MANUAL_VERIFICATION_PENDING'),
      createdAt: now,
      updatedAt: now,
      invoiceNumber,
      platform: platform || 'web'
    };

    db.orders.unshift(newOrder);

    let paymentRecord: PaymentTransaction | undefined;
    let invoiceRecord;

    if (isFree) {
      const done = finalizeOrderActivation(db, {
        order: newOrder,
        verificationStatus: 'not_required',
        transactionId: newOrder.transactionId,
        actorId: req.authUser!.id,
        actorName: req.authUser!.name,
        syncEnrollment: syncEnrollmentState
      });
      invoiceRecord = done.invoice;
    } else {
      paymentRecord = {
        id: `pay-${newOrder.id}-1`,
        orderId: newOrder.id,
        orderNumber,
        studentId: newOrder.studentId,
        studentName: newOrder.studentName,
        courseId: newOrder.courseId,
        batchId: newOrder.batchId,
        gateway: newOrder.gateway || 'manual_desk',
        gatewayOrderId,
        amount: finalAmount,
        currency: quote.currency,
        status: 'created',
        verificationStatus: 'pending',
        safeMethodMeta: { channel: newOrder.paymentMethod },
        reconciliationStatus: 'unreconciled',
        attemptNumber: 1,
        createdAt: now,
        updatedAt: now
      };
      db.payments = Array.isArray(db.payments) ? db.payments : [];
      db.payments.unshift(paymentRecord);

      syncEnrollmentState({
        studentId: newOrder.studentId,
        courseId: course.id,
        status: 'pending',
        programId: course.programId,
        batchId: batch?.id,
        sourceOrderId: newOrder.id,
        paymentId: paymentRecord.id,
        source: 'paid_purchase',
        updatedBy: req.authUser!.id
      });

      invoiceRecord = upsertInvoiceForOrder(db, newOrder, paymentRecord);
      dispatchCommerceNotification(db, {
        studentId: newOrder.studentId,
        title: 'Enrollment Order Pending Verification',
        titleBn: 'ভর্তির অর্ডার গৃহীত — পেমেন্ট যাচাই বাকি',
        message: `Order ${newOrder.invoiceNumber} (₹${finalAmount}) for "${newOrder.courseTitle}" is pending ${gatewayConfigured ? 'gateway completion' : 'Finance Desk verification'}.`,
        messageBn: `"${newOrder.courseTitle}"-এর অর্ডার ${newOrder.invoiceNumber} (₹${finalAmount}) পেমেন্ট যাচাইয়ের অপেক্ষায় রয়েছে।`
      });
    }

    addAuditLog({
      req,
      action: isFree ? 'FREE_COURSE_ENROLLED' : 'PAYMENT_ORDER_CREATED',
      entity: 'PaymentOrder',
      targetId: newOrder.id,
      details: `${newOrder.courseTitle} ₹${finalAmount} v${quote.pricingVersion} (${newOrder.orderStatus})`
    });

    const responsePayload = {
      success: true,
      gatewayConfigured,
      gatewayProvider: PaymentGatewayAdapter.getProvider(),
      gatewayPublicKeyId,
      gatewayClientSecret,
      requiresVerification: !isFree,
      order: newOrder,
      payment: paymentRecord,
      invoice: invoiceRecord
    };

    if (scopedIdemKey) {
      db.idempotencyKeys = db.idempotencyKeys || {};
      db.idempotencyKeys[scopedIdemKey] = {
        at: now,
        summary: newOrder.id,
        result: responsePayload
      };
    }

    saveDatabase(db);
    broadcastEvent('created', 'orders');
    broadcastEvent('updated', 'enrollments');
    broadcastEvent('updated', 'batches');
    res.json(responsePayload);
  });

  app.post('/api/orders/:id/retry', requireAuth, checkoutLimiter, async (req: AuthedRequest, res) => {
    const order = db.orders.find(o => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const canAdmin = isAdminRole(req.authUser!.role) && userHasPermission(req.authUser!, 'financial_reports');
    if (order.studentId !== req.authUser!.id && !canAdmin) {
      res.status(403).json({ error: 'You are not authorized to retry this order.' });
      return;
    }
    if (order.status === 'completed' || order.status === 'refunded' || order.orderStatus === 'cancelled') {
      res.status(400).json({ error: `Cannot retry an order in status "${order.orderStatus || order.status}".` });
      return;
    }

    const now = new Date().toISOString();
    const settings = getCommerceSettings(db);
    const gatewayConfigured = PaymentGatewayAdapter.isConfigured();
    const existingAttempts = (db.payments || []).filter(p => p.orderId === order.id);
    const nextAttemptNumber = existingAttempts.reduce((m, p) => Math.max(m, p.attemptNumber), 0) + 1;

    let gatewayOrderId: string | undefined = order.gatewayOrderId;
    let gatewayPublicKeyId: string | undefined;
    if (gatewayConfigured && order.amount > 0) {
      try {
        const gw = await PaymentGatewayAdapter.createGatewayOrder({
          amountMinorUnits: order.amount * 100,
          currency: order.currency || 'INR',
          receipt: `${order.orderNumber || order.id}-R${nextAttemptNumber}`
        });
        if (gw.configured) {
          gatewayOrderId = gw.gatewayOrderId;
          gatewayPublicKeyId = gw.publicKeyId;
        }
      } catch (err) {
        res.status(502).json({ error: err instanceof Error ? err.message : 'Gateway retry failed.' });
        return;
      }
    }

    order.status = 'pending';
    order.orderStatus = gatewayConfigured ? 'payment_initiated' : 'pending_payment';
    order.paymentStatus = 'created';
    order.gateway = gatewayConfigured ? PaymentGatewayAdapter.getProvider() : 'manual_desk';
    order.gatewayMode = gatewayConfigured ? 'live' : 'unconfigured';
    order.gatewayOrderId = gatewayOrderId;
    order.expiresAt = new Date(Date.now() + (settings.orderExpiryMinutes || 30) * 60000).toISOString();
    order.failureReason = undefined;
    if (req.body?.paymentMethod) order.paymentMethod = String(req.body.paymentMethod);
    order.updatedAt = now;

    const payment: PaymentTransaction = {
      id: `pay-${order.id}-${nextAttemptNumber}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      studentId: order.studentId,
      studentName: order.studentName,
      courseId: order.courseId,
      batchId: order.batchId,
      gateway: order.gateway,
      gatewayOrderId,
      amount: order.amount,
      currency: order.currency || 'INR',
      status: 'created',
      verificationStatus: 'pending',
      safeMethodMeta: { channel: order.paymentMethod },
      reconciliationStatus: 'unreconciled',
      attemptNumber: nextAttemptNumber,
      createdAt: now,
      updatedAt: now
    };
    db.payments.unshift(payment);
    syncEnrollmentState({
      studentId: order.studentId,
      courseId: order.courseId,
      status: 'pending',
      sourceOrderId: order.id,
      paymentId: payment.id,
      updatedBy: req.authUser!.id
    });
    const invoice = upsertInvoiceForOrder(db, order, payment);

    addAuditLog({
      req,
      action: 'PAYMENT_RETRY_INITIATED',
      entity: 'PaymentOrder',
      targetId: order.id,
      details: `Retry attempt #${nextAttemptNumber} for ${order.invoiceNumber}`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'orders');
    res.json({
      success: true,
      gatewayConfigured,
      gatewayPublicKeyId,
      order,
      payment,
      invoice
    });
  });

  app.post('/api/orders/:id/cancel', requireAuth, (req: AuthedRequest, res) => {
    const order = db.orders.find(o => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const canAdmin = isAdminRole(req.authUser!.role) && userHasPermission(req.authUser!, 'financial_reports');
    if (order.studentId !== req.authUser!.id && !canAdmin) {
      res.status(403).json({ error: 'You are not authorized to cancel this order.' });
      return;
    }
    if (order.status === 'completed' || order.status === 'refunded' || order.orderStatus === 'paid') {
      res.status(400).json({ error: 'Paid orders cannot be cancelled; use Refund instead.' });
      return;
    }

    const now = new Date().toISOString();
    const reason = String(req.body?.reason || 'Cancelled by user').trim();
    order.status = 'failed';
    order.orderStatus = 'cancelled';
    order.paymentStatus = 'cancelled';
    order.enrollmentStatus = 'cancelled';
    order.cancelledAt = now;
    order.cancelledReason = reason;
    order.updatedAt = now;

    (db.payments || [])
      .filter(p => p.orderId === order.id && p.status === 'created')
      .forEach(p => {
        p.status = 'cancelled';
        p.failureReason = reason;
        p.updatedAt = now;
      });

    syncEnrollmentState({
      studentId: order.studentId,
      courseId: order.courseId,
      status: 'cancelled',
      sourceOrderId: order.id,
      notes: reason,
      updatedBy: req.authUser!.id
    });
    const invoice = upsertInvoiceForOrder(db, order);

    addAuditLog({
      req,
      action: 'ORDER_CANCELLED',
      entity: 'PaymentOrder',
      targetId: order.id,
      details: `Cancelled unpaid order ${order.invoiceNumber}: ${reason}`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'orders');
    broadcastEvent('updated', 'enrollments');
    res.json({ success: true, order, invoice });
  });

  // Authoritative Admin Payment Verification (activates pending offline/UPI/Contai desk order)
  app.post('/api/orders/:id/verify', requirePermission('financial_reports'), (req: AuthedRequest, res) => {
    const order = db.orders.find(o => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    if (order.status === 'refunded') {
      res.status(400).json({ error: 'Refunded orders cannot be re-activated.' });
      return;
    }
    if (order.batchId && !req.body?.capacityOverride) {
      const batch = db.batches.find(b => b.id === order.batchId);
      if (batch && batch.capacity > 0) {
        const occ = getBatchOccupancyCount(db, batch);
        if (occ >= batch.capacity && !(batch.studentIds || []).includes(order.studentId)) {
          res.status(409).json({
            error: `Batch "${batch.name}" is full (${occ}/${batch.capacity}). Pass capacityOverride: true to override.`,
            code: 'BATCH_FULL'
          });
          return;
        }
      }
    }

    const prev = order.status;
    const { payment, invoice, enrollment } = finalizeOrderActivation(db, {
      order,
      verificationStatus: 'admin_verified',
      transactionId: req.body?.transactionId ? String(req.body.transactionId).trim() : undefined,
      actorId: req.authUser!.id,
      actorName: req.authUser!.name,
      syncEnrollment: syncEnrollmentState
    });

    addAuditLog({
      req,
      action: 'ORDER_VERIFIED_AND_ACTIVATED',
      entity: 'PaymentOrder',
      targetId: order.id,
      details: `Verified order ${order.invoiceNumber} (₹${order.amount}) and activated enrollment for ${order.studentName}`,
      prevValueSummary: prev,
      newValueSummary: 'completed'
    });
    saveDatabase(db);
    broadcastEvent('updated', 'orders');
    broadcastEvent('updated', 'enrollments');
    broadcastEvent('updated', 'batches');
    res.json({ success: true, order, payment, invoice, enrollment, orders: db.orders });
  });

  // Client Gateway Callback Verification (strict cryptographic check when gateway configured)
  app.post('/api/payments/verify', requireAuth, (req: AuthedRequest, res) => {
    const { orderId, gatewayOrderId, gatewayPaymentId, signature } = req.body as {
      orderId?: string;
      gatewayOrderId?: string;
      gatewayPaymentId?: string;
      signature?: string;
    };
    const order = db.orders.find(o => o.id === orderId || (gatewayOrderId && o.gatewayOrderId === gatewayOrderId));
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const canAdmin = isAdminRole(req.authUser!.role) && userHasPermission(req.authUser!, 'financial_reports');
    if (order.studentId !== req.authUser!.id && !canAdmin) {
      res.status(403).json({ error: 'Not authorized to verify this order.' });
      return;
    }
    const check = PaymentGatewayAdapter.verifyCheckoutSignature({
      gatewayOrderId: gatewayOrderId || order.gatewayOrderId || '',
      gatewayPaymentId: gatewayPaymentId || '',
      signature: signature || ''
    });
    if (check.mode === 'unconfigured') {
      res.status(501).json({ error: check.reason });
      return;
    }
    if (!check.verified) {
      res.status(400).json({ error: check.reason || 'Payment signature verification failed.' });
      return;
    }

    const done = finalizeOrderActivation(db, {
      order,
      verificationStatus: 'signature_verified',
      gatewayPaymentId,
      actorId: req.authUser!.id,
      actorName: req.authUser!.name,
      syncEnrollment: syncEnrollmentState
    });
    addAuditLog({
      req,
      action: 'GATEWAY_PAYMENT_VERIFIED',
      entity: 'PaymentOrder',
      targetId: order.id,
      details: `Signature-verified ${check.provider} payment ${gatewayPaymentId} for ${order.invoiceNumber}`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'orders');
    broadcastEvent('updated', 'enrollments');
    res.json({ success: true, ...done });
  });

  // Idempotent External Payment Webhook Endpoint (rawBody HMAC verified when configured)
  app.post('/api/payments/webhook', (req: Request & { rawBody?: string }, res) => {
    const rawPayload = req.rawBody ?? JSON.stringify(req.body || {});
    const result = PaymentGatewayAdapter.verifyWebhookSignature(rawPayload, req.headers as Record<string, string | string[] | undefined>);
    if (result.mode === 'unconfigured') {
      res.status(501).json({ error: result.reason });
      return;
    }

    const eventIdHeader = (req.headers['x-razorpay-event-id'] || req.headers['x-webhook-event-id'] || req.body?.eventId || req.body?.id) as string | undefined;
    const eventId = eventIdHeader ? String(eventIdHeader).trim() : crypto.createHash('sha256').update(rawPayload).digest('hex');
    const eventType = String(req.body?.event || req.body?.type || 'unknown');
    const now = new Date().toISOString();
    db.webhookEvents = Array.isArray(db.webhookEvents) ? db.webhookEvents : [];

    if (!result.verified) {
      db.webhookEvents.unshift({
        id: `wh-rej-${Date.now()}-${eventId.slice(0, 12)}`,
        provider: result.provider,
        eventType,
        orderId: req.body?.orderId,
        signatureVerified: false,
        processingStatus: 'rejected',
        receivedAt: now,
        processedAt: now,
        summary: result.reason || 'Signature verification failed'
      });
      saveDatabase(db);
      res.status(401).json({ error: result.reason });
      return;
    }

    // Idempotent duplicate protection
    const alreadyProcessed = db.webhookEvents.find(
      w => w.id === eventId && w.processingStatus === 'processed'
    );
    if (alreadyProcessed) {
      res.json({ received: true, duplicate: true, eventId });
      return;
    }

    const gatewayOrderId = req.body?.gatewayOrderId || req.body?.payload?.payment?.entity?.order_id;
    const gatewayPaymentId = req.body?.gatewayPaymentId || req.body?.payload?.payment?.entity?.id;
    const orderId = req.body?.orderId;
    const order = db.orders.find(
      o =>
        (orderId && o.id === orderId) ||
        (gatewayOrderId && o.gatewayOrderId === gatewayOrderId)
    );

    if (order && (eventType === 'payment.captured' || eventType === 'payment_intent.succeeded' || eventType === 'order.paid')) {
      finalizeOrderActivation(db, {
        order,
        verificationStatus: 'webhook_verified',
        gatewayPaymentId: gatewayPaymentId || order.transactionId,
        webhookEventId: eventId,
        actorId: 'webhook',
        actorName: `${result.provider} Webhook`,
        syncEnrollment: syncEnrollmentState
      });
    } else if (order && (eventType === 'payment.failed' || eventType === 'payment_intent.payment_failed')) {
      order.status = 'failed';
      order.orderStatus = 'failed';
      order.paymentStatus = 'failed';
      order.failureReason = String(req.body?.reason || 'Payment failed at gateway.');
      order.updatedAt = now;
      const latestPay = (db.payments || []).find(p => p.orderId === order.id && p.status === 'created');
      if (latestPay) {
        latestPay.status = 'failed';
        latestPay.failureReason = order.failureReason;
        latestPay.webhookEventIds = Array.from(new Set([...(latestPay.webhookEventIds || []), eventId]));
        latestPay.updatedAt = now;
      }
      upsertInvoiceForOrder(db, order, latestPay);
      dispatchCommerceNotification(db, {
        studentId: order.studentId,
        eventType: 'payment_failed',
        idempotencyKey: `pay-fail:${order.id}:${eventId}`,
        orderId: order.id,
        courseId: order.courseId,
        batchId: order.batchId,
        title: `Payment Failed (${order.invoiceNumber})`,
        titleBn: `পেমেন্ট ব্যর্থ হয়েছে (${order.invoiceNumber})`,
        message: `Payment for "${order.courseTitle}" could not be completed (${order.failureReason}). You may retry checkout from Purchases.`,
        messageBn: `"${order.courseTitle}"-এর পেমেন্ট ব্যর্থ হয়েছে। পুনরায় চেষ্টা করুন।`,
        actorId: 'webhook',
        actorName: `${result.provider} Webhook`
      });
    }

    const rec: WebhookEventRecord = {
      id: eventId,
      provider: result.provider,
      eventType,
      orderId: order?.id || orderId,
      gatewayOrderId,
      gatewayPaymentId,
      signatureVerified: true,
      processingStatus: 'processed',
      receivedAt: now,
      processedAt: now,
      summary: order ? `Updated ${order.invoiceNumber} (${eventType})` : `Recorded ${eventType}`
    };
    db.webhookEvents.unshift(rec);
    if (db.webhookEvents.length > 500) db.webhookEvents = db.webhookEvents.slice(0, 500);

    addAuditLog({
      req,
      userName: `${result.provider} Webhook`,
      userRole: 'super_admin',
      action: 'PAYMENT_WEBHOOK_PROCESSED',
      entity: 'WebhookEvent',
      targetId: eventId,
      details: rec.summary
    });
    saveDatabase(db);
    broadcastEvent('updated', 'orders');
    broadcastEvent('updated', 'enrollments');
    res.json({ received: true, eventId, duplicate: false });
  });

  // 4. Payments Ledger & Refunds & Invoices
  app.get('/api/payments', requireAuth, (req: AuthedRequest, res) => {
    const canSeeAll = isAdminRole(req.authUser!.role) && userHasPermission(req.authUser!, 'financial_reports');
    const list = Array.isArray(db.payments) ? db.payments : [];
    if (canSeeAll) {
      res.json(list);
      return;
    }
    res.json(list.filter(p => p.studentId === req.authUser!.id));
  });

  app.get('/api/refunds', requireAuth, (req: AuthedRequest, res) => {
    const canSeeAll =
      isAdminRole(req.authUser!.role) &&
      (userHasPermission(req.authUser!, 'financial_reports') || userHasPermission(req.authUser!, 'refund_orders'));
    const list = Array.isArray(db.refunds) ? db.refunds : [];
    if (canSeeAll) {
      res.json(list);
      return;
    }
    res.json(list.filter(r => r.studentId === req.authUser!.id));
  });

  app.post('/api/orders/:id/refund', requirePermission('refund_orders'), async (req: AuthedRequest, res) => {
    const order = db.orders.find(o => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    const { amount, reason, accessPolicy } = req.body as {
      amount?: number;
      reason?: string;
      accessPolicy?: RefundAccessPolicy;
    };
    if (!reason || !String(reason).trim()) {
      res.status(400).json({ error: 'Refund reason is required for audit compliance.' });
      return;
    }
    if (accessPolicy !== undefined && !['immediate_revoke', 'delayed_revoke', 'retain_access'].includes(accessPolicy)) {
      res.status(400).json({ error: 'Invalid accessPolicy. Allowed: immediate_revoke, delayed_revoke, retain_access.' });
      return;
    }

    try {
      const prev = order.orderStatus || order.status;
      const result = await processOrderRefund(db, {
        order,
        amount,
        reason: String(reason).trim(),
        accessPolicyOverride: accessPolicy,
        actorId: req.authUser!.id,
        actorName: req.authUser!.name,
        syncEnrollment: syncEnrollmentState
      });

      if (result.refund.status === 'failed') {
        saveDatabase(db);
        res.status(502).json({ error: result.gatewayError || 'Gateway refund failed.', refund: result.refund });
        return;
      }

      addAuditLog({
        req,
        action: 'ORDER_REFUNDED',
        entity: 'RefundRecord',
        targetId: result.refund.id,
        details: `${result.refund.refundType.toUpperCase()} refund ₹${result.refund.amount} for ${order.invoiceNumber} (${order.studentName}). Policy: ${result.refund.accessPolicyApplied}. Reason: ${result.refund.reason}`,
        prevValueSummary: prev,
        newValueSummary: order.orderStatus || order.status
      });
      saveDatabase(db);
      broadcastEvent('updated', 'orders');
      broadcastEvent('updated', 'enrollments');
      broadcastEvent('updated', 'batches');
      res.json({
        success: true,
        order: result.order,
        refund: result.refund,
        invoice: result.invoice,
        orders: db.orders
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Refund failed.' });
    }
  });

  app.get('/api/invoices', requireAuth, (req: AuthedRequest, res) => {
    const canSeeAll = isAdminRole(req.authUser!.role) && userHasPermission(req.authUser!, 'financial_reports');
    const list = Array.isArray(db.invoices) ? db.invoices : [];
    if (canSeeAll) {
      res.json(list);
      return;
    }
    res.json(list.filter(inv => inv.studentId === req.authUser!.id));
  });

  app.get('/api/invoices/:id', requireAuth, (req: AuthedRequest, res) => {
    const inv = (db.invoices || []).find(
      i => i.id === req.params.id || i.orderId === req.params.id || i.invoiceNumber === req.params.id
    );
    if (!inv) {
      res.status(404).json({ error: 'Invoice not found.' });
      return;
    }
    const canSeeAll = isAdminRole(req.authUser!.role) && userHasPermission(req.authUser!, 'financial_reports');
    if (inv.studentId !== req.authUser!.id && !canSeeAll) {
      addAuditLog({
        req,
        action: 'UNAUTHORIZED_INVOICE_ACCESS',
        entity: 'InvoiceRecord',
        targetId: inv.id,
        details: `Blocked IDOR attempt by ${req.authUser!.name} (${req.authUser!.id}) on invoice ${inv.invoiceNumber}`,
        status: 'denied'
      });
      saveDatabase(db);
      res.status(403).json({ error: 'Access denied to this invoice.' });
      return;
    }
    res.json(inv);
  });

  // 5. Batch Waitlist Workflow
  app.get('/api/batches/:id/waitlist', requireAuth, (req: AuthedRequest, res) => {
    const batch = db.batches.find(b => b.id === req.params.id);
    if (!batch) {
      res.status(404).json({ error: 'Batch not found.' });
      return;
    }
    const isAdminOrStaff = isAdminRole(req.authUser!.role) && (
      userHasPermission(req.authUser!, 'academic_structure') ||
      userHasPermission(req.authUser!, 'student_database') ||
      userHasPermission(req.authUser!, 'financial_reports')
    );
    const list = (db.batchWaitlist || []).filter(w => w.batchId === batch.id);
    if (isAdminOrStaff) {
      res.json(list);
      return;
    }
    res.json(list.filter(w => w.studentId === req.authUser!.id));
  });

  app.post('/api/batches/:id/waitlist', requireAuth, (req: AuthedRequest, res) => {
    const batch = db.batches.find(b => b.id === req.params.id);
    if (!batch) {
      res.status(404).json({ error: 'Batch not found.' });
      return;
    }
    const isAdminOrStaff = isAdminRole(req.authUser!.role);
    const targetStudentId =
      isAdminOrStaff && req.body?.studentId ? String(req.body.studentId) : req.authUser!.id;
    const student = db.users.find(u => u.id === targetStudentId);
    if (!student) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    db.batchWaitlist = Array.isArray(db.batchWaitlist) ? db.batchWaitlist : [];
    const existing = db.batchWaitlist.find(
      w => w.batchId === batch.id && w.studentId === student.id && (w.status === 'waiting' || w.status === 'notified')
    );
    if (existing) {
      res.json({ success: true, entry: existing, alreadyWaiting: true });
      return;
    }
    const activeEntries = db.batchWaitlist.filter(w => w.batchId === batch.id && w.status === 'waiting');
    const now = new Date().toISOString();
    const entry: BatchWaitlistEntry = {
      id: `wl-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      batchId: batch.id,
      batchName: batch.name,
      courseId: req.body?.courseId || batch.courseId,
      studentId: student.id,
      studentName: student.name,
      studentEmail: student.email,
      studentPhone: student.phone || '',
      status: 'waiting',
      position: activeEntries.length + 1,
      notes: req.body?.notes,
      createdAt: now,
      updatedAt: now
    };
    db.batchWaitlist.push(entry);
    dispatchCommerceNotification(db, {
      studentId: student.id,
      title: 'Added to Batch Waitlist',
      titleBn: 'ব্যাচ ওয়েটলিস্টে যুক্ত হয়েছেন',
      message: `You are #${entry.position} on the waitlist for "${batch.name}". We will notify you when a seat opens.`,
      messageBn: `"${batch.name}" ব্যাচের ওয়েটলিস্টে আপনার অবস্থান #${entry.position}। সিট খালি হলেই আপনাকে জানানো হবে।`
    });
    addAuditLog({
      req,
      action: 'BATCH_WAITLIST_JOINED',
      entity: 'BatchWaitlist',
      targetId: entry.id,
      details: `${student.name} joined waitlist #${entry.position} for batch ${batch.name}`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'batches');
    res.json({ success: true, entry });
  });

  app.post(
    '/api/batches/:id/waitlist/:entryId/promote',
    requirePermission('student_database', 'academic_structure', 'financial_reports'),
    (req: AuthedRequest, res) => {
      const batch = db.batches.find(b => b.id === req.params.id);
      const entry = (db.batchWaitlist || []).find(
        w => w.id === req.params.entryId && w.batchId === req.params.id
      );
      if (!batch || !entry) {
        res.status(404).json({ error: 'Batch waitlist entry not found.' });
        return;
      }
      const occupied = getBatchOccupancyCount(db, batch);
      if (batch.capacity > 0 && occupied >= batch.capacity && !req.body?.capacityOverride) {
        res.status(409).json({
          error: `Batch "${batch.name}" is still full (${occupied}/${batch.capacity}). Pass capacityOverride: true to promote anyway.`,
          code: 'BATCH_FULL'
        });
        return;
      }
      const now = new Date().toISOString();
      entry.status = 'promoted';
      entry.promotedAt = now;
      entry.promotedBy = req.authUser!.id;
      entry.updatedAt = now;

      const enr = syncEnrollmentState({
        studentId: entry.studentId,
        courseId: entry.courseId || batch.courseId,
        status: 'active',
        programId: batch.programId,
        batchId: batch.id,
        source: 'admin_manual',
        manualReason: `Promoted from batch waitlist (${entry.id})`,
        capacityOverride: Boolean(req.body?.capacityOverride),
        updatedBy: req.authUser!.id
      });
      addStudentToBatchRoster(db, batch.id, entry.studentId);
      dispatchCommerceNotification(db, {
        studentId: entry.studentId,
        title: 'Seat Confirmed from Waitlist',
        titleBn: 'ওয়েটলিস্ট থেকে ব্যাচ আসন নিশ্চিত হয়েছে',
        message: `You have been promoted from the waitlist into "${batch.name}". Your batch access is now active.`,
        messageBn: `"${batch.name}" ব্যাচের ওয়েটলিস্ট থেকে আপনার সিট নিশ্চিত হয়েছে। আপনার অ্যাক্সেস এখন সক্রিয়।`,
        actorId: req.authUser!.id,
        actorName: req.authUser!.name
      });
      addAuditLog({
        req,
        action: 'WAITLIST_PROMOTED',
        entity: 'BatchWaitlist',
        targetId: entry.id,
        details: `Promoted ${entry.studentName} from waitlist into ${batch.name}${req.body?.capacityOverride ? ' [CAPACITY OVERRIDE]' : ''}`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'batches');
      broadcastEvent('updated', 'enrollments');
      res.json({ success: true, entry, enrollment: enr });
    }
  );

  // 6. Finance Dashboard, Exports & Reconciliation
  app.get('/api/finance/dashboard', requirePermission('financial_reports'), (req, res) => {
    sweepExpiredCommerceRecords(db);
    const filters = req.query as unknown as FinanceQueryFilters;
    res.json(buildFinanceDashboardReport(db, filters));
  });

  app.get('/api/finance/export', requirePermission('financial_reports'), (req: AuthedRequest, res) => {
    const dataset = String(req.query.dataset || 'orders') as
      | 'orders'
      | 'payments'
      | 'refunds'
      | 'enrollments'
      | 'coupons'
      | 'invoices';
    const allowedDatasets = ['orders', 'payments', 'refunds', 'enrollments', 'coupons', 'invoices'];
    if (!allowedDatasets.includes(dataset)) {
      res.status(400).json({ error: 'Invalid export dataset.' });
      return;
    }
    const filters = req.query as unknown as FinanceQueryFilters;
    const { filename, csv } = buildFinanceCsv(db, dataset, filters, csvCell);
    addAuditLog({
      req,
      action: 'FINANCIAL_EXPORT',
      entity: 'FinanceExport',
      targetId: dataset,
      details: `Exported ${dataset} CSV report (${filename})`
    });
    saveDatabase(db);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  });

  app.get('/api/reconciliation', requirePermission('financial_reports'), (_req, res) => {
    res.json({
      items: db.reconciliationItems || [],
      webhookEvents: (db.webhookEvents || []).slice(0, 100),
      gatewayStatus: {
        configured: PaymentGatewayAdapter.isConfigured(),
        webhookConfigured: PaymentGatewayAdapter.hasWebhookSecret(),
        provider: PaymentGatewayAdapter.getProvider()
      }
    });
  });

  app.post('/api/reconciliation/run', requirePermission('financial_reports'), (req: AuthedRequest, res) => {
    const externalRecords = req.body?.externalRecords as
      | { gatewayOrderId?: string; gatewayPaymentId?: string; orderId?: string; amount: number; status: string; refundedAmount?: number }[]
      | undefined;

    if (!Array.isArray(externalRecords)) {
      if (!PaymentGatewayAdapter.isConfigured()) {
        res.status(501).json({
          error: 'Live gateway fetch requires PAYMENT_GATEWAY_KEY_ID & PAYMENT_GATEWAY_KEY_SECRET, or upload a gateway settlement JSON array as externalRecords to reconcile.',
          gatewayConfigured: false
        });
        return;
      }
      res.status(400).json({ error: 'Provide externalRecords array from gateway settlement export.' });
      return;
    }

    const items = runReconciliationCheck(db, externalRecords);
    const mismatches = items.filter(i => i.mismatchType !== 'matched').length;
    addAuditLog({
      req,
      action: 'RECONCILIATION_RUN',
      entity: 'Reconciliation',
      details: `Reconciled ${externalRecords.length} external records: ${mismatches} mismatch(es) detected`
    });
    saveDatabase(db);
    res.json({ success: true, items, mismatches });
  });

  app.post('/api/reconciliation/:id/resolve', requirePermission('financial_reports'), (req: AuthedRequest, res) => {
    const item = (db.reconciliationItems || []).find(r => r.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Reconciliation item not found.' });
      return;
    }
    const resolutionStatus = req.body?.resolutionStatus === 'ignored' ? 'ignored' : 'resolved';
    const note = String(req.body?.note || '').trim();
    if (!note) {
      res.status(400).json({ error: 'Resolution note is required.' });
      return;
    }
    item.resolutionStatus = resolutionStatus;
    item.resolutionNote = note;
    item.resolvedBy = req.authUser!.id;
    item.resolvedAt = new Date().toISOString();

    if (item.paymentId) {
      const pay = (db.payments || []).find(p => p.id === item.paymentId);
      if (pay) pay.reconciliationStatus = 'resolved';
    }

    addAuditLog({
      req,
      action: 'RECONCILIATION_RESOLVED',
      entity: 'Reconciliation',
      targetId: item.id,
      details: `Marked ${item.mismatchType} as ${resolutionStatus}: ${note}`
    });
    saveDatabase(db);
    res.json({ success: true, item });
  });

  // Contact Enquiries
  app.get('/api/enquiries', requirePermission('support_enquiries', 'student_database'), (_req, res) => {
    res.json(db.enquiries);
  });

  app.post('/api/enquiries', createRateLimiter(15, 60 * 1000), (req: AuthedRequest, res) => {
    const { name, email, phone, subject, message, _hp } = req.body || {};
    if (_hp && String(_hp).trim().length > 0) {
      res.status(400).json({ error: 'Invalid enquiry payload.' });
      return;
    }
    const cleanName = sanitizeCmsText(name, 120);
    const cleanPhone = String(phone || '').replace(/[^\d+\-\s()]/g, '').trim();
    const cleanMessage = sanitizeCmsText(message, 2000);
    const cleanEmail = sanitizeCmsText(email || '', 160);
    const cleanSubject = sanitizeCmsText(subject || 'General Admission Enquiry', 200);
    if (!cleanName || cleanPhone.replace(/\D/g, '').length < 7 || !cleanMessage) {
      res.status(400).json({ error: 'Valid Name, Phone (at least 7 digits), and Message are required.' });
      return;
    }
    const newEnq: ContactEnquiry = {
      id: 'enq-' + Date.now(),
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      subject: cleanSubject || 'General Admission Enquiry',
      message: cleanMessage,
      status: 'new',
      createdAt: new Date().toISOString()
    };
    db.enquiries.unshift(newEnq);
    addAuditLog({
      req,
      userName: cleanName,
      userRole: 'student',
      action: 'ENQUIRY_SUBMITTED',
      entity: 'ContactEnquiry',
      targetId: newEnq.id,
      details: `Enquiry from ${cleanName} (${cleanPhone})`
    });
    saveDatabase(db);
    broadcastEvent('created', 'enquiries');
    res.json({ success: true, enquiry: newEnq });
  });

  app.post('/api/enquiries/update-status', requirePermission('support_enquiries', 'student_database'), (req: AuthedRequest, res) => {
    const { enquiryId, status } = req.body;
    const item = db.enquiries.find(e => e.id === enquiryId);
    if (item) {
      item.status = status;
      addAuditLog({ req, action: 'ENQUIRY_STATUS_UPDATED', entity: 'ContactEnquiry', targetId: item.id, details: `Status=${status}` });
      saveDatabase(db);
      broadcastEvent('updated', 'enquiries');
    }
    res.json(db.enquiries);
  });

  // =========================================================================
  // STEP 12: CENTRALIZED NOTIFICATIONS + ANNOUNCEMENTS + SCHEDULING + DELIVERY
  // =========================================================================

  // Backward-compatible array endpoint + pagination/filtering query support
  app.get('/api/notifications', (req: AuthedRequest, res) => {
    const teacherScope = req.authUser?.role === 'teacher' ? getTeacherAuthorizedScope(req.authUser) : undefined;
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const unreadOnly = req.query.unreadOnly === 'true';
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const page = req.query.page ? Number(req.query.page) : undefined;
    const limit = req.query.limit ? Number(req.query.limit) : undefined;

    const result = getUserNotificationsEnriched(db, req.authUser, {
      teacherScope,
      categoryFilter: category,
      unreadOnly,
      search,
      page,
      limit
    });
    res.setHeader('X-Unread-Count', String(result.unreadCount));
    res.setHeader('X-Total-Count', String(result.total));
    res.json(result.items);
  });

  // Rich Notification Center payload (paginated + unread count + pinned banners + preferences)
  app.get('/api/notifications/center', (req: AuthedRequest, res) => {
    const teacherScope = req.authUser?.role === 'teacher' ? getTeacherAuthorizedScope(req.authUser) : undefined;
    const category = typeof req.query.category === 'string' ? req.query.category : 'all';
    const unreadOnly = req.query.unreadOnly === 'true';
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const page = req.query.page ? Number(req.query.page) : 1;
    const limit = req.query.limit ? Number(req.query.limit) : 25;

    const result = getUserNotificationsEnriched(db, req.authUser, {
      teacherScope,
      categoryFilter: category,
      unreadOnly,
      search,
      page,
      limit
    });

    const allEligible = getUserNotificationsEnriched(db, req.authUser, { teacherScope });
    const bannerNotices = allEligible.items.filter(
      n =>
        (n.status || 'published') === 'published' &&
        (n.isBannerPinned || n.isEmergency || n.priority === 'high')
    );

    res.json({
      items: result.items,
      total: result.total,
      unreadCount: result.unreadCount,
      page: result.page,
      limit: result.limit,
      bannerNotices
    });
  });

  // Granular Notification & Announcement Endpoints (placed before /:id wildcard)
  app.get('/api/notification-deliveries', requirePermission('notifications.view', 'notification_analytics.view'), (req: AuthedRequest, res) => {
    const notificationId = typeof req.query.notificationId === 'string' ? req.query.notificationId : undefined;
    const channel = typeof req.query.channel === 'string' ? req.query.channel : undefined;
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    let list = Array.isArray(db.notificationDeliveries) ? [...db.notificationDeliveries] : [];
    if (notificationId) list = list.filter(d => d.notificationId === notificationId);
    if (channel && channel !== 'all') list = list.filter(d => d.channel === channel);
    if (status && status !== 'all') list = list.filter(d => d.status === status);
    res.json(list.slice(0, 300));
  });

  app.post('/api/notification-deliveries/:id/retry', requirePermission('notifications.publish', 'announcements.manage'), async (req: AuthedRequest, res) => {
    const rec = await retryDeliveryRecord(db, req.params.id);
    if (!rec) {
      res.status(404).json({ error: 'Delivery record not found.' });
      return;
    }
    addAuditLog({
      req,
      action: 'NOTIFICATION_DELIVERY_RETRIED',
      entity: 'NotificationDeliveryRecord',
      targetId: rec.id,
      details: `Retried ${rec.channel} delivery (${rec.status}): ${rec.failureReason || 'Accepted'}`
    });
    saveDatabase(db);
    res.json({ success: true, delivery: rec });
  });

  app.get('/api/notification-preferences', requireAuth, (req: AuthedRequest, res) => {
    const prefs = getOrCreateUserNotificationPreferences(db, req.authUser!.id);
    saveDatabase(db);
    res.json(prefs);
  });

  app.put('/api/notification-preferences', requireAuth, (req: AuthedRequest, res) => {
    const prefs = getOrCreateUserNotificationPreferences(db, req.authUser!.id);
    const body = req.body || {};
    if (typeof body.liveClassReminders === 'boolean') prefs.liveClassReminders = body.liveClassReminders;
    if (typeof body.assignmentReminders === 'boolean') prefs.assignmentReminders = body.assignmentReminders;
    if (typeof body.examReminders === 'boolean') prefs.examReminders = body.examReminders;
    if (typeof body.results === 'boolean') prefs.results = body.results;
    if (typeof body.courseUpdates === 'boolean') prefs.courseUpdates = body.courseUpdates;
    if (typeof body.generalAnnouncements === 'boolean') prefs.generalAnnouncements = body.generalAnnouncements;
    if (typeof body.promotional === 'boolean') prefs.promotional = body.promotional;
    if (body.preferredLanguage === 'auto' || body.preferredLanguage === 'bn' || body.preferredLanguage === 'en') {
      prefs.preferredLanguage = body.preferredLanguage;
    }
    if (body.channels && typeof body.channels === 'object') {
      if (typeof body.channels.push === 'boolean') prefs.channels.push = body.channels.push;
      if (typeof body.channels.email === 'boolean') prefs.channels.email = body.channels.email;
      if (typeof body.channels.sms === 'boolean') prefs.channels.sms = body.channels.sms;
      if (typeof body.channels.whatsapp === 'boolean') prefs.channels.whatsapp = body.channels.whatsapp;
    }
    // Essential transactional commerce & security notices always stay mandatory
    prefs.channels.inApp = true;
    prefs.channels.web = true;
    prefs.essentialCommerceMandatory = true;
    prefs.securityMandatory = true;
    prefs.updatedAt = new Date().toISOString();

    addAuditLog({
      req,
      action: 'NOTIFICATION_PREFERENCES_UPDATED',
      entity: 'NotificationPreferences',
      targetId: req.authUser!.id,
      details: `Updated preferences (live=${prefs.liveClassReminders}, asg=${prefs.assignmentReminders}, exam=${prefs.examReminders})`
    });
    saveDatabase(db);
    res.json(prefs);
  });

  app.get('/api/devices', requireAuth, (req: AuthedRequest, res) => {
    db.userDevices = Array.isArray(db.userDevices) ? db.userDevices : [];
    const list = db.userDevices
      .filter(d => d.userId === req.authUser!.id)
      .map(d => maskDeviceRegistrationForClient(d, true));
    res.json({
      devices: list,
      pushConfigured: NotificationTransportAdapter.isMobilePushConfigured(),
      webPushConfigured: NotificationTransportAdapter.isWebPushConfigured()
    });
  });

  app.post('/api/devices/register', requireAuth, notifLimiter, (req: AuthedRequest, res) => {
    const { platform, pushTokenRef, appVersion, deviceLabel } = req.body as {
      platform?: 'android' | 'ios' | 'web';
      pushTokenRef?: string;
      appVersion?: string;
      deviceLabel?: string;
    };
    const cleanToken = sanitizeRichTextInput(pushTokenRef || '');
    if (!cleanToken || cleanToken.length < 8) {
      res.status(400).json({ error: 'Valid pushTokenRef (min 8 chars) is required.' });
      return;
    }
    const validPlatform = platform === 'android' || platform === 'ios' || platform === 'web' ? platform : 'web';
    const nowIso = new Date().toISOString();
    db.userDevices = Array.isArray(db.userDevices) ? db.userDevices : [];

    // Reassign token safely if previously bound to stale account on same physical device
    db.userDevices.forEach(d => {
      if (d.pushTokenRef === cleanToken && d.userId !== req.authUser!.id && d.active) {
        d.active = false;
        d.deactivatedAt = nowIso;
        d.deactivatedReason = 'Re-registered on another session';
      }
    });

    let device = db.userDevices.find(d => d.userId === req.authUser!.id && d.pushTokenRef === cleanToken);
    if (device) {
      device.active = true;
      device.platform = validPlatform;
      if (appVersion) device.appVersion = sanitizeRichTextInput(appVersion);
      if (deviceLabel) device.deviceLabel = sanitizeRichTextInput(deviceLabel);
      device.lastActiveAt = nowIso;
      device.deactivatedAt = undefined;
      device.deactivatedReason = undefined;
    } else {
      device = {
        id: `dev-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        userId: req.authUser!.id,
        platform: validPlatform,
        pushTokenRef: cleanToken,
        appVersion: appVersion ? sanitizeRichTextInput(appVersion) : undefined,
        deviceLabel: deviceLabel ? sanitizeRichTextInput(deviceLabel) : `${validPlatform.toUpperCase()} Device`,
        active: true,
        lastActiveAt: nowIso,
        createdAt: nowIso
      };
      db.userDevices.unshift(device);
    }

    saveDatabase(db);
    res.json({
      success: true,
      device: maskDeviceRegistrationForClient(device, true),
      pushConfigured: NotificationTransportAdapter.isMobilePushConfigured()
    });
  });

  app.post('/api/devices/:id/deactivate', requireAuth, (req: AuthedRequest, res) => {
    db.userDevices = Array.isArray(db.userDevices) ? db.userDevices : [];
    const device = db.userDevices.find(d => d.id === req.params.id);
    if (!device) {
      res.status(404).json({ error: 'Device registration not found.' });
      return;
    }
    if (device.userId !== req.authUser!.id && !userHasPermission(req.authUser!, 'security_config')) {
      res.status(403).json({ error: 'Forbidden to modify another user device.' });
      return;
    }
    device.active = false;
    device.deactivatedAt = new Date().toISOString();
    device.deactivatedReason = sanitizeRichTextInput(req.body?.reason || 'Deactivated by user');
    saveDatabase(db);
    res.json({ success: true, device: maskDeviceRegistrationForClient(device, true) });
  });

  app.get('/api/notification-templates', requirePermission('notifications.view', 'notification_templates.manage'), (_req, res) => {
    res.json(db.notificationTemplates || []);
  });

  app.post('/api/notification-templates', requirePermission('notification_templates.manage'), (req: AuthedRequest, res) => {
    const body = req.body as Partial<NotificationTemplate>;
    if (!body.name || !body.eventType || !body.titleEn || !body.messageEn) {
      res.status(400).json({ error: 'name, eventType, titleEn, and messageEn are required.' });
      return;
    }
    db.notificationTemplates = Array.isArray(db.notificationTemplates) ? db.notificationTemplates : [];
    const nowIso = new Date().toISOString();
    const tpl: NotificationTemplate = {
      id: body.id || `tpl-${Date.now()}`,
      key: sanitizeRichTextInput(body.key || body.eventType),
      name: sanitizeRichTextInput(body.name),
      eventType: body.eventType,
      category: body.category || 'administrative',
      titleEn: sanitizeRichTextInput(body.titleEn),
      titleBn: sanitizeRichTextInput(body.titleBn || body.titleEn),
      shortMessageEn: body.shortMessageEn ? sanitizeRichTextInput(body.shortMessageEn) : undefined,
      shortMessageBn: body.shortMessageBn ? sanitizeRichTextInput(body.shortMessageBn) : undefined,
      messageEn: sanitizeRichTextInput(body.messageEn),
      messageBn: sanitizeRichTextInput(body.messageBn || body.messageEn),
      variables: Array.isArray(body.variables) ? body.variables.map(v => sanitizeRichTextInput(v)).filter(Boolean) : [],
      enabled: body.enabled !== false,
      defaultChannels: Array.isArray(body.defaultChannels) && body.defaultChannels.length > 0 ? body.defaultChannels : ['in_app', 'web'],
      isMandatoryTransactional: Boolean(body.isMandatoryTransactional),
      updatedAt: nowIso,
      updatedBy: req.authUser!.id
    };
    const idx = db.notificationTemplates.findIndex(t => t.id === tpl.id);
    if (idx !== -1) {
      db.notificationTemplates[idx] = tpl;
    } else {
      db.notificationTemplates.unshift(tpl);
    }
    addAuditLog({
      req,
      action: 'NOTIFICATION_TEMPLATE_SAVED',
      entity: 'NotificationTemplate',
      targetId: tpl.id,
      details: `Saved template "${tpl.name}" (${tpl.eventType})`
    });
    saveDatabase(db);
    res.json(db.notificationTemplates);
  });

  app.post('/api/notification-templates/:id/preview', requirePermission('notifications.view', 'notification_templates.manage'), (req: AuthedRequest, res) => {
    const tpl = (db.notificationTemplates || []).find(t => t.id === req.params.id);
    if (!tpl) {
      res.status(404).json({ error: 'Template not found.' });
      return;
    }
    const sampleVars = (req.body?.variables || {}) as Record<string, string>;
    const validation = validateTemplateVariables(tpl);
    res.json({
      validation,
      previewEn: {
        title: interpolateTemplateString(tpl.titleEn, sampleVars),
        message: interpolateTemplateString(tpl.messageEn, sampleVars)
      },
      previewBn: {
        title: interpolateTemplateString(tpl.titleBn, sampleVars),
        message: interpolateTemplateString(tpl.messageBn, sampleVars)
      }
    });
  });

  app.get('/api/notification-settings', requirePermission('notifications.view', 'system_settings'), (_req, res) => {
    res.json({
      config: getNotificationSystemConfig(db),
      providerReadiness: NotificationTransportAdapter.getChannelReadiness()
    });
  });

  app.put('/api/notification-settings', requirePermission('system_settings', 'announcements.manage'), (req: AuthedRequest, res) => {
    const current = getNotificationSystemConfig(db);
    const body = req.body as Partial<NotificationSystemConfig>;
    const cleanNums = (arr: unknown, fallback: number[]) =>
      Array.isArray(arr)
        ? arr.map(n => Number(n)).filter(n => Number.isFinite(n) && n > 0)
        : fallback;

    const updated: NotificationSystemConfig = {
      ...current,
      liveClassLeadMinutes: cleanNums(body.liveClassLeadMinutes, current.liveClassLeadMinutes),
      assignmentLeadHours: cleanNums(body.assignmentLeadHours, current.assignmentLeadHours),
      examLeadHours: cleanNums(body.examLeadHours, current.examLeadHours),
      courseExpiryLeadDays: cleanNums(body.courseExpiryLeadDays, current.courseExpiryLeadDays),
      defaultFallbackLanguage: body.defaultFallbackLanguage === 'bn' ? 'bn' : 'en',
      defaultTimezone: sanitizeRichTextInput(body.defaultTimezone || current.defaultTimezone) || 'Asia/Kolkata',
      retentionDays: Math.max(7, Number(body.retentionDays || current.retentionDays || 180)),
      schedulerActive: typeof body.schedulerActive === 'boolean' ? body.schedulerActive : current.schedulerActive,
      updatedAt: new Date().toISOString(),
      updatedBy: req.authUser!.id
    };
    db.notificationSystemConfig = updated;
    addAuditLog({
      req,
      action: 'NOTIFICATION_SETTINGS_UPDATED',
      entity: 'NotificationSystemConfig',
      details: `Updated reminder intervals & fallback=${updated.defaultFallbackLanguage}`
    });
    saveDatabase(db);
    res.json({ config: updated, providerReadiness: NotificationTransportAdapter.getChannelReadiness() });
  });

  app.post('/api/notifications/scheduler/run', requirePermission('notifications.schedule', 'announcements.manage'), async (req: AuthedRequest, res) => {
    const result = await runNotificationSchedulerAndReminders(db);
    addAuditLog({
      req,
      action: 'NOTIFICATION_SCHEDULER_RAN',
      entity: 'NotificationSystemConfig',
      details: `Scheduler processed: published=${result.publishedCount}, expired=${result.expiredCount}, reminders=${result.remindersCreated}`
    });
    saveDatabase(db);
    if (result.publishedCount > 0 || result.remindersCreated > 0 || result.expiredCount > 0) {
      broadcastEvent('updated', 'notifications');
    }
    res.json({ success: true, ...result, ranAt: db.notificationSystemConfig.lastSchedulerRunAt });
  });

  app.get('/api/notification-analytics', requirePermission('notification_analytics.view', 'notifications.view'), (_req, res) => {
    res.json(buildNotificationAnalyticsReport(db));
  });

  app.post('/api/notifications/preview-audience', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    const aud = (req.body?.audience || { target: req.body?.target || 'all', targetId: req.body?.targetId }) as NotificationAudience;
    if (req.authUser!.role === 'teacher') {
      const target = aud.target || 'batch';
      const targetId = aud.targetId || aud.batchId || aud.courseId || aud.studentId;
      if (!['batch', 'course', 'individual'].includes(target)) {
        res.status(403).json({ error: 'Teachers can only preview audiences for their assigned batches, courses, or students.' });
        return;
      }
      if (target === 'batch' && (!targetId || !teacherCanAccessScope(req.authUser!, { batchId: targetId }))) {
        res.status(403).json({ error: 'You are not assigned to this batch.' });
        return;
      }
      if (target === 'course' && (!targetId || !teacherCanAccessScope(req.authUser!, { courseId: targetId }))) {
        res.status(403).json({ error: 'You are not assigned to this course.' });
        return;
      }
      if (target === 'individual') {
        const st = db.users.find(u => u.id === targetId && u.role === 'student');
        if (!st || !canTeacherAccessStudent(req.authUser!, st)) {
          res.status(403).json({ error: 'You are not assigned to this student.' });
          return;
        }
      }
    }
    const ids = resolveEligibleRecipientIds(db, aud);
    res.json({ count: ids.length });
  });

  app.post('/api/notifications/mark-read', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.authUser!.id;
    const { notificationId, notificationIds, all, read, portal } = req.body as {
      notificationId?: string;
      notificationIds?: string[];
      all?: boolean;
      read?: boolean;
      portal?: 'web' | 'mobile' | 'admin' | 'teacher';
    };
    const teacherScope = req.authUser!.role === 'teacher' ? getTeacherAuthorizedScope(req.authUser!) : undefined;
    const visibleIds = getUserNotificationsEnriched(db, req.authUser, { teacherScope, includeDismissed: true }).items.map(n => n.id);
    const visibleSet = new Set(visibleIds);

    let targetIds: string[] = [];
    if (all === true) {
      targetIds = visibleIds;
    } else if (Array.isArray(notificationIds)) {
      targetIds = notificationIds.filter(id => visibleSet.has(id));
    } else if (notificationId) {
      if (!visibleSet.has(notificationId)) {
        res.status(403).json({ error: 'You are not authorized to access this notification.' });
        return;
      }
      targetIds = [notificationId];
    }

    setNotificationReadState(db, {
      userId: uid,
      notificationIds: targetIds,
      read: typeof read === 'boolean' ? read : true,
      portal: portal || 'web'
    });
    saveDatabase(db);
    const refreshed = getUserNotificationsEnriched(db, req.authUser, { teacherScope });
    res.json({ success: true, unreadCount: refreshed.unreadCount, notifications: refreshed.items });
  });

  app.post('/api/notifications/dismiss', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.authUser!.id;
    const { notificationId, dismissed, portal } = req.body as {
      notificationId: string;
      dismissed?: boolean;
      portal?: 'web' | 'mobile' | 'admin' | 'teacher';
    };
    const teacherScope = req.authUser!.role === 'teacher' ? getTeacherAuthorizedScope(req.authUser!) : undefined;
    const visibleSet = new Set(
      getUserNotificationsEnriched(db, req.authUser, { teacherScope, includeDismissed: true }).items.map(n => n.id)
    );
    if (!notificationId || !visibleSet.has(notificationId)) {
      res.status(403).json({ error: 'Not authorized to dismiss this notification.' });
      return;
    }
    setNotificationReadState(db, {
      userId: uid,
      notificationIds: [notificationId],
      dismissed: typeof dismissed === 'boolean' ? dismissed : true,
      portal: portal || 'web'
    });
    saveDatabase(db);
    const refreshed = getUserNotificationsEnriched(db, req.authUser, { teacherScope });
    res.json({ success: true, unreadCount: refreshed.unreadCount, notifications: refreshed.items });
  });

  // Safe offline synchronization batch endpoint for Mobile App
  app.post('/api/notifications/sync-batch', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.authUser!.id;
    const { operations, portal } = req.body as {
      operations?: { notificationId: string; action: 'mark_read' | 'mark_unread' | 'dismiss' }[];
      portal?: 'web' | 'mobile';
    };
    const teacherScope = req.authUser!.role === 'teacher' ? getTeacherAuthorizedScope(req.authUser!) : undefined;
    const visibleSet = new Set(
      getUserNotificationsEnriched(db, req.authUser, { teacherScope, includeDismissed: true }).items.map(n => n.id)
    );
    const syncedIds: string[] = [];
    for (const op of Array.isArray(operations) ? operations : []) {
      if (!op?.notificationId || !visibleSet.has(op.notificationId)) continue;
      if (op.action === 'mark_read') {
        setNotificationReadState(db, { userId: uid, notificationIds: [op.notificationId], read: true, portal: portal || 'mobile' });
      } else if (op.action === 'mark_unread') {
        setNotificationReadState(db, { userId: uid, notificationIds: [op.notificationId], read: false, portal: portal || 'mobile' });
      } else if (op.action === 'dismiss') {
        setNotificationReadState(db, { userId: uid, notificationIds: [op.notificationId], dismissed: true, portal: portal || 'mobile' });
      }
      syncedIds.push(op.notificationId);
    }
    saveDatabase(db);
    const refreshed = getUserNotificationsEnriched(db, req.authUser, { teacherScope });
    res.json({
      success: true,
      syncedIds,
      unreadCount: refreshed.unreadCount,
      notifications: refreshed.items
    });
  });

  // Individual notification inspection with strict IDOR enforcement
  app.get('/api/notifications/:id', requireAuth, (req: AuthedRequest, res) => {
    const notif = (db.notifications || []).find(n => n.id === req.params.id);
    if (!notif) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    const teacherScope = req.authUser!.role === 'teacher' ? getTeacherAuthorizedScope(req.authUser!) : undefined;
    if (!isUserEligibleToViewNotification(db, req.authUser, notif, teacherScope)) {
      addAuditLog({
        req,
        action: 'NOTIFICATION_IDOR_DENIED',
        entity: 'AppNotification',
        targetId: notif.id,
        details: `Blocked unauthorized read by ${req.authUser!.email} (${req.authUser!.role})`,
        status: 'denied'
      });
      saveDatabase(db);
      res.status(403).json({ error: 'Forbidden: you are not an authorized recipient of this notification.' });
      return;
    }
    const enriched = getUserNotificationsEnriched(db, req.authUser, { teacherScope, includeDismissed: true }).items.find(
      n => n.id === notif.id
    );
    res.json(enriched || notif);
  });

  app.get('/api/notifications/:id/deliveries', requirePermission('notifications.view', 'notification_analytics.view'), (req: AuthedRequest, res) => {
    const deliveries = (db.notificationDeliveries || []).filter(d => d.notificationId === req.params.id);
    res.json(deliveries);
  });

  // Create or update Announcement / Notification (server-authoritative targeting, permissions, XSS sanitize, schedule)
  app.post('/api/notifications', requireAdminOrTeacher, notifLimiter, async (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const isAdmin = isAdminRole(actor.role);
    if (isAdmin && !userHasPermission(actor, 'notifications.create') && !userHasPermission(actor, 'announcements.manage')) {
      res.status(403).json({ error: 'Permission denied: notifications.create or announcements.manage required.' });
      return;
    }

    const body = req.body as Partial<AppNotification> & { recipientIds?: string[] };
    // Never trust arbitrary client-supplied recipientIds list
    if (Array.isArray(body.recipientIds) && body.recipientIds.length > 0) {
      res.status(403).json({ error: 'Client-supplied recipientIds are rejected; recipient eligibility is resolved server-side.' });
      return;
    }

    const audience: NotificationAudience = body.audience || {
      target: body.target || 'all',
      targetId: body.targetId
    };
    const target = audience.target || body.target || 'all';
    const targetId = audience.targetId || body.targetId || audience.batchId || audience.courseId || audience.programId || audience.classId || audience.boardId || audience.studentId;

    // Enforce global broadcast / urgent alert permission
    const requestedPriority: NotificationPriority = body.priority || 'normal';
    const requestedStatus: NotificationStatus = body.status || 'published';

    if (target === 'all' && isAdmin && !userHasPermission(actor, 'notifications.send_global')) {
      res.status(403).json({ error: 'Permission denied: notifications.send_global required for platform-wide notices.' });
      return;
    }
    if ((body.isEmergency || requestedPriority === 'high') && (!isAdmin || !userHasPermission(actor, 'notifications.send_global'))) {
      res.status(403).json({ error: 'Only authorized administrators with global notice permission can send high-priority or emergency alerts.' });
      return;
    }
    if (requestedStatus === 'published' && isAdmin && !userHasPermission(actor, 'notifications.publish') && !userHasPermission(actor, 'announcements.manage')) {
      res.status(403).json({ error: 'Permission denied: notifications.publish required.' });
      return;
    }
    if (requestedStatus === 'scheduled' && isAdmin && !userHasPermission(actor, 'notifications.schedule') && !userHasPermission(actor, 'announcements.manage')) {
      res.status(403).json({ error: 'Permission denied: notifications.schedule required.' });
      return;
    }

    if (actor.role === 'teacher') {
      if (!['batch', 'course', 'individual'].includes(target)) {
        res.status(403).json({
          error: 'Teachers can only send announcements to their assigned batches, courses, or students.'
        });
        return;
      }
      if (!targetId) {
        res.status(400).json({ error: 'targetId is required for scoped teacher announcements.' });
        return;
      }
      if (target === 'batch' && !teacherCanAccessScope(actor, { batchId: targetId })) {
        res.status(403).json({ error: 'You are not assigned to this batch.' });
        return;
      }
      if (target === 'course' && !teacherCanAccessScope(actor, { courseId: targetId })) {
        res.status(403).json({ error: 'You are not assigned to this course.' });
        return;
      }
      if (target === 'individual') {
        const st = db.users.find(u => u.id === targetId && u.role === 'student');
        if (!st || !canTeacherAccessStudent(actor, st)) {
          res.status(403).json({ error: 'You are not assigned to message this student.' });
          return;
        }
      }
    }

    if (requestedStatus === 'scheduled') {
      if (!body.scheduledAt || Number.isNaN(new Date(body.scheduledAt).getTime())) {
        res.status(400).json({ error: 'A valid scheduledAt UTC ISO timestamp is required for scheduled announcements.' });
        return;
      }
    }

    const nowIso = new Date().toISOString();
    const cleanTitle = sanitizeRichTextInput(body.title || 'Announcement');
    const cleanTitleBn = sanitizeRichTextInput(body.titleBn || cleanTitle || 'ঘোষণা');
    const cleanShort = body.shortMessage ? sanitizeRichTextInput(body.shortMessage) : undefined;
    const cleanShortBn = body.shortMessageBn ? sanitizeRichTextInput(body.shortMessageBn) : undefined;
    const cleanMsg = sanitizeRichTextInput(body.message || '');
    const cleanMsgBn = sanitizeRichTextInput(body.messageBn || cleanMsg);
    const cleanDeepLink = sanitizeDeepLink(body.deepLink);
    const cleanChannels: NotificationChannel[] =
      Array.isArray(body.channels) && body.channels.length > 0 ? body.channels : ['in_app', 'web'];

    if (body.id) {
      const existing = db.notifications.find(n => n.id === body.id);
      if (!existing) {
        res.status(404).json({ error: 'Announcement not found.' });
        return;
      }
      if (isAdmin && !userHasPermission(actor, 'notifications.edit') && !userHasPermission(actor, 'announcements.manage')) {
        res.status(403).json({ error: 'Permission denied: notifications.edit required.' });
        return;
      }
      if (!isAdmin && existing.createdBy !== actor.id) {
        res.status(403).json({ error: 'Teachers can only edit their own announcements.' });
        return;
      }
      // Prevent silently rewriting historical individual transactional payment/result receipts
      if (existing.category === 'commerce' && existing.kind !== 'announcement') {
        res.status(400).json({ error: 'Historical commerce/transactional notifications cannot be rewritten.' });
        return;
      }
      const prevAudience = existing.target + (existing.targetId ? `:${existing.targetId}` : '');
      const eligibleIds = resolveEligibleRecipientIds(db, audience);
      existing.title = cleanTitle;
      existing.titleBn = cleanTitleBn;
      existing.shortMessage = cleanShort;
      existing.shortMessageBn = cleanShortBn;
      existing.message = cleanMsg;
      existing.messageBn = cleanMsgBn;
      existing.type = body.type || existing.type;
      existing.category = body.category || existing.category;
      existing.eventType = body.eventType || existing.eventType;
      existing.priority = requestedPriority;
      existing.status = requestedStatus;
      existing.languageScope = body.languageScope || existing.languageScope || 'both';
      existing.imageUrl = body.imageUrl ? sanitizeRichTextInput(body.imageUrl) : existing.imageUrl;
      existing.bannerUrl = body.bannerUrl ? sanitizeRichTextInput(body.bannerUrl) : existing.bannerUrl;
      existing.deepLink = cleanDeepLink;
      existing.relatedEntityType = body.relatedEntityType || existing.relatedEntityType;
      existing.relatedEntityId = body.relatedEntityId || existing.relatedEntityId;
      existing.target = target;
      existing.targetId = targetId;
      existing.audience = audience;
      existing.channels = cleanChannels;
      existing.isBannerPinned = Boolean(body.isBannerPinned);
      existing.isEmergency = Boolean(body.isEmergency);
      existing.isPermanent = Boolean(body.isPermanent);
      existing.timezone = body.timezone || existing.timezone || 'Asia/Kolkata';
      existing.scheduledAt = body.scheduledAt;
      existing.startsAt = body.startsAt || body.scheduledAt || existing.startsAt;
      existing.expiresAt = body.isPermanent ? undefined : body.expiresAt;
      existing.eligibleRecipientIds = eligibleIds;
      existing.recipientCount = eligibleIds.length;
      existing.updatedAt = nowIso;
      existing.updatedBy = actor.id;
      existing.updatedByName = actor.name;
      if (requestedStatus === 'published' && !existing.publishedAt) {
        existing.publishedAt = nowIso;
        await createDeliveryRecordsForNotification(db, existing);
      }

      addAuditLog({
        req,
        action: prevAudience !== `${target}${targetId ? `:${targetId}` : ''}` ? 'NOTIFICATION_AUDIENCE_CHANGED' : 'NOTIFICATION_EDITED',
        entity: 'AppNotification',
        targetId: existing.id,
        prevValueSummary: prevAudience,
        newValueSummary: `${target}${targetId ? `:${targetId}` : ''} (${requestedStatus})`,
        details: `Edited ${existing.title}`
      });
    } else {
      const { notification: created } = await emitPlatformNotificationEvent(db, {
        kind: body.kind || 'announcement',
        type: body.type || 'announcement',
        category: body.category,
        eventType: body.eventType || (body.isEmergency ? 'emergency_notice' : 'important_announcement'),
        priority: requestedPriority,
        status: requestedStatus,
        title: cleanTitle,
        titleBn: cleanTitleBn,
        shortMessage: cleanShort,
        shortMessageBn: cleanShortBn,
        message: cleanMsg,
        messageBn: cleanMsgBn,
        audience,
        deepLink: cleanDeepLink,
        relatedEntityType: body.relatedEntityType,
        relatedEntityId: body.relatedEntityId,
        channels: cleanChannels,
        isBannerPinned: Boolean(body.isBannerPinned),
        isEmergency: Boolean(body.isEmergency),
        isPermanent: Boolean(body.isPermanent),
        timezone: body.timezone,
        scheduledAt: body.scheduledAt,
        startsAt: body.startsAt,
        expiresAt: body.expiresAt,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role
      });
      created.languageScope = body.languageScope || 'both';
      if (body.imageUrl) created.imageUrl = sanitizeRichTextInput(body.imageUrl);
      if (body.bannerUrl) created.bannerUrl = sanitizeRichTextInput(body.bannerUrl);

      addAuditLog({
        req,
        action:
          requestedStatus === 'scheduled'
            ? 'NOTIFICATION_SCHEDULED'
            : requestedStatus === 'draft'
            ? 'NOTIFICATION_CREATED'
            : 'NOTIFICATION_PUBLISHED',
        entity: 'AppNotification',
        targetId: created.id,
        details: `${requestedStatus.toUpperCase()} ${created.kind}: ${created.title} -> ${target}${targetId ? `(${targetId})` : ''} [${created.recipientCount} recipients]`
      });
    }

    saveDatabase(db);
    broadcastEvent('created', 'notifications');
    const teacherScope = actor.role === 'teacher' ? getTeacherAuthorizedScope(actor) : undefined;
    res.json(getUserNotificationsEnriched(db, actor, { teacherScope }).items);
  });

  app.post('/api/notifications/:id/workflow', requireAdminOrTeacher, async (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const isAdmin = isAdminRole(actor.role);
    const notif = (db.notifications || []).find(n => n.id === req.params.id);
    if (!notif) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    if (!isAdmin && notif.createdBy !== actor.id) {
      res.status(403).json({ error: 'Teachers can only manage workflow of their own announcements.' });
      return;
    }

    const { action, scheduledAt, expiresAt, timezone } = req.body as {
      action: 'publish' | 'unpublish' | 'schedule' | 'cancel' | 'archive' | 'duplicate';
      scheduledAt?: string;
      expiresAt?: string;
      timezone?: string;
    };
    const nowIso = new Date().toISOString();
    const prevStatus = notif.status || 'published';

    if (action === 'duplicate') {
      const clone: AppNotification = {
        ...JSON.parse(JSON.stringify(notif)),
        id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        title: `${notif.title} (Copy)`,
        titleBn: `${notif.titleBn || notif.title} (কপি)`,
        status: 'draft',
        publishedAt: undefined,
        createdBy: actor.id,
        createdByName: actor.name,
        createdByRole: actor.role,
        createdAt: nowIso,
        updatedAt: nowIso,
        read: false,
        readBy: []
      };
      db.notifications.unshift(clone);
      addAuditLog({
        req,
        action: 'NOTIFICATION_DUPLICATED',
        entity: 'AppNotification',
        targetId: clone.id,
        details: `Duplicated from ${notif.id}`
      });
      saveDatabase(db);
      broadcastEvent('created', 'notifications');
      res.json({ success: true, notification: clone });
      return;
    }

    if (action === 'publish') {
      if (isAdmin && !userHasPermission(actor, 'notifications.publish') && !userHasPermission(actor, 'announcements.manage')) {
        res.status(403).json({ error: 'Permission denied: notifications.publish required.' });
        return;
      }
      notif.status = 'published';
      notif.publishedAt = nowIso;
      notif.startsAt = notif.startsAt || nowIso;
      notif.eligibleRecipientIds = resolveEligibleRecipientIds(db, notif.audience || { target: notif.target, targetId: notif.targetId });
      notif.recipientCount = notif.eligibleRecipientIds.length;
      await createDeliveryRecordsForNotification(db, notif);
    } else if (action === 'schedule') {
      if (isAdmin && !userHasPermission(actor, 'notifications.schedule') && !userHasPermission(actor, 'announcements.manage')) {
        res.status(403).json({ error: 'Permission denied: notifications.schedule required.' });
        return;
      }
      if (!scheduledAt || Number.isNaN(new Date(scheduledAt).getTime())) {
        res.status(400).json({ error: 'Valid scheduledAt timestamp is required.' });
        return;
      }
      notif.status = 'scheduled';
      notif.scheduledAt = new Date(scheduledAt).toISOString();
      notif.startsAt = notif.scheduledAt;
      if (expiresAt) notif.expiresAt = new Date(expiresAt).toISOString();
      if (timezone) notif.timezone = timezone;
    } else if (action === 'unpublish') {
      notif.status = 'unpublished';
    } else if (action === 'cancel') {
      if (isAdmin && !userHasPermission(actor, 'notifications.cancel') && !userHasPermission(actor, 'announcements.manage')) {
        res.status(403).json({ error: 'Permission denied: notifications.cancel required.' });
        return;
      }
      notif.status = 'cancelled';
    } else if (action === 'archive') {
      notif.status = 'archived';
    }

    notif.updatedAt = nowIso;
    notif.updatedBy = actor.id;
    notif.updatedByName = actor.name;

    addAuditLog({
      req,
      action: `NOTIFICATION_${action.toUpperCase()}`,
      entity: 'AppNotification',
      targetId: notif.id,
      prevValueSummary: prevStatus,
      newValueSummary: notif.status || 'published',
      details: `${action} on "${notif.title}"`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'notifications');
    res.json({ success: true, notification: notif });
  });

  // Practice Question Bank & Student History (Sources published Question Bank + eligible active exams)
  function getPracticeBank(user: User | undefined): PracticeQuestionItem[] {
    const isStaff = Boolean(user && (isAdminRole(user.role) || user.role === 'teacher'));
    const byId = new Map<string, PracticeQuestionItem>();

    // 1. Primary source: Central Question Bank
    (db.questionBank || []).forEach(q => {
      if (!isStaff && q.status !== 'published' && q.status !== 'approved') return;
      if (isStaff && q.status === 'archived') return;
      byId.set(q.id, {
        ...q,
        bankQuestionId: q.id,
        classLevel: q.classLevel || 'Class 12',
        subject: q.subject || 'Physics',
        examTitle: q.chapter || q.topic || 'Question Bank'
      });
    });

    // 2. Fallback/supplement from non-archived exams (without resurrecting deprecated/archived bank items)
    const suppressedIds = new Set(
      (db.questionBank || [])
        .filter(q => q.status === 'archived' || q.status === 'deprecated' || (!isStaff && q.status !== 'published' && q.status !== 'approved'))
        .map(q => q.id)
    );
    db.exams
      .filter(ex => !ex.archived && (isStaff || ex.status === 'active' || ex.status === 'completed'))
      .forEach(ex => {
        (ex.questions || []).forEach(q => {
          const canonicalId = q.bankQuestionId || q.id;
          if (suppressedIds.has(canonicalId) || byId.has(canonicalId) || byId.has(q.id)) return;
          byId.set(q.id, {
            ...q,
            examId: ex.id,
            programId: ex.programId,
            courseId: ex.courseId,
            classLevel: ex.classLevel,
            subject: ex.subject,
            examTitle: ex.titleBn || ex.title
          });
        });
      });

    return Array.from(byId.values());
  }

  function getOrInitPracticeState(studentId: string): StudentPracticeState {
    db.practiceStates = Array.isArray(db.practiceStates) ? db.practiceStates : [];
    let state = db.practiceStates.find(s => s.studentId === studentId);
    if (!state) {
      state = {
        studentId,
        bookmarkedQuestionIds: [],
        mistakeQuestionIds: [],
        mistakeStats: {},
        history: []
      };
      db.practiceStates.push(state);
    }
    if (!state.mistakeStats) state.mistakeStats = {};
    return state;
  }

  function evaluatePracticeAnswer(q: PracticeQuestionItem, answer: unknown): { isCorrect: boolean; correctAnswerLabel: string } {
    let isCorrect = false;
    let correctAnswerLabel = '';
    if (q.type === 'mcq') {
      isCorrect = answer === q.correctOptionId;
      const opt = q.options?.find(o => o.id === q.correctOptionId);
      correctAnswerLabel = opt ? opt.textBn || opt.text : q.correctOptionId || '';
    } else if (q.type === 'multiple_select') {
      const expected = [...(q.correctOptionIds || [])].sort();
      const actual = Array.isArray(answer) ? [...answer].map(String).sort() : [];
      isCorrect =
        expected.length > 0 &&
        expected.length === actual.length &&
        expected.every((v, idx) => v === actual[idx]);
      correctAnswerLabel = (q.options || [])
        .filter(o => expected.includes(o.id))
        .map(o => o.textBn || o.text)
        .join(', ');
    } else if (q.type === 'numerical') {
      const diff = Math.abs(Number(answer) - Number(q.numericalAnswer));
      isCorrect = !Number.isNaN(diff) && diff <= (q.tolerance ?? 0.1);
      correctAnswerLabel = String(q.numericalAnswer ?? '');
    } else if (q.type === 'true_false') {
      isCorrect = answer === q.trueFalseAnswer;
      correctAnswerLabel = q.trueFalseAnswer ? 'True' : 'False';
    } else if (q.type === 'short_answer') {
      if (q.acceptableAnswers && q.acceptableAnswers.length > 0) {
        const norm = String(answer).trim().toLowerCase();
        isCorrect = q.acceptableAnswers.some(a => norm.includes(a.trim().toLowerCase()));
        correctAnswerLabel = q.acceptableAnswers[0];
      } else {
        isCorrect = String(answer).trim().length >= 3;
        correctAnswerLabel = 'Conceptual response checked';
      }
    }
    return { isCorrect, correctAnswerLabel };
  }

  app.get('/api/practice/questions', (req: AuthedRequest, res) => {
    const { programId, classLevel, subject, chapter, topic, difficulty, type, examId, search } = req.query;
    const isStaff = req.authUser && (isAdminRole(req.authUser.role) || req.authUser.role === 'teacher');
    const items = getPracticeBank(req.authUser).filter(q => {
      if (programId && programId !== 'all' && q.programId !== String(programId)) return false;
      if (classLevel && classLevel !== 'all' && !q.classLevel.toLowerCase().includes(String(classLevel).toLowerCase())) return false;
      if (subject && subject !== 'all' && !q.subject.toLowerCase().includes(String(subject).toLowerCase())) return false;
      if (chapter && chapter !== 'all') {
        const ch = (q.chapter || q.topic || '').toLowerCase();
        if (!ch.includes(String(chapter).toLowerCase())) return false;
      }
      if (topic && topic !== 'all' && !q.topic.toLowerCase().includes(String(topic).toLowerCase())) return false;
      if (difficulty && difficulty !== 'all' && q.difficulty !== String(difficulty)) return false;
      if (type && type !== 'all' && q.type !== String(type)) return false;
      if (examId && examId !== 'all' && q.examId !== String(examId)) return false;
      if (search) {
        const s = String(search).toLowerCase();
        const hit =
          q.questionText.toLowerCase().includes(s) ||
          (q.questionTextBn || '').toLowerCase().includes(s) ||
          q.topic.toLowerCase().includes(s) ||
          (q.chapter || '').toLowerCase().includes(s) ||
          q.subject.toLowerCase().includes(s);
        if (!hit) return false;
      }
      return true;
    });

    res.json(
      items.map(q =>
        isStaff
          ? q
          : {
              ...q,
              correctOptionId: undefined,
              correctOptionIds: undefined,
              numericalAnswer: undefined,
              trueFalseAnswer: undefined,
              acceptableAnswers: undefined,
              explanationBn: '',
              explanationEn: '',
              solutionBn: undefined,
              solutionEn: undefined
            }
      )
    );
  });

  app.post('/api/practice/generate', requireAuth, (req: AuthedRequest, res) => {
    const { programId, subject, chapter, topic, difficulty, type, count, mode } = req.body as {
      programId?: string;
      subject?: string;
      chapter?: string;
      topic?: string;
      difficulty?: string;
      type?: string;
      count?: number;
      mode?: PracticeMode;
    };
    const state = getOrInitPracticeState(req.authUser!.id);
    const bank = getPracticeBank(req.authUser);

    let pool = bank.filter(q => {
      if (mode === 'mistake' && !state.mistakeQuestionIds.includes(q.id)) return false;
      if (mode === 'bookmarked' && !state.bookmarkedQuestionIds.includes(q.id)) return false;
      if (mode === 'revision' && !state.bookmarkedQuestionIds.includes(q.id) && !state.mistakeQuestionIds.includes(q.id)) return false;
      if (programId && programId !== 'all' && q.programId !== programId) return false;
      if (subject && subject !== 'all' && !q.subject.toLowerCase().includes(subject.toLowerCase())) return false;
      if (chapter && chapter !== 'all' && !(q.chapter || q.topic).toLowerCase().includes(chapter.toLowerCase())) return false;
      if (topic && topic !== 'all' && !q.topic.toLowerCase().includes(topic.toLowerCase())) return false;
      if (difficulty && difficulty !== 'all' && q.difficulty !== difficulty) return false;
      if (type && type !== 'all' && q.type !== type) return false;
      return true;
    });

    const requestedCount = Math.max(1, Math.min(50, Number(count || 10)));
    pool = [...pool].sort(() => Math.random() - 0.5).slice(0, requestedCount);

    res.json({
      success: true,
      mode: mode || 'practice',
      questions: pool.map(q => ({
        ...q,
        correctOptionId: undefined,
        correctOptionIds: undefined,
        numericalAnswer: undefined,
        trueFalseAnswer: undefined,
        acceptableAnswers: undefined,
        explanationBn: '',
        explanationEn: '',
        solutionBn: undefined,
        solutionEn: undefined
      }))
    });
  });

  app.get('/api/practice/state', requireAuth, (req: AuthedRequest, res) => {
    const state = getOrInitPracticeState(req.authUser!.id);
    res.json(state);
  });

  app.post('/api/practice/bookmark', requireAuth, (req: AuthedRequest, res) => {
    const questionId = String(req.body?.questionId || '');
    if (!questionId) {
      res.status(400).json({ error: 'questionId is required.' });
      return;
    }
    const state = getOrInitPracticeState(req.authUser!.id);
    if (state.bookmarkedQuestionIds.includes(questionId)) {
      state.bookmarkedQuestionIds = state.bookmarkedQuestionIds.filter(id => id !== questionId);
    } else {
      state.bookmarkedQuestionIds.unshift(questionId);
    }
    saveDatabase(db);
    res.json({ success: true, state });
  });

  app.post('/api/practice/explanation-viewed', requireAuth, (req: AuthedRequest, res) => {
    const questionId = String(req.body?.questionId || '');
    if (!questionId) {
      res.status(400).json({ error: 'questionId is required.' });
      return;
    }
    const state = getOrInitPracticeState(req.authUser!.id);
    state.mistakeStats = state.mistakeStats || {};
    const prev = state.mistakeStats[questionId] || { attempts: 0, wrongCount: 0, lastAttemptedAt: new Date().toISOString() };
    state.mistakeStats[questionId] = { ...prev, explanationViewed: true };
    const latestHist = state.history.find(h => h.questionId === questionId);
    if (latestHist) latestHist.explanationViewed = true;
    saveDatabase(db);
    res.json({ success: true, state });
  });

  app.post('/api/practice/check', requireAuth, (req: AuthedRequest, res) => {
    const { questionId, answer, mode, timeSpentSeconds, explanationViewed } = req.body || {};
    const bank = getPracticeBank(req.authUser);
    const q = bank.find(item => item.id === questionId);
    if (!q) {
      res.status(404).json({ error: 'Practice question not found.' });
      return;
    }
    if (answer === undefined || answer === null || answer === '' || (Array.isArray(answer) && answer.length === 0)) {
      res.status(400).json({ error: 'Please provide an answer before checking.' });
      return;
    }

    const { isCorrect, correctAnswerLabel } = evaluatePracticeAnswer(q, answer);
    const nowIso = new Date().toISOString();
    const state = getOrInitPracticeState(req.authUser!.id);
    state.mistakeStats = state.mistakeStats || {};
    const prevStat = state.mistakeStats[q.id] || { attempts: 0, wrongCount: 0, lastAttemptedAt: nowIso };
    state.mistakeStats[q.id] = {
      attempts: prevStat.attempts + 1,
      wrongCount: isCorrect ? prevStat.wrongCount : prevStat.wrongCount + 1,
      lastAttemptedAt: nowIso,
      explanationViewed: Boolean(explanationViewed || prevStat.explanationViewed),
      lastTimeSpentSeconds: timeSpentSeconds ? Number(timeSpentSeconds) : prevStat.lastTimeSpentSeconds
    };

    if (isCorrect) {
      state.mistakeQuestionIds = state.mistakeQuestionIds.filter(id => id !== q.id);
    } else if (!state.mistakeQuestionIds.includes(q.id)) {
      state.mistakeQuestionIds.unshift(q.id);
    }
    state.history = [
      {
        id: 'ph-' + Date.now(),
        questionId: q.id,
        questionVersion: q.version || 1,
        questionText: q.questionTextBn || q.questionText,
        topic: q.topic,
        subject: q.subject,
        difficulty: q.difficulty,
        isCorrect,
        givenAnswer: answer,
        mode: mode || 'practice',
        timeSpentSeconds: timeSpentSeconds ? Number(timeSpentSeconds) : undefined,
        explanationViewed: Boolean(explanationViewed),
        attemptedAt: nowIso
      },
      ...state.history
    ].slice(0, 150);

    emitLearningEvent({
      studentId: req.authUser!.id,
      eventType: 'PRACTICE_COMPLETED',
      courseId: q.courseId,
      programId: q.programId,
      title: `${q.topic} (${isCorrect ? 'Correct' : 'Incorrect'})`,
      metadata: { questionId: q.id, isCorrect, topic: q.topic },
      createdAt: nowIso
    });
    saveDatabase(db);
    res.json({
      success: true,
      isCorrect,
      correctAnswerLabel,
      explanationBn: q.explanationBn,
      explanationEn: q.explanationEn,
      solutionBn: q.solutionBn,
      solutionEn: q.solutionEn,
      state
    });
  });

  app.post('/api/practice/submit-set', requireAuth, (req: AuthedRequest, res) => {
    const { answers, mode, timeSpentSeconds } = req.body as {
      answers: Record<string, string | number | boolean | string[]>;
      mode?: PracticeMode;
      timeSpentSeconds?: number;
    };
    const bank = getPracticeBank(req.authUser);
    const state = getOrInitPracticeState(req.authUser!.id);
    state.mistakeStats = state.mistakeStats || {};
    const nowIso = new Date().toISOString();

    let correctCount = 0;
    let incorrectCount = 0;
    const results: {
      questionId: string;
      isCorrect: boolean;
      correctAnswerLabel: string;
      explanationBn: string;
      explanationEn: string;
      solutionBn?: string;
      solutionEn?: string;
    }[] = [];

    Object.entries(answers || {}).forEach(([qid, ans]) => {
      const q = bank.find(item => item.id === qid);
      if (!q) return;
      const isEmpty = ans === undefined || ans === null || ans === '' || (Array.isArray(ans) && ans.length === 0);
      if (isEmpty) return;

      const { isCorrect, correctAnswerLabel } = evaluatePracticeAnswer(q, ans);
      if (isCorrect) {
        correctCount++;
        state.mistakeQuestionIds = state.mistakeQuestionIds.filter(id => id !== q.id);
      } else {
        incorrectCount++;
        if (!state.mistakeQuestionIds.includes(q.id)) state.mistakeQuestionIds.unshift(q.id);
      }

      const prevStat = state.mistakeStats![q.id] || { attempts: 0, wrongCount: 0, lastAttemptedAt: nowIso };
      state.mistakeStats![q.id] = {
        attempts: prevStat.attempts + 1,
        wrongCount: isCorrect ? prevStat.wrongCount : prevStat.wrongCount + 1,
        lastAttemptedAt: nowIso,
        lastTimeSpentSeconds: timeSpentSeconds ? Math.round(Number(timeSpentSeconds) / Math.max(1, Object.keys(answers).length)) : undefined
      };

      state.history.unshift({
        id: 'ph-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
        questionId: q.id,
        questionVersion: q.version || 1,
        questionText: q.questionTextBn || q.questionText,
        topic: q.topic,
        subject: q.subject,
        difficulty: q.difficulty,
        isCorrect,
        givenAnswer: ans,
        mode: mode || 'test',
        timeSpentSeconds: timeSpentSeconds ? Number(timeSpentSeconds) : undefined,
        attemptedAt: nowIso
      });

      results.push({
        questionId: q.id,
        isCorrect,
        correctAnswerLabel,
        explanationBn: q.explanationBn,
        explanationEn: q.explanationEn,
        solutionBn: q.solutionBn,
        solutionEn: q.solutionEn
      });
    });

    state.history = state.history.slice(0, 150);
    emitLearningEvent({
      studentId: req.authUser!.id,
      eventType: 'PRACTICE_COMPLETED',
      title: `Practice Set (${correctCount}/${correctCount + incorrectCount})`,
      metadata: { correctCount, incorrectCount, totalAnswered: correctCount + incorrectCount, mode: mode || 'test' },
      createdAt: nowIso
    });
    saveDatabase(db);
    res.json({
      success: true,
      correctCount,
      incorrectCount,
      totalAnswered: correctCount + incorrectCount,
      results,
      state
    });
  });

  // Global Authorized Search (strictly omits draft/unpublished/archived/unauthorized private records)
  app.get('/api/student/search', (req: AuthedRequest, res) => {
    const rawQ = String(req.query.q || '').trim().toLowerCase();
    const empty: StudentSearchResults = {
      query: rawQ,
      programs: [],
      courses: [],
      chapters: [],
      lessons: [],
      videos: [],
      materials: [],
      exams: [],
      questions: [],
      announcements: []
    };
    if (!rawQ) {
      res.json(empty);
      return;
    }
    const caller = req.authUser;
    const isStaff = Boolean(caller && (isAdminRole(caller.role) || caller.role === 'teacher'));
    const expandedQueries = expandBilingualSearchQueries(rawQ, db.terminologyGlossary || []);
    const matchesExpanded = (...fields: (string | undefined | null)[]) => {
      const hay = fields.filter(Boolean).join(' ').toLowerCase();
      if (!hay) return false;
      return expandedQueries.some(qVariant => {
        const toks = qVariant.split(/\s+/).filter(Boolean);
        return toks.length > 0 && toks.every(tok => hay.includes(tok));
      });
    };

    const matchedPrograms = db.programs
      .filter(
        p =>
          p.active &&
          !p.archived &&
          p.displayOnWebsite !== false &&
          matchesExpanded(p.name, p.nameBn, p.subject, p.description, p.descriptionBn)
      )
      .slice(0, 8)
      .map(p => ({
        id: p.id,
        code: p.code,
        slug: p.slug || slugifyTitle(p.code),
        name: p.name,
        nameBn: p.nameBn,
        subject: p.subject || 'Physics'
      }));

    const publishedCourses = db.courses.filter(c => {
      const pubStatus = c.publicationStatus || (c.archived ? 'archived' : c.published === false ? 'unpublished' : 'published');
      return !c.archived && c.published !== false && pubStatus === 'published';
    });

    const courses: StudentSearchResults['courses'] = [];
    const chapters: StudentSearchResults['chapters'] = [];
    const lessons: StudentSearchResults['lessons'] = [];

    publishedCourses.forEach(c => {
      const enrolled =
        isStaff ||
        Boolean(c.isFree || c.price === 0) ||
        hasActiveCourseAccess(caller, { courseId: c.id });
      const courseMatch = matchesExpanded(c.title, c.titleBn, c.subject, c.description, c.descriptionBn);
      if (courseMatch) {
        courses.push({
          id: c.id,
          slug: c.slug || slugifyTitle(c.title || c.id),
          title: c.title,
          titleBn: c.titleBn,
          subject: c.subject || 'Physics',
          programId: c.programId,
          enrolled
        });
      }

      (c.syllabus || [])
        .filter(ch => !ch.publicationStatus || ch.publicationStatus === 'published')
        .forEach(ch => {
          if (matchesExpanded(ch.title, ch.titleBn)) {
            chapters.push({
              id: ch.id,
              courseId: c.id,
              courseTitle: c.titleBn || c.title,
              title: ch.title,
              titleBn: ch.titleBn
            });
          }
          (ch.lessons || [])
            .filter(l => !l.publicationStatus || l.publicationStatus === 'published')
            .forEach(l => {
              if (matchesExpanded(l.title, l.titleBn, l.description)) {
                lessons.push({
                  id: l.id,
                  courseId: c.id,
                  courseTitle: c.titleBn || c.title,
                  chapterTitle: ch.titleBn || ch.title,
                  title: l.title,
                  titleBn: l.titleBn,
                  duration: l.duration,
                  unlocked: enrolled || Boolean(l.isFreePreview)
                });
              }
            });
        });
    });

    const videos = db.recordedClasses
      .filter(r => {
        const accessible =
          isStaff ||
          Boolean(r.isFreePreview) ||
          r.accessRule === 'public' ||
          r.accessRule === 'preview' ||
          (!r.courseId && !r.batchId) ||
          hasActiveCourseAccess(caller, { courseId: r.courseId, batchId: r.batchId, programId: r.programId });
        if (!accessible) return false;
        return matchesExpanded(r.title, r.titleBn, r.chapter, r.chapterBn, r.subject, r.description);
      })
      .slice(0, 12)
      .map(r => ({
        id: r.id,
        title: r.title,
        titleBn: r.titleBn,
        subject: r.subject,
        chapter: r.chapterBn || r.chapter,
        durationMinutes: r.durationMinutes,
        courseId: r.courseId
      }));

    const materials = db.studyMaterials
      .filter(m => {
        if (!canAccessStudyMaterial(caller, m)) return false;
        return matchesExpanded(m.title, m.titleBn, m.chapter, m.chapterBn, m.subject, m.description, m.descriptionBn);
      })
      .slice(0, 12)
      .map(m => ({
        id: m.id,
        title: m.title,
        titleBn: m.titleBn,
        subject: m.subject,
        chapter: m.chapterBn || m.chapter,
        category: m.category,
        fileSize: m.fileSize
      }));

    const exams = caller
      ? db.exams
          .filter(ex => {
            if (ex.archived) return false;
            if (!isStaff && !studentCanAccessExam(caller, ex)) return false;
            return matchesExpanded(
              ex.title,
              ex.titleBn,
              ex.subject,
              (ex.instructionsEn || []).join(' '),
              (ex.instructionsBn || []).join(' ')
            );
          })
          .slice(0, 10)
          .map(ex => ({
            id: ex.id,
            title: ex.title,
            titleBn: ex.titleBn,
            subject: ex.subject,
            durationMinutes: ex.durationMinutes,
            totalMarks: ex.totalMarks
          }))
      : [];

    const questions = caller
      ? getPracticeBank(caller)
          .filter(q =>
            matchesExpanded(q.questionText, q.questionTextBn, q.topic, q.subject, q.explanationEn, q.explanationBn)
          )
          .slice(0, 12)
          .map(q => ({
            id: q.id,
            examId: q.examId || '',
            questionText: q.questionText,
            questionTextBn: q.questionTextBn,
            topic: q.topic,
            subject: q.subject,
            difficulty: q.difficulty
          }))
      : [];

    const announcements = getUserNotificationsEnriched(db, caller, {
      teacherScope: caller?.role === 'teacher' ? getTeacherAuthorizedScope(caller) : undefined
    })
      .items.filter(n => matchesExpanded(n.title, n.titleBn, n.message, n.messageBn))
      .slice(0, 8)
      .map(n => ({
        id: n.id,
        title: n.title,
        titleBn: n.titleBn,
        type: n.type,
        createdAt: n.createdAt
      }));

    const toolkitSearch = searchToolkitItems(db, caller, { q: rawQ });

    // Step 15: Public published CMS Pages, published FAQs, and public Faculty matches
    runCmsScheduler(db);
    const matchedPages = (db.cmsPages || [])
      .filter(p => p.status === 'published' && matchesExpanded(p.title, p.titleBn, p.excerpt, p.excerptBn, p.slug))
      .slice(0, 8)
      .map(p => ({
        id: p.id,
        slug: p.slug,
        title: p.title,
        titleBn: p.titleBn,
        excerpt: p.excerpt
      }));

    const matchedFaqs = (db.appSettings?.websiteCms?.faqs || [])
      .filter(f => f.published !== false && matchesExpanded(f.question, f.questionBn, f.answer, f.answerBn, f.category))
      .slice(0, 8)
      .map(f => ({
        id: f.id,
        question: f.question,
        questionBn: f.questionBn,
        category: f.category
      }));

    const matchedFaculty = buildPublicFacultyList(db)
      .filter(f => matchesExpanded(f.name, f.designation, f.designationBn, f.qualification, f.bio, ...(f.subjects || [])))
      .slice(0, 6)
      .map(f => ({
        id: f.id,
        name: f.name,
        designation: f.designation,
        qualification: f.qualification
      }));

    res.json({
      query: rawQ,
      programs: matchedPrograms,
      courses: courses.slice(0, 10),
      chapters: chapters.slice(0, 10),
      lessons: lessons.slice(0, 15),
      videos,
      materials,
      exams,
      questions,
      announcements,
      toolkit: toolkitSearch.results.slice(0, 12).map(tk => ({
        id: tk.id,
        itemType: tk.itemType,
        title: tk.title,
        titleBn: tk.titleBn,
        subject: tk.subject,
        chapter: tk.chapter,
        subtitle: tk.subtitle
      })),
      pages: matchedPages,
      faqs: matchedFaqs,
      faculty: matchedFaculty
    });
  });

  // ── STEP 10: CENTRALIZED COURSE PROGRESS & ANALYTICS APIs ──────────────────────────────────────────

  app.get('/api/courses/:id/progress', requireAuth, (req: AuthedRequest, res) => {
    const course = db.courses.find(c => c.id === req.params.id && !c.archived);
    if (!course) {
      res.status(404).json({ error: 'Course not found' });
      return;
    }
    const caller = req.authUser!;
    let targetStudentId = caller.id;
    const requestedStudentId = req.query.studentId ? String(req.query.studentId) : '';
    if (requestedStudentId && requestedStudentId !== caller.id) {
      if (isAdminRole(caller.role)) {
        targetStudentId = requestedStudentId;
      } else if (caller.role === 'teacher') {
        const st = db.users.find(u => u.id === requestedStudentId && u.role === 'student');
        if (!st || !canTeacherAccessStudent(caller, st)) {
          res.status(403).json({ error: 'Forbidden: student is outside your assigned teaching scope.' });
          return;
        }
        targetStudentId = requestedStudentId;
      } else {
        res.status(403).json({ error: 'Forbidden: cannot read another student course progress.' });
        return;
      }
    } else if (caller.role === 'student') {
      const hasPreview = (course.syllabus || []).some(ch => ch.lessons?.some(l => l.isFreePreview));
      if (!course.isFree && course.price > 0 && !hasPreview && !hasActiveCourseAccess(caller, { courseId: course.id, programId: course.programId })) {
        res.status(403).json({ error: 'Course access required to inspect full progress.' });
        return;
      }
    }

    const progress = db.studentProgress.find(p => p.studentId === targetStudentId);
    res.json(computeCourseProgressBreakdown(targetStudentId, course, progress));
  });

  app.get('/api/analytics/student/me', requireAuth, (req: AuthedRequest, res) => {
    const rangeInfo = validateAndResolveDateRange(req.query as Record<string, unknown>);
    if (!rangeInfo.valid) {
      res.status(400).json({ error: rangeInfo.error });
      return;
    }
    const report = buildStudentMyProgressReport(req.authUser!, {
      programId: req.query.programId ? String(req.query.programId) : undefined,
      courseId: req.query.courseId ? String(req.query.courseId) : undefined,
      subject: req.query.subject ? String(req.query.subject) : undefined,
      batchId: req.query.batchId ? String(req.query.batchId) : undefined,
      rangeInfo
    });
    res.json(report);
  });

  app.get('/api/analytics/student/:studentId', requireAuth, (req: AuthedRequest, res) => {
    const caller = req.authUser!;
    const targetId = req.params.studentId;
    if (caller.id !== targetId && !isAdminRole(caller.role)) {
      if (caller.role === 'teacher') {
        const targetStudent = db.users.find(u => u.id === targetId && u.role === 'student');
        if (!targetStudent || !canTeacherAccessStudent(caller, targetStudent)) {
          res.status(403).json({ error: 'Forbidden: student is outside your assigned teaching scope.' });
          return;
        }
      } else {
        res.status(403).json({ error: 'Forbidden: students cannot inspect another student progress.' });
        return;
      }
    }
    const targetUser = db.users.find(u => u.id === targetId);
    if (!targetUser) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    const rangeInfo = validateAndResolveDateRange(req.query as Record<string, unknown>);
    if (!rangeInfo.valid) {
      res.status(400).json({ error: rangeInfo.error });
      return;
    }
    const report = buildStudentMyProgressReport(targetUser, {
      programId: req.query.programId ? String(req.query.programId) : undefined,
      courseId: req.query.courseId ? String(req.query.courseId) : undefined,
      subject: req.query.subject ? String(req.query.subject) : undefined,
      batchId: req.query.batchId ? String(req.query.batchId) : undefined,
      rangeInfo
    });
    res.json(report);
  });

  app.get('/api/analytics/teacher', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    const caller = req.authUser!;
    if (
      !isAdminRole(caller.role) &&
      !userHasPermission(caller, 'view_permitted_student_performance') &&
      !userHasPermission(caller, 'grading') &&
      !userHasPermission(caller, 'view_assigned_batches')
    ) {
      res.status(403).json({ error: 'Forbidden: insufficient teacher analytics permissions.' });
      return;
    }
    const batchId = req.query.batchId ? String(req.query.batchId) : undefined;
    if (!isAdminRole(caller.role) && batchId && batchId !== 'all') {
      const scope = getTeacherAuthorizedScope(caller);
      if (!scope.batchIds.has(batchId)) {
        res.status(403).json({ error: 'Forbidden: requested batch is outside your teaching assignment.' });
        return;
      }
    }
    const rangeInfo = validateAndResolveDateRange(req.query as Record<string, unknown>);
    if (!rangeInfo.valid) {
      res.status(400).json({ error: rangeInfo.error });
      return;
    }
    const report = buildTeacherAnalyticsReport(caller, {
      programId: req.query.programId ? String(req.query.programId) : undefined,
      courseId: req.query.courseId ? String(req.query.courseId) : undefined,
      batchId,
      activityFilter: req.query.activityFilter ? String(req.query.activityFilter) : undefined,
      search: req.query.search ? String(req.query.search) : undefined,
      rangeInfo
    });
    res.json(report);
  });

  app.get('/api/analytics/admin', requireAdmin, (req: AuthedRequest, res) => {
    const caller = req.authUser!;
    if (
      !userHasPermission(caller, 'academic_structure') &&
      !userHasPermission(caller, 'student_database') &&
      !userHasPermission(caller, 'financial_reports') &&
      !userHasPermission(caller, 'security_config')
    ) {
      res.status(403).json({ error: 'Forbidden: missing admin analytics permission.' });
      return;
    }
    const rangeInfo = validateAndResolveDateRange(req.query as Record<string, unknown>);
    if (!rangeInfo.valid) {
      res.status(400).json({ error: rangeInfo.error });
      return;
    }
    const report = buildAdminAnalyticsReport(caller, {
      programId: req.query.programId ? String(req.query.programId) : undefined,
      boardId: req.query.boardId ? String(req.query.boardId) : undefined,
      mediumId: req.query.mediumId ? String(req.query.mediumId) : undefined,
      classId: req.query.classId ? String(req.query.classId) : undefined,
      subject: req.query.subject ? String(req.query.subject) : undefined,
      courseId: req.query.courseId ? String(req.query.courseId) : undefined,
      batchId: req.query.batchId ? String(req.query.batchId) : undefined,
      teacherId: req.query.teacherId ? String(req.query.teacherId) : undefined,
      examId: req.query.examId ? String(req.query.examId) : undefined,
      search: req.query.search ? String(req.query.search) : undefined,
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 25,
      rangeInfo
    });
    res.json(report);
  });

  app.get('/api/analytics/export', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    const caller = req.authUser!;
    const scopeParam = req.query.scope === 'admin' ? 'admin' : 'teacher';
    if (scopeParam === 'admin') {
      if (!isAdminRole(caller.role)) {
        res.status(403).json({ error: 'Forbidden: admin analytics export requires admin role.' });
        return;
      }
      if (
        !userHasPermission(caller, 'academic_structure') &&
        !userHasPermission(caller, 'student_database') &&
        !userHasPermission(caller, 'financial_reports') &&
        !userHasPermission(caller, 'security_config')
      ) {
        res.status(403).json({ error: 'Forbidden: missing admin analytics export permission.' });
        return;
      }
    } else if (
      !isAdminRole(caller.role) &&
      !userHasPermission(caller, 'view_permitted_student_performance') &&
      !userHasPermission(caller, 'grading') &&
      !userHasPermission(caller, 'view_assigned_batches')
    ) {
      res.status(403).json({ error: 'Forbidden: insufficient teacher analytics export permissions.' });
      return;
    }

    const batchId = req.query.batchId ? String(req.query.batchId) : undefined;
    if (scopeParam === 'teacher' && !isAdminRole(caller.role) && batchId && batchId !== 'all') {
      const tScope = getTeacherAuthorizedScope(caller);
      if (!tScope.batchIds.has(batchId)) {
        res.status(403).json({ error: 'Forbidden: requested batch is outside your teaching assignment.' });
        return;
      }
    }

    const rangeInfo = validateAndResolveDateRange(req.query as Record<string, unknown>);
    if (!rangeInfo.valid) {
      res.status(400).json({ error: rangeInfo.error });
      return;
    }

    let lines: string[] = [];
    let rowCount = 0;

    if (scopeParam === 'admin') {
      const report = buildAdminAnalyticsReport(caller, {
        programId: req.query.programId ? String(req.query.programId) : undefined,
        boardId: req.query.boardId ? String(req.query.boardId) : undefined,
        mediumId: req.query.mediumId ? String(req.query.mediumId) : undefined,
        classId: req.query.classId ? String(req.query.classId) : undefined,
        subject: req.query.subject ? String(req.query.subject) : undefined,
        courseId: req.query.courseId ? String(req.query.courseId) : undefined,
        batchId,
        teacherId: req.query.teacherId ? String(req.query.teacherId) : undefined,
        examId: req.query.examId ? String(req.query.examId) : undefined,
        search: req.query.search ? String(req.query.search) : undefined,
        page: 1,
        limit: 100,
        rangeInfo
      });
      const headers = [
        'Student ID',
        'Student Name',
        'Email',
        'Program',
        'Batch',
        'Enrolled Courses',
        'Avg Course Progress %',
        'Published Exam Avg %',
        'Exams Taken',
        'Assignments Submitted',
        'Attendance Rate %',
        'Practice Attempts',
        'Activity State',
        'Last Active'
      ];
      lines.push(headers.map(csvCell).join(','));
      report.studentRows.items.forEach(r => {
        rowCount++;
        lines.push(
          [
            r.studentId,
            r.studentName,
            r.email,
            r.programName || '—',
            r.batchName || '—',
            r.enrolledCoursesCount,
            `${r.avgCourseProgressPct}%`,
            r.avgExamScorePct === null ? 'Not available' : `${r.avgExamScorePct}%`,
            r.examsTakenCount,
            r.assignmentsSubmittedCount,
            r.attendanceRatePct === null ? 'Not available' : `${r.attendanceRatePct}%`,
            r.practiceAttemptsCount,
            r.statusLabel,
            r.lastActiveAt || '—'
          ]
            .map(csvCell)
            .join(',')
        );
      });
    } else {
      const report = buildTeacherAnalyticsReport(caller, {
        programId: req.query.programId ? String(req.query.programId) : undefined,
        courseId: req.query.courseId ? String(req.query.courseId) : undefined,
        batchId,
        activityFilter: req.query.activityFilter ? String(req.query.activityFilter) : undefined,
        search: req.query.search ? String(req.query.search) : undefined,
        rangeInfo
      });
      const headers = [
        'Student ID',
        'Student Name',
        'Batch',
        'Completed Lessons',
        'Total Lessons',
        'Course Progress %',
        'Published Exam Avg %',
        'Assignments Submitted',
        'Assignments Total',
        'Attendance Rate %',
        'Practice Accuracy %',
        'Activity State',
        'Last Activity'
      ];
      lines.push(headers.map(csvCell).join(','));
      report.students.forEach(s => {
        rowCount++;
        lines.push(
          [
            s.studentId,
            s.studentName,
            s.batchName || '—',
            s.completedLessons,
            s.totalLessons,
            `${s.courseProgressPercent}%`,
            s.avgExamScore === null ? 'Not available' : `${s.avgExamScore}%`,
            s.assignmentsSubmitted,
            s.assignmentsTotal,
            s.attendanceRate === null ? 'Not available' : `${s.attendanceRate}%`,
            s.practiceAccuracyPct === null ? 'No practice data yet' : `${s.practiceAccuracyPct}%`,
            s.activityState,
            s.lastActivityAt || '—'
          ]
            .map(csvCell)
            .join(',')
        );
      });
    }

    addAuditLog({
      req,
      action: 'ANALYTICS_REPORT_EXPORTED',
      entity: 'AnalyticsReport',
      targetId: scopeParam,
      details: `Exported ${scopeParam} analytics CSV (${rowCount} rows, range=${rangeInfo.range}, tz=${rangeInfo.timezone})`
    });
    saveDatabase(db);

    const filename = `physics-forward-${scopeParam}-analytics-${new Date().toISOString().split('T')[0]}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send('\uFEFF' + lines.join('\r\n'));
  });

  // ── STEP 14: CENTRALIZED MULTILINGUAL & LOCALIZATION CMS APIs ──────────────────────────────────────

  app.get('/api/localization/bundle', (req: AuthedRequest, res) => {
    const requestedLang = req.query.lang ? String(req.query.lang).trim().toLowerCase() : undefined;
    res.json(getLocalizationBundleForRequest(db, req.authUser, requestedLang));
  });

  app.post('/api/localization/preference', (req: AuthedRequest, res) => {
    const { preferredLanguage, fallbackLanguage, sourcePortal } = req.body || {};
    const activeCodes = new Set((db.localizationLanguages || []).filter(l => l.active).map(l => l.code));
    if (typeof preferredLanguage !== 'string' || !activeCodes.has(preferredLanguage)) {
      res.status(400).json({ error: `Unsupported or inactive language code: ${String(preferredLanguage || '')}` });
      return;
    }
    const nowIso = new Date().toISOString();
    if (req.authUser) {
      req.authUser.preferredLanguage = preferredLanguage;
      if (typeof fallbackLanguage === 'string' && activeCodes.has(fallbackLanguage)) {
        req.authUser.fallbackLanguage = fallbackLanguage;
      }
      req.authUser.languageUpdatedAt = nowIso;
      addAuditLog({
        req,
        action: 'USER_LANGUAGE_PREFERENCE_UPDATED',
        entity: 'User',
        targetId: req.authUser.id,
        newValueSummary: preferredLanguage,
        details: `Language preference updated to "${preferredLanguage}" via ${sourcePortal || 'web'}`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'users');
      broadcastEvent('updated', 'localization');
    }
    res.json({
      success: true,
      preferredLanguage,
      fallbackLanguage:
        typeof fallbackLanguage === 'string' && activeCodes.has(fallbackLanguage)
          ? fallbackLanguage
          : db.localizationConfig?.fallbackLanguage || 'en',
      languageUpdatedAt: nowIso,
      authenticated: Boolean(req.authUser)
    });
  });

  app.get(
    '/api/admin/localization/dashboard',
    requirePermission('content_manage', 'system_settings', 'cms_publish'),
    (_req: AuthedRequest, res) => {
      res.json({
        config: db.localizationConfig,
        languages: db.localizationLanguages,
        uiRecords: db.uiTranslations,
        contentTranslations: db.contentTranslations,
        versions: (db.contentTranslationVersions || []).slice(0, 120),
        glossary: db.terminologyGlossary,
        coverage: computeLocalizationCoverage(db)
      });
    }
  );

  app.post(
    '/api/admin/localization/config',
    requirePermission('content_manage', 'system_settings', 'cms_publish'),
    (req: AuthedRequest, res) => {
      const { defaultLanguage, fallbackLanguage, allowContentFallback, autoDetectGuestLocale, firstLaunchPromptEnabled } =
        req.body || {};
      const activeCodes = new Set((db.localizationLanguages || []).filter(l => l.active).map(l => l.code));
      if (defaultLanguage && !activeCodes.has(String(defaultLanguage))) {
        res.status(400).json({ error: `Default language "${defaultLanguage}" must be an active language.` });
        return;
      }
      if (fallbackLanguage && !activeCodes.has(String(fallbackLanguage))) {
        res.status(400).json({ error: `Fallback language "${fallbackLanguage}" must be an active language.` });
        return;
      }
      const nowIso = new Date().toISOString();
      db.localizationConfig = {
        ...db.localizationConfig,
        ...(defaultLanguage ? { defaultLanguage: String(defaultLanguage) } : {}),
        ...(fallbackLanguage ? { fallbackLanguage: String(fallbackLanguage) } : {}),
        ...(typeof allowContentFallback === 'boolean' ? { allowContentFallback } : {}),
        ...(typeof autoDetectGuestLocale === 'boolean' ? { autoDetectGuestLocale } : {}),
        ...(typeof firstLaunchPromptEnabled === 'boolean' ? { firstLaunchPromptEnabled } : {}),
        updatedAt: nowIso,
        updatedBy: req.authUser?.name
      };
      db.localizationLanguages = (db.localizationLanguages || []).map(l => ({
        ...l,
        isDefault: l.code === db.localizationConfig.defaultLanguage,
        isFallback: l.code === db.localizationConfig.fallbackLanguage
      }));
      db.appSettings = {
        ...db.appSettings,
        defaultLanguage: db.localizationConfig.defaultLanguage,
        fallbackLanguage: db.localizationConfig.fallbackLanguage
      };
      addAuditLog({
        req,
        action: 'LOCALIZATION_CONFIG_UPDATED',
        entity: 'LocalizationSystemConfig',
        targetId: 'localization-config',
        newValueSummary: `${db.localizationConfig.defaultLanguage}/${db.localizationConfig.fallbackLanguage}`,
        details: `Updated default=${db.localizationConfig.defaultLanguage}, fallback=${db.localizationConfig.fallbackLanguage}, contentFallback=${db.localizationConfig.allowContentFallback}`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'localization');
      broadcastEvent('updated', 'settings');
      res.json({ success: true, config: db.localizationConfig, languages: db.localizationLanguages });
    }
  );

  app.post(
    '/api/admin/localization/languages',
    requirePermission('system_settings', 'cms_publish', 'content_manage'),
    (req: AuthedRequest, res) => {
      const { code, name, nativeName, locale, direction, active, displayOrder } = req.body || {};
      const cleanCode = sanitizeTranslationText(String(code || '')).toLowerCase();
      if (!/^[a-z]{2,8}(-[a-z0-9]{2,8})?$/i.test(cleanCode)) {
        res.status(400).json({ error: 'Invalid ISO language code.' });
        return;
      }
      if (!name || !nativeName) {
        res.status(400).json({ error: 'Language name and nativeName are required.' });
        return;
      }
      const nowIso = new Date().toISOString();
      const idx = (db.localizationLanguages || []).findIndex(l => l.code === cleanCode);
      if (idx !== -1) {
        db.localizationLanguages[idx] = {
          ...db.localizationLanguages[idx],
          name: sanitizeTranslationText(String(name)),
          nativeName: sanitizeTranslationText(String(nativeName)),
          locale: sanitizeTranslationText(String(locale || cleanCode)),
          direction: direction === 'rtl' ? 'rtl' : 'ltr',
          active: typeof active === 'boolean' ? active : db.localizationLanguages[idx].active,
          displayOrder: Number(displayOrder) || db.localizationLanguages[idx].displayOrder,
          updatedAt: nowIso,
          updatedBy: req.authUser?.name
        };
      } else {
        db.localizationLanguages.push({
          id: `lang-${cleanCode}`,
          code: cleanCode,
          name: sanitizeTranslationText(String(name)),
          nativeName: sanitizeTranslationText(String(nativeName)),
          locale: sanitizeTranslationText(String(locale || cleanCode)),
          direction: direction === 'rtl' ? 'rtl' : 'ltr',
          active: typeof active === 'boolean' ? active : true,
          isDefault: false,
          isFallback: false,
          displayOrder: Number(displayOrder) || db.localizationLanguages.length + 1,
          updatedAt: nowIso,
          updatedBy: req.authUser?.name
        });
      }
      addAuditLog({
        req,
        action: 'LOCALIZATION_LANGUAGE_SAVED',
        entity: 'LocalizationLanguage',
        targetId: cleanCode,
        details: `Saved language ${cleanCode} (${name})`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'localization');
      res.json({ success: true, languages: db.localizationLanguages });
    }
  );

  app.post(
    '/api/admin/localization/languages/:code/toggle',
    requirePermission('system_settings', 'cms_publish', 'content_manage'),
    (req: AuthedRequest, res) => {
      const code = String(req.params.code || '').toLowerCase();
      const lang = (db.localizationLanguages || []).find(l => l.code === code);
      if (!lang) {
        res.status(404).json({ error: 'Language not found' });
        return;
      }
      const nextActive = typeof req.body?.active === 'boolean' ? req.body.active : !lang.active;
      if (!nextActive && (lang.isDefault || lang.isFallback)) {
        res.status(400).json({ error: 'Cannot disable the active default or fallback language.' });
        return;
      }
      lang.active = nextActive;
      lang.updatedAt = new Date().toISOString();
      lang.updatedBy = req.authUser?.name;
      addAuditLog({
        req,
        action: 'LOCALIZATION_LANGUAGE_TOGGLED',
        entity: 'LocalizationLanguage',
        targetId: code,
        newValueSummary: nextActive ? 'active' : 'disabled',
        details: `${nextActive ? 'Enabled' : 'Disabled'} language ${code}`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'localization');
      res.json({ success: true, language: lang, languages: db.localizationLanguages });
    }
  );

  app.post(
    '/api/admin/localization/ui-keys',
    requirePermission('content_manage', 'system_settings', 'cms_publish'),
    (req: AuthedRequest, res) => {
      const { key, namespace, values, statuses, description } = req.body || {};
      const cleanKey = sanitizeTranslationText(String(key || ''));
      if (!cleanKey || !cleanKey.includes('.')) {
        res.status(400).json({ error: 'UI translation key must use namespace.key format.' });
        return;
      }
      const incomingValues: Record<string, string> = {};
      if (values && typeof values === 'object') {
        for (const [langCode, rawVal] of Object.entries(values as Record<string, unknown>)) {
          if (typeof rawVal === 'string') {
            if (/<\s*script|javascript:|on\w+\s*=/i.test(rawVal)) {
              res.status(400).json({ error: `Unsafe script/HTML pattern detected in value for "${langCode}".` });
              return;
            }
            incomingValues[langCode] = sanitizeTranslationText(rawVal);
          }
        }
      }

      const existing = (db.uiTranslations || []).find(u => u.key === cleanKey);
      const sourceReference =
        incomingValues.en || existing?.values.en || incomingValues.bn || existing?.values.bn || '';
      const requiredVars =
        existing?.requiredVariables && existing.requiredVariables.length > 0
          ? existing.requiredVariables
          : extractTemplateVariables(sourceReference);

      for (const [langCode, val] of Object.entries(incomingValues)) {
        if (val && requiredVars.length > 0) {
          const check = validateTranslationPlaceholders(sourceReference, val, requiredVars);
          if (!check.valid) {
            res.status(400).json({
              error: `Translation for "${langCode}" is missing required variables: ${check.missingVars
                .map(v => `{{${v}}}`)
                .join(', ')}`
            });
            return;
          }
        }
      }

      const nowIso = new Date().toISOString();
      if (existing) {
        existing.values = { ...existing.values, ...incomingValues };
        existing.statuses = {
          ...existing.statuses,
          ...(statuses && typeof statuses === 'object' ? statuses : {})
        };
        if (typeof description === 'string') existing.description = sanitizeTranslationText(description);
        existing.updatedAt = nowIso;
        existing.updatedBy = req.authUser?.name;
      } else {
        const dotIdx = cleanKey.indexOf('.');
        const resolvedNs = (namespace || cleanKey.slice(0, dotIdx) || 'common') as UiTranslationRecord['namespace'];
        const initialStatuses: Record<string, UiTranslationRecord['statuses'][string]> = {};
        for (const [langCode, val] of Object.entries(incomingValues)) {
          initialStatuses[langCode] = (
            statuses && typeof statuses[langCode] === 'string'
              ? statuses[langCode]
              : val
              ? 'draft'
              : 'missing'
          ) as UiTranslationRecord['statuses'][string];
        }
        db.uiTranslations.push({
          id: `ui-${cleanKey.replace(/[^a-zA-Z0-9_-]/g, '_')}`,
          key: cleanKey,
          namespace: resolvedNs,
          values: incomingValues,
          statuses: initialStatuses,
          requiredVariables: requiredVars.length > 0 ? requiredVars : undefined,
          description: typeof description === 'string' ? sanitizeTranslationText(description) : undefined,
          updatedAt: nowIso,
          updatedBy: req.authUser?.name
        });
      }

      addAuditLog({
        req,
        action: 'UI_TRANSLATION_UPDATED',
        entity: 'UiTranslationRecord',
        targetId: cleanKey,
        details: `Updated UI translation key "${cleanKey}"`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'localization');
      res.json({ success: true, record: (db.uiTranslations || []).find(u => u.key === cleanKey) });
    }
  );

  app.post(
    '/api/admin/localization/content',
    requirePermission('content_manage', 'system_settings', 'cms_publish'),
    (req: AuthedRequest, res) => {
      const { entityType, entityId, entityTitle, language, field, value, status, reviewNotes, changeSummary } =
        req.body || {};
      if (!entityType || !entityId || !language || !field) {
        res.status(400).json({ error: 'entityType, entityId, language, and field are required.' });
        return;
      }
      const rawVal = typeof value === 'string' ? value : '';
      if (/<\s*script|javascript:|on\w+\s*=/i.test(rawVal)) {
        res.status(400).json({ error: 'Unsafe script/HTML pattern detected in translation content.' });
        return;
      }
      const cleanVal = sanitizeTranslationText(rawVal);
      const allowedStatuses = [
        'missing',
        'draft',
        'in_translation',
        'review_required',
        'approved',
        'published',
        'unpublished',
        'archived'
      ];
      const nextStatus = allowedStatuses.includes(String(status)) ? String(status) : 'draft';
      const nowIso = new Date().toISOString();

      let rec = (db.contentTranslations || []).find(
        c => c.entityType === entityType && c.entityId === entityId && c.field === field && c.language === language
      );
      if (rec) {
        rec.value = cleanVal;
        rec.status = nextStatus as ContentTranslationRecord['status'];
        if (entityTitle) rec.entityTitle = sanitizeTranslationText(String(entityTitle));
        rec.translatorId = rec.translatorId || req.authUser?.id;
        rec.translatorName = rec.translatorName || req.authUser?.name;
        if (nextStatus === 'approved' || nextStatus === 'published') {
          rec.reviewerId = req.authUser?.id;
          rec.reviewerName = req.authUser?.name;
          rec.reviewedAt = nowIso;
        }
        if (nextStatus === 'published') {
          rec.publishedAt = nowIso;
        }
        if (typeof reviewNotes === 'string') rec.reviewNotes = sanitizeTranslationText(reviewNotes);
        rec.version = (rec.version || 1) + 1;
        rec.updatedAt = nowIso;
      } else {
        rec = {
          id: `ctr-${entityType}-${entityId}-${field}-${language}`,
          entityType,
          entityId,
          entityTitle: entityTitle ? sanitizeTranslationText(String(entityTitle)) : entityId,
          language,
          field,
          value: cleanVal,
          status: nextStatus as ContentTranslationRecord['status'],
          translatorId: req.authUser?.id,
          translatorName: req.authUser?.name,
          reviewerId: nextStatus === 'approved' || nextStatus === 'published' ? req.authUser?.id : undefined,
          reviewerName: nextStatus === 'approved' || nextStatus === 'published' ? req.authUser?.name : undefined,
          reviewedAt: nextStatus === 'approved' || nextStatus === 'published' ? nowIso : undefined,
          publishedAt: nextStatus === 'published' ? nowIso : undefined,
          reviewNotes: typeof reviewNotes === 'string' ? sanitizeTranslationText(reviewNotes) : undefined,
          version: 1,
          updatedAt: nowIso
        };
        db.contentTranslations.unshift(rec);
      }

      db.contentTranslationVersions = Array.isArray(db.contentTranslationVersions)
        ? db.contentTranslationVersions
        : [];
      db.contentTranslationVersions.unshift({
        id: `ctv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        translationId: rec.id,
        entityType: rec.entityType,
        entityId: rec.entityId,
        language: rec.language,
        field: rec.field,
        version: rec.version,
        value: rec.value,
        status: rec.status,
        editorId: req.authUser?.id || 'system',
        editorName: req.authUser?.name || 'Admin',
        changeSummary: sanitizeTranslationText(String(changeSummary || `Updated ${rec.language}:${rec.field} (${rec.status})`)),
        createdAt: nowIso
      });
      if (db.contentTranslationVersions.length > 400) {
        db.contentTranslationVersions = db.contentTranslationVersions.slice(0, 400);
      }

      if (rec.status === 'published') {
        applyPublishedContentTranslationToEntity(db, rec);
      }

      addAuditLog({
        req,
        action: 'CONTENT_TRANSLATION_UPDATED',
        entity: 'ContentTranslationRecord',
        targetId: rec.id,
        newValueSummary: `${rec.language}:${rec.status}:v${rec.version}`,
        details: `Updated ${rec.entityType}/${rec.entityId}.${rec.field} (${rec.language}) -> ${rec.status}`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'localization');
      if (rec.status === 'published') {
        broadcastEvent('updated', 'courses');
        broadcastEvent('updated', 'settings');
      }
      res.json({ success: true, record: rec, coverage: computeLocalizationCoverage(db) });
    }
  );

  app.post(
    '/api/admin/localization/bulk-status',
    requirePermission('content_manage', 'system_settings', 'cms_publish'),
    (req: AuthedRequest, res) => {
      const { ids, status } = req.body || {};
      if (!Array.isArray(ids) || ids.length === 0 || !status) {
        res.status(400).json({ error: 'ids array and target status are required.' });
        return;
      }
      const nowIso = new Date().toISOString();
      let updatedCount = 0;
      ids.forEach((id: string) => {
        const rec = (db.contentTranslations || []).find(c => c.id === id);
        if (!rec) return;
        rec.status = status;
        rec.updatedAt = nowIso;
        rec.version = (rec.version || 1) + 1;
        if (status === 'published') {
          rec.publishedAt = nowIso;
          rec.reviewerId = req.authUser?.id;
          rec.reviewerName = req.authUser?.name;
          applyPublishedContentTranslationToEntity(db, rec);
        }
        updatedCount += 1;
      });
      addAuditLog({
        req,
        action: 'CONTENT_TRANSLATION_BULK_STATUS',
        entity: 'ContentTranslationRecord',
        newValueSummary: `${status} (${updatedCount})`,
        details: `Bulk updated ${updatedCount} translation record(s) to ${status}`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'localization');
      res.json({ success: true, updatedCount, coverage: computeLocalizationCoverage(db) });
    }
  );

  app.post(
    '/api/admin/localization/glossary',
    requirePermission('content_manage', 'system_settings', 'cms_publish'),
    (req: AuthedRequest, res) => {
      const { id, englishTerm, bengaliTerm, subject, definition, definitionBn, preferredTranslation, alternativeTranslations, status } =
        req.body || {};
      if (!englishTerm || !bengaliTerm) {
        res.status(400).json({ error: 'englishTerm and bengaliTerm are required.' });
        return;
      }
      const nowIso = new Date().toISOString();
      const idx = id ? (db.terminologyGlossary || []).findIndex(g => g.id === id) : -1;
      if (idx !== -1) {
        db.terminologyGlossary[idx] = {
          ...db.terminologyGlossary[idx],
          englishTerm: sanitizeTranslationText(String(englishTerm)),
          bengaliTerm: sanitizeTranslationText(String(bengaliTerm)),
          subject: sanitizeTranslationText(String(subject || 'Physics')),
          definition: sanitizeTranslationText(String(definition || '')),
          definitionBn: definitionBn ? sanitizeTranslationText(String(definitionBn)) : undefined,
          preferredTranslation: sanitizeTranslationText(String(preferredTranslation || bengaliTerm)),
          alternativeTranslations: Array.isArray(alternativeTranslations)
            ? alternativeTranslations.map(x => sanitizeTranslationText(String(x))).filter(Boolean)
            : [],
          status: status || db.terminologyGlossary[idx].status,
          updatedAt: nowIso,
          updatedBy: req.authUser?.name
        };
      } else {
        db.terminologyGlossary.unshift({
          id: id || `gloss-${Date.now()}`,
          englishTerm: sanitizeTranslationText(String(englishTerm)),
          bengaliTerm: sanitizeTranslationText(String(bengaliTerm)),
          subject: sanitizeTranslationText(String(subject || 'Physics')),
          definition: sanitizeTranslationText(String(definition || '')),
          definitionBn: definitionBn ? sanitizeTranslationText(String(definitionBn)) : undefined,
          preferredTranslation: sanitizeTranslationText(String(preferredTranslation || bengaliTerm)),
          alternativeTranslations: Array.isArray(alternativeTranslations)
            ? alternativeTranslations.map(x => sanitizeTranslationText(String(x))).filter(Boolean)
            : [],
          status: status || 'published',
          updatedAt: nowIso,
          updatedBy: req.authUser?.name
        });
      }
      addAuditLog({
        req,
        action: 'GLOSSARY_ENTRY_SAVED',
        entity: 'TerminologyGlossaryEntry',
        targetId: String(englishTerm),
        details: `Saved glossary term: ${englishTerm} -> ${bengaliTerm}`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'localization');
      res.json({ success: true, glossary: db.terminologyGlossary });
    }
  );

  app.delete(
    '/api/admin/localization/glossary/:id',
    requirePermission('content_manage', 'system_settings', 'cms_publish'),
    (req: AuthedRequest, res) => {
      const idx = (db.terminologyGlossary || []).findIndex(g => g.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Glossary entry not found' });
        return;
      }
      const [removed] = db.terminologyGlossary.splice(idx, 1);
      addAuditLog({
        req,
        action: 'GLOSSARY_ENTRY_DELETED',
        entity: 'TerminologyGlossaryEntry',
        targetId: req.params.id,
        details: `Deleted glossary term: ${removed.englishTerm}`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'localization');
      res.json({ success: true, glossary: db.terminologyGlossary });
    }
  );

  app.get(
    '/api/admin/localization/export',
    requirePermission('content_manage', 'system_settings', 'cms_publish'),
    (req: AuthedRequest, res) => {
      const format = String(req.query.format || 'json').toLowerCase();
      addAuditLog({
        req,
        action: 'LOCALIZATION_EXPORTED',
        entity: 'LocalizationBundle',
        targetId: format,
        details: `Exported localization bundle (${format})`
      });
      saveDatabase(db);
      if (format === 'csv') {
        const csv = exportTranslationsAsCsv(db);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="physics-forward-translations.csv"');
        res.send('\uFEFF' + csv);
        return;
      }
      res.json({
        exportedAt: new Date().toISOString(),
        languages: db.localizationLanguages,
        uiTranslations: db.uiTranslations,
        contentTranslations: db.contentTranslations,
        glossary: db.terminologyGlossary
      });
    }
  );

  app.post(
    '/api/admin/localization/import',
    requirePermission('content_manage', 'system_settings', 'cms_publish'),
    (req: AuthedRequest, res) => {
      const { rows } = req.body || {};
      if (!Array.isArray(rows) || rows.length === 0) {
        res.status(400).json({ error: 'rows array is required for translation import.' });
        return;
      }
      const result = validateAndImportUiRows(db, rows, req.authUser!);
      addAuditLog({
        req,
        action: 'LOCALIZATION_IMPORTED',
        entity: 'UiTranslationRecord',
        newValueSummary: `accepted=${result.accepted}, rejected=${result.rejected.length}`,
        details: `Imported UI translation rows: ${result.accepted} accepted, ${result.rejected.length} rejected`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'localization');
      res.json({
        success: result.accepted > 0,
        accepted: result.accepted,
        rejected: result.rejected,
        coverage: computeLocalizationCoverage(db)
      });
    }
  );

  // =========================================================================
  // STEP 15: CENTRALIZED WEBSITE CMS, SAFE PAGE BUILDER, REVISIONS, NAV & SEO
  // =========================================================================

  // Public CMS Bundle (with ETag cache headers — never includes draft/archived/unpublished items)
  app.get('/api/cms/public', (req, res) => {
    const bundle = buildPublicCmsBundle(db);
    res.setHeader('ETag', bundle.etag);
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    if (req.headers['if-none-match'] === bundle.etag) {
      res.status(304).end();
      return;
    }
    res.json(bundle);
  });

  // Public Single CMS Page by slug or route (supports authorized previewToken for drafts with noindex)
  app.get('/api/cms/pages/:slug', (req: AuthedRequest, res) => {
    runCmsScheduler(db);
    const rawSlug = slugifyTitle(req.params.slug);
    const previewToken = typeof req.query.previewToken === 'string' ? req.query.previewToken : undefined;
    const tokenInfo = verifyCmsPreviewToken(previewToken);
    const page = (db.cmsPages || []).find(
      p => slugifyTitle(p.slug) === rawSlug || p.id === req.params.slug || p.routePath === `/${rawSlug}`
    );
    if (!page) {
      res.status(404).json({ error: 'CMS page not found' });
      return;
    }
    const tokenMatchesPage = Boolean(
      tokenInfo && (tokenInfo.pid === page.id || slugifyTitle(tokenInfo.pid) === slugifyTitle(page.slug))
    );
    const allowDraft =
      Boolean(req.authUser && isAdminRole(req.authUser.role) && userHasPermission(req.authUser, 'website.view')) ||
      tokenMatchesPage;

    if (page.status !== 'published') {
      if (!allowDraft) {
        res.status(404).json({ error: 'This page is not published.' });
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      res.json({ ...page, isPreview: true });
      return;
    }

    res.setHeader('Cache-Control', 'public, max-age=30');
    res.json({
      ...page,
      blocks: (page.blocks || []).filter(b => b.visible !== false).sort((a, b) => a.order - b.order),
      isPreview: false
    });
  });

  app.get('/api/cms/redirects/resolve', (req, res) => {
    const rawPath = normalizeRoutePath(String(req.query.path || ''));
    const match = (db.cmsRedirects || []).find(r => r.active && normalizeRoutePath(r.fromPath) === rawPath);
    if (!match) {
      res.json({ matched: false });
      return;
    }
    res.json({ matched: true, fromPath: match.fromPath, toPath: match.toPath, statusCode: match.statusCode });
  });

  // Admin: Pages CRUD + Revisions + Preview Tokens
  app.get('/api/admin/cms/pages', requirePermission('website.view', 'content_manage'), (_req, res) => {
    runCmsScheduler(db);
    res.json(db.cmsPages || []);
  });

  app.post('/api/admin/cms/pages', requirePermission('website.edit', 'website.create'), (req: AuthedRequest, res) => {
    const body = req.body || {};
    const isUpdate = Boolean(body.id && (db.cmsPages || []).some(p => p.id === body.id));
    if (!isUpdate && !userHasPermission(req.authUser!, 'website.create')) {
      res.status(403).json({ error: 'Missing website.create permission.' });
      return;
    }
    if (isUpdate && !userHasPermission(req.authUser!, 'website.edit')) {
      res.status(403).json({ error: 'Missing website.edit permission.' });
      return;
    }

    const title = sanitizeCmsText(body.title, 180);
    const titleBn = sanitizeCmsText(body.titleBn || title, 180);
    if (!title) {
      res.status(400).json({ error: 'Page title is required.' });
      return;
    }

    const candidateSlug = slugifyTitle(body.slug || title);
    if (!candidateSlug || candidateSlug.length < 2) {
      res.status(400).json({ error: 'A valid URL slug (at least 2 alphanumeric characters) is required.' });
      return;
    }

    const collision = findSlugCollision(db, candidateSlug, 'page', body.id);
    if (collision) {
      res.status(409).json({
        error: `Slug "${candidateSlug}" is already used by page "${collision.title}".`
      });
      return;
    }

    if (
      hasUnsafeMarkupOrScript(body.title) ||
      hasUnsafeMarkupOrScript(body.titleBn) ||
      hasUnsafeMarkupOrScript(body.excerpt) ||
      hasUnsafeMarkupOrScript(body.excerptBn)
    ) {
      res.status(400).json({ error: 'HTML script injection is not permitted in CMS pages.' });
      return;
    }

    const blockCheck = validateAndSanitizeBlocks(body.blocks || []);
    if (blockCheck.error) {
      res.status(400).json({ error: blockCheck.error });
      return;
    }

    const nowIso = new Date().toISOString();
    const sanitizedSeo = sanitizeSeoMeta(body.seo);
    const actor = { id: req.authUser?.id || 'admin', name: req.authUser?.name || 'Admin' };

    if (isUpdate) {
      const idx = (db.cmsPages || []).findIndex(p => p.id === body.id);
      const prev = db.cmsPages[idx];
      const nextStatus = (body.status || prev.status) as CmsPage['status'];
      if (nextStatus === 'published' && prev.status !== 'published' && !userHasPermission(req.authUser!, 'website.publish')) {
        res.status(403).json({ error: 'Missing website.publish permission.' });
        return;
      }
      const nextRoutePath =
        prev.pageType === 'system'
          ? prev.routePath
          : normalizeRoutePath(body.routePath || `/p/${candidateSlug}`);

      if (prev.routePath !== nextRoutePath && Boolean(sanitizedSeo?.autoRedirectOnSlugChange ?? prev.seo?.autoRedirectOnSlugChange)) {
        createAutoRedirectIfNeeded(
          db,
          prev.routePath,
          nextRoutePath,
          actor.id,
          `Auto-redirect from ${prev.routePath} to ${nextRoutePath}`
        );
      }

      const updated: CmsPage = {
        ...prev,
        slug: candidateSlug,
        routePath: nextRoutePath,
        title,
        titleBn: titleBn || title,
        excerpt: sanitizeCmsText(body.excerpt, 400) || undefined,
        excerptBn: sanitizeCmsText(body.excerptBn, 400) || undefined,
        blocks: blockCheck.blocks,
        status: nextStatus,
        scheduledAt: body.scheduledAt ? String(body.scheduledAt) : undefined,
        unpublishAt: body.unpublishAt ? String(body.unpublishAt) : undefined,
        publishedAt: nextStatus === 'published' ? prev.publishedAt || nowIso : prev.publishedAt,
        languageScope: body.languageScope === 'en' || body.languageScope === 'bn' ? body.languageScope : 'both',
        showInNav: body.showInNav !== undefined ? Boolean(body.showInNav) : prev.showInNav,
        showInFooter: body.showInFooter !== undefined ? Boolean(body.showInFooter) : prev.showInFooter,
        includeInSitemap: body.includeInSitemap !== undefined ? Boolean(body.includeInSitemap) : prev.includeInSitemap,
        seo: sanitizedSeo || prev.seo,
        version: (prev.version || 1) + 1,
        updatedAt: nowIso,
        updatedBy: actor.id
      };
      db.cmsPages[idx] = updated;
      recordCmsPageRevision(db, updated, prev, actor, body.changeSummary || `Updated page "${updated.title}"`);
      addAuditLog({
        req,
        action: 'CMS_PAGE_UPDATED',
        entity: 'CmsPage',
        targetId: updated.id,
        details: `Updated CMS page "${updated.title}" (v${updated.version})`,
        prevValueSummary: `${prev.slug} (${prev.status})`,
        newValueSummary: `${updated.slug} (${updated.status})`
      });
      invalidateCmsCache();
      saveDatabase(db);
      broadcastEvent('updated', 'cms');
      res.json({ page: updated, pages: db.cmsPages });
      return;
    }

    const newStatus: CmsPage['status'] = body.status === 'published' && userHasPermission(req.authUser!, 'website.publish') ? 'published' : 'draft';
    const newPage: CmsPage = {
      id: `cms-page-${Date.now()}`,
      slug: candidateSlug,
      routePath: normalizeRoutePath(body.routePath || `/p/${candidateSlug}`),
      pageType: body.pageType === 'legal' ? 'legal' : 'custom',
      title,
      titleBn: titleBn || title,
      excerpt: sanitizeCmsText(body.excerpt, 400) || undefined,
      excerptBn: sanitizeCmsText(body.excerptBn, 400) || undefined,
      blocks: blockCheck.blocks,
      status: newStatus,
      scheduledAt: body.scheduledAt ? String(body.scheduledAt) : undefined,
      unpublishAt: body.unpublishAt ? String(body.unpublishAt) : undefined,
      publishedAt: newStatus === 'published' ? nowIso : undefined,
      languageScope: body.languageScope === 'en' || body.languageScope === 'bn' ? body.languageScope : 'both',
      showInNav: Boolean(body.showInNav),
      showInFooter: Boolean(body.showInFooter),
      includeInSitemap: body.includeInSitemap !== false,
      seo: sanitizedSeo || {
        seoTitle: `${title} | PHYSICS FORWARD`,
        seoTitleBn: `${titleBn} | PHYSICS FORWARD`,
        robotsDirective: 'index,follow'
      },
      version: 1,
      createdAt: nowIso,
      createdBy: actor.id,
      updatedAt: nowIso,
      updatedBy: actor.id
    };
    db.cmsPages = [newPage, ...(db.cmsPages || [])];
    recordCmsPageRevision(db, newPage, undefined, actor, `Created page "${newPage.title}"`);
    addAuditLog({
      req,
      action: 'CMS_PAGE_CREATED',
      entity: 'CmsPage',
      targetId: newPage.id,
      details: `Created CMS page "${newPage.title}" (${newPage.routePath})`
    });
    invalidateCmsCache();
    saveDatabase(db);
    broadcastEvent('updated', 'cms');
    res.status(201).json({ page: newPage, pages: db.cmsPages });
  });

  app.post('/api/admin/cms/pages/:id/workflow', requirePermission('website.view', 'content_manage'), (req: AuthedRequest, res) => {
    const page = (db.cmsPages || []).find(p => p.id === req.params.id);
    if (!page) {
      res.status(404).json({ error: 'CMS page not found' });
      return;
    }
    const { action, scheduledAt, unpublishAt } = req.body as {
      action: CmsScheduleAction;
      scheduledAt?: string;
      unpublishAt?: string;
    };
    const permNeeded: Record<CmsScheduleAction, string> = {
      draft: 'website.edit',
      publish: 'website.publish',
      unpublish: 'website.unpublish',
      archive: 'website.archive',
      schedule: 'website.schedule'
    };
    const needed = permNeeded[action];
    if (!needed || !userHasPermission(req.authUser!, needed)) {
      res.status(403).json({ error: `Missing permission "${needed}" for action "${action}".` });
      return;
    }

    const prev = JSON.parse(JSON.stringify(page)) as CmsPage;
    const nowIso = new Date().toISOString();
    if (action === 'publish') {
      page.status = 'published';
      page.publishedAt = nowIso;
      page.scheduledAt = undefined;
    } else if (action === 'unpublish') {
      page.status = 'unpublished';
    } else if (action === 'archive') {
      page.status = 'archived';
    } else if (action === 'draft') {
      page.status = 'draft';
    } else if (action === 'schedule') {
      if (!scheduledAt && !unpublishAt) {
        res.status(400).json({ error: 'scheduledAt or unpublishAt timestamp is required.' });
        return;
      }
      if (scheduledAt) page.scheduledAt = scheduledAt;
      if (unpublishAt) page.unpublishAt = unpublishAt;
    }
    page.version = (page.version || 1) + 1;
    page.updatedAt = nowIso;
    page.updatedBy = req.authUser?.id;

    recordCmsPageRevision(
      db,
      page,
      prev,
      { id: req.authUser?.id || 'admin', name: req.authUser?.name || 'Admin' },
      `Workflow action: ${action}`
    );
    const auditAction =
      action === 'publish'
        ? 'CMS_PAGE_PUBLISHED'
        : action === 'unpublish'
        ? 'CMS_PAGE_UNPUBLISHED'
        : action === 'archive'
        ? 'CMS_PAGE_ARCHIVED'
        : action === 'schedule'
        ? 'CMS_PAGE_SCHEDULED'
        : 'CMS_PAGE_UPDATED';
    addAuditLog({
      req,
      action: auditAction,
      entity: 'CmsPage',
      targetId: page.id,
      details: `${auditAction} on "${page.title}"`,
      prevValueSummary: prev.status,
      newValueSummary: page.status
    });
    runCmsScheduler(db);
    invalidateCmsCache();
    saveDatabase(db);
    broadcastEvent('updated', 'cms');
    res.json({ page, pages: db.cmsPages });
  });

  app.post('/api/admin/cms/pages/:id/duplicate', requirePermission('website.create'), (req: AuthedRequest, res) => {
    const source = (db.cmsPages || []).find(p => p.id === req.params.id);
    if (!source) {
      res.status(404).json({ error: 'Source CMS page not found' });
      return;
    }
    const nowIso = new Date().toISOString();
    let copySlug = `${source.slug}-copy`;
    let n = 2;
    while (findSlugCollision(db, copySlug, 'page')) {
      copySlug = `${source.slug}-copy-${n++}`;
    }
    const cloned: CmsPage = {
      ...JSON.parse(JSON.stringify(source)),
      id: `cms-page-${Date.now()}`,
      slug: copySlug,
      routePath: `/p/${copySlug}`,
      pageType: 'custom',
      title: `${source.title} (Copy)`,
      titleBn: `${source.titleBn} (কপি)`,
      status: 'draft',
      publishedAt: undefined,
      scheduledAt: undefined,
      unpublishAt: undefined,
      version: 1,
      createdAt: nowIso,
      createdBy: req.authUser?.id,
      updatedAt: nowIso,
      updatedBy: req.authUser?.id
    };
    db.cmsPages = [cloned, ...(db.cmsPages || [])];
    recordCmsPageRevision(
      db,
      cloned,
      undefined,
      { id: req.authUser?.id || 'admin', name: req.authUser?.name || 'Admin' },
      `Duplicated from ${source.slug}`
    );
    addAuditLog({
      req,
      action: 'CMS_PAGE_DUPLICATED',
      entity: 'CmsPage',
      targetId: cloned.id,
      details: `Duplicated CMS page "${source.title}" as "${cloned.slug}"`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'cms');
    res.status(201).json({ page: cloned, pages: db.cmsPages });
  });

  app.delete('/api/admin/cms/pages/:id', requirePermission('website.archive'), (req: AuthedRequest, res) => {
    const page = (db.cmsPages || []).find(p => p.id === req.params.id);
    if (!page) {
      res.status(404).json({ error: 'CMS page not found' });
      return;
    }
    if (page.pageType === 'system') {
      res.status(400).json({ error: 'Core system pages cannot be deleted; unpublish or edit blocks instead.' });
      return;
    }
    db.cmsPages = (db.cmsPages || []).filter(p => p.id !== page.id);
    invalidateCmsCache();
    addAuditLog({
      req,
      action: 'CMS_PAGE_DELETED',
      entity: 'CmsPage',
      targetId: page.id,
      details: `Deleted custom CMS page "${page.title}" (${page.routePath})`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'cms');
    res.json({ success: true, pages: db.cmsPages });
  });

  app.get('/api/admin/cms/pages/:id/revisions', requirePermission('website.view', 'content_manage'), (req, res) => {
    const revs = (db.cmsPageRevisions || [])
      .filter(r => r.pageId === req.params.id)
      .sort((a, b) => b.version - a.version);
    res.json(revs);
  });

  app.post('/api/admin/cms/pages/:id/restore', requirePermission('website.restore_revision'), (req: AuthedRequest, res) => {
    const { revisionId } = req.body || {};
    const pageIdx = (db.cmsPages || []).findIndex(p => p.id === req.params.id);
    if (pageIdx === -1) {
      res.status(404).json({ error: 'CMS page not found' });
      return;
    }
    const rev = (db.cmsPageRevisions || []).find(r => r.id === revisionId && r.pageId === req.params.id);
    if (!rev) {
      res.status(404).json({ error: 'Revision not found' });
      return;
    }
    const prev = db.cmsPages[pageIdx];
    const nowIso = new Date().toISOString();
    const restored: CmsPage = {
      ...JSON.parse(JSON.stringify(rev.snapshot)),
      id: prev.id,
      version: (prev.version || 1) + 1,
      updatedAt: nowIso,
      updatedBy: req.authUser?.id
    };
    db.cmsPages[pageIdx] = restored;
    recordCmsPageRevision(
      db,
      restored,
      prev,
      { id: req.authUser?.id || 'admin', name: req.authUser?.name || 'Admin' },
      `Restored snapshot from v${rev.version}`
    );
    invalidateCmsCache();
    addAuditLog({
      req,
      action: 'CMS_REVISION_RESTORED',
      entity: 'CmsPage',
      targetId: restored.id,
      details: `Restored CMS page "${restored.title}" to revision v${rev.version}`,
      prevValueSummary: `v${prev.version}`,
      newValueSummary: `v${restored.version} (from v${rev.version})`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'cms');
    res.json({ page: restored, pages: db.cmsPages });
  });

  app.post('/api/admin/cms/preview-token', requirePermission('website.view', 'content_manage'), (req: AuthedRequest, res) => {
    const pageIdOrSlug = String(req.body?.pageIdOrSlug || '').trim();
    if (!pageIdOrSlug) {
      res.status(400).json({ error: 'pageIdOrSlug is required' });
      return;
    }
    const token = signCmsPreviewToken(pageIdOrSlug, req.authUser?.id || 'admin');
    res.json({ token, expiresInSeconds: 14400 });
  });

  // Admin: Navigation, Footer & Homepage Sections
  app.put('/api/admin/cms/navigation', requirePermission('website.manage_navigation', 'website.edit'), (req: AuthedRequest, res) => {
    if (hasUnsafeMarkupOrScript(JSON.stringify(req.body || {}))) {
      res.status(400).json({ error: 'Unsafe script or javascript: URL detected in navigation.' });
      return;
    }
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const sanitized = sanitizeNavItems(items);
    if (sanitized.length === 0) {
      res.status(400).json({ error: 'At least one valid navigation item is required.' });
      return;
    }
    db.appSettings.websiteCms = normalizeWebsiteCmsConfig(
      { ...(db.appSettings.websiteCms || ({} as any)), navigationMenu: sanitized },
      db.appSettings
    );
    invalidateCmsCache();
    addAuditLog({
      req,
      action: 'NAVIGATION_UPDATED',
      entity: 'WebsiteNavigation',
      details: `Updated header navigation menu (${sanitized.length} top-level items)`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'settings');
    broadcastEvent('updated', 'cms');
    res.json({ navigationMenu: db.appSettings.websiteCms.navigationMenu });
  });

  app.put('/api/admin/cms/footer', requirePermission('website.manage_navigation', 'website.edit'), (req: AuthedRequest, res) => {
    const fallback = buildDefaultFooterConfig();
    const sanitized = sanitizeFooterConfig(req.body?.footerConfig || req.body, fallback);
    db.appSettings.websiteCms = normalizeWebsiteCmsConfig(
      { ...(db.appSettings.websiteCms || ({} as any)), footerConfig: sanitized },
      db.appSettings
    );
    invalidateCmsCache();
    addAuditLog({
      req,
      action: 'FOOTER_UPDATED',
      entity: 'WebsiteFooter',
      details: `Updated website footer columns (${sanitized.columns.length} columns)`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'settings');
    broadcastEvent('updated', 'cms');
    res.json({ footerConfig: db.appSettings.websiteCms.footerConfig });
  });

  app.put('/api/admin/cms/sections', requirePermission('website.edit', 'website.schedule'), (req: AuthedRequest, res) => {
    const rawSections = Array.isArray(req.body?.sections) ? req.body.sections : [];
    const cleaned = rawSections.map((s: any, idx: number) => ({
      id: sanitizeCmsText(s.id, 64),
      name: sanitizeCmsText(s.name, 120),
      nameBn: sanitizeCmsText(s.nameBn, 120) || undefined,
      type: sanitizeCmsText(s.type, 40) || undefined,
      enabled: Boolean(s.enabled),
      order: typeof s.order === 'number' ? s.order : idx + 1,
      scheduledAt: s.scheduledAt ? String(s.scheduledAt) : undefined,
      unpublishAt: s.unpublishAt ? String(s.unpublishAt) : undefined
    }));
    db.appSettings.websiteCms = normalizeWebsiteCmsConfig(
      { ...(db.appSettings.websiteCms || ({} as any)), sections: cleaned },
      db.appSettings
    );
    runCmsScheduler(db);
    invalidateCmsCache();
    addAuditLog({
      req,
      action: 'CMS_SECTIONS_UPDATED',
      entity: 'WebsiteCmsConfig',
      details: `Updated homepage sections ordering/visibility (${cleaned.length} sections)`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'settings');
    broadcastEvent('updated', 'cms');
    res.json({ sections: db.appSettings.websiteCms.sections });
  });

  // Admin: Faculty Website Showcase CMS (strictly safe public showcase attributes)
  app.get('/api/admin/cms/faculty', requirePermission('website.view', 'content_manage'), (_req, res) => {
    const teachers = (db.users || [])
      .filter(u => u.role === 'teacher')
      .sort((a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99))
      .map(u => ({
        id: u.id,
        name: u.name,
        avatar: u.avatar,
        designation: u.designation || 'Physics Faculty',
        designationBn: u.designationBn || 'পদার্থবিজ্ঞান শিক্ষক',
        qualification: u.qualification || '',
        experience: u.experience || '',
        bio: u.bio || '',
        bioBn: u.bioBn || '',
        subjects: u.subjects?.length ? u.subjects : u.assignedSubjectNames || ['Physics'],
        programs: u.programs || u.assignedProgramIds || [],
        classes: u.classes || [],
        languages: u.languages || ['Bengali', 'English'],
        assignedCourseIds: u.assignedCourseIds || [],
        assignedBatchIds: u.assignedBatchIds || [],
        socialLinks: u.socialLinks || {},
        displayOrder: u.displayOrder ?? 1,
        showOnWebsite: u.showOnWebsite !== false,
        activeStatus: u.activeStatus || (u.active ? 'active' : 'inactive')
      }));
    res.json(teachers);
  });

  app.post('/api/admin/cms/faculty', requirePermission('website.edit'), (req: AuthedRequest, res) => {
    const body = req.body || {};
    const idx = (db.users || []).findIndex(u => u.id === body.id && u.role === 'teacher');
    if (idx === -1) {
      res.status(404).json({ error: 'Faculty member not found' });
      return;
    }
    const target = db.users[idx];
    const cleanLinks = body.socialLinks
      ? {
          youtube: sanitizeCmsUrl(body.socialLinks.youtube, false) || undefined,
          linkedin: sanitizeCmsUrl(body.socialLinks.linkedin, false) || undefined,
          website: sanitizeCmsUrl(body.socialLinks.website, false) || undefined,
          instagram: sanitizeCmsUrl(body.socialLinks.instagram, false) || undefined
        }
      : target.socialLinks;

    db.users[idx] = {
      ...target,
      name: sanitizeCmsText(body.name, 120) || target.name,
      avatar: sanitizeCmsUrl(body.avatar, false) || target.avatar,
      designation: sanitizeCmsText(body.designation, 120) || target.designation,
      designationBn: sanitizeCmsText(body.designationBn, 120) || target.designationBn,
      qualification: sanitizeCmsText(body.qualification, 200) ?? target.qualification,
      experience: sanitizeCmsText(body.experience, 120) ?? target.experience,
      bio: sanitizeCmsText(body.bio, 1200) ?? target.bio,
      bioBn: sanitizeCmsText(body.bioBn, 1200) ?? target.bioBn,
      subjects: Array.isArray(body.subjects) ? body.subjects.map((s: string) => sanitizeCmsText(s, 60)).filter(Boolean) : target.subjects,
      programs: Array.isArray(body.programs) ? body.programs.map((s: string) => sanitizeCmsText(s, 60)).filter(Boolean) : target.programs,
      classes: Array.isArray(body.classes) ? body.classes.map((s: string) => sanitizeCmsText(s, 60)).filter(Boolean) : target.classes,
      languages: Array.isArray(body.languages) ? body.languages.map((s: string) => sanitizeCmsText(s, 40)).filter(Boolean) : target.languages,
      socialLinks: cleanLinks,
      displayOrder: typeof body.displayOrder === 'number' ? body.displayOrder : target.displayOrder,
      showOnWebsite: body.showOnWebsite !== undefined ? Boolean(body.showOnWebsite) : target.showOnWebsite,
      activeStatus:
        body.activeStatus === 'inactive' || body.activeStatus === 'archived' ? body.activeStatus : 'active'
    };
    invalidateCmsCache();
    addAuditLog({
      req,
      action: 'FACULTY_UPDATED',
      entity: 'FacultyShowcase',
      targetId: target.id,
      details: `Updated website faculty showcase for ${db.users[idx].name} (visible=${db.users[idx].showOnWebsite})`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'faculty');
    broadcastEvent('updated', 'cms');
    res.json({ faculty: buildPublicFacultyList(db) });
  });

  // Admin: Redirects, Robots, Analytics Config, Media Metadata & SEO Diagnostics
  app.get('/api/admin/cms/redirects', requirePermission('website.manage_seo', 'website.view'), (_req, res) => {
    res.json(db.cmsRedirects || []);
  });

  app.post('/api/admin/cms/redirects', requirePermission('website.manage_seo'), (req: AuthedRequest, res) => {
    const body = req.body || {};
    if (hasUnsafeMarkupOrScript(body.fromPath) || hasUnsafeMarkupOrScript(body.toPath) || hasUnsafeMarkupOrScript(body.reason)) {
      res.status(400).json({ error: 'Unsafe script or javascript: URL detected in redirect rule.' });
      return;
    }
    const fromPath = normalizeRoutePath(body.fromPath || '');
    const toPathRaw = String(body.toPath || '').trim();
    const toPath = toPathRaw.startsWith('http') ? sanitizeCmsUrl(toPathRaw, false) : normalizeRoutePath(toPathRaw);
    const statusCode: 301 | 302 = Number(body.statusCode) === 302 ? 302 : 301;
    const loopErr = detectRedirectLoop(db.cmsRedirects || [], fromPath, toPath, body.id);
    if (loopErr) {
      res.status(400).json({ error: loopErr });
      return;
    }

    const nowIso = new Date().toISOString();
    const existingIdx = body.id ? (db.cmsRedirects || []).findIndex(r => r.id === body.id) : -1;
    if (existingIdx !== -1) {
      db.cmsRedirects[existingIdx] = {
        ...db.cmsRedirects[existingIdx],
        fromPath,
        toPath,
        statusCode,
        active: body.active !== false,
        reason: sanitizeCmsText(body.reason, 200) || undefined,
        updatedAt: nowIso
      };
      addAuditLog({
        req,
        action: 'REDIRECT_UPDATED',
        entity: 'CmsRedirectRule',
        targetId: db.cmsRedirects[existingIdx].id,
        details: `Updated ${statusCode} redirect ${fromPath} → ${toPath}`
      });
    } else {
      const duplicate = (db.cmsRedirects || []).find(r => normalizeRoutePath(r.fromPath) === fromPath);
      if (duplicate) {
        res.status(409).json({ error: `A redirect from "${fromPath}" already exists.` });
        return;
      }
      const rule: CmsRedirectRule = {
        id: `redir-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        fromPath,
        toPath,
        statusCode,
        active: body.active !== false,
        reason: sanitizeCmsText(body.reason, 200) || undefined,
        hitCount: 0,
        createdAt: nowIso,
        createdBy: req.authUser?.id,
        updatedAt: nowIso
      };
      db.cmsRedirects = [rule, ...(db.cmsRedirects || [])];
      addAuditLog({
        req,
        action: 'REDIRECT_CREATED',
        entity: 'CmsRedirectRule',
        targetId: rule.id,
        details: `Created ${statusCode} redirect ${fromPath} → ${toPath}`
      });
    }
    invalidateCmsCache();
    saveDatabase(db);
    broadcastEvent('updated', 'cms');
    res.json(db.cmsRedirects);
  });

  app.delete('/api/admin/cms/redirects/:id', requirePermission('website.manage_seo'), (req: AuthedRequest, res) => {
    const existing = (db.cmsRedirects || []).find(r => r.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Redirect rule not found' });
      return;
    }
    db.cmsRedirects = (db.cmsRedirects || []).filter(r => r.id !== req.params.id);
    invalidateCmsCache();
    addAuditLog({
      req,
      action: 'REDIRECT_DELETED',
      entity: 'CmsRedirectRule',
      targetId: existing.id,
      details: `Deleted redirect ${existing.fromPath} → ${existing.toPath}`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'cms');
    res.json(db.cmsRedirects);
  });

  app.put('/api/admin/cms/robots', requirePermission('website.manage_seo'), (req: AuthedRequest, res) => {
    const body = req.body || {};
    const current = db.appSettings.websiteCms?.robotsConfig || buildDefaultRobotsConfig();
    const nextRobots = {
      allowIndexing: body.allowIndexing !== undefined ? Boolean(body.allowIndexing) : current.allowIndexing,
      disallowPaths: Array.isArray(body.disallowPaths)
        ? body.disallowPaths.map((p: string) => sanitizeCmsText(p, 120)).filter((p: string) => p.startsWith('/'))
        : current.disallowPaths,
      customRules: body.customRules !== undefined ? sanitizeCmsText(body.customRules, 1000) : current.customRules,
      updatedAt: new Date().toISOString(),
      updatedBy: req.authUser?.id
    };
    db.appSettings.websiteCms = normalizeWebsiteCmsConfig(
      { ...(db.appSettings.websiteCms || ({} as any)), robotsConfig: nextRobots },
      db.appSettings
    );
    invalidateCmsCache();
    addAuditLog({
      req,
      action: 'ROBOTS_UPDATED',
      entity: 'RobotsConfig',
      details: `Updated robots.txt config (allowIndexing=${nextRobots.allowIndexing})`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'cms');
    res.json({ robotsConfig: nextRobots });
  });

  app.put('/api/admin/cms/analytics', requirePermission('website.manage_seo'), (req: AuthedRequest, res) => {
    const body = req.body || {};
    const provider: WebsiteAnalyticsConfig['provider'] =
      body.provider === 'ga4' || body.provider === 'plausible' || body.provider === 'custom' ? body.provider : 'none';
    const nextAnalytics: WebsiteAnalyticsConfig = {
      provider,
      measurementId: provider === 'none' ? undefined : sanitizeCmsText(body.measurementId, 120) || undefined,
      scriptHost: provider === 'none' ? undefined : sanitizeCmsUrl(body.scriptHost, false) || undefined,
      enabled: provider !== 'none' && Boolean(body.enabled),
      updatedAt: new Date().toISOString(),
      updatedBy: req.authUser?.id
    };
    db.appSettings.websiteCms = normalizeWebsiteCmsConfig(
      { ...(db.appSettings.websiteCms || ({} as any)), analyticsConfig: nextAnalytics },
      db.appSettings
    );
    invalidateCmsCache();
    addAuditLog({
      req,
      action: 'ANALYTICS_CONFIG_UPDATED',
      entity: 'WebsiteAnalyticsConfig',
      details: `Analytics integration set to provider=${nextAnalytics.provider} (enabled=${nextAnalytics.enabled})`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'cms');
    res.json({ analyticsConfig: nextAnalytics });
  });

  app.get('/api/admin/cms/seo-diagnostics', requirePermission('website.manage_seo', 'website.view'), (_req, res) => {
    res.json(computeSeoDiagnostics(db));
  });

  app.get('/api/admin/cms/media', requirePermission('website.view', 'website.manage_media'), (_req, res) => {
    res.json(db.uploads || []);
  });

  app.patch('/api/admin/cms/media/:id', requirePermission('website.manage_media', 'website.edit'), (req: AuthedRequest, res) => {
    const asset = (db.uploads || []).find(u => u.id === req.params.id);
    if (!asset) {
      res.status(404).json({ error: 'Media asset not found' });
      return;
    }
    const body = req.body || {};
    if (body.altText !== undefined) asset.altText = sanitizeCmsText(body.altText, 200) || undefined;
    if (body.altTextBn !== undefined) asset.altTextBn = sanitizeCmsText(body.altTextBn, 200) || undefined;
    if (body.caption !== undefined) asset.caption = sanitizeCmsText(body.caption, 300) || undefined;
    if (body.category !== undefined) asset.category = body.category;
    invalidateCmsCache();
    addAuditLog({
      req,
      action: 'MEDIA_METADATA_UPDATED',
      entity: 'UploadedAsset',
      targetId: asset.id,
      details: `Updated alt text / metadata for media "${asset.name}"`
    });
    saveDatabase(db);
    res.json({ asset });
  });

  // SEO Crawling & Sitemap (dynamically derived from live published CMS, Programs, Courses & Toolkit)
  app.get('/robots.txt', (req, res) => {
    const origin = getCanonicalOrigin(req);
    res.type('text/plain').send(buildRobotsTxt(db, origin));
  });

  app.get('/sitemap.xml', (req, res) => {
    const origin = getCanonicalOrigin(req);
    res.type('application/xml').send(buildSitemapXml(db, origin));
  });

  // Audit Logs (immutable financial & security log)
  app.all('/api/audit-logs*', (req: AuthedRequest, res, next) => {
    if (req.method !== 'GET') {
      res.status(403).json({ error: 'Audit logs are strictly immutable and cannot be edited or deleted.' });
      return;
    }
    next();
  });

  app.get('/api/audit-logs', requirePermission('security_config', 'financial_reports'), (_req, res) => {
    res.json(db.auditLogs);
  });

  const injectSeoIntoHtml = (html: string, meta: ReturnType<typeof resolveServerMetaForUrl>): string => {
    const escAttr = (s: string) =>
      String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    let out = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escAttr(meta.title)}</title>`);
    out = out.replace(/<meta\s+name=["']description["'][^>]*>/i, `<meta name="description" content="${escAttr(meta.description)}" />`);
    out = out.replace(/<meta\s+property=["']og:title["'][^>]*>/i, `<meta property="og:title" content="${escAttr(meta.ogTitle)}" />`);
    out = out.replace(
      /<meta\s+property=["']og:description["'][^>]*>/i,
      `<meta property="og:description" content="${escAttr(meta.ogDescription)}" />`
    );

    const extraHeadTags = [
      `<meta name="robots" content="${escAttr(meta.robots)}" />`,
      `<link rel="canonical" href="${escAttr(meta.canonicalUrl)}" />`,
      meta.ogImage ? `<meta property="og:image" content="${escAttr(meta.ogImage)}" />` : '',
      `<meta name="twitter:card" content="${escAttr(meta.twitterCard)}" />`,
      `<meta name="twitter:title" content="${escAttr(meta.ogTitle)}" />`,
      `<meta name="twitter:description" content="${escAttr(meta.ogDescription)}" />`,
      meta.jsonLd.length > 0
        ? `<script type="application/ld+json">${JSON.stringify(meta.jsonLd.length === 1 ? meta.jsonLd[0] : meta.jsonLd).replace(/<\/script/gi, '<\\/script')}</script>`
        : ''
    ]
      .filter(Boolean)
      .join('\n    ');

    out = out.replace('</head>', `    ${extraHeadTags}\n  </head>`);
    return out;
  };

  const isHtmlNavigationRequest = (req: Request): boolean => {
    if (req.method !== 'GET') return false;
    const p = req.path || '/';
    if (
      p.startsWith('/api') ||
      p.startsWith('/@') ||
      p.startsWith('/src/') ||
      p.startsWith('/node_modules/') ||
      p.startsWith('/assets/')
    ) {
      return false;
    }
    if (/\.[a-zA-Z0-9]{1,8}$/.test(p)) return false;
    const accept = String(req.headers.accept || '');
    return accept.includes('text/html') || accept === '*/*' || accept === '';
  };

  // Vite Middleware for development / Static dist for production with HTTP Redirects + SSR SEO + 404 status
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(async (req, res, next) => {
      if (!isHtmlNavigationRequest(req)) {
        next();
        return;
      }
      try {
        const origin = getCanonicalOrigin(req);
        const meta = resolveServerMetaForUrl(db, req.path, origin, req.query as Record<string, unknown>);
        if (meta.redirect) {
          const rule = (db.cmsRedirects || []).find(
            r => r.active && normalizeRoutePath(r.fromPath) === normalizeRoutePath(req.path)
          );
          if (rule) {
            rule.hitCount = (rule.hitCount || 0) + 1;
          }
          res.redirect(meta.redirect.statusCode, meta.redirect.toPath);
          return;
        }
        const template = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, template);
        const withSeo = injectSeoIntoHtml(transformed, meta);
        if (meta.robots.includes('noindex')) {
          res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        }
        res.status(meta.isNotFound ? 404 : 200).setHeader('Content-Type', 'text/html').send(withSeo);
      } catch {
        next();
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    // Strictly block direct HTTP access to compiled backend bundles, source maps, env dotfiles, or data files
    app.use((req, res, next) => {
      const p = (req.path || '').toLowerCase();
      if (
        p === '/server.cjs' ||
        p.endsWith('.cjs') ||
        p.endsWith('.map') ||
        p.startsWith('/.env') ||
        p.startsWith('/data/')
      ) {
        res.status(404).send('Not found');
        return;
      }
      next();
    });
    app.use(express.static(distPath, { index: false }));
    app.get('*', (req, res) => {
      const origin = getCanonicalOrigin(req);
      const meta = resolveServerMetaForUrl(db, req.path, origin, req.query as Record<string, unknown>);
      if (meta.redirect) {
        const rule = (db.cmsRedirects || []).find(
          r => r.active && normalizeRoutePath(r.fromPath) === normalizeRoutePath(req.path)
        );
        if (rule) {
          rule.hitCount = (rule.hitCount || 0) + 1;
        }
        res.redirect(meta.redirect.statusCode, meta.redirect.toPath);
        return;
      }
      const htmlPath = path.join(distPath, 'index.html');
      if (!fs.existsSync(htmlPath)) {
        res.status(404).send('Build missing');
        return;
      }
      const rawHtml = fs.readFileSync(htmlPath, 'utf8');
      const withSeo = injectSeoIntoHtml(rawHtml, meta);
      if (meta.robots.includes('noindex')) {
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      }
      res.status(meta.isNotFound ? 404 : 200).setHeader('Content-Type', 'text/html').send(withSeo);
    });
  }

  // Safe global error handler (JSON parse errors, payload size errors, unexpected failures)
  app.use((err: Error & { status?: number; statusCode?: number; type?: string }, _req: Request, res: Response, _next: NextFunction) => {
    if (err?.type === 'entity.parse.failed' || err instanceof SyntaxError) {
      res.status(400).json({ error: 'Malformed JSON request payload.' });
      return;
    }
    if (err?.type === 'entity.too.large') {
      res.status(413).json({ error: 'Request payload exceeds maximum allowed size.' });
      return;
    }
    const status = err?.status || err?.statusCode || 500;
    const safeMsg =
      process.env.NODE_ENV === 'production' && status >= 500
        ? 'Internal server error.'
        : err?.message || 'Internal server error.';
    res.status(status).json({ error: safeMsg });
  });

  const schedulerTimer = setInterval(async () => {
    try {
      cleanupTransientStores();
      sweepExpiredExamSessions();
      const commerceExpired = sweepExpiredCommerceRecords(db);
      const schedRes = await runNotificationSchedulerAndReminders(db);
      const cmsScheduledChanged = runCmsScheduler(db);
      if (
        commerceExpired > 0 ||
        schedRes.publishedCount > 0 ||
        schedRes.expiredCount > 0 ||
        schedRes.remindersCreated > 0 ||
        cmsScheduledChanged
      ) {
        saveDatabase(db);
        if (schedRes.publishedCount > 0 || schedRes.remindersCreated > 0 || schedRes.expiredCount > 0) {
          broadcastEvent('updated', 'notifications');
        }
        if (cmsScheduledChanged) {
          broadcastEvent('updated', 'cms');
          broadcastEvent('updated', 'settings');
        }
      }
    } catch {
      // keep background sweep resilient
    }
  }, 15000);
  if (typeof schedulerTimer.unref === 'function') schedulerTimer.unref();

  return new Promise<ReturnType<typeof app.listen>>(resolve => {
    const server = app.listen(PORT, '0.0.0.0', () => {
      console.log(`PHYSICS FORWARD Server running on http://localhost:${PORT}`);
      resolve(server);
    });
    server.on('close', () => {
      clearInterval(schedulerTimer);
    });
  });
}

if (process.env.PFW_SKIP_AUTOSTART !== 'true') {
  void startServer();
}
