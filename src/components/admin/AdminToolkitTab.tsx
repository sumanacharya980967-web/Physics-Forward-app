import React, { useEffect, useState } from 'react';
import {
  Course,
  Program,
  ToolkitAccessScope,
  ToolkitBundleResponse,
  ToolkitCalculatorDef,
  ToolkitCategory,
  ToolkitConcept,
  ToolkitConstant,
  ToolkitDiagram,
  ToolkitDiagramTemplateKey,
  ToolkitFormula,
  ToolkitRevisionCard,
  ToolkitTag,
  ToolkitUnitCategory,
  ToolkitVersionRecord,
  ToolkitWorkflowStatus
} from '../../types';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { MathNotation } from '../toolkit/MathNotation';
import { ToolkitDiagramSvg } from '../toolkit/ToolkitDiagramSvg';
import { validateMathExpression } from '../../utils/toolkitEngine';
import {
  Plus,
  Edit2,
  Eye,
  Copy,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  Send,
  Archive,
  Trash2,
  Sliders,
  History,
  BookOpen,
  Calculator,
  ArrowRightLeft,
  Atom,
  Layers,
  Zap,
  Image as ImageIcon,
  FolderTree,
  Search,
  RefreshCw,
  AlertTriangle,
  X
} from 'lucide-react';

interface AdminToolkitTabProps {
  programs: Program[];
  courses: Course[];
  onRefreshData?: () => void;
}

type AdminToolkitSubTab =
  | 'formulas'
  | 'calculators'
  | 'units'
  | 'constants'
  | 'concepts'
  | 'revision'
  | 'diagrams'
  | 'taxonomies'
  | 'settings'
  | 'versions';

const STATUS_STYLE: Record<ToolkitWorkflowStatus, string> = {
  published: 'text-emerald-600 dark:text-emerald-400',
  approved: 'text-sky-600 dark:text-sky-400',
  in_review: 'text-amber-600 dark:text-amber-400',
  needs_revision: 'text-rose-600 dark:text-rose-400',
  draft: 'text-neutral-500 dark:text-neutral-400',
  unpublished: 'text-neutral-500 dark:text-neutral-400',
  archived: 'text-neutral-400 line-through'
};

export const AdminToolkitTab: React.FC<AdminToolkitTabProps> = ({
  programs,
  courses,
  onRefreshData
}) => {
  const { t } = useLanguage();
  const { hasPermission, user } = useAuth();
  const [subTab, setSubTab] = useState<AdminToolkitSubTab>('formulas');
  const [bundle, setBundle] = useState<ToolkitBundleResponse | null>(null);
  const [versions, setVersions] = useState<ToolkitVersionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [toast, setToast] = useState<{ msg: string; err?: boolean } | null>(null);

  // Preview Modal
  const [previewItem, setPreviewItem] = useState<{ type: AdminToolkitSubTab; item: any } | null>(null);

  // Editor Modals
  const [editingFormula, setEditingFormula] = useState<Partial<ToolkitFormula> | null>(null);
  const [editingCalc, setEditingCalc] = useState<Partial<ToolkitCalculatorDef> | null>(null);
  const [editingConstant, setEditingConstant] = useState<Partial<ToolkitConstant> | null>(null);
  const [editingConcept, setEditingConcept] = useState<Partial<ToolkitConcept> | null>(null);
  const [editingRevision, setEditingRevision] = useState<Partial<ToolkitRevisionCard> | null>(null);
  const [editingDiagram, setEditingDiagram] = useState<Partial<ToolkitDiagram> | null>(null);
  const [editingCategory, setEditingCategory] = useState<Partial<ToolkitCategory> | null>(null);
  const [editingTag, setEditingTag] = useState<Partial<ToolkitTag> | null>(null);
  const [diagramUploading, setDiagramUploading] = useState(false);

  const canReview = hasPermission('toolkit.review') || user?.role === 'super_admin' || hasPermission('content_manage');
  const canPublish = hasPermission('toolkit.publish') || user?.role === 'super_admin' || hasPermission('content_manage');
  const canArchive = hasPermission('toolkit.archive') || user?.role === 'super_admin' || hasPermission('content_manage');

  const notify = (msg: string, err = false) => {
    setToast({ msg, err });
    setTimeout(() => setToast(null), 3600);
  };

  const loadAll = async () => {
    try {
      setLoading(true);
      const [b, v] = await Promise.all([
        api.getToolkitBundle({ includeDrafts: true }),
        api.getToolkitVersions()
      ]);
      setBundle(b);
      setVersions(v || []);
      setSelectedIds([]);
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Failed to load toolkit CMS data', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const activeCollectionName = ():
    | 'formulas'
    | 'calculators'
    | 'constants'
    | 'concepts'
    | 'diagrams'
    | 'revision-cards'
    | 'unit-categories' => {
    if (subTab === 'units') return 'unit-categories';
    if (subTab === 'revision') return 'revision-cards';
    return subTab as any;
  };

  const handleWorkflow = async (id: string, status: ToolkitWorkflowStatus) => {
    try {
      await api.toolkitWorkflowAction(activeCollectionName(), { id, status });
      notify(`Updated status to ${status}`);
      await loadAll();
      onRefreshData?.();
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Workflow action failed', true);
    }
  };

  const handleDuplicate = async (id: string) => {
    try {
      await api.toolkitDuplicate(activeCollectionName(), id);
      notify('Duplicated item as Draft');
      await loadAll();
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Duplicate failed', true);
    }
  };

  const handleMove = async (items: { id: string }[], idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= items.length) return;
    const ordered = items.map(x => x.id);
    const [removed] = ordered.splice(idx, 1);
    ordered.splice(nextIdx, 0, removed);
    try {
      await api.toolkitReorder(activeCollectionName(), ordered);
      await loadAll();
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Reorder failed', true);
    }
  };

  const handleBulk = async (action: 'publish' | 'unpublish' | 'archive' | 'delete') => {
    if (selectedIds.length === 0) return;
    try {
      const res = await api.toolkitBulkAction(activeCollectionName(), { ids: selectedIds, action });
      notify(`Bulk ${action} applied to ${res.affectedCount} items.`);
      await loadAll();
      onRefreshData?.();
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Bulk action failed', true);
    }
  };

  const matchesRow = (it: { status: ToolkitWorkflowStatus; subject?: string; title?: string; name?: string; chapter?: string }) => {
    const q = search.trim().toLowerCase();
    if (statusFilter !== 'all' && it.status !== statusFilter) return false;
    if (subjectFilter !== 'all' && it.subject !== subjectFilter) return false;
    if (!q) return true;
    return `${it.title || ''} ${it.name || ''} ${it.chapter || ''} ${it.subject || ''}`.toLowerCase().includes(q);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const renderWorkflowButtons = (item: { id: string; status: ToolkitWorkflowStatus }, onEdit: () => void, idx: number, list: { id: string }[]) => (
    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
      <button
        type="button"
        onClick={() => setPreviewItem({ type: subTab, item })}
        className="px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-[11px] font-bold flex items-center gap-1 hover:border-[#FF9933]"
      >
        <Eye className="w-3.5 h-3.5" />
        <span>Preview</span>
      </button>
      <button
        type="button"
        onClick={onEdit}
        className="px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-[11px] font-bold flex items-center gap-1 hover:border-[#FF9933]"
      >
        <Edit2 className="w-3.5 h-3.5" />
        <span>Edit</span>
      </button>
      {item.status === 'draft' || item.status === 'needs_revision' || item.status === 'unpublished' ? (
        <button
          type="button"
          onClick={() => handleWorkflow(item.id, 'in_review')}
          className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[11px] font-bold flex items-center gap-1"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Review</span>
        </button>
      ) : null}
      {canReview && item.status === 'in_review' && (
        <>
          <button
            type="button"
            onClick={() => handleWorkflow(item.id, 'approved')}
            className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[11px] font-bold flex items-center gap-1"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Approve</span>
          </button>
          <button
            type="button"
            onClick={() => handleWorkflow(item.id, 'needs_revision')}
            className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[11px] font-bold"
          >
            Needs Revision
          </button>
        </>
      )}
      {canPublish && item.status !== 'published' && (item.status === 'approved' || !bundle?.config.requireScientificReviewBeforePublish) && (
        <button
          type="button"
          onClick={() => handleWorkflow(item.id, 'published')}
          className="px-2.5 py-1.5 rounded-lg bg-[#FF9933] text-black text-[11px] font-black"
        >
          Publish
        </button>
      )}
      {canPublish && item.status === 'published' && (
        <button
          type="button"
          onClick={() => handleWorkflow(item.id, 'unpublished')}
          className="px-2.5 py-1.5 rounded-lg bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 text-[11px] font-bold"
        >
          Unpublish
        </button>
      )}
      <button
        type="button"
        onClick={() => handleDuplicate(item.id)}
        title="Duplicate"
        className="p-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300"
      >
        <Copy className="w-3.5 h-3.5" />
      </button>
      {canArchive && item.status !== 'archived' && (
        <button
          type="button"
          onClick={() => handleWorkflow(item.id, 'archived')}
          title="Archive"
          className="p-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-500 hover:text-rose-500"
        >
          <Archive className="w-3.5 h-3.5" />
        </button>
      )}
      <button
        type="button"
        disabled={idx === 0}
        onClick={() => handleMove(list, idx, -1)}
        title="Move up"
        className="p-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 disabled:opacity-30"
      >
        <ArrowUp className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        disabled={idx === list.length - 1}
        onClick={() => handleMove(list, idx, 1)}
        title="Move down"
        className="p-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 disabled:opacity-30"
      >
        <ArrowDown className="w-3.5 h-3.5" />
      </button>
    </div>
  );

  const subTabs: { id: AdminToolkitSubTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'formulas', label: `Formulas (${bundle?.formulas.length || 0})`, icon: BookOpen },
    { id: 'calculators', label: `Calculators (${bundle?.calculators.length || 0})`, icon: Calculator },
    { id: 'units', label: `Units (${bundle?.unitCategories.length || 0})`, icon: ArrowRightLeft },
    { id: 'constants', label: `Constants (${bundle?.constants.length || 0})`, icon: Atom },
    { id: 'concepts', label: `Concepts (${bundle?.concepts.length || 0})`, icon: Layers },
    { id: 'revision', label: `Quick Revision (${bundle?.revisionCards.length || 0})`, icon: Zap },
    { id: 'diagrams', label: `Diagrams (${bundle?.diagrams.length || 0})`, icon: ImageIcon },
    { id: 'taxonomies', label: 'Categories & Tags', icon: FolderTree },
    { id: 'settings', label: 'Settings & Subjects', icon: Sliders },
    { id: 'versions', label: `Version History (${versions.length})`, icon: History }
  ];

  const hasBulk = !['taxonomies', 'settings', 'versions'].includes(subTab);

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#FF9933]">
            Centralized Physics Toolkit CMS · Multi-Subject Architecture
          </p>
          <h3 className="text-lg sm:text-xl font-black text-neutral-900 dark:text-white mt-0.5">
            {t('ফিজিক্স টুলকিট ম্যানেজমেন্ট ও বৈজ্ঞানিক রিভিউ', 'Physics Toolkit Management & Scientific Review')}
          </h3>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Workflow: Draft → In Review → Approved → Published · Safe AST Math Validation Active (No Eval)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadAll}
            className="px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-bold flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          {subTab === 'formulas' && (
            <button
              type="button"
              onClick={() =>
                setEditingFormula({
                  subject: 'Physics',
                  category: 'Mechanics',
                  chapter: '',
                  chapterBn: '',
                  topic: '',
                  topicBn: '',
                  title: '',
                  titleBn: '',
                  formulaExpression: '',
                  variables: [{ symbol: 'v', meaning: 'Velocity', meaningBn: 'বেগ', unit: 'm/s' }],
                  siUnits: 'm/s',
                  conditions: '',
                  explanation: '',
                  difficulty: 'medium',
                  languageScope: 'both',
                  accessScope: 'public',
                  status: 'draft',
                  programIds: [],
                  classLevels: ['Class 11', 'Class 12'],
                  examTags: ['WBCHSE']
                })
              }
              className="px-4 py-2 rounded-xl bg-[#FF9933] text-black text-xs font-black flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Add Formula</span>
            </button>
          )}
          {subTab === 'calculators' && (
            <button
              type="button"
              onClick={() =>
                setEditingCalc({
                  subject: 'Physics',
                  category: 'Mechanics',
                  name: '',
                  nameBn: '',
                  formulaDisplay: 'F = m * a',
                  inputs: [
                    { id: 'm', label: 'Mass (m)', labelBn: 'ভর (m)', symbol: 'm', unitCategoryId: 'mass', defaultUnitId: 'kg', defaultValue: 5, min: 0.0001 },
                    { id: 'a', label: 'Acceleration (a)', labelBn: 'ত্বরণ (a)', symbol: 'a', unitCategoryId: 'none', defaultUnitId: 'm/s²', defaultValue: 9.8 }
                  ],
                  outputs: [{ id: 'F', label: 'Force (F)', labelBn: 'বল (F)', symbol: 'F', expression: 'm * a', unit: 'N' }],
                  validationRules: ['positive_mass'],
                  precisionDigits: 4,
                  assumptions: 'Constant mass system.',
                  languageScope: 'both',
                  accessScope: 'public',
                  status: 'draft'
                })
              }
              className="px-4 py-2 rounded-xl bg-[#FF9933] text-black text-xs font-black flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Add Calculator</span>
            </button>
          )}
          {subTab === 'constants' && (
            <button
              type="button"
              onClick={() =>
                setEditingConstant({
                  subject: 'Physics',
                  category: 'Fundamental Constants',
                  name: '',
                  nameBn: '',
                  symbol: '',
                  numericValue: 0,
                  valueDisplay: '',
                  unit: '',
                  isExactByDefinition: false,
                  acceptedPrecision: 'CODATA 2022',
                  sourceReference: 'CODATA 2022 / SI',
                  description: '',
                  topics: [],
                  accessScope: 'public',
                  status: 'draft'
                })
              }
              className="px-4 py-2 rounded-xl bg-[#FF9933] text-black text-xs font-black flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Add Constant</span>
            </button>
          )}
          {subTab === 'concepts' && (
            <button
              type="button"
              onClick={() =>
                setEditingConcept({
                  subject: 'Physics',
                  category: 'Mechanics',
                  chapter: '',
                  chapterBn: '',
                  topic: '',
                  topicBn: '',
                  title: '',
                  titleBn: '',
                  shortDefinition: '',
                  shortDefinitionBn: '',
                  quickUnderstanding: '',
                  detailedExplanation: '',
                  accessScope: 'public',
                  status: 'draft'
                })
              }
              className="px-4 py-2 rounded-xl bg-[#FF9933] text-black text-xs font-black flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Add Concept</span>
            </button>
          )}
          {subTab === 'revision' && (
            <button
              type="button"
              onClick={() =>
                setEditingRevision({
                  subject: 'Physics',
                  category: 'Mechanics',
                  chapter: '',
                  topic: '',
                  revisionMode: 'chapter',
                  title: '',
                  titleBn: '',
                  keyFormulasSummary: '',
                  definitionsAndLaws: '',
                  commonMistakes: '',
                  tipChecklist: [],
                  estimatedMinutes: 5,
                  accessScope: 'public',
                  status: 'draft'
                })
              }
              className="px-4 py-2 rounded-xl bg-[#FF9933] text-black text-xs font-black flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Add Revision Card</span>
            </button>
          )}
          {subTab === 'diagrams' && (
            <button
              type="button"
              onClick={() =>
                setEditingDiagram({
                  subject: 'Physics',
                  category: 'Optics',
                  chapter: '',
                  topic: '',
                  title: '',
                  titleBn: '',
                  resourceType: 'diagram',
                  svgTemplateKey: 'convex_lens_rays',
                  caption: '',
                  altText: '',
                  textExplanation: '',
                  accessScope: 'public',
                  status: 'draft'
                })
              }
              className="px-4 py-2 rounded-xl bg-[#FF9933] text-black text-xs font-black flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Add Visual Diagram</span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-navigation bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {subTabs.map(tb => {
          const Icon = tb.icon;
          const active = subTab === tb.id;
          return (
            <button
              key={tb.id}
              type="button"
              onClick={() => {
                setSubTab(tb.id);
                setSelectedIds([]);
              }}
              className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors ${
                active
                  ? 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black'
                  : 'bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tb.label}</span>
            </button>
          );
        })}
      </div>

      {/* Search / Filter / Bulk Bar */}
      {hasBulk && (
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Filter by title, chapter, subject..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs"
              />
            </div>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-semibold"
            >
              <option value="all">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="in_review">In Review</option>
              <option value="approved">Approved</option>
              <option value="published">Published</option>
              <option value="needs_revision">Needs Revision</option>
              <option value="unpublished">Unpublished</option>
              <option value="archived">Archived</option>
            </select>
            <select
              value={subjectFilter}
              onChange={e => setSubjectFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-semibold"
            >
              <option value="all">All Subjects</option>
              {(bundle?.config.subjects || []).map(s => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="font-bold text-[#FF9933]">{selectedIds.length} selected:</span>
              <button type="button" onClick={() => handleBulk('publish')} className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold">
                Publish
              </button>
              <button type="button" onClick={() => handleBulk('unpublish')} className="px-2.5 py-1.5 rounded-lg bg-neutral-700 text-white font-bold">
                Unpublish
              </button>
              <button type="button" onClick={() => handleBulk('archive')} className="px-2.5 py-1.5 rounded-lg bg-amber-600 text-white font-bold">
                Archive
              </button>
              <button type="button" onClick={() => handleBulk('delete')} className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white font-bold">
                Delete
              </button>
            </div>
          )}
        </div>
      )}

      {/* FORMULAS LIST */}
      {subTab === 'formulas' && bundle && (
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 divide-y divide-neutral-100 dark:divide-neutral-800">
          {bundle.formulas.filter(matchesRow).map((f, idx, arr) => (
            <div key={f.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(f.id)}
                  onChange={() => toggleSelect(f.id)}
                  className="mt-1 rounded accent-[#FF9933]"
                />
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                    <span className={`uppercase ${STATUS_STYLE[f.status]}`}>{f.status.replace('_', ' ')}</span>
                    <span className="text-neutral-400">·</span>
                    <span className="text-neutral-600 dark:text-neutral-300">{f.subject} / {f.category} / {f.chapter}</span>
                    <span className="text-neutral-400">·</span>
                    <span className="text-neutral-500">v{f.version} · {f.accessScope}</span>
                  </div>
                  <p className="text-sm font-black text-neutral-900 dark:text-white">{f.title} ({f.titleBn})</p>
                  <div className="p-2 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200 dark:border-neutral-700 inline-block max-w-full">
                    <MathNotation expression={f.formulaExpression} size="sm" />
                  </div>
                </div>
              </div>
              {renderWorkflowButtons(f, () => setEditingFormula(f), idx, arr)}
            </div>
          ))}
        </div>
      )}

      {/* CALCULATORS LIST */}
      {subTab === 'calculators' && bundle && (
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 divide-y divide-neutral-100 dark:divide-neutral-800">
          {bundle.calculators.filter(matchesRow).map((c, idx, arr) => (
            <div key={c.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(c.id)}
                  onChange={() => toggleSelect(c.id)}
                  className="mt-1 rounded accent-[#FF9933]"
                />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                    <span className={`uppercase ${STATUS_STYLE[c.status]}`}>{c.status}</span>
                    <span className="text-neutral-400">·</span>
                    <span>{c.subject} / {c.category}</span>
                    <span className="text-neutral-400">·</span>
                    <span className="text-neutral-500">{c.inputs.length} inputs → {c.outputs.length} outputs</span>
                  </div>
                  <p className="text-sm font-black text-neutral-900 dark:text-white">{c.name}</p>
                  <MathNotation expression={c.formulaDisplay} size="sm" />
                </div>
              </div>
              {renderWorkflowButtons(c, () => setEditingCalc(c), idx, arr)}
            </div>
          ))}
        </div>
      )}

      {/* UNITS LIST */}
      {subTab === 'units' && bundle && (
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 divide-y divide-neutral-100 dark:divide-neutral-800">
          {bundle.unitCategories.map((u, idx, arr) => (
            <div key={u.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-[11px] font-bold">
                  <span className={`uppercase ${STATUS_STYLE[u.status]}`}>{u.status}</span>
                  <span className="text-neutral-400">·</span>
                  <span>Model: {u.conversionModel === 'affine_temperature' ? 'Affine Temperature Offset' : 'Multiplicative SI Factor'}</span>
                  <span className="text-neutral-400">·</span>
                  <span>Base: {u.baseUnitId}</span>
                </div>
                <p className="text-sm font-black text-neutral-900 dark:text-white">{u.name} ({u.nameBn})</p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 font-mono">
                  {u.units.map(un => `${un.symbol} (${un.name})`).join(' · ')}
                </p>
              </div>
              {renderWorkflowButtons(u, () => notify('Unit definitions are verified; edit via API or duplicate to extend.'), idx, arr)}
            </div>
          ))}
        </div>
      )}

      {/* CONSTANTS LIST */}
      {subTab === 'constants' && bundle && (
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 divide-y divide-neutral-100 dark:divide-neutral-800">
          {bundle.constants.filter(matchesRow).map((cn, idx, arr) => (
            <div key={cn.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(cn.id)}
                  onChange={() => toggleSelect(cn.id)}
                  className="mt-1 rounded accent-[#FF9933]"
                />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                    <span className={`uppercase ${STATUS_STYLE[cn.status]}`}>{cn.status}</span>
                    <span className="text-neutral-400">·</span>
                    <span>{cn.isExactByDefinition ? 'Exact SI Definition' : 'CODATA Measured'}</span>
                    <span className="text-neutral-400">·</span>
                    <span>{cn.sourceReference}</span>
                  </div>
                  <p className="text-sm font-black text-neutral-900 dark:text-white">
                    {cn.symbol} — {cn.name} ({cn.nameBn})
                  </p>
                  <p className="text-xs font-mono font-bold text-[#FF9933] tabular-nums">
                    {cn.valueDisplay} {cn.unit}
                  </p>
                </div>
              </div>
              {renderWorkflowButtons(cn, () => setEditingConstant(cn), idx, arr)}
            </div>
          ))}
        </div>
      )}

      {/* CONCEPTS LIST */}
      {subTab === 'concepts' && bundle && (
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 divide-y divide-neutral-100 dark:divide-neutral-800">
          {bundle.concepts.filter(matchesRow).map((cp, idx, arr) => (
            <div key={cp.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(cp.id)}
                  onChange={() => toggleSelect(cp.id)}
                  className="mt-1 rounded accent-[#FF9933]"
                />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                    <span className={`uppercase ${STATUS_STYLE[cp.status]}`}>{cp.status}</span>
                    <span className="text-neutral-400">·</span>
                    <span>{cp.subject} / {cp.chapter} / {cp.topic}</span>
                    <span className="text-neutral-400">·</span>
                    <span>{cp.accessScope}</span>
                  </div>
                  <p className="text-sm font-black text-neutral-900 dark:text-white">{cp.title}</p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 line-clamp-1">{cp.shortDefinition}</p>
                </div>
              </div>
              {renderWorkflowButtons(cp, () => setEditingConcept(cp), idx, arr)}
            </div>
          ))}
        </div>
      )}

      {/* REVISION LIST */}
      {subTab === 'revision' && bundle && (
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 divide-y divide-neutral-100 dark:divide-neutral-800">
          {bundle.revisionCards.filter(matchesRow).map((r, idx, arr) => (
            <div key={r.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(r.id)}
                  onChange={() => toggleSelect(r.id)}
                  className="mt-1 rounded accent-[#FF9933]"
                />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                    <span className={`uppercase ${STATUS_STYLE[r.status]}`}>{r.status}</span>
                    <span className="text-neutral-400">·</span>
                    <span>Mode: {r.revisionMode}</span>
                    <span className="text-neutral-400">·</span>
                    <span>{r.estimatedMinutes} min</span>
                  </div>
                  <p className="text-sm font-black text-neutral-900 dark:text-white">{r.title}</p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 line-clamp-1">{r.keyFormulasSummary}</p>
                </div>
              </div>
              {renderWorkflowButtons(r, () => setEditingRevision(r), idx, arr)}
            </div>
          ))}
        </div>
      )}

      {/* DIAGRAMS LIST */}
      {subTab === 'diagrams' && bundle && (
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 divide-y divide-neutral-100 dark:divide-neutral-800">
          {bundle.diagrams.filter(matchesRow).map((d, idx, arr) => (
            <div key={d.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(d.id)}
                  onChange={() => toggleSelect(d.id)}
                  className="mt-1 rounded accent-[#FF9933]"
                />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                    <span className={`uppercase ${STATUS_STYLE[d.status]}`}>{d.status}</span>
                    <span className="text-neutral-400">·</span>
                    <span>{d.chapter} · {d.resourceType}</span>
                    <span className="text-neutral-400">·</span>
                    <span>{d.accessScope}</span>
                  </div>
                  <p className="text-sm font-black text-neutral-900 dark:text-white">{d.title}</p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Alt: {d.altText}</p>
                </div>
              </div>
              {renderWorkflowButtons(d, () => setEditingDiagram(d), idx, arr)}
            </div>
          ))}
        </div>
      )}

      {/* CATEGORIES & TAGS */}
      {subTab === 'taxonomies' && bundle && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black">Toolkit Categories ({bundle.categories.length})</h4>
              <button
                type="button"
                onClick={() => setEditingCategory({ subject: 'Physics', name: '', nameBn: '', active: true })}
                className="px-3 py-1.5 rounded-xl bg-[#FF9933] text-black text-xs font-black flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {bundle.categories.map(cat => (
                <div key={cat.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-neutral-900 dark:text-white">{cat.name} ({cat.nameBn})</p>
                    <p className="text-[11px] text-neutral-500">{cat.subject} · order #{cat.displayOrder}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button type="button" onClick={() => setEditingCategory(cat)} className="p-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700">
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.deleteToolkitCategory(cat.id);
                        loadAll();
                      }}
                      className="p-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black">Toolkit Exam & Topic Tags ({bundle.tags.length})</h4>
              <button
                type="button"
                onClick={() => setEditingTag({ subject: 'Physics', label: '', labelBn: '', name: '', nameBn: '', active: true })}
                className="px-3 py-1.5 rounded-xl bg-[#FF9933] text-black text-xs font-black flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {bundle.tags.map(tg => (
                <div key={tg.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-neutral-900 dark:text-white">{tg.name || tg.label} ({tg.nameBn || tg.labelBn})</p>
                    <p className="text-[11px] text-neutral-500">{tg.subject} · {tg.slug || tg.id}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button type="button" onClick={() => setEditingTag({ ...tg, name: tg.name || tg.label, nameBn: tg.nameBn || tg.labelBn })} className="p-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700">
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.deleteToolkitTag(tg.id);
                        loadAll();
                      }}
                      className="p-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS & MULTI-SUBJECT EXTENSIBILITY */}
      {subTab === 'settings' && bundle && (
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-6">
          <h4 className="text-base font-black">Toolkit Governance & Multi-Subject Configuration</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <label className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <p className="font-bold text-neutral-900 dark:text-white">Require Scientific Review Before Publishing</p>
                <p className="text-neutral-500 mt-0.5">Enforces Draft → In Review → Approved before items can be Published.</p>
              </div>
              <input
                type="checkbox"
                checked={bundle.config.requireScientificReviewBeforePublish}
                onChange={async e => {
                  await api.updateToolkitConfig({ requireScientificReviewBeforePublish: e.target.checked });
                  notify('Governance policy updated.');
                  loadAll();
                }}
                className="w-5 h-5 accent-[#FF9933]"
              />
            </label>

            <label className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <p className="font-bold text-neutral-900 dark:text-white">Public Toolkit SEO Indexing & Sitemap</p>
                <p className="text-neutral-500 mt-0.5">Allows search engines to index public published formulas, concepts, and constants.</p>
              </div>
              <input
                type="checkbox"
                checked={bundle.config.enablePublicToolkitSeo}
                onChange={async e => {
                  await api.updateToolkitConfig({ enablePublicToolkitSeo: e.target.checked });
                  notify('SEO configuration updated.');
                  loadAll();
                }}
                className="w-5 h-5 accent-[#FF9933]"
              />
            </label>

            <label className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <p className="font-bold text-neutral-900 dark:text-white">Enable Offline Toolkit Study Cache</p>
                <p className="text-neutral-500 mt-0.5">Allows non-sensitive published toolkit items to cache locally in Mobile & Web apps.</p>
              </div>
              <input
                type="checkbox"
                checked={bundle.config.enableOfflineToolkitCache}
                onChange={async e => {
                  await api.updateToolkitConfig({ enableOfflineToolkitCache: e.target.checked });
                  notify('Offline cache setting updated.');
                  loadAll();
                }}
                className="w-5 h-5 accent-[#FF9933]"
              />
            </label>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-black uppercase tracking-wider text-[#FF9933]">
              Configured Toolkit Subjects (Extensible Architecture)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {bundle.config.subjects.map(subj => (
                <div key={subj.id} className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-bold text-neutral-900 dark:text-white">{subj.name}</p>
                    <p className="text-[11px] text-neutral-500">{subj.nameBn}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const nextVal = !(subj.active ?? subj.enabled);
                      const updated = bundle.config.subjects.map(s =>
                        s.id === subj.id ? { ...s, active: nextVal, enabled: nextVal } : s
                      );
                      await api.updateToolkitConfig({ subjects: updated });
                      notify(`${subj.name} ${nextVal ? 'enabled' : 'disabled'}.`);
                      loadAll();
                    }}
                    className={`px-2.5 py-1 rounded-lg font-bold ${
                      (subj.active ?? subj.enabled) ? 'bg-emerald-600 text-white' : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-600'
                    }`}
                  >
                    {(subj.active ?? subj.enabled) ? 'Active' : 'Disabled'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* VERSION HISTORY */}
      {subTab === 'versions' && (
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 divide-y divide-neutral-100 dark:divide-neutral-800">
          {versions.length === 0 ? (
            <p className="p-8 text-center text-xs text-neutral-500">No toolkit edit revisions recorded yet.</p>
          ) : (
            versions.map(v => (
              <div key={v.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-bold text-neutral-900 dark:text-white">
                    {v.entityType.toUpperCase()} · {v.title} (v{v.version})
                  </p>
                  <p className="text-neutral-500">{v.changeSummary} · by {v.actorName} ({v.actorRole})</p>
                </div>
                <span className="font-mono text-[11px] text-neutral-400">
                  {new Date(v.createdAt).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* FORMULA EDITOR MODAL */}
      {editingFormula && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={async e => {
              e.preventDefault();
              try {
                await api.saveToolkitFormula(editingFormula);
                setEditingFormula(null);
                notify('Formula saved & versioned.');
                await loadAll();
              } catch (err) {
                notify(err instanceof Error ? err.message : 'Save failed', true);
              }
            }}
            className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-base font-black">{editingFormula.id ? 'Edit Formula' : 'Create New Formula'}</h4>
              <button type="button" onClick={() => setEditingFormula(null)}><X className="w-5 h-5" /></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="font-bold block mb-1">Subject</label>
                <select
                  value={editingFormula.subject || 'Physics'}
                  onChange={e => setEditingFormula({ ...editingFormula, subject: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800"
                >
                  {(bundle?.config.subjects || []).map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1">Category</label>
                <input
                  required
                  value={editingFormula.category || ''}
                  onChange={e => setEditingFormula({ ...editingFormula, category: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800"
                />
              </div>
              <div>
                <label className="font-bold block mb-1">Difficulty</label>
                <select
                  value={editingFormula.difficulty || 'medium'}
                  onChange={e => setEditingFormula({ ...editingFormula, difficulty: e.target.value as any })}
                  className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800"
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold block mb-1">Title (English) *</label>
                <input required value={editingFormula.title || ''} onChange={e => setEditingFormula({ ...editingFormula, title: e.target.value })} className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
              </div>
              <div>
                <label className="font-bold block mb-1">Title (Bengali)</label>
                <input value={editingFormula.titleBn || ''} onChange={e => setEditingFormula({ ...editingFormula, titleBn: e.target.value })} className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
              </div>
              <div>
                <label className="font-bold block mb-1">Chapter (EN)</label>
                <input value={editingFormula.chapter || ''} onChange={e => setEditingFormula({ ...editingFormula, chapter: e.target.value })} className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
              </div>
              <div>
                <label className="font-bold block mb-1">Chapter (BN)</label>
                <input value={editingFormula.chapterBn || ''} onChange={e => setEditingFormula({ ...editingFormula, chapterBn: e.target.value })} className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
              </div>
            </div>

            <div className="space-y-2">
              <label className="font-bold block">Mathematical Expression * (Supports \frac&#123;a&#125;&#123;b&#125;, \vec&#123;v&#125;, ^2, _0, Greek symbols)</label>
              <textarea
                required
                rows={2}
                value={editingFormula.formulaExpression || ''}
                onChange={e => setEditingFormula({ ...editingFormula, formulaExpression: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-mono"
              />
              {editingFormula.formulaExpression && (
                <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700">
                  <span className="text-[10px] uppercase font-bold text-neutral-400 block mb-1">Live Notation Preview:</span>
                  <MathNotation expression={editingFormula.formulaExpression} size="md" block />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold block mb-1">SI Units</label>
                <input value={editingFormula.siUnits || ''} onChange={e => setEditingFormula({ ...editingFormula, siUnits: e.target.value })} className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
              </div>
              <div>
                <label className="font-bold block mb-1">Access Scope</label>
                <select
                  value={editingFormula.accessScope || 'public'}
                  onChange={e => setEditingFormula({ ...editingFormula, accessScope: e.target.value as ToolkitAccessScope })}
                  className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800"
                >
                  <option value="public">Public (SEO & Guests)</option>
                  <option value="logged_in">Logged-in Students Only</option>
                  <option value="enrolled">Any Enrolled Student</option>
                  <option value="program">Specific Program(s) Only</option>
                  <option value="course">Specific Course(s) Only</option>
                </select>
              </div>
            </div>

            {(editingFormula.accessScope === 'course' || editingFormula.accessScope === 'program') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800">
                <div>
                  <label className="font-bold block mb-1">Allowed Course IDs (comma separated)</label>
                  <input
                    value={(editingFormula.allowedCourseIds || []).join(', ')}
                    onChange={e => setEditingFormula({ ...editingFormula, allowedCourseIds: e.target.value.split(',').map(x => x.trim()).filter(Boolean) })}
                    placeholder={courses.map(c => c.id).slice(0, 2).join(', ')}
                    className="w-full p-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Allowed Program IDs (comma separated)</label>
                  <input
                    value={(editingFormula.allowedProgramIds || []).join(', ')}
                    onChange={e => setEditingFormula({ ...editingFormula, allowedProgramIds: e.target.value.split(',').map(x => x.trim()).filter(Boolean) })}
                    placeholder={programs.map(p => p.id).slice(0, 2).join(', ')}
                    className="w-full p-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 font-mono"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold block mb-1">Validity Conditions (EN)</label>
                <input value={editingFormula.conditions || ''} onChange={e => setEditingFormula({ ...editingFormula, conditions: e.target.value })} className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
              </div>
              <div>
                <label className="font-bold block mb-1">Practice Topic Link</label>
                <input value={editingFormula.links?.practiceTopic || ''} onChange={e => setEditingFormula({ ...editingFormula, links: { ...(editingFormula.links || {}), practiceTopic: e.target.value } })} className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold block mb-1">Explanation (EN)</label>
                <textarea rows={2} value={editingFormula.explanation || ''} onChange={e => setEditingFormula({ ...editingFormula, explanation: e.target.value })} className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
              </div>
              <div>
                <label className="font-bold block mb-1">Explanation (BN)</label>
                <textarea rows={2} value={editingFormula.explanationBn || ''} onChange={e => setEditingFormula({ ...editingFormula, explanationBn: e.target.value })} className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold block mb-1">Common Mistakes (EN)</label>
                <input value={editingFormula.commonMistakes || ''} onChange={e => setEditingFormula({ ...editingFormula, commonMistakes: e.target.value })} className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
              </div>
              <div>
                <label className="font-bold block mb-1">Worked Example (EN)</label>
                <input value={editingFormula.exampleProblem || ''} onChange={e => setEditingFormula({ ...editingFormula, exampleProblem: e.target.value })} className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingFormula(null)} className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 font-bold">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#FF9933] text-black font-black">Save Formula</button>
            </div>
          </form>
        </div>
      )}

      {/* CALCULATOR EDITOR MODAL */}
      {editingCalc && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={async e => {
              e.preventDefault();
              try {
                await api.saveToolkitCalculator(editingCalc);
                setEditingCalc(null);
                notify('Calculator validated & saved.');
                await loadAll();
              } catch (err) {
                notify(err instanceof Error ? err.message : 'Invalid calculator definition', true);
              }
            }}
            className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-base font-black">{editingCalc.id ? 'Edit Safe Calculator' : 'Create Safe Physics Calculator'}</h4>
              <button type="button" onClick={() => setEditingCalc(null)}><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold block mb-1">Calculator Name (EN) *</label>
                <input required value={editingCalc.name || ''} onChange={e => setEditingCalc({ ...editingCalc, name: e.target.value })} className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
              </div>
              <div>
                <label className="font-bold block mb-1">Category *</label>
                <input required value={editingCalc.category || ''} onChange={e => setEditingCalc({ ...editingCalc, category: e.target.value })} className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold block mb-1">Formula Display String *</label>
                <input required value={editingCalc.formulaDisplay || ''} onChange={e => setEditingCalc({ ...editingCalc, formulaDisplay: e.target.value })} className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-mono" />
              </div>
            </div>

            <div className="space-y-2">
              <label className="font-bold block">Output Safe Math Expression * (AST Verified — variables must match declared Input IDs)</label>
              {(editingCalc.outputs || []).map((out, oIdx) => {
                const allowedIds = [
                  ...(editingCalc.inputs || []).map(i => i.id),
                  ...Object.keys(editingCalc.constantsUsed || {})
                ];
                const check = validateMathExpression(out.expression || '', allowedIds);
                return (
                  <div key={out.id || oIdx} className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        placeholder="Label"
                        value={out.label}
                        onChange={e => {
                          const next = [...(editingCalc.outputs || [])];
                          next[oIdx] = { ...next[oIdx], label: e.target.value };
                          setEditingCalc({ ...editingCalc, outputs: next });
                        }}
                        className="p-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900"
                      />
                      <input
                        placeholder="Expression e.g. m * a"
                        value={out.expression}
                        onChange={e => {
                          const next = [...(editingCalc.outputs || [])];
                          next[oIdx] = { ...next[oIdx], expression: e.target.value };
                          setEditingCalc({ ...editingCalc, outputs: next });
                        }}
                        className="p-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 font-mono"
                      />
                      <input
                        placeholder="Unit (e.g. N)"
                        value={out.unit}
                        onChange={e => {
                          const next = [...(editingCalc.outputs || [])];
                          next[oIdx] = { ...next[oIdx], unit: e.target.value };
                          setEditingCalc({ ...editingCalc, outputs: next });
                        }}
                        className="p-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900"
                      />
                    </div>
                    {!check.valid && (
                      <p className="text-[11px] font-bold text-rose-500 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" /> {check.error}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div>
              <label className="font-bold block mb-1">Inputs JSON Summary (Read/Edit input IDs: {(editingCalc.inputs || []).map(i => i.id).join(', ')})</label>
              <textarea
                rows={4}
                value={JSON.stringify(editingCalc.inputs || [], null, 2)}
                onChange={e => {
                  try {
                    const parsed = JSON.parse(e.target.value);
                    if (Array.isArray(parsed)) setEditingCalc({ ...editingCalc, inputs: parsed });
                  } catch {}
                }}
                className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-mono text-[11px]"
              />
            </div>

            <div>
              <label className="font-bold block mb-1">Physical Assumptions & Domain Notes</label>
              <input value={editingCalc.assumptions || ''} onChange={e => setEditingCalc({ ...editingCalc, assumptions: e.target.value })} className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingCalc(null)} className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 font-bold">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#FF9933] text-black font-black">Save Calculator</button>
            </div>
          </form>
        </div>
      )}

      {/* CONSTANT EDITOR MODAL */}
      {editingConstant && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={async e => {
              e.preventDefault();
              try {
                await api.saveToolkitConstant(editingConstant);
                setEditingConstant(null);
                notify('Constant saved.');
                loadAll();
              } catch (err) {
                notify(err instanceof Error ? err.message : 'Save failed', true);
              }
            }}
            className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 w-full max-w-xl p-6 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-base font-black">Physical Constant Editor</h4>
              <button type="button" onClick={() => setEditingConstant(null)}><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Name (EN)" value={editingConstant.name || ''} onChange={e => setEditingConstant({ ...editingConstant, name: e.target.value })} className="p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
              <input placeholder="Name (BN)" value={editingConstant.nameBn || ''} onChange={e => setEditingConstant({ ...editingConstant, nameBn: e.target.value })} className="p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
              <input required placeholder="Symbol (e.g. G)" value={editingConstant.symbol || ''} onChange={e => setEditingConstant({ ...editingConstant, symbol: e.target.value })} className="p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-mono" />
              <input required type="number" step="any" placeholder="Numeric Value" value={editingConstant.numericValue ?? ''} onChange={e => setEditingConstant({ ...editingConstant, numericValue: Number(e.target.value) })} className="p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-mono" />
              <input required placeholder="Value Display (e.g. 6.67430 × 10^-11)" value={editingConstant.valueDisplay || ''} onChange={e => setEditingConstant({ ...editingConstant, valueDisplay: e.target.value })} className="p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-mono" />
              <input required placeholder="Unit (e.g. m^3 kg^-1 s^-2)" value={editingConstant.unit || ''} onChange={e => setEditingConstant({ ...editingConstant, unit: e.target.value })} className="p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-mono" />
              <input placeholder="Source Reference" value={editingConstant.sourceReference || ''} onChange={e => setEditingConstant({ ...editingConstant, sourceReference: e.target.value })} className="p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
              <input placeholder="Edu Approx (e.g. 9.8 m/s^2)" value={editingConstant.educationalApproximation || ''} onChange={e => setEditingConstant({ ...editingConstant, educationalApproximation: e.target.value })} className="p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
            </div>
            <label className="flex items-center gap-2 font-bold">
              <input type="checkbox" checked={Boolean(editingConstant.isExactByDefinition)} onChange={e => setEditingConstant({ ...editingConstant, isExactByDefinition: e.target.checked })} className="accent-[#FF9933]" />
              Exact by 2019 SI Redefinition
            </label>
            <textarea rows={2} placeholder="Description" value={editingConstant.description || ''} onChange={e => setEditingConstant({ ...editingConstant, description: e.target.value })} className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingConstant(null)} className="px-4 py-2 rounded-xl border font-bold">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#FF9933] text-black font-black">Save Constant</button>
            </div>
          </form>
        </div>
      )}

      {/* CONCEPT EDITOR MODAL */}
      {editingConcept && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={async e => {
              e.preventDefault();
              try {
                await api.saveToolkitConcept(editingConcept);
                setEditingConcept(null);
                notify('Concept saved.');
                loadAll();
              } catch (err) {
                notify(err instanceof Error ? err.message : 'Save failed', true);
              }
            }}
            className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-base font-black">Concept Library Editor</h4>
              <button type="button" onClick={() => setEditingConcept(null)}><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Title (EN)" value={editingConcept.title || ''} onChange={e => setEditingConcept({ ...editingConcept, title: e.target.value })} className="p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
              <input placeholder="Title (BN)" value={editingConcept.titleBn || ''} onChange={e => setEditingConcept({ ...editingConcept, titleBn: e.target.value })} className="p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
              <input required placeholder="Chapter" value={editingConcept.chapter || ''} onChange={e => setEditingConcept({ ...editingConcept, chapter: e.target.value })} className="p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
              <input required placeholder="Topic" value={editingConcept.topic || ''} onChange={e => setEditingConcept({ ...editingConcept, topic: e.target.value })} className="p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
            </div>
            <textarea required rows={2} placeholder="Short Definition (EN)" value={editingConcept.shortDefinition || ''} onChange={e => setEditingConcept({ ...editingConcept, shortDefinition: e.target.value })} className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
            <textarea rows={2} placeholder="Quick Understanding (EN)" value={editingConcept.quickUnderstanding || ''} onChange={e => setEditingConcept({ ...editingConcept, quickUnderstanding: e.target.value })} className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
            <textarea rows={3} placeholder="Detailed Explanation (EN)" value={editingConcept.detailedExplanation || ''} onChange={e => setEditingConcept({ ...editingConcept, detailedExplanation: e.target.value })} className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
            <textarea rows={2} placeholder="Misconceptions" value={editingConcept.misconceptions || ''} onChange={e => setEditingConcept({ ...editingConcept, misconceptions: e.target.value })} className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingConcept(null)} className="px-4 py-2 rounded-xl border font-bold">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#FF9933] text-black font-black">Save Concept</button>
            </div>
          </form>
        </div>
      )}

      {/* REVISION CARD EDITOR */}
      {editingRevision && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={async e => {
              e.preventDefault();
              try {
                await api.saveToolkitRevisionCard(editingRevision);
                setEditingRevision(null);
                notify('Revision card saved.');
                loadAll();
              } catch (err) {
                notify(err instanceof Error ? err.message : 'Save failed', true);
              }
            }}
            className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 w-full max-w-2xl p-6 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-base font-black">Quick Revision Card Editor</h4>
              <button type="button" onClick={() => setEditingRevision(null)}><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Title (EN)" value={editingRevision.title || ''} onChange={e => setEditingRevision({ ...editingRevision, title: e.target.value })} className="p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
              <select value={editingRevision.revisionMode || 'chapter'} onChange={e => setEditingRevision({ ...editingRevision, revisionMode: e.target.value as any })} className="p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800">
                <option value="chapter">Chapter Revision</option>
                <option value="topic">Topic Revision</option>
                <option value="exam">Exam Revision</option>
                <option value="quick_5min">Quick 5-Minute Revision</option>
              </select>
              <input placeholder="Chapter" value={editingRevision.chapter || ''} onChange={e => setEditingRevision({ ...editingRevision, chapter: e.target.value })} className="p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
              <input type="number" placeholder="Est. Minutes" value={editingRevision.estimatedMinutes ?? 5} onChange={e => setEditingRevision({ ...editingRevision, estimatedMinutes: Number(e.target.value) })} className="p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
            </div>
            <textarea required rows={3} placeholder="Key Formulas Summary" value={editingRevision.keyFormulasSummary || ''} onChange={e => setEditingRevision({ ...editingRevision, keyFormulasSummary: e.target.value })} className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-mono" />
            <textarea rows={2} placeholder="Definitions & Laws" value={editingRevision.definitionsAndLaws || ''} onChange={e => setEditingRevision({ ...editingRevision, definitionsAndLaws: e.target.value })} className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
            <textarea rows={2} placeholder="Common Exam Mistakes" value={editingRevision.commonMistakes || ''} onChange={e => setEditingRevision({ ...editingRevision, commonMistakes: e.target.value })} className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingRevision(null)} className="px-4 py-2 rounded-xl border font-bold">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#FF9933] text-black font-black">Save Revision Card</button>
            </div>
          </form>
        </div>
      )}

      {/* DIAGRAM EDITOR MODAL */}
      {editingDiagram && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={async e => {
              e.preventDefault();
              try {
                await api.saveToolkitDiagram(editingDiagram);
                setEditingDiagram(null);
                notify('Diagram resource saved.');
                loadAll();
              } catch (err) {
                notify(err instanceof Error ? err.message : 'Save failed', true);
              }
            }}
            className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 w-full max-w-2xl p-6 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-base font-black">Diagram / Visual Resource Editor</h4>
              <button type="button" onClick={() => setEditingDiagram(null)}><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Title (EN)" value={editingDiagram.title || ''} onChange={e => setEditingDiagram({ ...editingDiagram, title: e.target.value })} className="p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
              <input placeholder="Title (BN)" value={editingDiagram.titleBn || ''} onChange={e => setEditingDiagram({ ...editingDiagram, titleBn: e.target.value })} className="p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
              <input placeholder="Chapter" value={editingDiagram.chapter || ''} onChange={e => setEditingDiagram({ ...editingDiagram, chapter: e.target.value })} className="p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
              <select
                value={editingDiagram.svgTemplateKey || 'convex_lens_rays'}
                onChange={e => setEditingDiagram({ ...editingDiagram, svgTemplateKey: e.target.value as ToolkitDiagramTemplateKey })}
                className="p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800"
              >
                <option value="convex_lens_rays">SVG: Convex Lens Rays</option>
                <option value="circuit_ohms">SVG: Ohm's Law Circuit</option>
                <option value="projectile_trajectory">SVG: Projectile Trajectory</option>
                <option value="inclined_plane_fbd">SVG: Inclined Plane FBD</option>
                <option value="wave_transverse">SVG: Transverse Wave</option>
                <option value="electromagnetic_induction">SVG: Faraday Induction</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <label className="px-3 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 font-bold cursor-pointer">
                {diagramUploading ? 'Uploading...' : 'Upload Image Asset (Optional)'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async e => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setDiagramUploading(true);
                    try {
                      const uploaded = await api.uploadFile(file, {
                        visibility: editingDiagram.accessScope === 'public' ? 'public' : 'protected'
                      });
                      setEditingDiagram({
                        ...editingDiagram,
                        assetId: uploaded.asset.id,
                        imageAssetId: uploaded.asset.id,
                        imageUrl: uploaded.asset.url
                      });
                    } catch (err) {
                      notify(err instanceof Error ? err.message : 'Upload failed', true);
                    } finally {
                      setDiagramUploading(false);
                    }
                  }}
                />
              </label>
              <input placeholder="Or image URL" value={editingDiagram.imageUrl || ''} onChange={e => setEditingDiagram({ ...editingDiagram, imageUrl: e.target.value })} className="flex-1 p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 font-mono" />
            </div>
            <input required placeholder="Mandatory Alt Text (Screen Readers) *" value={editingDiagram.altText || ''} onChange={e => setEditingDiagram({ ...editingDiagram, altText: e.target.value })} className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
            <input placeholder="Caption" value={editingDiagram.caption || ''} onChange={e => setEditingDiagram({ ...editingDiagram, caption: e.target.value })} className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
            <textarea required rows={3} placeholder="Mandatory Full Text Explanation *" value={editingDiagram.textExplanation || ''} onChange={e => setEditingDiagram({ ...editingDiagram, textExplanation: e.target.value })} className="w-full p-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingDiagram(null)} className="px-4 py-2 rounded-xl border font-bold">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#FF9933] text-black font-black">Save Diagram</button>
            </div>
          </form>
        </div>
      )}

      {/* CATEGORY / TAG EDITOR */}
      {editingCategory && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={async e => {
              e.preventDefault();
              await api.saveToolkitCategory(editingCategory);
              setEditingCategory(null);
              loadAll();
            }}
            className="bg-white dark:bg-neutral-900 rounded-2xl border p-5 w-full max-w-md space-y-3 text-xs"
          >
            <h4 className="text-sm font-black">Save Toolkit Category</h4>
            <input required placeholder="Name (EN)" value={editingCategory.name || ''} onChange={e => setEditingCategory({ ...editingCategory, name: e.target.value })} className="w-full p-2.5 rounded-xl border bg-white dark:bg-neutral-800" />
            <input placeholder="Name (BN)" value={editingCategory.nameBn || ''} onChange={e => setEditingCategory({ ...editingCategory, nameBn: e.target.value })} className="w-full p-2.5 rounded-xl border bg-white dark:bg-neutral-800" />
            <input placeholder="Subject" value={editingCategory.subject || 'Physics'} onChange={e => setEditingCategory({ ...editingCategory, subject: e.target.value })} className="w-full p-2.5 rounded-xl border bg-white dark:bg-neutral-800" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingCategory(null)} className="px-3 py-2 rounded-xl border font-bold">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#FF9933] text-black font-black">Save</button>
            </div>
          </form>
        </div>
      )}

      {editingTag && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={async e => {
              e.preventDefault();
              await api.saveToolkitTag({
                ...editingTag,
                label: editingTag.name || editingTag.label,
                labelBn: editingTag.nameBn || editingTag.labelBn || editingTag.name || editingTag.label
              });
              setEditingTag(null);
              loadAll();
            }}
            className="bg-white dark:bg-neutral-900 rounded-2xl border p-5 w-full max-w-md space-y-3 text-xs"
          >
            <h4 className="text-sm font-black">Save Toolkit Tag</h4>
            <input required placeholder="Name (EN)" value={editingTag.name || editingTag.label || ''} onChange={e => setEditingTag({ ...editingTag, name: e.target.value, label: e.target.value })} className="w-full p-2.5 rounded-xl border bg-white dark:bg-neutral-800" />
            <input placeholder="Name (BN)" value={editingTag.nameBn || editingTag.labelBn || ''} onChange={e => setEditingTag({ ...editingTag, nameBn: e.target.value, labelBn: e.target.value })} className="w-full p-2.5 rounded-xl border bg-white dark:bg-neutral-800" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingTag(null)} className="px-3 py-2 rounded-xl border font-bold">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#FF9933] text-black font-black">Save</button>
            </div>
          </form>
        </div>
      )}

      {/* LIVE SCIENTIFIC PREVIEW MODAL */}
      {previewItem && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4" onClick={e => { if (e.target === e.currentTarget) setPreviewItem(null); }}>
          <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 w-full max-w-2xl p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-black uppercase text-[#FF9933]">Admin Live Scientific Preview</p>
              <button type="button" onClick={() => setPreviewItem(null)}><X className="w-5 h-5" /></button>
            </div>
            <h4 className="text-lg font-black text-neutral-900 dark:text-white">
              {previewItem.item.title || previewItem.item.name}
            </h4>
            {previewItem.item.formulaExpression && (
              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800 border">
                <MathNotation expression={previewItem.item.formulaExpression} size="lg" block />
              </div>
            )}
            {previewItem.item.formulaDisplay && (
              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800 border">
                <MathNotation expression={previewItem.item.formulaDisplay} size="lg" block />
              </div>
            )}
            {previewItem.item.svgTemplateKey && (
              <div className="max-w-lg mx-auto">
                <ToolkitDiagramSvg templateKey={previewItem.item.svgTemplateKey} title={previewItem.item.title} altText={previewItem.item.altText || ''} />
              </div>
            )}
            {previewItem.item.explanation && <p className="text-neutral-700 dark:text-neutral-300 leading-relaxed">{previewItem.item.explanation}</p>}
            {previewItem.item.shortDefinition && <p className="text-neutral-700 dark:text-neutral-300 leading-relaxed">{previewItem.item.detailedExplanation || previewItem.item.shortDefinition}</p>}
            {previewItem.item.textExplanation && <p className="text-neutral-700 dark:text-neutral-300 leading-relaxed">{previewItem.item.textExplanation}</p>}
          </div>
        </div>
      )}

      {toast && (
        <div className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-xl text-xs font-bold flex items-center gap-2 ${toast.err ? 'bg-rose-600 text-white' : 'bg-neutral-900 text-white border border-neutral-700'}`}>
          <CheckCircle2 className="w-4 h-4 text-[#FF9933]" />
          <span>{toast.msg}</span>
        </div>
      )}
    </div>
  );
};
