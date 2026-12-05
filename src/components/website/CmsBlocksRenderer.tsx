import React, { useState } from 'react';
import {
  Announcement,
  AppSettings,
  CmsBlockType,
  CmsPageBlock,
  Course,
  Program,
  PublicFacultyCard
} from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { api } from '../../services/api';
import { SocialPlatformIcon } from '../social/OfficialSocialChannels';
import { OFFICIAL_SOCIAL_CHANNELS } from '../../data/mockData';
import {
  ArrowRight,
  Atom,
  Bell,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  GraduationCap,
  Mail,
  MapPin,
  Phone,
  Play,
  Users
} from 'lucide-react';

interface CmsBlocksRendererProps {
  blocks: CmsPageBlock[];
  programs: Program[];
  courses: Course[];
  faculty: PublicFacultyCard[];
  announcements: Announcement[];
  settings: AppSettings;
  onNavigatePath?: (path: string) => void;
  onExploreProgram?: (program: Program) => void;
  onExploreCourse?: (course: Course) => void;
  onSelectCourse?: (course: Course) => void;
}

function safeHref(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function getSafeVideoEmbedUrl(url?: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase();
    if (host.includes('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) {
        return `https://www.youtube-nocookie.com/embed/${v}`;
      }
      if (parsed.pathname.startsWith('/embed/')) {
        return `https://www.youtube-nocookie.com${parsed.pathname}`;
      }
    }
    if (host === 'youtu.be') {
      const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
      if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
        return `https://www.youtube-nocookie.com/embed/${id}`;
      }
    }
    if (host.includes('vimeo.com')) {
      const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
      if (id && /^\d+$/.test(id)) {
        return `https://player.vimeo.com/video/${id}`;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export const CmsBlocksRenderer: React.FC<CmsBlocksRendererProps> = ({
  blocks,
  programs,
  courses,
  faculty,
  announcements,
  settings,
  onNavigatePath,
  onExploreProgram,
  onExploreCourse,
  onSelectCourse
}) => {
  const { t } = useLanguage();
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactSuccess, setContactSuccess] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);

  const activePrograms = programs
    .filter(p => p && p.active && !p.archived && p.displayOnWebsite !== false)
    .sort((a, b) => (a.order || 999) - (b.order || 999));

  const publicCourses = courses
    .filter(c => {
      const pubStatus = c.publicationStatus || (c.archived ? 'archived' : c.published === false ? 'unpublished' : 'published');
      return !c.archived && c.published !== false && pubStatus === 'published' && c.displayOnWebsite !== false;
    })
    .sort((a, b) => (a.order || 999) - (b.order || 999));

  const visibleFaculty = faculty
    .filter(f => f.showOnWebsite !== false && f.activeStatus !== 'inactive' && f.activeStatus !== 'archived')
    .sort((a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99));

  const publishedTestimonials = (settings?.websiteCms?.testimonials || []).filter(
    tm => !tm.status || tm.status === 'published'
  );

  const publishedFaqs = (settings?.websiteCms?.faqs || []).filter(f => f.published !== false);

  const publicAnnouncements = announcements.filter(
    a => a.target === 'all' && (!a.status || a.status === 'published')
  );

  const handleLinkClick = (url?: string) => {
    const clean = safeHref(url);
    if (!clean) return;
    if (clean.startsWith('/') && onNavigatePath) {
      onNavigatePath(clean);
    } else if (clean.startsWith('#')) {
      const el = document.getElementById(clean.slice(1));
      el?.scrollIntoView({ behavior: 'smooth' });
    } else {
      window.location.assign(clean);
    }
  };

  const renderCtaButton = (label?: string, labelBn?: string, url?: string, variant: 'primary' | 'secondary' = 'primary') => {
    const clean = safeHref(url);
    if (!clean || (!label && !labelBn)) return null;
    const text = t(labelBn || label || '', label || labelBn || '');
    const cls =
      variant === 'primary'
        ? 'inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#FF9933] hover:bg-[#ffaa55] text-black font-extrabold text-xs transition-colors min-h-[40px]'
        : 'inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-900 dark:text-white font-bold text-xs border border-neutral-300 dark:border-neutral-700 transition-colors min-h-[40px]';

    if (clean.startsWith('/') || clean.startsWith('#')) {
      return (
        <button type="button" onClick={() => handleLinkClick(clean)} className={cls}>
          <span>{text}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      );
    }
    return (
      <a href={clean} target="_blank" rel="noopener noreferrer" className={cls}>
        <span>{text}</span>
        <ExternalLink className="w-3.5 h-3.5" />
      </a>
    );
  };

  const visibleBlocks = [...(blocks || [])]
    .filter(b => b.visible !== false)
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  const officialPhone = settings?.contactPhone || '8972263462';
  const officialEmail = settings?.contactEmail || 'suman.acharya.980967@outlook.com';
  const contactAddress = settings?.contactAddress || 'Contai, Purba Medinipur, West Bengal, India';

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);
    if (!contactName.trim() || !contactPhone.trim() || !contactMessage.trim()) {
      setContactError(t('দয়া করে নাম, ফোন এবং বার্তা লিখুন।', 'Please complete name, phone, and message.'));
      return;
    }
    setContactSubmitting(true);
    try {
      await api.submitEnquiry({
        name: contactName.trim(),
        phone: contactPhone.trim(),
        email: contactEmail.trim() || undefined,
        subject: contactSubject.trim() || 'Website Page Enquiry',
        message: contactMessage.trim(),
        ...(honeypot ? { _hp: honeypot } : {})
      } as { name: string; email?: string; phone: string; subject?: string; message: string });
      setContactSuccess(true);
      setContactName('');
      setContactPhone('');
      setContactEmail('');
      setContactSubject('');
      setContactMessage('');
    } catch (err) {
      setContactError(err instanceof Error ? err.message : t('বার্তা পাঠানো যায়নি।', 'Failed to send enquiry.'));
    } finally {
      setContactSubmitting(false);
    }
  };

  const renderBlock = (block: CmsPageBlock) => {
    const title = t(block.titleBn || block.title || '', block.title || block.titleBn || '');
    const subtitle = t(block.subtitleBn || block.subtitle || '', block.subtitle || block.subtitleBn || '');
    const body = t(block.bodyBn || block.body || '', block.body || block.bodyBn || '');
    const type: CmsBlockType = block.type;

    switch (type) {
      case 'heading':
        return (
          <div key={block.id} className="space-y-2">
            {title && (
              <h2 className="text-2xl sm:text-3xl font-black text-neutral-900 dark:text-white tracking-tight">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-3xl leading-relaxed">
                {subtitle}
              </p>
            )}
          </div>
        );

      case 'text':
        return (
          <article
            key={block.id}
            className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6 sm:p-8 space-y-3"
          >
            {title && (
              <h3 className="text-lg sm:text-xl font-black text-neutral-900 dark:text-white">{title}</h3>
            )}
            {subtitle && (
              <p className="text-xs font-bold text-[#FF9933] uppercase tracking-wider">{subtitle}</p>
            )}
            {body && (
              <div className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed whitespace-pre-line">
                {body}
              </div>
            )}
          </article>
        );

      case 'image': {
        const cleanImg = safeHref(block.imageUrl);
        if (!cleanImg) return null;
        return (
          <figure
            key={block.id}
            className="rounded-2xl overflow-hidden border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900"
          >
            <img
              src={cleanImg}
              alt={t(block.imageAltBn || block.imageAlt || title, block.imageAlt || block.imageAltBn || title)}
              className="w-full max-h-[420px] object-cover"
            />
            {(title || subtitle) && (
              <figcaption className="p-4 text-xs text-neutral-600 dark:text-neutral-400">
                {title && <span className="font-bold text-neutral-900 dark:text-white mr-2">{title}</span>}
                {subtitle}
              </figcaption>
            )}
          </figure>
        );
      }

      case 'banner': {
        const isDark = block.accentTone === 'dark';
        const isSaffron = block.accentTone === 'saffron';
        const containerCls = isDark
          ? 'bg-neutral-950 text-white border-neutral-800'
          : isSaffron
          ? 'bg-[#111111] text-white border-[#FF9933]/40'
          : 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white border-neutral-200 dark:border-neutral-800';
        const cleanBannerImg = safeHref(block.imageUrl);
        return (
          <section key={block.id} className={`rounded-3xl border p-6 sm:p-10 shadow-sm ${containerCls}`}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className={`${cleanBannerImg ? 'lg:col-span-8' : 'lg:col-span-12'} space-y-4`}>
                {subtitle && (
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#FF9933]">{subtitle}</p>
                )}
                {title && <h2 className="text-2xl sm:text-4xl font-black tracking-tight">{title}</h2>}
                {body && (
                  <p className={`text-sm leading-relaxed whitespace-pre-line ${isDark || isSaffron ? 'text-neutral-300' : 'text-neutral-600 dark:text-neutral-300'}`}>
                    {body}
                  </p>
                )}
                <div className="flex flex-wrap gap-3 pt-1">
                  {renderCtaButton(block.ctaText, block.ctaTextBn, block.ctaUrl, 'primary')}
                  {renderCtaButton(block.secondaryCtaText, block.secondaryCtaTextBn, block.secondaryCtaUrl, 'secondary')}
                </div>
              </div>
              {cleanBannerImg && (
                <div className="lg:col-span-4">
                  <img
                    src={cleanBannerImg}
                    alt={t(block.imageAltBn || block.imageAlt || title, block.imageAlt || title)}
                    className="w-full h-56 object-cover rounded-2xl border border-neutral-800"
                  />
                </div>
              )}
            </div>
          </section>
        );
      }

      case 'button':
        return (
          <div key={block.id} className="flex flex-wrap items-center gap-3">
            {renderCtaButton(block.ctaText || title, block.ctaTextBn, block.ctaUrl, 'primary')}
            {renderCtaButton(block.secondaryCtaText, block.secondaryCtaTextBn, block.secondaryCtaUrl, 'secondary')}
          </div>
        );

      case 'cta':
        return (
          <section
            key={block.id}
            className="rounded-3xl bg-[#111111] text-white border border-neutral-800 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6"
          >
            <div className="space-y-1.5">
              {title && <h3 className="text-xl font-black text-white">{title}</h3>}
              {(subtitle || body) && (
                <p className="text-xs sm:text-sm text-neutral-300 max-w-2xl">{subtitle || body}</p>
              )}
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              {renderCtaButton(block.ctaText, block.ctaTextBn, block.ctaUrl, 'primary')}
              {renderCtaButton(block.secondaryCtaText, block.secondaryCtaTextBn, block.secondaryCtaUrl, 'secondary')}
            </div>
          </section>
        );

      case 'divider':
        return <hr key={block.id} className="border-neutral-200 dark:border-neutral-800 my-4" />;

      case 'feature_list': {
        const list = (t(
          (block.listItemsBn || []).join('|||'),
          (block.listItems || []).join('|||')
        ) || '').split('|||').filter(Boolean);
        return (
          <section
            key={block.id}
            className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6 sm:p-8 space-y-4"
          >
            {title && <h3 className="text-lg font-black text-neutral-900 dark:text-white">{title}</h3>}
            {subtitle && <p className="text-xs text-neutral-500 dark:text-neutral-400">{subtitle}</p>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {list.map((item, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 flex items-start gap-2.5 text-xs text-neutral-800 dark:text-neutral-200"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#FF9933] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </section>
        );
      }

      case 'card_grid':
        return (
          <section key={block.id} className="space-y-4">
            {(title || subtitle) && (
              <div className="space-y-1">
                {title && <h3 className="text-xl font-black text-neutral-900 dark:text-white">{title}</h3>}
                {subtitle && <p className="text-xs text-neutral-500 dark:text-neutral-400">{subtitle}</p>}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {(block.items || []).map(item => (
                <div
                  key={item.id}
                  className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-2.5 flex flex-col justify-between"
                >
                  <div className="space-y-1.5">
                    {(item.badge || item.badgeBn) && (
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#FF9933]">
                        {t(item.badgeBn || item.badge || '', item.badge || item.badgeBn || '')}
                      </p>
                    )}
                    <h4 className="text-base font-extrabold text-neutral-900 dark:text-white">
                      {t(item.titleBn || item.title, item.title)}
                    </h4>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                      {t(item.bodyBn || item.body, item.body)}
                    </p>
                  </div>
                  {item.linkUrl && (
                    <div className="pt-2">
                      {renderCtaButton(item.linkText || 'Learn More', item.linkTextBn || 'বিস্তারিত', item.linkUrl, 'secondary')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        );

      case 'program_grid': {
        const list = activePrograms.slice(0, block.limit || 24);
        return (
          <section key={block.id} className="space-y-4">
            {title && <h3 className="text-xl font-black text-neutral-900 dark:text-white">{title}</h3>}
            {list.length === 0 ? (
              <div className="p-8 rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700 text-center text-xs text-neutral-500">
                {t('কোনো সক্রিয় প্রোগ্রাম পাওয়া যায়নি।', 'No active programs available.')}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                {list.map(prog => {
                  const progCourses = publicCourses.filter(c => c.programId === prog.id);
                  return (
                    <article
                      key={prog.id}
                      className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 hover:border-[#FF9933] transition-colors p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-bold">
                          <span className="text-[#FF9933] uppercase">{prog.badge || prog.code}</span>
                          <span className="font-mono text-neutral-500 dark:text-neutral-400">{prog.duration || '12 Months'}</span>
                        </div>
                        <h4 className="text-lg font-black text-neutral-900 dark:text-white">{prog.name}</h4>
                        <p className="text-xs font-semibold text-[#FF9933]">{prog.nameBn}</p>
                        <p className="text-xs text-neutral-600 dark:text-neutral-400 line-clamp-2">
                          {t(prog.descriptionBn || prog.description, prog.description)}
                        </p>
                      </div>
                      <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-2">
                        <span className="text-xs font-mono font-bold text-neutral-700 dark:text-neutral-300">
                          {progCourses.length} {t('কোর্স', 'Courses')}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (onExploreProgram) onExploreProgram(prog);
                            else onNavigatePath?.(`/programs/${prog.slug || prog.code}`);
                          }}
                          className="px-3.5 py-2 rounded-xl bg-[#FF9933] hover:bg-[#ffaa55] text-black font-extrabold text-xs inline-flex items-center gap-1"
                        >
                          <span>{t('বিস্তারিত', 'Explore')}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        );
      }

      case 'course_grid': {
        const filtered = (block.programId
          ? publicCourses.filter(c => c.programId === block.programId)
          : publicCourses
        ).slice(0, block.limit || 24);
        return (
          <section key={block.id} className="space-y-4">
            {title && <h3 className="text-xl font-black text-neutral-900 dark:text-white">{title}</h3>}
            {filtered.length === 0 ? (
              <div className="p-8 rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700 text-center text-xs text-neutral-500">
                {t('কোনো প্রকাশিত কোর্স পাওয়া যায়নি।', 'No published courses available.')}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filtered.map(course => (
                  <article
                    key={course.id}
                    className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 hover:border-[#FF9933] transition-colors p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                        <span className="text-[#FF9933] uppercase">{course.subject || 'Physics'}</span>
                        <span className="font-mono">{course.duration}</span>
                      </div>
                      <h4 className="text-base font-extrabold text-neutral-900 dark:text-white">
                        {t(course.titleBn || course.title, course.title)}
                      </h4>
                      <p className="text-xs text-neutral-600 dark:text-neutral-400 line-clamp-2">
                        {t(course.shortDescriptionBn || course.descriptionBn || course.description, course.shortDescription || course.description)}
                      </p>
                      {course.facultyName && (
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                          {t('শিক্ষক:', 'Faculty:')} <span className="font-semibold text-neutral-800 dark:text-neutral-200">{course.facultyName}</span>
                        </p>
                      )}
                    </div>
                    <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-2">
                      <span className="text-lg font-black text-neutral-900 dark:text-white font-mono">
                        {course.isFree || course.price === 0 ? t('বিনামূল্যে', 'FREE') : `₹${course.price}`}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (onExploreCourse) onExploreCourse(course);
                            else onNavigatePath?.(`/courses/${course.slug || course.id}`);
                          }}
                          className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-bold text-neutral-800 dark:text-neutral-200 hover:border-[#FF9933]"
                        >
                          {t('সিলেবাস', 'Syllabus')}
                        </button>
                        {onSelectCourse && (
                          <button
                            type="button"
                            disabled={course.enrollmentOpen === false}
                            onClick={() => onSelectCourse(course)}
                            className="px-3.5 py-2 rounded-xl bg-[#FF9933] hover:bg-[#ffaa55] text-black font-extrabold text-xs disabled:opacity-50"
                          >
                            {course.enrollmentOpen === false ? t('ভর্তি বন্ধ', 'Closed') : t('এনরোল', 'Enroll')}
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        );
      }

      case 'faculty_grid': {
        const list = visibleFaculty.slice(0, block.limit || 24);
        return (
          <section key={block.id} className="space-y-4">
            {title && (
              <h3 className="text-xl font-black text-neutral-900 dark:text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-[#FF9933]" />
                <span>{title}</span>
              </h3>
            )}
            {subtitle && <p className="text-xs text-neutral-500 dark:text-neutral-400">{subtitle}</p>}
            {list.length === 0 ? (
              <div className="p-8 rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700 text-center text-xs text-neutral-500">
                {t('কোনো সক্রিয় শিক্ষক প্রোফাইল পাওয়া যায়নি।', 'No public faculty profiles enabled.')}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {list.map(member => (
                  <article
                    key={member.id}
                    className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-14 h-14 rounded-2xl bg-[#111111] text-[#FF9933] font-black text-lg flex items-center justify-center shrink-0 overflow-hidden border border-[#FF9933]/30">
                        {member.avatar ? (
                          <img src={member.avatar} alt={member.name} className="w-full h-full object-cover" />
                        ) : (
                          member.name.split(' ').map(n => n[0]).slice(0, 2).join('')
                        )}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-base font-extrabold text-neutral-900 dark:text-white truncate">{member.name}</h4>
                        <p className="text-xs font-bold text-[#FF9933] truncate">
                          {t(member.designationBn || member.designation || 'পদার্থবিজ্ঞান শিক্ষক', member.designation || member.roleTitle || 'Physics Faculty')}
                        </p>
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                          {[member.qualification, member.experience].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                    </div>

                    {(member.bio || member.bioBn) && (
                      <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
                        {t(member.bioBn || member.bio || '', member.bio || member.bioBn || '')}
                      </p>
                    )}

                    <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 space-y-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                      <p className="font-semibold text-neutral-800 dark:text-neutral-200">
                        {(member.subjects || member.assignedSubjectNames || ['Physics']).join(' · ')}
                        {member.languages && member.languages.length > 0 ? ` · ${member.languages.join(' / ')}` : ''}
                      </p>
                      {member.classes && member.classes.length > 0 && (
                        <p>{member.classes.join(' · ')}</p>
                      )}
                      {member.socialLinks && (
                        <div className="flex flex-wrap gap-3 pt-1">
                          {Object.entries(member.socialLinks).map(([platform, link]) => {
                            const clean = safeHref(typeof link === 'string' ? link : undefined);
                            if (!clean) return null;
                            return (
                              <a
                                key={platform}
                                href={clean}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#FF9933] font-bold hover:underline inline-flex items-center gap-1 capitalize"
                              >
                                <span>{platform}</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        );
      }

      case 'faq': {
        const list = (block.programId
          ? publishedFaqs.filter(f => !f.programId || f.programId === block.programId)
          : publishedFaqs
        ).slice(0, block.limit || 25);
        return (
          <section key={block.id} className="space-y-3">
            {title && <h3 className="text-xl font-black text-neutral-900 dark:text-white">{title}</h3>}
            {list.length === 0 ? (
              <div className="p-6 rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700 text-xs text-neutral-500 text-center">
                {t('কোনো প্রশ্নোত্তর যোগ করা হয়নি।', 'No published FAQs found.')}
              </div>
            ) : (
              <div className="space-y-2.5">
                {list.map((item, idx) => (
                  <div
                    key={item.id}
                    className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-expanded={openFaqIdx === idx}
                      onClick={() => setOpenFaqIdx(openFaqIdx === idx ? null : idx)}
                      className="w-full p-4 text-left flex items-center justify-between gap-4 font-bold text-sm text-neutral-900 dark:text-white min-h-[44px]"
                    >
                      <span>{t(item.questionBn || item.question, item.question)}</span>
                      <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${openFaqIdx === idx ? 'rotate-180 text-[#FF9933]' : ''}`} />
                    </button>
                    {openFaqIdx === idx && (
                      <div className="px-4 pb-4 pt-3 text-xs sm:text-sm text-neutral-600 dark:text-neutral-300 border-t border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/50 leading-relaxed">
                        {t(item.answerBn || item.answer, item.answer)}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      }

      case 'testimonial': {
        const list = publishedTestimonials.slice(0, block.limit || 12);
        return (
          <section key={block.id} className="space-y-4">
            {title && <h3 className="text-xl font-black text-neutral-900 dark:text-white">{title}</h3>}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {list.map(tm => (
                <div
                  key={tm.id}
                  className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3"
                >
                  <div className="text-amber-400 text-xs">★★★★★</div>
                  <p className="text-xs text-neutral-600 dark:text-neutral-300 italic leading-relaxed">
                    {t(tm.textBn || tm.text, tm.text)}
                  </p>
                  <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-neutral-900 dark:text-white">{tm.name}</p>
                      <p className="text-neutral-500 dark:text-neutral-400">{tm.exam}</p>
                    </div>
                    <span className="text-emerald-700 dark:text-emerald-400 font-bold">{tm.score}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      }

      case 'announcement_list':
        return (
          <section key={block.id} className="space-y-3">
            {title && (
              <h3 className="text-xl font-black text-neutral-900 dark:text-white flex items-center gap-2">
                <Bell className="w-5 h-5 text-[#FF9933]" />
                <span>{title}</span>
              </h3>
            )}
            <div className="space-y-2.5">
              {publicAnnouncements.slice(0, block.limit || 6).map(ann => (
                <div
                  key={ann.id}
                  className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-neutral-900 dark:text-white">
                      {t(ann.titleBn || ann.title, ann.title)}
                    </span>
                    <span className="font-mono text-[10px] text-neutral-500 shrink-0">
                      {new Date(ann.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-neutral-600 dark:text-neutral-300 leading-relaxed">
                    {t(ann.messageBn || ann.message, ann.message)}
                  </p>
                </div>
              ))}
            </div>
          </section>
        );

      case 'video_embed': {
        const embedUrl = getSafeVideoEmbedUrl(block.videoUrl);
        if (!embedUrl) return null;
        return (
          <section key={block.id} className="space-y-3">
            {title && (
              <h3 className="text-lg font-black text-neutral-900 dark:text-white flex items-center gap-2">
                <Play className="w-4 h-4 text-[#FF9933]" />
                <span>{title}</span>
              </h3>
            )}
            <div className="aspect-video w-full rounded-2xl overflow-hidden border border-neutral-200 dark:border-neutral-800 bg-black">
              <iframe
                src={embedUrl}
                title={title || 'Physics Video'}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </section>
        );
      }

      case 'contact_block': {
        const contactChannels = (
          settings?.socialChannels && settings.socialChannels.length > 0
            ? settings.socialChannels
            : OFFICIAL_SOCIAL_CHANNELS
        ).filter(c => c.enabled !== false);
        return (
          <section
            key={block.id}
            className="bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-800 shadow-lg overflow-hidden"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-5 bg-neutral-950 text-white p-7 sm:p-9 space-y-6 flex flex-col justify-between">
                <div className="space-y-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#FF9933]">
                    {settings?.brandName || 'PHYSICS FORWARD'}
                  </span>
                  <h3 className="text-2xl font-black text-white">{title || t('সরাসরি যোগাযোগ করুন', 'Get in Touch')}</h3>
                  {subtitle && <p className="text-xs text-neutral-400 leading-relaxed">{subtitle}</p>}
                </div>

                <div className="space-y-3.5 text-xs sm:text-sm">
                  <div className="flex items-start gap-3">
                    <MapPin className="w-5 h-5 text-[#FF9933] shrink-0 mt-0.5" />
                    <span>{contactAddress}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Phone className="w-5 h-5 text-[#FF9933] shrink-0" />
                    <a href={`tel:${officialPhone}`} className="font-bold text-white hover:text-[#FF9933]">
                      {officialPhone}
                    </a>
                  </div>
                  <div className="flex items-center gap-3">
                    <Mail className="w-5 h-5 text-[#FF9933] shrink-0" />
                    <a href={`mailto:${officialEmail}`} className="text-neutral-300 hover:text-[#FF9933] break-all">
                      {officialEmail}
                    </a>
                  </div>
                </div>

                <div className="pt-4 border-t border-neutral-800 grid grid-cols-2 gap-2">
                  {contactChannels.map(ch => {
                    const clean = safeHref(ch.url);
                    if (!clean) return null;
                    return (
                      <a
                        key={ch.id}
                        href={clean}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-neutral-900 border border-neutral-800 hover:border-[#FF9933]/60 text-xs text-neutral-200"
                      >
                        <SocialPlatformIcon platformId={ch.id} size={16} />
                        <span className="truncate flex-1">{ch.platform}</span>
                      </a>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-7 p-7 sm:p-9">
                <h4 className="text-lg font-bold text-neutral-900 dark:text-white mb-4">
                  {t('ভর্তি ও কোর্স জিজ্ঞাসা ফর্ম', 'Send an Admission Enquiry')}
                </h4>
                {contactSuccess ? (
                  <div className="p-6 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-center space-y-3">
                    <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                    <p className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                      {t('ধন্যবাদ! আপনার বার্তা সংরক্ষিত হয়েছে।', 'Thank you! Your enquiry has been recorded.')}
                    </p>
                    <button
                      type="button"
                      onClick={() => setContactSuccess(false)}
                      className="text-xs font-bold text-[#FF9933] underline"
                    >
                      {t('নতুন বার্তা পাঠান', 'Submit another enquiry')}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleContactSubmit} className="space-y-4 text-xs">
                    {/* Honeypot field invisible to human visitors */}
                    <input
                      type="text"
                      name="_hp"
                      value={honeypot}
                      onChange={e => setHoneypot(e.target.value)}
                      tabIndex={-1}
                      autoComplete="off"
                      aria-hidden="true"
                      className="hidden"
                    />
                    {contactError && (
                      <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 font-semibold">
                        {contactError}
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        value={contactName}
                        onChange={e => setContactName(e.target.value)}
                        placeholder={t('আপনার নাম *', 'Full Name *')}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
                      />
                      <input
                        type="tel"
                        required
                        value={contactPhone}
                        onChange={e => setContactPhone(e.target.value)}
                        placeholder={t('ফোন নম্বর *', 'Phone Number *')}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="email"
                        value={contactEmail}
                        onChange={e => setContactEmail(e.target.value)}
                        placeholder={t('ইমেল (ঐচ্ছিক)', 'Email (Optional)')}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
                      />
                      <input
                        type="text"
                        value={contactSubject}
                        onChange={e => setContactSubject(e.target.value)}
                        placeholder={t('প্রোগ্রাম / বিষয়', 'Program / Subject')}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
                      />
                    </div>
                    <textarea
                      required
                      rows={3}
                      value={contactMessage}
                      onChange={e => setContactMessage(e.target.value)}
                      placeholder={t('আপনার জিজ্ঞাসা লিখুন *', 'Your message *')}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
                    />
                    <button
                      type="submit"
                      disabled={contactSubmitting}
                      className="w-full py-3 rounded-xl bg-[#FF9933] hover:bg-[#ffaa55] text-black font-extrabold text-sm disabled:opacity-50"
                    >
                      {contactSubmitting ? t('পাঠানো হচ্ছে...', 'Sending...') : t('বার্তা জমা দিন', 'Submit Enquiry')}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </section>
        );
      }

      default:
        return (
          <div key={block.id} className="p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-600 dark:text-neutral-300">
            <BookOpen className="w-4 h-4 inline mr-1.5 text-[#FF9933]" />
            <Atom className="w-4 h-4 inline mr-1.5 text-[#FF9933]" />
            <GraduationCap className="w-4 h-4 inline mr-1.5 text-[#FF9933]" />
            {title || body}
          </div>
        );
    }
  };

  return <div className="space-y-8">{visibleBlocks.map(renderBlock)}</div>;
};
