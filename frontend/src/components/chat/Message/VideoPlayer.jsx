import { useEffect, useMemo, useRef, useState } from 'react';
import { Settings, Check } from 'lucide-react';
import { toast } from 'sonner';
import { isSafeMediaUrl } from '../../../utils/mediaUrl.js';

const QUALITY_OPTIONS = [
  { key: '144p', label: '144p' },
  { key: '360p', label: '360p' },
  { key: '480p', label: '480p' },
  { key: '720p', label: '720p' },
  { key: 'hd', label: 'HD' },
];

/**
 * <video> with a quality switcher. `qualities` is the { '144p', '360p', '480p', '720p', hd } map
 * sent by the backend. Without it (pending uploads, old media) it behaves like a plain video.
 * Switching keeps the playback position and play/pause state.
 */
function VideoPlayer({ src, qualities, autoPlay = true, className = '', wrapperClassName = '', onDoubleClick }) {
  const videoRef = useRef(null);
  const menuRef = useRef(null);
  const resumeRef = useRef(null);
  const previousKeyRef = useRef('hd');
  const [quality, setQuality] = useState('hd');
  const [menuOpen, setMenuOpen] = useState(false);

  // Media URLs come from other users, so every rendition must pass the host allow-list.
  const options = useMemo(
    () =>
      QUALITY_OPTIONS.map(({ key, label }) => ({
        key,
        label,
        url: key === 'hd' ? qualities?.hd || src : qualities?.[key],
      })).filter((o) => o.url && isSafeMediaUrl(o.url)),
    [qualities, src]
  );

  const canSwitch = !!qualities && options.length > 1;
  const current = options.find((o) => o.key === quality);
  const activeSrc = canSwitch && current ? current.url : src;

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onPointerDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [menuOpen]);

  const selectQuality = (key) => {
    setMenuOpen(false);
    if (key === quality) return;
    const video = videoRef.current;
    resumeRef.current = video ? { time: video.currentTime, wasPlaying: !video.paused } : null;
    previousKeyRef.current = quality;
    setQuality(key);
  };

  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    const resume = resumeRef.current;
    if (!video || !resume) return;
    resumeRef.current = null;
    try {
      video.currentTime = resume.time;
    } catch {
      /* ignore: some browsers refuse seeking before enough data is loaded */
    }
    if (resume.wasPlaying) video.play().catch(() => {});
    else video.pause();
  };

  const handleError = () => {
    // A rendition can fail while the CDN is still generating it; go back to what was playing.
    if (!canSwitch || quality === 'hd') return;
    const label = current?.label || quality;
    toast.error(`${label} isn't available yet. Try again in a moment.`);
    setQuality(previousKeyRef.current === quality ? 'hd' : previousKeyRef.current);
  };

  return (
    <div className={`relative ${wrapperClassName}`}>
      <video
        ref={videoRef}
        src={activeSrc}
        controls
        autoPlay={autoPlay}
        playsInline
        className={`block ${className}`}
        onDoubleClick={onDoubleClick}
        onLoadedMetadata={handleLoadedMetadata}
        onError={handleError}
      />

      {canSwitch && (
        <div ref={menuRef} className="absolute top-2 right-2 z-10">
          <button
            type="button"
            aria-label="Video quality"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
            className="flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-black/75"
          >
            <Settings className="h-3.5 w-3.5" />
            {current?.label || 'HD'}
          </button>

          {menuOpen && (
            <ul
              role="menu"
              aria-label="Video quality"
              className="absolute right-0 mt-1 min-w-[96px] overflow-hidden rounded-lg bg-black/85 py-1 shadow-xl backdrop-blur-sm"
            >
              {[...options].reverse().map((option) => (
                <li key={option.key} role="none">
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={option.key === quality}
                    onClick={() => selectQuality(option.key)}
                    className="flex w-full items-center justify-between gap-3 px-3 py-1.5 text-left text-xs font-medium text-white hover:bg-white/15"
                  >
                    {option.label}
                    {option.key === quality && <Check className="h-3.5 w-3.5" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export default VideoPlayer;
