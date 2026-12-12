import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.ico',
          'favicon-32x32.png',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'robots.txt',
          'sitemap.xml',
          'assets/aistudio/images__1__e2670960.jpeg',
          'assets/aistudio/Mavada_Smart_Lock_47905543.jpeg',
        ],
        manifest: {
          id: '/',
          name: 'Mavada SmartLock',
          short_name: 'Mavada Lock',
          description: 'Smart property access management platform for tenants, estate managers, and administrators.',
          theme_color: '#0E148B',
          background_color: '#EFF6FF',
          display: 'standalone',
          start_url: '/tenant/login',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      {
        name: 'mavada-build-seo-absolute-urls',
        apply: 'build',
        transformIndexHtml(html) {
          const rawOrigin =
            process.env.APP_URL ||
            (process.env.VERCEL_PROJECT_PRODUCTION_URL
              ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
              : process.env.VERCEL_URL
              ? `https://${process.env.VERCEL_URL}`
              : '');
          if (!rawOrigin) {
            return html;
          }
          const origin = rawOrigin.replace(/\/+$/, '');
          return html
            .replace(/content="\/assets\//g, `content="${origin}/assets/`)
            .replace(
              /href="\/assets\/aistudio\/Mavada_Smart_Lock_47905543\.jpeg"/g,
              `href="${origin}/assets/aistudio/Mavada_Smart_Lock_47905543.jpeg"`
            )
            .replace(/<meta property="og:url" content="\/" \/>/g, `<meta property="og:url" content="${origin}/" />`)
            .replace(/<\/title>/i, `</title>\n    <link rel="canonical" href="${origin}/" />`);
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
