import { KeyRound, RefreshCw } from 'lucide-react';
import LoaderMini from '../../common/Loader';
import { useTheme } from '../../../contexts/ThemeContext';
import { useAuth } from '../../../contexts/AuthContext';
import { useInviteKey } from '../../../hooks/useInviteKey';
import InviteKeyCard from './InviteKeyCard';

/**
 * Group-settings section for a private group's invite key. Renders nothing for
 * public groups or for members who are not the admin.
 */
const InviteKeyPanel = ({ room }) => {
  const { theme } = useTheme();
  const { user } = useAuth();

  const isRoomAdmin =
    String(room.groupAdmin) === String(user?._id || user?.id) || user?.role === 'admin';
  const enabled = !!room.isPrivate && isRoomAdmin;

  const { status, issuedKey, isGenerating, generate, dismiss, isLive } = useInviteKey({
    roomId: room._id,
    groupName: room.groupName,
    enabled,
  });

  if (!enabled) return null;

  return (
    <div>
      <label className="flex items-center gap-1.5 text-sm font-bold mb-2" style={{ color: theme.otherUsernameColor }}>
        <KeyRound className="w-3.5 h-3.5" /> Invite key
      </label>

      {issuedKey ? (
        <InviteKeyCard
          groupName={null}
          inviteKey={issuedKey.inviteKey}
          expiresAt={issuedKey.expiresAt}
          onDismiss={dismiss}
        />
      ) : (
        <p className="text-[12.5px] mb-2" style={{ color: theme.otherUsernameColor, opacity: 0.8 }}>
          {status.active && status.expiresAt
            ? `A key is live until ${new Date(status.expiresAt).toLocaleTimeString()}.`
            : 'No live key — nobody can join this group right now.'}
        </p>
      )}

      <button
        type="button"
        onClick={generate}
        disabled={isGenerating}
        className="w-full py-2.5 rounded-xl font-bold text-[13.5px] transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        style={{
          backgroundColor: theme.background,
          color: theme.primary || theme.myMessageBubble,
          boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.08)',
        }}
      >
        {isGenerating ? (
          <LoaderMini className="w-4 h-4 animate-spin" />
        ) : (
          <RefreshCw className="w-3.5 h-3.5" />
        )}
        {isLive ? 'Generate new key' : 'Generate invite key'}
      </button>

      <p className="text-[11px] mt-1.5" style={{ color: theme.otherUsernameColor, opacity: 0.65 }}>
        Shown to you once and kept in this browser until it expires. The server stores only a hash and cannot recover it.
      </p>
    </div>
  );
};

export default InviteKeyPanel;
