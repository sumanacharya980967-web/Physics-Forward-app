import {
  AppNotification,
  LiveClass,
  NotificationAudience,
  NotificationCategory,
  NotificationChannel,
  NotificationDeepLink,
  NotificationDeliveryRecord,
  NotificationEventType,
  NotificationLegacyType,
  NotificationPreferences,
  NotificationPriority,
  NotificationReadState,
  NotificationStatus,
  NotificationSystemConfig,
  NotificationTemplate,
  NotificationAnalyticsReport,
  User,
  UserDeviceRegistration
} from '../src/types';
import { DatabaseState, DEFAULT_NOTIFICATION_SYSTEM_CONFIG, isAdminRole } from './store';
import { NotificationTransportAdapter } from './integrations';

export function sanitizeRichTextInput(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
    .replace(/<(iframe|object|embed|svg|form|meta|link|base)[\s\S]*?>[\s\S]*?<\/\1>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/javascript:/gi, '')
    .replace(/vbscript:/gi, '')
    .replace(/data:text\/html/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeDeepLink(raw: unknown): NotificationDeepLink | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const allowedSections = new Set([
    'live',
    'exams',
    'assignments',
    'results',
    'materials',
    'payments',
    'courses',
    'batches',
    'notifications',
    'dashboard'
  ]);
  const out: NotificationDeepLink = {};
  if (typeof obj.section === 'string' && allowedSections.has(obj.section)) {
    out.section = obj.section as NotificationDeepLink['section'];
  }
  const idKeys: (keyof NotificationDeepLink)[] = [
    'courseId',
    'batchId',
    'lessonId',
    'liveClassId',
    'recordedClassId',
    'materialId',
    'examId',
    'assignmentId',
    'attemptId',
    'orderId',
    'invoiceId'
  ];
  for (const k of idKeys) {
    const val = obj[k];
    if (typeof val === 'string' && val.trim()) {
      (out as Record<string, string>)[k] = sanitizeRichTextInput(val);
    }
  }
  if (typeof obj.url === 'string' && obj.url.trim()) {
    const trimmed = obj.url.trim();
    if (trimmed.startsWith('/api/')) {
      out.url = trimmed;
    } else {
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          out.url = parsed.toString();
        }
      } catch {
        // reject malformed or unsafe scheme URLs (javascript:, data:, etc.)
      }
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function getNotificationSystemConfig(db: DatabaseState): NotificationSystemConfig {
  return {
    ...DEFAULT_NOTIFICATION_SYSTEM_CONFIG,
    ...(db.notificationSystemConfig || {})
  };
}

export function getOrCreateUserNotificationPreferences(
  db: DatabaseState,
  userId: string
): NotificationPreferences {
  db.notificationPreferences = Array.isArray(db.notificationPreferences)
    ? db.notificationPreferences
    : [];
  let prefs = db.notificationPreferences.find(p => p.userId === userId);
  if (!prefs) {
    prefs = {
      userId,
      liveClassReminders: true,
      assignmentReminders: true,
      examReminders: true,
      results: true,
      courseUpdates: true,
      generalAnnouncements: true,
      promotional: false,
      essentialCommerceMandatory: true,
      securityMandatory: true,
      preferredLanguage: 'auto',
      channels: {
        inApp: true,
        web: true,
        push: true,
        email: true,
        sms: false,
        whatsapp: false
      },
      updatedAt: new Date().toISOString()
    };
    db.notificationPreferences.push(prefs);
  }
  return prefs;
}

export function mapCategoryFromEventOrType(
  category?: NotificationCategory,
  type?: NotificationLegacyType,
  eventType?: NotificationEventType
): NotificationCategory {
  if (category) return category;
  if (eventType) {
    if (eventType.startsWith('live_class') || eventType === 'recording_available') return 'live_class';
    if (
      eventType.startsWith('payment_') ||
      eventType.startsWith('refund_') ||
      eventType === 'invoice_available'
    ) {
      return 'commerce';
    }
    if (
      eventType.startsWith('enrollment_') ||
      eventType.startsWith('batch_') ||
      eventType.startsWith('course_access')
    ) {
      return 'enrollment';
    }
    if (
      ['important_announcement', 'maintenance_notice', 'platform_update', 'policy_update', 'emergency_notice', 'welcome'].includes(
        eventType
      )
    ) {
      return 'administrative';
    }
    return 'academic';
  }
  if (type === 'live') return 'live_class';
  if (type === 'payment') return 'commerce';
  if (type === 'enrollment') return 'enrollment';
  if (type === 'exam' || type === 'material' || type === 'assignment' || type === 'result') {
    return 'academic';
  }
  return 'administrative';
}

export function isMandatoryNotification(n: Pick<AppNotification, 'category' | 'eventType' | 'isEmergency' | 'priority'>): boolean {
  if (n.isEmergency || n.priority === 'high') return true;
  if (n.category === 'commerce') return true;
  if (
    n.eventType &&
    [
      'payment_successful',
      'payment_failed',
      'payment_retry_available',
      'refund_requested',
      'refund_completed',
      'refund_failed',
      'invoice_available',
      'enrollment_confirmed',
      'enrollment_cancelled',
      'emergency_notice',
      'maintenance_notice',
      'policy_update'
    ].includes(n.eventType)
  ) {
    return true;
  }
  return false;
}

export function isPreferenceAllowedForUser(
  db: DatabaseState,
  userId: string,
  n: Pick<AppNotification, 'category' | 'eventType' | 'isEmergency' | 'priority' | 'type'>
): boolean {
  if (isMandatoryNotification(n)) return true;
  const prefs = getOrCreateUserNotificationPreferences(db, userId);
  const ev = n.eventType;
  if (ev === 'live_class_reminder' || ev === 'live_class_starting_soon' || ev === 'live_class_scheduled' || ev === 'live_class_rescheduled') {
    return prefs.liveClassReminders;
  }
  if (ev === 'new_assignment' || ev === 'assignment_deadline') {
    return prefs.assignmentReminders;
  }
  if (ev === 'exam_scheduled' || ev === 'exam_reminder') {
    return prefs.examReminders;
  }
  if (ev === 'exam_result' || ev === 'assignment_result' || n.type === 'result') {
    return prefs.results;
  }
  if (ev === 'course_update' || ev === 'new_lesson' || ev === 'new_material' || ev === 'recording_available' || ev === 'new_practice_set' || ev === 'new_question_bank') {
    return prefs.courseUpdates;
  }
  if (n.category === 'administrative' || n.type === 'announcement') {
    return prefs.generalAnnouncements;
  }
  return true;
}

function getActiveStudentBatchIds(db: DatabaseState, student: User): Set<string> {
  const set = new Set<string>();
  if (student.currentBatchId) set.add(student.currentBatchId);
  (db.batches || []).forEach(b => {
    if (Array.isArray(b.studentIds) && b.studentIds.includes(student.id)) {
      set.add(b.id);
    }
  });
  (db.enrollments || []).forEach(e => {
    if (e.studentId === student.id && e.batchId && (e.status === 'active' || e.status === 'completed')) {
      set.add(e.batchId);
    }
  });
  return set;
}

function getActiveStudentCourseIds(db: DatabaseState, student: User): Set<string> {
  const set = new Set<string>(student.enrolledCourseIds || []);
  (db.enrollments || []).forEach(e => {
    if (e.studentId === student.id) {
      if (e.status === 'active' || e.status === 'completed') {
        set.add(e.courseId);
      } else if (['cancelled', 'expired', 'suspended'].includes(e.status)) {
        // Ensure refunded/cancelled enrollments are not treated as active if enrollment record says inactive
        set.delete(e.courseId);
      }
    }
  });
  const batchIds = getActiveStudentBatchIds(db, student);
  (db.batches || []).forEach(b => {
    if (batchIds.has(b.id)) {
      if (b.courseId) set.add(b.courseId);
      (b.courseIds || []).forEach(cid => set.add(cid));
    }
  });
  return set;
}

function getActiveStudentProgramIds(db: DatabaseState, student: User, courseIds: Set<string>): Set<string> {
  const set = new Set<string>(student.enrolledProgramIds || []);
  (db.courses || []).forEach(c => {
    if (courseIds.has(c.id) && c.programId) set.add(c.programId);
  });
  (db.enrollments || []).forEach(e => {
    if (e.studentId === student.id && e.programId && (e.status === 'active' || e.status === 'completed')) {
      set.add(e.programId);
    }
  });
  return set;
}

/**
 * Authoritatively resolves all eligible recipient student IDs on the server.
 * Clients cannot inject arbitrary student IDs when creating scoped announcements.
 */
export function resolveEligibleRecipientIds(
  db: DatabaseState,
  audience: NotificationAudience
): string[] {
  const activeStudents = (db.users || []).filter(
    u =>
      u.role === 'student' &&
      u.active &&
      u.accountStatus !== 'suspended' &&
      u.accountStatus !== 'disabled'
  );

  const target = audience.target || 'all';
  const targetId = audience.targetId;
  const targetIds = Array.isArray(audience.targetIds) ? audience.targetIds : [];

  if (target === 'individual') {
    const sid = audience.studentId || targetId;
    if (!sid) return [];
    const user = (db.users || []).find(u => u.id === sid);
    return user ? [user.id] : [];
  }

  if (target === 'enrollment') {
    const enrId = audience.enrollmentId || targetId;
    const enr = (db.enrollments || []).find(e => e.id === enrId);
    if (!enr) return [];
    if (audience.excludeInactiveEnrollments !== false && !['active', 'completed'].includes(enr.status)) {
      return [];
    }
    return [enr.studentId];
  }

  const matchedIds: string[] = [];

  for (const st of activeStudents) {
    const courseIds = getActiveStudentCourseIds(db, st);
    const batchIds = getActiveStudentBatchIds(db, st);
    const programIds = getActiveStudentProgramIds(db, st, courseIds);

    // Optional combined axis filters (e.g. Class 11 + Physics)
    if (audience.boardId && st.boardId !== audience.boardId) continue;
    if (audience.classId && st.classId !== audience.classId) continue;
    if (audience.mediumId && st.mediumId !== audience.mediumId) continue;
    if (audience.programId && !programIds.has(audience.programId)) continue;
    if (audience.courseId && !courseIds.has(audience.courseId)) continue;
    if (audience.batchId && !batchIds.has(audience.batchId)) continue;
    if (audience.subjectId) {
      const subObj = (db.subjects || []).find(s => s.id === audience.subjectId);
      const enrolledSubjectMatch = (db.courses || []).some(
        c =>
          courseIds.has(c.id) &&
          (c.subjectId === audience.subjectId ||
            (subObj && (c.subject || '').toLowerCase() === subObj.name.toLowerCase()))
      );
      if (!enrolledSubjectMatch) continue;
    }

    let primaryMatch = false;
    if (target === 'all') {
      primaryMatch = true;
    } else if (target === 'board') {
      primaryMatch = Boolean((audience.boardId || targetId) && st.boardId === (audience.boardId || targetId));
    } else if (target === 'class') {
      primaryMatch = Boolean((audience.classId || targetId) && st.classId === (audience.classId || targetId));
    } else if (target === 'medium') {
      primaryMatch = Boolean((audience.mediumId || targetId) && st.mediumId === (audience.mediumId || targetId));
    } else if (target === 'program') {
      primaryMatch = Boolean((audience.programId || targetId) && programIds.has((audience.programId || targetId)!));
    } else if (target === 'course') {
      primaryMatch = Boolean((audience.courseId || targetId) && courseIds.has((audience.courseId || targetId)!));
    } else if (target === 'batch') {
      primaryMatch = Boolean((audience.batchId || targetId) && batchIds.has((audience.batchId || targetId)!));
    } else if (target === 'teacher_batches') {
      primaryMatch = targetIds.some(bid => batchIds.has(bid));
    } else if (target === 'subject') {
      const subKey = audience.subjectId || targetId;
      const subObj = (db.subjects || []).find(s => s.id === subKey);
      primaryMatch = (db.courses || []).some(
        c =>
          courseIds.has(c.id) &&
          (c.subjectId === subKey ||
            (c.subject || '').toLowerCase() === String(subKey || '').toLowerCase() ||
            (subObj && (c.subject || '').toLowerCase() === subObj.name.toLowerCase()))
      );
    }

    if (primaryMatch) {
      matchedIds.push(st.id);
    }
  }

  return Array.from(new Set(matchedIds));
}

export function isNotificationActiveWindow(n: AppNotification, nowMs = Date.now()): boolean {
  const status = n.status || 'published';
  if (status !== 'published' && status !== 'completed') return false;
  if (n.startsAt) {
    const startMs = new Date(n.startsAt).getTime();
    if (!Number.isNaN(startMs) && nowMs < startMs) return false;
  }
  if (!n.isPermanent && n.expiresAt) {
    const expMs = new Date(n.expiresAt).getTime();
    if (!Number.isNaN(expMs) && nowMs > expMs) return false;
  }
  return true;
}

export function isUserEligibleToViewNotification(
  db: DatabaseState,
  user: User | undefined,
  n: AppNotification,
  teacherScope?: { batchIds: Set<string>; courseIds: Set<string>; programIds: Set<string> }
): boolean {
  const status = n.status || 'published';

  // Admin can inspect all lifecycle states
  if (user && isAdminRole(user.role)) {
    return true;
  }

  // Teachers see all lifecycle states of their own authored announcements,
  // plus active published announcements within their authorized scope (excluding commerce)
  if (user?.role === 'teacher') {
    if (n.createdBy === user.id) return true;
    if (!isNotificationActiveWindow(n)) return false;
    if (n.category === 'commerce') return false; // Teachers do not see financial notifications unless authorized
    if (n.target === 'all') return true;
    if (n.target === 'individual' && n.targetId === user.id) return true;
    if (teacherScope) {
      if (n.target === 'batch' && n.targetId && teacherScope.batchIds.has(n.targetId)) return true;
      if (n.target === 'course' && n.targetId && teacherScope.courseIds.has(n.targetId)) return true;
      if (n.target === 'program' && n.targetId && teacherScope.programIds.has(n.targetId)) return true;
    }
    return false;
  }

  // Students and unauthenticated visitors only see active, non-expired published notifications
  if (!isNotificationActiveWindow(n)) return false;

  // Unauthenticated Website/Mobile visitors only see public 'all' announcements (never private/student notifications)
  if (!user) {
    return (
      status === 'published' &&
      n.target === 'all' &&
      (n.kind === 'announcement' || n.type === 'announcement')
    );
  }

  // Students: strict recipient authorization
  if (n.target === 'individual') {
    return n.targetId === user.id || n.audience?.studentId === user.id;
  }

  if (Array.isArray(n.eligibleRecipientIds) && n.eligibleRecipientIds.length > 0 && n.target !== 'all') {
    if (!n.eligibleRecipientIds.includes(user.id)) return false;
  }

  const courseIds = getActiveStudentCourseIds(db, user);
  const batchIds = getActiveStudentBatchIds(db, user);
  const programIds = getActiveStudentProgramIds(db, user, courseIds);
  const aud = n.audience || { target: n.target, targetId: n.targetId };

  if (aud.boardId && user.boardId !== aud.boardId) return false;
  if (aud.classId && user.classId !== aud.classId) return false;
  if (aud.mediumId && user.mediumId !== aud.mediumId) return false;
  if (aud.programId && !programIds.has(aud.programId)) return false;
  if (aud.courseId && !courseIds.has(aud.courseId)) return false;
  if (aud.batchId && !batchIds.has(aud.batchId)) return false;

  if (n.target === 'all') return true;
  if (n.target === 'board' && n.targetId) return user.boardId === n.targetId;
  if (n.target === 'class' && n.targetId) return user.classId === n.targetId;
  if (n.target === 'medium' && n.targetId) return user.mediumId === n.targetId;
  if (n.target === 'program' && n.targetId) return programIds.has(n.targetId);
  if (n.target === 'course' && n.targetId) return courseIds.has(n.targetId);
  if (n.target === 'batch' && n.targetId) return batchIds.has(n.targetId);
  if (n.target === 'teacher_batches' && Array.isArray(aud.targetIds)) {
    return aud.targetIds.some(bid => batchIds.has(bid));
  }
  if (n.target === 'enrollment' && n.targetId) {
    const enr = (db.enrollments || []).find(e => e.id === n.targetId);
    return Boolean(enr && enr.studentId === user.id);
  }
  if (n.target === 'subject' && (n.targetId || aud.subjectId)) {
    const subKey = aud.subjectId || n.targetId;
    const subObj = (db.subjects || []).find(s => s.id === subKey);
    return (db.courses || []).some(
      c =>
        courseIds.has(c.id) &&
        (c.subjectId === subKey ||
          (c.subject || '').toLowerCase() === String(subKey || '').toLowerCase() ||
          (subObj && (c.subject || '').toLowerCase() === subObj.name.toLowerCase()))
    );
  }

  return false;
}

export function getUserNotificationsEnriched(
  db: DatabaseState,
  user: User | undefined,
  options?: {
    teacherScope?: { batchIds: Set<string>; courseIds: Set<string>; programIds: Set<string> };
    includeDismissed?: boolean;
    categoryFilter?: string;
    unreadOnly?: boolean;
    search?: string;
    page?: number;
    limit?: number;
  }
): {
  items: AppNotification[];
  total: number;
  unreadCount: number;
  page: number;
  limit: number;
} {
  db.notificationReadStates = Array.isArray(db.notificationReadStates)
    ? db.notificationReadStates
    : [];

  const readStateMap = new Map<string, NotificationReadState>();
  if (user) {
    db.notificationReadStates.forEach(rs => {
      if (rs.userId === user.id) {
        readStateMap.set(rs.notificationId, rs);
      }
    });
  }

  let visible = (db.notifications || []).filter(n =>
    isUserEligibleToViewNotification(db, user, n, options?.teacherScope)
  );

  // Respect user notification preferences for students when filtering notifications
  if (user?.role === 'student') {
    visible = visible.filter(n => {
      // Announcements with generalAnnouncements disabled can still be suppressed unless mandatory
      return isPreferenceAllowedForUser(db, user.id, n);
    });
  }

  const enriched = visible
    .map(n => {
      const rs = user ? readStateMap.get(n.id) : undefined;
      const legacyRead = user && Array.isArray(n.readBy) ? n.readBy.includes(user.id) : false;
      const read = rs ? rs.read : legacyRead;
      const dismissed = rs ? rs.dismissed : false;
      return {
        ...n,
        read,
        readAt: rs?.readAt,
        dismissed
      };
    })
    .filter(n => (options?.includeDismissed ? true : !n.dismissed));

  const unreadCount = enriched.filter(n => !n.read).length;

  let filtered = enriched;
  if (options?.unreadOnly) {
    filtered = filtered.filter(n => !n.read);
  }
  if (options?.categoryFilter && options.categoryFilter !== 'all') {
    const cf = options.categoryFilter;
    filtered = filtered.filter(n => {
      if (cf === 'unread') return !n.read;
      if (cf === 'classes' || cf === 'live_class') return n.category === 'live_class' || n.type === 'live';
      if (cf === 'assignments') return n.eventType?.includes('assignment') || n.type === 'assignment';
      if (cf === 'exams') return n.eventType?.startsWith('exam_') || n.type === 'exam';
      if (cf === 'results') return n.eventType === 'exam_result' || n.eventType === 'assignment_result' || n.type === 'result';
      if (cf === 'payments' || cf === 'commerce') return n.category === 'commerce' || n.category === 'enrollment' || n.type === 'payment' || n.type === 'enrollment';
      if (cf === 'announcements') return n.kind === 'announcement' || n.type === 'announcement' || n.category === 'administrative';
      if (cf === 'academic') return n.category === 'academic' || n.type === 'material';
      return n.category === cf || n.type === cf;
    });
  }
  if (options?.search && options.search.trim()) {
    const q = options.search.trim().toLowerCase();
    filtered = filtered.filter(
      n =>
        n.title.toLowerCase().includes(q) ||
        (n.titleBn || '').toLowerCase().includes(q) ||
        n.message.toLowerCase().includes(q) ||
        (n.messageBn || '').toLowerCase().includes(q)
    );
  }

  filtered.sort((a, b) => new Date(b.publishedAt || b.createdAt).getTime() - new Date(a.publishedAt || a.createdAt).getTime());

  const total = filtered.length;
  const page = Math.max(1, Number(options?.page || 1));
  const limit = Math.max(1, Math.min(200, Number(options?.limit || 100)));
  const paged = options?.page || options?.limit ? filtered.slice((page - 1) * limit, page * limit) : filtered;

  return { items: paged, total, unreadCount, page, limit };
}

export function setNotificationReadState(
  db: DatabaseState,
  params: {
    userId: string;
    notificationIds: string[];
    read?: boolean;
    dismissed?: boolean;
    portal?: 'web' | 'mobile' | 'admin' | 'teacher';
  }
): number {
  db.notificationReadStates = Array.isArray(db.notificationReadStates)
    ? db.notificationReadStates
    : [];
  const nowIso = new Date().toISOString();
  let updatedCount = 0;

  for (const nid of params.notificationIds) {
    const notif = db.notifications.find(n => n.id === nid);
    if (!notif) continue;

    let state = db.notificationReadStates.find(
      rs => rs.userId === params.userId && rs.notificationId === nid
    );
    if (!state) {
      state = {
        id: `${params.userId}:${nid}`,
        userId: params.userId,
        notificationId: nid,
        read: false,
        dismissed: false,
        updatedAt: nowIso
      };
      db.notificationReadStates.push(state);
    }

    if (typeof params.read === 'boolean') {
      state.read = params.read;
      state.readAt = params.read ? nowIso : undefined;
      notif.readBy = Array.isArray(notif.readBy) ? notif.readBy : [];
      if (params.read && !notif.readBy.includes(params.userId)) {
        notif.readBy.push(params.userId);
      } else if (!params.read) {
        notif.readBy = notif.readBy.filter(id => id !== params.userId);
      }
    }
    if (typeof params.dismissed === 'boolean') {
      state.dismissed = params.dismissed;
      state.dismissedAt = params.dismissed ? nowIso : undefined;
    }
    if (params.portal) state.syncedPortal = params.portal;
    state.updatedAt = nowIso;
    updatedCount++;
  }
  return updatedCount;
}

export function interpolateTemplateString(
  tpl: string,
  variables: Record<string, string | number | undefined>
): string {
  if (!tpl || typeof tpl !== 'string') return '';
  return tpl.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => {
    const val = variables[key];
    return val !== undefined && val !== null && String(val).trim() !== ''
      ? sanitizeRichTextInput(String(val))
      : `—`;
  });
}

export function validateTemplateVariables(tpl: NotificationTemplate): { valid: boolean; missingDeclared: string[] } {
  const combined = `${tpl.titleEn} ${tpl.titleBn} ${tpl.messageEn} ${tpl.messageBn}`;
  const found = new Set<string>();
  const re = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(combined)) !== null) {
    found.add(m[1]);
  }
  const declared = new Set(tpl.variables || []);
  const missingDeclared = Array.from(found).filter(v => !declared.has(v));
  return { valid: true, missingDeclared };
}

export async function createDeliveryRecordsForNotification(
  db: DatabaseState,
  notification: AppNotification
): Promise<NotificationDeliveryRecord[]> {
  if ((notification.status || 'published') !== 'published') return [];

  db.notificationDeliveries = Array.isArray(db.notificationDeliveries)
    ? db.notificationDeliveries
    : [];
  db.userDevices = Array.isArray(db.userDevices) ? db.userDevices : [];

  const recipientIds =
    Array.isArray(notification.eligibleRecipientIds) && notification.eligibleRecipientIds.length > 0
      ? notification.eligibleRecipientIds
      : resolveEligibleRecipientIds(db, notification.audience || { target: notification.target, targetId: notification.targetId });

  notification.eligibleRecipientIds = recipientIds;
  notification.recipientCount = recipientIds.length;

  const channels: NotificationChannel[] =
    Array.isArray(notification.channels) && notification.channels.length > 0
      ? notification.channels
      : ['in_app', 'web'];
  const nowIso = new Date().toISOString();
  const createdRecords: NotificationDeliveryRecord[] = [];

  for (const rid of recipientIds) {
    const recipient = db.users.find(u => u.id === rid);
    if (!recipient) continue;
    if (!isPreferenceAllowedForUser(db, rid, notification)) continue;

    const prefs = getOrCreateUserNotificationPreferences(db, rid);
    const activeDevices = db.userDevices.filter(d => d.userId === rid && d.active);
    const useBn =
      prefs.preferredLanguage === 'bn' ||
      (prefs.preferredLanguage === 'auto' &&
        getNotificationSystemConfig(db).defaultFallbackLanguage === 'bn');
    const title = useBn ? notification.titleBn || notification.title : notification.title;
    const body = useBn ? notification.messageBn || notification.message : notification.message;

    for (const ch of channels) {
      // Avoid duplicate delivery records for same notification+recipient+channel
      if (
        db.notificationDeliveries.some(
          d => d.notificationId === notification.id && d.recipientId === rid && d.channel === ch
        )
      ) {
        continue;
      }

      if (ch === 'in_app' || ch === 'web') {
        const rec: NotificationDeliveryRecord = {
          id: `ndel-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
          notificationId: notification.id,
          notificationTitle: notification.title,
          recipientId: rid,
          recipientName: recipient.name,
          channel: ch,
          provider: ch === 'in_app' ? 'central_database' : 'central_sse_api',
          status: 'sent',
          attemptCount: 1,
          createdAt: nowIso,
          sentAt: nowIso,
          lastAttemptAt: nowIso
        };
        db.notificationDeliveries.unshift(rec);
        createdRecords.push(rec);
      } else {
        const channelAllowed =
          isMandatoryNotification(notification) ||
          (ch === 'push' && prefs.channels.push) ||
          (ch === 'email' && prefs.channels.email) ||
          (ch === 'sms' && prefs.channels.sms) ||
          (ch === 'whatsapp' && prefs.channels.whatsapp);

        if (!channelAllowed) {
          const skipped: NotificationDeliveryRecord = {
            id: `ndel-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
            notificationId: notification.id,
            notificationTitle: notification.title,
            recipientId: rid,
            recipientName: recipient.name,
            channel: ch,
            provider: 'preference_disabled',
            status: 'skipped',
            attemptCount: 0,
            failureReason: 'Disabled in student notification preferences.',
            createdAt: nowIso
          };
          db.notificationDeliveries.unshift(skipped);
          createdRecords.push(skipped);
          continue;
        }

        const outcome = await NotificationTransportAdapter.dispatchExternalChannel({
          channel: ch,
          recipientAddress: ch === 'email' ? recipient.email : recipient.phone,
          deviceTokens: activeDevices
            .filter(d => d.platform === 'android' || d.platform === 'ios')
            .map(d => d.pushTokenRef),
          title,
          body
        });

        const rec: NotificationDeliveryRecord = {
          id: `ndel-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
          notificationId: notification.id,
          notificationTitle: notification.title,
          recipientId: rid,
          recipientName: recipient.name,
          channel: ch,
          provider: outcome.provider,
          status: outcome.status,
          attemptCount: outcome.status === 'skipped' ? 0 : 1,
          providerReference: outcome.providerReference,
          failureReason: outcome.failureReason,
          createdAt: nowIso,
          sentAt: outcome.status === 'sent' ? nowIso : undefined,
          lastAttemptAt: nowIso
        };
        db.notificationDeliveries.unshift(rec);
        createdRecords.push(rec);
      }
    }
  }

  // Keep storage bounded cleanly
  if (db.notificationDeliveries.length > 5000) {
    db.notificationDeliveries = db.notificationDeliveries.slice(0, 5000);
  }
  return createdRecords;
}

export async function emitPlatformNotificationEvent(
  db: DatabaseState,
  params: {
    idempotencyKey?: string;
    kind?: 'notification' | 'announcement';
    type: NotificationLegacyType;
    category?: NotificationCategory;
    eventType?: NotificationEventType;
    priority?: NotificationPriority;
    status?: NotificationStatus;
    title: string;
    titleBn: string;
    shortMessage?: string;
    shortMessageBn?: string;
    message: string;
    messageBn: string;
    audience: NotificationAudience;
    deepLink?: NotificationDeepLink;
    relatedEntityType?: string;
    relatedEntityId?: string;
    channels?: NotificationChannel[];
    isBannerPinned?: boolean;
    isEmergency?: boolean;
    isPermanent?: boolean;
    timezone?: string;
    scheduledAt?: string;
    startsAt?: string;
    expiresAt?: string;
    actorId?: string;
    actorName?: string;
    actorRole?: User['role'];
    metadata?: Record<string, unknown>;
  }
): Promise<{ notification: AppNotification; deduplicated: boolean }> {
  db.notifications = Array.isArray(db.notifications) ? db.notifications : [];

  if (params.idempotencyKey) {
    const existing = db.notifications.find(n => n.idempotencyKey === params.idempotencyKey);
    if (existing) {
      return { notification: existing, deduplicated: true };
    }
  }

  const nowIso = new Date().toISOString();
  const status: NotificationStatus = params.status || 'published';
  const category = mapCategoryFromEventOrType(params.category, params.type, params.eventType);
  const eligibleRecipientIds = resolveEligibleRecipientIds(db, params.audience);

  const notif: AppNotification = {
    id: `notif-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    kind: params.kind || 'notification',
    title: sanitizeRichTextInput(params.title) || 'Notification',
    titleBn: sanitizeRichTextInput(params.titleBn || params.title) || 'বিজ্ঞপ্তি',
    shortMessage: params.shortMessage ? sanitizeRichTextInput(params.shortMessage) : undefined,
    shortMessageBn: params.shortMessageBn ? sanitizeRichTextInput(params.shortMessageBn) : undefined,
    message: sanitizeRichTextInput(params.message),
    messageBn: sanitizeRichTextInput(params.messageBn || params.message),
    type: params.type,
    category,
    eventType: params.eventType,
    priority: params.priority || 'normal',
    status,
    languageScope: 'both',
    deepLink: sanitizeDeepLink(params.deepLink),
    relatedEntityType: params.relatedEntityType,
    relatedEntityId: params.relatedEntityId,
    target: params.audience.target,
    targetId:
      params.audience.targetId ||
      params.audience.batchId ||
      params.audience.courseId ||
      params.audience.programId ||
      params.audience.classId ||
      params.audience.boardId ||
      params.audience.studentId,
    audience: params.audience,
    channels: params.channels || ['in_app', 'web'],
    isBannerPinned: Boolean(params.isBannerPinned),
    isEmergency: Boolean(params.isEmergency),
    isPermanent: Boolean(params.isPermanent),
    timezone: params.timezone || getNotificationSystemConfig(db).defaultTimezone || 'Asia/Kolkata',
    scheduledAt: params.scheduledAt,
    publishedAt: status === 'published' ? nowIso : undefined,
    startsAt: params.startsAt || (status === 'published' ? nowIso : params.scheduledAt),
    expiresAt: params.isPermanent ? undefined : params.expiresAt,
    idempotencyKey: params.idempotencyKey,
    eligibleRecipientIds,
    recipientCount: eligibleRecipientIds.length,
    metadata: params.metadata,
    createdBy: params.actorId || 'system',
    createdByName: params.actorName || 'PHYSICS FORWARD System',
    createdByRole: params.actorRole,
    createdAt: nowIso,
    updatedAt: nowIso,
    read: false,
    readBy: []
  };

  db.notifications.unshift(notif);

  if (status === 'published') {
    await createDeliveryRecordsForNotification(db, notif);
  }

  return { notification: notif, deduplicated: false };
}

export function cancelRemindersForEntity(
  db: DatabaseState,
  entityType: 'live_class' | 'assignment' | 'exam' | 'enrollment',
  entityId: string
): number {
  db.dispatchedReminders = Array.isArray(db.dispatchedReminders) ? db.dispatchedReminders : [];
  let cancelledCount = 0;
  db.dispatchedReminders.forEach(r => {
    if (r.entityType === entityType && r.entityId === entityId && !r.cancelled) {
      r.cancelled = true;
      cancelledCount++;
    }
  });
  // Also cancel any pending/scheduled notifications tied to that cancelled entity
  (db.notifications || []).forEach(n => {
    if (
      n.relatedEntityType === entityType &&
      n.relatedEntityId === entityId &&
      (n.status === 'scheduled' || n.eventType?.includes('reminder'))
    ) {
      n.status = 'cancelled';
      n.updatedAt = new Date().toISOString();
    }
  });
  return cancelledCount;
}

/**
 * Transitions scheduled announcements -> published, published -> expired,
 * and generates due reminders for eligible active students without duplicates.
 */
export async function runNotificationSchedulerAndReminders(db: DatabaseState): Promise<{
  publishedCount: number;
  expiredCount: number;
  remindersCreated: number;
}> {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const cfg = getNotificationSystemConfig(db);
  db.dispatchedReminders = Array.isArray(db.dispatchedReminders) ? db.dispatchedReminders : [];

  let publishedCount = 0;
  let expiredCount = 0;
  let remindersCreated = 0;

  // 1. Transition Scheduled -> Published and Published -> Expired
  for (const n of db.notifications || []) {
    if (n.status === 'scheduled' && n.scheduledAt) {
      const schedMs = new Date(n.scheduledAt).getTime();
      if (!Number.isNaN(schedMs) && nowMs >= schedMs) {
        n.status = 'published';
        n.publishedAt = nowIso;
        n.startsAt = n.startsAt || n.scheduledAt;
        n.updatedAt = nowIso;
        await createDeliveryRecordsForNotification(db, n);
        publishedCount++;
      }
    }
    if ((n.status === 'published' || !n.status) && !n.isPermanent && n.expiresAt) {
      const expMs = new Date(n.expiresAt).getTime();
      if (!Number.isNaN(expMs) && nowMs > expMs) {
        n.status = 'expired';
        n.updatedAt = nowIso;
        expiredCount++;
      }
    }
  }

  // 2. Live Class Reminders (only upcoming published, non-cancelled, non-archived classes)
  const liveLeads = Array.isArray(cfg.liveClassLeadMinutes) && cfg.liveClassLeadMinutes.length > 0
    ? cfg.liveClassLeadMinutes
    : [1440, 60, 15];

  for (const lc of db.liveClasses || []) {
    if (
      (lc as LiveClass & { archived?: boolean }).archived ||
      (lc.status as string) === 'cancelled' ||
      lc.lifecycleStatus === 'cancelled' ||
      lc.lifecycleStatus === 'draft' ||
      lc.publicationStatus === 'draft' ||
      lc.publicationStatus === 'unpublished'
    ) {
      continue;
    }
    const startMs = new Date(lc.scheduledStartTime || lc.scheduledAt).getTime();
    if (Number.isNaN(startMs) || startMs <= nowMs) continue;
    const diffMins = (startMs - nowMs) / 60000;

    for (const leadMin of liveLeads) {
      if (diffMins <= leadMin && diffMins > Math.max(0, leadMin - 30)) {
        const reminderKey = `live_class:${lc.id}:${leadMin}m`;
        if (db.dispatchedReminders.some(r => r.reminderKey === reminderKey)) continue;

        const leadLabelEn = leadMin >= 60 ? `${Math.round(leadMin / 60)} hour(s)` : `${leadMin} minute(s)`;
        const leadLabelBn = leadMin >= 60 ? `${Math.round(leadMin / 60)} ঘণ্টা` : `${leadMin} মিনিট`;
        const { notification, deduplicated } = await emitPlatformNotificationEvent(db, {
          idempotencyKey: `rem-${reminderKey}`,
          type: 'live',
          category: 'live_class',
          eventType: leadMin <= 30 ? 'live_class_starting_soon' : 'live_class_reminder',
          priority: leadMin <= 30 ? 'important' : 'normal',
          title: `Live Class Reminder (${leadLabelEn}): ${lc.title}`,
          titleBn: `লাইভ ক্লাস স্মারক (${leadLabelBn}): ${lc.titleBn || lc.title}`,
          message: `"${lc.title}" by ${lc.teacherName} starts in ${leadLabelEn}.`,
          messageBn: `${lc.teacherName}-এর "${lc.titleBn || lc.title}" লাইভ ক্লাস ${leadLabelBn} পরে শুরু হবে।`,
          audience: {
            target: lc.batchId ? 'batch' : lc.courseId ? 'course' : 'all',
            targetId: lc.batchId || lc.courseId,
            batchId: lc.batchId,
            courseId: lc.courseId
          },
          deepLink: { section: 'live', liveClassId: lc.id, courseId: lc.courseId, batchId: lc.batchId },
          relatedEntityType: 'live_class',
          relatedEntityId: lc.id,
          channels: ['in_app', 'web', 'push']
        });
        if (!deduplicated) {
          db.dispatchedReminders.unshift({
            id: `rem-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
            reminderKey,
            entityType: 'live_class',
            entityId: lc.id,
            leadUnit: `${leadMin}m`,
            notificationId: notification.id,
            createdAt: nowIso
          });
          remindersCreated++;
        }
      }
    }
  }

  // 3. Assignment Deadline Reminders (only open, non-archived assignments)
  const asgLeads = Array.isArray(cfg.assignmentLeadHours) && cfg.assignmentLeadHours.length > 0
    ? cfg.assignmentLeadHours
    : [24, 3];

  for (const asg of db.assignments || []) {
    if (asg.archived || asg.status === 'closed' || asg.lifecycleStatus === 'draft' || asg.lifecycleStatus === 'closed') {
      continue;
    }
    const dlMs = new Date(asg.deadline).getTime();
    if (Number.isNaN(dlMs) || dlMs <= nowMs) continue;
    const diffHours = (dlMs - nowMs) / 3600000;

    for (const leadHr of asgLeads) {
      if (diffHours <= leadHr && diffHours > Math.max(0, leadHr - 6)) {
        const reminderKey = `assignment:${asg.id}:${leadHr}h`;
        if (db.dispatchedReminders.some(r => r.reminderKey === reminderKey)) continue;

        const { notification, deduplicated } = await emitPlatformNotificationEvent(db, {
          idempotencyKey: `rem-${reminderKey}`,
          type: 'assignment',
          category: 'academic',
          eventType: 'assignment_deadline',
          priority: leadHr <= 4 ? 'important' : 'normal',
          title: `Assignment Deadline (${leadHr}h left): ${asg.title}`,
          titleBn: `অ্যাসাইনমেন্ট জমার সময়সীমা (${leadHr} ঘণ্টা বাকি): ${asg.titleBn || asg.title}`,
          message: `Submit "${asg.title}" before ${asg.deadline}.`,
          messageBn: `${asg.deadline}-এর আগে "${asg.titleBn || asg.title}" জমা দিন।`,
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
          channels: ['in_app', 'web', 'push']
        });
        if (!deduplicated) {
          db.dispatchedReminders.unshift({
            id: `rem-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
            reminderKey,
            entityType: 'assignment',
            entityId: asg.id,
            leadUnit: `${leadHr}h`,
            notificationId: notification.id,
            createdAt: nowIso
          });
          remindersCreated++;
        }
      }
    }
  }

  // 4. Exam Reminders
  const examLeads = Array.isArray(cfg.examLeadHours) && cfg.examLeadHours.length > 0
    ? cfg.examLeadHours
    : [24, 2];

  for (const ex of db.exams || []) {
    if (ex.archived || ex.publicationStatus === 'draft' || ex.status === 'completed') continue;
    if (!ex.scheduledStart) continue;
    const startMs = new Date(ex.scheduledStart).getTime();
    if (Number.isNaN(startMs) || startMs <= nowMs) continue;
    const diffHours = (startMs - nowMs) / 3600000;

    for (const leadHr of examLeads) {
      if (diffHours <= leadHr && diffHours > Math.max(0, leadHr - 6)) {
        const reminderKey = `exam:${ex.id}:${leadHr}h`;
        if (db.dispatchedReminders.some(r => r.reminderKey === reminderKey)) continue;

        const { notification, deduplicated } = await emitPlatformNotificationEvent(db, {
          idempotencyKey: `rem-${reminderKey}`,
          type: 'exam',
          category: 'academic',
          eventType: 'exam_reminder',
          priority: leadHr <= 3 ? 'important' : 'normal',
          title: `Exam Reminder (${leadHr}h left): ${ex.title}`,
          titleBn: `পরীক্ষা স্মারক (${leadHr} ঘণ্টা বাকি): ${ex.titleBn || ex.title}`,
          message: `"${ex.title}" (${ex.durationMinutes} min) begins soon.`,
          messageBn: `"${ex.titleBn || ex.title}" পরীক্ষা (${ex.durationMinutes} মিনিট) শীঘ্রই শুরু হবে।`,
          audience: {
            target: ex.batchId ? 'batch' : ex.courseId ? 'course' : ex.programId ? 'program' : 'all',
            targetId: ex.batchId || ex.courseId || ex.programId,
            batchId: ex.batchId,
            courseId: ex.courseId,
            programId: ex.programId
          },
          deepLink: { section: 'exams', examId: ex.id, courseId: ex.courseId, batchId: ex.batchId },
          relatedEntityType: 'exam',
          relatedEntityId: ex.id,
          channels: ['in_app', 'web', 'push']
        });
        if (!deduplicated) {
          db.dispatchedReminders.unshift({
            id: `rem-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
            reminderKey,
            entityType: 'exam',
            entityId: ex.id,
            leadUnit: `${leadHr}h`,
            notificationId: notification.id,
            createdAt: nowIso
          });
          remindersCreated++;
        }
      }
    }
  }

  // 5. Course Expiry Reminders (active enrollments with expiresAt approaching)
  const expDaysList = Array.isArray(cfg.courseExpiryLeadDays) && cfg.courseExpiryLeadDays.length > 0
    ? cfg.courseExpiryLeadDays
    : [7, 2];

  for (const enr of db.enrollments || []) {
    if (enr.status !== 'active' || !enr.expiresAt) continue;
    const expMs = new Date(enr.expiresAt).getTime();
    if (Number.isNaN(expMs) || expMs <= nowMs) continue;
    const diffDays = (expMs - nowMs) / 86400000;

    for (const leadDay of expDaysList) {
      if (diffDays <= leadDay && diffDays > Math.max(0, leadDay - 1.5)) {
        const reminderKey = `enrollment:${enr.id}:${leadDay}d`;
        if (db.dispatchedReminders.some(r => r.reminderKey === reminderKey)) continue;

        const { notification, deduplicated } = await emitPlatformNotificationEvent(db, {
          idempotencyKey: `rem-${reminderKey}`,
          type: 'enrollment',
          category: 'enrollment',
          eventType: 'course_access_expiring',
          priority: 'important',
          title: `Course Access Expiring in ${leadDay} Day(s): ${enr.courseTitle}`,
          titleBn: `কোর্স অ্যাক্সেসের মেয়াদ শেষ হচ্ছে (${leadDay} দিন বাকি): ${enr.courseTitle}`,
          message: `Your access to "${enr.courseTitle}" expires on ${enr.expiresAt.split('T')[0]}.`,
          messageBn: `"${enr.courseTitle}" কোর্সে আপনার অ্যাক্সেস ${enr.expiresAt.split('T')[0]} তারিখে শেষ হবে।`,
          audience: { target: 'individual', targetId: enr.studentId, studentId: enr.studentId },
          deepLink: { section: 'courses', courseId: enr.courseId },
          relatedEntityType: 'enrollment',
          relatedEntityId: enr.id,
          channels: ['in_app', 'web', 'email']
        });
        if (!deduplicated) {
          db.dispatchedReminders.unshift({
            id: `rem-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
            reminderKey,
            entityType: 'enrollment',
            entityId: enr.id,
            leadUnit: `${leadDay}d`,
            notificationId: notification.id,
            createdAt: nowIso
          });
          remindersCreated++;
        }
      }
    }
  }

  db.notificationSystemConfig = {
    ...cfg,
    lastSchedulerRunAt: nowIso
  };

  return { publishedCount, expiredCount, remindersCreated };
}

export async function retryDeliveryRecord(
  db: DatabaseState,
  deliveryId: string
): Promise<NotificationDeliveryRecord | null> {
  const rec = (db.notificationDeliveries || []).find(d => d.id === deliveryId);
  if (!rec) return null;
  const notif = (db.notifications || []).find(n => n.id === rec.notificationId);
  const recipient = (db.users || []).find(u => u.id === rec.recipientId);
  if (!notif || !recipient) return null;

  const nowIso = new Date().toISOString();
  rec.attemptCount = Number(rec.attemptCount || 0) + 1;
  rec.lastAttemptAt = nowIso;

  if (rec.channel === 'in_app' || rec.channel === 'web') {
    rec.status = 'sent';
    rec.sentAt = nowIso;
    rec.failureReason = undefined;
    return rec;
  }

  const activeDevices = (db.userDevices || []).filter(d => d.userId === recipient.id && d.active);
  const outcome = await NotificationTransportAdapter.dispatchExternalChannel({
    channel: rec.channel,
    recipientAddress: rec.channel === 'email' ? recipient.email : recipient.phone,
    deviceTokens: activeDevices
      .filter(d => d.platform === 'android' || d.platform === 'ios')
      .map(d => d.pushTokenRef),
    title: notif.title,
    body: notif.message
  });

  rec.provider = outcome.provider;
  rec.status = outcome.status;
  rec.providerReference = outcome.providerReference;
  rec.failureReason = outcome.failureReason;
  if (outcome.status === 'sent') rec.sentAt = nowIso;
  return rec;
}

export function buildNotificationAnalyticsReport(db: DatabaseState): NotificationAnalyticsReport {
  const notifs = db.notifications || [];
  const deliveries = db.notificationDeliveries || [];
  const readStates = db.notificationReadStates || [];

  const byStatus: Record<string, number> = {};
  const byCategory: Record<string, number> = {};

  let announcementsCount = 0;
  let systemNotificationsCount = 0;

  notifs.forEach(n => {
    const st = n.status || 'published';
    byStatus[st] = (byStatus[st] || 0) + 1;
    const cat = mapCategoryFromEventOrType(n.category, n.type, n.eventType);
    byCategory[cat] = (byCategory[cat] || 0) + 1;
    if (n.kind === 'announcement' || n.type === 'announcement') announcementsCount++;
    else systemNotificationsCount++;
  });

  const readEvents = readStates.filter(rs => rs.read);
  const uniqueNotifsRead = new Set(readEvents.map(rs => rs.notificationId)).size;
  const dismissedCount = readStates.filter(rs => rs.dismissed).length;

  const totalRecipientsTargeted = notifs.reduce(
    (sum, n) => sum + (n.recipientCount ?? (n.eligibleRecipientIds?.length || 0)),
    0
  );

  const deliveryByChannel: NotificationAnalyticsReport['deliveryByChannel'] = {};
  deliveries.forEach(d => {
    if (!deliveryByChannel[d.channel]) {
      deliveryByChannel[d.channel] = {
        total: 0,
        sent: 0,
        delivered: 0,
        queued: 0,
        pending: 0,
        failed: 0,
        skipped: 0,
        cancelled: 0
      };
    }
    const bucket = deliveryByChannel[d.channel];
    bucket.total++;
    if (d.status in bucket) {
      bucket[d.status as keyof typeof bucket]++;
    }
  });

  return {
    totalCreated: notifs.length,
    announcementsCount,
    systemNotificationsCount,
    byStatus,
    byCategory,
    readTracking: {
      totalReadEvents: readEvents.length,
      uniqueNotificationsRead: uniqueNotifsRead,
      unreadDeliveriesEstimate: Math.max(0, totalRecipientsTargeted - readEvents.length),
      dismissedCount
    },
    deliveryByChannel,
    providerReadiness: NotificationTransportAdapter.getChannelReadiness(),
    recentSystemEvents: notifs.slice(0, 12),
    generatedAt: new Date().toISOString()
  };
}

export function maskDeviceRegistrationForClient(d: UserDeviceRegistration, includeOwnRef = true): UserDeviceRegistration {
  const token = d.pushTokenRef || '';
  const masked =
    token.length > 10
      ? `${token.slice(0, 4)}••••${token.slice(-4)}`
      : token
      ? '••••••••'
      : '';
  return {
    ...d,
    pushTokenRef: includeOwnRef ? masked : '••••••••'
  };
}
