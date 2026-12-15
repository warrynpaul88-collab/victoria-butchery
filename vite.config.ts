import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const SHARE_IMAGE_PATH =
  '/assets/aistudio/WhatsApp_Image_2026-12-14_at_1.07.19_PM_9d4e737a.jpeg';

function normalizeBaseUrl(raw?: string | null): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  const withScheme =
    trimmed.startsWith('http://') || trimmed.startsWith('https://')
      ? trimmed
      : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

function resolveBuildSiteUrl(env: Record<string, string>): string {
  return (
    normalizeBaseUrl(env.VITE_SITE_URL) ||
    normalizeBaseUrl(env.VERCEL_PROJECT_PRODUCTION_URL) ||
    normalizeBaseUrl(env.VERCEL_URL) ||
    ''
  );
}

function buildRobotsTxt(baseUrl: string): string {
  const sitemapLine = baseUrl
    ? `Sitemap: ${baseUrl}/sitemap.xml`
    : 'Sitemap: /sitemap.xml';
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /admin/',
    '',
    sitemapLine,
    '',
  ].join('\n');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildSitemapXml(baseUrl: string): string {
  const origin = baseUrl || 'https://victoriabutcheries.co.ke';
  const lastmod = new Date().toISOString().slice(0, 10);
  const urls = [
    { loc: `${origin}/`, changefreq: 'weekly', priority: '1.0' },
    { loc: `${origin}/products`, changefreq: 'weekly', priority: '0.9' },
  ];

  const entries = urls
    .map(
      (entry) => `  <url>
    <loc>${escapeXml(entry.loc)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`;
}

function victoriaDomainAssetsPlugin(configuredBaseUrl: string): Plugin {
  return {
    name: 'victoria-domain-assets',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const canonicalTag = configuredBaseUrl
          ? `<link rel="canonical" href="${configuredBaseUrl}/" />`
          : '';
        let output = html.replace('<!--canonical-tag-->', canonicalTag);
        if (!configuredBaseUrl) return output;
        output = output
          .replace(
            '<meta property="og:url" content="/" />',
            `<meta property="og:url" content="${configuredBaseUrl}/" />`
          )
          .replace(
            `<meta property="og:image" content="${SHARE_IMAGE_PATH}" />`,
            `<meta property="og:image" content="${configuredBaseUrl}${SHARE_IMAGE_PATH}" />`
          )
          .replace(
            `<meta name="twitter:image" content="${SHARE_IMAGE_PATH}" />`,
            `<meta name="twitter:image" content="${configuredBaseUrl}${SHARE_IMAGE_PATH}" />`
          );
        return output;
      },
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const urlPath = (req.url ?? '').split('?')[0];
        if (urlPath !== '/robots.txt' && urlPath !== '/sitemap.xml') {
          return next();
        }
        const protoHeader = req.headers['x-forwarded-proto'];
        const proto =
          typeof protoHeader === 'string' ? protoHeader.split(',')[0].trim() : 'http';
        const host = req.headers.host;
        const reqOrigin = host ? `${proto}://${host}` : '';
        const effectiveBaseUrl = configuredBaseUrl || reqOrigin;

        if (urlPath === '/robots.txt') {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          res.end(buildRobotsTxt(effectiveBaseUrl));
          return;
        }
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/xml; charset=utf-8');
        res.end(buildSitemapXml(effectiveBaseUrl));
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const urlPath = (req.url ?? '').split('?')[0];
        if (urlPath !== '/robots.txt' && urlPath !== '/sitemap.xml') {
          return next();
        }
        const host = req.headers.host;
        const reqOrigin = host ? `http://${host}` : '';
        const effectiveBaseUrl = configuredBaseUrl || reqOrigin;

        if (urlPath === '/robots.txt') {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          res.end(buildRobotsTxt(effectiveBaseUrl));
          return;
        }
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/xml; charset=utf-8');
        res.end(buildSitemapXml(effectiveBaseUrl));
      });
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: buildRobotsTxt(configuredBaseUrl),
      });
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: buildSitemapXml(configuredBaseUrl),
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const configuredBaseUrl = resolveBuildSiteUrl(env);

  return {
    appType: 'spa',
    plugins: [
      react(),
      tailwindcss(),
      victoriaDomainAssetsPlugin(configuredBaseUrl),
    ],
    server: {
      port: 3000,
      host: '0.0.0.0',
    },
    build: {
      outDir: 'dist',
    },
  };
});
