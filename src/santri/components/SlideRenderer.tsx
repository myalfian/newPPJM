import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ImageOff, VideoOff, Quote as QuoteIcon, Code2, Sparkles } from 'lucide-react';
import {
  type PresentationSlide,
  type SlideBlock,
  type ElementAnimation,
  normalizeSlideForRender,
  isSafeMediaUrl,
  extractYouTubeEmbedUrl,
} from '../projectPresentationTypes';

export interface SlideBackdropInfo {
  backgroundStyle: React.CSSProperties;
  bgImageUrl?: string;
  bgImageSize: 'cover' | 'contain';
  overlayStyle?: string;
  isDarkTheme: boolean;
}

/**
 * Computes full-bleed background properties for a slide so both the
 * full presentation viewport and thumbnail cards share the exact same backdrop.
 */
export function getSlideBackdrop(slide: PresentationSlide): SlideBackdropInfo {
  const bg = slide.background;
  if (!bg) {
    return {
      backgroundStyle: {
        background: 'linear-gradient(135deg, #0D223A 0%, #1E3A5F 50%, #115E59 100%)',
      },
      bgImageSize: 'cover',
      isDarkTheme: true,
    };
  }

  if (bg.type === 'solid' && bg.color) {
    const isLight =
      bg.color.toLowerCase().startsWith('#f') ||
      bg.color.toLowerCase().startsWith('#e') ||
      bg.color.toLowerCase().startsWith('#d') ||
      bg.color.toLowerCase() === 'white' ||
      bg.color.toLowerCase() === '#fff';
    return {
      backgroundStyle: { backgroundColor: bg.color },
      bgImageSize: 'cover',
      isDarkTheme: !isLight,
    };
  }

  if (bg.type === 'gradient' && bg.gradient) {
    const isLight =
      bg.gradient.toLowerCase().includes('#f1f') ||
      bg.gradient.toLowerCase().includes('#faf') ||
      bg.gradient.toLowerCase().includes('#fff');
    return {
      backgroundStyle: { backgroundImage: bg.gradient },
      bgImageSize: 'cover',
      isDarkTheme: !isLight,
    };
  }

  if (bg.type === 'image' && bg.imageUrl && isSafeMediaUrl(bg.imageUrl)) {
    return {
      backgroundStyle: { backgroundColor: bg.color || '#0B1220' },
      bgImageUrl: bg.imageUrl,
      bgImageSize: bg.size || 'cover',
      overlayStyle:
        bg.overlay ||
        'linear-gradient(135deg, rgba(11, 18, 32, 0.78) 0%, rgba(17, 45, 78, 0.72) 100%)',
      isDarkTheme: true,
    };
  }

  return {
    backgroundStyle: {
      background: 'linear-gradient(135deg, #0D223A 0%, #1E3A5F 50%, #115E59 100%)',
    },
    bgImageSize: 'cover',
    isDarkTheme: true,
  };
}

function getMotionProps(
  anim: ElementAnimation | undefined,
  reducedMotion: boolean | null,
  thumbnail: boolean
) {
  if (thumbnail || reducedMotion || !anim || anim.type === 'none') {
    return { initial: false as const, animate: { opacity: 1, x: 0, y: 0, scale: 1 } };
  }

  const duration = Math.min(1.2, Math.max(0.15, anim.duration ?? 0.36));
  const delay = Math.min(2, Math.max(0, anim.delay ?? 0));
  const ease = [0.22, 1, 0.36, 1] as const;

  switch (anim.type) {
    case 'fade':
      return {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        transition: { duration, delay, ease },
      };
    case 'slide-up':
      return {
        initial: { opacity: 0, y: 18 },
        animate: { opacity: 1, y: 0 },
        transition: { duration, delay, ease },
      };
    case 'slide-left':
      return {
        initial: { opacity: 0, x: -22 },
        animate: { opacity: 1, x: 0 },
        transition: { duration, delay, ease },
      };
    case 'slide-right':
      return {
        initial: { opacity: 0, x: 22 },
        animate: { opacity: 1, x: 0 },
        transition: { duration, delay, ease },
      };
    case 'zoom':
      return {
        initial: { opacity: 0, scale: 0.94 },
        animate: { opacity: 1, scale: 1 },
        transition: { duration, delay, ease },
      };
    default:
      return { initial: false as const, animate: { opacity: 1 } };
  }
}

interface SlideRendererProps {
  slide: PresentationSlide;
  slideIndex: number;
  totalSlides: number;
  /** Incrementing this forces per-element animations to replay */
  replayKey?: number;
  /** Compact non-interactive rendering for overview thumbnails */
  thumbnail?: boolean;
  /** Render directly in final animation state (opacity 1, no motion) for PDF export & printing */
  staticExport?: boolean;
  /** Whether to show slide page number badge (default true) */
  showPageNumber?: boolean;
  /** If true, renders background inside container (for cards/thumbnails). In fullscreen, parent viewport renders full-bleed background. */
  renderOwnBackground?: boolean;
  className?: string;
}

export const SlideRenderer: React.FC<SlideRendererProps> = ({
  slide: rawSlide,
  slideIndex,
  totalSlides,
  replayKey = 0,
  thumbnail = false,
  staticExport = false,
  showPageNumber = true,
  renderOwnBackground = true,
  className = '',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const disableMotion = Boolean(thumbnail || staticExport || prefersReducedMotion);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [failedVideos, setFailedVideos] = useState<Record<string, boolean>>({});
  const [bgImgFailed, setBgImgFailed] = useState(false);

  const slide = normalizeSlideForRender(rawSlide, slideIndex);
  const backdrop = getSlideBackdrop(slide);
  const st = slide.style || {};
  const textColor = st.textColor || (backdrop.isDarkTheme ? '#FFFFFF' : '#0F172A');
  const mutedColor =
    st.mutedColor || (backdrop.isDarkTheme ? 'rgba(226, 232, 240, 0.85)' : '#475569');
  const accentColor = st.accentColor || (backdrop.isDarkTheme ? '#F0C24B' : '#1E3A5F');
  const cardBg =
    st.cardBackground ||
    (backdrop.isDarkTheme ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.92)');
  const cardBorder =
    st.cardBorder ||
    (backdrop.isDarkTheme ? '1px solid rgba(255, 255, 255, 0.14)' : '1px solid #E2E8F0');
  const cardRadius = st.borderRadius || '14px';
  const alignment = st.alignment || (slide.layout === 'centered' ? 'center' : 'left');

  const blocks = slide.blocks || [];
  const layout = slide.layout || 'single';

  const markImageFailed = (key: string) => {
    setFailedImages((prev) => ({ ...prev, [key]: true }));
  };

  const renderBlock = (block: SlideBlock, bIdx: number) => {
    const animProps = getMotionProps(
      block.animation || slide.animation,
      disableMotion,
      thumbnail
    );
    const bStyle: React.CSSProperties = {
      color: block.style?.color,
      background: block.style?.background,
      fontSize: block.style?.fontSize,
      fontWeight: block.style?.fontWeight,
      fontFamily: block.style?.fontFamily,
      textAlign: block.style?.textAlign,
      padding: block.style?.padding,
      borderRadius: block.style?.borderRadius,
      boxShadow: block.style?.boxShadow,
      border: block.style?.border,
    };
    const key = `${slide.id}-${block.id || bIdx}-${replayKey}`;

    switch (block.type) {
      case 'heading': {
        const level = block.level || 1;
        const sizeClass = thumbnail
          ? level === 1
            ? 'text-[13px] font-extrabold leading-tight'
            : 'text-[11px] font-bold leading-tight'
          : level === 1
          ? 'text-2xl sm:text-3xl md:text-4xl lg:text-[42px] font-extrabold leading-[1.16] tracking-tight'
          : level === 2
          ? 'text-xl sm:text-2xl md:text-3xl font-bold leading-[1.22] tracking-tight'
          : 'text-base sm:text-lg md:text-xl font-bold leading-snug';
        return (
          <motion.div key={key} {...animProps} style={bStyle} className={sizeClass}>
            {block.content}
          </motion.div>
        );
      }

      case 'text':
        return (
          <motion.p
            key={key}
            {...animProps}
            style={{ color: mutedColor, ...bStyle }}
            className={
              thumbnail
                ? 'text-[8.5px] leading-snug line-clamp-3'
                : 'text-sm sm:text-base md:text-[17px] leading-[1.65]'
            }
          >
            {block.content}
          </motion.p>
        );

      case 'list': {
        const items = Array.isArray(block.items) ? block.items : [];
        const stagger = block.animation?.stagger ?? 0.06;
        const baseDelay = block.animation?.delay ?? 0.1;
        const ListTag = block.ordered ? 'ol' : 'ul';
        return (
          <ListTag
            key={key}
            style={bStyle}
            className={
              thumbnail
                ? 'space-y-1 text-[8px] leading-tight'
                : 'space-y-2.5 sm:space-y-3 text-sm sm:text-base md:text-[17px] leading-[1.55]'
            }
          >
            {items.map((item, idx) => {
              const itemMotion = getMotionProps(
                block.animation
                  ? { ...block.animation, delay: baseDelay + idx * stagger }
                  : undefined,
                disableMotion,
                thumbnail
              );
              return (
                <motion.li
                  key={`${key}-li-${idx}`}
                  {...itemMotion}
                  className="flex items-start gap-2.5"
                  style={{
                    justifyContent:
                      alignment === 'center'
                        ? 'center'
                        : alignment === 'right'
                        ? 'flex-end'
                        : 'flex-start',
                  }}
                >
                  {block.ordered ? (
                    <span
                      style={{ backgroundColor: accentColor, color: backdrop.isDarkTheme ? '#0F172A' : '#FFFFFF' }}
                      className={`shrink-0 rounded-full font-bold grid place-items-center ${
                        thumbnail ? 'w-3 h-3 text-[6.5px] mt-0.5' : 'w-6 h-6 text-xs mt-0.5'
                      }`}
                    >
                      {idx + 1}
                    </span>
                  ) : (
                    <span
                      style={{ backgroundColor: accentColor }}
                      className={`shrink-0 rounded-full ${
                        thumbnail ? 'w-1 h-1 mt-1' : 'w-2 h-2 mt-2.5'
                      }`}
                    />
                  )}
                  <span className="min-w-0">{item}</span>
                </motion.li>
              );
            })}
          </ListTag>
        );
      }

      case 'image': {
        const imgKey = `${slide.id}-${block.id}`;
        const urlOk = isSafeMediaUrl(block.url);
        const failed = !urlOk || failedImages[imgKey];
        const fitClass = block.objectFit === 'cover' ? 'object-cover' : 'object-contain';

        return (
          <motion.figure
            key={key}
            {...animProps}
            className={`w-full flex flex-col ${alignment === 'center' ? 'items-center' : ''}`}
          >
            <div
              style={{
                borderRadius: block.style?.borderRadius || cardRadius,
                boxShadow: block.style?.boxShadow || st.shadow,
                background:
                  block.style?.background ||
                  (backdrop.isDarkTheme ? 'rgba(255,255,255,0.06)' : '#F1F5F9'),
                border: cardBorder,
              }}
              className={`w-full overflow-hidden flex items-center justify-center ${
                thumbnail ? 'aspect-[16/10] p-1' : 'aspect-[16/10] max-h-[420px] p-2'
              }`}
            >
              {failed ? (
                <div className="flex flex-col items-center justify-center text-center p-3 gap-1.5 opacity-75">
                  <ImageOff className={thumbnail ? 'w-4 h-4' : 'w-8 h-8'} />
                  {!thumbnail && (
                    <span className="text-xs font-medium max-w-[220px]">
                      {block.alt || 'Gambar tidak dapat dimuat'}
                    </span>
                  )}
                </div>
              ) : (
                <img
                  src={block.url}
                  alt={block.alt || 'Ilustrasi slide'}
                  loading={thumbnail ? 'lazy' : 'eager'}
                  crossOrigin={block.url?.startsWith('http') ? 'anonymous' : undefined}
                  onError={() => markImageFailed(imgKey)}
                  style={{ borderRadius: block.style?.borderRadius || '10px' }}
                  className={`w-full h-full ${fitClass}`}
                />
              )}
            </div>
            {block.caption && !thumbnail && (
              <figcaption
                style={{ color: mutedColor }}
                className="mt-2 text-xs sm:text-[13px] font-medium text-center"
              >
                {block.caption}
              </figcaption>
            )}
          </motion.figure>
        );
      }

      case 'video': {
        const vidKey = `${slide.id}-${block.id}`;
        const urlOk = isSafeMediaUrl(block.url);
        const ytEmbed = urlOk && block.url ? extractYouTubeEmbedUrl(block.url) : null;
        const failed = !urlOk || failedVideos[vidKey];

        return (
          <motion.div
            key={key}
            {...animProps}
            onClick={(e) => e.stopPropagation()}
            style={{
              borderRadius: block.style?.borderRadius || cardRadius,
              border: cardBorder,
              background: '#0F172A',
            }}
            className={`w-full overflow-hidden aspect-video flex items-center justify-center ${
              thumbnail ? 'pointer-events-none' : ''
            }`}
          >
            {failed ? (
              <div className="flex flex-col items-center justify-center text-center p-4 gap-2 text-slate-300">
                <VideoOff className={thumbnail ? 'w-4 h-4' : 'w-9 h-9 text-amber-400'} />
                {!thumbnail && (
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold">Video tidak dapat dimuat</p>
                    <p className="text-xs text-slate-400">
                      {block.caption || 'Periksa koneksi atau tautan video proyek.'}
                    </p>
                  </div>
                )}
              </div>
            ) : thumbnail ? (
              <div className="text-[9px] font-bold text-white/80">VIDEO</div>
            ) : ytEmbed ? (
              <iframe
                src={ytEmbed}
                title={block.caption || 'Video Presentasi Proyek'}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <video
                src={block.url}
                poster={isSafeMediaUrl(block.poster) ? block.poster : undefined}
                controls
                onError={() => setFailedVideos((p) => ({ ...p, [vidKey]: true }))}
                className="w-full h-full object-contain"
              />
            )}
          </motion.div>
        );
      }

      case 'code':
        return (
          <motion.div
            key={key}
            {...animProps}
            onClick={(e) => e.stopPropagation()}
            style={{
              borderRadius: block.style?.borderRadius || cardRadius,
              border: '1px solid rgba(148, 163, 184, 0.25)',
              background: '#0F172A',
            }}
            className="w-full overflow-hidden text-left shadow-lg"
          >
            {!thumbnail && (
              <div className="flex items-center justify-between px-3.5 py-2 bg-slate-900/90 border-b border-slate-800 text-[11px] font-mono text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Code2 className="w-3.5 h-3.5 text-sky-400" />
                  <span>{block.language || 'code'}</span>
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-rose-400/70" />
                  <span className="w-2 h-2 rounded-full bg-amber-400/70" />
                  <span className="w-2 h-2 rounded-full bg-emerald-400/70" />
                </span>
              </div>
            )}
            <pre
              className={`overflow-x-auto font-mono text-emerald-200 ${
                thumbnail
                  ? 'p-1.5 text-[6px] leading-tight line-clamp-5'
                  : 'p-4 text-xs sm:text-[13px] leading-relaxed'
              }`}
            >
              <code>{block.content}</code>
            </pre>
          </motion.div>
        );

      case 'quote':
        return (
          <motion.blockquote
            key={key}
            {...animProps}
            style={{
              borderLeft: alignment === 'center' ? undefined : `4px solid ${accentColor}`,
              background: cardBg,
              borderRadius: cardRadius,
              border: alignment === 'center' ? cardBorder : undefined,
              ...bStyle,
            }}
            className={`${
              thumbnail ? 'p-1.5 text-[7.5px]' : 'px-4 sm:px-5 py-3.5 sm:py-4'
            } ${alignment === 'center' ? 'max-w-2xl mx-auto text-center' : ''}`}
          >
            <div
              className={`flex items-start gap-2 ${
                alignment === 'center' ? 'justify-center' : ''
              }`}
            >
              {!thumbnail && (
                <QuoteIcon
                  style={{ color: accentColor }}
                  className="w-4 h-4 shrink-0 mt-1 opacity-80"
                />
              )}
              <div>
                <p
                  className={
                    thumbnail
                      ? 'italic font-medium leading-tight'
                      : 'text-sm sm:text-base md:text-lg italic font-medium leading-relaxed'
                  }
                >
                  &ldquo;{block.content}&rdquo;
                </p>
                {block.author && !thumbnail && (
                  <footer
                    style={{ color: mutedColor }}
                    className="mt-1.5 text-xs sm:text-sm font-semibold not-italic"
                  >
                    — {block.author}
                  </footer>
                )}
              </div>
            </div>
          </motion.blockquote>
        );

      case 'gallery': {
        const imgs = Array.isArray(block.images) ? block.images : [];
        const colsClass =
          imgs.length === 2 ? 'grid-cols-2' : imgs.length >= 3 ? 'grid-cols-3' : 'grid-cols-1';
        return (
          <div key={key} className={`grid ${colsClass} ${thumbnail ? 'gap-1' : 'gap-3 sm:gap-4'} w-full`}>
            {imgs.map((gImg, gi) => {
              const gKey = `${slide.id}-${block.id}-g-${gi}`;
              const gFailed = !isSafeMediaUrl(gImg.url) || failedImages[gKey];
              const gMotion = getMotionProps(
                block.animation
                  ? {
                      ...block.animation,
                      delay: (block.animation.delay ?? 0.1) + gi * (block.animation.stagger ?? 0.08),
                    }
                  : undefined,
                disableMotion,
                thumbnail
              );
              return (
                <motion.figure
                  key={gKey}
                  {...gMotion}
                  style={{
                    background: cardBg,
                    border: cardBorder,
                    borderRadius: cardRadius,
                  }}
                  className={`overflow-hidden flex flex-col ${thumbnail ? 'p-0.5' : 'p-2'}`}
                >
                  <div className="aspect-[16/10] w-full rounded-lg overflow-hidden bg-slate-900/5 flex items-center justify-center">
                    {gFailed ? (
                      <div className="flex flex-col items-center justify-center text-center p-2 opacity-70">
                        <ImageOff className={thumbnail ? 'w-3 h-3' : 'w-6 h-6'} />
                        {!thumbnail && (
                          <span className="text-[11px] mt-1">{gImg.alt || 'Gambar gagal muat'}</span>
                        )}
                      </div>
                    ) : (
                      <img
                        src={gImg.url}
                        alt={gImg.alt || `Galeri ${gi + 1}`}
                        loading={thumbnail ? 'lazy' : 'eager'}
                        crossOrigin={gImg.url?.startsWith('http') ? 'anonymous' : undefined}
                        onError={() => markImageFailed(gKey)}
                        className="w-full h-full object-contain rounded-md"
                      />
                    )}
                  </div>
                  {gImg.caption && !thumbnail && (
                    <figcaption
                      style={{ color: mutedColor }}
                      className="mt-2 text-xs font-semibold text-center line-clamp-1"
                    >
                      {gImg.caption}
                    </figcaption>
                  )}
                </motion.figure>
              );
            })}
          </div>
        );
      }

      case 'stat':
        return (
          <motion.div
            key={key}
            {...animProps}
            style={{
              background: cardBg,
              border: cardBorder,
              borderRadius: cardRadius,
              ...bStyle,
            }}
            className={thumbnail ? 'p-1.5' : 'px-4 py-3'}
          >
            <div
              style={{ color: accentColor }}
              className={
                thumbnail
                  ? 'text-[6.5px] font-bold uppercase tracking-wider truncate'
                  : 'text-[11px] font-bold uppercase tracking-wider'
              }
            >
              {block.label}
            </div>
            <div
              className={
                thumbnail
                  ? 'text-[9px] font-extrabold truncate'
                  : 'text-base sm:text-lg md:text-xl font-extrabold mt-0.5 leading-snug'
              }
            >
              {block.value}
            </div>
          </motion.div>
        );

      default: {
        // Safe WYSIWYG fallback for any unknown / future student block type (never dropped!)
        const fallbackText =
          typeof block.content === 'string'
            ? block.content
            : typeof block.text === 'string'
            ? (block.text as string)
            : typeof block.title === 'string'
            ? (block.title as string)
            : JSON.stringify(block, null, 0).slice(0, 180);
        return (
          <motion.div
            key={key}
            {...animProps}
            style={{
              background: cardBg,
              border: cardBorder,
              borderRadius: cardRadius,
              ...bStyle,
            }}
            className={thumbnail ? 'p-1 text-[7px]' : 'p-3.5 text-xs sm:text-sm'}
          >
            {!thumbnail && (
              <div
                style={{ color: accentColor }}
                className="text-[10px] font-bold uppercase tracking-wider mb-1"
              >
                {block.type}
              </div>
            )}
            <div className="break-words">{fallbackText}</div>
          </motion.div>
        );
      }
    }
  };

  // Partition blocks by column for multi-column layouts
  const fullBlocks = blocks.filter((b) => b.column === 'full');
  const leftBlocks = blocks.filter((b) => b.column === 'left');
  const rightBlocks = blocks.filter((b) => b.column === 'right');
  const unassignedBlocks = blocks.filter((b) => !b.column);

  // Distribute unassigned blocks intelligently if a two-column/split layout has no explicit column markers
  let resolvedLeft = leftBlocks;
  let resolvedRight = rightBlocks;
  if (
    (layout === 'two-column' ||
      layout === 'split' ||
      layout === 'image-left' ||
      layout === 'image-right') &&
    leftBlocks.length === 0 &&
    rightBlocks.length === 0 &&
    unassignedBlocks.length > 0
  ) {
    if (layout === 'image-left' || layout === 'image-right') {
      const media = unassignedBlocks.filter((b) => b.type === 'image' || b.type === 'video');
      const rest = unassignedBlocks.filter((b) => b.type !== 'image' && b.type !== 'video');
      resolvedLeft = layout === 'image-left' ? media : rest;
      resolvedRight = layout === 'image-left' ? rest : media;
    } else {
      const mid = Math.ceil(unassignedBlocks.length / 2);
      resolvedLeft = unassignedBlocks.slice(0, mid);
      resolvedRight = unassignedBlocks.slice(mid);
    }
  }

  const gapClass = thumbnail ? 'gap-1.5' : 'gap-4 sm:gap-6';
  const stackSpace = thumbnail ? 'space-y-1' : 'space-y-3 sm:space-y-4';

  const renderLayoutBody = () => {
    if (layout === 'centered') {
      return (
        <div
          className={`flex-1 flex flex-col items-center justify-center text-center max-w-4xl mx-auto w-full ${stackSpace}`}
        >
          {blocks.map((b, i) => renderBlock(b, i))}
        </div>
      );
    }

    if (layout === 'grid') {
      const headerBlocks = blocks.filter((b) => b.type === 'heading' || b.type === 'text');
      const bodyBlocks = blocks.filter((b) => b.type !== 'heading' && b.type !== 'text');
      return (
        <div className={`flex-1 flex flex-col justify-center w-full ${stackSpace}`}>
          {headerBlocks.map((b, i) => renderBlock(b, i))}
          <div
            className={`grid ${
              bodyBlocks.length === 1
                ? 'grid-cols-1'
                : bodyBlocks.length === 2
                ? 'grid-cols-1 sm:grid-cols-2'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            } ${gapClass} items-stretch`}
          >
            {bodyBlocks.map((b, i) => renderBlock(b, i))}
          </div>
        </div>
      );
    }

    if (
      layout === 'two-column' ||
      layout === 'split' ||
      layout === 'image-left' ||
      layout === 'image-right'
    ) {
      const colGridClass =
        layout === 'image-right'
          ? 'grid-cols-1 md:grid-cols-12'
          : layout === 'image-left'
          ? 'grid-cols-1 md:grid-cols-12'
          : 'grid-cols-1 md:grid-cols-2';
      const leftSpan =
        layout === 'image-right'
          ? 'md:col-span-7'
          : layout === 'image-left'
          ? 'md:col-span-5'
          : '';
      const rightSpan =
        layout === 'image-right'
          ? 'md:col-span-5'
          : layout === 'image-left'
          ? 'md:col-span-7'
          : '';

      return (
        <div className={`flex-1 flex flex-col justify-center w-full ${stackSpace}`}>
          {fullBlocks.map((b, i) => renderBlock(b, i))}
          <div className={`grid ${colGridClass} ${gapClass} items-center w-full`}>
            <div className={`${leftSpan} ${stackSpace} min-w-0`}>
              {resolvedLeft.map((b, i) => renderBlock(b, i))}
            </div>
            <div className={`${rightSpan} ${stackSpace} min-w-0`}>
              {resolvedRight.map((b, i) => renderBlock(b, i))}
            </div>
          </div>
        </div>
      );
    }

    // 'single' or 'fullscreen-image'
    return (
      <div
        className={`flex-1 flex flex-col justify-center w-full max-w-4xl ${
          alignment === 'center' ? 'mx-auto text-center items-center' : ''
        } ${stackSpace}`}
      >
        {blocks.map((b, i) => renderBlock(b, i))}
      </div>
    );
  };

  return (
    <div
      style={{
        ...(renderOwnBackground ? backdrop.backgroundStyle : undefined),
        color: textColor,
        fontFamily: st.fontFamily || '"Plus Jakarta Sans", Inter, system-ui, sans-serif',
        textAlign: alignment,
        padding: thumbnail ? '10px' : st.padding || undefined,
        WebkitPrintColorAdjust: 'exact',
        printColorAdjust: 'exact',
      }}
      className={`relative w-full h-full flex flex-col justify-between overflow-hidden ${
        thumbnail ? 'pointer-events-none select-none' : 'px-6 sm:px-10 md:px-14 py-6 sm:py-9 md:py-11'
      } ${className}`}
    >
      {/* Own Background Image Layer (for thumbnails / cards / previews) */}
      {renderOwnBackground && backdrop.bgImageUrl && !bgImgFailed && (
        <>
          <img
            src={backdrop.bgImageUrl}
            alt=""
            aria-hidden="true"
            crossOrigin={backdrop.bgImageUrl.startsWith('http') ? 'anonymous' : undefined}
            onError={() => setBgImgFailed(true)}
            className={`absolute inset-0 w-full h-full pointer-events-none ${
              backdrop.bgImageSize === 'contain' ? 'object-contain' : 'object-cover'
            }`}
          />
          {backdrop.overlayStyle && (
            <div
              aria-hidden="true"
              style={{ background: backdrop.overlayStyle }}
              className="absolute inset-0 pointer-events-none"
            />
          )}
        </>
      )}

      {/* Slide Top Metadata Strip */}
      <div className="relative z-10 flex items-center justify-between gap-2 shrink-0">
        {slide.tag ? (
          <span
            style={{
              background: backdrop.isDarkTheme
                ? 'rgba(255, 255, 255, 0.12)'
                : 'rgba(30, 58, 95, 0.08)',
              color: accentColor,
            }}
            className={`inline-flex items-center gap-1 rounded-full font-bold tracking-wide ${
              thumbnail ? 'px-1.5 py-0.5 text-[6px]' : 'px-3 py-1 text-xs'
            }`}
          >
            {!thumbnail && <Sparkles className="w-3 h-3 shrink-0" />}
            <span className="truncate">{slide.tag}</span>
          </span>
        ) : (
          <span />
        )}

        {showPageNumber ? (
          <span
            style={{ color: mutedColor }}
            className={`font-mono font-semibold shrink-0 ${
              thumbnail ? 'text-[6.5px]' : 'text-xs'
            }`}
          >
            {slideIndex + 1} / {totalSlides}
          </span>
        ) : (
          <span />
        )}
      </div>

      {/* Main Slide Body */}
      <div
        className={`relative z-10 flex-1 flex flex-col min-h-0 ${
          thumbnail ? 'my-1 overflow-hidden' : 'my-3 sm:my-4 overflow-y-auto'
        }`}
      >
        {renderLayoutBody()}
      </div>
    </div>
  );
};
