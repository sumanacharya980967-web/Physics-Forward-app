import React, { useState, useEffect } from 'react';
import { AlertTriangle, ShieldAlert, Lock, X, CheckCircle2 } from 'lucide-react';
import { Language } from '../../types';
import { api } from '../../services/api';

export interface CriticalConfirmConfig {
  title: string;
  description: string;
  confirmLabel?: string;
  dangerTone?: 'danger' | 'warning';
  requireReauth?: boolean;
  dependencies?: { label: string; count: number }[];
  secondaryActionLabel?: string;
  onSecondaryAction?: () => Promise<void> | void;
  onConfirm: () => Promise<void> | void;
}

interface CriticalConfirmModalProps {
  config: CriticalConfirmConfig | null;
  lang: Language;
  onClose: () => void;
}

export const CriticalConfirmModal: React.FC<CriticalConfirmModalProps> = ({ config, lang, onClose }) => {
  const t = (bn: string, en: string) => (lang === 'bn' ? bn : en);
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPassword('');
    setError(null);
    setLoading(false);
  }, [config]);

  if (!config) return null;

  const isDanger = (config.dangerTone || 'danger') === 'danger';

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      setLoading(true);
      if (config.requireReauth) {
        if (!password.trim()) {
          setError(t('এই গুরুত্বপূর্ণ কাজের জন্য আপনার পাসওয়ার্ড লিখুন।', 'Enter your administrator password to authorize this critical action.'));
          setLoading(false);
          return;
        }
        await api.verifyReauth(password.trim());
      }
      await config.onConfirm();
      onClose();
    } catch (err) {
      setError((err as Error).message || t('অনুরোধ সম্পন্ন করা যায়নি।', 'Could not complete action.'));
    } finally {
      setLoading(false);
    }
  };

  const handleSecondary = async () => {
    if (!config.onSecondaryAction) return;
    setError(null);
    try {
      setLoading(true);
      await config.onSecondaryAction();
      onClose();
    } catch (err) {
      setError((err as Error).message || 'Action failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#111111] border border-gray-200 dark:border-white/10 rounded-3xl max-w-md w-full p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${isDanger ? 'bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-400' : 'bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400'}`}>
              {config.requireReauth ? <ShieldAlert className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-lg font-black text-gray-900 dark:text-white leading-snug">{config.title}</h3>
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                {config.requireReauth ? t('নিরাপত্তা যাচাই প্রয়োজন', 'Security Re-Authentication') : t('নিশ্চিতকরণ প্রয়োজন', 'Confirmation Required')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-white/10 text-gray-500"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed mb-4">{config.description}</p>

        {config.dependencies && config.dependencies.length > 0 && (
          <div className="mb-4 p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/30 space-y-2">
            <p className="text-xs font-extrabold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              {t('নির্ভরশীল রেকর্ড পাওয়া গেছে — স্থায়ীভাবে মুছে ফেলার বদলে আর্কাইভ করা নিরাপদ:', 'Linked records found — Archiving is recommended over permanent deletion:')}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {config.dependencies.map((d, idx) => (
                <span key={idx} className="px-2.5 py-1 rounded-lg bg-white dark:bg-black/40 border border-amber-200 dark:border-amber-500/20 text-xs font-bold text-gray-800 dark:text-gray-200 font-mono tabular-nums">
                  {d.label}: {d.count}
                </span>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleConfirm} className="space-y-4">
          {config.requireReauth && (
            <div>
              <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1.5 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#FF9933]" />
                {t('অ্যাডমিন পাসওয়ার্ড নিশ্চিত করুন', 'Confirm Administrator Password')}
              </label>
              <input
                type="password"
                autoFocus
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-sm text-gray-900 dark:text-white outline-none focus:border-[#FF9933]"
              />
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-xs font-bold text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2.5 rounded-xl bg-gray-100 dark:bg-white/5 text-gray-700 dark:text-gray-300 text-xs font-bold hover:bg-gray-200 dark:hover:bg-white/10"
            >
              {t('বাতিল', 'Cancel')}
            </button>

            {config.secondaryActionLabel && config.onSecondaryAction && (
              <button
                type="button"
                onClick={handleSecondary}
                disabled={loading}
                className="px-4 py-2.5 rounded-xl bg-[#FF9933] hover:bg-[#e6821e] text-[#111111] text-xs font-extrabold flex items-center gap-1.5 shadow-sm"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {config.secondaryActionLabel}
              </button>
            )}

            <button
              type="submit"
              disabled={loading}
              className={`px-4 py-2.5 rounded-xl text-xs font-extrabold text-white shadow-sm disabled:opacity-50 ${
                isDanger ? 'bg-red-600 hover:bg-red-700' : 'bg-[#111111] dark:bg-white dark:text-[#111111]'
              }`}
            >
              {loading ? t('যাচাই হচ্ছে...', 'Processing...') : (config.confirmLabel || t('নিশ্চিত করুন', 'Confirm'))}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
