import { useState } from 'react';
import { Hash, AlignLeft, LockKeyhole, MessageSquareOff } from 'lucide-react';
import { useTheme } from '../../../contexts/ThemeContext';

const CreateRoomForm = ({
  newRoomName,
  setNewRoomName,
  newRoomDesc,
  setNewRoomDesc,
  isPrivate,
  setIsPrivate,
  readOnly,
  setReadOnly,
  createRoom
}) => {
  const { theme } = useTheme();
  const [nameFocused, setNameFocused] = useState(false);
  const [descFocused, setDescFocused] = useState(false);

  const accent = theme.primary || '#5865f2';
  const isLight = theme.isLight;

  const inputBase = {
    backgroundColor: isLight ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.05)',
    color: theme.otherMessageText,
    border: `1.5px solid ${isLight ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.08)'}`,
    borderRadius: '10px',
    padding: '9px 12px 9px 36px',
    width: '100%',
    fontSize: '13.5px',
    outline: 'none',
    transition: 'border-color 0.18s, background-color 0.18s',
  };

  const inputFocused = {
    ...inputBase,
    borderColor: accent,
    backgroundColor: isLight ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)',
  };

  const iconColor = isLight ? '#8a8f98' : '#6d727c';
  const iconFocused = accent;

  return (
    <div className="flex flex-col gap-3 mt-3">
      {/* Room Name */}
      <div className="relative">
        <Hash
          className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none transition-[color,background-color,border-color,opacity,transform] duration-150"
          style={{ color: nameFocused ? iconFocused : iconColor }}
        />
        <input
          id="create-room-name"
          name="roomName"
          type="text"
          placeholder="Room name"
          value={newRoomName}
          onChange={(e) => setNewRoomName(e.target.value)}
          style={nameFocused ? inputFocused : inputBase}
          onFocus={() => setNameFocused(true)}
          onBlur={() => setNameFocused(false)}
          required
        />
      </div>

      {/* Description */}
      <div className="relative">
        <AlignLeft
          className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none transition-[color,background-color,border-color,opacity,transform] duration-150"
          style={{ color: descFocused ? iconFocused : iconColor }}
        />
        <input
          id="create-room-desc"
          name="description"
          type="text"
          placeholder="Short description (optional)"
          value={newRoomDesc}
          onChange={(e) => setNewRoomDesc(e.target.value)}
          style={descFocused ? inputFocused : inputBase}
          onFocus={() => setDescFocused(true)}
          onBlur={() => setDescFocused(false)}
        />
      </div>

      {/* Private group */}
      <button
        type="button"
        onClick={() => setIsPrivate?.((v) => !v)}
        aria-pressed={!!isPrivate}
        className="w-full flex items-center gap-2.5 px-3 py-2.5 text-left transition-[color,background-color,border-color,opacity,transform] duration-150"
        style={{
          backgroundColor: isPrivate
            ? (isLight ? 'rgba(88,101,242,0.10)' : 'rgba(88,101,242,0.18)')
            : (isLight ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.05)'),
          border: `1.5px solid ${isPrivate ? accent : (isLight ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.08)')}`,
          borderRadius: '10px',
        }}
      >
        <LockKeyhole
          className="w-3.5 h-3.5 flex-shrink-0"
          strokeWidth={1.75}
          style={{ color: isPrivate ? accent : iconColor }}
        />
        <span className="flex-1 min-w-0 text-[13.5px] font-medium leading-tight" style={{ color: theme.otherMessageText }}>
          Private group
        </span>
        <span
          className="flex-shrink-0 relative inline-block transition-[color,background-color,border-color,opacity,transform] duration-150"
          style={{
            width: '32px',
            height: '18px',
            borderRadius: '999px',
            backgroundColor: isPrivate ? accent : (isLight ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.18)'),
          }}
        >
          <span
            className="absolute top-1/2 -translate-y-1/2 transition-[color,background-color,border-color,opacity,transform] duration-150"
            style={{
              left: isPrivate ? '16px' : '2px',
              width: '14px',
              height: '14px',
              borderRadius: '50%',
              backgroundColor: isPrivate ? theme.onPrimary : (isLight ? '#ffffff' : '#c7c9cc'),
            }}
          />
        </span>
      </button>

      {/* Read-only group: only the admin can post */}
      <button
        type="button"
        onClick={() => setReadOnly?.((v) => !v)}
        aria-pressed={!!readOnly}
        aria-label="Read-only group"
        className="w-full flex items-center gap-2.5 px-3 py-2.5 text-left transition-[color,background-color,border-color,opacity,transform] duration-150"
        style={{
          backgroundColor: readOnly
            ? (isLight ? 'rgba(88,101,242,0.10)' : 'rgba(88,101,242,0.18)')
            : (isLight ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.05)'),
          border: `1.5px solid ${readOnly ? accent : (isLight ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.08)')}`,
          borderRadius: '10px',
        }}
      >
        <MessageSquareOff
          className="w-3.5 h-3.5 flex-shrink-0"
          strokeWidth={1.75}
          style={{ color: readOnly ? accent : iconColor }}
        />
        <span className="flex-1 min-w-0 text-[13.5px] font-medium leading-tight" style={{ color: theme.otherMessageText }}>
          Read-only group
          <span className="block text-[11px] font-normal opacity-70">Only you can send messages</span>
        </span>
        <span
          className="flex-shrink-0 relative inline-block transition-[color,background-color,border-color,opacity,transform] duration-150"
          style={{
            width: '32px',
            height: '18px',
            borderRadius: '999px',
            backgroundColor: readOnly ? accent : (isLight ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.18)'),
          }}
        >
          <span
            className="absolute top-1/2 -translate-y-1/2 transition-[color,background-color,border-color,opacity,transform] duration-150"
            style={{
              left: readOnly ? '16px' : '2px',
              width: '14px',
              height: '14px',
              borderRadius: '50%',
              backgroundColor: readOnly ? theme.onPrimary : (isLight ? '#ffffff' : '#c7c9cc'),
            }}
          />
        </span>
      </button>

      {/* Submit */}
      <button
        type="button"
        onClick={createRoom}
        disabled={!newRoomName.trim()}
        className="w-full flex items-center justify-center gap-2 py-2 rounded-[10px] text-[13.5px] font-medium transition-[color,background-color,border-color,opacity,transform] duration-150 disabled:opacity-40 disabled:cursor-not-allowed"
        style={{
          backgroundColor: accent,
          color: theme.onPrimary,
          border: 'none',
        }}
        onMouseEnter={(e) => {
          if (newRoomName.trim()) {
            e.currentTarget.style.filter = 'brightness(1.12)';
            e.currentTarget.style.transform = 'translateY(-1px)';
          }
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.filter = '';
          e.currentTarget.style.transform = '';
        }}
        onMouseDown={(e) => {
          if (newRoomName.trim()) {
            e.currentTarget.style.transform = 'translateY(0px)';
          }
        }}
      >
        {isPrivate ? 'Create Private Room' : 'Create Room'}
      </button>
    </div>
  );
};

export default CreateRoomForm;
