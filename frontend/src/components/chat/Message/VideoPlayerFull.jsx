import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Volume2,
  Volume1,
  VolumeX,
  Maximize,
  Minimize,
  Settings,
  Check,
  ChevronLeft,
  ChevronRight,
  PictureInPicture2,
  RotateCcw,
  RotateCw,
  Repeat,
} from 'lucide-react';
import { toast } from '../../../lib/toast';
import { isSafeMediaUrl } from '../../../utils/mediaUrl.js';

const QUALITY_OPTIONS = [
  { key: '144p', label: '144p' },
  { key: '360p', label: '360p' },
  { key: '480p', label: '480p' },
  { key: '720p', label: '720p' },
  { key: 'hd', label: 'HD' },
];

const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const ACCENT = '#f97316';
const COMPACT_WIDTH = 380;
const HIDE_DELAY_MS = 2500;

// Volume/mute are shared by every player opened in this session, like VLC remembers them.
const sharedPrefs = { volume: 1, muted: false };

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const pad = (n) => String(n).padStart(2, '0');

function formatTime(seconds) {
  const s = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

const fullscreenElement = () => document.fullscreenElement || document.webkitFullscreenElement || null;

const iconBtn =
  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-white/90 transition hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400';

/**
 * Custom video player (VLC-style controls) on top of <video>.
 *
 * - play/pause, seek bar with buffered range + hover time, volume, skip ±10s
 * - playback speed, loop, picture-in-picture, real fullscreen (works on the whole player,
 *   so the custom controls stay available; falls back to the native iOS fullscreen)
 * - quality switcher from the backend `qualities` map ({ '144p', '360p', '480p', '720p', hd }),
 *   keeping the playback position and play/pause state while switching
 * - keyboard shortcuts: Space/K play, ←/→ 5s, J/L 10s, ↑/↓ volume, M mute, F fullscreen,
 *   , / . frame step, < / > speed, 0-9 jump to %, Home/End
 *
 * Without `qualities` (pending uploads, old media) the quality menu is simply hidden.
 */
function VideoPlayer({
  src,
  qualities,
  autoPlay = true,
  autoFocus = false,
  className = '',
  wrapperClassName = '',
  onDoubleClick,
}) {
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const seekRef = useRef(null);
  const menuWrapRef = useRef(null);
  const resumeRef = useRef(null);
  const previousKeyRef = useRef('hd');
  const hideTimerRef = useRef(null);
  const hudTimerRef = useRef(null);
  const clickTimerRef = useRef(null);
  const pointerTypeRef = useRef('mouse');
  const scrubbingRef = useRef(false);
  const uiStateRef = useRef({ playing: false, menu: 'closed' });

  const [quality, setQuality] = useState('hd');
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(true);
  const [failed, setFailed] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [volume, setVolume] = useState(sharedPrefs.volume);
  const [muted, setMuted] = useState(sharedPrefs.muted);
  const [speed, setSpeed] = useState(1);
  const [loop, setLoop] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [menu, setMenu] = useState('closed'); // closed | main | quality | speed
  const [controlsVisible, setControlsVisible] = useState(true);
  const [hover, setHover] = useState(null); // { pct, time } while hovering the seek bar
  const [hud, setHud] = useState('');
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);
  const [lockedSize, setLockedSize] = useState(null); // keeps the player size stable when quality changes

  const compact = width > 0 && width < COMPACT_WIDTH;
  const canPip = typeof document !== 'undefined' && !!document.pictureInPictureEnabled;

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

  const showUi = controlsVisible || !playing || menu !== 'closed';
  uiStateRef.current = { playing, menu };

  /* ---------- helpers ---------- */

  const flash = useCallback((text) => {
    setHud(text);
    clearTimeout(hudTimerRef.current);
    hudTimerRef.current = setTimeout(() => setHud(''), 900);
  }, []);

  const scheduleHide = useCallback(() => {
    clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      const { playing: isPlaying, menu: menuState } = uiStateRef.current;
      if (isPlaying && menuState === 'closed' && !scrubbingRef.current) setControlsVisible(false);
    }, HIDE_DELAY_MS);
  }, []);

  const showControls = useCallback(() => {
    setControlsVisible(true);
    scheduleHide();
  }, [scheduleHide]);

  const syncBuffered = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const { buffered, currentTime: t } = video;
    let end = 0;
    for (let i = 0; i < buffered.length; i += 1) {
      if (buffered.start(i) <= t + 0.25 && buffered.end(i) >= end) end = buffered.end(i);
    }
    setBufferedEnd(end);
  }, []);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused || video.ended) video.play().catch(() => {});
    else video.pause();
  }, []);

  const seekTo = useCallback((time) => {
    const video = videoRef.current;
    if (!video) return;
    const max = Number.isFinite(video.duration) ? video.duration : Infinity;
    const next = clamp(time, 0, max);
    try {
      video.currentTime = next;
    } catch {
      /* ignore: not seekable yet */
    }
    setCurrentTime(next);
  }, []);

  const seekBy = useCallback(
    (delta) => {
      const video = videoRef.current;
      if (!video) return;
      seekTo(video.currentTime + delta);
      flash(`${delta > 0 ? '+' : '−'}${Math.abs(delta)}s`);
    },
    [seekTo, flash]
  );

  const changeVolume = useCallback(
    (next, { announce = true } = {}) => {
      const video = videoRef.current;
      if (!video) return;
      const v = clamp(next, 0, 1);
      video.volume = v;
      video.muted = v === 0;
      if (announce) flash(`Volume ${Math.round(v * 100)}%`);
    },
    [flash]
  );

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.muted || video.volume === 0) {
      if (video.volume === 0) video.volume = 0.5;
      video.muted = false;
      flash(`Volume ${Math.round(video.volume * 100)}%`);
    } else {
      video.muted = true;
      flash('Muted');
    }
  }, [flash]);

  const changeSpeed = useCallback(
    (rate) => {
      const video = videoRef.current;
      const next = clamp(rate, SPEEDS[0], SPEEDS[SPEEDS.length - 1]);
      if (video) video.playbackRate = next;
      setSpeed(next);
      flash(`Speed ${next}×`);
    },
    [flash]
  );

  const toggleFullscreen = useCallback(() => {
    const el = containerRef.current;
    const video = videoRef.current;
    if (!el) return;
    if (fullscreenElement()) {
      (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
      return;
    }
    if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    else if (video?.webkitEnterFullscreen) video.webkitEnterFullscreen(); // iPhone Safari
  }, []);

  const togglePip = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else await video.requestPictureInPicture();
    } catch {
      toast.error('Picture-in-picture is not available for this video.');
    }
  }, []);

  /* ---------- quality switching (keeps position + play state) ---------- */

  const selectQuality = (key) => {
    setMenu('closed');
    if (key === quality) return;
    const el = containerRef.current;
    if (el && !lockedSize && !isFullscreen) {
      const r = el.getBoundingClientRect();
      setLockedSize({ w: r.width, h: r.height });
    }
    const video = videoRef.current;
    resumeRef.current = video ? { time: video.currentTime, wasPlaying: !video.paused } : null;
    previousKeyRef.current = quality;
    setQuality(key);
    setWaiting(true);
    flash(`Quality ${options.find((o) => o.key === key)?.label || key}`);
  };

  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    if (!video) return;
    setDuration(Number.isFinite(video.duration) ? video.duration : 0);
    video.playbackRate = speed; // a new src resets the rate
    const resume = resumeRef.current;
    if (!resume) return;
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
    if (canSwitch && quality !== 'hd') {
      const label = current?.label || quality;
      toast.error(`${label} isn't available yet. Try again in a moment.`);
      setQuality(previousKeyRef.current === quality ? 'hd' : previousKeyRef.current);
      return;
    }
    setFailed(true);
    setWaiting(false);
  };

  /* ---------- effects ---------- */

  useEffect(() => {
    setFailed(false);
  }, [activeSrc]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = sharedPrefs.volume;
    video.muted = sharedPrefs.muted;
  }, []);

  useEffect(() => {
    if (autoFocus) containerRef.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(([entry]) => {
      setWidth(entry.contentRect.width);
      setHeight(entry.contentRect.height);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onChange = () => setIsFullscreen(fullscreenElement() === containerRef.current);
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('webkitfullscreenchange', onChange);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      document.removeEventListener('webkitfullscreenchange', onChange);
    };
  }, []);

  useEffect(() => {
    if (playing && menu === 'closed') scheduleHide();
  }, [playing, menu, scheduleHide]);

  useEffect(() => {
    if (menu === 'closed') return undefined;
    const onPointerDown = (e) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target)) setMenu('closed');
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [menu]);

  useEffect(
    () => () => {
      clearTimeout(hideTimerRef.current);
      clearTimeout(hudTimerRef.current);
      clearTimeout(clickTimerRef.current);
    },
    []
  );

  /* ---------- pointer / keyboard ---------- */

  const handleVideoClick = () => {
    if (pointerTypeRef.current === 'touch' && !showUi) {
      showControls();
      return;
    }
    containerRef.current?.focus({ preventScroll: true });
    if (clickTimerRef.current) return; // second click of a double-click
    clickTimerRef.current = setTimeout(() => {
      clickTimerRef.current = null;
      togglePlay();
    }, 220);
  };

  const handleVideoDoubleClick = () => {
    clearTimeout(clickTimerRef.current);
    clickTimerRef.current = null;
    if (onDoubleClick) onDoubleClick();
    else toggleFullscreen();
  };

  const handleKeyDown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const onButton = e.target instanceof HTMLElement && e.target.closest('button, input');
    if (onButton && (e.key === ' ' || e.key === 'Enter')) return; // let the focused control act

    const video = videoRef.current;
    let handled = true;
    switch (e.key) {
      case ' ':
      case 'k':
      case 'K':
        togglePlay();
        break;
      case 'ArrowLeft':
        seekBy(-5);
        break;
      case 'ArrowRight':
        seekBy(5);
        break;
      case 'j':
      case 'J':
        seekBy(-10);
        break;
      case 'l':
      case 'L':
        seekBy(10);
        break;
      case 'ArrowUp':
        changeVolume((video?.muted ? 0 : video?.volume ?? 1) + 0.1);
        break;
      case 'ArrowDown':
        changeVolume((video?.muted ? 0 : video?.volume ?? 1) - 0.1);
        break;
      case 'm':
      case 'M':
        toggleMute();
        break;
      case 'f':
      case 'F':
        toggleFullscreen();
        break;
      case ',':
      case '.':
        if (video && video.paused) {
          seekTo(video.currentTime + (e.key === '.' ? 1 : -1) / 30);
          flash(e.key === '.' ? 'Next frame' : 'Previous frame');
        } else handled = false;
        break;
      case '<':
        changeSpeed(SPEEDS[Math.max(0, SPEEDS.indexOf(speed) - 1)]);
        break;
      case '>':
        changeSpeed(SPEEDS[Math.min(SPEEDS.length - 1, SPEEDS.indexOf(speed) + 1)]);
        break;
      case 'Home':
        seekTo(0);
        break;
      case 'End':
        if (duration) seekTo(duration - 0.1);
        break;
      case 'Escape':
        if (menu !== 'closed') setMenu('closed');
        else handled = false;
        break;
      default:
        if (/^[0-9]$/.test(e.key) && duration) seekTo((Number(e.key) / 10) * duration);
        else handled = false;
    }
    if (handled) {
      e.preventDefault();
      e.stopPropagation(); // keep the surrounding modal / page from reacting to the same key
      showControls();
    }
  };

  /* ---------- seek bar ---------- */

  const ratioFromEvent = (e) => {
    const rect = seekRef.current?.getBoundingClientRect();
    if (!rect || !rect.width) return 0;
    return clamp((e.clientX - rect.left) / rect.width, 0, 1);
  };

  const handleSeekDown = (e) => {
    if (!duration) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    scrubbingRef.current = true;
    seekTo(ratioFromEvent(e) * duration);
  };

  const handleSeekMove = (e) => {
    if (!duration) return;
    const ratio = ratioFromEvent(e);
    setHover({ pct: ratio * 100, time: ratio * duration });
    if (scrubbingRef.current) seekTo(ratio * duration);
  };

  const handleSeekUp = (e) => {
    scrubbingRef.current = false;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    scheduleHide();
  };

  /* ---------- render ---------- */

  const playedPct = duration ? clamp((currentTime / duration) * 100, 0, 100) : 0;
  const bufferedPct = duration ? clamp((bufferedEnd / duration) * 100, 0, 100) : 0;
  const VolumeIcon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;
  const effectiveVolume = muted ? 0 : volume;

  const menuRow =
    'flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs font-medium text-white hover:bg-white/15 focus-visible:bg-white/15 focus-visible:outline-none';

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      role="group"
      aria-label="Video player"
      onKeyDown={handleKeyDown}
      style={!isFullscreen && lockedSize ? { width: lockedSize.w, height: lockedSize.h } : undefined}
      onPointerDown={(e) => {
        pointerTypeRef.current = e.pointerType;
      }}
      onPointerMove={showControls}
      onPointerLeave={() => {
        if (pointerTypeRef.current !== 'touch') scheduleHide();
        setHover(null);
      }}
      className={`group/player relative select-none overflow-hidden bg-black outline-none ${
        isFullscreen
          ? `h-full w-full ${showUi ? '' : 'cursor-none'}`
          : `rounded-lg ${wrapperClassName}`
      }`}
    >
      <video
        ref={videoRef}
        src={activeSrc}
        autoPlay={autoPlay}
        loop={loop}
        playsInline
        preload="metadata"
        className={isFullscreen || lockedSize ? 'block h-full w-full object-cover' : `block ${className}`}
        onClick={handleVideoClick}
        onDoubleClick={handleVideoDoubleClick}
        onLoadedMetadata={handleLoadedMetadata}
        onDurationChange={(e) => setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)}
        onTimeUpdate={(e) => {
          setCurrentTime(e.currentTarget.currentTime);
          syncBuffered();
        }}
        onProgress={syncBuffered}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onWaiting={() => setWaiting(true)}
        onSeeking={() => setWaiting(true)}
        onSeeked={() => setWaiting(false)}
        onPlaying={() => {
          setWaiting(false);
          setPlaying(true);
        }}
        onCanPlay={() => setWaiting(false)}
        onVolumeChange={(e) => {
          const v = e.currentTarget;
          sharedPrefs.volume = v.volume;
          sharedPrefs.muted = v.muted;
          setVolume(v.volume);
          setMuted(v.muted);
        }}
        onError={handleError}
      />

      {/* centre: spinner / big play / error */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        {failed ? (
          <p className="rounded-lg bg-black/70 px-4 py-2 text-sm text-white">This video couldn&apos;t be played.</p>
        ) : waiting && (playing || currentTime === 0) ? (
          <div
            className="h-10 w-10 animate-spin rounded-full border-4 border-white/25"
            style={{ borderTopColor: ACCENT }}
            role="status"
            aria-label="Loading"
          />
        ) : !playing ? (
          <div className="rounded-full bg-black/55 p-3.5" aria-hidden="true">
            <Play className="h-7 w-7 text-white" fill="currentColor" />
          </div>
        ) : null}
      </div>

      {/* on-screen display, like VLC */}
      {hud && (
        <div
          className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-md bg-black/70 px-3 py-1 text-xs font-medium text-white"
          role="status"
        >
          {hud}
        </div>
      )}

      {/* controls */}
      <div
        className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-2 pb-1.5 pt-8 transition-opacity duration-200 ${
          showUi ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        {/* seek bar */}
        <div
          ref={seekRef}
          role="slider"
          tabIndex={-1}
          aria-label="Seek"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(currentTime)}
          aria-valuetext={`${formatTime(currentTime)} of ${formatTime(duration)}`}
          onPointerDown={handleSeekDown}
          onPointerMove={handleSeekMove}
          onPointerUp={handleSeekUp}
          onPointerCancel={handleSeekUp}
          onPointerLeave={() => setHover(null)}
          className="group/seek relative mx-1 flex h-4 cursor-pointer touch-none items-center"
        >
          <div className="relative h-1 w-full rounded-full bg-white/25 transition-[height] group-hover/seek:h-1.5">
            <div className="absolute inset-y-0 left-0 rounded-full bg-white/35" style={{ width: `${bufferedPct}%` }} />
            <div
              className="absolute inset-y-0 left-0 rounded-full"
              style={{ width: `${playedPct}%`, backgroundColor: ACCENT }}
            />
            <div
              className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-0 shadow transition-opacity group-hover/seek:opacity-100"
              style={{ left: `${playedPct}%`, backgroundColor: ACCENT }}
            />
          </div>
          {hover && (
            <div
              className="pointer-events-none absolute bottom-5 -translate-x-1/2 rounded bg-black/85 px-1.5 py-0.5 text-[11px] font-medium text-white"
              style={{ left: `${clamp(hover.pct, 6, 94)}%` }}
            >
              {formatTime(hover.time)}
            </div>
          )}
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            className={iconBtn}
            onClick={togglePlay}
            aria-label={playing ? 'Pause' : 'Play'}
            title={playing ? 'Pause (k)' : 'Play (k)'}
          >
            {playing ? <Pause className="h-5 w-5" fill="currentColor" /> : <Play className="h-5 w-5" fill="currentColor" />}
          </button>

          {!compact && (
            <>
              <button type="button" className={iconBtn} onClick={() => seekBy(-10)} aria-label="Back 10 seconds" title="Back 10s (j)">
                <RotateCcw className="h-4 w-4" />
              </button>
              <button type="button" className={iconBtn} onClick={() => seekBy(10)} aria-label="Forward 10 seconds" title="Forward 10s (l)">
                <RotateCw className="h-4 w-4" />
              </button>
            </>
          )}

          <div className="group/vol flex items-center">
            <button
              type="button"
              className={iconBtn}
              onClick={toggleMute}
              aria-label={muted || volume === 0 ? 'Unmute' : 'Mute'}
              title="Mute (m)"
            >
              <VolumeIcon className="h-5 w-5" />
            </button>
            {!compact && (
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={effectiveVolume}
                onChange={(e) => changeVolume(Number(e.target.value), { announce: false })}
                aria-label="Volume"
                className="h-1 w-0 cursor-pointer opacity-0 transition-[color,background-color,border-color,opacity,transform] duration-150 group-focus-within/vol:mx-1 group-focus-within/vol:w-16 group-focus-within/vol:opacity-100 group-hover/vol:mx-1 group-hover/vol:w-16 group-hover/vol:opacity-100"
                style={{ accentColor: ACCENT }}
              />
            )}
          </div>

          <span className="ml-1 whitespace-nowrap text-[11px] font-medium tabular-nums text-white/90">
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>

          <span className="flex-1" />

          {canPip && !compact && (
            <button type="button" className={iconBtn} onClick={togglePip} aria-label="Picture in picture" title="Picture in picture">
              <PictureInPicture2 className="h-4 w-4" />
            </button>
          )}

          {/* settings: quality / speed / loop */}
          <div ref={menuWrapRef} className="relative">
            <button
              type="button"
              className={`${iconBtn} w-auto gap-1 px-1.5`}
              onClick={() => setMenu((m) => (m === 'closed' ? 'main' : 'closed'))}
              aria-label="Settings"
              aria-haspopup="menu"
              aria-expanded={menu !== 'closed'}
              title="Settings"
            >
              <Settings className={`h-4 w-4 transition-transform ${menu !== 'closed' ? 'rotate-45' : ''}`} />
              {canSwitch && <span className="text-[11px] font-medium">{current?.label || 'HD'}</span>}
            </button>

            {menu !== 'closed' && (
              <div
                role="menu"
                aria-label={menu === 'main' ? 'Settings' : menu === 'quality' ? 'Quality' : 'Playback speed'}
                style={{ maxHeight: height ? Math.max(88, Math.min(256, height - 64)) : 256 }}
                className="absolute bottom-10 right-0 z-20 w-48 overflow-y-auto rounded-lg bg-black/90 py-1 shadow-xl"
              >
                {menu === 'main' && (
                  <>
                    {canSwitch && (
                      <button type="button" role="menuitem" className={menuRow} onClick={() => setMenu('quality')}>
                        <span>Quality</span>
                        <span className="flex items-center gap-1 text-white/70">
                          {current?.label || 'HD'}
                          <ChevronRight className="h-3.5 w-3.5" />
                        </span>
                      </button>
                    )}
                    <button type="button" role="menuitem" className={menuRow} onClick={() => setMenu('speed')}>
                      <span>Speed</span>
                      <span className="flex items-center gap-1 text-white/70">
                        {speed === 1 ? 'Normal' : `${speed}×`}
                        <ChevronRight className="h-3.5 w-3.5" />
                      </span>
                    </button>
                    <button
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={loop}
                      className={menuRow}
                      onClick={() => {
                        setLoop((l) => !l);
                        flash(loop ? 'Loop off' : 'Loop on');
                      }}
                    >
                      <span className="flex items-center gap-2">
                        <Repeat className="h-3.5 w-3.5" />
                        Loop
                      </span>
                      {loop && <Check className="h-3.5 w-3.5" style={{ color: ACCENT }} />}
                    </button>
                  </>
                )}

                {menu === 'quality' && (
                  <>
                    <button type="button" className={`${menuRow} justify-start border-b border-white/10 font-medium`} onClick={() => setMenu('main')}>
                      <ChevronLeft className="h-3.5 w-3.5" />
                      Quality
                    </button>
                    {[...options].reverse().map((option) => (
                      <button
                        key={option.key}
                        type="button"
                        role="menuitemradio"
                        aria-checked={option.key === quality}
                        className={menuRow}
                        onClick={() => selectQuality(option.key)}
                      >
                        {option.label}
                        {option.key === quality && <Check className="h-3.5 w-3.5" style={{ color: ACCENT }} />}
                      </button>
                    ))}
                  </>
                )}

                {menu === 'speed' && (
                  <>
                    <button type="button" className={`${menuRow} justify-start border-b border-white/10 font-medium`} onClick={() => setMenu('main')}>
                      <ChevronLeft className="h-3.5 w-3.5" />
                      Speed
                    </button>
                    {SPEEDS.map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        role="menuitemradio"
                        aria-checked={rate === speed}
                        className={menuRow}
                        onClick={() => {
                          changeSpeed(rate);
                          setMenu('closed');
                        }}
                      >
                        {rate === 1 ? 'Normal' : `${rate}×`}
                        {rate === speed && <Check className="h-3.5 w-3.5" style={{ color: ACCENT }} />}
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            className={iconBtn}
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Exit full screen' : 'Full screen'}
            title={isFullscreen ? 'Exit full screen (f)' : 'Full screen (f)'}
          >
            {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}

export default VideoPlayer;
