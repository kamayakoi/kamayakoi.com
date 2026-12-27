import { NextResponse } from 'next/server';
import { getArchiveImages } from '@/lib/sanity/queries';
import { mapArchiveImagesForClient } from '@/lib/utils/archive-images';

// Cache the response; the underlying Sanity query is cached and tagged 'archives'.
export const revalidate = 900;

export async function GET() {
  try {
    const archiveImages = await getArchiveImages();
    const items = mapArchiveImagesForClient(archiveImages);

    return NextResponse.json(items, {
      headers: {
        'Cache-Control':
          'public, max-age=300, s-maxage=900, stale-while-revalidate=86400',
      },
    });
  } catch (error) {
    console.error(
      '[API Route] Error fetching archive images from Sanity:',
      error
    );
    return NextResponse.json(
      { error: 'Internal Server Error fetching gallery images from Sanity.' },
      { status: 500 }
    );
  }
}
