import React, { useEffect, useState } from 'react';
import {
  CmsBlockType,
  CmsPage,
  CmsPageBlock,
  CmsPageLifecycleStatus,
  CmsPageRevision,
  CmsScheduleAction
} from '../../types';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  CalendarClock,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  FileText,
  History,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Trash2,
  X
} from 'lucide-react';

interface CmsPageBuilderPanelProps {
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
  onRefreshParent?: () => void;
  onPreviewPage?: (slug: string, previewToken: string) => void;
}

const BLOCK_TYPE_OPTIONS: { value: CmsBlockType; label: string }[] = [
  { value: 'heading', label: 'Heading' },
  { value: 'text', label: 'Rich Text' },
  { value: 'banner', label: 'Hero / Section Banner' },
  { value: 'image', label: 'Image' },
  { value: 'button', label: 'Action Button' },
  { value: 'cta', label: 'CTA Callout Box' },
  { value: 'feature_list', label: 'Feature List' },
  { value: 'card_grid', label: 'Custom Card Grid' },
  { value: 'program_grid', label: 'Dynamic Programs Grid' },
  { value: 'course_grid', label: 'Dynamic Courses Grid' },
  { value: 'faculty_grid', label: 'Dynamic Faculty Grid' },
  { value: 'faq', label: 'Dynamic FAQ Accordion' },
  { value: 'testimonial', label: 'Published Testimonials' },
  { value: 'announcement_list', label: 'Announcements Feed' },
  { value: 'video_embed', label: 'Video Embed (YouTube/Vimeo)' },
  { value: 'contact_block', label: 'Contact & Enquiry Form' },
  { value: 'divider', label: 'Divider' }
];

function slugifyInput(val: string): string {
  return val
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '');
}

export const CmsPageBuilderPanel: React.FC<CmsPageBuilderPanelProps> = ({
  onNotify,
  onError,
  onRefreshParent,
  onPreviewPage
}) => {
  const { t } = useLanguage();
  const { hasPermission } = useAuth();

  const canCreate = hasPermission('website.create') || hasPermission('content_manage');
  const canEdit = hasPermission('website.edit') || hasPermission('content_manage');
  const canPublish = hasPermission('website.publish') || hasPermission('cms_publish');
  const canUnpublish = hasPermission('website.unpublish') || hasPermission('cms_publish');
  const canArchive = hasPermission('website.archive') || hasPermission('cms_publish');
  const canSchedule = hasPermission('website.schedule') || hasPermission('cms_publish');
  const canRestoreRev = hasPermission('website.restore_revision') || hasPermission('cms_publish');
  const canEditSeo = hasPermission('website.manage_seo') || hasPermission('cms_publish') || canEdit;

  const [pages, setPages] = useState<CmsPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | CmsPageLifecycleStatus>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftPage, setDraftPage] = useState<Partial<CmsPage> | null>(null);
  const [changeSummary, setChangeSummary] = useState('');
  const [slugAutoSync, setSlugAutoSync] = useState(false);

  // New page modal
  const [showCreateBox, setShowCreateBox] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newTitleBn, setNewTitleBn] = useState('');
  const [newSlug, setNewSlug] = useState('');

  // Revisions drawer
  const [revisionsOpen, setRevisionsOpen] = useState(false);
  const [revisions, setRevisions] = useState<CmsPageRevision[]>([]);
  const [loadingRevisions, setLoadingRevisions] = useState(false);

  // Preview token link display fallback
  const [previewInfo, setPreviewInfo] = useState<{ slug: string; token: string } | null>(null);

  const loadPages = async (selectPageId?: string) => {
    try {
      setLoading(true);
      const list = await api.getAdminCmsPages();
      setPages(list);
      const target =
        (selectPageId && list.find(p => p.id === selectPageId)) ||
        (selectedId && list.find(p => p.id === selectedId)) ||
        list[0] ||
        null;
      if (target) {
        setSelectedId(target.id);
        setDraftPage(JSON.parse(JSON.stringify(target)));
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to load CMS pages');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPages();
  }, []);

  const selectPage = (page: CmsPage) => {
    setSelectedId(page.id);
    setDraftPage(JSON.parse(JSON.stringify(page)));
    setChangeSummary('');
    setRevisionsOpen(false);
    setPreviewInfo(null);
  };

  const handleCreatePage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !canCreate) return;
    const cleanSlug = slugifyInput(newSlug || newTitle);
    if (!cleanSlug) {
      onError(t('সঠিক URL স্লাগ লিখুন।', 'Please provide a valid URL slug.'));
      return;
    }
    try {
      setSaving(true);
      const res = await api.saveAdminCmsPage({
        title: newTitle.trim(),
        titleBn: newTitleBn.trim() || newTitle.trim(),
        slug: cleanSlug,
        pageType: 'custom',
        status: 'draft',
        languageScope: 'both',
        includeInSitemap: true,
        blocks: [
          {
            id: `blk-${Date.now()}`,
            type: 'banner',
            visible: true,
            order: 1,
            title: newTitle.trim(),
            titleBn: newTitleBn.trim() || newTitle.trim(),
            body: 'Describe this page for students and parents.',
            bodyBn: 'এই পেজের বিস্তারিত বিবরণ লিখুন।',
            accentTone: 'dark'
          }
        ],
        changeSummary: 'Created custom page draft'
      });
      setPages(res.pages);
      selectPage(res.page);
      setShowCreateBox(false);
      setNewTitle('');
      setNewTitleBn('');
      setNewSlug('');
      onNotify(t('নতুন ড্রাফট পেজ তৈরি হয়েছে।', `Draft page "/p/${res.page.slug}" created.`));
      onRefreshParent?.();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to create page');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDraftPage = async () => {
    if (!draftPage || !canEdit) return;
    try {
      setSaving(true);
      const res = await api.saveAdminCmsPage({
        ...draftPage,
        blocks: (draftPage.blocks || []).map((b, idx) => ({ ...b, order: idx + 1 })),
        changeSummary: changeSummary.trim() || 'Updated page content & SEO'
      });
      setPages(res.pages);
      setDraftPage(JSON.parse(JSON.stringify(res.page)));
      setChangeSummary('');
      onNotify(t('পেজ ও রিভিশন সংরক্ষিত হয়েছে।', 'Page saved with revision snapshot.'));
      onRefreshParent?.();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save page');
    } finally {
      setSaving(false);
    }
  };

  const handleWorkflow = async (action: CmsScheduleAction) => {
    if (!draftPage?.id) return;
    try {
      setSaving(true);
      const res = await api.cmsPageWorkflow(draftPage.id, {
        action,
        scheduledAt: draftPage.scheduledAt || undefined,
        unpublishAt: draftPage.unpublishAt || undefined
      });
      setPages(res.pages);
      setDraftPage(JSON.parse(JSON.stringify(res.page)));
      onNotify(t(`পেজের অবস্থা আপডেট হয়েছে (${res.page.status})।`, `Page transitioned to ${res.page.status}.`));
      onRefreshParent?.();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Workflow update failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicate = async () => {
    if (!draftPage?.id || !canCreate) return;
    try {
      setSaving(true);
      const res = await api.duplicateAdminCmsPage(draftPage.id);
      setPages(res.pages);
      selectPage(res.page);
      onNotify(t('পেজ ডুপ্লিকেট করা হয়েছে।', `Duplicated as /p/${res.page.slug}`));
      onRefreshParent?.();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Duplicate failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!draftPage?.id || draftPage.pageType === 'system' || !canArchive) return;
    try {
      setSaving(true);
      const res = await api.deleteAdminCmsPage(draftPage.id);
      setPages(res.pages);
      if (res.pages.length > 0) {
        selectPage(res.pages[0]);
      } else {
        setSelectedId(null);
        setDraftPage(null);
      }
      onNotify(t('পেজ মুছে ফেলা হয়েছে।', 'Custom page deleted.'));
      onRefreshParent?.();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setSaving(false);
    }
  };

  const handlePreview = async () => {
    if (!draftPage?.id) return;
    try {
      const res = await api.createCmsPreviewToken(draftPage.id);
      const targetSlug = draftPage.slug || draftPage.id;
      setPreviewInfo({ slug: targetSlug, token: res.token });
      if (onPreviewPage) {
        onPreviewPage(targetSlug, res.token);
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to create preview token');
    }
  };

  const handleOpenRevisions = async () => {
    if (!draftPage?.id) return;
    try {
      setRevisionsOpen(true);
      setLoadingRevisions(true);
      const list = await api.getAdminCmsPageRevisions(draftPage.id);
      setRevisions(list);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to load revisions');
    } finally {
      setLoadingRevisions(false);
    }
  };

  const handleRestoreRevision = async (revId: string) => {
    if (!draftPage?.id || !canRestoreRev) return;
    try {
      setSaving(true);
      const res = await api.restoreAdminCmsPageRevision(draftPage.id, revId);
      setPages(res.pages);
      setDraftPage(JSON.parse(JSON.stringify(res.page)));
      const updatedRevs = await api.getAdminCmsPageRevisions(draftPage.id);
      setRevisions(updatedRevs);
      onNotify(t('পূর্বের রিভিশন পুনরুদ্ধার করা হয়েছে।', 'Revision restored as new version.'));
      onRefreshParent?.();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to restore revision');
    } finally {
      setSaving(false);
    }
  };

  const addBlock = (type: CmsBlockType) => {
    if (!draftPage) return;
    const newBlock: CmsPageBlock = {
      id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      type,
      visible: true,
      order: (draftPage.blocks?.length || 0) + 1,
      title: type === 'divider' ? undefined : 'Section Heading',
      titleBn: type === 'divider' ? undefined : 'সেকশন শিরোনাম',
      body: type === 'text' || type === 'banner' || type === 'cta' ? 'Add structured bilingual copy here.' : undefined,
      bodyBn: type === 'text' || type === 'banner' || type === 'cta' ? 'বাংলা বিবরণ লিখুন।' : undefined,
      listItems: type === 'feature_list' ? ['Key feature item 1', 'Key feature item 2'] : undefined,
      listItemsBn: type === 'feature_list' ? ['মূল বৈশিষ্ট্য ১', 'মূল বৈশিষ্ট্য ২'] : undefined,
      items:
        type === 'card_grid'
          ? [{ id: `c-${Date.now()}`, title: 'Card Title', titleBn: 'কার্ড শিরোনাম', body: 'Card summary', bodyBn: 'সংক্ষিপ্ত বিবরণ' }]
          : undefined,
      limit: type === 'course_grid' || type === 'program_grid' || type === 'faculty_grid' || type === 'announcement_list' ? 6 : undefined,
      accentTone: 'default'
    };
    setDraftPage({ ...draftPage, blocks: [...(draftPage.blocks || []), newBlock] });
  };

  const updateBlock = (blockId: string, patch: Partial<CmsPageBlock>) => {
    if (!draftPage) return;
    setDraftPage({
      ...draftPage,
      blocks: (draftPage.blocks || []).map(b => (b.id === blockId ? { ...b, ...patch } : b))
    });
  };

  const moveBlock = (idx: number, dir: -1 | 1) => {
    if (!draftPage?.blocks) return;
    const next = idx + dir;
    if (next < 0 || next >= draftPage.blocks.length) return;
    const copy = [...draftPage.blocks];
    const [item] = copy.splice(idx, 1);
    copy.splice(next, 0, item);
    setDraftPage({ ...draftPage, blocks: copy.map((b, i) => ({ ...b, order: i + 1 })) });
  };

  const filteredPages = pages.filter(p => statusFilter === 'all' || p.status === statusFilter);

  if (loading) {
    return (
      <div className="p-10 flex items-center justify-center gap-2 text-xs text-neutral-500">
        <RefreshCw className="w-4 h-4 animate-spin text-[#FF9933]" />
        <span>{t('সিএমএস পেজ লোড হচ্ছে...', 'Loading CMS pages...')}</span>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Sidebar: Pages Directory */}
      <div className="lg:col-span-4 space-y-4">
        <div className="bg-white dark:bg-[#161616] rounded-2xl border border-neutral-200 dark:border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black text-neutral-900 dark:text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#FF9933]" />
              <span>{t('সকল ওয়েবসাইট পেজ', 'CMS Pages')} ({pages.length})</span>
            </h4>
            {canCreate && (
              <button
                type="button"
                onClick={() => setShowCreateBox(v => !v)}
                className="px-3 py-1.5 rounded-lg bg-[#FF9933] text-black text-xs font-extrabold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('নতুন পেজ', 'New Page')}</span>
              </button>
            )}
          </div>

          {showCreateBox && canCreate && (
            <form onSubmit={handleCreatePage} className="p-3 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10 space-y-2 text-xs">
              <input
                type="text"
                required
                value={newTitle}
                onChange={e => {
                  setNewTitle(e.target.value);
                  if (!newSlug || slugAutoSync) {
                    setSlugAutoSync(true);
                    setNewSlug(slugifyInput(e.target.value));
                  }
                }}
                placeholder="Page Title (EN) *"
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] text-neutral-900 dark:text-white"
              />
              <input
                type="text"
                value={newTitleBn}
                onChange={e => setNewTitleBn(e.target.value)}
                placeholder="Page Title (BN)"
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] text-neutral-900 dark:text-white"
              />
              <input
                type="text"
                required
                value={newSlug}
                onChange={e => {
                  setSlugAutoSync(false);
                  setNewSlug(slugifyInput(e.target.value));
                }}
                placeholder="url-slug (e.g. scholarship-2026)"
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] font-mono text-neutral-900 dark:text-white"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateBox(false)}
                  className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-3 py-1.5 rounded-lg bg-[#FF9933] text-black font-extrabold"
                >
                  Create Draft
                </button>
              </div>
            </form>
          )}

          {/* Filter status */}
          <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
            {(['all', 'published', 'draft', 'unpublished', 'archived'] as const).map(st => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-lg capitalize ${
                  statusFilter === st
                    ? 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black'
                    : 'bg-neutral-100 dark:bg-white/5 text-neutral-600 dark:text-gray-300'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="space-y-1.5 max-h-[560px] overflow-y-auto pr-1">
            {filteredPages.map(pg => {
              const active = pg.id === selectedId;
              return (
                <button
                  key={pg.id}
                  type="button"
                  onClick={() => selectPage(pg)}
                  className={`w-full text-left p-3 rounded-xl border text-xs transition-all space-y-1 ${
                    active
                      ? 'border-[#FF9933] bg-orange-50/70 dark:bg-[#FF9933]/10'
                      : 'border-neutral-200 dark:border-white/10 hover:border-[#FF9933]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-neutral-900 dark:text-white truncate">{pg.title}</span>
                    <span
                      className={`text-[10px] font-extrabold uppercase shrink-0 ${
                        pg.status === 'published'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : pg.status === 'draft'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-neutral-500'
                      }`}
                    >
                      {pg.status}
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-neutral-500 dark:text-gray-400 truncate">
                    {pg.routePath} · {pg.pageType} · v{pg.version}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Main Editor */}
      <div className="lg:col-span-8 space-y-4">
        {!draftPage ? (
          <div className="bg-white dark:bg-[#161616] rounded-2xl border border-neutral-200 dark:border-white/10 p-8 text-center text-xs text-neutral-500">
            {t('সম্পাদনা করতে একটি পেজ নির্বাচন করুন।', 'Select a CMS page on the left to edit.')}
          </div>
        ) : (
          <>
            {/* Top Workflow & Actions Bar */}
            <div className="bg-white dark:bg-[#161616] rounded-2xl border border-neutral-200 dark:border-white/10 p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-mono text-[#FF9933] font-bold">
                    {draftPage.routePath} · v{draftPage.version || 1} · {draftPage.status}
                  </p>
                  <h4 className="text-base font-black text-neutral-900 dark:text-white">
                    {draftPage.titleBn || draftPage.title}
                  </h4>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={handlePreview}
                    className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 font-bold text-neutral-800 dark:text-white flex items-center gap-1 hover:border-[#FF9933]"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#FF9933]" />
                    <span>{t('ড্রাফট প্রিভিউ', 'Preview Draft')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenRevisions}
                    className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 font-bold text-neutral-800 dark:text-white flex items-center gap-1 hover:border-[#FF9933]"
                  >
                    <History className="w-3.5 h-3.5 text-[#FF9933]" />
                    <span>{t('রিভিশন', 'Revisions')}</span>
                  </button>
                  {canCreate && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleDuplicate}
                      className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 font-bold text-neutral-800 dark:text-white flex items-center gap-1 hover:border-[#FF9933]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{t('ডুপ্লিকেট', 'Duplicate')}</span>
                    </button>
                  )}
                  {canArchive && draftPage.pageType !== 'system' && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleDelete}
                      className="px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/40 text-red-600 font-bold flex items-center gap-1 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t('মুছুন', 'Delete')}</span>
                    </button>
                  )}
                </div>
              </div>

              {previewInfo && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-amber-900 dark:text-amber-200 break-all">
                    /p/{previewInfo.slug}?previewToken={previewInfo.token}
                  </span>
                </div>
              )}

              {/* Lifecycle & Scheduling Controls */}
              <div className="pt-3 border-t border-neutral-100 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <CalendarClock className="w-3.5 h-3.5 text-neutral-400" />
                  <input
                    type="datetime-local"
                    disabled={!canSchedule}
                    value={draftPage.scheduledAt ? draftPage.scheduledAt.slice(0, 16) : ''}
                    onChange={e => setDraftPage({ ...draftPage, scheduledAt: e.target.value })}
                    className="px-2.5 py-1 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-[11px]"
                    title="Scheduled Publish Time"
                  />
                  <input
                    type="datetime-local"
                    disabled={!canSchedule}
                    value={draftPage.unpublishAt ? draftPage.unpublishAt.slice(0, 16) : ''}
                    onChange={e => setDraftPage({ ...draftPage, unpublishAt: e.target.value })}
                    className="px-2.5 py-1 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-[11px]"
                    title="Scheduled Unpublish Time"
                  />
                  {canSchedule && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleWorkflow('schedule')}
                      className="px-2.5 py-1 rounded-lg bg-neutral-100 dark:bg-white/10 font-bold hover:bg-neutral-200"
                    >
                      Save Schedule
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {canEdit && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleWorkflow('draft')}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 font-bold"
                    >
                      Draft
                    </button>
                  )}
                  {canPublish && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleWorkflow('publish')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1"
                    >
                      <Send className="w-3 h-3" />
                      <span>Publish</span>
                    </button>
                  )}
                  {canUnpublish && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleWorkflow('unpublish')}
                      className="px-2.5 py-1.5 rounded-lg bg-neutral-200 dark:bg-white/10 text-neutral-800 dark:text-gray-200 font-bold"
                    >
                      Unpublish
                    </button>
                  )}
                  {canArchive && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleWorkflow('archive')}
                      className="px-2.5 py-1.5 rounded-lg bg-neutral-100 dark:bg-white/5 text-neutral-600 dark:text-gray-300 font-bold flex items-center gap-1"
                    >
                      <Archive className="w-3 h-3" />
                      <span>Archive</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Metadata & SEO Card */}
            <div className="bg-white dark:bg-[#161616] rounded-2xl border border-neutral-200 dark:border-white/10 p-5 space-y-4 text-xs">
              <h5 className="text-sm font-black text-neutral-900 dark:text-white border-b border-neutral-100 dark:border-white/10 pb-2">
                {t('পেজ তথ্য, স্লাগ ও এসইও মেটাডাটা', 'Page Metadata & SEO Controls')}
              </h5>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">Title (EN)</label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={draftPage.title || ''}
                    onChange={e => setDraftPage({ ...draftPage, title: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">Title (BN)</label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={draftPage.titleBn || ''}
                    onChange={e => setDraftPage({ ...draftPage, titleBn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">Slug</label>
                  <input
                    type="text"
                    disabled={!canEdit || draftPage.pageType === 'system'}
                    value={draftPage.slug || ''}
                    onChange={e => setDraftPage({ ...draftPage, slug: slugifyInput(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">Language Scope</label>
                  <select
                    disabled={!canEdit}
                    value={draftPage.languageScope || 'both'}
                    onChange={e => setDraftPage({ ...draftPage, languageScope: e.target.value as CmsPage['languageScope'] })}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                  >
                    <option value="both">Bengali + English (Both)</option>
                    <option value="bn">Bengali Only</option>
                    <option value="en">English Only</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">Excerpt (EN)</label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={draftPage.excerpt || ''}
                    onChange={e => setDraftPage({ ...draftPage, excerpt: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">Excerpt (BN)</label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={draftPage.excerptBn || ''}
                    onChange={e => setDraftPage({ ...draftPage, excerptBn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={draftPage.includeInSitemap !== false}
                    onChange={e => setDraftPage({ ...draftPage, includeInSitemap: e.target.checked })}
                    className="accent-[#FF9933]"
                  />
                  <span>Include in /sitemap.xml</span>
                </label>
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={Boolean(draftPage.showInNav)}
                    onChange={e => setDraftPage({ ...draftPage, showInNav: e.target.checked })}
                    className="accent-[#FF9933]"
                  />
                  <span>Show in Nav Hint</span>
                </label>
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={Boolean(draftPage.showInFooter)}
                    onChange={e => setDraftPage({ ...draftPage, showInFooter: e.target.checked })}
                    className="accent-[#FF9933]"
                  />
                  <span>Show in Footer Hint</span>
                </label>
              </div>

              {/* Per-page SEO fields */}
              <div className="pt-3 border-t border-neutral-100 dark:border-white/10 grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    SEO Title (EN) ({(draftPage.seo?.seoTitle || '').length}/65)
                  </label>
                  <input
                    type="text"
                    disabled={!canEditSeo}
                    value={draftPage.seo?.seoTitle || ''}
                    onChange={e => setDraftPage({ ...draftPage, seo: { ...(draftPage.seo || {}), seoTitle: e.target.value } })}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">SEO Title (BN)</label>
                  <input
                    type="text"
                    disabled={!canEditSeo}
                    value={draftPage.seo?.seoTitleBn || ''}
                    onChange={e => setDraftPage({ ...draftPage, seo: { ...(draftPage.seo || {}), seoTitleBn: e.target.value } })}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    Meta Description (EN) ({(draftPage.seo?.metaDescription || '').length}/160)
                  </label>
                  <textarea
                    rows={2}
                    disabled={!canEditSeo}
                    value={draftPage.seo?.metaDescription || ''}
                    onChange={e => setDraftPage({ ...draftPage, seo: { ...(draftPage.seo || {}), metaDescription: e.target.value } })}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">Meta Description (BN)</label>
                  <textarea
                    rows={2}
                    disabled={!canEditSeo}
                    value={draftPage.seo?.metaDescriptionBn || ''}
                    onChange={e => setDraftPage({ ...draftPage, seo: { ...(draftPage.seo || {}), metaDescriptionBn: e.target.value } })}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">Robots Directive</label>
                  <select
                    disabled={!canEditSeo}
                    value={draftPage.seo?.robotsDirective || 'index,follow'}
                    onChange={e => setDraftPage({ ...draftPage, seo: { ...(draftPage.seo || {}), robotsDirective: e.target.value } })}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                  >
                    <option value="index,follow">index,follow</option>
                    <option value="noindex,follow">noindex,follow</option>
                    <option value="noindex,nofollow">noindex,nofollow</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">Canonical URL (optional override)</label>
                  <input
                    type="text"
                    disabled={!canEditSeo}
                    value={draftPage.seo?.canonicalUrl || ''}
                    onChange={e => setDraftPage({ ...draftPage, seo: { ...(draftPage.seo || {}), canonicalUrl: e.target.value } })}
                    placeholder="https://physicsforward.in/..."
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Structured Safe Block Builder */}
            <div className="bg-white dark:bg-[#161616] rounded-2xl border border-neutral-200 dark:border-white/10 p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 dark:border-white/10 pb-3">
                <div>
                  <h5 className="text-sm font-black text-neutral-900 dark:text-white">
                    {t('সেফ স্ট্রাকচার্ড পেজ ব্লকস', 'Structured Page Blocks')} ({draftPage.blocks?.length || 0})
                  </h5>
                  <p className="text-[11px] text-neutral-500">
                    {t('কোনো কাঁচা HTML/Script অনুমোদিত নয় — নিরাপদ ব্লক যোগ ও সাজান', 'Zero raw HTML/JS execution; add, reorder, toggle, or edit validated blocks.')}
                  </p>
                </div>

                {canEdit && (
                  <div className="flex items-center gap-2">
                    <select
                      defaultValue=""
                      onChange={e => {
                        if (e.target.value) {
                          addBlock(e.target.value as CmsBlockType);
                          e.target.value = '';
                        }
                      }}
                      className="px-3 py-2 rounded-xl bg-[#FF9933] text-black font-extrabold text-xs cursor-pointer"
                    >
                      <option value="">+ Add Block...</option>
                      {BLOCK_TYPE_OPTIONS.map(opt => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                {(draftPage.blocks || []).map((blk, idx) => (
                  <div
                    key={blk.id}
                    className={`p-4 rounded-xl border space-y-3 ${
                      blk.visible
                        ? 'border-neutral-200 dark:border-white/10 bg-neutral-50/70 dark:bg-white/5'
                        : 'border-dashed border-neutral-300 dark:border-white/10 opacity-65'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-black uppercase text-[11px] text-[#FF9933]">
                        #{idx + 1} · {blk.type}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={!canEdit || idx === 0}
                          onClick={() => moveBlock(idx, -1)}
                          className="p-1.5 rounded hover:bg-neutral-200 dark:hover:bg-white/10 disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={!canEdit || idx === (draftPage.blocks?.length || 1) - 1}
                          onClick={() => moveBlock(idx, 1)}
                          className="p-1.5 rounded hover:bg-neutral-200 dark:hover:bg-white/10 disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={!canEdit}
                          onClick={() => updateBlock(blk.id, { visible: !blk.visible })}
                          className="p-1.5 rounded hover:bg-neutral-200 dark:hover:bg-white/10"
                          title={blk.visible ? 'Hide block' : 'Show block'}
                        >
                          {blk.visible ? <Eye className="w-3.5 h-3.5 text-emerald-600" /> : <EyeOff className="w-3.5 h-3.5 text-neutral-400" />}
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() =>
                              setDraftPage({
                                ...draftPage,
                                blocks: (draftPage.blocks || []).filter(b => b.id !== blk.id)
                              })
                            }
                            className="p-1.5 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {blk.type !== 'divider' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={blk.title || ''}
                          onChange={e => updateBlock(blk.id, { title: e.target.value })}
                          placeholder="Block Title (EN)"
                          className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                        />
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={blk.titleBn || ''}
                          onChange={e => updateBlock(blk.id, { titleBn: e.target.value })}
                          placeholder="Block Title (BN)"
                          className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                        />
                      </div>
                    )}

                    {['text', 'banner', 'cta', 'heading', 'image', 'video_embed'].includes(blk.type) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <textarea
                          rows={2}
                          disabled={!canEdit}
                          value={blk.body || ''}
                          onChange={e => updateBlock(blk.id, { body: e.target.value })}
                          placeholder="Body / Caption (EN)"
                          className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                        />
                        <textarea
                          rows={2}
                          disabled={!canEdit}
                          value={blk.bodyBn || ''}
                          onChange={e => updateBlock(blk.id, { bodyBn: e.target.value })}
                          placeholder="Body / Caption (BN)"
                          className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                        />
                      </div>
                    )}

                    {['image', 'banner'].includes(blk.type) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={blk.imageUrl || ''}
                          onChange={e => updateBlock(blk.id, { imageUrl: e.target.value })}
                          placeholder="Image URL (/uploads/... or https://...)"
                          className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] font-mono"
                        />
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={blk.imageAlt || ''}
                          onChange={e => updateBlock(blk.id, { imageAlt: e.target.value })}
                          placeholder="Image Alt Text (accessible SEO description)"
                          className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                        />
                      </div>
                    )}

                    {blk.type === 'video_embed' && (
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={blk.videoUrl || ''}
                        onChange={e => updateBlock(blk.id, { videoUrl: e.target.value })}
                        placeholder="YouTube or Vimeo URL (https://youtube.com/watch?v=...)"
                        className="w-full px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] font-mono"
                      />
                    )}

                    {['button', 'banner', 'cta'].includes(blk.type) && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={blk.ctaText || ''}
                          onChange={e => updateBlock(blk.id, { ctaText: e.target.value })}
                          placeholder="CTA Label (EN)"
                          className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                        />
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={blk.ctaTextBn || ''}
                          onChange={e => updateBlock(blk.id, { ctaTextBn: e.target.value })}
                          placeholder="CTA Label (BN)"
                          className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                        />
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={blk.ctaUrl || ''}
                          onChange={e => updateBlock(blk.id, { ctaUrl: e.target.value })}
                          placeholder="Target (/programs, /courses, https://...)"
                          className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] font-mono"
                        />
                      </div>
                    )}

                    {blk.type === 'feature_list' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <textarea
                          rows={3}
                          disabled={!canEdit}
                          value={(blk.listItems || []).join('\n')}
                          onChange={e => updateBlock(blk.id, { listItems: e.target.value.split('\n').filter(Boolean) })}
                          placeholder="One item per line (EN)"
                          className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                        />
                        <textarea
                          rows={3}
                          disabled={!canEdit}
                          value={(blk.listItemsBn || []).join('\n')}
                          onChange={e => updateBlock(blk.id, { listItemsBn: e.target.value.split('\n').filter(Boolean) })}
                          placeholder="One item per line (BN)"
                          className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                        />
                      </div>
                    )}

                    {['program_grid', 'course_grid', 'faculty_grid', 'announcement_list', 'faq', 'testimonial'].includes(blk.type) && (
                      <div className="flex items-center gap-3">
                        <label className="text-[11px] font-bold text-neutral-500">Max Items:</label>
                        <input
                          type="number"
                          min={1}
                          max={24}
                          disabled={!canEdit}
                          value={blk.limit || 6}
                          onChange={e => updateBlock(blk.id, { limit: Number(e.target.value) || 6 })}
                          className="w-20 px-2.5 py-1 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {canEdit && (
                <div className="pt-3 border-t border-neutral-100 dark:border-white/10 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <input
                    type="text"
                    value={changeSummary}
                    onChange={e => setChangeSummary(e.target.value)}
                    placeholder={t('পরিবর্তনের সারাংশ (রিভিশন লগের জন্য)...', 'Optional change summary for revision history...')}
                    className="flex-1 px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-xs"
                  />
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveDraftPage}
                    className="px-5 py-2.5 rounded-xl bg-[#FF9933] text-black font-black text-xs flex items-center justify-center gap-1.5 hover:bg-[#e88725]"
                  >
                    {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    <span>{t('পেজ ও রিভিশন সংরক্ষণ করুন', 'Save Page & Create Revision')}</span>
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Revisions Modal */}
      {revisionsOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#161616] rounded-2xl max-w-2xl w-full max-h-[80vh] overflow-y-auto border border-neutral-200 dark:border-white/10 p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-neutral-100 dark:border-white/10 pb-3">
              <h5 className="text-sm font-black text-neutral-900 dark:text-white flex items-center gap-2">
                <History className="w-4 h-4 text-[#FF9933]" />
                <span>{t('রিভিশন ইতিহাস', 'Revision History')} — {draftPage?.title}</span>
              </h5>
              <button type="button" onClick={() => setRevisionsOpen(false)} className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>

            {loadingRevisions ? (
              <p className="py-6 text-center text-neutral-500">Loading revisions...</p>
            ) : revisions.length === 0 ? (
              <p className="py-6 text-center text-neutral-500">No revisions recorded for this page yet.</p>
            ) : (
              <div className="space-y-2.5">
                {revisions.map(rev => (
                  <div
                    key={rev.id}
                    className="p-3.5 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/5 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-black text-[#FF9933]">v{rev.version}</span>
                        <span className="font-bold text-neutral-900 dark:text-white">{rev.changeSummary}</span>
                      </div>
                      <p className="text-[11px] text-neutral-500">
                        {rev.actorName} · {new Date(rev.createdAt).toLocaleString()}
                      </p>
                      {rev.changedFields && rev.changedFields.length > 0 && (
                        <p className="text-[11px] font-mono text-neutral-600 dark:text-gray-300">
                          Changed: {rev.changedFields.join(', ')}
                        </p>
                      )}
                    </div>
                    {canRestoreRev && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleRestoreRevision(rev.id)}
                        className="px-3 py-1.5 rounded-lg bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black font-bold flex items-center gap-1 shrink-0"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Restore</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
