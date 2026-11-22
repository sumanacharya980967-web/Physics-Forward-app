import React, { useState, useEffect } from 'react';
import { Board, Medium, ClassLevel, Subject, AcademicTopic, Exam } from '../../types';
import { api } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import {
  Layers,
  Plus,
  Trash2,
  Edit2,
  CheckCircle2,
  BookOpen,
  Globe,
  GraduationCap,
  Atom,
  ArrowUp,
  ArrowDown,
  Filter,
  Search,
  ChevronRight,
  FolderTree,
  Archive,
  GripVertical,
  XCircle
} from 'lucide-react';
import { CriticalConfirmModal, CriticalConfirmConfig } from './CriticalConfirmModal';

export const AcademicStructureTab: React.FC = () => {
  const { t, lang } = useLanguage();
  const [subTab, setSubTab] = useState<'boards' | 'mediums' | 'classes' | 'subjects' | 'chapters' | 'levels'>('boards');

  // Data states
  const [boards, setBoards] = useState<Board[]>([]);
  const [mediums, setMediums] = useState<Medium[]>([]);
  const [classes, setClasses] = useState<ClassLevel[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [topics, setTopics] = useState<AcademicTopic[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);

  // Search, Filter, Sort, Drag-and-Drop & Edit states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'archived'>('all');
  const [sortBy, setSortBy] = useState<'order' | 'name'>('order');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [criticalConfirm, setCriticalConfirm] = useState<CriticalConfirmConfig | null>(null);

  const [editingBoardId, setEditingBoardId] = useState<string | null>(null);
  const [editingMediumId, setEditingMediumId] = useState<string | null>(null);
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [editingTopicId, setEditingTopicId] = useState<string | null>(null);

  // Board form
  const [boardCode, setBoardCode] = useState('');
  const [boardName, setBoardName] = useState('');
  const [boardNameBn, setBoardNameBn] = useState('');
  const [boardDesc, setBoardDesc] = useState('');

  // Medium form
  const [medCode, setMedCode] = useState('');
  const [medName, setMedName] = useState('');
  const [medNameBn, setMedNameBn] = useState('');

  // Class form
  const [clsCode, setClsCode] = useState('');
  const [clsName, setClsName] = useState('');
  const [clsNameBn, setClsNameBn] = useState('');
  const [clsBoardId, setClsBoardId] = useState('');

  // Subject form
  const [subCode, setSubCode] = useState('');
  const [subName, setSubName] = useState('');
  const [subNameBn, setSubNameBn] = useState('');
  const [subDesc, setSubDesc] = useState('');
  const [subActive, setSubActive] = useState(false);

  // Chapter/Topic form
  const [topicSubjectId, setTopicSubjectId] = useState('sub-phy');
  const [topicChapterTitle, setTopicChapterTitle] = useState('');
  const [topicChapterTitleBn, setTopicChapterTitleBn] = useState('');
  const [topicTitle, setTopicTitle] = useState('');
  const [topicTitleBn, setTopicTitleBn] = useState('');
  const [topicModuleType, setTopicModuleType] = useState<'chapter' | 'topic' | 'module' | 'assessment'>('chapter');
  const [topicDifficulty, setTopicDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [topicDuration, setTopicDuration] = useState('45');

  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    try {
      setLoading(true);
      const [b, m, c, s, tp, ex] = await Promise.all([
        api.getBoards(true),
        api.getMediums(true),
        api.getClasses(true),
        api.getSubjects(true),
        api.getTopics().catch(() => []),
        api.getExams().catch(() => [])
      ]);
      setBoards(b || []);
      setMediums(m || []);
      setClasses(c || []);
      setSubjects(s || []);
      setTopics(tp || []);
      setExams(ex || []);
      if (b && b.length > 0 && !clsBoardId) {
        setClsBoardId(b[0].id);
      }
      if (s && s.length > 0) {
        const firstActive = s.find(item => item.active !== false) || s[0];
        setTopicSubjectId(firstActive.id);
      }
    } catch (err) {
      console.error('Failed to load academic data', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!boardCode || !boardName) return;
    try {
      const res = await api.addBoard({
        ...(editingBoardId ? { id: editingBoardId } : {}),
        code: boardCode.toUpperCase(),
        name: boardName,
        nameBn: boardNameBn || boardName,
        description: boardDesc
      });
      setBoards(res);
      setEditingBoardId(null);
      setBoardCode('');
      setBoardName('');
      setBoardNameBn('');
      setBoardDesc('');
      showToast(editingBoardId ? t('বোর্ড আপডেট হয়েছে!', 'Board updated!') : t('বোর্ড সফলভাবে যুক্ত হয়েছে!', 'Board added successfully!'));
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddMedium = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!medCode || !medName) return;
    try {
      const res = await api.addMedium({
        ...(editingMediumId ? { id: editingMediumId } : {}),
        code: medCode.toUpperCase(),
        name: medName,
        nameBn: medNameBn || medName
      });
      setMediums(res);
      setEditingMediumId(null);
      setMedCode('');
      setMedName('');
      setMedNameBn('');
      showToast(editingMediumId ? t('মাধ্যম আপডেট হয়েছে!', 'Medium updated!') : t('মাধ্যম সফলভাবে যুক্ত হয়েছে!', 'Medium added successfully!'));
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clsName || !clsBoardId) return;
    try {
      const res = await api.addClass({
        ...(editingClassId ? { id: editingClassId } : {}),
        code: clsCode || clsName.replace(/\D/g, '') || '10',
        name: clsName,
        nameBn: clsNameBn || clsName,
        boardId: clsBoardId
      });
      setClasses(res);
      setEditingClassId(null);
      setClsCode('');
      setClsName('');
      setClsNameBn('');
      showToast(editingClassId ? t('ক্লাস স্তর আপডেট হয়েছে!', 'Class level updated!') : t('ক্লাস স্তর সফলভাবে যুক্ত হয়েছে!', 'Class level added successfully!'));
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName || !subCode) return;
    try {
      const res = await api.addSubject({
        ...(editingSubjectId ? { id: editingSubjectId } : {}),
        code: subCode.toUpperCase(),
        name: subName,
        nameBn: subNameBn || subName,
        description: subDesc,
        descriptionBn: subDesc,
        icon: 'BookOpen',
        active: subActive
      });
      setSubjects(res);
      setEditingSubjectId(null);
      setSubCode('');
      setSubName('');
      setSubNameBn('');
      setSubDesc('');
      setSubActive(false);
      showToast(
        editingSubjectId
          ? t('বিষয় আপডেট হয়েছে!', 'Subject updated!')
          : subActive
          ? t('বিষয় সক্রিয় অবস্থায় যুক্ত হয়েছে!', 'Subject added and activated!')
          : t('ভবিষ্যতের বিষয় (গোপন অবস্থায়) সংরক্ষিত হয়েছে!', 'Future subject saved (hidden from students until activated).')
      );
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleActive = async (
    type: 'boards' | 'mediums' | 'classes' | 'subjects',
    id: string
  ) => {
    try {
      if (type === 'boards') {
        setBoards(await api.toggleBoardActive(id));
      } else if (type === 'mediums') {
        setMediums(await api.toggleMediumActive(id));
      } else if (type === 'classes') {
        setClasses(await api.toggleClassActive(id));
      } else if (type === 'subjects') {
        setSubjects(await api.toggleSubjectActive(id));
      }
      showToast(t('সক্রিয় অবস্থা আপডেট হয়েছে।', 'Visibility status updated.'));
    } catch (err) {
      console.error(err);
    }
  };

  const handleArchiveToggle = async (
    type: 'boards' | 'mediums' | 'classes' | 'subjects' | 'topics',
    id: string
  ) => {
    try {
      if (type === 'boards') setBoards(await api.archiveBoard(id));
      else if (type === 'mediums') setMediums(await api.archiveMedium(id));
      else if (type === 'classes') setClasses(await api.archiveClass(id));
      else if (type === 'subjects') setSubjects(await api.archiveSubject(id));
      else if (type === 'topics') setTopics(await api.archiveTopic(id));
      showToast(t('আর্কাইভ অবস্থা আপডেট হয়েছে।', 'Archive status updated.'));
    } catch (err) {
      console.error(err);
    }
  };

  const requestSafeDelete = (
    type: 'boards' | 'mediums' | 'classes' | 'subjects' | 'topics',
    id: string,
    label: string
  ) => {
    const deleteCall = async (force = false) => {
      if (type === 'boards') setBoards(await api.deleteBoard(id, force));
      else if (type === 'mediums') setMediums(await api.deleteMedium(id, force));
      else if (type === 'classes') setClasses(await api.deleteClass(id, force));
      else if (type === 'subjects') setSubjects(await api.deleteSubject(id, force));
      else if (type === 'topics') setTopics(await api.deleteTopic(id));
    };

    const archiveCall = async () => {
      await handleArchiveToggle(type, id);
    };

    setCriticalConfirm({
      title: t(`মুছে ফেলুন: ${label}`, `Delete "${label}"`),
      description: t(
        'কোনো সক্রিয় ক্লাস, কোর্স বা ব্যাচের সাথে যুক্ত থাকলে মুছে ফেলার বদলে আর্কাইভ করাই নিরাপদ।',
        'If linked to courses, classes, or batches, archiving is safer than permanent deletion.'
      ),
      confirmLabel: t('মুছে ফেলুন', 'Delete'),
      dangerTone: 'danger',
      secondaryActionLabel: t('আর্কাইভ করুন', 'Archive Instead'),
      onSecondaryAction: archiveCall,
      onConfirm: async () => {
        try {
          await deleteCall(false);
          showToast(t('আইটেমটি মুছে ফেলা হয়েছে।', 'Item deleted successfully.'));
        } catch (err) {
          const apiErr = err as Error & { code?: string; dependencies?: { label: string; count: number }[] };
          if (apiErr.code === 'HAS_DEPENDENCIES') {
            setCriticalConfirm({
              title: t(`নির্ভরশীল ডেটা রয়েছে — "${label}"`, `Force Delete "${label}"?`),
              description: t(
                'নিচের রেকর্ডগুলো এই আইটেমের সাথে যুক্ত। স্থায়ীভাবে মুছতে আপনার অ্যাডমিন পাসওয়ার্ড নিশ্চিত করুন।',
                'Linked records were found below. Enter your administrator password to permanently force-delete.'
              ),
              confirmLabel: t('স্থায়ীভাবে মুছুন', 'Force Delete'),
              dangerTone: 'danger',
              requireReauth: true,
              dependencies: apiErr.dependencies || [],
              secondaryActionLabel: t('নিরাপদে আর্কাইভ করুন', 'Archive Safely'),
              onSecondaryAction: archiveCall,
              onConfirm: async () => {
                await deleteCall(true);
                showToast(t('স্থায়ীভাবে মুছে ফেলা হয়েছে।', 'Force-deleted permanently.'));
              }
            });
            throw new Error(apiErr.message);
          }
          throw err;
        }
      }
    });
  };

  const handleDropReorder = async (
    type: 'boards' | 'mediums' | 'classes' | 'subjects' | 'topics',
    targetId: string
  ) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      return;
    }
    const moveIds = <T extends { id: string }>(arr: T[]) => {
      const copy = [...arr];
      const fromIdx = copy.findIndex(i => i.id === draggedId);
      const toIdx = copy.findIndex(i => i.id === targetId);
      if (fromIdx === -1 || toIdx === -1) return null;
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return copy.map(i => i.id);
    };

    setDraggedId(null);
    try {
      if (type === 'boards') {
        const ids = moveIds(boards);
        if (ids) setBoards(await api.reorderBoards(ids));
      } else if (type === 'mediums') {
        const ids = moveIds(mediums);
        if (ids) setMediums(await api.reorderMediums(ids));
      } else if (type === 'classes') {
        const ids = moveIds(classes);
        if (ids) setClasses(await api.reorderClasses(ids));
      } else if (type === 'subjects') {
        const ids = moveIds(subjects);
        if (ids) setSubjects(await api.reorderSubjects(ids));
      } else if (type === 'topics') {
        const ids = moveIds(topics);
        if (ids) setTopics(await api.reorderTopics(ids));
      }
      showToast(t('ক্রম আপডেট হয়েছে।', 'Display order updated.'));
    } catch (err) {
      console.error('Drop reorder failed', err);
    }
  };

  const handleReorder = async (
    type: 'boards' | 'mediums' | 'classes' | 'subjects' | 'topics',
    idx: number,
    dir: 'up' | 'down'
  ) => {
    const targetIdx = dir === 'up' ? idx - 1 : idx + 1;
    try {
      if (type === 'boards') {
        if (targetIdx < 0 || targetIdx >= boards.length) return;
        const copy = [...boards];
        [copy[idx], copy[targetIdx]] = [copy[targetIdx], copy[idx]];
        setBoards(await api.reorderBoards(copy.map(i => i.id)));
      } else if (type === 'mediums') {
        if (targetIdx < 0 || targetIdx >= mediums.length) return;
        const copy = [...mediums];
        [copy[idx], copy[targetIdx]] = [copy[targetIdx], copy[idx]];
        setMediums(await api.reorderMediums(copy.map(i => i.id)));
      } else if (type === 'classes') {
        if (targetIdx < 0 || targetIdx >= classes.length) return;
        const copy = [...classes];
        [copy[idx], copy[targetIdx]] = [copy[targetIdx], copy[idx]];
        setClasses(await api.reorderClasses(copy.map(i => i.id)));
      } else if (type === 'subjects') {
        if (targetIdx < 0 || targetIdx >= subjects.length) return;
        const copy = [...subjects];
        [copy[idx], copy[targetIdx]] = [copy[targetIdx], copy[idx]];
        setSubjects(await api.reorderSubjects(copy.map(i => i.id)));
      } else if (type === 'topics') {
        if (targetIdx < 0 || targetIdx >= topics.length) return;
        const copy = [...topics];
        [copy[idx], copy[targetIdx]] = [copy[targetIdx], copy[idx]];
        setTopics(await api.reorderTopics(copy.map(i => i.id)));
      }
    } catch (err) {
      console.error('Reorder failed', err);
    }
  };

  const handleAddTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicChapterTitle.trim() || !topicTitle.trim()) return;
    try {
      const res = await api.saveTopic({
        ...(editingTopicId ? { id: editingTopicId } : {}),
        subjectId: topicSubjectId || subjects[0]?.id,
        chapterTitle: topicChapterTitle.trim(),
        chapterTitleBn: topicChapterTitleBn.trim() || topicChapterTitle.trim(),
        title: topicTitle.trim(),
        titleBn: topicTitleBn.trim() || topicTitle.trim(),
        moduleType: topicModuleType,
        difficulty: topicDifficulty,
        durationMinutes: parseInt(topicDuration, 10) || 45,
        order: topics.length + 1,
        active: true
      });
      setTopics(res);
      setEditingTopicId(null);
      setTopicTitle('');
      setTopicTitleBn('');
      showToast(editingTopicId ? t('টপিক আপডেট হয়েছে!', 'Topic updated!') : t('অধ্যায় ও টপিক যুক্ত হয়েছে!', 'Chapter / topic saved!'));
    } catch (err) {
      console.error(err);
    }
  };

  const canDragOrder = sortBy === 'order' && !searchQuery.trim() && statusFilter === 'all';

  const applyFilterAndSort = <
    T extends { id: string; name?: string; title?: string; nameBn?: string; titleBn?: string; code?: string; active?: boolean; archived?: boolean; order?: number }
  >(
    items: T[]
  ): T[] => {
    const q = searchQuery.trim().toLowerCase();
    return [...items]
      .filter(item => {
        if (statusFilter === 'active' && (item.active === false || item.archived)) return false;
        if (statusFilter === 'inactive' && (item.active !== false || item.archived)) return false;
        if (statusFilter === 'archived' && !item.archived) return false;
        if (statusFilter === 'all' && item.archived) return false;
        if (!q) return true;
        return (
          (item.name || '').toLowerCase().includes(q) ||
          (item.title || '').toLowerCase().includes(q) ||
          (item.nameBn || '').toLowerCase().includes(q) ||
          (item.titleBn || '').toLowerCase().includes(q) ||
          (item.code || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'name') {
          return (a.name || a.title || '').localeCompare(b.name || b.title || '');
        }
        return (a.order || 999) - (b.order || 999);
      });
  };

  const filteredBoards = applyFilterAndSort<Board>(boards);
  const filteredMediums = applyFilterAndSort<Medium>(mediums);
  const filteredClasses = applyFilterAndSort<ClassLevel>(classes);
  const filteredSubjects = applyFilterAndSort<Subject>(subjects);
  const filteredTopics = applyFilterAndSort<AcademicTopic>(topics);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-neutral-900 text-white text-xs font-bold shadow-xl border border-neutral-700 flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-[#FF9933]" />
          <span>{toastMsg}</span>
        </div>
      )}
      {/* Dynamic Academic Hierarchy Strip */}
      <div className="bg-neutral-900 text-white p-5 rounded-2xl border border-neutral-800 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderTree className="w-4 h-4 text-[#FF9933]" />
            <span className="text-xs font-black uppercase tracking-wider text-[#FF9933]">
              Dynamic Academic Hierarchy Engine
            </span>
          </div>
          <span className="text-[10px] text-neutral-400">Section 03 CMS Control</span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto text-[11px] font-bold py-1">
          <span className="bg-orange-500/20 text-[#FF9933] border border-orange-500/30 px-2.5 py-1 rounded-lg shrink-0">
            Program / Board
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
          <span className="bg-neutral-800 text-neutral-200 px-2.5 py-1 rounded-lg shrink-0">Medium</span>
          <ChevronRight className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
          <span className="bg-neutral-800 text-neutral-200 px-2.5 py-1 rounded-lg shrink-0">Class</span>
          <ChevronRight className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
          <span className="bg-neutral-800 text-neutral-200 px-2.5 py-1 rounded-lg shrink-0">Subject</span>
          <ChevronRight className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
          <span className="bg-neutral-800 text-neutral-200 px-2.5 py-1 rounded-lg shrink-0">Course</span>
          <ChevronRight className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
          <span className="bg-neutral-800 text-neutral-200 px-2.5 py-1 rounded-lg shrink-0">Chapter</span>
          <ChevronRight className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
          <span className="bg-neutral-800 text-neutral-200 px-2.5 py-1 rounded-lg shrink-0">Topic</span>
          <ChevronRight className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
          <span className="bg-neutral-800 text-neutral-200 px-2.5 py-1 rounded-lg shrink-0">Lesson</span>
          <ChevronRight className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
          <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2.5 py-1 rounded-lg shrink-0">
            Assessment
          </span>
        </div>
      </div>

      {/* Sub-tab Navigation */}
      <div className="flex gap-2 border-b border-neutral-200 pb-2 overflow-x-auto text-xs font-bold">
        {[
          { id: 'boards', labelBn: 'শিক্ষা বোর্ডসমূহ (Boards)', labelEn: 'Boards', icon: Globe },
          { id: 'mediums', labelBn: 'ভাষা মাধ্যম (Mediums)', labelEn: 'Mediums', icon: Layers },
          { id: 'classes', labelBn: 'ক্লাস স্তর (Classes)', labelEn: 'Classes', icon: GraduationCap },
          { id: 'subjects', labelBn: 'বিষয়সমূহ (Subjects)', labelEn: 'Subjects', icon: Atom },
          { id: 'chapters', labelBn: 'অধ্যায় ও সিলেবাস নোড', labelEn: 'Chapters & Topics', icon: BookOpen },
          { id: 'levels', labelBn: 'কঠিনতা ও প্রশ্ন ক্যাটাগরি', labelEn: 'Difficulty & Categories', icon: Filter }
        ].map(item => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => setSubTab(item.id as any)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl transition-all whitespace-nowrap ${
                subTab === item.id
                  ? 'bg-neutral-900 text-white font-extrabold shadow-xs'
                  : 'bg-neutral-100 text-neutral-600 hover:text-black'
              }`}
            >
              <Icon className="w-3.5 h-3.5 text-[#FF9933]" />
              <span>{t(item.labelBn, item.labelEn)}</span>
            </button>
          );
        })}
      </div>

      {/* Unified Search, Filter & Sort Toolbar */}
      {subTab !== 'levels' && (
        <div className="bg-white p-3.5 rounded-2xl border border-neutral-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
            {(['all', 'active', 'inactive', 'archived'] as const).map(st => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-xl capitalize transition-colors ${
                  statusFilter === st
                    ? st === 'archived'
                      ? 'bg-amber-600 text-white'
                      : 'bg-neutral-900 text-white'
                    : 'bg-neutral-100 text-neutral-600 hover:text-black'
                }`}
              >
                {st === 'all' ? t('সকল', 'All') : st === 'active' ? t('সক্রিয়', 'Active') : st === 'inactive' ? t('নিষ্ক্রিয়', 'Inactive') : t('আর্কাইভ', 'Archived')}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder={t('নাম বা কোড খুঁজুন...', 'Search name or code...')}
                className="pl-8 pr-3 py-1.5 rounded-xl border border-neutral-200 bg-neutral-50 text-xs w-48 sm:w-56"
              />
            </div>
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as 'order' | 'name')}
              className="px-3 py-1.5 rounded-xl border border-neutral-200 bg-neutral-50 text-xs font-bold text-neutral-700"
            >
              <option value="order">{t('ক্রম অনুসারে', 'Sort: Order')}</option>
              <option value="name">{t('নাম অনুসারে (A-Z)', 'Sort: Name')}</option>
            </select>
          </div>
        </div>
      )}

      {/* 1. BOARDS MANAGER */}
      {subTab === 'boards' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-neutral-900 flex items-center gap-2">
                {editingBoardId ? <Edit2 className="w-4 h-4 text-[#FF9933]" /> : <Plus className="w-4 h-4 text-[#FF9933]" />}
                <span>{editingBoardId ? t('বোর্ড সম্পাদনা করুন', 'Edit Educational Board') : t('নতুন বোর্ড যুক্ত করুন', 'Add New Educational Board')}</span>
              </h4>
              {editingBoardId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingBoardId(null);
                    setBoardCode('');
                    setBoardName('');
                    setBoardNameBn('');
                    setBoardDesc('');
                  }}
                  className="text-xs font-bold text-neutral-500 hover:text-black flex items-center gap-1"
                >
                  <XCircle className="w-3.5 h-3.5" /> Cancel
                </button>
              )}
            </div>
            <form onSubmit={handleAddBoard} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('বোর্ড কোড (e.g. CBSE, WBBSE) *', 'Board Code *')}
                </label>
                <input
                  type="text"
                  required
                  value={boardCode}
                  onChange={e => setBoardCode(e.target.value)}
                  placeholder="e.g. CBSE"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-bold uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('বোর্ডের পুরো নাম (English) *', 'Full Board Name (English) *')}
                </label>
                <input
                  type="text"
                  required
                  value={boardName}
                  onChange={e => setBoardName(e.target.value)}
                  placeholder="e.g. Central Board of Secondary Education"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('বোর্ডের নাম (বাংলা)', 'Board Name (Bengali)')}
                </label>
                <input
                  type="text"
                  value={boardNameBn}
                  onChange={e => setBoardNameBn(e.target.value)}
                  placeholder="e.g. সিবিএসই বোর্ড"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('বিবরণ', 'Description')}
                </label>
                <textarea
                  rows={2}
                  value={boardDesc}
                  onChange={e => setBoardDesc(e.target.value)}
                  placeholder="Curriculum details..."
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-[#FF9933] text-black font-extrabold text-xs rounded-xl hover:bg-[#ffaa55]"
              >
                {t('বোর্ড সংরক্ষণ করুন', 'Create Board')}
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <h4 className="text-sm font-bold text-neutral-900 flex items-center justify-between">
              <span>{t('শিক্ষা বোর্ডসমূহ', 'Educational Boards')} ({filteredBoards.length})</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredBoards.map((b, idx) => (
                <div
                  key={b.id}
                  draggable={canDragOrder}
                  onDragStart={() => setDraggedId(b.id)}
                  onDragOver={e => { if (canDragOrder) e.preventDefault(); }}
                  onDrop={() => { if (canDragOrder) handleDropReorder('boards', b.id); }}
                  onDragEnd={() => setDraggedId(null)}
                  className={`p-4 bg-white rounded-2xl border border-neutral-200 shadow-xs flex flex-col justify-between gap-3 ${draggedId === b.id ? 'opacity-50 ring-2 ring-[#FF9933]' : ''}`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-1.5">
                        {canDragOrder && <GripVertical className="w-3.5 h-3.5 text-neutral-400 cursor-grab" />}
                        <span className="text-xs font-mono font-black text-[#FF9933] bg-orange-50 px-2 py-0.5 rounded">
                          {b.code}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleReorder('boards', idx, 'up')}
                          disabled={idx === 0 || !canDragOrder}
                          className="p-1 text-neutral-400 hover:text-black disabled:opacity-30"
                          title="Move Up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleReorder('boards', idx, 'down')}
                          disabled={idx === filteredBoards.length - 1 || !canDragOrder}
                          className="p-1 text-neutral-400 hover:text-black disabled:opacity-30"
                          title="Move Down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBoardId(b.id);
                            setBoardCode(b.code);
                            setBoardName(b.name);
                            setBoardNameBn(b.nameBn || '');
                            setBoardDesc(b.description || '');
                          }}
                          className="text-neutral-500 hover:text-black p-1"
                          title="Edit Board"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleArchiveToggle('boards', b.id)}
                          className={`p-1 rounded ${b.archived ? 'text-amber-600 bg-amber-50' : 'text-neutral-400 hover:text-amber-600'}`}
                          title={b.archived ? 'Restore Board' : 'Archive Board'}
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => requestSafeDelete('boards', b.id, b.name)}
                          className="text-neutral-400 hover:text-red-500 p-1"
                          title="Delete board"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <h5 className="text-xs font-bold text-neutral-900">{b.name}</h5>
                    <p className="text-[11px] text-neutral-500">{b.nameBn}</p>
                    {b.description && (
                      <p className="text-[10px] text-neutral-400 mt-1">{b.description}</p>
                    )}
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-neutral-100">
                    <span className={`text-[10px] font-bold ${b.archived ? 'text-amber-600' : b.active !== false ? 'text-emerald-600' : 'text-neutral-500'}`}>
                      {b.archived ? 'Archived' : b.active !== false ? 'Active (Visible)' : 'Inactive (Hidden)'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleActive('boards', b.id)}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                        b.active !== false
                          ? 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                          : 'bg-emerald-600 text-white hover:bg-emerald-700'
                      }`}
                    >
                      {b.active !== false ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. MEDIUMS MANAGER */}
      {subTab === 'mediums' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-neutral-900 flex items-center gap-2">
                {editingMediumId ? <Edit2 className="w-4 h-4 text-[#FF9933]" /> : <Plus className="w-4 h-4 text-[#FF9933]" />}
                <span>{editingMediumId ? t('মাধ্যম সম্পাদনা', 'Edit Medium') : t('নতুন মাধ্যম যুক্ত করুন', 'Add Medium')}</span>
              </h4>
              {editingMediumId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingMediumId(null);
                    setMedCode('');
                    setMedName('');
                    setMedNameBn('');
                  }}
                  className="text-xs font-bold text-neutral-500 hover:text-black flex items-center gap-1"
                >
                  <XCircle className="w-3.5 h-3.5" /> Cancel
                </button>
              )}
            </div>
            <form onSubmit={handleAddMedium} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('মাধ্যম কোড (e.g. BN, EN) *', 'Medium Code *')}
                </label>
                <input
                  type="text"
                  required
                  value={medCode}
                  onChange={e => setMedCode(e.target.value)}
                  placeholder="e.g. BN"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-bold uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('মাধ্যমের নাম (English) *', 'Medium Name (English) *')}
                </label>
                <input
                  type="text"
                  required
                  value={medName}
                  onChange={e => setMedName(e.target.value)}
                  placeholder="Bengali Medium"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('মাধ্যমের নাম (বাংলা)', 'Medium Name (Bengali)')}
                </label>
                <input
                  type="text"
                  value={medNameBn}
                  onChange={e => setMedNameBn(e.target.value)}
                  placeholder="বাংলা মাধ্যম"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-[#FF9933] text-black font-extrabold text-xs rounded-xl hover:bg-[#ffaa55]"
              >
                {editingMediumId ? t('মাধ্যম আপডেট করুন', 'Update Medium') : t('মাধ্যম যুক্ত করুন', 'Add Medium')}
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <h4 className="text-sm font-bold text-neutral-900">
              {t('ভাষা মাধ্যমসমূহ', 'Configured Mediums')} ({filteredMediums.length})
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {filteredMediums.map((m, idx) => (
                <div
                  key={m.id}
                  draggable={canDragOrder}
                  onDragStart={() => setDraggedId(m.id)}
                  onDragOver={e => { if (canDragOrder) e.preventDefault(); }}
                  onDrop={() => { if (canDragOrder) handleDropReorder('mediums', m.id); }}
                  onDragEnd={() => setDraggedId(null)}
                  className={`p-4 bg-white rounded-2xl border border-neutral-200 shadow-xs space-y-2 ${draggedId === m.id ? 'opacity-50 ring-2 ring-[#FF9933]' : ''}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="min-w-0">
                      <span className="text-xs font-mono font-bold text-[#FF9933]">{m.code}</span>
                      <h5 className="text-xs font-bold text-neutral-900 mt-0.5 truncate">{m.name}</h5>
                      <p className="text-[11px] text-neutral-500 truncate">{m.nameBn}</p>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        onClick={() => handleReorder('mediums', idx, 'up')}
                        disabled={idx === 0 || !canDragOrder}
                        className="p-1 text-neutral-400 hover:text-black disabled:opacity-30"
                        title="Move Up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleReorder('mediums', idx, 'down')}
                        disabled={idx === filteredMediums.length - 1 || !canDragOrder}
                        className="p-1 text-neutral-400 hover:text-black disabled:opacity-30"
                        title="Move Down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMediumId(m.id);
                          setMedCode(m.code);
                          setMedName(m.name);
                          setMedNameBn(m.nameBn || '');
                        }}
                        className="p-1 text-neutral-500 hover:text-black"
                        title="Edit"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleArchiveToggle('mediums', m.id)}
                        className={`p-1 rounded ${m.archived ? 'text-amber-600 bg-amber-50' : 'text-neutral-400 hover:text-amber-600'}`}
                        title={m.archived ? 'Restore' : 'Archive'}
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => requestSafeDelete('mediums', m.id, m.name)}
                        className="text-neutral-400 hover:text-red-500 p-1"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-neutral-100">
                    <span className={`text-[10px] font-bold ${m.archived ? 'text-amber-600' : m.active !== false ? 'text-emerald-600' : 'text-neutral-500'}`}>
                      {m.archived ? 'Archived' : m.active !== false ? 'Active' : 'Hidden'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleActive('mediums', m.id)}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        m.active !== false
                          ? 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                          : 'bg-emerald-600 text-white hover:bg-emerald-700'
                      }`}
                    >
                      {m.active !== false ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. CLASSES MANAGER */}
      {subTab === 'classes' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-neutral-900 flex items-center gap-2">
                {editingClassId ? <Edit2 className="w-4 h-4 text-[#FF9933]" /> : <Plus className="w-4 h-4 text-[#FF9933]" />}
                <span>{editingClassId ? t('ক্লাস সম্পাদনা করুন', 'Edit Class Level') : t('নতুন ক্লাস স্তর যুক্ত করুন', 'Add Class Level')}</span>
              </h4>
              {editingClassId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingClassId(null);
                    setClsCode('');
                    setClsName('');
                    setClsNameBn('');
                  }}
                  className="text-xs font-bold text-neutral-500 hover:text-black flex items-center gap-1"
                >
                  <XCircle className="w-3.5 h-3.5" /> Cancel
                </button>
              )}
            </div>
            <form onSubmit={handleAddClass} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('শিক্ষা বোর্ড নির্বাচন করুন *', 'Select Board *')}
                </label>
                <select
                  value={clsBoardId}
                  onChange={e => setClsBoardId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs bg-white"
                >
                  {boards.map(b => (
                    <option key={b.id} value={b.id}>
                      {b.code} — {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('ক্লাস কোড (e.g. 9, 10, 11)', 'Class Code')}
                </label>
                <input
                  type="text"
                  value={clsCode}
                  onChange={e => setClsCode(e.target.value)}
                  placeholder="10"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('ক্লাসের নাম (English) *', 'Class Name (English) *')}
                </label>
                <input
                  type="text"
                  required
                  value={clsName}
                  onChange={e => setClsName(e.target.value)}
                  placeholder="Class 10 (Madhyamik)"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('ক্লাসের নাম (বাংলা)', 'Class Name (Bengali)')}
                </label>
                <input
                  type="text"
                  value={clsNameBn}
                  onChange={e => setClsNameBn(e.target.value)}
                  placeholder="দশম শ্রেণী (মাধ্যমিক)"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-[#FF9933] text-black font-extrabold text-xs rounded-xl hover:bg-[#ffaa55]"
              >
                {editingClassId ? t('ক্লাস আপডেট করুন', 'Update Class Level') : t('ক্লাস সংরক্ষণ করুন', 'Save Class Level')}
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <h4 className="text-sm font-bold text-neutral-900">
              {t('সকল ক্লাস স্তরসমূহ', 'Configured Classes')} ({filteredClasses.length})
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredClasses.map((c, idx) => {
                const b = boards.find(boardItem => boardItem.id === c.boardId);
                return (
                  <div
                    key={c.id}
                    draggable={canDragOrder}
                    onDragStart={() => setDraggedId(c.id)}
                    onDragOver={e => { if (canDragOrder) e.preventDefault(); }}
                    onDrop={() => { if (canDragOrder) handleDropReorder('classes', c.id); }}
                    onDragEnd={() => setDraggedId(null)}
                    className={`p-4 bg-white rounded-2xl border border-neutral-200 shadow-xs space-y-2 ${draggedId === c.id ? 'opacity-50 ring-2 ring-[#FF9933]' : ''}`}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-mono font-bold text-neutral-500 bg-neutral-100 px-2 py-0.5 rounded">
                          {b?.code || 'BOARD'} · {c.code}
                        </span>
                        <h5 className="text-xs font-bold text-neutral-900 mt-1">{c.name}</h5>
                        <p className="text-[11px] text-neutral-500">{c.nameBn}</p>
                      </div>
                      <div className="flex items-center gap-0.5">
                        <button
                          onClick={() => handleReorder('classes', idx, 'up')}
                          disabled={idx === 0 || !canDragOrder}
                          className="p-1 text-neutral-400 hover:text-black disabled:opacity-30"
                          title="Move Up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleReorder('classes', idx, 'down')}
                          disabled={idx === filteredClasses.length - 1 || !canDragOrder}
                          className="p-1 text-neutral-400 hover:text-black disabled:opacity-30"
                          title="Move Down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingClassId(c.id);
                            setClsCode(c.code || '');
                            setClsName(c.name);
                            setClsNameBn(c.nameBn || '');
                            setClsBoardId(c.boardId || '');
                          }}
                          className="p-1 text-neutral-500 hover:text-black"
                          title="Edit"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleArchiveToggle('classes', c.id)}
                          className={`p-1 rounded ${c.archived ? 'text-amber-600 bg-amber-50' : 'text-neutral-400 hover:text-amber-600'}`}
                          title={c.archived ? 'Restore' : 'Archive'}
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => requestSafeDelete('classes', c.id, c.name)}
                          className="text-neutral-400 hover:text-red-500 p-1"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-neutral-100">
                      <span className={`text-[10px] font-bold ${c.archived ? 'text-amber-600' : c.active !== false ? 'text-emerald-600' : 'text-neutral-500'}`}>
                        {c.archived ? 'Archived' : c.active !== false ? 'Active (Visible)' : 'Inactive (Hidden)'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleActive('classes', c.id)}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          c.active !== false
                            ? 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                            : 'bg-emerald-600 text-white hover:bg-emerald-700'
                        }`}
                      >
                        {c.active !== false ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 4. SUBJECTS MANAGER */}
      {subTab === 'subjects' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-neutral-900 flex items-center gap-2">
                {editingSubjectId ? <Edit2 className="w-4 h-4 text-[#FF9933]" /> : <Plus className="w-4 h-4 text-[#FF9933]" />}
                <span>{editingSubjectId ? t('বিষয় সম্পাদনা করুন', 'Edit Academic Subject') : t('নতুন বিষয় যুক্ত করুন', 'Add Academic Subject')}</span>
              </h4>
              {editingSubjectId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingSubjectId(null);
                    setSubCode('');
                    setSubName('');
                    setSubNameBn('');
                    setSubDesc('');
                    setSubActive(false);
                  }}
                  className="text-xs font-bold text-neutral-500 hover:text-black flex items-center gap-1"
                >
                  <XCircle className="w-3.5 h-3.5" /> Cancel
                </button>
              )}
            </div>
            <form onSubmit={handleAddSubject} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('বিষয় কোড (e.g. PHY, MATH) *', 'Subject Code *')}
                </label>
                <input
                  type="text"
                  required
                  value={subCode}
                  onChange={e => setSubCode(e.target.value)}
                  placeholder="e.g. PHY"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-bold uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('বিষয়ের নাম (English) *', 'Subject Name (English) *')}
                </label>
                <input
                  type="text"
                  required
                  value={subName}
                  onChange={e => setSubName(e.target.value)}
                  placeholder="Physics / Physical Science"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('বিষয়ের নাম (বাংলা)', 'Subject Name (Bengali)')}
                </label>
                <input
                  type="text"
                  value={subNameBn}
                  onChange={e => setSubNameBn(e.target.value)}
                  placeholder="পদার্থবিজ্ঞান / ভৌতবিজ্ঞান"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('বিবরণ ও কভার করা অধ্যায়', 'Description')}
                </label>
                <textarea
                  rows={2}
                  value={subDesc}
                  onChange={e => setSubDesc(e.target.value)}
                  placeholder="Mechanics, Optics, Electrodynamics..."
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={subActive}
                  onChange={e => setSubActive(e.target.checked)}
                  className="rounded border-neutral-300 text-[#FF9933] focus:ring-[#FF9933]"
                />
                <span>{t('এখনই শিক্ষার্থীদের জন্য সক্রিয় করুন', 'Activate immediately (visible to students)')}</span>
              </label>
              <button
                type="submit"
                className="w-full py-2.5 bg-[#FF9933] text-black font-extrabold text-xs rounded-xl hover:bg-[#ffaa55]"
              >
                {editingSubjectId ? t('বিষয় আপডেট করুন', 'Update Subject') : t('বিষয় সংরক্ষণ করুন', 'Create Subject')}
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-neutral-900">
                {t('বিদ্যমান ও ভবিষ্যৎ বিষয়সমূহ', 'Configured & Future Subjects')} ({filteredSubjects.length})
              </h4>
              <span className="text-[11px] text-neutral-500">
                Inactive subjects remain hidden from student/public endpoints until activated
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredSubjects.map((s, idx) => (
                <div
                  key={s.id}
                  draggable={canDragOrder}
                  onDragStart={() => setDraggedId(s.id)}
                  onDragOver={e => { if (canDragOrder) e.preventDefault(); }}
                  onDrop={() => { if (canDragOrder) handleDropReorder('subjects', s.id); }}
                  onDragEnd={() => setDraggedId(null)}
                  className={`p-4 rounded-2xl border shadow-xs flex flex-col justify-between gap-2 ${
                    draggedId === s.id ? 'opacity-50 ring-2 ring-[#FF9933]' : ''
                  } ${
                    s.archived
                      ? 'bg-amber-50/40 border-amber-200'
                      : s.active !== false
                      ? 'bg-white border-neutral-200'
                      : 'bg-neutral-50 border-dashed border-neutral-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-mono font-bold text-[#FF9933] bg-orange-50 px-2 py-0.5 rounded">
                        {s.code}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          s.archived
                            ? 'bg-amber-100 text-amber-800'
                            : s.active !== false
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-neutral-200 text-neutral-700'
                        }`}
                      >
                        {s.archived ? 'Archived' : s.active !== false ? 'Active' : 'Inactive (Hidden)'}
                      </span>
                    </div>
                    <div className="flex items-center gap-0.5">
                      <button
                        onClick={() => handleReorder('subjects', idx, 'up')}
                        disabled={idx === 0 || !canDragOrder}
                        className="p-1 text-neutral-400 hover:text-black disabled:opacity-30"
                        title="Move Up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleReorder('subjects', idx, 'down')}
                        disabled={idx === filteredSubjects.length - 1 || !canDragOrder}
                        className="p-1 text-neutral-400 hover:text-black disabled:opacity-30"
                        title="Move Down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSubjectId(s.id);
                          setSubCode(s.code);
                          setSubName(s.name);
                          setSubNameBn(s.nameBn || '');
                          setSubDesc(s.description || '');
                          setSubActive(s.active !== false);
                        }}
                        className="p-1 text-neutral-500 hover:text-black"
                        title="Edit Subject"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleArchiveToggle('subjects', s.id)}
                        className={`p-1 rounded ${s.archived ? 'text-amber-600 bg-amber-50' : 'text-neutral-400 hover:text-amber-600'}`}
                        title={s.archived ? 'Restore Subject' : 'Archive Subject'}
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => requestSafeDelete('subjects', s.id, s.name)}
                        className="text-neutral-400 hover:text-red-500 p-1"
                        title="Delete Subject"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-neutral-900">{s.name}</h5>
                    <p className="text-[11px] text-neutral-500">{s.nameBn}</p>
                    {s.description && (
                      <p className="text-[10px] text-neutral-400 mt-1 line-clamp-2">{s.description}</p>
                    )}
                  </div>
                  <div className="pt-1 border-t border-neutral-100 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => handleToggleActive('subjects', s.id)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-colors ${
                        s.active !== false
                          ? 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                          : 'bg-[#FF9933] text-black hover:bg-[#ffaa55]'
                      }`}
                    >
                      {s.active !== false ? t('নিষ্ক্রিয় করুন', 'Deactivate') : t('সক্রিয় করুন', 'Activate Subject')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 5. CHAPTERS & TOPICS */}
      {subTab === 'chapters' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-neutral-900 flex items-center gap-2">
                {editingTopicId ? <Edit2 className="w-4 h-4 text-[#FF9933]" /> : <Plus className="w-4 h-4 text-[#FF9933]" />}
                <span>{editingTopicId ? t('অধ্যায় / টপিক সম্পাদনা', 'Edit Chapter / Topic Node') : t('নতুন অধ্যায় / টপিক যোগ করুন', 'Add Chapter / Topic Node')}</span>
              </h4>
              {editingTopicId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingTopicId(null);
                    setTopicChapterTitle('');
                    setTopicChapterTitleBn('');
                    setTopicTitle('');
                    setTopicTitleBn('');
                  }}
                  className="text-xs font-bold text-neutral-500 hover:text-black flex items-center gap-1"
                >
                  <XCircle className="w-3.5 h-3.5" /> Cancel
                </button>
              )}
            </div>
            <form onSubmit={handleAddTopic} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  {t('বিষয় (Subject)', 'Subject')}
                </label>
                <select
                  value={topicSubjectId}
                  onChange={e => setTopicSubjectId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white"
                >
                  {(subjects.length > 0 ? subjects : [{ id: 'sub-phy', code: 'PHY', name: 'Physics' } as Subject]).map(s => (
                    <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  {t('অধ্যায়ের নাম (English) *', 'Chapter Name (English) *')}
                </label>
                <input
                  type="text"
                  required
                  value={topicChapterTitle}
                  onChange={e => setTopicChapterTitle(e.target.value)}
                  placeholder="e.g. Current Electricity"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  {t('অধ্যায়ের নাম (বাংলা)', 'Chapter Name (Bengali)')}
                </label>
                <input
                  type="text"
                  value={topicChapterTitleBn}
                  onChange={e => setTopicChapterTitleBn(e.target.value)}
                  placeholder="চলতড়িৎ"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  {t('টপিক / মডিউল শিরোনাম (English) *', 'Topic / Module Title (EN) *')}
                </label>
                <input
                  type="text"
                  required
                  value={topicTitle}
                  onChange={e => setTopicTitle(e.target.value)}
                  placeholder="e.g. Kirchhoff's Laws & Wheatstone Bridge"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">
                  {t('টপিক শিরোনাম (বাংলা)', 'Topic Title (Bengali)')}
                </label>
                <input
                  type="text"
                  value={topicTitleBn}
                  onChange={e => setTopicTitleBn(e.target.value)}
                  placeholder="কির্চফের সূত্র ও হুইটস্টোন ব্রিজ"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Type</label>
                  <select
                    value={topicModuleType}
                    onChange={e => setTopicModuleType(e.target.value as 'chapter' | 'topic' | 'module' | 'assessment')}
                    className="w-full px-2 py-2 rounded-xl border border-neutral-300 bg-white"
                  >
                    <option value="chapter">Chapter</option>
                    <option value="topic">Topic</option>
                    <option value="module">Module</option>
                    <option value="assessment">Assessment</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Level</label>
                  <select
                    value={topicDifficulty}
                    onChange={e => setTopicDifficulty(e.target.value as 'easy' | 'medium' | 'hard')}
                    className="w-full px-2 py-2 rounded-xl border border-neutral-300 bg-white"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Mins</label>
                  <input
                    type="number"
                    value={topicDuration}
                    onChange={e => setTopicDuration(e.target.value)}
                    className="w-full px-2 py-2 rounded-xl border border-neutral-300"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-[#FF9933] text-black font-extrabold text-xs rounded-xl hover:bg-[#ffaa55]"
              >
                {editingTopicId ? t('সিলেবাস নোড আপডেট করুন', 'Update Syllabus Node') : t('সিলেবাস নোড সংরক্ষণ করুন', 'Save Syllabus Node')}
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-neutral-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-neutral-900">
                  {t('পাঠ্যসূচী অধ্যায় ও টপিক', 'Configured Chapters & Topic Nodes')} ({filteredTopics.length})
                </h4>
                <p className="text-xs text-neutral-500">
                  {t('কোর্স ও অধ্যায়ের অধীনে সমস্ত টপিক এবং মডিউল ক্রম অনুসারে সাজান।', 'Drag or reorder dynamic chapter & topic nodes synced with backend API.')}
                </p>
              </div>
            </div>

            {filteredTopics.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-neutral-300 rounded-2xl text-xs text-neutral-500">
                {t('কোনো অধ্যায় বা টপিক পাওয়া যায়নি।', 'No matching topics found.')}
              </div>
            ) : (
              <div className="divide-y divide-neutral-100 text-xs">
                {filteredTopics.map((item, idx) => {
                  const subj = subjects.find(s => s.id === item.subjectId);
                  return (
                    <div
                      key={item.id}
                      draggable={canDragOrder}
                      onDragStart={() => setDraggedId(item.id)}
                      onDragOver={e => { if (canDragOrder) e.preventDefault(); }}
                      onDrop={() => { if (canDragOrder) handleDropReorder('topics', item.id); }}
                      onDragEnd={() => setDraggedId(null)}
                      className={`py-3 flex items-center justify-between gap-3 ${draggedId === item.id ? 'opacity-50 bg-orange-50/40' : ''}`}
                    >
                      <div className="min-w-0 flex items-start gap-2">
                        {canDragOrder && <GripVertical className="w-3.5 h-3.5 text-neutral-400 mt-1 cursor-grab shrink-0" />}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] font-mono font-bold uppercase text-[#FF9933] bg-orange-50 px-2 py-0.5 rounded">
                              {item.moduleType}
                            </span>
                            <span className="text-[10px] font-bold text-neutral-500 bg-neutral-100 px-2 py-0.5 rounded">
                              {subj?.code || 'PHY'} · {item.chapterTitleBn || item.chapterTitle}
                            </span>
                            {item.difficulty && (
                              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded capitalize">
                                {item.difficulty}
                              </span>
                            )}
                            {item.archived && (
                              <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                                Archived
                              </span>
                            )}
                          </div>
                          <h5 className="font-bold text-neutral-900 mt-1 truncate">
                            {item.titleBn || item.title}
                          </h5>
                          {item.titleBn && item.titleBn !== item.title && (
                            <p className="text-[11px] text-neutral-500 truncate">{item.title} · {item.durationMinutes || 45} mins</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => handleReorder('topics', idx, 'up')}
                          disabled={idx === 0 || !canDragOrder}
                          className="p-1 text-neutral-400 hover:text-black disabled:opacity-30"
                          title="Move Up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleReorder('topics', idx, 'down')}
                          disabled={idx === filteredTopics.length - 1 || !canDragOrder}
                          className="p-1 text-neutral-400 hover:text-black disabled:opacity-30"
                          title="Move Down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTopicId(item.id);
                            setTopicSubjectId(item.subjectId || subjects[0]?.id || 'sub-phy');
                            setTopicChapterTitle(item.chapterTitle);
                            setTopicChapterTitleBn(item.chapterTitleBn || '');
                            setTopicTitle(item.title);
                            setTopicTitleBn(item.titleBn || '');
                            setTopicModuleType(item.moduleType || 'chapter');
                            setTopicDifficulty(item.difficulty || 'medium');
                            setTopicDuration(String(item.durationMinutes || 45));
                          }}
                          className="p-1 text-neutral-500 hover:text-black"
                          title="Edit Topic"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleArchiveToggle('topics', item.id)}
                          className={`p-1 rounded ${item.archived ? 'text-amber-600 bg-amber-50' : 'text-neutral-400 hover:text-amber-600'}`}
                          title={item.archived ? 'Restore Topic' : 'Archive Topic'}
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => requestSafeDelete('topics', item.id, item.title)}
                          className="p-1 text-neutral-400 hover:text-red-500"
                          title="Delete Topic"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. DIFFICULTY & CATEGORIES (LIVE CALCULATED METRICS) */}
      {subTab === 'levels' && (() => {
        const allQuestions = exams.flatMap(ex => ex.questions || []);
        const easyTopics = topics.filter(tp => tp.difficulty === 'easy').length;
        const medTopics = topics.filter(tp => tp.difficulty === 'medium').length;
        const hardTopics = topics.filter(tp => tp.difficulty === 'hard').length;
        const easyQs = allQuestions.filter(q => q.difficulty === 'easy').length;
        const medQs = allQuestions.filter(q => q.difficulty === 'medium').length;
        const hardQs = allQuestions.filter(q => q.difficulty === 'hard').length;

        const qTypesCount = {
          mcq: allQuestions.filter(q => q.type === 'mcq').length,
          multiple_select: allQuestions.filter(q => q.type === 'multiple_select').length,
          numerical: allQuestions.filter(q => q.type === 'numerical').length,
          true_false: allQuestions.filter(q => q.type === 'true_false').length,
          short_answer: allQuestions.filter(q => q.type === 'short_answer').length
        };

        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-xs space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-neutral-900">{t('কঠিনতা স্তর বিশ্লেষণ (Live)', 'Difficulty Distribution (Live)')}</h4>
                <span className="font-mono text-[11px] text-neutral-500 tabular-nums">
                  {topics.length} Topics · {allQuestions.length} Questions
                </span>
              </div>
              <div className="space-y-2">
                <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-emerald-700">Easy (সহজ)</span>
                    <p className="text-[11px] text-neutral-500">Formula recall & direct definitions</p>
                  </div>
                  <div className="text-right font-mono text-[11px] tabular-nums">
                    <p className="font-bold text-neutral-900">{easyQs} Questions</p>
                    <p className="text-neutral-500">{easyTopics} Topics</p>
                  </div>
                </div>
                <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-amber-700">Medium (মধ্যম)</span>
                    <p className="text-[11px] text-neutral-500">Multi-step numerical problem solving</p>
                  </div>
                  <div className="text-right font-mono text-[11px] tabular-nums">
                    <p className="font-bold text-neutral-900">{medQs} Questions</p>
                    <p className="text-neutral-500">{medTopics} Topics</p>
                  </div>
                </div>
                <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-red-700">Hard (কঠিন)</span>
                    <p className="text-[11px] text-neutral-500">JEE Advanced & Olympiad analytical logic</p>
                  </div>
                  <div className="text-right font-mono text-[11px] tabular-nums">
                    <p className="font-bold text-neutral-900">{hardQs} Questions</p>
                    <p className="text-neutral-500">{hardTopics} Topics</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-xs space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-neutral-900">{t('প্রশ্নপত্রের ধরনসমূহ (Live)', 'Question Types & Inventory (Live)')}</h4>
                <span className="font-mono text-[11px] text-neutral-500 tabular-nums">{exams.length} Exams</span>
              </div>
              <div className="space-y-2">
                {[
                  { label: 'Single Choice (MCQ)', desc: '4 options, single correct, negative marking support', count: qTypesCount.mcq },
                  { label: 'Multiple Select (MSQ)', desc: 'Multi-option JEE/WBJEE pattern scoring', count: qTypesCount.multiple_select },
                  { label: 'Numerical Value', desc: 'Integer/decimal input with tolerance check', count: qTypesCount.numerical },
                  { label: 'True / False & Short Answer', desc: 'Conceptual assertions & structured derivations', count: qTypesCount.true_false + qTypesCount.short_answer }
                ].map(qt => (
                  <div key={qt.label} className="p-3 bg-neutral-50 rounded-xl border border-neutral-200 flex items-center justify-between gap-3">
                    <div>
                      <span className="font-bold text-neutral-900">{qt.label}</span>
                      <p className="text-[11px] text-neutral-500">{qt.desc}</p>
                    </div>
                    <span className="font-mono text-xs font-black text-[#FF9933] tabular-nums shrink-0">{qt.count} Qs</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      })()}

      <CriticalConfirmModal
        config={criticalConfirm}
        lang={lang}
        onClose={() => setCriticalConfirm(null)}
      />
    </div>
  );
};
