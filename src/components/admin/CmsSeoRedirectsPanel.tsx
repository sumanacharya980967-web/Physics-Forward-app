import React, { useEffect, useState } from 'react';
import {
  CmsRedirectRule,
  Course,
  Program,
  RobotsConfig,
  SeoDiagnosticsReport,
  WebsiteAnalyticsConfig
} from '../../types';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ExternalLink,
  Globe,
  Link2,
  Plus,
  RefreshCw,
  Save,
  Shield,
  Trash2
} from 'lucide-react';

interface CmsSeoRedirectsPanelProps {
  programs: Program[];
  courses: Course[];
  robotsConfig?: RobotsConfig;
  analyticsConfig?: WebsiteAnalyticsConfig;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
  onRefreshParent?: () => void;
}

export const CmsSeoRedirectsPanel: React.FC<CmsSeoRedirectsPanelProps> = ({
  programs,
  courses,
  robotsConfig: initialRobots,
  analyticsConfig: initialAnalytics,
  onNotify,
  onError,
  onRefreshParent
}) => {
  const { t } = useLanguage();
  const { hasPermission } = useAuth();
  const canManageSeo = hasPermission('website.manage_seo') || hasPermission('cms_publish') || hasPermission('website.edit');

  const [diagnostics, setDiagnostics] = useState<SeoDiagnosticsReport | null>(null);
  const [loadingDiag, setLoadingDiag] = useState(false);

  // Redirects
  const [redirects, setRedirects] = useState<CmsRedirectRule[]>([]);
  const [fromPath, setFromPath] = useState('');
  const [toPath, setToPath] = useState('');
  const [statusCode, setStatusCode] = useState<301 | 302>(301);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  // Robots config
  const [allowIndexing, setAllowIndexing] = useState(initialRobots?.allowIndexing !== false);
  const [disallowText, setDisallowText] = useState(
    (initialRobots?.disallowPaths || ['/admin', '/teacher', '/dashboard', '/student-app', '/api']).join('\n')
  );
  const [customRules, setCustomRules] = useState(initialRobots?.customRules || '');

  // Analytics config
  const [analyticsProvider, setAnalyticsProvider] = useState<WebsiteAnalyticsConfig['provider']>(
    initialAnalytics?.provider || 'none'
  );
  const [measurementId, setMeasurementId] = useState(initialAnalytics?.measurementId || '');
  const [scriptHost, setScriptHost] = useState(initialAnalytics?.scriptHost || '');
  const [analyticsEnabled, setAnalyticsEnabled] = useState(Boolean(initialAnalytics?.enabled));

  // Program / Course Entity SEO & Slug Editor
  const [entityType, setEntityType] = useState<'program' | 'course'>('program');
  const [entityId, setEntityId] = useState<string>(programs[0]?.id || '');
  const [entitySlug, setEntitySlug] = useState('');
  const [entitySeoTitle, setEntitySeoTitle] = useState('');
  const [entitySeoTitleBn, setEntitySeoTitleBn] = useState('');
  const [entityMetaDesc, setEntityMetaDesc] = useState('');
  const [entityMetaDescBn, setEntityMetaDescBn] = useState('');
  const [entityRobots, setEntityRobots] = useState('index,follow');
  const [autoRedirectOnSlugChange, setAutoRedirectOnSlugChange] = useState(true);

  const loadAll = async () => {
    try {
      setLoadingDiag(true);
      const [diag, redirs] = await Promise.all([
        api.getAdminSeoDiagnostics(),
        api.getAdminCmsRedirects()
      ]);
      setDiagnostics(diag);
      setRedirects(redirs);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to load SEO diagnostics');
    } finally {
      setLoadingDiag(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (initialRobots) {
      setAllowIndexing(initialRobots.allowIndexing !== false);
      setDisallowText((initialRobots.disallowPaths || ['/admin', '/teacher', '/dashboard', '/student-app', '/api']).join('\n'));
      setCustomRules(initialRobots.customRules || '');
    }
  }, [initialRobots]);

  useEffect(() => {
    if (initialAnalytics) {
      setAnalyticsProvider(initialAnalytics.provider || 'none');
      setMeasurementId(initialAnalytics.measurementId || '');
      setScriptHost(initialAnalytics.scriptHost || '');
      setAnalyticsEnabled(Boolean(initialAnalytics.enabled));
    }
  }, [initialAnalytics]);

  useEffect(() => {
    if (entityType === 'program') {
      const target = programs.find(p => p.id === entityId) || programs[0];
      if (target) {
        if (target.id !== entityId) setEntityId(target.id);
        setEntitySlug(target.slug || '');
        setEntitySeoTitle(target.seo?.seoTitle || '');
        setEntitySeoTitleBn(target.seo?.seoTitleBn || '');
        setEntityMetaDesc(target.seo?.metaDescription || '');
        setEntityMetaDescBn(target.seo?.metaDescriptionBn || '');
        setEntityRobots(target.seo?.robotsDirective || 'index,follow');
      }
    } else {
      const target = courses.find(c => c.id === entityId) || courses[0];
      if (target) {
        if (target.id !== entityId) setEntityId(target.id);
        setEntitySlug(target.slug || '');
        setEntitySeoTitle(target.seo?.seoTitle || '');
        setEntitySeoTitleBn(target.seo?.seoTitleBn || '');
        setEntityMetaDesc(target.seo?.metaDescription || '');
        setEntityMetaDescBn(target.seo?.metaDescriptionBn || '');
        setEntityRobots(target.seo?.robotsDirective || 'index,follow');
      }
    }
  }, [entityType, entityId, programs, courses]);

  const handleSaveEntitySeo = async () => {
    if (!canManageSeo || !entityId) return;
    try {
      setSaving(true);
      const seoPatch = {
        seoTitle: entitySeoTitle,
        seoTitleBn: entitySeoTitleBn,
        metaDescription: entityMetaDesc,
        metaDescriptionBn: entityMetaDescBn,
        robotsDirective: entityRobots,
        autoRedirectOnSlugChange
      };
      if (entityType === 'program') {
        const prog = programs.find(p => p.id === entityId);
        if (!prog) return;
        await api.saveProgram({ ...prog, slug: entitySlug, seo: { ...(prog.seo || {}), ...seoPatch } });
      } else {
        const course = courses.find(c => c.id === entityId);
        if (!course) return;
        await api.saveCourse({ ...course, slug: entitySlug, seo: { ...(course.seo || {}), ...seoPatch } });
      }
      await loadAll();
      onRefreshParent?.();
      onNotify(t('স্লাগ ও এসইও মেটা সংরক্ষিত হয়েছে।', 'Entity slug & SEO updated.'));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to update entity SEO');
    } finally {
      setSaving(false);
    }
  };

  const handleAddRedirect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageSeo || !fromPath.trim() || !toPath.trim()) return;
    try {
      setSaving(true);
      const list = await api.saveAdminCmsRedirect({
        fromPath: fromPath.trim(),
        toPath: toPath.trim(),
        statusCode,
        active: true,
        reason: reason.trim()
      });
      setRedirects(list);
      setFromPath('');
      setToPath('');
      setReason('');
      await loadAll();
      onRefreshParent?.();
      onNotify(t('রিডাইরেক্ট নিয়ম যুক্ত হয়েছে।', 'Redirect rule saved.'));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Redirect validation failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRedirect = async (id: string) => {
    if (!canManageSeo) return;
    try {
      const list = await api.deleteAdminCmsRedirect(id);
      setRedirects(list);
      await loadAll();
      onRefreshParent?.();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to delete redirect');
    }
  };

  const handleSaveRobots = async () => {
    if (!canManageSeo) return;
    try {
      setSaving(true);
      await api.saveCmsRobotsConfig({
        allowIndexing,
        disallowPaths: disallowText.split('\n').map(s => s.trim()).filter(Boolean),
        customRules
      });
      await loadAll();
      onRefreshParent?.();
      onNotify(t('robots.txt কনফিগারেশন সংরক্ষিত হয়েছে।', 'robots.txt configuration saved.'));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save robots config');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAnalytics = async () => {
    if (!canManageSeo) return;
    try {
      setSaving(true);
      await api.saveCmsAnalyticsConfig({
        provider: analyticsProvider,
        measurementId: measurementId.trim(),
        scriptHost: scriptHost.trim(),
        enabled: analyticsProvider !== 'none' && analyticsEnabled
      });
      await loadAll();
      onRefreshParent?.();
      onNotify(t('অ্যানালিটিক্স কনফিগারেশন সংরক্ষিত হয়েছে।', 'Analytics configuration updated.'));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save analytics config');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 text-xs">
      {/* Honest SEO Diagnostics */}
      <div className="bg-white dark:bg-[#161616] rounded-2xl border border-neutral-200 dark:border-white/10 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 dark:border-white/10 pb-3">
          <div>
            <h4 className="text-sm font-black text-neutral-900 dark:text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#FF9933]" />
              <span>{t('বাস্তব এসইও ডায়াগনস্টিকস ও সাইটম্যাপ', 'Live SEO Diagnostics & Sitemap Integrity')}</span>
            </h4>
            <p className="text-[11px] text-neutral-500">
              {t('সিস্টেম রেকর্ড থেকে সরাসরি যাচাইকৃত এসইও অবস্থা — কোনো কাল্পনিক স্কোর নয়', 'Calculated strictly from live pages, programs, courses, redirects, and robots config')}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="/sitemap.xml"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 font-mono font-bold hover:border-[#FF9933] inline-flex items-center gap-1"
            >
              <span>/sitemap.xml</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="/robots.txt"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 font-mono font-bold hover:border-[#FF9933] inline-flex items-center gap-1"
            >
              <span>/robots.txt</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <button
              type="button"
              onClick={loadAll}
              className="px-3 py-1.5 rounded-lg bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black font-bold flex items-center gap-1"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingDiag ? 'animate-spin' : ''}`} />
              <span>Recheck</span>
            </button>
          </div>
        </div>

        {diagnostics && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="p-3 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10">
                <span className="text-[10px] text-neutral-500 font-bold">Indexable URLs</span>
                <p className="text-xl font-black font-mono text-neutral-900 dark:text-white">{diagnostics.totalIndexableUrls}</p>
              </div>
              <div className="p-3 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10">
                <span className="text-[10px] text-neutral-500 font-bold">Missing Titles</span>
                <p className={`text-xl font-black font-mono ${diagnostics.missingTitleCount > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                  {diagnostics.missingTitleCount}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10">
                <span className="text-[10px] text-neutral-500 font-bold">Missing Meta Desc</span>
                <p className={`text-xl font-black font-mono ${diagnostics.missingDescriptionCount > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                  {diagnostics.missingDescriptionCount}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10">
                <span className="text-[10px] text-neutral-500 font-bold">Duplicate Slugs</span>
                <p className={`text-xl font-black font-mono ${diagnostics.duplicateSlugCount > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                  {diagnostics.duplicateSlugCount}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10">
                <span className="text-[10px] text-neutral-500 font-bold">Broken Links</span>
                <p className={`text-xl font-black font-mono ${diagnostics.brokenInternalLinksCount > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                  {diagnostics.brokenInternalLinksCount}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10">
                <span className="text-[10px] text-neutral-500 font-bold">Active Redirects</span>
                <p className="text-xl font-black font-mono text-[#FF9933]">{diagnostics.activeRedirectsCount}</p>
              </div>
            </div>

            {diagnostics.issues.length === 0 ? (
              <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>No SEO errors or warnings detected across published routes.</span>
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {diagnostics.issues.map(issue => (
                  <div
                    key={issue.id}
                    className={`p-3 rounded-xl border flex items-start justify-between gap-3 ${
                      issue.severity === 'error'
                        ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900/40 text-red-800 dark:text-red-300'
                        : issue.severity === 'warning'
                        ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/40 text-amber-800 dark:text-amber-300'
                        : 'bg-neutral-50 dark:bg-white/5 border-neutral-200 dark:border-white/10 text-neutral-700 dark:text-gray-300'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">
                          [{issue.entityType}] {issue.entityTitle} {issue.path ? `(${issue.path})` : ''}
                        </p>
                        <p className="text-[11px] opacity-90">{issue.message}</p>
                      </div>
                    </div>
                    <span className="font-mono text-[10px] font-black uppercase shrink-0">{issue.severity}</span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Program & Course Slug + SEO Editor */}
      <div className="bg-white dark:bg-[#161616] rounded-2xl border border-neutral-200 dark:border-white/10 p-6 space-y-4">
        <h4 className="text-sm font-black text-neutral-900 dark:text-white border-b border-neutral-100 dark:border-white/10 pb-2">
          {t('প্রোগ্রাম ও কোর্স স্লাগ এবং এসইও এডিটর', 'Program & Course Slug + SEO Manager')}
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={entityType}
            onChange={e => setEntityType(e.target.value as 'program' | 'course')}
            className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] font-bold"
          >
            <option value="program">Program (/programs/:slug)</option>
            <option value="course">Course (/courses/:slug)</option>
          </select>

          <select
            value={entityId}
            onChange={e => setEntityId(e.target.value)}
            className="sm:col-span-2 px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] font-bold"
          >
            {entityType === 'program'
              ? programs.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.name} (/programs/{p.slug || p.code.toLowerCase()})
                  </option>
                ))
              : courses.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.title} (/courses/{c.slug || c.id})
                  </option>
                ))}
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block font-bold mb-1">Unique URL Slug</label>
            <input
              type="text"
              disabled={!canManageSeo}
              value={entitySlug}
              onChange={e => setEntitySlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-'))}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 font-mono"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Robots Directive</label>
            <select
              disabled={!canManageSeo}
              value={entityRobots}
              onChange={e => setEntityRobots(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
            >
              <option value="index,follow">index,follow</option>
              <option value="noindex,follow">noindex,follow</option>
              <option value="noindex,nofollow">noindex,nofollow</option>
            </select>
          </div>
          <div>
            <label className="block font-bold mb-1">SEO Title (EN) ({entitySeoTitle.length}/65)</label>
            <input
              type="text"
              disabled={!canManageSeo}
              value={entitySeoTitle}
              onChange={e => setEntitySeoTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">SEO Title (BN)</label>
            <input
              type="text"
              disabled={!canManageSeo}
              value={entitySeoTitleBn}
              onChange={e => setEntitySeoTitleBn(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Meta Description (EN) ({entityMetaDesc.length}/160)</label>
            <textarea
              rows={2}
              disabled={!canManageSeo}
              value={entityMetaDesc}
              onChange={e => setEntityMetaDesc(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Meta Description (BN)</label>
            <textarea
              rows={2}
              disabled={!canManageSeo}
              value={entityMetaDescBn}
              onChange={e => setEntityMetaDescBn(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={autoRedirectOnSlugChange}
              onChange={e => setAutoRedirectOnSlugChange(e.target.checked)}
              className="accent-[#FF9933]"
            />
            <span>{t('স্লাগ পরিবর্তন করলে স্বয়ংক্রিয় ৩0১ রিডাইরেক্ট তৈরি করুন', 'Automatically create 301 redirect when slug changes')}</span>
          </label>
          {canManageSeo && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveEntitySeo}
              className="px-4 py-2 rounded-xl bg-[#FF9933] text-black font-black flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              <span>Save Entity SEO</span>
            </button>
          )}
        </div>
      </div>

      {/* Redirects Manager */}
      <div className="bg-white dark:bg-[#161616] rounded-2xl border border-neutral-200 dark:border-white/10 p-6 space-y-4">
        <h4 className="text-sm font-black text-neutral-900 dark:text-white flex items-center gap-2 border-b border-neutral-100 dark:border-white/10 pb-2">
          <Link2 className="w-4 h-4 text-[#FF9933]" />
          <span>{t('৩0১ / ৩0২ ইউআরএল রিডাইরেক্ট ম্যানেজার', 'HTTP 301 / 302 Redirect Rules')} ({redirects.length})</span>
        </h4>

        {canManageSeo && (
          <form onSubmit={handleAddRedirect} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              required
              value={fromPath}
              onChange={e => setFromPath(e.target.value)}
              placeholder="/old-path"
              className="sm:col-span-3 px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 font-mono"
            />
            <input
              type="text"
              required
              value={toPath}
              onChange={e => setToPath(e.target.value)}
              placeholder="/new-path"
              className="sm:col-span-3 px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 font-mono"
            />
            <select
              value={statusCode}
              onChange={e => setStatusCode(Number(e.target.value) === 302 ? 302 : 301)}
              className="sm:col-span-2 px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] font-bold"
            >
              <option value={301}>301 Permanent</option>
              <option value={302}>302 Temporary</option>
            </select>
            <input
              type="text"
              value={reason}
              onChange={e => setReason(e.target.value)}
              placeholder="Reason (optional)"
              className="sm:col-span-2 px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
            />
            <button
              type="submit"
              disabled={saving}
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#FF9933] text-black font-black flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Rule</span>
            </button>
          </form>
        )}

        <div className="space-y-2">
          {redirects.length === 0 ? (
            <p className="text-neutral-500">No active redirect rules configured.</p>
          ) : (
            redirects.map(r => (
              <div
                key={r.id}
                className="p-3 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 font-mono">
                  <span className="font-black text-[#FF9933] mr-2">[{r.statusCode}]</span>
                  <span className="font-bold text-neutral-900 dark:text-white">{r.fromPath}</span>
                  <span className="mx-2 text-neutral-400">→</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">{r.toPath}</span>
                  {r.reason && <span className="ml-2 font-sans text-neutral-500">({r.reason})</span>}
                </div>
                {canManageSeo && (
                  <button
                    type="button"
                    onClick={() => handleDeleteRedirect(r.id)}
                    className="p-1.5 text-red-500 hover:bg-red-50 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Robots.txt & Honest Analytics Configuration */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#161616] rounded-2xl border border-neutral-200 dark:border-white/10 p-6 space-y-4">
          <h4 className="text-sm font-black text-neutral-900 dark:text-white flex items-center gap-2 border-b border-neutral-100 dark:border-white/10 pb-2">
            <Shield className="w-4 h-4 text-[#FF9933]" />
            <span>robots.txt Indexing Control</span>
          </h4>
          <label className="flex items-center gap-2 font-bold cursor-pointer">
            <input
              type="checkbox"
              disabled={!canManageSeo}
              checked={allowIndexing}
              onChange={e => setAllowIndexing(e.target.checked)}
              className="accent-[#FF9933]"
            />
            <span>Allow public search engine indexing</span>
          </label>
          <div>
            <label className="block font-bold mb-1">Disallowed Paths (one per line)</label>
            <textarea
              rows={4}
              disabled={!canManageSeo}
              value={disallowText}
              onChange={e => setDisallowText(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 font-mono"
            />
          </div>
          {canManageSeo && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveRobots}
              className="px-4 py-2 rounded-xl bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black font-black flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              <span>Save robots.txt Config</span>
            </button>
          )}
        </div>

        <div className="bg-white dark:bg-[#161616] rounded-2xl border border-neutral-200 dark:border-white/10 p-6 space-y-4">
          <h4 className="text-sm font-black text-neutral-900 dark:text-white flex items-center gap-2 border-b border-neutral-100 dark:border-white/10 pb-2">
            <BarChart3 className="w-4 h-4 text-[#FF9933]" />
            <span>Website Analytics Integration</span>
          </h4>

          {(analyticsProvider === 'none' || !analyticsEnabled) && (
            <div className="p-3 rounded-xl bg-neutral-100 dark:bg-white/5 border border-neutral-200 dark:border-white/10 font-bold text-neutral-700 dark:text-gray-300">
              Analytics not configured — no synthetic traffic metrics are generated.
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="block font-bold mb-1">Provider</label>
              <select
                disabled={!canManageSeo}
                value={analyticsProvider}
                onChange={e => setAnalyticsProvider(e.target.value as WebsiteAnalyticsConfig['provider'])}
                className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] font-bold"
              >
                <option value="none">None (Not Configured)</option>
                <option value="ga4">Google Analytics 4 (GA4)</option>
                <option value="plausible">Plausible Analytics</option>
                <option value="custom">Custom Privacy-Safe Host</option>
              </select>
            </div>
            {analyticsProvider !== 'none' && (
              <>
                <input
                  type="text"
                  disabled={!canManageSeo}
                  value={measurementId}
                  onChange={e => setMeasurementId(e.target.value)}
                  placeholder="Measurement ID (e.g. G-XXXXXXXXXX)"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 font-mono"
                />
                <input
                  type="text"
                  disabled={!canManageSeo}
                  value={scriptHost}
                  onChange={e => setScriptHost(e.target.value)}
                  placeholder="Script Host URL (optional for Plausible/Custom)"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 font-mono"
                />
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canManageSeo}
                    checked={analyticsEnabled}
                    onChange={e => setAnalyticsEnabled(e.target.checked)}
                    className="accent-[#FF9933]"
                  />
                  <span>Enable Analytics Tracking</span>
                </label>
              </>
            )}
          </div>

          {canManageSeo && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveAnalytics}
              className="px-4 py-2 rounded-xl bg-[#FF9933] text-black font-black flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              <span>Save Analytics Config</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
