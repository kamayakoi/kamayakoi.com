import { cache } from 'react';
import { client } from './client';
import { optimizeSanityImageUrls } from './image-url';

/**
 * Fetch from Sanity and rewrite image URLs to resized, auto-format variants so
 * the original multi-megabyte uploads are never served.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- matches client.fetch's untyped default
async function sanityFetch<R = any>(
  query: string,
  params: Record<string, unknown> = {},
  options?: { next?: { revalidate?: number | false; tags?: string[] } }
): Promise<R> {
  // Call through client.fetch directly so `this` stays bound to the client.
  const fetchTyped = client.fetch.bind(client) as unknown as (
    query: string,
    params: Record<string, unknown>,
    options?: { next?: { revalidate?: number | false; tags?: string[] } }
  ) => Promise<R>;
  const result = await fetchTyped(query, params, options);
  return optimizeSanityImageUrls(result);
}

// Helper function to get cache configuration based on environment
const getCacheConfig = (tags: string[]) => ({
  next: {
    revalidate: process.env.NODE_ENV === 'production' ? 900 : 0, // No cache in development, 15 minutes in production
    tags,
  },
});

// Events
export async function getLatestEvents(limit = 3) {
  return sanityFetch(
    `
    *[_type == "event"] | order(date desc) [0...$limit] {
      _id,
      title,
      slug,
      date,
      time,
      location,
      description,
      "flyer": {
        "url": flyer.asset->url
      },
      ticketsAvailable
    }
  `,
    { limit },
    getCacheConfig(['events'])
  );
}

export const getAllEvents = async (): Promise<Event[]> => {
  const query = `*[_type == "event"] | order(date desc) {
    _id,
    title,
    slug,
    date,
    time,
    location,
    "flyer": flyer.asset->{url},
    ticketsAvailable
  }`;
  return await sanityFetch(query, {}, getCacheConfig(['events']));
};

export async function getEventBySlug(slug: string, locale: string) {
  const event = await sanityFetch(
    `
    *[_type == "event" && slug.current == $slug][0] {
      _id,
      title,
      subtitle,
      slug,
      date,
      "dateFormatted": dateTime(date),
      "time": coalesce(time, "TBD"),
      "location": location,
      "flyer": {
        "url": flyer.asset->url
      },
      "promoVideoUrl": promoVideo.asset->url,
      "description": coalesce(description[$locale], description.en),
      "venueDetails": coalesce(venueDetails[$locale], venueDetails.en),
      hostedBy,
      ticketsAvailable,
      paymentProductId,
      ticketTypes[]{
        _key,
        name,
        price,
        description,
        details,
        stock,
        maxPerOrder,
        salesStart,
        salesEnd,
        active,
        productId,
        lomiProductId,
        lomiPriceId
      },
      lineup[]->{
        _id,
        name,
        description,
        "image": image.asset->url,
        "videoUrl": video.asset->url,
        "videoCaption": video.caption,
        socialLink,
        socialHandle,
        isResident,
        role
      },
      gallery[]{
        _key,
        "url": asset->url,
        "caption": caption
      },
      bundles[]{
        _key,
        name,
        bundleId,
        price,
        description,
        details,
        stock,
        active,
        salesStart,
        salesEnd,
        maxPerOrder,
        productId,
        lomiProductId,
        lomiPriceId,
        ticketsIncluded
      }
    }
  `,
    { slug, locale },
    getCacheConfig([`event-${slug}`, 'events'])
  );

  return event;
}

export interface LocalizedText {
  en?: string;
  fr?: string;
}

export interface EventPageData {
  _id: string;
  title: string;
  subtitle?: string;
  slug: { current: string };
  date: string;
  dateFormatted?: string;
  time?: string;
  location?: {
    venueName?: string;
    address?: string;
    googleMapsUrl?: string;
    yangoUrl?: string;
  };
  flyer?: { url: string };
  promoVideoUrl?: string;
  description?: LocalizedText;
  venueDetails?: LocalizedText;
  hostedBy?: string;
  ticketsAvailable?: boolean;
  paymentProductId?: string;
  ticketTypes?: Array<{
    _key: string;
    name: string;
    price: number;
    description?: string;
    details?: string;
    stock?: number | null;
    maxPerOrder?: number;
    salesStart?: string | null;
    salesEnd?: string | null;
    active: boolean;
    productId?: string;
    lomiProductId?: string;
    lomiPriceId?: string;
  }>;
  bundles?: Array<{
    _key: string;
    name: string;
    bundleId: { current: string };
    price: number;
    description?: string;
    details?: string;
    stock?: number | null;
    active: boolean;
    salesStart?: string | null;
    salesEnd?: string | null;
    maxPerOrder?: number;
    productId?: string;
    lomiProductId?: string;
    lomiPriceId?: string;
    ticketsIncluded?: number;
  }>;
  lineup?: Array<{
    _id: string;
    name: string;
    description?: string;
    image?: string;
    videoUrl?: string;
    videoCaption?: string;
    socialLink?: string;
    socialHandle?: string;
    isResident?: boolean;
    role?: string;
  }>;
  gallery?: Array<{ _key: string; url: string; caption?: string }>;
}

export async function getEventPageData(
  slug: string
): Promise<EventPageData | null> {
  const event = await sanityFetch(
    `
    *[_type == "event" && slug.current == $slug][0] {
      _id,
      title,
      subtitle,
      slug,
      date,
      "dateFormatted": dateTime(date),
      "time": coalesce(time, "TBD"),
      "location": location,
      "flyer": {
        "url": flyer.asset->url
      },
      "promoVideoUrl": promoVideo.asset->url,
      "description": description,
      "venueDetails": venueDetails,
      hostedBy,
      ticketsAvailable,
      paymentProductId,
      ticketTypes[]{
        _key,
        name,
        price,
        description,
        details,
        stock,
        maxPerOrder,
        salesStart,
        salesEnd,
        active,
        productId,
        lomiProductId,
        lomiPriceId
      },
      lineup[]->{
        _id,
        name,
        description,
        "image": image.asset->url,
        "videoUrl": video.asset->url,
        "videoCaption": video.caption,
        socialLink,
        socialHandle,
        isResident,
        role
      },
      gallery[]{
        _key,
        "url": asset->url,
        "caption": caption
      },
      bundles[]{
        _key,
        name,
        bundleId,
        price,
        description,
        details,
        stock,
        active,
        salesStart,
        salesEnd,
        maxPerOrder,
        productId,
        lomiProductId,
        lomiPriceId,
        ticketsIncluded
      }
    }
  `,
    { slug },
    getCacheConfig([`event-${slug}`, 'events'])
  );

  return event;
}

// Stories (using post schema)
export async function getLatestBlogPosts(limit = 2) {
  return sanityFetch(
    `
    *[_type == "post"] | order(publishedAt desc) [0...$limit] {
      _id,
      title,
      title_fr,
      slug,
      publishedAt,
      excerpt,
      excerpt_fr,
      "tags": tags,
      "languages": languages,
      "mainImage": mainImage {
        asset->,
        alt,
        caption
      },
      "category": category,
      "categories": categories[]->{
        _id,
        title,
        slug,
        color
      },
      "author": author->{
        _id,
        name,
        "image": image{
          asset->,
          alt
        },
        bio,
        role
      },
      body,
      body_fr
    }
  `,
    { limit },
    getCacheConfig(['posts'])
  );
}

export async function getAllBlogPosts() {
  return sanityFetch(
    `
    *[_type == "post"] | order(publishedAt desc) {
      _id,
      title,
      title_fr,
      slug,
      publishedAt,
      excerpt,
      excerpt_fr,
      "tags": tags,
      "languages": languages,
      "mainImage": mainImage {
        asset->,
        alt,
        caption
      },
      "category": category,
      "categories": categories[]->{
        _id,
        title,
        slug,
        color
      },
      "author": author->{
        _id,
        name,
        "image": image{
          asset->,
          alt
        },
        bio,
        role
      },
      body,
      body_fr
    }
  `,
    {},
    getCacheConfig(['posts'])
  );
}

export async function getBlogPostBySlug(slug: string) {
  const post = await sanityFetch(
    `
    *[_type == "post" && slug.current == $slug][0] {
      _id,
      title,
      title_fr,
      title_es,
      title_pt,
      title_zh,
      slug,
      publishedAt,
      excerpt,
      excerpt_fr,
      excerpt_es,
      excerpt_pt,
      excerpt_zh,
      "tags": tags,
      "languages": languages,
      "mainImage": mainImage {
        asset->,
        alt,
        caption
      },
      "category": category,
      "categories": categories[]->{
        _id,
        title,
        slug,
        color
      },
      "author": author->{
        _id,
        name,
        "image": image{
          asset->,
          alt
        },
        bio,
        role
      },
      body,
      body_fr,
      body_es,
      body_pt,
      body_zh
    }
  `,
    { slug },
    getCacheConfig([`post-${slug}`, 'posts'])
  );

  return post;
}

// Get related posts (posts with same tags or categories)
export async function getRelatedPosts(
  currentSlug: string,
  tags: string[] = [],
  limit = 3
) {
  if (!tags || tags.length === 0) {
    return sanityFetch(
      `
      *[_type == "post" && slug.current != $currentSlug] | order(publishedAt desc)[0...${limit}] {
        _id,
        title,
        title_fr,
        slug,
        publishedAt,
        excerpt,
        excerpt_fr,
        "tags": tags,
        "languages": languages,
        "mainImage": mainImage {
          asset->,
          alt,
          caption
        },
        "category": category,
        "categories": categories[] {
          _id,
          title,
          slug
        },
        "author": author->{
          _id,
          name,
          "image": image{
            asset->,
            alt
          },
          bio,
          role
        }
      }
    `,
      { currentSlug },
      getCacheConfig(['posts'])
    );
  }

  return sanityFetch(
    `
    *[_type == "post" && slug.current != $currentSlug && count(tags[@ in $tags]) > 0] | order(publishedAt desc)[0...${limit}] {
      _id,
      title,
      title_fr,
      slug,
      publishedAt,
      excerpt,
      excerpt_fr,
      "tags": tags,
      "languages": languages,
      "mainImage": mainImage {
        asset->,
        alt,
        caption
      },
      "category": category,
      "categories": categories[]->{
        _id,
        title,
        slug,
        color
      },
      "author": author->{
        _id,
        name,
        "image": image{
          asset->,
          alt
        },
        bio,
        role
      }
    }
  `,
    { currentSlug, tags },
    getCacheConfig(['posts'])
  );
}

export async function getStory() {
  return sanityFetch(
    `*[_type == "story"][0]{
      title,
      subtitle,
      content,
      "image": mainImage.asset->{
        "url": url,
        "alt": alt
      }
    }`,
    {},
    getCacheConfig(['posts'])
  );
}

// Products (New Section)
export async function getAllProducts() {
  return sanityFetch(
    `
    *[_type == "product"] | order(name asc) {
      _id,
      name,
      "slug": slug.current,
      "mainImage": images[0].asset->url,
      "price": basePrice,
      "stock": baseStock,
      description,
      "categories": categories[]->{
        _id,
        title,
        "slug": slug.current
      },
      tags,
      shippingFee,
      images[]{
        asset->{
          _id,
          url,
          metadata {
            dimensions,
            lqip
          }
        },
        alt,
        caption
      }
    }
  `,
    {},
    getCacheConfig(['products'])
  );
}

export async function getProductBySlug(slug: string) {
  return sanityFetch(
    `
    *[_type == "product" && slug.current == $slug][0] {
      _id,
      "name": name,
      "slug": slug.current,
      "mainImage": images[0].asset->url,
      description,
      "images": images[]{
        asset->{
          url,
          metadata {
            dimensions,
            lqip // Low Quality Image Placeholder
          }
        },
        alt,
        caption
      },
      "price": basePrice,
      "stock": baseStock,
      "colors": colors[]{
        name,
        "image": image.asset->url,
        available
      },
      "sizes": sizes[]{
        name,
        available
      },
      "categories": categories[]->{
        title,
        "slug": slug.current
      },
      tags,
      requiresShipping,
      weight,
      shippingFee,
    }
  `,
    { slug },
    getCacheConfig([`product-${slug}`, 'products'])
  );
}

// ================================= Shipping ================================
export interface ShippingSettings {
  defaultShippingCost: number;
}

export const getShippingSettings = async (): Promise<ShippingSettings> => {
  const query = `*[_type == "homepage"][0] {
    defaultShippingCost,
  }`;
  const result = await sanityFetch<{ defaultShippingCost?: number }>(
    query,
    {},
    getCacheConfig(['homepage', 'settings'])
  );
  return {
    defaultShippingCost: result?.defaultShippingCost ?? 0,
  };
};

// ================================= Theme / Button Color ================================
export interface HomepageThemeSettings {
  primaryButtonColor: string;
}

export const getHomepageThemeSettings = cache(
  async (): Promise<HomepageThemeSettings> => {
    const query = `*[_type == "homepage"][0] {
      primaryButtonColor,
    }`;
    const result = await sanityFetch<{ primaryButtonColor?: string }>(
      query,
      {},
      getCacheConfig(['homepage', 'settings'])
    );
    return {
      primaryButtonColor: result?.primaryButtonColor ?? 'teal',
    };
  }
);

// Define interface for the data returned by getEventsForScroller
interface EventScrollerData {
  _id: string;
  title: string;
  slug: string;
  featuredImage: string; // Matches the alias in the query
  date?: string; // Matches the optional date field in the query
  description?: string; // Add description field
  ticketsAvailable?: boolean; // <-- Add this field
}

// Define interface for parallax gallery data - export for use in components
export interface EventParallaxData {
  _id: string;
  title: string;
  slug: string;
  featuredImage: string;
  promoVideoUrl?: string; // Add video URL support
  date?: string;
  description?: string;
  ticketsAvailable?: boolean;
}

// New query for ImageScroller
export const getEventsForScroller = async (
  limit = 10
): Promise<EventScrollerData[]> => {
  // Use the specific interface
  const query = `*[_type == "event"] | order(date desc) [0...$limit] {
    _id,
    title,
    slug,
    "featuredImage": flyer.asset->url, // Alias flyer URL as featuredImage
    date, // Keep date for potential use in scroller UI
    description, // Fetch the description
    ticketsAvailable // <-- Add this field to the query
    // Add other fields if ImageScroller is adapted to show them
  }`;
  // Use the specific interface in the fetch call as well for better type safety
  return await sanityFetch<EventScrollerData[]>(
    query,
    { limit },
    getCacheConfig(['events'])
  );
};

// New query for Parallax Gallery
export const getEventsForParallax = async (
  limit = 5
): Promise<EventParallaxData[]> => {
  const query = `*[_type == "event"] | order(date desc) [0...$limit] {
    _id,
    title,
    "slug": slug.current,
    "featuredImage": flyer.asset->url,
    "promoVideoUrl": promoVideo.asset->url,
    date,
    description,
    ticketsAvailable
  }`;
  return await sanityFetch<EventParallaxData[]>(
    query,
    { limit },
    getCacheConfig(['events'])
  );
};

// ================================= Homepage ================================

// Interface for music track data
export interface MusicTrack {
  title: string;
  artist?: string;
  audioUrl: string;
  coverImageUrl?: string;
}

// Interface for homepage audio settings
export interface HomepageAudioSettings {
  audioPlayerEnabled: boolean;
  autoPlayMusic: boolean;
  musicTracks: MusicTrack[];
}

export interface HomepageLayoutData {
  primaryButtonColor: string;
  audioPlayerEnabled: boolean;
  autoPlayMusic: boolean;
  musicTracks: MusicTrack[];
}

export const getHomepageLayoutData = cache(
  async (): Promise<HomepageLayoutData> => {
    try {
      const query = `*[_type == "homepage"][0] {
        primaryButtonColor,
        audioPlayerEnabled,
        autoPlayMusic,
        "musicTracks": musicTracks[]{
          title,
          artist,
          "audioUrl": audioFile.asset->url,
          "coverImageUrl": coverImage.asset->url
        }
      }`;

      const result = await sanityFetch<{
        primaryButtonColor?: string;
        audioPlayerEnabled?: boolean;
        autoPlayMusic?: boolean;
        musicTracks?: MusicTrack[];
      }>(query, {}, getCacheConfig(['homepage', 'music', 'settings']));

      if (!result) {
        return {
          primaryButtonColor: 'teal',
          audioPlayerEnabled: true,
          autoPlayMusic: false,
          musicTracks: [],
        };
      }

      return {
        primaryButtonColor: result.primaryButtonColor ?? 'teal',
        audioPlayerEnabled: result.audioPlayerEnabled ?? true,
        autoPlayMusic: result.autoPlayMusic ?? false,
        musicTracks: result.musicTracks?.filter(track => track.audioUrl) ?? [],
      };
    } catch (error) {
      console.error('Error fetching homepage layout data:', error);
      return {
        primaryButtonColor: 'teal',
        audioPlayerEnabled: true,
        autoPlayMusic: false,
        musicTracks: [],
      };
    }
  }
);

// Fetch music tracks and audio settings from the singleton homepage document
export const getHomepageMusicTracks = cache(
  async (): Promise<HomepageAudioSettings> => {
    const layoutData = await getHomepageLayoutData();
    return {
      audioPlayerEnabled: layoutData.audioPlayerEnabled,
      autoPlayMusic: layoutData.autoPlayMusic,
      musicTracks: layoutData.musicTracks,
    };
  }
);

// ================================= Artists ================================

// Interface for artist data
export interface ArtistData {
  _id: string;
  name: string;
  slug: string;
  description?: {
    en?: string;
    fr?: string;
  };
  imageUrl?: string;
  socialLink?: string;
  socialHandle?: string;
  isResident: boolean;
  role?: string;
}

// Fetch all artists
export const getAllArtists = async (): Promise<ArtistData[]> => {
  const query = `*[_type == "artist"] | order(isResident desc, name asc) {
    _id,
    name,
    slug,
    description,
    "imageUrl": image.asset->url,
    socialLink,
    socialHandle,
    isResident,
    role
  }`;
  return await sanityFetch<ArtistData[]>(
    query,
    {},
    getCacheConfig(['artists'])
  );
};

// Fetch artist by slug
export const getArtistBySlug = async (
  slug: string
): Promise<ArtistData | null> => {
  const query = `*[_type == "artist" && slug.current == $slug][0] {
    _id,
    name,
    slug,
    description,
    "imageUrl": image.asset->url,
    socialLink,
    socialHandle,
    isResident,
    role
  }`;
  return await sanityFetch<ArtistData | null>(
    query,
    { slug },
    getCacheConfig([`artist-${slug}`, 'artists'])
  );
};

// ================================= Homepage Promo Event ================================
interface HomepagePromoEventData {
  slug?: string;
  flyerUrl?: string;
  title?: string; // Added for potential use, e.g. alt text or title attribute
}

export const getHomepagePromoEvent =
  async (): Promise<HomepagePromoEventData | null> => {
    const query = `*[_type == "homepage"][0] {
    promoEvent->{
      slug,
      "flyerUrl": flyer.asset->url,
      title
    }
  }`;
    const result = await sanityFetch<{ promoEvent?: HomepagePromoEventData }>(
      query,
      {},
      getCacheConfig(['homepage', 'events'])
    );
    return result?.promoEvent ?? null;
  };

// ================================= Navigation Settings ================================
export interface NavigationSettings {
  showBlogInNavigation?: boolean;
  showArchivesInNavigation?: boolean;
}

export const getNavigationSettings = async (): Promise<NavigationSettings> => {
  const query = `*[_type == "homepage"][0] {
      showBlogInNavigation,
      showArchivesInNavigation,
    }`;
  const result = await sanityFetch<NavigationSettings>(
    query,
    {},
    getCacheConfig(['homepage', 'navigation'])
  );
  return {
    showBlogInNavigation: result?.showBlogInNavigation ?? true,
    showArchivesInNavigation: result?.showArchivesInNavigation ?? true,
  };
};

// ================================= Homepage Content ================================

// Interface for homepage hero content
export interface HomepageHeroItem {
  _key: string;
  title?: string;
  description?: string;
  type: 'image' | 'video';
  image?: {
    asset: { url: string };
    alt?: string;
    caption?: string;
  };
  video?: {
    asset: { url: string };
  };
  videoUrl?: string;
  isActive: boolean;
}

// Interface for homepage data
export interface HomepageData {
  ticketsButtonLocation?: 'header' | 'hero';
  showBlogInNavigation?: boolean;
  showArchivesInNavigation?: boolean;
  heroContent?: HomepageHeroItem[];
  featuredEvents?: {
    _id: string;
    title: string;
    slug: { current: string };
    date: string;
    time?: string;
    location?:
      | string
      | {
          venueName?: string;
          address?: string;
        };
    description?: {
      en?: string;
      fr?: string;
    };
    flyer?: {
      url: string;
    };
    ticketsAvailable?: boolean;
  }[];
}

// Fetch homepage content
export const getHomepageContent = cache(
  async (): Promise<HomepageData | null> => {
    const query = `*[_type == "homepage"][0] {
    ticketsButtonLocation,
    showBlogInNavigation,
    showArchivesInNavigation,
    heroContent[]{
      _key,
      title,
      description,
      type,
      image{
        asset->{url},
        alt,
        caption
      },
      video{
        asset->{url}
      },
      videoUrl,
      isActive
    },
    featuredEvents[]->{
      _id,
      title,
      slug,
      date,
      time,
      location,
      description,
      "flyer": {
        "url": flyer.asset->url
      },
      ticketsAvailable
    }
  }`;

    const result = await sanityFetch<HomepageData | null>(
      query,
      {},
      getCacheConfig(['homepage'])
    );

    return result;
  }
);

// ================================= Archives / Gallery ================================

// Interface for archive image data
export interface ArchiveImageData {
  _id: string;
  imageUrl: string;
  width?: number;
  height?: number;
  category?: string;
}

// Fetch archive images for the archives page
// Flattens images from gallery documents, using title as category
export const getArchiveImages = async (): Promise<ArchiveImageData[]> => {
  const query = `*[_type == "gallery"] | order(_createdAt desc) {
    _id,
    title,
    images[]{
      _key,
      "imageUrl": asset->url,
      "width": asset->metadata.dimensions.width,
      "height": asset->metadata.dimensions.height
    }
  }`;

  const galleries = await sanityFetch<
    Array<{
      _id: string;
      title: string;
      images: Array<{
        _key: string;
        imageUrl: string;
        width?: number;
        height?: number;
      }>;
    }>
  >(query, {}, getCacheConfig(['archives']));

  // Flatten: each image gets gallery title as category (section title in UI)
  const flattened: ArchiveImageData[] = [];
  galleries.forEach(gallery => {
    gallery.images.forEach(image => {
      if (image.imageUrl) {
        flattened.push({
          _id: `${gallery._id}-${image._key}`,
          imageUrl: image.imageUrl,
          width: image.width,
          height: image.height,
          category: gallery.title,
        });
      }
    });
  });

  return flattened;
};

// ================================= Media Queries ================================

// Interface for media data
export interface MediaItem {
  _id: string;
  title: string;
  title_fr?: string;
  type:
    | 'youtube'
    | 'soundcloud'
    | 'soundcloud_playlist'
    | 'audio_url'
    | 'video_url';
  url: string;
  description?: string;
  description_fr?: string;
  thumbnail?: string;
  duration?: string;
  artist?: string;
  genre?: string;
  publishedAt?: string;
}

// Fetch all media items
export const getAllMedia = async (): Promise<MediaItem[]> => {
  const query = `*[_type == "media"] | order(publishedAt desc, _createdAt desc) {
    _id,
    title,
    title_fr,
    type,
    url,
    description,
    description_fr,
    "thumbnail": thumbnail.asset->url,
    duration,
    artist,
    genre,
    publishedAt
  }`;

  return await sanityFetch<MediaItem[]>(query, {}, getCacheConfig(['media']));
};

// Fetch media items (chronological order)
export const getMedia = async (limit = 10): Promise<MediaItem[]> => {
  const query = `*[_type == "media"] | order(publishedAt desc, _createdAt desc) [0...$limit] {
    _id,
    title,
    title_fr,
    type,
    url,
    description,
    description_fr,
    "thumbnail": thumbnail.asset->url,
    duration,
    artist,
    genre,
    publishedAt
  }`;

  return await sanityFetch<MediaItem[]>(
    query,
    { limit },
    getCacheConfig(['media'])
  );
};

// Fetch media by type
export const getMediaByType = async (
  type: string,
  limit = 20
): Promise<MediaItem[]> => {
  const query = `*[_type == "media" && type == $type] | order(publishedAt desc) [0...$limit] {
    _id,
    title,
    title_fr,
    type,
    url,
    description,
    description_fr,
    "thumbnail": thumbnail.asset->url,
    duration,
    artist,
    genre,
    publishedAt
  }`;

  return await sanityFetch<MediaItem[]>(
    query,
    { type, limit },
    getCacheConfig(['media'])
  );
};
