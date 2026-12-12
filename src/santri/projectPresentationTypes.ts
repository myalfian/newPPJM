import type { StemRubrikRow } from '../pages/smart-jm/stemProjects';

export type SlideLayout =
  | 'single'
  | 'two-column'
  | 'image-left'
  | 'image-right'
  | 'fullscreen-image'
  | 'grid'
  | 'centered'
  | 'split';

export type ElementAnimationType =
  | 'none'
  | 'fade'
  | 'slide-up'
  | 'slide-left'
  | 'slide-right'
  | 'zoom';

export type SlideTransitionType = 'fade-scale' | 'slide' | 'fade';

export interface ElementAnimation {
  type?: ElementAnimationType;
  delay?: number; // seconds
  duration?: number; // seconds
  stagger?: number; // seconds between children
}

export interface SlideBackground {
  type?: 'solid' | 'gradient' | 'image';
  color?: string;
  gradient?: string;
  imageUrl?: string;
  overlay?: string; // CSS rgba/gradient overlay over background image
  size?: 'cover' | 'contain';
}

export interface SlideStyle {
  fontFamily?: string;
  fontSize?: 'sm' | 'md' | 'lg' | 'xl' | string;
  textColor?: string;
  mutedColor?: string;
  accentColor?: string;
  alignment?: 'left' | 'center' | 'right';
  padding?: string;
  spacing?: string;
  borderRadius?: string;
  shadow?: string;
  cardBackground?: string;
  cardBorder?: string;
}

export type KnownBlockType =
  | 'heading'
  | 'text'
  | 'image'
  | 'video'
  | 'list'
  | 'code'
  | 'quote'
  | 'gallery'
  | 'stat';

export interface GalleryImageItem {
  url: string;
  alt?: string;
  caption?: string;
}

export interface SlideBlock {
  id: string;
  type: KnownBlockType | string;
  column?: 'left' | 'right' | 'full';
  // Heading / Text / Quote / Code
  content?: string;
  level?: 1 | 2 | 3;
  author?: string;
  language?: string;
  // List
  items?: string[];
  ordered?: boolean;
  // Image / Video
  url?: string;
  alt?: string;
  caption?: string;
  objectFit?: 'contain' | 'cover';
  poster?: string;
  // Gallery
  images?: GalleryImageItem[];
  // Stat / Metric
  value?: string;
  label?: string;
  // Per-block style & animation overrides (WYSIWYG)
  style?: {
    color?: string;
    background?: string;
    fontSize?: string;
    fontWeight?: string | number;
    fontFamily?: string;
    textAlign?: 'left' | 'center' | 'right';
    padding?: string;
    borderRadius?: string;
    boxShadow?: string;
    border?: string;
  };
  animation?: ElementAnimation;
  // Allow arbitrary custom data for unknown block fallback
  [key: string]: unknown;
}

export interface PresentationSlide {
  id: string;
  tag?: string;
  title?: string;
  subtitle?: string;
  layout?: SlideLayout;
  background?: SlideBackground;
  style?: SlideStyle;
  blocks?: SlideBlock[];
  // Legacy fields supported seamlessly
  bullets?: string[];
  highlight?: string;
  image?: string;
  // Motion & presenter metadata
  animation?: ElementAnimation;
  transition?: SlideTransitionType;
  duration?: number; // seconds for autoplay
  speakerNotes?: string;
}

export interface SantriProjectItem {
  id: string;
  title: string;
  category: string;
  level: string;
  status: 'Aktif' | 'Siap Presentasi' | 'Selesai';
  progress: number;
  summary: string;
  thumbnail: string;
  mentor: string;
  teamLabel: string;
  presentationSchedule: string;
  presentationDuration: string;
  presentationUrl?: string;
  source: 'database' | 'tugas' | 'kurikulum';
  linkedTugasId?: string;
  edpStep: number;
  slides: PresentationSlide[];
  materiLinks: Array<{ title: string; type: string; url: string }>;
  lkpdLinks: Array<{ title: string; url: string }>;
  rubrik: StemRubrikRow[];
}

export interface CustomPresentationSubmission {
  projectId: string;
  deckUrl: string;
  deckTitle: string;
  notes: string;
  updatedAt: string;
}

export function isSafeMediaUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  if (trimmed.startsWith('blob:')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function extractYouTubeEmbedUrl(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') {
      const id = u.pathname.replace('/', '').trim();
      return id ? `https://www.youtube.com/embed/${encodeURIComponent(id)}?rel=0` : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (u.pathname === '/watch') {
        const id = u.searchParams.get('v');
        return id ? `https://www.youtube.com/embed/${encodeURIComponent(id)}?rel=0` : null;
      }
      if (u.pathname.startsWith('/embed/')) {
        return url;
      }
      if (u.pathname.startsWith('/shorts/')) {
        const id = u.pathname.replace('/shorts/', '').split('/')[0];
        return id ? `https://www.youtube.com/embed/${encodeURIComponent(id)}?rel=0` : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Ensures any slide object (custom WYSIWYG JSON or legacy simple slide)
 * can be rendered cleanly without stripping or normalizing student styles.
 */
export function normalizeSlideForRender(raw: PresentationSlide, index: number): PresentationSlide {
  if (Array.isArray(raw.blocks) && raw.blocks.length > 0) {
    return {
      ...raw,
      id: raw.id || `slide-${index + 1}`,
      layout: raw.layout || 'single',
    };
  }

  // Convert legacy simple fields (title, bullets, image, highlight) into blocks while keeping original style/background
  const blocks: SlideBlock[] = [];
  if (raw.title) {
    blocks.push({
      id: `${raw.id || index}-h`,
      type: 'heading',
      level: 1,
      content: raw.title,
      column: raw.image ? 'left' : 'full',
      animation: { type: 'slide-up', delay: 0.05, duration: 0.35 },
    });
  }
  if (raw.subtitle) {
    blocks.push({
      id: `${raw.id || index}-sub`,
      type: 'text',
      content: raw.subtitle,
      column: raw.image ? 'left' : 'full',
      animation: { type: 'fade', delay: 0.12, duration: 0.35 },
    });
  }
  if (Array.isArray(raw.bullets) && raw.bullets.length > 0) {
    blocks.push({
      id: `${raw.id || index}-list`,
      type: 'list',
      items: raw.bullets,
      column: raw.image ? 'left' : 'full',
      animation: { type: 'slide-up', delay: 0.18, duration: 0.4, stagger: 0.06 },
    });
  }
  if (raw.highlight) {
    blocks.push({
      id: `${raw.id || index}-quote`,
      type: 'quote',
      content: raw.highlight,
      column: raw.image ? 'left' : 'full',
      animation: { type: 'fade', delay: 0.28, duration: 0.35 },
    });
  }
  if (raw.image) {
    blocks.push({
      id: `${raw.id || index}-img`,
      type: 'image',
      url: raw.image,
      alt: raw.title || `Slide ${index + 1}`,
      objectFit: 'contain',
      column: 'right',
      animation: { type: 'zoom', delay: 0.15, duration: 0.4 },
    });
  }

  return {
    ...raw,
    id: raw.id || `slide-${index + 1}`,
    layout: raw.layout || (raw.image ? 'image-right' : 'single'),
    blocks,
  };
}
