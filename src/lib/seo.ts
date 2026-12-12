export const SITE_NAME = 'Mavada SmartLock';
export const PUBLISHER_NAME = 'Mavada Technologies';
export const PUBLISHER_TAGLINE = 'The Future Is Africa – Value Addition.';
export const FEATURED_SHARE_IMAGE_PATH = '/assets/aistudio/Mavada_Smart_Lock_47905543.jpeg';
export const FEATURED_SHARE_IMAGE_ALT =
  'Mavada SmartLock — Smarter Access. Safer Properties. Simpler Living. Intelligent access control and property security management by Mavada Technologies.';
export const CORPORATE_LOGO_PATH = '/assets/aistudio/images__1__e2670960.jpeg';

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface RouteSeoConfig {
  path: string;
  title: string;
  description: string;
  robots: string;
  ogType: 'website' | 'article';
  breadcrumbs: BreadcrumbItem[];
  includeFaq?: boolean;
}

export const PORTAL_FAQS: FaqItem[] = [
  {
    question: 'What properties does Mavada SmartLock support?',
    answer:
      'Mavada SmartLock is built for modern homes, residential apartment blocks, gated estates, student residences, and commercial office suites across Kenya and East Africa.',
  },
  {
    question: 'How do tenants and visitors access doors with Mavada SmartLock?',
    answer:
      'Residents unlock authorised doors from the mobile-ready Tenant Portal PWA, invite household members, and generate time-bound visitor PINs for guests, deliveries, and domestic staff.',
  },
  {
    question: 'Can landlords and estate managers manage multiple buildings and gates?',
    answer:
      'Yes. The Landlord & Estate Management Portal organises properties across organisations, estates, blocks, floors, units, and individual access points with role-based permissions for staff and security officers.',
  },
  {
    question: 'Does Mavada SmartLock keep an audit trail of door locks and security alerts?',
    answer:
      'Every remote command, access event, visitor check-in, and security alert is recorded with verified command confirmation states and immutable audit logs.',
  },
];

export const ROUTE_SEO_CONFIGS: Record<string, RouteSeoConfig> = {
  '/': {
    path: '/',
    title: 'Mavada SmartLock | Smart Property Access & Door Security',
    description:
      'Control smart locks, estate gates, visitor PINs, and resident access across Kenya & East Africa with Mavada SmartLock by Mavada Technologies.',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    ogType: 'website',
    breadcrumbs: [{ name: 'Home', path: '/' }],
    includeFaq: true,
  },
  '/tenant/login': {
    path: '/tenant/login',
    title: 'Tenant Sign In | Mavada SmartLock Resident Access',
    description:
      'Sign in to the Mavada SmartLock Tenant Portal to unlock assigned doors, generate temporary visitor PINs, and monitor home access activity.',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1',
    ogType: 'website',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Tenant Portal Sign In', path: '/tenant/login' },
    ],
  },
  '/management/login': {
    path: '/management/login',
    title: 'Estate Management Login | Mavada SmartLock Portal',
    description:
      'Access the Mavada SmartLock Estate Management Portal for landlords, property managers, caretakers, and security officers managing estates and units.',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1',
    ogType: 'website',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Estate Management Sign In', path: '/management/login' },
    ],
  },
  '/admin/login': {
    path: '/admin/login',
    title: 'Super Admin Sign In | Mavada SmartLock Platform',
    description:
      'Restricted Mavada Technologies administration console for customer organisations, smart lock hardware fleets, subscriptions, and audit governance.',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1',
    ogType: 'website',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Super Admin Sign In', path: '/admin/login' },
    ],
  },
  '/tenant': {
    path: '/tenant',
    title: 'Resident Smart Lock Control | Mavada SmartLock',
    description:
      'Authenticated Mavada SmartLock resident portal for managing assigned unit smart locks, visitor passes, household members, and access logs.',
    robots: 'noindex, nofollow',
    ogType: 'website',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Resident Dashboard', path: '/tenant' },
    ],
  },
  '/management': {
    path: '/management',
    title: 'Property & Estate Operations | Mavada SmartLock',
    description:
      'Authenticated Mavada SmartLock estate management dashboard for property hierarchies, tenant leases, visitor check-ins, and lock operations.',
    robots: 'noindex, nofollow',
    ogType: 'website',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Management Dashboard', path: '/management' },
    ],
  },
  '/admin': {
    path: '/admin',
    title: 'Platform Administration | Mavada SmartLock',
    description:
      'Authenticated Mavada SmartLock platform administration dashboard for organisations, devices, billing, and security audit logs.',
    robots: 'noindex, nofollow',
    ogType: 'website',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Admin Console', path: '/admin' },
    ],
  },
};

export const PUBLIC_SITEMAP_ROUTES: Array<{
  path: string;
  priority: string;
  changefreq: string;
  imageTitle: string;
  imageCaption: string;
}> = [
  {
    path: '/',
    priority: '1.0',
    changefreq: 'weekly',
    imageTitle: 'Mavada SmartLock — Smarter Access. Safer Properties. Simpler Living.',
    imageCaption:
      'Intelligent access control and property security management solution for modern homes, residential estates, and commercial properties.',
  },
  {
    path: '/tenant/login',
    priority: '0.9',
    changefreq: 'weekly',
    imageTitle: 'Mavada SmartLock Tenant Access Portal',
    imageCaption: 'Mobile-first resident smart lock control, visitor PINs, and household access.',
  },
  {
    path: '/management/login',
    priority: '0.9',
    changefreq: 'weekly',
    imageTitle: 'Mavada SmartLock Landlord & Estate Management Portal',
    imageCaption: 'Estate, building, unit, tenant, and smart lock security management console.',
  },
  {
    path: '/admin/login',
    priority: '0.7',
    changefreq: 'monthly',
    imageTitle: 'Mavada SmartLock Super Admin Console',
    imageCaption: 'Platform governance, hardware fleet management, and billing administration.',
  },
];

export function normalizeSeoPath(pathname: string): string {
  const clean = pathname.split('?')[0].split('#')[0] || '/';
  if (clean.length > 1 && clean.endsWith('/')) {
    return clean.slice(0, -1);
  }
  return clean;
}

export function getRouteSeo(pathname: string): RouteSeoConfig {
  const normalized = normalizeSeoPath(pathname);
  return ROUTE_SEO_CONFIGS[normalized] ?? ROUTE_SEO_CONFIGS['/'];
}

export function resolveAbsoluteUrl(origin: string, pathOrUrl: string): string {
  if (!origin) return pathOrUrl;
  const trimmedOrigin = origin.replace(/\/+$/, '');
  if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://')) {
    return pathOrUrl;
  }
  const normalizedPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${trimmedOrigin}${normalizedPath}`;
}

export function buildStructuredDataGraph(origin: string, pathname: string): Record<string, unknown> {
  const config = getRouteSeo(pathname);
  const canonicalUrl = resolveAbsoluteUrl(origin, config.path);
  const homeUrl = resolveAbsoluteUrl(origin, '/');
  const shareImageUrl = resolveAbsoluteUrl(origin, FEATURED_SHARE_IMAGE_PATH);
  const logoUrl = resolveAbsoluteUrl(origin, CORPORATE_LOGO_PATH);

  const graph: Array<Record<string, unknown>> = [
    {
      '@type': 'Organization',
      '@id': `${homeUrl}#organization`,
      name: PUBLISHER_NAME,
      alternateName: SITE_NAME,
      slogan: PUBLISHER_TAGLINE,
      url: homeUrl,
      logo: {
        '@type': 'ImageObject',
        url: logoUrl,
        width: 512,
        height: 512,
      },
      image: {
        '@type': 'ImageObject',
        url: shareImageUrl,
        width: 1024,
        height: 1024,
        caption: FEATURED_SHARE_IMAGE_ALT,
      },
      areaServed: [
        { '@type': 'Country', name: 'Kenya' },
        { '@type': 'Place', name: 'East Africa' },
      ],
    },
    {
      '@type': 'WebSite',
      '@id': `${homeUrl}#website`,
      url: homeUrl,
      name: SITE_NAME,
      description: ROUTE_SEO_CONFIGS['/'].description,
      inLanguage: 'en-KE',
      publisher: { '@id': `${homeUrl}#organization` },
      image: shareImageUrl,
    },
    {
      '@type': 'SoftwareApplication',
      '@id': `${homeUrl}#software`,
      name: SITE_NAME,
      applicationCategory: 'SecurityApplication',
      applicationSubCategory: 'Smart Property Access Control & Lock Management',
      operatingSystem: 'Web, Android, iOS',
      url: homeUrl,
      image: shareImageUrl,
      screenshot: shareImageUrl,
      description:
        'An intelligent access control and property security management solution designed for modern homes, residential estates, and commercial properties.',
      author: { '@id': `${homeUrl}#organization` },
      publisher: { '@id': `${homeUrl}#organization` },
      featureList: [
        'Smart Access Control',
        'Secure User Management',
        'Remote Door Management',
        'Intelligent Property Security',
        'Temporary Visitor PIN Invitations',
        'Household Member Access Control',
        'Estate Gate Security Interlock',
        'Real-Time Audit Logs & Alerts',
      ],
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'KES',
        availability: 'https://schema.org/InStock',
      },
    },
    {
      '@type': 'WebPage',
      '@id': `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      name: config.title,
      description: config.description,
      isPartOf: { '@id': `${homeUrl}#website` },
      about: { '@id': `${homeUrl}#software` },
      primaryImageOfPage: {
        '@type': 'ImageObject',
        url: shareImageUrl,
        width: 1024,
        height: 1024,
        caption: FEATURED_SHARE_IMAGE_ALT,
      },
      inLanguage: 'en-KE',
      breadcrumb: { '@id': `${canonicalUrl}#breadcrumb` },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': `${canonicalUrl}#breadcrumb`,
      itemListElement: config.breadcrumbs.map((crumb, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: crumb.name,
        item: resolveAbsoluteUrl(origin, crumb.path),
      })),
    },
  ];

  if (config.includeFaq) {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${homeUrl}#faq`,
      mainEntity: PORTAL_FAQS.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer,
        },
      })),
    });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}
