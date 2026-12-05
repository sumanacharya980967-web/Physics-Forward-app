import React, { useState, useEffect } from 'react';
import {
  Exam,
  Question,
  QuestionType,
  Program,
  Course,
  Batch,
  Subject,
  BankQuestion,
  QuestionVersionRecord,
  AssessmentTypeConfig,
  DifficultyLevelConfig,
  ExamBlueprintRule,
  ExamAttempt,
  Assignment,
  AssignmentSubmission,
  AssignmentSubmissionType,
  AssignmentResubmissionRule,
  AssessmentAnalyticsReport
} from '../../types';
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
  Database,
  Upload,
  History,
  FileText,
  BarChart3,
  Sliders,
  Eye,
  EyeOff,
  Bell,
  Award,
  AlertCircle,
  CheckSquare,
  Square
} from 'lucide-react';
import { CriticalConfirmModal, CriticalConfirmConfig } from './CriticalConfirmModal';

interface ExamsTabProps {
  exams: Exam[];
  programs?: Program[];
  courses?: Course[];
  batches?: Batch[];
  onRefreshData?: () => void;
}

export const ExamsTab: React.FC<ExamsTabProps> = ({
  exams = [],
  programs = [],
  courses = [],
  batches = [],
  onRefreshData
}) => {
  const { t, lang } = useLanguage();
  const [viewMode, setViewMode] = useState<
    'builder' | 'question_bank' | 'assignments' | 'evaluation' | 'analytics' | 'taxonomy'
  >('builder');

  const [selectedExam, setSelectedExam] = useState<Exam | null>(exams[0] || null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'upcoming' | 'completed' | 'archived'>('all');
  const [qDifficultyFilter, setQDifficultyFilter] = useState<'all' | 'easy' | 'medium' | 'hard'>('all');

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [assessmentTypes, setAssessmentTypes] = useState<AssessmentTypeConfig[]>([]);
  const [difficultyLevels, setDifficultyLevels] = useState<DifficultyLevelConfig[]>([]);

  // Centralized Question Bank state
  const [bankItems, setBankItems] = useState<BankQuestion[]>([]);
  const [bankTotal, setBankTotal] = useState(0);
  const [bankPage, setBankPage] = useState(1);
  const [bankTotalPages, setBankTotalPages] = useState(1);
  const [bankSearch, setBankSearch] = useState('');
  const [bankStatusFilter, setBankStatusFilter] = useState<string>('all');
  const [bankDiffFilter, setBankDiffFilter] = useState<string>('all');
  const [bankTypeFilter, setBankTypeFilter] = useState<string>('all');
  const [bankLoading, setBankLoading] = useState(false);
  const [selectedBankIds, setSelectedBankIds] = useState<string[]>([]);
  const [bulkTopicInput, setBulkTopicInput] = useState('');
  const [qBankTargetExamId, setQBankTargetExamId] = useState<string>(exams[0]?.id || '');

  // Bank Question Editor & Versioning & Import
  const [showBankModal, setShowBankModal] = useState(false);
  const [editingBankId, setEditingBankId] = useState<string | null>(null);
  const [versionModalData, setVersionModalData] = useState<{
    question: BankQuestion;
    versions: QuestionVersionRecord[];
  } | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFormat, setImportFormat] = useState<'json' | 'csv'>('csv');
  const [importRawText, setImportRawText] = useState(
    'questionText,questionTextBn,type,topic,difficulty,optionA,optionB,optionC,optionD,correctOptionId,marks,explanationEn\n"SI unit of electric flux is?","তড়িৎ ফ্লাক্সের SI একক কী?",mcq,"Electrostatics",easy,"N·m²/C","N/C","V·m²","J/C",a,2,"Phi = E·A has units N·m²/C."'
  );
  const [importResult, setImportResult] = useState<{
    importedCount: number;
    errors: { row: number; reason: string }[];
  } | null>(null);

  // Assignments Desk state
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<AssignmentSubmission[]>([]);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string>('all');
  const [showAsgModal, setShowAsgModal] = useState(false);
  const [editingAsgId, setEditingAsgId] = useState<string | null>(null);
  const [asgTitle, setAsgTitle] = useState('');
  const [asgTitleBn, setAsgTitleBn] = useState('');
  const [asgDesc, setAsgDesc] = useState('');
  const [asgBatchId, setAsgBatchId] = useState('');
  const [asgCourseId, setAsgCourseId] = useState('');
  const [asgChapter, setAsgChapter] = useState('');
  const [asgTopic, setAsgTopic] = useState('');
  const [asgDeadline, setAsgDeadline] = useState(new Date(Date.now() + 86400000 * 5).toISOString().split('T')[0]);
  const [asgTotalMarks, setAsgTotalMarks] = useState('20');
  const [asgSubmissionType, setAsgSubmissionType] = useState<AssignmentSubmissionType>('mixed');
  const [asgResubmissionRule, setAsgResubmissionRule] = useState<AssignmentResubmissionRule>('until_deadline');
  const [asgLateAllowed, setAsgLateAllowed] = useState(true);
  const [asgLatePenalty, setAsgLatePenalty] = useState('10');
  const [overrideSub, setOverrideSub] = useState<AssignmentSubmission | null>(null);
  const [overrideMarks, setOverrideMarks] = useState('');
  const [overrideFeedback, setOverrideFeedback] = useState('');
  const [overrideReason, setOverrideReason] = useState('');

  // Manual Exam Evaluation Queue state
  const [examAttempts, setExamAttempts] = useState<ExamAttempt[]>([]);
  const [evalAttemptFilter, setEvalAttemptFilter] = useState<'pending' | 'all'>('pending');
  const [evaluatingAttempt, setEvaluatingAttempt] = useState<ExamAttempt | null>(null);
  const [manualScoreInputs, setManualScoreInputs] = useState<Record<string, { marksAwarded: string; feedback: string }>>({});

  // Analytics & Taxonomy state
  const [analyticsReport, setAnalyticsReport] = useState<AssessmentAnalyticsReport | null>(null);
  const [newTypeCode, setNewTypeCode] = useState('');
  const [newTypeLabel, setNewTypeLabel] = useState('');
  const [newTypeLabelBn, setNewTypeLabelBn] = useState('');
  const [newTypeCategory, setNewTypeCategory] = useState<'assignment' | 'practice' | 'exam'>('exam');

  // Exam Form & Blueprint Modal
  const [showExamModal, setShowExamModal] = useState(false);
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [examTitle, setExamTitle] = useState('');
  const [examTitleBn, setExamTitleBn] = useState('');
  const [assessmentType, setAssessmentType] = useState('mock_test');
  const [programId, setProgramId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [subject, setSubject] = useState('Physics');
  const [classLevel, setClassLevel] = useState('Class 10');
  const [board, setBoard] = useState('WBBSE / WBCHSE');
  const [durationMinutes, setDurationMinutes] = useState('30');
  const [totalMarks, setTotalMarks] = useState('25');
  const [passMarks, setPassMarks] = useState('10');
  const [negativeMarking, setNegativeMarking] = useState('0.25');
  const [maxAttempts, setMaxAttempts] = useState('3');
  const [randomizeQuestions, setRandomizeQuestions] = useState(false);
  const [shuffleOptions, setShuffleOptions] = useState(false);
  const [allowedNavigation, setAllowedNavigation] = useState<'free' | 'sequential'>('free');
  const [questionSelectionMode, setQuestionSelectionMode] = useState<'manual' | 'random' | 'blueprint'>('manual');
  const [randomPoolCount, setRandomPoolCount] = useState('5');
  const [blueprintRules, setBlueprintRules] = useState<ExamBlueprintRule[]>([
    { chapter: 'all', topic: 'all', difficulty: 'easy', count: 2 },
    { chapter: 'all', topic: 'all', difficulty: 'medium', count: 2 }
  ]);
  const [resultPublicationMode, setResultPublicationMode] = useState<'immediate' | 'manual' | 'scheduled'>('immediate');
  const [showExplanations, setShowExplanations] = useState(true);
  const [examStatus, setExamStatus] = useState<'upcoming' | 'active' | 'completed'>('active');

  // Exam-level Question Modal OR Bank Question Modal shared fields
  const [showQuestionModal, setShowQuestionModal] = useState(false);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [qText, setQText] = useState('');
  const [qTextBn, setQTextBn] = useState('');
  const [qType, setQType] = useState<QuestionType>('mcq');
  const [qMarks, setQMarks] = useState('4');
  const [qNegMarks, setQNegMarks] = useState('0.25');
  const [qDifficulty, setQDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [qTopic, setQTopic] = useState('Current Electricity');
  const [qChapter, setQChapter] = useState('Electrostatics & Current');
  const [qSubject, setQSubject] = useState('Physics');
  const [qTagsText, setQTagsText] = useState('');
  const [qSource, setQSource] = useState('Board / PYQ');
  const [qYear, setQYear] = useState('2025');
  const [qStatus, setQStatus] = useState<BankQuestion['status']>('published');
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
  const [hintBn, setHintBn] = useState('');
  const [hintEn, setHintEn] = useState('');
  const [explanationBn, setExplanationBn] = useState('');
  const [explanationEn, setExplanationEn] = useState('');

  const [criticalConfirm, setCriticalConfirm] = useState<CriticalConfirmConfig | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  useEffect(() => {
    api.getSubjects().then(setSubjects).catch(console.warn);
    api.getAssessmentTypes().then(setAssessmentTypes).catch(console.warn);
    api.getDifficultyLevels().then(setDifficultyLevels).catch(console.warn);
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

  const loadQuestionBank = async (pageOverride?: number) => {
    setBankLoading(true);
    try {
      const res = await api.getQuestionBank({
        search: bankSearch || undefined,
        status: bankStatusFilter,
        difficulty: bankDiffFilter,
        type: bankTypeFilter,
        page: pageOverride ?? bankPage,
        limit: 25
      });
      setBankItems(res.items);
      setBankTotal(res.total);
      setBankPage(res.page);
      setBankTotalPages(res.totalPages);
    } catch (err) {
      console.error(err);
    } finally {
      setBankLoading(false);
    }
  };

  const loadAssignmentsDesk = async () => {
    try {
      const [asgs, subs] = await Promise.all([api.getAssignments(), api.getAssignmentSubmissions()]);
      setAssignments(asgs);
      setSubmissions(subs);
    } catch (err) {
      console.error(err);
    }
  };

  const loadEvaluationQueue = async () => {
    try {
      const atts = await api.getAllExamAttempts();
      setExamAttempts(atts);
    } catch (err) {
      console.error(err);
    }
  };

  const loadAnalytics = async () => {
    try {
      const report = await api.getAssessmentAnalytics();
      setAnalyticsReport(report);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (viewMode === 'question_bank') loadQuestionBank(1);
    if (viewMode === 'assignments') loadAssignmentsDesk();
    if (viewMode === 'evaluation') loadEvaluationQueue();
    if (viewMode === 'analytics') loadAnalytics();
  }, [viewMode]);

  useEffect(() => {
    if (viewMode === 'question_bank') {
      loadQuestionBank(1);
    }
  }, [bankStatusFilter, bankDiffFilter, bankTypeFilter]);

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
    setAssessmentType('mock_test');
    setProgramId('');
    setCourseId('');
    setBatchId('');
    setSubject('Physics');
    setClassLevel('Class 10');
    setBoard('WBBSE / WBCHSE');
    setDurationMinutes('30');
    setTotalMarks('25');
    setPassMarks('10');
    setNegativeMarking('0.25');
    setMaxAttempts('3');
    setRandomizeQuestions(false);
    setShuffleOptions(false);
    setAllowedNavigation('free');
    setQuestionSelectionMode('manual');
    setRandomPoolCount('5');
    setResultPublicationMode('immediate');
    setShowExplanations(true);
    setExamStatus('active');
    setShowExamModal(true);
  };

  const openEditExam = (ex: Exam) => {
    setEditingExamId(ex.id);
    setExamTitle(ex.title);
    setExamTitleBn(ex.titleBn || ex.title);
    setAssessmentType(ex.assessmentType || 'mock_test');
    setProgramId(ex.programId || '');
    setCourseId(ex.courseId || '');
    setBatchId(ex.batchId || '');
    setSubject(ex.subject || 'Physics');
    setClassLevel(ex.classLevel || '');
    setBoard(ex.board || '');
    setDurationMinutes(String(ex.durationMinutes || 30));
    setTotalMarks(String(ex.totalMarks || 25));
    setPassMarks(String(ex.passMarks || Math.round((ex.totalMarks || 25) * 0.4)));
    setNegativeMarking(String(ex.negativeMarking ?? 0.25));
    setMaxAttempts(String(ex.maxAttempts ?? 3));
    setRandomizeQuestions(!!ex.randomizeQuestions);
    setShuffleOptions(!!ex.shuffleOptions);
    setAllowedNavigation(ex.allowedNavigation || 'free');
    setQuestionSelectionMode(ex.questionSelectionMode || 'manual');
    setRandomPoolCount(String(ex.randomPoolCount || 5));
    if (ex.blueprintRules && ex.blueprintRules.length > 0) setBlueprintRules(ex.blueprintRules);
    setResultPublicationMode(ex.resultPublicationMode || 'immediate');
    setShowExplanations(ex.showExplanations !== false);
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
        assessmentType,
        programId: resolvedProgramId,
        courseId: courseId || undefined,
        batchId: batchId || undefined,
        subject,
        classLevel,
        board,
        durationMinutes: parseInt(durationMinutes, 10) || 30,
        totalMarks: marks,
        passMarks: parseInt(passMarks, 10) || Math.round(marks * 0.4),
        negativeMarking: parseFloat(negativeMarking) || 0,
        maxAttempts: parseInt(maxAttempts, 10) || 3,
        randomizeQuestions,
        shuffleOptions,
        allowedNavigation,
        questionSelectionMode,
        randomPoolCount: questionSelectionMode === 'random' ? parseInt(randomPoolCount, 10) || 5 : undefined,
        blueprintRules: questionSelectionMode === 'blueprint' ? blueprintRules : undefined,
        resultPublicationMode,
        showExplanations,
        status: examStatus,
        questions: questionSelectionMode === 'manual' ? existing?.questions || [] : undefined
      });
      setShowExamModal(false);
      setEditingExamId(null);
      onRefreshData?.();
      showToast(
        editingExamId
          ? t('পরীক্ষার তথ্য আপডেট হয়েছে!', 'Exam updated successfully!')
          : t('পরীক্ষা সফলভাবে তৈরি হয়েছে!', 'Exam created successfully!')
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save exam');
    }
  };

  const handlePublishExamResults = async (examId: string, publish: boolean) => {
    try {
      const res = await api.publishExamResults(examId, publish);
      onRefreshData?.();
      showToast(
        publish
          ? t(`${res.updatedAttempts}টি প্রচেষ্টার ফলাফল প্রকাশিত হয়েছে!`, `Published results for ${res.updatedAttempts} attempt(s)!`)
          : t('ফলাফল গোপন করা হয়েছে।', 'Exam results hidden from students.')
      );
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Cannot publish results until manual grading completes.');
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

  const resetQuestionFields = () => {
    setQText('');
    setQTextBn('');
    setQType('mcq');
    setQMarks('4');
    setQNegMarks('0.25');
    setQDifficulty('medium');
    setQTopic('Current Electricity');
    setQChapter('Electrostatics & Current');
    setQSubject('Physics');
    setQTagsText('');
    setQSource('Board / PYQ');
    setQYear('2025');
    setQStatus('published');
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
    setHintBn('');
    setHintEn('');
    setExplanationBn('');
    setExplanationEn('');
  };

  const openCreateQuestion = () => {
    setEditingQuestionId(null);
    resetQuestionFields();
    setShowQuestionModal(true);
  };

  const openEditQuestion = (q: Question) => {
    setEditingQuestionId(q.id);
    setQText(q.questionText);
    setQTextBn(q.questionTextBn || '');
    setQType(q.type || 'mcq');
    setQMarks(String(q.marks || 4));
    setQNegMarks(String(q.negativeMarks ?? 0.25));
    setQDifficulty((q.difficulty as 'easy' | 'medium' | 'hard') || 'medium');
    setQTopic(q.topic || 'Physics');
    setQChapter(q.chapter || q.topic || 'General Physics');
    setOptA(q.options?.[0]?.text || '');
    setOptABn(q.options?.[0]?.textBn || '');
    setOptB(q.options?.[1]?.text || '');
    setOptBBn(q.options?.[1]?.textBn || '');
    setOptC(q.options?.[2]?.text || '');
    setOptCBn(q.options?.[2]?.textBn || '');
    setOptD(q.options?.[3]?.text || '');
    setOptDBn(q.options?.[3]?.textBn || '');
    setCorrectOpt(q.correctOptionId || q.options?.[0]?.id || 'opt-a');
    setCorrectOptsMulti(q.correctOptionIds || ['opt-a']);
    setNumericalAns(String(q.numericalAnswer ?? 0));
    setNumericalTolerance(String(q.tolerance ?? 0.05));
    setTrueFalseAns(q.trueFalseAnswer ?? true);
    setAcceptableAnsText((q.acceptableAnswers || []).join(', '));
    setHintBn(q.hintBn || '');
    setHintEn(q.hintEn || '');
    setExplanationBn(q.explanationBn || '');
    setExplanationEn(q.explanationEn || '');
    setShowQuestionModal(true);
  };

  const openCreateBankQuestion = () => {
    setEditingBankId(null);
    resetQuestionFields();
    setShowBankModal(true);
  };

  const openEditBankQuestion = (q: BankQuestion) => {
    setEditingBankId(q.id);
    setQText(q.questionText);
    setQTextBn(q.questionTextBn || '');
    setQType(q.type || 'mcq');
    setQMarks(String(q.marks || 4));
    setQNegMarks(String(q.negativeMarks ?? 0.25));
    setQDifficulty((q.difficulty as 'easy' | 'medium' | 'hard') || 'medium');
    setQTopic(q.topic || 'Physics');
    setQChapter(q.chapter || q.topic || 'General Physics');
    setQSubject(q.subject || 'Physics');
    setQTagsText((q.tags || []).join(', '));
    setQSource(q.source || '');
    setQYear(String(q.year || ''));
    setQStatus(q.status || 'published');
    setOptA(q.options?.[0]?.text || '');
    setOptABn(q.options?.[0]?.textBn || '');
    setOptB(q.options?.[1]?.text || '');
    setOptBBn(q.options?.[1]?.textBn || '');
    setOptC(q.options?.[2]?.text || '');
    setOptCBn(q.options?.[2]?.textBn || '');
    setOptD(q.options?.[3]?.text || '');
    setOptDBn(q.options?.[3]?.textBn || '');
    setCorrectOpt(q.correctOptionId || q.options?.[0]?.id || 'opt-a');
    setCorrectOptsMulti(q.correctOptionIds || ['opt-a']);
    setNumericalAns(String(q.numericalAnswer ?? 0));
    setNumericalTolerance(String(q.tolerance ?? 0.05));
    setTrueFalseAns(q.trueFalseAnswer ?? true);
    setAcceptableAnsText((q.acceptableAnswers || []).join(', '));
    setHintBn(q.hintBn || '');
    setHintEn(q.hintEn || '');
    setExplanationBn(q.explanationBn || '');
    setExplanationEn(q.explanationEn || '');
    setShowBankModal(true);
  };

  const buildQuestionObject = (existingId?: string): Question => {
    const optionsNeeded = qType === 'mcq' || qType === 'multiple_select';
    return {
      id: existingId || 'q-' + Date.now() + '-' + Math.floor(Math.random() * 100),
      questionText: qText,
      questionTextBn: qTextBn || qText,
      type: qType,
      marks: parseInt(qMarks, 10) || 4,
      negativeMarks: parseFloat(qNegMarks) || 0,
      topic: qTopic,
      chapter: qChapter,
      difficulty: qDifficulty,
      hintBn: hintBn || undefined,
      hintEn: hintEn || undefined,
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
        ? { numericalAnswer: parseFloat(numericalAns) || 0, tolerance: parseFloat(numericalTolerance) || 0.05 }
        : {}),
      ...(qType === 'true_false' ? { trueFalseAnswer: trueFalseAns } : {}),
      ...(qType === 'short_answer'
        ? { acceptableAnswers: acceptableAnsText.split(',').map(s => s.trim()).filter(Boolean) }
        : {}),
      explanationBn: explanationBn || 'সূত্রের সাহায্যে গণনা করলে সঠিক উত্তর পাওয়া যায়।',
      explanationEn: explanationEn || explanationBn || 'Calculated using standard formula.'
    };
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExam || !qText) return;
    try {
      const payload = { ...buildQuestionObject(editingQuestionId || undefined), examId: selectedExam.id };
      const prevQuestions = selectedExam.questions || [];
      const updatedQuestions = editingQuestionId
        ? prevQuestions.map(q => (q.id === editingQuestionId ? payload : q))
        : [...prevQuestions, payload];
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

  const handleSaveBankQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qText) return;
    try {
      const base = buildQuestionObject(editingBankId || undefined);
      const res = await api.saveBankQuestion({
        ...base,
        ...(editingBankId ? { id: editingBankId } : {}),
        subject: qSubject,
        tags: qTagsText.split(',').map(s => s.trim()).filter(Boolean),
        source: qSource || undefined,
        year: qYear ? parseInt(qYear, 10) : undefined,
        status: qStatus
      });
      setShowBankModal(false);
      setEditingBankId(null);
      await loadQuestionBank();
      showToast(
        editingBankId
          ? `Saved Bank Question (v${res.question.version})`
          : `Created Bank Question (${res.question.status})`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save question');
    }
  };

  const handleReviewBankQuestion = async (qId: string, nextStatus: BankQuestion['status']) => {
    try {
      await api.reviewBankQuestion(qId, nextStatus);
      await loadQuestionBank();
      showToast(`Question status changed to ${nextStatus.toUpperCase()}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Status update failed');
    }
  };

  const handleViewVersions = async (q: BankQuestion) => {
    try {
      const versions = await api.getQuestionVersions(q.id);
      setVersionModalData({ question: q, versions });
    } catch (err) {
      console.error(err);
    }
  };

  const handleBulkAction = async (
    action: 'publish' | 'unpublish' | 'archive' | 'change_difficulty' | 'assign_topic',
    difficulty?: string
  ) => {
    if (selectedBankIds.length === 0) return;
    try {
      const res = await api.bulkQuestionBankAction({
        ids: selectedBankIds,
        action,
        difficulty,
        topic: action === 'assign_topic' ? bulkTopicInput || undefined : undefined
      });
      setSelectedBankIds([]);
      await loadQuestionBank();
      showToast(`Bulk ${action} applied to ${res.updatedCount} question(s).`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Bulk action failed');
    }
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.importBankQuestions({ format: importFormat, rawText: importRawText });
      setImportResult({ importedCount: res.importedCount, errors: res.errors });
      await loadQuestionBank(1);
      showToast(`Imported ${res.importedCount} valid question(s).`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Import failed';
      setImportResult({ importedCount: 0, errors: [{ row: 0, reason: message }] });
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

  const handleCloneBankToExam = async (sourceQ: BankQuestion) => {
    const target = exams.find(e => e.id === qBankTargetExamId);
    if (!target) return;
    const clonedQ: Question = {
      ...sourceQ,
      id: 'q-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      bankQuestionId: sourceQ.id,
      version: sourceQ.version || 1,
      examId: target.id
    };
    try {
      await api.saveExam({ ...target, questions: [...(target.questions || []), clonedQ] });
      onRefreshData?.();
      showToast(t(`"${target.title}" পরীক্ষায় প্রশ্নটি যোগ করা হয়েছে!`, `Attached question into "${target.title}"!`));
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveAsg = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.saveAssignment({
        ...(editingAsgId ? { id: editingAsgId } : {}),
        title: asgTitle,
        titleBn: asgTitleBn || asgTitle,
        description: asgDesc,
        descriptionBn: asgDesc,
        batchId: asgBatchId || '',
        courseId: asgCourseId || undefined,
        chapterTitle: asgChapter || undefined,
        topicTitle: asgTopic || undefined,
        subject: 'Physics',
        deadline: asgDeadline,
        totalMarks: parseInt(asgTotalMarks, 10) || 20,
        submissionType: asgSubmissionType,
        resubmissionRule: asgResubmissionRule,
        lateSubmissionAllowed: asgLateAllowed,
        latePenaltyPercent: asgLateAllowed ? parseFloat(asgLatePenalty) || 0 : 0,
        status: 'open',
        lifecycleStatus: 'open'
      });
      setShowAsgModal(false);
      setEditingAsgId(null);
      await loadAssignmentsDesk();
      showToast('Assignment saved and synced across Web & Mobile!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save assignment');
    }
  };

  const handleAdminOverrideGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideSub) return;
    try {
      await api.gradeAssignment({
        submissionId: overrideSub.id,
        marksAwarded: Number(overrideMarks),
        feedback: overrideFeedback,
        action: 'override',
        overrideReason: overrideReason || 'Admin score override'
      });
      setOverrideSub(null);
      await loadAssignmentsDesk();
      showToast('Assignment marks overridden and audit-logged.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Override failed');
    }
  };

  const openEvaluateAttempt = (att: ExamAttempt) => {
    const qs = att.questionSnapshots || exams.find(e => e.id === att.examId)?.questions || [];
    const init: Record<string, { marksAwarded: string; feedback: string }> = {};
    qs.filter(q => q.type === 'short_answer').forEach(q => {
      const existing = att.manualGrades?.[q.id];
      init[q.id] = {
        marksAwarded: existing ? String(existing.marksAwarded) : '0',
        feedback: existing?.feedback || ''
      };
    });
    setManualScoreInputs(init);
    setEvaluatingAttempt(att);
  };

  const handleSubmitManualAttemptGrade = async (finalize: boolean) => {
    if (!evaluatingAttempt) return;
    try {
      const grades: Record<string, { marksAwarded: number; feedback?: string }> = {};
      Object.keys(manualScoreInputs).forEach(qid => {
        const val = manualScoreInputs[qid];
        grades[qid] = { marksAwarded: Number(val.marksAwarded) || 0, feedback: val.feedback };
      });
      await api.evaluateExamAttempt(evaluatingAttempt.id, { grades, finalize });
      setEvaluatingAttempt(null);
      await loadEvaluationQueue();
      showToast(finalize ? 'Evaluation finalized! Ready to publish result.' : 'Evaluation draft saved.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save manual grade');
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-neutral-900 text-white text-xs font-bold shadow-xl border border-neutral-700 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#FF9933]" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Top Header */}
      <div className="bg-white dark:bg-neutral-900 p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF9933]"></span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">CMS Control 08 · Step 9</span>
          </div>
          <h3 className="text-lg font-black text-neutral-900 dark:text-white mt-0.5">
            {t('অ্যাসেসমেন্ট, প্রশ্ন ব্যাংক ও ফলাফল কন্ট্রোল', 'Assessments, Question Bank & Evaluation Control')}
          </h3>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            {t(
              'কেন্দ্রীয় প্রশ্ন ব্যাংক, ব্লুপ্রিন্ট পরীক্ষা, অ্যাসাইনমেন্ট, ম্যানুয়াল মূল্যায়ন এবং অ্যানালিটিক্স পরিচালনা করুন',
              'Manage reviewed question bank with versions, blueprint exams, assignments, manual grading, and analytics'
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {viewMode === 'question_bank' ? (
            <>
              <button
                type="button"
                onClick={() => { setImportResult(null); setShowImportModal(true); }}
                className="px-3.5 py-2.5 bg-neutral-900 text-white font-bold text-xs rounded-xl hover:bg-black flex items-center gap-1.5"
              >
                <Upload className="w-4 h-4 text-[#FF9933]" />
                <span>{t('CSV/JSON ইমপোর্ট', 'Bulk Import')}</span>
              </button>
              <button
                type="button"
                onClick={openCreateBankQuestion}
                className="px-4 py-2.5 bg-[#FF9933] text-black font-extrabold text-xs rounded-xl hover:bg-[#ffaa55] flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span>{t('নতুন ব্যাংক প্রশ্ন', 'New Bank Question')}</span>
              </button>
            </>
          ) : viewMode === 'assignments' ? (
            <button
              type="button"
              onClick={() => {
                setEditingAsgId(null);
                setAsgTitle('');
                setAsgTitleBn('');
                setAsgDesc('');
                setShowAsgModal(true);
              }}
              className="px-4 py-2.5 bg-[#FF9933] text-black font-extrabold text-xs rounded-xl hover:bg-[#ffaa55] flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>{t('নতুন অ্যাসাইনমেন্ট', 'Create Assignment')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={openCreateExam}
              className="px-4 py-2.5 bg-[#FF9933] text-black font-extrabold text-xs rounded-xl hover:bg-[#ffaa55] flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>{t('নতুন পরীক্ষা তৈরি করুন', 'Create New Exam')}</span>
            </button>
          )}
        </div>
      </div>

      {/* View Mode Switcher */}
      <div className="flex flex-wrap gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-2 text-xs font-bold">
        {[
          { id: 'builder', label: t('পরীক্ষা ও ব্লুপ্রিন্ট', `Exams (${exams.length})`), icon: Layers },
          { id: 'question_bank', label: t('কেন্দ্রীয় প্রশ্ন ব্যাংক', `Question Bank (${bankTotal || exams.reduce((s, e) => s + (e.questions?.length || 0), 0)})`), icon: Database },
          { id: 'assignments', label: t('অ্যাসাইনমেন্ট ও জমা', 'Assignments Desk'), icon: FileText },
          { id: 'evaluation', label: t('উত্তরপত্র মূল্যায়ন ও ফল প্রকাশ', 'Manual Grading & Results'), icon: Award },
          { id: 'analytics', label: t('অ্যাসেসমেন্ট অ্যানালিটিক্স', 'Analytics'), icon: BarChart3 },
          { id: 'taxonomy', label: t('ধরন ও কঠিনতা সেটিংস', 'Taxonomy Config'), icon: Sliders }
        ].map(tab => {
          const Icon = tab.icon;
          const active = viewMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id as typeof viewMode)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl transition-all ${
                active
                  ? 'bg-neutral-900 text-white shadow-xs dark:bg-white dark:text-black'
                  : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:text-black'
              }`}
            >
              <Icon className="w-4 h-4 text-[#FF9933]" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: EXAMS BUILDER */}
      {viewMode === 'builder' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-3">
            <div className="flex gap-1.5 overflow-x-auto text-[11px] font-bold">
              {(['all', 'active', 'upcoming', 'completed', 'archived'] as const).map(st => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-lg capitalize shrink-0 ${
                    statusFilter === st ? 'bg-[#FF9933] text-black' : 'bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300'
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
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs bg-white dark:bg-neutral-900 dark:text-white"
              />
            </div>

            <div className="space-y-2 max-h-[650px] overflow-y-auto pr-1">
              {filteredExams.map(ex => {
                const isSelected = selectedExam?.id === ex.id;
                return (
                  <div
                    key={ex.id}
                    onClick={() => setSelectedExam(ex)}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-neutral-900 text-white border-neutral-800 shadow-md'
                        : 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 shadow-xs'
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
                      {ex.questions?.length || 0} Qs • Results: {ex.resultStatus || 'published'} • Nav: {ex.allowedNavigation || 'free'}
                    </p>

                    <div className="flex items-center justify-between pt-3 mt-2 border-t border-neutral-200/20 text-[11px]">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={e => { e.stopPropagation(); handleDuplicateExam(ex.id); }}
                          className="flex items-center gap-1 font-bold text-[#FF9933]"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Duplicate</span>
                        </button>
                        <button
                          type="button"
                          onClick={e => { e.stopPropagation(); openEditExam(ex); }}
                          className={isSelected ? 'text-neutral-300 hover:text-white' : 'text-neutral-600 hover:text-black'}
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
                          className={ex.archived ? 'text-amber-400' : 'text-neutral-400 hover:text-amber-500'}
                        >
                          <Archive className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={e => { e.stopPropagation(); requestDeleteExam(ex); }}
                          className="text-red-400 hover:text-red-600"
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

          <div className="lg:col-span-2 space-y-4">
            {selectedExam ? (
              <div className="bg-white dark:bg-neutral-900 p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-neutral-100 dark:border-neutral-800">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-bold text-[#FF9933] uppercase">{selectedExam.subject} • {selectedExam.classLevel}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                        selectedExam.resultStatus === 'published' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                      }`}>
                        Results: {selectedExam.resultStatus || 'published'}
                      </span>
                    </div>
                    <h3 className="text-base font-black text-neutral-900 dark:text-white mt-1">
                      {selectedExam.titleBn || selectedExam.title}
                    </h3>
                    <p className="text-xs text-neutral-500 tabular-nums">
                      {selectedExam.durationMinutes} min • {selectedExam.totalMarks} Marks • Pass {selectedExam.passMarks} • -{selectedExam.negativeMarking} neg • Mode: {selectedExam.questionSelectionMode || 'manual'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handlePublishExamResults(selectedExam.id, selectedExam.resultStatus !== 'published')}
                      className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                        selectedExam.resultStatus === 'published'
                          ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200'
                          : 'bg-emerald-600 text-white'
                      }`}
                    >
                      {selectedExam.resultStatus === 'published' ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{selectedExam.resultStatus === 'published' ? 'Hide Results' : 'Publish Results'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditExam(selectedExam)}
                      className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs font-bold text-neutral-700 dark:text-neutral-200 flex items-center gap-1"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>{t('সেটিংস', 'Settings')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={openCreateQuestion}
                      className="px-4 py-2 bg-neutral-900 text-white font-extrabold text-xs rounded-xl hover:bg-black flex items-center gap-1.5 shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#FF9933]" />
                      <span>{t('প্রশ্ন যুক্ত করুন', 'Add Question')}</span>
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                    Exam Questions ({selectedExam.questions?.length || 0})
                  </h4>
                  <select
                    value={qDifficultyFilter}
                    onChange={e => setQDifficultyFilter(e.target.value as 'all' | 'easy' | 'medium' | 'hard')}
                    className="px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-bold bg-neutral-50 dark:bg-neutral-800 dark:text-white"
                  >
                    <option value="all">All Difficulties</option>
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>

                {(!selectedExam.questions || selectedExam.questions.length === 0) ? (
                  <div className="p-8 text-center bg-neutral-50 dark:bg-neutral-800/50 rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700 text-xs text-neutral-500 space-y-2">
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
                        <div key={q.id} className="p-4 bg-neutral-50 dark:bg-neutral-800/60 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="w-6 h-6 rounded-md bg-neutral-200 dark:bg-neutral-700 flex items-center justify-center font-bold text-[10px]">
                                Q{idx + 1}
                              </span>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                                {q.type.replace('_', ' ')} • {q.marks} Marks • {q.difficulty} • {q.topic} {q.version ? `• v${q.version}` : ''}
                              </span>
                            </div>

                            <div className="flex items-center gap-1">
                              <button type="button" onClick={() => handleMoveQuestion(idx, 'up')} disabled={idx === 0} className="p-1 text-neutral-400 hover:text-black disabled:opacity-30">
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button type="button" onClick={() => handleMoveQuestion(idx, 'down')} disabled={idx === selectedExam.questions.length - 1} className="p-1 text-neutral-400 hover:text-black disabled:opacity-30">
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button type="button" onClick={() => openEditQuestion(q)} className="p-1 text-neutral-500 hover:text-black">
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button type="button" onClick={() => handleDeleteQuestion(q.id)} className="text-neutral-400 hover:text-red-500 p-1">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <p className="font-bold text-neutral-900 dark:text-white">{q.questionTextBn || q.questionText}</p>
                          {q.questionTextBn && q.questionText && (
                            <p className="text-[11px] text-neutral-500">{q.questionText}</p>
                          )}

                          {q.options && q.options.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                              {q.options.map(opt => {
                                const isCorrect = opt.id === q.correctOptionId || (q.correctOptionIds && q.correctOptionIds.includes(opt.id));
                                return (
                                  <div
                                    key={opt.id}
                                    className={`p-2 rounded-lg border text-[11px] flex items-center justify-between ${
                                      isCorrect
                                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800 font-bold'
                                        : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
                                    }`}
                                  >
                                    <span>{opt.textBn || opt.text}</span>
                                    {isCorrect && <span className="text-[10px] text-emerald-600 font-extrabold uppercase">✓ Correct</span>}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-12 text-center bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-500">
                {t('বাম পাশ থেকে একটি পরীক্ষা নির্বাচন করুন অথবা নতুন পরীক্ষা তৈরি করুন।', 'Select an exam from the left list or create a new one.')}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: CENTRAL QUESTION BANK */}
      {viewMode === 'question_bank' && (
        <div className="bg-white dark:bg-neutral-900 p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={bankSearch}
                  onChange={e => setBankSearch(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') loadQuestionBank(1); }}
                  placeholder={t('প্রশ্ন, অধ্যায় বা টপিক খুঁজুন...', 'Search question, chapter, topic...')}
                  className="pl-8 pr-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-xs w-56 dark:text-white"
                />
              </div>
              <select
                value={bankStatusFilter}
                onChange={e => setBankStatusFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-bold dark:text-white"
              >
                <option value="all">All Statuses</option>
                <option value="draft">Draft</option>
                <option value="in_review">In Review</option>
                <option value="approved">Approved</option>
                <option value="published">Published</option>
                <option value="deprecated">Deprecated</option>
                <option value="archived">Archived</option>
              </select>
              <select
                value={bankDiffFilter}
                onChange={e => setBankDiffFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-bold dark:text-white"
              >
                <option value="all">All Difficulties</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
              <select
                value={bankTypeFilter}
                onChange={e => setBankTypeFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-bold dark:text-white"
              >
                <option value="all">All Types</option>
                <option value="mcq">MCQ</option>
                <option value="multiple_select">Multiple Select</option>
                <option value="numerical">Numerical</option>
                <option value="true_false">True / False</option>
                <option value="short_answer">Short Answer</option>
              </select>
              <button
                type="button"
                onClick={() => loadQuestionBank(1)}
                className="px-3 py-1.5 rounded-xl bg-neutral-900 text-white text-xs font-bold"
              >
                Filter
              </button>
            </div>

            <select
              value={qBankTargetExamId}
              onChange={e => setQBankTargetExamId(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-bold max-w-[230px] dark:text-white"
            >
              {exams.map(ex => (
                <option key={ex.id} value={ex.id}>Attach Target: {ex.title}</option>
              ))}
            </select>
          </div>

          {selectedBankIds.length > 0 && (
            <div className="p-3 rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-500/30 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-neutral-900 dark:text-white">
                {selectedBankIds.length} selected
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button type="button" onClick={() => handleBulkAction('publish')} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold">Publish</button>
                <button type="button" onClick={() => handleBulkAction('unpublish')} className="px-2.5 py-1 rounded-lg bg-neutral-700 text-white font-bold">Unpublish</button>
                <button type="button" onClick={() => handleBulkAction('archive')} className="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-bold">Archive</button>
                <button type="button" onClick={() => handleBulkAction('change_difficulty', 'hard')} className="px-2.5 py-1 rounded-lg bg-white border border-neutral-300 font-bold text-neutral-800">Set Hard</button>
                <input
                  type="text"
                  value={bulkTopicInput}
                  onChange={e => setBulkTopicInput(e.target.value)}
                  placeholder="Topic..."
                  className="px-2 py-1 rounded-lg border border-neutral-300 text-xs w-28"
                />
                <button type="button" onClick={() => handleBulkAction('assign_topic')} className="px-2.5 py-1 rounded-lg bg-neutral-900 text-white font-bold">Assign Topic</button>
              </div>
            </div>
          )}

          {bankLoading ? (
            <div className="p-8 text-center text-xs text-neutral-500">Loading Question Bank...</div>
          ) : (
            <div className="space-y-2.5">
              {bankItems.map(q => {
                const isChecked = selectedBankIds.includes(q.id);
                return (
                  <div key={q.id} className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedBankIds(prev => (isChecked ? prev.filter(id => id !== q.id) : [...prev, q.id]))
                        }
                        className="mt-0.5 text-neutral-500 hover:text-[#FF9933]"
                        aria-label="Select question"
                      >
                        {isChecked ? <CheckSquare className="w-4 h-4 text-[#FF9933]" /> : <Square className="w-4 h-4" />}
                      </button>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`px-2 py-0.5 rounded font-bold text-[10px] uppercase ${
                            q.status === 'published' ? 'bg-emerald-100 text-emerald-700' :
                            q.status === 'in_review' ? 'bg-amber-100 text-amber-800' :
                            q.status === 'archived' || q.status === 'deprecated' ? 'bg-neutral-200 text-neutral-600' :
                            'bg-blue-100 text-blue-700'
                          }`}>
                            {q.status.replace('_', ' ')}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-orange-50 text-[#FF9933] font-bold text-[10px] uppercase">{q.type}</span>
                          <span className="text-[11px] font-bold text-neutral-600 dark:text-neutral-300">
                            {q.subject} · {q.topic} · {q.difficulty} · v{q.version || 1}
                          </span>
                        </div>
                        <p className="font-bold text-neutral-900 dark:text-white">{q.questionTextBn || q.questionText}</p>
                        {q.questionTextBn && q.questionText && (
                          <p className="text-[11px] text-neutral-500">{q.questionText}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {q.status !== 'published' && (
                        <button
                          type="button"
                          onClick={() => handleReviewBankQuestion(q.id, 'published')}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-[11px]"
                        >
                          Publish
                        </button>
                      )}
                      {q.status === 'published' && (
                        <button
                          type="button"
                          onClick={() => handleReviewBankQuestion(q.id, 'deprecated')}
                          className="px-2.5 py-1.5 rounded-lg bg-neutral-200 text-neutral-700 font-bold text-[11px]"
                        >
                          Deprecate
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditBankQuestion(q)}
                        className="px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-600 font-bold text-[11px] flex items-center gap-1"
                      >
                        <Edit2 className="w-3 h-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleViewVersions(q)}
                        className="px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-600 font-bold text-[11px] flex items-center gap-1"
                      >
                        <History className="w-3 h-3" /> Versions
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCloneBankToExam(q)}
                        className="px-2.5 py-1.5 rounded-lg bg-neutral-900 text-white font-bold text-[11px] flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3 text-[#FF9933]" /> Attach
                      </button>
                    </div>
                  </div>
                );
              })}
              {bankItems.length === 0 && (
                <p className="p-8 text-center text-xs text-neutral-500">No matching questions in Question Bank.</p>
              )}
            </div>
          )}

          <div className="flex items-center justify-between pt-2 text-xs text-neutral-500">
            <span>Total: {bankTotal} questions · Page {bankPage} of {bankTotalPages}</span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={bankPage <= 1}
                onClick={() => loadQuestionBank(bankPage - 1)}
                className="px-3 py-1 rounded-lg border border-neutral-300 disabled:opacity-40 font-bold"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={bankPage >= bankTotalPages}
                onClick={() => loadQuestionBank(bankPage + 1)}
                className="px-3 py-1 rounded-lg border border-neutral-300 disabled:opacity-40 font-bold"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ADMIN ASSIGNMENTS DESK */}
      {viewMode === 'assignments' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-neutral-900 p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3">
            <h4 className="text-sm font-black text-neutral-900 dark:text-white">All Platform Assignments ({assignments.length})</h4>
            <div className="space-y-2.5 max-h-[600px] overflow-y-auto">
              {assignments.map(a => (
                <div
                  key={a.id}
                  onClick={() => setSelectedAssignmentId(a.id)}
                  className={`p-4 rounded-xl border cursor-pointer text-xs space-y-2 ${
                    selectedAssignmentId === a.id
                      ? 'border-[#FF9933] bg-orange-50/40 dark:bg-orange-950/20'
                      : 'border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-neutral-900 dark:text-white">{a.titleBn || a.title}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      a.status === 'open' ? 'bg-emerald-100 text-emerald-700' : 'bg-neutral-200 text-neutral-700'
                    }`}>
                      {a.lifecycleStatus || a.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-500">
                    Due: {a.deadline} · {a.totalMarks} Marks · Type: {a.submissionType || 'mixed'} · Resubmit: {a.resubmissionRule || 'until_deadline'}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        api.notifyAssignmentDeadline(a.id).then(() => showToast('Deadline reminder sent to students!'));
                      }}
                      className="px-2.5 py-1 rounded-lg bg-neutral-900 text-white text-[11px] font-bold flex items-center gap-1"
                    >
                      <Bell className="w-3 h-3 text-[#FF9933]" /> Remind Due
                    </button>
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        const next = a.status === 'open' ? 'closed' : 'open';
                        api.saveAssignment({ ...a, status: next, lifecycleStatus: next }).then(() => loadAssignmentsDesk());
                      }}
                      className="px-2.5 py-1 rounded-lg border border-neutral-300 text-[11px] font-bold"
                    >
                      {a.status === 'open' ? 'Close' : 'Reopen'}
                    </button>
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        api.saveAssignment({ ...a, archived: true, status: 'closed', lifecycleStatus: 'archived' }).then(() => loadAssignmentsDesk());
                      }}
                      className="px-2.5 py-1 rounded-lg border border-amber-300 text-amber-700 text-[11px] font-bold"
                    >
                      Archive
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-neutral-900 p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black text-neutral-900 dark:text-white">Submissions & Admin Override</h4>
              {selectedAssignmentId !== 'all' && (
                <button type="button" onClick={() => setSelectedAssignmentId('all')} className="text-xs text-[#FF9933] font-bold">
                  Show All
                </button>
              )}
            </div>
            <div className="space-y-2.5 max-h-[600px] overflow-y-auto">
              {submissions
                .filter(s => selectedAssignmentId === 'all' || s.assignmentId === selectedAssignmentId)
                .map(s => (
                  <div key={s.id} className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/50 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-neutral-900 dark:text-white">{s.studentName}</span>
                      <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-700 text-[10px] font-bold uppercase">{s.status}</span>
                    </div>
                    <p className="text-[11px] text-neutral-500">{s.assignmentTitle} · {s.fileName} {s.isLate ? '· LATE' : ''}</p>
                    {s.marksAwarded !== undefined && (
                      <p className="font-bold text-emerald-700">Marks: {s.marksAwarded} {s.overriddenBy ? `(Overridden by ${s.overriddenBy})` : ''}</p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {s.fileUrl && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const signed = await api.getSignedContentUrl({ type: 'assignment_submission', id: s.id, fileUrl: s.fileUrl });
                              const res = await fetch(signed.url);
                              const blob = await res.blob();
                              const u = URL.createObjectURL(blob);
                              const a = document.createElement('a');
                              a.href = u;
                              a.download = s.fileName || 'submission';
                              a.click();
                              URL.revokeObjectURL(u);
                            } catch (err) {
                              showToast(err instanceof Error ? err.message : 'Cannot download');
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-white border border-neutral-300 text-[11px] font-bold"
                        >
                          Download File
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setOverrideSub(s);
                          setOverrideMarks(String(s.marksAwarded ?? 0));
                          setOverrideFeedback(s.feedback || '');
                          setOverrideReason('');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#FF9933] text-black font-bold text-[11px]"
                      >
                        Evaluate / Override
                      </button>
                    </div>
                  </div>
                ))}
              {submissions.length === 0 && <p className="text-xs text-neutral-500 py-8 text-center">No assignment submissions yet.</p>}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: MANUAL EXAM EVALUATION & RESULT PUBLICATION */}
      {viewMode === 'evaluation' && (
        <div className="bg-white dark:bg-neutral-900 p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-black text-neutral-900 dark:text-white">
              Exam Evaluation & Result Publication Queue ({examAttempts.length})
            </h4>
            <div className="flex gap-2 text-xs font-bold">
              <button
                type="button"
                onClick={() => setEvalAttemptFilter('pending')}
                className={`px-3 py-1.5 rounded-xl ${evalAttemptFilter === 'pending' ? 'bg-neutral-900 text-white' : 'bg-neutral-100 text-neutral-600'}`}
              >
                Pending Manual / Hidden
              </button>
              <button
                type="button"
                onClick={() => setEvalAttemptFilter('all')}
                className={`px-3 py-1.5 rounded-xl ${evalAttemptFilter === 'all' ? 'bg-neutral-900 text-white' : 'bg-neutral-100 text-neutral-600'}`}
              >
                All Attempts
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {examAttempts
              .filter(a =>
                evalAttemptFilter === 'all'
                  ? true
                  : a.evaluationStatus === 'pending_manual' || a.evaluationStatus === 'manual_draft' || a.resultStatus !== 'published'
              )
              .map(att => (
                <div key={att.id} className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-neutral-900 dark:text-white">{att.studentName}</span>
                      <span className="text-neutral-500">· {att.examTitle}</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        att.evaluationStatus === 'pending_manual' || att.evaluationStatus === 'manual_draft'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}>
                        {att.evaluationStatus || 'auto_graded'}
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        att.resultStatus === 'published' ? 'bg-blue-100 text-blue-700' : 'bg-neutral-200 text-neutral-700'
                      }`}>
                        Result: {att.resultStatus || 'published'}
                      </span>
                    </div>
                    <p className="font-mono text-[11px] text-neutral-600 dark:text-neutral-300 tabular-nums">
                      Score: {att.score}/{att.totalMarks} ({att.percentage}%) · Correct {att.correctCount} / Wrong {att.incorrectCount} {att.autoSubmitted ? '· AUTO-SUBMITTED' : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {(att.questionSnapshots || []).some(q => q.type === 'short_answer') && (
                      <button
                        type="button"
                        onClick={() => openEvaluateAttempt(att)}
                        className="px-3 py-1.5 rounded-lg bg-[#FF9933] text-black font-bold"
                      >
                        Grade Manual Answers
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await api.publishAttemptResult(att.id, att.resultStatus !== 'published');
                          await loadEvaluationQueue();
                          showToast('Attempt result publication updated.');
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : 'Cannot publish');
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-neutral-900 text-white font-bold"
                    >
                      {att.resultStatus === 'published' ? 'Hide Result' : 'Publish Result'}
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* TAB 5: ANALYTICS */}
      {viewMode === 'analytics' && analyticsReport && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800">
              <p className="text-[11px] text-neutral-500 font-bold">Total Attempts</p>
              <p className="text-2xl font-black font-mono tabular-nums mt-1">{analyticsReport.summary.totalAttempts}</p>
              <p className="text-[10px] text-emerald-600 font-bold">{analyticsReport.summary.completionRate}% completion rate</p>
            </div>
            <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800">
              <p className="text-[11px] text-neutral-500 font-bold">Avg Exam Score</p>
              <p className="text-2xl font-black font-mono tabular-nums mt-1 text-[#FF9933]">{analyticsReport.summary.avgScorePercent}%</p>
              <p className="text-[10px] text-neutral-500 font-bold">Avg time: {analyticsReport.summary.avgTimeSeconds}s</p>
            </div>
            <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800">
              <p className="text-[11px] text-neutral-500 font-bold">Question Bank</p>
              <p className="text-2xl font-black font-mono tabular-nums mt-1">{analyticsReport.summary.questionBankSize}</p>
              <p className="text-[10px] text-amber-600 font-bold">{analyticsReport.summary.questionsAwaitingReview} awaiting review</p>
            </div>
            <div className="bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800">
              <p className="text-[11px] text-neutral-500 font-bold">Pending Grading</p>
              <p className="text-2xl font-black font-mono tabular-nums mt-1">
                {analyticsReport.summary.pendingAssignmentEvaluations + analyticsReport.summary.pendingManualExamEvaluations}
              </p>
              <p className="text-[10px] text-neutral-500 font-bold">
                {analyticsReport.summary.pendingAssignmentEvaluations} asg · {analyticsReport.summary.pendingManualExamEvaluations} exam
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-neutral-900 p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3">
              <h4 className="text-sm font-black">Topic Performance</h4>
              {analyticsReport.topicPerformance.map(tp => (
                <div key={tp.topic} className="space-y-1 text-xs">
                  <div className="flex justify-between font-bold">
                    <span>{tp.topic}</span>
                    <span className="font-mono tabular-nums">{tp.accuracyPercent}% ({tp.attempts} attempts)</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                    <div className="h-full bg-[#FF9933]" style={{ width: `${tp.accuracyPercent}%` }} />
                  </div>
                </div>
              ))}
              {analyticsReport.topicPerformance.length === 0 && <p className="text-xs text-neutral-500">No topic attempt data yet.</p>}
            </div>

            <div className="bg-white dark:bg-neutral-900 p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3">
              <h4 className="text-sm font-black">Difficulty Accuracy & Common Mistakes</h4>
              <div className="grid grid-cols-3 gap-2">
                {analyticsReport.difficultyPerformance.map(dp => (
                  <div key={dp.difficulty} className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 text-center text-xs">
                    <p className="uppercase font-bold text-neutral-500">{dp.difficulty}</p>
                    <p className="text-lg font-black font-mono tabular-nums">{dp.accuracyPercent}%</p>
                    <p className="text-[10px] text-neutral-400">{dp.attempts} Qs</p>
                  </div>
                ))}
              </div>
              <div className="space-y-2 pt-2">
                {analyticsReport.commonMistakes.slice(0, 4).map(m => (
                  <div key={m.questionId} className="p-2.5 rounded-lg bg-red-50/50 border border-red-100 text-xs flex justify-between gap-2">
                    <span className="line-clamp-1 font-semibold">{m.questionText}</span>
                    <span className="font-mono font-bold text-red-600 shrink-0">{m.wrongCount} wrong</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: TAXONOMY CONFIG */}
      {viewMode === 'taxonomy' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-neutral-900 p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-4">
            <h4 className="text-sm font-black">Configurable Assessment Types ({assessmentTypes.length})</h4>
            <div className="space-y-2">
              {assessmentTypes.map(at => (
                <div key={at.id} className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold">{at.labelBn} ({at.label})</p>
                    <p className="text-[10px] text-neutral-500 uppercase font-mono">{at.code} · {at.category}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => api.deleteAssessmentType(at.id).then(setAssessmentTypes)}
                    className="text-red-500 hover:text-red-700 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <form
              onSubmit={async e => {
                e.preventDefault();
                if (!newTypeCode || !newTypeLabel) return;
                const updated = await api.saveAssessmentType({
                  code: newTypeCode,
                  label: newTypeLabel,
                  labelBn: newTypeLabelBn || newTypeLabel,
                  category: newTypeCategory
                });
                setAssessmentTypes(updated);
                setNewTypeCode('');
                setNewTypeLabel('');
                setNewTypeLabelBn('');
                showToast('Assessment type saved!');
              }}
              className="grid grid-cols-2 gap-2 pt-2 border-t border-neutral-100"
            >
              <input type="text" placeholder="code (e.g. unit_test)" value={newTypeCode} onChange={e => setNewTypeCode(e.target.value)} className="px-3 py-2 rounded-xl border border-neutral-300 text-xs" />
              <input type="text" placeholder="Label (EN)" value={newTypeLabel} onChange={e => setNewTypeLabel(e.target.value)} className="px-3 py-2 rounded-xl border border-neutral-300 text-xs" />
              <input type="text" placeholder="Label (BN)" value={newTypeLabelBn} onChange={e => setNewTypeLabelBn(e.target.value)} className="px-3 py-2 rounded-xl border border-neutral-300 text-xs" />
              <select value={newTypeCategory} onChange={e => setNewTypeCategory(e.target.value as 'assignment' | 'practice' | 'exam')} className="px-3 py-2 rounded-xl border border-neutral-300 text-xs bg-white">
                <option value="exam">Exam</option>
                <option value="practice">Practice</option>
                <option value="assignment">Assignment</option>
              </select>
              <button type="submit" className="col-span-2 py-2 bg-[#FF9933] text-black font-extrabold text-xs rounded-xl">
                Add Assessment Type
              </button>
            </form>
          </div>

          <div className="bg-white dark:bg-neutral-900 p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-3">
            <h4 className="text-sm font-black">Difficulty Levels ({difficultyLevels.length})</h4>
            {difficultyLevels.map(dl => (
              <div key={dl.id} className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold">{dl.labelBn} ({dl.label})</p>
                  <p className="text-[10px] text-neutral-500 font-mono">code: {dl.code}</p>
                </div>
                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[10px] font-bold">ACTIVE</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODAL: CREATE / EDIT EXAM */}
      {showExamModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-xl w-full p-6 border border-neutral-200 dark:border-neutral-700 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <h3 className="text-base font-bold">{editingExamId ? 'Edit Exam Settings' : 'Create Exam / Mock Test'}</h3>
            <form onSubmit={handleSaveExam} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Exam Title (BN) *</label>
                  <input type="text" required value={examTitleBn} onChange={e => setExamTitleBn(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Exam Title (EN) *</label>
                  <input type="text" required value={examTitle} onChange={e => setExamTitle(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Assessment Type</label>
                  <select value={assessmentType} onChange={e => setAssessmentType(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white">
                    {assessmentTypes.filter(t => t.category !== 'assignment').map(at => (
                      <option key={at.id} value={at.code}>{at.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Program</label>
                  <select value={programId} onChange={e => setProgramId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white">
                    <option value="">General</option>
                    {programs.filter(p => !p.archived).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Batch (Optional)</label>
                  <select value={batchId} onChange={e => setBatchId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white">
                    <option value="">All Batches</option>
                    {batches.filter(b => !b.archived).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Duration (Mins)</label>
                  <input type="number" value={durationMinutes} onChange={e => setDurationMinutes(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Total Marks</label>
                  <input type="number" value={totalMarks} onChange={e => setTotalMarks(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Pass Marks</label>
                  <input type="number" value={passMarks} onChange={e => setPassMarks(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Question Selection</label>
                  <select value={questionSelectionMode} onChange={e => setQuestionSelectionMode(e.target.value as 'manual' | 'random' | 'blueprint')} className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white font-bold">
                    <option value="manual">Manual / Editor</option>
                    <option value="random">Random Pool</option>
                    <option value="blueprint">Blueprint Rules</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Navigation</label>
                  <select value={allowedNavigation} onChange={e => setAllowedNavigation(e.target.value as 'free' | 'sequential')} className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white">
                    <option value="free">Free Navigation</option>
                    <option value="sequential">Sequential Only</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Result Release</label>
                  <select value={resultPublicationMode} onChange={e => setResultPublicationMode(e.target.value as 'immediate' | 'manual' | 'scheduled')} className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white font-bold">
                    <option value="immediate">Immediate</option>
                    <option value="manual">Manual Publish</option>
                    <option value="scheduled">Scheduled / Pending</option>
                  </select>
                </div>
              </div>

              {questionSelectionMode === 'random' && (
                <div>
                  <label className="block font-semibold mb-1">Random Question Count from Bank</label>
                  <input type="number" min="1" value={randomPoolCount} onChange={e => setRandomPoolCount(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
                </div>
              )}

              {questionSelectionMode === 'blueprint' && (
                <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-bold">Blueprint Selection Rules</span>
                    <button
                      type="button"
                      onClick={() => setBlueprintRules(prev => [...prev, { chapter: 'all', topic: 'all', difficulty: 'medium', count: 2 }])}
                      className="text-[#FF9933] font-bold"
                    >
                      + Add Rule
                    </button>
                  </div>
                  {blueprintRules.map((rule, rIdx) => (
                    <div key={rIdx} className="grid grid-cols-3 gap-2">
                      <input type="text" value={rule.topic || 'all'} onChange={e => setBlueprintRules(prev => prev.map((r, i) => i === rIdx ? { ...r, topic: e.target.value } : r))} placeholder="Topic (or all)" className="px-2 py-1 rounded border border-neutral-300" />
                      <select value={rule.difficulty || 'all'} onChange={e => setBlueprintRules(prev => prev.map((r, i) => i === rIdx ? { ...r, difficulty: e.target.value } : r))} className="px-2 py-1 rounded border border-neutral-300 bg-white">
                        <option value="all">Any Difficulty</option>
                        <option value="easy">Easy</option>
                        <option value="medium">Medium</option>
                        <option value="hard">Hard</option>
                      </select>
                      <input type="number" min="1" value={rule.count} onChange={e => setBlueprintRules(prev => prev.map((r, i) => i === rIdx ? { ...r, count: parseInt(e.target.value, 10) || 1 } : r))} className="px-2 py-1 rounded border border-neutral-300" />
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Negative Marking</label>
                  <input type="number" step="0.25" value={negativeMarking} onChange={e => setNegativeMarking(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Max Attempts</label>
                  <input type="number" value={maxAttempts} onChange={e => setMaxAttempts(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Status</label>
                  <select value={examStatus} onChange={e => setExamStatus(e.target.value as 'upcoming' | 'active' | 'completed')} className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white font-bold">
                    <option value="active">Active</option>
                    <option value="upcoming">Upcoming</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input type="checkbox" checked={randomizeQuestions} onChange={e => setRandomizeQuestions(e.target.checked)} className="accent-[#FF9933]" />
                  <span>Randomize Questions</span>
                </label>
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input type="checkbox" checked={shuffleOptions} onChange={e => setShuffleOptions(e.target.checked)} className="accent-[#FF9933]" />
                  <span>Shuffle Options</span>
                </label>
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input type="checkbox" checked={showExplanations} onChange={e => setShowExplanations(e.target.checked)} className="accent-[#FF9933]" />
                  <span>Show Solutions After Publish</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowExamModal(false)} className="px-4 py-2 rounded-xl border border-neutral-300 font-semibold">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-[#FF9933] text-black font-extrabold rounded-xl">{editingExamId ? 'Save Exam' : 'Create Exam'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD/EDIT EXAM QUESTION OR BANK QUESTION */}
      {(showQuestionModal || showBankModal) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-xl w-full p-6 border border-neutral-200 dark:border-neutral-700 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <h3 className="text-base font-bold">
              {showBankModal
                ? editingBankId ? 'Edit Central Question Bank Item (Auto-Versions Published)' : 'Create Central Question Bank Item'
                : editingQuestionId ? 'Edit Exam Question' : 'Add Question to Exam'}
            </h3>
            <form onSubmit={showBankModal ? handleSaveBankQuestion : handleSaveQuestion} className="space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Type</label>
                  <select value={qType} onChange={e => setQType(e.target.value as QuestionType)} className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white font-bold">
                    <option value="mcq">MCQ (Single)</option>
                    <option value="multiple_select">Multiple Select</option>
                    <option value="numerical">Numerical</option>
                    <option value="true_false">True / False</option>
                    <option value="short_answer">Short Answer (Manual)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Marks</label>
                  <input type="number" value={qMarks} onChange={e => setQMarks(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Difficulty</label>
                  <select value={qDifficulty} onChange={e => setQDifficulty(e.target.value as 'easy' | 'medium' | 'hard')} className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white">
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Chapter</label>
                  <input type="text" value={qChapter} onChange={e => setQChapter(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Topic *</label>
                  <input type="text" required value={qTopic} onChange={e => setQTopic(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
                </div>
              </div>

              {showBankModal && (
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Tags (comma sep)</label>
                    <input type="text" value={qTagsText} onChange={e => setQTagsText(e.target.value)} placeholder="optics, pyq" className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Source / Year</label>
                    <input type="text" value={qSource} onChange={e => setQSource(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Workflow Status</label>
                    <select value={qStatus} onChange={e => setQStatus(e.target.value as BankQuestion['status'])} className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white font-bold">
                      <option value="draft">Draft</option>
                      <option value="in_review">In Review</option>
                      <option value="approved">Approved</option>
                      <option value="published">Published</option>
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="block font-semibold mb-1">Question Statement (Bengali)</label>
                <textarea rows={2} value={qTextBn} onChange={e => setQTextBn(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Question Statement (English) *</label>
                <textarea required rows={2} value={qText} onChange={e => setQText(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
              </div>

              {(qType === 'mcq' || qType === 'multiple_select') && (
                <div className="space-y-2 pt-1 border-t border-neutral-100">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">Options</span>
                    {qType === 'mcq' && (
                      <select value={correctOpt} onChange={e => setCorrectOpt(e.target.value)} className="px-2.5 py-1 rounded-lg border border-neutral-300 bg-white font-bold">
                        <option value="opt-a">Correct: Option A</option>
                        <option value="opt-b">Correct: Option B</option>
                        <option value="opt-c">Correct: Option C</option>
                        <option value="opt-d">Correct: Option D</option>
                      </select>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input type="text" required value={optABn} onChange={e => setOptABn(e.target.value)} placeholder="Option A" className="px-3 py-2 rounded-xl border border-neutral-300" />
                    <input type="text" required value={optBBn} onChange={e => setOptBBn(e.target.value)} placeholder="Option B" className="px-3 py-2 rounded-xl border border-neutral-300" />
                    <input type="text" required value={optCBn} onChange={e => setOptCBn(e.target.value)} placeholder="Option C" className="px-3 py-2 rounded-xl border border-neutral-300" />
                    <input type="text" required value={optDBn} onChange={e => setOptDBn(e.target.value)} placeholder="Option D" className="px-3 py-2 rounded-xl border border-neutral-300" />
                  </div>
                  {qType === 'multiple_select' && (
                    <div className="flex flex-wrap gap-2">
                      {(['opt-a', 'opt-b', 'opt-c', 'opt-d'] as const).map(optId => (
                        <label key={optId} className="inline-flex items-center gap-1 font-bold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={correctOptsMulti.includes(optId)}
                            onChange={() => setCorrectOptsMulti(prev => prev.includes(optId) ? prev.filter(x => x !== optId) : [...prev, optId])}
                            className="accent-[#FF9933]"
                          />
                          <span>{optId.toUpperCase()}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {qType === 'numerical' && (
                <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-neutral-50 border border-neutral-200">
                  <div>
                    <label className="block font-semibold mb-1">Exact Numerical Answer *</label>
                    <input type="number" step="any" value={numericalAns} onChange={e => setNumericalAns(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300 font-mono" />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Tolerance (±)</label>
                    <input type="number" step="0.01" value={numericalTolerance} onChange={e => setNumericalTolerance(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300 font-mono" />
                  </div>
                </div>
              )}

              {qType === 'true_false' && (
                <select value={trueFalseAns ? 'true' : 'false'} onChange={e => setTrueFalseAns(e.target.value === 'true')} className="w-full px-3 py-2 rounded-xl border border-neutral-300 bg-white font-bold">
                  <option value="true">True</option>
                  <option value="false">False</option>
                </select>
              )}

              {qType === 'short_answer' && (
                <input type="text" value={acceptableAnsText} onChange={e => setAcceptableAnsText(e.target.value)} placeholder="Reference answer rubric / keywords (manually graded in exams)" className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Hint (Optional)</label>
                  <input type="text" value={hintEn} onChange={e => setHintEn(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Negative Marks</label>
                  <input type="number" step="0.25" value={qNegMarks} onChange={e => setQNegMarks(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Solution Explanation</label>
                <textarea rows={2} value={explanationBn} onChange={e => setExplanationBn(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => { setShowQuestionModal(false); setShowBankModal(false); }} className="px-4 py-2 rounded-xl border border-neutral-300 font-semibold">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-[#FF9933] text-black font-extrabold rounded-xl">Save Question</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: VERSION HISTORY */}
      {versionModalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-lg w-full p-6 border border-neutral-200 dark:border-neutral-700 space-y-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black">Version History · Current v{versionModalData.question.version}</h3>
              <button type="button" onClick={() => setVersionModalData(null)} className="text-xs font-bold text-neutral-500">Close</button>
            </div>
            {versionModalData.versions.length === 0 ? (
              <p className="text-xs text-neutral-500">No historical edits recorded yet. Editing a published question creates a snapshot automatically.</p>
            ) : (
              <div className="space-y-2.5 text-xs">
                {versionModalData.versions.map(v => (
                  <div key={v.id} className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 space-y-1">
                    <div className="flex justify-between font-bold">
                      <span>Version v{v.version}</span>
                      <span className="text-neutral-500">{v.changedByName} · {new Date(v.changedAt).toLocaleString()}</span>
                    </div>
                    <p className="text-neutral-600 dark:text-neutral-300">{v.changeSummary}</p>
                    <p className="text-[11px] text-neutral-500">Previous: {v.snapshot.questionText}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: BULK IMPORT */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-xl w-full p-6 border border-neutral-200 dark:border-neutral-700 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-black">Bulk Question Import (Validated CSV / JSON)</h3>
              <button type="button" onClick={() => setShowImportModal(false)} className="text-xs font-bold text-neutral-500">Close</button>
            </div>
            <form onSubmit={handleImportSubmit} className="space-y-3 text-xs">
              <div className="flex gap-2">
                <button type="button" onClick={() => setImportFormat('csv')} className={`px-3 py-1 rounded-lg font-bold ${importFormat === 'csv' ? 'bg-neutral-900 text-white' : 'bg-neutral-100'}`}>CSV</button>
                <button type="button" onClick={() => setImportFormat('json')} className={`px-3 py-1 rounded-lg font-bold ${importFormat === 'json' ? 'bg-neutral-900 text-white' : 'bg-neutral-100'}`}>JSON Array</button>
              </div>
              <textarea rows={7} value={importRawText} onChange={e => setImportRawText(e.target.value)} className="w-full p-3 rounded-xl border border-neutral-300 font-mono text-[11px]" />
              {importResult && (
                <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 space-y-1">
                  <p className="font-bold text-emerald-700">Imported: {importResult.importedCount}</p>
                  {importResult.errors.map((er, i) => (
                    <p key={i} className="text-red-600 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" /> Row {er.row}: {er.reason}
                    </p>
                  ))}
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowImportModal(false)} className="px-4 py-2 rounded-xl border border-neutral-300 font-bold">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#FF9933] text-black font-extrabold">Validate & Import</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADMIN CREATE ASSIGNMENT */}
      {showAsgModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-lg w-full p-6 border border-neutral-200 space-y-4">
            <h3 className="text-sm font-black">Create Assignment (Admin)</h3>
            <form onSubmit={handleSaveAsg} className="space-y-3 text-xs">
              <input type="text" required placeholder="Title (EN)" value={asgTitle} onChange={e => setAsgTitle(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
              <input type="text" placeholder="Title (BN)" value={asgTitleBn} onChange={e => setAsgTitleBn(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
              <textarea rows={2} required placeholder="Instructions..." value={asgDesc} onChange={e => setAsgDesc(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
              <div className="grid grid-cols-2 gap-2">
                <select value={asgBatchId} onChange={e => setAsgBatchId(e.target.value)} className="px-3 py-2 rounded-xl border border-neutral-300 bg-white">
                  <option value="">All / No Batch</option>
                  {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
                <select value={asgCourseId} onChange={e => setAsgCourseId(e.target.value)} className="px-3 py-2 rounded-xl border border-neutral-300 bg-white">
                  <option value="">All / No Course</option>
                  {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="text" placeholder="Chapter" value={asgChapter} onChange={e => setAsgChapter(e.target.value)} className="px-3 py-2 rounded-xl border border-neutral-300" />
                <input type="text" placeholder="Topic" value={asgTopic} onChange={e => setAsgTopic(e.target.value)} className="px-3 py-2 rounded-xl border border-neutral-300" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input type="date" value={asgDeadline} onChange={e => setAsgDeadline(e.target.value)} className="px-3 py-2 rounded-xl border border-neutral-300" />
                <input type="number" value={asgTotalMarks} onChange={e => setAsgTotalMarks(e.target.value)} placeholder="Marks" className="px-3 py-2 rounded-xl border border-neutral-300" />
                <select value={asgSubmissionType} onChange={e => setAsgSubmissionType(e.target.value as AssignmentSubmissionType)} className="px-3 py-2 rounded-xl border border-neutral-300 bg-white">
                  <option value="mixed">Mixed</option>
                  <option value="pdf">PDF Only</option>
                  <option value="image">Image Only</option>
                  <option value="text">Text Only</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select value={asgResubmissionRule} onChange={e => setAsgResubmissionRule(e.target.value as AssignmentResubmissionRule)} className="px-3 py-2 rounded-xl border border-neutral-300 bg-white">
                  <option value="until_deadline">Resubmit Until Deadline</option>
                  <option value="one">One Resubmission</option>
                  <option value="multiple">Multiple Resubmissions</option>
                  <option value="teacher_request">Only If Teacher Requests</option>
                  <option value="none">No Resubmission</option>
                </select>
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-1 font-bold">
                    <input type="checkbox" checked={asgLateAllowed} onChange={e => setAsgLateAllowed(e.target.checked)} className="accent-[#FF9933]" /> Late %
                  </label>
                  <input type="number" value={asgLatePenalty} onChange={e => setAsgLatePenalty(e.target.value)} className="w-16 px-2 py-1 rounded border border-neutral-300" />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowAsgModal(false)} className="px-4 py-2 rounded-xl border border-neutral-300 font-bold">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#FF9933] text-black font-extrabold">Save Assignment</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADMIN ASSIGNMENT OVERRIDE */}
      {overrideSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-md w-full p-6 border border-neutral-200 space-y-3 text-xs">
            <h3 className="text-sm font-black">Override Assignment Score · {overrideSub.studentName}</h3>
            <form onSubmit={handleAdminOverrideGrade} className="space-y-3">
              <input type="number" step="0.5" value={overrideMarks} onChange={e => setOverrideMarks(e.target.value)} placeholder="Marks Awarded" className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
              <textarea rows={2} value={overrideFeedback} onChange={e => setOverrideFeedback(e.target.value)} placeholder="Feedback" className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
              <input type="text" required value={overrideReason} onChange={e => setOverrideReason(e.target.value)} placeholder="Override Reason (Audit Log)" className="w-full px-3 py-2 rounded-xl border border-neutral-300" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setOverrideSub(null)} className="px-3 py-1.5 rounded-lg border border-neutral-300 font-bold">Cancel</button>
                <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#FF9933] text-black font-extrabold">Publish Override</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: MANUAL EXAM GRADING */}
      {evaluatingAttempt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-xl w-full p-6 border border-neutral-200 space-y-4 max-h-[85vh] overflow-y-auto text-xs">
            <h3 className="text-sm font-black">Manual Answer Evaluation · {evaluatingAttempt.studentName}</h3>
            {(evaluatingAttempt.questionSnapshots || [])
              .filter(q => q.type === 'short_answer')
              .map(q => (
                <div key={q.id} className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 space-y-2">
                  <p className="font-bold">{q.questionTextBn || q.questionText} (Max {q.marks} Marks)</p>
                  <div className="p-2.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 text-neutral-700 dark:text-neutral-200">
                    Student Answer: {String(evaluatingAttempt.answers?.[q.id] || 'No answer')}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="number"
                      min="0"
                      max={q.marks}
                      step="0.5"
                      value={manualScoreInputs[q.id]?.marksAwarded ?? '0'}
                      onChange={e =>
                        setManualScoreInputs(prev => ({
                          ...prev,
                          [q.id]: { ...(prev[q.id] || { feedback: '' }), marksAwarded: e.target.value }
                        }))
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-neutral-300 font-bold"
                    />
                    <input
                      type="text"
                      value={manualScoreInputs[q.id]?.feedback ?? ''}
                      onChange={e =>
                        setManualScoreInputs(prev => ({
                          ...prev,
                          [q.id]: { ...(prev[q.id] || { marksAwarded: '0' }), feedback: e.target.value }
                        }))
                      }
                      placeholder="Examiner feedback..."
                      className="col-span-2 px-2.5 py-1.5 rounded-lg border border-neutral-300"
                    />
                  </div>
                </div>
              ))}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEvaluatingAttempt(null)} className="px-3 py-1.5 rounded-lg border border-neutral-300 font-bold">Cancel</button>
              <button type="button" onClick={() => handleSubmitManualAttemptGrade(false)} className="px-3 py-1.5 rounded-lg bg-neutral-800 text-white font-bold">Save Draft</button>
              <button type="button" onClick={() => handleSubmitManualAttemptGrade(true)} className="px-4 py-1.5 rounded-lg bg-[#FF9933] text-black font-extrabold">Finalize Evaluation</button>
            </div>
          </div>
        </div>
      )}

      <CriticalConfirmModal config={criticalConfirm} lang={lang} onClose={() => setCriticalConfirm(null)} />
    </div>
  );
};
