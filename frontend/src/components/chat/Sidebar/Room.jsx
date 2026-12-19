import { memo } from 'react';
import { LockKeyhole, MessageSquareOff } from 'lucide-react';
import Avatar from '../../common/Avatar';
import { useTheme } from '../../../contexts/ThemeContext';

const Room = memo(function Room({ room, currentRoom, handleJoinRoom, unread = 0 }) {
    const { theme } = useTheme();
    const isActive = currentRoom?._id === room._id;
    const accent = theme.primary || theme.myMessageBubble || '#5865f2';

    return (
        <div
            role="button"
            tabIndex={0}
            aria-current={isActive ? 'true' : undefined}
            aria-label={`${room.groupName}${room.isPrivate ? ', private' : ''}${room.readOnly ? ', read-only' : ''}${unread > 0 ? `, ${unread} unread` : ''}${room.isDeleted ? ', deleted' : ''}`}
            onClick={() => handleJoinRoom(room._id, room)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleJoinRoom(room._id, room); } }}
            className={`group relative mx-1 my-0.5 cursor-pointer transition-[color,background-color,border-color,opacity,transform]`}
            style={room.isDeleted ? { opacity: 0.45 } : undefined}
        >
            <div
                className={`absolute left-0 top-1/2 -translate-y-1/2 w-1 rounded-r-full transition-[color,background-color,border-color,opacity,transform] duration-150`}
                style={{
                    height: '0px',
                    backgroundColor: isActive ? theme.otherMessageText : 'transparent',
                }}
            />
            <div
                className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl ml-1 transition-[color,background-color,border-color,opacity,transform] duration-150`}
                style={{
                    backgroundColor: isActive
                        ? 'color-mix(in srgb, var(--g-accent) 22%, transparent)'
                        : 'transparent',
                    boxShadow: isActive ? 'inset 0 1px 0 var(--glass-rim)' : 'none',
                }}
                onMouseEnter={(e) => {
                    if (!isActive) {
                        e.currentTarget.style.backgroundColor = theme.isLight
                            ? 'rgba(78,80,88,0.10)'
                            : 'rgba(79,84,92,0.24)';
                    }
                }}
                onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = isActive
                        ? 'color-mix(in srgb, var(--g-accent) 22%, transparent)'
                        : 'transparent';
                }}
            >
                <div className="flex-shrink-0">
                    <Avatar url={room.groupPic} name={room.groupName} size={8} mdSize={8} isGroup />
                </div>
                <div className="flex-1 min-w-0">
                    <h3
                        className="flex items-center gap-1.5 font-medium text-[15px] leading-tight"
                        style={{
                            color: isActive
                                ? theme.otherMessageText
                                : unread > 0
                                    ? theme.otherMessageText
                                    : theme.muted,
                        }}
                    >
                        <span className="truncate min-w-0">{room.groupName}</span>
                        {(room.isPrivate || room.readOnly) && (
                            <span className="flex items-center gap-1 flex-shrink-0" aria-hidden="true">
                                {room.isPrivate && (
                                    <LockKeyhole
                                        className="w-3 h-3"
                                        strokeWidth={1.75}
                                        style={{ color: accent }}
                                    />
                                )}
                                {room.readOnly && (
                                    <MessageSquareOff
                                        className="w-3 h-3"
                                        strokeWidth={1.75}
                                        style={{ color: theme.muted }}
                                    />
                                )}
                            </span>
                        )}
                    </h3>
                    <p
                        className="text-[13px] truncate leading-tight mt-0.5"
                        style={{
                            color: unread > 0
                                ? theme.otherMessageText
                                : theme.muted,
                            fontWeight: unread > 0 ? 600 : 400,
                        }}
                    >
                        {unread > 0
                            ? `${unread} new ${unread === 1 ? 'message' : 'messages'}`
                            : room.isDeleted
                                ? 'Deleted'
                                : (room.memberCount ? `${room.memberCount} members` : '')
                        }
                    </p>
                </div>
                {unread > 0 && (
                    <div className="flex-shrink-0 flex items-center justify-center">
                        <span
                            className="min-w-[18px] h-[18px] px-1.5 rounded-full flex items-center justify-center text-[11px] font-medium"
                            style={{ backgroundColor: '#d92d31', color: '#ffffff' }}
                        >
                            {unread > 99 ? '99+' : unread}
                        </span>
                    </div>
                )}
            </div>
        </div>
    );
});

export default Room;