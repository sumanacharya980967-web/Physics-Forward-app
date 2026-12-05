import crypto from 'crypto';
import type {
  AppSettings,
  CmsBlockType,
  CmsEntitySeoMeta,
  CmsFooterConfig,
  CmsHomepageSectionConfig,
  CmsNavItem,
  CmsPage,
  CmsPageBlock,
  CmsPageRevision,
  CmsPublicBundle,
  CmsRedirectRule,
  Course,
  Program,
  PublicFacultyCard,
  RobotsConfig,
  SeoDiagnosticItem,
  SeoDiagnosticsReport,
  User,
  WebsiteAnalyticsConfig,
  WebsiteCmsConfig
} from '../src/types';
import type { DatabaseState } from './store';

const CMS_PREVIEW_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const RESERVED_PORTAL_PREFIXES = ['/admin', '/teacher', '/dashboard', '/student-app', '/api', '/_'];

const ALLOWED_BLOCK_TYPES = new Set<CmsBlockType>([
  'heading',
  'text',
  'image',
  'banner',
  'button',
  'card_grid',
  'course_grid',
  'program_grid',
  'faculty_grid',
  'faq',
  'testimonial',
  'announcement_list',
  'video_embed',
  'cta',
  'divider',
  'feature_list',
  'contact_block'
]);

const DEFAULT_DISALLOW_PATHS = ['/admin', '/teacher', '/dashboard', '/student-app', '/api/', '/preview'];

// In-memory public CMS bundle cache (invalidated immediately on any CMS/Program/Course/Faculty/Redirect mutation)
let cachedPublicBundle: CmsPublicBundle | null = null;
let cachedPublicBundleKey = '';

export function invalidateCmsCache(): void {
  cachedPublicBundle = null;
  cachedPublicBundleKey = '';
}

export function slugifyTitle(input: string): string {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

export function normalizeRoutePath(input: string): string {
  let raw = String(input || '').trim();
  if (!raw) return '/';
  if (!raw.startsWith('/')) raw = '/' + raw;
  raw = raw.replace(/\/{2,}/g, '/');
  if (raw.length > 1 && raw.endsWith('/')) raw = raw.slice(0, -1);
  return raw.toLowerCase();
}

export function sanitizeCmsText(val: unknown, maxLen = 15000): string {
  if (typeof val !== 'string') return '';
  return val
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object[\s\S]*?>[\s\S]*?<\/object>/gi, '')
    .replace(/<embed[\s\S]*?>/gi, '')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/vbscript\s*:/gi, '')
    .replace(/data\s*:\s*text\/html/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .trim()
    .slice(0, maxLen);
}

export function hasUnsafeMarkupOrScript(val: unknown): boolean {
  if (typeof val !== 'string') return false;
  return (
    /<script[\s>]/i.test(val) ||
    /javascript\s*:/i.test(val) ||
    /vbscript\s*:/i.test(val) ||
    /data\s*:\s*text\/html/i.test(val) ||
    /\bon(?:load|error|click|mouseover|focus|input|submit)\s*=/i.test(val)
  );
}

export function sanitizeCmsUrl(rawUrl: unknown, allowAnchor = true): string {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (hasUnsafeMarkupOrScript(trimmed)) return '';
  if (trimmed.startsWith('/')) {
    // Allow safe internal paths and /api/uploads/* assets
    return trimmed.replace(/[\r\n\t]/g, '');
  }
  if (allowAnchor && trimmed.startsWith('#')) {
    return trimmed.replace(/[^a-zA-Z0-9#_-]/g, '');
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    if (parsed.protocol === 'mailto:' || parsed.protocol === 'tel:') {
      return trimmed;
    }
  } catch {
    return '';
  }
  return '';
}

export function sanitizeSeoMeta(input?: Partial<CmsEntitySeoMeta> | null): CmsEntitySeoMeta | undefined {
  if (!input || typeof input !== 'object') return undefined;
  return {
    seoTitle: sanitizeCmsText(input.seoTitle, 140) || undefined,
    seoTitleBn: sanitizeCmsText(input.seoTitleBn, 140) || undefined,
    metaDescription: sanitizeCmsText(input.metaDescription, 320) || undefined,
    metaDescriptionBn: sanitizeCmsText(input.metaDescriptionBn, 320) || undefined,
    canonicalUrl: sanitizeCmsUrl(input.canonicalUrl, false) || undefined,
    ogTitle: sanitizeCmsText(input.ogTitle, 140) || undefined,
    ogTitleBn: sanitizeCmsText(input.ogTitleBn, 140) || undefined,
    ogDescription: sanitizeCmsText(input.ogDescription, 320) || undefined,
    ogDescriptionBn: sanitizeCmsText(input.ogDescriptionBn, 320) || undefined,
    ogImageUrl: sanitizeCmsUrl(input.ogImageUrl, false) || undefined,
    twitterCard: input.twitterCard === 'summary' ? 'summary' : 'summary_large_image',
    robotsDirective: sanitizeCmsText(input.robotsDirective, 64) || undefined,
    autoRedirectOnSlugChange: Boolean(input.autoRedirectOnSlugChange)
  };
}

export function validateAndSanitizeBlocks(rawBlocks: unknown): { blocks: CmsPageBlock[]; error?: string } {
  if (!Array.isArray(rawBlocks)) {
    return { blocks: [], error: 'Blocks must be an array.' };
  }
  const clean: CmsPageBlock[] = [];
  for (let i = 0; i < rawBlocks.length; i++) {
    const item = rawBlocks[i] as Partial<CmsPageBlock>;
    if (!item || typeof item !== 'object') {
      return { blocks: [], error: `Invalid block at index ${i}.` };
    }
    if (!item.type || !ALLOWED_BLOCK_TYPES.has(item.type)) {
      return { blocks: [], error: `Unsupported block type "${String(item.type || '')}".` };
    }
    const checkFields = [item.title, item.titleBn, item.subtitle, item.subtitleBn, item.body, item.bodyBn];
    if (checkFields.some(hasUnsafeMarkupOrScript)) {
      return { blocks: [], error: 'Raw HTML scripts or inline event handlers are prohibited in CMS blocks.' };
    }
    if (item.ctaUrl && hasUnsafeMarkupOrScript(item.ctaUrl)) {
      return { blocks: [], error: 'Unsafe CTA URL detected in CMS block.' };
    }
    if (item.imageUrl && hasUnsafeMarkupOrScript(item.imageUrl)) {
      return { blocks: [], error: 'Unsafe image URL detected in CMS block.' };
    }

    const sanitizedItems = Array.isArray(item.items)
      ? item.items.map((sub, idx) => ({
          id: sanitizeCmsText(sub?.id, 64) || `item-${idx + 1}`,
          title: sanitizeCmsText(sub?.title, 200),
          titleBn: sanitizeCmsText(sub?.titleBn, 200) || undefined,
          body: sanitizeCmsText(sub?.body, 1200),
          bodyBn: sanitizeCmsText(sub?.bodyBn, 1200) || undefined,
          badge: sanitizeCmsText(sub?.badge, 60) || undefined,
          badgeBn: sanitizeCmsText(sub?.badgeBn, 60) || undefined,
          linkUrl: sanitizeCmsUrl(sub?.linkUrl, true) || undefined,
          linkText: sanitizeCmsText(sub?.linkText, 80) || undefined,
          linkTextBn: sanitizeCmsText(sub?.linkTextBn, 80) || undefined
        }))
      : undefined;

    clean.push({
      id: sanitizeCmsText(item.id, 64) || `blk-${Date.now()}-${i + 1}`,
      type: item.type,
      visible: item.visible !== false,
      order: typeof item.order === 'number' ? item.order : i + 1,
      title: sanitizeCmsText(item.title, 250) || undefined,
      titleBn: sanitizeCmsText(item.titleBn, 250) || undefined,
      subtitle: sanitizeCmsText(item.subtitle, 400) || undefined,
      subtitleBn: sanitizeCmsText(item.subtitleBn, 400) || undefined,
      body: sanitizeCmsText(item.body, 8000) || undefined,
      bodyBn: sanitizeCmsText(item.bodyBn, 8000) || undefined,
      imageUrl: sanitizeCmsUrl(item.imageUrl, false) || undefined,
      imageAlt: sanitizeCmsText(item.imageAlt, 200) || undefined,
      imageAltBn: sanitizeCmsText(item.imageAltBn, 200) || undefined,
      ctaText: sanitizeCmsText(item.ctaText, 100) || undefined,
      ctaTextBn: sanitizeCmsText(item.ctaTextBn, 100) || undefined,
      ctaUrl: sanitizeCmsUrl(item.ctaUrl, true) || undefined,
      secondaryCtaText: sanitizeCmsText(item.secondaryCtaText, 100) || undefined,
      secondaryCtaTextBn: sanitizeCmsText(item.secondaryCtaTextBn, 100) || undefined,
      secondaryCtaUrl: sanitizeCmsUrl(item.secondaryCtaUrl, true) || undefined,
      videoUrl: sanitizeCmsUrl(item.videoUrl, false) || undefined,
      items: sanitizedItems,
      listItems: Array.isArray(item.listItems) ? item.listItems.map(s => sanitizeCmsText(s, 300)).filter(Boolean) : undefined,
      listItemsBn: Array.isArray(item.listItemsBn)
        ? item.listItemsBn.map(s => sanitizeCmsText(s, 300)).filter(Boolean)
        : undefined,
      programId: sanitizeCmsText(item.programId, 80) || undefined,
      limit: typeof item.limit === 'number' && item.limit > 0 ? Math.min(24, Math.floor(item.limit)) : undefined,
      accentTone: item.accentTone === 'saffron' || item.accentTone === 'dark' ? item.accentTone : 'default'
    });
  }
  clean.sort((a, b) => a.order - b.order);
  return { blocks: clean };
}

export function sanitizeNavItems(items: unknown, depth = 0): CmsNavItem[] {
  if (!Array.isArray(items) || depth > 2) return [];
  return items
    .map((item, idx): CmsNavItem | null => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Partial<CmsNavItem>;
      const target = sanitizeCmsUrl(obj.target, true) || '/';
      const label = sanitizeCmsText(obj.label, 80);
      if (!label) return null;
      return {
        id: sanitizeCmsText(obj.id, 64) || `nav-${depth}-${idx + 1}`,
        label,
        labelBn: sanitizeCmsText(obj.labelBn, 80) || label,
        target,
        targetType:
          obj.targetType === 'program' ||
          obj.targetType === 'course' ||
          obj.targetType === 'cms_page' ||
          obj.targetType === 'external'
            ? obj.targetType
            : 'internal',
        openInNewTab: Boolean(obj.openInNewTab),
        visible: obj.visible !== false,
        order: typeof obj.order === 'number' ? obj.order : idx + 1,
        children: Array.isArray(obj.children) && depth < 1 ? sanitizeNavItems(obj.children, depth + 1) : undefined
      };
    })
    .filter((x): x is CmsNavItem => Boolean(x))
    .sort((a, b) => a.order - b.order);
}

export function sanitizeFooterConfig(raw: unknown, fallback: CmsFooterConfig): CmsFooterConfig {
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Partial<CmsFooterConfig>;
  const columns = Array.isArray(obj.columns)
    ? obj.columns
        .map((col, idx) => ({
          id: sanitizeCmsText(col?.id, 64) || `fcol-${idx + 1}`,
          title: sanitizeCmsText(col?.title, 80) || 'Links',
          titleBn: sanitizeCmsText(col?.titleBn, 80) || sanitizeCmsText(col?.title, 80) || 'লিঙ্ক',
          order: typeof col?.order === 'number' ? col.order : idx + 1,
          links: Array.isArray(col?.links)
            ? col.links
                .map((l, lidx) => {
                  const label = sanitizeCmsText(l?.label, 80);
                  const target = sanitizeCmsUrl(l?.target, true);
                  if (!label || !target) return null;
                  return {
                    id: sanitizeCmsText(l?.id, 64) || `fl-${idx}-${lidx + 1}`,
                    label,
                    labelBn: sanitizeCmsText(l?.labelBn, 80) || label,
                    target,
                    openInNewTab: Boolean(l?.openInNewTab),
                    visible: l?.visible !== false
                  };
                })
                .filter((x): x is NonNullable<typeof x> => Boolean(x))
            : []
        }))
        .sort((a, b) => a.order - b.order)
    : fallback.columns;

  return {
    columns,
    showContact: obj.showContact !== false,
    showSocial: obj.showSocial !== false,
    showNewsletterOrNotice: obj.showNewsletterOrNotice !== false,
    taglineOverride: sanitizeCmsText(obj.taglineOverride, 200) || undefined,
    taglineOverrideBn: sanitizeCmsText(obj.taglineOverrideBn, 200) || undefined
  };
}

export function findSlugCollision(
  db: DatabaseState,
  candidateSlug: string,
  entityType: 'page' | 'program' | 'course',
  excludeId?: string
): { entityType: string; id: string; title: string } | null {
  const norm = slugifyTitle(candidateSlug);
  if (!norm) return null;

  if (entityType === 'page') {
    for (const p of db.cmsPages || []) {
      if (p.id !== excludeId && slugifyTitle(p.slug) === norm) {
        return { entityType: 'page', id: p.id, title: p.title };
      }
    }
  } else if (entityType === 'program') {
    for (const pr of db.programs || []) {
      const s = slugifyTitle(pr.slug || pr.code);
      if (pr.id !== excludeId && s === norm) {
        return { entityType: 'program', id: pr.id, title: pr.name };
      }
    }
  } else if (entityType === 'course') {
    for (const c of db.courses || []) {
      const s = slugifyTitle(c.slug || c.title);
      if (c.id !== excludeId && s === norm) {
        return { entityType: 'course', id: c.id, title: c.title };
      }
    }
  }
  return null;
}

export function detectRedirectLoop(
  existingRules: CmsRedirectRule[],
  candidateFromPath: string,
  candidateToPath: string,
  excludeId?: string
): string | null {
  const from = normalizeRoutePath(candidateFromPath);
  const to = normalizeRoutePath(candidateToPath);
  if (!from || from === '/') {
    return 'Source redirect path cannot be empty or "/".';
  }
  if (RESERVED_PORTAL_PREFIXES.some(prefix => from === prefix || from.startsWith(prefix + '/'))) {
    return 'Cannot override reserved system/portal paths (/admin, /teacher, /dashboard, /student-app, /api).';
  }
  if (from === to) {
    return `Self-redirect loop detected: ${from} → ${to}.`;
  }
  if (!to.startsWith('/') && !/^https?:\/\//i.test(candidateToPath)) {
    return 'Target path must start with "/" or be an http(s) URL.';
  }

  // Transitive loop detection for internal targets
  if (to.startsWith('/')) {
    const graph = new Map<string, string>();
    for (const r of existingRules) {
      if (!r.active || r.id === excludeId) continue;
      graph.set(normalizeRoutePath(r.fromPath), normalizeRoutePath(r.toPath));
    }
    graph.set(from, to);

    let cursor: string | undefined = to;
    const visited = new Set<string>([from]);
    let hops = 0;
    while (cursor && hops < 25) {
      if (visited.has(cursor)) {
        return `Redirect loop detected (${Array.from(visited).join(' → ')} → ${cursor}).`;
      }
      visited.add(cursor);
      cursor = graph.get(cursor);
      hops++;
    }
  }
  return null;
}

export function createAutoRedirectIfNeeded(
  db: DatabaseState,
  fromPath: string,
  toPath: string,
  actorId: string,
  reason: string
): CmsRedirectRule | null {
  const normFrom = normalizeRoutePath(fromPath);
  const normTo = normalizeRoutePath(toPath);
  if (normFrom === normTo) return null;
  const loopErr = detectRedirectLoop(db.cmsRedirects || [], normFrom, normTo);
  if (loopErr) return null;

  const nowIso = new Date().toISOString();
  const existing = (db.cmsRedirects || []).find(r => normalizeRoutePath(r.fromPath) === normFrom);
  if (existing) {
    existing.toPath = normTo;
    existing.statusCode = 301;
    existing.active = true;
    existing.reason = reason;
    existing.updatedAt = nowIso;
    return existing;
  }
  const rule: CmsRedirectRule = {
    id: `redir-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    fromPath: normFrom,
    toPath: normTo,
    statusCode: 301,
    active: true,
    reason,
    hitCount: 0,
    createdAt: nowIso,
    createdBy: actorId,
    updatedAt: nowIso
  };
  db.cmsRedirects = [rule, ...(db.cmsRedirects || [])];
  return rule;
}

export function signCmsPreviewToken(pageIdOrSlug: string, adminUserId: string, ttlMs = 1000 * 60 * 60 * 4): string {
  const data = {
    pid: pageIdOrSlug,
    uid: adminUserId,
    exp: Date.now() + ttlMs
  };
  const encoded = Buffer.from(JSON.stringify(data), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', CMS_PREVIEW_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyCmsPreviewToken(token?: string | null): { pid: string; uid: string; exp: number } | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  try {
    const expected = crypto.createHmac('sha256', CMS_PREVIEW_SECRET).update(encoded).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      pid: string;
      uid: string;
      exp: number;
    };
    if (!parsed?.pid || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function recordCmsPageRevision(
  db: DatabaseState,
  page: CmsPage,
  prevPage: CmsPage | undefined,
  actor: { id: string; name: string },
  changeSummary: string
): CmsPageRevision {
  const changedFields: string[] = [];
  if (!prevPage) {
    changedFields.push('created');
  } else {
    const keys: (keyof CmsPage)[] = [
      'title',
      'titleBn',
      'slug',
      'routePath',
      'excerpt',
      'excerptBn',
      'status',
      'blocks',
      'seo',
      'scheduledAt',
      'unpublishAt',
      'languageScope',
      'includeInSitemap'
    ];
    for (const k of keys) {
      if (JSON.stringify(prevPage[k]) !== JSON.stringify(page[k])) {
        changedFields.push(k);
      }
    }
  }

  const { id: _ignoreId, ...snapshot } = JSON.parse(JSON.stringify(page)) as CmsPage;
  const rev: CmsPageRevision = {
    id: `cms-rev-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    pageId: page.id,
    version: page.version,
    snapshot,
    changedFields: changedFields.length > 0 ? changedFields : ['metadata'],
    changeSummary,
    actorId: actor.id,
    actorName: actor.name,
    createdAt: new Date().toISOString()
  };
  db.cmsPageRevisions = [rev, ...(db.cmsPageRevisions || [])].slice(0, 400);
  return rev;
}

export function runCmsScheduler(db: DatabaseState): boolean {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  let mutated = false;

  // 1. Scheduled CMS Pages
  for (const page of db.cmsPages || []) {
    if (page.scheduledAt && page.status !== 'published' && page.status !== 'archived') {
      const schedMs = new Date(page.scheduledAt).getTime();
      if (!Number.isNaN(schedMs) && schedMs <= nowMs) {
        page.status = 'published';
        page.publishedAt = nowIso;
        page.scheduledAt = undefined;
        page.updatedAt = nowIso;
        mutated = true;
      }
    }
    if (page.unpublishAt && page.status === 'published') {
      const unpubMs = new Date(page.unpublishAt).getTime();
      if (!Number.isNaN(unpubMs) && unpubMs <= nowMs) {
        page.status = 'unpublished';
        page.unpublishAt = undefined;
        page.updatedAt = nowIso;
        mutated = true;
      }
    }
  }

  // 2. Scheduled Homepage CMS config
  const wcms = db.appSettings?.websiteCms;
  if (wcms) {
    if (wcms.scheduledAt && wcms.publishStatus !== 'published' && wcms.publishStatus !== 'archived') {
      const schedMs = new Date(wcms.scheduledAt).getTime();
      if (!Number.isNaN(schedMs) && schedMs <= nowMs) {
        wcms.publishStatus = 'published';
        wcms.scheduledAt = undefined;
        mutated = true;
      }
    }
    if (wcms.unpublishAt && wcms.publishStatus === 'published') {
      const unpubMs = new Date(wcms.unpublishAt).getTime();
      if (!Number.isNaN(unpubMs) && unpubMs <= nowMs) {
        wcms.publishStatus = 'unpublished';
        wcms.unpublishAt = undefined;
        mutated = true;
      }
    }
    if (Array.isArray(wcms.sections)) {
      for (const sec of wcms.sections) {
        if (sec.scheduledAt && !sec.enabled) {
          const schedMs = new Date(sec.scheduledAt).getTime();
          if (!Number.isNaN(schedMs) && schedMs <= nowMs) {
            sec.enabled = true;
            sec.scheduledAt = undefined;
            mutated = true;
          }
        }
        if (sec.unpublishAt && sec.enabled) {
          const unpubMs = new Date(sec.unpublishAt).getTime();
          if (!Number.isNaN(unpubMs) && unpubMs <= nowMs) {
            sec.enabled = false;
            sec.unpublishAt = undefined;
            mutated = true;
          }
        }
      }
    }
  }

  if (mutated) {
    invalidateCmsCache();
  }
  return mutated;
}

export function buildPublicFacultyList(db: DatabaseState): PublicFacultyCard[] {
  return (db.users || [])
    .filter(u => {
      if (u.role !== 'teacher') return false;
      if (u.active === false) return false;
      if (u.accountStatus === 'suspended' || u.accountStatus === 'disabled') return false;
      if (u.activeStatus === 'inactive' || u.activeStatus === 'archived') return false;
      if (u.showOnWebsite === false) return false;
      return true;
    })
    .sort((a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99))
    .map(t => ({
      id: t.id,
      name: t.name,
      avatar: t.avatar,
      designation: t.designation || 'Physics Faculty',
      designationBn: t.designationBn || 'পদার্থবিজ্ঞান শিক্ষক',
      qualification: t.qualification,
      experience: t.experience,
      bio: t.bio,
      bioBn: t.bioBn,
      assignedSubjectNames: t.subjects?.length ? t.subjects : t.assignedSubjectNames || ['Physics'],
      subjects: t.subjects?.length ? t.subjects : t.assignedSubjectNames || ['Physics'],
      programs: t.programs || t.assignedProgramIds || [],
      classes: t.classes || [],
      languages: t.languages?.length ? t.languages : ['Bengali', 'English'],
      courseIds: t.assignedCourseIds || [],
      batchIds: t.assignedBatchIds || [],
      socialLinks: t.socialLinks,
      displayOrder: t.displayOrder ?? 1,
      showOnWebsite: t.showOnWebsite !== false,
      activeStatus: t.activeStatus || 'active',
      teachingSchedule: t.teachingSchedule,
      roleTitle: t.designation || 'Physics Faculty'
    }));
}

export function buildDefaultHomepageSections(): CmsHomepageSectionConfig[] {
  return [
    { id: 'sec-promo', name: 'Announcement Promo Bar', nameBn: 'প্রোমো ঘোষণা বার', type: 'promo', enabled: true, order: 1 },
    { id: 'sec-hero', name: 'Hero Banner & CTAs', nameBn: 'হিরো ব্যানার', type: 'hero', enabled: true, order: 2 },
    { id: 'sec-stats', name: 'Live Platform Statistics', nameBn: 'প্ল্যাটফর্ম পরিসংখ্যান', type: 'stats', enabled: true, order: 3 },
    { id: 'sec-programs', name: 'Academic Programs (Class 9–NEET/JEE/WBJEE)', nameBn: 'প্রোগ্রামসমূহ', type: 'programs', enabled: true, order: 4 },
    { id: 'sec-courses', name: 'Featured Courses', nameBn: 'জনপ্রিয় কোর্স', type: 'courses', enabled: true, order: 5 },
    { id: 'sec-batches', name: 'Upcoming Batches & Live Classes', nameBn: 'আসন্ন ব্যাচ ও লাইভ ক্লাস', type: 'batches', enabled: true, order: 6 },
    { id: 'sec-why', name: 'Why Choose PHYSICS FORWARD', nameBn: 'কেন PHYSICS FORWARD', type: 'why_choose_us', enabled: true, order: 7 },
    { id: 'sec-about', name: 'About & Faculty Showcase', nameBn: 'আমাদের পরিচয় ও শিক্ষকমণ্ডলী', type: 'faculty', enabled: true, order: 8 },
    { id: 'sec-resources', name: 'Free Physics Toolkit Preview', nameBn: 'ফ্রি ফিজিক্স টুলকিট', type: 'resources', enabled: true, order: 9 },
    { id: 'sec-testimonials', name: 'Student Success Testimonials', nameBn: 'শিক্ষার্থীদের মতামত', type: 'testimonials', enabled: true, order: 10 },
    { id: 'sec-faq', name: 'Frequently Asked Questions', nameBn: 'সাধারণ প্রশ্নোত্তর', type: 'faqs', enabled: true, order: 11 },
    { id: 'sec-app-promo', name: 'Mobile App Experience Promo', nameBn: 'মোবাইল অ্যাপ প্রোমো', type: 'app_promo', enabled: true, order: 12 },
    { id: 'sec-contact', name: 'Admission Enquiry & Contact', nameBn: 'ভর্তি অনুসন্ধান ও যোগাযোগ', type: 'contact', enabled: true, order: 13 },
    { id: 'sec-social', name: 'Official Social Channels', nameBn: 'অফিশিয়াল সোশ্যাল চ্যানেল', type: 'social', enabled: true, order: 14 }
  ];
}

export function buildDefaultNavMenu(): CmsNavItem[] {
  return [
    {
      id: 'nav-home',
      label: 'Home',
      labelBn: 'হোম',
      target: '/',
      targetType: 'internal',
      visible: true,
      order: 1
    },
    {
      id: 'nav-programs',
      label: 'Programs',
      labelBn: 'প্রোগ্রাম',
      target: '/programs',
      targetType: 'internal',
      visible: true,
      order: 2,
      children: [
        { id: 'nav-p-c9', label: 'Class 9 Physics', labelBn: 'নবম শ্রেণী', target: '/programs/class-9', targetType: 'program', visible: true, order: 1 },
        { id: 'nav-p-c10', label: 'Class 10 Board', labelBn: 'দশম শ্রেণী', target: '/programs/class-10', targetType: 'program', visible: true, order: 2 },
        { id: 'nav-p-c11', label: 'Class 11 HS', labelBn: 'একাদশ শ্রেণী', target: '/programs/class-11', targetType: 'program', visible: true, order: 3 },
        { id: 'nav-p-c12', label: 'Class 12 HS', labelBn: 'দ্বাদশ শ্রেণী', target: '/programs/class-12', targetType: 'program', visible: true, order: 4 },
        { id: 'nav-p-neet', label: 'NEET Physics', labelBn: 'NEET ফিজিক্স', target: '/programs/neet', targetType: 'program', visible: true, order: 5 },
        { id: 'nav-p-jee', label: 'JEE Mains', labelBn: 'JEE মেইনস', target: '/programs/jee-mains', targetType: 'program', visible: true, order: 6 },
        { id: 'nav-p-wbjee', label: 'WBJEE Physics', labelBn: 'WBJEE ফিজিক্স', target: '/programs/wbjee', targetType: 'program', visible: true, order: 7 },
        { id: 'nav-p-fnd', label: 'Foundation', labelBn: 'ফাউন্ডেশন', target: '/programs/foundation', targetType: 'program', visible: true, order: 8 }
      ]
    },
    {
      id: 'nav-courses',
      label: 'Courses',
      labelBn: 'কোর্স',
      target: '/courses',
      targetType: 'internal',
      visible: true,
      order: 3
    },
    {
      id: 'nav-faculty',
      label: 'Faculty',
      labelBn: 'শিক্ষকমণ্ডলী',
      target: '/faculty',
      targetType: 'cms_page',
      visible: true,
      order: 4
    },
    {
      id: 'nav-toolkit',
      label: 'Physics Toolkit',
      labelBn: 'ফিজিক্স টুলকিট',
      target: '/physics-tools',
      targetType: 'internal',
      visible: true,
      order: 5
    },
    {
      id: 'nav-about',
      label: 'About',
      labelBn: 'আমাদের কথা',
      target: '/about',
      targetType: 'cms_page',
      visible: true,
      order: 6
    },
    {
      id: 'nav-faq',
      label: 'FAQ',
      labelBn: 'প্রশ্নোত্তর',
      target: '/faq',
      targetType: 'cms_page',
      visible: true,
      order: 7
    },
    {
      id: 'nav-contact',
      label: 'Contact',
      labelBn: 'যোগাযোগ',
      target: '/contact',
      targetType: 'cms_page',
      visible: true,
      order: 8
    }
  ];
}

export function buildDefaultFooterConfig(): CmsFooterConfig {
  return {
    showContact: true,
    showSocial: true,
    showNewsletterOrNotice: true,
    columns: [
      {
        id: 'fcol-programs',
        title: 'Academic Programs',
        titleBn: 'একাডেমিক প্রোগ্রাম',
        order: 1,
        links: [
          { id: 'fl-c9', label: 'Class 9 Physics', labelBn: 'নবম শ্রেণী', target: '/programs/class-9', visible: true },
          { id: 'fl-c10', label: 'Class 10 Board', labelBn: 'দশম শ্রেণী', target: '/programs/class-10', visible: true },
          { id: 'fl-c11', label: 'Class 11 HS', labelBn: 'একাদশ শ্রেণী', target: '/programs/class-11', visible: true },
          { id: 'fl-c12', label: 'Class 12 HS', labelBn: 'দ্বাদশ শ্রেণী', target: '/programs/class-12', visible: true },
          { id: 'fl-neet', label: 'NEET & JEE Mains', labelBn: 'NEET ও JEE মেইনস', target: '/programs/neet', visible: true },
          { id: 'fl-wbjee', label: 'WBJEE & Foundation', labelBn: 'WBJEE ও ফাউন্ডেশন', target: '/programs/wbjee', visible: true }
        ]
      },
      {
        id: 'fcol-platform',
        title: 'Explore Platform',
        titleBn: 'প্ল্যাটফর্ম',
        order: 2,
        links: [
          { id: 'fl-courses', label: 'All Courses', labelBn: 'সকল কোর্স', target: '/courses', visible: true },
          { id: 'fl-batches', label: 'Batches & Schedule', labelBn: 'ব্যাচ ও সময়সূচি', target: '/batches', visible: true },
          { id: 'fl-faculty', label: 'Faculty Mentors', labelBn: 'শিক্ষকমণ্ডলী', target: '/faculty', visible: true },
          { id: 'fl-tools', label: 'Physics Toolkit', labelBn: 'ফিজিক্স টুলকিট', target: '/physics-tools', visible: true },
          { id: 'fl-about', label: 'About Us', labelBn: 'আমাদের পরিচয়', target: '/about', visible: true },
          { id: 'fl-faq', label: 'Student FAQ', labelBn: 'সাধারণ প্রশ্নোত্তর', target: '/faq', visible: true }
        ]
      },
      {
        id: 'fcol-legal',
        title: 'Policies & Support',
        titleBn: 'নীতিমালা ও সহায়তা',
        order: 3,
        links: [
          { id: 'fl-contact', label: 'Contact & Admissions', labelBn: 'যোগাযোগ ও ভর্তি', target: '/contact', visible: true },
          { id: 'fl-privacy', label: 'Privacy Policy', labelBn: 'গোপনীয়তা নীতি', target: '/p/privacy-policy', visible: true },
          { id: 'fl-terms', label: 'Terms of Service', labelBn: 'ব্যবহারের শর্তাবলী', target: '/p/terms', visible: true },
          { id: 'fl-refund', label: 'Refund Policy', labelBn: 'রিফান্ড নীতি', target: '/p/refund-policy', visible: true }
        ]
      }
    ]
  };
}

export function buildDefaultRobotsConfig(): RobotsConfig {
  return {
    allowIndexing: true,
    disallowPaths: [...DEFAULT_DISALLOW_PATHS],
    customRules: ''
  };
}

export function buildDefaultAnalyticsConfig(): WebsiteAnalyticsConfig {
  return {
    provider: 'none',
    enabled: false
  };
}

export function buildDefaultCmsPages(appSettings: AppSettings, nowIso: string): CmsPage[] {
  const wcms = appSettings.websiteCms;
  return [
    {
      id: 'cms-page-about',
      slug: 'about',
      routePath: '/about',
      pageType: 'system',
      title: 'About PHYSICS FORWARD',
      titleBn: 'PHYSICS FORWARD সম্পর্কে',
      excerpt: 'Conceptual mastery in Bengali and English for Class 9–12, NEET, JEE Mains, WBJEE, and Foundation.',
      excerptBn: 'বাংলা ও ইংরেজি মাধ্যমে নবম-দ্বাদশ, NEET, JEE Mains এবং WBJEE-এর কনসেপ্ট-কেন্দ্রিক পদার্থবিজ্ঞান শিক্ষা।',
      status: 'published',
      publishedAt: nowIso,
      languageScope: 'both',
      showInNav: true,
      showInFooter: true,
      includeInSitemap: true,
      version: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
      seo: {
        seoTitle: 'About PHYSICS FORWARD | Understand Physics. Move Forward.',
        seoTitleBn: 'PHYSICS FORWARD সম্পর্কে | বাংলা ও ইংরেজিতে পদার্থবিজ্ঞান শিক্ষা',
        metaDescription: 'Learn about PHYSICS FORWARD, led by Suman Acharya in Contai, Purba Medinipur — structured Physics education in Bengali & English for Class 9–12, NEET, JEE, and WBJEE.',
        metaDescriptionBn: 'সুমন আচার্যের তত্ত্বাবধানে PHYSICS FORWARD-এর লক্ষ্য, শিক্ষাদান পদ্ধতি ও বাংলা-ইংরেজি দ্বিভাষিক পদার্থবিজ্ঞান প্রস্তুতি সম্পর্কে জানুন।',
        robotsDirective: 'index,follow'
      },
      blocks: [
        {
          id: 'abt-blk-1',
          type: 'banner',
          visible: true,
          order: 1,
          title: wcms?.aboutTitle || 'Why PHYSICS FORWARD?',
          titleBn: wcms?.aboutTitleBn || 'কেন PHYSICS FORWARD?',
          subtitle: 'Understand Physics. Move Forward.',
          subtitleBn: 'পদার্থবিজ্ঞানকে গভীরভাবে অনুভব করো, এগিয়ে যাও।',
          body: wcms?.aboutText || 'Founded by Suman Acharya in Contai, Purba Medinipur, PHYSICS FORWARD builds crystal-clear conceptual foundations in Physics through bilingual teaching, numerical problem-solving, live doubt resolution, and structured board + entrance testing.',
          bodyBn: wcms?.aboutTextBn || 'পূর্ব মেদিনীপুরের কাঁথিতে সুমন আচার্যের তত্ত্বাবধানে প্রতিষ্ঠিত PHYSICS FORWARD-এ মুখস্থবিদ্যার বদলে সূত্রের অন্তর্নিহিত যুক্তি, গাণিতিক বিশ্লেষণ ও নিয়মিত মক টেস্টের মাধ্যমে শিক্ষার্থীদের প্রস্তুত করা হয়।',
          ctaText: 'Explore Programs',
          ctaTextBn: 'প্রোগ্রাম দেখুন',
          ctaUrl: '/programs',
          accentTone: 'saffron'
        },
        {
          id: 'abt-blk-2',
          type: 'feature_list',
          visible: true,
          order: 2,
          title: 'Our Pedagogical Pillars',
          titleBn: 'আমাদের শিক্ষাদান পদ্ধতির মূল স্তম্ভ',
          listItems: [
            'Bilingual clarity in Bengali and English technical terminology',
            'Synchronized Student Website & Mobile App progress tracking',
            'Structured chapters, handwritten formula notes, and graded assignments',
            'Direct mentorship and exam-realistic CBT mock series'
          ],
          listItemsBn: [
            'বাংলা ও ইংরেজি উভয় ভাষায় সহজবোধ্য ও পরিভাষা-সম্মত পাঠদান',
            'ওয়েবসাইট ও মোবাইল অ্যাপে একসাথে সিঙ্ক্রোনাইজড লার্নিং',
            'অধ্যায়ভিত্তিক নোটস, ফর্মুলা ব্যাংক এবং শিক্ষক-মূল্যায়িত অ্যাসাইনমেন্ট',
            'বোর্ড ও কম্পিটিটিভ পরীক্ষার উপযোগী লাইভ মক টেস্ট সিরিজ'
          ]
        },
        {
          id: 'abt-blk-3',
          type: 'faculty_grid',
          visible: true,
          order: 3,
          title: 'Academic Leadership & Faculty',
          titleBn: 'আমাদের শিক্ষকমণ্ডলী',
          limit: 6
        }
      ]
    },
    {
      id: 'cms-page-programs',
      slug: 'programs',
      routePath: '/programs',
      pageType: 'system',
      title: 'Academic Programs',
      titleBn: 'একাডেমিক প্রোগ্রামসমূহ',
      excerpt: 'Explore Class 9, Class 10, Class 11, Class 12, NEET, JEE Mains, WBJEE, and Foundation Physics tracks.',
      excerptBn: 'নবম-দ্বাদশ শ্রেণী এবং NEET, JEE মেইনস, WBJEE ও ফাউন্ডেশন প্রোগ্রামসমূহ।',
      status: 'published',
      publishedAt: nowIso,
      languageScope: 'both',
      showInNav: true,
      showInFooter: true,
      includeInSitemap: true,
      version: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
      seo: {
        seoTitle: 'Physics Programs (Class 9–12, NEET, JEE Mains, WBJEE) | PHYSICS FORWARD',
        seoTitleBn: 'পদার্থবিজ্ঞান প্রোগ্রাম (নবম–দ্বাদশ, NEET, JEE, WBJEE) | PHYSICS FORWARD',
        metaDescription: 'Browse all 8 structured Physics learning programs at PHYSICS FORWARD: Class 9, Class 10, Class 11, Class 12, NEET, JEE Mains, WBJEE, and Foundation.',
        robotsDirective: 'index,follow'
      },
      blocks: [
        {
          id: 'prg-blk-1',
          type: 'heading',
          visible: true,
          order: 1,
          title: 'Choose Your Physics Track',
          titleBn: 'তোমার উপযুক্ত পদার্থবিজ্ঞান প্রোগ্রাম বেছে নাও',
          subtitle: 'Each program includes structured chapters, live & recorded classes, assignments, and tests.',
          subtitleBn: 'প্রতিটি প্রোগ্রামে রয়েছে অধ্যায়ভিত্তিক ক্লাস, অ্যাসাইনমেন্ট এবং মক টেস্ট।'
        },
        {
          id: 'prg-blk-2',
          type: 'program_grid',
          visible: true,
          order: 2
        }
      ]
    },
    {
      id: 'cms-page-courses',
      slug: 'courses',
      routePath: '/courses',
      pageType: 'system',
      title: 'Physics Courses',
      titleBn: 'পদার্থবিজ্ঞান কোর্সসমূহ',
      excerpt: 'Published courses with bilingual study materials, recorded lectures, and CBT assessments.',
      excerptBn: 'দ্বিভাষিক স্টাডি মেটেরিয়াল, রেকর্ডেড লেকচার ও মক টেস্টসহ প্রকাশিত কোর্সসমূহ।',
      status: 'published',
      publishedAt: nowIso,
      languageScope: 'both',
      showInNav: true,
      showInFooter: true,
      includeInSitemap: true,
      version: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
      seo: {
        seoTitle: 'All Physics Courses | PHYSICS FORWARD',
        seoTitleBn: 'সকল পদার্থবিজ্ঞান কোর্স | PHYSICS FORWARD',
        metaDescription: 'Enroll in structured Bengali & English Physics courses for WBBSE, WBCHSE, CBSE, NEET, JEE Mains, and WBJEE.',
        robotsDirective: 'index,follow'
      },
      blocks: [
        {
          id: 'crs-blk-1',
          type: 'heading',
          visible: true,
          order: 1,
          title: 'Published Courses',
          titleBn: 'প্রকাশিত কোর্সসমূহ',
          subtitle: 'Inspect free preview lessons and full syllabus details before enrolling.',
          subtitleBn: 'ভর্তির আগে ফ্রি প্রিভিউ লেসন ও সম্পূর্ণ সিলেবাস দেখে নাও।'
        },
        {
          id: 'crs-blk-2',
          type: 'course_grid',
          visible: true,
          order: 2
        }
      ]
    },
    {
      id: 'cms-page-faculty',
      slug: 'faculty',
      routePath: '/faculty',
      pageType: 'system',
      title: 'Our Faculty & Mentors',
      titleBn: 'আমাদের শিক্ষকমণ্ডলী',
      excerpt: 'Meet the experienced Physics educators guiding board and entrance rankers.',
      excerptBn: 'বোর্ড ও এন্ট্রান্স পরীক্ষার্থীদের পথপ্রদর্শক অভিজ্ঞ শিক্ষকমণ্ডলীর সাথে পরিচিত হও।',
      status: 'published',
      publishedAt: nowIso,
      languageScope: 'both',
      showInNav: true,
      showInFooter: true,
      includeInSitemap: true,
      version: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
      seo: {
        seoTitle: 'Physics Faculty & Mentors | PHYSICS FORWARD',
        seoTitleBn: 'শিক্ষকমণ্ডলী | PHYSICS FORWARD',
        metaDescription: 'Meet Suman Acharya and the PHYSICS FORWARD teaching team specializing in Class 9–12 Board, NEET, JEE Mains, and WBJEE Physics.',
        robotsDirective: 'index,follow'
      },
      blocks: [
        {
          id: 'fac-blk-1',
          type: 'heading',
          visible: true,
          order: 1,
          title: 'Dedicated Physics Mentors',
          titleBn: 'অভিজ্ঞ পদার্থবিজ্ঞান শিক্ষকমণ্ডলী',
          subtitle: 'Subject specialists committed to conceptual clarity in Bengali and English.',
          subtitleBn: 'বাংলা ও ইংরেজিতে স্পষ্ট ধারণা তৈরিতে নিবেদিত বিষয়-বিশেষজ্ঞগণ।'
        },
        {
          id: 'fac-blk-2',
          type: 'faculty_grid',
          visible: true,
          order: 2
        }
      ]
    },
    {
      id: 'cms-page-batches',
      slug: 'batches',
      routePath: '/batches',
      pageType: 'system',
      title: 'Live Batches & Academic Schedule',
      titleBn: 'লাইভ ব্যাচ ও সময়সূচি',
      excerpt: 'View ongoing and upcoming live batches with weekly timings and enrollment seats.',
      excerptBn: 'চলমান ও আসন্ন লাইভ ব্যাচের সময়সূচি এবং আসন সংখ্যা দেখুন।',
      status: 'published',
      publishedAt: nowIso,
      languageScope: 'both',
      showInNav: false,
      showInFooter: true,
      includeInSitemap: true,
      version: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
      seo: {
        seoTitle: 'Live Batches & Schedule | PHYSICS FORWARD',
        seoTitleBn: 'লাইভ ব্যাচ ও সময়সূচি | PHYSICS FORWARD',
        metaDescription: 'Check active live Physics batch schedules for Class 9–12, NEET, JEE Mains, and WBJEE.',
        robotsDirective: 'index,follow'
      },
      blocks: [
        {
          id: 'bat-blk-1',
          type: 'heading',
          visible: true,
          order: 1,
          title: 'Active & Upcoming Batches',
          titleBn: 'চলমান ও আসন্ন ব্যাচসমূহ',
          subtitle: 'All batch timings synchronize across Student Website, Mobile App, and Teacher Portal.',
          subtitleBn: 'সকল ব্যাচের সময়সূচি ওয়েবসাইট ও মোবাইল অ্যাপে সরাসরি আপডেট হয়।'
        },
        {
          id: 'bat-blk-2',
          type: 'course_grid',
          visible: true,
          order: 2,
          limit: 6
        }
      ]
    },
    {
      id: 'cms-page-faq',
      slug: 'faq',
      routePath: '/faq',
      pageType: 'system',
      title: 'Frequently Asked Questions',
      titleBn: 'সাধারণ প্রশ্নোত্তর (FAQ)',
      excerpt: 'Answers about batches, Bengali/English medium classes, recorded backups, and exams.',
      excerptBn: 'ব্যাচ, বাংলা/ইংরেজি মাধ্যম, রেকর্ডেড ক্লাস এবং পরীক্ষা সংক্রান্ত সাধারণ প্রশ্নোত্তর।',
      status: 'published',
      publishedAt: nowIso,
      languageScope: 'both',
      showInNav: true,
      showInFooter: true,
      includeInSitemap: true,
      version: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
      seo: {
        seoTitle: 'Frequently Asked Questions | PHYSICS FORWARD',
        seoTitleBn: 'সাধারণ প্রশ্নোত্তর | PHYSICS FORWARD',
        metaDescription: 'Get answers to common questions about PHYSICS FORWARD admission, fees, bilingual study notes, live & recorded classes, and mock exams.',
        robotsDirective: 'index,follow'
      },
      blocks: [
        {
          id: 'faq-blk-1',
          type: 'heading',
          visible: true,
          order: 1,
          title: 'How Can We Help You?',
          titleBn: 'আপনার সাধারণ প্রশ্নের উত্তর',
          subtitle: 'Everything students and parents ask before joining PHYSICS FORWARD.',
          subtitleBn: 'ভর্তি, ক্লাস ও পরীক্ষা সম্পর্কে শিক্ষার্থী ও অভিভাবকদের সাধারণ প্রশ্ন।'
        },
        {
          id: 'faq-blk-2',
          type: 'faq',
          visible: true,
          order: 2
        },
        {
          id: 'faq-blk-3',
          type: 'cta',
          visible: true,
          order: 3,
          title: 'Still have a question?',
          titleBn: 'আরও কিছু জানার আছে?',
          subtitle: 'Reach our academic counseling desk directly.',
          subtitleBn: 'আমাদের একাডেমিক কাউন্সেলিং টিমের সাথে সরাসরি যোগাযোগ করুন।',
          ctaText: 'Contact Counseling Desk',
          ctaTextBn: 'যোগাযোগ করুন',
          ctaUrl: '/contact'
        }
      ]
    },
    {
      id: 'cms-page-contact',
      slug: 'contact',
      routePath: '/contact',
      pageType: 'system',
      title: 'Contact & Admission Desk',
      titleBn: 'যোগাযোগ ও ভর্তি তথ্য',
      excerpt: 'Connect with PHYSICS FORWARD in Contai, Purba Medinipur or send an admission enquiry online.',
      excerptBn: 'কাঁথি, পূর্ব মেদিনীপুরে PHYSICS FORWARD-এর সাথে সরাসরি যোগাযোগ করুন বা অনলাইনে অনুসন্ধান পাঠান।',
      status: 'published',
      publishedAt: nowIso,
      languageScope: 'both',
      showInNav: true,
      showInFooter: true,
      includeInSitemap: true,
      version: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
      seo: {
        seoTitle: 'Contact Us | PHYSICS FORWARD (Contai, West Bengal)',
        seoTitleBn: 'যোগাযোগ করুন | PHYSICS FORWARD',
        metaDescription: 'Contact PHYSICS FORWARD via phone (+91 8972263462), email (suman.acharya.980967@outlook.com), or online admission enquiry form.',
        robotsDirective: 'index,follow'
      },
      blocks: [
        {
          id: 'cnt-blk-1',
          type: 'contact_block',
          visible: true,
          order: 1,
          title: 'Get in Touch with PHYSICS FORWARD',
          titleBn: 'PHYSICS FORWARD-এর সাথে যোগাযোগ করুন',
          subtitle: 'Call, WhatsApp, email, or submit an admission enquiry below.',
          subtitleBn: 'ফোন, হোয়াটসঅ্যাপ, ইমেইল অথবা নিচের ফর্মের মাধ্যমে যোগাযোগ করুন।'
        }
      ]
    },
    {
      id: 'cms-page-privacy',
      slug: 'privacy-policy',
      routePath: '/p/privacy-policy',
      pageType: 'legal',
      title: 'Privacy Policy',
      titleBn: 'গোপনীয়তা নীতি',
      status: 'published',
      publishedAt: nowIso,
      languageScope: 'both',
      includeInSitemap: true,
      version: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
      seo: {
        seoTitle: 'Privacy Policy | PHYSICS FORWARD',
        metaDescription: 'How PHYSICS FORWARD handles student profile, academic progress, and payment security.',
        robotsDirective: 'index,follow'
      },
      blocks: [
        {
          id: 'leg-priv-1',
          type: 'text',
          visible: true,
          order: 1,
          title: 'Privacy Policy',
          titleBn: 'গোপনীয়তা নীতি',
          body: wcms?.legalPages?.privacyPolicy || 'PHYSICS FORWARD collects only essential student identity, enrollment, and academic progress data needed to deliver classes, evaluations, and receipts securely.',
          bodyBn: wcms?.legalPages?.privacyPolicyBn || 'PHYSICS FORWARD শুধুমাত্র ক্লাস, মূল্যায়ন ও ভর্তি সংক্রান্ত পরিষেবার প্রয়োজনে শিক্ষার্থীর তথ্য নিরাপদে সংরক্ষণ করে।'
        }
      ]
    },
    {
      id: 'cms-page-terms',
      slug: 'terms',
      routePath: '/p/terms',
      pageType: 'legal',
      title: 'Terms of Service',
      titleBn: 'ব্যবহারের শর্তাবলী',
      status: 'published',
      publishedAt: nowIso,
      languageScope: 'both',
      includeInSitemap: true,
      version: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
      seo: {
        seoTitle: 'Terms of Service | PHYSICS FORWARD',
        metaDescription: 'Terms governing use of PHYSICS FORWARD Student Website, Mobile App, and study materials.',
        robotsDirective: 'index,follow'
      },
      blocks: [
        {
          id: 'leg-term-1',
          type: 'text',
          visible: true,
          order: 1,
          title: 'Terms of Service',
          titleBn: 'ব্যবহারের শর্তাবলী',
          body: wcms?.legalPages?.termsOfService || 'All PHYSICS FORWARD video lectures, notes, formula sheets, and mock exams are licensed solely for individual enrolled students and may not be redistributed.',
          bodyBn: wcms?.legalPages?.termsOfServiceBn || 'PHYSICS FORWARD-এর সকল ভিডিও লেকচার, নোটস ও টেস্ট শুধুমাত্র নিবন্ধিত শিক্ষার্থীর ব্যক্তিগত অনুশীলনের জন্য।'
        }
      ]
    },
    {
      id: 'cms-page-refund',
      slug: 'refund-policy',
      routePath: '/p/refund-policy',
      pageType: 'legal',
      title: 'Refund & Cancellation Policy',
      titleBn: 'রিফান্ড ও বাতিলকরণ নীতি',
      status: 'published',
      publishedAt: nowIso,
      languageScope: 'both',
      includeInSitemap: true,
      version: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
      seo: {
        seoTitle: 'Refund Policy | PHYSICS FORWARD',
        metaDescription: 'Course enrollment refund and batch transfer guidelines for PHYSICS FORWARD.',
        robotsDirective: 'index,follow'
      },
      blocks: [
        {
          id: 'leg-ref-1',
          type: 'text',
          visible: true,
          order: 1,
          title: 'Refund & Cancellation Policy',
          titleBn: 'রিফান্ড নীতি',
          body: wcms?.legalPages?.refundPolicy || 'Refund requests for eligible courses are reviewed within 7 days of enrollment as per institutional policy.',
          bodyBn: wcms?.legalPages?.refundPolicyBn || 'কোর্স ভর্তির ৭ দিনের মধ্যে উপযুক্ত কারণে রিফান্ড আবেদন পর্যালোচনা করা হয়।'
        }
      ]
    }
  ];
}

export function normalizeWebsiteCmsConfig(raw: WebsiteCmsConfig | undefined, appSettings: AppSettings): WebsiteCmsConfig {
  const base: WebsiteCmsConfig = raw
    ? { ...raw }
    : {
        publishStatus: 'published',
        heroHeadline: 'Understand Physics. Move Forward.',
        heroHeadlineBn: 'পদার্থবিজ্ঞানকে গভীরভাবে অনুভব করো।',
        heroSubheadline: 'Master Class 9–12 Board & NEET / JEE / WBJEE Physics in Bengali & English.',
        heroSubheadlineBn: 'বাংলা ও ইংরেজিতে নবম–দ্বাদশ এবং NEET / JEE / WBJEE পদার্থবিজ্ঞানের সম্পূর্ণ প্রস্তুতি।',
        heroBadge: 'PHYSICS FORWARD • Contai & Online',
        heroBadgeBn: 'ফিজিক্স ফরওয়ার্ড • অনলাইন ও অফলাইন'
      };

  base.publishStatus = base.publishStatus || 'published';
  base.heroDescription =
    base.heroDescription ||
    'Structured chapters, crystal-clear numerical problem solving, bilingual notes, live doubt sessions, and CBT mock tests unified across Website and Mobile App.';
  base.heroDescriptionBn =
    base.heroDescriptionBn ||
    'অধ্যায়ভিত্তিক কাঠামোবদ্ধ ক্লাস, গাণিতিক সমস্যার সমাধান, বাংলা-ইংরেজি নোটস, লাইভ ডাউট সেশন এবং অনলাইন মক টেস্ট—ওয়েবসাইট ও মোবাইল অ্যাপে একসাথে।';
  base.heroPrimaryCtaText = base.heroPrimaryCtaText || 'Explore Programs';
  base.heroPrimaryCtaTextBn = base.heroPrimaryCtaTextBn || 'প্রোগ্রাম দেখুন';
  base.heroPrimaryCtaUrl = base.heroPrimaryCtaUrl || '/programs';
  base.heroSecondaryCtaText = base.heroSecondaryCtaText || 'Student Login';
  base.heroSecondaryCtaTextBn = base.heroSecondaryCtaTextBn || 'শিক্ষার্থী লগইন';
  base.heroSecondaryCtaUrl = base.heroSecondaryCtaUrl || '/dashboard';
  base.heroBannerAlt = base.heroBannerAlt || 'PHYSICS FORWARD classroom and Physics study banner';
  base.heroBannerAltBn = base.heroBannerAltBn || 'PHYSICS FORWARD পদার্থবিজ্ঞান ক্লাস ব্যানার';

  base.appPromo = base.appPromo || {
    enabled: true,
    badge: 'Unified Web & Mobile Account',
    badgeBn: 'একটি অ্যাকাউন্টে ওয়েব ও মোবাইল',
    title: 'Learn Seamlessly Across Website & Student App',
    titleBn: 'ওয়েবসাইট ও মোবাইল অ্যাপে নিরবচ্ছিন্ন পড়াশোনা',
    description:
      'Your enrolled courses, live class reminders, bookmarks, exam attempts, and Physics Toolkit stay synchronized in real time.',
    descriptionBn:
      'তোমার এনরোল করা কোর্স, লাইভ ক্লাস রিমাইন্ডার, বুকমার্ক, পরীক্ষার ফলাফল এবং ফিজিক্স টুলকিট সর্বদা সিঙ্ক্রোনাইজড থাকে।',
    ctaText: 'Open Student App View',
    ctaTextBn: 'স্টুডেন্ট অ্যাপ খুলুন',
    ctaUrl: '/student-app'
  };

  // Ensure sections cover all WebsiteHome section IDs while keeping custom ordering
  const defaultSections = buildDefaultHomepageSections();
  const existingSecMap = new Map<string, CmsHomepageSectionConfig>();
  (Array.isArray(base.sections) ? base.sections : []).forEach(s => {
    if (s?.id) existingSecMap.set(s.id, s);
  });
  const mergedSections: CmsHomepageSectionConfig[] = defaultSections.map(def => {
    const existing = existingSecMap.get(def.id);
    if (existing) {
      return {
        ...def,
        ...existing,
        nameBn: existing.nameBn || def.nameBn,
        type: existing.type || def.type
      };
    }
    return def;
  });
  mergedSections.sort((a, b) => a.order - b.order);
  base.sections = mergedSections;

  // Normalize testimonials & FAQs with full CMS lifecycle metadata
  base.testimonials = (Array.isArray(base.testimonials) ? base.testimonials : []).map((t, idx) => ({
    ...t,
    status: t.status || 'published',
    consentObtained: t.consentObtained !== false,
    language: t.language || 'both',
    order: typeof t.order === 'number' ? t.order : idx + 1
  }));
  base.faqs = (Array.isArray(base.faqs) ? base.faqs : []).map((f, idx) => ({
    ...f,
    published: f.published !== false,
    language: f.language || 'both',
    order: typeof f.order === 'number' ? f.order : idx + 1,
    placements: Array.isArray(f.placements) && f.placements.length > 0 ? f.placements : ['home', 'faq']
  }));

  base.navigationMenu =
    Array.isArray(base.navigationMenu) && base.navigationMenu.length > 0
      ? base.navigationMenu
      : buildDefaultNavMenu();
  base.footerConfig = base.footerConfig?.columns?.length
    ? base.footerConfig
    : buildDefaultFooterConfig();
  base.robotsConfig = base.robotsConfig || buildDefaultRobotsConfig();
  base.analyticsConfig = base.analyticsConfig || buildDefaultAnalyticsConfig();
  if (appSettings.brandLogo && !base.ogImageUrl) {
    base.ogImageUrl = appSettings.brandLogo;
  }
  return base;
}

export function buildPublicCmsBundle(db: DatabaseState): CmsPublicBundle {
  runCmsScheduler(db);
  const wcms = normalizeWebsiteCmsConfig(db.appSettings?.websiteCms, db.appSettings);
  const publishedPages = (db.cmsPages || [])
    .filter(p => p.status === 'published')
    .map(p => ({
      ...p,
      blocks: (p.blocks || []).filter(b => b.visible !== false).sort((a, b) => a.order - b.order)
    }));

  const publicWebsiteCms: WebsiteCmsConfig = {
    ...wcms,
    testimonials: (wcms.testimonials || [])
      .filter(t => t.status === 'published')
      .sort((a, b) => (a.order ?? 99) - (b.order ?? 99)),
    faqs: (wcms.faqs || [])
      .filter(f => f.published !== false)
      .sort((a, b) => (a.order ?? 99) - (b.order ?? 99)),
    sections: (wcms.sections || []).filter(s => s.enabled !== false).sort((a, b) => a.order - b.order)
  };

  const publicPrograms = (db.programs || [])
    .filter(p => p.active && !p.archived && p.displayOnWebsite !== false)
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

  const publicNav = (wcms.navigationMenu || [])
    .filter(n => n.visible !== false)
    .sort((a, b) => a.order - b.order)
    .map(n => ({
      ...n,
      children: n.children ? n.children.filter(c => c.visible !== false).sort((a, b) => a.order - b.order) : undefined
    }));

  const publicFooter: CmsFooterConfig = {
    ...(wcms.footerConfig || buildDefaultFooterConfig()),
    columns: ((wcms.footerConfig || buildDefaultFooterConfig()).columns || [])
      .sort((a, b) => a.order - b.order)
      .map(col => ({
        ...col,
        links: (col.links || []).filter(l => l.visible !== false)
      }))
  };

  const activeRedirects = (db.cmsRedirects || [])
    .filter(r => r.active)
    .map(r => ({ fromPath: r.fromPath, toPath: r.toPath, statusCode: r.statusCode }));

  const faculty = buildPublicFacultyList(db);
  const analyticsConfig = wcms.analyticsConfig || buildDefaultAnalyticsConfig();
  const robotsAllowIndexing = wcms.robotsConfig?.allowIndexing !== false;

  const fingerprintObj = {
    pages: publishedPages.map(p => `${p.id}:${p.version}:${p.updatedAt}`),
    programs: publicPrograms.map(p => `${p.id}:${p.slug || p.code}:${p.updatedAt || ''}`),
    faculty: faculty.map(f => `${f.id}:${f.displayOrder}:${f.designation}`),
    redirects: activeRedirects,
    hero: `${publicWebsiteCms.heroHeadline}:${publicWebsiteCms.publishStatus}`,
    nav: publicNav.length,
    robotsAllowIndexing,
    analyticsProvider: analyticsConfig.provider
  };
  const etag = `"cms-${crypto.createHash('sha256').update(JSON.stringify(fingerprintObj)).digest('hex').slice(0, 16)}"`;

  if (cachedPublicBundle && cachedPublicBundleKey === etag) {
    return cachedPublicBundle;
  }

  const bundle: CmsPublicBundle = {
    etag,
    generatedAt: new Date().toISOString(),
    websiteCms: publicWebsiteCms,
    pages: publishedPages,
    navigationMenu: publicNav,
    footerConfig: publicFooter,
    faculty,
    programs: publicPrograms,
    redirects: activeRedirects,
    analyticsConfig,
    robotsAllowIndexing
  };
  cachedPublicBundle = bundle;
  cachedPublicBundleKey = etag;
  return bundle;
}

export function buildRobotsTxt(db: DatabaseState, origin: string): string {
  const robots = db.appSettings?.websiteCms?.robotsConfig || buildDefaultRobotsConfig();
  if (!robots.allowIndexing) {
    return ['User-agent: *', 'Disallow: /', '', `Sitemap: ${origin}/sitemap.xml`, ''].join('\n');
  }
  const lines = ['User-agent: *', 'Allow: /'];
  const disallows = Array.isArray(robots.disallowPaths) && robots.disallowPaths.length > 0
    ? robots.disallowPaths
    : DEFAULT_DISALLOW_PATHS;
  for (const d of disallows) {
    const clean = d.trim();
    if (clean.startsWith('/')) {
      lines.push(`Disallow: ${clean}`);
    }
  }
  if (robots.customRules && robots.customRules.trim()) {
    lines.push('');
    lines.push(robots.customRules.trim());
  }
  lines.push('');
  lines.push(`Sitemap: ${origin}/sitemap.xml`);
  lines.push('');
  return lines.join('\n');
}

export function buildSitemapXml(db: DatabaseState, origin: string): string {
  runCmsScheduler(db);
  const escXml = (s: string) =>
    String(s || '').replace(/[<>&'"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c] || c));

  const activeLangs = (db.localizationLanguages || []).filter(l => l.active).map(l => l.code);
  const langCodes = activeLangs.length > 0 ? activeLangs : ['bn', 'en'];
  const entries = new Map<string, { path: string; lastmod: string; changefreq: string; priority: string }>();

  const addUrl = (routePath: string, lastmod: string, changefreq: string, priority: string) => {
    const clean = normalizeRoutePath(routePath);
    if (RESERVED_PORTAL_PREFIXES.some(p => clean === p || clean.startsWith(p + '/'))) return;
    if (!entries.has(clean)) {
      entries.set(clean, { path: clean, lastmod, changefreq, priority });
    }
  };

  const today = new Date().toISOString().split('T')[0];
  addUrl('/', today, 'daily', '1.0');
  addUrl('/physics-tools', today, 'weekly', '0.8');

  // Published CMS Pages (excluding noindex and includeInSitemap === false)
  for (const p of db.cmsPages || []) {
    if (p.status !== 'published') continue;
    if (p.includeInSitemap === false) continue;
    if (p.seo?.robotsDirective?.toLowerCase().includes('noindex')) continue;
    const path = p.routePath || (p.pageType === 'custom' ? `/p/${p.slug}` : `/${p.slug}`);
    addUrl(path, (p.updatedAt || today).split('T')[0], 'weekly', p.pageType === 'legal' ? '0.4' : '0.8');
  }

  // Active Public Programs
  for (const pr of db.programs || []) {
    if (!pr.active || pr.archived || pr.displayOnWebsite === false) continue;
    if (pr.seo?.robotsDirective?.toLowerCase().includes('noindex')) continue;
    const slug = slugifyTitle(pr.slug || pr.code);
    if (slug) {
      addUrl(`/programs/${slug}`, (pr.updatedAt || today).split('T')[0], 'weekly', '0.85');
    }
  }

  // Published Public Courses
  for (const c of db.courses || []) {
    const isPub = c.published && !c.archived && (c.publicationStatus || c.status || 'published') === 'published' && c.displayOnWebsite !== false;
    if (!isPub) continue;
    if (c.seo?.robotsDirective?.toLowerCase().includes('noindex')) continue;
    const slug = slugifyTitle(c.slug || c.title || c.id);
    if (slug) {
      addUrl(`/courses/${slug}`, (c.updatedAt || today).split('T')[0], 'weekly', '0.85');
    }
  }

  // Published Public Toolkit Formulas/Concepts
  for (const f of db.toolkitFormulas || []) {
    if (f.status === 'published' && f.accessScope === 'public' && f.seo?.slug) {
      addUrl(`/physics-tools?formula=${encodeURIComponent(f.id)}`, (f.updatedAt || today).split('T')[0], 'monthly', '0.6');
    }
  }

  const xmlItems = Array.from(entries.values())
    .map(item => {
      const loc = `${origin}${item.path === '/' ? '/' : item.path}`;
      const hreflangTags = langCodes
        .map(code => {
          const sep = loc.includes('?') ? '&' : '?';
          return `    <xhtml:link rel="alternate" hreflang="${escXml(code)}" href="${escXml(`${loc}${sep}lang=${code}`)}" />`;
        })
        .join('\n');
      return `  <url>\n    <loc>${escXml(loc)}</loc>\n${hreflangTags}\n    <lastmod>${escXml(item.lastmod)}</lastmod>\n    <changefreq>${item.changefreq}</changefreq>\n    <priority>${item.priority}</priority>\n  </url>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${xmlItems}\n</urlset>`;
}

export function computeSeoDiagnostics(db: DatabaseState): SeoDiagnosticsReport {
  runCmsScheduler(db);
  const issues: SeoDiagnosticItem[] = [];
  const seenTitles = new Map<string, string>();
  const seenDescriptions = new Map<string, string>();
  const seenSlugs = new Map<string, string>();

  let missingTitleCount = 0;
  let missingDescriptionCount = 0;
  let duplicateSlugCount = 0;
  let duplicateTitleCount = 0;
  let brokenInternalLinksCount = 0;

  const wcms = normalizeWebsiteCmsConfig(db.appSettings?.websiteCms, db.appSettings);
  const robotsAllowIndexing = wcms.robotsConfig?.allowIndexing !== false;
  const analyticsProvider = wcms.analyticsConfig?.provider || 'none';
  const analyticsConfigured = Boolean(analyticsProvider !== 'none' && wcms.analyticsConfig?.measurementId?.trim());

  if (!robotsAllowIndexing) {
    issues.push({
      id: 'diag-robots-noindex',
      severity: 'warning',
      entityType: 'robots',
      entityTitle: 'robots.txt Indexing Disabled',
      path: '/robots.txt',
      message: 'robots.txt currently disallows search engine crawling across "/". Enable indexing when ready for production launch.'
    });
  }

  if (!analyticsConfigured) {
    issues.push({
      id: 'diag-analytics-none',
      severity: 'info',
      entityType: 'analytics',
      entityTitle: 'Website Analytics',
      message: 'Analytics not configured — no tracking scripts or fabricated search metrics are injected.'
    });
  }

  // Homepage SEO check
  if (!wcms.seoTitle?.trim()) {
    missingTitleCount++;
    issues.push({
      id: 'diag-home-title',
      severity: 'warning',
      entityType: 'page',
      entityTitle: 'Homepage',
      path: '/',
      message: 'Homepage SEO title is missing.'
    });
  }
  if (!wcms.metaDescription?.trim()) {
    missingDescriptionCount++;
    issues.push({
      id: 'diag-home-desc',
      severity: 'warning',
      entityType: 'page',
      entityTitle: 'Homepage',
      path: '/',
      message: 'Homepage meta description is missing.'
    });
  }

  // Published CMS Pages
  const validRoutes = new Set<string>([
    '/',
    '/about',
    '/programs',
    '/courses',
    '/faculty',
    '/batches',
    '/faq',
    '/contact',
    '/physics-tools',
    '/dashboard',
    '/student-app'
  ]);
  for (const p of db.cmsPages || []) {
    if (p.status === 'published') {
      validRoutes.add(normalizeRoutePath(p.routePath));
      if (p.pageType === 'custom') validRoutes.add(`/p/${slugifyTitle(p.slug)}`);
    }
    if (p.status === 'archived') continue;
    const slugKey = `page:${slugifyTitle(p.slug)}`;
    if (seenSlugs.has(slugKey)) {
      duplicateSlugCount++;
      issues.push({
        id: `diag-dup-slug-${p.id}`,
        severity: 'error',
        entityType: 'page',
        entityId: p.id,
        entityTitle: p.title,
        path: p.routePath,
        message: `Duplicate page slug "${p.slug}" conflicts with "${seenSlugs.get(slugKey)}".`
      });
    } else {
      seenSlugs.set(slugKey, p.title);
    }

    const title = (p.seo?.seoTitle || p.title || '').trim();
    const desc = (p.seo?.metaDescription || p.excerpt || '').trim();
    if (!p.seo?.seoTitle?.trim()) {
      missingTitleCount++;
      issues.push({
        id: `diag-page-title-${p.id}`,
        severity: 'warning',
        entityType: 'page',
        entityId: p.id,
        entityTitle: p.title,
        path: p.routePath,
        message: 'Dedicated SEO title is not set (falling back to page title).'
      });
    }
    if (!desc) {
      missingDescriptionCount++;
      issues.push({
        id: `diag-page-desc-${p.id}`,
        severity: 'warning',
        entityType: 'page',
        entityId: p.id,
        entityTitle: p.title,
        path: p.routePath,
        message: 'Meta description is missing.'
      });
    } else if (desc.length < 50 || desc.length > 165) {
      issues.push({
        id: `diag-page-desclen-${p.id}`,
        severity: 'info',
        entityType: 'page',
        entityId: p.id,
        entityTitle: p.title,
        path: p.routePath,
        message: `Meta description length is ${desc.length} chars (recommended: 70–160 chars).`
      });
    }

    if (title) {
      const tNorm = title.toLowerCase();
      if (seenTitles.has(tNorm)) {
        duplicateTitleCount++;
        issues.push({
          id: `diag-dup-title-${p.id}`,
          severity: 'warning',
          entityType: 'page',
          entityId: p.id,
          entityTitle: p.title,
          path: p.routePath,
          message: `Duplicate SEO title matches "${seenTitles.get(tNorm)}".`
        });
      } else {
        seenTitles.set(tNorm, p.title);
      }
    }
    if (desc) {
      const dNorm = desc.toLowerCase();
      if (seenDescriptions.has(dNorm)) {
        issues.push({
          id: `diag-dup-desc-${p.id}`,
          severity: 'info',
          entityType: 'page',
          entityId: p.id,
          entityTitle: p.title,
          path: p.routePath,
          message: `Meta description duplicates "${seenDescriptions.get(dNorm)}".`
        });
      } else {
        seenDescriptions.set(dNorm, p.title);
      }
    }
  }

  // Programs
  for (const pr of db.programs || []) {
    if (pr.archived || !pr.active) continue;
    const slug = slugifyTitle(pr.slug || pr.code);
    validRoutes.add(`/programs/${slug}`);
    const slugKey = `program:${slug}`;
    if (seenSlugs.has(slugKey)) {
      duplicateSlugCount++;
      issues.push({
        id: `diag-prog-dup-${pr.id}`,
        severity: 'error',
        entityType: 'program',
        entityId: pr.id,
        entityTitle: pr.name,
        path: `/programs/${slug}`,
        message: `Duplicate program slug "${slug}" with "${seenSlugs.get(slugKey)}".`
      });
    } else {
      seenSlugs.set(slugKey, pr.name);
    }
    if (!pr.seo?.seoTitle?.trim()) missingTitleCount++;
    if (!pr.seo?.metaDescription?.trim() && !pr.tagline?.trim()) missingDescriptionCount++;
  }

  // Courses
  for (const c of db.courses || []) {
    if (c.archived || !c.published) continue;
    const slug = slugifyTitle(c.slug || c.title || c.id);
    validRoutes.add(`/courses/${slug}`);
    const slugKey = `course:${slug}`;
    if (seenSlugs.has(slugKey)) {
      duplicateSlugCount++;
      issues.push({
        id: `diag-crs-dup-${c.id}`,
        severity: 'error',
        entityType: 'course',
        entityId: c.id,
        entityTitle: c.title,
        path: `/courses/${slug}`,
        message: `Duplicate course slug "${slug}" with "${seenSlugs.get(slugKey)}".`
      });
    } else {
      seenSlugs.set(slugKey, c.title);
    }
    if (!c.seo?.seoTitle?.trim()) missingTitleCount++;
    if (!c.seo?.metaDescription?.trim() && !c.description?.trim()) missingDescriptionCount++;
  }

  // Add active redirects targets & check internal links in nav/footer
  for (const r of db.cmsRedirects || []) {
    if (r.active) validRoutes.add(normalizeRoutePath(r.fromPath));
  }

  const checkNavOrFooterLink = (label: string, target: string, sourceLabel: string) => {
    if (!target || !target.startsWith('/')) return;
    const pathOnly = normalizeRoutePath(target.split('?')[0].split('#')[0]);
    if (RESERVED_PORTAL_PREFIXES.some(p => pathOnly === p || pathOnly.startsWith(p + '/'))) return;
    if (!validRoutes.has(pathOnly)) {
      brokenInternalLinksCount++;
      issues.push({
        id: `diag-broken-${sourceLabel}-${label}-${pathOnly}`.slice(0, 80),
        severity: 'error',
        entityType: 'page',
        entityTitle: `${sourceLabel}: ${label}`,
        path: pathOnly,
        message: `Internal link points to "${pathOnly}" which does not match any published route or redirect.`
      });
    }
  };

  for (const nav of wcms.navigationMenu || []) {
    if (nav.visible) checkNavOrFooterLink(nav.label, nav.target, 'Navigation');
    for (const child of nav.children || []) {
      if (child.visible) checkNavOrFooterLink(child.label, child.target, 'Navigation');
    }
  }
  for (const col of wcms.footerConfig?.columns || []) {
    for (const lnk of col.links || []) {
      if (lnk.visible) checkNavOrFooterLink(lnk.label, lnk.target, 'Footer');
    }
  }

  const totalIndexableUrls =
    1 + // homepage
    (db.cmsPages || []).filter(p => p.status === 'published' && p.includeInSitemap !== false && !p.seo?.robotsDirective?.includes('noindex')).length +
    (db.programs || []).filter(p => p.active && !p.archived && p.displayOnWebsite !== false).length +
    (db.courses || []).filter(c => c.published && !c.archived && (c.publicationStatus || c.status || 'published') === 'published').length;

  return {
    checkedAt: new Date().toISOString(),
    totalIndexableUrls,
    missingTitleCount,
    missingDescriptionCount,
    duplicateSlugCount,
    duplicateTitleCount,
    brokenInternalLinksCount,
    activeRedirectsCount: (db.cmsRedirects || []).filter(r => r.active).length,
    robotsAllowIndexing,
    analyticsConfigured,
    analyticsProvider,
    issues
  };
}

export interface ResolvedServerPageMeta {
  title: string;
  description: string;
  canonicalUrl: string;
  robots: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  twitterCard: string;
  jsonLd: Record<string, unknown>[];
  isNotFound: boolean;
  redirect?: { toPath: string; statusCode: 301 | 302 };
}

export function resolveServerMetaForUrl(
  db: DatabaseState,
  reqPath: string,
  origin: string,
  query: Record<string, unknown>
): ResolvedServerPageMeta {
  const normPath = normalizeRoutePath(reqPath);
  const wcms = normalizeWebsiteCmsConfig(db.appSettings?.websiteCms, db.appSettings);
  const brand = db.appSettings?.brandName || 'PHYSICS FORWARD';
  const defaultImg = wcms.ogImageUrl || db.appSettings?.brandLogo || '';
  const absImg = defaultImg.startsWith('/') ? `${origin}${defaultImg}` : defaultImg;

  // 1. Check active CMS Redirects first
  const matchedRedir = (db.cmsRedirects || []).find(r => r.active && normalizeRoutePath(r.fromPath) === normPath);
  if (matchedRedir) {
    return {
      title: brand,
      description: '',
      canonicalUrl: `${origin}${normPath}`,
      robots: 'noindex,nofollow',
      ogTitle: brand,
      ogDescription: '',
      ogImage: absImg,
      twitterCard: 'summary_large_image',
      jsonLd: [],
      isNotFound: false,
      redirect: { toPath: matchedRedir.toPath, statusCode: matchedRedir.statusCode }
    };
  }

  const orgSchema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    name: brand,
    url: origin,
    description: db.appSettings?.tagline || 'Understand Physics. Move Forward.',
    telephone: db.appSettings?.contactPhone || undefined,
    email: db.appSettings?.contactEmail || undefined,
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Contai',
      addressRegion: 'West Bengal',
      addressCountry: 'IN'
    },
    sameAs: (db.appSettings?.socialChannels || []).filter(s => s.enabled && s.url).map(s => s.url)
  };

  // Portal routes return 200 with noindex so crawlers don't index authenticated panels
  if (
    normPath === '/admin' ||
    normPath === '/teacher' ||
    normPath === '/dashboard' ||
    normPath === '/student-app' ||
    normPath.startsWith('/admin/') ||
    normPath.startsWith('/teacher/')
  ) {
    return {
      title: `${brand} Portal`,
      description: db.appSettings?.tagline || 'PHYSICS FORWARD Learning Portal',
      canonicalUrl: `${origin}${normPath}`,
      robots: 'noindex,nofollow',
      ogTitle: `${brand} Portal`,
      ogDescription: db.appSettings?.tagline || '',
      ogImage: absImg,
      twitterCard: 'summary',
      jsonLd: [],
      isNotFound: false
    };
  }

  // Program detail route /programs/:slug or ?program=
  const progSlugParam = normPath.startsWith('/programs/') ? normPath.slice('/programs/'.length) : String(query.program || '').trim();
  if (progSlugParam) {
    const prog = (db.programs || []).find(
      p => p.active && !p.archived && (slugifyTitle(p.slug || p.code) === slugifyTitle(progSlugParam) || p.id === progSlugParam || p.code === progSlugParam)
    );
    if (!prog) {
      return {
        title: `Page Not Found | ${brand}`,
        description: 'The requested program could not be found.',
        canonicalUrl: `${origin}${normPath}`,
        robots: 'noindex,nofollow',
        ogTitle: `Page Not Found | ${brand}`,
        ogDescription: '',
        ogImage: absImg,
        twitterCard: 'summary',
        jsonLd: [],
        isNotFound: true
      };
    }
    const slug = slugifyTitle(prog.slug || prog.code);
    const title = prog.seo?.seoTitle || `${prog.name} | ${brand}`;
    const desc = prog.seo?.metaDescription || prog.tagline || prog.description.slice(0, 160);
    return {
      title,
      description: desc,
      canonicalUrl: prog.seo?.canonicalUrl || `${origin}/programs/${slug}`,
      robots: prog.seo?.robotsDirective || (wcms.robotsConfig?.allowIndexing === false ? 'noindex,nofollow' : 'index,follow'),
      ogTitle: prog.seo?.ogTitle || title,
      ogDescription: prog.seo?.ogDescription || desc,
      ogImage: prog.seo?.ogImageUrl || prog.bannerUrl || prog.imageUrl || absImg,
      twitterCard: prog.seo?.twitterCard || 'summary_large_image',
      jsonLd: [
        orgSchema,
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: 'Programs', item: `${origin}/programs` },
            { '@type': 'ListItem', position: 3, name: prog.name, item: `${origin}/programs/${slug}` }
          ]
        }
      ],
      isNotFound: false
    };
  }

  // Course detail route /courses/:slug or ?course=
  const courseSlugParam = normPath.startsWith('/courses/') ? normPath.slice('/courses/'.length) : String(query.course || '').trim();
  if (courseSlugParam) {
    const course = (db.courses || []).find(
      c => c.published && !c.archived && (slugifyTitle(c.slug || c.title || c.id) === slugifyTitle(courseSlugParam) || c.id === courseSlugParam)
    );
    if (!course) {
      return {
        title: `Course Not Found | ${brand}`,
        description: 'The requested course could not be found.',
        canonicalUrl: `${origin}${normPath}`,
        robots: 'noindex,nofollow',
        ogTitle: `Course Not Found | ${brand}`,
        ogDescription: '',
        ogImage: absImg,
        twitterCard: 'summary',
        jsonLd: [],
        isNotFound: true
      };
    }
    const slug = slugifyTitle(course.slug || course.title || course.id);
    const title = course.seo?.seoTitle || `${course.title} | ${brand}`;
    const desc = course.seo?.metaDescription || course.shortDescription || course.description.slice(0, 160);
    return {
      title,
      description: desc,
      canonicalUrl: course.seo?.canonicalUrl || `${origin}/courses/${slug}`,
      robots: course.seo?.robotsDirective || (wcms.robotsConfig?.allowIndexing === false ? 'noindex,nofollow' : 'index,follow'),
      ogTitle: course.seo?.ogTitle || title,
      ogDescription: course.seo?.ogDescription || desc,
      ogImage: course.seo?.ogImageUrl || course.banner || course.thumbnail || absImg,
      twitterCard: course.seo?.twitterCard || 'summary_large_image',
      jsonLd: [
        orgSchema,
        {
          '@context': 'https://schema.org',
          '@type': 'Course',
          name: course.title,
          description: desc,
          provider: { '@type': 'Organization', name: brand, sameAs: origin },
          offers: {
            '@type': 'Offer',
            price: String(course.isFree ? 0 : course.discountPrice ?? course.price),
            priceCurrency: 'INR',
            availability: 'https://schema.org/InStock'
          }
        }
      ],
      isNotFound: false
    };
  }

  // Physics Tools route
  if (normPath === '/physics-tools' || query.view === 'physics-tools') {
    return {
      title: `Physics Toolkit (Formulas, Calculator, Constants) | ${brand}`,
      description: 'Interactive bilingual Physics Formula Bank, Calculator, Unit Converter, Constants, and Concept Library.',
      canonicalUrl: `${origin}/physics-tools`,
      robots: wcms.robotsConfig?.allowIndexing === false ? 'noindex,nofollow' : 'index,follow',
      ogTitle: `Physics Toolkit | ${brand}`,
      ogDescription: 'Bilingual Physics Formula Bank, Unit Converter & Reference Tools.',
      ogImage: absImg,
      twitterCard: 'summary_large_image',
      jsonLd: [
        orgSchema,
        {
          '@context': 'https://schema.org',
          '@type': 'LearningResource',
          name: 'PHYSICS FORWARD Physics Toolkit',
          learningResourceType: 'Interactive Reference',
          inLanguage: ['bn', 'en'],
          provider: { '@type': 'EducationalOrganization', name: brand }
        }
      ],
      isNotFound: false
    };
  }

  // Homepage
  if (normPath === '/') {
    const title = wcms.seoTitle || `${brand} | Understand Physics. Move Forward.`;
    const desc = wcms.metaDescription || wcms.heroSubheadline || 'Class 9–12, NEET, JEE Mains & WBJEE Physics Education in Bengali & English.';
    const publishedFaqs = (wcms.faqs || []).filter(f => f.published !== false);
    const schemas: Record<string, unknown>[] = [
      orgSchema,
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: brand,
        url: origin,
        potentialAction: {
          '@type': 'SearchAction',
          target: `${origin}/?q={search_term_string}`,
          'query-input': 'required name=search_term_string'
        }
      }
    ];
    if (publishedFaqs.length > 0) {
      schemas.push({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: publishedFaqs.slice(0, 10).map(f => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: { '@type': 'Answer', text: f.answer }
        }))
      });
    }
    return {
      title,
      description: desc,
      canonicalUrl: wcms.canonicalUrl || `${origin}/`,
      robots: wcms.robotsDirective || (wcms.robotsConfig?.allowIndexing === false ? 'noindex,nofollow' : 'index,follow'),
      ogTitle: wcms.ogTitle || title,
      ogDescription: wcms.ogDescription || desc,
      ogImage: absImg,
      twitterCard: wcms.twitterCard || 'summary_large_image',
      jsonLd: schemas,
      isNotFound: false
    };
  }

  // Published CMS Pages (/about, /programs, /courses, /faculty, /batches, /faq, /contact, /p/:slug)
  const cmsPage = (db.cmsPages || []).find(p => {
    if (p.status !== 'published') return false;
    const pRoute = normalizeRoutePath(p.routePath);
    return pRoute === normPath || (p.pageType === 'custom' && normPath === `/p/${slugifyTitle(p.slug)}`);
  });
  if (cmsPage) {
    const title = cmsPage.seo?.seoTitle || `${cmsPage.title} | ${brand}`;
    const desc = cmsPage.seo?.metaDescription || cmsPage.excerpt || title;
    const schemas: Record<string, unknown>[] = [
      orgSchema,
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: cmsPage.title, item: `${origin}${normPath}` }
        ]
      }
    ];
    if (cmsPage.slug === 'faq') {
      const publishedFaqs = (wcms.faqs || []).filter(f => f.published !== false);
      if (publishedFaqs.length > 0) {
        schemas.push({
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: publishedFaqs.map(f => ({
            '@type': 'Question',
            name: f.question,
            acceptedAnswer: { '@type': 'Answer', text: f.answer }
          }))
        });
      }
    }
    return {
      title,
      description: desc,
      canonicalUrl: cmsPage.seo?.canonicalUrl || `${origin}${normPath}`,
      robots: cmsPage.seo?.robotsDirective || (wcms.robotsConfig?.allowIndexing === false ? 'noindex,nofollow' : 'index,follow'),
      ogTitle: cmsPage.seo?.ogTitle || title,
      ogDescription: cmsPage.seo?.ogDescription || desc,
      ogImage: cmsPage.seo?.ogImageUrl || absImg,
      twitterCard: cmsPage.seo?.twitterCard || 'summary_large_image',
      jsonLd: schemas,
      isNotFound: false
    };
  }

  // Unmatched path -> HTTP 404 with clean noindex metadata
  return {
    title: `404 — Page Not Found | ${brand}`,
    description: 'The requested page could not be found on PHYSICS FORWARD.',
    canonicalUrl: `${origin}${normPath}`,
    robots: 'noindex,nofollow',
    ogTitle: `404 — Page Not Found | ${brand}`,
    ogDescription: 'The requested page could not be found.',
    ogImage: absImg,
    twitterCard: 'summary',
    jsonLd: [],
    isNotFound: true
  };
}
