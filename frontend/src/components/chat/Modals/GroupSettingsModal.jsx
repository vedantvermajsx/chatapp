import { useState, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { X, Camera, MessageSquareOff } from 'lucide-react';
import LoaderMini from '../../common/Loader';
import { toast } from '../../../lib/toast';
import roomService from '../../../services/room.service';
import messageService from '../../../services/message.service';
import Avatar from '../../common/Avatar';
import { useTheme } from '../../../contexts/ThemeContext';
import BlockedUsersList from './BlockedUsersList';
import ImageCropModal from './ImageCropModal';
import InviteKeyPanel from '../InviteKey/InviteKeyPanel';

const GroupSettingsModal = ({ room, onClose, onUpdateSuccess }) => {
  const { theme } = useTheme();
  const isLight = theme.background === '#e6e6e6' || theme.background === '#e0f7fa' || theme.background === '#fff3e0' || theme.background === '#e8f5e9' || theme.background === '#f3e5f5' || theme.background === '#fce4ec';
  const [groupName, setGroupName] = useState(room.groupName || '');
  const [groupDescription, setGroupDescription] = useState(room.groupDescription || '');
  const [groupPic, setGroupPic] = useState(room.groupPic || '');
  const [readOnly, setReadOnly] = useState(!!room.readOnly);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [cropFile, setCropFile] = useState(null);
  const fileInputRef = useRef(null);

  const hasChanges = useMemo(() => {
    return (
      groupName.trim() !== (room.groupName || '').trim() ||
      groupDescription.trim() !== (room.groupDescription || '').trim() ||
      groupPic.trim() !== (room.groupPic || '').trim() ||
      readOnly !== !!room.readOnly
    );
  }, [groupName, groupDescription, groupPic, readOnly, room.groupName, room.groupDescription, room.groupPic, room.readOnly]);

  // Step 1: validate the picked file, then let the user crop / rotate it.
  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    e.target.value = ''; // allow picking the same file again
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      toast.error('Image size must be less than 8MB');
      return;
    }

    setCropFile(file);
  };

  // Step 2: upload the cropped result.
  const handleCropConfirm = async (croppedFile) => {
    setCropFile(null);
    setIsUploading(true);

    try {
      const result = await messageService.uploadFile(croppedFile, 'avatar');
      setGroupPic(result.url);
      toast.success('Image uploaded successfully');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to upload image');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const updatedData = { groupName: groupName.trim(), groupDescription: groupDescription.trim(), groupPic, readOnly };
      const updatedRoom = await roomService.updateRoom(room._id, updatedData);
      toast.success('Group updated successfully');
      onUpdateSuccess(updatedRoom.room);
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update group');
    } finally {
      setIsSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 glass-scrim"
        onClick={onClose}
      />

      <div role="dialog" aria-modal="true" className="glass-strong pop-in relative rounded-2xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh]">
        <div className="p-6 border-b flex items-center justify-between" style={{ borderColor: isLight ? '#cbd5e0' : '#4a5568' }}>
          <h2 className="text-xl font-medium" style={{ color: theme.otherMessageText }}>Group Settings</h2>
          <button onClick={onClose} className="p-2 rounded-full transition-[color,background-color,border-color,opacity,transform]" style={{
            backgroundColor: theme.background,
            boxShadow: isLight ? '0 1px 2px rgba(0,0,0,0.06)' : '0 1px 2px rgba(0,0,0,0.28)'
          }}>
            <X className="w-5 h-5" style={{ color: theme.otherUsernameColor }} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto custom-scrollbar">
          <form id="group-form" onSubmit={handleSubmit} className="space-y-6">
            <div className="flex flex-col items-center gap-4">
              <div className="relative">
                <Avatar url={groupPic} name={groupName} size={24} className="w-24 h-24 text-3xl" style={{
                  boxShadow: 'none'
                }} isGroup />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  className="absolute bottom-0 right-0 p-2 rounded-full transition-[color,background-color,border-color,opacity,transform] border"
                  style={{
                    backgroundColor: theme.background,
                    boxShadow: isLight ? '0 1px 2px rgba(0,0,0,0.06)' : '0 1px 2px rgba(0,0,0,0.28)',
                    borderColor: isLight ? '#e2e8f0' : '#4a5568'
                  }}
                  title="Upload group picture"
                >
                  {isUploading ? <LoaderMini className="w-4 h-4 animate-spin" style={{ color: theme.otherUsernameColor }} /> : <Camera className="w-4 h-4" style={{ color: theme.otherUsernameColor }} />}
                </button>
                <input type="file" ref={fileInputRef} onChange={handleFileSelect} accept="image/*" className="hidden" />
                {cropFile && (
                  <ImageCropModal
                    file={cropFile}
                    shape="round"
                    title="Adjust group picture"
                    onCancel={() => setCropFile(null)}
                    onConfirm={handleCropConfirm}
                  />
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2" style={{ color: theme.otherUsernameColor }}>Group Name</label>
              <input
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                className="w-full px-4 py-3 border-none rounded-xl transition-[color,background-color,border-color,opacity,transform]"
                style={{
                  backgroundColor: theme.background,
                  color: theme.otherMessageText,
                  boxShadow: isLight ? 'inset 0 0 0 1px rgba(0,0,0,0.06)' : 'inset 0 0 0 1px rgba(255,255,255,0.08)'
                }}
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2" style={{ color: theme.otherUsernameColor }}>Description</label>
              <textarea
                value={groupDescription}
                onChange={(e) => setGroupDescription(e.target.value)}
                rows={3}
                className="w-full px-4 py-3 border-none rounded-xl transition-[color,background-color,border-color,opacity,transform] resize-none"
                style={{
                  backgroundColor: theme.background,
                  color: theme.otherMessageText,
                  boxShadow: isLight ? 'inset 0 0 0 1px rgba(0,0,0,0.06)' : 'inset 0 0 0 1px rgba(255,255,255,0.08)'
                }}
                placeholder="Group description..."
                required
              />
            </div>

            <button
              type="button"
              onClick={() => setReadOnly((v) => !v)}
              aria-pressed={readOnly}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-[color,background-color,border-color,opacity,transform] text-left"
              style={{
                backgroundColor: theme.background,
                boxShadow: isLight ? 'inset 0 0 0 1px rgba(0,0,0,0.06)' : 'inset 0 0 0 1px rgba(255,255,255,0.08)',
              }}
            >
              <MessageSquareOff className="w-4 h-4 flex-shrink-0" strokeWidth={1.75} style={{ color: readOnly ? (theme.primary || theme.myMessageBubble) : theme.otherUsernameColor }} />
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-medium" style={{ color: theme.otherUsernameColor }}>Read-only room</span>
                <span className="block text-xs opacity-70" style={{ color: theme.otherUsernameColor }}>
                  Members can read but only you can post
                </span>
              </span>
              <span
                className="relative inline-block flex-shrink-0 transition-[color,background-color,border-color,opacity,transform] duration-150"
                style={{
                  width: '32px',
                  height: '18px',
                  borderRadius: '999px',
                  backgroundColor: readOnly ? (theme.primary || theme.myMessageBubble) : (isLight ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.18)'),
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

            <BlockedUsersList
              label="Blocked from messaging"
              load={() => roomService.getRoomBlockedUsers(room._id)}
              onUnblock={(id) => roomService.unblockRoomUser(room._id, id)}
            />

            <InviteKeyPanel room={room} />

          </form>
        </div>

        <div className="p-6 border-t" style={{ borderColor: isLight ? '#cbd5e0' : '#4a5568' }}>
          <button
            type="submit"
            form="group-form"
            disabled={isSaving || isUploading || !hasChanges}
            className="w-full py-4 font-medium rounded-2xl transition-[color,background-color,border-color,opacity,transform] flex justify-center items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            style={{
              backgroundColor: theme.background,
              color: theme.primary || theme.myMessageBubble,
              boxShadow: isLight ? 'inset 0 0 0 1px rgba(0,0,0,0.06)' : 'inset 0 0 0 1px rgba(255,255,255,0.08)'
            }}
          >
            {isSaving ? (
              <LoaderMini className="w-5 h-5 animate-spin" />
            ) : (
              "Save Changes"
            )}
          </button>
        </div>
      </div>
    </div>, document.body
  );
};

export default GroupSettingsModal;