import React from 'react';
import {
  Announcement,
  AppSettings,
  CmsPage,
  Course,
  Program,
  PublicFacultyCard
} from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { CmsBlocksRenderer } from './CmsBlocksRenderer';
import { ArrowLeft, Eye, Home } from 'lucide-react';

interface PublicCmsPageViewProps {
  page: CmsPage & { isPreview?: boolean };
  programs: Program[];
  courses: Course[];
  faculty: PublicFacultyCard[];
  announcements: Announcement[];
  settings: AppSettings;
  onBackHome: () => void;
  onExitPreview?: () => void;
  onNavigatePath?: (path: string) => void;
  onExploreProgram?: (program: Program) => void;
  onExploreCourse?: (course: Course) => void;
  onSelectCourse?: (course: Course) => void;
}

export const PublicCmsPageView: React.FC<PublicCmsPageViewProps> = ({
  page,
  programs,
  courses,
  faculty,
  announcements,
  settings,
  onBackHome,
  onExitPreview,
  onNavigatePath,
  onExploreProgram,
  onExploreCourse,
  onSelectCourse
}) => {
  const { t } = useLanguage();

  const pageTitle = t(page.titleBn || page.title, page.title);
  const pageExcerpt = t(page.excerptBn || page.excerpt || '', page.excerpt || page.excerptBn || '');

  return (
    <div className="space-y-8 pb-12">
      {page.isPreview && (
        <div className="rounded-2xl border border-amber-400/60 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 font-bold">
            <Eye className="w-4 h-4 text-[#FF9933] shrink-0" />
            <span>
              {t(
                `ড্রাফট প্রিভিউ মোড (${page.status}) — সার্চ ইঞ্জিনে ইনডেক্স হবে না (noindex)`,
                `Authorized Draft Preview (${page.status}) — Protected with noindex,nofollow`
              )}
            </span>
          </div>
          {onExitPreview && (
            <button
              type="button"
              onClick={onExitPreview}
              className="px-3 py-1.5 rounded-lg bg-[#111111] text-white font-bold hover:bg-neutral-800"
            >
              {t('প্রিভিউ বন্ধ করুন', 'Exit Preview')}
            </button>
          )}
        </div>
      )}

      {/* Breadcrumb + Back */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-neutral-500 dark:text-neutral-400">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 font-bold text-neutral-800 dark:text-neutral-200 hover:text-[#FF9933]"
          >
            <Home className="w-3.5 h-3.5 text-[#FF9933]" />
            <span>{t('হোম', 'Home')}</span>
          </button>
          <span>/</span>
          <span className="font-bold text-neutral-900 dark:text-white">{pageTitle}</span>
        </div>

        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 font-bold text-neutral-700 dark:text-neutral-200 hover:border-[#FF9933]"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#FF9933]" />
          <span>{t('হোমে ফিরে যান', 'Back to Home')}</span>
        </button>
      </nav>

      {/* Page Header */}
      <header className="space-y-2 border-b border-neutral-200 dark:border-neutral-800 pb-6">
        <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-neutral-900 dark:text-white">
          {pageTitle}
        </h1>
        {pageExcerpt && (
          <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-300 max-w-3xl leading-relaxed">
            {pageExcerpt}
          </p>
        )}
      </header>

      {/* Safe Structured CMS Blocks */}
      <CmsBlocksRenderer
        blocks={page.blocks || []}
        programs={programs}
        courses={courses}
        faculty={faculty}
        announcements={announcements}
        settings={settings}
        onNavigatePath={onNavigatePath}
        onExploreProgram={onExploreProgram}
        onExploreCourse={onExploreCourse}
        onSelectCourse={onSelectCourse}
      />
    </div>
  );
};
