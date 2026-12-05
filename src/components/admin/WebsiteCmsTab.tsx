import React, { useState, useEffect } from 'react';
import {
  AppSettings,
  CmsFaqItem,
  CmsHomepageSectionConfig,
  CmsTestimonialItem,
  Course,
  Program,
  UploadedAsset,
  WebsiteCmsConfig
} from '../../types';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { CmsPageBuilderPanel } from './CmsPageBuilderPanel';
import { CmsNavFooterFacultyPanel } from './CmsNavFooterFacultyPanel';
import { CmsSeoRedirectsPanel } from './CmsSeoRedirectsPanel';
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
  X,
  Image as ImageIcon,
  Layers,
  Menu,
  Link2,
  Copy,
  Smartphone
} from 'lucide-react';

type CmsSubTab =
  | 'hero'
  | 'sections'
  | 'pages'
  | 'nav_footer_faculty'
  | 'social_proof'
  | 'seo_redirects'
  | 'media'
  | 'about'
  | 'layout_legal';

interface WebsiteCmsTabProps {
  programs?: Program[];
  courses?: Course[];
  settings?: AppSettings | null;
  onRefreshData?: () => void;
  onPreviewPage?: (slug: string, previewToken: string) => void;
}

const DEFAULT_WEBSITE_SECTIONS: CmsHomepageSectionConfig[] = [
  { id: 'sec-promo', name: 'Announcement Promo Bar', nameBn: 'প্রোমো ঘোষণা বার', type: 'promo', enabled: true, order: 1 },
  { id: 'sec-hero', name: 'Hero Banner & CTAs', nameBn: 'হিরো ব্যানার', type: 'hero', enabled: true, order: 2 },
  { id: 'sec-stats', name: 'Live Platform Statistics', nameBn: 'প্ল্যাটফর্ম পরিসংখ্যান', type: 'stats', enabled: true, order: 3 },
  { id: 'sec-programs', name: 'Academic Programs (Class 9–NEET/JEE/WBJEE)', nameBn: 'প্রোগ্রামসমূহ', type: 'programs', enabled: true, order: 4 },
  { id: 'sec-courses', name: 'Featured Courses', nameBn: 'জনপ্রিয় কোর্স', type: 'courses', enabled: true, order: 5 },
  { id: 'sec-batches', name: 'Upcoming Batches & Live Classes', nameBn: 'আসন্ন ব্যাচ ও লাইভ ক্লাস', type: 'batches', enabled: true, order: 6 },
  { id: 'sec-why', name: 'Why Choose PHYSICS FORWARD', nameBn: 'কেন PHYSICS FORWARD', type: 'why_choose_us', enabled: true, order: 7 },
  { id: 'sec-about', name: 'About & Faculty Showcase', nameBn: 'আমাদের পরিচয় ও শিক্ষকমণ্ডলী', type: 'faculty', enabled: true, order: 8 },
  { id: 'sec-resources', name: 'Free Physics Toolkit Preview', nameBn: 'ফ্রি ফিজিক্স টুলকিট', type: 'resources', enabled: true, order: 9 },
  { id: 'sec-testimonials', name: 'Student Success Testimonials', nameBn: 'শিক্ষার্থীদের মতামত', type: 'testimonials', enabled: true, order: 10 },
  { id: 'sec-faq', name: 'Frequently Asked Questions', nameBn: 'সাধারণ প্রশ্নোত্তর', type: 'faqs', enabled: true, order: 11 },
  { id: 'sec-app-promo', name: 'Mobile App Experience Promo', nameBn: 'মোবাইল অ্যাপ প্রোমো', type: 'app_promo', enabled: true, order: 12 },
  { id: 'sec-contact', name: 'Admission Enquiry & Contact', nameBn: 'ভর্তি অনুসন্ধান ও যোগাযোগ', type: 'contact', enabled: true, order: 13 },
  { id: 'sec-social', name: 'Official Social Channels', nameBn: 'অফিশিয়াল সোশ্যাল চ্যানেল', type: 'social', enabled: true, order: 14 }
];

const FAQ_CATEGORIES = [
  { value: 'general', label: 'General' },
  { value: 'admission', label: 'Admission & Batches' },
  { value: 'courses', label: 'Courses & Syllabus' },
  { value: 'payments', label: 'Payments & Refunds' },
  { value: 'toolkit', label: 'Physics Toolkit' },
  { value: 'technical', label: 'App & Technical' }
];

export const WebsiteCmsTab: React.FC<WebsiteCmsTabProps> = ({
  programs = [],
  courses = [],
  settings: parentSettings,
  onRefreshData,
  onPreviewPage
}) => {
  const { t } = useLanguage();
  const { hasPermission } = useAuth();

  const canEdit = hasPermission('website.edit') || hasPermission('content_manage') || hasPermission('cms_publish');
  const canPublish = hasPermission('website.publish') || hasPermission('cms_publish');
  const canUnpublish = hasPermission('website.unpublish') || hasPermission('cms_publish');
  const canArchive = hasPermission('website.archive') || hasPermission('cms_publish');
  const canSchedule = hasPermission('website.schedule') || hasPermission('cms_publish');
  const canManageMedia = hasPermission('website.manage_media') || hasPermission('content_manage') || hasPermission('cms_publish');
  const canManageSeo = hasPermission('website.manage_seo') || hasPermission('cms_publish') || canEdit;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<CmsSubTab>('hero');
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [loadedSettings, setLoadedSettings] = useState<AppSettings | null>(parentSettings || null);

  // Workflow Status
  const [publishStatus, setPublishStatus] = useState<'draft' | 'published' | 'unpublished' | 'archived'>('published');
  const [scheduledAt, setScheduledAt] = useState('');

  // Hero & Promo Banner
  const [heroHeadline, setHeroHeadline] = useState('');
  const [heroHeadlineBn, setHeroHeadlineBn] = useState('');
  const [heroSubheadline, setHeroSubheadline] = useState('');
  const [heroSubheadlineBn, setHeroSubheadlineBn] = useState('');
  const [heroDescription, setHeroDescription] = useState('');
  const [heroDescriptionBn, setHeroDescriptionBn] = useState('');
  const [heroBadge, setHeroBadge] = useState('');
  const [heroBadgeBn, setHeroBadgeBn] = useState('');
  const [heroPrimaryCtaText, setHeroPrimaryCtaText] = useState('');
  const [heroPrimaryCtaTextBn, setHeroPrimaryCtaTextBn] = useState('');
  const [heroPrimaryCtaUrl, setHeroPrimaryCtaUrl] = useState('');
  const [heroSecondaryCtaText, setHeroSecondaryCtaText] = useState('');
  const [heroSecondaryCtaTextBn, setHeroSecondaryCtaTextBn] = useState('');
  const [heroSecondaryCtaUrl, setHeroSecondaryCtaUrl] = useState('');
  const [heroBannerImage, setHeroBannerImage] = useState('');
  const [heroBannerAlt, setHeroBannerAlt] = useState('');
  const [heroBannerAltBn, setHeroBannerAltBn] = useState('');
  const [heroIllustrationUrl, setHeroIllustrationUrl] = useState('');
  const [heroMobileImageUrl, setHeroMobileImageUrl] = useState('');

  const [promoEnabled, setPromoEnabled] = useState(false);
  const [promoText, setPromoText] = useState('');
  const [promoTextBn, setPromoTextBn] = useState('');
  const [promoLinkUrl, setPromoLinkUrl] = useState('');

  // About, App Promo & Why Choose Us
  const [aboutTitle, setAboutTitle] = useState('');
  const [aboutTitleBn, setAboutTitleBn] = useState('');
  const [aboutText, setAboutText] = useState('');
  const [aboutTextBn, setAboutTextBn] = useState('');
  const [appPromoEnabled, setAppPromoEnabled] = useState(true);
  const [appPromoBadge, setAppPromoBadge] = useState('MOBILE APP');
  const [appPromoBadgeBn, setAppPromoBadgeBn] = useState('মোবাইল অ্যাপ');
  const [appPromoTitle, setAppPromoTitle] = useState('Understand Physics Anywhere on Mobile');
  const [appPromoTitleBn, setAppPromoTitleBn] = useState('মোবাইলেই শিখুন পদার্থবিজ্ঞান');
  const [appPromoDesc, setAppPromoDesc] = useState('');
  const [appPromoDescBn, setAppPromoDescBn] = useState('');
  const [appPromoCtaText, setAppPromoCtaText] = useState('Open Student App');
  const [appPromoCtaTextBn, setAppPromoCtaTextBn] = useState('স্টুডেন্ট অ্যাপ খুলুন');
  const [appPromoCtaUrl, setAppPromoCtaUrl] = useState('/student-app');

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
  const [testimonials, setTestimonials] = useState<CmsTestimonialItem[]>([]);
  const [tName, setTName] = useState('');
  const [tExam, setTExam] = useState('');
  const [tScore, setTScore] = useState('');
  const [tText, setTText] = useState('');
  const [tTextBn, setTTextBn] = useState('');
  const [tStatus, setTStatus] = useState<'draft' | 'published' | 'unpublished' | 'archived'>('published');
  const [tConsentObtained, setTConsentObtained] = useState(true);
  const [tOrder, setTOrder] = useState<number>(1);
  const [editingTestiId, setEditingTestiId] = useState<string | null>(null);

  const [faqs, setFaqs] = useState<CmsFaqItem[]>([]);
  const [faqQ, setFaqQ] = useState('');
  const [faqQBn, setFaqQBn] = useState('');
  const [faqA, setFaqA] = useState('');
  const [faqABn, setFaqABn] = useState('');
  const [faqCategory, setFaqCategory] = useState('general');
  const [faqProgramId, setFaqProgramId] = useState('');
  const [faqPublished, setFaqPublished] = useState(true);
  const [faqOrder, setFaqOrder] = useState<number>(1);
  const [editingFaqId, setEditingFaqId] = useState<string | null>(null);

  // Sections Order & Legal Pages
  const [sections, setSections] = useState<CmsHomepageSectionConfig[]>(DEFAULT_WEBSITE_SECTIONS);
  const [draggedSectionId, setDraggedSectionId] = useState<string | null>(null);
  const [privacyPolicy, setPrivacyPolicy] = useState('');
  const [privacyPolicyBn, setPrivacyPolicyBn] = useState('');
  const [termsOfService, setTermsOfService] = useState('');
  const [termsOfServiceBn, setTermsOfServiceBn] = useState('');
  const [refundPolicy, setRefundPolicy] = useState('');
  const [refundPolicyBn, setRefundPolicyBn] = useState('');
  const [userGuidelines, setUserGuidelines] = useState('');
  const [userGuidelinesBn, setUserGuidelinesBn] = useState('');

  // Contact & Global SEO
  const [seoTitle, setSeoTitle] = useState('');
  const [seoTitleBn, setSeoTitleBn] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [metaDescriptionBn, setMetaDescriptionBn] = useState('');
  const [canonicalUrl, setCanonicalUrl] = useState('');
  const [ogImageUrl, setOgImageUrl] = useState('');
  const [robotsDirective, setRobotsDirective] = useState('index,follow');
  const [contactPhone, setContactPhone] = useState('8972263462');
  const [contactEmail, setContactEmail] = useState('suman.acharya.980967@outlook.com');
  const [contactAddress, setContactAddress] = useState('Contai, Purba Medinipur, West Bengal, India');

  // Media Library
  const [mediaAssets, setMediaAssets] = useState<UploadedAsset[]>([]);
  const [loadingMedia, setLoadingMedia] = useState(false);
  const [mediaEdits, setMediaEdits] = useState<
    Record<string, { altText: string; altTextBn: string; caption: string; category: NonNullable<UploadedAsset['category']> }>
  >({});

  useEffect(() => {
    loadSettings();
  }, []);

  useEffect(() => {
    if (activeSubTab === 'media') {
      loadMedia();
    }
  }, [activeSubTab]);

  const notifySaved = (msg: string) => {
    setErrorMsg(null);
    setSavedSuccess(msg);
    setTimeout(() => setSavedSuccess(null), 4000);
  };

  const notifyError = (msg: string) => {
    setSavedSuccess(null);
    setErrorMsg(msg);
    setTimeout(() => setErrorMsg(null), 5000);
  };

  const mergeSections = (incoming?: CmsHomepageSectionConfig[]): CmsHomepageSectionConfig[] => {
    if (!Array.isArray(incoming) || incoming.length === 0) {
      return DEFAULT_WEBSITE_SECTIONS;
    }
    const existingIds = new Set(incoming.map(s => s.id));
    const merged = [...incoming].sort((a, b) => a.order - b.order);
    for (const def of DEFAULT_WEBSITE_SECTIONS) {
      if (!existingIds.has(def.id)) {
        merged.push({ ...def, order: merged.length + 1 });
      }
    }
    return merged.map((sec, idx) => ({ ...sec, order: idx + 1 }));
  };

  const loadSettings = async () => {
    try {
      setLoading(true);
      const s = await api.getSettings();
      if (s) {
        setLoadedSettings(s);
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
          setHeroDescription(cms.heroDescription || '');
          setHeroDescriptionBn(cms.heroDescriptionBn || '');
          setHeroBadge(cms.heroBadge || '');
          setHeroBadgeBn(cms.heroBadgeBn || '');
          setHeroPrimaryCtaText(cms.heroPrimaryCtaText || '');
          setHeroPrimaryCtaTextBn(cms.heroPrimaryCtaTextBn || '');
          setHeroPrimaryCtaUrl(cms.heroPrimaryCtaUrl || '');
          setHeroSecondaryCtaText(cms.heroSecondaryCtaText || '');
          setHeroSecondaryCtaTextBn(cms.heroSecondaryCtaTextBn || '');
          setHeroSecondaryCtaUrl(cms.heroSecondaryCtaUrl || '');
          setHeroBannerImage(cms.heroBannerImage || '');
          setHeroBannerAlt(cms.heroBannerAlt || '');
          setHeroBannerAltBn(cms.heroBannerAltBn || '');
          setHeroIllustrationUrl(cms.heroIllustrationUrl || '');
          setHeroMobileImageUrl(cms.heroMobileImageUrl || '');
          setPromoEnabled(Boolean(cms.promoBanner?.enabled));
          setPromoText(cms.promoBanner?.text || '');
          setPromoTextBn(cms.promoBanner?.textBn || '');
          setPromoLinkUrl(cms.promoBanner?.linkUrl || '');
          setAboutTitle(cms.aboutTitle || '');
          setAboutTitleBn(cms.aboutTitleBn || '');
          setAboutText(cms.aboutText || '');
          setAboutTextBn(cms.aboutTextBn || '');
          if (cms.appPromo) {
            setAppPromoEnabled(cms.appPromo.enabled !== false);
            setAppPromoBadge(cms.appPromo.badge || 'MOBILE APP');
            setAppPromoBadgeBn(cms.appPromo.badgeBn || 'মোবাইল অ্যাপ');
            setAppPromoTitle(cms.appPromo.title || '');
            setAppPromoTitleBn(cms.appPromo.titleBn || '');
            setAppPromoDesc(cms.appPromo.description || '');
            setAppPromoDescBn(cms.appPromo.descriptionBn || '');
            setAppPromoCtaText(cms.appPromo.ctaText || '');
            setAppPromoCtaTextBn(cms.appPromo.ctaTextBn || '');
            setAppPromoCtaUrl(cms.appPromo.ctaUrl || '/student-app');
          }
          setWhyChooseUs(Array.isArray(cms.whyChooseUs) ? cms.whyChooseUs : []);
          setTestimonials(Array.isArray(cms.testimonials) ? cms.testimonials : []);
          setFaqs(Array.isArray(cms.faqs) ? cms.faqs : []);
          setSections(mergeSections(cms.sections));
          setPrivacyPolicy(cms.legalPages?.privacyPolicy || '');
          setPrivacyPolicyBn(cms.legalPages?.privacyPolicyBn || '');
          setTermsOfService(cms.legalPages?.termsOfService || '');
          setTermsOfServiceBn(cms.legalPages?.termsOfServiceBn || '');
          setRefundPolicy(cms.legalPages?.refundPolicy || '');
          setRefundPolicyBn(cms.legalPages?.refundPolicyBn || '');
          setUserGuidelines(cms.legalPages?.userGuidelines || '');
          setUserGuidelinesBn(cms.legalPages?.userGuidelinesBn || '');
          setSeoTitle(cms.seoTitle || '');
          setSeoTitleBn(cms.seoTitleBn || '');
          setMetaDescription(cms.metaDescription || '');
          setMetaDescriptionBn(cms.metaDescriptionBn || '');
          setCanonicalUrl(cms.canonicalUrl || '');
          setOgImageUrl(cms.ogImageUrl || '');
          setRobotsDirective(cms.robotsDirective || 'index,follow');
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadMedia = async () => {
    try {
      setLoadingMedia(true);
      const list = await api.getAdminCmsMedia();
      setMediaAssets(list);
      const map: Record<string, { altText: string; altTextBn: string; caption: string; category: NonNullable<UploadedAsset['category']> }> = {};
      for (const a of list) {
        map[a.id] = {
          altText: a.altText || '',
          altTextBn: a.altTextBn || '',
          caption: a.caption || '',
          category: a.category || 'general'
        };
      }
      setMediaEdits(map);
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to load media library');
    } finally {
      setLoadingMedia(false);
    }
  };

  const handleHeroImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !canManageMedia) return;
    try {
      setUploadingImage(true);
      const res = await api.uploadFile(file, { visibility: 'public' });
      if (res?.asset?.url) {
        setHeroBannerImage(res.asset.url);
        notifySaved(t('ব্যানার ইমেজ আপলোড হয়েছে!', 'Hero banner image uploaded!'));
      }
    } catch (err) {
      notifyError(err instanceof Error ? err.message : t('ইমেজ আপলোড ব্যর্থ হয়েছে।', 'Image upload failed.'));
    } finally {
      setUploadingImage(false);
    }
  };

  const handleLibraryMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !canManageMedia) return;
    try {
      setUploadingImage(true);
      await api.uploadFile(file, { visibility: 'public' });
      await loadMedia();
      notifySaved(t('মিডিয়া ফাইল আপলোড হয়েছে।', 'Media file uploaded to library.'));
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Media upload failed');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleSaveMediaMeta = async (assetId: string) => {
    if (!canManageMedia) return;
    const draft = mediaEdits[assetId];
    if (!draft) return;
    try {
      setSaving(true);
      await api.updateAdminCmsMediaMeta(assetId, draft);
      await loadMedia();
      notifySaved(t('মিডিয়া মেটাডাটা সংরক্ষিত হয়েছে।', 'Media metadata updated.'));
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to update media metadata');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMediaAsset = async (assetId: string) => {
    if (!canManageMedia) return;
    try {
      setSaving(true);
      await api.deleteUpload(assetId);
      await loadMedia();
      notifySaved(t('মিডিয়া ফাইল মুছে ফেলা হয়েছে।', 'Media asset deleted.'));
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to delete asset');
    } finally {
      setSaving(false);
    }
  };

  const handleWorkflowTransition = async (nextStatus: 'draft' | 'published' | 'unpublished' | 'archived') => {
    try {
      setSaving(true);
      const updated = await api.updateCmsWorkflow('website', nextStatus, scheduledAt || undefined);
      setPublishStatus(updated?.websiteCms?.publishStatus || nextStatus);
      onRefreshData?.();
      notifySaved(t(`ওয়েবসাইট সিএমএস অবস্থা "${nextStatus}" করা হয়েছে।`, `Website CMS transitioned to ${nextStatus}.`));
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to update workflow');
    } finally {
      setSaving(false);
    }
  };

  const persistWebsiteSettings = async () => {
    if (!canEdit) return;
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
        heroDescription: heroDescription || undefined,
        heroDescriptionBn: heroDescriptionBn || undefined,
        heroBadge,
        heroBadgeBn,
        heroPrimaryCtaText: heroPrimaryCtaText || undefined,
        heroPrimaryCtaTextBn: heroPrimaryCtaTextBn || undefined,
        heroPrimaryCtaUrl: heroPrimaryCtaUrl || undefined,
        heroSecondaryCtaText: heroSecondaryCtaText || undefined,
        heroSecondaryCtaTextBn: heroSecondaryCtaTextBn || undefined,
        heroSecondaryCtaUrl: heroSecondaryCtaUrl || undefined,
        heroBannerImage,
        heroBannerAlt: heroBannerAlt || undefined,
        heroBannerAltBn: heroBannerAltBn || undefined,
        heroIllustrationUrl: heroIllustrationUrl || undefined,
        heroMobileImageUrl: heroMobileImageUrl || undefined,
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
        appPromo: {
          enabled: appPromoEnabled,
          badge: appPromoBadge,
          badgeBn: appPromoBadgeBn,
          title: appPromoTitle,
          titleBn: appPromoTitleBn,
          description: appPromoDesc,
          descriptionBn: appPromoDescBn,
          ctaText: appPromoCtaText,
          ctaTextBn: appPromoCtaTextBn,
          ctaUrl: appPromoCtaUrl || '/student-app'
        },
        whyChooseUs,
        testimonials,
        faqs,
        sections: sections.map((sec, idx) => ({ ...sec, order: idx + 1 })),
        legalPages: {
          privacyPolicy,
          privacyPolicyBn,
          termsOfService,
          termsOfServiceBn,
          refundPolicy,
          refundPolicyBn,
          userGuidelines,
          userGuidelinesBn
        },
        seoTitle,
        seoTitleBn,
        metaDescription,
        metaDescriptionBn,
        canonicalUrl: canonicalUrl || undefined,
        ogImageUrl,
        robotsDirective: robotsDirective || undefined
      };

      await api.updateSettings({
        contactPhone,
        contactEmail,
        contactAddress,
        websiteCms: updatedCms
      });
      onRefreshData?.();
      notifySaved(t('ওয়েবসাইট সিএমএস সফলভাবে সংরক্ষিত হয়েছে!', 'Website CMS changes saved!'));
    } catch (err) {
      console.error(err);
      notifyError(err instanceof Error ? err.message : t('ওয়েবসাইট সিএমএস সংরক্ষণ ব্যর্থ হয়েছে!', 'Failed to save website CMS!'));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistWebsiteSettings();
  };

  const handleSaveSectionsOnly = async () => {
    if (!canEdit) return;
    try {
      setSaving(true);
      const ordered = sections.map((sec, idx) => ({ ...sec, order: idx + 1 }));
      const res = await api.saveCmsSections(ordered);
      setSections(mergeSections(res.sections));
      onRefreshData?.();
      notifySaved(t('হোমপেজ সেকশন লেআউট সংরক্ষিত হয়েছে!', 'Homepage sections layout saved!'));
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Failed to save homepage sections');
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
                textBn: tTextBn.trim() || tText.trim(),
                status: tStatus,
                consentObtained: tConsentObtained,
                order: tOrder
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
          textBn: tTextBn.trim() || tText.trim(),
          status: tStatus,
          consentObtained: tConsentObtained,
          order: tOrder || prev.length + 1
        }
      ]);
    }
    setTName('');
    setTExam('');
    setTScore('');
    setTText('');
    setTTextBn('');
    setTStatus('published');
    setTConsentObtained(true);
    setTOrder(testimonials.length + 2);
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
                answerBn: faqABn.trim() || faqA.trim(),
                category: faqCategory,
                programId: faqProgramId || undefined,
                published: faqPublished,
                order: faqOrder,
                placements: item.placements && item.placements.length > 0 ? item.placements : ['home', 'faq']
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
          answerBn: faqABn.trim() || faqA.trim(),
          category: faqCategory,
          programId: faqProgramId || undefined,
          published: faqPublished,
          order: faqOrder || prev.length + 1,
          placements: ['home', 'faq']
        }
      ]);
    }
    setFaqQ('');
    setFaqQBn('');
    setFaqA('');
    setFaqABn('');
    setFaqCategory('general');
    setFaqProgramId('');
    setFaqPublished(true);
    setFaqOrder(faqs.length + 2);
  };

  // Section reorder helpers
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

  const moveSectionOrder = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= sections.length) return;
    const copy = [...sections];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    setSections(copy.map((s, i) => ({ ...s, order: i + 1 })));
  };

  if (loading) {
    return (
      <div className="p-12 flex flex-col items-center justify-center text-neutral-500 dark:text-gray-400">
        <RefreshCw className="w-6 h-6 animate-spin text-[#FF9933] mb-2" />
        <span className="text-xs font-bold">{t('ওয়েবসাইট সিএমএস লোড হচ্ছে...', 'Loading Website CMS...')}</span>
      </div>
    );
  }

  const isLegacySettingsSubtab =
    activeSubTab === 'hero' ||
    activeSubTab === 'about' ||
    activeSubTab === 'social_proof' ||
    activeSubTab === 'layout_legal';

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Header + Workflow Bar */}
      <div className="bg-white dark:bg-[#161616] p-6 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FF9933]"></span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-gray-400">
                Centralized Website CMS & SEO Control Center
              </span>
            </div>
            <h3 className="text-lg font-black text-neutral-900 dark:text-white mt-0.5">
              {t('ওয়েবসাইট কন্টেন্ট, পেজ বিল্ডার ও SEO ম্যানেজার', 'Website CMS, Page Builder & SEO Manager')}
            </h3>
            <p className="text-xs text-neutral-500 dark:text-gray-400 mt-0.5">
              {t(
                'হোমপেজ সেকশন, নিরাপদ ব্লক পেজ বিল্ডার, নেভিগেশন, শিক্ষকমণ্ডলী, রিডাইরেক্ট ও SEO কেন্দ্রীয়ভাবে পরিচালনা করুন',
                'Manage homepage sections, safe block pages, navigation, footer, faculty showcase, redirects, media & SEO centrally'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPreviewModal(true)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 text-xs font-bold text-neutral-800 dark:text-white hover:bg-neutral-50 dark:hover:bg-white/5 flex items-center gap-1.5"
            >
              <Eye className="w-3.5 h-3.5 text-[#FF9933]" />
              <span>{t('লাইভ প্রিভিউ', 'Preview Homepage')}</span>
            </button>
          </div>
        </div>

        {/* Workflow Status & Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-neutral-100 dark:border-white/10 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-neutral-500 dark:text-gray-400">{t('প্রকাশনার অবস্থা:', 'Homepage CMS Status:')}</span>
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

            {canSchedule && (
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
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canUnpublish && (
              <button
                type="button"
                disabled={saving}
                onClick={() => handleWorkflowTransition('draft')}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/20 font-bold hover:bg-amber-100"
              >
                {t('ড্রাফট', 'Draft')}
              </button>
            )}
            {canPublish && (
              <button
                type="button"
                disabled={saving}
                onClick={() => handleWorkflowTransition('published')}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 flex items-center gap-1"
              >
                <Send className="w-3 h-3" />
                <span>{t('প্রকাশ করুন', 'Publish')}</span>
              </button>
            )}
            {canArchive && (
              <button
                type="button"
                disabled={saving}
                onClick={() => handleWorkflowTransition('archived')}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-neutral-100 dark:bg-white/5 text-neutral-700 dark:text-gray-300 border border-neutral-200 dark:border-white/10 font-bold hover:bg-neutral-200 flex items-center gap-1"
              >
                <Archive className="w-3 h-3" />
                <span>{t('আর্কাইভ', 'Archive')}</span>
              </button>
            )}
          </div>
        </div>

        {savedSuccess && (
          <div className="px-4 py-2 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-xl text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{savedSuccess}</span>
          </div>
        )}
        {errorMsg && (
          <div className="px-4 py-2 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 rounded-xl text-red-800 dark:text-red-300 text-xs font-bold">
            {errorMsg}
          </div>
        )}
      </div>

      {/* CMS Sub-Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'hero', label: t('হিরো ও প্রোমো', 'Hero & Promo'), icon: Layout },
            { id: 'sections', label: t('হোমপেজ সেকশন', 'Homepage Sections'), icon: Layers },
            { id: 'pages', label: t('পেজ বিল্ডার', 'Page Builder'), icon: FileText },
            { id: 'nav_footer_faculty', label: t('মেনু, ফুটার ও শিক্ষক', 'Nav, Footer & Faculty'), icon: Menu },
            { id: 'social_proof', label: t('রিভিউ ও প্রশ্নোত্তর', 'Testimonials & FAQs'), icon: HelpCircle },
            { id: 'seo_redirects', label: t('SEO, রিডাইরেক্ট ও যোগাযোগ', 'SEO, Redirects & Contact'), icon: Link2 },
            { id: 'media', label: t('মিডিয়া লাইব্রেরি', 'Media Library'), icon: ImageIcon },
            { id: 'about', label: t('অ্যাবাউট ও অ্যাপ প্রোমো', 'About & App Promo'), icon: Sparkles },
            { id: 'layout_legal', label: t('আইনি ও নীতিমালা', 'Legal Pages'), icon: Shield }
          ] as { id: CmsSubTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
        ).map(tab => {
          const Icon = tab.icon;
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id)}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 border transition-all ${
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

      {/* Dedicated Modular Panels */}
      {activeSubTab === 'pages' && (
        <CmsPageBuilderPanel
          onNotify={notifySaved}
          onError={notifyError}
          onRefreshParent={onRefreshData}
          onPreviewPage={onPreviewPage}
        />
      )}

      {activeSubTab === 'nav_footer_faculty' && (
        <CmsNavFooterFacultyPanel
          initialNav={loadedSettings?.websiteCms?.navigationMenu}
          initialFooter={loadedSettings?.websiteCms?.footerConfig}
          onNotify={notifySaved}
          onError={notifyError}
          onRefreshParent={() => {
            loadSettings();
            onRefreshData?.();
          }}
        />
      )}

      {activeSubTab === 'sections' && (
        <div className="bg-white dark:bg-[#161616] p-6 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 dark:border-white/10 pb-3">
            <div>
              <h4 className="text-sm font-black text-neutral-900 dark:text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#FF9933]" />
                <span>{t('হোমপেজ সেকশন ক্রম ও শিডিউল (১৪টি সেকশন)', 'Homepage Sections Order, Visibility & Scheduling')}</span>
              </h4>
              <p className="text-[11px] text-neutral-500 dark:text-gray-400 mt-0.5">
                {t('ড্র্যাগ-অ্যান্ড-ড্রপ বা তীর বোতাম ব্যবহার করে সেকশন সাজান এবং সময়সূচি নির্ধারণ করুন।', 'Reorder sections via drag & drop or arrows, toggle visibility, or schedule publish/unpublish.')}
              </p>
            </div>
            {canEdit && (
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveSectionsOnly}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#FF9933] text-[#111111] font-extrabold text-xs hover:bg-[#e88725] flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{t('সেকশন সংরক্ষণ করুন', 'Save Sections')}</span>
              </button>
            )}
          </div>

          <div className="divide-y divide-neutral-100 dark:divide-white/10 text-xs">
            {sections.map((sec, idx) => (
              <div
                key={sec.id}
                draggable={canEdit}
                onDragStart={() => setDraggedSectionId(sec.id)}
                onDragOver={e => e.preventDefault()}
                onDrop={() => handleSectionDrop(sec.id)}
                className="py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-neutral-50 dark:hover:bg-white/5 px-3 rounded-xl"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <GripVertical className="w-4 h-4 text-neutral-400 cursor-grab shrink-0" />
                  <span className="font-mono text-[10px] text-neutral-400 w-6">#{idx + 1}</span>
                  <div className="min-w-0">
                    <p className="font-bold text-neutral-900 dark:text-white truncate">{sec.name}</p>
                    <p className="text-[10px] text-neutral-500 dark:text-gray-400 font-mono">
                      {sec.id} {sec.nameBn ? `· ${sec.nameBn}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {canSchedule && (
                    <>
                      <input
                        type="datetime-local"
                        value={sec.scheduledAt || ''}
                        onChange={e =>
                          setSections(prev =>
                            prev.map(s => (s.id === sec.id ? { ...s, scheduledAt: e.target.value || undefined } : s))
                          )
                        }
                        title="Scheduled Enable At"
                        className="px-2 py-1 rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-white/5 text-[10px]"
                      />
                      <input
                        type="datetime-local"
                        value={sec.unpublishAt || ''}
                        onChange={e =>
                          setSections(prev =>
                            prev.map(s => (s.id === sec.id ? { ...s, unpublishAt: e.target.value || undefined } : s))
                          )
                        }
                        title="Scheduled Disable At"
                        className="px-2 py-1 rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-white/5 text-[10px]"
                      />
                    </>
                  )}
                  <button
                    type="button"
                    disabled={!canEdit || idx === 0}
                    onClick={() => moveSectionOrder(idx, -1)}
                    className="p-1.5 rounded-lg border border-neutral-200 dark:border-white/10 text-neutral-500 disabled:opacity-30"
                    title="Move Up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={!canEdit || idx === sections.length - 1}
                    onClick={() => moveSectionOrder(idx, 1)}
                    className="p-1.5 rounded-lg border border-neutral-200 dark:border-white/10 text-neutral-500 disabled:opacity-30"
                    title="Move Down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() =>
                      setSections(prev => prev.map(s => (s.id === sec.id ? { ...s, enabled: !s.enabled } : s)))
                    }
                    className={`min-h-[34px] px-3 py-1 rounded-xl font-bold ${
                      sec.enabled
                        ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30'
                        : 'bg-neutral-100 dark:bg-white/5 text-neutral-500'
                    }`}
                  >
                    {sec.enabled ? 'Visible' : 'Hidden'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeSubTab === 'seo_redirects' && (
        <div className="space-y-6">
          {/* Global Homepage Contact & Meta SEO Card */}
          <div className="bg-white dark:bg-[#161616] p-6 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 dark:border-white/10 pb-2">
              <h4 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#FF9933]" />
                <span>{t('অফিসিয়াল যোগাযোগ ও হোমপেজ গ্লোবাল SEO', 'Official Contact & Global Homepage SEO')}</span>
              </h4>
              {(canEdit || canManageSeo) && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={persistWebsiteSettings}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#FF9933] text-[#111111] font-extrabold text-xs hover:bg-[#e88725] flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{t('যোগাযোগ ও হোমপেজ SEO সংরক্ষণ', 'Save Contact & Home SEO')}</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">
                  {t('যোগাযোগ ফোন নম্বর', 'Official Phone Number')}
                </label>
                <input
                  type="text"
                  value={contactPhone}
                  onChange={e => setContactPhone(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">
                  {t('অফিসিয়াল ইমেল', 'Official Email Address')}
                </label>
                <input
                  type="email"
                  value={contactEmail}
                  onChange={e => setContactEmail(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">
                  {t('প্রতিষ্ঠানের ঠিকানা', 'Official Academy Address')}
                </label>
                <input
                  type="text"
                  value={contactAddress}
                  onChange={e => setContactAddress(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">SEO Meta Title (EN)</label>
                <input
                  type="text"
                  value={seoTitle}
                  onChange={e => setSeoTitle(e.target.value)}
                  placeholder="PHYSICS FORWARD — Best Physics Learning Platform"
                  className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">SEO Meta Title (BN)</label>
                <input
                  type="text"
                  value={seoTitleBn}
                  onChange={e => setSeoTitleBn(e.target.value)}
                  placeholder="ফিজিক্স ফরওয়ার্ড — পদার্থবিজ্ঞান শেখার প্ল্যাটফর্ম"
                  className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">Meta Description (EN)</label>
                <textarea
                  rows={2}
                  value={metaDescription}
                  onChange={e => setMetaDescription(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">Meta Description (BN)</label>
                <textarea
                  rows={2}
                  value={metaDescriptionBn}
                  onChange={e => setMetaDescriptionBn(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">Open Graph Image URL</label>
                <input
                  type="text"
                  value={ogImageUrl}
                  onChange={e => setOgImageUrl(e.target.value)}
                  placeholder="https://.../og-cover.jpg"
                  className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">Canonical URL</label>
                  <input
                    type="text"
                    value={canonicalUrl}
                    onChange={e => setCanonicalUrl(e.target.value)}
                    placeholder="https://physicsforward.in/"
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">Robots Directive</label>
                  <input
                    type="text"
                    value={robotsDirective}
                    onChange={e => setRobotsDirective(e.target.value)}
                    placeholder="index,follow"
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white font-mono"
                  />
                </div>
              </div>
            </div>
          </div>

          <CmsSeoRedirectsPanel
            programs={programs}
            courses={courses}
            robotsConfig={loadedSettings?.websiteCms?.robotsConfig}
            analyticsConfig={loadedSettings?.websiteCms?.analyticsConfig}
            onNotify={notifySaved}
            onError={notifyError}
            onRefreshParent={() => {
              loadSettings();
              onRefreshData?.();
            }}
          />
        </div>
      )}

      {activeSubTab === 'media' && (
        <div className="bg-white dark:bg-[#161616] p-6 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 dark:border-white/10 pb-3">
            <div>
              <h4 className="text-sm font-black text-neutral-900 dark:text-white flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#FF9933]" />
                <span>{t('ওয়েবসাইট মিডিয়া লাইব্রেরি', 'Website Media Library & Asset Metadata')} ({mediaAssets.length})</span>
              </h4>
              <p className="text-[11px] text-neutral-500 dark:text-gray-400">
                {t('ইমেজ আপলোড করুন, বাংলা ও ইংরেজি Alt Text এবং ক্যাপশন যোগ করুন।', 'Upload public images and manage bilingual alt text, captions, and asset categories.')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loadMedia}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-white/10 text-xs font-bold flex items-center gap-1"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingMedia ? 'animate-spin' : ''}`} />
                <span>{t('রিফ্রেশ', 'Refresh')}</span>
              </button>
              {canManageMedia && (
                <label className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#FF9933] text-[#111111] font-extrabold text-xs cursor-pointer flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingImage ? t('আপলোড হচ্ছে...', 'Uploading...') : t('নতুন মিডিয়া আপলোড', 'Upload Media')}</span>
                  <input type="file" accept="image/*" onChange={handleLibraryMediaUpload} className="hidden" />
                </label>
              )}
            </div>
          </div>

          {mediaAssets.length === 0 ? (
            <p className="py-8 text-center text-xs text-neutral-400">
              {t('এখনো কোনো পাবলিক মিডিয়া আপলোড করা হয়নি।', 'No public media assets uploaded yet.')}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {mediaAssets.map(asset => {
                const edit = mediaEdits[asset.id] || {
                  altText: asset.altText || '',
                  altTextBn: asset.altTextBn || '',
                  caption: asset.caption || '',
                  category: asset.category || 'general'
                };
                return (
                  <div
                    key={asset.id}
                    className="p-4 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/5 space-y-3 text-xs"
                  >
                    <div className="flex items-start gap-3">
                      <img
                        src={asset.url}
                        alt={edit.altText || asset.name}
                        className="w-20 h-16 rounded-lg object-cover border border-neutral-200 dark:border-white/10 bg-white shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-neutral-900 dark:text-white truncate">{asset.name}</p>
                        <p className="text-[10px] font-mono text-neutral-500 truncate">{asset.url}</p>
                        <p className="text-[10px] text-neutral-400 mt-0.5">
                          {(asset.sizeBytes / 1024).toFixed(1)} KB · {asset.mimeType}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(asset.url).catch(() => {});
                            notifySaved(`Copied URL: ${asset.url}`);
                          }}
                          className="p-1.5 rounded-lg border border-neutral-200 dark:border-white/10 text-neutral-600 dark:text-gray-300 hover:border-[#FF9933]"
                          title="Copy Asset URL"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        {canManageMedia && (
                          <button
                            type="button"
                            onClick={() => handleDeleteMediaAsset(asset.id)}
                            className="p-1.5 rounded-lg border border-red-200 dark:border-red-500/20 text-red-500 hover:bg-red-50"
                            title="Delete Media"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={edit.altText}
                        onChange={e =>
                          setMediaEdits(prev => ({ ...prev, [asset.id]: { ...edit, altText: e.target.value } }))
                        }
                        placeholder="Alt Text (EN)"
                        className="px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                      />
                      <input
                        type="text"
                        value={edit.altTextBn}
                        onChange={e =>
                          setMediaEdits(prev => ({ ...prev, [asset.id]: { ...edit, altTextBn: e.target.value } }))
                        }
                        placeholder="Alt Text (BN)"
                        className="px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={edit.caption}
                        onChange={e =>
                          setMediaEdits(prev => ({ ...prev, [asset.id]: { ...edit, caption: e.target.value } }))
                        }
                        placeholder="Caption"
                        className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                      />
                      <select
                        value={edit.category}
                        onChange={e =>
                          setMediaEdits(prev => ({
                            ...prev,
                            [asset.id]: {
                              ...edit,
                              category: e.target.value as NonNullable<UploadedAsset['category']>
                            }
                          }))
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                      >
                        <option value="hero">Hero</option>
                        <option value="banner">Banner</option>
                        <option value="faculty">Faculty</option>
                        <option value="program">Program</option>
                        <option value="course">Course</option>
                        <option value="seo">SEO / OG</option>
                        <option value="general">General</option>
                      </select>
                    </div>
                    {canManageMedia && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleSaveMediaMeta(asset.id)}
                          className="px-3 py-1.5 rounded-lg bg-[#111111] dark:bg-[#FF9933] text-white dark:text-[#111111] font-bold text-[11px] flex items-center gap-1"
                        >
                          <Save className="w-3 h-3" />
                          <span>Save Metadata</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Legacy Form Subtabs (Hero, About & App Promo, Social Proof, Legal) */}
      {isLegacySettingsSubtab && (
        <form onSubmit={handleSaveForm} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {activeSubTab === 'hero' && (
              <>
                <div className="bg-white dark:bg-[#161616] p-6 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-4">
                  <h4 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2 border-b border-neutral-100 dark:border-white/10 pb-2">
                    <Layout className="w-4 h-4 text-[#FF9933]" />
                    <span>{t('হোমপেজ হিরো সেকশন ও হেডলাইন', 'Homepage Hero Section & CTAs')}</span>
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
                      className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs font-bold"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                        {t('সাব-হেডলাইন (বাংলা)', 'Subheadline (Bengali)')}
                      </label>
                      <textarea
                        rows={2}
                        value={heroSubheadlineBn}
                        onChange={e => setHeroSubheadlineBn(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                        {t('সাব-হেডলাইন (English)', 'Subheadline (English)')}
                      </label>
                      <textarea
                        rows={2}
                        value={heroSubheadline}
                        onChange={e => setHeroSubheadline(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                        {t('অতিরিক্ত বিবরণ (EN)', 'Hero Extended Description (EN)')}
                      </label>
                      <textarea
                        rows={2}
                        value={heroDescription}
                        onChange={e => setHeroDescription(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                        {t('অতিরিক্ত বিবরণ (BN)', 'Hero Extended Description (BN)')}
                      </label>
                      <textarea
                        rows={2}
                        value={heroDescriptionBn}
                        onChange={e => setHeroDescriptionBn(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                      />
                    </div>
                  </div>

                  {/* Primary & Secondary CTAs */}
                  <div className="p-4 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10 space-y-3 text-xs">
                    <p className="font-bold text-neutral-900 dark:text-white">Hero Action Buttons (CTAs)</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={heroPrimaryCtaText}
                        onChange={e => setHeroPrimaryCtaText(e.target.value)}
                        placeholder="Primary CTA (EN)"
                        className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                      />
                      <input
                        type="text"
                        value={heroPrimaryCtaTextBn}
                        onChange={e => setHeroPrimaryCtaTextBn(e.target.value)}
                        placeholder="Primary CTA (BN)"
                        className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                      />
                      <input
                        type="text"
                        value={heroPrimaryCtaUrl}
                        onChange={e => setHeroPrimaryCtaUrl(e.target.value)}
                        placeholder="/programs or #programs"
                        className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] font-mono"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={heroSecondaryCtaText}
                        onChange={e => setHeroSecondaryCtaText(e.target.value)}
                        placeholder="Secondary CTA (EN)"
                        className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                      />
                      <input
                        type="text"
                        value={heroSecondaryCtaTextBn}
                        onChange={e => setHeroSecondaryCtaTextBn(e.target.value)}
                        placeholder="Secondary CTA (BN)"
                        className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                      />
                      <input
                        type="text"
                        value={heroSecondaryCtaUrl}
                        onChange={e => setHeroSecondaryCtaUrl(e.target.value)}
                        placeholder="/physics-tools"
                        className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] font-mono"
                      />
                    </div>
                  </div>

                  {/* Hero Media */}
                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">
                        {t('হিরো ব্যানার ইমেজ URL বা আপলোড', 'Hero Desktop Banner Image URL')}
                      </label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={heroBannerImage}
                          onChange={e => setHeroBannerImage(e.target.value)}
                          placeholder="https://images.unsplash.com/..."
                          className="flex-1 px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white font-mono"
                        />
                        {canManageMedia && (
                          <label className="px-4 py-2.5 rounded-xl bg-neutral-100 dark:bg-white/10 hover:bg-neutral-200 text-xs font-bold text-neutral-800 dark:text-white cursor-pointer flex items-center justify-center gap-1.5 shrink-0">
                            <Upload className="w-3.5 h-3.5 text-[#FF9933]" />
                            <span>{uploadingImage ? t('আপলোড হচ্ছে...', 'Uploading...') : t('ইমেজ আপলোড', 'Upload Image')}</span>
                            <input type="file" accept="image/*" onChange={handleHeroImageUpload} className="hidden" />
                          </label>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={heroBannerAlt}
                        onChange={e => setHeroBannerAlt(e.target.value)}
                        placeholder="Hero Banner Alt Text (EN)"
                        className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                      />
                      <input
                        type="text"
                        value={heroBannerAltBn}
                        onChange={e => setHeroBannerAltBn(e.target.value)}
                        placeholder="Hero Banner Alt Text (BN)"
                        className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                      />
                      <input
                        type="text"
                        value={heroIllustrationUrl}
                        onChange={e => setHeroIllustrationUrl(e.target.value)}
                        placeholder="Optional Hero Illustration URL"
                        className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 font-mono"
                      />
                      <input
                        type="text"
                        value={heroMobileImageUrl}
                        onChange={e => setHeroMobileImageUrl(e.target.value)}
                        placeholder="Optional Mobile Banner Image URL"
                        className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 font-mono"
                      />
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
                      <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">Promo Text (English)</label>
                      <input
                        type="text"
                        value={promoText}
                        onChange={e => setPromoText(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">Promo Text (Bengali)</label>
                      <input
                        type="text"
                        value={promoTextBn}
                        onChange={e => setPromoTextBn(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                      />
                    </div>
                  </div>
                  <div className="text-xs">
                    <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">Link URL (Optional)</label>
                    <input
                      type="text"
                      value={promoLinkUrl}
                      onChange={e => setPromoLinkUrl(e.target.value)}
                      placeholder="/programs"
                      className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 font-mono"
                    />
                  </div>
                </div>
              </>
            )}

            {activeSubTab === 'about' && (
              <>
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
                        className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">About Title (BN)</label>
                      <input
                        type="text"
                        value={aboutTitleBn}
                        onChange={e => setAboutTitleBn(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                      />
                    </div>
                  </div>

                  <div className="text-xs">
                    <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">About Narrative (EN)</label>
                    <textarea
                      rows={3}
                      value={aboutText}
                      onChange={e => setAboutText(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                    />
                  </div>
                  <div className="text-xs">
                    <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">About Narrative (BN)</label>
                    <textarea
                      rows={3}
                      value={aboutTextBn}
                      onChange={e => setAboutTextBn(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                    />
                  </div>
                </div>

                {/* App Promo Section Editor */}
                <div className="bg-white dark:bg-[#161616] p-6 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-4 text-xs">
                  <div className="flex items-center justify-between border-b border-neutral-100 dark:border-white/10 pb-2">
                    <h4 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-[#FF9933]" />
                      <span>{t('মোবাইল অ্যাপ প্রোমো ব্যানার', 'Mobile App Experience Promo Section')}</span>
                    </h4>
                    <label className="flex items-center gap-2 font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={appPromoEnabled}
                        onChange={e => setAppPromoEnabled(e.target.checked)}
                        className="accent-[#FF9933]"
                      />
                      <span>{appPromoEnabled ? 'Enabled' : 'Disabled'}</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={appPromoBadge}
                      onChange={e => setAppPromoBadge(e.target.value)}
                      placeholder="Badge (EN)"
                      className="px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                    />
                    <input
                      type="text"
                      value={appPromoBadgeBn}
                      onChange={e => setAppPromoBadgeBn(e.target.value)}
                      placeholder="Badge (BN)"
                      className="px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                    />
                    <input
                      type="text"
                      value={appPromoTitle}
                      onChange={e => setAppPromoTitle(e.target.value)}
                      placeholder="Title (EN)"
                      className="px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                    />
                    <input
                      type="text"
                      value={appPromoTitleBn}
                      onChange={e => setAppPromoTitleBn(e.target.value)}
                      placeholder="Title (BN)"
                      className="px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                    />
                    <textarea
                      rows={2}
                      value={appPromoDesc}
                      onChange={e => setAppPromoDesc(e.target.value)}
                      placeholder="Description (EN)"
                      className="px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                    />
                    <textarea
                      rows={2}
                      value={appPromoDescBn}
                      onChange={e => setAppPromoDescBn(e.target.value)}
                      placeholder="Description (BN)"
                      className="px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                    />
                    <input
                      type="text"
                      value={appPromoCtaText}
                      onChange={e => setAppPromoCtaText(e.target.value)}
                      placeholder="CTA Text (EN)"
                      className="px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                    />
                    <input
                      type="text"
                      value={appPromoCtaTextBn}
                      onChange={e => setAppPromoCtaTextBn(e.target.value)}
                      placeholder="CTA Text (BN)"
                      className="px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                    />
                  </div>
                  <input
                    type="text"
                    value={appPromoCtaUrl}
                    onChange={e => setAppPromoCtaUrl(e.target.value)}
                    placeholder="/student-app"
                    className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 font-mono"
                  />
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
                        className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                      />
                      <input
                        type="text"
                        value={newWhyTitleBn}
                        onChange={e => setNewWhyTitleBn(e.target.value)}
                        placeholder="Title (BN)"
                        className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                      />
                      <input
                        type="text"
                        value={newWhyIcon}
                        onChange={e => setNewWhyIcon(e.target.value)}
                        placeholder="Icon (Atom / Target / Award)"
                        className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={newWhyDesc}
                        onChange={e => setNewWhyDesc(e.target.value)}
                        placeholder="Short description (EN)"
                        className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                      />
                      <input
                        type="text"
                        value={newWhyDescBn}
                        onChange={e => setNewWhyDescBn(e.target.value)}
                        placeholder="Short description (BN)"
                        className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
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
                        className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                      />
                      <input
                        type="text"
                        value={tExam}
                        onChange={e => setTExam(e.target.value)}
                        placeholder="Exam (e.g. WBJEE 2025)"
                        className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                      />
                      <input
                        type="text"
                        value={tScore}
                        onChange={e => setTScore(e.target.value)}
                        placeholder="Score / Rank (e.g. 98% Physics)"
                        className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <textarea
                        rows={2}
                        value={tText}
                        onChange={e => setTText(e.target.value)}
                        placeholder="Testimonial Quote (EN) *"
                        className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                      />
                      <textarea
                        rows={2}
                        value={tTextBn}
                        onChange={e => setTTextBn(e.target.value)}
                        placeholder="Testimonial Quote (BN)"
                        className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                      <select
                        value={tStatus}
                        onChange={e => setTStatus(e.target.value as 'draft' | 'published' | 'unpublished' | 'archived')}
                        className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                      >
                        <option value="published">Published (Visible)</option>
                        <option value="draft">Draft (Hidden)</option>
                        <option value="unpublished">Unpublished (Hidden)</option>
                        <option value="archived">Archived (Hidden)</option>
                      </select>
                      <input
                        type="number"
                        min={1}
                        value={tOrder}
                        onChange={e => setTOrder(Number(e.target.value) || 1)}
                        placeholder="Display Order"
                        className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                      />
                      <label className="flex items-center gap-2 font-bold cursor-pointer px-2">
                        <input
                          type="checkbox"
                          checked={tConsentObtained}
                          onChange={e => setTConsentObtained(e.target.checked)}
                          className="accent-[#FF9933]"
                        />
                        <span>Student Consent Obtained</span>
                      </label>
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
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-bold text-neutral-900 dark:text-white">
                              {item.name} · <span className="text-[#FF9933]">{item.exam}</span> ({item.score})
                            </p>
                            <span
                              className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                                (item.status || 'published') === 'published'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {item.status || 'published'}
                            </span>
                            {item.consentObtained !== false && (
                              <span className="text-[10px] text-neutral-400">Consent ✓</span>
                            )}
                          </div>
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
                              setTStatus(item.status || 'published');
                              setTConsentObtained(item.consentObtained !== false);
                              setTOrder(item.order || 1);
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
                        className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                      />
                      <input
                        type="text"
                        value={faqQBn}
                        onChange={e => setFaqQBn(e.target.value)}
                        placeholder="Question (BN)"
                        className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <textarea
                        rows={2}
                        value={faqA}
                        onChange={e => setFaqA(e.target.value)}
                        placeholder="Answer (EN) *"
                        className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                      />
                      <textarea
                        rows={2}
                        value={faqABn}
                        onChange={e => setFaqABn(e.target.value)}
                        placeholder="Answer (BN)"
                        className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-center">
                      <select
                        value={faqCategory}
                        onChange={e => setFaqCategory(e.target.value)}
                        className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                      >
                        {FAQ_CATEGORIES.map(c => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <select
                        value={faqProgramId}
                        onChange={e => setFaqProgramId(e.target.value)}
                        className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                      >
                        <option value="">All Programs</option>
                        {programs.map(p => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        value={faqOrder}
                        onChange={e => setFaqOrder(Number(e.target.value) || 1)}
                        placeholder="Order"
                        className="px-3 py-2 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                      />
                      <label className="flex items-center gap-2 font-bold cursor-pointer px-2">
                        <input
                          type="checkbox"
                          checked={faqPublished}
                          onChange={e => setFaqPublished(e.target.checked)}
                          className="accent-[#FF9933]"
                        />
                        <span>Published</span>
                      </label>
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
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-bold text-neutral-900 dark:text-white">{item.questionBn || item.question}</p>
                            {item.category && (
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-neutral-200 dark:bg-white/10">
                                {item.category}
                              </span>
                            )}
                            <span
                              className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                                item.published !== false ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                              }`}
                            >
                              {item.published !== false ? 'Published' : 'Hidden'}
                            </span>
                          </div>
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
                              setFaqCategory(item.category || 'general');
                              setFaqProgramId(item.programId || '');
                              setFaqPublished(item.published !== false);
                              setFaqOrder(item.order || 1);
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
              <div className="bg-white dark:bg-[#161616] p-6 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-4 text-xs">
                <h4 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2 border-b border-neutral-100 dark:border-white/10 pb-2">
                  <Shield className="w-4 h-4 text-[#FF9933]" />
                  <span>{t('আইনি ও নীতিমালা পেজসমূহ', 'Legal Pages Content (Privacy, Terms, Refund, Guidelines)')}</span>
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">Privacy Policy (EN)</label>
                    <textarea
                      rows={3}
                      value={privacyPolicy}
                      onChange={e => setPrivacyPolicy(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">Privacy Policy (বাংলা)</label>
                    <textarea
                      rows={3}
                      value={privacyPolicyBn}
                      onChange={e => setPrivacyPolicyBn(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">Terms of Service (EN)</label>
                    <textarea
                      rows={3}
                      value={termsOfService}
                      onChange={e => setTermsOfService(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">Terms of Service (বাংলা)</label>
                    <textarea
                      rows={3}
                      value={termsOfServiceBn}
                      onChange={e => setTermsOfServiceBn(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">Refund & Cancellation Policy (EN)</label>
                    <textarea
                      rows={3}
                      value={refundPolicy}
                      onChange={e => setRefundPolicy(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">Refund Policy (বাংলা)</label>
                    <textarea
                      rows={3}
                      value={refundPolicyBn}
                      onChange={e => setRefundPolicyBn(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">User Guidelines (EN)</label>
                    <textarea
                      rows={2}
                      value={userGuidelines}
                      onChange={e => setUserGuidelines(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-neutral-700 dark:text-gray-300 mb-1">User Guidelines (বাংলা)</label>
                    <textarea
                      rows={2}
                      value={userGuidelinesBn}
                      onChange={e => setUserGuidelinesBn(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Save All CTA (scoped to legacy settings tabs) */}
            {canEdit && (
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={loadSettings}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-neutral-300 dark:border-white/10 text-xs font-bold text-neutral-700 dark:text-gray-300 hover:bg-neutral-50 dark:hover:bg-white/5"
                >
                  {t('রিসেট', 'Reset')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[40px] px-6 py-2 bg-[#FF9933] text-[#111111] font-extrabold text-xs rounded-xl hover:bg-[#e88725] transition-all shadow-sm flex items-center gap-2"
                >
                  {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>{t('ওয়েবসাইট সিএমএস সংরক্ষণ করুন', 'Save Website CMS')}</span>
                </button>
              </div>
            )}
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
                    {heroPrimaryCtaTextBn || heroPrimaryCtaText || 'Explore Programs'}
                  </span>
                  <span className="px-3 py-1 bg-neutral-800 text-white font-bold text-[10px] rounded-lg">
                    {heroSecondaryCtaTextBn || heroSecondaryCtaText || 'Free Tools'}
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10 space-y-1 text-xs">
                <span className="text-[10px] font-mono text-neutral-400">Google Search Snippet</span>
                <p className="text-blue-700 dark:text-blue-400 font-medium text-xs line-clamp-1">
                  {seoTitle || 'PHYSICS FORWARD — Best Physics Learning Platform'}
                </p>
                <p className="text-emerald-700 dark:text-emerald-400 text-[10px]">
                  {canonicalUrl || 'https://physicsforward.in'}
                </p>
                <p className="text-neutral-500 dark:text-gray-400 text-[11px] line-clamp-2">
                  {metaDescription || 'Join PHYSICS FORWARD by Suman Acharya & Subrata Acharya in Contai, West Bengal.'}
                </p>
              </div>
            </div>
          </div>
        </form>
      )}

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
                  <img
                    src={heroBannerImage}
                    alt={heroBannerAlt || 'Hero Banner'}
                    className="w-full h-44 object-cover rounded-xl mt-3"
                  />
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
