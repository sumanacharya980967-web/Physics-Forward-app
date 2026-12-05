import {
  ContentTranslationRecord,
  LocalizableEntityType,
  LocalizationBundleResponse,
  LocalizationCoverageReport,
  LocalizationLanguage,
  LocalizationSystemConfig,
  TerminologyGlossaryEntry,
  TranslationNamespace,
  TranslationStatus,
  UiTranslationRecord,
  User
} from '../src/types';
import {
  FLAT_BN_PACK,
  FLAT_EN_PACK,
  extractTemplateVariables,
  sanitizeTranslationText,
  validateTranslationPlaceholders
} from '../src/i18n';
import type { DatabaseState } from './store';

export const DEFAULT_LOCALIZATION_CONFIG: LocalizationSystemConfig = {
  defaultLanguage: 'bn',
  fallbackLanguage: 'en',
  allowContentFallback: true,
  autoDetectGuestLocale: true,
  firstLaunchPromptEnabled: true,
  updatedAt: new Date().toISOString()
};

export function buildInitialLanguages(nowIso: string): LocalizationLanguage[] {
  return [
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
      updatedAt: nowIso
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
      updatedAt: nowIso
    }
  ];
}

export function buildInitialUiTranslations(nowIso: string): UiTranslationRecord[] {
  const allKeys = Array.from(new Set([...Object.keys(FLAT_EN_PACK), ...Object.keys(FLAT_BN_PACK)]));
  return allKeys.map(fullKey => {
    const dotIdx = fullKey.indexOf('.');
    const ns = (dotIdx > 0 ? fullKey.slice(0, dotIdx) : 'common') as TranslationNamespace;
    const enVal = FLAT_EN_PACK[fullKey] || '';
    const bnVal = FLAT_BN_PACK[fullKey] || '';
    const requiredVariables = Array.from(
      new Set([...extractTemplateVariables(enVal), ...extractTemplateVariables(bnVal)])
    );
    return {
      id: `ui-${fullKey.replace(/[^a-zA-Z0-9_-]/g, '_')}`,
      key: fullKey,
      namespace: ns,
      values: {
        en: enVal,
        bn: bnVal
      },
      statuses: {
        en: enVal ? 'published' : 'missing',
        bn: bnVal ? 'published' : 'missing'
      },
      requiredVariables: requiredVariables.length > 0 ? requiredVariables : undefined,
      updatedAt: nowIso
    };
  });
}

export function buildInitialTerminologyGlossary(nowIso: string): TerminologyGlossaryEntry[] {
  const raw: Array<Omit<TerminologyGlossaryEntry, 'id' | 'status' | 'updatedAt'>> = [
    {
      englishTerm: 'Force',
      bengaliTerm: 'বল',
      subject: 'Physics',
      definition: 'An interaction that changes or tends to change the state of rest or motion of a body (F = ma).',
      definitionBn: 'যা স্থির বস্তুকে গতিশীল বা গতিশীল বস্তুর বেগ পরিবর্তন করে বা করতে চায় (F = ma)।',
      preferredTranslation: 'বল',
      alternativeTranslations: ['বল প্রয়োগ']
    },
    {
      englishTerm: "Newton's Laws",
      bengaliTerm: 'নিউটনের সূত্র',
      subject: 'Physics',
      definition: 'Three fundamental laws of classical mechanics relating force and motion.',
      definitionBn: 'বল ও গতির সম্পর্ক বিষয়ক নিউটনের তিনটি মৌলিক গতিসূত্র।',
      preferredTranslation: 'নিউটনের সূত্র',
      alternativeTranslations: ['নিউটনের গতিসূত্র']
    },
    {
      englishTerm: 'Velocity',
      bengaliTerm: 'বেগ',
      subject: 'Physics',
      definition: 'Rate of change of displacement with respect to time (vector quantity, m/s).',
      definitionBn: 'সময়ের সাথে সরণের পরিবর্তনের হার (ভেক্টর রাশি, m/s)।',
      preferredTranslation: 'বেগ',
      alternativeTranslations: ['গতিবেগ']
    },
    {
      englishTerm: 'Acceleration',
      bengaliTerm: 'ত্বরণ',
      subject: 'Physics',
      definition: 'Rate of change of velocity with respect to time (a = dv/dt, m/s²).',
      definitionBn: 'সময়ের সাথে বেগ বৃদ্ধির হার (a = dv/dt, m/s²)।',
      preferredTranslation: 'ত্বরণ',
      alternativeTranslations: ['মন্দন']
    },
    {
      englishTerm: 'Momentum',
      bengaliTerm: 'ভরবেগ',
      subject: 'Physics',
      definition: 'Product of mass and velocity of a moving object (p = mv).',
      definitionBn: 'বস্তুর ভর ও বেগের গুণফল (p = mv)।',
      preferredTranslation: 'ভরবেগ',
      alternativeTranslations: ['রৈখিক ভরবেগ']
    },
    {
      englishTerm: 'Kinetic Energy',
      bengaliTerm: 'গতিশক্তি',
      subject: 'Physics',
      definition: 'Energy possessed by a body due to its motion (KE = 1/2 mv²).',
      definitionBn: 'গতির জন্য কোনো বস্তু যে কাজ করার সামর্থ্য লাভ করে (KE = ½mv²)।',
      preferredTranslation: 'গতিশক্তি',
      alternativeTranslations: ['গতিজ শক্তি']
    },
    {
      englishTerm: 'Work',
      bengaliTerm: 'কার্য',
      subject: 'Physics',
      definition: 'Product of force and displacement in the direction of force (W = F·d cosθ).',
      definitionBn: 'বল এবং বলের অভিমুখে সরণের গুণফল (W = Fd cosθ)।',
      preferredTranslation: 'কার্য',
      alternativeTranslations: ['কাজ']
    },
    {
      englishTerm: 'Power',
      bengaliTerm: 'ক্ষমতা',
      subject: 'Physics',
      definition: 'Rate of doing work with respect to time (P = W/t, Watt).',
      definitionBn: 'একক সময়ে কার্য করার হার (P = W/t, ওয়াট)।',
      preferredTranslation: 'ক্ষমতা',
      alternativeTranslations: ['তড়িৎ ক্ষমতা']
    },
    {
      englishTerm: "Ohm's Law",
      bengaliTerm: 'ওহমের সূত্র',
      subject: 'Physics',
      definition: 'At constant temperature, current through a conductor is directly proportional to potential difference (V = IR).',
      definitionBn: 'স্থির উষ্ণতায় পরিবাহীর মধ্য দিয়ে তড়িৎপ্রবাহ মাত্রা দুই প্রান্তের বিভব প্রভেদের সমানুপাতিক (V = IR)।',
      preferredTranslation: 'ওহমের সূত্র',
      alternativeTranslations: ['ওহম সূত্র']
    },
    {
      englishTerm: 'Resistance',
      bengaliTerm: 'রোধ',
      subject: 'Physics',
      definition: 'Opposition offered by a conductor to the flow of electric current (R = V/I, Ω).',
      definitionBn: 'পরিবাহীর যে ধর্মের জন্য তড়িৎ প্রবাহ বাধাপ্রাপ্ত হয় (R = V/I, ওহম)।',
      preferredTranslation: 'রোধ',
      alternativeTranslations: ['বৈদ্যুতিক রোধ']
    },
    {
      englishTerm: 'Refraction',
      bengaliTerm: 'প্রতিসরণ',
      subject: 'Physics',
      definition: 'Bending of light ray when passing obliquely from one optical medium to another.',
      definitionBn: 'আলোক রশ্মি এক স্বচ্ছ মাধ্যম থেকে অন্য মাধ্যমে তির্যকভাবে প্রবেশ করলে দিক পরিবর্তন করা।',
      preferredTranslation: 'প্রতিসরণ',
      alternativeTranslations: ['আলোর প্রতিসরণ']
    },
    {
      englishTerm: 'Lens',
      bengaliTerm: 'লেন্স',
      subject: 'Physics',
      definition: 'A transparent optical medium bounded by two spherical or curved surfaces.',
      definitionBn: 'দুটি গোলীয় বা বক্রতল দ্বারা সীমাবদ্ধ স্বচ্ছ প্রতিসারক মাধ্যম।',
      preferredTranslation: 'লেন্স',
      alternativeTranslations: ['উত্তল লেন্স', 'অবতল লেন্স']
    },
    {
      englishTerm: 'Gravitation',
      bengaliTerm: 'মহাকর্ষ',
      subject: 'Physics',
      definition: 'Universal attractive force acting between any two masses in the universe (F = Gm₁m₂/r²).',
      definitionBn: 'মহাবিশ্বের যেকোনো দুটি বস্তুর মধ্যে পারস্পরিক আকর্ষণ বল (F = Gm₁m₂/r²)।',
      preferredTranslation: 'মহাকর্ষ',
      alternativeTranslations: ['অভিকর্ষ']
    },
    {
      englishTerm: 'Pressure',
      bengaliTerm: 'চাপ',
      subject: 'Physics',
      definition: 'Normal force acting per unit surface area (P = F/A, Pascal).',
      definitionBn: 'একক ক্ষেত্রফলের ওপর লম্বভাবে প্রযুক্ত বল (P = F/A, পাস্কাল)।',
      preferredTranslation: 'চাপ',
      alternativeTranslations: ['গ্যাসের চাপ']
    },
    {
      englishTerm: 'Magnetic Flux',
      bengaliTerm: 'চৌম্বক ফ্লাক্স',
      subject: 'Physics',
      definition: 'Total magnetic field lines passing normally through a given surface area (Φ = B·A).',
      definitionBn: 'কোনো তলের মধ্য দিয়ে লম্বভাবে অতিক্রান্ত মোট চৌম্বক বলরেখার সংখ্যা।',
      preferredTranslation: 'চৌম্বক ফ্লাক্স',
      alternativeTranslations: ['চৌম্বক প্রবাহ']
    },
    {
      englishTerm: 'Torque',
      bengaliTerm: 'টর্ক',
      subject: 'Physics',
      definition: 'Rotational equivalent of linear force producing angular acceleration (τ = r × F).',
      definitionBn: 'ঘূর্ণন বল যা বস্তুতে কৌণিক ত্বরণ সৃষ্টি করে (τ = r × F)।',
      preferredTranslation: 'টর্ক',
      alternativeTranslations: ['বলের ভ্রামক']
    }
  ];

  return raw.map((entry, idx) => ({
    ...entry,
    id: `gloss-${idx + 1}`,
    status: 'published',
    updatedAt: nowIso
  }));
}

export function buildInitialContentTranslationsFromDb(
  db: Partial<DatabaseState>,
  nowIso: string
): ContentTranslationRecord[] {
  const records: ContentTranslationRecord[] = [];
  const pushPair = (
    entityType: LocalizableEntityType,
    entityId: string,
    entityTitle: string,
    field: string,
    enVal?: string,
    bnVal?: string,
    publishedFlag = true
  ) => {
    const cleanEn = typeof enVal === 'string' ? enVal.trim() : '';
    const cleanBn = typeof bnVal === 'string' ? bnVal.trim() : '';
    records.push({
      id: `ctr-${entityType}-${entityId}-${field}-en`,
      entityType,
      entityId,
      entityTitle,
      language: 'en',
      field,
      value: cleanEn,
      status: cleanEn ? (publishedFlag ? 'published' : 'draft') : 'missing',
      publishedAt: cleanEn && publishedFlag ? nowIso : undefined,
      version: 1,
      updatedAt: nowIso
    });
    records.push({
      id: `ctr-${entityType}-${entityId}-${field}-bn`,
      entityType,
      entityId,
      entityTitle,
      language: 'bn',
      field,
      value: cleanBn,
      status: cleanBn ? (publishedFlag ? 'published' : 'draft') : 'missing',
      publishedAt: cleanBn && publishedFlag ? nowIso : undefined,
      version: 1,
      updatedAt: nowIso
    });
  };

  (db.courses || []).forEach(c => {
    const pub = c.publicationStatus === 'published' || c.published !== false;
    pushPair('course', c.id, c.title, 'title', c.title, c.titleBn, pub);
    pushPair('course', c.id, c.title, 'description', c.description, c.descriptionBn, pub);
  });

  (db.exams || []).forEach(ex => {
    const pub = !ex.archived && ex.publicationStatus !== 'draft';
    pushPair('exam', ex.id, ex.title, 'title', ex.title, ex.titleBn, pub);
    pushPair(
      'exam',
      ex.id,
      ex.title,
      'instructions',
      (ex.instructionsEn || []).join('\n'),
      (ex.instructionsBn || []).join('\n'),
      pub
    );
  });

  (db.assignments || []).forEach(asg => {
    const pub = !asg.archived && asg.publicationStatus !== 'draft';
    pushPair('assignment', asg.id, asg.title, 'title', asg.title, asg.titleBn, pub);
    pushPair('assignment', asg.id, asg.title, 'description', asg.description, asg.descriptionBn, pub);
  });

  (db.notifications || []).slice(0, 30).forEach(n => {
    const pub = !n.status || n.status === 'published';
    pushPair('announcement', n.id, n.title, 'title', n.title, n.titleBn, pub);
    pushPair('announcement', n.id, n.title, 'message', n.message, n.messageBn, pub);
  });

  (db.toolkitFormulas || []).forEach(f => {
    const pub = f.status === 'published';
    pushPair('toolkit_formula', f.id, f.title, 'title', f.title, f.titleBn, pub);
    pushPair('toolkit_formula', f.id, f.title, 'explanation', f.explanation, f.explanationBn, pub);
  });

  (db.toolkitConcepts || []).forEach(cn => {
    const pub = cn.status === 'published';
    pushPair('toolkit_concept', cn.id, cn.title, 'title', cn.title, cn.titleBn, pub);
    pushPair('toolkit_concept', cn.id, cn.title, 'shortDefinition', cn.shortDefinition, cn.shortDefinitionBn, pub);
  });

  const legal = db.appSettings?.websiteCms?.legalPages;
  pushPair('legal_page', 'privacyPolicy', 'Privacy Policy', 'body', legal?.privacyPolicy, legal?.privacyPolicyBn, true);
  pushPair('legal_page', 'termsOfService', 'Terms of Service', 'body', legal?.termsOfService, legal?.termsOfServiceBn, true);
  pushPair('legal_page', 'refundPolicy', 'Refund Policy', 'body', legal?.refundPolicy, legal?.refundPolicyBn, true);
  pushPair('legal_page', 'userGuidelines', 'User & Academic Integrity Guidelines', 'body', legal?.userGuidelines, legal?.userGuidelinesBn, true);

  return records;
}

export function computeLocalizationCoverage(db: DatabaseState): LocalizationCoverageReport {
  const ui = db.uiTranslations || [];
  let bnTranslated = 0;
  let enTranslated = 0;
  let missingBn = 0;
  let missingEn = 0;

  ui.forEach(rec => {
    if (rec.values.bn && rec.values.bn.trim() && rec.statuses.bn !== 'missing') bnTranslated += 1;
    else missingBn += 1;
    if (rec.values.en && rec.values.en.trim() && rec.statuses.en !== 'missing') enTranslated += 1;
    else missingEn += 1;
  });

  const content = db.contentTranslations || [];
  let pendingReviewCount = 0;
  let publishedTranslationsCount = 0;
  const entityMap = new Map<
    string,
    { entityType: string; totalIds: Set<string>; bnIds: Set<string>; enIds: Set<string>; missingBn: number; missingEn: number }
  >();

  content.forEach(c => {
    if (c.status === 'review_required' || c.status === 'in_translation' || c.status === 'draft') {
      if (c.status === 'review_required') pendingReviewCount += 1;
    }
    if (c.status === 'published') publishedTranslationsCount += 1;

    if (!entityMap.has(c.entityType)) {
      entityMap.set(c.entityType, {
        entityType: c.entityType,
        totalIds: new Set(),
        bnIds: new Set(),
        enIds: new Set(),
        missingBn: 0,
        missingEn: 0
      });
    }
    const bucket = entityMap.get(c.entityType)!;
    const itemKey = `${c.entityId}:${c.field}`;
    bucket.totalIds.add(itemKey);
    if (c.language === 'bn') {
      if (c.value && c.value.trim() && c.status !== 'missing') bucket.bnIds.add(itemKey);
      else bucket.missingBn += 1;
    } else if (c.language === 'en') {
      if (c.value && c.value.trim() && c.status !== 'missing') bucket.enIds.add(itemKey);
      else bucket.missingEn += 1;
    }
  });

  ui.forEach(rec => {
    if (rec.statuses.bn === 'review_required') pendingReviewCount += 1;
    if (rec.statuses.en === 'review_required') pendingReviewCount += 1;
  });

  const byEntity = Array.from(entityMap.values()).map(b => ({
    entityType: b.entityType,
    total: b.totalIds.size,
    bnReady: b.bnIds.size,
    enReady: b.enIds.size,
    missingBn: b.missingBn,
    missingEn: b.missingEn
  }));

  return {
    totalUiKeys: ui.length,
    bengaliTranslatedKeys: bnTranslated,
    englishTranslatedKeys: enTranslated,
    missingBengaliKeys: missingBn,
    missingEnglishKeys: missingEn,
    pendingReviewCount,
    publishedTranslationsCount,
    totalContentRecords: content.length,
    glossaryCount: (db.terminologyGlossary || []).length,
    byEntity
  };
}

export function applyPublishedContentTranslationToEntity(
  db: DatabaseState,
  rec: ContentTranslationRecord
): boolean {
  if (rec.status !== 'published') return false;
  const isBn = rec.language === 'bn';
  const val = rec.value;

  if (rec.entityType === 'course') {
    const course = (db.courses || []).find(c => c.id === rec.entityId);
    if (!course) return false;
    if (rec.field === 'title') {
      if (isBn) course.titleBn = val;
      else course.title = val;
    } else if (rec.field === 'description') {
      if (isBn) course.descriptionBn = val;
      else course.description = val;
    }
    return true;
  }

  if (rec.entityType === 'exam') {
    const exam = (db.exams || []).find(e => e.id === rec.entityId);
    if (!exam) return false;
    if (rec.field === 'title') {
      if (isBn) exam.titleBn = val;
      else exam.title = val;
    } else if (rec.field === 'instructions') {
      const lines = val
        .split('\n')
        .map(s => s.trim())
        .filter(Boolean);
      if (isBn) exam.instructionsBn = lines;
      else exam.instructionsEn = lines;
    }
    return true;
  }

  if (rec.entityType === 'assignment') {
    const asg = (db.assignments || []).find(a => a.id === rec.entityId);
    if (!asg) return false;
    if (rec.field === 'title') {
      if (isBn) asg.titleBn = val;
      else asg.title = val;
    } else if (rec.field === 'description') {
      if (isBn) asg.descriptionBn = val;
      else asg.description = val;
    }
    return true;
  }

  if (rec.entityType === 'announcement') {
    const notif = (db.notifications || []).find(n => n.id === rec.entityId);
    if (!notif) return false;
    if (rec.field === 'title') {
      if (isBn) notif.titleBn = val;
      else notif.title = val;
    } else if (rec.field === 'message') {
      if (isBn) notif.messageBn = val;
      else notif.message = val;
    }
    return true;
  }

  if (rec.entityType === 'toolkit_formula') {
    const formula = (db.toolkitFormulas || []).find(f => f.id === rec.entityId);
    if (!formula) return false;
    if (rec.field === 'title') {
      if (isBn) formula.titleBn = val;
      else formula.title = val;
    } else if (rec.field === 'explanation') {
      if (isBn) formula.explanationBn = val;
      else formula.explanation = val;
    }
    return true;
  }

  if (rec.entityType === 'toolkit_concept') {
    const concept = (db.toolkitConcepts || []).find(c => c.id === rec.entityId);
    if (!concept) return false;
    if (rec.field === 'title') {
      if (isBn) concept.titleBn = val;
      else concept.title = val;
    } else if (rec.field === 'shortDefinition') {
      if (isBn) concept.shortDefinitionBn = val;
      else concept.shortDefinition = val;
    }
    return true;
  }

  if (rec.entityType === 'legal_page') {
    if (!db.appSettings?.websiteCms?.legalPages) return false;
    const lp = db.appSettings.websiteCms.legalPages;
    if (rec.entityId === 'privacyPolicy') {
      if (isBn) lp.privacyPolicyBn = val;
      else lp.privacyPolicy = val;
      return true;
    }
    if (rec.entityId === 'termsOfService') {
      if (isBn) lp.termsOfServiceBn = val;
      else lp.termsOfService = val;
      return true;
    }
    if (rec.entityId === 'refundPolicy') {
      if (isBn) lp.refundPolicyBn = val;
      else lp.refundPolicy = val;
      return true;
    }
    if (rec.entityId === 'userGuidelines') {
      if (isBn) lp.userGuidelinesBn = val;
      else lp.userGuidelines = val;
      return true;
    }
  }

  return false;
}

export function getLocalizationBundleForRequest(
  db: DatabaseState,
  caller: User | undefined,
  requestedLang?: string
): LocalizationBundleResponse {
  const cfg = db.localizationConfig || DEFAULT_LOCALIZATION_CONFIG;
  const languages = (db.localizationLanguages || []).filter(l => l.active).sort((a, b) => a.displayOrder - b.displayOrder);
  const activeCodes = new Set(languages.map(l => l.code));

  const fallbackLanguage = activeCodes.has(cfg.fallbackLanguage)
    ? cfg.fallbackLanguage
    : languages[0]?.code || 'en';

  const preferredCandidate =
    requestedLang && activeCodes.has(requestedLang)
      ? requestedLang
      : caller?.preferredLanguage && activeCodes.has(caller.preferredLanguage)
      ? caller.preferredLanguage
      : activeCodes.has(cfg.defaultLanguage)
      ? cfg.defaultLanguage
      : fallbackLanguage;

  const targetLangs = Array.from(new Set([preferredCandidate, fallbackLanguage]));
  const uiStrings: Record<string, Record<string, string>> = {};
  targetLangs.forEach(code => {
    uiStrings[code] = {};
  });

  (db.uiTranslations || []).forEach(rec => {
    targetLangs.forEach(code => {
      const val = rec.values?.[code];
      const status = rec.statuses?.[code];
      if (typeof val === 'string' && val.trim().length > 0 && status !== 'unpublished' && status !== 'archived') {
        uiStrings[code][rec.key] = val;
      }
    });
  });

  // Only include strictly published content overrides
  const contentOverrides: Record<string, Record<string, Record<string, string>>> = {};
  (db.contentTranslations || []).forEach(c => {
    if (c.status !== 'published' || !c.value?.trim()) return;
    if (!targetLangs.includes(c.language)) return;
    const key = `${c.entityType}:${c.entityId}`;
    contentOverrides[key] = contentOverrides[key] || {};
    contentOverrides[key][c.language] = contentOverrides[key][c.language] || {};
    contentOverrides[key][c.language][c.field] = c.value;
  });

  const glossary = (db.terminologyGlossary || []).filter(g => g.status === 'published');

  return {
    config: cfg,
    languages,
    activeLanguage: preferredCandidate,
    fallbackLanguage,
    uiStrings,
    contentOverrides,
    glossary,
    userPreference: caller
      ? {
          preferredLanguage: caller.preferredLanguage,
          fallbackLanguage: caller.fallbackLanguage,
          languageUpdatedAt: caller.languageUpdatedAt
        }
      : undefined
  };
}

export function exportTranslationsAsCsv(db: DatabaseState): string {
  const rows: string[] = ['kind,keyOrEntity,field,language,status,value'];
  const esc = (v: string) => `"${String(v || '').replace(/"/g, '""')}"`;

  (db.uiTranslations || []).forEach(rec => {
    Object.entries(rec.values || {}).forEach(([lang, val]) => {
      rows.push(
        [
          esc('ui'),
          esc(rec.key),
          esc(rec.namespace),
          esc(lang),
          esc(rec.statuses?.[lang] || 'draft'),
          esc(val)
        ].join(',')
      );
    });
  });

  (db.contentTranslations || []).forEach(c => {
    rows.push(
      [
        esc('content'),
        esc(`${c.entityType}:${c.entityId}`),
        esc(c.field),
        esc(c.language),
        esc(c.status),
        esc(c.value)
      ].join(',')
    );
  });

  return rows.join('\n');
}

export interface ImportedUiRow {
  key: string;
  language: string;
  value: string;
  status?: TranslationStatus;
}

export function validateAndImportUiRows(
  db: DatabaseState,
  rows: unknown[],
  actor: User
): { accepted: number; rejected: Array<{ index: number; key?: string; reason: string }> } {
  const activeLangs = new Set((db.localizationLanguages || []).map(l => l.code));
  const nowIso = new Date().toISOString();
  let accepted = 0;
  const rejected: Array<{ index: number; key?: string; reason: string }> = [];

  rows.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') {
      rejected.push({ index: idx, reason: 'Row must be an object' });
      return;
    }
    const r = raw as Record<string, unknown>;
    const key = typeof r.key === 'string' ? sanitizeTranslationText(r.key) : '';
    const lang = typeof r.language === 'string' ? sanitizeTranslationText(r.language).toLowerCase() : '';
    const rawValue = typeof r.value === 'string' ? r.value : '';

    if (!key || !key.includes('.')) {
      rejected.push({ index: idx, key, reason: 'Invalid translation key format (expected namespace.key)' });
      return;
    }
    if (!lang || !activeLangs.has(lang)) {
      rejected.push({ index: idx, key, reason: `Unsupported language code: ${lang || '(empty)'}` });
      return;
    }
    if (/<\s*script|javascript:|on\w+\s*=/i.test(rawValue)) {
      rejected.push({ index: idx, key, reason: 'Unsafe script/HTML pattern detected in translation value' });
      return;
    }
    const cleanVal = sanitizeTranslationText(rawValue);
    if (!cleanVal) {
      rejected.push({ index: idx, key, reason: 'Translation value cannot be empty' });
      return;
    }

    const existing = (db.uiTranslations || []).find(u => u.key === key);
    if (existing) {
      const sourceText = existing.values.en || existing.values.bn || '';
      const check = validateTranslationPlaceholders(sourceText, cleanVal, existing.requiredVariables);
      if (!check.valid) {
        rejected.push({
          index: idx,
          key,
          reason: `Missing required placeholders: ${check.missingVars.map(v => `{{${v}}}`).join(', ')}`
        });
        return;
      }
      existing.values[lang] = cleanVal;
      const requestedStatus = typeof r.status === 'string' ? (r.status as TranslationStatus) : 'draft';
      // Imported content defaults to review_required unless explicit valid published/approved by admin
      existing.statuses[lang] = ['draft', 'in_translation', 'review_required', 'approved', 'published'].includes(requestedStatus)
        ? requestedStatus
        : 'review_required';
      existing.updatedAt = nowIso;
      existing.updatedBy = actor.name;
      accepted += 1;
    } else {
      const dotIdx = key.indexOf('.');
      const ns = key.slice(0, dotIdx) as TranslationNamespace;
      db.uiTranslations.push({
        id: `ui-${key.replace(/[^a-zA-Z0-9_-]/g, '_')}`,
        key,
        namespace: ns,
        values: { [lang]: cleanVal },
        statuses: { [lang]: 'review_required' },
        requiredVariables: extractTemplateVariables(cleanVal),
        updatedAt: nowIso,
        updatedBy: actor.name
      });
      accepted += 1;
    }
  });

  return { accepted, rejected };
}
