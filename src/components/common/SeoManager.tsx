import React, { useEffect } from 'react';
import { AppSettings, Course, Program } from '../../types';

interface SeoManagerProps {
  activeView: 'website' | 'student_dashboard' | 'mobile_app' | 'teacher_panel' | 'admin_panel' | 'physics_tools';
  settings: AppSettings;
  activeProgram?: Program | null;
  activeCourse?: Course | null;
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

function upsertCanonical(href: string) {
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export const SeoManager: React.FC<SeoManagerProps> = ({
  activeView,
  settings,
  activeProgram,
  activeCourse
}) => {
  useEffect(() => {
    const brand = settings?.brandName || 'PHYSICS FORWARD';
    const cms = settings?.websiteCms;
    const isPrivatePortal =
      activeView === 'student_dashboard' ||
      activeView === 'mobile_app' ||
      activeView === 'teacher_panel' ||
      activeView === 'admin_panel';

    let title = cms?.seoTitle || `${brand} | ${settings?.tagline || 'Understand Physics. Move Forward.'}`;
    let description =
      cms?.metaDescription ||
      'PHYSICS FORWARD — Concept-focused physics coaching platform with live classes, recorded lectures, mock tests, and structured study notes.';
    const baseUrl = window.location.origin + window.location.pathname;
    let canonical = window.location.origin + '/';

    if (activeView === 'website' && activeCourse) {
      title = `${activeCourse.title} — ${brand}`;
      description = activeCourse.shortDescription || activeCourse.description || description;
      canonical = `${baseUrl}?course=${encodeURIComponent(activeCourse.id)}`;
    } else if (activeView === 'website' && activeProgram) {
      title = `${activeProgram.name} (${activeProgram.nameBn}) — ${brand}`;
      description = activeProgram.tagline || activeProgram.description || description;
      canonical = `${baseUrl}?program=${encodeURIComponent(activeProgram.id)}`;
    } else if (activeView === 'physics_tools') {
      title = `Physics Formula Bank & Solvers — ${brand}`;
      description = 'Interactive physics formulas, kinematics & optics calculators, and CGS-to-SI unit converters.';
      canonical = `${baseUrl}?view=physics-tools`;
    } else if (activeView === 'student_dashboard') {
      title = `Student Learning Portal — ${brand}`;
    } else if (activeView === 'teacher_panel') {
      title = `Faculty Portal — ${brand}`;
    } else if (activeView === 'admin_panel') {
      title = `Administration Console — ${brand}`;
    }

    document.title = title;
    upsertMeta('name', 'description', description);
    upsertMeta('name', 'robots', isPrivatePortal ? 'noindex,nofollow' : 'index,follow');
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:type', activeCourse ? 'website' : 'website');
    upsertMeta('property', 'og:url', canonical);
    if (cms?.ogImageUrl) {
      upsertMeta('property', 'og:image', cms.ogImageUrl);
    }
    upsertCanonical(canonical);

    // Structured Data (Schema.org EducationalOrganization + optional Course)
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
      url: window.location.origin,
      email: settings?.contactEmail,
      telephone: settings?.contactPhone,
      address: settings?.contactAddress
        ? { '@type': 'PostalAddress', streetAddress: settings.contactAddress, addressCountry: 'IN' }
        : undefined
    };

    const payload =
      activeView === 'website' && activeCourse
        ? {
            '@context': 'https://schema.org',
            '@type': 'Course',
            name: activeCourse.title,
            description: activeCourse.shortDescription || activeCourse.description,
            provider: {
              '@type': 'EducationalOrganization',
              name: brand,
              sameAs: window.location.origin
            }
          }
        : orgSchema;

    jsonLdScript.textContent = JSON.stringify(payload);
  }, [activeView, settings, activeProgram, activeCourse]);

  return null;
};
