import React from 'react';
import { Globe, X, Check } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export const FirstLaunchLanguageModal: React.FC = () => {
  const {
    language,
    languages,
    showFirstLaunchPrompt,
    dismissFirstLaunchPrompt,
    setLanguage,
    t
  } = useLanguage();

  if (!showFirstLaunchPrompt) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pf-first-lang-title"
      className="fixed bottom-4 right-4 left-4 sm:left-auto sm:max-w-sm z-50 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-2xl p-4 sm:p-5 transition-all"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 flex items-center justify-center text-[#FF9933] shrink-0">
            <Globe className="w-4 h-4" />
          </div>
          <div>
            <h3 id="pf-first-lang-title" className="text-sm font-black text-neutral-900 dark:text-white">
              {t('পছন্দের ভাষা নির্বাচন করুন', 'Choose Your Preferred Language')}
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              {t('যেকোনো সময় হেডার বা প্রোফাইল থেকে পরিবর্তন করা যাবে', 'Switch anytime from the header or profile settings')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={dismissFirstLaunchPrompt}
          aria-label="Close language selector"
          className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-zinc-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 min-w-[36px] min-h-[36px] flex items-center justify-center"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2.5 mt-4">
        {languages.map(langItem => {
          const active = language === langItem.code;
          return (
            <button
              key={langItem.code}
              type="button"
              onClick={() => setLanguage(langItem.code, 'web')}
              className={`min-h-[44px] px-3 py-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 ${
                active
                  ? 'border-[#FF9933] bg-[#FF9933]/10 text-neutral-900 dark:text-white font-black'
                  : 'border-neutral-200 dark:border-neutral-700 hover:border-neutral-300 dark:hover:border-neutral-600 text-neutral-700 dark:text-zinc-200 font-semibold'
              }`}
            >
              <div>
                <div className="text-sm">{langItem.nativeName}</div>
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400">{langItem.name}</div>
              </div>
              {active && <Check className="w-4 h-4 text-[#FF9933] shrink-0" />}
            </button>
          );
        })}
      </div>
    </div>
  );
};
