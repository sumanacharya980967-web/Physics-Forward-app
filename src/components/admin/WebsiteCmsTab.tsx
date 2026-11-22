import React, { useState, useEffect } from 'react';
import { WebsiteCmsConfig } from '../../types';
import { api } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import {
  Globe,
  Save,
  CheckCircle2,
  RefreshCw,
  Layout,
  HelpCircle,
  MessageSquare,
  Shield,
  Eye,
  Sparkles,
  Plus,
  Trash2,
  Edit2,
  ArrowUp,
  ArrowDown,
  GripVertical,
  Upload,
  FileText,
  Archive,
  Send,
  CalendarClock,
  X
} from 'lucide-react';

type CmsSubTab = 'hero' | 'about' | 'social_proof' | 'layout_legal' | 'contact_seo';

const DEFAULT_WEBSITE_SECTIONS = [
  { id: 'sec-promo', name: 'Top Promotional Banner', enabled: true, order: 1 },
  { id: 'sec-hero', name: 'Hero Banner & Primary CTA', enabled: true, order: 2 },
  { id: 'sec-programs', name: 'Choose Your Program Grid', enabled: true, order: 3 },
  { id: 'sec-why', name: 'Why Choose PHYSICS FORWARD', enabled: true, order: 4 },
  { id: 'sec-faculty', name: 'Faculty & Mentors Showcase', enabled: true, order: 5 },
  { id: 'sec-testimonials', name: 'Student Results & Testimonials', enabled: true, order: 6 },
  { id: 'sec-faq', name: 'Frequently Asked Questions', enabled: true, order: 7 },
  { id: 'sec-contact', name: 'Official Contact & Contai Center', enabled: true, order: 8 }
];

export const WebsiteCmsTab: React.FC = () => {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<CmsSubTab>('hero');
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  // Workflow Status
  const [publishStatus, setPublishStatus] = useState<'draft' | 'published' | 'archived'>('published');
  const [scheduledAt, setScheduledAt] = useState('');

  // Hero & Promo Banner
  const [heroHeadline, setHeroHeadline] = useState('');
  const [heroHeadlineBn, setHeroHeadlineBn] = useState('');
  const [heroSubheadline, setHeroSubheadline] = useState('');
  const [heroSubheadlineBn, setHeroSubheadlineBn] = useState('');
  const [heroBadge, setHeroBadge] = useState('');
  const [heroBadgeBn, setHeroBadgeBn] = useState('');
  const [heroBannerImage, setHeroBannerImage] = useState('');
  const [promoEnabled, setPromoEnabled] = useState(false);
  const [promoText, setPromoText] = useState('');
  const [promoTextBn, setPromoTextBn] = useState('');
  const [promoLinkUrl, setPromoLinkUrl] = useState('');

  // About & Why Choose Us
  const [aboutTitle, setAboutTitle] = useState('');
  const [aboutTitleBn, setAboutTitleBn] = useState('');
  const [aboutText, setAboutText] = useState('');
  const [aboutTextBn, setAboutTextBn] = useState('');
  const [whyChooseUs, setWhyChooseUs] = useState<
    { id: string; title: string; titleBn: string; desc: string; descBn: string; icon: string }[]
  >([]);
  const [newWhyTitle, setNewWhyTitle] = useState('');
  const [newWhyTitleBn, setNewWhyTitleBn] = useState('');
  const [newWhyDesc, setNewWhyDesc] = useState('');
  const [newWhyDescBn, setNewWhyDescBn] = useState('');
  const [newWhyIcon, setNewWhyIcon] = useState('Atom');
  const [editingWhyId, setEditingWhyId] = useState<string | null>(null);

  // Testimonials & FAQs
  const [testimonials, setTestimonials] = useState<
    { id: string; name: string; exam: string; score: string; text: string; textBn: string; avatar?: string }[]
  >([]);
  const [tName, setTName] = useState('');
  const [tExam, setTExam] = useState('');
  const [tScore, setTScore] = useState('');
  const [tText, setTText] = useState('');
  const [tTextBn, setTTextBn] = useState('');
  const [editingTestiId, setEditingTestiId] = useState<string | null>(null);

  const [faqs, setFaqs] = useState<
    { id: string; question: string; questionBn: string; answer: string; answerBn: string }[]
  >([]);
  const [faqQ, setFaqQ] = useState('');
  const [faqQBn, setFaqQBn] = useState('');
  const [faqA, setFaqA] = useState('');
  const [faqABn, setFaqABn] = useState('');
  const [editingFaqId, setEditingFaqId] = useState<string | null>(null);

  // Sections Order & Legal Pages
  const [sections, setSections] = useState(DEFAULT_WEBSITE_SECTIONS);
  const [draggedSectionId, setDraggedSectionId] = useState<string | null>(null);
  const [privacyPolicy, setPrivacyPolicy] = useState('');
  const [termsOfService, setTermsOfService] = useState('');
  const [refundPolicy, setRefundPolicy] = useState('');

  // Contact & SEO
  const [seoTitle, setSeoTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [ogImageUrl, setOgImageUrl] = useState('');
  const [contactPhone, setContactPhone] = useState('8972263462');
  const [contactEmail, setContactEmail] = useState('suman.acharya.980967@outlook.com');
  const [contactAddress, setContactAddress] = useState('Contai, Purba Medinipur, West Bengal, India');

  useEffect(() => {
    loadSettings();
  }, []);

  const notifySaved = (msg: string) => {
    setErrorMsg(null);
    setSavedSuccess(msg);
    setTimeout(() => setSavedSuccess(null), 4000);
  };

  const loadSettings = async () => {
    try {
      setLoading(true);
      const s = await api.getSettings();
      if (s) {
        setContactPhone(s.contactPhone || '8972263462');
        setContactEmail(s.contactEmail || 'suman.acharya.980967@outlook.com');
        setContactAddress(s.contactAddress || 'Contai, Purba Medinipur, West Bengal, India');

        const cms = s.websiteCms;
        if (cms) {
          setPublishStatus(cms.publishStatus || 'published');
          setScheduledAt(cms.scheduledAt || '');
          setHeroHeadline(cms.heroHeadline || '');
          setHeroHeadlineBn(cms.heroHeadlineBn || '');
          setHeroSubheadline(cms.heroSubheadline || '');
          setHeroSubheadlineBn(cms.heroSubheadlineBn || '');
          setHeroBadge(cms.heroBadge || '');
          setHeroBadgeBn(cms.heroBadgeBn || '');
          setHeroBannerImage(cms.heroBannerImage || '');
          setPromoEnabled(Boolean(cms.promoBanner?.enabled));
          setPromoText(cms.promoBanner?.text || '');
          setPromoTextBn(cms.promoBanner?.textBn || '');
          setPromoLinkUrl(cms.promoBanner?.linkUrl || '');
          setAboutTitle(cms.aboutTitle || '');
          setAboutTitleBn(cms.aboutTitleBn || '');
          setAboutText(cms.aboutText || '');
          setAboutTextBn(cms.aboutTextBn || '');
          setWhyChooseUs(Array.isArray(cms.whyChooseUs) ? cms.whyChooseUs : []);
          setTestimonials(Array.isArray(cms.testimonials) ? cms.testimonials : []);
          setFaqs(Array.isArray(cms.faqs) ? cms.faqs : []);
          setSections(
            cms.sections && cms.sections.length > 0
              ? [...cms.sections].sort((a, b) => a.order - b.order)
              : DEFAULT_WEBSITE_SECTIONS
          );
          setPrivacyPolicy(cms.legalPages?.privacyPolicy || '');
          setTermsOfService(cms.legalPages?.termsOfService || '');
          setRefundPolicy(cms.legalPages?.refundPolicy || '');
          setSeoTitle(cms.seoTitle || '');
          setMetaDescription(cms.metaDescription || '');
          setOgImageUrl(cms.ogImageUrl || '');
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleHeroImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingImage(true);
      const res = await api.uploadFile(file);
      if (res?.asset?.url) {
        setHeroBannerImage(res.asset.url);
        notifySaved(t('ব্যানার ইমেজ আপলোড হয়েছে!', 'Hero banner image uploaded!'));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('ইমেজ আপলোড ব্যর্থ হয়েছে।', 'Image upload failed.'));
    } finally {
      setUploadingImage(false);
    }
  };

  const handleWorkflowTransition = async (nextStatus: 'draft' | 'published' | 'archived') => {
    try {
      setSaving(true);
      const updated = await api.updateCmsWorkflow('website', nextStatus, scheduledAt || undefined);
      setPublishStatus(updated?.websiteCms?.publishStatus || nextStatus);
      notifySaved(t(`ওয়েবসাইট সিএমএস অবস্থা "${nextStatus}" করা হয়েছে।`, `Website CMS transitioned to ${nextStatus}.`));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update workflow');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedSuccess(null);
    try {
      const currentSettings = await api.getSettings();
      const updatedCms: WebsiteCmsConfig = {
        ...(currentSettings.websiteCms || {}),
        publishStatus,
        ...(scheduledAt ? { scheduledAt } : {}),
        heroHeadline,
        heroHeadlineBn,
        heroSubheadline,
        heroSubheadlineBn,
        heroBadge,
        heroBadgeBn,
        heroBannerImage,
        promoBanner: {
          enabled: promoEnabled,
          text: promoText,
          textBn: promoTextBn,
          linkUrl: promoLinkUrl
        },
        aboutTitle,
        aboutTitleBn,
        aboutText,
        aboutTextBn,
        whyChooseUs,
        testimonials,
        faqs,
        sections: sections.map((sec, idx) => ({ ...sec, order: idx + 1 })),
        legalPages: {
          privacyPolicy,
          termsOfService,
          refundPolicy
        },
        seoTitle,
        metaDescription,
        ogImageUrl
      };

      await api.updateSettings({
        contactPhone,
        contactEmail,
        contactAddress,
        websiteCms: updatedCms
      });
      notifySaved(t('ওয়েবসাইট সিএমএস সফলভাবে সংরক্ষিত হয়েছে!', 'Website CMS changes saved!'));
    } catch (err) {
      console.error(err);
      setErrorMsg(t('ওয়েবসাইট সিএমএস সংরক্ষণ ব্যর্থ হয়েছে!', 'Failed to save website CMS!'));
      setTimeout(() => setErrorMsg(null), 4000);
    } finally {
      setSaving(false);
    }
  };

  // Why Choose Us helpers
  const handleSaveWhyItem = () => {
    if (!newWhyTitle.trim()) return;
    if (editingWhyId) {
      setWhyChooseUs(prev =>
        prev.map(w =>
          w.id === editingWhyId
            ? {
                ...w,
                title: newWhyTitle.trim(),
                titleBn: newWhyTitleBn.trim() || newWhyTitle.trim(),
                desc: newWhyDesc.trim(),
                descBn: newWhyDescBn.trim() || newWhyDesc.trim(),
                icon: newWhyIcon
              }
            : w
        )
      );
      setEditingWhyId(null);
    } else {
      setWhyChooseUs(prev => [
        ...prev,
        {
          id: 'why-' + Date.now(),
          title: newWhyTitle.trim(),
          titleBn: newWhyTitleBn.trim() || newWhyTitle.trim(),
          desc: newWhyDesc.trim(),
          descBn: newWhyDescBn.trim() || newWhyDesc.trim(),
          icon: newWhyIcon
        }
      ]);
    }
    setNewWhyTitle('');
    setNewWhyTitleBn('');
    setNewWhyDesc('');
    setNewWhyDescBn('');
    setNewWhyIcon('Atom');
  };

  const moveWhyItem = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= whyChooseUs.length) return;
    const copy = [...whyChooseUs];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    setWhyChooseUs(copy);
  };

  // Testimonials helpers
  const handleSaveTestimonial = () => {
    if (!tName.trim() || !tText.trim()) return;
    if (editingTestiId) {
      setTestimonials(prev =>
        prev.map(item =>
          item.id === editingTestiId
            ? {
                ...item,
                name: tName.trim(),
                exam: tExam.trim(),
                score: tScore.trim(),
                text: tText.trim(),
                textBn: tTextBn.trim() || tText.trim()
              }
            : item
        )
      );
      setEditingTestiId(null);
    } else {
      setTestimonials(prev => [
        ...prev,
        {
          id: 'testi-' + Date.now(),
          name: tName.trim(),
          exam: tExam.trim() || 'WBCHSE / JEE',
          score: tScore.trim() || 'Top Ranker',
          text: tText.trim(),
          textBn: tTextBn.trim() || tText.trim()
        }
      ]);
    }
    setTName('');
    setTExam('');
    setTScore('');
    setTText('');
    setTTextBn('');
  };

  // FAQs helpers
  const handleSaveFaq = () => {
    if (!faqQ.trim() || !faqA.trim()) return;
    if (editingFaqId) {
      setFaqs(prev =>
        prev.map(item =>
          item.id === editingFaqId
            ? {
                ...item,
                question: faqQ.trim(),
                questionBn: faqQBn.trim() || faqQ.trim(),
                answer: faqA.trim(),
                answerBn: faqABn.trim() || faqA.trim()
              }
            : item
        )
      );
      setEditingFaqId(null);
    } else {
      setFaqs(prev => [
        ...prev,
        {
          id: 'faq-' + Date.now(),
          question: faqQ.trim(),
          questionBn: faqQBn.trim() || faqQ.trim(),
          answer: faqA.trim(),
          answerBn: faqABn.trim() || faqA.trim()
        }
      ]);
    }
    setFaqQ('');
    setFaqQBn('');
    setFaqA('');
    setFaqABn('');
  };

  // Drag-and-drop website sections
  const handleSectionDrop = (targetId: string) => {
    if (!draggedSectionId || draggedSectionId === targetId) return;
    const fromIdx = sections.findIndex(s => s.id === draggedSectionId);
    const toIdx = sections.findIndex(s => s.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const copy = [...sections];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    setSections(copy.map((s, idx) => ({ ...s, order: idx + 1 })));
    setDraggedSectionId(null);
  };

  if (loading) {
    return (
      <div className="p-12 flex flex-col items-center justify-center text-neutral-500 dark:text-gray-400">
        <RefreshCw className="w-6 h-6 animate-spin text-[#FF9933] mb-2" />
        <span className="text-xs font-bold">{t('ওয়েবসাইট সিএমএস লোড হচ্ছে...', 'Loading Website CMS...')}</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Header + Workflow Bar */}
      <div className="bg-white dark:bg-[#161616] p-6 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FF9933]"></span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-gray-400">
                Website CMS & Publishing Workflow
              </span>
            </div>
            <h3 className="text-lg font-black text-neutral-900 dark:text-white mt-0.5">
              {t('ওয়েবসাইট কন্টেন্ট ম্যানেজমেন্ট সিস্টেম (Website CMS)', 'Website CMS & Landing Page Manager')}
            </h3>
            <p className="text-xs text-neutral-500 dark:text-gray-400 mt-0.5">
              {t(
                'ড্রাফট, প্রিভিউ ও প্রকাশনা ওয়ার্কফ্লো সহ হিরো, প্রোমো ব্যানার, অ্যাবাউট, রিভিউ, FAQ, পেজ লেআউট ও SEO সম্পাদনা করুন',
                'Manage hero, promo banner, Why Choose Us, testimonials, FAQs, section layout, legal pages, and SEO with Draft/Publish control'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPreviewModal(true)}
              className="px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 text-xs font-bold text-neutral-800 dark:text-white hover:bg-neutral-50 dark:hover:bg-white/5 flex items-center gap-1.5"
            >
              <Eye className="w-3.5 h-3.5 text-[#FF9933]" />
              <span>{t('লাইভ প্রিভিউ', 'Preview Website')}</span>
            </button>
          </div>
        </div>

        {/* Workflow Status & Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-neutral-100 dark:border-white/10 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-neutral-500 dark:text-gray-400">{t('প্রকাশনার অবস্থা:', 'Workflow Status:')}</span>
            <span
              className={`px-2.5 py-1 rounded-lg font-extrabold uppercase text-[10px] ${
                publishStatus === 'published'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-400'
                  : publishStatus === 'draft'
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                  : 'bg-neutral-200 text-neutral-700 dark:bg-white/10 dark:text-gray-300'
              }`}
            >
              {publishStatus}
            </span>

            <div className="flex items-center gap-1.5 ml-2">
              <CalendarClock className="w-3.5 h-3.5 text-neutral-400" />
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={e => setScheduledAt(e.target.value)}
                className="px-2.5 py-1 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-[11px] text-neutral-800 dark:text-white"
                title={t('নির্ধারিত প্রকাশনার সময়', 'Scheduled Publish Time')}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleWorkflowTransition('draft')}
              className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/20 font-bold hover:bg-amber-100"
            >
              {t('ড্রাফটে ফিরিয়ে নিন', 'Revert to Draft')}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleWorkflowTransition('published')}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 flex items-center gap-1"
            >
              <Send className="w-3 h-3" />
              <span>{t('এখনই প্রকাশ করুন', 'Publish Now')}</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleWorkflowTransition('archived')}
              className="px-3 py-1.5 rounded-xl bg-neutral-100 dark:bg-white/5 text-neutral-700 dark:text-gray-300 border border-neutral-200 dark:border-white/10 font-bold hover:bg-neutral-200 flex items-center gap-1"
            >
              <Archive className="w-3 h-3" />
              <span>{t('আর্কাইভ', 'Archive')}</span>
            </button>
          </div>
        </div>

        {savedSuccess && (
          <div className="px-4 py-2 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-xl text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{savedSuccess}</span>
          </div>
        )}
        {errorMsg && (
          <div className="px-4 py-2 bg-red-50 border border-red-200 rounded-xl text-red-800 text-xs font-bold">
            {errorMsg}
          </div>
        )}
      </div>

      {/* CMS Sub-Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'hero', label: t('হিরো ও প্রোমো ব্যানার', 'Hero & Promo Banner'), icon: Layout },
            { id: 'about', label: t('হাইলাইটস ও অ্যাবাউট', 'Highlights & About'), icon: Sparkles },
            { id: 'social_proof', label: t('রিভিউ ও প্রশ্নোত্তর', 'Testimonials & FAQs'), icon: HelpCircle },
            { id: 'layout_legal', label: t('সেকশন লেআউট ও নীতিমালা', 'Layout & Legal Pages'), icon: Shield },
            { id: 'contact_seo', label: t('যোগাযোগ ও এসইও', 'Contact & SEO'), icon: Globe }
          ] as { id: CmsSubTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
        ).map(tab => {
          const Icon = tab.icon;
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 border transition-all ${
                active
                  ? 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-[#111111] border-[#111111] dark:border-[#FF9933]'
                  : 'bg-white dark:bg-[#161616] text-neutral-700 dark:text-gray-300 border-neutral-200 dark:border-white/10 hover:border-[#FF9933]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Sub-tab Form Fields */}
        <div className="lg:col-span-2 space-y-6">
          {activeSubTab === 'hero' && (
            <>
              {/* Hero Section */}
              <div className="bg-white dark:bg-[#161616] p-6 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-4">
                <h4 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2 border-b border-neutral-100 dark:border-white/10 pb-2">
                  <Layout className="w-4 h-4 text-[#FF9933]" />
                  <span>{t('হোমপেজ হিরো সেকশন ও হেডলাইন', 'Homepage Hero Section')}</span>
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                      {t('হিরো ব্যাজ (English)', 'Hero Badge Tag (English)')}
                    </label>
                    <input
                      type="text"
                      value={heroBadge}
                      onChange={e => setHeroBadge(e.target.value)}
                      placeholder="Admissions Open for Session 2026"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                      {t('হিরো ব্যাজ (বাংলা)', 'Hero Badge Tag (Bengali)')}
                    </label>
                    <input
                      type="text"
                      value={heroBadgeBn}
                      onChange={e => setHeroBadgeBn(e.target.value)}
                      placeholder="ভর্তি চলছে — সেশন ২০২৬"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('প্রধান হেডলাইন (বাংলা) *', 'Main Headline (Bengali) *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={heroHeadlineBn}
                    onChange={e => setHeroHeadlineBn(e.target.value)}
                    placeholder="পদার্থবিজ্ঞানের গভীর উপলব্ধি ও বোর্ড-জয়ী সাফল্যের দিশা"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('প্রধান হেডলাইন (English) *', 'Main Headline (English) *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={heroHeadline}
                    onChange={e => setHeroHeadline(e.target.value)}
                    placeholder="Master Physics with Clarity, Logic & Deep Understanding"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('সাব-হেডলাইন বিবরণ (বাংলা)', 'Subheadline Description (Bengali)')}
                  </label>
                  <textarea
                    rows={2}
                    value={heroSubheadlineBn}
                    onChange={e => setHeroSubheadlineBn(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('সাব-হেডলাইন বিবরণ (English)', 'Subheadline Description (English)')}
                  </label>
                  <textarea
                    rows={2}
                    value={heroSubheadline}
                    onChange={e => setHeroSubheadline(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('হিরো ব্যানার ইমেজ URL বা আপলোড', 'Hero Banner Image URL or Upload')}
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={heroBannerImage}
                      onChange={e => setHeroBannerImage(e.target.value)}
                      placeholder="https://images.unsplash.com/..."
                      className="flex-1 px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs font-mono"
                    />
                    <label className="px-4 py-2.5 rounded-xl bg-neutral-100 dark:bg-white/10 hover:bg-neutral-200 dark:hover:bg-white/15 text-xs font-bold text-neutral-800 dark:text-white cursor-pointer flex items-center justify-center gap-1.5 shrink-0">
                      <Upload className="w-3.5 h-3.5 text-[#FF9933]" />
                      <span>{uploadingImage ? t('আপলোড হচ্ছে...', 'Uploading...') : t('ইমেজ আপলোড', 'Upload Image')}</span>
                      <input type="file" accept="image/*" onChange={handleHeroImageUpload} className="hidden" />
                    </label>
                  </div>
                </div>
              </div>

              {/* Top Promo Banner */}
              <div className="bg-white dark:bg-[#161616] p-6 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-neutral-100 dark:border-white/10 pb-2">
                  <h4 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#FF9933]" />
                    <span>{t('টপ প্রোমো ব্যানার ও ঘোষণা বার', 'Top Website Promo Banner')}</span>
                  </h4>
                  <label className="flex items-center gap-2 text-xs font-bold text-neutral-700 dark:text-gray-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={promoEnabled}
                      onChange={e => setPromoEnabled(e.target.checked)}
                      className="accent-[#FF9933]"
                    />
                    <span>{promoEnabled ? t('সক্রিয়', 'Enabled') : t('বন্ধ', 'Disabled')}</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">
                      {t('ব্যানার টেক্সট (English)', 'Promo Text (English)')}
                    </label>
                    <input
                      type="text"
                      value={promoText}
                      onChange={e => setPromoText(e.target.value)}
                      placeholder="New WBJEE & NEET 2026 Batches Open — Flat 25% Early Bird!"
                      className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">
                      {t('ব্যানার টেক্সট (বাংলা)', 'Promo Text (Bengali)')}
                    </label>
                    <input
                      type="text"
                      value={promoTextBn}
                      onChange={e => setPromoTextBn(e.target.value)}
                      placeholder="নতুন WBJEE ও NEET ২০২৬ ব্যাচে ভর্তি চলছে!"
                      className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                    />
                  </div>
                </div>
                <div className="text-xs">
                  <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('ক্লিক অ্যাকশন লিঙ্ক (ঐচ্ছিক)', 'Link URL (Optional)')}
                  </label>
                  <input
                    type="text"
                    value={promoLinkUrl}
                    onChange={e => setPromoLinkUrl(e.target.value)}
                    placeholder="#programs"
                    className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white font-mono"
                  />
                </div>
              </div>
            </>
          )}

          {activeSubTab === 'about' && (
            <>
              {/* About Us */}
              <div className="bg-white dark:bg-[#161616] p-6 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-4">
                <h4 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2 border-b border-neutral-100 dark:border-white/10 pb-2">
                  <FileText className="w-4 h-4 text-[#FF9933]" />
                  <span>{t('আমাদের সম্পর্কে (About Us Section)', 'About Us Section')}</span>
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">About Title (EN)</label>
                    <input
                      type="text"
                      value={aboutTitle}
                      onChange={e => setAboutTitle(e.target.value)}
                      placeholder="About PHYSICS FORWARD"
                      className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">About Title (BN)</label>
                    <input
                      type="text"
                      value={aboutTitleBn}
                      onChange={e => setAboutTitleBn(e.target.value)}
                      placeholder="ফিজিক্স ফরওয়ার্ড সম্পর্কে"
                      className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="text-xs">
                  <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">About Narrative (EN)</label>
                  <textarea
                    rows={3}
                    value={aboutText}
                    onChange={e => setAboutText(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                  />
                </div>
                <div className="text-xs">
                  <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">About Narrative (BN)</label>
                  <textarea
                    rows={3}
                    value={aboutTextBn}
                    onChange={e => setAboutTextBn(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Why Choose Us Editor */}
              <div className="bg-white dark:bg-[#161616] p-6 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-4">
                <h4 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2 border-b border-neutral-100 dark:border-white/10 pb-2">
                  <Sparkles className="w-4 h-4 text-[#FF9933]" />
                  <span>{t('কেন আমরাই সেরা (Why Choose Us Cards)', 'Why Choose Us Highlights')} ({whyChooseUs.length})</span>
                </h4>

                <div className="p-4 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10 space-y-2.5 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={newWhyTitle}
                      onChange={e => setNewWhyTitle(e.target.value)}
                      placeholder="Title (EN) *"
                      className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] text-neutral-900 dark:text-white"
                    />
                    <input
                      type="text"
                      value={newWhyTitleBn}
                      onChange={e => setNewWhyTitleBn(e.target.value)}
                      placeholder="Title (BN)"
                      className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] text-neutral-900 dark:text-white"
                    />
                    <input
                      type="text"
                      value={newWhyIcon}
                      onChange={e => setNewWhyIcon(e.target.value)}
                      placeholder="Icon (Atom / Target / Award)"
                      className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] text-neutral-900 dark:text-white"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={newWhyDesc}
                      onChange={e => setNewWhyDesc(e.target.value)}
                      placeholder="Short description (EN)"
                      className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] text-neutral-900 dark:text-white"
                    />
                    <input
                      type="text"
                      value={newWhyDescBn}
                      onChange={e => setNewWhyDescBn(e.target.value)}
                      placeholder="Short description (BN)"
                      className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] text-neutral-900 dark:text-white"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    {editingWhyId && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingWhyId(null);
                          setNewWhyTitle('');
                          setNewWhyTitleBn('');
                          setNewWhyDesc('');
                          setNewWhyDescBn('');
                        }}
                        className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 font-bold"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSaveWhyItem}
                      className="px-3.5 py-1.5 rounded-lg bg-[#FF9933] text-[#111111] font-extrabold flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{editingWhyId ? t('আপডেট', 'Update Highlight') : t('কার্ড যুক্ত করুন', 'Add Highlight')}</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {whyChooseUs.map((w, idx) => (
                    <div
                      key={w.id}
                      className="p-3 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-neutral-900 dark:text-white">
                          {w.titleBn || w.title} <span className="text-[10px] font-mono text-[#FF9933]">[{w.icon}]</span>
                        </p>
                        <p className="text-[11px] text-neutral-500 dark:text-gray-400 truncate">{w.descBn || w.desc}</p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveWhyItem(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 text-neutral-500 hover:text-black disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveWhyItem(idx, 1)}
                          disabled={idx === whyChooseUs.length - 1}
                          className="p-1 text-neutral-500 hover:text-black disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingWhyId(w.id);
                            setNewWhyTitle(w.title);
                            setNewWhyTitleBn(w.titleBn);
                            setNewWhyDesc(w.desc);
                            setNewWhyDescBn(w.descBn);
                            setNewWhyIcon(w.icon);
                          }}
                          className="p-1 text-neutral-500 hover:text-[#FF9933]"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setWhyChooseUs(prev => prev.filter(item => item.id !== w.id))}
                          className="p-1 text-red-500 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {activeSubTab === 'social_proof' && (
            <>
              {/* Testimonials Manager */}
              <div className="bg-white dark:bg-[#161616] p-6 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-4">
                <h4 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2 border-b border-neutral-100 dark:border-white/10 pb-2">
                  <MessageSquare className="w-4 h-4 text-[#FF9933]" />
                  <span>{t('শিক্ষার্থীদের মতামত ও সাফল্য (Testimonials)', 'Student Testimonials & Results')} ({testimonials.length})</span>
                </h4>

                <div className="p-4 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10 space-y-2.5 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={tName}
                      onChange={e => setTName(e.target.value)}
                      placeholder="Student Name *"
                      className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] text-neutral-900 dark:text-white"
                    />
                    <input
                      type="text"
                      value={tExam}
                      onChange={e => setTExam(e.target.value)}
                      placeholder="Exam (e.g. WBJEE 2025)"
                      className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] text-neutral-900 dark:text-white"
                    />
                    <input
                      type="text"
                      value={tScore}
                      onChange={e => setTScore(e.target.value)}
                      placeholder="Score / Rank (e.g. 98% Physics)"
                      className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] text-neutral-900 dark:text-white"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <textarea
                      rows={2}
                      value={tText}
                      onChange={e => setTText(e.target.value)}
                      placeholder="Testimonial Quote (EN) *"
                      className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] text-neutral-900 dark:text-white"
                    />
                    <textarea
                      rows={2}
                      value={tTextBn}
                      onChange={e => setTTextBn(e.target.value)}
                      placeholder="Testimonial Quote (BN)"
                      className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] text-neutral-900 dark:text-white"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    {editingTestiId && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTestiId(null);
                          setTName('');
                          setTExam('');
                          setTScore('');
                          setTText('');
                          setTTextBn('');
                        }}
                        className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 font-bold"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSaveTestimonial}
                      className="px-3.5 py-1.5 rounded-lg bg-[#FF9933] text-[#111111] font-extrabold flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{editingTestiId ? t('আপডেট', 'Update Testimonial') : t('যুক্ত করুন', 'Add Testimonial')}</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {testimonials.map(item => (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/5 flex items-start justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-neutral-900 dark:text-white">
                          {item.name} · <span className="text-[#FF9933]">{item.exam}</span> ({item.score})
                        </p>
                        <p className="text-[11px] text-neutral-600 dark:text-gray-300 mt-0.5">{item.textBn || item.text}</p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTestiId(item.id);
                            setTName(item.name);
                            setTExam(item.exam);
                            setTScore(item.score);
                            setTText(item.text);
                            setTTextBn(item.textBn);
                          }}
                          className="p-1 text-neutral-500 hover:text-[#FF9933]"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setTestimonials(prev => prev.filter(x => x.id !== item.id))}
                          className="p-1 text-red-500 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* FAQs Manager */}
              <div className="bg-white dark:bg-[#161616] p-6 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-4">
                <h4 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2 border-b border-neutral-100 dark:border-white/10 pb-2">
                  <HelpCircle className="w-4 h-4 text-[#FF9933]" />
                  <span>{t('সচরাচর জিজ্ঞাসিত প্রশ্নোত্তর (FAQs)', 'Frequently Asked Questions')} ({faqs.length})</span>
                </h4>

                <div className="p-4 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10 space-y-2.5 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={faqQ}
                      onChange={e => setFaqQ(e.target.value)}
                      placeholder="Question (EN) *"
                      className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] text-neutral-900 dark:text-white"
                    />
                    <input
                      type="text"
                      value={faqQBn}
                      onChange={e => setFaqQBn(e.target.value)}
                      placeholder="Question (BN)"
                      className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] text-neutral-900 dark:text-white"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <textarea
                      rows={2}
                      value={faqA}
                      onChange={e => setFaqA(e.target.value)}
                      placeholder="Answer (EN) *"
                      className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] text-neutral-900 dark:text-white"
                    />
                    <textarea
                      rows={2}
                      value={faqABn}
                      onChange={e => setFaqABn(e.target.value)}
                      placeholder="Answer (BN)"
                      className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] text-neutral-900 dark:text-white"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    {editingFaqId && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingFaqId(null);
                          setFaqQ('');
                          setFaqQBn('');
                          setFaqA('');
                          setFaqABn('');
                        }}
                        className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 font-bold"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSaveFaq}
                      className="px-3.5 py-1.5 rounded-lg bg-[#FF9933] text-[#111111] font-extrabold flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{editingFaqId ? t('আপডেট', 'Update FAQ') : t('FAQ যুক্ত করুন', 'Add FAQ')}</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {faqs.map(item => (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/5 flex items-start justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-neutral-900 dark:text-white">{item.questionBn || item.question}</p>
                        <p className="text-[11px] text-neutral-600 dark:text-gray-300 mt-0.5">{item.answerBn || item.answer}</p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFaqId(item.id);
                            setFaqQ(item.question);
                            setFaqQBn(item.questionBn);
                            setFaqA(item.answer);
                            setFaqABn(item.answerBn);
                          }}
                          className="p-1 text-neutral-500 hover:text-[#FF9933]"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setFaqs(prev => prev.filter(x => x.id !== item.id))}
                          className="p-1 text-red-500 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {activeSubTab === 'layout_legal' && (
            <>
              {/* Website Sections Drag-and-Drop & Visibility */}
              <div className="bg-white dark:bg-[#161616] p-6 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-4">
                <h4 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2 border-b border-neutral-100 dark:border-white/10 pb-2">
                  <Layout className="w-4 h-4 text-[#FF9933]" />
                  <span>{t('হোমপেজ সেকশন ক্রম ও দৃশ্যমানতা (টেনে সাজান)', 'Homepage Section Ordering & Visibility (Drag & Drop)')}</span>
                </h4>

                <div className="divide-y divide-neutral-100 dark:divide-white/10 text-xs">
                  {sections.map(sec => (
                    <div
                      key={sec.id}
                      draggable
                      onDragStart={() => setDraggedSectionId(sec.id)}
                      onDragOver={e => e.preventDefault()}
                      onDrop={() => handleSectionDrop(sec.id)}
                      className="py-3 flex items-center justify-between gap-3 cursor-grab active:cursor-grabbing hover:bg-neutral-50 dark:hover:bg-white/5 px-2 rounded-xl"
                    >
                      <div className="flex items-center gap-2.5">
                        <GripVertical className="w-4 h-4 text-neutral-400" />
                        <span className="font-mono text-[10px] text-neutral-400 w-5">#{sec.order}</span>
                        <span className="font-bold text-neutral-800 dark:text-gray-200">{sec.name}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setSections(prev => prev.map(s => (s.id === sec.id ? { ...s, enabled: !s.enabled } : s)))
                        }
                        className={`px-3 py-1 rounded-xl font-bold ${
                          sec.enabled
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30'
                            : 'bg-neutral-100 dark:bg-white/5 text-neutral-500'
                        }`}
                      >
                        {sec.enabled ? 'Visible' : 'Hidden'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Legal Pages */}
              <div className="bg-white dark:bg-[#161616] p-6 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-4 text-xs">
                <h4 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2 border-b border-neutral-100 dark:border-white/10 pb-2">
                  <Shield className="w-4 h-4 text-[#FF9933]" />
                  <span>{t('আইনি ও নীতিমালা পেজসমূহ', 'Legal Pages Content')}</span>
                </h4>

                <div>
                  <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">Privacy Policy</label>
                  <textarea
                    rows={3}
                    value={privacyPolicy}
                    onChange={e => setPrivacyPolicy(e.target.value)}
                    placeholder="PHYSICS FORWARD student privacy & data protection policy..."
                    className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">Terms of Service</label>
                  <textarea
                    rows={3}
                    value={termsOfService}
                    onChange={e => setTermsOfService(e.target.value)}
                    placeholder="Terms governing course enrollment and intellectual property..."
                    className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">Refund & Cancellation Policy</label>
                  <textarea
                    rows={3}
                    value={refundPolicy}
                    onChange={e => setRefundPolicy(e.target.value)}
                    placeholder="Course fee refund & batch transfer guidelines..."
                    className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                  />
                </div>
              </div>
            </>
          )}

          {activeSubTab === 'contact_seo' && (
            <>
              {/* Contact Details on Website */}
              <div className="bg-white dark:bg-[#161616] p-6 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-4">
                <h4 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2 border-b border-neutral-100 dark:border-white/10 pb-2">
                  <MessageSquare className="w-4 h-4 text-[#FF9933]" />
                  <span>{t('অফিসিয়াল যোগাযোগ ও হেডকোয়ার্টার ঠিকানা', 'Official Contact & Contai Address')}</span>
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                      {t('যোগাযোগ ফোন নম্বর *', 'Official Phone Number *')}
                    </label>
                    <input
                      type="text"
                      required
                      value={contactPhone}
                      onChange={e => setContactPhone(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                      {t('অফিসিয়াল ইমেল *', 'Official Email Address *')}
                    </label>
                    <input
                      type="email"
                      required
                      value={contactEmail}
                      onChange={e => setContactEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('প্রতিষ্ঠানের ঠিকানা (Address) *', 'Official Academy Address *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={contactAddress}
                    onChange={e => setContactAddress(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                  />
                </div>
              </div>

              {/* SEO & Open Graph Meta Tags */}
              <div className="bg-white dark:bg-[#161616] p-6 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-4">
                <h4 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2 border-b border-neutral-100 dark:border-white/10 pb-2">
                  <Globe className="w-4 h-4 text-[#FF9933]" />
                  <span>{t('এসইও ও সোশ্যাল কার্ড মেটাডাটা (SEO & Social Cards)', 'SEO & Social Share Cards')}</span>
                </h4>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('এসইও মেটা টাইটেল (SEO Title)', 'SEO Meta Title')}
                  </label>
                  <input
                    type="text"
                    value={seoTitle}
                    onChange={e => setSeoTitle(e.target.value)}
                    placeholder="PHYSICS FORWARD — Best Physics Learning Platform for Class 9, 10, 11, 12, JEE & NEET"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('এসইও বিবরণ (Meta Description)', 'Meta Description')}
                  </label>
                  <textarea
                    rows={2}
                    value={metaDescription}
                    onChange={e => setMetaDescription(e.target.value)}
                    placeholder="Join PHYSICS FORWARD by Suman Acharya & Subrata Acharya in Contai..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                    {t('ওপেন গ্রাফ সোশ্যাল প্রিভিউ ইমেজ (OG Image URL)', 'Open Graph Social Preview Image')}
                  </label>
                  <input
                    type="text"
                    value={ogImageUrl}
                    onChange={e => setOgImageUrl(e.target.value)}
                    placeholder="https://.../preview.jpg"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs font-mono"
                  />
                </div>
              </div>
            </>
          )}

          {/* Save All CTA */}
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={loadSettings}
              className="px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 text-xs font-bold text-neutral-700 dark:text-gray-300 hover:bg-neutral-50 dark:hover:bg-white/5"
            >
              {t('রিসেট', 'Reset')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 bg-[#FF9933] text-[#111111] font-extrabold text-xs rounded-xl hover:bg-[#e88725] transition-all shadow-sm flex items-center gap-2"
            >
              {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{t('ওয়েবসাইট সিএমএস সংরক্ষণ করুন', 'Save Website CMS')}</span>
            </button>
          </div>
        </div>

        {/* Right Col: Instant Live Preview */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#161616] p-5 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-4 sticky top-6">
            <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-gray-400 flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-[#FF9933]" />
              <span>Website Hero & SEO Preview</span>
            </h4>

            {promoEnabled && (promoTextBn || promoText) && (
              <div className="px-3 py-1.5 rounded-lg bg-[#FF9933] text-[#111111] text-[10px] font-extrabold text-center truncate">
                {promoTextBn || promoText}
              </div>
            )}

            <div className="p-4 rounded-xl bg-[#111111] text-white space-y-2.5 border border-white/10">
              {(heroBadgeBn || heroBadge) && (
                <span className="inline-block bg-[#FF9933]/20 text-[#FF9933] border border-[#FF9933]/30 px-2 py-0.5 rounded text-[10px] font-bold">
                  {heroBadgeBn || heroBadge}
                </span>
              )}
              <h3 className="text-sm font-black leading-tight text-white">
                {heroHeadlineBn || heroHeadline || 'পদার্থবিজ্ঞানের গভীর উপলব্ধি ও বোর্ড-জয়ী সাফল্যের দিশা'}
              </h3>
              <p className="text-[11px] text-neutral-300 line-clamp-3">
                {heroSubheadlineBn || heroSubheadline || 'কনসেপ্ট ক্লাস, অ্যাডভান্সড প্রবলেম সলভিং...'}
              </p>
              <div className="pt-2 flex items-center gap-2">
                <span className="px-3 py-1 bg-[#FF9933] text-[#111111] font-bold text-[10px] rounded-lg">
                  Explore Programs
                </span>
                <span className="px-3 py-1 bg-neutral-800 text-white font-bold text-[10px] rounded-lg">
                  Free Tools
                </span>
              </div>
            </div>

            {/* Google Search Result Preview */}
            <div className="p-4 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10 space-y-1 text-xs">
              <span className="text-[10px] font-mono text-neutral-400">Google Search Snippet</span>
              <p className="text-blue-700 dark:text-blue-400 font-medium text-xs line-clamp-1">
                {seoTitle || 'PHYSICS FORWARD — Best Physics Learning Platform'}
              </p>
              <p className="text-emerald-700 dark:text-emerald-400 text-[10px]">https://physicsforward.in</p>
              <p className="text-neutral-500 dark:text-gray-400 text-[11px] line-clamp-2">
                {metaDescription || 'Join PHYSICS FORWARD by Suman Acharya & Subrata Acharya in Contai, West Bengal.'}
              </p>
            </div>
          </div>
        </div>
      </form>

      {/* Full Website Live Preview Modal */}
      {showPreviewModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111111] rounded-3xl max-w-3xl w-full max-h-[88vh] overflow-y-auto border border-neutral-200 dark:border-white/10 shadow-2xl">
            <div className="sticky top-0 bg-white dark:bg-[#111111] px-6 py-4 border-b border-neutral-200 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-[#FF9933]">CMS Preview ({publishStatus})</span>
                <span className="text-xs text-neutral-400">· {sections.filter(s => s.enabled).length} visible sections</span>
              </div>
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-white/10 text-neutral-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {promoEnabled && (
                <div className="p-2.5 rounded-xl bg-[#FF9933] text-[#111111] text-xs font-black text-center">
                  {promoTextBn || promoText}
                </div>
              )}

              <div className="p-6 rounded-2xl bg-[#111111] text-white space-y-3">
                {(heroBadgeBn || heroBadge) && (
                  <span className="inline-block px-3 py-1 rounded-lg bg-[#FF9933]/20 text-[#FF9933] text-xs font-bold">
                    {heroBadgeBn || heroBadge}
                  </span>
                )}
                <h2 className="text-2xl font-black">{heroHeadlineBn || heroHeadline}</h2>
                <p className="text-sm text-neutral-300">{heroSubheadlineBn || heroSubheadline}</p>
                {heroBannerImage && (
                  <img src={heroBannerImage} alt="Hero Banner" className="w-full h-44 object-cover rounded-xl mt-3" />
                )}
              </div>

              {(aboutTitleBn || aboutTitle || aboutTextBn || aboutText) && (
                <div className="p-5 rounded-2xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10 space-y-2">
                  <h3 className="text-base font-black text-neutral-900 dark:text-white">{aboutTitleBn || aboutTitle}</h3>
                  <p className="text-xs text-neutral-600 dark:text-gray-300 leading-relaxed">{aboutTextBn || aboutText}</p>
                </div>
              )}

              {whyChooseUs.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {whyChooseUs.map(w => (
                    <div key={w.id} className="p-4 rounded-xl border border-neutral-200 dark:border-white/10 text-xs">
                      <p className="font-bold text-neutral-900 dark:text-white">{w.titleBn || w.title}</p>
                      <p className="text-neutral-500 dark:text-gray-400 mt-1">{w.descBn || w.desc}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
