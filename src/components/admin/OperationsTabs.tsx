import React, { useState, useEffect } from 'react';
import {
  User,
  UserRole,
  AccountStatus,
  PaymentOrder,
  Coupon,
  AuditLog,
  Program,
  Course,
  Batch,
  Board,
  ClassLevel,
  AppSettings
} from '../../types';
import { api, getAuthToken } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { CriticalConfirmModal, CriticalConfirmConfig } from './CriticalConfirmModal';
import {
  ShieldCheck,
  Plus,
  Trash2,
  Edit2,
  CreditCard,
  RotateCcw,
  Tag,
  CheckCircle2,
  Bell,
  Search,
  Activity,
  AlertTriangle,
  Download
} from 'lucide-react';

// =========================================================================
// 1. ADMINS & RBAC PERMISSIONS TAB
// =========================================================================
const AVAILABLE_PERMISSIONS = [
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
];

const ROLE_DEFAULT_PERMS: Record<string, string[]> = {
  super_admin: [...AVAILABLE_PERMISSIONS],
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
    'announcements.manage',
    'toolkit.view',
    'toolkit.manage',
    'toolkit.publish',
    'toolkit.review',
    'website.view'
  ],
  finance_admin: ['financial_reports', 'refund_orders', 'notifications.view', 'notification_analytics.view'],
  content_manager: [
    'content_manage',
    'academic_structure',
    'cms_publish',
    'notifications.view',
    'notifications.create',
    'notifications.edit',
    'notifications.publish',
    'notification_templates.manage',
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
  support_staff: ['student_database', 'support_enquiries', 'notifications.view', 'toolkit.view']
};

const ADMIN_ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: 'super_admin', label: 'Super Admin (Full Control)' },
  { value: 'admin', label: 'Platform Admin' },
  { value: 'academic_admin', label: 'Academic Admin' },
  { value: 'finance_admin', label: 'Finance Admin' },
  { value: 'content_manager', label: 'Content Manager' },
  { value: 'support_staff', label: 'Support Staff' }
];

export const AdminsTab: React.FC = () => {
  const { t, lang } = useLanguage();
  const { authReady, isAuthenticated, user, hasPermission } = useAuth();
  const canViewAdmins = hasPermission('security_config');
  const [admins, setAdmins] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState<User | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('8972263462');
  const [role, setRole] = useState<UserRole>('academic_admin');
  const [accountStatus, setAccountStatus] = useState<AccountStatus>('active');
  const [password, setPassword] = useState('');
  const [permissions, setPermissions] = useState<string[]>(['content_manage', 'academic_structure']);
  const [criticalConfirm, setCriticalConfirm] = useState<CriticalConfirmConfig | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const loadAdmins = async () => {
    if (!authReady) return;
    if (!isAuthenticated || !getAuthToken() || !canViewAdmins) {
      setAdmins([]);
      setLoadError(
        !isAuthenticated || !getAuthToken()
          ? t('অ্যাডমিন তালিকা দেখতে অনুগ্রহ করে সাইন ইন করুন।', 'Please sign in to view administrator accounts.')
          : t('এই বিভাগে প্রবেশের অনুমতি নেই।', 'Security configuration permission is required to view administrators.')
      );
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setLoadError(null);
      const data = await api.getAdmins();
      setAdmins(data || []);
    } catch (err) {
      const apiErr = err as Error & { status?: number };
      if (apiErr?.status === 401 || apiErr?.status === 403) {
        setAdmins([]);
      }
      setLoadError(apiErr?.message || 'Failed to load administrators.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authReady) return;
    loadAdmins();
  }, [authReady, isAuthenticated, user?.id, canViewAdmins]);

  const openCreate = () => {
    setEditingAdmin(null);
    setName('');
    setEmail('');
    setPhone('8972263462');
    setRole('academic_admin');
    setAccountStatus('active');
    setPassword('');
    setPermissions(ROLE_DEFAULT_PERMS.academic_admin);
    setShowModal(true);
  };

  const openEdit = (adm: User) => {
    setEditingAdmin(adm);
    setName(adm.name);
    setEmail(adm.email);
    setPhone(adm.phone);
    setRole(adm.role);
    setAccountStatus(adm.accountStatus || (adm.active ? 'active' : 'suspended'));
    setPassword('');
    setPermissions(adm.permissions || ROLE_DEFAULT_PERMS[adm.role] || []);
    setShowModal(true);
  };

  const togglePerm = (perm: string) => {
    setPermissions(prev => (prev.includes(perm) ? prev.filter(p => p !== perm) : [...prev, perm]));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const updated = await api.saveAdmin({
        id: editingAdmin?.id,
        name,
        email,
        phone,
        role,
        accountStatus,
        active: accountStatus === 'active',
        permissions,
        ...(password ? { password } : {})
      });
      setAdmins(updated);
      setShowModal(false);
      showToast(t('অ্যাডমিন অ্যাকাউন্ট সংরক্ষিত হয়েছে!', 'Admin account saved successfully!'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save admin');
    }
  };

  const requestDeleteAdmin = (adm: User) => {
    setCriticalConfirm({
      title: t('অ্যাডমিন অ্যাকাউন্ট অপসারণ', 'Remove Administrator Account'),
      description: t(
        `আপনি কি নিশ্চিতভাবে অ্যাডমিন "${adm.name}" (${adm.role.replace('_', ' ')})-কে সিস্টেম থেকে মুছে ফেলতে চান?`,
        `Are you sure you want to permanently remove administrator "${adm.name}" (${adm.role.replace('_', ' ')})?`
      ),
      confirmLabel: t('স্থায়ীভাবে মুছুন', 'Delete Admin'),
      dangerTone: 'danger',
      requireReauth: true,
      onConfirm: async () => {
        const updated = await api.deleteAdmin(adm.id);
        setAdmins(updated);
        showToast(t('অ্যাডমিন সরানো হয়েছে।', 'Admin removed.'));
      }
    });
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-neutral-900 text-white text-xs font-bold shadow-xl border border-neutral-700 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#FF9933]" />
          <span>{toast}</span>
        </div>
      )}

      <div className="bg-white dark:bg-neutral-900 p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-black text-neutral-900 dark:text-white">
            {t('অ্যাডমিন রোল ও RBAC পারমিশন ম্যানেজমেন্ট', 'Admins, Roles & Granular Permissions (RBAC)')}
          </h3>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            {t(
              'সুপার অ্যাডমিন, একাডেমিক, ফিন্যান্স, কনটেন্ট ম্যানেজার ও সাপোর্ট স্টাফদের অ্যাক্সেস নিয়ন্ত্রণ করুন',
              'Manage Super Admin, Academic Admin, Finance Admin, Content Manager, and Support Staff roles.'
            )}
          </p>
        </div>

        <button
          onClick={openCreate}
          className="px-4 py-2.5 bg-[#FF9933] text-black font-extrabold text-xs rounded-xl hover:bg-[#ffaa55] flex items-center gap-1.5 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{t('নতুন অ্যাডমিন যুক্ত করুন', 'Add Admin Role')}</span>
        </button>
      </div>

      {loading ? (
        <div className="p-8 text-center text-xs text-neutral-400">Loading administrators...</div>
      ) : loadError ? (
        <div className="bg-white dark:bg-neutral-900 p-6 rounded-2xl border border-amber-200 dark:border-amber-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300 font-semibold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => loadAdmins()}
            className="px-3 py-1.5 rounded-lg bg-[#FF9933] text-black font-bold hover:bg-[#ffaa55] shrink-0"
          >
            {t('পুনরায় চেষ্টা করুন', 'Retry')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {admins.map(adm => (
            <div
              key={adm.id}
              className="bg-white dark:bg-neutral-900 p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-neutral-900 dark:bg-[#FF9933] text-[#FF9933] dark:text-black font-black flex items-center justify-center">
                    {adm.name.charAt(0)}
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-neutral-900 dark:text-white">{adm.name}</h4>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">{adm.email}</p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <span className="inline-block px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-900/40 text-amber-900 dark:text-amber-300 text-[10px] font-bold uppercase">
                        {adm.role.replace('_', ' ')}
                      </span>
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          adm.active && adm.accountStatus !== 'suspended'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                            : 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300'
                        }`}
                      >
                        {(adm.accountStatus || (adm.active ? 'active' : 'suspended')).replace('_', ' ')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => openEdit(adm)}
                    className="p-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300"
                    title="Edit"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  {adm.id !== 'user-suman' && (
                    <button
                      onClick={() => requestDeleteAdmin(adm)}
                      className="p-1.5 rounded-lg bg-red-50 dark:bg-red-950/30 text-red-600"
                      title={t('সরান', 'Remove')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-neutral-100 dark:border-neutral-800">
                {(adm.permissions || []).map(p => (
                  <span
                    key={p}
                    className="text-[10px] px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-mono"
                  >
                    {p}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-lg w-full p-6 border border-neutral-200 dark:border-neutral-800 shadow-2xl space-y-4">
            <h4 className="font-bold text-base text-neutral-900 dark:text-white">
              {editingAdmin ? t('অ্যাডমিন সম্পাদনা', 'Edit Admin Role') : t('নতুন অ্যাডমিন তৈরি', 'Create Admin User')}
            </h4>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">Admin Role *</label>
                  <select
                    value={role}
                    onChange={e => {
                      const nextRole = e.target.value as UserRole;
                      setRole(nextRole);
                      if (!editingAdmin && ROLE_DEFAULT_PERMS[nextRole]) {
                        setPermissions(ROLE_DEFAULT_PERMS[nextRole]);
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white font-semibold"
                  >
                    {ADMIN_ROLE_OPTIONS.map(opt => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                    Account Status
                  </label>
                  <select
                    value={accountStatus}
                    onChange={e => setAccountStatus(e.target.value as AccountStatus)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white font-semibold"
                  >
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                    <option value="disabled">Disabled</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                  Password {editingAdmin ? '(leave blank to keep)' : '(optional)'}
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Minimum 6 chars (auto-generated if blank)"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
                />
              </div>

              <div>
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1.5">
                  Granular Permissions
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {AVAILABLE_PERMISSIONS.map(perm => (
                    <label
                      key={perm}
                      className="flex items-center gap-2 p-2 rounded-lg border border-neutral-200 dark:border-neutral-700 cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-800"
                    >
                      <input
                        type="checkbox"
                        checked={permissions.includes(perm)}
                        onChange={() => togglePerm(perm)}
                        className="accent-[#FF9933]"
                      />
                      <span className="font-mono text-[11px] text-neutral-800 dark:text-neutral-200">{perm}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-neutral-100 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 font-semibold"
                >
                  Cancel
                </button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#FF9933] text-black font-extrabold">
                  Save Admin
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <CriticalConfirmModal config={criticalConfirm} lang={lang} onClose={() => setCriticalConfirm(null)} />
    </div>
  );
};

// =========================================================================
// 2. PAYMENTS, ORDERS, COUPONS & REFUNDS TAB
// =========================================================================
interface PaymentsTabProps {
  orders: PaymentOrder[];
  onRefreshData?: () => void;
}

export const PaymentsTab: React.FC<PaymentsTabProps> = ({ orders = [], onRefreshData }) => {
  const { t, lang } = useLanguage();
  const { authReady, isAuthenticated, user, hasPermission } = useAuth();
  const canReadCoupons = hasPermission('financial_reports');
  const [statusFilter, setStatusFilter] = useState<'all' | PaymentOrder['status']>('all');
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [refundOrderTarget, setRefundOrderTarget] = useState<PaymentOrder | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [criticalConfirm, setCriticalConfirm] = useState<CriticalConfirmConfig | null>(null);
  const [newCode, setNewCode] = useState('');
  const [newDiscount, setNewDiscount] = useState('25');
  const [newMaxDiscount, setNewMaxDiscount] = useState('500');
  const [newDesc, setNewDesc] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    api.getSettings().then(s => setSettings(s)).catch(() => {});
    if (!authReady || !isAuthenticated || !getAuthToken() || !canReadCoupons) return;
    api.getCoupons().then(c => setCoupons(c || [])).catch(() => {});
  }, [authReady, isAuthenticated, user?.id, canReadCoupons]);

  const filteredOrders = orders.filter(o => statusFilter === 'all' || o.status === statusFilter);
  const totalCollected = orders
    .filter(o => o.status === 'completed')
    .reduce((acc, cur) => acc + cur.amount, 0);
  const totalRefunded = orders
    .filter(o => o.status === 'refunded')
    .reduce((acc, cur) => acc + cur.amount, 0);

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode.trim()) return;
    try {
      const updated = await api.saveCoupon({
        code: newCode.trim().toUpperCase(),
        discountPercent: parseInt(newDiscount, 10) || 10,
        maxDiscount: parseInt(newMaxDiscount, 10) || 500,
        validUntil: '2026-12-31',
        active: true,
        description: newDesc || 'Admin created promotional coupon'
      });
      setCoupons(updated);
      setNewCode('');
      setNewDesc('');
      showToast(t('কুপন সংরক্ষিত হয়েছে!', 'Coupon saved!'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Coupon save error');
    }
  };

  const handleToggleCoupon = async (c: Coupon) => {
    try {
      const updated = await api.saveCoupon({ ...c, active: !c.active });
      setCoupons(updated);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update coupon');
    }
  };

  const handleDeleteCoupon = async (code: string) => {
    try {
      const updated = await api.deleteCoupon(code);
      setCoupons(updated);
      showToast(t('কুপন মুছে ফেলা হয়েছে।', 'Coupon deleted.'));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete coupon');
    }
  };

  const handleConfirmRefund = (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundOrderTarget) return;
    const orderToRefund = refundOrderTarget;
    const reasonText = refundReason.trim() || 'Admin approved refund';
    setRefundOrderTarget(null);
    setCriticalConfirm({
      title: t(`রিফান্ড অনুমোদন: ${orderToRefund.invoiceNumber}`, `Authorize Refund: ${orderToRefund.invoiceNumber}`),
      description: t(
        `₹${orderToRefund.amount} রিফান্ড অনুমোদন করলে শিক্ষার্থী "${orderToRefund.studentName}"-এর কোর্স এনরোলমেন্ট বাতিল হবে। আপনার অ্যাডমিন পাসওয়ার্ড দিয়ে অনুমোদন করুন।`,
        `Refunding ₹${orderToRefund.amount} to "${orderToRefund.studentName}" will mark the order refunded and revoke course enrollment. Confirm with your admin password.`
      ),
      confirmLabel: t('রিফান্ড সম্পন্ন করুন', 'Confirm Refund'),
      dangerTone: 'danger',
      requireReauth: true,
      onConfirm: async () => {
        await api.refundOrder(orderToRefund.id, reasonText);
        setRefundReason('');
        onRefreshData?.();
        showToast(t('রিফান্ড সম্পন্ন এবং কোর্স অ্যাক্সেস প্রত্যাহার করা হয়েছে।', 'Order refunded and enrollment revoked.'));
      }
    });
  };

  const handleVerifyOrder = async (order: PaymentOrder) => {
    try {
      await api.verifyOrder(order.id);
      onRefreshData?.();
      showToast(t(`অর্ডার ${order.invoiceNumber} যাচাই ও এনরোলমেন্ট সক্রিয় হয়েছে।`, `Order ${order.invoiceNumber} verified & student enrolled.`));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Order verification failed');
    }
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-neutral-900 text-white text-xs font-bold shadow-xl border border-neutral-700 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#FF9933]" />
          <span>{toast}</span>
        </div>
      )}

      {/* Metrics & External Gateway Config Status */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-neutral-900 p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800">
          <p className="text-xs font-bold text-neutral-500">NET REVENUE (COMPLETED)</p>
          <p className="text-2xl font-black text-emerald-600 mt-1">₹{totalCollected.toLocaleString()}</p>
        </div>
        <div className="bg-white dark:bg-neutral-900 p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800">
          <p className="text-xs font-bold text-neutral-500">REFUNDED AMOUNT</p>
          <p className="text-2xl font-black text-red-600 mt-1">₹{totalRefunded.toLocaleString()}</p>
        </div>
        <div className="bg-white dark:bg-neutral-900 p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-1.5 text-xs">
          <p className="font-bold text-neutral-900 dark:text-white flex items-center gap-1.5">
            <CreditCard className="w-4 h-4 text-[#FF9933]" />
            <span>Gateway & SMTP Env Status</span>
          </p>
          <div className="flex flex-wrap gap-2 text-[11px]">
            <span className={`px-2 py-0.5 rounded font-mono ${settings?.paymentConfigStatus?.gatewayConfigured ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
              PAYMENT_GATEWAY_KEY_ID: {settings?.paymentConfigStatus?.gatewayConfigured ? 'Set' : 'Test Mode'}
            </span>
            <span className={`px-2 py-0.5 rounded font-mono ${settings?.paymentConfigStatus?.smtpConfigured ? 'bg-emerald-100 text-emerald-800' : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'}`}>
              SMTP_HOST: {settings?.paymentConfigStatus?.smtpConfigured ? 'Configured' : 'Unset'}
            </span>
          </div>
          <p className="text-[10px] text-neutral-400">
            Raw card numbers and CVVs are never accepted or stored by PHYSICS FORWARD servers.
          </p>
        </div>
      </div>

      {/* Coupons Management */}
      <div className="bg-white dark:bg-neutral-900 p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-4">
        <h4 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2">
          <Tag className="w-4 h-4 text-[#FF9933]" />
          <span>{t('ডিসকাউন্ট কুপন ও প্রোমো কোড', 'Discount Coupons & Promo Codes')}</span>
        </h4>

        <form onSubmit={handleSaveCoupon} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 text-xs">
          <input
            type="text"
            required
            placeholder="Code (e.g. PHYSICS25)"
            value={newCode}
            onChange={e => setNewCode(e.target.value)}
            className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-mono uppercase"
          />
          <input
            type="number"
            placeholder="% Discount"
            value={newDiscount}
            onChange={e => setNewDiscount(e.target.value)}
            className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800"
          />
          <input
            type="number"
            placeholder="Max ₹ Discount"
            value={newMaxDiscount}
            onChange={e => setNewMaxDiscount(e.target.value)}
            className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800"
          />
          <input
            type="text"
            placeholder="Description"
            value={newDesc}
            onChange={e => setNewDesc(e.target.value)}
            className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800"
          />
          <button type="submit" className="px-4 py-2 rounded-xl bg-[#FF9933] text-black font-extrabold hover:bg-[#ffaa55]">
            {t('কুপন তৈরি', 'Save Coupon')}
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {coupons.map(c => (
            <div
              key={c.code}
              className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/50 flex items-center justify-between gap-2 text-xs"
            >
              <div>
                <p className="font-mono font-black text-neutral-900 dark:text-white">
                  {c.code} <span className="text-[#FF9933]">({c.discountPercent}% OFF)</span>
                </p>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Max ₹{c.maxDiscount} · {c.description}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => handleToggleCoupon(c)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                    c.active ? 'bg-emerald-100 text-emerald-800' : 'bg-neutral-200 text-neutral-600'
                  }`}
                >
                  {c.active ? 'Active' : 'Paused'}
                </button>
                <button
                  onClick={() => handleDeleteCoupon(c.code)}
                  className="p-1 text-red-500 hover:bg-red-50 rounded"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Orders Ledger & Refund Actions */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
        <div className="p-4 border-b border-neutral-100 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3">
          <h4 className="font-bold text-sm text-neutral-900 dark:text-white">
            {t('সকল কোর্স অর্ডার ও রিফান্ড লেজার', 'Orders & Refund Ledger')} ({filteredOrders.length})
          </h4>
          <div className="flex gap-1.5 text-xs font-bold">
            {(['all', 'completed', 'pending', 'failed', 'refunded'] as const).map(st => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-lg capitalize ${
                  statusFilter === st
                    ? 'bg-[#FF9933] text-black'
                    : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
          {filteredOrders.map(ord => (
            <div key={ord.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-neutral-900 dark:text-white">{ord.studentName}</span>
                  <span className="font-mono text-[11px] text-neutral-400">{ord.invoiceNumber}</span>
                  <span
                    className={`px-2 py-0.5 rounded font-bold text-[10px] uppercase ${
                      ord.status === 'completed'
                        ? 'bg-emerald-100 text-emerald-800'
                        : ord.status === 'refunded'
                        ? 'bg-red-100 text-red-800'
                        : ord.status === 'failed'
                        ? 'bg-red-50 text-red-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {ord.status}
                  </span>
                </div>
                <p className="text-neutral-600 dark:text-neutral-400">{ord.courseTitle}</p>
                <p className="text-[11px] text-neutral-400 font-mono">
                  {ord.transactionId} · {ord.paymentMethod} · {ord.createdAt.split('T')[0]}
                </p>
                {ord.refundReason && (
                  <p className="text-[11px] text-red-500">Refund Reason: {ord.refundReason}</p>
                )}
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="text-right">
                  <p className="font-black text-base text-neutral-900 dark:text-white">₹{ord.amount}</p>
                  {ord.discountAmount > 0 && (
                    <p className="text-[10px] text-emerald-600">Coupon {ord.couponCode} (-₹{ord.discountAmount})</p>
                  )}
                </div>
                {ord.status === 'pending' && (
                  <button
                    onClick={() => handleVerifyOrder(ord)}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{t('যাচাই ও সক্রিয় করুন', 'Verify & Activate')}</span>
                  </button>
                )}
                {ord.status === 'completed' && (
                  <button
                    onClick={() => {
                      setRefundOrderTarget(ord);
                      setRefundReason('');
                    }}
                    className="px-3 py-1.5 rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 font-bold hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{t('রিফান্ড', 'Refund')}</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {refundOrderTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-md w-full p-6 border border-neutral-200 dark:border-neutral-800 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center gap-2 text-red-600 font-bold text-sm">
              <AlertTriangle className="w-5 h-5" />
              <span>Issue Refund for {refundOrderTarget.invoiceNumber}</span>
            </div>
            <p className="text-neutral-600 dark:text-neutral-300">
              Refunding <strong>₹{refundOrderTarget.amount}</strong> to <strong>{refundOrderTarget.studentName}</strong> will update the order status to <span className="font-mono">refunded</span>, revoke enrollment for this course, and log an audit entry.
            </p>
            <form onSubmit={handleConfirmRefund} className="space-y-3">
              <textarea
                required
                rows={2}
                placeholder="Reason for refund (e.g. Duplicate payment / Withdrawal within 7 days)..."
                value={refundReason}
                onChange={e => setRefundReason(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRefundOrderTarget(null)}
                  className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 font-semibold"
                >
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-red-600 text-white font-bold">
                  Confirm Refund
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <CriticalConfirmModal config={criticalConfirm} lang={lang} onClose={() => setCriticalConfirm(null)} />
    </div>
  );
};

// =========================================================================
// 3. TARGETED NOTIFICATIONS + SYSTEM AUDIT LOGS TAB
// =========================================================================
type AuditCategoryFilter = 'all' | 'AUTH' | 'ACADEMIC' | 'FINANCE' | 'CMS' | 'SECURITY';

function inferAuditCategory(log: AuditLog): AuditCategoryFilter {
  const act = (log.action || '').toUpperCase();
  const ent = (log.entity || '').toUpperCase();
  if (act.includes('LOGIN') || act.includes('LOGOUT') || act.includes('PASSWORD') || act.includes('REGISTER')) return 'AUTH';
  if (act.includes('REAUTH') || act.includes('SESSION') || act.includes('PERMISSION') || act.includes('ADMIN') || act.includes('USER_STATUS') || log.status === 'denied') return 'SECURITY';
  if (act.includes('ORDER') || act.includes('REFUND') || act.includes('COUPON') || ent.includes('PAYMENT') || ent.includes('COUPON')) return 'FINANCE';
  if (act.includes('CMS') || act.includes('SETTINGS') || act.includes('SOCIAL')) return 'CMS';
  return 'ACADEMIC';
}

export const AuditLogsTab: React.FC = () => {
  const { t } = useLanguage();
  const { authReady, isAuthenticated, user, hasPermission } = useAuth();
  const canReadAuditLogs = hasPermission('security_config') || hasPermission('financial_reports');
  const canReadIntegrations = hasPermission('security_config') || hasPermission('system_settings');
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [readiness, setReadiness] = useState<{
    items: {
      key: string;
      name: string;
      category: string;
      configured: boolean;
      mode: 'live' | 'foundation_local' | 'unconfigured';
      requiredEnvVars: string[];
      notes: string;
    }[];
    securityNotice: string;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'success' | 'denied' | 'failed'>('all');
  const [categoryFilter, setCategoryFilter] = useState<AuditCategoryFilter>('all');
  const [roleFilter, setRoleFilter] = useState<string>('all');

  useEffect(() => {
    if (!authReady || !isAuthenticated || !getAuthToken()) return;
    if (canReadAuditLogs) {
      api.getAuditLogs().then(data => setLogs(data || [])).catch(() => {});
    }
    if (canReadIntegrations) {
      api.getIntegrationReadiness().then(data => setReadiness(data)).catch(() => {});
    }
  }, [authReady, isAuthenticated, user?.id, canReadAuditLogs, canReadIntegrations]);

  const filtered = logs.filter(l => {
    const matchesStatus = statusFilter === 'all' || (l.status || 'success') === statusFilter;
    const matchesCategory = categoryFilter === 'all' || inferAuditCategory(l) === categoryFilter;
    const matchesRole = roleFilter === 'all' || l.userRole === roleFilter;
    const q = searchQuery.toLowerCase();
    const matchesQ =
      !q ||
      l.action.toLowerCase().includes(q) ||
      l.entity.toLowerCase().includes(q) ||
      l.userName.toLowerCase().includes(q) ||
      l.details.toLowerCase().includes(q);
    return matchesStatus && matchesCategory && matchesRole && matchesQ;
  });

  const handleExportLogs = (format: 'csv' | 'json') => {
    const filename = `physics-forward-audit-logs-${new Date().toISOString().split('T')[0]}.${format}`;
    let content = '';
    let mime = 'application/json';
    if (format === 'json') {
      content = JSON.stringify(filtered, null, 2);
    } else {
      mime = 'text/csv;charset=utf-8;';
      const headers = ['Timestamp', 'User', 'Role', 'Action', 'Entity', 'TargetId', 'Outcome', 'Details', 'IP'];
      const rows = filtered.map(l =>
        [
          l.timestamp,
          l.userName,
          l.userRole,
          l.action,
          l.entity,
          l.targetId || '',
          l.status || 'success',
          l.details,
          l.ipAddress
        ]
          .map(val => `"${String(val).replace(/"/g, '""')}"`)
          .join(',')
      );
      content = [headers.join(','), ...rows].join('\n');
    }
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {readiness && (
        <div className="bg-white dark:bg-neutral-900 p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-black text-sm text-neutral-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#FF9933]" />
                <span>External Service Integration & Security Foundation Matrix</span>
              </h3>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                Single Central Backend API & Authoritative Persistence Layer
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[10px] font-bold text-amber-800 dark:text-amber-300">
              Defense-in-Depth Readiness
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {readiness.items.map(item => (
              <div
                key={item.key}
                className="p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/40 space-y-1.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-neutral-900 dark:text-white">{item.name}</span>
                  <span
                    className={`px-2 py-0.5 rounded font-bold text-[10px] uppercase shrink-0 ${
                      item.mode === 'live'
                        ? 'bg-emerald-100 text-emerald-800'
                        : item.mode === 'foundation_local'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {item.mode === 'unconfigured'
                      ? 'Needs Env Keys'
                      : item.mode === 'foundation_local'
                      ? 'Foundation Active'
                      : 'Live'}
                  </span>
                </div>
                <p className="text-[11px] text-neutral-600 dark:text-neutral-300 leading-snug">{item.notes}</p>
                {item.requiredEnvVars.length > 0 && (
                  <p className="text-[10px] font-mono text-neutral-400">
                    Env: {item.requiredEnvVars.join(', ')}
                  </p>
                )}
              </div>
            ))}
          </div>

          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 bg-neutral-50 dark:bg-neutral-800/60 p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800">
            {readiness.securityNotice}
          </p>
        </div>
      )}

      <div className="bg-white dark:bg-neutral-900 p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-black text-base text-neutral-900 dark:text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#FF9933]" />
            <span>{t('সিস্টেম অডিট লগ ও নিরাপত্তা রেকর্ড', 'System Audit Trail & Security Logs')}</span>
          </h3>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Tracks actor, role, entity, previous/new value summaries, and authorization decisions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search action, entity, actor..."
              className="pl-8 pr-3 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-xs"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value as AuditCategoryFilter)}
            className="px-2.5 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-semibold"
          >
            <option value="all">All Categories</option>
            <option value="AUTH">Auth</option>
            <option value="ACADEMIC">Academic</option>
            <option value="FINANCE">Finance</option>
            <option value="CMS">CMS & Settings</option>
            <option value="SECURITY">Security & RBAC</option>
          </select>
          <select
            value={roleFilter}
            onChange={e => setRoleFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-semibold"
          >
            <option value="all">All Roles</option>
            <option value="super_admin">Super Admin</option>
            <option value="admin">Admin</option>
            <option value="academic_admin">Academic Admin</option>
            <option value="finance_admin">Finance Admin</option>
            <option value="content_manager">Content Manager</option>
            <option value="support_staff">Support Staff</option>
            <option value="teacher">Teacher</option>
            <option value="student">Student</option>
          </select>
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as 'all' | 'success' | 'denied' | 'failed')}
            className="px-2.5 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-semibold"
          >
            <option value="all">All Outcomes</option>
            <option value="success">Success</option>
            <option value="denied">Denied</option>
            <option value="failed">Failed</option>
          </select>
          <button
            type="button"
            onClick={() => handleExportLogs('csv')}
            className="px-2.5 py-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-xs font-bold flex items-center gap-1"
            title="Export filtered audit logs as CSV"
          >
            <Download className="w-3.5 h-3.5 text-[#FF9933]" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => handleExportLogs('json')}
            className="px-2.5 py-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-xs font-bold flex items-center gap-1"
            title="Export filtered audit logs as JSON"
          >
            <Download className="w-3.5 h-3.5 text-[#FF9933]" />
            <span>JSON</span>
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-neutral-50 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 font-bold uppercase text-[10px]">
            <tr>
              <th className="p-3">Time</th>
              <th className="p-3">Actor & Role</th>
              <th className="p-3">Action / Entity</th>
              <th className="p-3">Details / Diff</th>
              <th className="p-3">Outcome</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {filtered.slice(0, 60).map(log => (
              <tr key={log.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/40">
                <td className="p-3 font-mono text-[11px] text-neutral-400 whitespace-nowrap">
                  {new Date(log.timestamp).toLocaleString()}
                </td>
                <td className="p-3">
                  <p className="font-bold text-neutral-900 dark:text-white">{log.userName}</p>
                  <span className="text-[10px] font-mono text-[#FF9933]">{log.userRole}</span>
                </td>
                <td className="p-3">
                  <p className="font-mono font-bold text-neutral-800 dark:text-neutral-200">{log.action}</p>
                  <span className="text-[10px] text-neutral-400">{log.entity}{log.targetId ? ` #${log.targetId}` : ''}</span>
                </td>
                <td className="p-3 text-neutral-600 dark:text-neutral-300 max-w-md">
                  <p>{log.details}</p>
                  {(log.prevValueSummary || log.newValueSummary) && (
                    <p className="text-[10px] font-mono text-neutral-400 mt-0.5">
                      {log.prevValueSummary ? `${log.prevValueSummary} → ` : ''}{log.newValueSummary}
                    </p>
                  )}
                </td>
                <td className="p-3">
                  <span
                    className={`px-2 py-0.5 rounded font-bold text-[10px] uppercase ${
                      log.status === 'denied' || log.status === 'failed'
                        ? 'bg-red-100 text-red-800'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {log.status || 'success'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

interface TargetedNotificationsProps {
  programs: Program[];
  courses: Course[];
  batches: Batch[];
  boards: Board[];
  classes: ClassLevel[];
  announcements: any[];
  onRefreshData?: () => void;
}

export const TargetedNotificationsSection: React.FC<TargetedNotificationsProps> = ({
  programs,
  courses,
  batches,
  boards,
  classes,
  announcements,
  onRefreshData
}) => {
  const { t } = useLanguage();
  const [title, setTitle] = useState('');
  const [titleBn, setTitleBn] = useState('');
  const [message, setMessage] = useState('');
  const [type, setType] = useState<'announcement' | 'live' | 'exam' | 'material'>('announcement');
  const [target, setTarget] = useState<'all' | 'board' | 'class' | 'program' | 'course' | 'batch' | 'individual'>('all');
  const [targetId, setTargetId] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !message) return;
    try {
      await api.sendNotification({
        title,
        titleBn: titleBn || title,
        message,
        messageBn: message,
        type,
        target,
        ...(target !== 'all' && targetId ? { targetId } : {})
      });
      setTitle('');
      setTitleBn('');
      setMessage('');
      setTargetId('');
      setToast(t('নোটিফিকেশন সফলভাবে পাঠানো হয়েছে!', 'Targeted notification dispatched!'));
      setTimeout(() => setToast(null), 3000);
      onRefreshData?.();
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Failed to broadcast');
    }
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div className="p-3 rounded-xl bg-emerald-100 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{toast}</span>
        </div>
      )}

      <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4">
        <h3 className="text-base font-bold text-neutral-900 dark:text-white flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#FF9933]" />
          <span>{t('লক্ষ্যভিত্তিক নোটিফিকেশন ও বিজ্ঞপ্তি প্রচার', 'Targeted Notification & Broadcast Center')}</span>
        </h3>

        <form onSubmit={handleSend} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">Type</label>
              <select
                value={type}
                onChange={e => setType(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800"
              >
                <option value="announcement">General Announcement</option>
                <option value="live">Live Class Alert</option>
                <option value="exam">Exam / Test Alert</option>
                <option value="material">New Material Alert</option>
              </select>
            </div>
            <div>
              <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">Target Audience</label>
              <select
                value={target}
                onChange={e => {
                  setTarget(e.target.value as any);
                  setTargetId('');
                }}
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800"
              >
                <option value="all">All Students & Portals</option>
                <option value="program">Specific Program</option>
                <option value="board">Specific Board</option>
                <option value="class">Specific Class</option>
                <option value="course">Specific Course</option>
                <option value="batch">Specific Batch</option>
                <option value="individual">Individual Student ID</option>
              </select>
            </div>

            {target !== 'all' && (
              <div>
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">Select Target</label>
                {target === 'individual' ? (
                  <input
                    type="text"
                    placeholder="e.g. user-student-rahul"
                    value={targetId}
                    onChange={e => setTargetId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800"
                  />
                ) : (
                  <select
                    value={targetId}
                    onChange={e => setTargetId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800"
                  >
                    <option value="">-- Choose Target --</option>
                    {target === 'program' && programs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                    {target === 'board' && boards.map(b => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
                    {target === 'class' && classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    {target === 'course' && courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                    {target === 'batch' && batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">Title (English) *</label>
              <input
                type="text"
                required
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="Extra Doubt Clearing Session Tomorrow"
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800"
              />
            </div>
            <div>
              <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">Title (Bengali)</label>
              <input
                type="text"
                value={titleBn}
                onChange={e => setTitleBn(e.target.value)}
                placeholder="আগামীকাল সকাল ১০টায় অতিরিক্ত ডাউট ক্লাস"
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">Message Content *</label>
            <textarea
              required
              rows={3}
              value={message}
              onChange={e => setMessage(e.target.value)}
              placeholder="Write detailed notice for Website, Mobile App, and Student Dashboard..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800"
            />
          </div>

          <button type="submit" className="px-6 py-2.5 bg-[#FF9933] text-black font-extrabold rounded-xl hover:bg-[#ffaa55]">
            {t('বিজ্ঞপ্তি প্রকাশ করুন', 'Publish Notification')}
          </button>
        </form>
      </div>

      <div className="space-y-3">
        <h4 className="text-sm font-bold text-neutral-900 dark:text-white">{t('বর্তমান নোটিশসমূহ', 'Published Notifications')}</h4>
        {announcements.map(a => (
          <div key={a.id} className="bg-white dark:bg-neutral-900 p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-bold text-neutral-900 dark:text-white">{a.titleBn || a.title}</span>
                <span className="px-2 py-0.5 rounded bg-orange-50 dark:bg-orange-950 text-[#FF9933] text-[10px] font-bold uppercase">
                  {a.target}{a.targetId ? `: ${a.targetId}` : ''}
                </span>
              </div>
              <span className="text-[10px] text-neutral-400">{String(a.createdAt).split('T')[0]}</span>
            </div>
            <p className="text-neutral-600 dark:text-neutral-300">{a.messageBn || a.message}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
