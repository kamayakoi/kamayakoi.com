import { NextRequest } from 'next/server';

const ALLOWED_HOST = 'cdn.sanity.io';
const MAX_DOWNLOAD_WIDTH = 2000;
const DOWNLOAD_QUALITY = 85;

/**
 * Only proxy Sanity CDN assets, and make sure image downloads request a
 * bounded, auto-formatted transform instead of the original upload.
 */
function normalizeDownloadUrl(raw: string): URL | null {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' || parsed.hostname !== ALLOWED_HOST) {
    return null;
  }

  if (parsed.pathname.startsWith('/images/')) {
    const requestedWidth = Number(parsed.searchParams.get('w'));
    const width =
      Number.isFinite(requestedWidth) && requestedWidth > 0
        ? Math.min(requestedWidth, MAX_DOWNLOAD_WIDTH)
        : MAX_DOWNLOAD_WIDTH;
    parsed.searchParams.set('w', String(width));

    const requestedQuality = Number(parsed.searchParams.get('q'));
    const quality =
      Number.isFinite(requestedQuality) && requestedQuality > 0
        ? Math.min(requestedQuality, DOWNLOAD_QUALITY)
        : DOWNLOAD_QUALITY;
    parsed.searchParams.set('q', String(quality));

    if (!parsed.searchParams.has('auto')) {
      parsed.searchParams.set('auto', 'format');
    }
  }

  return parsed;
}

export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get('url');

  if (!url) {
    return new Response('Missing url parameter', { status: 400 });
  }

  const target = normalizeDownloadUrl(url);
  if (!target) {
    return new Response('Invalid url parameter', { status: 400 });
  }

  try {
    const remoteResponse = await fetch(target.toString());

    if (!remoteResponse.ok || !remoteResponse.body) {
      return new Response('Failed to fetch image', { status: 502 });
    }

    // Derive a filename from the remote URL
    const urlPath = target.pathname;
    const lastSegment =
      urlPath.substring(urlPath.lastIndexOf('/') + 1) || 'image';
    const filename = lastSegment.includes('.')
      ? lastSegment
      : `${lastSegment}.jpg`;

    const contentType =
      remoteResponse.headers.get('content-type') ?? 'application/octet-stream';

    return new Response(remoteResponse.body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${filename}"`,
        // Let the browser and Vercel's CDN serve repeat downloads so they do
        // not hit Sanity again.
        'Cache-Control':
          'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400',
      },
    });
  } catch (err) {
    console.error('Error proxying image download', err);
    return new Response('Error downloading image', { status: 500 });
  }
}
