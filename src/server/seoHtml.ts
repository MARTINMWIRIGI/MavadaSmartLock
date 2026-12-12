import type { Request } from 'express';
import {
  FEATURED_SHARE_IMAGE_ALT,
  FEATURED_SHARE_IMAGE_PATH,
  PUBLIC_SITEMAP_ROUTES,
  buildStructuredDataGraph,
  getRouteSeo,
  resolveAbsoluteUrl,
} from '../lib/seo.ts';

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function resolveRequestOrigin(req: Request): string {
  const configuredAppUrl = process.env.APP_URL?.trim();
  if (configuredAppUrl) {
    return configuredAppUrl.replace(/\/+$/, '');
  }

  const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const proto = forwardedProto || req.protocol || 'https';
  const host = req.get('x-forwarded-host')?.split(',')[0]?.trim() || req.get('host');
  if (host) {
    return `${proto}://${host}`;
  }
  return '';
}

function replaceTagAttr(
  html: string,
  pattern: RegExp,
  replacement: string
): string {
  return pattern.test(html) ? html.replace(pattern, replacement) : html;
}

export function injectSeoIntoHtml(
  rawHtml: string,
  pathname: string,
  origin: string
): string {
  const seo = getRouteSeo(pathname);
  const canonicalUrl = resolveAbsoluteUrl(origin, seo.path);
  const shareImageUrl = resolveAbsoluteUrl(origin, FEATURED_SHARE_IMAGE_PATH);
  const sitemapUrl = resolveAbsoluteUrl(origin, '/sitemap.xml');

  const safeTitle = escapeHtmlAttr(seo.title);
  const safeDesc = escapeHtmlAttr(seo.description);
  const safeRobots = escapeHtmlAttr(seo.robots);
  const safeCanonical = escapeHtmlAttr(canonicalUrl);
  const safeShareImg = escapeHtmlAttr(shareImageUrl);
  const safeShareAlt = escapeHtmlAttr(FEATURED_SHARE_IMAGE_ALT);
  const safeSitemap = escapeHtmlAttr(sitemapUrl);

  let html = rawHtml;

  html = replaceTagAttr(html, /<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
  html = replaceTagAttr(
    html,
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${safeDesc}" />`
  );
  html = replaceTagAttr(
    html,
    /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="robots" content="${safeRobots}" />`
  );
  html = replaceTagAttr(
    html,
    /<meta\s+name="googlebot"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="googlebot" content="${safeRobots}" />`
  );
  if (/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i.test(html)) {
    html = html.replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
      `<link rel="canonical" href="${safeCanonical}" />`
    );
  } else {
    html = html.replace(
      /<\/title>/i,
      `</title>\n    <link rel="canonical" href="${safeCanonical}" />`
    );
  }
  html = replaceTagAttr(
    html,
    /<link\s+rel="sitemap"[^>]*>/i,
    `<link rel="sitemap" type="application/xml" title="Sitemap" href="${safeSitemap}" />`
  );
  html = replaceTagAttr(
    html,
    /<link\s+rel="image_src"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="image_src" href="${safeShareImg}" />`
  );

  // OpenGraph tags
  html = replaceTagAttr(
    html,
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${safeCanonical}" />`
  );
  html = replaceTagAttr(
    html,
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${safeTitle}" />`
  );
  html = replaceTagAttr(
    html,
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${safeDesc}" />`
  );
  html = replaceTagAttr(
    html,
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image" content="${safeShareImg}" />`
  );
  html = replaceTagAttr(
    html,
    /<meta\s+property="og:image:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image:url" content="${safeShareImg}" />`
  );
  html = replaceTagAttr(
    html,
    /<meta\s+property="og:image:secure_url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image:secure_url" content="${safeShareImg}" />`
  );
  html = replaceTagAttr(
    html,
    /<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image:alt" content="${safeShareAlt}" />`
  );

  // Twitter Card tags
  html = replaceTagAttr(
    html,
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${safeTitle}" />`
  );
  html = replaceTagAttr(
    html,
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${safeDesc}" />`
  );
  html = replaceTagAttr(
    html,
    /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:image" content="${safeShareImg}" />`
  );
  html = replaceTagAttr(
    html,
    /<meta\s+name="twitter:image:alt"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:image:alt" content="${safeShareAlt}" />`
  );
  html = replaceTagAttr(
    html,
    /<meta\s+itemprop="image"\s+content="[^"]*"\s*\/?>/i,
    `<meta itemprop="image" content="${safeShareImg}" />`
  );

  // Schema.org JSON-LD graph
  const structuredJson = JSON.stringify(buildStructuredDataGraph(origin, pathname)).replace(
    /<\/script>/gi,
    '<\\/script>'
  );
  html = replaceTagAttr(
    html,
    /<script\s+id="mavada-structured-data"\s+type="application\/ld\+json">[\s\S]*?<\/script>/i,
    `<script id="mavada-structured-data" type="application/ld+json">${structuredJson}</script>`
  );

  return html;
}

export function generateRobotsTxt(origin: string): string {
  const sitemapUrl = resolveAbsoluteUrl(origin, '/sitemap.xml');
  return [
    'User-agent: *',
    'Allow: /',
    'Allow: /tenant/login',
    'Allow: /management/login',
    'Allow: /admin/login',
    'Allow: /assets/',
    'Disallow: /api/',
    '',
    `Sitemap: ${sitemapUrl}`,
    '',
  ].join('\n');
}

export function generateSitemapXml(origin: string): string {
  const shareImageUrl = escapeXml(resolveAbsoluteUrl(origin, FEATURED_SHARE_IMAGE_PATH));
  const today = new Date().toISOString().slice(0, 10);

  const urlNodes = PUBLIC_SITEMAP_ROUTES.map((entry) => {
    const loc = escapeXml(resolveAbsoluteUrl(origin, entry.path));
    const title = escapeXml(entry.imageTitle);
    const caption = escapeXml(entry.imageCaption);
    return `  <url>
    <loc>${loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
    <image:image>
      <image:loc>${shareImageUrl}</image:loc>
      <image:title>${title}</image:title>
      <image:caption>${caption}</image:caption>
    </image:image>
  </url>`;
  }).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urlNodes}
</urlset>
`;
}
