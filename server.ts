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
  TeacherStudentPerformanceItem
} from './src/types';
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
  DEFAULT_ROLE_PERMISSIONS
} from './server/store';
import {
  PaymentGatewayAdapter,
  LiveClassProviderAdapter,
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
const otpStore = new Map<string, { code: string; expiresAt: number; userId: string }>();
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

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
  return { ...u };
}

async function startServer() {
  const app = express();
  const PORT = 3000;
  let db = loadDatabase();

  app.use(express.json({ limit: '15mb' }));

  // Global lightweight sanitization on JSON bodies (preserving base64 upload payload)
  app.use((req, _res, next) => {
    if (req.body && typeof req.body === 'object') {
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
    batchId?: string;
    expiresAt?: string;
    sourceOrderId?: string;
    notes?: string;
    updatedBy?: string;
  }): Enrollment | null {
    db.enrollments = Array.isArray(db.enrollments) ? db.enrollments : [];
    const student = db.users.find(u => u.id === params.studentId);
    const course = db.courses.find(c => c.id === params.courseId);
    if (!student) return null;

    const now = new Date().toISOString();
    let enr = db.enrollments.find(
      e => e.studentId === params.studentId && e.courseId === params.courseId
    );
    if (enr) {
      enr.status = params.status;
      enr.courseTitle = course?.title || enr.courseTitle;
      if (params.programId !== undefined) enr.programId = params.programId;
      if (params.batchId !== undefined) enr.batchId = params.batchId;
      if (params.expiresAt !== undefined) enr.expiresAt = params.expiresAt;
      if (params.sourceOrderId !== undefined) enr.sourceOrderId = params.sourceOrderId;
      if (params.notes !== undefined) enr.notes = params.notes;
      if (params.status === 'completed' && !enr.completedAt) enr.completedAt = now;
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
        batchId: params.batchId || student.currentBatchId,
        status: params.status,
        enrolledAt: now,
        expiresAt: params.expiresAt,
        completedAt: params.status === 'completed' ? now : undefined,
        sourceOrderId: params.sourceOrderId,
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
        explanationEn: ''
      }))
    };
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

  // Health & Config Check
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'PHYSICS FORWARD Central API',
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

  // Settings, Integrations Readiness & Brand CMS
  app.get('/api/system/integrations', requirePermission('security_config', 'system_settings'), (_req, res) => {
    res.json(getIntegrationReadinessReport());
  });

  app.get('/api/settings', (_req, res) => {
    db.appSettings.paymentConfigStatus = {
      gatewayConfigured: PaymentGatewayAdapter.isConfigured(),
      webhookConfigured: PaymentGatewayAdapter.hasWebhookSecret(),
      smtpConfigured: Boolean(process.env.SMTP_HOST)
    };
    res.json(db.appSettings);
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

  app.post('/api/settings', requirePermission('system_settings', 'content_manage'), (req: AuthedRequest, res) => {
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
    db.appSettings = { ...db.appSettings, ...body };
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
    res.json(db.appSettings);
  });

  app.post('/api/cms/workflow', requirePermission('cms_publish', 'content_manage'), (req: AuthedRequest, res) => {
    const { target, status, scheduledAt } = req.body as {
      target: 'website' | 'mobile';
      status: 'draft' | 'published' | 'archived';
      scheduledAt?: string;
    };
    if (target === 'website') {
      db.appSettings.websiteCms = {
        ...(db.appSettings.websiteCms || ({} as any)),
        publishStatus: status,
        ...(scheduledAt !== undefined ? { scheduledAt } : {})
      };
    } else if (target === 'mobile') {
      db.appSettings.mobileCms = {
        ...(db.appSettings.mobileCms || {}),
        publishStatus: status
      };
    }
    addAuditLog({
      req,
      action: 'CMS_WORKFLOW_CHANGED',
      entity: target === 'website' ? 'WebsiteCmsConfig' : 'MobileCmsConfig',
      details: `${target} CMS workflow changed to ${status}`,
      newValueSummary: status
    });
    saveDatabase(db);
    broadcastEvent('updated', 'settings');
    res.json(db.appSettings);
  });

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
      res.status(401).json({ error: 'Incorrect password. Demo password is "physics123" or reset via OTP.' });
      return;
    }

    // MFA verification check if otpCode submitted or admin OTP challenge active
    let mfaVerified = false;
    if (otpCode) {
      const challenge = otpStore.get(user.id);
      if (!challenge || challenge.code !== String(otpCode).trim() || Date.now() > challenge.expiresAt) {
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
    otpStore.set(user.id, { code, expiresAt: Date.now() + 5 * 60 * 1000, userId: user.id });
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

  // Explicit demo role switcher issuing genuine signed server Bearer tokens + server session
  app.post('/api/auth/demo-switch', (req: AuthedRequest, res) => {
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
      name,
      email: cleanEmail,
      phone: cleanPhone,
      role: 'student',
      accountStatus: 'active',
      emailVerified: false,
      permissions: [...DEFAULT_ROLE_PERMISSIONS.student],
      boardId: boardId || 'board-wbbse',
      classId: classId || 'class-10',
      mediumId: mediumId || 'med-bn',
      school: school || 'Contai High School',
      city: city || 'West Bengal',
      dob,
      active: true,
      enrolledCourseIds: ['course-10-madhyamik'],
      createdAt: new Date().toISOString()
    };
    db.users.push(newUser);
    db.passwords[newUser.id] = hashPassword(password && String(password).length >= 6 ? String(password) : 'physics123');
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
    saveDatabase(db);
    broadcastEvent('created', 'users');
    res.json({ success: true, user: sanitizePublicUser(newUser), token, session });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    if (req.authSession) {
      req.authSession.revoked = true;
      req.authSession.revokedReason = 'Signed out by user';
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
    if (!newPassword || String(newPassword).length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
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
    const { name, avatar, phone, school, city, dob, boardId, classId, mediumId } = req.body || {};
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
    otpStore.set(user.id, { code, expiresAt: Date.now() + 10 * 60 * 1000, userId: user.id });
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
    if (!challenge || challenge.code !== String(otpCode).trim() || Date.now() > challenge.expiresAt) {
      res.status(400).json({ error: 'Invalid or expired OTP code.' });
      return;
    }
    if (!newPassword || String(newPassword).length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    db.passwords[user.id] = hashPassword(String(newPassword));
    user.failedLoginAttempts = 0;
    user.lockedUntil = undefined;
    otpStore.delete(user.id);
    addAuditLog({
      req,
      userName: user.name,
      userRole: user.role,
      action: 'PASSWORD_RESET_COMPLETED',
      entity: 'User',
      targetId: user.id,
      details: 'User password reset via OTP verification'
    });
    saveDatabase(db);
    res.json({ success: true, message: 'Password updated successfully.' });
  });

  app.post('/api/auth/verify-email/challenge', requireAuth, authLimiter, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const code = String(crypto.randomInt(100000, 999999));
    otpStore.set(`verify:${user.id}`, { code, expiresAt: Date.now() + 10 * 60 * 1000, userId: user.id });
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
    if (!challenge || challenge.code !== otpCode || Date.now() > challenge.expiresAt) {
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
      totalLiveClasses: db.liveClasses.length,
      upcomingLiveClasses: db.liveClasses.filter(l => l.status === 'upcoming').length,
      liveNowCount: db.liveClasses.filter(l => l.status === 'live').length,
      totalExams: db.exams.filter(e => !e.archived).length,
      activeExams: db.exams.filter(e => !e.archived && e.status === 'active').length,
      totalEnrollments,
      completedRevenue: canFinancial ? completedOrders.reduce((s, o) => s + o.amount, 0) : null,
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
        db.users[idx] = {
          ...db.users[idx],
          ...adminData,
          id: db.users[idx].id,
          role: nextRole,
          accountStatus: nextStatus,
          active: nextStatus === 'active'
        };
        if (adminData.password) {
          db.passwords[adminData.id] = hashPassword(adminData.password);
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
      db.passwords[id] = hashPassword(adminData.password || 'physics123');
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
    const program = db.programs.find(p => p.id === req.params.id || p.code === req.params.id);
    if (!program) {
      res.status(404).json({ error: 'Program not found' });
      return;
    }
    res.json(program);
  });

  app.post('/api/programs', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const progData = req.body;
    const existingIdx = progData.id ? db.programs.findIndex(p => p.id === progData.id) : -1;
    if (existingIdx !== -1) {
      const prev = db.programs[existingIdx].name;
      db.programs[existingIdx] = { ...db.programs[existingIdx], ...progData };
      addAuditLog({
        req,
        action: 'PROGRAM_UPDATED',
        entity: 'Program',
        targetId: progData.id,
        details: `Program updated: ${progData.name}`,
        prevValueSummary: prev,
        newValueSummary: progData.name
      });
    } else {
      const newProgram: Program = {
        id: progData.id || 'prog-' + (progData.code || Date.now()),
        code: progData.code || 'prog-' + Date.now(),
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
        includedItemsBn: progData.includedItemsBn || []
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
    saveDatabase(db);
    broadcastEvent('updated', 'programs');
    res.json([...db.programs].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.post('/api/programs/toggle', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const { programId } = req.body;
    const target = db.programs.find(p => p.id === programId || p.code === programId);
    if (target) {
      target.active = !target.active;
      addAuditLog({
        req,
        action: 'PROGRAM_STATUS_TOGGLED',
        entity: 'Program',
        targetId: target.id,
        details: `Program ${target.name} active=${target.active}`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'programs');
    }
    res.json([...db.programs].sort((a, b) => (a.order || 999) - (b.order || 999)));
  });

  app.post('/api/programs/archive', requirePermission('academic_structure', 'content_manage'), (req: AuthedRequest, res) => {
    const { programId } = req.body;
    const target = db.programs.find(p => p.id === programId || p.code === programId);
    if (target) {
      target.archived = !target.archived;
      addAuditLog({
        req,
        action: 'PROGRAM_ARCHIVE_TOGGLED',
        entity: 'Program',
        targetId: target.id,
        details: `Program ${target.name} archived=${target.archived}`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'programs');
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
      addAuditLog({
        req,
        action: 'PROGRAMS_REORDERED',
        entity: 'Program',
        details: 'Updated program display ordering'
      });
      saveDatabase(db);
      broadcastEvent('updated', 'programs');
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
    addAuditLog({
      req,
      action: 'PROGRAM_DELETED',
      entity: 'Program',
      targetId: id,
      details: `Program deleted: ${target?.name || id}${req.query.force === 'true' ? ' (forced)' : ''}`
    });
    saveDatabase(db);
    broadcastEvent('deleted', 'programs');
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
      db.boards[idx] = { ...db.boards[idx], ...boardData, updatedAt: now, updatedBy: req.authUser?.id };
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
      db.mediums[idx] = { ...db.mediums[idx], ...medData, updatedAt: now, updatedBy: req.authUser?.id };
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
      db.classes[idx] = { ...db.classes[idx], ...classData, updatedAt: now, updatedBy: req.authUser?.id };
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
      db.subjects[idx] = { ...db.subjects[idx], ...subData, updatedAt: now, updatedBy: req.authUser?.id };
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
      db.topics[idx] = { ...db.topics[idx], ...data };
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
    const faculty: PublicFacultyCard[] = db.users
      .filter(
        u =>
          (u.role === 'teacher' || u.role === 'super_admin') &&
          u.active !== false &&
          u.accountStatus !== 'suspended' &&
          u.accountStatus !== 'disabled'
      )
      .map(u => ({
        id: u.id,
        name: u.name,
        avatar: u.avatar || undefined,
        qualification: u.qualification || 'M.Sc. Physics',
        experience: u.experience || undefined,
        bio: u.bio || undefined,
        bioBn: u.bioBn || undefined,
        assignedSubjectNames: Array.isArray(u.assignedSubjectNames) ? u.assignedSubjectNames : ['Physics'],
        teachingSchedule: u.teachingSchedule || undefined,
        roleTitle: u.role === 'super_admin' ? 'Founder & Senior Educator' : 'Physics Faculty'
      }));
    res.json(faculty);
  });

  // Teachers (staff directory)
  app.get('/api/teachers', (_req, res) => {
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
      db.users[idx] = {
        ...db.users[idx],
        ...teacherData,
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
      if (teacherData.password && String(teacherData.password).trim().length >= 6) {
        db.passwords[db.users[idx].id] = hashPassword(String(teacherData.password).trim());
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
      db.passwords[id] = hashPassword(teacherData.password || 'physics123');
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
    if (!isAdminRole(req.authUser!.role) && req.authUser!.id !== target.id) {
      res.status(403).json({ error: 'Forbidden to modify another student profile.' });
      return;
    }
    const { role: _ignoreRole, active: _ignoreActive, permissions: _ignorePerm, accountStatus: _ignoreStatus, ...safeFields } = req.body;
    if (isAdminRole(req.authUser!.role) && userHasPermission(req.authUser!, 'student_database')) {
      if (req.body.accountStatus) {
        target.accountStatus = req.body.accountStatus;
        target.active = req.body.accountStatus === 'active';
      } else if (req.body.active !== undefined) {
        target.active = Boolean(req.body.active);
        target.accountStatus = target.active ? 'active' : 'suspended';
      }
    }
    Object.assign(target, safeFields);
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
      const { studentId, courseId, status, batchId, expiresAt, notes } = req.body as {
        studentId: string;
        courseId: string;
        status?: EnrollmentStatus;
        batchId?: string;
        expiresAt?: string;
        notes?: string;
      };
      if (!studentId || !courseId) {
        res.status(400).json({ error: 'studentId and courseId are required.' });
        return;
      }
      const nextStatus: EnrollmentStatus = status || 'active';
      const enr = syncEnrollmentState({
        studentId,
        courseId,
        status: nextStatus,
        batchId,
        expiresAt,
        notes,
        updatedBy: req.authUser?.id
      });
      if (!enr) {
        res.status(404).json({ error: 'Student not found.' });
        return;
      }
      addAuditLog({
        req,
        action: 'ENROLLMENT_SAVED',
        entity: 'Enrollment',
        targetId: enr.id,
        details: `Enrollment ${enr.studentName} -> ${enr.courseTitle} (${nextStatus})`
      });
      saveDatabase(db);
      broadcastEvent('updated', 'enrollments');
      broadcastEvent('updated', 'students');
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
      if (!['active', 'pending', 'expired', 'cancelled', 'completed'].includes(status)) {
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
        updatedBy: req.authUser?.id
      });
      addAuditLog({
        req,
        action: 'ENROLLMENT_STATUS_UPDATED',
        entity: 'Enrollment',
        targetId: enr.id,
        details: `Enrollment status changed from ${prev} to ${status}`,
        prevValueSummary: prev,
        newValueSummary: status
      });
      saveDatabase(db);
      broadcastEvent('updated', 'enrollments');
      broadcastEvent('updated', 'students');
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
    const course = db.courses.find(c => c.id === req.params.id);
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
      const revisionsCount = (db.revisions || []).filter(r => r.entityId === db.courses[idx].id).length;
      db.courses[idx] = {
        ...db.courses[idx],
        ...courseData,
        publicationStatus: requestedPubStatus,
        status: requestedPubStatus,
        published: requestedPubStatus === 'published',
        archived: requestedPubStatus === 'archived',
        revisionsCount,
        updatedAt: now,
        updatedBy: req.authUser?.id
      };
      addAuditLog({ req, action: 'COURSE_UPDATED', entity: 'Course', targetId: courseData.id, details: `Updated course ${courseData.title || db.courses[idx].title}` });
    } else {
      const newCourse: Course = {
        ...courseData,
        id: courseData.id || 'course-' + Date.now(),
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
      recordRevision({
        entityType: 'course',
        entityId: newCourse.id,
        label: `Initial creation (${newCourse.title})`,
        snapshot: newCourse as unknown as Record<string, unknown>,
        user: req.authUser
      });
      addAuditLog({ req, action: 'COURSE_CREATED', entity: 'Course', targetId: newCourse.id, details: `Created course ${newCourse.title}` });
    }
    saveDatabase(db);
    broadcastEvent('updated', 'courses');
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
        chapter.lessons.push({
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
        });
      }
    }
    course.totalLessons = (course.syllabus || []).reduce((acc, ch) => acc + (ch.lessons?.length || 0), 0);
    course.updatedAt = now;
    course.updatedBy = req.authUser?.id;
    addAuditLog({ req, action: 'COURSE_LESSON_UPDATED', entity: 'Course', targetId: course.id, details: `Updated lesson in ${chapter.title}` });
    saveDatabase(db);
    broadcastEvent('updated', 'courses');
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
    if (idx !== -1) {
      const updated: Batch = {
        ...db.batches[idx],
        ...batchData,
        teacherId: primaryTeacherId ?? db.batches[idx].teacherId,
        teacherIds: resolvedTeacherIds.length > 0 ? resolvedTeacherIds : db.batches[idx].teacherIds,
        teacherName: resolvedTeacherName || db.batches[idx].teacherName,
        courseId: primaryCourseId ?? db.batches[idx].courseId,
        courseIds: resolvedCourseIds.length > 0 ? resolvedCourseIds : db.batches[idx].courseIds,
        updatedAt: now
      };
      syncBatchWorkflowState(updated, batchData.workflowStatus, batchData.status, batchData.archived);
      if (Array.isArray(updated.studentIds)) {
        updated.enrolledCount = Math.max(updated.enrolledCount || 0, updated.studentIds.length);
      }
      db.batches[idx] = updated;
      savedBatch = updated;
    } else {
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

  // Live Classes
  app.get('/api/live-classes', (req: AuthedRequest, res) => {
    if (req.authUser && isAdminRole(req.authUser.role)) {
      res.json(db.liveClasses);
      return;
    }
    if (req.authUser?.role === 'teacher') {
      res.json(
        db.liveClasses.filter(lc =>
          teacherCanAccessScope(req.authUser!, {
            batchId: lc.batchId,
            courseId: lc.courseId,
            programId: lc.programId
          })
        )
      );
      return;
    }
    const hiddenBatchIds = new Set(
      db.batches.filter(b => b.archived || b.workflowStatus === 'draft').map(b => b.id)
    );
    res.json(db.liveClasses.filter(lc => !lc.batchId || !hiddenBatchIds.has(lc.batchId)));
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
    const idx = data.id ? db.liveClasses.findIndex(l => l.id === data.id) : -1;
    if (idx !== -1) {
      db.liveClasses[idx] = {
        ...db.liveClasses[idx],
        ...data,
        courseId: resolvedCourseId || db.liveClasses[idx].courseId,
        programId: resolvedProgramId || db.liveClasses[idx].programId,
        teacherId: data.teacherId || db.liveClasses[idx].teacherId || req.authUser?.id,
        recordingAvailable: Boolean(data.recordingUrl || data.recordingAvailable || db.liveClasses[idx].recordingUrl),
        updatedAt: now,
        updatedBy: req.authUser?.id
      };
      addAuditLog({ req, action: 'LIVE_CLASS_UPDATED', entity: 'LiveClass', targetId: data.id, details: `Updated live class ${data.title}` });
    } else {
      const newLive: LiveClass = {
        ...data,
        courseId: resolvedCourseId,
        programId: resolvedProgramId,
        teacherId: data.teacherId || req.authUser?.id,
        teacherName: data.teacherName || req.authUser?.name || 'Faculty',
        provider: data.provider || 'google_meet',
        id: data.id || 'live-' + Date.now(),
        status: data.status || 'upcoming',
        recordingAvailable: Boolean(data.recordingUrl || data.recordingAvailable),
        createdAt: now,
        updatedAt: now,
        updatedBy: req.authUser?.id
      };
      db.liveClasses.unshift(newLive);
      addAuditLog({ req, action: 'LIVE_CLASS_SCHEDULED', entity: 'LiveClass', targetId: newLive.id, details: `Scheduled: ${newLive.title}` });

      db.notifications.unshift({
        id: 'notif-live-' + Date.now(),
        title: `Live Class Scheduled: ${newLive.title}`,
        titleBn: `নতুন লাইভ ক্লাস নির্ধারিত হয়েছে: ${newLive.titleBn || newLive.title}`,
        message: `Faculty ${newLive.teacherName} scheduled a live session on ${newLive.chapter}.`,
        messageBn: `শিক্ষক ${newLive.teacherName} ${newLive.chapterBn || newLive.chapter} অধ্যায়ের লাইভ ক্লাস নির্ধারণ করেছেন।`,
        type: 'live',
        target: 'batch',
        targetId: newLive.batchId,
        createdBy: req.authUser?.id,
        createdByName: req.authUser?.name,
        createdAt: now,
        read: false
      });
    }
    saveDatabase(db);
    broadcastEvent('updated', 'live-classes');
    res.json(db.liveClasses);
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

    const { videoUrl, title, titleBn, durationMinutes, summaryBn, courseId } = req.body as {
      videoUrl?: string;
      title?: string;
      titleBn?: string;
      durationMinutes?: number;
      summaryBn?: string;
      courseId?: string;
    };
    const trimmedUrl = (videoUrl || '').trim();
    const isValidRecordingUrl =
      trimmedUrl.startsWith('http://') ||
      trimmedUrl.startsWith('https://') ||
      trimmedUrl.startsWith('/api/uploads/');
    if (!isValidRecordingUrl) {
      res.status(400).json({ error: 'Valid recording video URL (http://, https://, or uploaded asset path) is required.' });
      return;
    }

    const now = new Date().toISOString();
    const matchedBatch = lc.batchId ? db.batches.find(b => b.id === lc.batchId) : undefined;
    const resolvedCourseId = courseId || lc.courseId || matchedBatch?.courseId;
    const resolvedProgramId = lc.programId || matchedBatch?.programId;

    let rec: RecordedClass | undefined = lc.recordingId
      ? db.recordedClasses.find(r => r.id === lc.recordingId)
      : undefined;

    if (rec) {
      rec.videoUrl = trimmedUrl;
      if (title) rec.title = title;
      if (titleBn) rec.titleBn = titleBn;
      if (durationMinutes) rec.durationMinutes = Number(durationMinutes);
      if (summaryBn) rec.summaryBn = summaryBn;
      rec.courseId = resolvedCourseId || rec.courseId;
      rec.batchId = lc.batchId || rec.batchId;
      rec.programId = resolvedProgramId || rec.programId;
    } else {
      rec = {
        id: 'rec-live-' + Date.now(),
        title: title || `${lc.title} (Recording)`,
        titleBn: titleBn || `${lc.titleBn || lc.title} (রেকর্ডিং)`,
        programId: resolvedProgramId,
        courseId: resolvedCourseId,
        batchId: lc.batchId,
        subject: lc.subject || 'Physics',
        chapter: lc.chapter || 'Live Session',
        chapterBn: lc.chapterBn || lc.chapter || 'লাইভ সেশন',
        durationMinutes: Number(durationMinutes) || lc.durationMinutes || 60,
        videoUrl: trimmedUrl,
        thumbnail: '',
        views: 1,
        notesAvailable: true,
        summaryBn: summaryBn || `Recorded archive of live class "${lc.title}" by ${lc.teacherName}.`,
        accessRule: 'enrolled',
        isFreePreview: false
      };
      db.recordedClasses.unshift(rec);
    }

    lc.recordingAvailable = true;
    lc.recordingUrl = trimmedUrl;
    lc.recordingId = rec.id;
    lc.status = 'completed';
    lc.updatedAt = now;
    lc.updatedBy = req.authUser?.id;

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

    addAuditLog({
      req,
      action: 'LIVE_CLASS_RECORDING_ATTACHED',
      entity: 'LiveClass',
      targetId: lc.id,
      details: `Attached recording ${rec.id} to live class ${lc.title}`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'live-classes');
    broadcastEvent('updated', 'recorded-classes');
    broadcastEvent('created', 'notifications');
    res.json({ success: true, liveClass: lc, recording: rec, liveClasses: db.liveClasses });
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
    res.json(db.liveClasses);
  });

  // Recorded Classes
  app.get('/api/recorded-classes', (req: AuthedRequest, res) => {
    if (req.authUser && isAdminRole(req.authUser.role)) {
      res.json(db.recordedClasses);
      return;
    }
    if (req.authUser?.role === 'teacher') {
      res.json(
        db.recordedClasses.filter(rc =>
          teacherCanAccessScope(req.authUser!, {
            courseId: rc.courseId,
            batchId: rc.batchId,
            programId: rc.programId
          })
        )
      );
      return;
    }
    const sanitized = db.recordedClasses.map(rec => {
      if (rec.isFreePreview || rec.accessRule === 'public' || rec.accessRule === 'preview') {
        return rec;
      }
      if (hasActiveCourseAccess(req.authUser, { courseId: rec.courseId, batchId: rec.batchId, programId: rec.programId })) {
        return rec;
      }
      return { ...rec, videoUrl: '' };
    });
    res.json(sanitized);
  });

  app.post('/api/recorded-classes', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    if (
      !teacherHasPermission(req.authUser!, 'course_manage') &&
      !teacherHasPermission(req.authUser!, 'manage_authorized_lessons')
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
    const newRec: RecordedClass = {
      ...req.body,
      programId: req.body.programId || matchedCourse?.programId || matchedBatch?.programId,
      id: req.body.id || 'rec-' + Date.now(),
      views: req.body.views || 1
    };
    const idx = db.recordedClasses.findIndex(r => r.id === newRec.id);
    if (idx !== -1) {
      db.recordedClasses[idx] = { ...db.recordedClasses[idx], ...newRec };
    } else {
      db.recordedClasses.unshift(newRec);
      db.notifications.unshift({
        id: 'notif-rec-' + Date.now(),
        title: `New Lecture Video: ${newRec.title}`,
        titleBn: `নতুন লেকচার ভিডিও আপলোড: ${newRec.titleBn || newRec.title}`,
        message: `Recorded lecture on ${newRec.chapter} is now available.`,
        messageBn: `${newRec.chapterBn || newRec.chapter} অধ্যায়ের লেকচার ভিডিও লাইব্রেরিতে যুক্ত হয়েছে।`,
        type: 'material',
        target: newRec.batchId ? 'batch' : newRec.courseId ? 'course' : 'all',
        targetId: newRec.batchId || newRec.courseId,
        createdBy: req.authUser?.id,
        createdByName: req.authUser?.name,
        createdAt: new Date().toISOString(),
        read: false
      });
    }
    addAuditLog({ req, action: 'RECORDING_SAVED', entity: 'RecordedClass', targetId: newRec.id, details: `Saved recording: ${newRec.title}` });
    saveDatabase(db);
    broadcastEvent('updated', 'recorded-classes');
    res.json(db.recordedClasses);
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

    const scopedLive = db.liveClasses.filter(
      lc =>
        (lc.batchId && scope.batchIds.has(lc.batchId)) ||
        (lc.courseId && scope.courseIds.has(lc.courseId)) ||
        (lc.programId && scope.programIds.has(lc.programId))
    );
    const todaysClasses = scopedLive.filter(
      lc => lc.status === 'live' || (lc.scheduledAt || '').startsWith(todayStr)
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

    const upcomingExams = db.exams.filter(
      ex =>
        !ex.archived &&
        ex.status === 'active' &&
        ((ex.courseId && scope.courseIds.has(ex.courseId)) ||
          (ex.programId && scope.programIds.has(ex.programId)))
    );

    const scopedStudents = db.users.filter(
      u => u.role === 'student' && canTeacherAccessStudent(targetTeacher, u)
    );
    const totalLessonsInScope = courses.reduce(
      (sum, c) => sum + (c.syllabus || []).reduce((s, ch) => s + (ch.lessons?.length || 0), 0),
      0
    );
    const studentActivity = scopedStudents.map(st => {
      const prog = db.studentProgress.find(p => p.studentId === st.id);
      const stAttempts = db.examAttempts.filter(a => a.studentId === st.id);
      const avgExamScore =
        stAttempts.length > 0
          ? Math.round(stAttempts.reduce((sum, a) => sum + a.percentage, 0) / stAttempts.length)
          : null;
      return {
        studentId: st.id,
        studentName: st.name,
        batchName: st.currentBatchName,
        attendanceRate: st.attendanceRate,
        lastActive: st.lastActive,
        avgExamScore,
        lessonsCompleted: prog?.completedLessonIds?.length || 0
      };
    });

    const recentAnnouncements = db.notifications
      .filter(
        n =>
          n.target === 'all' ||
          n.createdBy === targetTeacher.id ||
          (n.target === 'batch' && n.targetId && scope.batchIds.has(n.targetId)) ||
          (n.target === 'course' && n.targetId && scope.courseIds.has(n.targetId))
      )
      .slice(0, 10);

    const pendingDoubtsCount = db.doubts.filter(d => {
      if (d.status !== 'pending') return false;
      if (d.courseId && scope.courseIds.has(d.courseId)) return true;
      const st = db.users.find(u => u.id === d.studentId);
      return st ? canTeacherAccessStudent(targetTeacher, st) : false;
    }).length;

    const payload: TeacherDashboardData = {
      teacherId: targetTeacher.id,
      courses,
      batches,
      todaysClasses,
      upcomingLiveClasses,
      pendingAssignments,
      ungradedSubmissions,
      upcomingExams,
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

  // File Upload, Signed URL Minting & Protected Serving
  app.post('/api/uploads', requireAuth, (req: AuthedRequest, res) => {
    const { fileName, mimeType, dataBase64, visibility, courseId } = req.body as {
      fileName: string;
      mimeType: string;
      dataBase64: string;
      visibility?: 'public' | 'protected';
      courseId?: string;
    };
    if (!fileName || !dataBase64) {
      res.status(400).json({ error: 'fileName and dataBase64 are required.' });
      return;
    }
    const cleanB64 = dataBase64.includes('base64,') ? dataBase64.split('base64,')[1] : dataBase64;
    const buffer = Buffer.from(cleanB64, 'base64');
    const maxBytes = (db.appSettings.uploadMaxMb || 15) * 1024 * 1024;
    if (buffer.length > maxBytes) {
      res.status(413).json({ error: `File exceeds ${db.appSettings.uploadMaxMb || 15}MB upload limit.` });
      return;
    }
    const id = 'up-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
    const ext = path.extname(fileName).replace(/[^a-zA-Z0-9.]/g, '') || '.bin';
    const safeDiskName = `${id}${ext}`;
    fs.writeFileSync(path.join(getUploadDir(), safeDiskName), buffer);

    const asset: UploadedAsset = {
      id,
      name: fileName,
      mimeType: mimeType || 'application/octet-stream',
      sizeBytes: buffer.length,
      url: `/api/uploads/${id}`,
      visibility: visibility === 'protected' ? 'protected' : 'public',
      courseId: courseId || undefined,
      uploadedBy: req.authUser?.id || 'system',
      createdAt: new Date().toISOString()
    };
    db.uploads.unshift(asset);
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
      const allowed =
        isStaff ||
        rec.isFreePreview ||
        rec.accessRule === 'public' ||
        rec.accessRule === 'preview' ||
        hasActiveCourseAccess(req.authUser, { courseId: rec.courseId || courseId, batchId: rec.batchId, programId: rec.programId });
      if (!allowed) {
        res.status(403).json({ error: 'Enroll with an active subscription to stream this recorded class.' });
        return;
      }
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
      const isStaff = req.authUser && (isAdminRole(req.authUser.role) || req.authUser.role === 'teacher');
      const hasCourseEntitlement =
        req.authUser && asset.courseId
          ? hasActiveCourseAccess(req.authUser, { courseId: asset.courseId })
          : Boolean(req.authUser);
      if (!signed && !isStaff && !hasCourseEntitlement) {
        res.status(403).json({ error: 'Protected media requires a valid signed token or active enrollment.' });
        return;
      }
    }
    const ext = path.extname(asset.name).replace(/[^a-zA-Z0-9.]/g, '') || '.bin';
    const diskPath = path.join(getUploadDir(), `${asset.id}${ext}`);
    if (!fs.existsSync(diskPath)) {
      res.status(404).json({ error: 'File missing on disk' });
      return;
    }
    res.setHeader('Content-Type', asset.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${asset.name.replace(/"/g, '')}"`);
    res.setHeader('Cache-Control', asset.visibility === 'protected' ? 'private, max-age=300' : 'public, max-age=3600');
    fs.createReadStream(diskPath).pipe(res);
  });

  app.delete('/api/uploads/:id', requirePermission('content_manage', 'academic_structure'), (req: AuthedRequest, res) => {
    const asset = db.uploads.find(u => u.id === req.params.id);
    if (asset) {
      const ext = path.extname(asset.name).replace(/[^a-zA-Z0-9.]/g, '') || '.bin';
      const diskPath = path.join(getUploadDir(), `${asset.id}${ext}`);
      if (fs.existsSync(diskPath)) {
        try {
          fs.unlinkSync(diskPath);
        } catch {
          // ignore disk unlink error
        }
      }
      db.uploads = db.uploads.filter(u => u.id !== req.params.id);
      addAuditLog({ req, action: 'ASSET_DELETED', entity: 'UploadedAsset', targetId: asset.id, details: `Deleted media asset ${asset.name}` });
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
      db.studyMaterials[idx] = {
        ...db.studyMaterials[idx],
        ...data,
        programId: resolvedProgramId || db.studyMaterials[idx].programId,
        publicationStatus: pubStatus,
        published: pubStatus === 'published',
        archived: pubStatus === 'archived',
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
        createdBy: req.authUser?.id,
        updatedBy: req.authUser?.id,
        updatedAt: now
      };
      db.studyMaterials.unshift(newMat);
      addAuditLog({ req, action: 'MATERIAL_UPLOADED', entity: 'StudyMaterial', targetId: newMat.id, details: `Uploaded: ${newMat.title}` });
    }
    saveDatabase(db);
    broadcastEvent('updated', 'study-materials');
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
    saveDatabase(db);
    if (mat.downloadUrl && mat.downloadUrl.startsWith('/api/uploads/')) {
      const upId = mat.downloadUrl.replace('/api/uploads/', '').split('?')[0];
      const asset = db.uploads.find(u => u.id === upId);
      if (asset) {
        const ext = path.extname(asset.name).replace(/[^a-zA-Z0-9.]/g, '') || '.bin';
        const diskPath = path.join(getUploadDir(), `${asset.id}${ext}`);
        if (fs.existsSync(diskPath)) {
          res.setHeader('Content-Type', asset.mimeType);
          res.setHeader('Content-Disposition', `attachment; filename="${asset.name.replace(/"/g, '')}"`);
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
      completed,
      positionSeconds,
      lessonTitle,
      platform,
      bookmarkAction,
      bookmark,
      lessonNote
    } = req.body;
    const isStaff = req.authUser!.role === 'teacher' || isAdminRole(req.authUser!.role);
    const targetId = studentId && isStaff ? studentId : req.authUser!.id;
    let record = db.studentProgress.find(p => p.studentId === targetId);
    if (!record) {
      record = {
        studentId: targetId,
        completedLessonIds: [],
        completedRecordingIds: [],
        completedChapterIds: [],
        videoPositions: {},
        lessonNotes: {},
        bookmarks: [],
        learningHistory: [],
        updatedAt: new Date().toISOString()
      };
      db.studentProgress.push(record);
    }
    record.videoPositions = record.videoPositions || {};
    record.lessonNotes = record.lessonNotes || {};
    record.completedChapterIds = record.completedChapterIds || [];
    record.bookmarks = record.bookmarks || [];
    record.learningHistory = record.learningHistory || [];

    if (lessonNote && typeof lessonNote.lessonId === 'string' && typeof lessonNote.text === 'string') {
      record.lessonNotes[lessonNote.lessonId] = lessonNote.text.slice(0, 4000);
    }

    const now = new Date().toISOString();
    const resolvedPlatform: 'web' | 'mobile' = platform === 'mobile' ? 'mobile' : 'web';
    record.lastPlatform = resolvedPlatform;

    if (lessonId) {
      record.lastLessonId = lessonId;
      if (completed === true && !record.completedLessonIds.includes(lessonId)) {
        record.completedLessonIds.push(lessonId);
      } else if (completed === false) {
        record.completedLessonIds = record.completedLessonIds.filter(id => id !== lessonId);
      }
      if (typeof positionSeconds === 'number' && !Number.isNaN(positionSeconds)) {
        record.videoPositions[lessonId] = Math.max(0, Math.round(positionSeconds));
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
      if (completed === true && !record.completedRecordingIds.includes(recordingId)) {
        record.completedRecordingIds.push(recordingId);
      } else if (completed === false) {
        record.completedRecordingIds = record.completedRecordingIds.filter(id => id !== recordingId);
      }
      if (typeof positionSeconds === 'number' && !Number.isNaN(positionSeconds)) {
        record.videoPositions[recordingId] = Math.max(0, Math.round(positionSeconds));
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
      const matchedCourse = db.courses.find(c => c.id === courseId);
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
          itemId: bookmark.itemId,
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
    saveDatabase(db);
    broadcastEvent('updated', 'progress');
    res.json(record);
  });

  // Exams & Server-Authoritative Grading
  app.get('/api/exams', (req: AuthedRequest, res) => {
    const isStaff = req.authUser && (isAdminRole(req.authUser.role) || req.authUser.role === 'teacher');
    const list = isStaff ? db.exams : db.exams.filter(e => !e.archived);
    res.json(list.map(e => sanitizeExamForCaller(e, req.authUser)));
  });

  app.get('/api/exams/:id', (req: AuthedRequest, res) => {
    const exam = db.exams.find(e => e.id === req.params.id);
    if (!exam) {
      res.status(404).json({ error: 'Exam not found' });
      return;
    }
    res.json(sanitizeExamForCaller(exam, req.authUser));
  });

  app.post('/api/exams', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    if (
      !teacherHasPermission(req.authUser!, 'grading') &&
      !teacherHasPermission(req.authUser!, 'course_manage')
    ) {
      res.status(403).json({ error: 'Missing grading or course_manage permission for exams.' });
      return;
    }
    const examData = req.body;
    if (!teacherCanAccessScope(req.authUser!, { courseId: examData.courseId, batchId: examData.batchId })) {
      res.status(403).json({ error: 'You are not assigned to this course or batch.' });
      return;
    }
    const matchedCourse = examData.courseId ? db.courses.find(c => c.id === examData.courseId) : undefined;
    const resolvedProgramId = examData.programId || matchedCourse?.programId;
    const idx = examData.id ? db.exams.findIndex(e => e.id === examData.id) : -1;
    if (idx !== -1) {
      db.exams[idx] = { ...db.exams[idx], ...examData, programId: resolvedProgramId || db.exams[idx].programId };
      addAuditLog({ req, action: 'EXAM_UPDATED', entity: 'Exam', targetId: examData.id, details: `Updated exam: ${examData.title}` });
    } else {
      const newExam: Exam = {
        ...examData,
        programId: resolvedProgramId,
        id: 'exam-' + Date.now(),
        scheduledStart: examData.scheduledStart || new Date().toISOString(),
        scheduledEnd: examData.scheduledEnd || new Date(Date.now() + 86400000 * 7).toISOString(),
        status: examData.status || 'active',
        maxAttempts: examData.maxAttempts ?? 3,
        randomizeQuestions: examData.randomizeQuestions ?? false,
        questions: examData.questions || []
      };
      db.exams.unshift(newExam);
      addAuditLog({ req, action: 'EXAM_CREATED', entity: 'Exam', targetId: newExam.id, details: `Created exam: ${newExam.title}` });

      db.notifications.unshift({
        id: 'notif-exam-' + Date.now(),
        title: `Exam Published: ${newExam.title}`,
        titleBn: `নতুন পরীক্ষা প্রকাশিত হয়েছে: ${newExam.titleBn || newExam.title}`,
        message: `${newExam.totalMarks} Marks exam on ${newExam.subject} is now active.`,
        messageBn: `${newExam.subject} এর উপর ${newExam.totalMarks} নম্বরের মক টেস্ট সক্রিয় হয়েছে।`,
        type: 'exam',
        target: 'all',
        createdAt: new Date().toISOString(),
        read: false
      });
    }
    saveDatabase(db);
    broadcastEvent('updated', 'exams');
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
    const exam = db.exams.find(e => e.id === req.params.id);
    if (!exam || exam.archived) {
      res.status(404).json({ error: 'Exam not found or archived.' });
      return;
    }
    const studentId = req.authUser!.id;
    const isStaff = isAdminRole(req.authUser!.role) || req.authUser!.role === 'teacher';
    if (!isStaff && exam.status !== 'active') {
      res.status(403).json({ error: 'This exam is not currently active.' });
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
    let session = db.examSessions.find(
      s => s.examId === exam.id && s.studentId === studentId && !s.submittedAt && s.expiresAt > nowMs
    );
    if (!session) {
      session = {
        id: 'exsess-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
        examId: exam.id,
        studentId,
        startedAt: new Date(nowMs).toISOString(),
        expiresAt: nowMs + Math.max(1, exam.durationMinutes) * 60 * 1000,
        answers: {},
        markedForReview: {}
      };
      db.examSessions.unshift(session);
      saveDatabase(db);
    }

    const remainingSeconds = Math.max(0, Math.floor((session.expiresAt - Date.now()) / 1000));
    res.json({
      success: true,
      session,
      exam: sanitizeExamForCaller(exam, req.authUser),
      remainingSeconds
    });
  });

  app.post('/api/exams/:id/save-state', requireAuth, (req: AuthedRequest, res) => {
    db.examSessions = Array.isArray(db.examSessions) ? db.examSessions : [];
    const studentId = req.authUser!.id;
    const session = db.examSessions.find(
      s => s.examId === req.params.id && s.studentId === studentId && !s.submittedAt
    );
    if (!session) {
      res.status(404).json({ error: 'No active exam session found.' });
      return;
    }
    if (Date.now() > session.expiresAt + 30000) {
      res.status(400).json({ error: 'Exam timer has expired.' });
      return;
    }
    if (req.body?.answers && typeof req.body.answers === 'object') {
      session.answers = req.body.answers;
    }
    if (req.body?.markedForReview && typeof req.body.markedForReview === 'object') {
      session.markedForReview = req.body.markedForReview;
    }
    saveDatabase(db);
    res.json({
      success: true,
      remainingSeconds: Math.max(0, Math.floor((session.expiresAt - Date.now()) / 1000))
    });
  });

  app.post('/api/exams/submit', requireAuth, (req: AuthedRequest, res) => {
    const { examId, studentId, studentName, answers } = req.body;
    const exam = db.exams.find(e => e.id === examId);
    if (!exam) {
      res.status(404).json({ error: 'Exam not found' });
      return;
    }

    const effectiveStudentId = req.authUser?.id || studentId || 'user-student-rahul';
    const existingAttempts = db.examAttempts.filter(
      a => a.examId === examId && a.studentId === effectiveStudentId
    );
    if (exam.maxAttempts && existingAttempts.length >= exam.maxAttempts) {
      res.status(403).json({
        error: `Maximum attempts limit (${exam.maxAttempts}) reached for this exam.`
      });
      return;
    }

    db.examSessions = Array.isArray(db.examSessions) ? db.examSessions : [];
    const activeSession = db.examSessions.find(
      s => s.examId === examId && s.studentId === effectiveStudentId && !s.submittedAt
    );
    const maxDurationSecs = Math.max(60, exam.durationMinutes * 60);
    const startedAtIso = activeSession?.startedAt || new Date(Date.now() - 1000 * 60 * 5).toISOString();
    const elapsedSecs = activeSession
      ? Math.max(1, Math.min(maxDurationSecs, Math.round((Date.now() - new Date(startedAtIso).getTime()) / 1000)))
      : Math.min(maxDurationSecs, 300);

    if (activeSession) {
      if (Date.now() > activeSession.expiresAt + 60000) {
        // Clamp at full duration rather than rejecting valid auto-submit just slightly delayed by network
      }
      activeSession.submittedAt = new Date().toISOString();
    }

    const submittedAnswers = answers || activeSession?.answers || {};

    let score = 0;
    let correctCount = 0;
    let incorrectCount = 0;
    let unattemptedCount = 0;
    const topicScores: Record<string, { score: number; total: number }> = {};

    exam.questions.forEach(q => {
      if (!topicScores[q.topic]) {
        topicScores[q.topic] = { score: 0, total: 0 };
      }
      topicScores[q.topic].total += q.marks;

      const givenAnswer = submittedAnswers?.[q.id];
      const isEmptyArray = Array.isArray(givenAnswer) && givenAnswer.length === 0;
      if (givenAnswer === undefined || givenAnswer === null || givenAnswer === '' || isEmptyArray) {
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
      } else if (q.type === 'short_answer') {
        if (q.acceptableAnswers && q.acceptableAnswers.length > 0) {
          const norm = String(givenAnswer).trim().toLowerCase();
          isCorrect = q.acceptableAnswers.some(a => norm.includes(a.trim().toLowerCase()));
        } else {
          isCorrect = String(givenAnswer).trim().length >= 3;
        }
      }

      if (isCorrect) {
        score += q.marks;
        correctCount++;
        topicScores[q.topic].score += q.marks;
      } else {
        score -= exam.negativeMarking || 0;
        incorrectCount++;
      }
    });

    const finalScore = Math.max(0, Math.round(score * 10) / 10);
    const percentage = exam.totalMarks > 0 ? Math.round((finalScore / exam.totalMarks) * 100) : 0;

    const attempt: ExamAttempt = {
      id: 'att-' + Date.now(),
      examId,
      examTitle: exam.titleBn || exam.title,
      studentId: effectiveStudentId,
      studentName: req.authUser?.name || studentName || 'Student',
      startedAt: startedAtIso,
      submittedAt: new Date().toISOString(),
      timeTakenSeconds: elapsedSecs,
      score: finalScore,
      totalMarks: exam.totalMarks,
      percentage,
      passed: finalScore >= exam.passMarks,
      correctCount,
      incorrectCount,
      unattemptedCount,
      answers: submittedAnswers,
      topicPerformance: Object.entries(topicScores).map(([topic, data]) => ({
        topic,
        score: Math.max(0, Math.round(data.score * 10) / 10),
        total: data.total
      }))
    };

    db.examAttempts.unshift(attempt);
    const student = db.users.find(u => u.id === effectiveStudentId);
    if (student) {
      student.examAttemptsCount = (student.examAttemptsCount || 0) + 1;
    }
    addAuditLog({
      req,
      userName: attempt.studentName,
      userRole: 'student',
      action: 'EXAM_SUBMISSION',
      entity: 'ExamAttempt',
      targetId: attempt.id,
      details: `${exam.title}: Scored ${finalScore}/${exam.totalMarks} in ${elapsedSecs}s`
    });
    saveDatabase(db);
    broadcastEvent('created', 'exam-attempts');
    res.json({ success: true, attempt, questionsWithSolutions: exam.questions });
  });

  app.get('/api/exam-attempts', requireAuth, (req: AuthedRequest, res) => {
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
        const examOk = exam && ((exam.courseId && scope.courseIds.has(exam.courseId)) || (exam.programId && scope.programIds.has(exam.programId)));
        const stOk = st ? canTeacherAccessStudent(req.authUser!, st) : false;
        return Boolean(examOk || stOk);
      });
      if (studentId) list = list.filter(a => a.studentId === studentId);
    } else if (studentId) {
      list = list.filter(a => a.studentId === studentId);
    }
    if (examId) list = list.filter(a => a.examId === examId);
    res.json(list);
  });

  app.get('/api/exam-attempts/:studentId', requireAuth, (req: AuthedRequest, res) => {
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
    res.json(db.examAttempts.filter(a => a.studentId === req.params.studentId));
  });

  // Assignments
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
      const st = req.authUser;
      const stBatchIds = new Set([
        ...(st.currentBatchId ? [st.currentBatchId] : []),
        ...db.batches.filter(b => b.studentIds?.includes(st.id)).map(b => b.id)
      ]);
      const stCourseIds = new Set(st.enrolledCourseIds || []);
      const stProgIds = new Set(st.enrolledProgramIds || []);
      res.json(
        db.assignments.filter(a => {
          if (!a.batchId && !a.courseId && !a.programId) return true;
          if (a.batchId && stBatchIds.has(a.batchId)) return true;
          if (a.courseId && stCourseIds.has(a.courseId)) return true;
          if (a.programId && stProgIds.has(a.programId)) return true;
          return false;
        })
      );
      return;
    }
    res.json(db.assignments);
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
    const asgData = req.body;
    const matchedBatch = asgData.batchId ? db.batches.find(b => b.id === asgData.batchId) : undefined;
    const resolvedCourseId = asgData.courseId || matchedBatch?.courseId;
    const resolvedProgramId = asgData.programId || matchedBatch?.programId;

    if (!teacherCanAccessScope(req.authUser!, { batchId: asgData.batchId, courseId: resolvedCourseId, programId: resolvedProgramId })) {
      res.status(403).json({ error: 'You are not assigned to this batch or course.' });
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
      db.assignments[idx] = {
        ...existing,
        ...asgData,
        courseId: resolvedCourseId || existing.courseId,
        programId: resolvedProgramId || existing.programId,
        updatedAt: now
      };
      addAuditLog({ req, action: 'ASSIGNMENT_UPDATED', entity: 'Assignment', targetId: asgData.id, details: `Updated ${asgData.title || existing.title}` });
    } else {
      const newAsg: Assignment = {
        ...asgData,
        id: asgData.id || 'asg-' + Date.now(),
        courseId: resolvedCourseId,
        programId: resolvedProgramId,
        teacherId: asgData.teacherId || req.authUser?.id,
        status: asgData.status || 'open',
        submissionRule: asgData.submissionRule || 'file_or_text',
        createdAt: now,
        updatedAt: now
      };
      db.assignments.unshift(newAsg);
      db.notifications.unshift({
        id: 'notif-asg-' + Date.now(),
        title: `New Assignment: ${newAsg.title}`,
        titleBn: `নতুন অ্যাসাইনমেন্ট: ${newAsg.titleBn || newAsg.title}`,
        message: `Due by ${newAsg.deadline}. Total marks: ${newAsg.totalMarks}.`,
        messageBn: `জমা দেওয়ার শেষ তারিখ ${newAsg.deadline}। মোট নম্বর: ${newAsg.totalMarks}।`,
        type: 'announcement',
        target: newAsg.batchId ? 'batch' : newAsg.courseId ? 'course' : 'all',
        targetId: newAsg.batchId || newAsg.courseId,
        createdBy: req.authUser?.id,
        createdByName: req.authUser?.name,
        createdAt: now,
        read: false
      });
      addAuditLog({ req, action: 'ASSIGNMENT_CREATED', entity: 'Assignment', targetId: newAsg.id, details: `Created ${newAsg.title}` });
    }
    saveDatabase(db);
    broadcastEvent('updated', 'assignments');
    res.json(db.assignments);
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
      res.json(db.assignmentSubmissions.filter(s => s.studentId === req.authUser!.id));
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
    const { assignmentId, studentId, studentName, notes, fileName, fileUrl } = req.body;
    const asg = db.assignments.find(a => a.id === assignmentId);
    if (!asg) {
      res.status(404).json({ error: 'Assignment not found' });
      return;
    }
    if (asg.status === 'closed') {
      res.status(400).json({ error: 'This assignment is closed for submissions.' });
      return;
    }
    const submission: AssignmentSubmission = {
      id: 'subm-' + Date.now(),
      assignmentId,
      assignmentTitle: asg.titleBn || asg.title || 'Assignment',
      studentId: req.authUser?.id || studentId,
      studentName: req.authUser?.name || studentName,
      submittedAt: new Date().toISOString(),
      fileName: fileName || 'Physics_Assignment_Solution.pdf',
      fileUrl,
      notes: notes || '',
      status: 'submitted'
    };
    db.assignmentSubmissions.unshift(submission);
    addAuditLog({ req, action: 'ASSIGNMENT_SUBMITTED', entity: 'AssignmentSubmission', targetId: submission.id, details: `Submitted: ${submission.assignmentTitle}` });
    saveDatabase(db);
    broadcastEvent('created', 'assignments');
    res.json({ success: true, submission });
  });

  app.post('/api/assignments/grade', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    if (!teacherHasPermission(req.authUser!, 'grading')) {
      res.status(403).json({ error: 'Missing grading permission.' });
      return;
    }
    const { submissionId, marksAwarded, feedback } = req.body;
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
    sub.marksAwarded = marksAwarded;
    sub.feedback = feedback;
    sub.status = 'graded';
    sub.gradedBy = req.authUser?.id;
    sub.gradedByName = req.authUser?.name;
    sub.gradedAt = new Date().toISOString();
    addAuditLog({
      req,
      action: 'ASSIGNMENT_GRADED',
      entity: 'AssignmentSubmission',
      targetId: sub.id,
      details: `Graded ${sub.assignmentTitle} for ${sub.studentName}: ${marksAwarded}`
    });
    saveDatabase(db);
    broadcastEvent('updated', 'assignments');
    res.json({ success: true, submission: sub, submissions: db.assignmentSubmissions });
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
    const { studentId, studentName, studentPhone, courseId, courseTitle, chapter, subject, questionText } = req.body;
    if (!questionText) {
      res.status(400).json({ error: 'Question text is required' });
      return;
    }
    const newDoubt: StudentDoubt = {
      id: 'doubt-' + Date.now(),
      studentId: req.authUser?.id || studentId || 'user-student-rahul',
      studentName: req.authUser?.name || studentName || 'Student',
      studentPhone: req.authUser?.phone || studentPhone || '8972263462',
      courseId,
      courseTitle,
      chapter: chapter || 'General Physics',
      subject: subject || 'Physics',
      questionText,
      status: 'pending',
      createdAt: new Date().toISOString()
    };
    db.doubts.unshift(newDoubt);
    addAuditLog({ req, action: 'DOUBT_SUBMITTED', entity: 'StudentDoubt', targetId: newDoubt.id, details: `Doubt on ${chapter}` });
    saveDatabase(db);
    broadcastEvent('created', 'doubts');
    res.json({ success: true, doubt: newDoubt, doubts: db.doubts });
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

  // Formulas
  app.get('/api/formulas', (_req, res) => {
    res.json(INITIAL_FORMULAS);
  });

  // Coupons & Orders & Refunds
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
    const saved: Coupon = {
      code: upper,
      discountPercent: Number(c.discountPercent) || 10,
      maxDiscount: Number(c.maxDiscount) || 500,
      validUntil: c.validUntil || '2026-12-31',
      active: c.active !== undefined ? c.active : true,
      description: c.description || ''
    };
    if (idx !== -1) {
      db.coupons[idx] = saved;
    } else {
      db.coupons.unshift(saved);
    }
    addAuditLog({ req, action: 'COUPON_SAVED', entity: 'Coupon', targetId: upper, details: `Coupon ${upper} (${saved.discountPercent}%) saved` });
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

  app.post('/api/coupons/validate', (req, res) => {
    const { code } = req.body;
    const coupon = db.coupons.find(c => c.code.toUpperCase() === (code || '').trim().toUpperCase() && c.active);
    if (!coupon) {
      res.status(400).json({ valid: false, message: 'Invalid or expired coupon code' });
      return;
    }
    res.json({ valid: true, coupon });
  });

  app.get('/api/orders', requireAuth, (req: AuthedRequest, res) => {
    if (isAdminRole(req.authUser!.role)) {
      res.json(db.orders);
      return;
    }
    res.json(db.orders.filter(o => o.studentId === req.authUser!.id));
  });

  const checkoutLimiter = createRateLimiter(20, 60 * 1000);

  app.post('/api/orders/checkout', requireAuth, checkoutLimiter, (req: AuthedRequest, res) => {
    const { studentId, studentName, studentEmail, studentPhone, courseId, couponCode, paymentMethod } = req.body;
    const course = db.courses.find(c => c.id === courseId);
    if (!course) {
      res.status(404).json({ error: 'Course not found' });
      return;
    }

    let discount = 0;
    if (couponCode) {
      const coupon = db.coupons.find(c => c.code.toUpperCase() === String(couponCode).trim().toUpperCase() && c.active);
      if (coupon) {
        discount = Math.min((course.price * coupon.discountPercent) / 100, coupon.maxDiscount);
      }
    }

    const finalAmount = Math.max(0, Math.round(course.price - discount));
    const gatewayConfigured = PaymentGatewayAdapter.isConfigured();

    // Never fake payment gateway success for paid courses when external gateway credentials are unconfigured
    const orderStatus: PaymentOrder['status'] =
      finalAmount === 0 ? 'completed' : gatewayConfigured ? 'pending' : 'pending';

    const effectiveId = req.authUser!.id || studentId;
    const newOrder: PaymentOrder = {
      id: 'ord-' + Date.now(),
      studentId: effectiveId,
      studentName: req.authUser?.name || studentName || 'Student',
      studentEmail: req.authUser?.email || studentEmail || 'student@physicsforward.in',
      studentPhone: req.authUser?.phone || studentPhone || '8972263462',
      courseId,
      courseTitle: course.titleBn || course.title,
      amount: finalAmount,
      originalAmount: course.price,
      couponCode,
      discountAmount: discount,
      status: orderStatus,
      transactionId: finalAmount === 0 ? 'FREE-PFW-' + Date.now() : 'ORD-PFW-' + Math.floor(100000 + Math.random() * 900000),
      paymentMethod:
        finalAmount === 0
          ? 'FREE_ENROLLMENT'
          : paymentMethod || (gatewayConfigured ? 'GATEWAY_PENDING' : 'MANUAL_VERIFICATION_PENDING'),
      createdAt: new Date().toISOString(),
      invoiceNumber: 'INV-PFW-' + Math.floor(1000 + Math.random() * 9000)
    };

    db.orders.unshift(newOrder);

    if (orderStatus === 'completed') {
      syncEnrollmentState({
        studentId: newOrder.studentId,
        courseId,
        status: 'active',
        sourceOrderId: newOrder.id
      });
    } else {
      syncEnrollmentState({
        studentId: newOrder.studentId,
        courseId,
        status: 'pending',
        sourceOrderId: newOrder.id
      });
    }

    addAuditLog({
      req,
      userName: newOrder.studentName,
      userRole: 'student',
      action: orderStatus === 'completed' ? 'FREE_COURSE_ENROLLED' : 'PAYMENT_ORDER_PENDING_VERIFICATION',
      entity: 'PaymentOrder',
      targetId: newOrder.id,
      details: `${course.title} ₹${finalAmount} (${orderStatus})`
    });
    saveDatabase(db);
    broadcastEvent('created', 'orders');
    broadcastEvent('updated', 'enrollments');
    res.json({
      success: true,
      gatewayConfigured,
      requiresVerification: orderStatus === 'pending',
      order: newOrder
    });
  });

  // Authoritative Admin Payment Verification (activates pending offline/UPI/Contai desk order)
  app.post('/api/orders/:id/verify', requirePermission('financial_reports'), (req: AuthedRequest, res) => {
    const order = db.orders.find(o => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    const prev = order.status;
    order.status = 'completed';
    if (req.body?.transactionId) {
      order.transactionId = String(req.body.transactionId).trim();
    }
    syncEnrollmentState({
      studentId: order.studentId,
      courseId: order.courseId,
      status: 'active',
      sourceOrderId: order.id,
      updatedBy: req.authUser?.id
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
    res.json({ success: true, order, orders: db.orders });
  });

  // Clean External Payment Webhook Integration Endpoint (HMAC verified when configured)
  app.post('/api/payments/webhook', (req, res) => {
    const signature = (req.headers['x-webhook-signature'] || req.headers['x-razorpay-signature']) as string | undefined;
    const result = PaymentGatewayAdapter.verifyWebhookSignature(JSON.stringify(req.body || {}), signature);
    if (result.mode === 'unconfigured') {
      res.status(501).json({ error: result.reason });
      return;
    }
    if (!result.verified) {
      res.status(401).json({ error: result.reason });
      return;
    }
    const orderId = req.body?.orderId;
    const order = db.orders.find(o => o.id === orderId);
    if (order && req.body?.event === 'payment.captured') {
      order.status = 'completed';
      syncEnrollmentState({
        studentId: order.studentId,
        courseId: order.courseId,
        status: 'active',
        sourceOrderId: order.id
      });
      saveDatabase(db);
      broadcastEvent('updated', 'orders');
      broadcastEvent('updated', 'enrollments');
    }
    res.json({ received: true });
  });

  app.post('/api/orders/:id/refund', requirePermission('refund_orders'), (req: AuthedRequest, res) => {
    const order = db.orders.find(o => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    const prev = order.status;
    order.status = 'refunded';
    order.refundReason = req.body.reason || 'Admin approved refund';
    order.refundedAt = new Date().toISOString();

    syncEnrollmentState({
      studentId: order.studentId,
      courseId: order.courseId,
      status: 'cancelled',
      sourceOrderId: order.id,
      notes: order.refundReason,
      updatedBy: req.authUser?.id
    });

    addAuditLog({
      req,
      action: 'ORDER_REFUNDED',
      entity: 'PaymentOrder',
      targetId: order.id,
      details: `Refunded ₹${order.amount} for ${order.studentName}: ${order.refundReason}`,
      prevValueSummary: prev,
      newValueSummary: 'refunded'
    });
    saveDatabase(db);
    broadcastEvent('updated', 'orders');
    broadcastEvent('updated', 'enrollments');
    res.json({ success: true, order, orders: db.orders });
  });

  // Contact Enquiries
  app.get('/api/enquiries', requirePermission('support_enquiries', 'student_database'), (_req, res) => {
    res.json(db.enquiries);
  });

  app.post('/api/enquiries', createRateLimiter(15, 60 * 1000), (req: AuthedRequest, res) => {
    const { name, email, phone, subject, message } = req.body;
    if (!name || !phone || !message) {
      res.status(400).json({ error: 'Name, Phone and Message are required' });
      return;
    }
    const newEnq: ContactEnquiry = {
      id: 'enq-' + Date.now(),
      name,
      email: email || '',
      phone,
      subject: subject || 'General Admission Enquiry',
      message,
      status: 'new',
      createdAt: new Date().toISOString()
    };
    db.enquiries.unshift(newEnq);
    addAuditLog({
      req,
      userName: name,
      userRole: 'student',
      action: 'ENQUIRY_SUBMITTED',
      entity: 'ContactEnquiry',
      targetId: newEnq.id,
      details: `Enquiry from ${name} (${phone})`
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

  // Notifications (with per-user read/unread persistence)
  function getCallerNotifications(user: User | undefined): AppNotification[] {
    let list: AppNotification[];
    if (user && isAdminRole(user.role)) {
      list = db.notifications;
    } else if (user?.role === 'teacher') {
      const scope = getTeacherAuthorizedScope(user);
      list = db.notifications.filter(n => {
        if (n.target === 'all') return true;
        if (n.createdBy === user.id) return true;
        if (n.target === 'batch' && n.targetId && scope.batchIds.has(n.targetId)) return true;
        if (n.target === 'course' && n.targetId && scope.courseIds.has(n.targetId)) return true;
        if (n.target === 'individual' && n.targetId === user.id) return true;
        return false;
      });
    } else if (user?.role === 'student') {
      const stBatchIds = new Set([
        ...(user.currentBatchId ? [user.currentBatchId] : []),
        ...db.batches.filter(b => b.studentIds?.includes(user.id)).map(b => b.id)
      ]);
      list = db.notifications.filter(n => {
        if (n.target === 'all') return true;
        if (n.target === 'board' && n.targetId && n.targetId === user.boardId) return true;
        if (n.target === 'class' && n.targetId && n.targetId === user.classId) return true;
        if (n.target === 'program' && n.targetId && (user.enrolledProgramIds || []).includes(n.targetId)) return true;
        if (n.target === 'course' && n.targetId && (user.enrolledCourseIds || []).includes(n.targetId)) return true;
        if (n.target === 'batch' && n.targetId && stBatchIds.has(n.targetId)) return true;
        if (n.target === 'individual' && n.targetId === user.id) return true;
        return false;
      });
    } else {
      list = db.notifications.filter(n => n.target === 'all');
    }

    if (!user) return list;
    return list.map(n => ({
      ...n,
      read: Array.isArray(n.readBy) ? n.readBy.includes(user.id) : Boolean(n.read)
    }));
  }

  app.get('/api/notifications', (req: AuthedRequest, res) => {
    res.json(getCallerNotifications(req.authUser));
  });

  app.post('/api/notifications/mark-read', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.authUser!.id;
    const { notificationId, all } = req.body || {};
    const visibleIds = new Set(getCallerNotifications(req.authUser).map(n => n.id));
    db.notifications.forEach(n => {
      if (!visibleIds.has(n.id)) return;
      if (all === true || n.id === notificationId) {
        n.readBy = Array.isArray(n.readBy) ? n.readBy : [];
        if (!n.readBy.includes(uid)) n.readBy.push(uid);
      }
    });
    saveDatabase(db);
    res.json({ success: true, notifications: getCallerNotifications(req.authUser) });
  });

  app.post('/api/notifications', requireAdminOrTeacher, (req: AuthedRequest, res) => {
    const body = req.body as Partial<AppNotification>;
    const target = body.target || 'all';
    const targetId = body.targetId;

    if (req.authUser!.role === 'teacher') {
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
      if (target === 'batch' && !teacherCanAccessScope(req.authUser!, { batchId: targetId })) {
        res.status(403).json({ error: 'You are not assigned to this batch.' });
        return;
      }
      if (target === 'course' && !teacherCanAccessScope(req.authUser!, { courseId: targetId })) {
        res.status(403).json({ error: 'You are not assigned to this course.' });
        return;
      }
      if (target === 'individual') {
        const st = db.users.find(u => u.id === targetId && u.role === 'student');
        if (!st || !canTeacherAccessStudent(req.authUser!, st)) {
          res.status(403).json({ error: 'You are not assigned to message this student.' });
          return;
        }
      }
    }

    const newNotif: AppNotification = {
      ...body,
      title: body.title || 'Announcement',
      titleBn: body.titleBn || body.title || 'ঘোষণা',
      message: body.message || '',
      messageBn: body.messageBn || body.message || '',
      type: body.type || 'announcement',
      target,
      targetId,
      createdBy: req.authUser?.id,
      createdByName: req.authUser?.name,
      id: 'notif-' + Date.now(),
      createdAt: new Date().toISOString(),
      read: false,
      readBy: []
    };
    db.notifications.unshift(newNotif);
    addAuditLog({
      req,
      action: 'NOTIFICATION_BROADCAST',
      entity: 'AppNotification',
      targetId: newNotif.id,
      details: `Target=${newNotif.target}${newNotif.targetId ? `(${newNotif.targetId})` : ''}: ${newNotif.title}`
    });
    saveDatabase(db);
    broadcastEvent('created', 'notifications');
    res.json(db.notifications);
  });

  // Practice Question Bank & Student History
  function getPracticeBank(user: User | undefined): PracticeQuestionItem[] {
    const isStaff = user && (isAdminRole(user.role) || user.role === 'teacher');
    return db.exams
      .filter(ex => !ex.archived && (isStaff || ex.status === 'active' || ex.status === 'completed'))
      .flatMap(ex =>
        (ex.questions || []).map(q => ({
          ...q,
          examId: ex.id,
          programId: ex.programId,
          classLevel: ex.classLevel,
          subject: ex.subject,
          examTitle: ex.titleBn || ex.title
        }))
      );
  }

  function getOrInitPracticeState(studentId: string): StudentPracticeState {
    db.practiceStates = Array.isArray(db.practiceStates) ? db.practiceStates : [];
    let state = db.practiceStates.find(s => s.studentId === studentId);
    if (!state) {
      state = {
        studentId,
        bookmarkedQuestionIds: [],
        mistakeQuestionIds: [],
        history: []
      };
      db.practiceStates.push(state);
    }
    return state;
  }

  app.get('/api/practice/questions', (req: AuthedRequest, res) => {
    const { programId, classLevel, subject, topic, difficulty, type, examId, search } = req.query;
    const isStaff = req.authUser && (isAdminRole(req.authUser.role) || req.authUser.role === 'teacher');
    const items = getPracticeBank(req.authUser).filter(q => {
      if (programId && programId !== 'all' && q.programId !== String(programId)) return false;
      if (classLevel && classLevel !== 'all' && !q.classLevel.toLowerCase().includes(String(classLevel).toLowerCase())) return false;
      if (subject && subject !== 'all' && !q.subject.toLowerCase().includes(String(subject).toLowerCase())) return false;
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
              acceptableAnswers: undefined
            }
      )
    );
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

  app.post('/api/practice/check', requireAuth, (req: AuthedRequest, res) => {
    const { questionId, answer } = req.body || {};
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

    const state = getOrInitPracticeState(req.authUser!.id);
    if (isCorrect) {
      state.mistakeQuestionIds = state.mistakeQuestionIds.filter(id => id !== q.id);
    } else if (!state.mistakeQuestionIds.includes(q.id)) {
      state.mistakeQuestionIds.unshift(q.id);
    }
    state.history = [
      {
        id: 'ph-' + Date.now(),
        questionId: q.id,
        questionText: q.questionTextBn || q.questionText,
        topic: q.topic,
        subject: q.subject,
        difficulty: q.difficulty,
        isCorrect,
        givenAnswer: answer,
        attemptedAt: new Date().toISOString()
      },
      ...state.history
    ].slice(0, 100);

    saveDatabase(db);
    res.json({
      success: true,
      isCorrect,
      correctAnswerLabel,
      explanationBn: q.explanationBn,
      explanationEn: q.explanationEn,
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

    const matchedPrograms = db.programs
      .filter(
        p =>
          p.active &&
          !p.archived &&
          p.displayOnWebsite !== false &&
          (p.name.toLowerCase().includes(rawQ) ||
            (p.nameBn || '').toLowerCase().includes(rawQ) ||
            (p.subject || '').toLowerCase().includes(rawQ) ||
            (p.description || '').toLowerCase().includes(rawQ))
      )
      .slice(0, 8)
      .map(p => ({
        id: p.id,
        code: p.code,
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
      const courseMatch =
        c.title.toLowerCase().includes(rawQ) ||
        (c.titleBn || '').toLowerCase().includes(rawQ) ||
        (c.subject || '').toLowerCase().includes(rawQ) ||
        (c.description || '').toLowerCase().includes(rawQ);
      if (courseMatch) {
        courses.push({
          id: c.id,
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
          if (ch.title.toLowerCase().includes(rawQ) || (ch.titleBn || '').toLowerCase().includes(rawQ)) {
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
              if (
                l.title.toLowerCase().includes(rawQ) ||
                (l.titleBn || '').toLowerCase().includes(rawQ) ||
                (l.description || '').toLowerCase().includes(rawQ)
              ) {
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
        return (
          r.title.toLowerCase().includes(rawQ) ||
          (r.titleBn || '').toLowerCase().includes(rawQ) ||
          r.chapter.toLowerCase().includes(rawQ) ||
          r.subject.toLowerCase().includes(rawQ)
        );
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
        return (
          m.title.toLowerCase().includes(rawQ) ||
          (m.titleBn || '').toLowerCase().includes(rawQ) ||
          m.chapter.toLowerCase().includes(rawQ) ||
          m.subject.toLowerCase().includes(rawQ)
        );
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
            return (
              ex.title.toLowerCase().includes(rawQ) ||
              (ex.titleBn || '').toLowerCase().includes(rawQ) ||
              ex.subject.toLowerCase().includes(rawQ)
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
          .filter(
            q =>
              q.questionText.toLowerCase().includes(rawQ) ||
              (q.questionTextBn || '').toLowerCase().includes(rawQ) ||
              q.topic.toLowerCase().includes(rawQ) ||
              q.subject.toLowerCase().includes(rawQ)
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

    const announcements = getCallerNotifications(caller)
      .filter(
        n =>
          n.title.toLowerCase().includes(rawQ) ||
          (n.titleBn || '').toLowerCase().includes(rawQ) ||
          n.message.toLowerCase().includes(rawQ) ||
          (n.messageBn || '').toLowerCase().includes(rawQ)
      )
      .slice(0, 8)
      .map(n => ({
        id: n.id,
        title: n.title,
        titleBn: n.titleBn,
        type: n.type,
        createdAt: n.createdAt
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
      announcements
    });
  });

  // SEO Crawling & Sitemap (dynamically derived from live published catalog)
  app.get('/robots.txt', (req, res) => {
    const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
    const host = req.get('host') || 'localhost:3000';
    const origin = `${proto}://${host}`;
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /api/',
        'Disallow: /admin',
        'Disallow: /teacher',
        'Disallow: /dashboard',
        'Disallow: /student-app',
        `Sitemap: ${origin}/sitemap.xml`
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
    const host = req.get('host') || 'localhost:3000';
    const origin = `${proto}://${host}`;
    const escapeXml = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    const urls: { loc: string; lastmod?: string; priority: string }[] = [
      { loc: `${origin}/`, priority: '1.0' }
    ];

    db.programs
      .filter(p => p.active && !p.archived && p.displayOnWebsite !== false)
      .forEach(p => {
        urls.push({
          loc: `${origin}/?program=${encodeURIComponent(p.id)}`,
          lastmod: (p.updatedAt || p.createdAt || new Date().toISOString()).split('T')[0],
          priority: '0.9'
        });
      });

    db.courses
      .filter(c => {
        const pubStatus = c.publicationStatus || (c.archived ? 'archived' : c.published === false ? 'unpublished' : 'published');
        return !c.archived && c.published !== false && pubStatus === 'published' && c.displayOnWebsite !== false;
      })
      .forEach(c => {
        urls.push({
          loc: `${origin}/?course=${encodeURIComponent(c.id)}`,
          lastmod: (c.updatedAt || c.createdAt || new Date().toISOString()).split('T')[0],
          priority: '0.8'
        });
      });

    const xml =
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      urls
        .map(
          u =>
            `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n${u.lastmod ? `    <lastmod>${escapeXml(u.lastmod)}</lastmod>\n` : ''}    <priority>${u.priority}</priority>\n  </url>`
        )
        .join('\n') +
      `\n</urlset>`;
    res.type('application/xml').send(xml);
  });

  // Audit Logs
  app.get('/api/audit-logs', requirePermission('security_config', 'financial_reports'), (_req, res) => {
    res.json(db.auditLogs);
  });

  // Vite Middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PHYSICS FORWARD Server running on http://localhost:${PORT}`);
  });
}

startServer();
