import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Batch, CheckoutQuote, Course, PaymentOrder, BatchWaitlistEntry } from '../../types';
import { api } from '../../services/api';
import confetti from 'canvas-confetti';
import {
  X,
  CheckCircle2,
  QrCode,
  CreditCard,
  Building2,
  ShieldCheck,
  Clock,
  Phone,
  ArrowRight,
  Download,
  Tag,
  Users,
  AlertTriangle,
  Sparkles,
  Loader2
} from 'lucide-react';

interface EnrollmentModalProps {
  course: Course;
  batches?: Batch[];
  initialBatchId?: string;
  platform?: 'web' | 'mobile';
  onClose: () => void;
  onSuccess: (order: PaymentOrder) => void;
}

export const EnrollmentModal: React.FC<EnrollmentModalProps> = ({
  course,
  batches = [],
  initialBatchId,
  platform = 'web',
  onClose,
  onSuccess
}) => {
  const { user, refreshUser } = useAuth();
  const { t } = useLanguage();

  const linkedBatches = useMemo(() => {
    const direct = batches.filter(
      b => b && !b.archived && b.workflowStatus !== 'draft' && b.courseId === course.id
    );
    if (direct.length > 0) return direct;
    return batches.filter(
      b =>
        b &&
        !b.archived &&
        b.workflowStatus !== 'draft' &&
        !b.courseId &&
        course.programId &&
        b.programId === course.programId
    );
  }, [batches, course.id, course.programId]);

  const [selectedBatchId, setSelectedBatchId] = useState<string>(() => {
    if (initialBatchId && linkedBatches.some(b => b.id === initialBatchId)) return initialBatchId;
    return linkedBatches[0]?.id || '';
  });

  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card' | 'netbanking' | 'cash'>('upi');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string>('');
  const [couponError, setCouponError] = useState('');
  const [couponSuccessMsg, setCouponSuccessMsg] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(true);

  const [quote, setQuote] = useState<CheckoutQuote | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(true);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<PaymentOrder | null>(null);
  const [requiresVerification, setRequiresVerification] = useState(false);

  const [joiningWaitlist, setJoiningWaitlist] = useState(false);
  const [waitlistEntry, setWaitlistEntry] = useState<BatchWaitlistEntry | null>(null);
  const [waitlistPosition, setWaitlistPosition] = useState<number | null>(null);

  // Idempotency key deterministic per user + item + coupon attempt so accidental double-clicks deduplicate
  const [checkoutNonce] = useState(() => `chk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`);
  const idempotencyKey = `${checkoutNonce}-${course.id}-${selectedBatchId || 'nobatch'}-${appliedCoupon || 'nocoupon'}`;

  useEffect(() => {
    let active = true;
    const loadQuote = async () => {
      setLoadingQuote(true);
      setQuoteError(null);
      try {
        const res = await api.checkoutPreview({
          courseId: course.id,
          batchId: selectedBatchId || undefined,
          couponCode: appliedCoupon || undefined
        });
        if (!active) return;
        setQuote(res);
      } catch (err) {
        if (!active) return;
        setQuoteError(err instanceof Error ? err.message : 'Unable to fetch server pricing quote.');
      } finally {
        if (active) setLoadingQuote(false);
      }
    };
    loadQuote();
    return () => {
      active = false;
    };
  }, [course.id, selectedBatchId, appliedCoupon]);

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setCouponError('');
    setCouponSuccessMsg('');
    try {
      const res = await api.validateCoupon(code, {
        courseId: course.id,
        batchId: selectedBatchId || undefined
      });
      if (res.valid && res.coupon) {
        setAppliedCoupon(res.coupon.code);
        setCouponSuccessMsg(
          t(
            `কুপন ${res.coupon.code} প্রযুক্ত হয়েছে (-₹${res.discountAmount ?? 0})`,
            `Coupon ${res.coupon.code} applied (-₹${res.discountAmount ?? 0})`
          )
        );
      } else {
        setCouponError(res.message || t('অবৈধ কুপন কোড!', 'Coupon is invalid or not applicable.'));
      }
    } catch (err) {
      setCouponError(err instanceof Error ? err.message : t('কুপন যাচাই করা যায়নি।', 'Error verifying coupon.'));
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon('');
    setCouponInput('');
    setCouponError('');
    setCouponSuccessMsg('');
  };

  const handleJoinWaitlist = async () => {
    if (!selectedBatchId) return;
    setJoiningWaitlist(true);
    setSubmitError(null);
    try {
      const res = await api.joinBatchWaitlist(selectedBatchId, { courseId: course.id });
      setWaitlistEntry(res.entry);
      setWaitlistPosition(res.entry?.position ?? 1);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : t('ওয়েটলিস্টে যুক্ত করা যায়নি।', 'Failed to join waitlist.'));
    } finally {
      setJoiningWaitlist(false);
    }
  };

  const handleProcessPayment = async () => {
    if (!acceptedTerms) {
      setSubmitError(t('অনুগ্রহ করে শর্তাবলী ও রিফান্ড নীতিতে সম্মতি দিন।', 'Please agree to enrollment terms & refund policy.'));
      return;
    }
    setIsProcessing(true);
    setSubmitError(null);
    try {
      const res = await api.createOrder({
        studentId: user?.id,
        studentName: user?.name,
        courseId: course.id,
        batchId: selectedBatchId || undefined,
        courseTitle: course.titleBn || course.title,
        couponCode: appliedCoupon || undefined,
        paymentMethod: paymentMethod.toUpperCase(),
        platform,
        idempotencyKey,
        acceptedTerms: true
      });

      if (res.success && res.order) {
        setCompletedOrder(res.order);
        const isPending = Boolean(
          res.requiresVerification ||
            res.order.status === 'pending' ||
            res.order.orderStatus === 'payment_initiated' ||
            res.order.orderStatus === 'pending_payment'
        );
        setRequiresVerification(isPending);
        if (!isPending) {
          try {
            confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
          } catch {
            // ignore confetti failures
          }
          await refreshUser().catch(() => {});
        }
        onSuccess(res.order);
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : t('অর্ডার তৈরি করা যায়নি। অনুগ্রহ করে লগইন বা সংযোগ যাচাই করুন।', 'Could not create order. Please sign in and retry.')
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const finalAmount = quote?.finalAmount ?? Math.max(0, course.price || 0);
  const basePrice = quote?.basePrice ?? (course.originalPrice || course.price || 0);
  const salePrice = quote?.salePrice ?? (course.price || 0);
  const launchDiscount = Math.max(0, basePrice - salePrice);

  if (waitlistEntry) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
        <div className="bg-white dark:bg-neutral-900 rounded-3xl max-w-md w-full p-6 border border-neutral-200 dark:border-neutral-800 shadow-2xl space-y-5 text-center">
          <div className="w-14 h-14 mx-auto rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center">
            <Users className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h3 className="text-xl font-black text-neutral-900 dark:text-white">
              {t('ব্যাচ ওয়েটলিস্টে যুক্ত হয়েছে!', 'Added to Batch Waitlist')}
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              {t(
                `আসন খালি হলে বা অ্যাডমিন প্রমোট করলে আপনাকে জানানো হবে। আপনার অবস্থান #${waitlistPosition ?? 1}।`,
                `You are queued at position #${waitlistPosition ?? 1}. We will notify you as soon as a seat opens.`
              )}
            </p>
          </div>
          <div className="bg-neutral-50 dark:bg-neutral-800/60 rounded-2xl p-4 text-left text-xs border border-neutral-200 dark:border-neutral-700 space-y-1.5 font-mono">
            <div className="flex justify-between">
              <span className="text-neutral-500">Waitlist ID:</span>
              <span className="font-bold text-neutral-900 dark:text-white">{waitlistEntry.id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Batch:</span>
              <span className="font-bold text-neutral-900 dark:text-white">{waitlistEntry.batchName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Queue Position:</span>
              <span className="font-bold text-[#FF9933]">#{waitlistPosition ?? 1}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 bg-[#FF9933] text-black font-black text-xs rounded-xl hover:bg-[#ffaa55]"
          >
            {t('ঠিক আছে', 'Done')}
          </button>
        </div>
      </div>
    );
  }

  if (completedOrder) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
        <div className="bg-white dark:bg-neutral-900 rounded-3xl max-w-lg w-full p-6 sm:p-8 border border-neutral-200 dark:border-neutral-800 shadow-2xl space-y-6 text-center">
          <div
            className={`w-16 h-16 mx-auto rounded-full flex items-center justify-center ${
              requiresVerification ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400' : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {requiresVerification ? <Clock className="w-9 h-9" /> : <CheckCircle2 className="w-10 h-10" />}
          </div>

          <div className="space-y-1">
            <h3 className="text-2xl font-black text-neutral-900 dark:text-white">
              {requiresVerification
                ? t('অর্ডার গৃহীত — পেমেন্ট যাচাইকরণ বাকি', 'Order Created — Pending Verification')
                : t('পেমেন্ট ও এনরোলমেন্ট সফল হয়েছে!', 'Enrollment Confirmed!')}
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              {requiresVerification
                ? t(
                    'লাইভ পেমেন্ট গেটওয়ে কনফিগার করা না থাকায় এই অর্ডারটি পেন্ডিং রয়েছে। অ্যাডমিন বা কন্টাই ডেস্ক থেকে পেমেন্ট যাচাই হওয়ার সাথে সাথেই কোর্স অ্যাক্সেস সক্রিয় হবে।',
                    'External payment gateway credentials are not connected in this environment. This order is recorded as PENDING verification and unlocks automatically once verified via webhook or Finance Admin.'
                  )
                : t(
                    'তোমার এনরোলমেন্ট ও অফিসিয়াল রসিদ সম্পন্ন হয়েছে। ড্যাশবোর্ডে ক্লাস অ্যাক্সেস সক্রিয় করা হয়েছে।',
                    'Your enrollment and official invoice are active. Full course access is now unlocked in your dashboard.'
                  )}
            </p>
          </div>

          <div className="bg-neutral-50 dark:bg-neutral-800/60 rounded-2xl p-4 text-left text-xs border border-neutral-200 dark:border-neutral-700 space-y-2 font-mono">
            <div className="flex justify-between">
              <span className="text-neutral-500">Invoice No:</span>
              <span className="font-bold text-neutral-900 dark:text-white">{completedOrder.invoiceNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Order Ref:</span>
              <span className="text-neutral-800 dark:text-neutral-200">{completedOrder.transactionId}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Order / Payment Status:</span>
              <span className={`font-bold uppercase ${requiresVerification ? 'text-amber-600' : 'text-emerald-600'}`}>
                {completedOrder.status} / {completedOrder.paymentStatus || completedOrder.status}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Course:</span>
              <span className="text-neutral-800 dark:text-neutral-200 text-right max-w-[230px] truncate">{completedOrder.courseTitle}</span>
            </div>
            {completedOrder.batchName && (
              <div className="flex justify-between">
                <span className="text-neutral-500">Batch:</span>
                <span className="text-neutral-800 dark:text-neutral-200">{completedOrder.batchName}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-sans font-black text-neutral-900 dark:text-white pt-2 border-t border-neutral-200 dark:border-neutral-700 tabular-nums">
              <span>{requiresVerification ? 'Payable Amount:' : 'Paid Amount:'}</span>
              <span className="text-[#FF9933]">₹{completedOrder.amount}</span>
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                const receiptContent = `=========================================
PHYSICS FORWARD - OFFICIAL ORDER SLIP
Website: https://physicsforward.in
Contact / Helpline: +91 8972263462
Email: suman.acharya.980967@outlook.com
Contai, Purba Medinipur, West Bengal
=========================================

Invoice No    : ${completedOrder.invoiceNumber}
Order Ref     : ${completedOrder.transactionId}
Student Name  : ${completedOrder.studentName}
Course Name   : ${completedOrder.courseTitle}${completedOrder.batchName ? `\nBatch Name    : ${completedOrder.batchName}` : ''}
Payment Mode  : ${completedOrder.paymentMethod}
Amount        : INR ${completedOrder.amount}/-
Status        : ${requiresVerification ? 'PENDING VERIFICATION' : 'COMPLETED & ENROLLED'}
Issued Date   : ${new Date().toLocaleDateString('en-IN')}

=========================================
Thank you for choosing PHYSICS FORWARD!
Understand Physics. Move Forward.
=========================================`;

                const blob = new Blob([receiptContent], { type: 'text/plain;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = `Invoice-${completedOrder.invoiceNumber}.txt`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                URL.revokeObjectURL(url);
              }}
              className="w-full py-3 rounded-xl border border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 font-bold text-xs flex items-center justify-center gap-2 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors"
            >
              <Download className="w-4 h-4 text-[#FF9933]" />
              <span>{t('অর্ডার রসিদ ডাউনলোড করো (.txt)', 'Download Order Slip')}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 bg-[#FF9933] text-black font-extrabold text-xs rounded-xl hover:bg-[#ffaa55] transition-all shadow-sm"
            >
              {t('ড্যাশবোর্ডে ফিরে যান', 'Go to My Dashboard')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white dark:bg-neutral-900 rounded-3xl max-w-xl w-full p-4 sm:p-7 border border-neutral-200 dark:border-neutral-800 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto">
        {/* Modal Header */}
        <div className="flex items-start justify-between border-b border-neutral-100 dark:border-neutral-800 pb-3 gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#FF9933] bg-orange-50 dark:bg-orange-950/50 px-2.5 py-0.5 rounded-full">
                {t('কোর্স এনরোলমেন্ট চেকআউট', 'Course Checkout')}
              </span>
              {quote?.pricingVersion && (
                <span className="text-[10px] font-mono font-bold text-neutral-500 dark:text-neutral-400">
                  Pricing v{quote.pricingVersion}
                </span>
              )}
            </div>
            <h3 className="text-lg font-black text-neutral-900 dark:text-white mt-1">
              {t(course.titleBn || course.title, course.title)}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Batch Selector if batches exist */}
        {linkedBatches.length > 0 && (
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300">
              {t('ব্যাচ নির্বাচন করুন:', 'Select Batch Schedule:')}
            </label>
            <div className="grid grid-cols-1 gap-2">
              {linkedBatches.map(b => {
                const occ = b.enrolledCount ?? b.studentIds?.length ?? 0;
                const cap = b.capacity || 0;
                const isFull = cap > 0 && occ >= cap;
                const isSelected = selectedBatchId === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBatchId(b.id)}
                    className={`p-3 rounded-xl border text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                      isSelected
                        ? 'border-[#FF9933] bg-orange-50/50 dark:bg-orange-950/20 text-neutral-900 dark:text-white'
                        : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-bold truncate">{t(b.nameBn || b.name, b.name)}</p>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                        {t(b.scheduleBn || b.schedule, b.schedule)} {b.classTiming ? `· ${b.classTiming}` : ''}
                      </p>
                    </div>
                    <div className="text-right shrink-0 font-mono tabular-nums">
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded-md ${isFull ? 'bg-red-100 dark:bg-red-950/50 text-red-600 dark:text-red-400' : 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400'}`}>
                        {isFull ? 'FULL' : `${occ}/${cap || '∞'} seats`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Server-Computed Pricing Breakdown */}
        <div className="bg-neutral-50 dark:bg-neutral-800/60 rounded-2xl p-4 border border-neutral-200 dark:border-neutral-700 space-y-2 text-xs">
          {loadingQuote ? (
            <div className="py-4 flex items-center justify-center gap-2 text-neutral-500">
              <Loader2 className="w-4 h-4 animate-spin text-[#FF9933]" />
              <span>{t('সার্ভার থেকে মূল্য যাচাই হচ্ছে...', 'Calculating verified price...')}</span>
            </div>
          ) : quoteError ? (
            <p className="text-xs text-red-600 font-semibold">{quoteError}</p>
          ) : (
            <>
              <div className="flex justify-between text-neutral-600 dark:text-neutral-300 tabular-nums">
                <span>{t('মূল কোর্স ফি:', 'Base Course Fee:')}</span>
                <span className={launchDiscount > 0 ? 'line-through' : 'font-bold'}>₹{basePrice}</span>
              </div>
              {launchDiscount > 0 && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400 font-semibold tabular-nums">
                  <span>{t('প্রাথমিক বিশেষ ছাড়:', 'Launch Offer Discount:')}</span>
                  <span>-₹{launchDiscount}</span>
                </div>
              )}
              {(quote?.enrollmentFee ?? 0) > 0 && (
                <div className="flex justify-between text-neutral-600 dark:text-neutral-300 tabular-nums">
                  <span>{t('রেজিস্ট্রেশন / এনরোলমেন্ট ফি:', 'Enrollment Fee:')}</span>
                  <span>+₹{quote?.enrollmentFee}</span>
                </div>
              )}
              {(quote?.discountAmount ?? 0) > 0 && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400 font-bold tabular-nums">
                  <span>{t(`কুপন ছাড় (${quote?.couponCode}):`, `Coupon (${quote?.couponCode}):`)}</span>
                  <span>-₹{quote?.discountAmount}</span>
                </div>
              )}
              {(quote?.taxAmount ?? 0) > 0 && (
                <div className="flex justify-between text-neutral-600 dark:text-neutral-300 tabular-nums">
                  <span>
                    {quote?.taxName || 'GST'} ({quote?.taxPercent}%{quote?.taxInclusive ? ' incl.' : ''}):
                  </span>
                  <span>{quote?.taxInclusive ? `₹${quote?.taxAmount} (incl.)` : `+₹${quote?.taxAmount}`}</span>
                </div>
              )}
              {(quote?.platformFee ?? 0) > 0 && (
                <div className="flex justify-between text-neutral-600 dark:text-neutral-300 tabular-nums">
                  <span>{t('প্ল্যাটফর্ম ফি:', 'Platform Fee:')}</span>
                  <span>+₹{quote?.platformFee}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-black text-neutral-900 dark:text-white pt-2 border-t border-neutral-200 dark:border-neutral-700 tabular-nums">
                <span>{t('মোট প্রদেয় অর্থ (Net Payable):', 'Net Payable:')}</span>
                <span className="text-xl text-[#FF9933]">
                  {finalAmount === 0 ? t('ফ্রি (₹0)', 'FREE (₹0)') : `₹${finalAmount}`}
                </span>
              </div>
              {quote?.accessDurationDays && (
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 pt-1">
                  {t(`অ্যাক্সেস মেয়াদ: ${quote.accessDurationDays} দিন`, `Access Validity: ${quote.accessDurationDays} days`)}
                </p>
              )}
            </>
          )}
        </div>

        {/* Already Enrolled or Batch Full Guards */}
        {quote?.alreadyEnrolled ? (
          <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 space-y-2">
            <p className="font-black flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>{t('আপনি ইতিমধ্যেই এই কোর্স/ব্যাচে এনরোল করা আছেন!', 'You are already actively enrolled!')}</span>
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs"
            >
              {t('ড্যাশবোর্ডে ক্লাস দেখুন', 'Go to Learning Dashboard')}
            </button>
          </div>
        ) : quote?.batchFull ? (
          <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 space-y-3">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-black">{t('নির্বাচিত ব্যাচের সকল আসন পূর্ণ হয়ে গেছে', 'Selected Batch is Full')}</p>
                <p className="text-[11px] opacity-90">
                  {t(
                    'আপনি চাইলে ব্যাচ ওয়েটলিস্টে নাম নথিভুক্ত করতে পারেন অথবা অন্য কোনো উপলব্ধ ব্যাচ বেছে নিতে পারেন।',
                    'Join the batch waitlist to be notified automatically when a seat opens or when Admin expands capacity.'
                  )}
                </p>
              </div>
            </div>
            {submitError && <p className="text-red-600 font-bold">{submitError}</p>}
            <button
              type="button"
              disabled={joiningWaitlist}
              onClick={handleJoinWaitlist}
              className="w-full py-2.5 rounded-xl bg-[#FF9933] text-black font-black text-xs hover:bg-[#ffaa55] disabled:opacity-50"
            >
              {joiningWaitlist ? t('অপেক্ষা করুন...', 'Joining Waitlist...') : t('ব্যাচ ওয়েটলিস্টে যোগ দিন', 'Join Batch Waitlist')}
            </button>
          </div>
        ) : (
          <>
            {/* Coupon Code Input */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#FF9933]" />
                <span>{t('ডিসকাউন্ট কুপন আছে? (যেমন: FORWARD50)', 'Have a Coupon Code? (Try: FORWARD50)')}</span>
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={e => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="FORWARD50"
                  disabled={Boolean(appliedCoupon)}
                  className="flex-1 px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-xs uppercase font-mono focus:outline-none focus:border-[#FF9933] disabled:opacity-50"
                />
                {appliedCoupon ? (
                  <button
                    type="button"
                    onClick={handleRemoveCoupon}
                    className="px-4 py-2 bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-white font-bold text-xs rounded-xl"
                  >
                    {t('সরান', 'Remove')}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="px-4 py-2 bg-neutral-900 dark:bg-neutral-700 text-white font-bold text-xs rounded-xl hover:bg-black"
                  >
                    {t('প্রয়োগ করুন', 'Apply')}
                  </button>
                )}
              </div>
              {couponError && <p className="text-xs text-red-600 dark:text-red-400 font-semibold">{couponError}</p>}
              {couponSuccessMsg && <p className="text-xs text-emerald-700 dark:text-emerald-400 font-bold">{couponSuccessMsg}</p>}
            </div>

            {/* Payment Methods Selection (skip if free ₹0) */}
            {finalAmount > 0 && (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  {t('পেমেন্ট মাধ্যম নির্বাচন করুন:', 'Select Payment Option:')}
                </label>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('upi')}
                    className={`p-3 rounded-xl border font-bold flex items-center gap-2 transition-all ${
                      paymentMethod === 'upi'
                        ? 'border-[#FF9933] bg-orange-50/50 dark:bg-orange-950/20 text-neutral-900 dark:text-white'
                        : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
                    }`}
                  >
                    <QrCode className="w-4 h-4 text-[#FF9933] shrink-0" />
                    <span className="truncate">UPI / QR / GPay</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card')}
                    className={`p-3 rounded-xl border font-bold flex items-center gap-2 transition-all ${
                      paymentMethod === 'card'
                        ? 'border-[#FF9933] bg-orange-50/50 dark:bg-orange-950/20 text-neutral-900 dark:text-white'
                        : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
                    }`}
                  >
                    <CreditCard className="w-4 h-4 text-[#FF9933] shrink-0" />
                    <span className="truncate">Card / Debit</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('netbanking')}
                    className={`p-3 rounded-xl border font-bold flex items-center gap-2 transition-all ${
                      paymentMethod === 'netbanking'
                        ? 'border-[#FF9933] bg-orange-50/50 dark:bg-orange-950/20 text-neutral-900 dark:text-white'
                        : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
                    }`}
                  >
                    <Building2 className="w-4 h-4 text-[#FF9933] shrink-0" />
                    <span className="truncate">Net Banking</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cash')}
                    className={`p-3 rounded-xl border font-bold flex items-center gap-2 transition-all ${
                      paymentMethod === 'cash'
                        ? 'border-[#FF9933] bg-orange-50/50 dark:bg-orange-950/20 text-neutral-900 dark:text-white'
                        : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
                    }`}
                  >
                    <Phone className="w-4 h-4 text-[#FF9933] shrink-0" />
                    <span className="truncate">Contai Center</span>
                  </button>
                </div>

                {!quote?.gatewayConfigured && (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-200 flex items-start gap-2">
                    <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <span>
                      {t(
                        'গেটওয়ে কী সেট না থাকায় অর্ডারটি পেন্ডিং হিসেবে রেকর্ড হবে; অ্যাডমিন বা ওয়েব হুক যাচাইয়ের পর এনরোলমেন্ট সক্রিয় হবে।',
                        'Payment gateway secrets are not connected in env yet — order will be created as Pending Verification until verified via signed webhook or Finance Admin.'
                      )}
                    </span>
                  </div>
                )}

                {paymentMethod === 'upi' && (
                  <div className="bg-neutral-50 dark:bg-neutral-800/60 rounded-2xl p-3.5 border border-neutral-200 dark:border-neutral-700 text-center space-y-1.5">
                    <p className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-300">
                      {t('অফিশিয়াল ইউপিআই / হেল্পলাইন', 'Official Center UPI / Desk Reference')}
                    </p>
                    <p className="text-xs font-mono font-bold text-neutral-900 dark:text-white">
                      physicsforward@upi · +91 8972263462
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Terms Agreement */}
            <label className="flex items-start gap-2 text-[11px] text-neutral-600 dark:text-neutral-300 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={e => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 accent-[#FF9933]"
              />
              <span>
                {t(
                  'আমি PHYSICS FORWARD-এর এনরোলমেন্ট ও রিফান্ড নীতিমালায় সম্মত এবং প্রদত্ত মূল্যের বিবরণ যাচাই করেছি।',
                  'I agree to the PHYSICS FORWARD enrollment terms and refund-access policy.'
                )}
              </span>
            </label>

            {/* Submit / Order Button */}
            <div className="pt-1 space-y-2">
              {submitError && (
                <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-semibold">
                  {submitError}
                </div>
              )}
              <button
                type="button"
                disabled={isProcessing || loadingQuote || Boolean(quoteError)}
                onClick={handleProcessPayment}
                className="w-full py-3.5 bg-[#FF9933] text-black font-black text-sm rounded-xl hover:bg-[#ffaa55] transition-all shadow-md shadow-orange-500/20 flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <span>
                  {isProcessing
                    ? t('অর্ডার প্রসেস হচ্ছে...', 'Submitting Order...')
                    : finalAmount === 0
                    ? t('ফ্রি এনরোলমেন্ট নিশ্চিত করুন', 'Confirm Free Enrollment (₹0)')
                    : t(`অর্ডার তৈরি করুন (₹${finalAmount})`, `Create Checkout Order (₹${finalAmount})`)}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <p className="text-center text-[11px] text-neutral-500 dark:text-neutral-400 flex items-center justify-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  {t(
                    'সার্ভার-নিয়ন্ত্রিত মূল্য ও ইনভয়েস লেজার',
                    'Server-computed pricing & tamper-proof order ledger'
                  )}
                </span>
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
