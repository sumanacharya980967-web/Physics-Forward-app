import React, { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { Atom, Phone, Mail, MapPin, ArrowRight, ShieldCheck, X } from 'lucide-react';
import { CompactFooterSocialIcons } from '../social/OfficialSocialChannels';
import { AppSettings, Board, Program } from '../../types';

interface FooterProps {
  settings?: AppSettings;
  boards?: Board[];
  programs?: Program[];
  onNavigatePath?: (target: string) => void;
}

function isSafeFooterHref(target?: string): boolean {
  if (!target) return false;
  const trimmed = target.trim();
  return trimmed.startsWith('/') || trimmed.startsWith('#') || /^https?:\/\//i.test(trimmed);
}

export const Footer: React.FC<FooterProps> = ({ settings, boards = [], programs = [], onNavigatePath }) => {
  const { t, tKey, resolveContent } = useLanguage();
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | 'refund' | 'guidelines' | null>(null);

  const brandName = settings?.brandName || 'PHYSICS FORWARD';
  const brandParts = brandName.split(' ');
  const brandFirst = brandParts[0] || 'PHYSICS';
  const brandRest = brandParts.slice(1).join(' ') || 'FORWARD';
  const phone = settings?.contactPhone || '8972263462';
  const email = settings?.contactEmail || 'suman.acharya.980967@outlook.com';
  const address = settings?.contactAddress || 'Contai, Purba Medinipur, West Bengal, India';
  const activeBoards = boards.filter(b => b.active);
  const activePrograms = programs.filter(p => p.active && !p.archived).slice(0, 6);
  const footerCfg = settings?.websiteCms?.footerConfig;
  const cmsColumns = (footerCfg?.columns || [])
    .slice()
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  const handleFooterLinkClick = (target: string, openInNewTab?: boolean) => {
    if (!isSafeFooterHref(target)) return;
    if (/^https?:\/\//i.test(target)) {
      if (openInNewTab) {
        const a = document.createElement('a');
        a.href = target;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.click();
      } else {
        window.location.assign(target);
      }
      return;
    }
    if (onNavigatePath) {
      onNavigatePath(target);
    } else if (target.startsWith('#')) {
      document.getElementById(target.slice(1))?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const legalPages = settings?.websiteCms?.legalPages || {
    privacyPolicy:
      'PHYSICS FORWARD collects only essential student contact and enrollment records to deliver live classes, study materials, and assessment analytics. Payment credentials are never stored directly on our servers.',
    termsOfService:
      'Enrolled students receive single-user access to recorded lectures, downloadable study handouts, and timed online mock tests for the validity period of their chosen batch.',
    refundPolicy:
      'Course fee refund requests are eligible within 7 days of enrollment prior to accessing 25% of downloadable materials, processed by Finance Admin with an audit invoice.',
    userGuidelines:
      'Maintain academic integrity during online mock tests and respectful conduct in live classes and doubt discussions.'
  };

  const resolveLegalBody = () => {
    if (!legalModal) return { text: '', isFallback: false, isMissing: false, resolvedLanguage: 'en' };
    if (legalModal === 'privacy') {
      return resolveContent('legal_page', 'privacyPolicy', 'body', legalPages.privacyPolicyBn, legalPages.privacyPolicy);
    }
    if (legalModal === 'terms') {
      return resolveContent('legal_page', 'termsOfService', 'body', legalPages.termsOfServiceBn, legalPages.termsOfService);
    }
    if (legalModal === 'refund') {
      return resolveContent('legal_page', 'refundPolicy', 'body', legalPages.refundPolicyBn, legalPages.refundPolicy);
    }
    return resolveContent(
      'legal_page',
      'userGuidelines',
      'body',
      legalPages.userGuidelinesBn,
      legalPages.userGuidelines ||
        'Maintain academic integrity during online mock tests and respectful conduct in live classes and doubt discussions.'
    );
  };
  const resolvedLegal = resolveLegalBody();

  return (
    <footer className="bg-[#111111] text-white border-t border-neutral-800">
      {/* Upper Consultation CTA */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 border-b border-neutral-800">
        <div className="bg-neutral-900/80 rounded-2xl p-6 sm:p-8 border border-neutral-800 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-1 text-center md:text-left">
            <h3 className="text-xl font-bold tracking-tight">
              {t(
                `ভৌতবিজ্ঞান ও পদার্থবিদ্যায় সেরা প্রস্তুতির জন্য যোগাযোগ করো`,
                `Connect with ${brandName} for Physics Mastery`
              )}
            </h3>
            <p className="text-neutral-400 text-sm">
              {t(
                footerCfg?.taglineOverrideBn ||
                  settings?.footerBranding ||
                  'পশ্চিমবঙ্গ মধ্যশিক্ষা পর্ষদ ও উচ্চমাধ্যমিকের নিয়মিত লাইভ ও অফলাইন সাপোর্ট।',
                footerCfg?.taglineOverride ||
                  settings?.footerBranding ||
                  'Dedicated academic guidance for school boards & competitive entrance exams.'
              )}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <a
              href={`tel:${phone}`}
              className="inline-flex items-center gap-2 bg-[#FF9933] text-black font-bold text-sm px-5 py-2.5 rounded-xl hover:bg-[#ffaa55] transition-all shadow-md shadow-orange-500/10"
            >
              <Phone className="w-4 h-4" />
              <span>{t(`কল করো: ${phone}`, `Call: ${phone}`)}</span>
            </a>
            <a
              href={`mailto:${email}`}
              className="inline-flex items-center gap-2 bg-neutral-800 text-white font-semibold text-sm px-4 py-2.5 rounded-xl hover:bg-neutral-700 transition-all border border-neutral-700"
            >
              <Mail className="w-4 h-4 text-[#FF9933]" />
              <span>{t('ইমেল পাঠাও', 'Email Us')}</span>
            </a>
          </div>
        </div>
      </div>

      {/* Main Footer Links */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Brand & Mission */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#FF9933] flex items-center justify-center text-black">
                <Atom className="w-5 h-5" />
              </div>
              <span className="font-extrabold text-xl tracking-tight text-white">
                {brandFirst} <span className="text-[#FF9933]">{brandRest}</span>
              </span>
            </div>
            <p className="text-sm font-semibold text-[#FF9933]">
              “{t(settings?.taglineBn || 'পদার্থবিজ্ঞান বোঝো, এগিয়ে চলো।', settings?.tagline || 'Understand Physics. Move Forward.')}”
            </p>
            <p className="text-xs text-neutral-400 leading-relaxed">
              {t(
                settings?.websiteCms?.aboutTextBn ||
                  'বাংলা মাধ্যমের শিক্ষার্থীদের পদার্থবিজ্ঞানের ভিত্তি সুদৃঢ় করতে তৈরি একটি আধুনিক ও নির্ভরযোগ্য শিক্ষামূলক প্ল্যাটফর্ম।',
                settings?.websiteCms?.aboutText ||
                  'Concept-focused Physics learning with live classes, recorded lessons, study materials, practice and online examinations.'
              )}
            </p>
            <div className="pt-2 text-xs text-neutral-500">
              <span className="inline-flex items-center gap-1.5 text-neutral-400">
                <ShieldCheck className="w-3.5 h-3.5 text-[#FF9933]" />
                {t('নিরাপদ ও স্বীকৃত শিক্ষণ পরিবেশ', 'Verified & Encrypted Ecosystem')}
              </span>
            </div>
          </div>

          {cmsColumns.length > 0 ? (
            cmsColumns.slice(0, 2).map(col => (
              <div key={col.id} className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                  {t(col.titleBn || col.title, col.title)}
                </h4>
                <ul className="space-y-2 text-xs text-neutral-300">
                  {(col.links || [])
                    .filter(l => l.visible !== false && isSafeFooterHref(l.target))
                    .map(link => (
                      <li key={link.id}>
                        <button
                          type="button"
                          onClick={() => handleFooterLinkClick(link.target, link.openInNewTab)}
                          className="hover:text-[#FF9933] transition-colors flex items-center gap-1.5 text-left"
                        >
                          <ArrowRight className="w-3 h-3 text-[#FF9933] shrink-0" />
                          <span>{t(link.labelBn || link.label, link.label)}</span>
                        </button>
                      </li>
                    ))}
                </ul>
              </div>
            ))
          ) : (
            <>
              {/* Dynamic Boards & Programs */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                  {t('সক্রিয় শিক্ষা পর্ষদ ও প্রোগ্রাম', 'Active Boards & Programs')}
                </h4>
                <ul className="space-y-2 text-xs text-neutral-300">
                  {activeBoards.length > 0 ? (
                    activeBoards.slice(0, 4).map(b => (
                      <li key={b.id} className="hover:text-[#FF9933] transition-colors flex items-center gap-1.5">
                        <ArrowRight className="w-3 h-3 text-[#FF9933] shrink-0" />
                        <span>{b.code} — {t(b.nameBn || b.name, b.name)}</span>
                      </li>
                    ))
                  ) : (
                    <li className="flex items-center gap-1.5">
                      <ArrowRight className="w-3 h-3 text-[#FF9933]" /> WBBSE / WBCHSE / CBSE / ICSE
                    </li>
                  )}
                  {activePrograms.length > 0 && (
                    <li className="pt-1 text-[11px] text-neutral-400">
                      {t('প্রোগ্রামসমূহ:', 'Programs:')} {activePrograms.map(p => p.name).join(' • ')}
                    </li>
                  )}
                </ul>
              </div>

              {/* Academic Features */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                  {t('বিষয় ও ফিচারসমূহ', 'Subjects & Learning Features')}
                </h4>
                <ul className="space-y-2 text-xs text-neutral-300">
                  <li className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#FF9933]"></span>
                    {t('পদার্থবিজ্ঞান / ভৌতবিজ্ঞান', 'Physics / Physical Science')}
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#FF9933]"></span>
                    {t('ফর্মুলা ব্যাঙ্ক ও ফিজিক্স ক্যালকুলেটর', 'Formula Bank & Physics Calculator')}
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#FF9933]"></span>
                    {t('টাইমড অনলাইন মক টেস্ট ও স্বয়ংক্রিয় রেজাল্ট', 'Timed Online Mock Tests & Auto-Grading')}
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#FF9933]"></span>
                    {t('হ্যান্ডআউট নোটস ও PYQ সমাধান (PDF)', 'Study Notes & Solved PYQs (PDF)')}
                  </li>
                </ul>
              </div>
            </>
          )}

          {/* Official Contact Info */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-400">
              {t('অফিসিয়াল যোগাযোগ', 'Official Contact Information')}
            </h4>
            <div className="space-y-2.5 text-xs text-neutral-300">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#FF9933] shrink-0 mt-0.5" />
                <p className="text-neutral-300">{address}</p>
              </div>

              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#FF9933] shrink-0" />
                <a href={`tel:${phone}`} className="hover:text-[#FF9933] font-medium text-white transition-colors">
                  {phone}
                </a>
              </div>

              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#FF9933] shrink-0" />
                <a href={`mailto:${email}`} className="hover:text-[#FF9933] break-all text-neutral-300 transition-colors">
                  {email}
                </a>
              </div>

              {footerCfg?.showSocial !== false && (
                <div className="pt-2">
                  <p className="text-[11px] font-bold text-neutral-400 mb-2">
                    {t('অফিসিয়াল চ্যানেলসমূহ', 'Official Channels')}:
                  </p>
                  <CompactFooterSocialIcons channels={settings?.socialChannels} />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Bar with Dynamic Copyright & Legal Pages/Modals */}
        <div className="mt-12 pt-6 border-t border-neutral-800 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-neutral-400">
          <p>{t(settings?.copyrightTextBn || `© ${new Date().getFullYear()} ${brandName}. সর্বস্বত্ব সংরক্ষিত।`, settings?.copyrightText || `© ${new Date().getFullYear()} ${brandName}. All rights reserved.`)}</p>

          {footerCfg?.showSocial !== false && (
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-neutral-400 hidden lg:inline">Official Handles:</span>
              <CompactFooterSocialIcons channels={settings?.socialChannels} />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-5 text-xs text-neutral-400">
            <button
              onClick={() => (onNavigatePath ? onNavigatePath('/p/privacy-policy') : setLegalModal('privacy'))}
              className="hover:text-white cursor-pointer"
            >
              {tKey('legal.privacy_policy')}
            </button>
            <span>•</span>
            <button
              onClick={() => (onNavigatePath ? onNavigatePath('/p/terms') : setLegalModal('terms'))}
              className="hover:text-white cursor-pointer"
            >
              {tKey('legal.terms_of_service')}
            </button>
            <span>•</span>
            <button
              onClick={() => (onNavigatePath ? onNavigatePath('/p/refund-policy') : setLegalModal('refund'))}
              className="hover:text-white cursor-pointer"
            >
              {tKey('legal.refund_policy')}
            </button>
            <span>•</span>
            <button onClick={() => setLegalModal('guidelines')} className="hover:text-white cursor-pointer">
              {tKey('legal.guidelines')}
            </button>
          </div>
        </div>
      </div>

      {legalModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white rounded-2xl max-w-lg w-full p-6 border border-neutral-200 dark:border-neutral-800 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3">
              <h4 className="font-bold text-base">
                {legalModal === 'privacy'
                  ? tKey('legal.privacy_policy')
                  : legalModal === 'terms'
                  ? tKey('legal.terms_of_service')
                  : legalModal === 'refund'
                  ? tKey('legal.refund_policy')
                  : tKey('legal.guidelines')}
              </h4>
              <button
                onClick={() => setLegalModal(null)}
                aria-label="Close legal modal"
                className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {(resolvedLegal.isFallback || !legalPages.reviewStatus || legalPages.reviewStatus !== 'reviewed') && (
              <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-[11px] text-amber-800 dark:text-amber-300">
                {resolvedLegal.isFallback ? t('মূল ইংরেজি সংস্করণ প্রদর্শিত হচ্ছে। ', 'Showing primary English version. ') : ''}
                {tKey('legal.review_notice')}
              </div>
            )}
            <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-300 whitespace-pre-wrap">
              {resolvedLegal.text || tKey('common.translation_unavailable')}
            </p>
            <div className="flex justify-end">
              <button
                onClick={() => setLegalModal(null)}
                className="px-4 py-2 rounded-xl bg-[#FF9933] text-black text-xs font-bold"
              >
                {tKey('common.close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
};
