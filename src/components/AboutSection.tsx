import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Expand,
  Play,
  ShieldCheck,
  Truck,
  UtensilsCrossed,
} from 'lucide-react';
import {
  ABOUT_SECTION_CONTENT,
  extractYouTubeVideoId,
  type AboutHighlightIcon,
} from '../data/aboutContent';
import { getNextTabIndex } from '../lib/butcheryLogic';
import { AboutLightboxModal } from './AboutLightboxModal';
import { BrandEmblem } from './BrandEmblem';
import { BrandSwoosh } from './BrandSwoosh';
import { ScrollReveal } from './ScrollReveal';

const HIGHLIGHT_ICONS: Record<AboutHighlightIcon, typeof UtensilsCrossed> = {
  cuts: UtensilsCrossed,
  hygiene: ShieldCheck,
  delivery: Truck,
};

export function AboutSection() {
  const { eyebrow, heading, intro, highlights, gallery, video } = ABOUT_SECTION_CONTENT;

  const [mobileSlideIndex, setMobileSlideIndex] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [isVideoActivated, setIsVideoActivated] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const videoWrapperRef = useRef<HTMLDivElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const youtubeIframeRef = useRef<HTMLIFrameElement | null>(null);
  const mobileCarouselRef = useRef<HTMLDivElement | null>(null);

  const youtubeVideoId = extractYouTubeVideoId(video.youtubeUrl);

  // Automatically pause video playback when the visitor scrolls away
  useEffect(() => {
    const container = videoWrapperRef.current;
    if (!container || !isVideoActivated || typeof IntersectionObserver === 'undefined') {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry || entry.isIntersecting) return;

        if (videoElRef.current && !videoElRef.current.paused) {
          videoElRef.current.pause();
        }
        if (youtubeVideoId && youtubeIframeRef.current?.contentWindow) {
          youtubeIframeRef.current.contentWindow.postMessage(
            JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }),
            '*'
          );
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(container);
    return () => observer.disconnect();
  }, [isVideoActivated, youtubeVideoId]);

  const markImageFailed = (id: string) => {
    setFailedImages((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };

  const scrollToMobileSlide = (nextIdx: number) => {
    setMobileSlideIndex(nextIdx);
    const el = mobileCarouselRef.current;
    if (!el) return;
    const prefersReduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    el.scrollTo({
      left: nextIdx * el.clientWidth,
      behavior: prefersReduced ? 'auto' : 'smooth',
    });
  };

  const handleCarouselScroll = () => {
    const el = mobileCarouselRef.current;
    if (!el || el.clientWidth <= 0) return;
    const approxIndex = Math.round(el.scrollLeft / el.clientWidth);
    const clamped = Math.max(0, Math.min(gallery.length - 1, approxIndex));
    if (clamped !== mobileSlideIndex) {
      setMobileSlideIndex(clamped);
    }
  };

  const renderPhotoCard = (
    photoIndex: number,
    containerClassName: string,
    badgeLabel?: string
  ) => {
    const photo = gallery[photoIndex];
    if (!photo) return null;
    const hasFailed = Boolean(failedImages[photo.id]);

    return (
      <button
        key={photo.id}
        type="button"
        onClick={() => setLightboxIndex(photoIndex)}
        data-testid={`about-gallery-item-${photo.id}`}
        aria-label={`Open larger view: ${photo.caption}`}
        className={`group relative overflow-hidden rounded-2xl border border-[var(--border-subtle)] hover:border-[var(--brand-gold)] bg-[var(--chrome-dark)] text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-gold)] ${containerClassName}`}
      >
        {hasFailed ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]">
            <UtensilsCrossed className="w-7 h-7 text-[var(--brand-accent-ink)] mb-2" aria-hidden="true" />
            <span className="text-xs font-semibold text-center">{photo.caption}</span>
          </div>
        ) : (
          <img
            src={photo.src}
            alt={photo.alt}
            width={photo.width}
            height={photo.height}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => markImageFailed(photo.id)}
            className={`w-full h-full object-cover ${photo.objectPositionClass} transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:transform-none`}
          />
        )}

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent opacity-85 group-hover:opacity-95 transition-opacity duration-200"
        />

        <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-4 flex items-end justify-between gap-2">
          <div className="min-w-0">
            {badgeLabel && (
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--brand-gold-light)] mb-0.5">
                {badgeLabel}
              </p>
            )}
            <p className="text-xs sm:text-sm font-semibold text-white truncate">
              {photo.caption}
            </p>
          </div>
          <span
            aria-hidden="true"
            className="w-8 h-8 rounded-full bg-black/55 border border-[var(--brand-gold)]/55 text-white inline-flex items-center justify-center shrink-0 group-hover:bg-[var(--brand-primary)] group-hover:border-[var(--brand-gold-light)] transition-colors duration-200"
          >
            <Expand className="w-3.5 h-3.5" />
          </span>
        </div>
      </button>
    );
  };

  return (
    <section
      id="about"
      aria-labelledby="about-heading"
      className="scroll-mt-24 relative overflow-x-clip bg-[var(--bg-canvas-alt)] text-[var(--text-primary)] border-t border-[var(--brand-gold)]/25 transition-colors duration-200"
      style={{ paddingBlock: 'clamp(64px, 9vw, 128px)' }}
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-[var(--brand-gold)]/35 to-transparent" />
        <BrandSwoosh
          variant="edge-right"
          className="hidden xl:block absolute top-14 -right-14 w-56 2xl:w-64 h-auto opacity-85"
        />
        <BrandSwoosh
          variant="edge-left"
          className="hidden xl:block bottom-12 -left-14 w-52 2xl:w-60 h-auto opacity-80"
        />
      </div>

      <div className="relative z-10 w-full site-container space-y-10 sm:space-y-12">
        {/* Top Split: Intro + Highlights on Left (~55%), Rounded Walkthrough Video on Right (~45%) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <ScrollReveal>
              <div>
                <div className="flex items-center gap-3.5 sm:gap-4 mb-3">
                  <BrandEmblem variant="badge" lazy />
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="h-px w-6 bg-[var(--brand-gold)]" aria-hidden="true" />
                      <p className="vb-eyebrow">{eyebrow}</p>
                    </div>

                    <h2
                      id="about-heading"
                      className="font-display fluid-section-title font-bold text-[var(--text-primary)] tracking-tight"
                    >
                      {heading}
                    </h2>
                  </div>
                </div>

                <p className="mt-4 text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed max-w-2xl">
                  {intro}
                </p>
              </div>
            </ScrollReveal>

            {/* Three Editable Highlights with Icons */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {highlights.map((item, idx) => {
                const Icon = HIGHLIGHT_ICONS[item.icon];
                return (
                  <ScrollReveal key={item.id} delayMs={idx * 70}>
                    <div className="vb-card rounded-2xl p-4 sm:p-5 h-full flex flex-col gap-3">
                      <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl vb-surface-muted text-[var(--brand-red-ink)] shrink-0">
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </span>
                      <div>
                        <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)] leading-snug">
                          {item.title}
                        </h3>
                        <p className="mt-1 text-xs sm:text-[13px] text-[var(--text-secondary)] leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  </ScrollReveal>
                );
              })}
            </div>
          </div>

          {/* Rounded Gold-Bordered Video Frame with Poster & Scroll-Away Auto-Pause */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <ScrollReveal delayMs={100} className="w-full max-w-[360px] sm:max-w-[390px] lg:max-w-[400px]">
              <div
                ref={videoWrapperRef}
                data-testid="about-video-frame"
                className="vb-card rounded-3xl p-2.5 sm:p-3 border-2 border-[var(--brand-gold)]/65 shadow-xl"
              >
                <div className="relative aspect-[3/4] w-full rounded-2xl overflow-hidden bg-[var(--chrome-dark)]">
                  {isVideoActivated ? (
                    youtubeVideoId ? (
                      <iframe
                        ref={youtubeIframeRef}
                        src={`https://www.youtube.com/embed/${youtubeVideoId}?autoplay=1&rel=0&enablejsapi=1`}
                        title={video.title}
                        loading="lazy"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        className="w-full h-full border-0"
                      />
                    ) : (
                      <video
                        ref={videoElRef}
                        src={video.mp4Src}
                        poster={video.posterSrc}
                        controls
                        autoPlay
                        playsInline
                        preload="metadata"
                        aria-label={video.title}
                        className="w-full h-full object-cover bg-[var(--chrome-dark)]"
                      />
                    )
                  ) : (
                    <>
                      {failedImages['video-poster'] ? (
                        <div className="w-full h-full flex items-center justify-center bg-[var(--chrome-dark-elevated)] text-white/70 text-xs p-6 text-center">
                          {video.title}
                        </div>
                      ) : (
                        <img
                          src={video.posterSrc}
                          alt={video.posterAlt}
                          width={video.posterWidth}
                          height={video.posterHeight}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() => markImageFailed('video-poster')}
                          className="w-full h-full object-cover object-center"
                        />
                      )}

                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/15"
                      />

                      <button
                        type="button"
                        onClick={() => setIsVideoActivated(true)}
                        data-testid="about-video-play-button"
                        aria-label={`Play video: ${video.title}`}
                        className="absolute inset-0 w-full h-full flex flex-col items-center justify-center gap-3 cursor-pointer group focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[var(--brand-gold-light)]"
                      >
                        <span className="w-16 h-16 rounded-full bg-[var(--brand-primary)] group-hover:bg-[var(--brand-primary-hover)] text-white border border-[var(--brand-gold)]/75 shadow-[0_12px_30px_rgba(109,16,32,0.52)] flex items-center justify-center transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none">
                          <Play className="w-7 h-7 fill-white translate-x-0.5" aria-hidden="true" />
                        </span>
                        <span className="px-4 py-1.5 rounded-full bg-black/65 border border-[var(--brand-gold)]/45 text-xs font-semibold text-white">
                          Play shop walkthrough
                        </span>
                      </button>

                      <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4">
                        <p className="text-sm font-bold text-white leading-snug">
                          {video.title}
                        </p>
                        <p className="mt-0.5 text-xs text-white/80 leading-relaxed">
                          {video.caption}
                        </p>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </ScrollReveal>
          </div>
        </div>

        {/* Bottom Gallery: Desktop Asymmetric Mosaic & Phone Swipe Carousel */}
        <div>
          <div className="flex flex-wrap items-end justify-between gap-3 mb-4 sm:mb-5">
            <div>
              <p className="vb-eyebrow">Our Shop &amp; Fleet</p>
              <h3 className="mt-1 font-display text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight">
                A Closer Look Inside
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-[var(--text-muted)]">
              Tap any photo to open full view
            </p>
          </div>

          {/* Desktop Gallery: Large Main Image + 3 Side Frames Matched to Natural Ratios */}
          <div
            data-testid="about-desktop-gallery"
            className="hidden md:grid md:grid-cols-12 gap-4 lg:gap-5 items-stretch"
          >
            <div className="md:col-span-6">
              {renderPhotoCard(0, 'w-full h-full min-h-[340px] lg:min-h-[420px] aspect-[4/3]', 'Shop Floor')}
            </div>

            <div className="md:col-span-6 grid grid-cols-2 grid-rows-2 gap-4 lg:gap-5">
              {renderPhotoCard(1, 'row-span-2 w-full h-full min-h-[340px] lg:min-h-[420px]')}
              {renderPhotoCard(2, 'w-full h-full aspect-[4/3]')}
              {renderPhotoCard(3, 'w-full h-full aspect-[4/3]')}
            </div>
          </div>

          {/* Mobile Gallery: Native CSS Scroll-Snap Swipe Carousel (Zero Horizontal Overflow) */}
          <div className="md:hidden space-y-3" data-testid="about-mobile-carousel">
            <div className="relative rounded-2xl overflow-hidden vb-card">
              <div
                ref={mobileCarouselRef}
                onScroll={handleCarouselScroll}
                className="flex overflow-x-auto snap-x snap-mandatory scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {gallery.map((photo, idx) => {
                  const hasFailed = Boolean(failedImages[photo.id]);
                  return (
                    <div
                      key={photo.id}
                      className="w-full shrink-0 snap-center aspect-[4/3] relative bg-[var(--chrome-dark)]"
                    >
                      <button
                        type="button"
                        onClick={() => setLightboxIndex(idx)}
                        aria-label={`Open larger view: ${photo.caption}`}
                        className="w-full h-full block text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[var(--brand-gold-light)]"
                      >
                        {hasFailed ? (
                          <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]">
                            <UtensilsCrossed className="w-7 h-7 text-[var(--brand-accent-ink)] mb-2" aria-hidden="true" />
                            <span className="text-xs font-semibold">{photo.caption}</span>
                          </div>
                        ) : (
                          <img
                            src={photo.src}
                            alt={photo.alt}
                            width={photo.width}
                            height={photo.height}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onError={() => markImageFailed(photo.id)}
                            className={`w-full h-full object-cover ${photo.objectPositionClass}`}
                          />
                        )}
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent"
                        />
                        <div className="absolute inset-x-0 bottom-0 p-3.5 pr-28">
                          <p className="font-mono tabular-nums text-[10px] font-bold text-[var(--brand-gold-light)]">
                            0{idx + 1} / 0{gallery.length}
                          </p>
                          <p className="text-sm font-semibold text-white truncate">
                            {photo.caption}
                          </p>
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Carousel Next / Prev Buttons */}
              <div className="absolute bottom-3 right-3 flex items-center gap-1.5 z-10">
                <button
                  type="button"
                  onClick={() =>
                    scrollToMobileSlide(getNextTabIndex(mobileSlideIndex, gallery.length, 'prev'))
                  }
                  aria-label="Previous gallery photo"
                  className="w-11 h-11 rounded-full bg-black/65 hover:bg-[var(--brand-primary)] text-white border border-[var(--brand-gold)]/55 inline-flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--brand-gold-light)]"
                >
                  <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    scrollToMobileSlide(getNextTabIndex(mobileSlideIndex, gallery.length, 'next'))
                  }
                  aria-label="Next gallery photo"
                  className="w-11 h-11 rounded-full bg-black/65 hover:bg-[var(--brand-primary)] text-white border border-[var(--brand-gold)]/55 inline-flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--brand-gold-light)]"
                >
                  <ChevronRight className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Slide Indicator Dots */}
            <div className="flex items-center justify-center gap-1" role="tablist" aria-label="Choose gallery photo">
              {gallery.map((photo, idx) => {
                const isSelected = idx === mobileSlideIndex;
                return (
                  <button
                    key={photo.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-label={`View ${photo.caption}`}
                    onClick={() => scrollToMobileSlide(idx)}
                    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--brand-gold)] rounded-full"
                  >
                    <span
                      className={`h-2 rounded-full transition-all duration-200 ${
                        isSelected
                          ? 'w-6 bg-[var(--brand-primary)]'
                          : 'w-2 bg-[var(--border-strong)]'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Fullscreen Accessible Lightbox */}
      <AboutLightboxModal
        photos={gallery}
        activeIndex={lightboxIndex}
        onChangeIndex={setLightboxIndex}
        onClose={() => setLightboxIndex(null)}
      />
    </section>
  );
}
