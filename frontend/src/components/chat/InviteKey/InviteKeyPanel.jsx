import { useEffect, useState } from 'react';
import { KeyRound, RefreshCw, Copy, Check } from 'lucide-react';
import LoaderMini from '../../common/Loader';
import { useTheme } from '../../../contexts/ThemeContext';
import { useAuth } from '../../../contexts/AuthContext';
import { useInviteKey } from '../../../hooks/useInviteKey';

const pad = (n) => String(n).padStart(2, '0');

function formatRemaining(ms) {
  if (ms === null || ms <= 0) return '00:00';
  const total = Math.floor(ms / 1000);
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

/**
 * Group-settings section for a private group's invite key. Renders nothing for
 * public groups or for members who are not the admin.
 */
const InviteKeyPanel = ({ room }) => {
  const { theme } = useTheme();
  const { user } = useAuth();
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);

  const isRoomAdmin =
    String(room.groupAdmin) === String(user?._id || user?.id) || user?.role === 'admin';
  const enabled = !!room.isPrivate && isRoomAdmin;

  const { status, issuedKey, isGenerating, generate, isLive } = useInviteKey({
    roomId: room._id,
    groupName: room.groupName,
    enabled,
  });

  useEffect(() => {
    if (!issuedKey && !status.active) return undefined;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [issuedKey, status.active]);

  if (!enabled) return null;

  const expiresAt = issuedKey?.expiresAt || status.expiresAt;
  const remaining = expiresAt ? expiresAt - now : null;
  const accent = theme.primary || '#5865f2';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(issuedKey.inviteKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <div>
      <label className="flex items-center gap-1.5 text-sm font-medium mb-2" style={{ color: theme.otherUsernameColor }}>
        <KeyRound className="w-3.5 h-3.5" strokeWidth={1.75} /> Invite key
      </label>

      {issuedKey ? (
        <>
          <div className="flex items-center gap-1.5">
            <code
              className="flex-1 min-w-0 truncate text-[15px] font-medium"
              style={{ color: theme.otherMessageText, letterSpacing: '0.25em' }}
              aria-label="Invite key hidden"
            >
              {'•'.repeat(8)}
            </code>
            <button
              type="button"
              onClick={copy}
              title="Copy invite key"
              aria-label="Copy invite key"
              className="flex-shrink-0 p-1.5 rounded-md transition-[color,background-color,border-color,opacity,transform]"
              style={{ color: copied ? '#23a559' : accent }}
            >
              {copied ? <Check className="w-4 h-4" strokeWidth={1.75} /> : <Copy className="w-4 h-4" strokeWidth={1.75} />}
            </button>
          </div>
          <p className="text-[11px] mt-1 mb-2" style={{ color: theme.otherUsernameColor, opacity: 0.75 }}>
            Valid for {formatRemaining(remaining)}
          </p>
        </>
      ) : (
        <p className="text-[12.5px] mb-2" style={{ color: theme.otherUsernameColor, opacity: 0.8 }}>
          {status.active && status.expiresAt
            ? `Valid for ${formatRemaining(remaining)}`
            : 'No live key'}
        </p>
      )}

      <button
        type="button"
        onClick={generate}
        disabled={isGenerating}
        className="w-full py-2.5 rounded-xl font-medium text-[13.5px] transition-[color,background-color,border-color,opacity,transform] flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        style={{
          backgroundColor: theme.background,
          color: theme.primary || theme.myMessageBubble,
          boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.08)',
        }}
      >
        {isGenerating ? (
          <LoaderMini className="w-4 h-4 animate-spin" />
        ) : (
          <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
        )}
        {isLive ? 'Generate new key' : 'Generate invite key'}
      </button>
    </div>
  );
};

export default InviteKeyPanel;
