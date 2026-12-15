import { BUSINESS_INFO } from './butcheryLogic';

export type AppRoute = 'store' | 'products' | 'admin';

export const DEFAULT_SHARE_IMAGE_PATH =
  '/assets/aistudio/WhatsApp_Image_2026-12-14_at_1.07.19_PM_9d4e737a.jpeg';

/**
 * Normalizes a configured base URL (strips whitespace, trailing slashes, and invalid values).
 */
export function normalizeSiteBaseUrl(rawUrl?: string | null): string {
  const trimmed = (rawUrl ?? '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

/**
 * Single configurable base URL for the storefront:
 * 1. Explicit `VITE_SITE_URL` environment variable override (e.g. custom domain)
 * 2. Current browser `window.location.origin` fallback (works automatically on Vercel previews & localhost)
 */
export function getSiteBaseUrl(overrideUrl?: string | null): string {
  const explicitOverride = normalizeSiteBaseUrl(overrideUrl);
  if (explicitOverride) return explicitOverride;

  const envUrl =
    typeof import.meta !== 'undefined' && import.meta.env
      ? normalizeSiteBaseUrl(import.meta.env.VITE_SITE_URL as string | undefined)
      : '';
  if (envUrl) return envUrl;

  if (typeof window !== 'undefined' && window.location?.origin) {
    return normalizeSiteBaseUrl(window.location.origin);
  }

  return '';
}

export function buildCanonicalUrl(path: string = '/', baseUrlOverride?: string | null): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const baseUrl = getSiteBaseUrl(baseUrlOverride);
  if (!baseUrl) return cleanPath;
  return cleanPath === '/' ? `${baseUrl}/` : `${baseUrl}${cleanPath}`;
}

export function buildShareImageUrl(
  assetPath: string = DEFAULT_SHARE_IMAGE_PATH,
  baseUrlOverride?: string | null
): string {
  const cleanAsset = assetPath.startsWith('/') ? assetPath : `/${assetPath}`;
  const baseUrl = getSiteBaseUrl(baseUrlOverride);
  return baseUrl ? `${baseUrl}${cleanAsset}` : cleanAsset;
}

const ROUTE_SEO: Record<
  AppRoute,
  { path: string; title: string; description: string; robots: string }
> = {
  store: {
    path: '/',
    title: `${BUSINESS_INFO.name} — ${BUSINESS_INFO.tagline}`,
    description:
      'Order fresh beef, goat, chicken, and pork by exact weight with delivery across Kenya. Freshness and excellence you can trust.',
    robots: 'index, follow',
  },
  products: {
    path: '/products',
    title: `Products & Cuts | ${BUSINESS_INFO.name}`,
    description:
      'Browse fresh beef, goat, chicken, and pork cuts prepared to your exact weight and preferences for homes, hotels, and supermarkets across Kenya.',
    robots: 'index, follow',
  },
  admin: {
    path: '/admin',
    title: `Staff Operations | ${BUSINESS_INFO.name}`,
    description: `Internal operations dashboard for ${BUSINESS_INFO.name}.`,
    robots: 'noindex, nofollow',
  },
};

function upsertHeadMeta(
  selector: string,
  createAttr: { attr: 'name' | 'property'; value: string },
  content: string
): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(createAttr.attr, createAttr.value);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string): void {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

/**
 * Keeps canonical URL, OpenGraph URL/image, title, and robots directives synchronized with the active route.
 */
export function syncRouteSeoMetadata(route: AppRoute): void {
  if (typeof document === 'undefined') return;
  const meta = ROUTE_SEO[route];
  const canonicalUrl = buildCanonicalUrl(meta.path);
  const shareImageUrl = buildShareImageUrl();

  document.title = meta.title;
  upsertCanonicalLink(canonicalUrl);
  upsertHeadMeta('meta[name="robots"]', { attr: 'name', value: 'robots' }, meta.robots);
  upsertHeadMeta('meta[name="description"]', { attr: 'name', value: 'description' }, meta.description);
  upsertHeadMeta('meta[property="og:url"]', { attr: 'property', value: 'og:url' }, canonicalUrl);
  upsertHeadMeta('meta[property="og:title"]', { attr: 'property', value: 'og:title' }, meta.title);
  upsertHeadMeta(
    'meta[property="og:description"]',
    { attr: 'property', value: 'og:description' },
    meta.description
  );
  upsertHeadMeta('meta[property="og:image"]', { attr: 'property', value: 'og:image' }, shareImageUrl);
  upsertHeadMeta('meta[name="twitter:title"]', { attr: 'name', value: 'twitter:title' }, meta.title);
  upsertHeadMeta(
    'meta[name="twitter:description"]',
    { attr: 'name', value: 'twitter:description' },
    meta.description
  );
  upsertHeadMeta('meta[name="twitter:image"]', { attr: 'name', value: 'twitter:image' }, shareImageUrl);
}
