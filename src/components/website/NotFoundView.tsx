import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { ArrowLeft, Atom, BookOpen, HelpCircle, Phone, Search } from 'lucide-react';

interface NotFoundViewProps {
  requestedPath?: string;
  onNavigatePath: (path: string) => void;
  onOpenSearch?: () => void;
}

export const NotFoundView: React.FC<NotFoundViewProps> = ({
  requestedPath,
  onNavigatePath,
  onOpenSearch
}) => {
  const { t } = useLanguage();

  return (
    <div className="max-w-3xl mx-auto py-12 sm:py-16 px-4 text-center space-y-6">
      <div className="w-16 h-16 mx-auto rounded-2xl bg-[#111111] dark:bg-neutral-900 border border-[#FF9933]/40 text-[#FF9933] flex items-center justify-center">
        <Atom className="w-8 h-8" />
      </div>

      <div className="space-y-2">
        <p className="text-xs font-mono font-black uppercase tracking-widest text-[#FF9933]">
          HTTP 404 · Page Not Found
        </p>
        <h1 className="text-3xl sm:text-4xl font-black text-neutral-900 dark:text-white tracking-tight">
          {t('দুঃখিত, এই পৃষ্ঠাটি খুঁজে পাওয়া যায়নি', 'We could not find that page')}
        </h1>
        <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-xl mx-auto leading-relaxed">
          {requestedPath
            ? t(
                `"${requestedPath}" ঠিকানাটি পরিবর্তিত হতে পারে অথবা বর্তমানে প্রকাশিত নয়। নিচের লিঙ্কগুলো থেকে আপনার পছন্দের বিষয়ে যান।`,
                `The path "${requestedPath}" may have moved, expired, or does not exist. Use search or jump directly to an active section below.`
              )
            : t(
                'এই ঠিকানাটি বর্তমানে উপলব্ধ নয়।',
                'The requested link is currently unavailable.'
              )}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={() => onNavigatePath('/')}
          className="px-5 py-3 rounded-xl bg-[#FF9933] hover:bg-[#ffaa55] text-black font-extrabold text-xs inline-flex items-center gap-2 min-h-[42px]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t('হোমপেজে ফিরে যান', 'Back to Home')}</span>
        </button>

        {onOpenSearch && (
          <button
            type="button"
            onClick={onOpenSearch}
            className="px-5 py-3 rounded-xl bg-[#111111] dark:bg-neutral-800 text-white font-bold text-xs inline-flex items-center gap-2 border border-neutral-800 dark:border-neutral-700 hover:border-[#FF9933] min-h-[42px]"
          >
            <Search className="w-4 h-4 text-[#FF9933]" />
            <span>{t('প্ল্যাটফর্মে খুঁজুন', 'Search Platform')}</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-6 text-xs">
        <button
          type="button"
          onClick={() => onNavigatePath('/programs')}
          className="p-3.5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-[#FF9933] font-bold text-neutral-800 dark:text-neutral-200 flex flex-col items-center gap-1.5"
        >
          <BookOpen className="w-4 h-4 text-[#FF9933]" />
          <span>{t('প্রোগ্রামসমূহ', 'Programs')}</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigatePath('/courses')}
          className="p-3.5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-[#FF9933] font-bold text-neutral-800 dark:text-neutral-200 flex flex-col items-center gap-1.5"
        >
          <Atom className="w-4 h-4 text-[#FF9933]" />
          <span>{t('কোর্স ক্যাটালগ', 'Courses')}</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigatePath('/faq')}
          className="p-3.5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-[#FF9933] font-bold text-neutral-800 dark:text-neutral-200 flex flex-col items-center gap-1.5"
        >
          <HelpCircle className="w-4 h-4 text-[#FF9933]" />
          <span>{t('প্রশ্নোত্তর', 'FAQ')}</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigatePath('/contact')}
          className="p-3.5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-[#FF9933] font-bold text-neutral-800 dark:text-neutral-200 flex flex-col items-center gap-1.5"
        >
          <Phone className="w-4 h-4 text-[#FF9933]" />
          <span>{t('যোগাযোগ', 'Contact')}</span>
        </button>
      </div>
    </div>
  );
};
