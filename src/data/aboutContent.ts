export type AboutHighlightIcon = 'cuts' | 'hygiene' | 'delivery';

export interface AboutGalleryPhoto {
  id: string;
  src: string;
  width: number;
  height: number;
  alt: string;
  caption: string;
  /** Tailwind object-position class for smart thumbnail cropping */
  objectPositionClass: string;
}

export interface AboutHighlightItem {
  id: string;
  icon: AboutHighlightIcon;
  title: string;
  description: string;
}

export interface AboutVideoConfig {
  /** Local MP4 video path inside public/ */
  mp4Src: string;
  /** Poster image displayed before the user clicks Play */
  posterSrc: string;
  posterAlt: string;
  posterWidth: number;
  posterHeight: number;
  /**
   * Optional YouTube URL (e.g. https://www.youtube.com/watch?v=VIDEO_ID or https://youtu.be/VIDEO_ID).
   * Leave empty ('') to play the local MP4 walkthrough video.
   */
  youtubeUrl: string;
  title: string;
  caption: string;
}

export interface AboutSectionContent {
  eyebrow: string;
  heading: string;
  intro: string;
  highlights: AboutHighlightItem[];
  gallery: AboutGalleryPhoto[];
  video: AboutVideoConfig;
}

/**
 * Editable copy and media configuration for the "About Victoria Butcheries Limited" section.
 * Update the text, image paths, alt descriptions, or optional YouTube link below at any time.
 */
export const ABOUT_SECTION_CONTENT: AboutSectionContent = {
  eyebrow: 'About Us',
  heading: 'About Victoria Butcheries Limited',
  intro:
    'Welcome to Victoria Butcheries Limited. We prepare fresh beef, goat, chicken, and pork cuts to your exact kilogram weight in a clean, temperature-controlled shop environment for both everyday home cooking and business supply. Replace this short placeholder paragraph anytime with your own story.',
  highlights: [
    {
      id: 'fresh-cuts',
      icon: 'cuts',
      title: 'Fresh cuts',
      description:
        'Trimmed and portioned to order by weight, with custom cut and preparation notes.',
    },
    {
      id: 'clean-preparation',
      icon: 'hygiene',
      title: 'Clean preparation',
      description:
        'Tiled preparation room, stainless steel worktables, and chilled glass display counters.',
    },
    {
      id: 'reliable-delivery',
      icon: 'delivery',
      title: 'Reliable delivery',
      description:
        'Phone-confirmed orders packed neatly and dispatched to homes, hotels, and retail outlets.',
    },
  ],
  gallery: [
    {
      id: 'shop-counters',
      src: '/assets/aistudio/WhatsApp_Image_2026-12-14_at_12.24.51_PM_25bad9c8.jpeg',
      width: 1600,
      height: 1200,
      alt: 'Victoria Butcheries Limited storefront showing chilled glass display counters, cut guides, and counter staff',
      caption: 'Chilled Display Counters',
      objectPositionClass: 'object-center',
    },
    {
      id: 'prep-room',
      src: '/assets/aistudio/WhatsApp_Image_2026-12-14_at_12.24.52_PM_3c879241.jpeg',
      width: 1200,
      height: 1600,
      alt: 'Enclosed white-tiled preparation room seen through glass doors with hanging hooks and stainless steel worktable',
      caption: 'Tiled Preparation Room',
      objectPositionClass: 'object-[50%_38%]',
    },
    {
      id: 'service-desk',
      src: '/assets/aistudio/WhatsApp_Image_2026-12-14_at_12.24.52_PM__1__f605d5c5.jpeg',
      width: 1600,
      height: 1200,
      alt: 'Customer service window and refrigerated meat display cabinet with digital weighing scales',
      caption: 'Weighing & Service Desk',
      objectPositionClass: 'object-center',
    },
    {
      id: 'delivery-truck',
      src: '/assets/aistudio/WhatsApp_Image_2026-12-14_at_12.24.52_PM__2__dbcc45eb.jpeg',
      width: 1600,
      height: 1200,
      alt: 'Victoria Butcheries Limited compartment delivery truck prepared for meat distribution',
      caption: 'Distribution Fleet',
      objectPositionClass: 'object-center',
    },
  ],
  video: {
    mp4Src: '/assets/aistudio/WhatsApp_Video_2026-12-14_at_12.24.51_PM__1__5c117b2f.mp4',
    posterSrc: '/assets/aistudio/WhatsApp_Image_2026-12-14_at_12.24.51_PM_25bad9c8.jpeg',
    posterAlt: 'Poster preview of Victoria Butcheries Limited display counters and cutting room walkthrough video',
    posterWidth: 1600,
    posterHeight: 1200,
    youtubeUrl: '',
    title: 'Inside Victoria Butcheries Limited',
    caption: 'Walkthrough of our display counter, cutting station, and weighing desk.',
  },
};

/**
 * Extracts a YouTube video ID from watch, share, shorts, or embed URLs.
 */
export function extractYouTubeVideoId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const url = new URL(trimmed);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      const id = url.pathname.replace(/^\//, '').split('/')[0];
      return id && /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? id : null;
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const vParam = url.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{6,20}$/.test(vParam)) {
        return vParam;
      }
      const parts = url.pathname.split('/').filter(Boolean);
      if (
        parts.length >= 2 &&
        (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live')
      ) {
        const candidate = parts[1];
        return /^[a-zA-Z0-9_-]{6,20}$/.test(candidate) ? candidate : null;
      }
    }
  } catch {
    return null;
  }

  return null;
}
