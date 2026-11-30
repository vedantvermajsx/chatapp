import { useEffect, useState } from 'react';
import { X, Mic, Play } from 'lucide-react';
import LoaderMini from '../../common/Loader';
import { formatFileSize } from '../../../utils/media.utils.js';
import { useNeumorphism } from '../../../hooks/useNeumorphism';

const THUMB = 'w-24 h-24 md:w-28 md:h-28';

// One object URL per file, revoked when the file changes / the preview unmounts.
function useObjectUrl(file) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!file) {
      setUrl(null);
      return undefined;
    }
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url;
}

export default function ChatMediaPreview({ selectedFile, isProcessingMedia, onRemoveFile, theme }) {
  const { getShadow } = useNeumorphism();
  const previewUrl = useObjectUrl(selectedFile);

  if (!selectedFile && !isProcessingMedia) return null;

  const isImage = selectedFile?.type?.startsWith('image/');
  const isVideo = selectedFile?.type?.startsWith('video/');
  const isAudio = selectedFile?.type?.startsWith('audio/');

  const box = `${THUMB} rounded-lg flex items-center justify-center overflow-hidden relative flex-shrink-0`;

  return (
    <div className="mb-3 flex items-center gap-3 rounded-xl p-2" style={{
      backgroundColor: theme.background,
      boxShadow: getShadow(theme.isLight, false, 1, 3)
    }}>
      {isProcessingMedia ? (
        <>
          <div className={box} style={{ backgroundColor: theme.otherMessageBubble }}>
            <LoaderMini className="w-8 h-8 animate-spin" style={{ color: theme.otherMessageText }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold" style={{ color: theme.otherMessageText }}>Processing media...</p>
            <p className="text-xs" style={{ color: theme.otherUsernameColor }}>Please wait</p>
          </div>
        </>
      ) : selectedFile ? (
        <>
          {isImage ? (
            <div className={box} style={{ backgroundColor: theme.otherMessageBubble }}>
              {previewUrl && <img src={previewUrl} alt="Selected image" className="w-full h-full object-cover" />}
            </div>
          ) : isVideo ? (
            <div className={box} style={{ backgroundColor: '#000' }}>
              {previewUrl && (
                // #t=0.1 makes browsers paint a real frame as the thumbnail (no playback, no controls).
                <video
                  src={`${previewUrl}#t=0.1`}
                  muted
                  playsInline
                  preload="metadata"
                  controls={false}
                  disablePictureInPicture
                  aria-label="Selected video preview"
                  className="w-full h-full object-cover pointer-events-none"
                />
              )}
              <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
                <div className="bg-black/55 rounded-full p-2">
                  <Play className="w-5 h-5 text-white" fill="currentColor" />
                </div>
              </div>
            </div>
          ) : isAudio ? (
            <div className={box} style={{ backgroundColor: theme.otherMessageBubble }}>
              <Mic className="w-8 h-8" style={{ color: theme.otherMessageText }} />
            </div>
          ) : (
            <div className={box} style={{ backgroundColor: theme.otherMessageBubble }}>
              <svg className="w-8 h-8" style={{ color: theme.otherMessageText }} fill="currentColor" viewBox="0 0 20 20">
                <path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
              </svg>
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold truncate" style={{ color: theme.otherMessageText }}>{selectedFile.name}</p>
            <p className="text-xs" style={{ color: theme.otherUsernameColor }}>{formatFileSize(selectedFile.size)}</p>
          </div>
          <button
            type="button"
            onClick={onRemoveFile}
            aria-label="Remove attachment"
            className="p-1 rounded-full transition self-start"
            style={{ backgroundColor: theme.otherMessageBubble }}
          >
            <X className="w-5 h-5" style={{ color: theme.otherMessageText }} />
          </button>
        </>
      ) : null}
    </div>
  );
}
