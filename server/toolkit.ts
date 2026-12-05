import {
  ToolkitAccessScope,
  ToolkitBookmark,
  ToolkitBundleResponse,
  ToolkitCalculatorDef,
  ToolkitCalculatorHistoryEntry,
  ToolkitConcept,
  ToolkitConstant,
  ToolkitDiagram,
  ToolkitFormula,
  ToolkitItemType,
  ToolkitRevisionCard,
  ToolkitUnitCategory,
  ToolkitVersionRecord,
  ToolkitViewedEntry,
  ToolkitWorkflowStatus,
  User
} from '../src/types';
import { DatabaseState, isAdminRole } from './store';
import { sanitizeRichTextInput } from './notifications';
import { validateMathExpression } from '../src/utils/toolkitEngine';
import { expandBilingualSearchQueries } from '../src/i18n';

export interface ToolkitScopedEntity {
  id: string;
  subject: string;
  status: ToolkitWorkflowStatus;
  accessScope: ToolkitAccessScope;
  programIds?: string[];
  allowedProgramIds?: string[];
  allowedCourseIds?: string[];
  links?: {
    programIds?: string[];
    courseIds?: string[];
  };
  displayOrder: number;
}

export function sanitizeToolkitUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/api/uploads/') || trimmed.startsWith('/assets/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function hasActiveEnrollmentInToolkitScope(
  db: DatabaseState,
  user: User | undefined,
  programIds: string[],
  courseIds: string[]
): boolean {
  if (!user) return false;
  if (isAdminRole(user.role) || user.role === 'teacher') return true;
  const activeEnrollments = (db.enrollments || []).filter(
    e => e.studentId === user.id && (e.status === 'active' || e.status === 'completed')
  );
  if (activeEnrollments.length === 0 && (user.enrolledCourseIds?.length || 0) === 0 && (user.enrolledProgramIds?.length || 0) === 0) {
    return false;
  }
  const userCourseIds = new Set<string>([
    ...(user.enrolledCourseIds || []),
    ...activeEnrollments.map(e => e.courseId)
  ]);
  const userProgramIds = new Set<string>([
    ...(user.enrolledProgramIds || []),
    ...activeEnrollments.map(e => e.programId).filter((x): x is string => Boolean(x))
  ]);
  for (const cid of courseIds) {
    if (userCourseIds.has(cid)) return true;
  }
  for (const pid of programIds) {
    if (userProgramIds.has(pid)) return true;
  }
  // Any enrolled check when neither courseIds nor programIds narrowed further
  if (courseIds.length === 0 && programIds.length === 0) {
    return userCourseIds.size > 0 || userProgramIds.size > 0;
  }
  return false;
}

export function canUserAccessToolkitItem(
  db: DatabaseState,
  user: User | undefined,
  item: ToolkitScopedEntity,
  opts?: { includeDraftsForStaff?: boolean }
): boolean {
  const isAdmin = Boolean(user && isAdminRole(user.role));
  const isTeacher = Boolean(user && user.role === 'teacher');

  if (opts?.includeDraftsForStaff && isAdmin) {
    return item.status !== 'archived' || opts.includeDraftsForStaff;
  }
  if (opts?.includeDraftsForStaff && isTeacher) {
    return item.status === 'published' || item.status === 'in_review' || item.status === 'approved';
  }

  // Student or Public: ONLY strictly published items!
  if (item.status !== 'published') return false;
  if (isAdmin || isTeacher) return true;

  const scope = item.accessScope || 'public';
  if (scope === 'public') return true;
  if (!user) return false;
  if (scope === 'logged_in') return true;

  const progIds = [
    ...(item.allowedProgramIds || []),
    ...(item.programIds || []),
    ...(item.links?.programIds || [])
  ];
  const courseIds = [
    ...(item.allowedCourseIds || []),
    ...(item.links?.courseIds || [])
  ];

  if (scope === 'program') {
    return hasActiveEnrollmentInToolkitScope(db, user, progIds, []);
  }
  if (scope === 'course' || scope === 'enrolled') {
    return hasActiveEnrollmentInToolkitScope(db, user, progIds, courseIds);
  }
  return false;
}

export function getToolkitBundleForUser(
  db: DatabaseState,
  user: User | undefined,
  opts?: {
    subject?: string;
    includeDraftsForStaff?: boolean;
  }
): ToolkitBundleResponse {
  const includeDraftsForStaff = Boolean(
    opts?.includeDraftsForStaff && user && (isAdminRole(user.role) || user.role === 'teacher')
  );
  const subjectFilter = opts?.subject && opts.subject !== 'all' ? opts.subject : undefined;

  const filterList = <T extends ToolkitScopedEntity>(arr: T[] | undefined): T[] =>
    (arr || [])
      .filter(it => (!subjectFilter || it.subject === subjectFilter))
      .filter(it => canUserAccessToolkitItem(db, user, it, { includeDraftsForStaff }))
      .sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999));

  const formulas = filterList(db.toolkitFormulas);
  const calculators = filterList(db.toolkitCalculators);
  const constants = filterList(db.toolkitConstants);
  const concepts = filterList(db.toolkitConcepts);
  const diagrams = filterList(db.toolkitDiagrams);
  const revisionCards = filterList(db.toolkitRevisionCards);

  const unitCategories = (db.toolkitUnitCategories || [])
    .filter(c => (!subjectFilter || c.subject === subjectFilter))
    .filter(c => includeDraftsForStaff || c.status === 'published')
    .sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999));

  const categories = (db.toolkitCategories || [])
    .filter(c => (!subjectFilter || c.subject === subjectFilter) && (includeDraftsForStaff || c.active))
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const tags = (db.toolkitTags || []).filter(
    tg => (!subjectFilter || tg.subject === subjectFilter) && (includeDraftsForStaff || tg.active)
  );

  const bookmarks = user
    ? (db.toolkitBookmarks || []).filter(b => b.userId === user.id)
    : [];

  const recentlyViewed = user
    ? (db.toolkitViewedHistory || [])
        .filter(v => v.userId === user.id)
        .sort((a, b) => b.viewedAt.localeCompare(a.viewedAt))
        .slice(0, 20)
    : [];

  const calculatorHistory = user
    ? (db.toolkitCalculatorHistory || [])
        .filter(h => h.userId === user.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 25)
    : [];

  // Derive real recommended topics solely from student's actual question bank mistake history
  const recommendedTopicSet = new Set<string>();
  if (user) {
    const pState = (db.practiceStates || []).find(s => s.studentId === user.id);
    if (pState && Array.isArray(pState.mistakeQuestionIds) && pState.mistakeQuestionIds.length > 0) {
      const mSet = new Set(pState.mistakeQuestionIds);
      (db.questionBank || []).forEach(q => {
        if (mSet.has(q.id) && q.topic) {
          recommendedTopicSet.add(q.topic);
        }
      });
    }
  }

  return {
    config: db.toolkitConfig,
    categories,
    tags,
    formulas,
    calculators,
    unitCategories,
    constants,
    concepts,
    diagrams,
    revisionCards,
    bookmarks,
    recentlyViewed,
    calculatorHistory,
    recommendedTopics: Array.from(recommendedTopicSet).slice(0, 8)
  };
}

export interface ToolkitSearchFilters {
  q?: string;
  subject?: string;
  classLevel?: string;
  programId?: string;
  examTag?: string;
  chapter?: string;
  topic?: string;
  category?: string;
  difficulty?: string;
  itemType?: string;
  language?: string;
  includeDraftsForStaff?: boolean;
}

export interface ToolkitSearchMatch {
  id: string;
  itemType: ToolkitItemType | 'calculator';
  subject: string;
  title: string;
  titleBn: string;
  chapter?: string;
  topic?: string;
  category?: string;
  subtitle?: string;
  status: ToolkitWorkflowStatus;
  accessScope: ToolkitAccessScope;
}

export function searchToolkitItems(
  db: DatabaseState,
  user: User | undefined,
  filters: ToolkitSearchFilters
): { total: number; results: ToolkitSearchMatch[] } {
  const q = (filters.q || '').trim().toLowerCase();
  const expandedQueries = q ? expandBilingualSearchQueries(q, db.terminologyGlossary || []) : [];
  const matchesSearchText = (hay: string): boolean => {
    if (!q) return true;
    return expandedQueries.some(variant => {
      const toks = variant.split(/\s+/).filter(Boolean);
      return toks.length > 0 && toks.every(tok => hay.includes(tok));
    });
  };
  const bundle = getToolkitBundleForUser(db, user, {
    subject: filters.subject,
    includeDraftsForStaff: filters.includeDraftsForStaff
  });

  const matchesCommon = (item: {
    subject: string;
    chapter?: string;
    topic?: string;
    category?: string;
    programIds?: string[];
    classLevels?: string[];
    examTags?: string[];
    languageScope?: string;
    tags?: string[];
  }) => {
    if (filters.classLevel && filters.classLevel !== 'all') {
      if (!(item.classLevels || []).some(c => c.toLowerCase() === filters.classLevel!.toLowerCase())) return false;
    }
    if (filters.programId && filters.programId !== 'all') {
      if (!(item.programIds || []).includes(filters.programId)) return false;
    }
    if (filters.examTag && filters.examTag !== 'all') {
      if (!(item.examTags || []).some(e => e.toLowerCase().includes(filters.examTag!.toLowerCase()))) return false;
    }
    if (filters.chapter && filters.chapter !== 'all') {
      if ((item.chapter || '').toLowerCase() !== filters.chapter.toLowerCase()) return false;
    }
    if (filters.topic && filters.topic !== 'all') {
      if ((item.topic || '').toLowerCase() !== filters.topic.toLowerCase()) return false;
    }
    if (filters.category && filters.category !== 'all') {
      if ((item.category || '').toLowerCase() !== filters.category.toLowerCase()) return false;
    }
    if (filters.language && filters.language !== 'all' && item.languageScope && item.languageScope !== 'both') {
      if (item.languageScope !== filters.language) return false;
    }
    return true;
  };

  const results: ToolkitSearchMatch[] = [];

  if (!filters.itemType || filters.itemType === 'all' || filters.itemType === 'formula') {
    bundle.formulas.forEach(f => {
      if (filters.difficulty && filters.difficulty !== 'all' && f.difficulty !== filters.difficulty) return;
      if (!matchesCommon(f)) return;
      const hay = [
        f.title,
        f.titleBn,
        f.formulaExpression,
        f.chapter,
        f.chapterBn,
        f.topic,
        f.topicBn,
        f.category,
        f.explanation,
        f.explanationBn,
        ...(f.examTags || []),
        ...(f.classLevels || []),
        ...(f.tags || []),
        ...(f.variables || []).flatMap(v => [v.symbol, v.meaning, v.meaningBn, v.unit])
      ]
        .join(' ')
        .toLowerCase();
      if (matchesSearchText(hay)) {
        results.push({
          id: f.id,
          itemType: 'formula',
          subject: f.subject,
          title: f.title,
          titleBn: f.titleBn,
          chapter: f.chapter,
          topic: f.topic,
          category: f.category,
          subtitle: f.formulaExpression.split('\n')[0],
          status: f.status,
          accessScope: f.accessScope
        });
      }
    });
  }

  if (!filters.itemType || filters.itemType === 'all' || filters.itemType === 'concept') {
    bundle.concepts.forEach(c => {
      if (!matchesCommon(c)) return;
      const hay = [
        c.title,
        c.titleBn,
        c.shortDefinition,
        c.shortDefinitionBn,
        c.chapter,
        c.chapterBn,
        c.topic,
        c.topicBn,
        c.category,
        ...(c.examTags || []),
        ...(c.classLevels || []),
        ...(c.tags || [])
      ]
        .join(' ')
        .toLowerCase();
      if (matchesSearchText(hay)) {
        results.push({
          id: c.id,
          itemType: 'concept',
          subject: c.subject,
          title: c.title,
          titleBn: c.titleBn,
          chapter: c.chapter,
          topic: c.topic,
          category: c.category,
          subtitle: c.shortDefinition,
          status: c.status,
          accessScope: c.accessScope
        });
      }
    });
  }

  if (!filters.itemType || filters.itemType === 'all' || filters.itemType === 'constant') {
    bundle.constants.forEach(cn => {
      if (!matchesCommon({ ...cn, topic: cn.topics.join(' ') })) return;
      const hay = [
        cn.name,
        cn.nameBn,
        cn.symbol,
        cn.valueDisplay,
        cn.unit,
        cn.chapter,
        cn.description,
        cn.descriptionBn,
        ...(cn.topics || []),
        ...(cn.examTags || []),
        ...(cn.classLevels || []),
        ...(cn.tags || [])
      ]
        .join(' ')
        .toLowerCase();
      if (matchesSearchText(hay)) {
        results.push({
          id: cn.id,
          itemType: 'constant',
          subject: cn.subject,
          title: `${cn.name} (${cn.symbol})`,
          titleBn: `${cn.nameBn} (${cn.symbol})`,
          chapter: cn.chapter,
          subtitle: `${cn.valueDisplay} ${cn.unit}`,
          status: cn.status,
          accessScope: cn.accessScope
        });
      }
    });
  }

  if (!filters.itemType || filters.itemType === 'all' || filters.itemType === 'diagram') {
    bundle.diagrams.forEach(d => {
      if (!matchesCommon(d)) return;
      const hay = [
        d.title,
        d.titleBn,
        d.description,
        d.descriptionBn,
        d.chapter,
        d.chapterBn,
        d.topic,
        d.resourceType,
        d.caption,
        ...(d.examTags || []),
        ...(d.tags || [])
      ]
        .join(' ')
        .toLowerCase();
      if (matchesSearchText(hay)) {
        results.push({
          id: d.id,
          itemType: 'diagram',
          subject: d.subject,
          title: d.title,
          titleBn: d.titleBn,
          chapter: d.chapter,
          topic: d.topic,
          category: d.category,
          subtitle: d.resourceType,
          status: d.status,
          accessScope: d.accessScope
        });
      }
    });
  }

  if (!filters.itemType || filters.itemType === 'all' || filters.itemType === 'revision') {
    bundle.revisionCards.forEach(r => {
      if (!matchesCommon(r)) return;
      const hay = [
        r.title,
        r.titleBn,
        r.chapter,
        r.chapterBn,
        r.topic,
        r.topicBn,
        r.keyFormulasSummary,
        r.definitionsAndLaws,
        ...(r.examTags || []),
        ...(r.tags || [])
      ]
        .join(' ')
        .toLowerCase();
      if (matchesSearchText(hay)) {
        results.push({
          id: r.id,
          itemType: 'revision',
          subject: r.subject,
          title: r.title,
          titleBn: r.titleBn,
          chapter: r.chapter,
          topic: r.topic,
          category: r.category,
          subtitle: r.revisionMode,
          status: r.status,
          accessScope: r.accessScope
        });
      }
    });
  }

  if (!filters.itemType || filters.itemType === 'all' || filters.itemType === 'calculator') {
    bundle.calculators.forEach(calc => {
      if (!matchesCommon({ ...calc, chapter: calc.category, topic: calc.category })) return;
      const hay = [
        calc.name,
        calc.nameBn,
        calc.category,
        calc.formulaDisplay,
        calc.explanation,
        calc.explanationBn,
        ...(calc.examTags || []),
        ...(calc.tags || [])
      ]
        .join(' ')
        .toLowerCase();
      if (matchesSearchText(hay)) {
        results.push({
          id: calc.id,
          itemType: 'calculator',
          subject: calc.subject,
          title: calc.name,
          titleBn: calc.nameBn,
          chapter: calc.category,
          category: calc.category,
          subtitle: calc.formulaDisplay,
          status: calc.status,
          accessScope: calc.accessScope
        });
      }
    });
  }

  return { total: results.length, results: results.slice(0, 80) };
}

export function recordToolkitVersionSnapshot(
  db: DatabaseState,
  params: {
    entityType: ToolkitVersionRecord['entityType'];
    entityId: string;
    version: number;
    title: string;
    changeSummary: string;
    previousSnapshot?: unknown;
    currentSnapshot: unknown;
    actor: User;
  }
): void {
  db.toolkitVersions = Array.isArray(db.toolkitVersions) ? db.toolkitVersions : [];
  db.toolkitVersions.unshift({
    id: `tkv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    entityType: params.entityType,
    entityId: params.entityId,
    version: params.version,
    title: sanitizeRichTextInput(params.title),
    changeSummary: sanitizeRichTextInput(params.changeSummary),
    previousSnapshot: params.previousSnapshot,
    currentSnapshot: params.currentSnapshot,
    actorId: params.actor.id,
    actorName: params.actor.name,
    actorRole: params.actor.role,
    createdAt: new Date().toISOString()
  });
  if (db.toolkitVersions.length > 500) {
    db.toolkitVersions = db.toolkitVersions.slice(0, 500);
  }
}

export function validateCalculatorDefinitionPayload(
  calc: Partial<ToolkitCalculatorDef>
): { valid: boolean; error?: string } {
  if (!calc.name || !calc.name.trim()) {
    return { valid: false, error: 'Calculator name is required.' };
  }
  if (!calc.formulaDisplay || !calc.formulaDisplay.trim()) {
    return { valid: false, error: 'Formula display string is required.' };
  }
  const inputs = Array.isArray(calc.inputs) ? calc.inputs : [];
  const outputs = Array.isArray(calc.outputs) ? calc.outputs : [];
  if (inputs.length === 0 || outputs.length === 0) {
    return { valid: false, error: 'Calculator must define at least one input and one output.' };
  }
  const inputIds = inputs.map(i => i.id.trim()).filter(Boolean);
  if (inputIds.length !== inputs.length || new Set(inputIds).size !== inputIds.length) {
    return { valid: false, error: 'Calculator input IDs must be unique and non-empty.' };
  }
  const constantKeys = Object.keys(calc.constantsUsed || {});
  const allowedIdentifiers = [...inputIds, ...constantKeys];

  for (const out of outputs) {
    if (!out.label?.trim() || !out.expression?.trim()) {
      return { valid: false, error: 'Each calculator output must have a label and a mathematical expression.' };
    }
    const check = validateMathExpression(out.expression, allowedIdentifiers);
    if (!check.valid) {
      return { valid: false, error: `Invalid output expression for "${out.label}": ${check.error}` };
    }
  }
  return { valid: true };
}

export function toggleBookmarkRecord(
  db: DatabaseState,
  user: User,
  payload: { itemType: ToolkitItemType; itemId: string; subject?: string; platform?: 'web' | 'mobile' }
): { bookmarked: boolean; bookmarks: ToolkitBookmark[] } {
  db.toolkitBookmarks = Array.isArray(db.toolkitBookmarks) ? db.toolkitBookmarks : [];
  const existingIdx = db.toolkitBookmarks.findIndex(
    b => b.userId === user.id && b.itemType === payload.itemType && b.itemId === payload.itemId
  );
  let bookmarked = false;
  if (existingIdx >= 0) {
    db.toolkitBookmarks.splice(existingIdx, 1);
    bookmarked = false;
  } else {
    db.toolkitBookmarks.unshift({
      id: `tkb-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      userId: user.id,
      itemType: payload.itemType,
      itemId: payload.itemId,
      subject: payload.subject || 'Physics',
      createdAt: new Date().toISOString(),
      platform: payload.platform === 'mobile' ? 'mobile' : 'web'
    });
    bookmarked = true;
  }
  return {
    bookmarked,
    bookmarks: db.toolkitBookmarks.filter(b => b.userId === user.id)
  };
}

export function recordViewedEntry(
  db: DatabaseState,
  user: User,
  payload: {
    itemType: ToolkitItemType | 'calculator';
    itemId: string;
    title: string;
    titleBn?: string;
    subject?: string;
    chapter?: string;
    platform?: 'web' | 'mobile';
  }
): ToolkitViewedEntry[] {
  db.toolkitViewedHistory = Array.isArray(db.toolkitViewedHistory) ? db.toolkitViewedHistory : [];
  db.toolkitViewedHistory = db.toolkitViewedHistory.filter(
    v => !(v.userId === user.id && v.itemType === payload.itemType && v.itemId === payload.itemId)
  );
  db.toolkitViewedHistory.unshift({
    id: `tkv-view-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    userId: user.id,
    itemType: payload.itemType,
    itemId: payload.itemId,
    title: sanitizeRichTextInput(payload.title).slice(0, 140),
    titleBn: payload.titleBn ? sanitizeRichTextInput(payload.titleBn).slice(0, 140) : undefined,
    subject: payload.subject || 'Physics',
    chapter: payload.chapter ? sanitizeRichTextInput(payload.chapter) : undefined,
    viewedAt: new Date().toISOString(),
    platform: payload.platform === 'mobile' ? 'mobile' : 'web'
  });
  // Keep capped per user
  const userItems = db.toolkitViewedHistory.filter(v => v.userId === user.id).slice(0, 30);
  const others = db.toolkitViewedHistory.filter(v => v.userId !== user.id);
  db.toolkitViewedHistory = [...userItems, ...others];
  return userItems;
}

export function addCalculatorHistoryEntry(
  db: DatabaseState,
  user: User,
  payload: Omit<ToolkitCalculatorHistoryEntry, 'id' | 'userId' | 'createdAt'>
): ToolkitCalculatorHistoryEntry[] {
  db.toolkitCalculatorHistory = Array.isArray(db.toolkitCalculatorHistory) ? db.toolkitCalculatorHistory : [];
  const entry: ToolkitCalculatorHistoryEntry = {
    id: `tkch-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    userId: user.id,
    calculatorId: sanitizeRichTextInput(payload.calculatorId),
    calculatorName: sanitizeRichTextInput(payload.calculatorName),
    calculatorNameBn: payload.calculatorNameBn ? sanitizeRichTextInput(payload.calculatorNameBn) : undefined,
    inputs: payload.inputs,
    outputs: payload.outputs,
    createdAt: new Date().toISOString(),
    platform: payload.platform === 'mobile' ? 'mobile' : 'web'
  };
  db.toolkitCalculatorHistory.unshift(entry);
  const userEntries = db.toolkitCalculatorHistory.filter(e => e.userId === user.id).slice(0, 40);
  const otherEntries = db.toolkitCalculatorHistory.filter(e => e.userId !== user.id);
  db.toolkitCalculatorHistory = [...userEntries, ...otherEntries];
  return userEntries;
}
