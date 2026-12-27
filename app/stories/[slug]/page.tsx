import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getBlogPostBySlug, getHomepageContent } from '@/lib/sanity/queries';
import StoryPageSkeleton from '@/components/stories/story-page-skeleton';
import StorySlugContentClient from '@/components/stories/story-slug-content-client';

interface PageProps {
  params: Promise<{ slug: string; locale?: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getBlogPostBySlug(slug);

  if (!post) {
    return { title: 'Story not found' };
  }

  return {
    title: post.title,
    description: post.excerpt || undefined,
  };
}

// Prerender story pages so they are served from the CDN.
export async function generateStaticParams() {
  const { getAllBlogPosts } = await import('@/lib/sanity/queries');
  const posts = await getAllBlogPosts();
  return ((posts ?? []) as Array<{ slug?: string | { current?: string } }>)
    .map(post => ({
      slug:
        typeof post.slug === 'string' ? post.slug : post.slug?.current || '',
    }))
    .filter(p => p.slug);
}

export default function StoryPage({ params }: PageProps) {
  return (
    <Suspense fallback={<StoryPageSkeleton />}>
      <StoryContent params={params} />
    </Suspense>
  );
}

async function StoryContent({ params }: PageProps) {
  const { slug } = await params;
  const [post, homepageData] = await Promise.all([
    getBlogPostBySlug(slug),
    getHomepageContent(),
  ]);

  if (!post) {
    notFound();
  }

  return (
    <StorySlugContentClient
      post={post}
      ticketsButtonLocation={homepageData?.ticketsButtonLocation}
      showBlogInNavigation={homepageData?.showBlogInNavigation}
      showArchivesInNavigation={homepageData?.showArchivesInNavigation}
    />
  );
}
