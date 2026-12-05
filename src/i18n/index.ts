import { TerminologyGlossaryEntry, TranslationNamespace } from '../types';
import { EN_TRANSLATION_PACK } from './packs/en';
import { BN_TRANSLATION_PACK } from './packs/bn';

export const DEFAULT_TRANSLATION_PACKS: Record<string, Record<TranslationNamespace, Record<string, string>>> = {
  en: EN_TRANSLATION_PACK,
  bn: BN_TRANSLATION_PACK
};

export function flattenTranslationPack(
  pack: Record<TranslationNamespace, Record<string, string>>
): Record<string, string> {
  const flat: Record<string, string> = {};
  (Object.keys(pack) as TranslationNamespace[]).forEach(ns => {
    const entries = pack[ns] || {};
    Object.entries(entries).forEach(([k, val]) => {
      flat[`${ns}.${k}`] = val;
    });
  });
  return flat;
}

export const FLAT_EN_PACK = flattenTranslationPack(EN_TRANSLATION_PACK);
export const FLAT_BN_PACK = flattenTranslationPack(BN_TRANSLATION_PACK);

export function extractTemplateVariables(text: string): string[] {
  const matches = text.match(/\{\{([a-zA-Z0-9_]+)\}\}/g) || [];
  return Array.from(new Set(matches.map(m => m.replace(/\{\{|\}\}/g, ''))));
}

export function validateTranslationPlaceholders(
  sourceText: string,
  translatedText: string,
  requiredVars?: string[]
): { valid: boolean; missingVars: string[] } {
  const expected = requiredVars && requiredVars.length > 0 ? requiredVars : extractTemplateVariables(sourceText);
  const missingVars = expected.filter(v => !translatedText.includes(`{{${v}}}`));
  return { valid: missingVars.length === 0, missingVars };
}

export function sanitizeTranslationText(raw: string): string {
  return String(raw || '')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/on\w+\s*=\s*(['"]).*?\1/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/<[^>]*>?/gm, '')
    .trim();
}

export function interpolateUiText(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  let out = template;
  for (const [k, v] of Object.entries(vars)) {
    out = out.split(`{{${k}}}`).join(String(v));
  }
  return out;
}

export interface LocalizedResolutionResult {
  text: string;
  resolvedLanguage: string;
  isFallback: boolean;
  isMissing: boolean;
}

export function resolveLocalizedValue(params: {
  requestedLang: string;
  fallbackLang: string;
  allowFallback: boolean;
  values: Record<string, string | undefined | null>;
  missingLabel?: string;
}): LocalizedResolutionResult {
  const { requestedLang, fallbackLang, allowFallback, values, missingLabel } = params;
  const primary = values[requestedLang];
  if (typeof primary === 'string' && primary.trim().length > 0) {
    return { text: primary.trim(), resolvedLanguage: requestedLang, isFallback: false, isMissing: false };
  }

  if (allowFallback) {
    const fb = values[fallbackLang];
    if (typeof fb === 'string' && fb.trim().length > 0) {
      return { text: fb.trim(), resolvedLanguage: fallbackLang, isFallback: true, isMissing: false };
    }
    for (const [langCode, candidate] of Object.entries(values)) {
      if (typeof candidate === 'string' && candidate.trim().length > 0) {
        return { text: candidate.trim(), resolvedLanguage: langCode, isFallback: true, isMissing: false };
      }
    }
  }

  return {
    text: missingLabel || '',
    resolvedLanguage: requestedLang,
    isFallback: false,
    isMissing: true
  };
}

export const DEFAULT_PLATFORM_TIMEZONE = 'Asia/Kolkata';

export function getLocaleTagForLanguage(lang: string): string {
  if (lang === 'bn') return 'bn-IN';
  if (lang === 'en') return 'en-IN';
  return lang;
}

export function formatLocaleDate(
  isoOrDate: string | Date,
  lang: string,
  timeZone: string = DEFAULT_PLATFORM_TIMEZONE
): string {
  try {
    const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
    if (Number.isNaN(d.getTime())) return String(isoOrDate);
    return new Intl.DateTimeFormat(getLocaleTagForLanguage(lang), {
      timeZone,
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    }).format(d);
  } catch {
    return String(isoOrDate);
  }
}

export function formatLocaleDateTime(
  isoOrDate: string | Date,
  lang: string,
  timeZone: string = DEFAULT_PLATFORM_TIMEZONE
): string {
  try {
    const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
    if (Number.isNaN(d.getTime())) return String(isoOrDate);
    return new Intl.DateTimeFormat(getLocaleTagForLanguage(lang), {
      timeZone,
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(d);
  } catch {
    return String(isoOrDate);
  }
}

export function formatLocaleNumber(num: number, lang: string): string {
  if (!Number.isFinite(num)) return String(num);
  try {
    return new Intl.NumberFormat(getLocaleTagForLanguage(lang)).format(num);
  } catch {
    return String(num);
  }
}

/**
 * Financial identifiers & INR amounts stay unambiguous across Bengali & English UIs.
 * Never mutates numeric INR amounts when switching language.
 */
export function formatInrAmount(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `₹${safe.toLocaleString('en-IN')}`;
}

/**
 * Expands mixed Bengali / English physics queries using the centralized terminology glossary
 * (e.g. 'বল' -> ['বল', 'force'], "নিউটনের সূত্র" -> ['নিউটনের সূত্র', 'newton']).
 */
export function expandBilingualSearchQueries(
  rawQuery: string,
  glossary: TerminologyGlossaryEntry[] = []
): string[] {
  const q = String(rawQuery || '').trim().toLowerCase();
  if (!q) return [];
  const terms = new Set<string>([q]);

  const BUILTIN_PHRASE_HINTS: [string, string][] = [
    ['নিউটনের সূত্র', 'newton'],
    ['ওহমের সূত্র', 'ohm'],
    ['মহাকর্ষ', 'gravitation'],
    ['প্রতিসরণ', 'refraction'],
    ['লেন্স', 'lens'],
    ['গতিবেগ', 'velocity'],
    ['গতিশক্তি', 'kinetic']
  ];
  for (const [bnPhrase, enPhrase] of BUILTIN_PHRASE_HINTS) {
    if (q.includes(bnPhrase)) terms.add(enPhrase);
    if (q.includes(enPhrase)) terms.add(bnPhrase);
  }

  for (const entry of glossary) {
    const en = (entry.englishTerm || '').trim().toLowerCase();
    const bn = (entry.bengaliTerm || '').trim().toLowerCase();
    const pref = (entry.preferredTranslation || '').trim().toLowerCase();
    const alts = (entry.alternativeTranslations || []).map(a => a.trim().toLowerCase()).filter(Boolean);
    const matchesBn = (bn && (q === bn || q.includes(bn))) || alts.some(a => q === a || q.includes(a));
    const matchesEn = (en && (q === en || q.includes(en))) || (pref && (q === pref || q.includes(pref)));
    if (matchesBn && en) terms.add(en);
    if (matchesEn && bn) terms.add(bn);
  }

  return Array.from(terms);
}
