import { useCallback, useEffect, useRef, useState } from 'react';
import { Play, Pause, Volume2, VolumeX } from 'lucide-react';
import { isSafeMediaUrl } from '../../../utils/mediaUrl.js';

// Flip to true if you want a small mute/unmute icon in the corner.
// Videos always START muted either way; the "m" key also toggles sound.
const SHOW_MUTE_BUTTON = false;
const DOUBLE_CLICK_MS = 220;
const ICON_FLASH_MS = 700;

/**
 * Minimal custom video player (no browser controls).
 *
 * - Only control: play / pause, by clicking the video (big icon in the centre).
 * - Starts muted + autoplays.
 * - Video is never cropped/zoomed (object-contain on a black background).
 * - Optional `qualities` + `preferredQuality` (e.g. '360p'): plays that rendition by default and
 *   silently falls back to `src` (the original) if it is missing or fails to load.
 * - Optional `onDoubleClick` (the chat uses it to open the zoom modal).
 */
function VideoPlayer({
  src,
  qualities,
  preferredQuality,
  autoPlay = true,
  autoFocus = false,
  className = '',
  wrapperClassName = '',
  onDoubleClick,
}) {
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const clickTimerRef = useRef(null);
  const flashTimerRef = useRef(null);

  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [failed, setFailed] = useState(false);
  const [waiting, setWaiting] = useState(true);
  const [flashIcon, setFlashIcon] = useState(false);
  const [useFallback, setUseFallback] = useState(false);

  // Rendition URLs come from the backend/other users, so they must pass the host allow-list too.
  const preferredUrl = preferredQuality ? qualities?.[preferredQuality] : null;
  const canUsePreferred = !!preferredUrl && preferredUrl !== src && isSafeMediaUrl(preferredUrl);
  const activeSrc = canUsePreferred && !useFallback ? preferredUrl : src;

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused || video.ended) video.play().catch(() => {});
    else video.pause();
    setFlashIcon(true);
    clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setFlashIcon(false), ICON_FLASH_MS);
  }, []);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
  }, []);

  useEffect(() => {
    if (autoFocus) containerRef.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  useEffect(() => {
    setUseFallback(false);
  }, [src, preferredUrl]);

  useEffect(() => {
    setFailed(false);
    setWaiting(true);
  }, [activeSrc]);

  useEffect(
    () => () => {
      clearTimeout(clickTimerRef.current);
      clearTimeout(flashTimerRef.current);
    },
    []
  );

  const handleClick = () => {
    containerRef.current?.focus({ preventScroll: true });
    if (!onDoubleClick) {
      togglePlay();
      return;
    }
    if (clickTimerRef.current) return; // second click of a double-click
    clickTimerRef.current = setTimeout(() => {
      clickTimerRef.current = null;
      togglePlay();
    }, DOUBLE_CLICK_MS);
  };

  const handleDoubleClick = () => {
    if (!onDoubleClick) return;
    clearTimeout(clickTimerRef.current);
    clickTimerRef.current = null;
    onDoubleClick();
  };

  const handleKeyDown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === ' ' || e.key === 'k' || e.key === 'K') {
      e.preventDefault();
      e.stopPropagation();
      togglePlay();
    } else if (e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      e.stopPropagation();
      toggleMute();
    }
  };

  // Big icon: always while paused, briefly after a toggle while playing.
  const showIcon = !failed && !waiting && (!playing || flashIcon);

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      role="group"
      aria-label="Video player"
      onKeyDown={handleKeyDown}
      className={`relative select-none overflow-hidden rounded-lg bg-black outline-none ${wrapperClassName}`}
    >
      <video
        ref={videoRef}
        src={activeSrc}
        autoPlay={autoPlay}
        muted
        playsInline
        loop={false}
        controls={false}
        disablePictureInPicture
        controlsList="nodownload noplaybackrate nofullscreen noremoteplayback"
        preload="metadata"
        className={`block mx-auto object-contain ${className}`}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onPlaying={() => {
          setWaiting(false);
          setPlaying(true);
        }}
        onWaiting={() => setWaiting(true)}
        onCanPlay={() => setWaiting(false)}
        onLoadedData={() => setWaiting(false)}
        onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
        onError={() => {
          // The 360p file may still be processing on the CDN: fall back to the original.
          if (canUsePreferred && !useFallback) {
            setUseFallback(true);
            return;
          }
          setFailed(true);
          setWaiting(false);
        }}
      />

      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        {failed ? (
          <p className="rounded-lg bg-black/70 px-4 py-2 text-sm text-white">This video couldn&apos;t be played.</p>
        ) : waiting ? (
          <div
            className="h-9 w-9 animate-spin rounded-full border-[3px] border-white/25 border-t-white"
            role="status"
            aria-label="Loading"
          />
        ) : (
          <div
            className={`rounded-full bg-black/50 p-3.5 backdrop-blur-sm transition-opacity duration-200 ${
              showIcon ? 'opacity-100' : 'opacity-0'
            }`}
            aria-hidden="true"
          >
            {playing ? (
              <Pause className="h-7 w-7 text-white" fill="currentColor" />
            ) : (
              <Play className="h-7 w-7 text-white" fill="currentColor" />
            )}
          </div>
        )}
      </div>

      {SHOW_MUTE_BUTTON && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleMute();
          }}
          aria-label={muted ? 'Unmute' : 'Mute'}
          className="absolute bottom-2 right-2 rounded-full bg-black/50 p-1.5 text-white/90 hover:bg-black/70"
        >
          {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
      )}
    </div>
  );
}

export default VideoPlayer;
