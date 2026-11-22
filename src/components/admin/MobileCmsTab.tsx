import React, { useState, useEffect } from 'react';
import { MobileCmsConfig, Course, Program } from '../../types';
import { api } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import {
  Save,
  CheckCircle2,
  RefreshCw,
  Plus,
  Trash2,
  Sliders,
  Image,
  Bell,
  Eye,
  Edit2,
  ArrowUp,
  ArrowDown,
  GripVertical,
  Upload,
  Send,
  Archive
} from 'lucide-react';

interface MobileCmsTabProps {
  courses?: Course[];
  programs?: Program[];
}

interface MobileBannerItem {
  id: string;
  title: string;
  titleBn: string;
  subtitle: string;
  imageUrl: string;
  linkUrl: string;
  active: boolean;
}

export const MobileCmsTab: React.FC<MobileCmsTabProps> = () => {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Mobile CMS Workflow & State
  const [publishStatus, setPublishStatus] = useState<'draft' | 'published' | 'archived'>('published');
  const [announcementsTicker, setAnnouncementsTicker] = useState('');
  const [announcementsTickerBn, setAnnouncementsTickerBn] = useState('');
  const [supportPhone, setSupportPhone] = useState('8972263462');
  const [supportWhatsapp, setSupportWhatsapp] = useState('https://chat.whatsapp.com/HQiA0zocDAuL4GjFrLD7oh?mode=hqrt2');

  const [sections, setSections] = useState([
    { id: 'sec-hero', name: 'Hero Carousel Banners', enabled: true, order: 1 },
    { id: 'sec-programs', name: 'Academic Programs Grid (JEE, NEET, WBJEE, Foundation)', enabled: true, order: 2 },
    { id: 'sec-live', name: 'Upcoming Live Physics Classes', enabled: true, order: 3 },
    { id: 'sec-tools', name: 'Physics Formula Tools & Solvers', enabled: true, order: 4 },
    { id: 'sec-social', name: 'Official Connect With Us Community', enabled: true, order: 5 }
  ]);
  const [draggedSecId, setDraggedSecId] = useState<string | null>(null);

  const [banners, setBanners] = useState<MobileBannerItem[]>([
    {
      id: 'mb-1',
      title: 'Madhyamik 2026 Target Batch',
      titleBn: 'মাধ্যমিক ২০২৬ স্পেশাল টার্গেট ব্যাচ',
      subtitle: '100% Concept clarity & 10 years question solutions',
      imageUrl: 'https://images.unsplash.com/photo-1636466497217-26a8cbeaf0aa?auto=format&fit=crop&w=600&q=80',
      linkUrl: '/courses/course-10-madhyamik',
      active: true
    },
    {
      id: 'mb-2',
      title: 'JEE Mains & WBJEE Numerical Booster',
      titleBn: 'জেইই ও ডব্লিউবিজেইই নিউমেরিক্যাল বুস্টার',
      subtitle: 'Advanced problem tricks and weekly timed tests',
      imageUrl: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=600&q=80',
      linkUrl: '/courses/course-jee-mains',
      active: true
    }
  ]);

  // Add / Edit Banner Modal State
  const [showBannerModal, setShowBannerModal] = useState(false);
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerTitleBn, setBannerTitleBn] = useState('');
  const [bannerSubtitle, setBannerSubtitle] = useState('');
  const [bannerImage, setBannerImage] = useState('https://images.unsplash.com/photo-1636466497217-26a8cbeaf0aa?auto=format&fit=crop&w=600&q=80');
  const [bannerLinkUrl, setBannerLinkUrl] = useState('/courses');
  const [bannerActive, setBannerActive] = useState(true);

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
      if (s?.mobileCms) {
        setPublishStatus(s.mobileCms.publishStatus || 'published');
        setAnnouncementsTicker(s.mobileCms.announcementsTicker || '');
        setAnnouncementsTickerBn(s.mobileCms.announcementsTickerBn || '');
        setSupportPhone(s.mobileCms.supportPhone || '8972263462');
        setSupportWhatsapp(s.mobileCms.supportWhatsapp || 'https://chat.whatsapp.com/HQiA0zocDAuL4GjFrLD7oh?mode=hqrt2');
        if (s.mobileCms.sections && s.mobileCms.sections.length > 0) {
          setSections([...s.mobileCms.sections].sort((a, b) => a.order - b.order));
        }
        if (s.mobileCms.banners && s.mobileCms.banners.length > 0) {
          setBanners(s.mobileCms.banners);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleWorkflowTransition = async (nextStatus: 'draft' | 'published' | 'archived') => {
    try {
      setSaving(true);
      const updated = await api.updateCmsWorkflow('mobile', nextStatus);
      setPublishStatus(updated?.mobileCms?.publishStatus || nextStatus);
      notifySaved(t(`মোবাইল সিএমএস অবস্থা "${nextStatus}" করা হয়েছে।`, `Mobile CMS transitioned to ${nextStatus}.`));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update workflow');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSection = (secId: string) => {
    setSections(prev => prev.map(s => (s.id === secId ? { ...s, enabled: !s.enabled } : s)));
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= sections.length) return;
    const copy = [...sections];
    const [moved] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, moved);
    setSections(copy.map((s, i) => ({ ...s, order: i + 1 })));
  };

  const handleSectionDrop = (targetId: string) => {
    if (!draggedSecId || draggedSecId === targetId) return;
    const fromIdx = sections.findIndex(s => s.id === draggedSecId);
    const toIdx = sections.findIndex(s => s.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const copy = [...sections];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    setSections(copy.map((s, i) => ({ ...s, order: i + 1 })));
    setDraggedSecId(null);
  };

  const openAddBanner = () => {
    setEditingBannerId(null);
    setBannerTitle('');
    setBannerTitleBn('');
    setBannerSubtitle('');
    setBannerImage('https://images.unsplash.com/photo-1636466497217-26a8cbeaf0aa?auto=format&fit=crop&w=600&q=80');
    setBannerLinkUrl('/courses');
    setBannerActive(true);
    setShowBannerModal(true);
  };

  const openEditBanner = (b: MobileBannerItem) => {
    setEditingBannerId(b.id);
    setBannerTitle(b.title);
    setBannerTitleBn(b.titleBn);
    setBannerSubtitle(b.subtitle);
    setBannerImage(b.imageUrl);
    setBannerLinkUrl(b.linkUrl || '/courses');
    setBannerActive(b.active);
    setShowBannerModal(true);
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingBanner(true);
      const res = await api.uploadFile(file);
      if (res?.asset?.url) {
        setBannerImage(res.asset.url);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Banner image upload failed');
    } finally {
      setUploadingBanner(false);
    }
  };

  const handleSaveBanner = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bannerTitle.trim()) return;
    if (editingBannerId) {
      setBanners(prev =>
        prev.map(b =>
          b.id === editingBannerId
            ? {
                ...b,
                title: bannerTitle.trim(),
                titleBn: bannerTitleBn.trim() || bannerTitle.trim(),
                subtitle: bannerSubtitle.trim(),
                imageUrl: bannerImage.trim(),
                linkUrl: bannerLinkUrl.trim() || '/courses',
                active: bannerActive
              }
            : b
        )
      );
    } else {
      setBanners(prev => [
        {
          id: 'mb-' + Date.now(),
          title: bannerTitle.trim(),
          titleBn: bannerTitleBn.trim() || bannerTitle.trim(),
          subtitle: bannerSubtitle.trim(),
          imageUrl: bannerImage.trim(),
          linkUrl: bannerLinkUrl.trim() || '/courses',
          active: bannerActive
        },
        ...prev
      ]);
    }
    setShowBannerModal(false);
  };

  const handleToggleBannerActive = (bId: string) => {
    setBanners(prev => prev.map(b => (b.id === bId ? { ...b, active: !b.active } : b)));
  };

  const handleDeleteBanner = (bId: string) => {
    setBanners(prev => prev.filter(b => b.id !== bId));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedSuccess(null);
    try {
      const updatedMobileCms: MobileCmsConfig = {
        publishStatus,
        banners,
        announcementsTicker,
        announcementsTickerBn,
        sections: sections.map((s, idx) => ({ ...s, order: idx + 1 })),
        supportPhone,
        supportWhatsapp
      };

      await api.updateSettings({
        mobileCms: updatedMobileCms
      });
      notifySaved(t('মোবাইল অ্যাপ সিএমএস সংরক্ষিত হয়েছে!', 'Mobile App CMS updated!'));
    } catch (err) {
      console.error(err);
      setErrorMsg(t('মোবাইল সিএমএস সংরক্ষণ ব্যর্থ হয়েছে!', 'Failed to save mobile app CMS!'));
      setTimeout(() => setErrorMsg(null), 4000);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-12 flex flex-col items-center justify-center text-neutral-500 dark:text-gray-400">
        <RefreshCw className="w-6 h-6 animate-spin text-[#FF9933] mb-2" />
        <span className="text-xs font-bold">{t('মোবাইল সিএমএস লোড হচ্ছে...', 'Loading Mobile CMS...')}</span>
      </div>
    );
  }

  const firstActiveBanner = banners.find(b => b.active) || banners[0];

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Header + Workflow Bar */}
      <div className="bg-white dark:bg-[#161616] p-6 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FF9933]"></span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-gray-400">
                Mobile App CMS & Layout
              </span>
            </div>
            <h3 className="text-lg font-black text-neutral-900 dark:text-white mt-0.5">
              {t('মোবাইল অ্যাপ কন্টেন্ট ও লেআউট ম্যানেজার (Mobile App CMS)', 'Mobile App CMS & Sections Control')}
            </h3>
            <p className="text-xs text-neutral-500 dark:text-gray-400 mt-0.5">
              {t(
                'মোবাইল অ্যাপের হোমস্ক্রিন ব্যানার, ঘোষণা টিকার, সেকশন ক্রম ও দৃশ্যমানতা সরাসরি সেন্ট্রাল ব্যাকএন্ড থেকে নিয়ন্ত্রণ করুন',
                'Configure mobile carousel banners, announcement ticker, drag-and-drop section ordering, and student support channels'
              )}
            </p>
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

        {/* Workflow Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-neutral-100 dark:border-white/10 text-xs">
          <div className="flex items-center gap-2">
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
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleWorkflowTransition('draft')}
              className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/20 font-bold hover:bg-amber-100"
            >
              {t('ড্রাফট', 'Draft')}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleWorkflowTransition('published')}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 flex items-center gap-1"
            >
              <Send className="w-3 h-3" />
              <span>{t('প্রকাশ করুন', 'Publish')}</span>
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
      </div>

      <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Form Configs */}
        <div className="lg:col-span-2 space-y-6">
          {/* Section Visibility & Drag-and-Drop Reorder */}
          <div className="bg-white dark:bg-[#161616] p-6 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-4">
            <h4 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2 border-b border-neutral-100 dark:border-white/10 pb-2">
              <Sliders className="w-4 h-4 text-[#FF9933]" />
              <span>{t('মোবাইল হোমস্ক্রিন সেকশন ক্রম ও ভিজিবিলিটি', 'Home-Screen Sections Ordering & Visibility')}</span>
            </h4>

            <div className="divide-y divide-neutral-100 dark:divide-white/10 text-xs">
              {sections.map((sec, idx) => (
                <div
                  key={sec.id}
                  draggable
                  onDragStart={() => setDraggedSecId(sec.id)}
                  onDragOver={e => e.preventDefault()}
                  onDrop={() => handleSectionDrop(sec.id)}
                  className="py-3 flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing hover:bg-neutral-50 dark:hover:bg-white/5 px-2 rounded-xl"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <GripVertical className="w-4 h-4 text-neutral-400 shrink-0" />
                    <span className="font-mono text-[10px] text-neutral-400">#{idx + 1}</span>
                    <span className="font-bold text-neutral-800 dark:text-gray-200 truncate">{sec.name}</span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => moveSection(idx, -1)}
                      disabled={idx === 0}
                      className="p-1 rounded border border-neutral-200 dark:border-white/10 text-neutral-500 disabled:opacity-30"
                      title="Move up"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSection(idx, 1)}
                      disabled={idx === sections.length - 1}
                      className="p-1 rounded border border-neutral-200 dark:border-white/10 text-neutral-500 disabled:opacity-30"
                      title="Move down"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleSection(sec.id)}
                      className={`flex items-center gap-1.5 px-3 py-1 rounded-xl font-bold transition-all ${
                        sec.enabled
                          ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30'
                          : 'bg-neutral-100 dark:bg-white/5 text-neutral-500'
                      }`}
                    >
                      <span>{sec.enabled ? 'Enabled' : 'Disabled'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Promotional Banner Carousel */}
          <div className="bg-white dark:bg-[#161616] p-6 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-neutral-100 dark:border-white/10 pb-2">
              <h4 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                <Image className="w-4 h-4 text-[#FF9933]" />
                <span>
                  {t('মোবাইল ক্যারোজেল ব্যানার (Carousel Banners)', 'Mobile Carousel Banners')} ({banners.length})
                </span>
              </h4>
              <button
                type="button"
                onClick={openAddBanner}
                className="px-3 py-1 rounded-lg bg-[#FF9933] text-[#111111] font-extrabold text-xs flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('ব্যানার যোগ করুন', 'Add Banner')}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {banners.map(b => (
                <div
                  key={b.id}
                  className={`p-3 bg-neutral-50 dark:bg-white/5 rounded-xl border text-xs space-y-2 ${
                    b.active ? 'border-neutral-200 dark:border-white/10' : 'border-neutral-200 dark:border-white/5 opacity-65'
                  }`}
                >
                  <div className="aspect-video bg-neutral-200 dark:bg-white/10 rounded-lg overflow-hidden relative">
                    <img src={b.imageUrl} alt={b.title} className="w-full h-full object-cover" />
                    <span
                      className={`absolute top-2 right-2 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        b.active ? 'bg-emerald-600 text-white' : 'bg-neutral-800 text-neutral-200'
                      }`}
                    >
                      {b.active ? 'Active' : 'Paused'}
                    </span>
                  </div>
                  <div>
                    <h5 className="font-bold text-neutral-900 dark:text-white line-clamp-1">{b.titleBn || b.title}</h5>
                    <p className="text-[11px] text-neutral-500 dark:text-gray-400 line-clamp-1">{b.subtitle}</p>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => handleToggleBannerActive(b.id)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                        b.active
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-400'
                          : 'bg-neutral-200 text-neutral-700 dark:bg-white/10 dark:text-gray-300'
                      }`}
                    >
                      {b.active ? t('বন্ধ করুন', 'Pause') : t('সক্রিয় করুন', 'Activate')}
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditBanner(b)}
                        className="text-neutral-500 hover:text-[#FF9933] p-1"
                        title="Edit banner"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBanner(b.id)}
                        className="text-neutral-400 hover:text-red-500 p-1"
                        title="Delete banner"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Broadcast Ticker & Support Channels */}
          <div className="bg-white dark:bg-[#161616] p-6 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-4">
            <h4 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2 border-b border-neutral-100 dark:border-white/10 pb-2">
              <Bell className="w-4 h-4 text-[#FF9933]" />
              <span>{t('ঘোষণা টিকার ও স্টুডেন্ট হেল্পলাইন', 'Announcement Ticker & Helpline')}</span>
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                  {t('টপ স্ক্রলিং ঘোষণা টিকার (বাংলা)', 'Top Announcement Ticker (Bengali)')}
                </label>
                <input
                  type="text"
                  value={announcementsTickerBn}
                  onChange={e => setAnnouncementsTickerBn(e.target.value)}
                  placeholder="আজ সন্ধ্যা ৭:০০ টায় চলতড়িৎ লাইভ ক্লাস অনুষ্ঠিত হবে..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                  {t('টপ ঘোষণা টিকার (English)', 'Top Announcement Ticker (English)')}
                </label>
                <input
                  type="text"
                  value={announcementsTicker}
                  onChange={e => setAnnouncementsTicker(e.target.value)}
                  placeholder="Live Current Electricity Masterclass today at 7:00 PM..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                  {t('স্টুডেন্ট সাপোর্ট হেল্পলাইন ফোন *', 'Student Support Phone *')}
                </label>
                <input
                  type="text"
                  required
                  value={supportPhone}
                  onChange={e => setSupportPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 dark:text-gray-300 mb-1">
                  {t('জরুরী সাপোর্ট হোয়াটসঅ্যাপ লিঙ্ক *', 'Emergency WhatsApp Link *')}
                </label>
                <input
                  type="url"
                  required
                  value={supportWhatsapp}
                  onChange={e => setSupportWhatsapp(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white text-xs font-mono"
                />
              </div>
            </div>
          </div>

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
              <span>{t('মোবাইল কনফিগ সংরক্ষণ করুন', 'Save Mobile CMS')}</span>
            </button>
          </div>
        </div>

        {/* Right Col: Mobile App Mockup Preview */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#161616] p-5 rounded-2xl border border-neutral-200 dark:border-white/10 shadow-xs space-y-4 sticky top-6">
            <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-gray-400 flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-[#FF9933]" />
              <span>Mobile Simulation Preview</span>
            </h4>

            {/* Simulated Phone Shell */}
            <div className="w-full max-w-[280px] mx-auto rounded-3xl border-4 border-neutral-800 bg-neutral-100 overflow-hidden shadow-xl p-3 space-y-3">
              {/* App Bar */}
              <div className="flex items-center justify-between border-b border-neutral-200 pb-2">
                <span className="text-xs font-black text-neutral-900">PHYSICS FORWARD</span>
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              </div>

              {/* Ticker */}
              {(announcementsTickerBn || announcementsTicker) && (
                <div className="bg-[#FF9933]/15 text-neutral-800 text-[10px] font-bold p-1.5 rounded-lg truncate">
                  {announcementsTickerBn || announcementsTicker}
                </div>
              )}

              {/* Banner Carousel Card */}
              {firstActiveBanner && (
                <div className="rounded-xl overflow-hidden shadow-xs relative aspect-[16/9]">
                  <img src={firstActiveBanner.imageUrl} alt="banner" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent p-2 flex flex-col justify-end text-white">
                    <span className="text-[10px] font-bold">{firstActiveBanner.titleBn || firstActiveBanner.title}</span>
                  </div>
                </div>
              )}

              {/* Enabled Sections Summary */}
              <div className="space-y-1.5">
                {sections
                  .filter(s => s.enabled)
                  .map(s => (
                    <div
                      key={s.id}
                      className="px-2.5 py-1.5 bg-white rounded-lg border border-neutral-200 text-[10px] font-bold text-neutral-800 truncate"
                    >
                      {s.name}
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      </form>

      {/* Add / Edit Banner Modal */}
      {showBannerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-[#161616] rounded-2xl max-w-md w-full p-6 border border-neutral-200 dark:border-white/10 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-neutral-900 dark:text-white">
              {editingBannerId
                ? t('মোবাইল ব্যানার সম্পাদনা করুন', 'Edit Mobile Carousel Banner')
                : t('নতুন মোবাইল ব্যানার যুক্ত করুন', 'Add Mobile Carousel Banner')}
            </h3>

            <form onSubmit={handleSaveBanner} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-700 dark:text-gray-300 mb-1">Title (Bengali)</label>
                <input
                  type="text"
                  value={bannerTitleBn}
                  onChange={e => setBannerTitleBn(e.target.value)}
                  placeholder="মাধ্যমিক ২০২৬ বিশেষ টেস্ট সিরিজ"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-neutral-700 dark:text-gray-300 mb-1">Title (English) *</label>
                <input
                  type="text"
                  required
                  value={bannerTitle}
                  onChange={e => setBannerTitle(e.target.value)}
                  placeholder="Madhyamik 2026 Special Test Series"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-neutral-700 dark:text-gray-300 mb-1">Subtitle</label>
                <input
                  type="text"
                  value={bannerSubtitle}
                  onChange={e => setBannerSubtitle(e.target.value)}
                  placeholder="100% Concept clarity"
                  className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-neutral-700 dark:text-gray-300 mb-1">Image URL or Upload</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={bannerImage}
                    onChange={e => setBannerImage(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white font-mono"
                  />
                  <label className="px-3 py-2 rounded-xl bg-neutral-100 dark:bg-white/10 font-bold cursor-pointer flex items-center gap-1 shrink-0">
                    <Upload className="w-3.5 h-3.5 text-[#FF9933]" />
                    <span>{uploadingBanner ? '...' : 'Upload'}</span>
                    <input type="file" accept="image/*" onChange={handleBannerUpload} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block font-semibold text-neutral-700 dark:text-gray-300 mb-1">Target Link</label>
                  <input
                    type="text"
                    value={bannerLinkUrl}
                    onChange={e => setBannerLinkUrl(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5 text-neutral-900 dark:text-white font-mono"
                  />
                </div>
                <label className="flex items-center gap-2 pt-4 font-bold text-neutral-800 dark:text-gray-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bannerActive}
                    onChange={e => setBannerActive(e.target.checked)}
                    className="accent-[#FF9933]"
                  />
                  <span>{t('ব্যানার সক্রিয়', 'Banner Active')}</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBannerModal(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-white/10 font-semibold text-neutral-700 dark:text-gray-300"
                >
                  {t('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#FF9933] text-[#111111] font-extrabold rounded-xl hover:bg-[#e88725]"
                >
                  {t('ব্যানার সংরক্ষণ', 'Save Banner')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
