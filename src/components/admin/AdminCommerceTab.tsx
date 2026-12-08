import React, { useState, useEffect, useMemo } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import {
  Course,
  Batch,
  Program,
  ClassLevel,
  PaymentOrder,
  PaymentTransaction,
  RefundRecord,
  InvoiceRecord,
  Enrollment,
  EnrollmentStatus,
  PricingConfig,
  PricingStatus,
  PricingVersionRecord,
  Coupon,
  CommerceSettings,
  RefundAccessPolicy,
  BatchWaitlistEntry,
  ReconciliationItem,
  WebhookEventRecord,
  FinanceDashboardReport,
  User
} from '../../types';
import { api, getAuthToken } from '../../services/api';
import { CriticalConfirmModal, CriticalConfirmConfig } from './CriticalConfirmModal';
import {
  CreditCard,
  TrendingUp,
  Download,
  RefreshCw,
  CheckCircle2,
  RotateCcw,
  Tag,
  Users,
  Settings,
  ShieldAlert,
  Search,
  Trash2,
  Plus,
  FileText,
  Scale,
  Clock,
  AlertTriangle,
  History,
  X
} from 'lucide-react';

interface AdminCommerceTabProps {
  courses: Course[];
  batches: Batch[];
  programs: Program[];
  classes: ClassLevel[];
  orders: PaymentOrder[];
  onRefreshData?: () => void;
}

export const AdminCommerceTab: React.FC<AdminCommerceTabProps> = ({
  courses,
  batches,
  programs,
  classes,
  orders: initialOrders,
  onRefreshData
}) => {
  const { t, lang } = useLanguage();
  const { authReady, isAuthenticated, user, hasPermission } = useAuth();
  const canAccessFinance = hasPermission('financial_reports');
  const canRefund = hasPermission('refund_orders') || canAccessFinance;

  const [subTab, setSubTab] = useState<'overview' | 'orders' | 'enrollments' | 'pricing' | 'coupons' | 'reconciliation'>('overview');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmConfig, setConfirmConfig] = useState<CriticalConfirmConfig | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  // Shared loaded commerce state
  const [financeReport, setFinanceReport] = useState<FinanceDashboardReport | null>(null);
  const [orders, setOrders] = useState<PaymentOrder[]>(initialOrders);
  const [payments, setPayments] = useState<PaymentTransaction[]>([]);
  const [refunds, setRefunds] = useState<RefundRecord[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [students, setStudents] = useState<User[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [pricingHistory, setPricingHistory] = useState<PricingVersionRecord[]>([]);
  const [commerceSettings, setCommerceSettings] = useState<CommerceSettings | null>(null);
  const [gatewayStatus, setGatewayStatus] = useState<{ configured: boolean; webhookConfigured: boolean; provider: string }>({
    configured: false,
    webhookConfigured: false,
    provider: 'unconfigured'
  });
  const [reconItems, setReconItems] = useState<ReconciliationItem[]>([]);
  const [webhookEvents, setWebhookEvents] = useState<WebhookEventRecord[]>([]);

  // Overview Filters
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');
  const [filterCourseId, setFilterCourseId] = useState('');
  const [filterBatchId, setFilterBatchId] = useState('');
  const [filterProgramId, setFilterProgramId] = useState('');
  const [filterClassId, setFilterClassId] = useState('');
  const [filterOrderStatus, setFilterOrderStatus] = useState('');
  const [filterPaymentStatus, setFilterPaymentStatus] = useState('');
  const [filterCouponCode, setFilterCouponCode] = useState('');

  // Orders Search & Pagination
  const [orderSearch, setOrderSearch] = useState('');
  const [orderSort, setOrderSort] = useState<'newest' | 'amount_desc' | 'amount_asc'>('newest');
  const [orderPage, setOrderPage] = useState(1);
  const [verifyOverrideCap, setVerifyOverrideCap] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRecord | null>(null);

  // Refund Dialog State
  const [refundTargetOrder, setRefundTargetOrder] = useState<PaymentOrder | null>(null);
  const [refundAmountInput, setRefundAmountInput] = useState('');
  const [refundReasonInput, setRefundReasonInput] = useState('');
  const [refundPolicyInput, setRefundPolicyInput] = useState<RefundAccessPolicy>('immediate_revoke');

  // Enrollments & Waitlist State
  const [enrSearch, setEnrSearch] = useState('');
  const [enrStatusFilter, setEnrStatusFilter] = useState('all');
  const [manStudentId, setManStudentId] = useState('');
  const [manCourseId, setManCourseId] = useState('');
  const [manBatchId, setManBatchId] = useState('');
  const [manStartDate, setManStartDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [manExpiresAt, setManExpiresAt] = useState('');
  const [manReason, setManReason] = useState('');
  const [manCapOverride, setManCapOverride] = useState(false);

  const [waitlistBatchId, setWaitlistBatchId] = useState('');
  const [waitlistEntries, setWaitlistEntries] = useState<BatchWaitlistEntry[]>([]);
  const [loadingWaitlist, setLoadingWaitlist] = useState(false);

  // Pricing Editor State
  const [pricingTargetType, setPricingTargetType] = useState<'course' | 'batch'>('course');
  const [pricingTargetId, setPricingTargetId] = useState('');
  const [pBasePrice, setPBasePrice] = useState(0);
  const [pSalePrice, setPSalePrice] = useState(0);
  const [pCurrency, setPCurrency] = useState<'INR' | 'USD'>('INR');
  const [pIsFree, setPIsFree] = useState(false);
  const [pStatus, setPStatus] = useState<PricingStatus>('active');
  const [pEnrollmentFee, setPEnrollmentFee] = useState(0);
  const [pAccessDays, setPAccessDays] = useState('');
  const [pEffStart, setPEffStart] = useState('');
  const [pEffEnd, setPEffEnd] = useState('');
  const [pReason, setPReason] = useState('');

  // Coupon Editor State
  const [cCode, setCCode] = useState('');
  const [cType, setCType] = useState<'percent' | 'fixed'>('percent');
  const [cPercent, setCPercent] = useState(20);
  const [cFixedAmt, setCFixedAmt] = useState(200);
  const [cMaxDisc, setCMaxDisc] = useState(1000);
  const [cMinOrder, setCMinOrder] = useState(0);
  const [cStartDate, setCStartDate] = useState('');
  const [cValidUntil, setCValidUntil] = useState('2026-12-31');
  const [cUsageLimit, setCUsageLimit] = useState('');
  const [cPerUserLimit, setCPerUserLimit] = useState('1');
  const [cCourseId, setCCourseId] = useState('');
  const [cBatchId, setCBatchId] = useState('');
  const [cProgramId, setCProgramId] = useState('');
  const [cClassId, setCClassId] = useState('');
  const [cDesc, setCDesc] = useState('');

  // Reconciliation Runner State
  const [reconJsonInput, setReconJsonInput] = useState('');
  const [resolveTargetItem, setResolveTargetItem] = useState<ReconciliationItem | null>(null);
  const [resolveNote, setResolveNote] = useState('');

  const activeFilters = useMemo(
    () => ({
      from: filterFrom,
      to: filterTo,
      courseId: filterCourseId,
      batchId: filterBatchId,
      programId: filterProgramId,
      classId: filterClassId,
      orderStatus: filterOrderStatus,
      paymentStatus: filterPaymentStatus,
      couponCode: filterCouponCode
    }),
    [filterFrom, filterTo, filterCourseId, filterBatchId, filterProgramId, filterClassId, filterOrderStatus, filterPaymentStatus, filterCouponCode]
  );

  const loadAllCommerce = async () => {
    if (!authReady || !isAuthenticated || !getAuthToken() || !canAccessFinance) return;
    setLoading(true);
    try {
      const [
        dash,
        ords,
        pays,
        refs,
        invs,
        enrs,
        studs,
        cps,
        phist,
        settingsRes,
        reconRes
      ] = await Promise.all([
        api.getFinanceDashboard(activeFilters).catch(() => null),
        api.getOrders(activeFilters).catch(() => initialOrders),
        api.getPayments().catch(() => []),
        api.getRefunds().catch(() => []),
        api.getInvoices().catch(() => []),
        api.getEnrollments().catch(() => []),
        api.getStudents().catch(() => []),
        api.getCoupons().catch(() => []),
        api.getPricingHistory().catch(() => []),
        api.getCommerceSettings().catch(() => null),
        api.getReconciliation().catch(() => null)
      ]);
      if (dash) setFinanceReport(dash);
      if (Array.isArray(ords)) setOrders(ords);
      if (Array.isArray(pays)) setPayments(pays);
      if (Array.isArray(refs)) setRefunds(refs);
      if (Array.isArray(invs)) setInvoices(invs);
      if (Array.isArray(enrs)) setEnrollments(enrs);
      if (Array.isArray(studs)) setStudents(studs);
      if (Array.isArray(cps)) setCoupons(cps);
      if (Array.isArray(phist)) setPricingHistory(phist);
      if (settingsRes) {
        setCommerceSettings(settingsRes.settings);
        setGatewayStatus(settingsRes.gatewayStatus);
      }
      if (reconRes) {
        setReconItems(reconRes.items || []);
        setWebhookEvents(reconRes.webhookEvents || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllCommerce();
  }, [activeFilters, authReady, isAuthenticated, user?.id, canAccessFinance]);

  useEffect(() => {
    if (!manCourseId && courses.length > 0) {
      setManCourseId(courses[0].id);
    }
    if (!waitlistBatchId && batches.length > 0) {
      setWaitlistBatchId(batches[0].id);
    }
    if (!pricingTargetId && courses.length > 0) {
      setPricingTargetId(courses[0].id);
    }
  }, [courses.length, batches.length]);

  useEffect(() => {
    if (!waitlistBatchId || !authReady || !isAuthenticated || !getAuthToken() || !canAccessFinance) return;
    setLoadingWaitlist(true);
    api.getBatchWaitlist(waitlistBatchId)
      .then(list => setWaitlistEntries(Array.isArray(list) ? list : []))
      .catch(() => setWaitlistEntries([]))
      .finally(() => setLoadingWaitlist(false));
  }, [waitlistBatchId, authReady, isAuthenticated, user?.id, canAccessFinance]);

  useEffect(() => {
    if (pricingTargetType === 'course') {
      const c = courses.find(x => x.id === pricingTargetId);
      if (c) {
        const cfg = c.pricingConfig;
        setPBasePrice(cfg?.basePrice ?? c.originalPrice ?? c.price ?? 0);
        setPSalePrice(cfg?.salePrice ?? c.price ?? 0);
        setPCurrency(cfg?.currency || 'INR');
        setPIsFree(Boolean(cfg?.isFree ?? c.isFree ?? (c.price === 0)));
        setPStatus(cfg?.pricingStatus || 'active');
        setPEnrollmentFee(cfg?.enrollmentFee || 0);
        setPAccessDays(cfg?.accessDurationDays ? String(cfg.accessDurationDays) : '');
        setPEffStart(cfg?.effectiveStart ? cfg.effectiveStart.slice(0, 16) : '');
        setPEffEnd(cfg?.effectiveEnd ? cfg.effectiveEnd.slice(0, 16) : '');
      }
    } else {
      const b = batches.find(x => x.id === pricingTargetId);
      if (b) {
        const cfg = b.pricingConfig;
        setPBasePrice(cfg?.basePrice ?? b.originalPrice ?? b.pricing ?? 0);
        setPSalePrice(cfg?.salePrice ?? b.pricing ?? 0);
        setPCurrency(cfg?.currency || 'INR');
        setPIsFree(Boolean(cfg?.isFree ?? b.isFree ?? (b.pricing === 0)));
        setPStatus(cfg?.pricingStatus || 'active');
        setPEnrollmentFee(cfg?.enrollmentFee || 0);
        setPAccessDays(cfg?.accessDurationDays ? String(cfg.accessDurationDays) : '');
        setPEffStart(cfg?.effectiveStart ? cfg.effectiveStart.slice(0, 16) : '');
        setPEffEnd(cfg?.effectiveEnd ? cfg.effectiveEnd.slice(0, 16) : '');
      }
    }
  }, [pricingTargetType, pricingTargetId, courses, batches]);

  // Order list filtering + pagination
  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    const list = orders.filter(o => {
      if (!q) return true;
      return (
        o.studentName.toLowerCase().includes(q) ||
        o.studentEmail.toLowerCase().includes(q) ||
        o.courseTitle.toLowerCase().includes(q) ||
        (o.invoiceNumber || '').toLowerCase().includes(q) ||
        (o.transactionId || '').toLowerCase().includes(q) ||
        (o.orderNumber || '').toLowerCase().includes(q)
      );
    });
    if (orderSort === 'amount_desc') return [...list].sort((a, b) => b.amount - a.amount);
    if (orderSort === 'amount_asc') return [...list].sort((a, b) => a.amount - b.amount);
    return list;
  }, [orders, orderSearch, orderSort]);

  const orderPageSize = 12;
  const totalOrderPages = Math.max(1, Math.ceil(filteredOrders.length / orderPageSize));
  const pagedOrders = filteredOrders.slice((orderPage - 1) * orderPageSize, orderPage * orderPageSize);

  const filteredEnrollments = useMemo(() => {
    const q = enrSearch.trim().toLowerCase();
    return enrollments.filter(e => {
      if (enrStatusFilter !== 'all' && e.status !== enrStatusFilter) return false;
      if (!q) return true;
      const st = students.find(s => s.id === e.studentId);
      const co = courses.find(c => c.id === e.courseId);
      return (
        (st?.name || e.studentId).toLowerCase().includes(q) ||
        (co?.title || e.courseId).toLowerCase().includes(q) ||
        (e.batchName || '').toLowerCase().includes(q)
      );
    });
  }, [enrollments, enrSearch, enrStatusFilter, students, courses]);

  const handleExportCsv = async (dataset: 'orders' | 'payments' | 'refunds' | 'enrollments' | 'coupons' | 'invoices') => {
    try {
      const { filename, csv } = await api.downloadFinanceExportCsv(dataset, activeFilters);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify(t(`CSV এক্সপোর্ট ডাউনলোড হয়েছে: ${filename}`, `Exported ${filename}`));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Export failed');
    }
  };

  const handleVerifyOrder = async (ord: PaymentOrder) => {
    try {
      await api.verifyOrder(ord.id, ord.transactionId, verifyOverrideCap);
      notify(t('পেমেন্ট যাচাই ও এনরোলমেন্ট সক্রিয় হয়েছে!', 'Payment verified & enrollment activated!'));
      await loadAllCommerce();
      onRefreshData?.();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Verification failed');
    }
  };

  const openRefundModal = (ord: PaymentOrder) => {
    const maxRefundable = Math.max(0, ord.amount - (ord.refundedAmount || 0));
    setRefundTargetOrder(ord);
    setRefundAmountInput(String(maxRefundable));
    setRefundReasonInput('');
    setRefundPolicyInput(commerceSettings?.refundAccessPolicy || 'immediate_revoke');
  };

  const handleProceedRefund = (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTargetOrder) return;
    const amt = Number(refundAmountInput);
    const maxRefundable = Math.max(0, refundTargetOrder.amount - (refundTargetOrder.refundedAmount || 0));
    if (!refundReasonInput.trim() || Number.isNaN(amt) || amt <= 0 || amt > maxRefundable) {
      notify(t(`বৈধ রিফান্ড পরিমাণ (১ - ₹${maxRefundable}) ও কারণ লিখুন।`, `Provide valid refund amount (1 - ₹${maxRefundable}) and reason.`));
      return;
    }
    const orderSnapshot = refundTargetOrder;
    const policySnapshot = refundPolicyInput;
    const reasonSnapshot = refundReasonInput.trim();
    setRefundTargetOrder(null);

    setConfirmConfig({
      title: t('রিফান্ড অনুমোদন নিশ্চিত করুন', 'Authorize Payment Refund'),
      description: t(
        `অর্ডার ${orderSnapshot.invoiceNumber}-এর জন্য ₹${amt} রিফান্ড (${policySnapshot}) প্রক্রিয়া করতে পাসওয়ার্ড নিশ্চিত করুন।`,
        `Re-authenticate to process a ₹${amt} refund on ${orderSnapshot.invoiceNumber} with access policy "${policySnapshot}". Reason: ${reasonSnapshot}`
      ),
      confirmLabel: t(`₹${amt} রিফান্ড করুন`, `Refund ₹${amt}`),
      dangerTone: 'danger',
      requireReauth: true,
      onConfirm: async () => {
        await api.refundOrder(orderSnapshot.id, reasonSnapshot, amt, policySnapshot);
        notify(t('রিফান্ড সফলভাবে সম্পন্ন হয়েছে!', 'Refund recorded and access policy applied!'));
        await loadAllCommerce();
        onRefreshData?.();
      }
    });
  };

  const handleManualEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manStudentId || !manCourseId || !manReason.trim()) {
      notify(t('শিক্ষার্থী, কোর্স ও ম্যানুয়াল এনরোলমেন্টের কারণ আবশ্যক।', 'Student, course, and manual audit reason are required.'));
      return;
    }
    try {
      await api.createManualEnrollment({
        studentId: manStudentId,
        courseId: manCourseId,
        batchId: manBatchId || undefined,
        startDate: manStartDate || undefined,
        expiresAt: manExpiresAt || undefined,
        manualReason: manReason.trim(),
        source: 'admin_manual',
        capacityOverride: manCapOverride
      });
      setManReason('');
      setManCapOverride(false);
      notify(t('ম্যানুয়াল এনরোলমেন্ট সংরক্ষিত হয়েছে!', 'Manual enrollment recorded with audit log!'));
      await loadAllCommerce();
      onRefreshData?.();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Manual enrollment failed');
    }
  };

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pricingTargetId) return;
    const payload: Partial<PricingConfig> & { reason?: string } = {
      basePrice: Number(pBasePrice),
      salePrice: pIsFree ? 0 : Number(pSalePrice),
      currency: pCurrency,
      isFree: pIsFree,
      pricingStatus: pStatus,
      enrollmentFee: Number(pEnrollmentFee || 0),
      accessDurationDays: pAccessDays ? Number(pAccessDays) : undefined,
      effectiveStart: pEffStart ? new Date(pEffStart).toISOString() : undefined,
      effectiveEnd: pEffEnd ? new Date(pEffEnd).toISOString() : undefined,
      reason: pReason.trim() || undefined
    };
    try {
      if (pricingTargetType === 'course') {
        await api.updateCoursePricing(pricingTargetId, payload);
      } else {
        await api.updateBatchPricing(pricingTargetId, payload);
      }
      setPReason('');
      notify(t('প্রাইসিং ও ভার্সন ইতিহাস আপডেট হয়েছে!', 'Pricing & immutable version record saved!'));
      await loadAllCommerce();
      onRefreshData?.();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save pricing');
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cCode.trim()) return;
    try {
      await api.saveCoupon({
        code: cCode.trim().toUpperCase(),
        discountType: cType,
        discountPercent: cType === 'percent' ? Number(cPercent) : 0,
        fixedAmount: cType === 'fixed' ? Number(cFixedAmt) : undefined,
        maxDiscount: Number(cMaxDisc || 0),
        minOrderValue: Number(cMinOrder || 0),
        startDate: cStartDate || undefined,
        validUntil: cValidUntil || '2026-12-31',
        usageLimit: cUsageLimit ? Number(cUsageLimit) : undefined,
        perUserLimit: cPerUserLimit ? Number(cPerUserLimit) : undefined,
        applicableCourseIds: cCourseId ? [cCourseId] : [],
        applicableBatchIds: cBatchId ? [cBatchId] : [],
        applicableProgramIds: cProgramId ? [cProgramId] : [],
        applicableClassIds: cClassId ? [cClassId] : [],
        active: true,
        description: cDesc.trim() || 'Promotional Offer'
      });
      setCCode('');
      setCDesc('');
      notify(t('কুপন সংরক্ষণ করা হয়েছে!', 'Coupon created/updated cleanly!'));
      await loadAllCommerce();
      onRefreshData?.();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save coupon');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commerceSettings) return;
    try {
      await api.saveCommerceSettings(commerceSettings);
      notify(t('কমার্শিয়াল ও ট্যাক্স সেটিংস সেভ হয়েছে!', 'Tax, fee & refund-access policy settings saved!'));
      await loadAllCommerce();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save settings');
    }
  };

  const handleRunReconciliation = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const parsed = JSON.parse(reconJsonInput || '[]');
      if (!Array.isArray(parsed)) {
        notify('JSON must be an array of external gateway settlement records.');
        return;
      }
      const res = await api.runReconciliation(parsed);
      notify(t(`রিকনসিলিয়েশন সম্পন্ন: ${res.mismatches} অসঙ্গতি`, `Reconciliation complete: ${res.mismatches} mismatches found.`));
      await loadAllCommerce();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Invalid JSON or reconciliation error');
    }
  };

  const summary = financeReport?.summary;

  return (
    <div className="space-y-6">
      {/* Top Sub-Navigation */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 text-xs font-bold">
          {[
            { id: 'overview', bn: '১. ফাইন্যান্স ড্যাশবোর্ড', en: '1. Finance Overview', icon: TrendingUp },
            { id: 'orders', bn: '২. অর্ডার, পেমেন্ট ও রিফান্ড', en: '2. Orders & Refunds', icon: CreditCard },
            { id: 'enrollments', bn: '৩. এনরোলমেন্ট ও ওয়েটলিস্ট', en: '3. Enrollments & Waitlist', icon: Users },
            { id: 'pricing', bn: '৪. প্রাইসিং ও ইতিহাস', en: '4. Pricing & History', icon: History },
            { id: 'coupons', bn: '৫. কুপন ম্যানেজার', en: '5. Coupons', icon: Tag },
            { id: 'reconciliation', bn: '৬. রিকনসিলিয়েশন ও সেটিংস', en: '6. Reconciliation & Tax', icon: Scale }
          ].map(tab => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id as typeof subTab)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl transition-colors ${
                  active
                    ? 'bg-[#FF9933] text-black font-black'
                    : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t(tab.bn, tab.en)}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={loadAllCommerce}
          className="px-3 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-xs font-bold text-neutral-700 dark:text-neutral-200 flex items-center gap-1.5 hover:border-[#FF9933] border border-transparent"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{t('রিফ্রেশ', 'Refresh')}</span>
        </button>
      </div>

      {/* SUB-TAB 1: FINANCE OVERVIEW & EXPORTS */}
      {subTab === 'overview' && (
        <div className="space-y-6">
          {/* Gateway Readiness Banner */}
          <div className={`p-4 rounded-2xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            gatewayStatus.configured && gatewayStatus.webhookConfigured
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
          }`}>
            <div className="space-y-1">
              <p className="font-black flex items-center gap-1.5">
                {gatewayStatus.configured ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertTriangle className="w-4 h-4 text-amber-600" />}
                <span>
                  {gatewayStatus.configured
                    ? `Live Payment Gateway Ready (${gatewayStatus.provider.toUpperCase()})`
                    : 'External Payment Gateway Credentials Not Configured in Server Environment'}
                </span>
              </p>
              <p className="text-[11px] opacity-90">
                {gatewayStatus.configured
                  ? `Signed Webhooks: ${gatewayStatus.webhookConfigured ? 'Enabled' : 'Missing PAYMENT_GATEWAY_WEBHOOK_SECRET'}`
                  : 'Set PAYMENT_GATEWAY_PROVIDER, PAYMENT_GATEWAY_KEY_ID, PAYMENT_GATEWAY_KEY_SECRET, and PAYMENT_GATEWAY_WEBHOOK_SECRET in server environment for live gateway capture & webhook verification. Until set, paid orders stay pending until verified by authorized Finance Admin.'}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-white/70 dark:bg-black/30 font-mono text-[10px] font-black uppercase shrink-0">
              Provider: {gatewayStatus.provider}
            </span>
          </div>

          {/* Multi-Filter Bar */}
          <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black uppercase tracking-wider text-neutral-700 dark:text-neutral-300">
                {t('ফাইন্যান্সিয়াল ফিল্টার', 'Financial Filters')}
              </h4>
              <button
                type="button"
                onClick={() => {
                  setFilterFrom('');
                  setFilterTo('');
                  setFilterCourseId('');
                  setFilterBatchId('');
                  setFilterProgramId('');
                  setFilterClassId('');
                  setFilterOrderStatus('');
                  setFilterPaymentStatus('');
                  setFilterCouponCode('');
                }}
                className="text-[11px] font-bold text-[#FF9933] hover:underline"
              >
                {t('ফিল্টার রিসেট', 'Reset Filters')}
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2.5 text-xs">
              <input type="date" value={filterFrom} onChange={e => setFilterFrom(e.target.value)} className="px-2.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800" />
              <input type="date" value={filterTo} onChange={e => setFilterTo(e.target.value)} className="px-2.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800" />
              <select value={filterProgramId} onChange={e => setFilterProgramId(e.target.value)} className="px-2.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800">
                <option value="">All Programs</option>
                {programs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <select value={filterClassId} onChange={e => setFilterClassId(e.target.value)} className="px-2.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800">
                <option value="">All Classes</option>
                {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select value={filterCourseId} onChange={e => setFilterCourseId(e.target.value)} className="px-2.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800">
                <option value="">All Courses</option>
                {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
              <select value={filterBatchId} onChange={e => setFilterBatchId(e.target.value)} className="px-2.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800">
                <option value="">All Batches</option>
                {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
              <select value={filterOrderStatus} onChange={e => setFilterOrderStatus(e.target.value)} className="px-2.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800">
                <option value="">All Order Status</option>
                {['paid', 'pending_payment', 'payment_initiated', 'failed', 'cancelled', 'expired', 'partially_refunded', 'refunded'].map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <select value={filterPaymentStatus} onChange={e => setFilterPaymentStatus(e.target.value)} className="px-2.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800">
                <option value="">All Payment Status</option>
                {['created', 'captured', 'failed', 'cancelled', 'refunded'].map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <input type="text" placeholder="Coupon code" value={filterCouponCode} onChange={e => setFilterCouponCode(e.target.value.toUpperCase())} className="px-2.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 uppercase font-mono" />
            </div>
          </div>

          {/* KPI Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            {[
              { label: t('মোট গ্রস আয়', 'Gross Revenue'), val: `₹${(summary?.grossRevenue ?? 0).toLocaleString()}`, tone: 'text-neutral-900 dark:text-white' },
              { label: t('নিট আয় (Net)', 'Net Revenue'), val: `₹${(summary?.netRevenue ?? 0).toLocaleString()}`, tone: 'text-emerald-600 dark:text-emerald-400' },
              { label: t('মোট রিফান্ড', 'Total Refunded'), val: `₹${(summary?.totalRefunded ?? 0).toLocaleString()}`, tone: 'text-purple-600 dark:text-purple-400' },
              { label: t('কুপন ছাড় প্রদান', 'Discounts Given'), val: `₹${(summary?.totalDiscountGiven ?? 0).toLocaleString()}`, tone: 'text-amber-600' },
              { label: t('সংগৃহীত কর (Tax)', 'Tax Collected'), val: `₹${(summary?.totalTaxCollected ?? 0).toLocaleString()}`, tone: 'text-blue-600 dark:text-blue-400' },
              { label: t('সফল / মোট অর্ডার', 'Paid / Total Orders'), val: `${summary?.paidOrders ?? 0} / ${summary?.totalOrders ?? 0}`, tone: 'text-emerald-600' },
              { label: t('পেন্ডিং / ব্যর্থ অর্ডার', 'Pending / Failed'), val: `${summary?.pendingOrders ?? 0} / ${summary?.failedOrders ?? 0}`, tone: 'text-amber-600' },
              { label: t('সক্রিয় / মেয়াদোত্তীর্ণ এনরোল', 'Active / Expired Enr.'), val: `${summary?.activeEnrollments ?? 0} / ${summary?.expiredEnrollments ?? 0}`, tone: 'text-neutral-900 dark:text-white' },
              { label: t('ব্যাচ ওয়েটলিস্ট', 'Waitlist Queue'), val: `${summary?.waitlistCount ?? 0}`, tone: 'text-orange-600' },
              { label: t('অমীমাংসিত অসঙ্গতি', 'Open Mismatches'), val: `${summary?.openMismatches ?? 0}`, tone: (summary?.openMismatches ?? 0) > 0 ? 'text-red-600' : 'text-emerald-600' }
            ].map((kpi, idx) => (
              <div key={idx} className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800">
                <p className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">{kpi.label}</p>
                <p className={`text-xl font-black font-mono tabular-nums mt-1 ${kpi.tone}`}>{kpi.val}</p>
              </div>
            ))}
          </div>

          {/* CSV Exports Strip */}
          <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-black text-neutral-800 dark:text-neutral-200">
              {t('অ্যাকাউন্টিং ও অডিট CSV এক্সপোর্ট:', 'Verified Accounting CSV Exports:')}
            </span>
            <div className="flex flex-wrap gap-2">
              {(['orders', 'payments', 'refunds', 'enrollments', 'coupons', 'invoices'] as const).map(ds => (
                <button
                  key={ds}
                  type="button"
                  onClick={() => handleExportCsv(ds)}
                  className="px-3 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 hover:border-[#FF9933] text-xs font-bold flex items-center gap-1.5 uppercase"
                >
                  <Download className="w-3.5 h-3.5 text-[#FF9933]" />
                  <span>{ds}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Breakdown Tables */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
              <h4 className="text-xs font-black uppercase tracking-wider text-neutral-800 dark:text-neutral-200">
                {t('কোর্স অনুযায়ী আয়', 'Net Revenue by Course')}
              </h4>
              {!financeReport?.revenueByCourse?.length ? (
                <p className="text-xs text-neutral-500 py-4 text-center">{t('কোনো সফল পেমেন্ট নেই।', 'No paid course revenue in selected filters.')}</p>
              ) : (
                <div className="divide-y divide-neutral-100 dark:divide-neutral-800 text-xs">
                  {financeReport.revenueByCourse.map(row => (
                    <div key={row.courseId} className="py-2 flex items-center justify-between gap-2">
                      <span className="font-bold truncate">{row.courseTitle}</span>
                      <span className="font-mono tabular-nums shrink-0">
                        {row.orders} ord · <strong>₹{row.netRevenue.toLocaleString()}</strong>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
              <h4 className="text-xs font-black uppercase tracking-wider text-neutral-800 dark:text-neutral-200">
                {t('ব্যাচ অনুযায়ী আয়', 'Net Revenue by Batch')}
              </h4>
              {!financeReport?.revenueByBatch?.length ? (
                <p className="text-xs text-neutral-500 py-4 text-center">{t('কোনো ব্যাচ-নির্দিষ্ট আয় নেই।', 'No batch-linked revenue in selected filters.')}</p>
              ) : (
                <div className="divide-y divide-neutral-100 dark:divide-neutral-800 text-xs">
                  {financeReport.revenueByBatch.map(row => (
                    <div key={row.batchId} className="py-2 flex items-center justify-between gap-2">
                      <span className="font-bold truncate">{row.batchName}</span>
                      <span className="font-mono tabular-nums shrink-0">
                        {row.orders} ord · <strong>₹{row.netRevenue.toLocaleString()}</strong>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
              <h4 className="text-xs font-black uppercase tracking-wider text-neutral-800 dark:text-neutral-200">
                {t('দৈনিক আয় ও রিফান্ড সারণী', 'Daily Revenue Breakdown')}
              </h4>
              {!financeReport?.revenueByDate?.length ? (
                <p className="text-xs text-neutral-500 py-4 text-center">{t('কোনো দৈনিক লেনদেন নেই।', 'No daily entries.')}</p>
              ) : (
                <div className="divide-y divide-neutral-100 dark:divide-neutral-800 text-xs font-mono tabular-nums">
                  {financeReport.revenueByDate.slice(-10).reverse().map(d => (
                    <div key={d.date} className="py-2 flex items-center justify-between">
                      <span>{d.date} ({d.orders} ord)</span>
                      <span>
                        <strong className="text-emerald-600">+₹{d.revenue}</strong>
                        {d.refunded > 0 && <span className="text-purple-600 ml-2">-₹{d.refunded}</span>}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
              <h4 className="text-xs font-black uppercase tracking-wider text-neutral-800 dark:text-neutral-200">
                {t('কুপন ব্যবহারের পরিসংখ্যান', 'Coupon Usage Summary')}
              </h4>
              {!financeReport?.couponStats?.length ? (
                <p className="text-xs text-neutral-500 py-4 text-center">{t('কোনো কুপন নেই।', 'No coupon records.')}</p>
              ) : (
                <div className="divide-y divide-neutral-100 dark:divide-neutral-800 text-xs font-mono tabular-nums">
                  {financeReport.couponStats.map(c => (
                    <div key={c.code} className="py-2 flex items-center justify-between">
                      <span className="font-bold">{c.code} {!c.active && '(Paused)'}</span>
                      <span>{c.usageCount} uses · ₹{c.discountTotal} disc</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: ORDERS, PAYMENT ATTEMPTS, REFUNDS & INVOICES */}
      {subTab === 'orders' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={orderSearch}
                onChange={e => {
                  setOrderSearch(e.target.value);
                  setOrderPage(1);
                }}
                placeholder={t('নাম, ইমেল, ইনভয়েস বা অর্ডার খুঁজুন...', 'Search student, course, invoice, txn...')}
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800"
              />
            </div>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 text-[11px] font-bold">
                <input type="checkbox" checked={verifyOverrideCap} onChange={e => setVerifyOverrideCap(e.target.checked)} className="accent-[#FF9933]" />
                <span>Allow Capacity Override on Verify</span>
              </label>
              <select value={orderSort} onChange={e => setOrderSort(e.target.value as typeof orderSort)} className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-bold">
                <option value="newest">Newest First</option>
                <option value="amount_desc">Amount High → Low</option>
                <option value="amount_asc">Amount Low → High</option>
              </select>
            </div>
          </div>

          <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
            <div className="p-4 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between text-xs font-black">
              <span>{t('অর্ডার ও পেমেন্ট ম্যানেজমেন্ট', 'Orders & Settlement Ledger')} ({filteredOrders.length})</span>
              <div className="flex items-center gap-2 font-mono">
                <button type="button" disabled={orderPage <= 1} onClick={() => setOrderPage(p => Math.max(1, p - 1))} className="px-2 py-1 rounded bg-neutral-100 dark:bg-neutral-800 disabled:opacity-40">Prev</button>
                <span>{orderPage}/{totalOrderPages}</span>
                <button type="button" disabled={orderPage >= totalOrderPages} onClick={() => setOrderPage(p => Math.min(totalOrderPages, p + 1))} className="px-2 py-1 rounded bg-neutral-100 dark:bg-neutral-800 disabled:opacity-40">Next</button>
              </div>
            </div>

            <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {pagedOrders.length === 0 ? (
                <p className="p-8 text-center text-xs text-neutral-500">{t('কোনো অর্ডার পাওয়া যায়নি।', 'No matching orders.')}</p>
              ) : (
                pagedOrders.map(ord => {
                  const inv = invoices.find(i => i.orderId === ord.id || i.invoiceNumber === ord.invoiceNumber);
                  const remainingRefundable = Math.max(0, ord.amount - (ord.refundedAmount || 0));
                  return (
                    <div key={ord.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-neutral-900 dark:text-white">{ord.studentName}</span>
                          <span className="text-neutral-500">{ord.studentEmail}</span>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                            ord.status === 'completed'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                              : ord.status === 'refunded'
                              ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300'
                              : ord.status === 'pending'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                              : 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                          }`}>
                            {ord.orderStatus || ord.status}
                          </span>
                          {ord.gatewayMode && (
                            <span className="text-[10px] font-mono text-neutral-500 uppercase">[{ord.gatewayMode}]</span>
                          )}
                        </div>
                        <p className="font-semibold text-neutral-800 dark:text-neutral-200">
                          {ord.courseTitle}{ord.batchName ? ` · Batch: ${ord.batchName}` : ''}
                        </p>
                        <p className="text-[11px] font-mono text-neutral-500">
                          Inv: {ord.invoiceNumber} · Ref: {ord.transactionId} · {ord.paymentMethod} · {ord.createdAt.split('T')[0]}
                          {(ord.refundedAmount ?? 0) > 0 ? ` · Refunded ₹${ord.refundedAmount}` : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <div className="text-right font-mono tabular-nums mr-2">
                          <p className="text-base font-black text-neutral-900 dark:text-white">₹{ord.amount}</p>
                          {(ord.discountAmount ?? 0) > 0 && (
                            <p className="text-[10px] text-emerald-600 font-bold">Disc ₹{ord.discountAmount}</p>
                          )}
                        </div>

                        {ord.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => handleVerifyOrder(ord)}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-extrabold text-[11px] flex items-center gap-1 hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{t('যাচাই ও সক্রিয়', 'Verify & Activate')}</span>
                          </button>
                        )}

                        {canRefund && ord.status === 'completed' && remainingRefundable > 0 && (
                          <button
                            type="button"
                            onClick={() => openRefundModal(ord)}
                            className="px-3 py-1.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 font-bold text-[11px] flex items-center gap-1"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>{t('রিফান্ড', 'Refund')}</span>
                          </button>
                        )}

                        {inv && (
                          <button
                            type="button"
                            onClick={() => setSelectedInvoice(inv)}
                            className="px-3 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 font-bold text-[11px] flex items-center gap-1"
                          >
                            <FileText className="w-3.5 h-3.5 text-[#FF9933]" />
                            <span>{t('ইনভয়েস', 'Invoice')}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Payment Attempts Ledger */}
          <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
            <div className="p-4 border-b border-neutral-100 dark:border-neutral-800 text-xs font-black">
              {t('পেমেন্ট অ্যাটম্পট ও গেটওয়ে লগ', 'Payment Attempts Ledger')} ({payments.length})
            </div>
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800 text-xs">
              {payments.slice(0, 15).map(p => (
                <div key={p.id} className="p-3.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold">
                      {p.studentName} · <span className="font-mono text-[11px] text-neutral-500">{p.id} (Attempt #{p.attemptNumber})</span>
                    </p>
                    <p className="text-[11px] font-mono text-neutral-500">
                      Order: {p.orderId} · Gateway: {p.gateway} · Verification: {p.verificationStatus} · Recon: {p.reconciliationStatus || 'unreconciled'}
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <span className="font-black">₹{p.amount}</span>
                    <p className="text-[10px] uppercase font-bold text-[#FF9933]">{p.status}</p>
                  </div>
                </div>
              ))}
              {payments.length === 0 && <p className="p-6 text-center text-xs text-neutral-500">No payment attempt records yet.</p>}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: ENROLLMENTS & BATCH WAITLIST */}
      {subTab === 'enrollments' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Manual Enrollment Form */}
            <form onSubmit={handleManualEnroll} className="lg:col-span-5 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3 text-xs">
              <h4 className="font-black text-neutral-900 dark:text-white flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-[#FF9933]" />
                <span>{t('ম্যানুয়াল / অফলাইন এনরোলমেন্ট', 'Manual / Complimentary Enrollment')}</span>
              </h4>
              <select required value={manStudentId} onChange={e => setManStudentId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800">
                <option value="">Select Student *</option>
                {students.map(s => <option key={s.id} value={s.id}>{s.name} ({s.email})</option>)}
              </select>
              <select required value={manCourseId} onChange={e => setManCourseId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800">
                <option value="">Select Course *</option>
                {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
              <select value={manBatchId} onChange={e => setManBatchId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800">
                <option value="">No Specific Batch (Course Only)</option>
                {batches.map(b => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.enrolledCount ?? b.studentIds?.length ?? 0}/{b.capacity || '∞'})
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-neutral-500">Start Date</label>
                  <input type="date" value={manStartDate} onChange={e => setManStartDate(e.target.value)} className="w-full px-2.5 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-neutral-500">Expiry Date (Optional)</label>
                  <input type="date" value={manExpiresAt} onChange={e => setManExpiresAt(e.target.value)} className="w-full px-2.5 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800" />
                </div>
              </div>
              <input
                type="text"
                required
                value={manReason}
                onChange={e => setManReason(e.target.value)}
                placeholder={t('অডিট কারণ লিখুন (যেমন: অফলাইন ফি / স্কলারশিপ) *', 'Mandatory Audit Reason (e.g., Scholarship / Cash Receipt) *')}
                className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800"
              />
              <label className="flex items-center gap-2 text-[11px] font-bold text-neutral-600 dark:text-neutral-300">
                <input type="checkbox" checked={manCapOverride} onChange={e => setManCapOverride(e.target.checked)} className="accent-[#FF9933]" />
                <span>{t('ব্যাচ পূর্ণ হলেও আসন সীমা ওভাররাইড করো', 'Override batch seat limit if full')}</span>
              </label>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#FF9933] text-black font-black">
                {t('এনরোলমেন্ট যোগ করুন', 'Create Manual Enrollment')}
              </button>
            </form>

            {/* Batch Waitlist Queue */}
            <div className="lg:col-span-7 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-black text-neutral-900 dark:text-white flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[#FF9933]" />
                  <span>{t('ব্যাচ ওয়েটলিস্ট কিউ', 'Batch Waitlist Management')}</span>
                </h4>
                <select value={waitlistBatchId} onChange={e => setWaitlistBatchId(e.target.value)} className="px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-bold">
                  {batches.map(b => <option key={b.id} value={b.id}>{b.name} ({b.enrolledCount ?? b.studentIds?.length ?? 0}/{b.capacity})</option>)}
                </select>
              </div>

              {loadingWaitlist ? (
                <p className="py-6 text-center text-neutral-500">Loading waitlist...</p>
              ) : waitlistEntries.length === 0 ? (
                <p className="py-6 text-center text-neutral-500">{t('এই ব্যাচে কোনো ওয়েটলিস্ট এন্ট্রি নেই।', 'No waitlisted students for this batch.')}</p>
              ) : (
                <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {waitlistEntries.map(entry => (
                    <div key={entry.id} className="py-3 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-bold">#{entry.position} · {entry.studentName}</p>
                        <p className="text-[11px] text-neutral-500 font-mono">{entry.studentEmail} · {entry.status}</p>
                      </div>
                      {entry.status === 'waiting' && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await api.promoteWaitlistEntry(waitlistBatchId, entry.id, false);
                                notify(`Promoted ${entry.studentName}`);
                                const list = await api.getBatchWaitlist(waitlistBatchId);
                                setWaitlistEntries(list);
                                await loadAllCommerce();
                              } catch (err) {
                                notify(err instanceof Error ? err.message : 'Promote failed');
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-[11px]"
                          >
                            Promote
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await api.promoteWaitlistEntry(waitlistBatchId, entry.id, true);
                                notify(`Promoted ${entry.studentName} [Override]`);
                                const list = await api.getBatchWaitlist(waitlistBatchId);
                                setWaitlistEntries(list);
                                await loadAllCommerce();
                              } catch (err) {
                                notify(err instanceof Error ? err.message : 'Promote failed');
                              }
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-amber-400 text-amber-700 dark:text-amber-300 font-bold text-[10px]"
                          >
                            Force Override
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* All Enrollments Lifecycle Table */}
          <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden text-xs">
            <div className="p-4 border-b border-neutral-100 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3">
              <span className="font-black">{t('সমস্ত এনরোলমেন্ট রেকর্ড', 'Centralized Enrollment Records')} ({filteredEnrollments.length})</span>
              <div className="flex flex-wrap gap-2">
                <input type="text" placeholder="Search student or course" value={enrSearch} onChange={e => setEnrSearch(e.target.value)} className="px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800" />
                <select value={enrStatusFilter} onChange={e => setEnrStatusFilter(e.target.value)} className="px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-bold">
                  <option value="all">All Status</option>
                  {['active', 'pending', 'suspended', 'expired', 'cancelled', 'completed'].map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {filteredEnrollments.slice(0, 25).map(enr => {
                const st = students.find(s => s.id === enr.studentId);
                const co = courses.find(c => c.id === enr.courseId);
                return (
                  <div key={enr.id} className="p-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold">{st?.name || enr.studentId} → {co?.title || enr.courseId}</p>
                      <p className="text-[11px] font-mono text-neutral-500">
                        {enr.batchName ? `${enr.batchName} · ` : ''}{enr.source || 'paid'} · {enr.enrolledAt.split('T')[0]}
                        {enr.expiresAt ? ` → Exp ${enr.expiresAt.split('T')[0]}` : ''}
                        {enr.manualReason ? ` · Note: ${enr.manualReason}` : ''}
                      </p>
                    </div>
                    <select
                      value={enr.status}
                      onChange={async e => {
                        try {
                          await api.updateEnrollmentStatus(enr.id, { status: e.target.value as EnrollmentStatus });
                          notify(`Updated enrollment status to ${e.target.value}`);
                          await loadAllCommerce();
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Status update failed');
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-bold uppercase text-[11px]"
                    >
                      {['active', 'pending', 'suspended', 'expired', 'cancelled', 'completed'].map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: PRICING CONFIGURATION & VERSION HISTORY */}
      {subTab === 'pricing' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleSavePricing} className="lg:col-span-5 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3 text-xs">
            <h4 className="font-black text-neutral-900 dark:text-white">
              {t('কোর্স / ব্যাচ প্রাইসিং এডিটর', 'Course & Batch Pricing Configuration')}
            </h4>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => { setPricingTargetType('course'); setPricingTargetId(courses[0]?.id || ''); }} className={`py-2 rounded-xl font-bold ${pricingTargetType === 'course' ? 'bg-[#FF9933] text-black' : 'bg-neutral-100 dark:bg-neutral-800'}`}>Course Pricing</button>
              <button type="button" onClick={() => { setPricingTargetType('batch'); setPricingTargetId(batches[0]?.id || ''); }} className={`py-2 rounded-xl font-bold ${pricingTargetType === 'batch' ? 'bg-[#FF9933] text-black' : 'bg-neutral-100 dark:bg-neutral-800'}`}>Batch Pricing</button>
            </div>
            <select value={pricingTargetId} onChange={e => setPricingTargetId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-bold">
              {pricingTargetType === 'course'
                ? courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)
                : batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <label className="flex items-center gap-2 font-bold">
              <input type="checkbox" checked={pIsFree} onChange={e => setPIsFree(e.target.checked)} className="accent-[#FF9933]" />
              <span>{t('বিনামূল্যে কোর্স (Free ₹0)', 'Free Course / Batch (₹0)')}</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold text-neutral-500">Original / Base Price</label>
                <input type="number" min={0} value={pBasePrice} onChange={e => setPBasePrice(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-mono" />
              </div>
              <div>
                <label className="text-[10px] font-bold text-neutral-500">Sale Price</label>
                <input type="number" min={0} disabled={pIsFree} value={pIsFree ? 0 : pSalePrice} onChange={e => setPSalePrice(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-mono disabled:opacity-50" />
              </div>
              <div>
                <label className="text-[10px] font-bold text-neutral-500">Enrollment Fee (Optional)</label>
                <input type="number" min={0} value={pEnrollmentFee} onChange={e => setPEnrollmentFee(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-mono" />
              </div>
              <div>
                <label className="text-[10px] font-bold text-neutral-500">Access Validity (Days)</label>
                <input type="number" min={1} placeholder="Unlimited" value={pAccessDays} onChange={e => setPAccessDays(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-mono" />
              </div>
              <div>
                <label className="text-[10px] font-bold text-neutral-500">Currency</label>
                <select value={pCurrency} onChange={e => setPCurrency(e.target.value as 'INR' | 'USD')} className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800">
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold text-neutral-500">Pricing Status</label>
                <select value={pStatus} onChange={e => setPStatus(e.target.value as PricingStatus)} className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800">
                  {['active', 'scheduled', 'draft', 'expired', 'archived'].map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <input type="text" value={pReason} onChange={e => setPReason(e.target.value)} placeholder="Change reason for pricing audit log (optional)" className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800" />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#FF9933] text-black font-black">
              {t('নতুন প্রাইসিং ভার্সন সংরক্ষণ করুন', 'Save Pricing & Create Version Record')}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden text-xs">
            <div className="p-4 border-b border-neutral-100 dark:border-neutral-800 font-black">
              {t('অপরিবর্তনীয় প্রাইসিং ভার্সন ইতিহাস', 'Immutable Pricing Version History')} ({pricingHistory.length})
            </div>
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800 max-h-[520px] overflow-y-auto">
              {pricingHistory.map(ver => (
                <div key={ver.id} className="p-3.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold">
                      <span className="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 font-mono text-[10px] mr-1.5">v{ver.version}</span>
                      {ver.targetTitle} ({ver.targetType})
                    </p>
                    <p className="text-[11px] text-neutral-500">
                      By {ver.changedByName} · {ver.createdAt.split('T')[0]} {ver.reason ? `· "${ver.reason}"` : ''}
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <span className="font-black text-[#FF9933]">{ver.isFree ? 'FREE' : `₹${ver.salePrice}`}</span>
                    {ver.basePrice > ver.salePrice && <p className="text-[10px] line-through text-neutral-400">₹{ver.basePrice}</p>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 5: COUPONS */}
      {subTab === 'coupons' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleCreateCoupon} className="lg:col-span-5 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3 text-xs">
            <h4 className="font-black">{t('কুপন ও প্রোমো কোড তৈরি', 'Create / Update Coupon')}</h4>
            <div className="grid grid-cols-2 gap-2">
              <input required type="text" value={cCode} onChange={e => setCCode(e.target.value.toUpperCase())} placeholder="CODE (e.g. NEET25)" className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-mono uppercase" />
              <select value={cType} onChange={e => setCType(e.target.value as 'percent' | 'fixed')} className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-bold">
                <option value="percent">Percentage (%)</option>
                <option value="fixed">Fixed Amount (₹)</option>
              </select>
              {cType === 'percent' ? (
                <input type="number" min={1} max={100} value={cPercent} onChange={e => setCPercent(Number(e.target.value))} placeholder="Percent %" className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-mono" />
              ) : (
                <input type="number" min={1} value={cFixedAmt} onChange={e => setCFixedAmt(Number(e.target.value))} placeholder="Fixed ₹" className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-mono" />
              )}
              <input type="number" min={0} value={cMaxDisc} onChange={e => setCMaxDisc(Number(e.target.value))} placeholder="Max Cap ₹" className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-mono" />
              <div>
                <label className="text-[10px] font-bold text-neutral-500">Min Order ₹</label>
                <input type="number" min={0} value={cMinOrder} onChange={e => setCMinOrder(Number(e.target.value))} className="w-full px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-mono" />
              </div>
              <div>
                <label className="text-[10px] font-bold text-neutral-500">Valid Until *</label>
                <input type="date" value={cValidUntil} onChange={e => setCValidUntil(e.target.value)} className="w-full px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800" />
              </div>
              <div>
                <label className="text-[10px] font-bold text-neutral-500">Start Date</label>
                <input type="date" value={cStartDate} onChange={e => setCStartDate(e.target.value)} className="w-full px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800" />
              </div>
              <div>
                <label className="text-[10px] font-bold text-neutral-500">Global / Per-User Limit</label>
                <div className="flex gap-1">
                  <input type="number" min={1} placeholder="Total" value={cUsageLimit} onChange={e => setCUsageLimit(e.target.value)} className="w-1/2 px-2 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-mono" />
                  <input type="number" min={1} placeholder="User" value={cPerUserLimit} onChange={e => setCPerUserLimit(e.target.value)} className="w-1/2 px-2 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-mono" />
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select value={cCourseId} onChange={e => setCCourseId(e.target.value)} className="px-2.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800">
                <option value="">All Courses</option>
                {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
              <select value={cBatchId} onChange={e => setCBatchId(e.target.value)} className="px-2.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800">
                <option value="">All Batches</option>
                {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
              <select value={cProgramId} onChange={e => setCProgramId(e.target.value)} className="px-2.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800">
                <option value="">All Programs</option>
                {programs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <select value={cClassId} onChange={e => setCClassId(e.target.value)} className="px-2.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800">
                <option value="">All Classes</option>
                {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <input type="text" value={cDesc} onChange={e => setCDesc(e.target.value)} placeholder="Description" className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800" />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#FF9933] text-black font-black">
              {t('কুপন সংরক্ষণ করুন', 'Save Coupon')}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 divide-y divide-neutral-100 dark:divide-neutral-800 text-xs">
            {coupons.map(cp => (
              <div key={cp.code} className="p-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-black text-sm text-[#FF9933]">{cp.code}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${cp.active ? 'bg-emerald-100 text-emerald-700' : 'bg-neutral-200 text-neutral-600'}`}>
                      {cp.active ? 'ACTIVE' : 'PAUSED'}
                    </span>
                    <span className="font-mono font-bold">
                      {cp.discountType === 'fixed' ? `₹${cp.fixedAmount} OFF` : `${cp.discountPercent}% OFF`}
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-500 mt-0.5">
                    {cp.description} · Uses: {cp.usageCount || 0}{cp.usageLimit ? `/${cp.usageLimit}` : ''} · Exp: {cp.validUntil}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      await api.saveCoupon({ ...cp, active: !cp.active });
                      await loadAllCommerce();
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 font-bold"
                  >
                    {cp.active ? 'Pause' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmConfig({
                        title: `Delete Coupon ${cp.code}?`,
                        description: 'Historical orders stay untouched, but students can no longer apply this code.',
                        confirmLabel: 'Delete Coupon',
                        onConfirm: async () => {
                          await api.deleteCoupon(cp.code);
                          await loadAllCommerce();
                        }
                      })
                    }
                    className="p-1.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUB-TAB 6: RECONCILIATION, WEBHOOK LOGS & COMMERCE SETTINGS */}
      {subTab === 'reconciliation' && (
        <div className="space-y-6">
          {commerceSettings && (
            <form onSubmit={handleSaveSettings} className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <h4 className="font-black flex items-center gap-1.5">
                  <Settings className="w-4 h-4 text-[#FF9933]" />
                  <span>{t('ট্যাক্স, ফি, ইনভয়েস ও রিফান্ড-অ্যাক্সেস নীতি', 'Tax, Platform Fees, Invoice & Refund-Access Policy')}</span>
                </h4>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <label className="flex items-center gap-2 font-bold col-span-2 sm:col-span-1">
                  <input type="checkbox" checked={commerceSettings.taxEnabled} onChange={e => setCommerceSettings({ ...commerceSettings, taxEnabled: e.target.checked })} className="accent-[#FF9933]" />
                  <span>Enable Tax / GST</span>
                </label>
                <label className="flex items-center gap-2 font-bold col-span-2 sm:col-span-1">
                  <input type="checkbox" checked={commerceSettings.taxInclusive} onChange={e => setCommerceSettings({ ...commerceSettings, taxInclusive: e.target.checked })} className="accent-[#FF9933]" />
                  <span>Tax Inclusive Pricing</span>
                </label>
                <div>
                  <label className="text-[10px] font-bold text-neutral-500">Tax Name</label>
                  <input type="text" value={commerceSettings.taxName} onChange={e => setCommerceSettings({ ...commerceSettings, taxName: e.target.value })} className="w-full px-2.5 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-neutral-500">Tax Rate (%)</label>
                  <input type="number" min={0} max={50} value={commerceSettings.taxPercent} onChange={e => setCommerceSettings({ ...commerceSettings, taxPercent: Number(e.target.value) })} className="w-full px-2.5 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-mono" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-neutral-500">Platform Fee %</label>
                  <input type="number" min={0} step="0.1" value={commerceSettings.platformFeePercent} onChange={e => setCommerceSettings({ ...commerceSettings, platformFeePercent: Number(e.target.value) })} className="w-full px-2.5 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-mono" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-neutral-500">Platform Flat Fee ₹</label>
                  <input type="number" min={0} value={commerceSettings.platformFeeFlat} onChange={e => setCommerceSettings({ ...commerceSettings, platformFeeFlat: Number(e.target.value) })} className="w-full px-2.5 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-mono" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-neutral-500">Default Refund Access Policy</label>
                  <select value={commerceSettings.refundAccessPolicy} onChange={e => setCommerceSettings({ ...commerceSettings, refundAccessPolicy: e.target.value as RefundAccessPolicy })} className="w-full px-2.5 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-bold">
                    <option value="immediate_revoke">immediate_revoke</option>
                    <option value="delayed_revoke">delayed_revoke</option>
                    <option value="retain_access">retain_access</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-neutral-500">Order Expiry (mins)</label>
                  <input type="number" min={5} value={commerceSettings.orderExpiryMinutes} onChange={e => setCommerceSettings({ ...commerceSettings, orderExpiryMinutes: Number(e.target.value) })} className="w-full px-2.5 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-mono" />
                </div>
                <div className="col-span-2">
                  <label className="text-[10px] font-bold text-neutral-500">Legal Entity Name</label>
                  <input type="text" value={commerceSettings.legalEntityName} onChange={e => setCommerceSettings({ ...commerceSettings, legalEntityName: e.target.value })} className="w-full px-2.5 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-neutral-500">GSTIN / Tax ID</label>
                  <input type="text" value={commerceSettings.gstin || ''} onChange={e => setCommerceSettings({ ...commerceSettings, gstin: e.target.value })} className="w-full px-2.5 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-mono" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-neutral-500">Invoice Prefix</label>
                  <input type="text" value={commerceSettings.invoicePrefix} onChange={e => setCommerceSettings({ ...commerceSettings, invoicePrefix: e.target.value })} className="w-full px-2.5 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-mono" />
                </div>
              </div>
              <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#FF9933] text-black font-black">
                {t('কমার্শিয়াল সেটিংস সেভ করুন', 'Save Commerce Settings')}
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Reconciliation Runner */}
            <form onSubmit={handleRunReconciliation} className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h4 className="font-black flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-[#FF9933]" />
                  <span>{t('পেমেন্ট রিকনসিলিয়েশন রানার', 'Gateway Settlement Reconciliation')}</span>
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    const sample = orders.slice(0, 3).map(o => ({
                      orderId: o.id,
                      gatewayOrderId: o.gatewayOrderId,
                      amount: o.amount,
                      status: o.status === 'completed' ? 'captured' : 'created',
                      refundedAmount: o.refundedAmount || 0
                    }));
                    setReconJsonInput(JSON.stringify(sample, null, 2));
                  }}
                  className="text-[11px] font-bold text-[#FF9933] hover:underline"
                >
                  Load Current Orders Snapshot
                </button>
              </div>
              <textarea
                rows={6}
                value={reconJsonInput}
                onChange={e => setReconJsonInput(e.target.value)}
                placeholder='[{"orderId":"ord-...","amount":1200,"status":"captured","refundedAmount":0}]'
                className="w-full p-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-mono text-[11px]"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-black font-black">
                {t('রিকনসিলিয়েশন চালান', 'Run Reconciliation Check')}
              </button>

              {reconItems.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-neutral-200 dark:border-neutral-800 max-h-64 overflow-y-auto">
                  {reconItems.map(item => (
                    <div key={item.id} className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 flex items-center justify-between gap-2 text-[11px]">
                      <div>
                        <p className="font-bold uppercase">
                          {item.mismatchType} · <span className="font-mono text-neutral-500">{item.orderId || item.gatewayOrderId}</span>
                        </p>
                        <p className="font-mono text-neutral-500">
                          Internal ₹{item.internalAmount ?? '—'} ({item.internalStatus || '—'}) vs Gateway ₹{item.gatewayAmount ?? '—'} ({item.gatewayStatus || '—'})
                        </p>
                      </div>
                      {item.resolutionStatus === 'open' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setResolveTargetItem(item);
                            setResolveNote('');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#FF9933] text-black font-black text-[10px]"
                        >
                          Resolve
                        </button>
                      ) : (
                        <span className="text-[10px] font-bold uppercase text-emerald-600">{item.resolutionStatus}</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </form>

            {/* Webhook Events Log */}
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3 text-xs">
              <h4 className="font-black">{t('ওয়েবহুক ইভেন্ট লগ (Deduplicated)', 'Signed Webhook Event Log')} ({webhookEvents.length})</h4>
              {webhookEvents.length === 0 ? (
                <p className="py-6 text-center text-neutral-500">
                  {t('এখনো কোনো গেটওয়ে ওয়েবহুক ইভেন্ট আসেনি।', 'No gateway webhook events received yet.')}
                </p>
              ) : (
                <div className="divide-y divide-neutral-100 dark:divide-neutral-800 max-h-96 overflow-y-auto">
                  {webhookEvents.map(ev => (
                    <div key={ev.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-bold">{ev.eventType} ({ev.provider})</p>
                        <p className="text-[11px] font-mono text-neutral-500">{ev.id} · {ev.summary}</p>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                        ev.processingStatus === 'processed' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {ev.processingStatus}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Refund Request Setup Dialog */}
      {refundTargetOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <form onSubmit={handleProceedRefund} className="bg-white dark:bg-neutral-900 rounded-2xl max-w-md w-full p-6 border border-neutral-200 dark:border-neutral-800 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-neutral-100 dark:border-neutral-800 pb-2">
              <h4 className="text-base font-black">{t('রিফান্ড বিবরণ লিখুন', 'Configure Payment Refund')}</h4>
              <button type="button" onClick={() => setRefundTargetOrder(null)} className="p-1 text-neutral-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-neutral-600 dark:text-neutral-300">
              {refundTargetOrder.studentName} · {refundTargetOrder.invoiceNumber} (Paid ₹{refundTargetOrder.amount}, Already Refunded ₹{refundTargetOrder.refundedAmount || 0})
            </p>
            <div>
              <label className="block font-bold mb-1">Refund Amount (₹) — supports Partial or Full</label>
              <input type="number" required min={1} max={Math.max(1, refundTargetOrder.amount - (refundTargetOrder.refundedAmount || 0))} value={refundAmountInput} onChange={e => setRefundAmountInput(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-mono" />
            </div>
            <div>
              <label className="block font-bold mb-1">Enrollment Access Policy</label>
              <select value={refundPolicyInput} onChange={e => setRefundPolicyInput(e.target.value as RefundAccessPolicy)} className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 font-bold">
                <option value="immediate_revoke">immediate_revoke (Revoke course access immediately)</option>
                <option value="delayed_revoke">delayed_revoke (Grace period access before revoke)</option>
                <option value="retain_access">retain_access (Keep course access active)</option>
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Refund Reason *</label>
              <input type="text" required value={refundReasonInput} onChange={e => setRefundReasonInput(e.target.value)} placeholder="e.g., Duplicate payment / Student requested transfer" className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRefundTargetOrder(null)} className="px-4 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 font-bold">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-red-600 text-white font-black">Continue to Re-Auth</button>
            </div>
          </form>
        </div>
      )}

      {/* Reconciliation Resolve Dialog */}
      {resolveTargetItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-md w-full p-5 border border-neutral-200 dark:border-neutral-800 shadow-2xl space-y-4 text-xs">
            <h4 className="text-base font-black">Resolve Mismatch ({resolveTargetItem.mismatchType})</h4>
            <input type="text" value={resolveNote} onChange={e => setResolveNote(e.target.value)} placeholder="Mandatory resolution audit note *" className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setResolveTargetItem(null)} className="px-3 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 font-bold">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  if (!resolveNote.trim()) {
                    notify('Provide resolution note');
                    return;
                  }
                  await api.resolveReconciliationItem(resolveTargetItem.id, resolveNote.trim(), 'ignored');
                  setResolveTargetItem(null);
                  await loadAllCommerce();
                }}
                className="px-3 py-2 rounded-xl bg-neutral-200 dark:bg-neutral-700 font-bold"
              >
                Ignore
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!resolveNote.trim()) {
                    notify('Provide resolution note');
                    return;
                  }
                  await api.resolveReconciliationItem(resolveTargetItem.id, resolveNote.trim(), 'resolved');
                  setResolveTargetItem(null);
                  await loadAllCommerce();
                }}
                className="px-4 py-2 rounded-xl bg-[#FF9933] text-black font-black"
              >
                Mark Resolved
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Official Invoice Preview Modal */}
      {selectedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-lg w-full p-6 border border-neutral-200 dark:border-neutral-800 shadow-2xl space-y-4 text-xs">
            <div className="flex items-start justify-between border-b border-neutral-100 dark:border-neutral-800 pb-3">
              <div>
                <p className="text-[10px] font-black text-[#FF9933] uppercase">{selectedInvoice.issuerName}</p>
                <h4 className="text-base font-black">{selectedInvoice.invoiceNumber}</h4>
                <p className="text-[11px] text-neutral-500">{selectedInvoice.issuerAddress}</p>
              </div>
              <span className="font-mono font-black uppercase px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800">{selectedInvoice.status}</span>
            </div>
            <div className="space-y-1.5 font-mono tabular-nums">
              <div className="flex justify-between"><span className="font-sans text-neutral-500">Student:</span><span className="font-sans font-bold">{selectedInvoice.studentName}</span></div>
              <div className="flex justify-between"><span className="font-sans text-neutral-500">Item:</span><span className="font-sans font-bold text-right">{selectedInvoice.courseTitle}</span></div>
              <div className="flex justify-between"><span className="font-sans text-neutral-500">Sale Price:</span><span>₹{selectedInvoice.salePrice}</span></div>
              <div className="flex justify-between"><span className="font-sans text-neutral-500">Discount:</span><span>-₹{selectedInvoice.discountAmount}</span></div>
              <div className="flex justify-between"><span className="font-sans text-neutral-500">{selectedInvoice.taxName} ({selectedInvoice.taxPercent}%):</span><span>₹{selectedInvoice.taxAmount}</span></div>
              <div className="flex justify-between font-black text-sm pt-2 border-t border-neutral-200 dark:border-neutral-700"><span className="font-sans">Total:</span><span>₹{selectedInvoice.totalAmount}</span></div>
              {selectedInvoice.refundedAmount > 0 && <div className="flex justify-between text-purple-600 font-bold"><span className="font-sans">Refunded:</span><span>-₹{selectedInvoice.refundedAmount}</span></div>}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => window.print()} className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 font-bold">Print</button>
              <button type="button" onClick={() => setSelectedInvoice(null)} className="px-4 py-2 rounded-xl bg-[#FF9933] text-black font-black">Close</button>
            </div>
          </div>
        </div>
      )}

      <CriticalConfirmModal config={confirmConfig} lang={lang} onClose={() => setConfirmConfig(null)} />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-neutral-900 text-white text-xs font-bold shadow-xl border border-neutral-700 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#FF9933]" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
};
