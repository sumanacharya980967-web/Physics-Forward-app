import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Exam, ExamAttempt, Question } from '../../types';
import { api } from '../../services/api';
import confetti from 'canvas-confetti';
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Bookmark,
  ArrowLeft,
  ArrowRight,
  Trophy,
  BarChart3,
  FileText,
  Play,
  ShieldCheck,
  WifiOff,
  RefreshCw,
  Lock
} from 'lucide-react';

interface ExamPortalProps {
  exam: Exam;
  onExit: () => void;
  compactMobile?: boolean;
}

export const ExamPortal: React.FC<ExamPortalProps> = ({ exam, onExit, compactMobile = false }) => {
  const { user } = useAuth();
  const { t, lang } = useLanguage();

  const [hasStarted, setHasStarted] = useState(false);
  const [startingExam, setStartingExam] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const [wasResumed, setWasResumed] = useState(false);
  const [activeExamData, setActiveExamData] = useState<Exam>(exam);
  const [solutionQuestions, setSolutionQuestions] = useState<Question[]>(exam.questions || []);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [maxReachedIdx, setMaxReachedIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | number | boolean | string[]>>({});
  const [markedForReview, setMarkedForReview] = useState<Record<string, boolean>>({});
  const [timeLeftSeconds, setTimeLeftSeconds] = useState(Math.max(60, exam.durationMinutes * 60));
  const [syncState, setSyncState] = useState<'synced' | 'saving' | 'queued'>('synced');
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [attemptResult, setAttemptResult] = useState<ExamAttempt | null>(null);

  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const submitLockRef = useRef(false);
  const draftStorageKey = `pf_exam_draft_${user?.id || 'anon'}_${exam.id}`;

  const questions = activeExamData.questions || [];
  const currentQ: Question | undefined = questions[currentIdx] || questions[0];
  const isSequentialNav = activeExamData.allowedNavigation === 'sequential';

  const handleStartExamSession = async () => {
    setStartingExam(true);
    setStartError(null);
    try {
      const res = await api.startExam(exam.id);
      if (res?.exam) setActiveExamData(res.exam);
      if (res?.session) {
        setSessionId(res.session.id);
        setWasResumed(Boolean(res.resumed));
        let initialAnswers = res.session.answers || {};
        let initialMarked = res.session.markedForReview || {};
        try {
          const cachedRaw = localStorage.getItem(draftStorageKey);
          if (cachedRaw) {
            const cached = JSON.parse(cachedRaw);
            if (cached?.sessionId === res.session.id && cached?.answers) {
              initialAnswers = { ...initialAnswers, ...cached.answers };
              initialMarked = { ...initialMarked, ...(cached.markedForReview || {}) };
            }
          }
        } catch {
          // ignore localStorage parse issue
        }
        setAnswers(initialAnswers);
        setMarkedForReview(initialMarked);
      }
      if (typeof res?.remainingSeconds === 'number') {
        setTimeLeftSeconds(Math.max(1, res.remainingSeconds));
      }
      setHasStarted(true);
    } catch (err) {
      setStartError(err instanceof Error ? err.message : t('পরীক্ষা শুরু করা যায়নি।', 'Unable to start exam session.'));
    } finally {
      setStartingExam(false);
    }
  };

  // Server-synced countdown once exam is started
  useEffect(() => {
    if (!hasStarted || attemptResult) return;
    const interval = setInterval(() => {
      setTimeLeftSeconds(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          if (!submitLockRef.current) {
            handleSubmitExam();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [hasStarted, attemptResult]);

  // Retry queued offline state every 8s when offline_queued
  useEffect(() => {
    if (!hasStarted || attemptResult || syncState !== 'queued') return;
    const retryInterval = setInterval(() => {
      flushServerStateSave(answers, markedForReview);
    }, 8000);
    return () => clearInterval(retryInterval);
  }, [hasStarted, attemptResult, syncState, answers, markedForReview, sessionId]);

  const flushServerStateSave = async (
    nextAnswers: Record<string, string | number | boolean | string[]>,
    nextMarked: Record<string, boolean>
  ) => {
    if (!hasStarted || attemptResult) return;
    setSyncState('saving');
    try {
      const res = await api.saveExamState(exam.id, nextAnswers, nextMarked, sessionId);
      if (typeof res?.remainingSeconds === 'number') {
        setTimeLeftSeconds(Math.max(0, res.remainingSeconds));
      }
      setSyncState('synced');
      try {
        localStorage.removeItem(draftStorageKey);
      } catch {
        // ignore
      }
    } catch {
      setSyncState('queued');
    }
  };

  // Persist in-progress state to backend & localStorage queue on changes
  const scheduleServerStateSave = (
    nextAnswers: Record<string, string | number | boolean | string[]>,
    nextMarked: Record<string, boolean>
  ) => {
    if (!hasStarted || attemptResult) return;
    try {
      localStorage.setItem(
        draftStorageKey,
        JSON.stringify({ sessionId, answers: nextAnswers, markedForReview: nextMarked, savedAt: Date.now() })
      );
    } catch {
      // ignore storage quota errors
    }
    setSyncState('saving');
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      flushServerStateSave(nextAnswers, nextMarked);
    }, 550);
  };

  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, []);

  const formatTimer = (secs: number) => {
    const safe = Math.max(0, Math.floor(secs || 0));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const navigateToQuestion = (targetIdx: number) => {
    if (targetIdx < 0 || targetIdx >= questions.length) return;
    if (isSequentialNav && targetIdx > maxReachedIdx + 1) return;
    setCurrentIdx(targetIdx);
    setMaxReachedIdx(prev => Math.max(prev, targetIdx));
  };

  const setAnswerForCurrent = (val: string | number | boolean | string[]) => {
    if (!currentQ) return;
    const next = { ...answers, [currentQ.id]: val };
    setAnswers(next);
    scheduleServerStateSave(next, markedForReview);
  };

  const handleToggleMultiOption = (optId: string) => {
    if (!currentQ) return;
    const existing = Array.isArray(answers[currentQ.id]) ? (answers[currentQ.id] as string[]) : [];
    const nextArr = existing.includes(optId)
      ? existing.filter(id => id !== optId)
      : [...existing, optId];
    setAnswerForCurrent(nextArr);
  };

  const toggleReview = () => {
    if (!currentQ) return;
    const nextMarked = { ...markedForReview, [currentQ.id]: !markedForReview[currentQ.id] };
    setMarkedForReview(nextMarked);
    scheduleServerStateSave(answers, nextMarked);
  };

  const handleClearAnswer = () => {
    if (!currentQ) return;
    const copy = { ...answers };
    delete copy[currentQ.id];
    setAnswers(copy);
    scheduleServerStateSave(copy, markedForReview);
  };

  const isQuestionAnswered = (qId: string): boolean => {
    const val = answers[qId];
    if (val === undefined || val === null || val === '') return false;
    if (Array.isArray(val)) return val.length > 0;
    return true;
  };

  const answeredCount = questions.filter(q => isQuestionAnswered(q.id)).length;
  const markedCount = questions.filter(q => markedForReview[q.id]).length;

  const handleSubmitExam = async () => {
    if (submitLockRef.current) return;
    submitLockRef.current = true;
    setShowSubmitModal(false);
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const res = await api.submitExam({
        examId: exam.id,
        sessionId,
        studentId: user?.id || 'user-student-rahul',
        studentName: user?.name || 'Student',
        answers
      });

      if (res.success && res.attempt) {
        try {
          localStorage.removeItem(draftStorageKey);
        } catch {
          // ignore
        }
        if (Array.isArray(res.questionsWithSolutions) && res.questionsWithSolutions.length > 0) {
          setSolutionQuestions(res.questionsWithSolutions);
        }
        setAttemptResult(res.attempt);
        if (res.attempt.passed && (!res.attempt.resultStatus || res.attempt.resultStatus === 'published')) {
          try {
            confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
          } catch {
            // ignore
          }
        }
      }
    } catch (err) {
      submitLockRef.current = false;
      setSubmitError(err instanceof Error ? err.message : t('সাবমিট ব্যর্থ হয়েছে। পুনরায় চেষ্টা করুন।', 'Submission failed. Please retry.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  // 1. PRE-EXAM INSTRUCTIONS SCREEN
  if (!hasStarted && !attemptResult) {
    const instructions =
      lang === 'bn' && exam.instructionsBn?.length
        ? exam.instructionsBn
        : exam.instructionsEn?.length
        ? exam.instructionsEn
        : exam.instructionsBn || [];
    return (
      <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-md overflow-hidden">
        <div className="bg-[#111111] text-white p-5 sm:p-6 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#FF9933]">
              {exam.subject} · {exam.classLevel} · {exam.board}
            </span>
            <button
              onClick={onExit}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-bold text-neutral-200"
            >
              {t('ফিরে যান', 'Back')}
            </button>
          </div>
          <h2 className="text-lg sm:text-xl font-black leading-snug">
            {lang === 'bn' ? exam.titleBn || exam.title : exam.title}
          </h2>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700">
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-semibold">{t('সময়সীমা', 'Duration')}</p>
              <p className="text-base font-black font-mono tabular-nums text-neutral-900 dark:text-white mt-0.5">
                {exam.durationMinutes} min
              </p>
            </div>
            <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700">
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-semibold">{t('মোট নম্বর', 'Total Marks')}</p>
              <p className="text-base font-black font-mono tabular-nums text-neutral-900 dark:text-white mt-0.5">
                {exam.totalMarks}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700">
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-semibold">{t('পাস নম্বর', 'Pass Marks')}</p>
              <p className="text-base font-black font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                {exam.passMarks}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700">
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-semibold">{t('নেগেটিভ মার্কিং', 'Negative')}</p>
              <p className="text-base font-black font-mono tabular-nums text-red-600 dark:text-red-400 mt-0.5">
                -{exam.negativeMarking || 0}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#FF9933]" />
              {t('পরীক্ষার নির্দেশাবলী', 'Exam Instructions')}
            </h3>
            <ul className="space-y-2 text-xs text-neutral-700 dark:text-neutral-300 bg-neutral-50 dark:bg-neutral-800/60 p-4 rounded-xl border border-neutral-200 dark:border-neutral-700">
              {instructions.map((line, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="font-mono font-bold text-[#FF9933]">{i + 1}.</span>
                  <span>{line}</span>
                </li>
              ))}
              <li className="flex items-start gap-2">
                <span className="font-mono font-bold text-[#FF9933]">{instructions.length + 1}.</span>
                <span>
                  {t(
                    'সময়ের হিসাব সার্ভার থেকে পরিচালিত হবে এবং আপনার উত্তর স্বয়ংক্রিয়ভাবে সংরক্ষিত থাকবে।',
                    'Exam timer is server-authoritative and your answers are saved automatically.'
                  )}
                </span>
              </li>
            </ul>
          </div>

          {startError && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-xs text-red-700 dark:text-red-300 font-semibold">
              {startError}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={onExit}
              className="min-h-[44px] px-5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-bold text-neutral-700 dark:text-neutral-200"
            >
              {t('বাতিল করুন', 'Cancel')}
            </button>
            <button
              type="button"
              disabled={startingExam || questions.length === 0}
              onClick={handleStartExamSession}
              className="flex-1 min-h-[44px] px-6 py-2.5 rounded-xl bg-[#FF9933] hover:bg-[#ffaa55] disabled:opacity-50 text-black font-black text-xs inline-flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {startingExam
                  ? t('সেশন শুরু হচ্ছে...', 'Starting Session...')
                  : t('পরীক্ষা শুরু করুন (Start Exam)', 'Start Exam Now')}
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. RESULT SCORECARD & SOLUTIONS SCREEN (Publication-Gated)
  if (attemptResult) {
    const isResultPublished = !attemptResult.resultStatus || attemptResult.resultStatus === 'published';
    if (!isResultPublished) {
      return (
        <div className="bg-white dark:bg-neutral-900 rounded-2xl p-6 sm:p-8 border border-neutral-200 dark:border-neutral-800 shadow-md space-y-5 text-center">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-100 dark:bg-amber-950/40 flex items-center justify-center text-[#FF9933]">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <span className="inline-block px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-[#FF9933] text-[11px] font-extrabold uppercase">
              {attemptResult.evaluationStatus === 'pending_manual'
                ? t('শিক্ষক মূল্যায়নের অপেক্ষায়', 'Pending Manual Evaluation')
                : t('ফলাফল প্রকাশের অপেক্ষায়', 'Results Pending Release')}
            </span>
            <h2 className="text-xl font-black text-neutral-900 dark:text-white pt-1">
              {t('তোমার উত্তরপত্র সফলভাবে জমা হয়েছে!', 'Your Exam Response Has Been Submitted!')}
            </h2>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
              {t(
                'শিক্ষক লিখিত উত্তর মূল্যায়ন করে এবং ফলাফল প্রকাশ করার পর তোমার স্কোর ও সমাধান এখানে দেখা যাবে।',
                'Your score, percentage, and question-wise solutions will appear once the teacher completes evaluation and publishes results.'
              )}
            </p>
          </div>

          <div className="max-w-sm mx-auto bg-neutral-50 dark:bg-neutral-800/70 p-4 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs space-y-1.5 tabular-nums">
            <div className="flex justify-between">
              <span className="text-neutral-500">{t('পরীক্ষা:', 'Exam:')}</span>
              <span className="font-bold text-neutral-900 dark:text-white">{exam.titleBn || exam.title}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">{t('ব্যয়িত সময়:', 'Time Taken:')}</span>
              <span className="font-bold text-neutral-900 dark:text-white">
                {formatTimer(attemptResult.timeTakenSeconds || 0)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">{t('জমার সময়:', 'Submitted At:')}</span>
              <span className="font-bold text-neutral-900 dark:text-white">
                {new Date(attemptResult.submittedAt).toLocaleString()}
              </span>
            </div>
          </div>

          <div className="pt-2">
            <button
              onClick={onExit}
              className="min-h-[44px] px-6 py-2.5 bg-[#FF9933] text-black font-black text-xs rounded-xl hover:bg-[#ffaa55] transition-all"
            >
              {t('ড্যাশবোর্ডে ফিরে যান', 'Return to Portal')}
            </button>
          </div>
        </div>
      );
    }

    const displayedQuestions =
      attemptResult.questionSnapshots && attemptResult.questionSnapshots.length > 0
        ? attemptResult.questionSnapshots
        : solutionQuestions.length > 0
        ? solutionQuestions
        : questions;
    const allowSolutions = activeExamData.showExplanations !== false;

    return (
      <div className="bg-white dark:bg-neutral-900 rounded-2xl p-4 sm:p-6 border border-neutral-200 dark:border-neutral-800 shadow-md space-y-6">
        <div
          className={`rounded-2xl p-5 sm:p-6 text-center text-white ${
            attemptResult.passed
              ? 'bg-gradient-to-r from-emerald-600 to-teal-700'
              : 'bg-gradient-to-r from-neutral-800 to-neutral-900'
          }`}
        >
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-white/10 flex items-center justify-center text-white">
            <Trophy className="w-7 h-7 text-[#FF9933]" />
          </div>
          <h2 className="text-xl sm:text-2xl font-black">
            {attemptResult.passed
              ? t('অভিনন্দন! তুমি পরীক্ষায় উত্তীর্ণ হয়েছো', 'Congratulations! You Passed')
              : t('পরীক্ষার ফলাফল প্রকাশিত হয়েছে', 'Exam Scorecard Published')}
          </h2>
          <p className="text-white/80 text-xs sm:text-sm mt-1">
            {exam.titleBn || exam.title} · {user?.name}
          </p>
        </div>

        {/* Score Overview Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="bg-neutral-50 dark:bg-neutral-800 p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-700 text-center">
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-semibold">{t('প্রাপ্ত নম্বর', 'Score')}</p>
            <p className="text-xl font-black font-mono tabular-nums text-neutral-900 dark:text-white mt-1">
              {attemptResult.score} <span className="text-xs text-neutral-500 font-normal">/ {attemptResult.totalMarks}</span>
            </p>
          </div>

          <div className="bg-neutral-50 dark:bg-neutral-800 p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-700 text-center">
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-semibold">{t('শতাংশ', 'Percentage')}</p>
            <p className="text-xl font-black font-mono tabular-nums text-[#FF9933] mt-1">{attemptResult.percentage}%</p>
          </div>

          <div className="bg-emerald-50 dark:bg-emerald-950/30 p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-900/40 text-center">
            <p className="text-[11px] text-emerald-800 dark:text-emerald-300 font-semibold">{t('সঠিক', 'Correct')}</p>
            <p className="text-xl font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
              {attemptResult.correctCount}
            </p>
          </div>

          <div className="bg-red-50 dark:bg-red-950/30 p-3.5 rounded-xl border border-red-200 dark:border-red-900/40 text-center">
            <p className="text-[11px] text-red-800 dark:text-red-300 font-semibold">{t('ভুল', 'Incorrect')}</p>
            <p className="text-xl font-black font-mono tabular-nums text-red-700 dark:text-red-400 mt-1">
              {attemptResult.incorrectCount}
            </p>
          </div>

          <div className="col-span-2 sm:col-span-1 bg-neutral-50 dark:bg-neutral-800 p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-700 text-center">
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-semibold">{t('ব্যয়িত সময়', 'Time Taken')}</p>
            <p className="text-xl font-black font-mono tabular-nums text-neutral-900 dark:text-white mt-1">
              {formatTimer(attemptResult.timeTakenSeconds || 0)}
            </p>
            <p className="text-[10px] text-neutral-400 tabular-nums">
              {attemptResult.unattemptedCount} {t('বাদ', 'skipped')}
            </p>
          </div>
        </div>

        {/* Topic Breakdown */}
        {attemptResult.topicPerformance && attemptResult.topicPerformance.length > 0 && (
          <div className="space-y-2.5">
            <h4 className="text-xs sm:text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#FF9933]" />
              {t('অধ্যায়ভিত্তিক মূল্যায়ন', 'Topic-wise Performance')}
            </h4>
            <div className="space-y-2">
              {attemptResult.topicPerformance.map((tp, idx) => {
                const pct = tp.total > 0 ? Math.round((tp.score / tp.total) * 100) : 0;
                return (
                  <div key={idx} className="bg-neutral-50 dark:bg-neutral-800 p-3 rounded-xl border border-neutral-200 dark:border-neutral-700">
                    <div className="flex justify-between text-xs font-semibold mb-1 tabular-nums">
                      <span>{tp.topic}</span>
                      <span>
                        {tp.score} / {tp.total} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-neutral-200 dark:bg-neutral-700 rounded-full overflow-hidden">
                      <div className="h-full bg-[#FF9933] rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Detailed Solutions (when permitted by exam settings) */}
        {allowSolutions && (
        <div className="space-y-3">
          <h4 className="text-xs sm:text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#FF9933]" />
            {t('প্রতিটি প্রশ্নের সমাধান ও ব্যাখ্যা', 'Solutions & Explanations')}
          </h4>

          <div className="space-y-3">
            {displayedQuestions.map((q, i) => {
              const userAns = attemptResult.answers?.[q.id];
              const hasUserAns =
                userAns !== undefined && userAns !== null && userAns !== '' && !(Array.isArray(userAns) && userAns.length === 0);
              let isRight = false;
              if (q.type === 'mcq') isRight = userAns === q.correctOptionId;
              else if (q.type === 'multiple_select') {
                const exp = [...(q.correctOptionIds || [])].sort();
                const act = Array.isArray(userAns) ? [...userAns].map(String).sort() : [];
                isRight = exp.length > 0 && exp.length === act.length && exp.every((v, idx) => v === act[idx]);
              } else if (q.type === 'numerical') {
                isRight = hasUserAns && Math.abs(Number(userAns) - Number(q.numericalAnswer)) <= (q.tolerance ?? 0.1);
              } else if (q.type === 'true_false') {
                isRight = userAns === q.trueFalseAnswer;
              } else if (q.type === 'short_answer') {
                isRight = hasUserAns && String(userAns).trim().length >= 3;
              }

              return (
                <div key={q.id} className="p-3.5 sm:p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950/60 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-neutral-500">
                      Q{i + 1} · {q.marks} {t('নম্বর', 'Marks')}
                    </span>
                    <span
                      className={`text-[11px] font-bold ${
                        isRight ? 'text-emerald-600' : hasUserAns ? 'text-red-600' : 'text-neutral-500'
                      }`}
                    >
                      {isRight ? t('সঠিক (+)', 'Correct') : hasUserAns ? t('ভুল (-)', 'Incorrect') : t('উত্তর দেওয়া হয়নি', 'Unattempted')}
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm font-semibold text-neutral-900 dark:text-white">
                    {q.questionTextBn || q.questionText}
                  </p>
                  {q.questionTextBn && q.questionText && (
                    <p className="text-[11px] text-neutral-500">{q.questionText}</p>
                  )}

                  {(q.type === 'mcq' || q.type === 'multiple_select') && q.options && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 my-2">
                      {q.options.map(opt => {
                        const isCorrectOpt =
                          q.type === 'mcq'
                            ? opt.id === q.correctOptionId
                            : (q.correctOptionIds || []).includes(opt.id);
                        const isChosen = Array.isArray(userAns) ? userAns.includes(opt.id) : userAns === opt.id;
                        return (
                          <div
                            key={opt.id}
                            className={`p-2 rounded-lg text-xs border ${
                              isCorrectOpt
                                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 font-bold text-emerald-900 dark:text-emerald-200'
                                : isChosen
                                ? 'bg-red-50 dark:bg-red-950/30 border-red-300 text-red-900 dark:text-red-200'
                                : 'bg-neutral-50 dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300'
                            }`}
                          >
                            {opt.textBn || opt.text}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {(q.type === 'numerical' || q.type === 'true_false' || q.type === 'short_answer') && (
                    <p className="text-xs font-mono text-neutral-600 dark:text-neutral-300">
                      {t('আপনার উত্তর:', 'Your Answer:')} {hasUserAns ? String(userAns) : '—'}{' '}
                      {q.type === 'numerical' && `· Correct: ${q.numericalAnswer}`}
                      {q.type === 'true_false' && `· Correct: ${q.trueFalseAnswer ? 'True' : 'False'}`}
                    </p>
                  )}

                  {(q.explanationBn || q.explanationEn) && (
                    <div className="bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/40 rounded-lg p-3 text-xs text-neutral-800 dark:text-neutral-200 space-y-1">
                      <p className="font-bold text-amber-900 dark:text-[#FF9933] flex items-center gap-1">
                        <HelpCircle className="w-3.5 h-3.5 text-[#FF9933]" />
                        {t('ব্যাখ্যা:', 'Explanation:')}
                      </p>
                      {q.explanationBn && <p className="leading-relaxed">{q.explanationBn}</p>}
                      {q.explanationEn && <p className="text-neutral-500 text-[11px]">{q.explanationEn}</p>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        )}

        <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 flex justify-end">
          <button
            onClick={onExit}
            className="min-h-[44px] px-6 py-2.5 bg-[#FF9933] text-black font-black text-xs rounded-xl hover:bg-[#ffaa55] transition-all"
          >
            {t('ফিরে যান', 'Done & Return')}
          </button>
        </div>
      </div>
    );
  }

  if (!currentQ) {
    return (
      <div className="bg-white dark:bg-neutral-900 p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 text-center space-y-3">
        <p className="text-sm font-bold">{t('এই পরীক্ষায় এখনো কোনো প্রশ্ন যুক্ত হয়নি।', 'No questions found in this exam.')}</p>
        <button onClick={onExit} className="min-h-[44px] px-5 py-2 rounded-xl bg-[#FF9933] text-black text-xs font-bold">
          {t('ফিরে যান', 'Return')}
        </button>
      </div>
    );
  }

  // 3. ACTIVE EXAM INTERFACE
  return (
    <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-md overflow-hidden">
      {/* Top Header */}
      <div className="bg-[#111111] text-white p-3.5 sm:p-5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#FF9933]">
              {exam.subject} · {exam.classLevel}
            </span>
            {wasResumed && (
              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-[#FF9933] text-[10px] font-bold">
                {t('সেশন পুনরুদ্ধার', 'Resumed Session')}
              </span>
            )}
            {isSequentialNav && (
              <span className="px-2 py-0.5 rounded-full bg-neutral-800 text-neutral-300 text-[10px] font-bold">
                {t('ধারাবাহিক নেভিগেশন', 'Sequential')}
              </span>
            )}
          </div>
          <h3 className="text-sm sm:text-base font-bold text-white truncate mt-0.5">
            {lang === 'bn' ? exam.titleBn || exam.title : exam.title}
          </h3>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {syncState === 'queued' ? (
            <button
              type="button"
              onClick={() => flushServerStateSave(answers, markedForReview)}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-300 text-[11px] font-bold"
              title="Tap to retry sync"
            >
              <WifiOff className="w-3.5 h-3.5" />
              <span>{t('সিঙ্ক বাকি (Retry)', 'Waiting to Sync')}</span>
              <RefreshCw className="w-3 h-3" />
            </button>
          ) : (
            <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-neutral-800/80 border border-neutral-700 text-[11px] font-semibold text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{syncState === 'saving' ? t('সংরক্ষণ হচ্ছে...', 'Saving...') : t('সার্ভারে সংরক্ষিত', 'Saved')}</span>
            </div>
          )}

          <div className="flex items-center gap-1.5 bg-neutral-800 px-3 py-1.5 rounded-xl border border-neutral-700">
            <Clock className={`w-4 h-4 ${timeLeftSeconds < 300 ? 'text-red-400' : 'text-[#FF9933]'}`} />
            <span className={`font-mono tabular-nums font-bold text-xs sm:text-sm ${timeLeftSeconds < 300 ? 'text-red-400' : 'text-white'}`}>
              {formatTimer(timeLeftSeconds)}
            </span>
          </div>

          <button
            onClick={() => setShowSubmitModal(true)}
            className="min-h-[44px] px-3.5 py-2 bg-[#FF9933] text-black font-black text-xs rounded-xl hover:bg-[#ffaa55] transition-all whitespace-nowrap"
          >
            {t('সাবমিট', 'Submit')}
          </button>
        </div>
      </div>

      {submitError && (
        <div className="p-3 bg-red-50 dark:bg-red-950/30 border-b border-red-200 text-xs text-red-700 font-semibold flex items-center justify-between">
          <span>{submitError}</span>
          <button onClick={handleSubmitExam} className="underline font-bold">
            {t('পুনরায় চেষ্টা', 'Retry')}
          </button>
        </div>
      )}

      {/* Question Workspace & Palette */}
      <div className={`grid grid-cols-1 ${compactMobile ? '' : 'lg:grid-cols-4'} min-h-[420px]`}>
        {/* Question Box */}
        <div className={`${compactMobile ? '' : 'lg:col-span-3'} p-4 sm:p-6 flex flex-col justify-between border-b ${compactMobile ? '' : 'lg:border-b-0 lg:border-r'} border-neutral-200 dark:border-neutral-800`}>
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs border-b border-neutral-100 dark:border-neutral-800 pb-2.5 gap-2">
              <span className="font-bold text-neutral-800 dark:text-neutral-200 tabular-nums">
                {t(`প্রশ্ন ${currentIdx + 1} / ${questions.length}`, `Question ${currentIdx + 1} of ${questions.length}`)}
              </span>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-emerald-600 tabular-nums">+{currentQ.marks}</span>
                <span className="text-[11px] font-semibold text-red-500 tabular-nums">-{exam.negativeMarking || 0}</span>
                <button
                  onClick={toggleReview}
                  className={`min-h-[36px] px-2.5 py-1 rounded-lg border text-[11px] inline-flex items-center gap-1 transition-all ${
                    markedForReview[currentQ.id]
                      ? 'bg-purple-100 dark:bg-purple-950/40 border-purple-300 text-purple-800 dark:text-purple-200 font-bold'
                      : 'border-neutral-200 dark:border-neutral-700 text-neutral-500'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>{markedForReview[currentQ.id] ? t('চিহ্নিত', 'Marked') : t('রিভিউ', 'Review')}</span>
                </button>
              </div>
            </div>

            {/* Prompt */}
            <div className="space-y-1.5">
              <p className="text-sm sm:text-base font-bold text-neutral-900 dark:text-white leading-relaxed">
                {lang === 'bn' ? currentQ.questionTextBn || currentQ.questionText : currentQ.questionText}
              </p>
              {currentQ.questionTextBn && currentQ.questionText && (
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  {lang === 'bn' ? currentQ.questionText : currentQ.questionTextBn}
                </p>
              )}
            </div>

            {/* MCQ Single Choice */}
            {currentQ.type === 'mcq' && currentQ.options && (
              <div className="space-y-2 pt-1">
                {currentQ.options.map(opt => {
                  const selected = answers[currentQ.id] === opt.id;
                  return (
                    <button
                      type="button"
                      key={opt.id}
                      onClick={() => setAnswerForCurrent(opt.id)}
                      className={`w-full min-h-[44px] flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${
                        selected
                          ? 'border-[#FF9933] bg-orange-50/50 dark:bg-orange-950/25 text-neutral-900 dark:text-white'
                          : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                          selected ? 'border-[#FF9933] bg-[#FF9933] text-black' : 'border-neutral-300 dark:border-neutral-600'
                        }`}
                      >
                        {selected && <CheckCircle2 className="w-3.5 h-3.5" />}
                      </span>
                      <span className="text-xs sm:text-sm font-medium">{opt.textBn || opt.text}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Multiple Select (Checkboxes) */}
            {currentQ.type === 'multiple_select' && currentQ.options && (
              <div className="space-y-2 pt-1">
                <p className="text-[11px] font-bold text-[#FF9933]">
                  {t('একাধিক সঠিক উত্তর হতে পারে (সব সঠিক বিকল্প নির্বাচন করুন):', 'Multiple options may be correct (select all that apply):')}
                </p>
                {currentQ.options.map(opt => {
                  const currentList = Array.isArray(answers[currentQ.id]) ? (answers[currentQ.id] as string[]) : [];
                  const selected = currentList.includes(opt.id);
                  return (
                    <button
                      type="button"
                      key={opt.id}
                      onClick={() => handleToggleMultiOption(opt.id)}
                      className={`w-full min-h-[44px] flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${
                        selected
                          ? 'border-[#FF9933] bg-orange-50/50 dark:bg-orange-950/25 text-neutral-900 dark:text-white'
                          : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                          selected ? 'border-[#FF9933] bg-[#FF9933] text-black' : 'border-neutral-300 dark:border-neutral-600'
                        }`}
                      >
                        {selected && <CheckCircle2 className="w-3.5 h-3.5" />}
                      </span>
                      <span className="text-xs sm:text-sm font-medium">{opt.textBn || opt.text}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Numerical */}
            {currentQ.type === 'numerical' && (
              <div className="space-y-2.5 pt-2">
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  {t('গাণিতিক উত্তরটি সংখ্যায় লিখুন:', 'Enter your numerical answer:')}
                </label>
                <input
                  type="number"
                  step="any"
                  value={answers[currentQ.id] !== undefined ? String(answers[currentQ.id]) : ''}
                  onChange={e => setAnswerForCurrent(e.target.value)}
                  placeholder="e.g. 2 or 484"
                  className="w-full max-w-sm min-h-[44px] px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-base font-mono focus:outline-none focus:border-[#FF9933]"
                />
              </div>
            )}

            {/* True / False */}
            {currentQ.type === 'true_false' && (
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setAnswerForCurrent(true)}
                  className={`flex-1 min-h-[44px] py-3 rounded-xl border text-xs sm:text-sm font-bold transition-all ${
                    answers[currentQ.id] === true
                      ? 'bg-emerald-100 dark:bg-emerald-950/40 border-emerald-400 text-emerald-900 dark:text-emerald-200'
                      : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                  }`}
                >
                  {t('সত্য (True)', 'True')}
                </button>
                <button
                  type="button"
                  onClick={() => setAnswerForCurrent(false)}
                  className={`flex-1 min-h-[44px] py-3 rounded-xl border text-xs sm:text-sm font-bold transition-all ${
                    answers[currentQ.id] === false
                      ? 'bg-red-100 dark:bg-red-950/40 border-red-400 text-red-900 dark:text-red-200'
                      : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                  }`}
                >
                  {t('মিথ্যা (False)', 'False')}
                </button>
              </div>
            )}

            {/* Short Answer */}
            {currentQ.type === 'short_answer' && (
              <div className="space-y-2.5 pt-2">
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  {t('সংক্ষিপ্ত উত্তর লিখুন:', 'Enter your short answer:')}
                </label>
                <textarea
                  rows={3}
                  value={typeof answers[currentQ.id] === 'string' ? (answers[currentQ.id] as string) : ''}
                  onChange={e => setAnswerForCurrent(e.target.value)}
                  placeholder={t('আপনার উত্তর এখানে লিখুন...', 'Type your concise answer here...')}
                  className="w-full p-3 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs sm:text-sm focus:outline-none focus:border-[#FF9933]"
                />
              </div>
            )}
          </div>

          {/* Bottom Controls */}
          <div className="pt-5 mt-5 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                disabled={currentIdx === 0}
                onClick={() => navigateToQuestion(currentIdx - 1)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-bold disabled:opacity-40 flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                {t('পূর্ববর্তী', 'Prev')}
              </button>
              <button
                disabled={currentIdx === questions.length - 1}
                onClick={() => navigateToQuestion(currentIdx + 1)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-bold disabled:opacity-40 flex items-center gap-1"
              >
                {t('পরবর্তী', 'Next')}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleClearAnswer}
                className="min-h-[44px] px-3 py-2 text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-white font-semibold"
              >
                {t('মুছুন', 'Clear')}
              </button>
              <button
                onClick={() => {
                  if (currentIdx < questions.length - 1) navigateToQuestion(currentIdx + 1);
                  else setShowSubmitModal(true);
                }}
                className="min-h-[44px] px-4 py-2 bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black text-xs font-black rounded-xl"
              >
                {currentIdx < questions.length - 1 ? t('সংরক্ষণ ও পরেরটি', 'Save & Next') : t('শেষ করুন', 'Finish')}
              </button>
            </div>
          </div>
        </div>

        {/* Question Palette */}
        <div className="p-4 sm:p-5 bg-neutral-50 dark:bg-neutral-950/60 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                {t('প্রশ্ন প্যালেট', 'Question Palette')}
              </h4>
              {isSequentialNav && (
                <span className="text-[10px] font-bold text-[#FF9933]">Sequential</span>
              )}
            </div>
            <div className="grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const isAnswered = isQuestionAnswered(q.id);
                const isReviewed = markedForReview[q.id];
                const isCurrent = idx === currentIdx;
                const isLocked = isSequentialNav && idx > maxReachedIdx + 1;

                let badgeClass = 'bg-white dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200';
                let statusSuffix = '';
                if (isAnswered) {
                  badgeClass = 'bg-emerald-600 text-white border-emerald-600';
                  statusSuffix = '✓';
                }
                if (isReviewed) {
                  badgeClass = 'bg-purple-600 text-white border-purple-600';
                  statusSuffix = '★';
                }
                if (isLocked) {
                  badgeClass = 'bg-neutral-100 dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-400 opacity-60 cursor-not-allowed';
                }

                return (
                  <button
                    key={q.id}
                    type="button"
                    disabled={isLocked}
                    aria-label={`Question ${idx + 1}: ${isReviewed ? 'Marked for review' : isAnswered ? 'Answered' : isLocked ? 'Locked' : 'Unanswered'}`}
                    onClick={() => navigateToQuestion(idx)}
                    className={`min-h-[42px] rounded-xl text-xs font-mono font-bold border transition-all flex items-center justify-center gap-0.5 ${badgeClass} ${
                      isCurrent ? 'ring-2 ring-[#FF9933] ring-offset-1' : ''
                    }`}
                  >
                    <span>{idx + 1}</span>
                    {isLocked ? (
                      <Lock className="w-2.5 h-2.5" />
                    ) : statusSuffix ? (
                      <span className="text-[9px]">{statusSuffix}</span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-1.5 text-[11px] text-neutral-600 dark:text-neutral-400 tabular-nums">
              <div className="flex items-center justify-between">
                <span>✓ {t('উত্তর সম্পন্ন', 'Answered')}</span>
                <span className="font-bold text-emerald-600">{answeredCount}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>★ {t('পুনর্বিবেচনা', 'Marked for Review')}</span>
                <span className="font-bold text-purple-600">{markedCount}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>○ {t('বাকি আছে', 'Unanswered')}</span>
                <span className="font-bold">{questions.length - answeredCount}</span>
              </div>
            </div>
          </div>

          <button
            onClick={() => setShowSubmitModal(true)}
            className="w-full min-h-[44px] py-2.5 bg-[#FF9933] text-black font-black text-xs rounded-xl hover:bg-[#ffaa55] transition-all"
          >
            {t('পরীক্ষা সাবমিট করুন', 'Submit Exam Now')}
          </button>
        </div>
      </div>

      {/* Submit Confirmation Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-md w-full p-5 sm:p-6 border border-neutral-200 dark:border-neutral-800 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-950/50 flex items-center justify-center text-amber-700 dark:text-[#FF9933]">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-neutral-900 dark:text-white">
                  {t('তুমি কি পরীক্ষা সাবমিট করতে চাও?', 'Submit this exam?')}
                </h3>
                <p className="text-xs text-neutral-500">
                  {t('সাবমিট করার পর আর উত্তর পরিবর্তন করা যাবে না।', 'Answers cannot be changed after submission.')}
                </p>
              </div>
            </div>

            <div className="bg-neutral-50 dark:bg-neutral-800 rounded-xl p-3 text-xs space-y-1.5 border border-neutral-200 dark:border-neutral-700 tabular-nums">
              <div className="flex justify-between">
                <span>{t('মোট প্রশ্ন:', 'Total Questions:')}</span>
                <span className="font-bold">{questions.length}</span>
              </div>
              <div className="flex justify-between text-emerald-600">
                <span>{t('উত্তর দেওয়া হয়েছে:', 'Answered:')}</span>
                <span className="font-bold">{answeredCount}</span>
              </div>
              <div className="flex justify-between text-neutral-500">
                <span>{t('উত্তর বাকি:', 'Unanswered:')}</span>
                <span className="font-bold">{questions.length - answeredCount}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-semibold"
              >
                {t('ফিরে যাও', 'Go Back')}
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleSubmitExam}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#FF9933] text-black text-xs font-black hover:bg-[#ffaa55]"
              >
                {isSubmitting ? t('সাবমিট হচ্ছে...', 'Submitting...') : t('হ্যাঁ, সাবমিট করো', 'Confirm Submit')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
