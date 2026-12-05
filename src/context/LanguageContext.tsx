import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  Language,
  LocalizableEntityType,
  LocalizationBundleResponse,
  LocalizationLanguage,
  LocalizationSystemConfig,
  TerminologyGlossaryEntry
} from '../types';
import {
  FLAT_BN_PACK,
  FLAT_EN_PACK,
  formatInrAmount,
  formatLocaleDate,
  formatLocaleDateTime,
  formatLocaleNumber,
  interpolateUiText,
  resolveLocalizedValue
} from '../i18n';
import { api } from '../services/api';
import { useAuth } from './AuthContext';

const DEFAULT_CONFIG: LocalizationSystemConfig = {
  defaultLanguage: 'bn',
  fallbackLanguage: 'en',
  allowContentFallback: true,
  autoDetectGuestLocale: true,
  firstLaunchPromptEnabled: true,
  updatedAt: new Date().toISOString()
};

const DEFAULT_LANGUAGES: LocalizationLanguage[] = [
  {
    id: 'lang-bn',
    code: 'bn',
    name: 'Bengali',
    nativeName: 'বাংলা',
    locale: 'bn-IN',
    direction: 'ltr',
    active: true,
    isDefault: true,
    isFallback: false,
    displayOrder: 1,
    updatedAt: ''
  },
  {
    id: 'lang-en',
    code: 'en',
    name: 'English',
    nativeName: 'English',
    locale: 'en-IN',
    direction: 'ltr',
    active: true,
    isDefault: false,
    isFallback: true,
    displayOrder: 2,
    updatedAt: ''
  }
];

const FALLBACK_UI_STRINGS: Record<string, Record<string, string>> = {
  bn: FLAT_BN_PACK,
  en: FLAT_EN_PACK
};

interface LanguageContextType {
  language: Language;
  lang: Language;
  fallbackLanguage: Language;
  languages: LocalizationLanguage[];
  config: LocalizationSystemConfig;
  glossary: TerminologyGlossaryEntry[];
  showFirstLaunchPrompt: boolean;
  dismissFirstLaunchPrompt: () => void;
  setLanguage: (lang: Language, sourcePortal?: 'web' | 'mobile' | 'teacher' | 'admin') => void;
  t: (bn: string, en: string) => string;
  tKey: (key: string, vars?: Record<string, string | number>, fallbackText?: string) => string;
  resolveContent: (
    entityType: LocalizableEntityType,
    entityId: string,
    field: string,
    bnVal?: string,
    enVal?: string
  ) => { text: string; isFallback: boolean; isMissing: boolean; resolvedLanguage: string };
  formatDate: (isoOrDate: string | Date) => string;
  formatDateTime: (isoOrDate: string | Date) => string;
  formatNumber: (num: number) => string;
  formatCurrency: (amount: number) => string;
  reloadLocalizationBundle: () => Promise<void>;
}

const LanguageContext = createContext<LanguageContextType>({
  language: 'bn',
  lang: 'bn',
  fallbackLanguage: 'en',
  languages: DEFAULT_LANGUAGES,
  config: DEFAULT_CONFIG,
  glossary: [],
  showFirstLaunchPrompt: false,
  dismissFirstLaunchPrompt: () => {},
  setLanguage: () => {},
  t: bn => bn,
  tKey: key => key,
  resolveContent: (_et, _id, _f, bn, en) => ({
    text: bn || en || '',
    isFallback: false,
    isMissing: !(bn || en),
    resolvedLanguage: 'bn'
  }),
  formatDate: d => String(d),
  formatDateTime: d => String(d),
  formatNumber: n => String(n),
  formatCurrency: formatInrAmount,
  reloadLocalizationBundle: async () => {}
});

function readCachedBundle(langCode: string): LocalizationBundleResponse | null {
  try {
    const raw = localStorage.getItem(`pfw_i18n_cache_${langCode}`);
    if (!raw) return null;
    return JSON.parse(raw) as LocalizationBundleResponse;
  } catch {
    return null;
  }
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAuthenticated, refreshUser } = useAuth();

  const [language, setLanguageState] = useState<Language>(() => {
    try {
      const urlLang = new URLSearchParams(window.location.search).get('lang');
      if (urlLang && (urlLang === 'bn' || urlLang === 'en')) {
        localStorage.setItem('pfw_lang', urlLang);
        localStorage.setItem('pfw_lang_chosen', '1');
        return urlLang;
      }
      const saved = localStorage.getItem('pfw_lang');
      if (saved) return saved as Language;
    } catch {
      // ignore
    }
    return 'bn';
  });

  const [bundle, setBundle] = useState<LocalizationBundleResponse | null>(() => readCachedBundle(language));
  const [showFirstLaunchPrompt, setShowFirstLaunchPrompt] = useState<boolean>(() => {
    try {
      const urlLang = new URLSearchParams(window.location.search).get('lang');
      if (urlLang) return false;
      return !localStorage.getItem('pfw_lang_chosen') && !localStorage.getItem('pfw_lang_prompt_dismissed');
    } catch {
      return false;
    }
  });

  const activeLanguages = bundle?.languages?.length ? bundle.languages : DEFAULT_LANGUAGES;
  const activeConfig = bundle?.config || DEFAULT_CONFIG;
  const fallbackLanguage = bundle?.fallbackLanguage || activeConfig.fallbackLanguage || 'en';

  const loadBundle = useCallback(async (targetLang: string) => {
    try {
      const data = await api.getLocalizationBundle(targetLang);
      if (data && data.languages) {
        setBundle(data);
        try {
          localStorage.setItem(`pfw_i18n_cache_${targetLang}`, JSON.stringify(data));
        } catch {
          // ignore quota error
        }
        // If server disabled requested language and redirected activeLanguage, obey cleanly
        if (data.activeLanguage && data.activeLanguage !== targetLang) {
          setLanguageState(data.activeLanguage);
          localStorage.setItem('pfw_lang', data.activeLanguage);
        }
      }
    } catch {
      const cached = readCachedBundle(targetLang);
      if (cached) setBundle(cached);
    }
  }, []);

  // Load bundle whenever language or auth user changes
  useEffect(() => {
    loadBundle(language);
  }, [language, user?.id, loadBundle]);

  // Sync user's central account language preference (Web <-> Mobile App)
  useEffect(() => {
    const serverPref = user?.preferredLanguage;
    if (!serverPref) return;
    const isActive = activeLanguages.some(l => l.code === serverPref && l.active);
    if (isActive && serverPref !== language) {
      setLanguageState(serverPref);
      try {
        localStorage.setItem('pfw_lang', serverPref);
        localStorage.setItem('pfw_lang_chosen', '1');
      } catch {
        // ignore
      }
    }
  }, [user?.preferredLanguage, user?.languageUpdatedAt]);

  // Listen to SSE localization updates so Admin edits / Web <-> Mobile sync reflect live
  useEffect(() => {
    let es: EventSource | null = null;
    try {
      es = new EventSource('/api/events');
      es.onmessage = evt => {
        try {
          const parsed = JSON.parse(evt.data);
          if (parsed?.entity === 'localization' || parsed?.entity === 'settings') {
            loadBundle(language);
          }
          if (parsed?.entity === 'users' && isAuthenticated) {
            refreshUser().catch(() => {});
          }
        } catch {
          // ignore
        }
      };
    } catch {
      // ignore SSE errors
    }
    return () => {
      es?.close();
    };
  }, [language, isAuthenticated, loadBundle, refreshUser]);

  // Keep <html lang="..."> and dir="ltr|rtl" synchronized for accessibility, Bengali typography & SEO
  useEffect(() => {
    const meta = activeLanguages.find(l => l.code === language);
    document.documentElement.lang = language || 'bn';
    document.documentElement.dir = meta?.direction || 'ltr';
  }, [language, activeLanguages]);

  const setLanguage = (nextLang: Language, sourcePortal: 'web' | 'mobile' | 'teacher' | 'admin' = 'web') => {
    setLanguageState(nextLang);
    setShowFirstLaunchPrompt(false);
    try {
      localStorage.setItem('pfw_lang', nextLang);
      localStorage.setItem('pfw_lang_chosen', '1');
    } catch {
      // ignore
    }
    if (isAuthenticated) {
      api
        .saveLanguagePreference({ preferredLanguage: nextLang, sourcePortal })
        .then(() => refreshUser().catch(() => {}))
        .catch(() => {});
    }
  };

  const dismissFirstLaunchPrompt = () => {
    setShowFirstLaunchPrompt(false);
    try {
      localStorage.setItem('pfw_lang_prompt_dismissed', '1');
    } catch {
      // ignore
    }
  };

  const t = (bn: string, en: string): string => {
    if (language === 'bn') return bn || en;
    if (language === 'en') return en || bn;
    // Future language extensible fallback
    return activeConfig.allowContentFallback ? (fallbackLanguage === 'bn' ? bn || en : en || bn) : '';
  };

  const tKey = (key: string, vars?: Record<string, string | number>, fallbackText?: string): string => {
    const serverPrimary = bundle?.uiStrings?.[language]?.[key];
    const staticPrimary = FALLBACK_UI_STRINGS[language]?.[key];
    const primary = serverPrimary || staticPrimary;
    if (primary) return interpolateUiText(primary, vars);

    if (activeConfig.allowContentFallback) {
      const serverFb = bundle?.uiStrings?.[fallbackLanguage]?.[key];
      const staticFb = FALLBACK_UI_STRINGS[fallbackLanguage]?.[key] || FALLBACK_UI_STRINGS.en?.[key];
      const fb = serverFb || staticFb;
      if (fb) return interpolateUiText(fb, vars);
    }

    return interpolateUiText(fallbackText || key, vars);
  };

  const resolveContent = (
    entityType: LocalizableEntityType,
    entityId: string,
    field: string,
    bnVal?: string,
    enVal?: string
  ) => {
    const key = `${entityType}:${entityId}`;
    const overrides = bundle?.contentOverrides?.[key];
    const values: Record<string, string | undefined> = {
      bn: overrides?.bn?.[field] || bnVal,
      en: overrides?.en?.[field] || enVal
    };
    if (overrides) {
      Object.entries(overrides).forEach(([langCode, fields]) => {
        if (fields?.[field] && !values[langCode]) {
          values[langCode] = fields[field];
        }
      });
    }
    return resolveLocalizedValue({
      requestedLang: language,
      fallbackLang: fallbackLanguage,
      allowFallback: activeConfig.allowContentFallback,
      values,
      missingLabel: tKey('common.translation_unavailable')
    });
  };

  return (
    <LanguageContext.Provider
      value={{
        language,
        lang: language,
        fallbackLanguage,
        languages: activeLanguages,
        config: activeConfig,
        glossary: bundle?.glossary || [],
        showFirstLaunchPrompt: Boolean(activeConfig.firstLaunchPromptEnabled && showFirstLaunchPrompt),
        dismissFirstLaunchPrompt,
        setLanguage,
        t,
        tKey,
        resolveContent,
        formatDate: d => formatLocaleDate(d, language),
        formatDateTime: d => formatLocaleDateTime(d, language),
        formatNumber: n => formatLocaleNumber(n, language),
        formatCurrency: formatInrAmount,
        reloadLocalizationBundle: () => loadBundle(language)
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);
