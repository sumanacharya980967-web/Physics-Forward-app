import React, { useState, useEffect } from 'react';
import { Exam, Question, QuestionType, Program, Course, Subject } from '../../types';
import { api } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import {
  Plus,
  Trash2,
  Edit2,
  Copy,
  CheckCircle2,
  HelpCircle,
  Search,
  Archive,
  ArrowUp,
  ArrowDown,
  Layers,
  Database
} from 'lucide-react';
import { CriticalConfirmModal, CriticalConfirmConfig } from './CriticalConfirmModal';

interface ExamsTabProps {
  exams: Exam[];
  programs?: Program[];
  courses?: Course[];
  onRefreshData?: () => void;
}

export const ExamsTab: React.FC<ExamsTabProps> = ({
  exams = [],
  programs = [],
  courses = [],
  onRefreshData
}) => {
  const { t, lang } = useLanguage();
  const [viewMode, setViewMode] = useState<'builder' | 'question_bank'>('builder');
  const [selectedExam, setSelectedExam] = useState<Exam | null>(exams[0] || null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'upcoming' | 'completed' | 'archived'>('all');
  const [qDifficultyFilter, setQDifficultyFilter] = useState<'all' | 'easy' | 'medium' | 'hard'>('all');
  const [qBankSearch, setQBankSearch] = useState('');
  const [qBankTargetExamId, setQBankTargetExamId] = useState<string>(exams[0]?.id || '');

  const [showExamModal, setShowExamModal] = useState(false);
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [showQuestionModal, setShowQuestionModal] = useState(false);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);

  // Exam Form
  const [examTitle, setExamTitle] = useState('');
  const [examTitleBn, setExamTitleBn] = useState('');
  const [programId, setProgramId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [subject, setSubject] = useState('Physics');
  const [classLevel, setClassLevel] = useState('Class 10');
  const [board, setBoard] = useState('WBBSE / WBCHSE');
  const [durationMinutes, setDurationMinutes] = useState('30');
  const [totalMarks, setTotalMarks] = useState('25');
  const [passMarks, setPassMarks] = useState('10');
  const [negativeMarking, setNegativeMarking] = useState('0.25');
  const [maxAttempts, setMaxAttempts] = useState('3');
  const [randomizeQuestions, setRandomizeQuestions] = useState(false);
  const [examStatus, setExamStatus] = useState<'upcoming' | 'active' | 'completed'>('active');

  useEffect(() => {
    api.getSubjects().then(setSubjects).catch(console.warn);
  }, []);

  useEffect(() => {
    if (selectedExam) {
      const latest = exams.find(e => e.id === selectedExam.id);
      if (latest) setSelectedExam(latest);
    }
    if (!qBankTargetExamId && exams[0]?.id) {
      setQBankTargetExamId(exams[0].id);
    }
  }, [exams]);

  // Question Form supporting all 5 QuestionTypes
  const [qText, setQText] = useState('');
  const [qTextBn, setQTextBn] = useState('');
  const [qType, setQType] = useState<QuestionType>('mcq');
  const [qMarks, setQMarks] = useState('4');
  const [qDifficulty, setQDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [qTopic, setQTopic] = useState('Current Electricity');
  const [optA, setOptA] = useState('');
  const [optABn, setOptABn] = useState('');
  const [optB, setOptB] = useState('');
  const [optBBn, setOptBBn] = useState('');
  const [optC, setOptC] = useState('');
  const [optCBn, setOptCBn] = useState('');
  const [optD, setOptD] = useState('');
  const [optDBn, setOptDBn] = useState('');
  const [correctOpt, setCorrectOpt] = useState('opt-a');
  const [correctOptsMulti, setCorrectOptsMulti] = useState<string[]>(['opt-a']);
  const [numericalAns, setNumericalAns] = useState('0');
  const [numericalTolerance, setNumericalTolerance] = useState('0.05');
  const [trueFalseAns, setTrueFalseAns] = useState<boolean>(true);
  const [acceptableAnsText, setAcceptableAnsText] = useState('');
  const [explanationBn, setExplanationBn] = useState('');
  const [explanationEn, setExplanationEn] = useState('');

  const [criticalConfirm, setCriticalConfirm] = useState<CriticalConfirmConfig | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const filteredExams = exams.filter(e => {
    if (statusFilter === 'archived' && !e.archived) return false;
    if (statusFilter !== 'archived' && e.archived) return false;
    if (statusFilter !== 'all' && statusFilter !== 'archived' && e.status !== statusFilter) return false;
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (e.title || '').toLowerCase().includes(q) || (e.titleBn || '').toLowerCase().includes(q);
  });

  const openCreateExam = () => {
    setEditingExamId(null);
    setExamTitle('');
    setExamTitleBn('');
    setProgramId('');
    setCourseId('');
    setSubject('Physics');
    setClassLevel('Class 10');
    setBoard('WBBSE / WBCHSE');
    setDurationMinutes('30');
    setTotalMarks('25');
    setPassMarks('10');
    setNegativeMarking('0.25');
    setMaxAttempts('3');
    setRandomizeQuestions(false);
    setExamStatus('active');
    setShowExamModal(true);
  };

  const openEditExam = (ex: Exam) => {
    setEditingExamId(ex.id);
    setExamTitle(ex.title);
    setExamTitleBn(ex.titleBn || ex.title);
    setProgramId(ex.programId || '');
    setCourseId(ex.courseId || '');
    setSubject(ex.subject || 'Physics');
    setClassLevel(ex.classLevel || '');
    setBoard(ex.board || '');
    setDurationMinutes(String(ex.durationMinutes || 30));
    setTotalMarks(String(ex.totalMarks || 25));
    setPassMarks(String(ex.passMarks || Math.round((ex.totalMarks || 25) * 0.4)));
    setNegativeMarking(String(ex.negativeMarking ?? 0.25));
    setMaxAttempts(String(ex.maxAttempts ?? 3));
    setRandomizeQuestions(!!ex.randomizeQuestions);
    setExamStatus(ex.status || 'active');
    setShowExamModal(true);
  };

  const handleSaveExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examTitle) return;
    try {
      const marks = parseInt(totalMarks, 10) || 20;
      const existing = editingExamId ? exams.find(item => item.id === editingExamId) : undefined;
      const matchedCourse = courses.find(c => c.id === courseId);
      const resolvedProgramId = programId || matchedCourse?.programId || undefined;
      await api.saveExam({
        ...(editingExamId ? { id: editingExamId } : {}),
        title: examTitle,
        titleBn: examTitleBn || examTitle,
        programId: resolvedProgramId,
        courseId: courseId || undefined,
        subject,
        classLevel,
        board,
        durationMinutes: parseInt(durationMinutes, 10) || 30,
        totalMarks: marks,
        passMarks: parseInt(passMarks, 10) || Math.round(marks * 0.4),
        negativeMarking: parseFloat(negativeMarking) || 0,
        maxAttempts: parseInt(maxAttempts, 10) || 3,
        randomizeQuestions,
        status: examStatus,
        questions: existing?.questions || []
      });
      setShowExamModal(false);
      setEditingExamId(null);
      onRefreshData?.();
      showToast(editingExamId ? t('পরীক্ষার তথ্য আপডেট হয়েছে!', 'Exam updated successfully!') : t('পরীক্ষা সফলভাবে তৈরি হয়েছে!', 'Exam created successfully!'));
    } catch (err) {
      console.error(err);
    }
  };

  const handleDuplicateExam = async (id: string) => {
    try {
      await api.duplicateExam(id);
      onRefreshData?.();
      showToast(t('পরীক্ষা সফলভাবে ডুপ্লিকেট করা হয়েছে!', 'Exam duplicated successfully!'));
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleStatus = async (id: string) => {
    try {
      await api.toggleExamStatus(id);
      onRefreshData?.();
    } catch (err) {
      console.error(err);
    }
  };

  const handleArchiveExam = async (id: string) => {
    try {
      await api.archiveExam(id);
      onRefreshData?.();
      showToast(t('পরীক্ষা আর্কাইভ স্থিতি আপডেট হয়েছে।', 'Exam archive status updated.'));
    } catch (err) {
      console.error(err);
    }
  };

  const requestDeleteExam = (ex: Exam) => {
    setCriticalConfirm({
      title: t('পরীক্ষা মুছে ফেলুন', `Delete "${ex.title}"`),
      description: t(
        'আপনি কি এই পরীক্ষা এবং এর প্রশ্নপত্র মুছে ফেলতে চান? চাইলে নিরাপদে আর্কাইভ করতে পারেন।',
        'Deleting removes this exam and its question set. You can safely archive it instead.'
      ),
      confirmLabel: t('মুছে ফেলুন', 'Delete Exam'),
      secondaryActionLabel: t('আর্কাইভ করুন', 'Archive Instead'),
      onSecondaryAction: async () => {
        if (!ex.archived) await api.archiveExam(ex.id);
        onRefreshData?.();
        showToast(t('পরীক্ষা আর্কাইভ করা হয়েছে।', 'Exam archived.'));
      },
      onConfirm: async () => {
        await api.deleteExam(ex.id);
        if (selectedExam?.id === ex.id) setSelectedExam(null);
        onRefreshData?.();
        showToast(t('পরীক্ষাটি মুছে ফেলা হয়েছে।', 'Exam deleted.'));
      }
    });
  };

  const openCreateQuestion = () => {
    setEditingQuestionId(null);
    setQText('');
    setQTextBn('');
    setQType('mcq');
    setQMarks('4');
    setQDifficulty('medium');
    setQTopic('Current Electricity');
    setOptA('');
    setOptABn('');
    setOptB('');
    setOptBBn('');
    setOptC('');
    setOptCBn('');
    setOptD('');
    setOptDBn('');
    setCorrectOpt('opt-a');
    setCorrectOptsMulti(['opt-a']);
    setNumericalAns('0');
    setNumericalTolerance('0.05');
    setTrueFalseAns(true);
    setAcceptableAnsText('');
    setExplanationBn('');
    setExplanationEn('');
    setShowQuestionModal(true);
  };

  const openEditQuestion = (q: Question) => {
    setEditingQuestionId(q.id);
    setQText(q.questionText);
    setQTextBn(q.questionTextBn || '');
    setQType(q.type || 'mcq');
    setQMarks(String(q.marks || 4));
    setQDifficulty(q.difficulty || 'medium');
    setQTopic(q.topic || 'Physics');
    setOptA(q.options?.[0]?.text || '');
    setOptABn(q.options?.[0]?.textBn || '');
    setOptB(q.options?.[1]?.text || '');
    setOptBBn(q.options?.[1]?.textBn || '');
    setOptC(q.options?.[2]?.text || '');
    setOptCBn(q.options?.[2]?.textBn || '');
    setOptD(q.options?.[3]?.text || '');
    setOptDBn(q.options?.[3]?.textBn || '');
    setCorrectOpt(q.correctOptionId || 'opt-a');
    setCorrectOptsMulti(q.correctOptionIds || ['opt-a']);
    setNumericalAns(String(q.numericalAnswer ?? 0));
    setNumericalTolerance(String(q.tolerance ?? 0.05));
    setTrueFalseAns(q.trueFalseAnswer ?? true);
    setAcceptableAnsText((q.acceptableAnswers || []).join(', '));
    setExplanationBn(q.explanationBn || '');
    setExplanationEn(q.explanationEn || '');
    setShowQuestionModal(true);
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExam || !qText) return;
    try {
      const optionsNeeded = qType === 'mcq' || qType === 'multiple_select';
      const questionPayload: Question = {
        id: editingQuestionId || 'q-' + Date.now() + '-' + Math.floor(Math.random() * 100),
        examId: selectedExam.id,
        questionText: qText,
        questionTextBn: qTextBn || qText,
        type: qType,
        marks: parseInt(qMarks, 10) || 4,
        topic: qTopic,
        difficulty: qDifficulty,
        ...(optionsNeeded
          ? {
              options: [
                { id: 'opt-a', text: optA || optABn || 'Option A', textBn: optABn || optA || 'বিকল্প ক' },
                { id: 'opt-b', text: optB || optBBn || 'Option B', textBn: optBBn || optB || 'বিকল্প খ' },
                { id: 'opt-c', text: optC || optCBn || 'Option C', textBn: optCBn || optC || 'বিকল্প গ' },
                { id: 'opt-d', text: optD || optDBn || 'Option D', textBn: optDBn || optD || 'বিকল্প ঘ' }
              ],
              correctOptionId: qType === 'mcq' ? correctOpt : undefined,
              correctOptionIds: qType === 'multiple_select' ? correctOptsMulti : undefined
            }
          : {}),
        ...(qType === 'numerical'
          ? {
              numericalAnswer: parseFloat(numericalAns) || 0,
              tolerance: parseFloat(numericalTolerance) || 0.05
            }
          : {}),
        ...(qType === 'true_false' ? { trueFalseAnswer: trueFalseAns } : {}),
        ...(qType === 'short_answer'
          ? {
              acceptableAnswers: acceptableAnsText
                .split(',')
                .map(s => s.trim())
                .filter(Boolean)
            }
          : {}),
        explanationBn: explanationBn || 'সূত্রের সাহায্যে গণনা করলে সঠিক উত্তর পাওয়া যায়।',
        explanationEn: explanationEn || 'Calculated using standard formula.'
      };

      const prevQuestions = selectedExam.questions || [];
      const updatedQuestions = editingQuestionId
        ? prevQuestions.map(q => (q.id === editingQuestionId ? questionPayload : q))
        : [...prevQuestions, questionPayload];

      await api.saveExam({ ...selectedExam, questions: updatedQuestions });
      setSelectedExam({ ...selectedExam, questions: updatedQuestions });
      setShowQuestionModal(false);
      setEditingQuestionId(null);
      onRefreshData?.();
      showToast(editingQuestionId ? t('প্রশ্ন আপডেট হয়েছে!', 'Question updated!') : t('প্রশ্ন সফলভাবে যুক্ত হয়েছে!', 'Question added to exam!'));
    } catch (err) {
      console.error(err);
    }
  };

  const handleMoveQuestion = async (idx: number, dir: 'up' | 'down') => {
    if (!selectedExam) return;
    const targetIdx = dir === 'up' ? idx - 1 : idx + 1;
    const qs = [...(selectedExam.questions || [])];
    if (targetIdx < 0 || targetIdx >= qs.length) return;
    [qs[idx], qs[targetIdx]] = [qs[targetIdx], qs[idx]];
    try {
      await api.saveExam({ ...selectedExam, questions: qs });
      setSelectedExam({ ...selectedExam, questions: qs });
      onRefreshData?.();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteQuestion = async (qId: string) => {
    if (!selectedExam) return;
    try {
      const updatedQuestions = selectedExam.questions.filter(q => q.id !== qId);
      await api.saveExam({ ...selectedExam, questions: updatedQuestions });
      setSelectedExam({ ...selectedExam, questions: updatedQuestions });
      onRefreshData?.();
    } catch (err) {
      console.error(err);
    }
  };

  const handleImportQuestionToExam = async (sourceQ: Question) => {
    const target = exams.find(e => e.id === qBankTargetExamId);
    if (!target) return;
    const clonedQ: Question = {
      ...sourceQ,
      id: 'q-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      examId: target.id
    };
    try {
      await api.saveExam({ ...target, questions: [...(target.questions || []), clonedQ] });
      onRefreshData?.();
      showToast(t(`"${target.title}" পরীক্ষায় প্রশ্নটি যোগ করা হয়েছে!`, `Cloned question into "${target.title}"!`));
    } catch (err) {
      console.error(err);
    }
  };

  const allBankQuestions = exams.flatMap(ex =>
    (ex.questions || []).map(q => ({ ...q, sourceExamTitle: ex.title, sourceExamId: ex.id }))
  );

  const filteredBankQuestions = allBankQuestions.filter(item => {
    if (qDifficultyFilter !== 'all' && item.difficulty !== qDifficultyFilter) return false;
    if (!qBankSearch.trim()) return true;
    const s = qBankSearch.toLowerCase();
    return (
      (item.questionText || '').toLowerCase().includes(s) ||
      (item.questionTextBn || '').toLowerCase().includes(s) ||
      (item.topic || '').toLowerCase().includes(s)
    );
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-neutral-900 text-white text-xs font-bold shadow-xl border border-neutral-700 flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-[#FF9933]" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Top Header */}
      <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF9933]"></span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">CMS Control 08</span>
          </div>
          <h3 className="text-lg font-black text-neutral-900 mt-0.5">
            {t('মক টেস্ট ও প্রশ্ন ব্যাংক কন্ট্রোল সেন্টার (Exam CMS)', 'Exams & Question Bank Control')}
          </h3>
          <p className="text-xs text-neutral-500 mt-0.5">
            {t('পরীক্ষা তৈরি, সম্পাদনা, আর্কাইভ, ৫ ধরনের প্রশ্নপত্র ও কেন্দ্রীয় প্রশ্ন ব্যাংক পরিচালনা করুন', 'Create/edit exams, manage 5 question types, negative marking, and reuse items across the central question bank')}
          </p>
        </div>

        <button
          onClick={openCreateExam}
          className="px-4 py-2.5 bg-[#FF9933] text-black font-extrabold text-xs rounded-xl hover:bg-[#ffaa55] flex items-center gap-1.5 shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>{t('নতুন পরীক্ষা তৈরি করুন', 'Create New Exam')}</span>
        </button>
      </div>

      {/* View Mode Switcher */}
      <div className="flex flex-wrap gap-2 border-b border-neutral-200 pb-2 text-xs font-bold">
        <button
          onClick={() => setViewMode('builder')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all ${
            viewMode === 'builder' ? 'bg-neutral-900 text-white shadow-xs' : 'bg-neutral-100 text-neutral-600 hover:text-black'
          }`}
        >
          <Layers className="w-4 h-4 text-[#FF9933]" />
          <span>{t('পরীক্ষা ও প্রশ্নপত্র বিল্ডার', 'Exams & Test Builder')} ({exams.length})</span>
        </button>
        <button
          onClick={() => setViewMode('question_bank')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all ${
            viewMode === 'question_bank' ? 'bg-neutral-900 text-white shadow-xs' : 'bg-neutral-100 text-neutral-600 hover:text-black'
          }`}
        >
          <Database className="w-4 h-4 text-[#FF9933]" />
          <span>{t('সেন্ট্রাল প্রশ্ন ব্যাংক এক্সপ্লোরার', 'Central Question Bank Explorer')} ({allBankQuestions.length})</span>
        </button>
      </div>

      {viewMode === 'builder' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Col: Exams Master List */}
          <div className="space-y-3">
            <div className="flex gap-1.5 overflow-x-auto text-[11px] font-bold">
              {(['all', 'active', 'upcoming', 'completed', 'archived'] as const).map(st => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-lg capitalize shrink-0 ${
                    statusFilter === st ? 'bg-[#FF9933] text-black' : 'bg-white border border-neutral-200 text-neutral-600'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder={t('পরীক্ষা খুঁজুন...', 'Search exams...')}
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-neutral-300 text-xs bg-white"
              />
            </div>

            <div className="space-y-2">
              {filteredExams.map(ex => {
                const isSelected = selectedExam?.id === ex.id;
                return (
                  <div
                    key={ex.id}
                    onClick={() => setSelectedExam(ex)}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-neutral-900 text-white border-neutral-800 shadow-md'
                        : 'bg-white text-neutral-900 border-neutral-200 hover:border-neutral-300 shadow-xs'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                        ex.archived
                          ? 'bg-amber-100 text-amber-800'
                          : ex.status === 'active'
                          ? isSelected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-50 text-emerald-700'
                          : isSelected ? 'bg-neutral-800 text-neutral-400' : 'bg-neutral-100 text-neutral-500'
                      }`}>
                        {ex.archived ? 'ARCHIVED' : ex.status.toUpperCase()}
                      </span>
                      <span className={`text-[10px] font-mono tabular-nums ${isSelected ? 'text-neutral-400' : 'text-neutral-500'}`}>
                        {ex.durationMinutes} mins · {ex.totalMarks} marks
                      </span>
                    </div>

                    <h4 className="text-xs font-bold line-clamp-1">{ex.titleBn || ex.title}</h4>
                    <p className={`text-[11px] line-clamp-1 mt-0.5 ${isSelected ? 'text-neutral-300' : 'text-neutral-500'}`}>
                      {ex.questions?.length || 0} Questions • -{ex.negativeMarking} neg
                    </p>

                    <div className="flex items-center justify-between pt-3 mt-2 border-t border-neutral-200/20 text-[11px]">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={e => { e.stopPropagation(); handleDuplicateExam(ex.id); }}
                          className="flex items-center gap-1 font-bold text-[#FF9933]"
                          title="Duplicate this exam"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Duplicate</span>
                        </button>
                        <button
                          type="button"
                          onClick={e => { e.stopPropagation(); openEditExam(ex); }}
                          className={isSelected ? 'text-neutral-300 hover:text-white' : 'text-neutral-600 hover:text-black'}
                          title="Edit exam settings"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={e => { e.stopPropagation(); handleToggleStatus(ex.id); }}
                          className={isSelected ? 'text-neutral-300' : 'text-neutral-500'}
                        >
                          {ex.status === 'active' ? 'Pause' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={e => { e.stopPropagation(); handleArchiveExam(ex.id); }}
                          className={ex.archived ? 'text-amber-400' : isSelected ? 'text-neutral-400 hover:text-amber-300' : 'text-neutral-500 hover:text-amber-600'}
                          title={ex.archived ? 'Restore Exam' : 'Archive Exam'}
                        >
                          <Archive className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={e => { e.stopPropagation(); requestDeleteExam(ex); }}
                          className="text-red-400 hover:text-red-600"
                          title="Delete exam"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right 2 Cols: Selected Exam Question Bank Manager */}
          <div className="lg:col-span-2 space-y-4">
            {selectedExam ? (
              <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-neutral-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold text-[#FF9933] uppercase">{selectedExam.subject} • {selectedExam.classLevel}</span>
                      <span className="text-[10px] text-neutral-400 font-mono">Exam ID: {selectedExam.id}</span>
                    </div>
                    <h3 className="text-base font-black text-neutral-900 mt-1">
                      {selectedExam.titleBn || selectedExam.title}
                    </h3>
                    <p className="text-xs text-neutral-500">
                      {selectedExam.durationMinutes} Minutes • Total {selectedExam.totalMarks} Marks • Pass {selectedExam.passMarks} • Negative: -{selectedExam.negativeMarking}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openEditExam(selectedExam)}
                      className="px-3 py-2 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-700 hover:bg-neutral-50 flex items-center gap-1"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>{t('সেটিংস', 'Settings')}</span>
                    </button>
                    <button
                      onClick={openCreateQuestion}
                      className="px-4 py-2 bg-neutral-900 text-white font-extrabold text-xs rounded-xl hover:bg-black flex items-center gap-1.5 shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#FF9933]" />
                      <span>{t('প্রশ্ন যুক্ত করুন', 'Add Question')}</span>
                    </button>
                  </div>
                </div>

                {/* Questions Filter */}
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                    Question Bank Items ({selectedExam.questions?.length || 0})
                  </h4>
                  <select
                    value={qDifficultyFilter}
                    onChange={e => setQDifficultyFilter(e.target.value as 'all' | 'easy' | 'medium' | 'hard')}
                    className="px-2.5 py-1 rounded-lg border border-neutral-200 text-xs font-bold bg-neutral-50"
                  >
                    <option value="all">All Difficulties</option>
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>

                {(!selectedExam.questions || selectedExam.questions.length === 0) ? (
                  <div className="p-8 text-center bg-neutral-50 rounded-2xl border border-dashed border-neutral-300 text-xs text-neutral-500 space-y-2">
                    <HelpCircle className="w-6 h-6 text-neutral-400 mx-auto" />
                    <p>{t('এই পরীক্ষায় এখনও কোনো প্রশ্ন যুক্ত করা হয়নি।', 'No questions in this exam yet.')}</p>
                    <button
                      onClick={openCreateQuestion}
                      className="px-4 py-1.5 bg-[#FF9933] text-black font-bold text-xs rounded-lg inline-block"
                    >
                      {t('প্রথম প্রশ্নটি যোগ করুন', 'Add First Question')}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {selectedExam.questions
                      .filter(q => qDifficultyFilter === 'all' || q.difficulty === qDifficultyFilter)
                      .map((q, idx) => (
                        <div key={q.id} className="p-4 bg-neutral-50 rounded-xl border border-neutral-200 text-xs space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="w-6 h-6 rounded-md bg-neutral-200 flex items-center justify-center font-bold text-[10px]">
                                Q{idx + 1}
                              </span>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                                {q.type.replace('_', ' ')} • {q.marks} Marks • {q.difficulty} • {q.topic}
                              </span>
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleMoveQuestion(idx, 'up')}
                                disabled={idx === 0}
                                className="p-1 text-neutral-400 hover:text-black disabled:opacity-30"
                                title="Move Up"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveQuestion(idx, 'down')}
                                disabled={idx === selectedExam.questions.length - 1}
                                className="p-1 text-neutral-400 hover:text-black disabled:opacity-30"
                                title="Move Down"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditQuestion(q)}
                                className="p-1 text-neutral-500 hover:text-black"
                                title="Edit question"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteQuestion(q.id)}
                                className="text-neutral-400 hover:text-red-500 p-1"
                                title="Delete question"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div>
                            <p className="font-bold text-neutral-900">{q.questionTextBn || q.questionText}</p>
                            {q.questionTextBn && (
                              <p className="text-[11px] text-neutral-500 mt-0.5">{q.questionText}</p>
                            )}
                          </div>

                          {q.options && q.options.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                              {q.options.map(opt => {
                                const isCorrect =
                                  opt.id === q.correctOptionId ||
                                  (q.correctOptionIds && q.correctOptionIds.includes(opt.id));
                                return (
                                  <div
                                    key={opt.id}
                                    className={`p-2 rounded-lg border text-[11px] flex items-center justify-between ${
                                      isCorrect
                                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800 font-bold'
                                        : 'bg-white border-neutral-200 text-neutral-700'
                                    }`}
                                  >
                                    <span>{opt.textBn || opt.text}</span>
                                    {isCorrect && (
                                      <span className="text-[10px] text-emerald-600 font-extrabold uppercase">✓ Correct</span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {q.type === 'numerical' && (
                            <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800 font-mono">
                              Numerical Answer: {q.numericalAnswer} (±{q.tolerance ?? 0.05})
                            </div>
                          )}
                          {q.type === 'true_false' && (
                            <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800">
                              Correct Answer: {q.trueFalseAnswer ? 'TRUE' : 'FALSE'}
                            </div>
                          )}
                          {q.type === 'short_answer' && q.acceptableAnswers && q.acceptableAnswers.length > 0 && (
                            <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800">
                              Acceptable Keys: {q.acceptableAnswers.join(' | ')}
                            </div>
                          )}

                          {q.explanationBn && (
                            <div className="p-2.5 bg-orange-50/60 border border-orange-100 rounded-lg text-[11px] text-neutral-700">
                              <span className="font-bold text-[#FF9933]">Solution Explanation: </span>
                              <span>{q.explanationBn}</span>
                            </div>
                          )}
                        </div>
                      ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-12 text-center bg-white rounded-2xl border border-neutral-200 text-xs text-neutral-500">
                {t('বাম পাশ থেকে একটি পরীক্ষা নির্বাচন করুন অথবা নতুন পরীক্ষা তৈরি করুন।', 'Select an exam from the left list or create a new one.')}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* QUESTION BANK EXPLORER */
        <div className="bg-white p-6 rounded-2xl border border-neutral-200 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-bold text-neutral-900">{t('কেন্দ্রীয় প্রশ্ন ব্যাংক (সকল পরীক্ষার প্রশ্ন)', 'Cross-Exam Question Bank Explorer')}</h4>
              <p className="text-xs text-neutral-500">Search reusable questions across exams and clone them into any target test.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={qBankSearch}
                  onChange={e => setQBankSearch(e.target.value)}
                  placeholder="Search topic or text..."
                  className="pl-8 pr-3 py-1.5 rounded-xl border border-neutral-200 bg-neutral-50 text-xs w-52"
                />
              </div>
              <select
                value={qBankTargetExamId}
                onChange={e => setQBankTargetExamId(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-neutral-200 bg-white text-xs font-bold max-w-[200px]"
              >
                {exams.map(ex => (
                  <option key={ex.id} value={ex.id}>Target: {ex.title}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2.5">
            {filteredBankQuestions.map((item, idx) => (
              <div key={`${item.sourceExamId}-${item.id}-${idx}`} className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded bg-orange-50 text-[#FF9933] font-bold text-[10px] uppercase">{item.type}</span>
                    <span className="px-2 py-0.5 rounded bg-white border border-neutral-200 font-bold text-[10px] text-neutral-600">{item.topic} · {item.difficulty}</span>
                    <span className="text-[10px] text-neutral-400">From: {item.sourceExamTitle}</span>
                  </div>
                  <p className="font-bold text-neutral-900">{item.questionTextBn || item.questionText}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleImportQuestionToExam(item)}
                  className="px-3 py-1.5 rounded-xl bg-neutral-900 text-white hover:bg-black font-bold text-xs flex items-center gap-1.5 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 text-[#FF9933]" />
                  <span>Clone to Exam</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Create / Edit Exam Modal */}
      {showExamModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-neutral-200 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <h3 className="text-base font-bold text-neutral-900">
              {editingExamId ? t('পরীক্ষা সম্পাদনা করুন', 'Edit Exam Settings') : t('নতুন অনলাইন মক টেস্ট তৈরি করুন', 'Create New Mock Test')}
            </h3>

            <form onSubmit={handleSaveExam} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('পরীক্ষার নাম (বাংলা) *', 'Exam Title (Bengali) *')}
                </label>
                <input
                  type="text"
                  required
                  value={examTitleBn}
                  onChange={e => setExamTitleBn(e.target.value)}
                  placeholder="e.g. চলতড়িৎ ও কুলম্বের সূত্র অধ্যায়ভিত্তিক স্পেশাল টেস্ট"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('পরীক্ষার নাম (English) *', 'Exam Title (English) *')}
                </label>
                <input
                  type="text"
                  required
                  value={examTitle}
                  onChange={e => setExamTitle(e.target.value)}
                  placeholder="e.g. Current Electricity & Coulombs Law Weekly Test"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">{t('প্রোগ্রাম', 'Program')}</label>
                  <select
                    value={programId}
                    onChange={e => {
                      const nextProgId = e.target.value;
                      setProgramId(nextProgId);
                      const progObj = programs.find(p => p.id === nextProgId);
                      if (progObj) {
                        setClassLevel(progObj.name);
                        setBoard(progObj.name);
                      }
                      setCourseId('');
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs bg-white"
                  >
                    <option value="">{t('সকল প্রোগ্রাম', 'All / General')}</option>
                    {programs.filter(p => !p.archived).map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">{t('বিষয়', 'Subject')}</label>
                  <select
                    value={subject}
                    onChange={e => setSubject(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs bg-white"
                  >
                    {(subjects.length > 0 ? subjects : [{ id: 'sub-phy', name: 'Physics' }, { id: 'sub-math', name: 'Mathematics' }, { id: 'sub-chem', name: 'Chemistry' }]).map(sub => (
                      <option key={sub.id} value={sub.name}>{sub.name}</option>
                    ))}
                    <option value="Physics, Chemistry & Mathematics">Physics, Chemistry & Mathematics</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('সংশ্লিষ্ট কোর্স (ঐচ্ছিক)', 'Linked Course (Optional)')}
                </label>
                <select
                  value={courseId}
                  onChange={e => {
                    const nextCourseId = e.target.value;
                    setCourseId(nextCourseId);
                    const c = courses.find(item => item.id === nextCourseId);
                    if (c?.programId) setProgramId(c.programId);
                    if (c?.subject) setSubject(c.subject);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs bg-white"
                >
                  <option value="">{t('কোনো নির্দিষ্ট কোর্স নয়', 'None / Program-wide')}</option>
                  {courses
                    .filter(c => !c.archived && (!programId || c.programId === programId))
                    .map(c => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Duration (Mins)</label>
                  <input type="number" value={durationMinutes} onChange={e => setDurationMinutes(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Total Marks</label>
                  <input type="number" value={totalMarks} onChange={e => setTotalMarks(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Pass Marks</label>
                  <input type="number" value={passMarks} onChange={e => setPassMarks(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Negative Marking</label>
                  <input type="number" step="0.25" value={negativeMarking} onChange={e => setNegativeMarking(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Max Attempts</label>
                  <input type="number" value={maxAttempts} onChange={e => setMaxAttempts(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Status</label>
                  <select
                    value={examStatus}
                    onChange={e => setExamStatus(e.target.value as 'upcoming' | 'active' | 'completed')}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs bg-white font-bold"
                  >
                    <option value="active">Active</option>
                    <option value="upcoming">Upcoming</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-neutral-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={randomizeQuestions}
                  onChange={e => setRandomizeQuestions(e.target.checked)}
                  className="accent-[#FF9933]"
                />
                <span>{t('শিক্ষার্থীদের জন্য প্রশ্নপত্র র‍্যান্ডমাইজ করুন', 'Randomize question order per student attempt')}</span>
              </label>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowExamModal(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-semibold"
                >
                  {t('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#FF9933] text-black font-extrabold text-xs rounded-xl hover:bg-[#ffaa55]"
                >
                  {editingExamId ? t('পরীক্ষা আপডেট করুন', 'Save Exam') : t('পরীক্ষা তৈরি করুন', 'Create Exam')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Question Modal */}
      {showQuestionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 border border-neutral-200 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <h3 className="text-base font-bold text-neutral-900">
              {editingQuestionId ? t('প্রশ্ন সম্পাদনা করুন', 'Edit Question') : t('পরীক্ষায় নতুন প্রশ্ন যুক্ত করুন', 'Add Question to Exam')}
            </h3>

            <form onSubmit={handleSaveQuestion} className="space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Question Type</label>
                  <select
                    value={qType}
                    onChange={e => setQType(e.target.value as QuestionType)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs bg-white font-bold"
                  >
                    <option value="mcq">Single Choice (MCQ)</option>
                    <option value="multiple_select">Multiple Select (MSQ)</option>
                    <option value="numerical">Numerical Value</option>
                    <option value="true_false">True / False</option>
                    <option value="short_answer">Short Answer</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Marks</label>
                  <input type="number" value={qMarks} onChange={e => setQMarks(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Difficulty</label>
                  <select
                    value={qDifficulty}
                    onChange={e => setQDifficulty(e.target.value as 'easy' | 'medium' | 'hard')}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs bg-white"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Chapter / Topic Tag</label>
                <input type="text" value={qTopic} onChange={e => setQTopic(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs" />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('প্রশ্ন বিবরণ (বাংলা)', 'Question Text (Bengali)')}
                </label>
                <textarea
                  rows={2}
                  value={qTextBn}
                  onChange={e => setQTextBn(e.target.value)}
                  placeholder="e.g. ওহমের সূত্র অনুযায়ী রোধের মান নির্ণয় করো..."
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('প্রশ্ন বিবরণ (English) *', 'Question Text (English) *')}
                </label>
                <textarea
                  required
                  rows={2}
                  value={qText}
                  onChange={e => setQText(e.target.value)}
                  placeholder="e.g. Calculate the equivalent resistance across terminals A and B..."
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs"
                />
              </div>

              {(qType === 'mcq' || qType === 'multiple_select') && (
                <div className="space-y-2 pt-1 border-t border-neutral-100">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-neutral-800">Options (A, B, C, D)</span>
                    {qType === 'mcq' && (
                      <select
                        value={correctOpt}
                        onChange={e => setCorrectOpt(e.target.value)}
                        className="px-2.5 py-1 rounded-lg border border-neutral-300 text-xs bg-white font-bold"
                      >
                        <option value="opt-a">Correct: Option A</option>
                        <option value="opt-b">Correct: Option B</option>
                        <option value="opt-c">Correct: Option C</option>
                        <option value="opt-d">Correct: Option D</option>
                      </select>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input type="text" required value={optABn} onChange={e => setOptABn(e.target.value)} placeholder="Option A (BN/EN)" className="px-3 py-2 rounded-xl border border-neutral-300 text-xs" />
                    <input type="text" required value={optBBn} onChange={e => setOptBBn(e.target.value)} placeholder="Option B (BN/EN)" className="px-3 py-2 rounded-xl border border-neutral-300 text-xs" />
                    <input type="text" required value={optCBn} onChange={e => setOptCBn(e.target.value)} placeholder="Option C (BN/EN)" className="px-3 py-2 rounded-xl border border-neutral-300 text-xs" />
                    <input type="text" required value={optDBn} onChange={e => setOptDBn(e.target.value)} placeholder="Option D (BN/EN)" className="px-3 py-2 rounded-xl border border-neutral-300 text-xs" />
                  </div>
                  {qType === 'multiple_select' && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <span className="text-[11px] font-bold text-neutral-600">Correct Options:</span>
                      {(['opt-a', 'opt-b', 'opt-c', 'opt-d'] as const).map(optId => (
                        <label key={optId} className="inline-flex items-center gap-1 text-xs font-bold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={correctOptsMulti.includes(optId)}
                            onChange={() =>
                              setCorrectOptsMulti(prev =>
                                prev.includes(optId) ? prev.filter(x => x !== optId) : [...prev, optId]
                              )
                            }
                            className="accent-[#FF9933]"
                          />
                          <span>{optId.replace('opt-', 'Option ').toUpperCase()}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {qType === 'numerical' && (
                <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-neutral-50 border border-neutral-200">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">Exact Numerical Answer *</label>
                    <input type="number" step="any" value={numericalAns} onChange={e => setNumericalAns(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-mono font-bold" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">Tolerance (±)</label>
                    <input type="number" step="0.01" value={numericalTolerance} onChange={e => setNumericalTolerance(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-mono" />
                  </div>
                </div>
              )}

              {qType === 'true_false' && (
                <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200">
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Correct Statement Value</label>
                  <select
                    value={trueFalseAns ? 'true' : 'false'}
                    onChange={e => setTrueFalseAns(e.target.value === 'true')}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs bg-white font-bold"
                  >
                    <option value="true">True (সত্য)</option>
                    <option value="false">False (মিথ্যা)</option>
                  </select>
                </div>
              )}

              {qType === 'short_answer' && (
                <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200">
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Acceptable Keywords / Answers (comma separated)</label>
                  <input
                    type="text"
                    value={acceptableAnsText}
                    onChange={e => setAcceptableAnsText(e.target.value)}
                    placeholder="Newton's second law, F=ma"
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  {t('সমাধান ও ব্যাখ্যা (Explanation)', 'Solution Explanation')}
                </label>
                <textarea
                  rows={2}
                  value={explanationBn}
                  onChange={e => setExplanationBn(e.target.value)}
                  placeholder="ধাপ ১: সূত্র R = V/I প্রয়োগ করে সঠিক মান পাওয়া যায়..."
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowQuestionModal(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-semibold"
                >
                  {t('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#FF9933] text-black font-extrabold text-xs rounded-xl hover:bg-[#ffaa55]"
                >
                  {editingQuestionId ? t('প্রশ্ন আপডেট করুন', 'Update Question') : t('সংরক্ষণ করুন', 'Save Question')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <CriticalConfirmModal
        config={criticalConfirm}
        lang={lang}
        onClose={() => setCriticalConfirm(null)}
      />
    </div>
  );
};
