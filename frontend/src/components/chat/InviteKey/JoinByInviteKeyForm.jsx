import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, KeyRound } from 'lucide-react';
import { useTheme } from '../../../contexts/ThemeContext';
import { useJoinByInviteKey } from '../../../hooks/useJoinByInviteKey';

const KEY_LENGTH = 8;
const SLOTS = Array.from({ length: KEY_LENGTH }, (_, i) => i);
const ANIM_MS = 200;

const clean = (raw) => String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/**
 * "Join a private group" card for the Explore tab. Collapsed it is a single
 * row; tapping it grows the card to reveal 8 key boxes and a Join button.
 * Navigation after a successful join is the caller's decision, so it only
 * reports the room back via onJoined.
 */
const JoinByInviteKeyForm = ({ onJoined, accent }) => {
  const { theme } = useTheme();
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(-1);
  const { value, setValue, joining, submit, canSubmit } = useJoinByInviteKey();

  const boxRefs = useRef([]);
  // Mirrors value.length synchronously so focus redirects don't read stale state
  // between a keystroke and the next render.
  const lenRef = useRef(0);
  lenRef.current = value.length;

  const isLight = theme.isLight;
  const ringColor = accent || theme.primary || '#5865f2';
  const mutedText = theme.muted || (isLight ? '#4e5058' : '#949ba4');
  const hairline = isLight ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.08)';
  const hairlineStrong = isLight ? 'rgba(0,0,0,0.24)' : 'rgba(255,255,255,0.22)';
  const reduceMotion =
    typeof window !== 'undefined' &&
    !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const ms = reduceMotion ? 0 : ANIM_MS;

  const focusBox = (i) => {
    const el = boxRefs.current[Math.max(0, Math.min(i, KEY_LENGTH - 1))];
    el?.focus({ preventScroll: true });
  };

  const commit = (next, focusIndex) => {
    const v = clean(next).slice(0, KEY_LENGTH);
    lenRef.current = v.length;
    setValue(v);
    if (focusIndex != null) focusBox(focusIndex);
  };

  useEffect(() => {
    if (!open) return undefined;
    const id = requestAnimationFrame(() => focusBox(lenRef.current));
    return () => cancelAnimationFrame(id);
  }, [open]);

  const handleJoin = async () => {
    const room = await submit();
    if (!room) return;
    setOpen(false);
    onJoined?.(room);
  };

  const handleChange = (index, e) => {
    const i = Math.min(index, value.length);
    let raw = e.target.value;
    const old = value[i];
    // Caret was placed in a filled box and a second char got typed: keep only the new one.
    if (old && raw.length === 2) {
      const k = raw.indexOf(old);
      raw = k === -1 ? raw.slice(-1) : raw.slice(0, k) + raw.slice(k + 1);
    }
    const chars = clean(raw);
    if (!chars) return; // rejected character; controlled value snaps back
    const tail = chars.length === 1 ? value.slice(i + 1) : '';
    commit(value.slice(0, i) + chars + tail, i + chars.length);
  };

  const handleKeyDown = (i, e) => {
    switch (e.key) {
      case 'Enter':
        e.preventDefault();
        handleJoin();
        break;
      case 'Backspace':
        e.preventDefault();
        if (i < value.length) commit(value.slice(0, i) + value.slice(i + 1), i);
        else if (i > 0) commit(value.slice(0, i - 1), i - 1);
        break;
      case 'Delete':
        e.preventDefault();
        if (i < value.length) commit(value.slice(0, i) + value.slice(i + 1), i);
        break;
      case 'ArrowLeft':
        e.preventDefault();
        focusBox(i - 1);
        break;
      case 'ArrowRight':
        e.preventDefault();
        focusBox(Math.min(i + 1, lenRef.current));
        break;
      default:
    }
  };

  const handlePaste = (i, e) => {
    e.preventDefault();
    const pasted = clean(e.clipboardData?.getData('text'));
    if (!pasted) return;
    const next = (value.slice(0, Math.min(i, value.length)) + pasted).slice(0, KEY_LENGTH);
    commit(next, next.length);
  };

  const handleFocus = (i, e) => {
    // Keep the key contiguous: always land on the first empty box.
    if (i > lenRef.current) {
      focusBox(lenRef.current);
      return;
    }
    setFocused(i);
    e.target.select();
  };

  const boxStyle = (i) => {
    const isFocused = focused === i;
    return {
      height: '42px',
      minWidth: 0,
      padding: 0,
      fontSize: '17px',
      backgroundColor: isLight ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.05)',
      color: theme.otherMessageText,
      border: `1.5px solid ${isFocused ? ringColor : value[i] ? hairlineStrong : hairline}`,
      boxShadow: isFocused ? `0 0 0 3px color-mix(in srgb, ${ringColor} 28%, transparent)` : 'none',
      borderRadius: '10px',
      caretColor: ringColor,
    };
  };

  return (
    <div
      className="mx-2 mb-3 rounded-[14px]"
      style={{
        backgroundColor: isLight ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.04)',
        border: `1px solid ${open ? ringColor : hairline}`,
        transition: `border-color ${ms}ms ease`,
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="join-private-group-panel"
        className="w-full min-h-[44px] px-3 py-2 flex items-center gap-2.5 text-left"
        style={{ background: 'transparent', border: 'none', color: theme.otherMessageText }}
      >
        <div
          className="w-8 h-8 rounded-[9px] flex items-center justify-center flex-shrink-0"
          style={{ backgroundColor: 'rgba(88,101,242,0.20)' }}
        >
          <KeyRound className="w-4 h-4" style={{ color: ringColor }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[15px] font-medium leading-tight">Join a private group</div>
          <div className="text-[13px] leading-tight mt-0.5" style={{ color: mutedText }}>
            {open ? 'Enter the 8-character invite key' : 'Tap to enter your invite key'}
          </div>
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 flex-shrink-0" style={{ color: mutedText }} />
        ) : (
          <ChevronDown className="w-4 h-4 flex-shrink-0" style={{ color: mutedText }} />
        )}
      </button>

      <div
        id="join-private-group-panel"
        aria-hidden={!open}
        style={{
          display: 'grid',
          gridTemplateRows: open ? '1fr' : '0fr',
          visibility: open ? 'visible' : 'hidden',
          transition: `grid-template-rows ${ms}ms ease, visibility 0s linear ${open ? 0 : ms}ms`,
        }}
      >
        <div style={{ overflow: 'hidden', minHeight: 0 }}>
          <div className="px-3 pb-3 pt-1 flex flex-col gap-3">
            <div role="group" aria-label="8-character private group invite key" className="flex gap-1.5">
              {SLOTS.map((i) => (
                <input
                  key={i}
                  ref={(el) => { boxRefs.current[i] = el; }}
                  type="text"
                  value={value[i] || ''}
                  onChange={(e) => handleChange(i, e)}
                  onKeyDown={(e) => handleKeyDown(i, e)}
                  onPaste={(e) => handlePaste(i, e)}
                  onFocus={(e) => handleFocus(i, e)}
                  onBlur={() => setFocused((f) => (f === i ? -1 : f))}
                  aria-label={`Key character ${i + 1} of ${KEY_LENGTH}`}
                  autoComplete="off"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  inputMode="text"
                  className="flex-1 text-center font-medium uppercase outline-none transition-[color,background-color,border-color,opacity,transform]"
                  style={boxStyle(i)}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={handleJoin}
              disabled={joining || !canSubmit}
              className="w-full py-2.5 text-[13.5px] font-medium rounded-[10px] transition-[color,background-color,border-color,opacity,transform] disabled:opacity-40 disabled:cursor-not-allowed"
              style={{ backgroundColor: ringColor, color: theme.onPrimary, border: 'none' }}
            >
              {joining ? 'Joining…' : 'Join group'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default JoinByInviteKeyForm;
