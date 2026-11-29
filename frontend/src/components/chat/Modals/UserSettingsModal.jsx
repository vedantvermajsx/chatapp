import { useState, useRef, useEffect } from 'react';
import { X, Camera } from 'lucide-react';
import LoaderMini from '../../common/Loader';
import { toast } from 'sonner';
import userService from '../../../services/user.service';
import messageService from '../../../services/message.service';
import Avatar from '../../common/Avatar';
import { useTheme } from '../../../contexts/ThemeContext';
import authService from '../../../services/auth.service';
import BlockedUsersList from './BlockedUsersList';
import ImageCropModal from './ImageCropModal';
import { useNotifications } from '../../../hooks/useNotifications';

const UserSettingsModal = ({ user, onClose, onUpdateSuccess }) => {
  const { theme } = useTheme();
  const isGuest = user.role === 'guest';
  const isLight = theme.background === '#e6e6e6' || theme.background === '#e0f7fa' || theme.background === '#fff3e0' || theme.background === '#e8f5e9' || theme.background === '#f3e5f5' || theme.background === '#fce4ec';
  const [username, setUsername] = useState(user.username || '');
  const [bio, setBio] = useState(user.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(user.avatar || '');
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState(null);
  const [cropFile, setCropFile] = useState(null);
  const fileInputRef = useRef(null);
  const requestRef = useRef(0);

  // Save is only enabled when username, bio or picture differ from what's stored.
  // Username is compared the way the backend stores it (trimmed + lowercased).
  const hasChanges =
    username.trim().toLowerCase() !== (user.username || '').trim().toLowerCase() ||
    bio.trim() !== (user.bio || '').trim() ||
    avatarUrl !== (user.avatar || '');

  const { enabled: notifOn, busy: notifBusy, enable: enableNotifications, disable: disableNotifications } = useNotifications();

  const toggleNotifications = async () => {
    if (notifOn) {
      await disableNotifications();
      return;
    }
    const res = await enableNotifications();
    if (!res.ok) toast.error('Could not enable notifications. Allow them in your browser settings.');
  };

  const toggleStyle = {
    backgroundColor: theme.background,
    boxShadow: isLight
      ? 'inset 1px 1px 2px rgba(0,0,0,0.1), inset -1px -1px 2px rgba(255,255,255,0.8)'
      : 'inset 1px 1px 2px rgba(0,0,0,0.4), inset -1px -2px 2px rgba(255,255,255,0.05)'
  };

  const renderToggle = (label, hint, on, onClick, isBusy) => (
    <button
      type="button"
      onClick={onClick}
      disabled={isBusy}
      className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl transition-all disabled:opacity-60"
      style={toggleStyle}
    >
      <span className="text-left">
        <span className="block text-sm font-semibold" style={{ color: theme.otherMessageText }}>{label}</span>
        <span className="block text-xs opacity-70" style={{ color: theme.otherUsernameColor }}>{hint}</span>
      </span>
      {isBusy ? (
        <LoaderMini className="w-5 h-5 animate-spin" />
      ) : (
        <span className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${on ? 'bg-green-500' : 'bg-gray-400'}`}>
          <span className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${on ? 'translate-x-5' : 'translate-x-0.5'}`} />
        </span>
      )}
    </button>
  );

  useEffect(() => {
    const trimmed = username.trim();

    if (trimmed === user.username) {
      setUsernameStatus(null);
      return;
    }

    if (trimmed.length < 2) {
      setUsernameStatus('invalid');
      return;
    }

    setUsernameStatus('checking');


    const requestId = ++requestRef.current;

    const timeout = setTimeout(async () => {
      try {
        const res = await authService.checkUsername(trimmed);

        if (requestId !== requestRef.current) return;
        setUsernameStatus(res.isTaken ? 'taken' : 'available');
      } catch (err) {
        if (requestId !== requestRef.current) return;
        setUsernameStatus('error');
      }
    }, 500);

    return () => clearTimeout(timeout);
  }, [username, user.username]);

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
      setAvatarUrl(result.url);
      toast.success('Image uploaded successfully');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to upload image');
    } finally {
      setIsUploading(false);
    }
  };


  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!hasChanges) return;
    setIsSaving(true);
    try {
      const updatedData = { username: username.trim(), bio: bio.trim(), avatar: avatarUrl };
      const res = await userService.updateProfile(updatedData);
      toast.success('Profile updated successfully');
      onUpdateSuccess(res.user);
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update profile');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div role="dialog" aria-modal="true" className="glass-strong pop-in relative rounded-2xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh]">
        <div className="p-6 border-b flex items-center justify-between" style={{ borderColor: isLight ? '#cbd5e0' : '#4a5568' }}>
          <h2 className="text-xl font-bold" style={{ color: theme.otherMessageText }}>{isGuest ? 'Notifications' : 'Profile Settings'}</h2>
          <button onClick={onClose} className="p-2 rounded-full transition-all" style={{
            backgroundColor: theme.background,
            boxShadow: isLight
              ? '0px 1px 1px rgba(0,0,0,0.1), -1px -1px 1px rgba(255,255,255,0.8)'
              : '0px 1px 1px rgba(0,0,0,0.4), -1px -1px 1px rgba(255,255,255,0.05)'
          }}>
            <X className="w-5 h-5" style={{ color: theme.otherUsernameColor }} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto custom-scrollbar">
          <form id="profile-form" onSubmit={handleSubmit} className="space-y-6">
            {!isGuest && (
              <>
                <div className="flex flex-col items-center gap-4">
                  <div className="relative">
                    <Avatar url={avatarUrl} name={username} gender={user.gender} size={24} className="w-24 h-24 text-3xl" style={{
                      boxShadow: isLight
                        ? 'inset 1px 1px 3px rgba(0,0,0,0.1), inset -1px -1px 3px rgba(255,255,255,0.8)'
                        : 'inset 1px 1px 3px rgba(0,0,0,0.4), inset -1px -1px 3px rgba(255,255,255,0.05)'
                    }} />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                      className="absolute bottom-0 right-0 p-2 rounded-full transition-all border"
                      style={{
                        backgroundColor: theme.background,
                        boxShadow: isLight
                          ? '2px 2px 4px rgba(0,0,0,0.1), -2px -2px 4px rgba(255,255,255,0.8)'
                          : '2px 2px 4px rgba(0,0,0,0.4), -2px -2px 4px rgba(255,255,255,0.05)',
                        borderColor: isLight ? '#e2e8f0' : '#4a5568'
                      }}
                      title="Upload picture"
                    >
                      {isUploading ? <LoaderMini className="w-4 h-4 animate-spin" style={{ color: theme.otherUsernameColor }} /> : <Camera className="w-4 h-4" style={{ color: theme.otherUsernameColor }} />}
                    </button>
                    <input type="file" ref={fileInputRef} onChange={handleFileSelect} accept="image/*" className="hidden" />
                {cropFile && (
                  <ImageCropModal
                    file={cropFile}
                    shape="round"
                    title="Adjust profile picture"
                    onCancel={() => setCropFile(null)}
                    onConfirm={handleCropConfirm}
                  />
                )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-bold mb-2" style={{ color: theme.otherUsernameColor }}>Username</label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full px-4 py-3 border-none rounded-xl  transition-all"
                    style={{
                      backgroundColor: theme.background,
                      color: theme.otherMessageText,
                      boxShadow: isLight
                        ? 'inset 1px 1px 2px rgba(0,0,0,0.1), inset -1px -1px 2px rgba(255,255,255,0.8)'
                        : 'inset 1px 1px 2px rgba(0,0,0,0.4), inset -1px -2px 2px rgba(255,255,255,0.05)'
                    }}
                    required
                  />
                  {usernameStatus === 'checking' && <p className="text-sm text-blue-500 mt-2 flex items-center font-semibold"><LoaderMini className="w-4 h-4 mr-1 animate-spin" /> Checking availability...</p>}
                  {usernameStatus === 'available' && <p className="text-sm text-green-500 mt-2 font-semibold">✓ Username is available</p>}
                  {usernameStatus === 'taken' && <p className="text-sm text-red-500 mt-2 font-semibold">✗ Username is already taken</p>}
                  {usernameStatus === 'invalid' && <p className="text-sm text-red-500 mt-2 font-semibold">Username must be at least 2 characters</p>}
                </div>

                <div>
                  <label className="block text-sm font-bold mb-2" style={{ color: theme.otherUsernameColor }}>Bio</label>
                  <textarea
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    rows={3}
                    className="w-full px-4 py-3 border-none rounded-xl transition-all resize-none"
                    style={{
                      backgroundColor: theme.background,
                      color: theme.otherMessageText,
                      boxShadow: isLight
                        ? 'inset 1px 1px 2px rgba(0,0,0,0.1), inset -1px -1px 2px rgba(255,255,255,0.8)'
                        : 'inset 1px 1px 2px rgba(0,0,0,0.4), inset -1px -2px 2px rgba(255,255,255,0.05)'
                    }}
                    placeholder="Tell us about yourself..."
                  />
                </div>
              </>
            )}

            <div className="space-y-3">
              {renderToggle('Push notifications', notifOn ? 'On: you get alerts for new messages' : 'Off: no alerts', notifOn, toggleNotifications, notifBusy)}
            </div>

            <BlockedUsersList
              load={() => userService.getBlockedUsers()}
              onUnblock={(id) => userService.unblockUser(id)}
            />

          </form>
        </div>

        {!isGuest && (
          <div className="p-6 border-t" style={{ borderColor: isLight ? '#cbd5e0' : '#4a5568' }}>
            <button
              type="submit"
              form="profile-form"
              disabled={isSaving || isUploading || !hasChanges}
              className="w-full py-4 font-bold rounded-2xl transition-all flex justify-center items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              style={{
                backgroundColor: theme.background,
                color: theme.primary || theme.myMessageBubble,
                boxShadow: isLight
                  ? 'inset 1px 1px 2px rgba(0,0,0,0.1), inset -1px -1px 2px rgba(255,255,255,0.8)'
                  : 'inset 1px 1px 2px rgba(0,0,0,0.4), inset -1px -2px 2px rgba(255,255,255,0.05)'

              }}
            >
              {isSaving ? <LoaderMini className="w-5 h-5 animate-spin" /> : 'Save Changes'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default UserSettingsModal;
