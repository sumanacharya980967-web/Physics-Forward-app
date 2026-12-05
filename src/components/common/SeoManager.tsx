import React, { useEffect } from 'react';
import { AppSettings, CmsPage, Course, Program } from '../../types';
import { useLanguage } from '../../context/LanguageContext';

interface SeoManagerProps {
  activeView: 'website' | 'student_dashboard' | 'mobile_app' | 'teacher_panel' | 'admin_panel' | 'physics_tools';
  settings: AppSettings;
  activeProgram?: Program | null;
  activeCourse?: Course | null;
  activeCmsPage?: (CmsPage & { isPreview?: boolean }) | null;
  activeToolkitSeo?: { title: string; description: string; itemType: string; itemId: string } | null;
  isNotFound?: boolean;
  currentPath?: string;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string, hreflang?: string) {
  const selector = hreflang
    ? `link[rel="${rel}"][hreflang="${hreflang}"]`
    : `link[rel="${rel}"]:not([hreflang])`;
  let link = document.head.querySelector(selector) as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', rel);
    if (hreflang) link.setAttribute('hreflang', hreflang);
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export const SeoManager: React.FC<SeoManagerProps> = ({
  activeView,
  settings,
  activeProgram,
  activeCourse,
  activeCmsPage,
  activeToolkitSeo,
  isNotFound,
  currentPath
}) => {
  const { language, languages } = useLanguage();

  useEffect(() => {
    const brand = settings?.brandName || 'PHYSICS FORWARD';
    const cms = settings?.websiteCms;
    const isBn = language === 'bn';
    const origin = window.location.origin;
    const isPrivatePortal =
      activeView === 'student_dashboard' ||
      activeView === 'mobile_app' ||
      activeView === 'teacher_panel' ||
      activeView === 'admin_panel';

    const allowSiteIndexing = cms?.robotsConfig?.allowIndexing !== false;

    let title =
      (isBn && cms?.seoTitleBn) ||
      cms?.seoTitle ||
      `${brand} | ${settings?.tagline || 'Understand Physics. Move Forward.'}`;
    let description =
      (isBn && cms?.metaDescriptionBn) ||
      cms?.metaDescription ||
      'PHYSICS FORWARD — Concept-focused physics coaching platform with live classes, recorded lectures, mock tests, and structured study notes.';
    let canonical = cms?.canonicalUrl || `${origin}/`;
    let ogTitle = (isBn && cms?.ogTitleBn) || cms?.ogTitle || title;
    let ogDescription = (isBn && cms?.ogDescriptionBn) || cms?.ogDescription || description;
    let ogImage = cms?.ogImageUrl || settings?.brandLogo || '';
    let twitterCard = cms?.twitterCard || 'summary_large_image';
    let robots =
      isPrivatePortal || isNotFound || activeCmsPage?.isPreview || !allowSiteIndexing
        ? 'noindex,nofollow'
        : cms?.robotsDirective || 'index,follow';

    const breadcrumbItems: Array<{ name: string; item: string }> = [{ name: 'Home', item: `${origin}/` }];

    if (activeView === 'website' && isNotFound) {
      title = isBn ? `পৃষ্ঠাটি খুঁজে পাওয়া যায়নি (404) — ${brand}` : `404 — Page Not Found | ${brand}`;
      description = isBn
        ? 'দুঃখিত, আপনার খোঁজা পৃষ্ঠাটি পাওয়া যায়নি।'
        : 'The requested page could not be found on PHYSICS FORWARD.';
      ogTitle = title;
      ogDescription = description;
      canonical = `${origin}${currentPath || '/404'}`;
      robots = 'noindex,nofollow';
    } else if (activeView === 'website' && activeCourse) {
      const courseSlug = activeCourse.slug || activeCourse.id;
      title =
        (isBn && (activeCourse.seo?.seoTitleBn || activeCourse.titleBn)) ||
        activeCourse.seo?.seoTitle ||
        `${activeCourse.title} — ${brand}`;
      description =
        (isBn && (activeCourse.seo?.metaDescriptionBn || activeCourse.descriptionBn)) ||
        activeCourse.seo?.metaDescription ||
        activeCourse.shortDescription ||
        activeCourse.description ||
        description;
      ogTitle = (isBn && activeCourse.seo?.ogTitleBn) || activeCourse.seo?.ogTitle || title;
      ogDescription = (isBn && activeCourse.seo?.ogDescriptionBn) || activeCourse.seo?.ogDescription || description;
      ogImage = activeCourse.seo?.ogImageUrl || activeCourse.banner || activeCourse.thumbnail || ogImage;
      twitterCard = activeCourse.seo?.twitterCard || twitterCard;
      canonical = activeCourse.seo?.canonicalUrl || `${origin}/courses/${encodeURIComponent(courseSlug)}`;
      if (allowSiteIndexing && activeCourse.seo?.robotsDirective) {
        robots = activeCourse.seo.robotsDirective;
      }
      breadcrumbItems.push({ name: 'Courses', item: `${origin}/courses` });
      breadcrumbItems.push({ name: activeCourse.title, item: canonical });
    } else if (activeView === 'website' && activeProgram) {
      const progSlug = activeProgram.slug || activeProgram.code;
      title =
        (isBn && (activeProgram.seo?.seoTitleBn || activeProgram.nameBn)) ||
        activeProgram.seo?.seoTitle ||
        `${activeProgram.name} — ${brand}`;
      description =
        (isBn && (activeProgram.seo?.metaDescriptionBn || activeProgram.descriptionBn)) ||
        activeProgram.seo?.metaDescription ||
        activeProgram.tagline ||
        activeProgram.description ||
        description;
      ogTitle = (isBn && activeProgram.seo?.ogTitleBn) || activeProgram.seo?.ogTitle || title;
      ogDescription = (isBn && activeProgram.seo?.ogDescriptionBn) || activeProgram.seo?.ogDescription || description;
      ogImage = activeProgram.seo?.ogImageUrl || activeProgram.bannerUrl || activeProgram.imageUrl || ogImage;
      twitterCard = activeProgram.seo?.twitterCard || twitterCard;
      canonical = activeProgram.seo?.canonicalUrl || `${origin}/programs/${encodeURIComponent(progSlug)}`;
      if (allowSiteIndexing && activeProgram.seo?.robotsDirective) {
        robots = activeProgram.seo.robotsDirective;
      }
      breadcrumbItems.push({ name: 'Programs', item: `${origin}/programs` });
      breadcrumbItems.push({ name: activeProgram.name, item: canonical });
    } else if (activeView === 'website' && activeCmsPage) {
      const pagePath = activeCmsPage.routePath || (activeCmsPage.pageType === 'custom' ? `/p/${activeCmsPage.slug}` : `/${activeCmsPage.slug}`);
      title =
        (isBn && (activeCmsPage.seo?.seoTitleBn || activeCmsPage.titleBn)) ||
        activeCmsPage.seo?.seoTitle ||
        `${activeCmsPage.title} — ${brand}`;
      description =
        (isBn && (activeCmsPage.seo?.metaDescriptionBn || activeCmsPage.excerptBn)) ||
        activeCmsPage.seo?.metaDescription ||
        activeCmsPage.excerpt ||
        description;
      ogTitle = (isBn && activeCmsPage.seo?.ogTitleBn) || activeCmsPage.seo?.ogTitle || title;
      ogDescription = (isBn && activeCmsPage.seo?.ogDescriptionBn) || activeCmsPage.seo?.ogDescription || description;
      ogImage = activeCmsPage.seo?.ogImageUrl || ogImage;
      twitterCard = activeCmsPage.seo?.twitterCard || twitterCard;
      canonical = activeCmsPage.seo?.canonicalUrl || `${origin}${pagePath}`;
      if (activeCmsPage.isPreview || activeCmsPage.status !== 'published') {
        robots = 'noindex,nofollow';
      } else if (allowSiteIndexing && activeCmsPage.seo?.robotsDirective) {
        robots = activeCmsPage.seo.robotsDirective;
      }
      breadcrumbItems.push({ name: activeCmsPage.title, item: canonical });
    } else if (activeView === 'physics_tools') {
      if (activeToolkitSeo) {
        title = `${activeToolkitSeo.title} — ${brand}`;
        description = activeToolkitSeo.description;
        canonical = `${origin}/physics-tools?toolkitType=${encodeURIComponent(activeToolkitSeo.itemType)}&toolkitId=${encodeURIComponent(activeToolkitSeo.itemId)}`;
      } else {
        title = isBn
          ? `ফিজিক্স টুলকিট: সূত্র, ক্যালকুলেটর ও ধ্রুবক — ${brand}`
          : `Physics Toolkit: Formulas, Calculators, Constants & Concepts — ${brand}`;
        description = isBn
          ? 'পদার্থবিজ্ঞান সূত্র ব্যাঙ্ক, স্টেপ-বাই-স্টেপ ক্যালকুলেটর, SI/CGS একক রূপান্তরকারী, ধ্রুবক ও কনসেপ্ট লাইব্রেরি।'
          : 'Interactive physics formula bank, safe step-by-step physics calculators, SI/CGS unit converters, CODATA constants, and concept diagrams.';
        canonical = `${origin}/physics-tools`;
      }
      ogTitle = title;
      ogDescription = description;
      breadcrumbItems.push({ name: 'Physics Toolkit', item: `${origin}/physics-tools` });
    } else if (activeView === 'student_dashboard') {
      title = isBn ? `শিক্ষার্থী লার্নিং পোর্টাল — ${brand}` : `Student Learning Portal — ${brand}`;
      canonical = `${origin}/dashboard`;
    } else if (activeView === 'teacher_panel') {
      title = isBn ? `শিক্ষক প্যানেল — ${brand}` : `Faculty Portal — ${brand}`;
      canonical = `${origin}/teacher`;
    } else if (activeView === 'admin_panel') {
      title = isBn ? `অ্যাডমিন কনসোল — ${brand}` : `Administration Console — ${brand}`;
      canonical = `${origin}/admin`;
    }

    const absOgImage = ogImage && ogImage.startsWith('/') ? `${origin}${ogImage}` : ogImage;

    document.title = title;
    upsertMeta('name', 'description', description);
    upsertMeta('name', 'robots', robots);
    upsertMeta('property', 'og:title', ogTitle);
    upsertMeta('property', 'og:description', ogDescription);
    upsertMeta('property', 'og:type', 'website');
    upsertMeta('property', 'og:url', canonical);
    upsertMeta('property', 'og:locale', isBn ? 'bn_IN' : 'en_IN');
    if (absOgImage) {
      upsertMeta('property', 'og:image', absOgImage);
      upsertMeta('name', 'twitter:image', absOgImage);
    }
    upsertMeta('name', 'twitter:card', twitterCard);
    upsertMeta('name', 'twitter:title', ogTitle);
    upsertMeta('name', 'twitter:description', ogDescription);

    upsertLink('canonical', canonical);
    if (!isPrivatePortal && !isNotFound) {
      const sep = canonical.includes('?') ? '&' : '?';
      languages.forEach(l => {
        upsertLink('alternate', `${canonical}${sep}lang=${encodeURIComponent(l.code)}`, l.code);
      });
      upsertLink('alternate', canonical, 'x-default');
    }

    let jsonLdScript = document.getElementById('pf-jsonld') as HTMLScriptElement | null;
    if (!jsonLdScript) {
      jsonLdScript = document.createElement('script');
      jsonLdScript.id = 'pf-jsonld';
      jsonLdScript.type = 'application/ld+json';
      document.head.appendChild(jsonLdScript);
    }

    const orgSchema = {
      '@context': 'https://schema.org',
      '@type': 'EducationalOrganization',
      name: brand,
      description,
      inLanguage: isBn ? 'bn' : 'en',
      url: origin,
      email: settings?.contactEmail,
      telephone: settings?.contactPhone,
      address: settings?.contactAddress
        ? { '@type': 'PostalAddress', streetAddress: settings.contactAddress, addressCountry: 'IN' }
        : undefined,
      sameAs: (settings?.socialChannels || []).filter(s => s.enabled && s.url).map(s => s.url)
    };

    const schemas: Record<string, unknown>[] = [orgSchema];

    if (breadcrumbItems.length > 1) {
      schemas.push({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbItems.map((b, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: b.name,
          item: b.item
        }))
      });
    }

    if (activeView === 'website' && activeCourse) {
      schemas.push({
        '@context': 'https://schema.org',
        '@type': 'Course',
        name: activeCourse.title,
        description: activeCourse.shortDescription || activeCourse.description,
        provider: {
          '@type': 'EducationalOrganization',
          name: brand,
          sameAs: origin
        },
        offers: {
          '@type': 'Offer',
          price: String(activeCourse.isFree ? 0 : activeCourse.discountPrice ?? activeCourse.price),
          priceCurrency: 'INR',
          availability: 'https://schema.org/InStock'
        }
      });
    } else if (activeView === 'physics_tools' && activeToolkitSeo) {
      schemas.push({
        '@context': 'https://schema.org',
        '@type': 'LearningResource',
        name: activeToolkitSeo.title,
        description: activeToolkitSeo.description,
        learningResourceType: activeToolkitSeo.itemType,
        provider: {
          '@type': 'EducationalOrganization',
          name: brand,
          sameAs: origin
        }
      });
    } else if (activeView === 'website' && !activeProgram && !activeCourse && (!activeCmsPage || activeCmsPage.slug === 'faq')) {
      const publishedFaqs = (cms?.faqs || []).filter(f => f.published !== false);
      if (publishedFaqs.length > 0) {
        schemas.push({
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: publishedFaqs.slice(0, 10).map(f => ({
            '@type': 'Question',
            name: (isBn && f.questionBn) || f.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: (isBn && f.answerBn) || f.answer
            }
          }))
        });
      }
    }

    jsonLdScript.textContent = JSON.stringify(schemas.length === 1 ? schemas[0] : schemas);
  }, [activeView, settings, activeProgram, activeCourse, activeCmsPage, activeToolkitSeo, isNotFound, currentPath, language, languages]);

  return null;
};
