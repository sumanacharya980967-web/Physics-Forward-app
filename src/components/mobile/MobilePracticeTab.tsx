import React, { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { api } from '../../services/api';
import { Program, ClassLevel, PracticeQuestionItem, StudentPracticeState, PracticeMode } from '../../types';
import {
  Bookmark,
  CheckCircle2,
  XCircle,
  Search,
  RefreshCw,
  HelpCircle,
  RotateCcw,
  Sparkles,
  Lightbulb,
  Clock,
  Trophy,
  Play,
  BookOpen
} from 'lucide-react';

interface MobilePracticeTabProps {
  programs: Program[];
  classes: ClassLevel[];
  focusedQuestionId?: string | null;
}

type PracticeSubTab = PracticeMode | 'history';

export const MobilePracticeTab: React.FC<MobilePracticeTabProps> = ({
  programs,
  classes,
  focusedQuestionId
}) => {
  const { t, lang } = useLanguage();

  const [subView, setSubView] = useState<PracticeSubTab>('practice');
  const [questions, setQuestions] = useState<PracticeQuestionItem[]>([]);
  const [practiceState, setPracticeState] = useState<StudentPracticeState>({
    studentId: '',
    bookmarkedQuestionIds: [],
    mistakeQuestionIds: [],
    mistakeStats: {},
    history: []
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters & Practice Set Generator options
  const [programId, setProgramId] = useState('');
  const [classLevel, setClassLevel] = useState('');
  const [subject, setSubject] = useState('');
  const [chapterFilter, setChapterFilter] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [qType, setQType] = useState('');
  const [search, setSearch] = useState('');
  const [setCount, setSetCount] = useState<number>(10);
  const [showGenerator, setShowGenerator] = useState(false);

  // Local interactive answers, hints & checked results
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [revealedHints, setRevealedHints] = useState<Record<string, boolean>>({});
  const [viewedSolutions, setViewedSolutions] = useState<Record<string, boolean>>({});
  const [checked, setChecked] = useState<
    Record<
      string,
      {
        isCorrect: boolean;
        correctAnswerLabel: string;
        explanationBn: string;
        explanationEn: string;
        solutionBn?: string;
        solutionEn?: string;
      }
    >
  >({});
  const [checkingId, setCheckingId] = useState<string | null>(null);

  // Test mode timer & batch submission summary
  const [testElapsedSeconds, setTestElapsedSeconds] = useState(0);
  const [testSubmitting, setTestSubmitting] = useState(false);
  const [testSummary, setTestSummary] = useState<{
    correctCount: number;
    incorrectCount: number;
    totalAnswered: number;
  } | null>(null);
  const questionStartTimeRef = useRef<Record<string, number>>({});

  const loadPractice = async (modeOverride?: PracticeSubTab) => {
    const activeMode = modeOverride || subView;
    if (activeMode === 'history') {
      try {
        const st = await api.getPracticeState();
        if (st) setPracticeState(st);
      } catch {
        // ignore
      }
      return;
    }

    setLoading(true);
    setError(null);
    setTestSummary(null);
    try {
      const shouldUseGenerator = activeMode !== 'practice' || showGenerator;
      const [qsRes, st] = await Promise.all([
        shouldUseGenerator
          ? api
              .generatePracticeSet({
                programId: programId || undefined,
                subject: subject || undefined,
                chapter: chapterFilter.trim() || undefined,
                difficulty: difficulty || undefined,
                type: qType || undefined,
                count: setCount,
                mode: activeMode as PracticeMode
              })
              .then(r => r.questions || [])
          : api.getPracticeQuestions({
              programId: programId || undefined,
              classLevel: classLevel || undefined,
              subject: subject || undefined,
              chapter: chapterFilter.trim() || undefined,
              difficulty: difficulty || undefined,
              type: qType || undefined,
              search: search.trim() || undefined
            }),
        api.getPracticeState().catch(() => null)
      ]);
      setQuestions(qsRes);
      if (st) setPracticeState(st);
      if (activeMode === 'test') {
        setTestElapsedSeconds(0);
        setChecked({});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load practice bank.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPractice(subView);
  }, [subView, programId, classLevel, subject, difficulty, qType]);

  // Live timer in Test Mode
  useEffect(() => {
    if (subView !== 'test' || loading || testSummary || questions.length === 0) return;
    const timer = setInterval(() => {
      setTestElapsedSeconds(prev => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [subView, loading, testSummary, questions.length]);

  const markQuestionInteractionStart = (qId: string) => {
    if (!questionStartTimeRef.current[qId]) {
      questionStartTimeRef.current[qId] = Date.now();
    }
  };

  const handleToggleBookmark = async (questionId: string) => {
    try {
      const res = await api.togglePracticeBookmark(questionId);
      if (res?.state) setPracticeState(res.state);
    } catch {
      // ignore
    }
  };

  const handleRevealHint = (qId: string) => {
    markQuestionInteractionStart(qId);
    setRevealedHints(prev => ({ ...prev, [qId]: !prev[qId] }));
  };

  const handleCheckAnswer = async (questionId: string) => {
    const given = answers[questionId];
    if (given === undefined || given === '' || (Array.isArray(given) && given.length === 0)) return;
    setCheckingId(questionId);
    const startTs = questionStartTimeRef.current[questionId];
    const spent = startTs ? Math.max(1, Math.round((Date.now() - startTs) / 1000)) : undefined;
    try {
      const res = await api.checkPracticeAnswer(questionId, given, {
        mode: (subView === 'history' ? 'practice' : subView) as PracticeMode,
        timeSpentSeconds: spent,
        explanationViewed: Boolean(viewedSolutions[questionId])
      });
      setChecked(prev => ({
        ...prev,
        [questionId]: {
          isCorrect: res.isCorrect,
          correctAnswerLabel: res.correctAnswerLabel,
          explanationBn: res.explanationBn,
          explanationEn: res.explanationEn,
          solutionBn: res.solutionBn,
          solutionEn: res.solutionEn
        }
      }));
      if (res.state) setPracticeState(res.state);
    } finally {
      setCheckingId(null);
    }
  };

  const handleTrackSolutionViewed = async (qId: string) => {
    setViewedSolutions(prev => ({ ...prev, [qId]: true }));
    try {
      const res = await api.markPracticeExplanationViewed(qId);
      if (res?.state) setPracticeState(res.state);
    } catch {
      // ignore
    }
  };

  const handleSubmitPracticeTestSet = async () => {
    const relevantAnswers: Record<string, unknown> = {};
    questions.forEach(q => {
      if (answers[q.id] !== undefined && answers[q.id] !== '') {
        relevantAnswers[q.id] = answers[q.id];
      }
    });
    if (Object.keys(relevantAnswers).length === 0) return;

    setTestSubmitting(true);
    try {
      const res = await api.submitPracticeSet({
        answers: relevantAnswers,
        mode: 'test',
        timeSpentSeconds: testElapsedSeconds
      });
      if (res.success) {
        const nextChecked: typeof checked = {};
        res.results.forEach(r => {
          nextChecked[r.questionId] = {
            isCorrect: r.isCorrect,
            correctAnswerLabel: r.correctAnswerLabel,
            explanationBn: r.explanationBn,
            explanationEn: r.explanationEn,
            solutionBn: r.solutionBn,
            solutionEn: r.solutionEn
          };
        });
        setChecked(nextChecked);
        setTestSummary({
          correctCount: res.correctCount,
          incorrectCount: res.incorrectCount,
          totalAnswered: res.totalAnswered
        });
        if (res.state) setPracticeState(res.state);
      }
    } finally {
      setTestSubmitting(false);
    }
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const displayedQuestions = questions.filter(q => {
    if (focusedQuestionId && q.id === focusedQuestionId && subView === 'practice') return true;
    if (subView === 'bookmarked') return practiceState.bookmarkedQuestionIds.includes(q.id);
    if (subView === 'mistake') return practiceState.mistakeQuestionIds.includes(q.id);
    return true;
  });

  const handleGenerateCustomSet = async () => {
    setLoading(true);
    setError(null);
    setTestSummary(null);
    setChecked({});
    try {
      const activeMode: PracticeMode = subView === 'history' ? 'practice' : subView;
      const res = await api.generatePracticeSet({
        programId: programId || undefined,
        subject: subject || undefined,
        chapter: chapterFilter.trim() || undefined,
        difficulty: difficulty || undefined,
        type: qType || undefined,
        count: setCount,
        mode: activeMode
      });
      setQuestions(res.questions || []);
      if (activeMode === 'test') setTestElapsedSeconds(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate practice set.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* 5-Mode + History Navigation */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 bg-white dark:bg-neutral-900 p-1 rounded-2xl border border-neutral-200 dark:border-neutral-800">
        {(
          [
            { id: 'practice', label: t('প্র্যাকটিস', 'Practice') },
            { id: 'test', label: t('টেস্ট মোড', 'Test Set') },
            { id: 'mistake', label: `${t('ভুল সংশোধন', 'Mistakes')} (${practiceState.mistakeQuestionIds.length})` },
            { id: 'bookmarked', label: `${t('সেভড', 'Saved')} (${practiceState.bookmarkedQuestionIds.length})` },
            { id: 'revision', label: t('রিভিশন', 'Revision') },
            { id: 'history', label: t('হিস্ট্রি', 'History') }
          ] as const
        ).map(tab => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubView(tab.id)}
            className={`min-h-[40px] px-1.5 rounded-xl text-[10px] font-bold transition-colors ${
              subView === tab.id
                ? 'bg-[#FF9933] text-black font-black shadow-xs'
                : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {subView === 'history' ? (
        <div className="space-y-3">
          <div className="bg-white dark:bg-neutral-900 p-3.5 rounded-2xl border border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <h4 className="font-extrabold text-neutral-900 dark:text-white">
                {t('প্র্যাকটিস পারফরম্যান্স ও হিস্ট্রি', 'Practice History & Accuracy')}
              </h4>
              <p className="text-[11px] text-neutral-500">
                {t('ওয়েব ও মোবাইল অ্যাপে স্বয়ংক্রিয়ভাবে সিঙ্ক হয়', 'Automatically synced across Website & Mobile App')}
              </p>
            </div>
            <div className="flex items-center gap-3 tabular-nums text-[11px] font-bold">
              <span className="text-emerald-600">
                ✓ {practiceState.history.filter(h => h.isCorrect).length} Correct
              </span>
              <span className="text-red-500">
                ✕ {practiceState.mistakeQuestionIds.length} Pending Mistakes
              </span>
            </div>
          </div>

          {practiceState.history.length === 0 ? (
            <p className="text-xs text-neutral-500 text-center py-8">
              {t('এখনো কোনো প্রশ্ন প্র্যাকটিস করা হয়নি।', 'No practice attempts recorded yet.')}
            </p>
          ) : (
            <div className="space-y-2">
              {practiceState.history.map(h => (
                <div
                  key={h.id}
                  className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold text-[#FF9933] uppercase">
                      {h.topic} · {h.difficulty} {h.mode ? `· ${h.mode}` : ''}
                    </span>
                    <span className={`text-[10px] font-bold ${h.isCorrect ? 'text-emerald-600' : 'text-red-500'}`}>
                      {h.isCorrect ? '✓ Correct' : '✕ Incorrect'}
                      {h.timeSpentSeconds ? ` (${h.timeSpentSeconds}s)` : ''}
                    </span>
                  </div>
                  <p className="font-semibold text-neutral-900 dark:text-white line-clamp-2">{h.questionText}</p>
                  <p className="text-[10px] text-neutral-400">{new Date(h.attemptedAt).toLocaleString()}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Filter + Generator Bar */}
          <div className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[160px]">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && loadPractice()}
                  placeholder={t('টপিক, অধ্যায় বা প্রশ্ন খুঁজুন...', 'Search topic, chapter or keyword...')}
                  className="w-full min-h-[40px] pl-8 pr-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowGenerator(prev => !prev)}
                className="min-h-[40px] px-3 rounded-xl border border-orange-200 dark:border-orange-900/50 bg-orange-50 dark:bg-orange-950/30 text-[#FF9933] text-[11px] font-bold inline-flex items-center gap-1"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t('সেট জেনারেটর', 'Set Builder')}</span>
              </button>
              <button
                type="button"
                onClick={() => loadPractice()}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black text-[11px] font-bold"
              >
                {t('খুঁজুন', 'Go')}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              <select
                value={programId}
                onChange={e => setProgramId(e.target.value)}
                className="min-h-[38px] px-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 text-[11px]"
              >
                <option value="">{t('সকল প্রোগ্রাম', 'All Programs')}</option>
                {programs.filter(p => p.active && !p.archived).map(p => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <select
                value={difficulty}
                onChange={e => setDifficulty(e.target.value)}
                className="min-h-[38px] px-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 text-[11px]"
              >
                <option value="">{t('সকল কঠিনত্ব', 'All Difficulty')}</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
                <option value="olympiad">Olympiad</option>
              </select>
              <select
                value={qType}
                onChange={e => setQType(e.target.value)}
                className="min-h-[38px] px-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 text-[11px]"
              >
                <option value="">{t('সকল ধরন', 'All Types')}</option>
                <option value="mcq">MCQ</option>
                <option value="multiple_select">Multi-Select</option>
                <option value="numerical">Numerical</option>
                <option value="true_false">True/False</option>
                <option value="short_answer">Short Answer</option>
              </select>
              <select
                value={classLevel}
                onChange={e => setClassLevel(e.target.value)}
                className="min-h-[38px] px-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 text-[11px]"
              >
                <option value="">{t('সকল ক্লাস', 'All Classes')}</option>
                {classes.map(c => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {showGenerator && (
              <div className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 border border-neutral-200 dark:border-neutral-700 space-y-2 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder={t('বিষয় (যেমন Physics)', 'Subject (e.g. Physics)')}
                    value={subject}
                    onChange={e => setSubject(e.target.value)}
                    className="min-h-[36px] px-2.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700"
                  />
                  <input
                    type="text"
                    placeholder={t('অধ্যায় ফিল্টার (ঐচ্ছিক)', 'Chapter filter (optional)')}
                    value={chapterFilter}
                    onChange={e => setChapterFilter(e.target.value)}
                    className="min-h-[36px] px-2.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700"
                  />
                  <select
                    value={setCount}
                    onChange={e => setSetCount(Number(e.target.value))}
                    className="min-h-[36px] px-2.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700"
                  >
                    <option value={5}>5 Questions</option>
                    <option value={10}>10 Questions</option>
                    <option value={15}>15 Questions</option>
                    <option value={25}>25 Questions</option>
                  </select>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setProgramId('');
                      setClassLevel('');
                      setSubject('');
                      setChapterFilter('');
                      setDifficulty('');
                      setQType('');
                      setSearch('');
                    }}
                    className="text-[11px] font-bold text-neutral-500 hover:text-neutral-900 dark:hover:text-white inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset Filters
                  </button>
                  <button
                    type="button"
                    onClick={handleGenerateCustomSet}
                    className="min-h-[38px] px-4 rounded-xl bg-[#FF9933] text-black font-black text-[11px] inline-flex items-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{t('কাস্টম সেট তৈরি করুন', 'Generate Practice Set')}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Test Mode Header Ribbon */}
          {subView === 'test' && questions.length > 0 && (
            <div className="bg-[#111111] text-white p-3.5 rounded-2xl flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#FF9933]" />
                <span className="font-mono font-bold tabular-nums">{formatTimer(testElapsedSeconds)}</span>
                <span className="text-neutral-400">
                  · {questions.filter(q => answers[q.id] !== undefined && answers[q.id] !== '').length}/{questions.length} Answered
                </span>
              </div>
              {testSummary ? (
                <div className="flex items-center gap-2 text-emerald-400 font-black tabular-nums">
                  <Trophy className="w-4 h-4 text-[#FF9933]" />
                  <span>
                    Score: {testSummary.correctCount}/{testSummary.totalAnswered} Correct
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={testSubmitting}
                  onClick={handleSubmitPracticeTestSet}
                  className="min-h-[38px] px-4 rounded-xl bg-[#FF9933] text-black font-black text-[11px] disabled:opacity-50"
                >
                  {testSubmitting ? t('মূল্যায়ন হচ্ছে...', 'Scoring...') : t('সেট সাবমিট করুন', 'Finish & Score Set')}
                </button>
              )}
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 text-xs flex items-center justify-between">
              <span>{error}</span>
              <button type="button" onClick={() => loadPractice()} className="font-bold flex items-center gap-1">
                <RefreshCw className="w-3 h-3" /> Retry
              </button>
            </div>
          )}

          {loading ? (
            <div className="py-10 text-center text-xs text-neutral-500">
              {t('প্রশ্ন ব্যাংক লোড হচ্ছে...', 'Loading question bank...')}
            </div>
          ) : displayedQuestions.length === 0 ? (
            <div className="py-10 text-center text-xs text-neutral-500 space-y-2">
              <HelpCircle className="w-7 h-7 mx-auto text-neutral-400" />
              <p>
                {subView === 'mistake'
                  ? t('দারুণ! কোনো অমীমাংসিত ভুল প্রশ্ন নেই।', 'Great job! No pending mistake questions right now.')
                  : subView === 'bookmarked'
                  ? t('কোনো বুকমার্ক করা প্রশ্ন নেই।', 'No bookmarked questions yet.')
                  : t('কোনো প্রশ্ন পাওয়া যায়নি।', 'No questions match current filter.')}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {displayedQuestions.map(q => {
                const isBookmarked = practiceState.bookmarkedQuestionIds.includes(q.id);
                const val = answers[q.id];
                const result = checked[q.id];
                const mistakeStat = practiceState.mistakeStats?.[q.id];
                const hasHint = Boolean(q.hintBn || q.hintEn);
                const hintOpen = Boolean(revealedHints[q.id]);

                return (
                  <div
                    key={q.id}
                    className="bg-white dark:bg-neutral-900 p-3.5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-2.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold text-[#FF9933] uppercase">
                          {q.subject ? `${q.subject} · ` : ''}
                          {q.topic} · {q.difficulty} · {q.marks}m
                        </span>
                        <p className="text-[10px] text-neutral-400">
                          {q.chapter ? `${q.chapter} · ` : ''}
                          {q.examTitle}
                          {mistakeStat && mistakeStat.wrongCount > 0 ? ` · Missed ${mistakeStat.wrongCount}x` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {hasHint && (
                          <button
                            type="button"
                            onClick={() => handleRevealHint(q.id)}
                            className={`min-h-[36px] px-2 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 border ${
                              hintOpen
                                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 text-[#FF9933]'
                                : 'border-neutral-200 dark:border-neutral-700 text-neutral-500'
                            }`}
                          >
                            <Lightbulb className="w-3.5 h-3.5" />
                            <span>{t('হিন্ট', 'Hint')}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleToggleBookmark(q.id)}
                          className={`min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center ${
                            isBookmarked ? 'bg-amber-50 dark:bg-amber-950/40 text-[#FF9933]' : 'text-neutral-400'
                          }`}
                          title="Bookmark Question"
                        >
                          <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </div>

                    <p className="font-bold text-neutral-900 dark:text-white leading-relaxed">
                      {lang === 'bn' ? q.questionTextBn || q.questionText : q.questionText}
                    </p>

                    {hintOpen && hasHint && (
                      <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 text-[11px] text-amber-900 dark:text-amber-200">
                        <strong className="text-[#FF9933]">Hint: </strong>
                        {lang === 'bn' ? q.hintBn || q.hintEn : q.hintEn || q.hintBn}
                      </div>
                    )}

                    {/* Type-specific inputs */}
                    {(q.type === 'mcq' || !q.type) && q.options && (
                      <div className="space-y-1.5">
                        {q.options.map(opt => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              markQuestionInteractionStart(q.id);
                              setAnswers(prev => ({ ...prev, [q.id]: opt.id }));
                            }}
                            className={`w-full min-h-[42px] p-2.5 rounded-xl border text-left text-[11px] flex items-center gap-2 ${
                              val === opt.id
                                ? 'border-[#FF9933] bg-orange-50/70 dark:bg-orange-950/30 font-bold'
                                : 'border-neutral-200 dark:border-neutral-800'
                            }`}
                          >
                            <span className="font-mono font-bold text-[#FF9933] uppercase">{opt.id}.</span>
                            <span>{lang === 'bn' ? opt.textBn || opt.text : opt.text}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {q.type === 'multiple_select' && q.options && (
                      <div className="space-y-1.5">
                        {q.options.map(opt => {
                          const arr = Array.isArray(val) ? (val as string[]) : [];
                          const isChecked = arr.includes(opt.id);
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                markQuestionInteractionStart(q.id);
                                const next = isChecked ? arr.filter(id => id !== opt.id) : [...arr, opt.id];
                                setAnswers(prev => ({ ...prev, [q.id]: next }));
                              }}
                              className={`w-full min-h-[42px] p-2.5 rounded-xl border text-left text-[11px] flex items-center gap-2 ${
                                isChecked
                                  ? 'border-[#FF9933] bg-orange-50/70 dark:bg-orange-950/30 font-bold'
                                  : 'border-neutral-200 dark:border-neutral-800'
                              }`}
                            >
                              <input type="checkbox" readOnly checked={isChecked} className="accent-[#FF9933]" />
                              <span>{lang === 'bn' ? opt.textBn || opt.text : opt.text}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {q.type === 'true_false' && (
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { v: true, label: t('সত্য (True)', 'True') },
                          { v: false, label: t('মিথ্যা (False)', 'False') }
                        ].map(item => (
                          <button
                            key={String(item.v)}
                            type="button"
                            onClick={() => {
                              markQuestionInteractionStart(q.id);
                              setAnswers(prev => ({ ...prev, [q.id]: item.v }));
                            }}
                            className={`min-h-[42px] rounded-xl border text-xs font-bold ${
                              val === item.v
                                ? 'border-[#FF9933] bg-orange-50 dark:bg-orange-950/30 text-[#FF9933]'
                                : 'border-neutral-200 dark:border-neutral-800'
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    )}

                    {(q.type === 'numerical' || q.type === 'short_answer') && (
                      <input
                        type={q.type === 'numerical' ? 'number' : 'text'}
                        step="any"
                        value={typeof val === 'string' || typeof val === 'number' ? String(val) : ''}
                        onChange={e => {
                          markQuestionInteractionStart(q.id);
                          setAnswers(prev => ({ ...prev, [q.id]: e.target.value }));
                        }}
                        placeholder={q.type === 'numerical' ? 'Enter numerical value...' : 'Type your concise answer...'}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs font-mono"
                      />
                    )}

                    {subView !== 'test' && (
                      <button
                        type="button"
                        disabled={checkingId === q.id || val === undefined || val === '' || (Array.isArray(val) && val.length === 0)}
                        onClick={() => handleCheckAnswer(q.id)}
                        className="w-full min-h-[42px] rounded-xl bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black font-black text-[11px] disabled:opacity-40"
                      >
                        {checkingId === q.id ? '...' : t('উত্তর যাচাই করো', 'Check Answer')}
                      </button>
                    )}

                    {result && (
                      <div
                        className={`p-3 rounded-xl border text-[11px] space-y-1.5 ${
                          result.isCorrect
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200'
                            : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900 text-red-900 dark:text-red-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 font-extrabold">
                            {result.isCorrect ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            ) : (
                              <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                            )}
                            <span>
                              {result.isCorrect
                                ? t('সঠিক উত্তর!', 'Correct!')
                                : `${t('সঠিক উত্তর:', 'Correct Answer:')} ${result.correctAnswerLabel}`}
                            </span>
                          </div>
                          {!viewedSolutions[q.id] && (
                            <button
                              type="button"
                              onClick={() => handleTrackSolutionViewed(q.id)}
                              className="text-[10px] font-bold underline inline-flex items-center gap-1"
                            >
                              <BookOpen className="w-3 h-3" />
                              <span>{t('সম্পূর্ণ সমাধান', 'Full Solution')}</span>
                            </button>
                          )}
                        </div>
                        <p className="leading-relaxed">
                          {lang === 'bn' ? result.explanationBn || result.explanationEn : result.explanationEn || result.explanationBn}
                        </p>
                        {viewedSolutions[q.id] && (result.solutionBn || result.solutionEn) && (
                          <div className="pt-1.5 mt-1.5 border-t border-black/10 dark:border-white/10">
                            <p className="font-bold">{t('বিস্তারিত সমাধান:', 'Step-by-Step Solution:')}</p>
                            <p className="leading-relaxed">{lang === 'bn' ? result.solutionBn || result.solutionEn : result.solutionEn}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
};
