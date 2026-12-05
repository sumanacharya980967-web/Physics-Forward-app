import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { api } from '../../services/api';
import {
  PracticeQuestionItem,
  ToolkitBookmark,
  ToolkitBundleResponse,
  ToolkitCalculatorDef,
  ToolkitConcept,
  ToolkitConstant,
  ToolkitDiagram,
  ToolkitFormula,
  ToolkitItemType,
  ToolkitRevisionCard
} from '../../types';
import { convertToolkitUnit, executeToolkitCalculator } from '../../utils/toolkitEngine';
import { MathNotation } from '../toolkit/MathNotation';
import { ToolkitDiagramSvg } from '../toolkit/ToolkitDiagramSvg';
import { DiagramViewerModal } from '../toolkit/DiagramViewerModal';
import { InteractiveSimulations } from '../toolkit/InteractiveSimulations';
import {
  Atom,
  ArrowRightLeft,
  BookOpen,
  Bookmark,
  Calculator,
  ChevronRight,
  Clock,
  Compass,
  Eye,
  HelpCircle,
  History,
  Image as ImageIcon,
  Layers,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  WifiOff,
  X,
  Zap,
  AlertCircle,
  CheckCircle2,
  Type
} from 'lucide-react';

export type ToolkitModuleTab =
  | 'home'
  | 'formulas'
  | 'calculator'
  | 'converter'
  | 'constants'
  | 'concepts'
  | 'revision'
  | 'diagrams'
  | 'bookmarks';

interface PhysicsToolsProps {
  compact?: boolean;
  initialModule?: ToolkitModuleTab;
  focusedItem?: { itemType: ToolkitItemType | 'calculator'; itemId: string } | null;
  onOpenCourse?: (courseId: string, lessonId?: string) => void;
  onPracticeTopic?: (topic: string) => void;
  onOpenExam?: (examId: string) => void;
  onSeoItemChange?: (meta: { title: string; description: string; itemType: string; itemId: string } | null) => void;
}

const OFFLINE_CACHE_KEY = 'pf_toolkit_offline_cache_v1';
const SYNC_QUEUE_KEY = 'pf_toolkit_sync_queue_v1';

interface QueuedSyncOp {
  type: 'toggle_bookmark' | 'viewed' | 'calculator_history';
  [key: string]: unknown;
}

export const PhysicsTools: React.FC<PhysicsToolsProps> = ({
  compact = false,
  initialModule = 'home',
  focusedItem = null,
  onOpenCourse,
  onPracticeTopic,
  onOpenExam,
  onSeoItemChange
}) => {
  const { user, isAuthenticated } = useAuth();
  const { t, lang } = useLanguage();

  const [activeModule, setActiveModule] = useState<ToolkitModuleTab>(initialModule);
  const [bundle, setBundle] = useState<ToolkitBundleResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [isOfflineMode, setIsOfflineMode] = useState(typeof navigator !== 'undefined' ? !navigator.onLine : false);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);

  // Accessibility & Global Filters
  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [subjectFilter, setSubjectFilter] = useState<string>('Physics');
  const [searchQuery, setSearchQuery] = useState('');
  const [chapterFilter, setChapterFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [classFilter, setClassFilter] = useState('all');
  const [examFilter, setExamFilter] = useState('all');
  const [difficultyFilter, setDifficultyFilter] = useState('all');

  // Detail Modals & Practice Bridge
  const [selectedFormula, setSelectedFormula] = useState<ToolkitFormula | null>(null);
  const [selectedConcept, setSelectedConcept] = useState<ToolkitConcept | null>(null);
  const [selectedDiagram, setSelectedDiagram] = useState<ToolkitDiagram | null>(null);
  const [relatedPractice, setRelatedPractice] = useState<PracticeQuestionItem[]>([]);
  const [conceptDeepMode, setConceptDeepMode] = useState<Record<string, boolean>>({});
  const [revisionModeFilter, setRevisionModeFilter] = useState<string>('all');

  // Calculator State
  const [selectedCalcId, setSelectedCalcId] = useState<string>('');
  const [calcCategoryFilter, setCalcCategoryFilter] = useState<string>('all');
  const [calcInputs, setCalcInputs] = useState<Record<string, { value: string; unit: string }>>({});
  const [calcOutput, setCalcOutput] = useState<ReturnType<typeof executeToolkitCalculator> | null>(null);
  const [calcSaving, setCalcSaving] = useState(false);

  // Unit Converter State
  const [unitCatId, setUnitCatId] = useState<string>('length');
  const [unitVal, setUnitVal] = useState<string>('1');
  const [fromUnitId, setFromUnitId] = useState<string>('km');
  const [toUnitId, setToUnitId] = useState<string>('m');

  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  const getQueue = (): QueuedSyncOp[] => {
    try {
      const raw = localStorage.getItem(SYNC_QUEUE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  };

  const pushQueue = (op: QueuedSyncOp) => {
    try {
      const next = [...getQueue(), op].slice(-50);
      localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(next));
      setPendingSyncCount(next.length);
    } catch {}
  };

  const flushSyncQueue = async () => {
    if (!isAuthenticated || !navigator.onLine) return;
    const ops = getQueue();
    if (ops.length === 0) return;
    try {
      const res = await api.syncToolkitBatch(ops);
      localStorage.removeItem(SYNC_QUEUE_KEY);
      setPendingSyncCount(0);
      setBundle(prev =>
        prev
          ? {
              ...prev,
              bookmarks: res.bookmarks,
              recentlyViewed: res.recentlyViewed,
              calculatorHistory: res.calculatorHistory
            }
          : prev
      );
      showToast(t('অফলাইন পরিবর্তন সিঙ্ক হয়েছে', 'Offline toolkit activity synced'));
    } catch {}
  };

  const loadBundle = async () => {
    try {
      setLoading(true);
      const data = await api.getToolkitBundle();
      setBundle(data);
      setIsOfflineMode(false);
      // Cache non-sensitive published items when offline cache enabled
      if (data.config?.enableOfflineToolkitCache) {
        try {
          const safeCache: ToolkitBundleResponse = {
            ...data,
            formulas: data.formulas.filter(x => x.accessScope === 'public' || x.accessScope === 'logged_in'),
            calculators: data.calculators.filter(x => x.accessScope === 'public' || x.accessScope === 'logged_in'),
            constants: data.constants.filter(x => x.accessScope === 'public' || x.accessScope === 'logged_in'),
            concepts: data.concepts.filter(x => x.accessScope === 'public' || x.accessScope === 'logged_in'),
            diagrams: data.diagrams.filter(x => x.accessScope === 'public' || x.accessScope === 'logged_in'),
            revisionCards: data.revisionCards.filter(x => x.accessScope === 'public' || x.accessScope === 'logged_in'),
            bookmarks: data.bookmarks,
            recentlyViewed: data.recentlyViewed,
            calculatorHistory: data.calculatorHistory
          };
          localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(safeCache));
        } catch {}
      }
    } catch {
      try {
        const cached = localStorage.getItem(OFFLINE_CACHE_KEY);
        if (cached) {
          setBundle(JSON.parse(cached));
          setIsOfflineMode(true);
        }
      } catch {}
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPendingSyncCount(getQueue().length);
    loadBundle();

    const onOnline = () => {
      setIsOfflineMode(false);
      flushSyncQueue().then(loadBundle);
    };
    const onOffline = () => setIsOfflineMode(true);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const es = new EventSource('/api/events');
    es.onmessage = evt => {
      try {
        const parsed = JSON.parse(evt.data);
        if (parsed?.entity === 'toolkit') {
          loadBundle();
        }
      } catch {}
    };

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      es.close();
    };
  }, [user?.id]);

  // Handle incoming deep link / focused item from search or URL
  useEffect(() => {
    if (!focusedItem || !bundle) return;
    const { itemType, itemId } = focusedItem;
    if (itemType === 'formula') {
      const f = bundle.formulas.find(x => x.id === itemId);
      if (f) {
        setActiveModule('formulas');
        openFormulaDetail(f);
      }
    } else if (itemType === 'concept') {
      const c = bundle.concepts.find(x => x.id === itemId);
      if (c) {
        setActiveModule('concepts');
        openConceptDetail(c);
      }
    } else if (itemType === 'diagram') {
      const d = bundle.diagrams.find(x => x.id === itemId);
      if (d) {
        setActiveModule('diagrams');
        openDiagramViewer(d);
      }
    } else if (itemType === 'constant') {
      setActiveModule('constants');
      const cn = bundle.constants.find(x => x.id === itemId);
      if (cn) setSearchQuery(cn.symbol);
    } else if (itemType === 'revision') {
      setActiveModule('revision');
    } else if (itemType === 'calculator') {
      setActiveModule('calculator');
      setSelectedCalcId(itemId);
    }
  }, [focusedItem?.itemId, focusedItem?.itemType, Boolean(bundle)]);

  // Initialize default calculator inputs when selected calculator changes
  const activeCalc: ToolkitCalculatorDef | undefined = useMemo(() => {
    if (!bundle || bundle.calculators.length === 0) return undefined;
    return bundle.calculators.find(c => c.id === selectedCalcId) || bundle.calculators[0];
  }, [bundle, selectedCalcId]);

  useEffect(() => {
    if (!activeCalc) return;
    if (!selectedCalcId) setSelectedCalcId(activeCalc.id);
    const defaults: Record<string, { value: string; unit: string }> = {};
    activeCalc.inputs.forEach(inp => {
      defaults[inp.id] = {
        value: inp.defaultValue !== undefined ? String(inp.defaultValue) : '1',
        unit: inp.defaultUnit || inp.defaultUnitId || ''
      };
    });
    setCalcInputs(defaults);
    if (bundle) {
      setCalcOutput(executeToolkitCalculator(activeCalc, defaults, bundle.unitCategories));
    }
  }, [activeCalc?.id]);

  // Update Unit Converter unit IDs when category changes
  const activeUnitCat = useMemo(() => {
    return bundle?.unitCategories.find(c => c.id === unitCatId) || bundle?.unitCategories[0];
  }, [bundle, unitCatId]);

  useEffect(() => {
    if (!activeUnitCat || activeUnitCat.units.length < 2) return;
    if (!activeUnitCat.units.some(u => u.id === fromUnitId)) {
      setFromUnitId(activeUnitCat.units[0].id);
    }
    if (!activeUnitCat.units.some(u => u.id === toUnitId)) {
      setToUnitId(activeUnitCat.units[1].id);
    }
  }, [activeUnitCat?.id]);

  // Live conversion output
  const unitConversionResult = useMemo(() => {
    if (!bundle || !activeUnitCat) return null;
    return convertToolkitUnit(bundle.unitCategories, {
      categoryId: activeUnitCat.id,
      value: unitVal,
      fromUnitId,
      toUnitId
    });
  }, [bundle, activeUnitCat?.id, unitVal, fromUnitId, toUnitId]);

  // Helpers
  const isBookmarked = (itemType: ToolkitItemType, itemId: string) =>
    Boolean(bundle?.bookmarks.some(b => b.itemType === itemType && b.itemId === itemId));

  const trackView = (itemType: ToolkitItemType | 'calculator', itemId: string, title: string, titleBn?: string, subject = 'Physics', chapter?: string) => {
    if (!isAuthenticated) return;
    const platform = compact ? 'mobile' : 'web';
    if (isOfflineMode) {
      pushQueue({ type: 'viewed', itemType, itemId, title, titleBn, subject, chapter, platform });
      return;
    }
    api
      .recordToolkitViewed({ itemType, itemId, title, titleBn, subject, chapter, platform })
      .then(res => {
        setBundle(prev => (prev ? { ...prev, recentlyViewed: res.recentlyViewed } : prev));
      })
      .catch(() => {});
  };

  const handleToggleBookmark = async (itemType: ToolkitItemType, itemId: string, subject = 'Physics') => {
    if (!isAuthenticated) {
      showToast(t('বুকমার্ক সিঙ্ক করতে লগইন করুন', 'Please sign in to sync bookmarks across web & mobile'));
      return;
    }
    const platform = compact ? 'mobile' : 'web';
    const currentlyBookmarked = isBookmarked(itemType, itemId);

    // Optimistic update
    setBundle(prev => {
      if (!prev) return prev;
      const next: ToolkitBookmark[] = currentlyBookmarked
        ? prev.bookmarks.filter(b => !(b.itemType === itemType && b.itemId === itemId))
        : [
            {
              id: `local-${Date.now()}`,
              userId: user!.id,
              itemType,
              itemId,
              subject,
              createdAt: new Date().toISOString(),
              platform
            },
            ...prev.bookmarks
          ];
      return { ...prev, bookmarks: next };
    });

    if (isOfflineMode) {
      pushQueue({ type: 'toggle_bookmark', itemType, itemId, subject, platform, desiredState: !currentlyBookmarked });
      showToast(t('অফলাইনে সংরক্ষিত (অনলাইনে সিঙ্ক হবে)', 'Saved offline; will sync when online'));
      return;
    }

    try {
      const res = await api.toggleToolkitBookmark({ itemType, itemId, subject, platform });
      setBundle(prev => (prev ? { ...prev, bookmarks: res.bookmarks } : prev));
      showToast(res.bookmarked ? t('বুকমার্ক সংরক্ষিত হয়েছে', 'Added to My Toolkit') : t('বুকমার্ক সরানো হয়েছে', 'Removed from My Toolkit'));
    } catch {
      showToast(t('বুকমার্ক আপডেট ব্যর্থ হয়েছে', 'Could not update bookmark'));
    }
  };

  const openFormulaDetail = (f: ToolkitFormula) => {
    setSelectedFormula(f);
    trackView('formula', f.id, f.title, f.titleBn, f.subject, f.chapter);
    if (f.accessScope === 'public' && onSeoItemChange) {
      onSeoItemChange({
        title: `${f.title} — Physics Formula`,
        description: f.explanation || f.title,
        itemType: 'formula',
        itemId: f.id
      });
    }
    const topic = f.links?.practiceTopic || f.topic || f.chapter;
    if (topic) {
      api
        .getPracticeQuestions({ search: topic })
        .then(qs => setRelatedPractice((qs || []).slice(0, 4)))
        .catch(() => setRelatedPractice([]));
    } else {
      setRelatedPractice([]);
    }
  };

  const openConceptDetail = (c: ToolkitConcept) => {
    setSelectedConcept(c);
    trackView('concept', c.id, c.title, c.titleBn, c.subject, c.chapter);
    if (c.accessScope === 'public' && onSeoItemChange) {
      onSeoItemChange({
        title: `${c.title} — Concept Library`,
        description: c.shortDefinition,
        itemType: 'concept',
        itemId: c.id
      });
    }
  };

  const openDiagramViewer = (d: ToolkitDiagram) => {
    setSelectedDiagram(d);
    trackView('diagram', d.id, d.title, d.titleBn, d.subject, d.chapter);
    if (d.accessScope === 'public' && onSeoItemChange) {
      onSeoItemChange({
        title: `${d.title} — Physics Diagram`,
        description: d.description,
        itemType: 'diagram',
        itemId: d.id
      });
    }
  };

  const handleRunCalculator = async (saveHistory: boolean) => {
    if (!activeCalc || !bundle) return;
    const localCheck = executeToolkitCalculator(activeCalc, calcInputs, bundle.unitCategories);
    setCalcOutput(localCheck);
    if (!localCheck.success) return;

    if (!isOfflineMode) {
      try {
        setCalcSaving(true);
        const serverOut = await api.calculatePhysics({
          calculatorId: activeCalc.id,
          inputs: calcInputs,
          saveHistory: saveHistory && isAuthenticated,
          platform: compact ? 'mobile' : 'web'
        });
        setCalcOutput({
          success: serverOut.success,
          error: serverOut.error,
          errorBn: serverOut.errorBn,
          normalizedInputs: serverOut.normalizedInputs,
          outputs: serverOut.outputs,
          assumptions: serverOut.assumptions
        });
        if (serverOut.history) {
          setBundle(prev => (prev ? { ...prev, calculatorHistory: serverOut.history! } : prev));
        }
        if (saveHistory) {
          showToast(isAuthenticated ? t('গণনা হিস্ট্রিতে সেভ হয়েছে', 'Calculation saved to history') : t('হিস্ট্রি সেভ করতে লগইন করুন', 'Computed (Sign in to save history)'));
        }
      } catch (e) {
        if (saveHistory) showToast(e instanceof Error ? e.message : 'Calculation failed');
      } finally {
        setCalcSaving(false);
      }
    } else if (saveHistory && isAuthenticated) {
      pushQueue({
        type: 'calculator_history',
        calculatorId: activeCalc.id,
        calculatorName: activeCalc.name,
        calculatorNameBn: activeCalc.nameBn,
        inputs: localCheck.normalizedInputs.map(ni => ({ id: ni.id, label: ni.label, value: ni.rawValue, unit: ni.unit })),
        outputs: localCheck.outputs.map(o => ({ label: o.label, formatted: o.formatted, unit: o.unit })),
        platform: compact ? 'mobile' : 'web'
      });
      showToast(t('অফলাইন হিস্ট্রিতে সেভ হয়েছে', 'Saved to offline sync queue'));
    }
  };

  // Derived filter options and filtered collections
  const activeSubjects = useMemo(
    () => (bundle?.config.subjects || []).filter(s => s.active ?? s.enabled),
    [bundle?.config.subjects]
  );

  const filterItemCommon = (item: {
    subject: string;
    category?: string;
    chapter?: string;
    classLevels?: string[];
    examTags?: string[];
  }) => {
    if (subjectFilter !== 'all' && item.subject !== subjectFilter) return false;
    if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
    if (chapterFilter !== 'all' && item.chapter !== chapterFilter) return false;
    if (classFilter !== 'all' && !(item.classLevels || []).includes(classFilter)) return false;
    if (examFilter !== 'all' && !(item.examTags || []).includes(examFilter)) return false;
    return true;
  };

  const qLower = searchQuery.trim().toLowerCase();

  const filteredFormulas = useMemo(() => {
    return (bundle?.formulas || []).filter(f => {
      if (!filterItemCommon(f)) return false;
      if (difficultyFilter !== 'all' && f.difficulty !== difficultyFilter) return false;
      if (!qLower) return true;
      return `${f.title} ${f.titleBn} ${f.formulaExpression} ${f.chapter} ${f.topic} ${f.explanation} ${f.examTags.join(' ')}`
        .toLowerCase()
        .includes(qLower);
    });
  }, [bundle?.formulas, subjectFilter, categoryFilter, chapterFilter, classFilter, examFilter, difficultyFilter, qLower]);

  const filteredConstants = useMemo(() => {
    return (bundle?.constants || []).filter(cn => {
      if (subjectFilter !== 'all' && cn.subject !== subjectFilter) return false;
      if (examFilter !== 'all' && !cn.examTags.includes(examFilter)) return false;
      if (!qLower) return true;
      return `${cn.name} ${cn.nameBn} ${cn.symbol} ${cn.topics.join(' ')} ${cn.description}`.toLowerCase().includes(qLower);
    });
  }, [bundle?.constants, subjectFilter, examFilter, qLower]);

  const filteredConcepts = useMemo(() => {
    return (bundle?.concepts || []).filter(c => {
      if (!filterItemCommon(c)) return false;
      if (!qLower) return true;
      return `${c.title} ${c.titleBn} ${c.chapter} ${c.topic} ${c.shortDefinition} ${c.quickUnderstanding}`
        .toLowerCase()
        .includes(qLower);
    });
  }, [bundle?.concepts, subjectFilter, categoryFilter, chapterFilter, classFilter, examFilter, qLower]);

  const filteredRevision = useMemo(() => {
    return (bundle?.revisionCards || []).filter(r => {
      if (!filterItemCommon(r)) return false;
      if (revisionModeFilter === 'bookmarked') {
        if (!isBookmarked('revision', r.id)) return false;
      } else if (revisionModeFilter !== 'all' && r.revisionMode !== revisionModeFilter) {
        return false;
      }
      if (!qLower) return true;
      return `${r.title} ${r.titleBn} ${r.chapter} ${r.topic} ${r.keyFormulasSummary}`.toLowerCase().includes(qLower);
    });
  }, [bundle?.revisionCards, bundle?.bookmarks, subjectFilter, categoryFilter, chapterFilter, classFilter, examFilter, revisionModeFilter, qLower]);

  const filteredDiagrams = useMemo(() => {
    return (bundle?.diagrams || []).filter(d => {
      if (!filterItemCommon(d)) return false;
      if (!qLower) return true;
      return `${d.title} ${d.titleBn} ${d.chapter} ${d.topic} ${d.description}`.toLowerCase().includes(qLower);
    });
  }, [bundle?.diagrams, subjectFilter, categoryFilter, chapterFilter, classFilter, examFilter, qLower]);

  const uniqueChapters = useMemo(() => {
    const set = new Set<string>();
    (bundle?.formulas || []).forEach(f => f.chapter && set.add(f.chapter));
    (bundle?.concepts || []).forEach(c => c.chapter && set.add(c.chapter));
    return Array.from(set);
  }, [bundle]);

  const navItems: { id: ToolkitModuleTab; labelBn: string; labelEn: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'home', labelBn: 'টুলকিট হোম', labelEn: 'Toolkit Home', icon: Compass },
    { id: 'formulas', labelBn: 'সূত্র ব্যাংক', labelEn: 'Formulas', icon: BookOpen },
    { id: 'calculator', labelBn: 'ক্যালকুলেটর', labelEn: 'Calculator', icon: Calculator },
    { id: 'converter', labelBn: 'একক রূপান্তর', labelEn: 'Units', icon: ArrowRightLeft },
    { id: 'constants', labelBn: 'ধ্রুবক', labelEn: 'Constants', icon: Atom },
    { id: 'concepts', labelBn: 'ধারণা লাইব্রেরি', labelEn: 'Concepts', icon: Layers },
    { id: 'revision', labelBn: 'কুইক রিভিশন', labelEn: 'Quick Revision', icon: Zap },
    { id: 'diagrams', labelBn: 'ডায়াগ্রাম ও ল্যাব', labelEn: 'Diagrams & Labs', icon: ImageIcon },
    { id: 'bookmarks', labelBn: 'আমার টুলকিট', labelEn: 'My Toolkit', icon: Bookmark }
  ];

  const textScaleClass = fontSize === 'sm' ? 'text-xs' : fontSize === 'lg' ? 'text-base' : 'text-sm';

  if (loading && !bundle) {
    return (
      <div className="p-8 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-center space-y-2">
        <RefreshCw className="w-6 h-6 text-[#FF9933] animate-spin mx-auto" />
        <p className="text-xs font-bold text-neutral-500">{t('ফিজিক্স টুলকিট লোড হচ্ছে...', 'Loading Physics Toolkit...')}</p>
      </div>
    );
  }

  return (
    <div className={`space-y-5 ${textScaleClass}`}>
      {/* Offline / Pending Sync Banner */}
      {(isOfflineMode || pendingSyncCount > 0) && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/30 flex items-center justify-between gap-2 text-xs font-bold text-amber-800 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              {isOfflineMode
                ? t('অফলাইন ক্যাশড মোড — শুধুমাত্র সংরক্ষিত পাঠ্যসূচি প্রদর্শিত হচ্ছে।', 'Offline Cached Mode — displaying locally cached public/safe study tools.')
                : t(`${pendingSyncCount}টি অফলাইন অ্যাক্টিভিটি সিঙ্কের জন্য অপেক্ষমাণ।`, `${pendingSyncCount} offline toolkit actions ready to sync.`)}
            </span>
          </div>
          {!isOfflineMode && pendingSyncCount > 0 && (
            <button type="button" onClick={flushSyncQueue} className="px-3 py-1 rounded-lg bg-[#FF9933] text-black font-black">
              {t('এখনই সিঙ্ক করুন', 'Sync Now')}
            </button>
          )}
        </div>
      )}

      {/* Module Navigation Strip + Accessibility Controls */}
      <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-3 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 flex-1">
            {navItems.map(item => {
              const Icon = item.icon;
              const active = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveModule(item.id);
                    onSeoItemChange?.(null);
                  }}
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors ${
                    active
                      ? 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black'
                      : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200 dark:hover:bg-neutral-700'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t(item.labelBn, item.labelEn)}</span>
                  {item.id === 'bookmarks' && (bundle?.bookmarks.length || 0) > 0 && (
                    <span className="font-mono text-[10px] opacity-80 tabular-nums">({bundle?.bookmarks.length})</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Font Size & Subject Selector */}
          <div className="flex items-center gap-2 shrink-0">
            {activeSubjects.length > 1 && (
              <select
                aria-label="Subject Filter"
                value={subjectFilter}
                onChange={e => setSubjectFilter(e.target.value)}
                className="min-h-[38px] px-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-xs font-bold border border-neutral-200 dark:border-neutral-700"
              >
                <option value="all">{t('সকল বিষয়', 'All Subjects')}</option>
                {activeSubjects.map(s => (
                  <option key={s.id} value={s.name}>
                    {t(s.nameBn, s.name)}
                  </option>
                ))}
              </select>
            )}
            <div className="flex items-center rounded-xl bg-neutral-100 dark:bg-neutral-800 p-0.5 border border-neutral-200 dark:border-neutral-700" aria-label="Text size">
              <Type className="w-3.5 h-3.5 mx-1.5 text-neutral-500" />
              {(['sm', 'md', 'lg'] as const).map(sz => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setFontSize(sz)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase ${
                    fontSize === sz ? 'bg-white dark:bg-neutral-900 text-[#FF9933] shadow-2xs' : 'text-neutral-500'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Universal Search + Filter Bar (shown on searchable modules) */}
        {['home', 'formulas', 'constants', 'concepts', 'revision', 'diagrams'].includes(activeModule) && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder={t(
                  'সূত্র, ধ্রুবক, ধারণা, অধ্যায় বা পরীক্ষার নাম দিয়ে খুঁজুন...',
                  'Search formulas, constants, concepts, chapters, or exams...'
                )}
                className="w-full min-h-[42px] pl-9 pr-8 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs focus:outline-hidden focus:ring-2 focus:ring-[#FF9933]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              value={categoryFilter}
              onChange={e => setCategoryFilter(e.target.value)}
              className="min-h-[42px] px-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-semibold"
            >
              <option value="all">{t('সকল শাখা', 'All Categories')}</option>
              {(bundle?.categories || [])
                .filter(c => subjectFilter === 'all' || c.subject === subjectFilter)
                .map(c => (
                  <option key={c.id} value={c.name}>
                    {t(c.nameBn, c.name)}
                  </option>
                ))}
            </select>

            <select
              value={chapterFilter}
              onChange={e => setChapterFilter(e.target.value)}
              className="min-h-[42px] px-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-semibold"
            >
              <option value="all">{t('সকল অধ্যায়', 'All Chapters')}</option>
              {uniqueChapters.map(ch => (
                <option key={ch} value={ch}>
                  {ch}
                </option>
              ))}
            </select>

            {!compact && (
              <>
                <select
                  value={classFilter}
                  onChange={e => setClassFilter(e.target.value)}
                  className="min-h-[42px] px-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-semibold"
                >
                  <option value="all">{t('সকল শ্রেণি', 'All Classes')}</option>
                  <option value="Class 9">Class 9</option>
                  <option value="Class 10">Class 10</option>
                  <option value="Class 11">Class 11</option>
                  <option value="Class 12">Class 12</option>
                </select>
                <select
                  value={examFilter}
                  onChange={e => setExamFilter(e.target.value)}
                  className="min-h-[42px] px-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-semibold"
                >
                  <option value="all">{t('সকল পরীক্ষা', 'All Exams')}</option>
                  <option value="Madhyamik">Madhyamik</option>
                  <option value="WBCHSE">WBCHSE</option>
                  <option value="NEET">NEET</option>
                  <option value="WBJEE">WBJEE</option>
                  <option value="JEE Main">JEE Main</option>
                </select>
              </>
            )}
          </div>
        )}
      </div>

      {/* 1. TOOLKIT HOME */}
      {activeModule === 'home' && bundle && (
        <div className="space-y-5">
          {/* Unified Instant Search Results inside Toolkit Home when query is entered */}
          {qLower && (
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-[#FF9933]/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase tracking-wider text-[#FF9933]">
                  {t('তাৎক্ষণিক অনুসন্ধান ফলাফল', 'Instant Toolkit Search Results')}
                </h4>
                <span className="text-[11px] font-mono text-neutral-500 tabular-nums">
                  {filteredFormulas.length + filteredConcepts.length + filteredConstants.length + filteredDiagrams.length} matches
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {filteredFormulas.slice(0, 4).map(f => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => openFormulaDetail(f)}
                    className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-left hover:border-[#FF9933]"
                  >
                    <p className="text-[10px] font-bold uppercase text-[#FF9933]">Formula · {f.chapter}</p>
                    <p className="text-xs font-black text-neutral-900 dark:text-white mt-0.5">{t(f.titleBn, f.title)}</p>
                    <div className="mt-1"><MathNotation expression={f.formulaExpression.split('\n')[0]} size="sm" /></div>
                  </button>
                ))}
                {filteredConcepts.slice(0, 4).map(c => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => openConceptDetail(c)}
                    className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-left hover:border-[#FF9933]"
                  >
                    <p className="text-[10px] font-bold uppercase text-sky-500">Concept · {c.topic}</p>
                    <p className="text-xs font-black text-neutral-900 dark:text-white mt-0.5">{t(c.titleBn, c.title)}</p>
                    <p className="text-[11px] text-neutral-500 line-clamp-1">{t(c.shortDefinitionBn, c.shortDefinition)}</p>
                  </button>
                ))}
                {filteredConstants.slice(0, 2).map(cn => (
                  <button
                    key={cn.id}
                    type="button"
                    onClick={() => setActiveModule('constants')}
                    className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-left hover:border-[#FF9933]"
                  >
                    <p className="text-[10px] font-bold uppercase text-emerald-500">Constant</p>
                    <p className="text-xs font-black text-neutral-900 dark:text-white mt-0.5">{cn.symbol} — {t(cn.nameBn, cn.name)}</p>
                    <p className="text-xs font-mono text-[#FF9933] tabular-nums">{cn.valueDisplay} {cn.unit}</p>
                  </button>
                ))}
                {filteredDiagrams.slice(0, 2).map(d => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => openDiagramViewer(d)}
                    className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-left hover:border-[#FF9933]"
                  >
                    <p className="text-[10px] font-bold uppercase text-purple-500">Diagram</p>
                    <p className="text-xs font-black text-neutral-900 dark:text-white mt-0.5">{t(d.titleBn, d.title)}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Core Toolkit Module Cards */}
          <div className={`grid gap-3 ${compact ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'}`}>
            {[
              {
                id: 'formulas' as const,
                titleBn: 'সূত্র ব্যাংক',
                titleEn: 'Formula Bank',
                desc: `${bundle.formulas.length} verified physics formulas`,
                icon: BookOpen
              },
              {
                id: 'calculator' as const,
                titleBn: 'ফিজিক্স ক্যালকুলেটর',
                titleEn: 'Physics Calculator',
                desc: `${bundle.calculators.length} equation solvers`,
                icon: Calculator
              },
              {
                id: 'converter' as const,
                titleBn: 'একক রূপান্তরকারী',
                titleEn: 'Unit Converter',
                desc: `${bundle.unitCategories.length} physical dimensions`,
                icon: ArrowRightLeft
              },
              {
                id: 'constants' as const,
                titleBn: 'গুরুত্বপূর্ণ ধ্রুবক',
                titleEn: 'Important Constants',
                desc: `${bundle.constants.length} SI & CODATA values`,
                icon: Atom
              },
              {
                id: 'concepts' as const,
                titleBn: 'ধারণা লাইব্রেরি',
                titleEn: 'Concept Library',
                desc: `${bundle.concepts.length} structured guides`,
                icon: Layers
              },
              {
                id: 'revision' as const,
                titleBn: 'কুইক রিভিশন',
                titleEn: 'Quick Revision',
                desc: `${bundle.revisionCards.length} exam revision cards`,
                icon: Zap
              },
              {
                id: 'diagrams' as const,
                titleBn: 'ডায়াগ্রাম ও সিমুলেশন',
                titleEn: 'Diagrams & Labs',
                desc: `${bundle.diagrams.length} interactive schematics`,
                icon: ImageIcon
              },
              {
                id: 'bookmarks' as const,
                titleBn: 'আমার সংরক্ষিত টুলকিট',
                titleEn: 'My Toolkit',
                desc: `${bundle.bookmarks.length} synced bookmarks`,
                icon: Bookmark
              }
            ].map(card => {
              const Icon = card.icon;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setActiveModule(card.id)}
                  className="min-h-[104px] p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-[#FF9933] text-left flex flex-col justify-between gap-3 transition-all group"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-[#FF9933] flex items-center justify-center group-hover:bg-[#FF9933] group-hover:text-black transition-colors">
                      <Icon className="w-5 h-5" />
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-400 group-hover:text-[#FF9933]" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-neutral-900 dark:text-white">{t(card.titleBn, card.titleEn)}</h4>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 tabular-nums">{card.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Personalized Learning Shortcuts (Bookmarks, Recently Viewed, Question Bank Weak Topics) */}
          {(bundle.recentlyViewed.length > 0 || (bundle.recommendedTopics?.length || 0) > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {bundle.recentlyViewed.length > 0 && (
                <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#FF9933]" />
                      <span>{t('সম্প্রতি দেখা টুলস', 'Recently Viewed')}</span>
                    </h4>
                  </div>
                  <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                    {bundle.recentlyViewed.slice(0, 4).map(v => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          if (v.itemType === 'formula') {
                            const f = bundle.formulas.find(x => x.id === v.itemId);
                            if (f) {
                              setActiveModule('formulas');
                              openFormulaDetail(f);
                            }
                          } else if (v.itemType === 'concept') {
                            const c = bundle.concepts.find(x => x.id === v.itemId);
                            if (c) {
                              setActiveModule('concepts');
                              openConceptDetail(c);
                            }
                          } else if (v.itemType === 'diagram') {
                            const d = bundle.diagrams.find(x => x.id === v.itemId);
                            if (d) {
                              setActiveModule('diagrams');
                              openDiagramViewer(d);
                            }
                          }
                        }}
                        className="w-full py-2 flex items-center justify-between text-left text-xs hover:text-[#FF9933]"
                      >
                        <span className="font-bold truncate">{t(v.titleBn || v.title, v.title)}</span>
                        <span className="text-[10px] text-neutral-400 uppercase shrink-0">{v.itemType}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(bundle.recommendedTopics?.length || 0) > 0 && (
                <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 space-y-2.5">
                  <h4 className="text-xs font-black uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#FF9933]" />
                    <span>{t('ভুল প্রশ্নের ওপর ভিত্তি করে রিভিশন পরামর্শ', 'Recommended From Your Practice Mistakes')}</span>
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {bundle.recommendedTopics!.map(topic => (
                      <button
                        key={topic}
                        type="button"
                        onClick={() => {
                          setSearchQuery(topic);
                          setActiveModule('revision');
                        }}
                        className="min-h-[38px] px-3 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-xs font-bold hover:border-[#FF9933] border border-transparent"
                      >
                        {topic} →
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 2. FORMULA BANK */}
      {activeModule === 'formulas' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-neutral-500 tabular-nums">
              {filteredFormulas.length} {t('টি সূত্র পাওয়া গেছে', 'formulas matched')}
            </p>
            <div className="flex items-center gap-1.5">
              {(['all', 'easy', 'medium', 'hard'] as const).map(d => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficultyFilter(d)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold capitalize ${
                    difficultyFilter === d
                      ? 'bg-[#FF9933] text-black'
                      : 'bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className={`grid gap-4 ${compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
            {filteredFormulas.map(f => {
              const saved = isBookmarked('formula', f.id);
              const linkedCalc = bundle?.calculators.find(c => c.formulaId === f.id);
              return (
                <div
                  key={f.id}
                  className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 sm:p-5 flex flex-col justify-between gap-3 hover:border-[#FF9933]/70 transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-[#FF9933] uppercase">
                          {t(f.chapterBn, f.chapter)} · {f.difficulty}
                          {f.examTags.length > 0 ? ` · ${f.examTags.slice(0, 2).join(', ')}` : ''}
                        </p>
                        <h4 className="text-base font-black text-neutral-900 dark:text-white mt-0.5">
                          {t(f.titleBn, f.title)}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleBookmark('formula', f.id, f.subject)}
                        aria-label={saved ? 'Remove bookmark' : 'Bookmark formula'}
                        className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center shrink-0 border ${
                          saved
                            ? 'bg-[#FF9933] text-black border-[#FF9933]'
                            : 'border-neutral-200 dark:border-neutral-700 text-neutral-500'
                        }`}
                      >
                        <Bookmark className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/80 border border-neutral-200 dark:border-neutral-700">
                      <MathNotation expression={f.formulaExpression} size={fontSize} block />
                    </div>

                    <p className="text-xs text-neutral-600 dark:text-neutral-300 line-clamp-2">
                      {t(f.explanationBn, f.explanation)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800 text-xs">
                    <button
                      type="button"
                      onClick={() => openFormulaDetail(f)}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#111111] dark:bg-white text-white dark:text-black font-bold flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{t('বিস্তারিত ও উদাহরণ', 'Details & Practice')}</span>
                    </button>
                    {linkedCalc && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCalcId(linkedCalc.id);
                          setActiveModule('calculator');
                        }}
                        className="min-h-[38px] px-3 rounded-xl border border-neutral-300 dark:border-neutral-700 font-bold text-[#FF9933] flex items-center gap-1"
                      >
                        <Calculator className="w-3.5 h-3.5" />
                        <span>{t('হিসাব করুন', 'Solve Now')}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. PHYSICS CALCULATOR (SAFE AST ENGINE + UNIT NORMALIZATION + STEP-BY-STEP + HISTORY) */}
      {activeModule === 'calculator' && bundle && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-black text-neutral-900 dark:text-white">
                  {t('ইন্টার‍্যাক্টিভ ফিজিক্স ক্যালকুলেটর', 'Interactive Physics Calculator')}
                </h3>
                <p className="text-xs text-neutral-500">
                  {t('এককসহ মান দিন — ধাপে ধাপে প্রতিস্থাপন ও এসআই ফলাফল দেখুন', 'Enter inputs with units — inspect normalized SI conversion & step-by-step substitution')}
                </p>
              </div>
              <select
                value={calcCategoryFilter}
                onChange={e => {
                  const cat = e.target.value;
                  setCalcCategoryFilter(cat);
                  const first = bundle.calculators.find(c => cat === 'all' || c.category === cat);
                  if (first) setSelectedCalcId(first.id);
                }}
                className="min-h-[40px] px-3 rounded-xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-bold"
              >
                <option value="all">{t('সকল শাখা', 'All Categories')}</option>
                {Array.from(new Set(bundle.calculators.map(c => c.category))).map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            {/* Calculator Picker */}
            <div className="flex flex-wrap gap-1.5">
              {bundle.calculators
                .filter(c => calcCategoryFilter === 'all' || c.category === calcCategoryFilter)
                .map(c => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCalcId(c.id)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-bold border ${
                      activeCalc?.id === c.id
                        ? 'bg-[#FF9933] text-black border-[#FF9933]'
                        : 'bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200'
                    }`}
                  >
                    {t(c.nameBn, c.name)}
                  </button>
                ))}
            </div>

            {activeCalc && (
              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700">
                  <p className="text-[11px] font-bold uppercase text-neutral-500 mb-1">{activeCalc.category}</p>
                  <MathNotation expression={activeCalc.formulaDisplay} size={fontSize} block />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeCalc.inputs.map(inp => {
                    const unitCat = bundle.unitCategories.find(uc => uc.id === (inp.unitCategory || inp.unitCategoryId));
                    const cur = calcInputs[inp.id] || { value: String(inp.defaultValue ?? 0), unit: inp.defaultUnit || inp.defaultUnitId || '' };
                    return (
                      <div key={inp.id} className="p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-1.5">
                        <label className="text-xs font-bold text-neutral-700 dark:text-neutral-200 block">
                          {t(inp.labelBn, inp.label)} ({inp.symbol})
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            step="any"
                            value={cur.value}
                            onChange={e => {
                              const next = { ...calcInputs, [inp.id]: { ...cur, value: e.target.value } };
                              setCalcInputs(next);
                              setCalcOutput(executeToolkitCalculator(activeCalc, next, bundle.unitCategories));
                            }}
                            className="flex-1 min-h-[42px] px-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 font-mono text-sm tabular-nums"
                          />
                          {unitCat ? (
                            <select
                              value={cur.unit}
                              onChange={e => {
                                const next = { ...calcInputs, [inp.id]: { ...cur, unit: e.target.value } };
                                setCalcInputs(next);
                                setCalcOutput(executeToolkitCalculator(activeCalc, next, bundle.unitCategories));
                              }}
                              className="min-h-[42px] px-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-bold"
                            >
                              {unitCat.units.map(u => (
                                <option key={u.id} value={u.id}>{u.symbol}</option>
                              ))}
                            </select>
                          ) : (
                            <span className="px-2.5 text-xs font-mono font-bold text-neutral-500">{inp.defaultUnit || inp.defaultUnitId || ''}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={calcSaving}
                    onClick={() => handleRunCalculator(true)}
                    className="min-h-[44px] px-5 rounded-xl bg-[#FF9933] text-black text-xs font-black flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Calculator className="w-4 h-4" />
                    <span>{t('গণনা ও হিস্ট্রিতে সেভ করুন', 'Calculate & Save to History')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const defaults: Record<string, { value: string; unit: string }> = {};
                      activeCalc.inputs.forEach(inp => {
                        defaults[inp.id] = {
                          value: inp.defaultValue !== undefined ? String(inp.defaultValue) : '1',
                          unit: inp.defaultUnit || inp.defaultUnitId || ''
                        };
                      });
                      setCalcInputs(defaults);
                      setCalcOutput(executeToolkitCalculator(activeCalc, defaults, bundle.unitCategories));
                    }}
                    className="min-h-[44px] px-4 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-bold flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{t('রিসেট', 'Reset')}</span>
                  </button>
                </div>

                {/* Output & Step Trace */}
                {calcOutput && !calcOutput.success && (
                  <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 flex items-start gap-2.5 text-xs font-bold text-rose-700 dark:text-rose-300">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{t(calcOutput.errorBn || calcOutput.error || 'Error', calcOutput.error || 'Invalid input')}</span>
                  </div>
                )}

                {calcOutput && calcOutput.success && (
                  <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-500/30 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {calcOutput.outputs.map(out => (
                        <div key={out.id} className="p-3 rounded-xl bg-white dark:bg-neutral-900 border border-emerald-200 dark:border-emerald-500/20">
                          <p className="text-[11px] font-bold text-neutral-500">{t(out.labelBn, out.label)}</p>
                          <p className="text-xl font-black font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                            {out.formatted} {out.unit}
                          </p>
                          <p className="text-[11px] font-mono text-neutral-500 mt-1 break-all">{out.substitution}</p>
                        </div>
                      ))}
                    </div>

                    <div className="text-[11px] text-neutral-600 dark:text-neutral-300 space-y-1 pt-1 border-t border-emerald-200/60 dark:border-emerald-500/20">
                      <p className="font-bold">
                        SI Inputs: {calcOutput.normalizedInputs.map(ni => `${ni.rawValue} ${ni.unit} → ${ni.baseValue.toPrecision(4)} ${ni.baseUnit}`).join(' · ')}
                      </p>
                      <p className="text-neutral-500">
                        {t('অনুমান:', 'Assumptions:')} {t(activeCalc.assumptionsBn, activeCalc.assumptions)}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Calculator History Panel */}
          <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                <History className="w-4 h-4 text-[#FF9933]" />
                <span>{t('গণনার ইতিহাস', 'Calculator History')}</span>
              </h4>
              {bundle.calculatorHistory.length > 0 && isAuthenticated && (
                <button
                  type="button"
                  onClick={async () => {
                    await api.clearToolkitCalculatorHistory();
                    setBundle(prev => (prev ? { ...prev, calculatorHistory: [] } : prev));
                  }}
                  className="text-[11px] font-bold text-rose-500 hover:underline"
                >
                  {t('সব মুছুন', 'Clear All')}
                </button>
              )}
            </div>
            {bundle.calculatorHistory.length === 0 ? (
              <p className="text-xs text-neutral-500 py-6 text-center">
                {isAuthenticated
                  ? t('এখনো কোনো গণনা সংরক্ষিত হয়নি।', 'No saved calculations yet.')
                  : t('ইতিহাস সংরক্ষণ করতে লগইন করুন।', 'Sign in to save and sync calculator runs across devices.')}
              </p>
            ) : (
              <div className="space-y-2 max-h-[460px] overflow-y-auto">
                {bundle.calculatorHistory.map(h => (
                  <div key={h.id} className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200 dark:border-neutral-700 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold truncate">{t(h.calculatorNameBn || h.calculatorName, h.calculatorName)}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await api.deleteToolkitCalculatorHistoryEntry(h.id);
                          setBundle(prev => (prev ? { ...prev, calculatorHistory: res.history } : prev));
                        }}
                        className="text-neutral-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-[11px] font-mono text-neutral-500 tabular-nums">
                      {h.inputs.map(i => `${i.value} ${i.unit}`).join(', ')}
                    </p>
                    <p className="font-mono font-bold text-[#FF9933] tabular-nums">
                      {h.outputs.map(o => `${o.label}: ${o.formatted} ${o.unit}`).join(' · ')}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCalcId(h.calculatorId);
                        const restored: Record<string, { value: string; unit: string }> = {};
                        h.inputs.forEach(i => {
                          restored[i.id] = { value: String(i.value), unit: i.unit };
                        });
                        setTimeout(() => setCalcInputs(restored), 40);
                      }}
                      className="text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:underline"
                    >
                      {t('পুনরায় ব্যবহার করুন →', 'Reuse inputs →')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. UNIT CONVERTER */}
      {activeModule === 'converter' && bundle && (
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 sm:p-6 space-y-5">
          <div>
            <h3 className="text-base sm:text-lg font-black text-neutral-900 dark:text-white">
              {t('পদার্থবিজ্ঞান একক রূপান্তরকারী (SI · CGS · ব্যবহারিক)', 'Scientific Unit Converter (SI, CGS, Affine Temperature)')}
            </h3>
            <p className="text-xs text-neutral-500">
              {t('সঠিক গুণিতক ফ্যাক্টর এবং তাপমাত্রার ক্ষেত্রে অ্যাফাইন অফসেট নিয়ম অনুসরণ করা হয়', 'Separates multiplicative SI/CGS conversions from exact affine temperature scale offsets')}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {bundle.unitCategories.map(cat => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setUnitCatId(cat.id)}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-bold border ${
                  activeUnitCat?.id === cat.id
                    ? 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black border-transparent'
                    : 'bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200'
                }`}
              >
                {t(cat.nameBn, cat.name)}
              </button>
            ))}
          </div>

          {activeUnitCat && (
            <div className="grid grid-cols-1 md:grid-cols-7 gap-3 items-end">
              <div className="md:col-span-2 space-y-1.5">
                <label className="text-xs font-bold block">{t('মান', 'Value')}</label>
                <input
                  type="number"
                  step="any"
                  value={unitVal}
                  onChange={e => setUnitVal(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 font-mono text-base tabular-nums"
                />
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label className="text-xs font-bold block">{t('থেকে (From)', 'From Unit')}</label>
                <select
                  value={fromUnitId}
                  onChange={e => setFromUnitId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-bold"
                >
                  {activeUnitCat.units.map(u => (
                    <option key={u.id} value={u.id}>{u.name} ({u.symbol})</option>
                  ))}
                </select>
              </div>

              <div className="flex justify-center">
                <button
                  type="button"
                  aria-label="Swap units"
                  onClick={() => {
                    const prevFrom = fromUnitId;
                    setFromUnitId(toUnitId);
                    setToUnitId(prevFrom);
                  }}
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-[#FF9933] text-black flex items-center justify-center font-black"
                >
                  <ArrowRightLeft className="w-4 h-4" />
                </button>
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label className="text-xs font-bold block">{t('এতে (To)', 'To Unit')}</label>
                <select
                  value={toUnitId}
                  onChange={e => setToUnitId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-bold"
                >
                  {activeUnitCat.units.map(u => (
                    <option key={u.id} value={u.id}>{u.name} ({u.symbol})</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {unitConversionResult && !unitConversionResult.success && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{t(unitConversionResult.errorBn || unitConversionResult.error || '', unitConversionResult.error || '')}</span>
            </div>
          )}

          {unitConversionResult && unitConversionResult.success && (
            <div className="p-5 rounded-2xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 space-y-2">
              <p className="text-xs font-bold text-neutral-500 uppercase">{t('রূপান্তরিত ফলাফল', 'Converted Output')}</p>
              <p className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-[#FF9933]">
                {unitVal} {unitConversionResult.fromSymbol} = {unitConversionResult.formatted} {unitConversionResult.toSymbol}
              </p>
              {unitConversionResult.formulaNote && (
                <p className="text-xs font-mono text-neutral-600 dark:text-neutral-300">
                  Method: {unitConversionResult.formulaNote}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* 5. IMPORTANT CONSTANTS */}
      {activeModule === 'constants' && (
        <div className={`grid gap-3 ${compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
          {filteredConstants.map(cn => {
            const saved = isBookmarked('constant', cn.id);
            return (
              <div
                key={cn.id}
                onClick={() => trackView('constant', cn.id, `${cn.name} (${cn.symbol})`, cn.nameBn, cn.subject)}
                className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 flex items-start justify-between gap-3 hover:border-[#FF9933]/70 cursor-pointer"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                    <span className={cn.isExactByDefinition ? 'text-emerald-600 dark:text-emerald-400' : 'text-sky-600 dark:text-sky-400'}>
                      {cn.isExactByDefinition ? t('SI সংজ্ঞায় নির্ভুল', 'Exact SI Definition') : t('পরিমাপকৃত মান', 'CODATA Measured')}
                    </span>
                    <span className="text-neutral-400">·</span>
                    <span className="text-neutral-500">{cn.sourceReference}</span>
                  </div>
                  <h4 className="text-sm sm:text-base font-black text-neutral-900 dark:text-white">
                    <span className="font-mono text-[#FF9933] mr-2">{cn.symbol}</span>
                    {t(cn.nameBn, cn.name)}
                  </h4>
                  <p className="text-base font-mono font-black tabular-nums text-neutral-900 dark:text-amber-300">
                    {cn.valueDisplay} <span className="text-xs text-neutral-500">{cn.unit}</span>
                  </p>
                  {cn.educationalApproximation && (
                    <p className="text-[11px] text-neutral-500">
                      {t('পরীক্ষায় ব্যবহৃত আসন্ন মান:', 'Common Exam Approximation:')} {cn.educationalApproximation}
                    </p>
                  )}
                  <p className="text-xs text-neutral-600 dark:text-neutral-300">{t(cn.descriptionBn, cn.description)}</p>
                </div>
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    handleToggleBookmark('constant', cn.id, cn.subject);
                  }}
                  aria-label="Bookmark constant"
                  className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center shrink-0 border ${
                    saved ? 'bg-[#FF9933] text-black border-[#FF9933]' : 'border-neutral-200 dark:border-neutral-700 text-neutral-500'
                  }`}
                >
                  <Bookmark className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* 6. CONCEPT LIBRARY */}
      {activeModule === 'concepts' && (
        <div className="space-y-4">
          {filteredConcepts.map(cp => {
            const saved = isBookmarked('concept', cp.id);
            const isDeep = Boolean(conceptDeepMode[cp.id]);
            return (
              <div
                key={cp.id}
                className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 sm:p-6 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase text-[#FF9933]">
                      {cp.subject} · {t(cp.chapterBn, cp.chapter)} · {t(cp.topicBn, cp.topic)}
                    </p>
                    <h4 className="text-base sm:text-lg font-black text-neutral-900 dark:text-white mt-0.5">
                      {t(cp.titleBn, cp.title)}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleBookmark('concept', cp.id, cp.subject)}
                    className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center shrink-0 border ${
                      saved ? 'bg-[#FF9933] text-black border-[#FF9933]' : 'border-neutral-200 dark:border-neutral-700 text-neutral-500'
                    }`}
                  >
                    <Bookmark className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs sm:text-sm font-bold text-neutral-800 dark:text-neutral-200">
                  {t(cp.shortDefinitionBn, cp.shortDefinition)}
                </p>

                <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200 dark:border-neutral-700 space-y-1">
                  <p className="text-[11px] font-black uppercase text-[#FF9933]">
                    {isDeep ? t('গভীর বিশ্লেষণ', 'Deeper Explanation') : t('সহজ সারসংক্ষেপ', 'Quick Understanding')}
                  </p>
                  <p className="text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
                    {isDeep
                      ? t(cp.detailedExplanationBn || cp.deeperExplanationBn || '', cp.detailedExplanation || cp.deeperExplanation || '')
                      : t(cp.quickUnderstandingBn, cp.quickUnderstanding)}
                  </p>
                </div>

                {isDeep && (cp.misconceptions || cp.commonMisconceptions) && (
                  <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold">
                    {t('সাধারণ ভুল ধারণা:', 'Common Misconception:')} {t(cp.misconceptionsBn || cp.commonMisconceptionsBn || cp.misconceptions || cp.commonMisconceptions || '', cp.misconceptions || cp.commonMisconceptions || '')}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setConceptDeepMode(prev => ({ ...prev, [cp.id]: !isDeep }));
                      trackView('concept', cp.id, cp.title, cp.titleBn, cp.subject, cp.chapter);
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#111111] dark:bg-white text-white dark:text-black text-xs font-bold"
                  >
                    {isDeep ? t('সংক্ষিপ্ত দেখুন', 'Switch to Quick View') : t('বিস্তারিত পড়ুন', 'Read Deeper Explanation')}
                  </button>
                  {onPracticeTopic && (
                    <button
                      type="button"
                      onClick={() => onPracticeTopic(cp.links?.practiceTopic || cp.topic)}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#FF9933] text-black text-xs font-black flex items-center gap-1"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      <span>{t('অনুশীলন করুন', 'Practice Questions')}</span>
                    </button>
                  )}
                  {onOpenCourse && cp.links?.courseIds && cp.links.courseIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onOpenCourse(cp.links!.courseIds![0])}
                      className="min-h-[38px] px-3.5 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-bold"
                    >
                      {t('কোর্সে যান →', 'Open Course →')}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 7. QUICK REVISION */}
      {activeModule === 'revision' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: t('সকল কার্ড', 'All Cards') },
              { id: 'chapter', label: t('অধ্যায়ভিত্তিক', 'Chapter') },
              { id: 'topic', label: t('টপিক', 'Topic') },
              { id: 'exam', label: t('পরীক্ষা স্পেশাল', 'Exam') },
              { id: 'quick_5min', label: t('৫ মিনিটের রিভিশন', 'Quick 5-Min') },
              { id: 'bookmarked', label: t('বুকমার্ক করা', 'Bookmarked') }
            ].map(m => (
              <button
                key={m.id}
                type="button"
                onClick={() => setRevisionModeFilter(m.id)}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-bold border ${
                  revisionModeFilter === m.id
                    ? 'bg-[#FF9933] text-black border-[#FF9933]'
                    : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className={`grid gap-4 ${compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
            {filteredRevision.map(r => {
              const saved = isBookmarked('revision', r.id);
              return (
                <div
                  key={r.id}
                  className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-bold uppercase text-[#FF9933]">
                        {r.revisionMode.replace('_', ' ')} · {r.estimatedMinutes} min · {t(r.chapterBn, r.chapter)}
                      </p>
                      <h4 className="text-base font-black text-neutral-900 dark:text-white mt-0.5">
                        {t(r.titleBn, r.title)}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleBookmark('revision', r.id, r.subject)}
                      className={`min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center border ${
                        saved ? 'bg-[#FF9933] text-black border-[#FF9933]' : 'border-neutral-200 dark:border-neutral-700 text-neutral-500'
                      }`}
                    >
                      <Bookmark className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700">
                    <MathNotation expression={t(r.keyFormulasSummaryBn, r.keyFormulasSummary)} size="sm" block />
                  </div>

                  <p className="text-xs text-neutral-700 dark:text-neutral-300">
                    <strong>{t('সংজ্ঞা ও সূত্র:', 'Laws:')}</strong> {t(r.definitionsAndLawsBn, r.definitionsAndLaws)}
                  </p>
                  <p className="text-xs text-rose-600 dark:text-rose-400">
                    <strong>{t('সতর্কতা:', 'Watch out:')}</strong> {t(r.commonMistakesBn, r.commonMistakes)}
                  </p>

                  {(r.tipChecklist || []).length > 0 && (
                    <ul className="space-y-1 text-xs text-neutral-600 dark:text-neutral-300">
                      {(lang === 'bn' ? (r.tipChecklistBn || r.tipChecklist || []) : (r.tipChecklist || [])).map((tip, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                          <span>{tip}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {onPracticeTopic && (
                    <button
                      type="button"
                      onClick={() => onPracticeTopic(r.links?.practiceTopic || r.topic)}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#111111] dark:bg-white text-white dark:text-black text-xs font-bold flex items-center gap-1"
                    >
                      <HelpCircle className="w-3.5 h-3.5 text-[#FF9933]" />
                      <span>{t('টপিক অনুশীলন করুন', 'Practice This Topic')}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 8. DIAGRAMS & INTERACTIVE SIMULATIONS */}
      {activeModule === 'diagrams' && (
        <div className="space-y-6">
          <div className={`grid gap-4 ${compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'}`}>
            {filteredDiagrams.map(d => {
              const saved = isBookmarked('diagram', d.id);
              return (
                <div
                  key={d.id}
                  onClick={() => openDiagramViewer(d)}
                  className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden cursor-pointer hover:border-[#FF9933] transition-colors flex flex-col"
                >
                  <div className="p-2 bg-slate-950">
                    <ToolkitDiagramSvg
                      templateKey={d.svgTemplateKey}
                      title={t(d.titleBn, d.title)}
                      altText={t(d.altTextBn, d.altText)}
                      className="w-full h-44"
                    />
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-bold uppercase text-[#FF9933]">{t(d.chapterBn, d.chapter)}</p>
                      <h4 className="text-sm font-black text-neutral-900 dark:text-white mt-0.5">{t(d.titleBn, d.title)}</h4>
                      <p className="text-xs text-neutral-500 line-clamp-2 mt-1">{t(d.descriptionBn, d.description)}</p>
                    </div>
                    <div className="flex items-center justify-between pt-2">
                      <span className="text-xs font-bold text-[#FF9933]">{t('জুম ও ব্যাখ্যা দেখুন →', 'Zoom & Inspect →')}</span>
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          handleToggleBookmark('diagram', d.id, d.subject);
                        }}
                        className={`p-2 rounded-lg border ${saved ? 'bg-[#FF9933] text-black border-[#FF9933]' : 'border-neutral-200 dark:border-neutral-700'}`}
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Interactive Physics Simulations */}
          <InteractiveSimulations />
        </div>
      )}

      {/* 9. MY TOOLKIT (BOOKMARKS & HISTORY) */}
      {activeModule === 'bookmarks' && bundle && (
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-black text-neutral-900 dark:text-white">
                {t('আমার সংরক্ষিত টুলকিট (ওয়েব ও মোবাইল সিঙ্কড)', 'My Toolkit — Synced Across Web & Mobile')}
              </h3>
              <p className="text-xs text-neutral-500">
                {isAuthenticated
                  ? t(`${bundle.bookmarks.length}টি সংরক্ষিত আইটেম`, `${bundle.bookmarks.length} bookmarked items`)
                  : t('সব ডিভাইসে বুকমার্ক সিঙ্ক করতে লগইন করুন।', 'Sign in to sync saved formulas, concepts & diagrams across devices.')}
              </p>
            </div>
          </div>

          {bundle.bookmarks.length === 0 ? (
            <p className="py-8 text-center text-xs text-neutral-500">
              {t('এখনো কোনো আইটেম বুকমার্ক করা হয়নি।', 'No bookmarked items yet. Tap the bookmark icon on any formula, concept, constant, or diagram.')}
            </p>
          ) : (
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {bundle.bookmarks.map(bm => {
                let title = bm.itemId;
                let subtitle = bm.itemType;
                let onOpen = () => {};
                if (bm.itemType === 'formula') {
                  const f = bundle.formulas.find(x => x.id === bm.itemId);
                  if (!f) return null;
                  title = t(f.titleBn, f.title);
                  subtitle = `${f.chapter} · ${f.formulaExpression.split('\n')[0]}`;
                  onOpen = () => openFormulaDetail(f);
                } else if (bm.itemType === 'concept') {
                  const c = bundle.concepts.find(x => x.id === bm.itemId);
                  if (!c) return null;
                  title = t(c.titleBn, c.title);
                  subtitle = c.shortDefinition;
                  onOpen = () => openConceptDetail(c);
                } else if (bm.itemType === 'constant') {
                  const cn = bundle.constants.find(x => x.id === bm.itemId);
                  if (!cn) return null;
                  title = `${cn.symbol} — ${t(cn.nameBn, cn.name)}`;
                  subtitle = `${cn.valueDisplay} ${cn.unit}`;
                  onOpen = () => setActiveModule('constants');
                } else if (bm.itemType === 'diagram') {
                  const d = bundle.diagrams.find(x => x.id === bm.itemId);
                  if (!d) return null;
                  title = t(d.titleBn, d.title);
                  subtitle = d.caption;
                  onOpen = () => openDiagramViewer(d);
                } else if (bm.itemType === 'revision') {
                  const r = bundle.revisionCards.find(x => x.id === bm.itemId);
                  if (!r) return null;
                  title = t(r.titleBn, r.title);
                  subtitle = r.chapter;
                  onOpen = () => setActiveModule('revision');
                }
                return (
                  <div key={bm.id} className="py-3 flex items-center justify-between gap-3">
                    <button type="button" onClick={onOpen} className="text-left min-w-0 flex-1">
                      <p className="text-[10px] font-bold uppercase text-[#FF9933]">{bm.itemType} · synced via {bm.platform}</p>
                      <p className="text-xs sm:text-sm font-black text-neutral-900 dark:text-white truncate">{title}</p>
                      <p className="text-[11px] text-neutral-500 truncate">{subtitle}</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleBookmark(bm.itemType, bm.itemId, bm.subject)}
                      className="p-2 rounded-lg text-neutral-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* FORMULA DETAIL MODAL + LINKED COURSES + PRACTICE QUESTIONS */}
      {selectedFormula && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          onClick={e => {
            if (e.target === e.currentTarget) {
              setSelectedFormula(null);
              onSeoItemChange?.(null);
            }
          }}
        >
          <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase text-[#FF9933]">
                  {selectedFormula.subject} · {t(selectedFormula.chapterBn, selectedFormula.chapter)} · {selectedFormula.difficulty}
                </p>
                <h3 className="text-lg font-black text-neutral-900 dark:text-white mt-0.5">
                  {t(selectedFormula.titleBn, selectedFormula.title)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedFormula(null);
                  onSeoItemChange?.(null);
                }}
                className="p-2 rounded-xl bg-neutral-100 dark:bg-neutral-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700">
              <MathNotation expression={selectedFormula.formulaExpression} size="lg" block />
            </div>

            {selectedFormula.variables.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-black uppercase text-neutral-500">{t('চলক ও এসআই একক', 'Variables & SI Units')}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {selectedFormula.variables.map((v, idx) => (
                    <div key={idx} className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 flex items-center justify-between">
                      <span><strong className="font-mono text-[#FF9933] mr-1.5">{v.symbol}</strong> {t(v.meaningBn || v.meaning, v.meaning)}</span>
                      <span className="font-mono text-neutral-500">{v.unit}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2 text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
              <p><strong>{t('ব্যাখ্যা:', 'Explanation:')}</strong> {t(selectedFormula.explanationBn, selectedFormula.explanation)}</p>
              {selectedFormula.conditions && (
                <p><strong>{t('প্রযোজ্য শর্ত:', 'Validity Conditions:')}</strong> {t(selectedFormula.conditionsBn, selectedFormula.conditions)}</p>
              )}
              {selectedFormula.commonMistakes && (
                <p className="text-rose-600 dark:text-rose-400">
                  <strong>{t('সাধারণ ভুল:', 'Common Mistakes:')}</strong> {t(selectedFormula.commonMistakesBn || selectedFormula.commonMistakes, selectedFormula.commonMistakes)}
                </p>
              )}
              {selectedFormula.exampleProblem && (
                <div className="p-3 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-500/30">
                  <strong>{t('উদাহরণ সমস্যা:', 'Worked Example:')}</strong> {t(selectedFormula.exampleProblemBn || selectedFormula.exampleProblem, selectedFormula.exampleProblem)}
                </div>
              )}
            </div>

            {/* Linked Practice Questions */}
            {relatedPractice.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                <p className="text-[11px] font-black uppercase text-[#FF9933]">
                  {t('সম্পর্কিত প্র্যাকটিস প্রশ্ন', 'Linked Question Bank Practice')}
                </p>
                {relatedPractice.map(q => (
                  <div key={q.id} className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 text-xs">
                    <p className="font-semibold text-neutral-900 dark:text-white line-clamp-2">
                      {t(q.questionTextBn || q.questionText, q.questionText)}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-2">
              {onPracticeTopic && (
                <button
                  type="button"
                  onClick={() => {
                    onPracticeTopic(selectedFormula.links?.practiceTopic || selectedFormula.topic || selectedFormula.chapter);
                    setSelectedFormula(null);
                  }}
                  className="min-h-[40px] px-4 rounded-xl bg-[#FF9933] text-black text-xs font-black flex items-center gap-1.5"
                >
                  <HelpCircle className="w-4 h-4" />
                  <span>{t('এই সূত্রের প্রশ্ন অনুশীলন করুন', 'Practice Questions on This Topic')}</span>
                </button>
              )}
              {onOpenCourse && selectedFormula.links?.courseIds && selectedFormula.links.courseIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenCourse(selectedFormula.links!.courseIds![0], selectedFormula.links?.lessonIds?.[0]);
                    setSelectedFormula(null);
                  }}
                  className="min-h-[40px] px-4 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-bold"
                >
                  {t('সংশ্লিষ্ট কোর্স / লেসন দেখুন →', 'Open Linked Lesson →')}
                </button>
              )}
              {onOpenExam && selectedFormula.links?.examIds && selectedFormula.links.examIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenExam(selectedFormula.links!.examIds![0]);
                    setSelectedFormula(null);
                  }}
                  className="min-h-[40px] px-4 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-bold"
                >
                  {t('সম্পর্কিত পরীক্ষা →', 'Related Exam →')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CONCEPT DETAIL MODAL */}
      {selectedConcept && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-4"
          onClick={e => {
            if (e.target === e.currentTarget) {
              setSelectedConcept(null);
              onSeoItemChange?.(null);
            }
          }}
        >
          <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-4 text-xs">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase text-[#FF9933]">{selectedConcept.chapter} · {selectedConcept.topic}</p>
                <h3 className="text-lg font-black text-neutral-900 dark:text-white mt-0.5">{t(selectedConcept.titleBn, selectedConcept.title)}</h3>
              </div>
              <button type="button" onClick={() => setSelectedConcept(null)} className="p-2 rounded-xl bg-neutral-100 dark:bg-neutral-800"><X className="w-4 h-4" /></button>
            </div>
            <p className="font-bold text-sm">{t(selectedConcept.shortDefinitionBn, selectedConcept.shortDefinition)}</p>
            <p className="leading-relaxed text-neutral-700 dark:text-neutral-300">{t(selectedConcept.detailedExplanationBn || selectedConcept.deeperExplanationBn || '', selectedConcept.detailedExplanation || selectedConcept.deeperExplanation || '')}</p>
            {(selectedConcept.workedExample || selectedConcept.example) && (
              <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border">
                <strong>Example:</strong> {t(selectedConcept.workedExampleBn || selectedConcept.exampleBn || selectedConcept.workedExample || selectedConcept.example || '', selectedConcept.workedExample || selectedConcept.example || '')}
              </div>
            )}
          </div>
        </div>
      )}

      {/* DIAGRAM VIEWER MODAL */}
      <DiagramViewerModal
        diagram={selectedDiagram}
        isBookmarked={selectedDiagram ? isBookmarked('diagram', selectedDiagram.id) : false}
        onToggleBookmark={() => selectedDiagram && handleToggleBookmark('diagram', selectedDiagram.id, selectedDiagram.subject)}
        onClose={() => {
          setSelectedDiagram(null);
          onSeoItemChange?.(null);
        }}
        onPracticeTopic={onPracticeTopic}
        onOpenCourse={onOpenCourse}
      />

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-neutral-900 text-white px-4 py-2.5 rounded-xl shadow-2xl border border-neutral-700 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#FF9933]" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
};
