'use client';

import { useRef, useEffect, useState, useCallback } from 'react';
import Image from 'next/image';
import {
  Volume2,
  VolumeX,
  ImageIcon,
  Play,
  Pause,
  RotateCcw,
} from 'lucide-react';
import { useMusic } from '@/lib/contexts/MusicContext';
import { useMedia } from '@/lib/contexts/MediaContext';
import { useTranslation } from '@/lib/contexts/TranslationContext';
import { sanityPosterUrl } from '@/lib/sanity/image-url';

interface EventMediaDisplayProps {
  flyerUrl?: string;
  promoVideoUrl?: string;
  eventTitle: string;
  eventSlug: string;
  eventDate?: string;
  // Enable only on the event's own page. Lists and cards stay click-to-play.
  playOnce?: boolean;
}

const buttonClass =
  'p-2 bg-black/40 hover:bg-black/60 rounded-sm text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white transition-colors duration-200 backdrop-blur-sm';

function releaseVideo(video: HTMLVideoElement | null) {
  if (!video || !video.getAttribute('src')) return;
  video.pause();
  video.removeAttribute('src');
  video.load();
}

export function EventMediaDisplay(props: EventMediaDisplayProps) {
  const key = [props.eventSlug, props.promoVideoUrl, props.eventDate].join('|');
  return <EventMedia key={key} {...props} />;
}

function EventMedia({
  flyerUrl,
  promoVideoUrl,
  eventTitle,
  eventDate,
  playOnce = false,
}: EventMediaDisplayProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const {
    pause: pauseMusic,
    play: playMusic,
    isPlaying: isMusicPlaying,
  } = useMusic();
  const { setVideoPlaying } = useMedia();
  const { currentLanguage } = useTranslation();
  const fr = currentLanguage === 'fr';

  const [loaded, setLoaded] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [showImage, setShowImage] = useState(false);
  const [isMuted, setIsMuted] = useState(true);

  // Each visit starts the video automatically at most once.
  const handledRef = useRef(false);
  const pausedOutOfViewRef = useRef(false);
  const mutedRef = useRef(true);
  const musicRef = useRef({ pauseMusic, isMusicPlaying });
  useEffect(() => {
    musicRef.current = { pauseMusic, isMusicPlaying };
  }, [pauseMusic, isMusicPlaying]);

  const poster = sanityPosterUrl(flyerUrl);

  const startVideo = useCallback(
    (restart = false) => {
      const video = videoRef.current;
      if (!video || !promoVideoUrl) return;
      handledRef.current = true;
      pausedOutOfViewRef.current = false;
      setShowImage(false);
      setEnded(false);
      setLoaded(true);
      if (video.getAttribute('src') !== promoVideoUrl) {
        video.preload = 'metadata';
        video.src = promoVideoUrl;
      }
      if (restart || video.ended) video.currentTime = 0;
      video.loop = false;
      video.muted = mutedRef.current;
      video.playsInline = true;
      const promise = video.play();
      if (promise) {
        // Keep the manual play button if the browser blocks autoplay.
        promise.catch(() => setPlaying(video.paused ? false : true));
      }
    },
    [promoVideoUrl]
  );

  useEffect(() => {
    const container = containerRef.current;
    const video = videoRef.current;
    if (!playOnce || !promoVideoUrl || !container || !video) return;
    if (typeof IntersectionObserver === 'undefined') return;

    let visible = false;
    const update = () => {
      if (!visible || document.visibilityState !== 'visible') {
        if (!video.paused && !video.ended) {
          pausedOutOfViewRef.current = true;
          video.pause();
        }
        return;
      }
      if (!handledRef.current) {
        handledRef.current = true;
        // Event pages are statically cached: use the time of the actual visit.
        const time = eventDate ? Date.parse(eventDate) : NaN;
        if (Number.isFinite(time) && time >= Date.now()) {
          mutedRef.current = true;
          setIsMuted(true);
          startVideo();
        }
      } else if (pausedOutOfViewRef.current) {
        pausedOutOfViewRef.current = false;
        if (video.getAttribute('src') && !video.ended) {
          video.play().catch(() => setPlaying(!video.paused));
        }
      }
    };

    const observer = new IntersectionObserver(
      entries => {
        const entry = entries[entries.length - 1];
        visible =
          entry.isIntersecting &&
          (entry.intersectionRatio >= 0.25 ||
            (visible && entry.intersectionRatio > 0));
        update();
      },
      { threshold: [0, 0.25] }
    );
    observer.observe(container);
    document.addEventListener('visibilitychange', update);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', update);
    };
  }, [playOnce, promoVideoUrl, eventDate, startVideo]);

  useEffect(() => {
    const video = videoRef.current;
    return () => {
      if (video) {
        releaseVideo(video);
        setVideoPlaying(false);
      }
    };
  }, [promoVideoUrl, setVideoPlaying]);

  if (promoVideoUrl) {
    const toggleMute = () => {
      const video = videoRef.current;
      if (!video) return;
      const next = !mutedRef.current;
      mutedRef.current = next;
      video.muted = next;
      setIsMuted(next);
      if (!next && !video.paused && musicRef.current.isMusicPlaying) {
        musicRef.current.pauseMusic();
      }
    };

    const toggleMediaType = () => {
      handledRef.current = true;
      pausedOutOfViewRef.current = false;
      if (!showImage) {
        releaseVideo(videoRef.current);
        setLoaded(false);
        setPlaying(false);
        setEnded(false);
        setShowImage(true);
        try {
          if (localStorage.getItem('music-was-playing') === 'true') playMusic();
        } catch {
          // Storage may be unavailable.
        }
      } else {
        startVideo(true);
      }
    };

    const playLabel = ended
      ? fr
        ? 'Revoir la vidéo'
        : 'Replay video'
      : fr
        ? 'Lire la vidéo'
        : 'Play video';

    return (
      <div ref={containerRef} className="relative w-full h-full">
        <video
          ref={videoRef}
          loop={false}
          muted={isMuted}
          playsInline
          preload={loaded ? 'metadata' : 'none'}
          poster={poster}
          aria-label={eventTitle}
          className="absolute inset-0 w-full h-full object-cover"
          onPlay={() => {
            setPlaying(true);
            setEnded(false);
            setVideoPlaying(true);
            if (!mutedRef.current && musicRef.current.isMusicPlaying) {
              musicRef.current.pauseMusic();
            }
          }}
          onPause={() => {
            setPlaying(false);
            setVideoPlaying(false);
          }}
          onEnded={() => {
            setPlaying(false);
            setEnded(true);
            setVideoPlaying(false);
          }}
          onError={() => setPlaying(false)}
        />

        {showImage && flyerUrl && (
          <Image
            src={flyerUrl}
            alt={eventTitle}
            fill
            className="object-cover"
          />
        )}

        {!showImage && !playing && (
          <div className="absolute inset-0 z-30 flex items-end justify-start p-4 pointer-events-none">
            <button
              type="button"
              onClick={() => startVideo(ended)}
              className="pointer-events-auto flex items-center gap-2 px-3 py-2 bg-black/60 hover:bg-black/75 rounded-sm text-white text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              aria-label={playLabel}
            >
              {ended ? <RotateCcw size={16} /> : <Play size={16} />}
              <span>{ended ? (fr ? 'Revoir' : 'Replay') : playLabel}</span>
            </button>
          </div>
        )}

        <div className="absolute bottom-4 right-4 z-40 flex items-center space-x-2">
          {!showImage && playing && (
            <button
              type="button"
              onClick={() => {
                pausedOutOfViewRef.current = false;
                videoRef.current?.pause();
              }}
              className={buttonClass}
              aria-label={fr ? 'Mettre la vidéo en pause' : 'Pause video'}
            >
              <Pause size={16} />
            </button>
          )}
          {!showImage && loaded && (
            <button
              type="button"
              onClick={toggleMute}
              className={buttonClass}
              aria-label={
                isMuted
                  ? fr
                    ? 'Activer le son de la vidéo'
                    : 'Unmute video'
                  : fr
                    ? 'Couper le son de la vidéo'
                    : 'Mute video'
              }
            >
              {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
          )}
          {flyerUrl && (
            <button
              type="button"
              onClick={toggleMediaType}
              className={buttonClass}
              aria-label={
                showImage
                  ? fr
                    ? 'Afficher la vidéo'
                    : 'Switch to video'
                  : fr
                    ? 'Afficher l’image'
                    : 'Switch to image'
              }
            >
              {showImage ? <Play size={16} /> : <ImageIcon size={16} />}
            </button>
          )}
        </div>
      </div>
    );
  }

  if (flyerUrl) {
    return (
      <div className="relative w-full h-full">
        <Image
          src={flyerUrl}
          alt={eventTitle}
          priority
          fill
          className="object-cover transition-transform duration-700 hover:scale-105"
        />
      </div>
    );
  }

  return (
    <div className="w-full h-full bg-muted flex items-center justify-center">
      <ImageIcon className="w-16 h-16 text-muted-foreground" />
    </div>
  );
}
