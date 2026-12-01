import { useState } from 'react';
import { ChevronDown, ChevronUp, KeyRound } from 'lucide-react';
import { useTheme } from '../../../contexts/ThemeContext';
import { useJoinByInviteKey } from '../../../hooks/useJoinByInviteKey';

/**
 * Collapsible "join with an 8-character key" control. Navigation after a
 * successful join is the caller's decision, so it only reports the room back.
 */
const JoinByInviteKeyForm = ({ onJoined, accent }) => {
  const { theme } = useTheme();
  const [open, setOpen] = useState(false);
  const { value, setValue, joining, submit, canSubmit } = useJoinByInviteKey();

  const handleJoin = async () => {
    const room = await submit();
    if (!room) return;
    setOpen(false);
    onJoined?.(room);
  };

  return (
    <>
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full mt-2 py-1.5 px-2 rounded-md flex items-center gap-2 transition-colors"
        style={{
          backgroundColor: 'transparent',
          color: theme.isLight ? '#4e5058' : '#949ba4',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.backgroundColor = theme.isLight
            ? 'rgba(78,80,88,0.10)'
            : 'rgba(79,84,92,0.24)';
          e.currentTarget.style.color = theme.isLight ? '#060607' : '#f2f3f5';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = 'transparent';
          e.currentTarget.style.color = theme.isLight ? '#4e5058' : '#949ba4';
        }}
      >
        <div
          className="w-5 h-5 rounded flex items-center justify-center flex-shrink-0"
          style={{ backgroundColor: 'rgba(88,101,242,0.20)' }}
        >
          <KeyRound className="w-3 h-3" style={{ color: accent }} />
        </div>
        <span className="text-[15px] font-semibold leading-tight">
          Join private group
        </span>
        {open
          ? <ChevronUp className="w-4 h-4 ml-auto" />
          : <ChevronDown className="w-4 h-4 ml-auto" />
        }
      </button>

      {open && (
        <div className="mt-2 flex items-center gap-1.5">
          <input
            type="text"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleJoin(); }}
            placeholder="8-char key"
            aria-label="Private group invite key"
            maxLength={8}
            autoComplete="off"
            spellCheck={false}
            className="min-w-0 flex-1 px-2.5 py-2 text-[13.5px] font-semibold uppercase outline-none transition-colors"
            style={{
              backgroundColor: theme.isLight ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.05)',
              color: theme.otherMessageText,
              border: `1.5px solid ${theme.isLight ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.08)'}`,
              borderRadius: '10px',
              letterSpacing: '0.12em',
            }}
          />
          <button
            onClick={handleJoin}
            disabled={joining || !canSubmit}
            className="px-3 py-2 text-[13px] font-semibold rounded-[10px] transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ backgroundColor: accent, color: theme.onPrimary, border: 'none' }}
          >
            {joining ? '…' : 'Join'}
          </button>
        </div>
      )}
    </>
  );
};

export default JoinByInviteKeyForm;
