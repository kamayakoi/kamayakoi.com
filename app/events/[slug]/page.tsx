import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import EventPageContent from '@/components/events/event-page-content';
import EventPageSkeleton from '@/components/events/event-page-skeleton';
import {
  getEventPageData,
  getEventsForParallax,
  getHomepageContent,
} from '@/lib/sanity/queries';

// Helper to get locale (consistent with other page)
const getPageLocale = (params?: { slug?: string; locale?: string }): string => {
  return params?.locale || process.env.NEXT_PUBLIC_DEFAULT_LOCALE || 'en';
};

export async function generateMetadata({
  params: paramsPromise,
}: {
  params: Promise<{ slug: string; locale?: string }>;
}) {
  const params = await paramsPromise;
  const currentLanguage = getPageLocale(params);
  const { slug } = params;
  const { getEventBySlug } = await import('@/lib/sanity/queries');
  const event = await getEventBySlug(slug, currentLanguage);

  if (!event) {
    return {
      title: 'Event not found',
    };
  }

  return {
    title: `${event.title}`,
    description: event.subtitle || event.description,
  };
}

// Prerender event pages (including the 31 Dec NYE event) so they are served
// from the CDN instead of being rendered on every request.
export async function generateStaticParams() {
  const { getAllEvents } = await import('@/lib/sanity/queries');
  const events = await getAllEvents();
  return ((events ?? []) as Array<{ slug?: string | { current?: string } }>)
    .map(event => ({
      slug:
        typeof event.slug === 'string' ? event.slug : event.slug?.current || '',
    }))
    .filter(p => p.slug);
}

export default async function EventPage({
  params: paramsPromise,
}: {
  params: Promise<{ slug: string; locale?: string }>;
}) {
  return (
    <Suspense fallback={<EventPageSkeleton />}>
      <EventContent params={paramsPromise} />
    </Suspense>
  );
}

async function EventContent({
  params: paramsPromise,
}: {
  params: Promise<{ slug: string; locale?: string }>;
}) {
  const { slug } = await paramsPromise;
  const [event, allEvents, homepageData] = await Promise.all([
    getEventPageData(slug),
    getEventsForParallax(10),
    getHomepageContent(),
  ]);

  if (!event) {
    notFound();
  }

  return (
    <EventPageContent
      event={event}
      allEvents={allEvents}
      ticketsButtonLocation={homepageData?.ticketsButtonLocation}
      showBlogInNavigation={homepageData?.showBlogInNavigation}
      showArchivesInNavigation={homepageData?.showArchivesInNavigation}
    />
  );
}
