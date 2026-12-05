import React, { useEffect, useState } from 'react';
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
  Layers,
  GraduationCap,
  Bell,
  HelpCircle,
  Lock,
  Atom,
  Globe,
  Users
} from 'lucide-react';

interface SiteSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenProgram?: (programId: string) => void;
  onOpenCourse?: (courseId: string, lessonId?: string) => void;
  onOpenVideo?: (videoId: string) => void;
  onOpenMaterial?: (materialId: string) => void;
  onOpenExam?: (examId: string) => void;
  onOpenPractice?: () => void;
  onOpenNotifications?: () => void;
  onOpenToolkitItem?: (itemType: string, itemId: string) => void;
  onOpenPage?: (slug: string) => void;
  onOpenFaq?: () => void;
  onOpenFaculty?: () => void;
}

export const SiteSearchModal: React.FC<SiteSearchModalProps> = ({
  isOpen,
  onClose,
  onOpenProgram,
  onOpenCourse,
  onOpenVideo,
  onOpenMaterial,
  onOpenExam,
  onOpenPractice,
  onOpenNotifications,
  onOpenToolkitItem,
  onOpenPage,
  onOpenFaq,
  onOpenFaculty
}) => {
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<StudentSearchResults | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.searchStudentContent(trimmed);
        setResults(res);
      } catch {
        setResults(null);
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [query, isOpen]);

  if (!isOpen) return null;

  const totalHits = results
    ? (results.programs?.length || 0) +
      results.courses.length +
      results.chapters.length +
      results.lessons.length +
      results.videos.length +
      results.materials.length +
      results.exams.length +
      results.questions.length +
      (results.announcements?.length || 0) +
      (results.toolkit?.length || 0) +
      (results.pages?.length || 0) +
      (results.faqs?.length || 0) +
      (results.faculty?.length || 0)
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-14 sm:pt-20 bg-black/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t('গ্লোবাল সার্চ', 'Global Platform Search')}
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[80vh]">
        <div className="p-3.5 sm:p-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center gap-3">
          <Search className="w-5 h-5 text-[#FF9933] shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={t(
              'প্রোগ্রাম, কোর্স, অধ্যায়, ভিডিও, নোটস বা পরীক্ষা খুঁজুন...',
              'Search programs, courses, chapters, videos, notes, or exams...'
            )}
            className="flex-1 bg-transparent text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-xs font-bold text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 px-2 py-1"
            >
              {t('মুছুন', 'Clear')}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={t('সার্চ বন্ধ করুন', 'Close search')}
            className="p-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto flex-1 space-y-4">
          {!query.trim() ? (
            <div className="text-center py-8 space-y-2 text-neutral-500 dark:text-neutral-400 text-xs">
              <p className="font-semibold text-neutral-700 dark:text-neutral-200">
                {t('PHYSICS FORWARD একাডেমিক সার্চ', 'Search PHYSICS FORWARD')}
              </p>
              <p>
                {t(
                  'যেমন: "JEE", "Optics", "Kinematics", "Madhyamik", "Formula"',
                  'Try keywords like "JEE", "Optics", "Kinematics", "Class 12", or "NEET"'
                )}
              </p>
            </div>
          ) : loading ? (
            <div className="py-10 text-center text-xs text-neutral-500 dark:text-neutral-400">
              {t('খোঁজা হচ্ছে...', 'Searching live catalog...')}
            </div>
          ) : totalHits === 0 ? (
            <div className="py-10 text-center text-xs text-neutral-500 dark:text-neutral-400">
              {t(`"${query}" এর জন্য কোনো ফলাফল পাওয়া যায়নি।`, `No matching public or authorized results found for "${query}".`)}
            </div>
          ) : (
            <div className="space-y-4">
              {results?.programs && results.programs.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#FF9933] flex items-center gap-1.5">
                    <GraduationCap className="w-3.5 h-3.5" />
                    <span>{t('একাডেমিক প্রোগ্রামসমূহ', 'Programs')}</span>
                  </p>
                  {results.programs.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        onOpenProgram?.(p.id);
                        onClose();
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 hover:border-[#FF9933] border border-neutral-200 dark:border-neutral-700 flex items-center justify-between text-xs"
                    >
                      <span className="font-bold text-neutral-900 dark:text-white">{p.name} ({p.nameBn})</span>
                      <span className="text-[11px] text-neutral-500 dark:text-neutral-400">{p.subject}</span>
                    </button>
                  ))}
                </div>
              )}

              {results && results.courses.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#FF9933] flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>{t('কোর্সসমূহ', 'Courses')}</span>
                  </p>
                  {results.courses.map(c => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        onOpenCourse?.(c.id);
                        onClose();
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 hover:border-[#FF9933] border border-neutral-200 dark:border-neutral-700 flex items-center justify-between text-xs gap-2"
                    >
                      <span className="font-bold text-neutral-900 dark:text-white truncate">{c.titleBn || c.title}</span>
                      <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 shrink-0">
                        {c.enrolled ? t('এনরোলড', 'Enrolled') : c.subject}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {results && results.lessons.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#FF9933] flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5" />
                    <span>{t('লেকচার ও পাঠ', 'Lessons')}</span>
                  </p>
                  {results.lessons.map(l => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => {
                        onOpenCourse?.(l.courseId, l.id);
                        onClose();
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 hover:border-[#FF9933] border border-neutral-200 dark:border-neutral-700 flex items-center justify-between text-xs gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-neutral-900 dark:text-white truncate">{l.titleBn || l.title}</p>
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                          {l.courseTitle} · {l.chapterTitle}
                        </p>
                      </div>
                      <span className="text-[11px] text-neutral-500 dark:text-neutral-400 flex items-center gap-1 shrink-0">
                        {!l.unlocked && <Lock className="w-3 h-3 text-amber-500" />}
                        {l.duration}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {results && results.videos.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#FF9933] flex items-center gap-1.5">
                    <Play className="w-3.5 h-3.5" />
                    <span>{t('রেকর্ডেড ভিডিও', 'Recorded Classes')}</span>
                  </p>
                  {results.videos.map(v => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        onOpenVideo?.(v.id);
                        onClose();
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 hover:border-[#FF9933] border border-neutral-200 dark:border-neutral-700 flex items-center justify-between text-xs gap-2"
                    >
                      <span className="font-bold text-neutral-900 dark:text-white truncate">{v.titleBn || v.title}</span>
                      <span className="text-[11px] text-neutral-500 dark:text-neutral-400 font-mono tabular-nums shrink-0">
                        {v.durationMinutes} min
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {results && results.materials.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#FF9933] flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" />
                    <span>{t('স্টাডি মেটেরিয়ালস', 'Study Materials')}</span>
                  </p>
                  {results.materials.map(m => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        onOpenMaterial?.(m.id);
                        onClose();
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 hover:border-[#FF9933] border border-neutral-200 dark:border-neutral-700 flex items-center justify-between text-xs gap-2"
                    >
                      <span className="font-bold text-neutral-900 dark:text-white truncate">{m.titleBn || m.title}</span>
                      <span className="text-[11px] text-neutral-500 dark:text-neutral-400 shrink-0">{m.fileSize}</span>
                    </button>
                  ))}
                </div>
              )}

              {results && results.exams.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#FF9933] flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5" />
                    <span>{t('অনলাইন পরীক্ষা', 'Exams')}</span>
                  </p>
                  {results.exams.map(ex => (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => {
                        onOpenExam?.(ex.id);
                        onClose();
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 hover:border-[#FF9933] border border-neutral-200 dark:border-neutral-700 flex items-center justify-between text-xs gap-2"
                    >
                      <span className="font-bold text-neutral-900 dark:text-white truncate">{ex.titleBn || ex.title}</span>
                      <span className="text-[11px] text-neutral-500 dark:text-neutral-400 font-mono tabular-nums shrink-0">
                        {ex.durationMinutes} min · {ex.totalMarks} marks
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {results && results.questions.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#FF9933] flex items-center gap-1.5">
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>{t('প্র্যাকটিস প্রশ্নব্যাঙ্ক', 'Practice Questions')}</span>
                  </p>
                  {results.questions.slice(0, 5).map(q => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        onOpenPractice?.();
                        onClose();
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 hover:border-[#FF9933] border border-neutral-200 dark:border-neutral-700 text-xs"
                    >
                      <p className="font-semibold text-neutral-900 dark:text-white line-clamp-1">
                        {q.questionTextBn || q.questionText}
                      </p>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                        {q.subject} · {q.topic} · {q.difficulty}
                      </p>
                    </button>
                  ))}
                </div>
              )}

              {results?.announcements && results.announcements.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#FF9933] flex items-center gap-1.5">
                    <Bell className="w-3.5 h-3.5" />
                    <span>{t('ঘোষণা ও নোটিশ', 'Announcements')}</span>
                  </p>
                  {results.announcements.map(n => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        onOpenNotifications?.();
                        onClose();
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 hover:border-[#FF9933] border border-neutral-200 dark:border-neutral-700 flex items-center justify-between text-xs gap-2"
                    >
                      <span className="font-semibold text-neutral-900 dark:text-white truncate">{n.titleBn || n.title}</span>
                      <span className="text-[11px] text-neutral-500 dark:text-neutral-400 shrink-0">
                        {new Date(n.createdAt).toLocaleDateString()}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              {results?.toolkit && results.toolkit.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#FF9933] flex items-center gap-1.5">
                    <Atom className="w-3.5 h-3.5" />
                    <span>{t('ফিজিক্স টুলকিট (সূত্র, ধ্রুবক ও ক্যালকুলেটর)', 'Physics Toolkit')}</span>
                  </p>
                  {results.toolkit.slice(0, 6).map(tk => (
                    <button
                      key={`${tk.itemType}-${tk.id}`}
                      type="button"
                      onClick={() => {
                        onOpenToolkitItem?.(tk.itemType, tk.id);
                        onClose();
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 hover:border-[#FF9933] border border-neutral-200 dark:border-neutral-700 flex items-center justify-between text-xs gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-neutral-900 dark:text-white truncate">{tk.titleBn || tk.title}</p>
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                          {tk.itemType} · {tk.chapter || tk.subject} {tk.subtitle ? `· ${tk.subtitle}` : ''}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {results?.pages && results.pages.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#FF9933] flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5" />
                    <span>{t('ওয়েবসাইট পেজসমূহ', 'Website Pages')}</span>
                  </p>
                  {results.pages.slice(0, 6).map(pg => (
                    <button
                      key={pg.id}
                      type="button"
                      onClick={() => {
                        onOpenPage?.(pg.slug);
                        onClose();
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 hover:border-[#FF9933] border border-neutral-200 dark:border-neutral-700 text-xs"
                    >
                      <p className="font-bold text-neutral-900 dark:text-white">{pg.titleBn || pg.title}</p>
                      {pg.excerpt && (
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 line-clamp-1 mt-0.5">{pg.excerpt}</p>
                      )}
                    </button>
                  ))}
                </div>
              )}

              {results?.faqs && results.faqs.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#FF9933] flex items-center gap-1.5">
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>{t('সাধারণ জিজ্ঞাসা (FAQ)', 'Frequently Asked Questions')}</span>
                  </p>
                  {results.faqs.slice(0, 5).map(fq => (
                    <button
                      key={fq.id}
                      type="button"
                      onClick={() => {
                        onOpenFaq?.();
                        onClose();
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 hover:border-[#FF9933] border border-neutral-200 dark:border-neutral-700 text-xs"
                    >
                      <p className="font-semibold text-neutral-900 dark:text-white">{fq.questionBn || fq.question}</p>
                    </button>
                  ))}
                </div>
              )}

              {results?.faculty && results.faculty.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#FF9933] flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" />
                    <span>{t('শিক্ষকমণ্ডলী', 'Faculty Mentors')}</span>
                  </p>
                  {results.faculty.slice(0, 5).map(fc => (
                    <button
                      key={fc.id}
                      type="button"
                      onClick={() => {
                        onOpenFaculty?.();
                        onClose();
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/70 hover:border-[#FF9933] border border-neutral-200 dark:border-neutral-700 flex items-center justify-between text-xs gap-2"
                    >
                      <span className="font-bold text-neutral-900 dark:text-white">{fc.name}</span>
                      <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        {fc.designation || fc.qualification || 'Physics Faculty'}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
