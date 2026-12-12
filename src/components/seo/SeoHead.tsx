import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  FEATURED_SHARE_IMAGE_ALT,
  FEATURED_SHARE_IMAGE_PATH,
  PUBLISHER_NAME,
  SITE_NAME,
  buildStructuredDataGraph,
  getRouteSeo,
  resolveAbsoluteUrl,
} from '../../lib/seo';

function upsertMetaTag(attr: 'name' | 'property' | 'itemprop', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLinkTag(rel: string, href: string, extra?: Record<string, string>) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
  if (extra) {
    Object.entries(extra).forEach(([k, v]) => el!.setAttribute(k, v));
  }
}

export const SeoHead: React.FC = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    const origin = window.location.origin;
    const seo = getRouteSeo(pathname);
    const canonicalUrl = resolveAbsoluteUrl(origin, seo.path);
    const shareImageUrl = resolveAbsoluteUrl(origin, FEATURED_SHARE_IMAGE_PATH);

    document.title = seo.title;

    upsertMetaTag('name', 'description', seo.description);
    upsertMetaTag('name', 'robots', seo.robots);
    upsertMetaTag('name', 'googlebot', seo.robots);
    upsertMetaTag('name', 'author', PUBLISHER_NAME);
    upsertMetaTag('name', 'publisher', PUBLISHER_NAME);
    upsertMetaTag('name', 'application-name', SITE_NAME);

    // Canonical & legacy image_src
    upsertLinkTag('canonical', canonicalUrl);
    upsertLinkTag('image_src', shareImageUrl);

    // OpenGraph social sharing tags
    upsertMetaTag('property', 'og:type', seo.ogType);
    upsertMetaTag('property', 'og:site_name', SITE_NAME);
    upsertMetaTag('property', 'og:locale', 'en_KE');
    upsertMetaTag('property', 'og:url', canonicalUrl);
    upsertMetaTag('property', 'og:title', seo.title);
    upsertMetaTag('property', 'og:description', seo.description);
    upsertMetaTag('property', 'og:image', shareImageUrl);
    upsertMetaTag('property', 'og:image:url', shareImageUrl);
    upsertMetaTag('property', 'og:image:secure_url', shareImageUrl);
    upsertMetaTag('property', 'og:image:type', 'image/jpeg');
    upsertMetaTag('property', 'og:image:width', '1024');
    upsertMetaTag('property', 'og:image:height', '1024');
    upsertMetaTag('property', 'og:image:alt', FEATURED_SHARE_IMAGE_ALT);

    // Twitter / X Card tags
    upsertMetaTag('name', 'twitter:card', 'summary_large_image');
    upsertMetaTag('name', 'twitter:title', seo.title);
    upsertMetaTag('name', 'twitter:description', seo.description);
    upsertMetaTag('name', 'twitter:image', shareImageUrl);
    upsertMetaTag('name', 'twitter:image:alt', FEATURED_SHARE_IMAGE_ALT);

    // Schema.org microdata image fallback
    upsertMetaTag('itemprop', 'image', shareImageUrl);

    // Structured Data JSON-LD
    let ldScript = document.getElementById('mavada-structured-data') as HTMLScriptElement | null;
    if (!ldScript) {
      ldScript = document.createElement('script');
      ldScript.id = 'mavada-structured-data';
      ldScript.type = 'application/ld+json';
      document.head.appendChild(ldScript);
    }
    ldScript.textContent = JSON.stringify(buildStructuredDataGraph(origin, pathname));
  }, [pathname]);

  return null;
};
