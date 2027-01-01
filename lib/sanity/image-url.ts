/**
 * Sanity image URL helpers.
 *
 * Sanity bills bandwidth for every byte served from cdn.sanity.io. Requesting
 * the original upload (often multi-megabyte PNGs/JPGs) is the most expensive
 * option, so every image URL that leaves the Sanity queries is rewritten to a
 * resized, auto-formatted variant.
 */

const SANITY_IMAGE_PREFIX = 'https://cdn.sanity.io/images/';

/** Default max width for images delivered to the site (covers full-bleed hero on retina). */
export const SANITY_IMAGE_DEFAULT_WIDTH = 1920;
/** Default Sanity transform quality. */
export const SANITY_IMAGE_DEFAULT_QUALITY = 75;

export function isSanityImageUrl(url: unknown): url is string {
  return typeof url === 'string' && url.startsWith(SANITY_IMAGE_PREFIX);
}

/**
 * Return a Sanity image URL constrained to `width` px, auto format (WebP/AVIF
 * when the browser supports it) and the given quality. Existing transform
 * params are preserved. Non-Sanity URLs are returned unchanged.
 */
export function sanityImageUrl(
  url: string,
  width: number = SANITY_IMAGE_DEFAULT_WIDTH,
  quality: number = SANITY_IMAGE_DEFAULT_QUALITY
): string {
  if (!isSanityImageUrl(url)) return url;
  const [base, query = ''] = url.split('?');
  const params = new URLSearchParams(query);
  if (!params.has('w')) params.set('w', String(width));
  if (!params.has('auto')) params.set('auto', 'format');
  if (!params.has('q')) params.set('q', String(quality));
  return `${base}?${params.toString()}`;
}

/** Small poster for video players; overrides the default image width. */
export function sanityPosterUrl(url?: string | null): string | undefined {
  if (!url || /\.(mp4|mov|webm)(\?|$)/i.test(url)) return undefined;
  if (!isSanityImageUrl(url)) return url;
  const [base, query = ''] = url.split('?');
  const params = new URLSearchParams(query);
  params.set('w', '720');
  params.set('auto', 'format');
  params.set('q', '75');
  params.set('fit', 'max');
  return base + '?' + params.toString();
}

/**
 * Deep-rewrite every Sanity image URL inside a query result (objects, arrays,
 * nested asset documents). Video/audio file URLs (cdn.sanity.io/files/) are
 * left untouched.
 */
export function optimizeSanityImageUrls<T>(value: T): T {
  if (typeof value === 'string') {
    return (isSanityImageUrl(value) ? sanityImageUrl(value) : value) as T;
  }
  if (Array.isArray(value)) {
    return value.map(item => optimizeSanityImageUrls(item)) as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
      out[key] = optimizeSanityImageUrls(v);
    }
    return out as T;
  }
  return value;
}
