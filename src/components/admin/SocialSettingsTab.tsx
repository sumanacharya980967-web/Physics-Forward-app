import React, { useState, useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { SocialChannel, SocialChannelPlacements } from '../../types';
import { OFFICIAL_SOCIAL_CHANNELS } from '../../data/mockData';
import { api } from '../../services/api';
import { SocialPlatformIcon } from '../social/OfficialSocialChannels';
import { CriticalConfirmModal, CriticalConfirmConfig } from './CriticalConfirmModal';
import {
  ExternalLink,
  CheckCircle2,
  Save,
  RotateCcw,
  Check,
  Eye,
  EyeOff,
  Link as LinkIcon,
  ShieldCheck,
  AlertCircle,
  ArrowUp,
  ArrowDown
} from 'lucide-react';

const PLACEMENT_OPTIONS: { key: keyof SocialChannelPlacements; label: string }[] = [
  { key: 'website', label: 'Website Section' },
  { key: 'footer', label: 'Website Footer' },
  { key: 'mobileApp', label: 'Mobile App' },
  { key: 'aboutPage', label: 'About Section' },
  { key: 'contactPage', label: 'Contact Section' },
  { key: 'studentDashboard', label: 'Student Portal' },
  { key: 'teacherPanel', label: 'Teacher Panel' }
];

function validateExternalUrl(raw: string): { valid: boolean; error?: string; normalized?: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, error: 'URL is required.' };
  }
  if (/[<>]/.test(trimmed) || /javascript:|data:|vbscript:/i.test(trimmed)) {
    return { valid: false, error: 'Unsafe script or HTML characters are not allowed.' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, error: 'URL must start with https:// or http://' };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, error: 'Please enter a valid URL starting with https://' };
  }
}

export const SocialSettingsTab: React.FC = () => {
  const { t, lang } = useLanguage();
  const [channels, setChannels] = useState<SocialChannel[]>(OFFICIAL_SOCIAL_CHANNELS);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editHandle, setEditHandle] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editButtonText, setEditButtonText] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editDescBn, setEditDescBn] = useState('');
  const [editPlacements, setEditPlacements] = useState<SocialChannelPlacements>({});
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [criticalConfirm, setCriticalConfirm] = useState<CriticalConfirmConfig | null>(null);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const settings = await api.getSettings();
        if (settings.socialChannels && settings.socialChannels.length > 0) {
          setChannels([...settings.socialChannels].sort((a, b) => (a.order || 99) - (b.order || 99)));
        }
      } catch (err) {
        console.error('Error fetching social settings:', err);
      }
    };
    fetchSettings();
  }, []);

  const showSuccessMessage = (msg?: string) => {
    setErrorMsg(null);
    setSavedSuccess(
      msg || t('সোশ্যাল চ্যানেল সেটিংস সেন্ট্রাল ডেটাবেসে সংরক্ষিত হয়েছে!', 'Social channel settings saved to central database successfully!')
    );
    setTimeout(() => setSavedSuccess(null), 3500);
  };

  const handleToggleChannel = async (channelId: string) => {
    const target = channels.find(c => c.id === channelId);
    if (!target) return;
    const nextEnabled = !target.enabled;
    setChannels(prev => prev.map(c => (c.id === channelId ? { ...c, enabled: nextEnabled } : c)));

    try {
      const updatedSettings = await api.updateSocialChannel({
        id: channelId,
        enabled: nextEnabled
      });
      if (updatedSettings.socialChannels) {
        setChannels([...updatedSettings.socialChannels].sort((a, b) => (a.order || 99) - (b.order || 99)));
      }
      showSuccessMessage();
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Failed to toggle channel visibility');
    }
  };

  const handleMoveChannel = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= channels.length) return;
    const next = [...channels];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    const reordered = next.map((c, idx) => ({ ...c, order: idx + 1 }));
    setChannels(reordered);

    try {
      const updatedSettings = await api.reorderSocialChannels(reordered.map(c => c.id));
      if (updatedSettings.socialChannels) {
        setChannels([...updatedSettings.socialChannels].sort((a, b) => (a.order || 99) - (b.order || 99)));
      }
      showSuccessMessage(t('চ্যানেল প্রদর্শন ক্রম আপডেট হয়েছে!', 'Channel display order updated!'));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to reorder channels');
    }
  };

  const startEditing = (channel: SocialChannel) => {
    setErrorMsg(null);
    setEditingId(channel.id);
    setEditName(channel.name);
    setEditHandle(channel.handle);
    setEditUrl(channel.url);
    setEditButtonText(channel.buttonText);
    setEditDesc(channel.description);
    setEditDescBn(channel.descriptionBn || '');
    setEditPlacements({
      website: channel.placements?.website !== false,
      footer: channel.placements?.footer !== false,
      mobileApp: channel.placements?.mobileApp !== false,
      aboutPage: channel.placements?.aboutPage !== false,
      contactPage: channel.placements?.contactPage !== false,
      studentDashboard: channel.placements?.studentDashboard !== false,
      teacherPanel: channel.placements?.teacherPanel !== false
    });
  };

  const cancelEditing = () => {
    setEditingId(null);
    setErrorMsg(null);
  };

  const handleSaveChannel = async (channelId: string) => {
    const check = validateExternalUrl(editUrl);
    if (!check.valid || !check.normalized) {
      setErrorMsg(check.error || 'Invalid URL');
      return;
    }
    setErrorMsg(null);
    setIsSaving(true);
    try {
      const updatedSettings = await api.updateSocialChannel({
        id: channelId,
        name: editName.trim(),
        handle: editHandle.trim(),
        url: check.normalized,
        buttonText: editButtonText.trim(),
        description: editDesc.trim(),
        descriptionBn: editDescBn.trim(),
        placements: editPlacements
      });
      if (updatedSettings.socialChannels) {
        setChannels([...updatedSettings.socialChannels].sort((a, b) => (a.order || 99) - (b.order || 99)));
      }
      setEditingId(null);
      showSuccessMessage();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error saving social channel');
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetToOfficial = async () => {
    setIsSaving(true);
    setErrorMsg(null);
    try {
      setChannels(OFFICIAL_SOCIAL_CHANNELS);
      await api.updateSettings({
        socialChannels: OFFICIAL_SOCIAL_CHANNELS,
        socialLinks: {
          youtube: 'https://www.youtube.com/@sumanacharya_physicsforward',
          facebook: 'https://www.facebook.com/physicsforward',
          instagram: 'https://www.instagram.com/physicsforward?igsh=dGN3MGFja3Jva2M0',
          telegram: 'https://t.me/sumanacharya_physicsforward',
          whatsappChannel: 'https://whatsapp.com/channel/0029VbCCCCTGehELHL83HU3K',
          whatsappGroup: 'https://chat.whatsapp.com/HQiA0zocDAuL4GjFrLD7oh?mode=hqrt2',
          whatsapp: 'https://chat.whatsapp.com/HQiA0zocDAuL4GjFrLD7oh?mode=hqrt2'
        }
      });
      setEditingId(null);
      showSuccessMessage(t('অফিসিয়াল লিঙ্কসমূহ ডিফল্টে রিসেট হয়েছে!', 'Reset to verified official PHYSICS FORWARD links!'));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to reset channels');
    } finally {
      setIsSaving(false);
    }
  };

  const requestResetToOfficial = () => {
    setCriticalConfirm({
      title: t('অফিসিয়াল সোশ্যাল লিঙ্কে রিসেট করুন', 'Reset Social Channels to Official Defaults'),
      description: t(
        'এটি আপনার সমস্ত কাস্টম সোশ্যাল চ্যানেল URL ও অবস্থান সেটিংস মুছে অফিসিয়াল ডিফল্ট লিঙ্কগুলো পুনঃস্থাপন করবে।',
        'This will overwrite any custom channel names, URLs, and placement overrides with verified official PHYSICS FORWARD links.'
      ),
      confirmLabel: t('ডিফল্টে রিসেট করুন', 'Reset to Defaults'),
      dangerTone: 'warning',
      onConfirm: handleResetToOfficial
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white dark:bg-[#161616] p-6 rounded-3xl border border-neutral-200 dark:border-white/10 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600 bg-emerald-50 dark:bg-emerald-500/15 dark:text-emerald-400 px-2 py-0.5 rounded-md">
              Central Real-Time Sync • URL Validated
            </span>
          </div>
          <h3 className="text-xl font-black text-neutral-900 dark:text-white mt-1">
            {t('অফিসিয়াল সোশ্যাল মিডিয়া ও কমিউনিটি হ্যান্ডেল সেটিংস', 'Social Media Settings')}
          </h3>
          <p className="text-xs text-neutral-500 dark:text-gray-400 mt-1 max-w-2xl">
            {t(
              'ওয়েবসাইট, ফুটার, মোবাইল অ্যাপ, অ্যাবাউট/কন্ট্যাক্ট পেজ ও টিচার/স্টুডেন্ট পোর্টালে প্রদর্শিত অফিসিয়াল চ্যানেলের নাম, বিবরণ, লিঙ্ক ও অবস্থান পরিচালনা করুন।',
              'Edit official URLs, display names, descriptions, ordering, and placement visibility across Website, Footer, Mobile App, About/Contact sections, Student Portal, and Teacher Panel.'
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={requestResetToOfficial}
            disabled={isSaving}
            className="px-3.5 py-2 text-xs font-bold text-neutral-700 dark:text-gray-200 bg-neutral-100 dark:bg-white/10 hover:bg-neutral-200 dark:hover:bg-white/15 rounded-xl flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t('অফিসিয়াল ডিফল্টে ফিরুন', 'Reset to Official Links')}</span>
          </button>
        </div>
      </div>

      {/* Feedback banners */}
      {savedSuccess && (
        <div className="p-3 bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-bold rounded-2xl flex items-center gap-2 animate-in fade-in">
          <Check className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{savedSuccess}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs font-bold rounded-2xl flex items-center gap-2 animate-in fade-in">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Channel Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {channels.map((channel, idx) => {
          const isEditing = editingId === channel.id;
          const activePlacementCount = PLACEMENT_OPTIONS.filter(
            p => channel.placements?.[p.key] !== false
          ).length;

          return (
            <div
              key={channel.id}
              className={`bg-white rounded-3xl border transition-all p-5 flex flex-col justify-between ${
                channel.enabled
                  ? 'border-neutral-200 shadow-xs'
                  : 'border-neutral-200 bg-neutral-50/60 opacity-75'
              }`}
            >
              <div className="space-y-4">
                {/* Header: Icon, Name, Order & Toggle */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="shrink-0 p-1 rounded-2xl bg-neutral-50 border border-neutral-200">
                      <SocialPlatformIcon platformId={channel.id} size={36} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-extrabold text-sm text-neutral-900 truncate">
                          {channel.name}
                        </span>
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#FF9933] shrink-0" />
                      </div>
                      <p className="text-xs font-mono text-[#FF9933] truncate">
                        {channel.handle}
                      </p>
                    </div>
                  </div>

                  {/* Reorder + Toggle Visibility Switch */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleMoveChannel(idx, -1)}
                      disabled={idx === 0}
                      title="Move up"
                      className="p-1.5 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-100 disabled:opacity-30"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveChannel(idx, 1)}
                      disabled={idx === channels.length - 1}
                      title="Move down"
                      className="p-1.5 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-100 disabled:opacity-30"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => handleToggleChannel(channel.id)}
                      title={channel.enabled ? 'Click to disable' : 'Click to enable'}
                      className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold transition-all ${
                        channel.enabled
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : 'bg-neutral-200 text-neutral-600 border border-neutral-300'
                      }`}
                    >
                      {channel.enabled ? (
                        <>
                          <Eye className="w-3 h-3 text-emerald-600" />
                          <span>Enabled</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3 h-3 text-neutral-500" />
                          <span>Disabled</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Edit Form or Display Info */}
                {isEditing ? (
                  <div className="space-y-3 pt-2 border-t border-neutral-100">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-neutral-700 mb-1">
                          {t('প্রদর্শিত নাম (Display Name)', 'Display Name')}
                        </label>
                        <input
                          type="text"
                          value={editName}
                          onChange={e => setEditName(e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-xl border border-neutral-300 focus:outline-none focus:border-[#FF9933]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-neutral-700 mb-1">
                          {t('হ্যান্ডেল / সাব-লেবেল', 'Handle')}
                        </label>
                        <input
                          type="text"
                          value={editHandle}
                          onChange={e => setEditHandle(e.target.value)}
                          className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-neutral-300 focus:outline-none focus:border-[#FF9933]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-neutral-700 mb-1">
                        {t('অফিসিয়াল URL (HTTPS)', 'Official URL *')}
                      </label>
                      <input
                        type="url"
                        value={editUrl}
                        onChange={e => setEditUrl(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-neutral-300 focus:outline-none focus:border-[#FF9933]"
                        placeholder="https://..."
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-neutral-700 mb-1">
                        {t('বাটন লেবেল (Button Text)', 'Button Text')}
                      </label>
                      <input
                        type="text"
                        value={editButtonText}
                        onChange={e => setEditButtonText(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-neutral-300 focus:outline-none focus:border-[#FF9933]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-neutral-700 mb-1">
                          {t('বিবরণ (English)', 'Description (EN)')}
                        </label>
                        <textarea
                          rows={2}
                          value={editDesc}
                          onChange={e => setEditDesc(e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-xl border border-neutral-300 focus:outline-none focus:border-[#FF9933]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-neutral-700 mb-1">
                          {t('বিবরণ (বাংলা)', 'Description (BN)')}
                        </label>
                        <textarea
                          rows={2}
                          value={editDescBn}
                          onChange={e => setEditDescBn(e.target.value)}
                          className="w-full px-3 py-2 text-xs rounded-xl border border-neutral-300 focus:outline-none focus:border-[#FF9933]"
                        />
                      </div>
                    </div>

                    {/* Where This Link Appears */}
                    <div className="p-3 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-2">
                      <span className="block text-[11px] font-bold text-neutral-800">
                        {t('কোথায় প্রদর্শিত হবে (Placement Visibility)', 'Appear On Interfaces')}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {PLACEMENT_OPTIONS.map(opt => {
                          const checked = editPlacements[opt.key] !== false;
                          return (
                            <label
                              key={opt.key}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer border transition-colors ${
                                checked
                                  ? 'bg-orange-50 border-[#FF9933] text-neutral-900'
                                  : 'bg-white border-neutral-200 text-neutral-500'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={e =>
                                  setEditPlacements(prev => ({ ...prev, [opt.key]: e.target.checked }))
                                }
                                className="accent-[#FF9933]"
                              />
                              <span>{opt.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    {/* Live Preview & Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      {validateExternalUrl(editUrl).valid && (
                        <a
                          href={editUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] font-bold text-[#FF9933] hover:underline flex items-center gap-1"
                        >
                          <span>Preview Link</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      <div className="flex items-center gap-2 ml-auto">
                        <button
                          type="button"
                          onClick={cancelEditing}
                          className="px-3 py-1.5 rounded-xl border border-neutral-300 text-xs font-semibold text-neutral-600 hover:bg-neutral-100"
                        >
                          {t('বাতিল', 'Cancel')}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveChannel(channel.id)}
                          disabled={isSaving}
                          className="px-4 py-1.5 rounded-xl bg-[#FF9933] text-black text-xs font-extrabold hover:bg-[#ffaa55] flex items-center gap-1 shadow-xs"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>{isSaving ? 'সংরক্ষণ...' : t('সংরক্ষণ করুন', 'Save Changes')}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5 pt-2 border-t border-neutral-100">
                    <p className="text-xs text-neutral-600 leading-relaxed">
                      {t(channel.descriptionBn || channel.description, channel.description)}
                    </p>

                    <div className="flex items-center gap-2 text-xs text-neutral-500 font-mono bg-neutral-50 p-2 rounded-xl truncate border border-neutral-200/60">
                      <LinkIcon className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                      <span className="truncate">{channel.url}</span>
                    </div>

                    <p className="text-[10px] text-neutral-500 font-semibold">
                      Visible on {activePlacementCount}/{PLACEMENT_OPTIONS.length} placements
                    </p>
                  </div>
                )}
              </div>

              {/* Bottom Actions: Preview Button & Edit Button */}
              {!isEditing && (
                <div className="pt-4 border-t border-neutral-100 flex items-center justify-between gap-3 mt-4">
                  <button
                    onClick={() => startEditing(channel)}
                    className="text-xs font-bold text-neutral-700 hover:text-black hover:underline"
                  >
                    {t('সম্পাদনা ও সেটিংস (Edit)', 'Edit Name, Link & Placements')}
                  </button>

                  <div className="flex items-center gap-2">
                    <a
                      href={channel.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl text-xs font-bold text-white flex items-center gap-1 hover:brightness-110 shadow-xs"
                      style={{
                        backgroundColor: channel.accentColor === '#FF0000' ? '#E50914' : channel.accentColor
                      }}
                    >
                      <span>{channel.buttonText}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Guidelines & Analytics Readiness Box */}
      <div className="bg-neutral-900 text-neutral-300 p-6 rounded-3xl text-xs space-y-2 border border-neutral-800">
        <div className="flex items-center gap-2 text-[#FF9933] font-bold">
          <ShieldCheck className="w-4 h-4" />
          <span>Official Social Handle Security & API Protocol</span>
        </div>
        <p className="leading-relaxed">
          All external URLs are validated server-side (`http://` / `https://` only, script-stripped) and audited. Social engagement/follower metrics are not fabricated or scraped—live social analytics require official platform OAuth/API credentials if connected later.
        </p>
      </div>
      <CriticalConfirmModal config={criticalConfirm} lang={lang} onClose={() => setCriticalConfirm(null)} />
    </div>
  );
};
