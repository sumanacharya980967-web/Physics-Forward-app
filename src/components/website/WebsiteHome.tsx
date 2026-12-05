import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  Program,
  PublicFacultyCard,
  Course,
  Batch,
  LiveClass,
  RecordedClass,
  StudyMaterial,
  Announcement,
  AppSettings
} from '../../types';
import { api } from '../../services/api';
import { WebsiteSocialSection, SocialPlatformIcon } from '../social/OfficialSocialChannels';
import { OFFICIAL_SOCIAL_CHANNELS } from '../../data/mockData';
import {
  Atom,
  ArrowRight,
  CheckCircle2,
  Calendar,
  Clock,
  BookOpen,
  Award,
  Video,
  FileCheck,
  ChevronDown,
  Phone,
  Mail,
  MapPin,
  Sparkles,
  Zap,
  ExternalLink,
  GraduationCap,
  Target,
  Compass,
  Layers,
  Stethoscope,
  Search,
  Download,
  Bell,
  Users
} from 'lucide-react';

interface WebsiteHomeProps {
  programs: Program[];
  courses: Course[];
  batches: Batch[];
  liveClasses: LiveClass[];
  recordedClasses?: RecordedClass[];
  studyMaterials?: StudyMaterial[];
  announcements?: Announcement[];
  faculty?: PublicFacultyCard[];
  settings?: AppSettings;
  onSelectCourse: (course: Course) => void;
  onSelectBatch?: (course: Course, batchId: string) => void;
  onExploreCourse?: (course: Course) => void;
  onExploreProgram?: (program: Program) => void;
  onOpenSearch?: () => void;
  onOpenAuth: () => void;
  onOpenMobileApp: () => void;
  onOpenTools: () => void;
  onNavigatePath?: (target: string) => void;
}

function safeHref(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.toString();
  } catch {
    return null;
  }
  return null;
}

export const WebsiteHome: React.FC<WebsiteHomeProps> = ({
  programs = [],
  courses = [],
  batches = [],
  liveClasses = [],
  recordedClasses = [],
  studyMaterials = [],
  announcements = [],
  faculty: propFaculty,
  settings: propSettings,
  onSelectCourse,
  onSelectBatch,
  onExploreCourse,
  onExploreProgram,
  onOpenSearch,
  onOpenAuth,
  onOpenMobileApp,
  onOpenTools,
  onNavigatePath
}) => {
  const { isAuthenticated } = useAuth();
  const { t } = useLanguage();

  const [fetchedSettings, setFetchedSettings] = useState<AppSettings | null>(null);
  const [fetchedFaculty, setFetchedFaculty] = useState<PublicFacultyCard[]>([]);

  useEffect(() => {
    if (!propSettings) {
      api.getSettings().then(setFetchedSettings).catch(console.warn);
    }
  }, [propSettings]);

  useEffect(() => {
    if (!propFaculty) {
      api.getFaculty().then(setFetchedFaculty).catch(() => setFetchedFaculty([]));
    }
  }, [propFaculty]);

  const effectiveSettings = propSettings || fetchedSettings;
  const facultyList = propFaculty && propFaculty.length > 0 ? propFaculty : fetchedFaculty;
  const cms = effectiveSettings?.websiteCms;
  const brandName = effectiveSettings?.brandName || 'PHYSICS FORWARD';
  const brandParts = brandName.split(' ');
  const brandFirst = brandParts[0] || 'PHYSICS';
  const brandRest = brandParts.slice(1).join(' ') || 'FORWARD';
  const officialPhone = effectiveSettings?.contactPhone || '8972263462';
  const officialEmail = effectiveSettings?.contactEmail || 'suman.acharya.980967@outlook.com';
  const contactAddress = effectiveSettings?.contactAddress || 'Contai, Purba Medinipur, West Bengal, India';
  const upcomingLive = liveClasses.find(l => l.status === 'live' || l.status === 'upcoming') || liveClasses[0];

  // Course Discovery Filter & Sort State
  const [selectedProgramId, setSelectedProgramId] = useState('all');
  const [courseSearch, setCourseSearch] = useState('');
  const [priceFilter, setPriceFilter] = useState<'all' | 'free' | 'paid'>('all');
  const [courseSort, setCourseSort] = useState<'order' | 'price_asc' | 'price_desc'>('order');

  // Contact form state
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactSuccess, setContactSuccess] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);

  // FAQ & Resource Download feedback
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [resourceToast, setResourceToast] = useState<string | null>(null);

  const getProgramIcon = (iconName?: string) => {
    switch (iconName?.toLowerCase()) {
      case 'graduationcap': return GraduationCap;
      case 'bookopen': return BookOpen;
      case 'layers': return Layers;
      case 'award': return Award;
      case 'stethoscope': return Stethoscope;
      case 'compass': return Compass;
      case 'sparkles': return Sparkles;
      case 'target': return Target;
      case 'atom': return Atom;
      default: return GraduationCap;
    }
  };

  // Dynamic published & active records (zero private/draft leaks)
  const activePrograms = useMemo(
    () =>
      (programs || [])
        .filter(p => p && p.active && !p.archived && p.displayOnWebsite !== false)
        .sort((a, b) => (a.order || 999) - (b.order || 999)),
    [programs]
  );

  const publicCourses = useMemo(
    () =>
      (courses || [])
        .filter(c => {
          const pubStatus =
            c.publicationStatus || (c.archived ? 'archived' : c.published === false ? 'unpublished' : 'published');
          return !c.archived && c.published !== false && pubStatus === 'published' && c.displayOnWebsite !== false;
        })
        .sort((a, b) => (a.order || 999) - (b.order || 999)),
    [courses]
  );

  const filteredCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    const list = publicCourses.filter(c => {
      if (selectedProgramId !== 'all' && c.programId !== selectedProgramId) return false;
      if (priceFilter === 'free' && !(c.isFree || c.price === 0)) return false;
      if (priceFilter === 'paid' && (c.isFree || c.price === 0)) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        (c.titleBn || '').toLowerCase().includes(q) ||
        (c.subject || '').toLowerCase().includes(q) ||
        (c.facultyName || '').toLowerCase().includes(q) ||
        (c.shortDescription || c.description || '').toLowerCase().includes(q)
      );
    });
    if (courseSort === 'price_asc') return [...list].sort((a, b) => (a.price || 0) - (b.price || 0));
    if (courseSort === 'price_desc') return [...list].sort((a, b) => (b.price || 0) - (a.price || 0));
    return list;
  }, [publicCourses, selectedProgramId, priceFilter, courseSearch, courseSort]);

  const activeBatches = useMemo(
    () =>
      (batches || [])
        .filter(b => b && !b.archived && b.workflowStatus !== 'draft')
        .sort((a, b) => (a.order || 999) - (b.order || 999)),
    [batches]
  );

  const upcomingPublicLive = useMemo(
    () =>
      (liveClasses || [])
        .filter(l => l.status === 'live' || l.status === 'upcoming')
        .slice(0, 4),
    [liveClasses]
  );

  const publicResources = useMemo(
    () =>
      (studyMaterials || [])
        .filter(
          m =>
            !m.archived &&
            m.published !== false &&
            (m.accessRule === 'public' || m.accessRule === 'preview')
        )
        .slice(0, 6),
    [studyMaterials]
  );

  const activeGlobalAnnouncements = useMemo(() => {
    const now = Date.now();
    return (announcements || []).filter(a => {
      if (a.target !== 'all') return false;
      if (a.status && a.status !== 'published') return false;
      if (a.startsAt && new Date(a.startsAt).getTime() > now) return false;
      if (!a.isPermanent && a.expiresAt && new Date(a.expiresAt).getTime() <= now) return false;
      return true;
    });
  }, [announcements]);

  const publicAnnouncements = useMemo(
    () => activeGlobalAnnouncements.slice(0, 4),
    [activeGlobalAnnouncements]
  );

  const pinnedBannerAnnouncement = useMemo(
    () =>
      activeGlobalAnnouncements.find(
        a => a.isEmergency || a.isBannerPinned || a.priority === 'high'
      ),
    [activeGlobalAnnouncements]
  );

  const getProgramCourses = (progId: string) =>
    publicCourses.filter(c => c.programId === progId);

  const handleProgramExplore = (prog: Program) => {
    if (onExploreProgram) {
      onExploreProgram(prog);
    } else {
      setSelectedProgramId(prog.id);
      document.getElementById('courses')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName || !contactPhone || !contactMessage) return;
    setContactSubmitting(true);
    setContactError(null);
    try {
      await api.submitEnquiry({
        name: contactName,
        phone: contactPhone,
        email: contactEmail,
        subject: contactSubject || 'Admission Enquiry',
        message: contactMessage
      });
      setContactSuccess(true);
      setContactName('');
      setContactPhone('');
      setContactEmail('');
      setContactSubject('');
      setContactMessage('');
    } catch (err) {
      setContactError(
        err instanceof Error
          ? err.message
          : t('দয়া করে সঠিক ফোন নম্বর ও তথ্য দিন।', 'Please check your phone number and enquiry details.')
      );
    } finally {
      setContactSubmitting(false);
    }
  };

  const publishedCmsFaqs = useMemo(
    () =>
      (cms?.faqs || [])
        .filter(item => item.published !== false && (!item.placements || item.placements.includes('home')))
        .sort((a, b) => (a.order ?? 999) - (b.order ?? 999)),
    [cms?.faqs]
  );

  const publishedTestimonials = useMemo(() => {
    if (cms?.testimonials && cms.testimonials.length > 0) {
      return cms.testimonials
        .filter(tm => !tm.status || tm.status === 'published')
        .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
    }
    return [
      {
        id: 't1',
        name: 'Souvik Giri',
        exam: 'Madhyamik Candidate (Purba Medinipur)',
        score: '94/100',
        text: '“The live sessions simplified every electricity numerical, helping me score 94 in Madhyamik Physical Science.”',
        textBn: '“চলতড়িৎ আর আলোর অঙ্ক নিয়ে আগে খুব ভয় পেতাম। ফিজিক্স ফরওয়ার্ডের লাইভ ক্লাসে স্টেপ বাই স্টেপ সমাধান শেখায় আমার ৯৪ নম্বর এসেছে।”'
      },
      {
        id: 't2',
        name: 'Priyanka Maiti',
        exam: 'Class 11 Science (Tamluk)',
        score: 'Top Ranker',
        text: '“Calculus in Kinematics felt difficult initially. Re-watching recorded classes gave me complete clarity.”',
        textBn: '“উচ্চমাধ্যমিক ফিজিক্সে ক্যালকুলাস প্রয়োগ করে গতিসূত্র প্রতিষ্ঠা রেকর্ডেড ক্লাস দেখে একদম পরিষ্কার হয়ে গেছে।”'
      },
      {
        id: 't3',
        name: 'Debabrata Das (Guardian)',
        exam: 'Contai Model School Parent',
        score: 'Verified Parent',
        text: '“Detailed mock test reports and direct teacher accessibility keep students consistent.”',
        textBn: '“নিয়মিত মক টেস্টের ফলাফল ও পারফরম্যান্স রিপোর্ট পাওয়া যায়। সরাসরি শিক্ষকদের সাথে যোগাযোগ করা সহজ।”'
      }
    ];
  }, [cms?.testimonials]);

  const faqs =
    cms?.faqs && cms.faqs.length > 0
      ? publishedCmsFaqs.map(item => ({
          qBn: item.questionBn || item.question,
          qEn: item.question,
          aBn: item.answerBn || item.answer,
          aEn: item.answer
        }))
      : [
          {
            qBn: 'ক্লাসগুলো কি সম্পূর্ণ বাংলা ভাষায় পরিচালিত হয়?',
            qEn: 'Are the classes conducted primarily in Bengali?',
            aBn: 'হ্যাঁ, প্রতিটি অধ্যায়ের বৈজ্ঞানিক ব্যাখ্যা, সমীকরণ এবং গাণিতিক সমস্যার সমাধান সম্পূর্ণ প্রাঞ্জল বাংলা ভাষায় বোঝানো হয়।',
            aEn: 'Yes, all scientific explanations and numericals are taught in crystal-clear Bengali while teaching standard technical terms.'
          },
          {
            qBn: 'লাইভ ক্লাস মিস হলে কি রেকর্ডিং দেখা যাবে?',
            qEn: 'Can I watch recorded lessons if I miss a live class?',
            aBn: 'অবশ্যই! প্রতিটি লাইভ ক্লাসের পর এইচডি রেকর্ডিং অ্যাপ ও ওয়েবসাইট উভয় জায়গায় যুক্ত হয়।',
            aEn: 'Yes, every live session recording is available on both the student website and mobile app.'
          },
          {
            qBn: 'স্টাডি মেটেরিয়াল ও ফর্মুলা শিট কীভাবে পাবো?',
            qEn: 'How will I receive study materials and formula sheets?',
            aBn: 'এনরোল করার পর স্টুডেন্ট ড্যাশবোর্ডের Study Materials সেকশন থেকে অধ্যায়ভিত্তিক নোট ও ফর্মুলা শিট ডাউনলোড করা যায়।',
            aEn: 'Enrolled students can securely download chapterwise notes, formula sheets, and solved past papers from the Student Portal.'
          }
        ];

  // Respect CMS section visibility & order cleanly
  const isSectionEnabled = (sectionId: string): boolean => {
    if (!cms?.sections || cms.sections.length === 0) return true;
    const found = cms.sections.find(s => s.id === sectionId);
    return found ? found.enabled !== false : true;
  };

  const sectionOrder = (sectionId: string, fallbackOrder: number): number => {
    const found = cms?.sections?.find(s => s.id === sectionId);
    return found?.order ?? fallbackOrder;
  };

  const whyItems =
    cms?.whyChooseUs && cms.whyChooseUs.length > 0
      ? cms.whyChooseUs
      : [
          {
            id: 'w1',
            title: 'Native Bengali Explanations',
            titleBn: 'মাতৃভাষায় স্পষ্ট ধারণা',
            desc: 'Complex physical laws explained intuitively to remove science fear.',
            descBn: 'জটিল সূত্র ও ফিজিক্সের নিয়মগুলোকে সহজ উদাহরণ দিয়ে বোঝানো হয়।',
            icon: 'atom'
          },
          {
            id: 'w2',
            title: 'Live & Recorded Sync',
            titleBn: 'লাইভ ও রেকর্ডেড সিঙ্ক',
            desc: 'Interactive live sessions with instant Web + Mobile App recording access.',
            descBn: 'সরাসরি প্রশ্নোত্তরের লাইভ ক্লাস ও ২৪x৭ রেকর্ডিং ব্যাকআপ।',
            icon: 'video'
          },
          {
            id: 'w3',
            title: 'Online Timed Mock Tests',
            titleBn: 'অনলাইন টাইমড মক টেস্ট',
            desc: 'Server-evaluated exams with topic analytics and instant solutions.',
            descBn: 'বোর্ড পরীক্ষার প্যাটার্নে পরীক্ষা ও অধ্যায়ভিত্তিক বিশ্লেষণ।',
            icon: 'filecheck'
          },
          {
            id: 'w4',
            title: 'Interactive Physics Tools',
            titleBn: 'ফর্মুলা ব্যাঙ্ক ও সলভার',
            desc: 'Formula library, unit converters, and optical/kinematics calculators.',
            descBn: 'অধ্যায়ভিত্তিক ফর্মুলা শিট, একক রূপান্তর ও গাণিতিক ক্যালকুলেটর।',
            icon: 'bookopen'
          }
        ];

  const totalCurriculumLessons = publicCourses.reduce(
    (sum, c) =>
      sum + (c.totalLessons || (c.syllabus || []).reduce((s, ch) => s + (ch.lessons?.length || 0), 0)),
    0
  );

  const handleCmsLinkNavigation = (e: React.MouseEvent<HTMLAnchorElement>, rawUrl?: string | null) => {
    if (!rawUrl) return;
    if (rawUrl.startsWith('/') && onNavigatePath) {
      e.preventDefault();
      onNavigatePath(rawUrl);
    }
  };

  const heroPrimaryHref = safeHref(cms?.heroPrimaryCtaUrl) || '#programs';
  const heroSecondaryHref = safeHref(cms?.heroSecondaryCtaUrl) || '#courses';
  const heroDisplayImage = cms?.heroBannerImage || cms?.heroIllustrationUrl || '';
  const heroMobileImage = cms?.heroMobileImageUrl || heroDisplayImage;

  const orderedSectionBlocks: { id: string; order: number; element: React.ReactNode }[] = [
    {
      id: 'sec-promo',
      order: sectionOrder('sec-promo', 0),
      element:
        isSectionEnabled('sec-promo') && cms?.promoBanner?.enabled ? (
          <div key="sec-promo" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2">
            <div className="p-3.5 rounded-2xl bg-[#111111] dark:bg-neutral-900 text-white border border-[#FF9933]/40 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#FF9933]">
                {t(cms.promoBanner.textBn || cms.promoBanner.text, cms.promoBanner.text)}
              </span>
              {cms.promoBanner.linkUrl && safeHref(cms.promoBanner.linkUrl) && (
                <a
                  href={safeHref(cms.promoBanner.linkUrl) || '#programs'}
                  onClick={e => handleCmsLinkNavigation(e, safeHref(cms.promoBanner?.linkUrl))}
                  className="px-3 py-1 rounded-lg bg-[#FF9933] text-black font-extrabold shrink-0"
                >
                  {t('দেখুন', 'View')}
                </a>
              )}
            </div>
          </div>
        ) : null
    },
    {
      id: 'sec-hero',
      order: sectionOrder('sec-hero', 1),
      element: isSectionEnabled('sec-hero') ? (
        <section key="sec-hero" className="relative overflow-hidden pt-6 sm:pt-12 pb-10 sm:pb-16 border-b border-neutral-200 dark:border-neutral-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
                <p className="text-xs font-extrabold uppercase tracking-widest text-[#FF9933]">
                  {t(
                    cms?.heroBadgeBn || 'বাংলা মাধ্যমের জন্য বিশেষায়িত ফিজিক্স প্ল্যাটফর্ম',
                    cms?.heroBadge || 'Specialized Physics Learning Platform'
                  )}
                </p>

                <div className="space-y-2">
                  <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-[#111111] dark:text-white">
                    {brandFirst} <span className="text-[#FF9933]">{brandRest}</span>
                  </h1>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-neutral-800 dark:text-neutral-200">
                    {t(
                      cms?.heroHeadlineBn || effectiveSettings?.taglineBn || '“পদার্থবিজ্ঞান বোঝো, এগিয়ে চলো।”',
                      cms?.heroHeadline || effectiveSettings?.tagline || '“Understand Physics. Move Forward.”'
                    )}
                  </h2>
                </div>

                <p className="text-base sm:text-lg text-neutral-600 dark:text-neutral-300 max-w-2xl leading-relaxed mx-auto lg:mx-0">
                  {t(
                    cms?.heroSubheadlineBn ||
                      `বর্তমানে সক্রিয় ${activePrograms.length}টি একাডেমিক প্রোগ্রাম (${activePrograms.map(p => p.name).join(', ')}) — লাইভ ক্লাস, রেকর্ডেড লেকচার, অধ্যায়ভিত্তিক নোটস এবং অনলাইন মক টেস্ট সহ।`,
                    cms?.heroSubheadline ||
                      `Structured concept-first learning across ${activePrograms.length} active programs (${activePrograms.map(p => p.name).join(', ')}) with live classes, recorded lectures, study materials, and timed tests.`
                  )}
                </p>

                {(cms?.heroDescriptionBn || cms?.heroDescription) && (
                  <p className="text-sm text-neutral-500 dark:text-neutral-400 max-w-2xl leading-relaxed mx-auto lg:mx-0">
                    {t(cms.heroDescriptionBn || cms.heroDescription || '', cms.heroDescription || cms.heroDescriptionBn || '')}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-1">
                  <a
                    href={heroPrimaryHref}
                    onClick={e => handleCmsLinkNavigation(e, heroPrimaryHref)}
                    className="px-6 py-3.5 rounded-xl bg-[#FF9933] text-black font-extrabold text-sm hover:bg-[#ffaa55] transition-colors flex items-center gap-2"
                  >
                    <span>
                      {t(
                        cms?.heroPrimaryCtaTextBn || 'প্রোগ্রামসমূহ দেখুন',
                        cms?.heroPrimaryCtaText || 'Explore Programs'
                      )}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </a>

                  <a
                    href={heroSecondaryHref}
                    onClick={e => handleCmsLinkNavigation(e, heroSecondaryHref)}
                    className="px-6 py-3.5 rounded-xl bg-[#111111] dark:bg-neutral-800 text-white font-bold text-sm hover:bg-neutral-800 dark:hover:bg-neutral-700 transition-colors border border-neutral-800 dark:border-neutral-700"
                  >
                    <span>
                      {t(
                        cms?.heroSecondaryCtaTextBn || 'কোর্স ক্যাটালগ',
                        cms?.heroSecondaryCtaText || 'Browse Courses'
                      )}
                    </span>
                  </a>

                  {onOpenSearch && (
                    <button
                      type="button"
                      onClick={onOpenSearch}
                      className="px-4 py-3.5 rounded-xl bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 font-bold text-sm border border-neutral-300 dark:border-neutral-700 hover:border-[#FF9933] transition-colors flex items-center gap-1.5"
                    >
                      <Search className="w-4 h-4 text-[#FF9933]" />
                      <span>{t('খুঁজুন', 'Search')}</span>
                    </button>
                  )}

                  {!isAuthenticated ? (
                    <button
                      type="button"
                      onClick={onOpenAuth}
                      className="px-5 py-3.5 rounded-xl bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 font-bold text-sm border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors"
                    >
                      {t('স্টুডেন্ট লগইন', 'Student Login')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onOpenTools}
                      className="px-5 py-3.5 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-neutral-900 dark:text-orange-200 font-bold text-sm border border-orange-200 dark:border-orange-900 hover:bg-orange-100 dark:hover:bg-orange-950/70 transition-colors flex items-center gap-1.5"
                    >
                      <Zap className="w-4 h-4 text-[#FF9933]" />
                      <span>{t('ফিজিক্স টুলস', 'Physics Tools')}</span>
                    </button>
                  )}
                </div>

                <div className="pt-3 flex flex-wrap items-center justify-center lg:justify-start gap-6 text-xs text-neutral-600 dark:text-neutral-400 font-medium">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>{t('সহজ বাংলা ও ইংরেজি ব্যাখ্যা', 'Bilingual Bengali + English')}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>{t('টাইমড অনলাইন পরীক্ষা', 'Timed Online Assessments')}</span>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenMobileApp}
                    className="flex items-center gap-1.5 hover:text-[#FF9933] transition-colors"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>{t('মোবাইল অ্যাপ ও ওয়েব সিঙ্ক', 'Mobile App & Web Synced')}</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="bg-white dark:bg-neutral-900 rounded-3xl p-6 sm:p-7 border border-neutral-200 dark:border-neutral-800 shadow-xl">
                  <div className="flex items-center justify-between mb-4 text-xs">
                    <span className="font-extrabold uppercase tracking-wider text-red-600 dark:text-red-400">
                      {upcomingLive?.status === 'live'
                        ? t('এখন লাইভ চলছে', 'Live Session Active')
                        : t('আসন্ন লাইভ ক্লাস', 'Upcoming Live Session')}
                    </span>
                    <span className="font-mono font-bold text-[#FF9933]">
                      {upcomingLive?.subject || 'Physics'}
                    </span>
                  </div>

                  <div className="relative rounded-2xl overflow-hidden mb-4 border border-neutral-200 dark:border-neutral-800 h-48 bg-neutral-950">
                    {heroDisplayImage ? (
                      <picture>
                        {heroMobileImage && heroMobileImage !== heroDisplayImage && (
                          <source media="(max-width: 639px)" srcSet={heroMobileImage} />
                        )}
                        <img
                          src={heroDisplayImage}
                          alt={t(cms?.heroBannerAltBn || 'ফিজিক্স লাইভ লেকচার', cms?.heroBannerAlt || 'Physics Live Lecture')}
                          className="w-full h-48 object-cover"
                        />
                      </picture>
                    ) : (
                      <div
                        className="w-full h-48 flex items-center justify-center"
                        style={{
                          background:
                            'radial-gradient(circle at 75% 25%, rgba(255,153,51,0.34), transparent 55%), linear-gradient(135deg, #111111 0%, #1d1916 100%)'
                        }}
                      >
                        <Atom className="w-20 h-20 text-[#FF9933]/30" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent flex items-end p-4">
                      <div className="text-white">
                        <p className="text-[11px] font-bold text-[#FF9933] uppercase">
                          {upcomingLive?.chapterBn || upcomingLive?.chapter || t('ফিজিক্স সেশন', 'Physics Masterclass')}
                        </p>
                        <h3 className="text-sm font-bold">
                          {upcomingLive?.titleBn || upcomingLive?.title || t('নতুন ব্যাচে ভর্তি চলছে', 'Live Interactive Doubt Clearing')}
                        </h3>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs text-neutral-600 dark:text-neutral-300 mb-5">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-[#FF9933]" />
                        <span>
                          {upcomingLive?.scheduledAt
                            ? new Date(upcomingLive.scheduledAt).toLocaleString()
                            : t('নিয়মিত সাপ্তাহিক ক্লাস', 'Scheduled Weekly')}
                        </span>
                      </span>
                      <span className="font-semibold text-neutral-900 dark:text-white">
                        {upcomingLive?.teacherName || facultyList[0]?.name || 'Subrata Acharya, M.Sc.'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-mono tabular-nums">
                        <Clock className="w-4 h-4 text-[#FF9933]" />
                        <span>{upcomingLive?.durationMinutes || 90} {t('মিনিট', 'Mins')}</span>
                      </span>
                      <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                        {t('লাইভ ডাউট সলভ', 'Live Doubt Solving')}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => (publicCourses[0] ? onExploreCourse?.(publicCourses[0]) || onSelectCourse(publicCourses[0]) : onOpenAuth())}
                    className="w-full py-3 bg-[#FF9933] text-black font-extrabold text-xs rounded-xl hover:bg-[#ffaa55] transition-colors text-center"
                  >
                    {t('কোর্স ও সিলেবাস দেখুন', 'Explore Featured Course')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : null
    },
    {
      id: 'sec-stats',
      order: sectionOrder('sec-stats', 2),
      element: isSectionEnabled('sec-stats') ? (
        <section key="sec-stats" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#111111] text-white rounded-3xl p-7 sm:p-9 border border-neutral-800">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 text-center">
              <div>
                <p className="text-3xl sm:text-4xl font-black text-[#FF9933] tabular-nums">{activePrograms.length}</p>
                <p className="text-xs text-neutral-400 mt-1">{t('সক্রিয় একাডেমিক প্রোগ্রাম', 'Active Academic Programs')}</p>
              </div>
              <div>
                <p className="text-3xl sm:text-4xl font-black text-white tabular-nums">{publicCourses.length}</p>
                <p className="text-xs text-neutral-400 mt-1">{t('প্রকাশিত কোর্স ক্যাটালগ', 'Published Courses')}</p>
              </div>
              <div>
                <p className="text-3xl sm:text-4xl font-black text-[#FF9933] tabular-nums">
                  {totalCurriculumLessons + (recordedClasses?.length || 0)}
                </p>
                <p className="text-xs text-neutral-400 mt-1">{t('মোট লেকচার ও রেকর্ডিং', 'Structured Lessons & Recordings')}</p>
              </div>
              <div>
                <p className="text-3xl sm:text-4xl font-black text-white tabular-nums">{activeBatches.length}</p>
                <p className="text-xs text-neutral-400 mt-1">{t('চলমান ও আসন্ন ব্যাচ', 'Active Learning Batches')}</p>
              </div>
            </div>
          </div>
        </section>
      ) : null
    },
    {
      id: 'sec-programs',
      order: sectionOrder('sec-programs', 3),
      element: isSectionEnabled('sec-programs') ? (
        <section key="sec-programs" id="programs" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 scroll-mt-20">
          <div className="text-center max-w-3xl mx-auto space-y-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#FF9933]">
              {t('একাডেমিক প্রোগ্রামসমূহ', 'Academic Programs')}
            </span>
            <h2 className="text-3xl sm:text-4xl font-black text-[#111111] dark:text-white">
              {t('তোমার লক্ষ্য অনুযায়ী প্রোগ্রাম বেছে নাও', 'Choose Your Program')}
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
              {t(
                `বর্তমানে ${activePrograms.length}টি গতিশীল প্রোগ্রাম চালু রয়েছে — প্রতিটি প্রোগ্রামে রয়েছে সিলেবাস, লাইভ ক্লাস, রেকর্ডেড লেকচার ও মূল্যায়ন।`,
                `Explore ${activePrograms.length} dynamically configured academic tracks with structured syllabi, batches, and assessments.`
              )}
            </p>
          </div>

          {activePrograms.length === 0 ? (
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700 p-10 text-center text-xs text-neutral-500 dark:text-neutral-400">
              {t('কোনো সক্রিয় প্রোগ্রাম পাওয়া যায়নি।', 'No active public programs are published right now.')}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 items-stretch">
              {activePrograms.map(prog => {
                const matchedCourses = getProgramCourses(prog.id);
                const hasOpenCourse = matchedCourses.some(c => c.enrollmentOpen !== false);
                const IconComp = getProgramIcon(prog.icon);

                return (
                  <article
                    key={prog.id}
                    className="bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-800 hover:border-[#FF9933] shadow-xs hover:shadow-xl transition-all flex flex-col justify-between overflow-hidden group"
                  >
                    <div>
                      <div
                        onClick={() => handleProgramExplore(prog)}
                        className="relative h-40 overflow-hidden bg-neutral-900 cursor-pointer"
                      >
                        {(prog.imageUrl || prog.bannerUrl) ? (
                          <img
                            src={prog.imageUrl || prog.bannerUrl}
                            alt={prog.name}
                            className="w-full h-full object-cover opacity-90"
                          />
                        ) : (
                          <div
                            className="w-full h-full flex items-center justify-center"
                            style={{
                              background:
                                'radial-gradient(circle at 80% 20%, rgba(255,153,51,0.3), transparent 55%), linear-gradient(135deg, #111111 0%, #1c1917 100%)'
                            }}
                          >
                            <IconComp className="w-14 h-14 text-[#FF9933]/30" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
                        <div className="absolute top-3 left-3 right-3 flex items-center justify-between text-[11px] font-bold">
                          <span className="text-[#FF9933] uppercase">{prog.badge || prog.category}</span>
                          <span className="text-neutral-200 font-mono">{prog.duration || '12 Months'}</span>
                        </div>
                        <div className="absolute bottom-3 left-4 right-4 text-white">
                          <h3 className="text-xl font-black leading-tight group-hover:text-[#FF9933] transition-colors">
                            {prog.name}
                          </h3>
                          <p className="text-xs font-semibold text-neutral-300 mt-0.5">{prog.nameBn}</p>
                        </div>
                      </div>

                      <div className="p-5 space-y-3">
                        <p className="text-xs text-neutral-600 dark:text-neutral-400 line-clamp-2 leading-relaxed">
                          {t(prog.taglineBn || prog.descriptionBn || prog.description, prog.tagline || prog.description)}
                        </p>

                        <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200/80 dark:border-neutral-700 text-[10px] space-y-0.5">
                          <span className="font-bold text-[#FF9933] uppercase tracking-wider block text-[9px]">
                            {t('একাডেমিক হায়ারার্কি', 'Curriculum Structure')}
                          </span>
                          <p className="font-mono text-neutral-700 dark:text-neutral-300 truncate" title={prog.flowPath}>
                            {prog.flowPath || `${prog.name} → ${prog.subject || 'Physics'} → Courses → Chapters`}
                          </p>
                        </div>

                        <div className="flex items-center justify-between text-xs pt-1 border-t border-neutral-100 dark:border-neutral-800">
                          <span className="text-neutral-600 dark:text-neutral-300 font-semibold truncate">
                            {prog.subject || 'Physics'}
                          </span>
                          <span className="font-bold text-[#FF9933] font-mono tabular-nums shrink-0">
                            {matchedCourses.length} {t('কোর্স', matchedCourses.length === 1 ? 'Course' : 'Courses')}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="p-5 pt-3 border-t border-neutral-100 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-950/60 space-y-3">
                      <div className="flex items-baseline justify-between">
                        <div>
                          <span className="text-[11px] text-neutral-400 block font-medium">{t('প্রোগ্রাম ফি', 'Program Fee')}</span>
                          <span className="text-xl font-black text-[#111111] dark:text-white font-mono tabular-nums">
                            ₹{prog.basePrice ?? matchedCourses[0]?.price ?? 0}
                          </span>
                        </div>
                        <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                          {t('সম্পূর্ণ সেশন', 'Full Session')}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const openCourse = matchedCourses.find(c => c.enrollmentOpen !== false);
                            if (openCourse) onSelectCourse(openCourse);
                            else handleProgramExplore(prog);
                          }}
                          disabled={!hasOpenCourse && matchedCourses.length > 0}
                          className={`w-full py-2.5 px-3 font-black text-xs rounded-xl transition-colors flex items-center justify-center gap-1 ${
                            !hasOpenCourse && matchedCourses.length > 0
                              ? 'bg-neutral-200 dark:bg-neutral-800 text-neutral-500 cursor-not-allowed'
                              : 'bg-[#FF9933] hover:bg-[#ffaa55] text-black'
                          }`}
                        >
                          <span>
                            {!hasOpenCourse && matchedCourses.length > 0 ? t('ভর্তি বন্ধ', 'Closed') : t('এনরোল', 'Enroll')}
                          </span>
                          {(hasOpenCourse || matchedCourses.length === 0) && <ArrowRight className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleProgramExplore(prog)}
                          className="w-full py-2.5 px-2 bg-white dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 font-bold text-xs rounded-xl border border-neutral-300 dark:border-neutral-700 transition-colors flex items-center justify-center gap-1"
                        >
                          <span>{t('বিস্তারিত', 'Program Page')}</span>
                          <ArrowRight className="w-3 h-3 text-neutral-500 dark:text-neutral-400" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      ) : null
    },
    {
      id: 'sec-courses',
      order: sectionOrder('sec-courses', 4),
      element: isSectionEnabled('sec-courses') ? (
        <section key="sec-courses" id="courses" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 scroll-mt-20">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#FF9933]">
                {t('কোর্স ক্যাটালগ', 'Course Discovery')}
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-neutral-900 dark:text-white mt-1">
                {t('সকল প্রকাশিত কোর্স ও পাঠক্রম', 'Browse All Published Courses')}
              </h2>
              <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
                {t('সার্চ, প্রোগ্রাম ও মূল্য অনুযায়ী কোর্স ফিল্টার করুন এবং ফ্রি প্রিভিউ দেখুন', 'Search, filter by program or price tier, inspect syllabus chapters, and enroll')}
              </p>
            </div>

            {/* Search, Price Filter & Sort Bar */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={courseSearch}
                  onChange={e => setCourseSearch(e.target.value)}
                  placeholder={t('কোর্স বা শিক্ষক খুঁজুন...', 'Search courses or teacher...')}
                  className="pl-8 pr-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs text-neutral-900 dark:text-white focus:outline-none focus:border-[#FF9933] w-52"
                />
              </div>

              <select
                value={priceFilter}
                onChange={e => setPriceFilter(e.target.value as 'all' | 'free' | 'paid')}
                aria-label={t('মূল্য ফিল্টার', 'Filter by price')}
                className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-semibold text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-[#FF9933]"
              >
                <option value="all">{t('সকল মূল্য', 'All Prices')}</option>
                <option value="free">{t('বিনামূল্যে (Free)', 'Free Courses')}</option>
                <option value="paid">{t('পেইড কোর্স', 'Paid Courses')}</option>
              </select>

              <select
                value={courseSort}
                onChange={e => setCourseSort(e.target.value as 'order' | 'price_asc' | 'price_desc')}
                aria-label={t('ক্রম নির্ধারণ', 'Sort courses')}
                className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-semibold text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-[#FF9933]"
              >
                <option value="order">{t('সুপারিশকৃত', 'Recommended Order')}</option>
                <option value="price_asc">{t('ফি: কম থেকে বেশি', 'Price: Low to High')}</option>
                <option value="price_desc">{t('ফি: বেশি থেকে কম', 'Price: High to Low')}</option>
              </select>
            </div>
          </div>

          {/* Program Tabs */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedProgramId('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                selectedProgramId === 'all'
                  ? 'bg-[#111111] dark:bg-neutral-800 text-white border border-neutral-800 dark:border-neutral-700'
                  : 'bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border border-neutral-300 dark:border-neutral-700 hover:border-[#FF9933]'
              }`}
            >
              {t('সকল প্রোগ্রাম', 'All Programs')}
            </button>
            {activePrograms.map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedProgramId(p.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                  selectedProgramId === p.id
                    ? 'bg-[#FF9933] text-black'
                    : 'bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border border-neutral-300 dark:border-neutral-700 hover:border-[#FF9933]'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>

          {filteredCourses.length === 0 ? (
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700 p-10 text-center space-y-3">
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {t('নির্বাচিত ফিল্টারে কোনো কোর্স পাওয়া যায়নি।', 'No published courses match the selected filters.')}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedProgramId('all');
                  setPriceFilter('all');
                  setCourseSearch('');
                }}
                className="px-4 py-2 rounded-xl bg-[#FF9933] text-black text-xs font-bold"
              >
                {t('ফিল্টার রিসেট করুন', 'Clear Filters')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredCourses.map(course => {
                const parentProgram = programs.find(p => p.id === course.programId);
                const lessonCount =
                  course.totalLessons ||
                  (course.syllabus || []).reduce((acc, ch) => acc + (ch.lessons?.length || 0), 0);
                const previewCount = (course.syllabus || []).reduce(
                  (acc, ch) => acc + (ch.lessons || []).filter(l => l.isFreePreview).length,
                  0
                );
                const discountPct =
                  course.originalPrice > course.price && course.originalPrice > 0
                    ? Math.round(((course.originalPrice - course.price) / course.originalPrice) * 100)
                    : 0;
                const isClosed = course.enrollmentOpen === false;

                return (
                  <article
                    key={course.id}
                    className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden shadow-xs hover:shadow-xl hover:border-[#FF9933]/60 transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div
                        onClick={() => onExploreCourse?.(course)}
                        className="relative h-44 overflow-hidden cursor-pointer bg-neutral-900 group"
                      >
                        {(course.banner || course.thumbnail) ? (
                          <img
                            src={course.banner || course.thumbnail}
                            alt={course.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div
                            className="w-full h-full flex items-center justify-center"
                            style={{
                              background:
                                'radial-gradient(circle at 80% 25%, rgba(255,153,51,0.32), transparent 55%), linear-gradient(135deg, #111111 0%, #1e1b18 100%)'
                            }}
                          >
                            <Atom className="w-16 h-16 text-[#FF9933]/30" />
                          </div>
                        )}
                        <div className="absolute top-3 left-3 right-3 flex items-center justify-between text-[11px] font-bold">
                          <span className="bg-black/80 text-white px-2.5 py-1 rounded-lg">
                            {parentProgram ? parentProgram.name : 'PHYSICS FORWARD'}
                          </span>
                          <span className="bg-[#FF9933] text-black px-2 py-0.5 rounded font-mono">
                            {course.duration}
                          </span>
                        </div>
                      </div>

                      <div className="p-5 space-y-3">
                        <div className="flex items-center justify-between text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                          <span className="text-[#FF9933] uppercase">{course.subject || 'Physics'}</span>
                          <span className="font-mono tabular-nums">
                            {(course.syllabus || []).length} {t('অধ্যায়', 'Ch')} · {lessonCount} {t('লেকচার', 'Lessons')}
                            {previewCount > 0 ? ` · ${previewCount} ${t('ফ্রি', 'Free')}` : ''}
                          </span>
                        </div>

                        <h3
                          onClick={() => onExploreCourse?.(course)}
                          className="text-base font-bold text-neutral-900 dark:text-white line-clamp-2 cursor-pointer hover:text-[#FF9933] transition-colors"
                        >
                          {t(course.titleBn || course.title, course.title)}
                        </h3>

                        <p className="text-xs text-neutral-600 dark:text-neutral-400 line-clamp-2 leading-relaxed">
                          {t(
                            course.shortDescriptionBn || course.descriptionBn || course.description,
                            course.shortDescription || course.description
                          )}
                        </p>

                        {course.facultyName && (
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium">
                            {t('শিক্ষক:', 'Faculty:')}{' '}
                            <span className="text-neutral-800 dark:text-neutral-200 font-semibold">{course.facultyName}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="p-5 pt-3 border-t border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/60 flex items-center justify-between gap-2">
                      <div>
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-lg font-black text-neutral-900 dark:text-white font-mono tabular-nums">
                            {course.isFree || course.price === 0 ? t('বিনামূল্যে', 'FREE') : `₹${course.price}`}
                          </span>
                          {course.originalPrice > course.price && (
                            <span className="text-xs text-neutral-400 line-through font-mono tabular-nums">
                              ₹{course.originalPrice}
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold uppercase tracking-wider">
                          {discountPct > 0 ? `${discountPct}% OFF` : t('সম্পূর্ণ সেশন ফি', 'Complete Session')}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {onExploreCourse && (
                          <button
                            type="button"
                            onClick={() => onExploreCourse(course)}
                            className="px-3 py-2 font-bold text-xs rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 hover:border-[#FF9933] transition-colors whitespace-nowrap"
                          >
                            {t('সিলেবাস', 'Syllabus')}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => !isClosed && onSelectCourse(course)}
                          disabled={isClosed}
                          className={`px-3.5 py-2 font-bold text-xs rounded-xl transition-colors flex items-center gap-1 whitespace-nowrap ${
                            isClosed
                              ? 'bg-neutral-200 dark:bg-neutral-800 text-neutral-500 cursor-not-allowed'
                              : 'bg-[#FF9933] text-black hover:bg-[#ffaa55]'
                          }`}
                        >
                          <span>{isClosed ? t('ভর্তি বন্ধ', 'Closed') : t('এনরোল', 'Enroll')}</span>
                          {!isClosed && <ArrowRight className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      ) : null
    },
    {
      id: 'sec-batches',
      order: sectionOrder('sec-batches', 5),
      element:
        isSectionEnabled('sec-batches') && (activeBatches.length > 0 || upcomingPublicLive.length > 0) ? (
          <section key="sec-batches" id="batches" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 scroll-mt-20">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#FF9933]">
                  {t('ব্যাচ ও লাইভ সময়সূচী', 'Active Batches & Live Schedule')}
                </span>
                <h2 className="text-2xl sm:text-3xl font-black text-neutral-900 dark:text-white mt-1">
                  {t('চলমান ও আসন্ন ব্যাচসমূহ', 'Ongoing Batches & Upcoming Live Sessions')}
                </h2>
              </div>
              <span className="text-xs font-mono font-bold text-neutral-500 dark:text-neutral-400 tabular-nums">
                {activeBatches.length} {t('ব্যাচ', 'Batches')} · {upcomingPublicLive.length} {t('লাইভ সেশন', 'Upcoming Live')}
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {activeBatches.slice(0, 4).map(batch => {
                  const matchedCourse = publicCourses.find(c => c.id === batch.courseId || c.programId === batch.programId);
                  return (
                    <div
                      key={batch.id}
                      className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-bold">
                          <span className="text-[#FF9933] uppercase">{batch.status}</span>
                          <span className="font-mono text-neutral-500 dark:text-neutral-400 tabular-nums">
                            {batch.enrolledCount}/{batch.capacity}
                          </span>
                        </div>
                        <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                          {t(batch.nameBn || batch.name, batch.name)}
                        </h3>
                        <p className="text-xs text-neutral-600 dark:text-neutral-400">
                          {t(batch.scheduleBn || batch.schedule, batch.schedule)}
                          {batch.classTiming ? ` · ${batch.classTiming}` : ''}
                        </p>
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                          {t('শিক্ষক:', 'Faculty:')} <span className="font-semibold text-neutral-800 dark:text-neutral-200">{batch.teacherName}</span>
                        </p>
                      </div>

                      {matchedCourse && (
                        <button
                          type="button"
                          onClick={() => (onSelectBatch ? onSelectBatch(matchedCourse, batch.id) : onSelectCourse(matchedCourse))}
                          className="w-full py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-[#FF9933] hover:text-black text-neutral-900 dark:text-white font-bold text-xs transition-colors"
                        >
                          {t('ব্যাচে ভর্তি হোন', 'Join Batch')}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="lg:col-span-5 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
                <h3 className="text-sm font-black text-neutral-900 dark:text-white flex items-center gap-2">
                  <Video className="w-4 h-4 text-[#FF9933]" />
                  <span>{t('আসন্ন লাইভ ক্লাস রুটিন', 'Upcoming Live Timetable')}</span>
                </h3>
                {upcomingPublicLive.length === 0 ? (
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    {t('পরবর্তী লাইভ ক্লাস সময়সূচী শীঘ্রই আপডেট হবে।', 'Live timetable updates automatically once teachers schedule sessions.')}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {upcomingPublicLive.map(lc => (
                      <div
                        key={lc.id}
                        className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-neutral-900 dark:text-white truncate">
                            {t(lc.titleBn || lc.title, lc.title)}
                          </span>
                          <span className="text-[11px] font-mono font-bold text-[#FF9933] uppercase shrink-0">
                            {lc.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                          {lc.teacherName} · {new Date(lc.scheduledAt).toLocaleString()} · {lc.durationMinutes}m
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        ) : null
    },
    {
      id: 'sec-why',
      order: sectionOrder('sec-why', 6),
      element: isSectionEnabled('sec-why') ? (
        <section key="sec-why" className="bg-neutral-100/70 dark:bg-neutral-900/50 py-14 border-y border-neutral-200 dark:border-neutral-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#FF9933]">
                {t('কেন ফিজিক্স ফরওয়ার্ড?', 'Why PHYSICS FORWARD?')}
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-neutral-900 dark:text-white">
                {t('ধারাবাহিক ও বিজ্ঞানসম্মত শিক্ষণ পদ্ধতি', 'Structured Conceptual Mastery')}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {whyItems.map((item, idx) => {
                const IconEl =
                  item.icon === 'video' ? Video : item.icon === 'filecheck' ? FileCheck : item.icon === 'bookopen' ? BookOpen : Atom;
                const badgeStyles = [
                  'bg-orange-100 dark:bg-orange-950/60 text-[#FF9933]',
                  'bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400',
                  'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400',
                  'bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400'
                ][idx % 4];
                return (
                  <div
                    key={item.id || idx}
                    className="bg-white dark:bg-neutral-900 p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs space-y-3"
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${badgeStyles}`}>
                      <IconEl className="w-6 h-6" />
                    </div>
                    <h3 className="text-base font-bold text-neutral-900 dark:text-white">
                      {t(item.titleBn || item.title, item.title)}
                    </h3>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                      {t(item.descBn || item.desc, item.desc)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      ) : null
    },
    {
      id: 'sec-about',
      order: sectionOrder('sec-about', 7),
      element: isSectionEnabled('sec-about') ? (
        <section key="sec-about" id="about" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-20 space-y-8">
          <div className="bg-white dark:bg-neutral-900 rounded-3xl p-7 sm:p-10 border border-neutral-200 dark:border-neutral-800 shadow-sm space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-neutral-100 dark:border-neutral-800 pb-6">
              <div className="space-y-2 max-w-2xl">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#FF9933] flex items-center gap-1.5">
                  <Users className="w-4 h-4" />
                  <span>{t(cms?.aboutTitleBn || 'আমাদের অভিজ্ঞ শিক্ষকমণ্ডলী', cms?.aboutTitle || 'Meet Our Expert Faculty')}</span>
                </span>
                <h2 className="text-2xl sm:text-3xl font-black text-neutral-900 dark:text-white">
                  {t('মেন্টর ও ফিজিক্স ফ্যাকাল্টি দল', 'Faculty & Mentorship Team')}
                </h2>
                <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                  {cms?.aboutText ||
                    t(
                      '“পদার্থবিজ্ঞান মুখস্থ করার বিষয় নয়; এটি প্রকৃতির নিয়মকে বোঝার আনন্দ। নিয়মিত অধ্যায়ভিত্তিক অনুশীলন ও ব্যক্তিগত গাইডেন্সের মাধ্যমে শিক্ষার্থীদের আত্মবিশ্বাসী করে তোলাই আমাদের লক্ষ্য।”',
                      '“Physics is not meant to be memorized; it is the joy of discovering how nature operates. Through structured problem-solving and direct mentorship, conceptual mastery becomes natural.”'
                    )}
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-neutral-500 dark:text-neutral-400 shrink-0 tabular-nums">
                {facultyList.length} {t('জন শিক্ষক', 'Active Mentors')}
              </span>
            </div>

            {facultyList.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {facultyList.map(member => (
                  <div
                    key={member.id}
                    className="p-5 rounded-2xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-700 space-y-3"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-14 h-14 rounded-2xl bg-[#111111] text-[#FF9933] font-black text-lg flex items-center justify-center shrink-0 overflow-hidden border border-[#FF9933]/30">
                        {member.avatar ? (
                          <img src={member.avatar} alt={member.name} className="w-full h-full object-cover" />
                        ) : (
                          member.name
                            .split(' ')
                            .map(n => n[0])
                            .slice(0, 2)
                            .join('')
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-neutral-900 dark:text-white truncate">{member.name}</h3>
                        <p className="text-xs font-semibold text-[#FF9933] truncate">
                          {member.qualification || member.roleTitle || 'Physics Faculty'}
                        </p>
                        {member.experience && (
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">{member.experience}</p>
                        )}
                      </div>
                    </div>

                    {(member.bio || member.bioBn) && (
                      <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed line-clamp-3">
                        {t(member.bioBn || member.bio || '', member.bio || member.bioBn || '')}
                      </p>
                    )}

                    <div className="pt-2 border-t border-neutral-200/70 dark:border-neutral-700 text-[11px] text-neutral-500 dark:text-neutral-400 flex items-center justify-between gap-2">
                      <span className="truncate font-semibold text-neutral-800 dark:text-neutral-200">
                        {(member.assignedSubjectNames || ['Physics']).join(', ')}
                      </span>
                      {member.teachingSchedule && <span className="shrink-0">{member.teachingSchedule}</span>}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div className="bg-neutral-50 dark:bg-neutral-800 p-4 rounded-xl border border-neutral-200 dark:border-neutral-700">
                  <p className="font-bold text-neutral-900 dark:text-white">{t('অধ্যায়ভিত্তিক ডাউট সমাধান', 'Chapterwise Doubt Support')}</p>
                  <p className="text-neutral-500 dark:text-neutral-400 mt-1">{t('লাইভ ক্লাস ও কমিউনিটিতে', 'Interactive Q&A with mentors')}</p>
                </div>
                <div className="bg-neutral-50 dark:bg-neutral-800 p-4 rounded-xl border border-neutral-200 dark:border-neutral-700">
                  <p className="font-bold text-neutral-900 dark:text-white">{t('গাণিতিক স্পেশাল ক্লাস', 'Numerical Masterclasses')}</p>
                  <p className="text-neutral-500 dark:text-neutral-400 mt-1">{t('শর্টকাট ও বোর্ড-স্তরের সমাধান', 'Exam-focused numerical drills')}</p>
                </div>
                <div className="bg-neutral-50 dark:bg-neutral-800 p-4 rounded-xl border border-neutral-200 dark:border-neutral-700">
                  <p className="font-bold text-neutral-900 dark:text-white">{t('যাচাইকৃত নোটস', 'Verified Study Notes')}</p>
                  <p className="text-neutral-500 dark:text-neutral-400 mt-1">{t('বাংলা ও ইংরেজি প্রিন্ট-রেডি', 'Print-ready chapter handouts')}</p>
                </div>
              </div>
            )}

            {/* About Section Social Strip */}
            {(() => {
              const aboutChannels = (
                effectiveSettings?.socialChannels && effectiveSettings.socialChannels.length > 0
                  ? effectiveSettings.socialChannels
                  : OFFICIAL_SOCIAL_CHANNELS
              )
                .filter(c => c.enabled !== false && c.placements?.aboutPage !== false)
                .sort((a, b) => (a.order || 99) - (b.order || 99));

              if (aboutChannels.length === 0) return null;

              return (
                <div className="pt-6 border-t border-neutral-100 dark:border-neutral-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                      {t(`ফলো করুন ${brandName}`, `Follow ${brandName}`)}
                    </h3>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      {t('আমাদের অফিসিয়াল সোশ্যাল মিডিয়া ও কমিউনিটি প্ল্যাটফর্মে যুক্ত হোন', 'Stay updated via our official YouTube, WhatsApp, Telegram & social handles')}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {aboutChannels.map(ch => {
                      const cleanUrl = safeHref(ch.url);
                      if (!cleanUrl) return null;
                      return (
                        <a
                          key={ch.id}
                          href={cleanUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-800 hover:bg-orange-50 dark:hover:bg-neutral-700 border border-neutral-200 dark:border-neutral-700 hover:border-[#FF9933]/50 text-xs font-bold text-neutral-800 dark:text-neutral-100 transition-colors"
                        >
                          <SocialPlatformIcon platformId={ch.id} size={18} />
                          <span>{ch.platform}</span>
                          <ExternalLink className="w-3 h-3 text-neutral-400" />
                        </a>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>
        </section>
      ) : null
    },
    {
      id: 'sec-resources',
      order: sectionOrder('sec-resources', 8),
      element:
        publicResources.length > 0 || publicAnnouncements.length > 0 ? (
          <section key="sec-resources" id="resources" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 scroll-mt-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-black text-neutral-900 dark:text-white">
                      {t('উন্মুক্ত ফর্মুলা শিট ও নমুনা নোটস', 'Public Study Resources & Formula Sheets')}
                    </h3>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      {t('সবার জন্য উন্মুক্ত ফ্রি ফর্মুলা ও নমুনা পিডিএফ', 'Open-access reference PDFs and solved notes')}
                    </p>
                  </div>
                  {resourceToast && (
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{resourceToast}</span>
                  )}
                </div>

                {publicResources.length === 0 ? (
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    {t('সম্পূর্ণ মেটেরিয়াল অ্যাক্সেস করতে স্টুডেন্ট পোর্টালে লগইন করুন।', 'Sign in to access full course materials inside the Student Portal.')}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {publicResources.map(mat => (
                      <div
                        key={mat.id}
                        className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 text-xs space-y-0.5">
                          <span className="text-[10px] font-bold uppercase text-[#FF9933] block">
                            {mat.subject} · {mat.fileSize}
                          </span>
                          <p className="font-bold text-neutral-900 dark:text-white truncate">
                            {t(mat.titleBn || mat.title, mat.title)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await api.downloadMaterial(mat.id, `${mat.title || mat.id}.pdf`);
                              setResourceToast(t('ডাউনলোড শুরু হয়েছে', 'Downloaded'));
                              setTimeout(() => setResourceToast(null), 2500);
                            } catch {
                              setResourceToast(t('ডাউনলোড ব্যর্থ হয়েছে', 'Download failed'));
                            }
                          }}
                          className="p-2 rounded-lg bg-[#FF9933] text-black hover:bg-[#ffaa55] shrink-0"
                          title={t('ডাউনলোড করুন', 'Download PDF')}
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4">
                <h3 className="text-lg font-black text-neutral-900 dark:text-white flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#FF9933]" />
                  <span>{t('সাম্প্রতিক ঘোষণা ও বিজ্ঞপ্তি', 'Latest Announcements')}</span>
                </h3>
                {publicAnnouncements.length === 0 ? (
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    {t('কোনো নতুন পাবলিক নোটিশ নেই।', 'No public announcements posted yet.')}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {publicAnnouncements.map(ann => (
                      <div
                        key={ann.id}
                        className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-neutral-900 dark:text-white">
                            {t(ann.titleBn || ann.title, ann.title)}
                          </span>
                          <span className="text-[10px] font-mono text-neutral-500 dark:text-neutral-400 shrink-0">
                            {new Date(ann.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-neutral-600 dark:text-neutral-300 leading-relaxed">
                          {t(ann.messageBn || ann.message, ann.message)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        ) : null
    },
    {
      id: 'sec-testimonials',
      order: sectionOrder('sec-testimonials', 9),
      element:
        isSectionEnabled('sec-testimonials') && publishedTestimonials.length > 0 ? (
          <section key="sec-testimonials" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#FF9933]">
                {t('শিক্ষার্থী ও অভিভাবকদের মতামত', 'Student & Parent Testimonials')}
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-neutral-900 dark:text-white">
                {t('ফিজিক্স ফরওয়ার্ডের সাথে সাফল্যের গল্প', 'Real Stories of Progress')}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {publishedTestimonials.map((tm, idx) => (
                <div
                  key={tm.id || idx}
                  className="bg-white dark:bg-neutral-900 p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-xs space-y-4"
                >
                  <div className="flex items-center gap-1 text-amber-400">★★★★★</div>
                  <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed italic">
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
        ) : null
    },
    {
      id: 'sec-faq',
      order: sectionOrder('sec-faq', 10),
      element:
        isSectionEnabled('sec-faq') && faqs.length > 0 ? (
          <section key="sec-faq" className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="text-center space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#FF9933]">
                {t('সাধারণ জিজ্ঞাসা', 'Frequently Asked Questions')}
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-neutral-900 dark:text-white">
                {t('প্রয়োজনীয় তথ্যাবলী ও প্রশ্নোত্তর', 'Answers to Your Questions')}
              </h2>
            </div>

            <div className="space-y-3">
              {faqs.map((item, idx) => (
                <div
                  key={idx}
                  className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 overflow-hidden shadow-xs"
                >
                  <button
                    type="button"
                    aria-expanded={openFaq === idx}
                    aria-controls={`faq-panel-${idx}`}
                    onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                    className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-4 font-bold text-sm text-neutral-900 dark:text-white"
                  >
                    <span>{t(item.qBn, item.qEn)}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-neutral-500 dark:text-neutral-400 transition-transform ${
                        openFaq === idx ? 'rotate-180 text-[#FF9933]' : ''
                      }`}
                    />
                  </button>
                  {openFaq === idx && (
                    <div
                      id={`faq-panel-${idx}`}
                      className="p-4 sm:p-5 pt-3 text-xs sm:text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed border-t border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/60"
                    >
                      {t(item.aBn, item.aEn)}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        ) : null
    },
    {
      id: 'sec-app-promo',
      order: sectionOrder('sec-app-promo', 11),
      element:
        isSectionEnabled('sec-app-promo') && cms?.appPromo?.enabled !== false ? (
          <section key="sec-app-promo" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="bg-[#111111] text-white rounded-3xl p-7 sm:p-10 border border-neutral-800 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <p className="text-xs font-extrabold uppercase tracking-widest text-[#FF9933]">
                  {t(cms?.appPromo?.badgeBn || 'মোবাইল ও ওয়েব সিঙ্ক', cms?.appPromo?.badge || 'Unified Learning Experience')}
                </p>
                <h2 className="text-2xl sm:text-3xl font-black text-white">
                  {t(
                    cms?.appPromo?.titleBn || 'মোবাইল অ্যাপেও একই অ্যাকাউন্টে শিখুন',
                    cms?.appPromo?.title || 'Learn Seamlessly on the Student Mobile App'
                  )}
                </h2>
                <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed">
                  {t(
                    cms?.appPromo?.descriptionBn ||
                      'লাইভ ক্লাস, রেকর্ডেড লেকচার, প্র্যাকটিস প্রশ্ন ও ফিজিক্স টুলকিট মোবাইল অ্যাপ এবং ওয়েবসাইট উভয় জায়গায় রিয়েল-টাইমে সিঙ্ক থাকে।',
                    cms?.appPromo?.description ||
                      'Access your enrolled courses, live classes, recordings, timed exams, and Physics Toolkit synced seamlessly across web and mobile.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenMobileApp}
                className="px-6 py-3.5 rounded-xl bg-[#FF9933] hover:bg-[#ffaa55] text-black font-black text-xs inline-flex items-center gap-2 shrink-0 min-h-[44px]"
              >
                <span>
                  {t(cms?.appPromo?.ctaTextBn || 'মোবাইল অ্যাপ খুলুন', cms?.appPromo?.ctaText || 'Open Student Mobile App')}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        ) : null
    },
    {
      id: 'sec-contact',
      order: sectionOrder('sec-contact', 11),
      element: isSectionEnabled('sec-contact') ? (
        <section key="sec-contact" id="contact" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-20">
          <div className="bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-800 shadow-xl overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-5 bg-neutral-900 dark:bg-black text-white p-8 sm:p-10 space-y-8 flex flex-col justify-between">
                <div className="space-y-3">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#FF9933] block">
                    {brandName}
                  </span>
                  <h3 className="text-2xl font-black text-white">{t('সরাসরি যোগাযোগ করুন', 'Contact Us Directly')}</h3>
                  <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed">
                    {t(
                      'ভর্তি সংক্রান্ত কোনো প্রশ্ন বা সিলেবাস পরামর্শের জন্য যোগাযোগ করুন।',
                      'Reach out for admission guidance, batch timing, or academic counseling.'
                    )}
                  </p>
                </div>

                <div className="space-y-4 text-xs sm:text-sm">
                  <div className="flex items-start gap-3">
                    <MapPin className="w-5 h-5 text-[#FF9933] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-white">{contactAddress}</p>
                      <p className="text-neutral-400">Physics Learning Center</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Phone className="w-5 h-5 text-[#FF9933] shrink-0" />
                    <a href={`tel:${officialPhone}`} className="hover:text-[#FF9933] font-bold text-white transition-colors">
                      {officialPhone}
                    </a>
                  </div>
                  <div className="flex items-center gap-3">
                    <Mail className="w-5 h-5 text-[#FF9933] shrink-0" />
                    <a href={`mailto:${officialEmail}`} className="hover:text-[#FF9933] text-neutral-300 break-all transition-colors">
                      {officialEmail}
                    </a>
                  </div>
                </div>

                {(() => {
                  const contactChannels = (
                    effectiveSettings?.socialChannels && effectiveSettings.socialChannels.length > 0
                      ? effectiveSettings.socialChannels
                      : OFFICIAL_SOCIAL_CHANNELS
                  )
                    .filter(c => c.enabled !== false && c.placements?.contactPage !== false)
                    .sort((a, b) => (a.order || 99) - (b.order || 99));

                  if (contactChannels.length === 0) return null;

                  return (
                    <div className="pt-4 border-t border-neutral-800 space-y-2.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#FF9933]">
                        {t('আমাদের সাথে যুক্ত হোন', 'Connect With Us')}
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        {contactChannels.map(ch => {
                          const cleanUrl = safeHref(ch.url);
                          if (!cleanUrl) return null;
                          return (
                            <a
                              key={ch.id}
                              href={cleanUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-neutral-800/80 hover:bg-neutral-800 border border-neutral-700 hover:border-[#FF9933]/50 text-xs text-neutral-200 hover:text-white transition-colors"
                            >
                              <SocialPlatformIcon platformId={ch.id} size={18} />
                              <span className="font-semibold truncate flex-1">{ch.platform}</span>
                              <ExternalLink className="w-3 h-3 text-neutral-400 shrink-0" />
                            </a>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                <div className="pt-4 border-t border-neutral-800 text-[11px] text-neutral-400">
                  {t('অফিস সময়: সকাল ৯:০০ - রাত ৮:০০ (সোম - শনি)', 'Office Hours: 9:00 AM - 8:00 PM (Mon - Sat)')}
                </div>
              </div>

              <div className="lg:col-span-7 p-8 sm:p-10">
                <h3 className="text-xl font-bold text-neutral-900 dark:text-white mb-2">
                  {t('ভর্তি ও কোর্সের তথ্য ফর্ম', 'Send Admission Enquiry')}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-6">
                  {t('ফর্ম পূরণ করলে আমাদের একাডেমিক টিম শীঘ্রই যোগাযোগ করবে।', 'Submit your query and our faculty team will respond shortly.')}
                </p>

                {contactSuccess ? (
                  <div className="p-6 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-2xl text-center space-y-3">
                    <div className="w-12 h-12 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <h4 className="text-base font-bold text-emerald-900 dark:text-emerald-200">
                      {t('ধন্যবাদ! তোমার বার্তাটি গৃহীত হয়েছে।', 'Thank you! Your enquiry has been received.')}
                    </h4>
                    <button
                      type="button"
                      onClick={() => setContactSuccess(false)}
                      className="text-xs font-bold text-[#FF9933] underline"
                    >
                      {t('আরেকটি অনুসন্ধান জমা দিন', 'Submit another enquiry')}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleContactSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                          {t('নাম *', 'Full Name *')}
                        </label>
                        <input
                          type="text"
                          required
                          value={contactName}
                          onChange={e => setContactName(e.target.value)}
                          placeholder="Rahul Das"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:border-[#FF9933]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                          {t('ফোন নম্বর *', 'Phone Number *')}
                        </label>
                        <input
                          type="tel"
                          required
                          value={contactPhone}
                          onChange={e => setContactPhone(e.target.value)}
                          placeholder={officialPhone}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:border-[#FF9933]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                          {t('ইমেল', 'Email (Optional)')}
                        </label>
                        <input
                          type="email"
                          value={contactEmail}
                          onChange={e => setContactEmail(e.target.value)}
                          placeholder="student@example.com"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:border-[#FF9933]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                          {t('প্রোগ্রাম / শ্রেণী', 'Program / Subject')}
                        </label>
                        <select
                          value={contactSubject}
                          onChange={e => setContactSubject(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 text-sm bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-none focus:border-[#FF9933]"
                        >
                          <option value="">{t('প্রোগ্রাম নির্বাচন করুন...', 'Select Program / Course...')}</option>
                          {activePrograms.map(p => (
                            <option key={p.id} value={`${p.name} (${p.subject || 'Physics'})`}>
                              {p.name} ({p.subject || 'Physics'})
                            </option>
                          ))}
                          <option value="General Query">General Query</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                        {t('তোমার বার্তা বা জিজ্ঞাসা *', 'Your Message *')}
                      </label>
                      <textarea
                        required
                        rows={3}
                        value={contactMessage}
                        onChange={e => setContactMessage(e.target.value)}
                        placeholder={t('ব্যাচ টাইমিং বা পরীক্ষার প্রস্তুতি সম্পর্কে জানতে চাই...', 'Tell us what you want to know about our batches...')}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:border-[#FF9933]"
                      />
                    </div>

                    {contactError && (
                      <p className="text-xs font-bold text-red-600 dark:text-red-400">{contactError}</p>
                    )}

                    <button
                      type="submit"
                      disabled={contactSubmitting}
                      className="w-full py-3 bg-[#FF9933] text-black font-extrabold text-sm rounded-xl hover:bg-[#ffaa55] transition-colors disabled:opacity-50"
                    >
                      {contactSubmitting ? t('পাঠানো হচ্ছে...', 'Sending...') : t('বার্তা জমা দিন', 'Submit Enquiry')}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </section>
      ) : null
    },
    {
      id: 'sec-social',
      order: sectionOrder('sec-social', 13),
      element: isSectionEnabled('sec-social') ? (
        <WebsiteSocialSection key="sec-social" channels={effectiveSettings?.socialChannels} />
      ) : null
    }
  ];

  orderedSectionBlocks.sort((a, b) => a.order - b.order);

  return (
    <div className="space-y-14 sm:space-y-20">
      {pinnedBannerAnnouncement && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2">
          <div
            className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
              pinnedBannerAnnouncement.isEmergency
                ? 'bg-red-950 text-white border-red-500/60'
                : 'bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-100 border-[#FF9933]/50'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`px-2 py-0.5 rounded font-black uppercase text-[10px] shrink-0 ${
                  pinnedBannerAnnouncement.isEmergency
                    ? 'bg-red-600 text-white'
                    : 'bg-[#FF9933] text-black'
                }`}
              >
                {pinnedBannerAnnouncement.isEmergency ? t('জরুরি', 'Emergency') : t('গুরুত্বপূর্ণ', 'Notice')}
              </span>
              <div className="min-w-0">
                <span className="font-extrabold mr-1.5">
                  {t(pinnedBannerAnnouncement.titleBn || pinnedBannerAnnouncement.title, pinnedBannerAnnouncement.title)}:
                </span>
                <span className="opacity-90">
                  {t(pinnedBannerAnnouncement.messageBn || pinnedBannerAnnouncement.message, pinnedBannerAnnouncement.message)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {orderedSectionBlocks.map(block => block.element)}
    </div>
  );
};
