import { useEffect, useState } from 'react';
import { KeyRound, Copy, Check, X } from 'lucide-react';
import { useTheme } from '../../../contexts/ThemeContext';

const pad = (n) => String(n).padStart(2, '0');

function formatRemaining(ms) {
  if (ms <= 0) return 'expired';
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}h ${pad(m)}m` : `${pad(m)}:${pad(s)}`;
}

/**
 * Shows the single 30-minute key that unlocks a private group. The key is only
 * ever held in this component's state; the server keeps just a one-way hash.
 */
const InviteKeyCard = ({ groupName, inviteKey, expiresAt, onDismiss }) => {
  const { theme } = useTheme();
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const remaining = expiresAt ? expiresAt - now : null;
  const expired = remaining !== null && remaining <= 0;
  const accent = theme.primary || '#5865f2';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(inviteKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable — the key is on screen anyway */
    }
  };

  return (
    <div
      className="relative rounded-[10px] px-3 py-2.5"
      style={{
        border: `1.5px solid ${expired ? (theme.isLight ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.08)') : accent}`,
        backgroundColor: theme.isLight ? 'rgba(88,101,242,0.07)' : 'rgba(88,101,242,0.14)',
      }}
    >
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss invite key"
        className="absolute top-1.5 right-1.5 p-1 rounded transition-opacity hover:opacity-100"
        style={{ opacity: 0.55, color: theme.otherMessageText }}
      >
        <X className="w-3 h-3" />
      </button>

      <div className="flex items-center gap-1.5 pr-5" style={{ color: accent }}>
        <KeyRound className="w-3 h-3" />
        <span className="text-[11px] font-medium">
          {expired ? 'Invite key expired' : 'Private group invite key'}
        </span>
      </div>

      <p className="text-[11px] mt-1 truncate" style={{ color: theme.otherMessageText, opacity: 0.7 }}>
        {groupName || ' '}
      </p>

      <div className="flex items-center gap-1.5 mt-2">
        <code
          className="flex-1 min-w-0 text-center font-medium py-1.5 rounded-md truncate"
          style={{
            backgroundColor: theme.isLight ? 'rgba(255,255,255,0.75)' : 'rgba(0,0,0,0.30)',
            color: theme.otherMessageText,
            fontSize: '16px',
            letterSpacing: '0.28em',
            textIndent: '0.28em',
          }}
        >
          {inviteKey}
        </code>
        <button
          type="button"
          onClick={copy}
          title="Copy invite key"
          className="flex-shrink-0 p-2 rounded-md transition-[color,background-color,border-color,opacity,transform]"
          style={{
            backgroundColor: copied ? '#23a559' : accent,
            color: '#ffffff',
          }}
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      </div>

      <p className="text-[10.5px] mt-1.5" style={{ color: theme.otherMessageText, opacity: 0.65 }}>
        {expired
          ? 'This key can no longer be used. Generate a new one.'
          : `Valid for another ${formatRemaining(remaining)} — the server keeps only its hash, never the key itself.`}
      </p>
    </div>
  );
};

export default InviteKeyCard;
