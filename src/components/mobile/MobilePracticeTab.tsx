import React, { useState, useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { api } from '../../services/api';
import { Program, ClassLevel, PracticeQuestionItem, StudentPracticeState } from '../../types';
import {
  Bookmark,
  CheckCircle2,
  XCircle,
  Search,
  RefreshCw,
  HelpCircle,
  RotateCcw
} from 'lucide-react';

interface MobilePracticeTabProps {
  programs: Program[];
  classes: ClassLevel[];
  focusedQuestionId?: string | null;
}

export const MobilePracticeTab: React.FC<MobilePracticeTabProps> = ({
  programs,
  classes,
  focusedQuestionId
}) => {
  const { t } = useLanguage();

  const [subView, setSubView] = useState<'bank' | 'bookmarks' | 'mistakes' | 'history'>('bank');
  const [questions, setQuestions] = useState<PracticeQuestionItem[]>([]);
  const [practiceState, setPracticeState] = useState<StudentPracticeState>({
    studentId: '',
    bookmarkedQuestionIds: [],
    mistakeQuestionIds: [],
    history: []
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [programId, setProgramId] = useState('');
  const [classLevel, setClassLevel] = useState('');
  const [subject, setSubject] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [qType, setQType] = useState('');
  const [search, setSearch] = useState('');

  // Local interactive answers & checked results
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [checked, setChecked] = useState<
    Record<string, { isCorrect: boolean; correctAnswerLabel: string; explanationBn: string; explanationEn: string }>
  >({});
  const [checkingId, setCheckingId] = useState<string | null>(null);

  const loadPractice = async () => {
    setLoading(true);
    setError(null);
    try {
      const [qs, st] = await Promise.all([
        api.getPracticeQuestions({
          programId: programId || undefined,
          classLevel: classLevel || undefined,
          subject: subject || undefined,
          difficulty: difficulty || undefined,
          type: qType || undefined,
          search: search.trim() || undefined
        }),
        api.getPracticeState().catch(() => null)
      ]);
      setQuestions(qs);
      if (st) setPracticeState(st);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load practice bank.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPractice();
  }, [programId, classLevel, subject, difficulty, qType]);

  const handleToggleBookmark = async (questionId: string) => {
    try {
      const res = await api.togglePracticeBookmark(questionId);
      if (res?.state) setPracticeState(res.state);
    } catch {
      // ignore
    }
  };

  const handleCheckAnswer = async (questionId: string) => {
    const given = answers[questionId];
    if (given === undefined || given === '' || (Array.isArray(given) && given.length === 0)) return;
    setCheckingId(questionId);
    try {
      const res = await api.checkPracticeAnswer(questionId, given);
      setChecked(prev => ({
        ...prev,
        [questionId]: {
          isCorrect: res.isCorrect,
          correctAnswerLabel: res.correctAnswerLabel,
          explanationBn: res.explanationBn,
          explanationEn: res.explanationEn
        }
      }));
      if (res.state) setPracticeState(res.state);
    } finally {
      setCheckingId(null);
    }
  };

  const displayedQuestions = questions.filter(q => {
    if (focusedQuestionId && q.id === focusedQuestionId && subView === 'bank') return true;
    if (subView === 'bookmarks') return practiceState.bookmarkedQuestionIds.includes(q.id);
    if (subView === 'mistakes') return practiceState.mistakeQuestionIds.includes(q.id);
    return true;
  });

  return (
    <div className="space-y-3">
      {/* Sub-navigation */}
      <div className="grid grid-cols-4 gap-1 bg-white dark:bg-neutral-900 p-1 rounded-2xl border border-neutral-200 dark:border-neutral-800">
        {(
          [
            { id: 'bank', label: t('সকল প্রশ্ন', 'Bank') },
            { id: 'bookmarks', label: `${t('সেভড', 'Saved')} (${practiceState.bookmarkedQuestionIds.length})` },
            { id: 'mistakes', label: `${t('ভুল', 'Mistakes')} (${practiceState.mistakeQuestionIds.length})` },
            { id: 'history', label: t('হিস্ট্রি', 'History') }
          ] as const
        ).map(tab => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubView(tab.id)}
            className={`min-h-[38px] rounded-xl text-[10px] font-bold transition-colors ${
              subView === tab.id
                ? 'bg-[#FF9933] text-black font-black'
                : 'text-neutral-500 dark:text-neutral-400'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {subView === 'history' ? (
        <div className="space-y-2">
          <h4 className="text-xs font-extrabold">{t('প্র্যাকটিস হিস্ট্রি', 'Recent Practice Activity')}</h4>
          {practiceState.history.length === 0 ? (
            <p className="text-xs text-neutral-500 text-center py-6">
              {t('এখনো কোনো প্রশ্ন প্র্যাকটিস করা হয়নি।', 'No practice attempts yet.')}
            </p>
          ) : (
            practiceState.history.map(h => (
              <div
                key={h.id}
                className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-1 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-[#FF9933]">{h.topic} · {h.difficulty}</span>
                  <span className={`text-[10px] font-bold ${h.isCorrect ? 'text-emerald-600' : 'text-red-500'}`}>
                    {h.isCorrect ? '✓ Correct' : '✕ Incorrect'}
                  </span>
                </div>
                <p className="font-semibold line-clamp-2">{h.questionText}</p>
                <p className="text-[10px] text-neutral-400">{new Date(h.attemptedAt).toLocaleString()}</p>
              </div>
            ))
          )}
        </div>
      ) : (
        <>
          {/* Filters */}
          <div className="bg-white dark:bg-neutral-900 p-2.5 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-2">
            <div className="flex gap-1.5">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && loadPractice()}
                  placeholder={t('টপিক বা প্রশ্ন খুঁজুন...', 'Search topic or keyword...')}
                  className="w-full min-h-[38px] pl-8 pr-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={loadPractice}
                className="min-h-[38px] px-3 rounded-xl bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black text-[11px] font-bold"
              >
                {t('খুঁজুন', 'Go')}
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <select
                value={programId}
                onChange={e => setProgramId(e.target.value)}
                className="min-h-[36px] px-1.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 text-[10px]"
              >
                <option value="">{t('সকল প্রোগ্রাম', 'Program')}</option>
                {programs.filter(p => p.active && !p.archived).map(p => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <select
                value={difficulty}
                onChange={e => setDifficulty(e.target.value)}
                className="min-h-[36px] px-1.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 text-[10px]"
              >
                <option value="">{t('কঠিনত্ব', 'Difficulty')}</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
              <select
                value={qType}
                onChange={e => setQType(e.target.value)}
                className="min-h-[36px] px-1.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 text-[10px]"
              >
                <option value="">{t('ধরন', 'Type')}</option>
                <option value="mcq">MCQ</option>
                <option value="multiple_select">Multi-Select</option>
                <option value="numerical">Numerical</option>
                <option value="true_false">True/False</option>
                <option value="short_answer">Short Answer</option>
              </select>
            </div>
            {(programId || classLevel || subject || difficulty || qType || search) && (
              <div className="flex items-center justify-between text-[10px]">
                <select
                  value={classLevel}
                  onChange={e => setClassLevel(e.target.value)}
                  className="min-h-[32px] px-2 rounded-lg bg-neutral-50 dark:bg-neutral-800"
                >
                  <option value="">{t('সকল ক্লাস', 'All Classes')}</option>
                  {classes.map(c => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setProgramId('');
                    setClassLevel('');
                    setSubject('');
                    setDifficulty('');
                    setQType('');
                    setSearch('');
                  }}
                  className="text-[#FF9933] font-bold flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 text-xs flex items-center justify-between">
              <span>{error}</span>
              <button type="button" onClick={loadPractice} className="font-bold flex items-center gap-1">
                <RefreshCw className="w-3 h-3" /> Retry
              </button>
            </div>
          )}

          {loading ? (
            <div className="py-8 text-center text-xs text-neutral-500">
              {t('প্রশ্ন লোড হচ্ছে...', 'Loading question bank...')}
            </div>
          ) : displayedQuestions.length === 0 ? (
            <div className="py-8 text-center text-xs text-neutral-500">
              <HelpCircle className="w-6 h-6 mx-auto mb-1 text-neutral-400" />
              {t('কোনো প্রশ্ন পাওয়া যায়নি।', 'No questions match current filter.')}
            </div>
          ) : (
            <div className="space-y-3">
              {displayedQuestions.map(q => {
                const isBookmarked = practiceState.bookmarkedQuestionIds.includes(q.id);
                const val = answers[q.id];
                const result = checked[q.id];

                return (
                  <div
                    key={q.id}
                    className="bg-white dark:bg-neutral-900 p-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 space-y-2.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold text-[#FF9933] uppercase">
                          {q.topic} · {q.difficulty} · {q.marks}m
                        </span>
                        <p className="text-[10px] text-neutral-400">{q.examTitle}</p>
                      </div>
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

                    <p className="font-bold text-neutral-900 dark:text-white leading-relaxed">
                      {t(q.questionTextBn || q.questionText, q.questionText)}
                    </p>

                    {/* Type-specific inputs */}
                    {(q.type === 'mcq' || !q.type) && q.options && (
                      <div className="space-y-1.5">
                        {q.options.map(opt => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setAnswers(prev => ({ ...prev, [q.id]: opt.id }))}
                            className={`w-full min-h-[40px] p-2.5 rounded-xl border text-left text-[11px] flex items-center gap-2 ${
                              val === opt.id
                                ? 'border-[#FF9933] bg-orange-50/70 dark:bg-orange-950/30 font-bold'
                                : 'border-neutral-200 dark:border-neutral-800'
                            }`}
                          >
                            <span className="font-mono font-bold text-[#FF9933] uppercase">{opt.id}.</span>
                            <span>{t(opt.textBn || opt.text, opt.text)}</span>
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
                                const next = isChecked ? arr.filter(id => id !== opt.id) : [...arr, opt.id];
                                setAnswers(prev => ({ ...prev, [q.id]: next }));
                              }}
                              className={`w-full min-h-[40px] p-2.5 rounded-xl border text-left text-[11px] flex items-center gap-2 ${
                                isChecked
                                  ? 'border-[#FF9933] bg-orange-50/70 dark:bg-orange-950/30 font-bold'
                                  : 'border-neutral-200 dark:border-neutral-800'
                              }`}
                            >
                              <input type="checkbox" readOnly checked={isChecked} className="accent-[#FF9933]" />
                              <span>{t(opt.textBn || opt.text, opt.text)}</span>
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
                            onClick={() => setAnswers(prev => ({ ...prev, [q.id]: item.v }))}
                            className={`min-h-[40px] rounded-xl border text-xs font-bold ${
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
                        onChange={e => setAnswers(prev => ({ ...prev, [q.id]: e.target.value }))}
                        placeholder={q.type === 'numerical' ? 'Enter numerical value...' : 'Type your answer...'}
                        className="w-full min-h-[42px] px-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-xs font-mono"
                      />
                    )}

                    <button
                      type="button"
                      disabled={checkingId === q.id || val === undefined || val === ''}
                      onClick={() => handleCheckAnswer(q.id)}
                      className="w-full min-h-[40px] rounded-xl bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black font-black text-[11px] disabled:opacity-40"
                    >
                      {checkingId === q.id ? '...' : t('উত্তর যাচাই করো', 'Check Answer')}
                    </button>

                    {result && (
                      <div
                        className={`p-2.5 rounded-xl border text-[11px] space-y-1 ${
                          result.isCorrect
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200'
                            : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900 text-red-900 dark:text-red-200'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-extrabold">
                          {result.isCorrect ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          ) : (
                            <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                          )}
                          <span>
                            {result.isCorrect ? t('সঠিক উত্তর!', 'Correct!') : `${t('সঠিক উত্তর:', 'Correct Answer:')} ${result.correctAnswerLabel}`}
                          </span>
                        </div>
                        <p className="leading-relaxed">{t(result.explanationBn || result.explanationEn, result.explanationEn)}</p>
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
