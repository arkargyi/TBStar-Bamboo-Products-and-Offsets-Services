/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Analytics } from '@vercel/analytics/react';
import {
  buildStructuredData,
  COMPANY_INFO,
  INQUIRY_TYPE_OPTIONS,
  InquiryTypeOption,
  PAGE_SEO,
  PageRoute,
} from './constants/companyData';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { SiteHeader, SiteFooter, NAV_ITEMS } from './components/SiteLayout';
import { InquiryModal } from './components/InquiryModal';
import { BackToTopButton, Button } from './components/SharedUI';
import { AnimatedHeading } from './components/AnimatedHeading';
import { HomePage } from './pages/HomePage';
import { AboutPage } from './pages/AboutPage';
import { BambooProductsPage } from './pages/BambooProductsPage';
import { ActivatedCarbonPage } from './pages/ActivatedCarbonPage';
import { PrintingServicesPage } from './pages/PrintingServicesPage';
import { GalleryPage } from './pages/GalleryPage';
import { ContactPage } from './pages/ContactPage';
import {
  INDEXABLE_ROBOTS,
  NOT_FOUND_SEO,
  resolveInquiryFromSearch,
  resolveRouteState,
  VALID_ROUTES,
} from './utils/seoHtml';

export { buildStructuredData, resolveInquiryFromSearch, VALID_ROUTES };

const NotFoundView: React.FC<{ onNavigate: (route: PageRoute) => void }> = ({
  onNavigate,
}) => {
  const { isMm, t } = useLanguage();
  const [attemptedPath, setAttemptedPath] = useState<string>('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setAttemptedPath(window.location.pathname);
    }
  }, []);

  return (
    <section
      aria-labelledby="not-found-heading"
      className="pt-28 pb-20 md:pt-40 md:pb-28 bg-[#F6F8F3] border-b border-[#DDE5D9]"
    >
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-md bg-white border border-[#DDE5D9] text-xs font-mono-tabular font-bold text-[#245C3A] uppercase mb-4">
          <span>404 · {t('Page Not Found', 'စာမျက်နှာ မတွေ့ရှိပါ')}</span>
        </div>

        <AnimatedHeading
          tag="h1"
          id="not-found-heading"
          className="text-3xl sm:text-4xl font-extrabold text-[#173D2A] mb-4 justify-center"
        >
          {t(
            'The Requested Page Could Not Be Found',
            'သင်ရှာဖွေသော စာမျက်နှာကို မတွေ့ရှိပါ'
          )}
        </AnimatedHeading>

        {attemptedPath && attemptedPath !== '/' && (
          <p className="text-xs font-mono-tabular text-[#245C3A] bg-white border border-[#DDE5D9] rounded-md px-3 py-1.5 inline-block mb-4">
            {t('Requested URL:', 'ဝင်ရောက်ခဲ့သော လမ်းကြောင်း -')} {attemptedPath}
          </p>
        )}

        <p className="text-sm sm:text-base text-[#26332B]/85 leading-relaxed mb-8">
          {t(
            'The URL you visited may have been moved or does not exist. Return to our Home page or explore TB Star Company Limited’s bamboo products, offset printing services, and contact details below:',
            'သင်ဝင်ရောက်သော လင့်ခ်မှာ ပြောင်းလဲသွားခြင်း သို့မဟုတ် မရှိခြင်း ဖြစ်နိုင်ပါသည်။ ပင်မစာမျက်နှာသို့ ပြန်သွားနိုင်သလို အောက်ပါ စာမျက်နှာများမှတစ်ဆင့် ဝါးထုတ်ကုန်များနှင့် ပုံနှိပ်ဝန်ဆောင်မှုများကို ဆက်လက်ကြည့်ရှုနိုင်ပါသည် -'
          )}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 mb-8">
          <Button
            type="button"
            variant="primary-dark"
            href="/"
            onClick={() => onNavigate('/')}
          >
            {t('Return to Home Page', 'ပင်မစာမျက်နှာသို့ ပြန်သွားရန်')}
          </Button>
          <Button
            type="button"
            variant="outline-dark"
            href="/contact"
            onClick={() => onNavigate('/contact')}
          >
            {t('Contact Our Office', 'ရုံးသို့ ဆက်သွယ်ရန်')}
          </Button>
        </div>

        <div className="pt-6 border-t border-[#DDE5D9]">
          <p className="text-xs font-semibold text-[#245C3A] uppercase tracking-wider mb-3">
            {t('Available Website Pages', 'ဝင်ရောက်ကြည့်ရှုနိုင်သော စာမျက်နှာများ')}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.route}
                href={item.route}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(item.route);
                }}
                className="px-3.5 py-2 rounded-lg bg-white hover:bg-[#173D2A] text-[#173D2A] hover:text-white border border-[#DDE5D9] text-xs font-semibold transition-colors"
              >
                {isMm ? item.labelMm : item.label}
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export interface AppProps {
  initialPathname?: string;
  initialSearch?: string;
}

export default function App({ initialPathname, initialSearch }: AppProps) {
  const [routeState, setRouteState] = useState<{
    route: PageRoute;
    isNotFound: boolean;
  }>(() =>
    resolveRouteState(
      initialPathname ??
        (typeof window !== 'undefined' ? window.location.pathname : '/')
    )
  );

  const currentRoute = routeState.route;
  const isNotFound = routeState.isNotFound;

  const [selectedInquiryType, setSelectedInquiryType] =
    useState<InquiryTypeOption>(() => {
      const rawSearch =
        initialSearch ??
        (typeof window !== 'undefined' ? window.location.search : '');
      return resolveInquiryFromSearch(rawSearch) || 'Bamboo Split';
    });
  const [modalOpen, setModalOpen] = useState(false);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const inq = resolveInquiryFromSearch(window.location.search);
      if (inq) {
        setSelectedInquiryType(inq);
      }
    }
  }, []);

  useEffect(() => {
    const handleQuotaExceeded = () => {
      setGmpQuotaExceeded(true);
    };
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    };
  }, []);

  // Sync page-level SEO title, meta description, canonical URL, robots, OpenGraph, and JSON-LD
  useEffect(() => {
    const seo = PAGE_SEO[currentRoute] || PAGE_SEO['/'];
    const title = isNotFound ? NOT_FOUND_SEO.title : seo.title;
    const description = isNotFound ? NOT_FOUND_SEO.description : seo.description;
    const ogImage = isNotFound ? NOT_FOUND_SEO.ogImage : seo.ogImage;
    const ogImageAlt = isNotFound ? NOT_FOUND_SEO.ogImageAlt : seo.ogImageAlt;

    // Normalize trailing slashes or legacy /charcoal route in browser URL so URL matches canonical
    if (
      !isNotFound &&
      window.location.pathname !== currentRoute &&
      (window.location.pathname.endsWith('/') ||
        window.location.pathname.replace(/\/+$/, '') === '/charcoal')
    ) {
      try {
        window.history.replaceState(
          {},
          '',
          `${currentRoute}${window.location.search}${window.location.hash}`
        );
      } catch {
        // Ignore if history replaceState is restricted in sandboxed frame
      }
    }

    const effectiveCanonicalUrl = isNotFound ? '' : seo.canonicalUrl;

    document.title = title;

    const setMetaContent = (selector: string, content: string) => {
      const el = document.querySelector(selector);
      if (el) {
        el.setAttribute('content', content);
      }
    };

    setMetaContent('meta[name="description"]', description);
    setMetaContent(
      'meta[name="robots"]',
      isNotFound ? NOT_FOUND_SEO.robots : INDEXABLE_ROBOTS
    );
    setMetaContent('meta[property="og:title"]', title);
    setMetaContent('meta[property="og:description"]', description);
    setMetaContent('meta[property="og:image"]', ogImage);
    setMetaContent('meta[property="og:image:alt"]', ogImageAlt);
    setMetaContent('meta[name="twitter:title"]', title);
    setMetaContent('meta[name="twitter:description"]', description);
    setMetaContent('meta[name="twitter:image"]', ogImage);
    setMetaContent('meta[name="twitter:image:alt"]', ogImageAlt);

    let canonicalEl = document.querySelector(
      'link[rel="canonical"]'
    ) as HTMLLinkElement | null;
    let ogUrlEl = document.querySelector(
      'meta[property="og:url"]'
    ) as HTMLMetaElement | null;

    if (isNotFound) {
      if (canonicalEl) {
        canonicalEl.remove();
      }
      if (ogUrlEl) {
        ogUrlEl.remove();
      }
    } else {
      if (!canonicalEl) {
        canonicalEl = document.createElement('link');
        canonicalEl.setAttribute('rel', 'canonical');
        document.head.appendChild(canonicalEl);
      }
      canonicalEl.setAttribute('href', effectiveCanonicalUrl);

      if (!ogUrlEl) {
        ogUrlEl = document.createElement('meta');
        ogUrlEl.setAttribute('property', 'og:url');
        document.head.appendChild(ogUrlEl);
      }
      ogUrlEl.setAttribute('content', effectiveCanonicalUrl);
    }

    const jsonLdEl = document.getElementById('structured-data-jsonld');
    if (jsonLdEl && !isNotFound) {
      jsonLdEl.textContent = JSON.stringify(buildStructuredData(currentRoute));
    }
  }, [currentRoute, isNotFound]);

  // Listen to browser Back / Forward navigation
  useEffect(() => {
    const handlePopState = () => {
      setRouteState(resolveRouteState(window.location.pathname));
      const inq = resolveInquiryFromSearch(window.location.search);
      setSelectedInquiryType(inq || 'Bamboo Split');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleNavigate = useCallback((route: PageRoute, inquiryParam?: InquiryTypeOption) => {
    setRouteState({ route, isNotFound: false });

    const url =
      inquiryParam && route === '/contact'
        ? `${route}?inquiry=${encodeURIComponent(inquiryParam)}`
        : route;

    try {
      window.history.pushState({}, '', url);
    } catch {
      // Fallback if history pushState is restricted in sandboxed frame
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleInquireWithCategory = useCallback(
    (type: InquiryTypeOption, navigateToContact = true) => {
      setSelectedInquiryType(type);
      if (navigateToContact) {
        handleNavigate('/contact', type);
      } else {
        setModalOpen(true);
      }
    },
    [handleNavigate]
  );

  return (
    <LanguageProvider>
      <div className="min-h-screen flex flex-col bg-[#F6F8F3] text-[#26332B]">
        {gmpQuotaExceeded && (
          <div className="fixed bottom-4 inset-x-4 z-50 max-w-2xl mx-auto rounded-lg bg-amber-50 border border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center shadow-lg">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}

        {/* Skip to Main Content Link for Keyboard Accessibility */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#173D2A] focus:text-white focus:rounded-lg focus:text-xs focus:font-semibold"
        >
          Skip to main content
        </a>

        {/* Shared SiteHeader across all 6 pages */}
        <SiteHeader
          currentRoute={currentRoute}
          isNotFound={isNotFound}
          onNavigate={handleNavigate}
          onOpenInquiry={() => handleInquireWithCategory(selectedInquiryType, true)}
          onInquireWithCategory={handleInquireWithCategory}
        />

        {/* Main Content Area */}
        <main id="main-content" className="flex-grow" tabIndex={-1}>
          {isNotFound ? (
            <NotFoundView onNavigate={handleNavigate} />
          ) : (
            <>
              {currentRoute === '/' && (
                <HomePage
                  onNavigate={handleNavigate}
                  onInquireWithCategory={handleInquireWithCategory}
                />
              )}
              {currentRoute === '/about' && (
                <AboutPage
                  onNavigate={handleNavigate}
                  onInquireWithCategory={handleInquireWithCategory}
                />
              )}
              {currentRoute === '/bamboo-products' && (
                <BambooProductsPage
                  onNavigate={handleNavigate}
                  onInquireWithCategory={handleInquireWithCategory}
                />
              )}
              {currentRoute === '/activated-carbon' && (
                <ActivatedCarbonPage
                  onNavigate={handleNavigate}
                  onInquireWithCategory={handleInquireWithCategory}
                />
              )}
              {currentRoute === '/printing-services' && (
                <PrintingServicesPage
                  onNavigate={handleNavigate}
                  onInquireWithCategory={handleInquireWithCategory}
                />
              )}
              {currentRoute === '/gallery' && (
                <GalleryPage
                  onNavigate={handleNavigate}
                  onInquireWithCategory={handleInquireWithCategory}
                />
              )}
              {currentRoute === '/contact' && (
                <ContactPage
                  onNavigate={handleNavigate}
                  selectedInquiryType={selectedInquiryType}
                  onSelectInquiryType={setSelectedInquiryType}
                />
              )}
            </>
          )}
        </main>

        {/* Shared SiteFooter across all 6 pages */}
        <SiteFooter
          currentRoute={currentRoute}
          isNotFound={isNotFound}
          onNavigate={handleNavigate}
          onInquireWithCategory={handleInquireWithCategory}
        />

        {/* Floating Back to Top Button */}
        <BackToTopButton />

        {/* Quick Inquiry Modal */}
        <InquiryModal
          isOpen={modalOpen}
          defaultInquiryType={selectedInquiryType}
          onSelectInquiryType={setSelectedInquiryType}
          onClose={() => setModalOpen(false)}
        />
      </div>
      <Analytics />
    </LanguageProvider>
  );
}
