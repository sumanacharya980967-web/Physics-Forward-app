import React, { useEffect, useState } from 'react';
import { NotificationPreferences, UserDeviceRegistration } from '../../types';
import { api } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { Bell, Lock, Smartphone, ShieldCheck, Trash2, CheckCircle2 } from 'lucide-react';

interface NotificationPreferencesPanelProps {
  compact?: boolean;
  platform?: 'web' | 'android' | 'ios';
  onToast?: (msg: string) => void;
}

export const NotificationPreferencesPanel: React.FC<NotificationPreferencesPanelProps> = ({
  compact = false,
  platform = 'web',
  onToast
}) => {
  const { t } = useLanguage();
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [devices, setDevices] = useState<UserDeviceRegistration[]>([]);
  const [pushConfigured, setPushConfigured] = useState(false);
  const [webPushConfigured, setWebPushConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deviceBusy, setDeviceBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [p, d] = await Promise.all([
        api.getNotificationPreferences(),
        api.getDevices()
      ]);
      setPrefs(p);
      setDevices(d?.devices || []);
      setPushConfigured(Boolean(d?.pushConfigured));
      setWebPushConfigured(Boolean(d?.webPushConfigured));
    } catch {
      // ignore initial offline gracefully
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const notify = (msg: string) => {
    setFeedback(msg);
    onToast?.(msg);
    setTimeout(() => setFeedback(null), 3000);
  };

  const updatePref = async (patch: Partial<NotificationPreferences>) => {
    if (!prefs) return;
    setSaving(true);
    try {
      const updated = await api.updateNotificationPreferences(patch);
      setPrefs(updated);
      notify(t('পছন্দসমূহ সংরক্ষিত হয়েছে!', 'Notification preferences saved!'));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update preferences');
    } finally {
      setSaving(false);
    }
  };

  const handleRegisterCurrentDevice = async () => {
    setDeviceBusy(true);
    try {
      let tokenRef = localStorage.getItem('pf_push_token_ref');
      if (!tokenRef || tokenRef.length < 8) {
        tokenRef = `pf-${platform}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      }
      const resolvedPlatform: 'web' | 'android' | 'ios' =
        platform === 'android' || platform === 'ios' ? platform : 'web';
      const label =
        resolvedPlatform === 'web'
          ? `Web Browser (${navigator.userAgent.includes('Mobile') ? 'Mobile Web' : 'Desktop Web'})`
          : `Physics Forward App (${resolvedPlatform.toUpperCase()})`;
      const res = await api.registerDevice({
        platform: resolvedPlatform,
        pushTokenRef: tokenRef,
        deviceLabel: label,
        appVersion: '1.0.0'
      });
      if (res?.device?.id) {
        localStorage.setItem('pf_registered_device_id', res.device.id);
        localStorage.setItem('pf_push_token_ref', tokenRef);
      }
      await loadData();
      notify(t('এই ডিভাইসটি নিবন্ধিত হয়েছে!', 'Device registered for push tokens!'));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Device registration failed');
    } finally {
      setDeviceBusy(false);
    }
  };

  const handleDeactivateDevice = async (deviceId: string) => {
    setDeviceBusy(true);
    try {
      await api.deactivateDevice(deviceId, 'Removed from preferences');
      if (localStorage.getItem('pf_registered_device_id') === deviceId) {
        localStorage.removeItem('pf_registered_device_id');
      }
      await loadData();
      notify(t('ডিভাইস নিষ্ক্রিয় করা হয়েছে।', 'Device deactivated cleanly.'));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to deactivate device');
    } finally {
      setDeviceBusy(false);
    }
  };

  if (loading && !prefs) {
    return (
      <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 text-xs text-neutral-500">
        {t('নোটিফিকেশন পছন্দসমূহ লোড হচ্ছে...', 'Loading notification preferences...')}
      </div>
    );
  }

  return (
    <div className={`space-y-4 ${compact ? 'text-xs' : 'text-xs'}`}>
      {feedback && (
        <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {prefs && (
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h4 className="font-black text-sm text-neutral-900 dark:text-white flex items-center gap-1.5">
                <Bell className="w-4 h-4 text-[#FF9933]" />
                <span>{t('নোটিফিকেশন পছন্দসমূহ', 'Notification Preferences')}</span>
              </h4>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                {t('ওয়েবসাইট ও মোবাইল অ্যাপে একসাথে প্রযোজ্য', 'Synced automatically across Student Website & Mobile App')}
              </p>
            </div>
            <select
              aria-label="Preferred Notification Language"
              disabled={saving}
              value={prefs.preferredLanguage}
              onChange={e => updatePref({ preferredLanguage: e.target.value as 'auto' | 'bn' | 'en' })}
              className="px-3 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-bold text-xs"
            >
              <option value="auto">Lang: Auto</option>
              <option value="bn">বাংলা (Bengali)</option>
              <option value="en">English</option>
            </select>
          </div>

          <div className={`grid ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'} gap-2.5`}>
            {[
              { key: 'liveClassReminders', label: t('লাইভ ক্লাস রিমাইন্ডার', 'Live Class Reminders') },
              { key: 'assignmentReminders', label: t('অ্যাসাইনমেন্ট নোটিশ ও ডেডলাইন', 'Assignment Alerts & Deadlines') },
              { key: 'examReminders', label: t('পরীক্ষার সময়সূচী ও রিমাইন্ডার', 'Exam Schedule & Reminders') },
              { key: 'results', label: t('রেজাল্ট ও মূল্যায়ন প্রকাশ', 'Published Results & Grading') },
              { key: 'courseUpdates', label: t('নতুন লেসন ও স্টাডি মেটেরিয়ালস', 'Course Lessons & Materials') },
              { key: 'generalAnnouncements', label: t('সাধারণ ঘোষণা', 'General Announcements') },
              { key: 'promotional', label: t('নতুন ব্যাচ ও অফার আপডেট', 'Promotional & Course Offers') }
            ].map(item => {
              const checked = Boolean((prefs as unknown as Record<string, boolean>)[item.key]);
              return (
                <label
                  key={item.key}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200 dark:border-neutral-700 cursor-pointer"
                >
                  <span className="font-semibold text-neutral-800 dark:text-neutral-200">{item.label}</span>
                  <input
                    type="checkbox"
                    disabled={saving}
                    checked={checked}
                    onChange={e => updatePref({ [item.key]: e.target.checked })}
                    className="w-4 h-4 accent-[#FF9933]"
                  />
                </label>
              );
            })}
          </div>

          {/* Mandatory Protection Notice */}
          <div className="p-3 rounded-xl bg-orange-50/70 dark:bg-orange-950/25 border border-orange-200 dark:border-orange-900/50 flex items-start gap-2 text-[11px] text-neutral-700 dark:text-neutral-300">
            <Lock className="w-3.5 h-3.5 text-[#FF9933] shrink-0 mt-0.5" />
            <span>
              {t(
                'পেমেন্ট রসিদ, ইনভয়েস, রিফান্ড, এনরোলমেন্ট ও অ্যাকাউন্ট নিরাপত্তার জরুরি বিজ্ঞপ্তি সর্বদা সক্রিয় থাকে।',
                'Essential Payment, Invoice, Refund, Enrollment & Account Security alerts remain mandatory and cannot be disabled.'
              )}
            </span>
          </div>

          {/* External Channels Status (Honest) */}
          <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
            <p className="text-[11px] font-bold uppercase text-neutral-500">
              {t('চ্যানেল পছন্দ ও প্রোভাইডার অবস্থা', 'Delivery Channel Toggles & Provider Readiness')}
            </p>
            <div className={`grid ${compact ? 'grid-cols-1' : 'grid-cols-2'} gap-2 text-[11px]`}>
              <label className="flex items-center justify-between p-2 rounded-xl border border-neutral-200 dark:border-neutral-800">
                <span>
                  Mobile Push{' '}
                  <em className="not-italic text-[10px] text-neutral-500">
                    ({pushConfigured ? 'Ready' : 'Needs FCM/APNs Keys'})
                  </em>
                </span>
                <input
                  type="checkbox"
                  disabled={saving}
                  checked={prefs.channels.push}
                  onChange={e => updatePref({ channels: { ...prefs.channels, push: e.target.checked } })}
                  className="accent-[#FF9933]"
                />
              </label>
              <label className="flex items-center justify-between p-2 rounded-xl border border-neutral-200 dark:border-neutral-800">
                <span>
                  Email{' '}
                  <em className="not-italic text-[10px] text-neutral-500">
                    (SMTP check on backend)
                  </em>
                </span>
                <input
                  type="checkbox"
                  disabled={saving}
                  checked={prefs.channels.email}
                  onChange={e => updatePref({ channels: { ...prefs.channels, email: e.target.checked } })}
                  className="accent-[#FF9933]"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Registered Push Devices */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h5 className="font-black text-sm text-neutral-900 dark:text-white flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-[#FF9933]" />
              <span>{t('নিবন্ধিত পুশ ডিভাইস', 'Registered Push Devices')} ({devices.filter(d => d.active).length})</span>
            </h5>
            <p className="text-[11px] text-neutral-500">
              {pushConfigured || webPushConfigured
                ? t('পুশ প্রোভাইডার সক্রিয়', 'External push provider active')
                : t(
                    'টোকেন সংরক্ষণ সক্রিয় (FCM/VAPID কী যুক্ত করলে বাহ্যিক পুশ চালু হবে)',
                    'Device registry active; external push delivery requires FCM/VAPID env keys'
                  )}
            </p>
          </div>
          <button
            type="button"
            disabled={deviceBusy}
            onClick={handleRegisterCurrentDevice}
            className="px-3 py-1.5 rounded-xl bg-[#FF9933] text-black font-bold text-xs shrink-0 disabled:opacity-50"
          >
            {t('এই ডিভাইস নিবন্ধন করুন', 'Register This Device')}
          </button>
        </div>

        {devices.length === 0 ? (
          <p className="text-[11px] text-neutral-500">
            {t('এখনো কোনো পুশ ডিভাইস নিবন্ধিত হয়নি।', 'No push device tokens registered yet.')}
          </p>
        ) : (
          <div className="space-y-2">
            {devices.map(d => (
              <div
                key={d.id}
                className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200 dark:border-neutral-700 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-neutral-900 dark:text-white truncate">
                      {d.deviceLabel || d.platform.toUpperCase()}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                        d.active
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : 'bg-neutral-200 text-neutral-600 dark:bg-neutral-700 dark:text-neutral-300'
                      }`}
                    >
                      {d.active ? 'active' : 'inactive'}
                    </span>
                  </div>
                  <p className="text-[10px] text-neutral-500 font-mono truncate">
                    Token: {d.pushTokenMasked || '****'} · {d.platform}
                  </p>
                </div>
                {d.active && (
                  <button
                    type="button"
                    disabled={deviceBusy}
                    onClick={() => handleDeactivateDevice(d.id)}
                    className="px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 font-bold text-[10px] flex items-center gap-1 shrink-0"
                  >
                    <Trash2 className="w-3 h-3" /> Deactivate
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        <div className="flex items-center gap-1.5 text-[10px] text-neutral-500">
          <ShieldCheck className="w-3.5 h-3.5 text-[#FF9933]" />
          <span>{t('লগআউট করলে বর্তমান ডিভাইসের টোকেন স্বয়ংক্রিয়ভাবে নিষ্ক্রিয় হয়ে যায়।', 'Signing out automatically deactivates the active device token.')}</span>
        </div>
      </div>
    </div>
  );
};
