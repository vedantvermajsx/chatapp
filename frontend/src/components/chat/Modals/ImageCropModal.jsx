import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, RotateCcw, RotateCw, ZoomIn, ZoomOut, RefreshCw, Check } from 'lucide-react';
import { toast } from 'sonner';
import LoaderMini from '../../common/Loader';
import { useTheme } from '../../../contexts/ThemeContext';

const MIN_ZOOM = 1;
const MAX_ZOOM = 5;
const MAX_FINE_ANGLE = 45;
const FRAME_RATIO = 0.82; // crop frame size relative to the stage
const MAX_OUTPUT_PX = 1024;
const NUDGE_PX = 12;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const toRad = (deg) => (deg * Math.PI) / 180;
const rotate = (x, y, rad) => [x * Math.cos(rad) - y * Math.sin(rad), x * Math.sin(rad) + y * Math.cos(rad)];

/**
 * Geometry of the editor. The image is rotated by `angle` and scaled by `scale` around its
 * centre; the crop frame (a `frame`×`frame` square) is fixed at the stage centre.
 * `u` is the frame centre expressed in the image's own (pre-rotation) pixel space, relative
 * to the image centre. Keeping the pan in that space makes zoom/rotate keep the same subject
 * under the frame. The frame must stay fully inside the image, which bounds u to ±halfX/halfY.
 */
function getGeometry(nw, nh, frame, angle, zoom) {
  const rad = toRad(angle);
  const spread = Math.abs(Math.cos(rad)) + Math.abs(Math.sin(rad));
  const minScale = (frame * spread) / Math.min(nw, nh);
  const scale = minScale * zoom;
  const reach = (frame / 2) * (spread / scale);
  return {
    scale,
    halfX: Math.max(0, nw / 2 - reach),
    halfY: Math.max(0, nh / 2 - reach),
  };
}

const clampU = (u, geo) => ({
  x: clamp(u.x, -geo.halfX, geo.halfX),
  y: clamp(u.y, -geo.halfY, geo.halfY),
});

async function renderCrop({ image, nw, nh, frame, offset, scale, angle, mime }) {
  const outSize = Math.max(1, Math.min(MAX_OUTPUT_PX, Math.round(frame / scale)));
  const k = outSize / frame;
  const canvas = document.createElement('canvas');
  canvas.width = outSize;
  canvas.height = outSize;
  const ctx = canvas.getContext('2d');
  if (mime === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outSize, outSize);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(outSize / 2 + offset.x * k, outSize / 2 + offset.y * k);
  ctx.rotate(toRad(angle));
  ctx.scale(scale * k, scale * k);
  ctx.drawImage(image, -nw / 2, -nh / 2);

  return new Promise((resolve) => canvas.toBlob(resolve, mime, 0.92));
}

/**
 * Crop / rotate / zoom an image before it is uploaded as a profile or group picture.
 *
 * Drag the picture to choose the part inside the frame; mouse wheel, pinch or the slider zoom;
 * the buttons rotate by 90° and the "Straighten" slider fine-tunes the angle. Arrow keys nudge,
 * +/- zoom, Enter applies, Esc cancels. `onConfirm` receives the cropped image as a File.
 */
const ImageCropModal = ({ file, shape = 'round', title = 'Adjust picture', onCancel, onConfirm }) => {
  const { theme } = useTheme();
  const isLight = ['#e6e6e6', '#e0f7fa', '#fff3e0', '#e8f5e9', '#f3e5f5', '#fce4ec'].includes(theme.background);
  const accent = theme.primary || theme.myMessageBubble || '#3b82f6';

  const stageRef = useRef(null);
  const pointersRef = useRef(new Map());
  const gestureRef = useRef(null);

  const [image, setImage] = useState(null);
  const [stageSize, setStageSize] = useState(0);
  const [u, setU] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [quarter, setQuarter] = useState(0); // number of 90° turns
  const [fine, setFine] = useState(0); // -45..45 degrees
  const [isDragging, setIsDragging] = useState(false);
  const [isApplying, setIsApplying] = useState(false);

  const angle = quarter * 90 + fine;
  const frame = stageSize * FRAME_RATIO;
  const nw = image?.naturalWidth || 0;
  const nh = image?.naturalHeight || 0;
  const ready = !!image && stageSize > 0;

  const geo = useMemo(() => (ready ? getGeometry(nw, nh, frame, angle, zoom) : null), [ready, nw, nh, frame, angle, zoom]);
  const uc = useMemo(() => (geo ? clampU(u, geo) : u), [u, geo]);

  // Latest values for the pointer handlers, which must not re-subscribe on every move.
  const liveRef = useRef({});
  liveRef.current = { geo, uc, angle, zoom };

  /* ---------- load the file ---------- */

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    let cancelled = false;
    img.onload = () => {
      if (!cancelled) setImage(img);
    };
    img.onerror = () => {
      if (cancelled) return;
      toast.error('This image could not be opened');
      onCancel();
    };
    img.src = url;
    return () => {
      cancelled = true;
      URL.revokeObjectURL(url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const update = () => setStageSize(el.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  /* ---------- editing actions ---------- */

  const reset = useCallback(() => {
    setU({ x: 0, y: 0 });
    setZoom(1);
    setQuarter(0);
    setFine(0);
  }, []);

  const turn = (dir) => {
    setQuarter((q) => q + dir);
  };

  // Pan: move the picture by (dx, dy) screen pixels.
  const panBy = useCallback((dx, dy, from) => {
    const { geo: g, angle: a } = liveRef.current;
    if (!g) return;
    const [rx, ry] = rotate(dx, dy, -toRad(a));
    const base = from || liveRef.current.uc;
    setU(clampU({ x: base.x - rx / g.scale, y: base.y - ry / g.scale }, g));
  }, []);

  const setZoomClamped = useCallback((z) => setZoom(clamp(z, MIN_ZOOM, MAX_ZOOM)), []);

  /* ---------- pointer gestures (drag, pinch) ---------- */

  const beginGesture = () => {
    const pts = [...pointersRef.current.values()];
    if (pts.length >= 2) {
      const [a, b] = pts;
      gestureRef.current = {
        type: 'pinch',
        dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        zoom: liveRef.current.zoom,
      };
    } else if (pts.length === 1) {
      gestureRef.current = { type: 'drag', x: pts[0].x, y: pts[0].y, u: liveRef.current.uc };
    } else {
      gestureRef.current = null;
    }
  };

  const onPointerDown = (e) => {
    if (!ready) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setIsDragging(true);
    beginGesture();
  };

  const onPointerMove = (e) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gestureRef.current;
    if (!g) return;
    if (g.type === 'drag') {
      panBy(e.clientX - g.x, e.clientY - g.y, g.u);
    } else if (g.type === 'pinch') {
      const [a, b] = [...pointersRef.current.values()];
      if (a && b) setZoomClamped(g.zoom * (Math.hypot(a.x - b.x, a.y - b.y) / g.dist));
    }
  };

  const onPointerUp = (e) => {
    pointersRef.current.delete(e.pointerId);
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    if (pointersRef.current.size === 0) setIsDragging(false);
    beginGesture();
  };

  // Wheel zoom needs a non-passive listener so the page behind does not scroll.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      setZoom((z) => clamp(z * Math.exp(-e.deltaY * 0.0015), MIN_ZOOM, MAX_ZOOM));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  /* ---------- confirm ---------- */

  const apply = useCallback(async () => {
    if (!ready || isApplying) return;
    const { geo: g, uc: center, angle: a } = liveRef.current;
    setIsApplying(true);
    try {
      const [tx, ty] = rotate(center.x * g.scale, center.y * g.scale, toRad(a));
      const keepsAlpha = /^image\/(png|webp|gif)$/.test(file.type);
      const mime = keepsAlpha ? 'image/png' : 'image/jpeg';
      const blob = await renderCrop({
        image,
        nw,
        nh,
        frame,
        offset: { x: -tx, y: -ty },
        scale: g.scale,
        angle: a,
        mime,
      });
      if (!blob) throw new Error('empty');
      const base = (file.name || 'picture').replace(/\.[^.]+$/, '') || 'picture';
      const ext = mime === 'image/png' ? 'png' : 'jpg';
      await onConfirm(new File([blob], `${base}-cropped.${ext}`, { type: mime, lastModified: Date.now() }));
    } catch {
      toast.error('Could not crop this image. Try a different one.');
    } finally {
      setIsApplying(false);
    }
  }, [ready, isApplying, image, nw, nh, frame, file, onConfirm]);

  /* ---------- keyboard ---------- */

  const onStageKeyDown = (e) => {
    const step = e.shiftKey ? NUDGE_PX * 3 : NUDGE_PX;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[e.key]) {
      e.preventDefault();
      panBy(...moves[e.key]);
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      setZoomClamped(liveRef.current.zoom * 1.1);
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      setZoomClamped(liveRef.current.zoom / 1.1);
    }
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCancel();
      } else if (e.key === 'Enter' && !(e.target instanceof HTMLElement && e.target.closest('button'))) {
        e.preventDefault();
        apply();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel, apply]);

  useEffect(() => {
    stageRef.current?.focus({ preventScroll: true });
  }, []);

  /* ---------- render ---------- */

  let imageStyle = { display: 'none' };
  if (ready && geo) {
    const [tx, ty] = rotate(uc.x * geo.scale, uc.y * geo.scale, toRad(angle));
    imageStyle = {
      position: 'absolute',
      left: stageSize / 2 - nw / 2,
      top: stageSize / 2 - nh / 2,
      width: nw,
      height: nh,
      maxWidth: 'none',
      transformOrigin: 'center center',
      transform: `translate(${-tx}px, ${-ty}px) rotate(${angle}deg) scale(${geo.scale})`,
      willChange: 'transform',
      pointerEvents: 'none',
      userSelect: 'none',
    };
  }

  const neumorph = isLight
    ? '2px 2px 4px rgba(0,0,0,0.1), -2px -2px 4px rgba(255,255,255,0.8)'
    : '2px 2px 4px rgba(0,0,0,0.4), -2px -2px 4px rgba(255,255,255,0.05)';
  const iconButton =
    'flex h-10 w-10 items-center justify-center rounded-full transition-all hover:brightness-110 active:scale-95 disabled:opacity-50';
  const iconButtonStyle = { backgroundColor: theme.background, boxShadow: neumorph, color: theme.otherUsernameColor };
  const labelStyle = { color: theme.otherUsernameColor };

  return createPortal(
    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onCancel} />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="glass-strong pop-in relative flex max-h-[95vh] w-full max-w-md flex-col overflow-hidden rounded-2xl"
      >
        <div className="flex items-center justify-between border-b px-5 py-4" style={{ borderColor: isLight ? '#cbd5e0' : '#4a5568' }}>
          <h2 className="text-lg font-bold" style={{ color: theme.otherMessageText }}>
            {title}
          </h2>
          <button type="button" onClick={onCancel} aria-label="Cancel" className="rounded-full p-2 transition-all" style={{ backgroundColor: theme.background, boxShadow: neumorph }}>
            <X className="h-5 w-5" style={labelStyle} />
          </button>
        </div>

        <div className="custom-scrollbar flex-1 space-y-4 overflow-y-auto p-5">
          {/* stage */}
          <div
            ref={stageRef}
            tabIndex={0}
            role="application"
            aria-label="Crop area. Drag to move, scroll to zoom, arrow keys to nudge."
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={onStageKeyDown}
            className={`relative mx-auto aspect-square w-full max-w-[380px] touch-none select-none overflow-hidden rounded-xl bg-black outline-none focus-visible:ring-2 ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            {image && <img src={image.src} alt="" draggable={false} style={imageStyle} />}

            {!ready && (
              <div className="absolute inset-0 flex items-center justify-center">
                <LoaderMini className="h-8 w-8 animate-spin text-white/70" />
              </div>
            )}

            {ready && (
              <div
                className="pointer-events-none absolute"
                style={{
                  width: frame,
                  height: frame,
                  left: (stageSize - frame) / 2,
                  top: (stageSize - frame) / 2,
                  borderRadius: shape === 'round' ? '50%' : 6,
                  boxShadow: '0 0 0 9999px rgba(0,0,0,0.6)',
                  border: '2px solid rgba(255,255,255,0.9)',
                }}
              >
                {/* rule-of-thirds guides while moving */}
                {isDragging && (
                  <>
                    <span className="absolute inset-y-0 left-1/3 w-px bg-white/40" />
                    <span className="absolute inset-y-0 left-2/3 w-px bg-white/40" />
                    <span className="absolute inset-x-0 top-1/3 h-px bg-white/40" />
                    <span className="absolute inset-x-0 top-2/3 h-px bg-white/40" />
                  </>
                )}
              </div>
            )}
          </div>

          {/* zoom */}
          <div className="flex items-center gap-3">
            <ZoomOut className="h-5 w-5 shrink-0" style={labelStyle} aria-hidden="true" />
            <input
              type="range"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.01}
              value={zoom}
              onChange={(e) => setZoomClamped(Number(e.target.value))}
              aria-label="Zoom"
              className="h-2 w-full cursor-pointer"
              style={{ accentColor: accent }}
              disabled={!ready}
            />
            <ZoomIn className="h-5 w-5 shrink-0" style={labelStyle} aria-hidden="true" />
          </div>

          {/* rotate */}
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => turn(-1)} disabled={!ready} aria-label="Rotate left 90 degrees" title="Rotate left" className={iconButton} style={iconButtonStyle}>
              <RotateCcw className="h-5 w-5" />
            </button>
            <div className="flex-1">
              <div className="mb-1 flex items-center justify-between text-xs font-semibold" style={labelStyle}>
                <span>Straighten</span>
                <span className="tabular-nums">{fine > 0 ? '+' : ''}{fine.toFixed(1)}°</span>
              </div>
              <input
                type="range"
                min={-MAX_FINE_ANGLE}
                max={MAX_FINE_ANGLE}
                step={0.5}
                value={fine}
                onChange={(e) => setFine(Number(e.target.value))}
                onDoubleClick={() => setFine(0)}
                aria-label="Straighten"
                className="h-2 w-full cursor-pointer"
                style={{ accentColor: accent }}
                disabled={!ready}
              />
            </div>
            <button type="button" onClick={() => turn(1)} disabled={!ready} aria-label="Rotate right 90 degrees" title="Rotate right" className={iconButton} style={iconButtonStyle}>
              <RotateCw className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3 border-t px-5 py-4" style={{ borderColor: isLight ? '#cbd5e0' : '#4a5568' }}>
          <button type="button" onClick={reset} disabled={!ready || isApplying} aria-label="Reset" title="Reset" className={iconButton} style={iconButtonStyle}>
            <RefreshCw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={isApplying}
            className="flex-1 rounded-2xl py-3 font-bold transition-all disabled:opacity-50"
            style={{ backgroundColor: theme.background, color: theme.otherMessageText, boxShadow: neumorph }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={apply}
            disabled={!ready || isApplying}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl py-3 font-bold transition-all disabled:opacity-50"
            style={{ backgroundColor: theme.background, color: accent, boxShadow: neumorph }}
          >
            {isApplying ? <LoaderMini className="h-5 w-5 animate-spin" /> : <Check className="h-5 w-5" />}
            Apply
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default ImageCropModal;
