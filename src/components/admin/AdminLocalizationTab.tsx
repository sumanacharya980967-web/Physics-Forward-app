import React, { useState, useEffect } from 'react';
import {
  Globe,
  Languages,
  CheckCircle2,
  AlertCircle,
  Search,
  Plus,
  Download,
  Upload,
  History,
  BookOpen,
  FileText,
  Settings,
  Save,
  Trash2,
  RefreshCw,
  ArrowRightLeft
} from 'lucide-react';
import { api } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import {
  AdminLocalizationDashboardResponse,
  ContentTranslationRecord,
  LocalizableEntityType,
  TerminologyGlossaryEntry,
  TranslationNamespace,
  TranslationStatus,
  UiTranslationRecord
} from '../../types';

const TRANSLATION_STATUSES: TranslationStatus[] = [
  'missing',
  'draft',
  'in_translation',
  'review_required',
  'approved',
  'published',
  'unpublished',
  'archived'
];

const NAMESPACES: TranslationNamespace[] = [
  'common',
  'navigation',
  'authentication',
  'dashboard',
  'courses',
  'lessons',
  'assignments',
  'exams',
  'results',
  'attendance',
  'notifications',
  'payments',
  'enrollment',
  'toolkit',
  'profile',
  'support',
  'admin',
  'teacher',
  'legal'
];

const ENTITY_TYPES: LocalizableEntityType[] = [
  'course',
  'exam',
  'assignment',
  'announcement',
  'toolkit_formula',
  'toolkit_concept',
  'legal_page'
];

interface AdminLocalizationTabProps {
  onRefreshParent?: () => void;
}

export const AdminLocalizationTab: React.FC<AdminLocalizationTabProps> = ({ onRefreshParent }) => {
  const { t, reloadLocalizationBundle, formatDateTime } = useLanguage();
  const [subTab, setSubTab] = useState<'overview' | 'ui_keys' | 'content' | 'glossary' | 'import_export'>('overview');
  const [data, setData] = useState<AdminLocalizationDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Filters
  const [uiNsFilter, setUiNsFilter] = useState<string>('all');
  const [uiSearch, setUiSearch] = useState('');
  const [uiOnlyMissing, setUiOnlyMissing] = useState(false);
  const [contentTypeFilter, setContentTypeFilter] = useState<string>('all');
  const [contentStatusFilter, setContentStatusFilter] = useState<string>('all');
  const [contentSearch, setContentSearch] = useState('');
  const [selectedContentIds, setSelectedContentIds] = useState<string[]>([]);

  // Editors
  const [editingUi, setEditingUi] = useState<UiTranslationRecord | null>(null);
  const [uiDraftValues, setUiDraftValues] = useState<Record<string, string>>({});
  const [uiDraftStatuses, setUiDraftStatuses] = useState<Record<string, TranslationStatus>>({});
  const [newUiKey, setNewUiKey] = useState('');
  const [newUiNs, setNewUiNs] = useState<TranslationNamespace>('common');
  const [newUiEn, setNewUiEn] = useState('');
  const [newUiBn, setNewUiBn] = useState('');

  const [editingContent, setEditingContent] = useState<ContentTranslationRecord | null>(null);
  const [contentDraftVal, setContentDraftVal] = useState('');
  const [contentDraftStatus, setContentDraftStatus] = useState<TranslationStatus>('review_required');
  const [contentReviewNotes, setContentReviewNotes] = useState('');
  const [showVersionHistoryFor, setShowVersionHistoryFor] = useState<string | null>(null);

  // New language form
  const [newLangCode, setNewLangCode] = useState('');
  const [newLangName, setNewLangName] = useState('');
  const [newLangNative, setNewLangNative] = useState('');
  const [newLangLocale, setNewLangLocale] = useState('');
  const [newLangDir, setNewLangDir] = useState<'ltr' | 'rtl'>('ltr');

  // Glossary form
  const [glossForm, setGlossForm] = useState<Partial<TerminologyGlossaryEntry>>({
    englishTerm: '',
    bengaliTerm: '',
    subject: 'Physics',
    definition: '',
    definitionBn: '',
    preferredTranslation: '',
    alternativeTranslations: [],
    status: 'published'
  });

  // Import state
  const [importJsonText, setImportJsonText] = useState(
    '[\n  { "key": "common.welcome_note", "language": "bn", "value": "স্বাগতম", "status": "review_required" }\n]'
  );

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const res = await api.getAdminLocalizationDashboard();
      setData(res);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed to load localization data' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const flash = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 5000);
  };

  const handleSaveConfig = async (patch: Record<string, unknown>) => {
    try {
      await api.saveLocalizationConfig(patch);
      await loadDashboard();
      await reloadLocalizationBundle();
      onRefreshParent?.();
      flash('ok', t('লোকালাইজেশন কনফিগারেশন সংরক্ষিত হয়েছে।', 'Localization configuration saved.'));
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Save failed');
    }
  };

  const handleToggleLanguage = async (code: string, active: boolean) => {
    try {
      await api.toggleLocalizationLanguage(code, active);
      await loadDashboard();
      await reloadLocalizationBundle();
      flash('ok', `${code}: ${active ? 'Enabled' : 'Disabled'}`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Toggle failed');
    }
  };

  const handleAddLanguage = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.saveLocalizationLanguage({
        code: newLangCode.trim().toLowerCase(),
        name: newLangName.trim(),
        nativeName: newLangNative.trim(),
        locale: newLangLocale.trim() || newLangCode.trim().toLowerCase(),
        direction: newLangDir,
        active: true
      });
      setNewLangCode('');
      setNewLangName('');
      setNewLangNative('');
      setNewLangLocale('');
      await loadDashboard();
      await reloadLocalizationBundle();
      flash('ok', t('নতুন ভাষা যুক্ত হয়েছে।', 'Language saved.'));
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to save language');
    }
  };

  const handleSaveUiEdit = async () => {
    if (!editingUi) return;
    try {
      await api.saveUiTranslationKey({
        key: editingUi.key,
        namespace: editingUi.namespace,
        values: uiDraftValues,
        statuses: uiDraftStatuses
      });
      setEditingUi(null);
      await loadDashboard();
      await reloadLocalizationBundle();
      flash('ok', t('UI অনুবাদ কী সংরক্ষিত হয়েছে।', `Saved UI key "${editingUi.key}".`));
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to save UI key');
    }
  };

  const handleCreateUiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.saveUiTranslationKey({
        key: newUiKey.trim(),
        namespace: newUiNs,
        values: { en: newUiEn.trim(), bn: newUiBn.trim() },
        statuses: {
          en: newUiEn.trim() ? 'published' : 'missing',
          bn: newUiBn.trim() ? 'published' : 'missing'
        }
      });
      setNewUiKey('');
      setNewUiEn('');
      setNewUiBn('');
      await loadDashboard();
      await reloadLocalizationBundle();
      flash('ok', t('নতুন UI কী যোগ করা হয়েছে।', 'New UI translation key created.'));
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to create key');
    }
  };

  const handleSaveContentEdit = async () => {
    if (!editingContent) return;
    try {
      await api.saveContentTranslation({
        entityType: editingContent.entityType,
        entityId: editingContent.entityId,
        entityTitle: editingContent.entityTitle,
        language: editingContent.language,
        field: editingContent.field,
        value: contentDraftVal,
        status: contentDraftStatus,
        reviewNotes: contentReviewNotes
      });
      setEditingContent(null);
      await loadDashboard();
      await reloadLocalizationBundle();
      onRefreshParent?.();
      flash('ok', t('কনটেন্ট অনুবাদ সংরক্ষিত হয়েছে।', 'Content translation saved & version recorded.'));
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to save content translation');
    }
  };

  const handleBulkStatus = async (status: TranslationStatus) => {
    if (selectedContentIds.length === 0) return;
    try {
      const res = await api.bulkUpdateContentTranslationStatus(selectedContentIds, status);
      setSelectedContentIds([]);
      await loadDashboard();
      await reloadLocalizationBundle();
      onRefreshParent?.();
      flash('ok', `${res.updatedCount} record(s) updated to ${status}`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Bulk update failed');
    }
  };

  const handleSaveGlossary = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.saveGlossaryEntry(glossForm);
      setGlossForm({
        englishTerm: '',
        bengaliTerm: '',
        subject: 'Physics',
        definition: '',
        definitionBn: '',
        preferredTranslation: '',
        alternativeTranslations: [],
        status: 'published'
      });
      await loadDashboard();
      await reloadLocalizationBundle();
      flash('ok', t('গ্লসারি এন্ট্রি সংরক্ষিত হয়েছে।', 'Glossary entry saved.'));
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to save glossary entry');
    }
  };

  const handleExportJson = async () => {
    try {
      const payload = await api.exportLocalizationJson();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `physics-forward-translations-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      flash('ok', 'JSON translation bundle downloaded.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Export failed');
    }
  };

  const handleExportCsv = async () => {
    try {
      const csv = await api.exportLocalizationCsvText();
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `physics-forward-translations-${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      flash('ok', 'CSV translation sheet downloaded.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'CSV export failed');
    }
  };

  const handleImportJson = async () => {
    try {
      const parsed = JSON.parse(importJsonText);
      if (!Array.isArray(parsed)) {
        flash('err', 'Import payload must be a JSON array.');
        return;
      }
      const res = await api.importLocalizationRows(parsed);
      await loadDashboard();
      await reloadLocalizationBundle();
      flash(
        res.rejected.length > 0 ? 'err' : 'ok',
        `Imported: ${res.accepted} accepted, ${res.rejected.length} rejected.${
          res.rejected[0] ? ` First error: ${res.rejected[0].reason}` : ''
        }`
      );
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Invalid JSON or import rejected');
    }
  };

  if (loading && !data) {
    return (
      <div className="p-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
        {t('লোকালাইজেশন ডেটা লোড হচ্ছে...', 'Loading localization management dashboard...')}
      </div>
    );
  }

  const coverage = data?.coverage;
  const activeLanguages = data?.languages || [];
  const filteredUi = (data?.uiRecords || []).filter(r => {
    if (uiNsFilter !== 'all' && r.namespace !== uiNsFilter) return false;
    if (uiOnlyMissing && r.values.bn?.trim() && r.values.en?.trim()) return false;
    if (uiSearch.trim()) {
      const q = uiSearch.trim().toLowerCase();
      return (
        r.key.toLowerCase().includes(q) ||
        Object.values(r.values || {}).some(v => String(v || '').toLowerCase().includes(q))
      );
    }
    return true;
  });

  const filteredContent = (data?.contentTranslations || []).filter(c => {
    if (contentTypeFilter !== 'all' && c.entityType !== contentTypeFilter) return false;
    if (contentStatusFilter !== 'all' && c.status !== contentStatusFilter) return false;
    if (contentSearch.trim()) {
      const q = contentSearch.trim().toLowerCase();
      return (
        (c.entityTitle || '').toLowerCase().includes(q) ||
        c.entityId.toLowerCase().includes(q) ||
        c.field.toLowerCase().includes(q) ||
        c.value.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const getCounterpartValue = (rec: ContentTranslationRecord) => {
    const otherLang = rec.language === 'bn' ? 'en' : 'bn';
    return (
      data?.contentTranslations.find(
        c => c.entityType === rec.entityType && c.entityId === rec.entityId && c.field === rec.field && c.language === otherLang
      )?.value || ''
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-black text-neutral-900 dark:text-white flex items-center gap-2">
            <Languages className="w-5 h-5 text-[#FF9933]" />
            {t('কেন্দ্রীয় বহুভাষিক ব্যবস্থাপনা (বাংলা ও ইংরেজি)', 'Centralized Localization & Multilingual CMS')}
          </h3>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            {t(
              'একই কেন্দ্রীয় ডেটাবেস থেকে ওয়েবসাইট, মোবাইল অ্যাপ, শিক্ষক ও অ্যাডমিন প্যানেলের ভাষা ও অনুবাদ নিয়ন্ত্রণ',
              'Single source of truth for UI packs, course/exam/legal translations, terminology glossary & Web/Mobile sync'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={loadDashboard}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs font-bold hover:bg-neutral-50 dark:hover:bg-neutral-800 min-h-[40px]"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{t('রিফ্রেশ', 'Refresh')}</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
              : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
          }`}
        >
          {feedback.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Real Coverage Stats */}
      {coverage && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="p-3.5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
            <p className="text-[11px] font-bold text-neutral-500">{t('মোট UI কী', 'Total UI Keys')}</p>
            <p className="text-xl font-black text-neutral-900 dark:text-white tabular-nums mt-1">{coverage.totalUiKeys}</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
            <p className="text-[11px] font-bold text-neutral-500">{t('বাংলা UI কী', 'Bengali Keys')}</p>
            <p className="text-xl font-black text-emerald-600 tabular-nums mt-1">
              {coverage.bengaliTranslatedKeys}/{coverage.totalUiKeys}
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
            <p className="text-[11px] font-bold text-neutral-500">{t('ইংরেজি UI কী', 'English Keys')}</p>
            <p className="text-xl font-black text-blue-600 tabular-nums mt-1">
              {coverage.englishTranslatedKeys}/{coverage.totalUiKeys}
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
            <p className="text-[11px] font-bold text-neutral-500">{t('অনুবাদ অনুপস্থিত', 'Missing Items')}</p>
            <p className="text-xl font-black text-amber-600 tabular-nums mt-1">
              {coverage.missingBengaliKeys + coverage.missingEnglishKeys}
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
            <p className="text-[11px] font-bold text-neutral-500">{t('রিভিউ অপেক্ষমান', 'Pending Review')}</p>
            <p className="text-xl font-black text-purple-600 tabular-nums mt-1">{coverage.pendingReviewCount}</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
            <p className="text-[11px] font-bold text-neutral-500">{t('গ্লসারি শব্দ', 'Glossary Terms')}</p>
            <p className="text-xl font-black text-neutral-900 dark:text-white tabular-nums mt-1">{coverage.glossaryCount}</p>
          </div>
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-3">
        {[
          { id: 'overview', label: t('ল্যাঙ্গুয়েজ ও কনফিগ', 'Languages & Config'), icon: Settings },
          { id: 'ui_keys', label: t('UI অনুবাদ কী', 'UI Translation Keys'), icon: Globe },
          { id: 'content', label: t('এডুকেশনাল ও লিগ্যাল কনটেন্ট', 'Content & Legal Workflow'), icon: FileText },
          { id: 'glossary', label: t('পদার্থবিজ্ঞান গ্লসারি', 'Physics Glossary'), icon: BookOpen },
          { id: 'import_export', label: t('ইমপোর্ট ও এক্সপোর্ট', 'Import & Export'), icon: ArrowRightLeft }
        ].map(tab => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as typeof subTab)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all min-h-[40px] ${
                active
                  ? 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black'
                  : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. OVERVIEW & LANGUAGE CONFIG */}
      {subTab === 'overview' && data && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-4">
            <h4 className="font-black text-sm text-neutral-900 dark:text-white">
              {t('ডিফল্ট ও ফলব্যাক নীতি', 'Default & Fallback Policy')}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-neutral-600 dark:text-neutral-300 mb-1">
                  {t('ডিফল্ট ভাষা', 'Default Language')}
                </label>
                <select
                  value={data.config.defaultLanguage}
                  onChange={e => handleSaveConfig({ defaultLanguage: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 font-semibold min-h-[40px]"
                >
                  {activeLanguages.filter(l => l.active).map(l => (
                    <option key={l.code} value={l.code}>
                      {l.nativeName} ({l.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-neutral-600 dark:text-neutral-300 mb-1">
                  {t('ফলব্যাক ভাষা', 'Fallback Language')}
                </label>
                <select
                  value={data.config.fallbackLanguage}
                  onChange={e => handleSaveConfig({ fallbackLanguage: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 font-semibold min-h-[40px]"
                >
                  {activeLanguages.filter(l => l.active).map(l => (
                    <option key={l.code} value={l.code}>
                      {l.nativeName} ({l.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2.5 text-xs pt-1">
              <label className="flex items-center justify-between p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 cursor-pointer">
                <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                  {t('অনুবাদ না থাকলে নিয়ন্ত্রিত ফলব্যাক দেখাও', 'Allow controlled fallback when translation missing')}
                </span>
                <input
                  type="checkbox"
                  checked={data.config.allowContentFallback}
                  onChange={e => handleSaveConfig({ allowContentFallback: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 cursor-pointer">
                <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                  {t('প্রথম ভিজিটে ভাষা পছন্দের প্রম্পট দেখাও', 'Show non-blocking language selector on first launch')}
                </span>
                <input
                  type="checkbox"
                  checked={data.config.firstLaunchPromptEnabled}
                  onChange={e => handleSaveConfig({ firstLaunchPromptEnabled: e.target.checked })}
                />
              </label>
            </div>

            {coverage && coverage.byEntity.length > 0 && (
              <div className="pt-2 space-y-2">
                <h5 className="text-xs font-black uppercase tracking-wider text-neutral-500">
                  {t('মডিউলভিত্তিক অনুবাদ কভারেজ', 'Coverage by Entity')}
                </h5>
                <div className="divide-y divide-neutral-100 dark:divide-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs">
                  {coverage.byEntity.map(row => (
                    <div key={row.entityType} className="px-3 py-2 flex items-center justify-between gap-2">
                      <span className="font-bold capitalize text-neutral-800 dark:text-zinc-200">
                        {row.entityType.replace('_', ' ')}
                      </span>
                      <span className="text-neutral-500 dark:text-neutral-400 tabular-nums">
                        BN {row.bnReady}/{row.total} · EN {row.enReady}/{row.total}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-4">
            <h4 className="font-black text-sm text-neutral-900 dark:text-white">
              {t('সক্রিয় ভাষা ও ভবিষ্যৎ ভাষা যোগ', 'Active Languages & Extensible Registry')}
            </h4>
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs">
              {activeLanguages.map(lang => (
                <div key={lang.code} className="p-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-neutral-900 dark:text-white">
                      {lang.nativeName} · {lang.name} ({lang.code})
                    </p>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      Locale: {lang.locale} · Dir: {lang.direction.toUpperCase()}
                      {lang.isDefault ? ' · Default' : ''}
                      {lang.isFallback ? ' · Fallback' : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={lang.isDefault || lang.isFallback}
                    onClick={() => handleToggleLanguage(lang.code, !lang.active)}
                    className={`px-3 py-1.5 rounded-lg font-bold text-[11px] min-h-[36px] ${
                      lang.active
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800'
                        : 'bg-neutral-100 text-neutral-600 border border-neutral-200 dark:bg-neutral-800 dark:text-neutral-400'
                    } disabled:opacity-50`}
                  >
                    {lang.active ? t('সক্রিয়', 'Enabled') : t('নিষ্ক্রিয়', 'Disabled')}
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddLanguage} className="pt-2 border-t border-neutral-100 dark:border-neutral-800 space-y-2.5 text-xs">
              <p className="font-bold text-neutral-700 dark:text-zinc-200">
                {t('নতুন ভাষা যুক্ত করুন (যেমন hi, as, or)', 'Add Additional Language (Future-Ready)')}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <input
                  value={newLangCode}
                  onChange={e => setNewLangCode(e.target.value)}
                  placeholder="Code (e.g. hi)"
                  className="px-2.5 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  required
                />
                <input
                  value={newLangName}
                  onChange={e => setNewLangName(e.target.value)}
                  placeholder="Name (Hindi)"
                  className="px-2.5 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  required
                />
                <input
                  value={newLangNative}
                  onChange={e => setNewLangNative(e.target.value)}
                  placeholder="Native (हिन्दी)"
                  className="px-2.5 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                  required
                />
                <input
                  value={newLangLocale}
                  onChange={e => setNewLangLocale(e.target.value)}
                  placeholder="Locale (hi-IN)"
                  className="px-2.5 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                />
                <select
                  value={newLangDir}
                  onChange={e => setNewLangDir(e.target.value as 'ltr' | 'rtl')}
                  className="px-2.5 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                >
                  <option value="ltr">LTR</option>
                  <option value="rtl">RTL</option>
                </select>
                <button
                  type="submit"
                  className="px-3 py-2 rounded-lg bg-[#FF9933] text-black font-bold inline-flex items-center justify-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('যোগ করুন', 'Add Language')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. UI TRANSLATION KEYS */}
      {subTab === 'ui_keys' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5 bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={uiSearch}
                onChange={e => setUiSearch(e.target.value)}
                placeholder={t('কী বা অনুবাদ খুঁজুন...', 'Search key or translated text...')}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-xs"
              />
            </div>
            <select
              value={uiNsFilter}
              onChange={e => setUiNsFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-xs font-semibold"
            >
              <option value="all">All Namespaces</option>
              {NAMESPACES.map(ns => (
                <option key={ns} value={ns}>
                  {ns}
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-2">
              <input
                type="checkbox"
                checked={uiOnlyMissing}
                onChange={e => setUiOnlyMissing(e.target.checked)}
              />
              <span>{t('শুধু অনুপস্থিত', 'Only Missing')}</span>
            </label>
          </div>

          <form
            onSubmit={handleCreateUiKey}
            className="grid grid-cols-1 md:grid-cols-5 gap-2 bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 text-xs"
          >
            <input
              value={newUiKey}
              onChange={e => setNewUiKey(e.target.value)}
              placeholder="namespace.new_key"
              className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950"
              required
            />
            <select
              value={newUiNs}
              onChange={e => setNewUiNs(e.target.value as TranslationNamespace)}
              className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950"
            >
              {NAMESPACES.map(ns => (
                <option key={ns} value={ns}>
                  {ns}
                </option>
              ))}
            </select>
            <input
              value={newUiEn}
              onChange={e => setNewUiEn(e.target.value)}
              placeholder="English value"
              className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950"
            />
            <input
              value={newUiBn}
              onChange={e => setNewUiBn(e.target.value)}
              placeholder="বাংলা মান"
              className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950"
            />
            <button type="submit" className="px-3 py-2 rounded-xl bg-[#FF9933] text-black font-bold">
              + Add Key
            </button>
          </form>

          <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500">
                <tr>
                  <th className="p-3 font-bold">Key / Namespace</th>
                  <th className="p-3 font-bold">English (en)</th>
                  <th className="p-3 font-bold">Bengali (bn)</th>
                  <th className="p-3 font-bold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                {filteredUi.slice(0, 80).map(rec => (
                  <tr key={rec.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/40">
                    <td className="p-3 align-top">
                      <p className="font-mono font-bold text-neutral-900 dark:text-white">{rec.key}</p>
                      <p className="text-[11px] text-neutral-500">
                        {rec.namespace}
                        {rec.requiredVariables?.length
                          ? ` · vars: ${rec.requiredVariables.map(v => `{{${v}}}`).join(', ')}`
                          : ''}
                      </p>
                    </td>
                    <td className="p-3 align-top text-neutral-700 dark:text-zinc-200 max-w-xs">
                      {rec.values.en || <span className="text-red-500 italic">Missing</span>}
                    </td>
                    <td className="p-3 align-top text-neutral-700 dark:text-zinc-200 max-w-xs">
                      {rec.values.bn || <span className="text-red-500 italic">অনুপস্থিত</span>}
                    </td>
                    <td className="p-3 align-top text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingUi(rec);
                          setUiDraftValues({ ...rec.values });
                          setUiDraftStatuses({ ...rec.statuses });
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 font-bold hover:bg-neutral-100 dark:hover:bg-neutral-800"
                      >
                        {t('সম্পাদনা', 'Edit')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {editingUi && (
            <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
              <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-lg w-full p-5 border border-neutral-200 dark:border-neutral-800 space-y-4 text-xs">
                <h4 className="font-black text-sm text-neutral-900 dark:text-white font-mono">{editingUi.key}</h4>
                {editingUi.requiredVariables && editingUi.requiredVariables.length > 0 && (
                  <p className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300">
                    Required placeholders (must be kept intact):{' '}
                    {editingUi.requiredVariables.map(v => `{{${v}}}`).join(', ')}
                  </p>
                )}
                {activeLanguages.map(lang => (
                  <div key={lang.code} className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="font-bold">
                        {lang.nativeName} ({lang.code})
                      </label>
                      <select
                        value={uiDraftStatuses[lang.code] || 'draft'}
                        onChange={e =>
                          setUiDraftStatuses(prev => ({
                            ...prev,
                            [lang.code]: e.target.value as TranslationStatus
                          }))
                        }
                        className="px-2 py-1 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                      >
                        {TRANSLATION_STATUSES.map(st => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                    <input
                      value={uiDraftValues[lang.code] || ''}
                      onChange={e =>
                        setUiDraftValues(prev => ({ ...prev, [lang.code]: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                    />
                  </div>
                ))}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingUi(null)}
                    className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 font-bold"
                  >
                    {t('বাতিল', 'Cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveUiEdit}
                    className="px-4 py-2 rounded-xl bg-[#FF9933] text-black font-bold inline-flex items-center gap-1"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{t('সংরক্ষণ করুন', 'Save Key')}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. EDUCATIONAL & LEGAL CONTENT TRANSLATIONS WORKFLOW */}
      {subTab === 'content' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5 bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 text-xs">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={contentSearch}
                onChange={e => setContentSearch(e.target.value)}
                placeholder={t('কোর্স, পরীক্ষা বা লিগ্যাল পেজ খুঁজুন...', 'Search entity title, ID, or translation text...')}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950"
              />
            </div>
            <select
              value={contentTypeFilter}
              onChange={e => setContentTypeFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 font-semibold"
            >
              <option value="all">All Entities</option>
              {ENTITY_TYPES.map(et => (
                <option key={et} value={et}>
                  {et}
                </option>
              ))}
            </select>
            <select
              value={contentStatusFilter}
              onChange={e => setContentStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 font-semibold"
            >
              <option value="all">All Statuses</option>
              {TRANSLATION_STATUSES.map(st => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            {selectedContentIds.length > 0 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleBulkStatus('approved')}
                  className="px-3 py-2 rounded-xl bg-blue-600 text-white font-bold"
                >
                  Approve ({selectedContentIds.length})
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkStatus('published')}
                  className="px-3 py-2 rounded-xl bg-emerald-600 text-white font-bold"
                >
                  Publish ({selectedContentIds.length})
                </button>
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500">
                <tr>
                  <th className="p-3 w-8"></th>
                  <th className="p-3 font-bold">Entity & Field</th>
                  <th className="p-3 font-bold">Lang</th>
                  <th className="p-3 font-bold">Value</th>
                  <th className="p-3 font-bold">Status / Ver</th>
                  <th className="p-3 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                {filteredContent.slice(0, 80).map(rec => (
                  <tr key={rec.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/40">
                    <td className="p-3 align-top">
                      <input
                        type="checkbox"
                        checked={selectedContentIds.includes(rec.id)}
                        onChange={e =>
                          setSelectedContentIds(prev =>
                            e.target.checked ? [...prev, rec.id] : prev.filter(x => x !== rec.id)
                          )
                        }
                      />
                    </td>
                    <td className="p-3 align-top">
                      <p className="font-bold text-neutral-900 dark:text-white">{rec.entityTitle || rec.entityId}</p>
                      <p className="text-[11px] text-neutral-500">
                        {rec.entityType} · {rec.field}
                      </p>
                    </td>
                    <td className="p-3 align-top font-bold uppercase">{rec.language}</td>
                    <td className="p-3 align-top max-w-md text-neutral-700 dark:text-zinc-200">
                      {rec.value ? (
                        <span className="line-clamp-2">{rec.value}</span>
                      ) : (
                        <span className="text-red-500 italic">Missing translation</span>
                      )}
                    </td>
                    <td className="p-3 align-top text-neutral-600 dark:text-neutral-300">
                      <p className="font-bold">{rec.status}</p>
                      <p className="text-[11px] text-neutral-400">v{rec.version}</p>
                    </td>
                    <td className="p-3 align-top text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingContent(rec);
                          setContentDraftVal(rec.value || '');
                          setContentDraftStatus(rec.status === 'missing' ? 'review_required' : rec.status);
                          setContentReviewNotes(rec.reviewNotes || '');
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 font-bold"
                      >
                        {t('অনুবাদ / রিভিউ', 'Translate')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowVersionHistoryFor(rec.id)}
                        className="p-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700"
                        title="Version History"
                      >
                        <History className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {editingContent && (
            <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
              <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-2xl w-full p-5 border border-neutral-200 dark:border-neutral-800 space-y-4 text-xs">
                <div>
                  <h4 className="font-black text-sm text-neutral-900 dark:text-white">
                    {editingContent.entityTitle} ({editingContent.entityType} · {editingContent.field} ·{' '}
                    {editingContent.language.toUpperCase()})
                  </h4>
                  <p className="text-[11px] text-neutral-500 mt-0.5">
                    Editing {editingContent.language.toUpperCase()} updates ONLY this language & keeps source/other languages intact.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-neutral-500 mb-1">
                      Counterpart Reference ({editingContent.language === 'bn' ? 'EN' : 'BN'})
                    </label>
                    <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 min-h-[110px] whitespace-pre-wrap text-neutral-600 dark:text-neutral-300">
                      {getCounterpartValue(editingContent) || '—'}
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold text-neutral-700 dark:text-zinc-200 mb-1">
                      Target Value ({editingContent.language.toUpperCase()})
                    </label>
                    <textarea
                      rows={5}
                      value={contentDraftVal}
                      onChange={e => setContentDraftVal(e.target.value)}
                      className="w-full p-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold mb-1">Workflow Status</label>
                    <select
                      value={contentDraftStatus}
                      onChange={e => setContentDraftStatus(e.target.value as TranslationStatus)}
                      className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 font-semibold"
                    >
                      {TRANSLATION_STATUSES.map(st => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Review Notes</label>
                    <input
                      value={contentReviewNotes}
                      onChange={e => setContentReviewNotes(e.target.value)}
                      placeholder="Reviewer feedback or terminology notes"
                      className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingContent(null)}
                    className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 font-bold"
                  >
                    {t('বাতিল', 'Cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveContentEdit}
                    className="px-4 py-2 rounded-xl bg-[#FF9933] text-black font-bold inline-flex items-center gap-1"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{t('সংরক্ষণ ও ভার্সন আপডেট', 'Save Version')}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {showVersionHistoryFor && data && (
            <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
              <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-lg w-full p-5 border border-neutral-200 dark:border-neutral-800 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <h4 className="font-black text-sm">Translation Version History</h4>
                  <button
                    type="button"
                    onClick={() => setShowVersionHistoryFor(null)}
                    className="px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700"
                  >
                    Close
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800">
                  {data.versions.filter(v => v.translationId === showVersionHistoryFor).length === 0 ? (
                    <p className="py-4 text-neutral-500">No edit history recorded yet for this field.</p>
                  ) : (
                    data.versions
                      .filter(v => v.translationId === showVersionHistoryFor)
                      .map(v => (
                        <div key={v.id} className="py-2.5 space-y-1">
                          <p className="font-bold">
                            v{v.version} · {v.status} · by {v.editorName}
                          </p>
                          <p className="text-neutral-600 dark:text-neutral-300">{v.value}</p>
                          <p className="text-[10px] text-neutral-400">{formatDateTime(v.createdAt)}</p>
                        </div>
                      ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. TERMINOLOGY GLOSSARY */}
      {subTab === 'glossary' && data && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleSaveGlossary}
            className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-3 text-xs h-fit"
          >
            <h4 className="font-black text-sm text-neutral-900 dark:text-white">
              {t('নতুন পদার্থবিজ্ঞান গ্লসারি টার্ম', 'Add / Update Glossary Term')}
            </h4>
            <input
              value={glossForm.englishTerm || ''}
              onChange={e => setGlossForm(prev => ({ ...prev, englishTerm: e.target.value }))}
              placeholder="English Term (e.g. Torque)"
              className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950"
              required
            />
            <input
              value={glossForm.bengaliTerm || ''}
              onChange={e => setGlossForm(prev => ({ ...prev, bengaliTerm: e.target.value }))}
              placeholder="Bengali Term (e.g. টর্ক)"
              className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950"
              required
            />
            <input
              value={glossForm.preferredTranslation || ''}
              onChange={e => setGlossForm(prev => ({ ...prev, preferredTranslation: e.target.value }))}
              placeholder="Preferred Standard Translation"
              className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950"
            />
            <textarea
              rows={2}
              value={glossForm.definition || ''}
              onChange={e => setGlossForm(prev => ({ ...prev, definition: e.target.value }))}
              placeholder="Concise definition (English)"
              className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950"
            />
            <textarea
              rows={2}
              value={glossForm.definitionBn || ''}
              onChange={e => setGlossForm(prev => ({ ...prev, definitionBn: e.target.value }))}
              placeholder="সংজ্ঞা (বাংলায়)"
              className="w-full px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950"
            />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#FF9933] text-black font-bold">
              {t('গ্লসারিতে সংরক্ষণ করুন', 'Save Glossary Term')}
            </button>
          </form>

          <div className="lg:col-span-2 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 divide-y divide-neutral-100 dark:divide-neutral-800">
            {data.glossary.map(g => (
              <div key={g.id} className="p-4 flex items-start justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <p className="font-black text-neutral-900 dark:text-white text-sm">
                    {g.englishTerm} ↔ {g.bengaliTerm}
                  </p>
                  <p className="text-neutral-600 dark:text-neutral-300">{g.definition}</p>
                  {g.definitionBn && <p className="text-neutral-500 dark:text-neutral-400">{g.definitionBn}</p>}
                  <p className="text-[11px] text-neutral-400">
                    Preferred: {g.preferredTranslation}
                    {g.alternativeTranslations?.length ? ` · Alt: ${g.alternativeTranslations.join(', ')}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setGlossForm(g)}
                    className="px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 font-bold"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.deleteGlossaryEntry(g.id);
                      await loadDashboard();
                      await reloadLocalizationBundle();
                    }}
                    className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                    aria-label="Delete term"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. IMPORT / EXPORT */}
      {subTab === 'import_export' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          <div className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-4">
            <h4 className="font-black text-sm text-neutral-900 dark:text-white">
              {t('অনুবাদ প্যাক এক্সপোর্ট করুন', 'Export Translations')}
            </h4>
            <p className="text-neutral-500 dark:text-neutral-400">
              {t(
                'JSON বা UTF-8 CSV ফরম্যাটে সমস্ত UI কী, কনটেন্ট অনুবাদ এবং ফিজিক্স গ্লসারি ডাউনলোড করুন।',
                'Export the full UI dictionary, entity translation records, and glossary for offline review.'
              )}
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleExportJson}
                className="px-4 py-2.5 rounded-xl bg-[#111111] dark:bg-white text-white dark:text-black font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                <span>Export JSON Bundle</span>
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                <span>Export UTF-8 CSV</span>
              </button>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-3">
            <h4 className="font-black text-sm text-neutral-900 dark:text-white">
              {t('যাচাইকৃত JSON অনুবাদ ইমপোর্ট', 'Validated JSON Translation Import')}
            </h4>
            <p className="text-neutral-500 dark:text-neutral-400">
              {t(
                'সার্ভার-সাইড ভেরিয়েবল প্লেসহোল্ডার ও XSS স্যানিটাইজেশন যাচাই করে আমদানি করা হয়।',
                'Rows are validated server-side for language codes, required {{variable}} placeholders, and XSS safety.'
              )}
            </p>
            <textarea
              rows={6}
              value={importJsonText}
              onChange={e => setImportJsonText(e.target.value)}
              className="w-full p-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 font-mono text-[11px]"
            />
            <button
              type="button"
              onClick={handleImportJson}
              className="px-4 py-2.5 rounded-xl bg-[#FF9933] text-black font-bold inline-flex items-center gap-1.5"
            >
              <Upload className="w-4 h-4" />
              <span>{t('যাচাই করে ইমপোর্ট করুন', 'Validate & Import Rows')}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
