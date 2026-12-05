import crypto from 'crypto';
import {
  Batch,
  BatchWaitlistEntry,
  CheckoutQuote,
  CommerceSettings,
  Coupon,
  Course,
  Enrollment,
  EnrollmentSource,
  EnrollmentStatus,
  FinanceDashboardReport,
  InvoiceRecord,
  OrderPricingSnapshot,
  PaymentOrder,
  PaymentTransaction,
  PricingConfig,
  PricingCurrency,
  PricingStatus,
  PricingVersionRecord,
  ReconciliationItem,
  RefundAccessPolicy,
  RefundRecord,
  User
} from '../src/types';
import { DatabaseState } from './store';
import { PaymentGatewayAdapter } from './integrations';
import { emitPlatformNotificationEvent } from './notifications';
import { NotificationEventType } from '../src/types';

export function getCommerceSettings(db: DatabaseState): CommerceSettings {
  const configured = PaymentGatewayAdapter.isConfigured();
  const provider = PaymentGatewayAdapter.getProvider();
  return {
    ...db.commerceSettings,
    gatewayProvider: configured ? provider : 'unconfigured'
  };
}

export function getBatchOccupancyCount(db: DatabaseState, batch: Batch): number {
  const nowMs = Date.now();
  const activeStudentIds = new Set<string>(batch.studentIds || []);
  (db.enrollments || []).forEach(e => {
    if (
      e.batchId === batch.id &&
      (e.status === 'active' || e.status === 'completed') &&
      (!e.expiresAt || new Date(e.expiresAt).getTime() > nowMs)
    ) {
      activeStudentIds.add(e.studentId);
    }
  });
  return Math.max(activeStudentIds.size, Number(batch.enrolledCount || 0));
}

export function recordPricingVersionForTarget(
  db: DatabaseState,
  params: {
    targetType: 'course' | 'batch';
    targetId: string;
    patch: Partial<PricingConfig>;
    actorId: string;
    actorName: string;
    reason?: string;
  }
): { pricingConfig: PricingConfig; versionRecord: PricingVersionRecord } | null {
  const now = new Date().toISOString();
  const course = params.targetType === 'course' ? db.courses.find(c => c.id === params.targetId) : undefined;
  const batch = params.targetType === 'batch' ? db.batches.find(b => b.id === params.targetId) : undefined;
  if (!course && !batch) return null;

  const existing = (course?.pricingConfig || batch?.pricingConfig);
  const prevVersion = existing?.pricingVersion || 1;

  const isFree = Boolean(params.patch.isFree ?? (params.patch.salePrice === 0));
  const rawBase = Number(
    params.patch.basePrice ??
      existing?.basePrice ??
      course?.originalPrice ??
      batch?.originalPrice ??
      course?.price ??
      batch?.price ??
      0
  );
  const rawSale = isFree
    ? 0
    : Number(
        params.patch.salePrice ??
          existing?.salePrice ??
          course?.price ??
          batch?.price ??
          rawBase
      );
  const basePrice = Math.max(0, Math.round(rawBase));
  const salePrice = Math.max(0, Math.round(rawSale));
  const discountPercent =
    basePrice > 0 && salePrice < basePrice
      ? Math.round(((basePrice - salePrice) / basePrice) * 100)
      : Number(params.patch.discountPercent ?? 0);

  const nextVersion = existing ? prevVersion + 1 : 1;
  const currency: PricingCurrency = (params.patch.currency || existing?.currency || db.commerceSettings.defaultCurrency || 'INR') as PricingCurrency;
  const pricingStatus: PricingStatus =
    params.patch.pricingStatus || existing?.pricingStatus || 'active';

  const cfg: PricingConfig = {
    basePrice: Math.max(basePrice, salePrice),
    salePrice,
    currency,
    discountPercent,
    isFree: isFree || salePrice === 0,
    pricingStatus,
    effectiveStart: params.patch.effectiveStart !== undefined ? params.patch.effectiveStart : existing?.effectiveStart,
    effectiveEnd: params.patch.effectiveEnd !== undefined ? params.patch.effectiveEnd : existing?.effectiveEnd,
    accessDurationDays:
      params.patch.accessDurationDays !== undefined
        ? (Number(params.patch.accessDurationDays) || undefined)
        : existing?.accessDurationDays,
    enrollmentFee:
      params.patch.enrollmentFee !== undefined
        ? Math.max(0, Math.round(Number(params.patch.enrollmentFee) || 0))
        : existing?.enrollmentFee || 0,
    taxInclusive:
      params.patch.taxInclusive !== undefined
        ? Boolean(params.patch.taxInclusive)
        : existing?.taxInclusive,
    taxRatePercent:
      params.patch.taxRatePercent !== undefined
        ? Number(params.patch.taxRatePercent)
        : existing?.taxRatePercent,
    pricingVersion: nextVersion,
    updatedAt: now,
    updatedBy: params.actorId
  };

  if (course) {
    course.pricingConfig = cfg;
    course.price = cfg.salePrice;
    course.originalPrice = cfg.basePrice;
    course.isFree = cfg.isFree;
    course.updatedAt = now;
    course.updatedBy = params.actorId;
  }
  if (batch) {
    batch.pricingConfig = cfg;
    batch.price = cfg.salePrice;
    batch.originalPrice = cfg.basePrice;
    batch.isFree = cfg.isFree;
    batch.updatedAt = now;
    batch.updatedBy = params.actorId;
  }

  const versionRecord: PricingVersionRecord = {
    id: `pv-${params.targetType}-${params.targetId}-${nextVersion}-${Date.now()}`,
    targetType: params.targetType,
    targetId: params.targetId,
    targetTitle: course?.title || batch?.name || params.targetId,
    version: nextVersion,
    basePrice: cfg.basePrice,
    salePrice: cfg.salePrice,
    currency: cfg.currency,
    discountPercent: cfg.discountPercent,
    isFree: cfg.isFree,
    pricingStatus: cfg.pricingStatus,
    accessDurationDays: cfg.accessDurationDays,
    enrollmentFee: cfg.enrollmentFee,
    effectiveStart: cfg.effectiveStart,
    effectiveEnd: cfg.effectiveEnd,
    reason: params.reason || 'Pricing configuration updated',
    changedBy: params.actorId,
    changedByName: params.actorName,
    createdAt: now
  };
  db.pricingVersions = Array.isArray(db.pricingVersions) ? db.pricingVersions : [];
  db.pricingVersions.unshift(versionRecord);
  return { pricingConfig: cfg, versionRecord };
}

export function resolveEffectiveTargetPricing(
  db: DatabaseState,
  course: Course,
  batch?: Batch
): {
  targetType: 'course' | 'batch';
  targetId: string;
  targetTitle: string;
  basePrice: number;
  salePrice: number;
  enrollmentFee: number;
  currency: PricingCurrency;
  isFree: boolean;
  pricingVersion: number;
  accessDurationDays?: number;
  taxInclusive: boolean;
  taxRatePercent?: number;
} {
  const settings = getCommerceSettings(db);
  const nowMs = Date.now();
  const batchHasExplicitPrice =
    batch &&
    ((batch.pricingConfig && (batch.pricingConfig.salePrice > 0 || batch.pricingConfig.isFree)) ||
      typeof batch.price === 'number');

  if (batch && batchHasExplicitPrice) {
    const cfg = batch.pricingConfig;
    const withinWindow =
      (!cfg?.effectiveStart || new Date(cfg.effectiveStart).getTime() <= nowMs) &&
      (!cfg?.effectiveEnd || new Date(cfg.effectiveEnd).getTime() >= nowMs);
    const activeCfg = cfg && cfg.pricingStatus === 'active' && withinWindow ? cfg : undefined;
    const base = activeCfg ? activeCfg.basePrice : Math.max(Number(batch.originalPrice || 0), Number(batch.price || 0));
    const sale = activeCfg
      ? activeCfg.isFree
        ? 0
        : activeCfg.salePrice
      : batch.isFree
      ? 0
      : Number(batch.price ?? course.price ?? 0);
    return {
      targetType: 'batch',
      targetId: batch.id,
      targetTitle: `${course.titleBn || course.title} — ${batch.name}`,
      basePrice: Math.max(base, sale),
      salePrice: Math.max(0, sale),
      enrollmentFee: activeCfg?.enrollmentFee || 0,
      currency: activeCfg?.currency || settings.defaultCurrency || 'INR',
      isFree: sale === 0,
      pricingVersion: cfg?.pricingVersion || 1,
      accessDurationDays: activeCfg?.accessDurationDays,
      taxInclusive: activeCfg?.taxInclusive ?? settings.taxInclusive,
      taxRatePercent: activeCfg?.taxRatePercent
    };
  }

  const cfg = course.pricingConfig;
  const withinWindow =
    (!cfg?.effectiveStart || new Date(cfg.effectiveStart).getTime() <= nowMs) &&
    (!cfg?.effectiveEnd || new Date(cfg.effectiveEnd).getTime() >= nowMs);
  const activeCfg = cfg && cfg.pricingStatus === 'active' && withinWindow ? cfg : undefined;
  const base = activeCfg
    ? activeCfg.basePrice
    : Math.max(Number(course.originalPrice || 0), Number(course.price || 0));
  const sale = activeCfg
    ? activeCfg.isFree
      ? 0
      : activeCfg.salePrice
    : course.isFree
    ? 0
    : Number(course.price || 0);

  return {
    targetType: 'course',
    targetId: course.id,
    targetTitle: course.titleBn || course.title,
    basePrice: Math.max(base, sale),
    salePrice: Math.max(0, sale),
    enrollmentFee: activeCfg?.enrollmentFee || 0,
    currency: activeCfg?.currency || settings.defaultCurrency || 'INR',
    isFree: sale === 0,
    pricingVersion: cfg?.pricingVersion || 1,
    accessDurationDays: activeCfg?.accessDurationDays,
    taxInclusive: activeCfg?.taxInclusive ?? settings.taxInclusive,
    taxRatePercent: activeCfg?.taxRatePercent
  };
}

export function validateCouponServerSide(
  db: DatabaseState,
  params: {
    code: string;
    userId?: string;
    course?: Course;
    batch?: Batch;
    subtotal: number;
  }
): { valid: boolean; coupon?: Coupon; discountAmount: number; message: string } {
  const cleanCode = String(params.code || '').trim().toUpperCase();
  if (!cleanCode) {
    return { valid: false, discountAmount: 0, message: 'Coupon code is required.' };
  }
  const coupon = (db.coupons || []).find(c => c.code.toUpperCase() === cleanCode);
  if (!coupon) {
    return { valid: false, discountAmount: 0, message: 'Coupon code not found.' };
  }
  if (!coupon.active) {
    return { valid: false, discountAmount: 0, message: 'Coupon is currently paused or inactive.' };
  }

  const nowMs = Date.now();
  if (coupon.startDate) {
    const startMs = new Date(coupon.startDate).getTime();
    if (!Number.isNaN(startMs) && startMs > nowMs) {
      return { valid: false, discountAmount: 0, message: `Coupon is not active until ${coupon.startDate}.` };
    }
  }
  if (coupon.validUntil) {
    // Include entire end date (23:59:59) if YYYY-MM-DD
    const endStr = coupon.validUntil.length <= 10 ? `${coupon.validUntil}T23:59:59.999Z` : coupon.validUntil;
    const endMs = new Date(endStr).getTime();
    if (!Number.isNaN(endMs) && endMs < nowMs) {
      return { valid: false, discountAmount: 0, message: 'Coupon has expired.' };
    }
  }

  if (coupon.minOrderValue && params.subtotal < coupon.minOrderValue) {
    return {
      valid: false,
      discountAmount: 0,
      message: `Minimum order value of ₹${coupon.minOrderValue} required for this coupon.`
    };
  }

  const totalUsed = Number(coupon.usageCount || 0);
  if (coupon.usageLimit && coupon.usageLimit > 0 && totalUsed >= coupon.usageLimit) {
    return { valid: false, discountAmount: 0, message: 'Coupon global usage limit has been reached.' };
  }

  if (params.userId && coupon.perUserLimit && coupon.perUserLimit > 0) {
    const userUsed = Number(coupon.userUsageCounts?.[params.userId] || 0);
    if (userUsed >= coupon.perUserLimit) {
      return { valid: false, discountAmount: 0, message: 'You have already reached the usage limit for this coupon.' };
    }
  }

  const targetType: 'course' | 'batch' = params.batch ? 'batch' : 'course';
  if (coupon.applicableProductTypes && coupon.applicableProductTypes.length > 0) {
    if (!coupon.applicableProductTypes.includes(targetType)) {
      return {
        valid: false,
        discountAmount: 0,
        message: `Coupon only applies to ${coupon.applicableProductTypes.join(', ')} purchases.`
      };
    }
  }

  if (params.course && coupon.applicableCourseIds && coupon.applicableCourseIds.length > 0) {
    if (!coupon.applicableCourseIds.includes(params.course.id)) {
      return { valid: false, discountAmount: 0, message: 'Coupon is not valid for this course.' };
    }
  }
  if (coupon.applicableBatchIds && coupon.applicableBatchIds.length > 0) {
    if (!params.batch || !coupon.applicableBatchIds.includes(params.batch.id)) {
      return { valid: false, discountAmount: 0, message: 'Coupon is not valid for this batch.' };
    }
  }
  if (params.course && coupon.applicableProgramIds && coupon.applicableProgramIds.length > 0) {
    if (!params.course.programId || !coupon.applicableProgramIds.includes(params.course.programId)) {
      return { valid: false, discountAmount: 0, message: 'Coupon is restricted to specific academic programs.' };
    }
  }
  if (params.course && coupon.applicableClassIds && coupon.applicableClassIds.length > 0) {
    if (!params.course.classId || !coupon.applicableClassIds.includes(params.course.classId)) {
      return { valid: false, discountAmount: 0, message: 'Coupon is restricted to specific class levels.' };
    }
  }

  const rawDiscount =
    coupon.discountType === 'fixed'
      ? Number(coupon.fixedAmount || 0)
      : (params.subtotal * Number(coupon.discountPercent || 0)) / 100;
  const maxCap = coupon.maxDiscount > 0 ? coupon.maxDiscount : rawDiscount;
  const discountAmount = Math.max(0, Math.min(params.subtotal, Math.round(Math.min(rawDiscount, maxCap))));

  return {
    valid: true,
    coupon,
    discountAmount,
    message: `Coupon ${coupon.code} applied (-₹${discountAmount}).`
  };
}

export function computeCheckoutQuote(
  db: DatabaseState,
  params: {
    user: User;
    course: Course;
    batch?: Batch;
    couponCode?: string;
  }
): CheckoutQuote {
  const settings = getCommerceSettings(db);
  const pricing = resolveEffectiveTargetPricing(db, params.course, params.batch);
  const grossBeforeCoupon = Math.max(0, pricing.salePrice + pricing.enrollmentFee);

  let couponValid: boolean | undefined;
  let couponMessage: string | undefined;
  let discountAmount = 0;
  let normalizedCouponCode: string | undefined;

  if (params.couponCode && params.couponCode.trim()) {
    const check = validateCouponServerSide(db, {
      code: params.couponCode,
      userId: params.user.id,
      course: params.course,
      batch: params.batch,
      subtotal: grossBeforeCoupon
    });
    couponValid = check.valid;
    couponMessage = check.message;
    if (check.valid && check.coupon) {
      discountAmount = check.discountAmount;
      normalizedCouponCode = check.coupon.code;
    }
  }

  const discountedSubtotal = Math.max(0, grossBeforeCoupon - discountAmount);
  const effectiveTaxRate = settings.taxEnabled
    ? pricing.taxRatePercent ?? settings.taxPercent ?? 0
    : 0;

  let taxAmount = 0;
  let subtotalExTax = discountedSubtotal;
  if (discountedSubtotal > 0 && effectiveTaxRate > 0) {
    if (pricing.taxInclusive) {
      taxAmount = Math.round(discountedSubtotal - discountedSubtotal / (1 + effectiveTaxRate / 100));
      subtotalExTax = Math.max(0, discountedSubtotal - taxAmount);
    } else {
      taxAmount = Math.round((discountedSubtotal * effectiveTaxRate) / 100);
      subtotalExTax = discountedSubtotal;
    }
  }

  const platformFee =
    discountedSubtotal > 0
      ? Math.max(
          0,
          Math.round(
            (discountedSubtotal * (settings.platformFeePercent || 0)) / 100 +
              (settings.platformFeeFlat || 0)
          )
        )
      : 0;

  const finalAmount =
    discountedSubtotal === 0
      ? 0
      : pricing.taxInclusive
      ? Math.max(0, discountedSubtotal + platformFee)
      : Math.max(0, discountedSubtotal + taxAmount + platformFee);

  const nowMs = Date.now();
  const activeEnr = (db.enrollments || []).find(
    e =>
      e.studentId === params.user.id &&
      e.courseId === params.course.id &&
      (!params.batch || !e.batchId || e.batchId === params.batch.id) &&
      (e.status === 'active' || e.status === 'completed') &&
      (!e.expiresAt || new Date(e.expiresAt).getTime() > nowMs)
  );
  const alreadyEnrolled = Boolean(
    activeEnr || (!params.batch && (params.user.enrolledCourseIds || []).includes(params.course.id))
  );

  const batchCapacity = params.batch?.capacity;
  const batchOccupied = params.batch ? getBatchOccupancyCount(db, params.batch) : undefined;
  const batchFull = Boolean(
    params.batch &&
      batchCapacity &&
      batchCapacity > 0 &&
      (batchOccupied || 0) >= batchCapacity &&
      !(params.batch.studentIds || []).includes(params.user.id)
  );

  return {
    targetType: pricing.targetType,
    courseId: params.course.id,
    batchId: params.batch?.id,
    targetTitle: pricing.targetTitle,
    pricingVersion: pricing.pricingVersion,
    currency: pricing.currency,
    basePrice: pricing.basePrice,
    salePrice: pricing.salePrice,
    enrollmentFee: pricing.enrollmentFee,
    subtotal: subtotalExTax,
    couponCode: normalizedCouponCode,
    couponValid,
    couponMessage,
    discountAmount,
    taxName: settings.taxName || 'GST',
    taxPercent: effectiveTaxRate,
    taxInclusive: pricing.taxInclusive,
    taxAmount,
    platformFee,
    finalAmount,
    accessDurationDays: pricing.accessDurationDays,
    alreadyEnrolled,
    batchCapacity,
    batchOccupied,
    batchFull,
    waitlistAllowed: Boolean(params.batch),
    gatewayConfigured: PaymentGatewayAdapter.isConfigured(),
    gatewayProvider: PaymentGatewayAdapter.getProvider()
  };
}

export function buildPricingSnapshot(
  quote: CheckoutQuote,
  courseTitle: string
): OrderPricingSnapshot {
  return {
    targetType: quote.targetType,
    targetId: quote.batchId || quote.courseId,
    targetTitle: quote.targetTitle || courseTitle,
    pricingVersion: quote.pricingVersion,
    basePrice: quote.basePrice,
    salePrice: quote.salePrice,
    discountAmount: quote.discountAmount,
    enrollmentFee: quote.enrollmentFee,
    subtotal: quote.subtotal,
    taxPercent: quote.taxPercent,
    taxAmount: quote.taxAmount,
    platformFee: quote.platformFee,
    totalAmount: quote.finalAmount,
    currency: quote.currency,
    couponCode: quote.couponCode,
    accessDurationDays: quote.accessDurationDays
  };
}

export function upsertInvoiceForOrder(
  db: DatabaseState,
  order: PaymentOrder,
  payment?: PaymentTransaction
): InvoiceRecord {
  db.invoices = Array.isArray(db.invoices) ? db.invoices : [];
  const settings = getCommerceSettings(db);
  const existing = db.invoices.find(inv => inv.orderId === order.id);
  const status: InvoiceRecord['status'] =
    order.orderStatus === 'refunded' || order.status === 'refunded'
      ? 'refunded'
      : order.orderStatus === 'partially_refunded'
      ? 'partially_refunded'
      : order.orderStatus === 'cancelled' || order.orderStatus === 'expired' || order.status === 'failed'
      ? 'void'
      : order.status === 'completed' || order.orderStatus === 'paid'
      ? 'paid'
      : 'unpaid';

  if (existing) {
    existing.paymentId = payment?.id || existing.paymentId;
    existing.status = status;
    existing.refundedAmount = Number(order.refundedAmount || existing.refundedAmount || 0);
    existing.transactionRef = order.transactionId || existing.transactionRef;
    existing.paymentMode = order.paymentMethod || existing.paymentMode;
    existing.gatewayMode = order.gatewayMode || existing.gatewayMode;
    if (status === 'paid' && !existing.paidAt) {
      existing.paidAt = order.verifiedAt || new Date().toISOString();
    }
    return existing;
  }

  const snap = order.pricingSnapshot;
  const inv: InvoiceRecord = {
    id: order.invoiceId || `inv-${order.id}`,
    invoiceNumber: order.invoiceNumber,
    orderId: order.id,
    paymentId: payment?.id,
    studentId: order.studentId,
    studentName: order.studentName,
    studentEmail: order.studentEmail,
    studentPhone: order.studentPhone,
    courseId: order.courseId,
    courseTitle: order.courseTitle,
    batchId: order.batchId,
    batchName: order.batchName,
    issuerName: settings.legalEntityName,
    issuerAddress: settings.billingAddress,
    issuerGstin: settings.gstin,
    issuerEmail: settings.supportEmail,
    issuerPhone: settings.supportPhone,
    currency: order.currency || snap?.currency || 'INR',
    basePrice: snap?.basePrice ?? order.originalAmount ?? order.amount,
    salePrice: snap?.salePrice ?? order.originalAmount ?? order.amount,
    enrollmentFee: snap?.enrollmentFee ?? order.enrollmentFee ?? 0,
    discountAmount: order.discountAmount ?? 0,
    couponCode: order.couponCode,
    subtotal: snap?.subtotal ?? order.subtotal ?? order.amount,
    taxName: settings.taxName || 'GST',
    taxPercent: snap?.taxPercent ?? 0,
    taxAmount: snap?.taxAmount ?? order.taxAmount ?? 0,
    platformFee: snap?.platformFee ?? order.platformFee ?? 0,
    totalAmount: order.amount,
    refundedAmount: order.refundedAmount ?? 0,
    status,
    paymentMode: order.paymentMethod,
    gatewayMode: order.gatewayMode || (order.amount === 0 ? 'free' : 'unconfigured'),
    transactionRef: order.transactionId,
    issuedAt: order.createdAt,
    paidAt: status === 'paid' ? order.verifiedAt || order.createdAt : undefined,
    pricingVersion: order.pricingVersion || snap?.pricingVersion || 1
  };
  order.invoiceId = inv.id;
  db.invoices.unshift(inv);
  return inv;
}

export function dispatchCommerceNotification(
  db: DatabaseState,
  params: {
    studentId: string;
    title: string;
    titleBn: string;
    message: string;
    messageBn: string;
    eventType?: NotificationEventType;
    idempotencyKey?: string;
    orderId?: string;
    invoiceId?: string;
    courseId?: string;
    batchId?: string;
    actorId?: string;
    actorName?: string;
  }
) {
  void emitPlatformNotificationEvent(db, {
    idempotencyKey: params.idempotencyKey,
    type: 'payment',
    category: 'commerce',
    eventType: params.eventType || 'payment_successful',
    priority: 'important',
    title: params.title,
    titleBn: params.titleBn,
    shortMessage: params.message,
    shortMessageBn: params.messageBn,
    message: params.message,
    messageBn: params.messageBn,
    audience: { target: 'individual', targetId: params.studentId, studentId: params.studentId },
    deepLink: {
      section: 'payments',
      orderId: params.orderId,
      invoiceId: params.invoiceId,
      courseId: params.courseId,
      batchId: params.batchId
    },
    relatedEntityType: params.orderId ? 'order' : 'payment',
    relatedEntityId: params.orderId,
    channels: ['in_app', 'web', 'push', 'email'],
    actorId: params.actorId || 'system',
    actorName: params.actorName || 'PHYSICS FORWARD Billing'
  });
}

export function incrementCouponUsage(db: DatabaseState, couponCode: string | undefined, userId: string) {
  if (!couponCode) return;
  const coupon = (db.coupons || []).find(c => c.code.toUpperCase() === couponCode.toUpperCase());
  if (!coupon) return;
  coupon.usageCount = Number(coupon.usageCount || 0) + 1;
  coupon.userUsageCounts = coupon.userUsageCounts || {};
  coupon.userUsageCounts[userId] = Number(coupon.userUsageCounts[userId] || 0) + 1;
}

export function addStudentToBatchRoster(db: DatabaseState, batchId: string | undefined, studentId: string) {
  if (!batchId) return;
  const batch = db.batches.find(b => b.id === batchId);
  const student = db.users.find(u => u.id === studentId);
  if (!batch || !student) return;
  batch.studentIds = batch.studentIds || [];
  if (!batch.studentIds.includes(studentId)) {
    batch.studentIds.push(studentId);
  }
  batch.enrolledCount = getBatchOccupancyCount(db, batch);
  student.currentBatchId = batch.id;
  student.currentBatchName = batch.name;
}

export function removeStudentFromBatchRoster(db: DatabaseState, batchId: string | undefined, studentId: string) {
  if (!batchId) return;
  const batch = db.batches.find(b => b.id === batchId);
  const student = db.users.find(u => u.id === studentId);
  if (batch && Array.isArray(batch.studentIds)) {
    batch.studentIds = batch.studentIds.filter(id => id !== studentId);
    batch.enrolledCount = Math.max(0, batch.studentIds.length);
  }
  if (student && student.currentBatchId === batchId) {
    student.currentBatchId = undefined;
    student.currentBatchName = undefined;
  }
}

export function finalizeOrderActivation(
  db: DatabaseState,
  params: {
    order: PaymentOrder;
    verificationStatus: PaymentTransaction['verificationStatus'];
    gatewayPaymentId?: string;
    transactionId?: string;
    actorId?: string;
    actorName?: string;
    webhookEventId?: string;
    safeMethodMeta?: PaymentTransaction['safeMethodMeta'];
    syncEnrollment: (args: {
      studentId: string;
      courseId: string;
      status: EnrollmentStatus;
      programId?: string;
      batchId?: string;
      expiresAt?: string;
      sourceOrderId?: string;
      notes?: string;
      updatedBy?: string;
      source?: EnrollmentSource;
      paymentId?: string;
    }) => Enrollment | null;
  }
): { order: PaymentOrder; payment?: PaymentTransaction; invoice: InvoiceRecord; enrollment: Enrollment | null } {
  const { order } = params;
  const now = new Date().toISOString();
  const alreadyCompleted = order.status === 'completed' && order.orderStatus === 'paid';

  order.status = 'completed';
  order.orderStatus = 'paid';
  order.paymentStatus = 'captured';
  order.enrollmentStatus = 'active';
  order.paidAmount = order.amount;
  order.verifiedAt = order.verifiedAt || now;
  order.verifiedBy = order.verifiedBy || params.actorId || 'gateway';
  order.updatedAt = now;
  if (params.transactionId) order.transactionId = params.transactionId;
  else if (params.gatewayPaymentId) order.transactionId = params.gatewayPaymentId;

  db.payments = Array.isArray(db.payments) ? db.payments : [];
  let payment = db.payments
    .filter(p => p.orderId === order.id)
    .sort((a, b) => b.attemptNumber - a.attemptNumber)[0];

  if (!payment && order.amount > 0) {
    payment = {
      id: `pay-${order.id}-1`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      studentId: order.studentId,
      studentName: order.studentName,
      courseId: order.courseId,
      batchId: order.batchId,
      gateway: order.gateway || (PaymentGatewayAdapter.isConfigured() ? PaymentGatewayAdapter.getProvider() : 'manual_desk'),
      gatewayOrderId: order.gatewayOrderId,
      gatewayPaymentId: params.gatewayPaymentId || order.transactionId,
      amount: order.amount,
      currency: order.currency || 'INR',
      status: 'captured',
      verificationStatus: params.verificationStatus,
      safeMethodMeta: params.safeMethodMeta || { channel: order.paymentMethod },
      webhookEventIds: params.webhookEventId ? [params.webhookEventId] : [],
      reconciliationStatus: 'unreconciled',
      attemptNumber: 1,
      createdAt: order.createdAt,
      updatedAt: now
    };
    db.payments.unshift(payment);
  } else if (payment) {
    payment.status = 'captured';
    payment.verificationStatus = params.verificationStatus;
    payment.gatewayPaymentId = params.gatewayPaymentId || payment.gatewayPaymentId || order.transactionId;
    if (params.safeMethodMeta) {
      payment.safeMethodMeta = { ...(payment.safeMethodMeta || {}), ...params.safeMethodMeta };
    }
    if (params.webhookEventId) {
      payment.webhookEventIds = Array.from(new Set([...(payment.webhookEventIds || []), params.webhookEventId]));
    }
    payment.updatedAt = now;
  }

  const durationDays = order.pricingSnapshot?.accessDurationDays;
  const expiresAt =
    durationDays && durationDays > 0
      ? new Date(Date.now() + durationDays * 86400000).toISOString()
      : undefined;

  const enrollment = params.syncEnrollment({
    studentId: order.studentId,
    courseId: order.courseId,
    status: 'active',
    programId: order.programId,
    batchId: order.batchId,
    expiresAt,
    sourceOrderId: order.id,
    paymentId: payment?.id,
    source: order.amount === 0 ? 'free_enrollment' : 'paid_purchase',
    updatedBy: params.actorId || 'system'
  });

  if (order.batchId) {
    addStudentToBatchRoster(db, order.batchId, order.studentId);
  }

  const invoice = upsertInvoiceForOrder(db, order, payment);

  if (!alreadyCompleted) {
    incrementCouponUsage(db, order.couponCode, order.studentId);
    dispatchCommerceNotification(db, {
      studentId: order.studentId,
      eventType: order.amount === 0 ? 'enrollment_confirmed' : 'payment_successful',
      idempotencyKey: `pay-verified:${order.id}`,
      orderId: order.id,
      invoiceId: invoice.id,
      courseId: order.courseId,
      batchId: order.batchId,
      title: order.amount === 0 ? `Enrollment Confirmed: ${order.courseTitle}` : 'Payment Verified & Enrollment Active',
      titleBn: order.amount === 0 ? `ভর্তি নিশ্চিত হয়েছে: ${order.courseTitle}` : 'পেমেন্ট যাচাই সম্পন্ন ও কোর্স সক্রিয় হয়েছে',
      message: `Your payment of ₹${order.amount} for "${order.courseTitle}" (${order.invoiceNumber}) is verified. Access is now active.`,
      messageBn: `"${order.courseTitle}"-এর ₹${order.amount} পেমেন্ট যাচাই সম্পন্ন হয়েছে (${order.invoiceNumber})। আপনার অ্যাক্সেস এখন সক্রিয়।`,
      actorId: params.actorId,
      actorName: params.actorName
    });
  }

  return { order, payment, invoice, enrollment };
}

export async function processOrderRefund(
  db: DatabaseState,
  params: {
    order: PaymentOrder;
    amount?: number;
    reason: string;
    accessPolicyOverride?: RefundAccessPolicy;
    actorId: string;
    actorName: string;
    syncEnrollment: (args: {
      studentId: string;
      courseId: string;
      status: EnrollmentStatus;
      expiresAt?: string;
      sourceOrderId?: string;
      notes?: string;
      updatedBy?: string;
    }) => Enrollment | null;
  }
): Promise<{
  refund: RefundRecord;
  order: PaymentOrder;
  invoice: InvoiceRecord;
  gatewayError?: string;
}> {
  const { order } = params;
  const settings = getCommerceSettings(db);
  const paidTotal = Number(order.paidAmount ?? (order.status === 'completed' || order.status === 'refunded' ? order.amount : 0));
  const alreadyRefunded = Number(order.refundedAmount ?? 0);
  const remainingRefundable = Math.max(0, paidTotal - alreadyRefunded);

  if (paidTotal <= 0 || remainingRefundable <= 0) {
    throw new Error('This order has no refundable captured balance remaining.');
  }

  const requestedAmount =
    params.amount !== undefined && params.amount !== null
      ? Math.round(Number(params.amount))
      : remainingRefundable;

  if (!Number.isFinite(requestedAmount) || requestedAmount <= 0) {
    throw new Error('Refund amount must be greater than zero.');
  }
  if (requestedAmount > remainingRefundable) {
    throw new Error(`Refund amount ₹${requestedAmount} exceeds remaining refundable balance ₹${remainingRefundable}.`);
  }

  const now = new Date().toISOString();
  const isFullAfterRefund = alreadyRefunded + requestedAmount >= paidTotal;
  const refundType: 'full' | 'partial' = isFullAfterRefund && alreadyRefunded === 0 ? 'full' : 'partial';
  const policy: RefundAccessPolicy = params.accessPolicyOverride || settings.refundAccessPolicy || 'immediate_revoke';

  const latestPayment = (db.payments || [])
    .filter(p => p.orderId === order.id && p.status === 'captured')
    .sort((a, b) => b.attemptNumber - a.attemptNumber)[0];

  let gatewayRefundId: string | undefined;
  let gatewayMode: RefundRecord['gatewayMode'] = 'manual_admin';
  let gatewayError: string | undefined;
  let refundStatus: RefundRecord['status'] = 'completed';

  if (PaymentGatewayAdapter.isConfigured() && latestPayment?.gatewayPaymentId && order.gatewayMode === 'live') {
    const gwResp = await PaymentGatewayAdapter.initiateGatewayRefund({
      gatewayPaymentId: latestPayment.gatewayPaymentId,
      amountMinorUnits: requestedAmount * 100,
      reason: params.reason
    });
    if (gwResp.configured && gwResp.success) {
      gatewayMode = 'live';
      gatewayRefundId = gwResp.gatewayRefundId;
    } else if (gwResp.configured && !gwResp.success) {
      refundStatus = 'failed';
      gatewayError = gwResp.reason;
    }
  }

  const refundRecord: RefundRecord = {
    id: `ref-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    orderId: order.id,
    paymentId: latestPayment?.id,
    invoiceId: order.invoiceId,
    studentId: order.studentId,
    studentName: order.studentName,
    courseId: order.courseId,
    batchId: order.batchId,
    refundType,
    amount: requestedAmount,
    currency: order.currency || 'INR',
    reason: params.reason,
    status: refundStatus,
    gatewayRefundId,
    gatewayMode,
    accessPolicyApplied: policy,
    initiatedBy: params.actorId,
    initiatedByName: params.actorName,
    processedAt: refundStatus === 'completed' ? now : undefined,
    createdAt: now
  };

  db.refunds = Array.isArray(db.refunds) ? db.refunds : [];
  db.refunds.unshift(refundRecord);

  if (refundStatus === 'failed') {
    const inv = upsertInvoiceForOrder(db, order, latestPayment);
    dispatchCommerceNotification(db, {
      studentId: order.studentId,
      eventType: 'refund_failed',
      idempotencyKey: `refund-fail:${refundRecord.id}`,
      orderId: order.id,
      invoiceId: inv.id,
      courseId: order.courseId,
      batchId: order.batchId,
      title: 'Refund Attempt Failed',
      titleBn: 'রিফান্ড প্রচেষ্টা ব্যর্থ হয়েছে',
      message: `Refund of ₹${requestedAmount} for "${order.courseTitle}" (${order.invoiceNumber}) failed at gateway: ${gatewayError || 'Unknown error'}. Support will review.`,
      messageBn: `"${order.courseTitle}" (${order.invoiceNumber})-এর ₹${requestedAmount} রিফান্ড ব্যর্থ হয়েছে।`,
      actorId: params.actorId,
      actorName: params.actorName
    });
    return { refund: refundRecord, order, invoice: inv, gatewayError };
  }

  order.refundedAmount = alreadyRefunded + requestedAmount;
  order.refundReason = params.reason;
  order.refundedAt = now;
  order.updatedAt = now;

  if (isFullAfterRefund) {
    order.status = 'refunded';
    order.orderStatus = 'refunded';
    order.paymentStatus = 'refunded';
    if (latestPayment) {
      latestPayment.status = 'refunded';
      latestPayment.updatedAt = now;
    }
  } else {
    order.orderStatus = 'partially_refunded';
  }

  // Apply configurable Refund-Access Policy
  let nextEnrollmentStatus: EnrollmentStatus = 'active';
  let graceUntil: string | undefined;
  if (policy === 'immediate_revoke') {
    nextEnrollmentStatus = 'cancelled';
    refundRecord.accessRevokedAt = now;
    order.enrollmentStatus = 'cancelled';
    params.syncEnrollment({
      studentId: order.studentId,
      courseId: order.courseId,
      status: 'cancelled',
      sourceOrderId: order.id,
      notes: `Refund (${refundType}): ${params.reason}`,
      updatedBy: params.actorId
    });
    if (order.batchId) {
      removeStudentFromBatchRoster(db, order.batchId, order.studentId);
    }
  } else if (policy === 'delayed_revoke') {
    const graceHours = Math.max(1, Number(settings.refundGraceHours || 24));
    graceUntil = new Date(Date.now() + graceHours * 3600000).toISOString();
    refundRecord.accessGraceUntil = graceUntil;
    nextEnrollmentStatus = 'active';
    order.enrollmentStatus = 'active';
    const enr = params.syncEnrollment({
      studentId: order.studentId,
      courseId: order.courseId,
      status: 'active',
      expiresAt: graceUntil,
      sourceOrderId: order.id,
      notes: `Refunded with ${graceHours}h grace access: ${params.reason}`,
      updatedBy: params.actorId
    });
    if (enr) enr.accessGraceUntil = graceUntil;
  } else {
    // retain_access
    order.enrollmentStatus = 'active';
    params.syncEnrollment({
      studentId: order.studentId,
      courseId: order.courseId,
      status: 'active',
      sourceOrderId: order.id,
      notes: `Refunded (access retained per policy): ${params.reason}`,
      updatedBy: params.actorId
    });
  }

  const invoice = upsertInvoiceForOrder(db, order, latestPayment);

  dispatchCommerceNotification(db, {
    studentId: order.studentId,
    eventType: 'refund_completed',
    idempotencyKey: `refund-done:${refundRecord.id}`,
    orderId: order.id,
    invoiceId: invoice.id,
    courseId: order.courseId,
    batchId: order.batchId,
    title: isFullAfterRefund ? 'Refund Processed' : 'Partial Refund Processed',
    titleBn: isFullAfterRefund ? 'রিফান্ড সম্পন্ন হয়েছে' : 'আংশিক রিফান্ড সম্পন্ন হয়েছে',
    message: `₹${requestedAmount} refunded for "${order.courseTitle}" (${order.invoiceNumber}). Reason: ${params.reason}. Access status: ${nextEnrollmentStatus}${graceUntil ? ` (until ${graceUntil.split('T')[0]})` : ''}.`,
    messageBn: `"${order.courseTitle}" (${order.invoiceNumber})-এর জন্য ₹${requestedAmount} রিফান্ড প্রক্রিয়া সম্পন্ন হয়েছে। কারণ: ${params.reason}।`,
    actorId: params.actorId,
    actorName: params.actorName
  });

  return { refund: refundRecord, order, invoice };
}

export function sweepExpiredCommerceRecords(db: DatabaseState): number {
  let changed = 0;
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  (db.orders || []).forEach(ord => {
    if (
      ord.status === 'pending' &&
      (ord.orderStatus === 'pending_payment' || ord.orderStatus === 'payment_initiated') &&
      ord.expiresAt &&
      new Date(ord.expiresAt).getTime() < nowMs
    ) {
      ord.status = 'failed';
      ord.orderStatus = 'expired';
      ord.paymentStatus = 'cancelled';
      ord.failureReason = 'Order payment window expired automatically.';
      ord.updatedAt = nowIso;
      upsertInvoiceForOrder(db, ord);
      const pendingEnr = (db.enrollments || []).find(
        e => e.sourceOrderId === ord.id && e.status === 'pending'
      );
      if (pendingEnr) {
        pendingEnr.status = 'expired';
        pendingEnr.updatedAt = nowIso;
      }
      changed++;
    }
  });

  (db.enrollments || []).forEach(enr => {
    if (
      enr.status === 'active' &&
      enr.expiresAt &&
      new Date(enr.expiresAt).getTime() < nowMs
    ) {
      enr.status = 'expired';
      enr.accessRevokedAt = nowIso;
      enr.updatedAt = nowIso;
      const student = db.users.find(u => u.id === enr.studentId);
      if (student) {
        const stillActiveForCourse = (db.enrollments || []).some(
          other =>
            other.id !== enr.id &&
            other.studentId === enr.studentId &&
            other.courseId === enr.courseId &&
            (other.status === 'active' || other.status === 'completed') &&
            (!other.expiresAt || new Date(other.expiresAt).getTime() > nowMs)
        );
        if (!stillActiveForCourse) {
          student.enrolledCourseIds = (student.enrolledCourseIds || []).filter(
            id => id !== enr.courseId
          );
        }
      }
      if (enr.batchId) {
        removeStudentFromBatchRoster(db, enr.batchId, enr.studentId);
      }
      changed++;
    }
  });

  return changed;
}

export interface FinanceQueryFilters {
  from?: string;
  to?: string;
  courseId?: string;
  batchId?: string;
  programId?: string;
  classId?: string;
  studentId?: string;
  paymentStatus?: string;
  orderStatus?: string;
  refundStatus?: string;
  couponCode?: string;
  gateway?: string;
  currency?: string;
}

export function filterOrdersByQuery(db: DatabaseState, filters: FinanceQueryFilters): PaymentOrder[] {
  const fromMs = filters.from ? new Date(filters.from).getTime() : null;
  const toMs = filters.to
    ? new Date(filters.to.length <= 10 ? `${filters.to}T23:59:59.999Z` : filters.to).getTime()
    : null;

  return (db.orders || []).filter(ord => {
    const course = db.courses.find(c => c.id === ord.courseId);
    const createdMs = new Date(ord.createdAt).getTime();
    if (fromMs !== null && !Number.isNaN(fromMs) && createdMs < fromMs) return false;
    if (toMs !== null && !Number.isNaN(toMs) && createdMs > toMs) return false;
    if (filters.courseId && ord.courseId !== filters.courseId) return false;
    if (filters.batchId && ord.batchId !== filters.batchId) return false;
    if (filters.programId && (ord.programId || course?.programId) !== filters.programId) return false;
    if (filters.classId && (ord.classId || course?.classId) !== filters.classId) return false;
    if (filters.studentId && ord.studentId !== filters.studentId) return false;
    if (filters.paymentStatus && ord.paymentStatus !== filters.paymentStatus) return false;
    if (filters.orderStatus && ord.orderStatus !== filters.orderStatus && ord.status !== filters.orderStatus) return false;
    if (filters.couponCode && (ord.couponCode || '').toUpperCase() !== filters.couponCode.toUpperCase()) return false;
    if (filters.gateway && (ord.gateway || '') !== filters.gateway) return false;
    if (filters.currency && (ord.currency || 'INR') !== filters.currency) return false;
    if (filters.refundStatus) {
      const hasRefund = (db.refunds || []).some(
        r => r.orderId === ord.id && r.status === filters.refundStatus
      );
      if (!hasRefund && filters.refundStatus !== 'none') return false;
      if (hasRefund && filters.refundStatus === 'none') return false;
    }
    return true;
  });
}

export function buildFinanceDashboardReport(
  db: DatabaseState,
  filters: FinanceQueryFilters
): FinanceDashboardReport {
  const orders = filterOrdersByQuery(db, filters);
  const orderIds = new Set(orders.map(o => o.id));
  const refunds = (db.refunds || []).filter(r => orderIds.has(r.orderId) && r.status === 'completed');

  const paidOrdersList = orders.filter(
    o => o.status === 'completed' || o.orderStatus === 'paid' || o.orderStatus === 'partially_refunded' || o.status === 'refunded'
  );
  const grossRevenue = paidOrdersList.reduce((acc, o) => acc + Number(o.paidAmount ?? o.amount ?? 0), 0);
  const totalRefundedFromRecords = refunds.reduce((acc, r) => acc + Number(r.amount || 0), 0);
  const totalRefundedFallback = orders.reduce((acc, o) => acc + Number(o.refundedAmount ?? (o.status === 'refunded' ? o.amount : 0)), 0);
  const totalRefunded = Math.max(totalRefundedFromRecords, totalRefundedFallback);
  const netRevenue = Math.max(0, grossRevenue - totalRefunded);

  const courseAgg = new Map<string, { courseId: string; courseTitle: string; orders: number; netRevenue: number }>();
  const batchAgg = new Map<string, { batchId: string; batchName: string; orders: number; netRevenue: number }>();
  const programAgg = new Map<string, { programId: string; programName: string; orders: number; netRevenue: number }>();
  const dateAgg = new Map<string, { date: string; orders: number; revenue: number; refunded: number }>();

  orders.forEach(o => {
    const isPaid = o.status === 'completed' || o.orderStatus === 'paid' || o.orderStatus === 'partially_refunded' || o.status === 'refunded';
    const paidAmt = isPaid ? Number(o.paidAmount ?? o.amount ?? 0) : 0;
    const refAmt = Number(o.refundedAmount ?? (o.status === 'refunded' ? o.amount : 0));
    const netAmt = Math.max(0, paidAmt - refAmt);

    if (isPaid) {
      const cEntry = courseAgg.get(o.courseId) || {
        courseId: o.courseId,
        courseTitle: o.courseTitle,
        orders: 0,
        netRevenue: 0
      };
      cEntry.orders += 1;
      cEntry.netRevenue += netAmt;
      courseAgg.set(o.courseId, cEntry);

      if (o.batchId) {
        const bObj = db.batches.find(b => b.id === o.batchId);
        const bEntry = batchAgg.get(o.batchId) || {
          batchId: o.batchId,
          batchName: o.batchName || bObj?.name || o.batchId,
          orders: 0,
          netRevenue: 0
        };
        bEntry.orders += 1;
        bEntry.netRevenue += netAmt;
        batchAgg.set(o.batchId, bEntry);
      }

      const courseObj = db.courses.find(c => c.id === o.courseId);
      const progId = o.programId || courseObj?.programId || 'unassigned';
      const progObj = db.programs.find(p => p.id === progId);
      const pEntry = programAgg.get(progId) || {
        programId: progId,
        programName: progObj?.name || 'General Program',
        orders: 0,
        netRevenue: 0
      };
      pEntry.orders += 1;
      pEntry.netRevenue += netAmt;
      programAgg.set(progId, pEntry);
    }

    const day = (o.createdAt || '').split('T')[0] || 'unknown';
    const dEntry = dateAgg.get(day) || { date: day, orders: 0, revenue: 0, refunded: 0 };
    dEntry.orders += 1;
    dEntry.revenue += paidAmt;
    dEntry.refunded += refAmt;
    dateAgg.set(day, dEntry);
  });

  const couponMap = new Map<string, { code: string; usageCount: number; discountTotal: number; active: boolean }>();
  (db.coupons || []).forEach(c => {
    couponMap.set(c.code.toUpperCase(), {
      code: c.code,
      usageCount: Number(c.usageCount || 0),
      discountTotal: 0,
      active: c.active
    });
  });
  paidOrdersList.forEach(o => {
    if (o.couponCode) {
      const key = o.couponCode.toUpperCase();
      const entry = couponMap.get(key) || { code: key, usageCount: 0, discountTotal: 0, active: true };
      entry.discountTotal += Number(o.discountAmount || 0);
      couponMap.set(key, entry);
    }
  });

  const enrollments = db.enrollments || [];
  return {
    summary: {
      grossRevenue,
      netRevenue,
      totalRefunded,
      totalOrders: orders.length,
      paidOrders: orders.filter(o => o.status === 'completed' && o.orderStatus !== 'partially_refunded').length,
      pendingOrders: orders.filter(o => o.status === 'pending').length,
      failedOrders: orders.filter(o => o.status === 'failed' && o.orderStatus !== 'cancelled' && o.orderStatus !== 'expired').length,
      refundedOrders: orders.filter(o => o.status === 'refunded' || o.orderStatus === 'partially_refunded').length,
      cancelledOrders: orders.filter(o => o.orderStatus === 'cancelled' || o.orderStatus === 'expired').length,
      totalDiscountGiven: paidOrdersList.reduce((acc, o) => acc + Number(o.discountAmount || 0), 0),
      totalTaxCollected: paidOrdersList.reduce((acc, o) => acc + Number(o.taxAmount || 0), 0),
      activeEnrollments: enrollments.filter(e => e.status === 'active').length,
      expiredEnrollments: enrollments.filter(e => e.status === 'expired').length,
      waitlistCount: (db.batchWaitlist || []).filter(w => w.status === 'waiting' || w.status === 'notified').length,
      openMismatches: (db.reconciliationItems || []).filter(
        r => r.mismatchType !== 'matched' && r.resolutionStatus === 'open'
      ).length
    },
    gatewayStatus: {
      configured: PaymentGatewayAdapter.isConfigured(),
      webhookConfigured: PaymentGatewayAdapter.hasWebhookSecret(),
      provider: PaymentGatewayAdapter.getProvider()
    },
    revenueByCourse: Array.from(courseAgg.values()).sort((a, b) => b.netRevenue - a.netRevenue),
    revenueByBatch: Array.from(batchAgg.values()).sort((a, b) => b.netRevenue - a.netRevenue),
    revenueByProgram: Array.from(programAgg.values()).sort((a, b) => b.netRevenue - a.netRevenue),
    revenueByDate: Array.from(dateAgg.values()).sort((a, b) => a.date.localeCompare(b.date)),
    couponStats: Array.from(couponMap.values())
  };
}

export function runReconciliationCheck(
  db: DatabaseState,
  externalRecords: {
    gatewayOrderId?: string;
    gatewayPaymentId?: string;
    orderId?: string;
    amount: number;
    status: string;
    refundedAmount?: number;
  }[],
  runId = `recrun-${Date.now()}`
): ReconciliationItem[] {
  const now = new Date().toISOString();
  const results: ReconciliationItem[] = [];
  const seenPaymentIds = new Set<string>();
  const matchedInternalPaymentIds = new Set<string>();

  externalRecords.forEach((ext, idx) => {
    const extPayId = ext.gatewayPaymentId?.trim();
    const extOrdId = ext.gatewayOrderId?.trim();

    if (extPayId && seenPaymentIds.has(extPayId)) {
      results.push({
        id: `recitem-${runId}-dup-${idx}`,
        runId,
        orderId: ext.orderId,
        gatewayOrderId: extOrdId,
        gatewayPaymentId: extPayId,
        gatewayAmount: ext.amount,
        gatewayStatus: ext.status,
        mismatchType: 'duplicate_payment',
        resolutionStatus: 'open',
        createdAt: now
      });
      return;
    }
    if (extPayId) seenPaymentIds.add(extPayId);

    const internalPay = (db.payments || []).find(
      p =>
        (extPayId && p.gatewayPaymentId === extPayId) ||
        (extOrdId && p.gatewayOrderId === extOrdId) ||
        (ext.orderId && p.orderId === ext.orderId)
    );
    const internalOrd = internalPay
      ? db.orders.find(o => o.id === internalPay.orderId)
      : ext.orderId
      ? db.orders.find(o => o.id === ext.orderId)
      : undefined;

    if (!internalPay && !internalOrd) {
      results.push({
        id: `recitem-${runId}-${idx}`,
        runId,
        orderId: ext.orderId,
        gatewayOrderId: extOrdId,
        gatewayPaymentId: extPayId,
        gatewayAmount: ext.amount,
        gatewayStatus: ext.status,
        mismatchType: 'missing_in_internal',
        resolutionStatus: 'open',
        createdAt: now
      });
      return;
    }

    if (internalPay) matchedInternalPaymentIds.add(internalPay.id);
    const intAmount = Number(internalPay?.amount ?? internalOrd?.amount ?? 0);
    const intStatus = String(internalPay?.status ?? internalOrd?.paymentStatus ?? internalOrd?.status ?? '');
    const intRefunded = Number(internalOrd?.refundedAmount ?? 0);

    let mismatchType: ReconciliationItem['mismatchType'] = 'matched';
    if (Math.round(intAmount) !== Math.round(Number(ext.amount))) {
      mismatchType = 'amount_mismatch';
    } else if (ext.refundedAmount !== undefined && Math.round(intRefunded) !== Math.round(Number(ext.refundedAmount))) {
      mismatchType = 'refund_mismatch';
    } else if (
      (ext.status === 'captured' || ext.status === 'paid' || ext.status === 'succeeded') &&
      intStatus !== 'captured' &&
      intStatus !== 'completed' &&
      intStatus !== 'refunded'
    ) {
      mismatchType = 'status_mismatch';
    }

    if (internalPay) {
      internalPay.reconciliationStatus = mismatchType === 'matched' ? 'matched' : 'mismatch';
    }

    results.push({
      id: `recitem-${runId}-${idx}`,
      runId,
      orderId: internalOrd?.id || ext.orderId,
      paymentId: internalPay?.id,
      gatewayOrderId: extOrdId || internalPay?.gatewayOrderId,
      gatewayPaymentId: extPayId || internalPay?.gatewayPaymentId,
      internalAmount: intAmount,
      gatewayAmount: ext.amount,
      internalStatus: intStatus,
      gatewayStatus: ext.status,
      mismatchType,
      resolutionStatus: mismatchType === 'matched' ? 'resolved' : 'open',
      createdAt: now
    });
  });

  // Check captured internal payments missing from gateway settlement report
  (db.payments || [])
    .filter(p => p.status === 'captured' && !matchedInternalPaymentIds.has(p.id) && p.gateway !== 'manual_desk')
    .forEach((p, idx) => {
      p.reconciliationStatus = 'mismatch';
      results.push({
        id: `recitem-${runId}-miss-${idx}`,
        runId,
        orderId: p.orderId,
        paymentId: p.id,
        gatewayOrderId: p.gatewayOrderId,
        gatewayPaymentId: p.gatewayPaymentId,
        internalAmount: p.amount,
        internalStatus: p.status,
        mismatchType: 'missing_in_gateway',
        resolutionStatus: 'open',
        createdAt: now
      });
    });

  db.reconciliationItems = [...results, ...(db.reconciliationItems || [])].slice(0, 500);
  return results;
}

export function buildFinanceCsv(
  db: DatabaseState,
  dataset: 'orders' | 'payments' | 'refunds' | 'enrollments' | 'coupons' | 'invoices',
  filters: FinanceQueryFilters,
  csvCell: (val: unknown) => string
): { filename: string; csv: string } {
  const orders = filterOrdersByQuery(db, filters);
  const orderIds = new Set(orders.map(o => o.id));
  const lines: string[] = [];

  if (dataset === 'orders') {
    lines.push(
      ['Order ID', 'Order Number', 'Invoice No', 'Date', 'Student Name', 'Student Email', 'Course', 'Batch', 'Currency', 'Original Amount', 'Discount', 'Tax', 'Platform Fee', 'Final Amount', 'Paid', 'Refunded', 'Status', 'Order Status', 'Gateway', 'Payment Mode', 'Coupon']
        .map(csvCell)
        .join(',')
    );
    orders.forEach(o => {
      lines.push(
        [
          o.id,
          o.orderNumber || o.id,
          o.invoiceNumber,
          o.createdAt,
          o.studentName,
          o.studentEmail,
          o.courseTitle,
          o.batchName || '',
          o.currency || 'INR',
          o.originalAmount,
          o.discountAmount,
          o.taxAmount || 0,
          o.platformFee || 0,
          o.amount,
          o.paidAmount || 0,
          o.refundedAmount || 0,
          o.status,
          o.orderStatus || o.status,
          o.gateway || '',
          o.paymentMethod,
          o.couponCode || ''
        ]
          .map(csvCell)
          .join(',')
      );
    });
  } else if (dataset === 'payments') {
    const payments = (db.payments || []).filter(p => orderIds.has(p.orderId) || Object.keys(filters).length === 0);
    lines.push(
      ['Payment ID', 'Order ID', 'Order Number', 'Student', 'Amount', 'Currency', 'Status', 'Verification Status', 'Gateway', 'Gateway Order ID', 'Gateway Payment ID', 'Attempt', 'Reconciliation', 'Created At']
        .map(csvCell)
        .join(',')
    );
    payments.forEach(p => {
      lines.push(
        [
          p.id,
          p.orderId,
          p.orderNumber || '',
          p.studentName,
          p.amount,
          p.currency,
          p.status,
          p.verificationStatus,
          p.gateway,
          p.gatewayOrderId || '',
          p.gatewayPaymentId || '',
          p.attemptNumber,
          p.reconciliationStatus || 'unreconciled',
          p.createdAt
        ]
          .map(csvCell)
          .join(',')
      );
    });
  } else if (dataset === 'refunds') {
    const refunds = (db.refunds || []).filter(r => orderIds.has(r.orderId) || Object.keys(filters).length === 0);
    lines.push(
      ['Refund ID', 'Order ID', 'Student', 'Type', 'Amount', 'Currency', 'Status', 'Mode', 'Access Policy', 'Reason', 'Initiated By', 'Created At']
        .map(csvCell)
        .join(',')
    );
    refunds.forEach(r => {
      lines.push(
        [
          r.id,
          r.orderId,
          r.studentName,
          r.refundType,
          r.amount,
          r.currency,
          r.status,
          r.gatewayMode,
          r.accessPolicyApplied,
          r.reason,
          r.initiatedByName,
          r.createdAt
        ]
          .map(csvCell)
          .join(',')
      );
    });
  } else if (dataset === 'enrollments') {
    const enrs = (db.enrollments || []).filter(e => {
      if (filters.courseId && e.courseId !== filters.courseId) return false;
      if (filters.batchId && e.batchId !== filters.batchId) return false;
      if (filters.programId && e.programId !== filters.programId) return false;
      if (filters.studentId && e.studentId !== filters.studentId) return false;
      return true;
    });
    lines.push(
      ['Enrollment ID', 'Student ID', 'Student Name', 'Course', 'Batch ID', 'Status', 'Source', 'Enrolled At', 'Expires At', 'Source Order ID', 'Manual Reason']
        .map(csvCell)
        .join(',')
    );
    enrs.forEach(e => {
      lines.push(
        [
          e.id,
          e.studentId,
          e.studentName || '',
          e.courseTitle || e.courseId,
          e.batchId || '',
          e.status,
          e.source || 'admin_manual',
          e.enrolledAt,
          e.expiresAt || '',
          e.sourceOrderId || '',
          e.manualReason || e.notes || ''
        ]
          .map(csvCell)
          .join(',')
      );
    });
  } else if (dataset === 'coupons') {
    lines.push(
      ['Code', 'Type', 'Discount %', 'Fixed Amount', 'Max Discount', 'Min Order', 'Usage Count', 'Usage Limit', 'Per User Limit', 'Valid Until', 'Active']
        .map(csvCell)
        .join(',')
    );
    (db.coupons || []).forEach(c => {
      lines.push(
        [
          c.code,
          c.discountType || 'percent',
          c.discountPercent,
          c.fixedAmount || 0,
          c.maxDiscount,
          c.minOrderValue || 0,
          c.usageCount || 0,
          c.usageLimit || '',
          c.perUserLimit || '',
          c.validUntil,
          c.active
        ]
          .map(csvCell)
          .join(',')
      );
    });
  } else {
    const invoices = (db.invoices || []).filter(inv => orderIds.has(inv.orderId) || Object.keys(filters).length === 0);
    lines.push(
      ['Invoice Number', 'Order ID', 'Student', 'Course', 'Currency', 'Subtotal', 'Discount', 'Tax', 'Platform Fee', 'Total', 'Refunded', 'Status', 'Issued At']
        .map(csvCell)
        .join(',')
    );
    invoices.forEach(inv => {
      lines.push(
        [
          inv.invoiceNumber,
          inv.orderId,
          inv.studentName,
          inv.courseTitle,
          inv.currency,
          inv.subtotal,
          inv.discountAmount,
          inv.taxAmount,
          inv.platformFee,
          inv.totalAmount,
          inv.refundedAmount,
          inv.status,
          inv.issuedAt
        ]
          .map(csvCell)
          .join(',')
      );
    });
  }

  return {
    filename: `physics-forward-${dataset}-${new Date().toISOString().split('T')[0]}.csv`,
    csv: lines.join('\n')
  };
}
