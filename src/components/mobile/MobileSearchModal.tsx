import React, { useState, useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { api } from '../../services/api';
import { StudentSearchResults } from '../../types';
import {
  Search,
  X,
  BookOpen,
  Play,
  FileText,
  Award,
  HelpCircle,
  Layers,
  ChevronRight,
  RefreshCw,
  Lock,
  Atom
} from 'lucide-react';

interface MobileSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenCourse: (courseId: string, lessonId?: string) => void;
  onOpenVideo: (videoId: string) => void;
  onDownloadMaterial: (materialId: string) => void;
  onOpenExam: (examId: string) => void;
  onOpenQuestion: (questionId: string, topic: string) => void;
  onOpenToolkitItem?: (itemType: string, itemId: string) => void;
}

const SUGGESTED_QUERIES = ['Electricity', 'Optics', 'WBJEE', 'NEET', 'Motion', 'Formula'];

export const MobileSearchModal: React.FC<MobileSearchModalProps> = ({
  isOpen,
  onClose,
  onOpenCourse,
  onOpenVideo,
  onDownloadMaterial,
  onOpenExam,
  onOpenQuestion,
  onOpenToolkitItem
}) => {
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<StudentSearchResults | null>(null);

  const runSearch = async (q: string) => {
    const trimmed = q.trim();
    if (trimmed.length < 2) {
      setResults(null);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api.searchStudentContent(trimmed);
      setResults(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      runSearch(query);
    }, 260);
    return () => clearTimeout(timer);
  }, [query, isOpen]);

  if (!isOpen) return null;

  const totalCount = results
    ? results.courses.length +
      results.chapters.length +
      results.lessons.length +
      results.videos.length +
      results.materials.length +
      results.exams.length +
      results.questions.length +
      (results.toolkit?.length || 0)
    : 0;

  return (
    <div className="absolute inset-0 z-40 bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-zinc-100 flex flex-col">
      {/* Search Bar Header */}
      <div className="p-3 bg-white dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800 flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={t('কোর্স, অধ্যায়, লেসন, ম্যাটেরিয়াল বা প্রশ্ন খুঁজুন...', 'Search courses, chapters, videos, tests...')}
            className="w-full min-h-[42px] pl-9 pr-8 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-xs focus:outline-hidden focus:ring-2 focus:ring-[#FF9933]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[42px] px-3 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-xs font-bold"
        >
          {t('বন্ধ', 'Close')}
        </button>
      </div>

      {/* Results Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {query.trim().length < 2 && (
          <div className="space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
              {t('জনপ্রিয় সার্চ', 'Suggested Topics')}
            </p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTED_QUERIES.map(sq => (
                <button
                  key={sq}
                  type="button"
                  onClick={() => setQuery(sq)}
                  className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs font-bold hover:border-[#FF9933]"
                >
                  {sq}
                </button>
              ))}
            </div>
          </div>
        )}

        {loading && (
          <div className="py-10 text-center text-xs text-neutral-500">
            {t('অনুসন্ধান করা হচ্ছে...', 'Searching central database...')}
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => runSearch(query)}
              className="min-h-[36px] px-2.5 rounded-lg bg-white dark:bg-neutral-900 font-bold flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {!loading && results && totalCount === 0 && (
          <div className="py-10 text-center text-xs text-neutral-500">
            {t('কোনো ফলাফল পাওয়া যায়নি। অন্য শব্দ দিয়ে চেষ্টা করুন।', 'No matching authorized content found.')}
          </div>
        )}

        {!loading && results && totalCount > 0 && (
          <div className="space-y-4">
            {/* Courses */}
            {results.courses.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-[#FF9933] uppercase">
                  {t('কোর্সসমূহ', 'Courses')} ({results.courses.length})
                </p>
                {results.courses.map(c => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      onOpenCourse(c.id);
                      onClose();
                    }}
                    className="w-full min-h-[44px] p-2.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <BookOpen className="w-4 h-4 text-[#FF9933] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{t(c.titleBn || c.title, c.title)}</p>
                        <p className="text-[10px] text-neutral-500">{c.subject}</p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                  </button>
                ))}
              </div>
            )}

            {/* Chapters */}
            {results.chapters.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-[#FF9933] uppercase">
                  {t('অধ্যায়সমূহ', 'Chapters')} ({results.chapters.length})
                </p>
                {results.chapters.map(ch => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      onOpenCourse(ch.courseId);
                      onClose();
                    }}
                    className="w-full min-h-[44px] p-2.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Layers className="w-4 h-4 text-blue-500 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{t(ch.titleBn || ch.title, ch.title)}</p>
                        <p className="text-[10px] text-neutral-500 truncate">{ch.courseTitle}</p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                  </button>
                ))}
              </div>
            )}

            {/* Lessons */}
            {results.lessons.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-[#FF9933] uppercase">
                  {t('লেসনসমূহ', 'Lessons')} ({results.lessons.length})
                </p>
                {results.lessons.map(l => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => {
                      onOpenCourse(l.courseId, l.id);
                      onClose();
                    }}
                    className="w-full min-h-[44px] p-2.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {l.unlocked ? (
                        <Play className="w-4 h-4 text-emerald-500 shrink-0" />
                      ) : (
                        <Lock className="w-4 h-4 text-neutral-400 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{t(l.titleBn || l.title, l.title)}</p>
                        <p className="text-[10px] text-neutral-500 truncate">
                          {l.courseTitle} · {l.duration}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                  </button>
                ))}
              </div>
            )}

            {/* Recorded Videos */}
            {results.videos.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-[#FF9933] uppercase">
                  {t('রেকর্ডেড ক্লাস', 'Recorded Videos')} ({results.videos.length})
                </p>
                {results.videos.map(v => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      onOpenVideo(v.id);
                      onClose();
                    }}
                    className="w-full min-h-[44px] p-2.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Play className="w-4 h-4 text-[#FF9933] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{t(v.titleBn || v.title, v.title)}</p>
                        <p className="text-[10px] text-neutral-500 truncate">
                          {v.chapter} · {v.durationMinutes} min
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                  </button>
                ))}
              </div>
            )}

            {/* Study Materials */}
            {results.materials.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-[#FF9933] uppercase">
                  {t('স্টাডি ম্যাটেরিয়াল', 'Materials')} ({results.materials.length})
                </p>
                {results.materials.map(m => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      onDownloadMaterial(m.id);
                      onClose();
                    }}
                    className="w-full min-h-[44px] p-2.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-4 h-4 text-purple-500 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{t(m.titleBn || m.title, m.title)}</p>
                        <p className="text-[10px] text-neutral-500 truncate">
                          {m.subject} · {m.fileSize}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                  </button>
                ))}
              </div>
            )}

            {/* Exams */}
            {results.exams.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-[#FF9933] uppercase">
                  {t('পরীক্ষা ও মক টেস্ট', 'Exams & Tests')} ({results.exams.length})
                </p>
                {results.exams.map(ex => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => {
                      onOpenExam(ex.id);
                      onClose();
                    }}
                    className="w-full min-h-[44px] p-2.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Award className="w-4 h-4 text-emerald-500 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{t(ex.titleBn || ex.title, ex.title)}</p>
                        <p className="text-[10px] text-neutral-500">
                          {ex.durationMinutes} min · {ex.totalMarks} Marks
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                  </button>
                ))}
              </div>
            )}

            {/* Questions */}
            {results.questions.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-[#FF9933] uppercase">
                  {t('প্র্যাকটিস প্রশ্ন', 'Question Bank')} ({results.questions.length})
                </p>
                {results.questions.map(q => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      onOpenQuestion(q.id, q.topic);
                      onClose();
                    }}
                    className="w-full min-h-[44px] p-2.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <HelpCircle className="w-4 h-4 text-amber-500 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold line-clamp-1">{t(q.questionTextBn || q.questionText, q.questionText)}</p>
                        <p className="text-[10px] text-neutral-500">
                          {q.topic} · {q.difficulty}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                  </button>
                ))}
              </div>
            )}
            {/* Physics Toolkit */}
            {results.toolkit && results.toolkit.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-[#FF9933] uppercase">
                  {t('ফিজিক্স টুলকিট', 'Physics Toolkit')} ({results.toolkit.length})
                </p>
                {results.toolkit.slice(0, 6).map(tk => (
                  <button
                    key={`${tk.itemType}-${tk.id}`}
                    type="button"
                    onClick={() => {
                      onOpenToolkitItem?.(tk.itemType, tk.id);
                      onClose();
                    }}
                    className="w-full min-h-[44px] p-2.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Atom className="w-4 h-4 text-[#FF9933] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{t(tk.titleBn || tk.title, tk.title)}</p>
                        <p className="text-[10px] text-neutral-500 truncate">
                          {tk.itemType} · {tk.chapter || tk.subject}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
