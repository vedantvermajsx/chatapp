import { useState } from 'react';
import { Play } from 'lucide-react';
import LoaderMini from '../../common/Loader';
import AudioPlayer from './AudioPlayer';
import VideoPlayer from './VideoPlayer';
import ProgressLoader from './ProgressLoader';
import { cancelUpload } from '../../../services/uploadCancel.js';
import { isSafeMediaUrl } from '../../../utils/mediaUrl.js';

function MediaContent({ msg, isOwn, theme }) {
  const [showMedia, setShowMedia] = useState(false);
  const [mediaLoaded, setMediaLoaded] = useState(false);

  const media = msg.media;
  const isPending = !!media?.isPending;
  const mediaUrl = isSafeMediaUrl(media?.url, { allowBlob: isPending }) ? media.url : null;
  const rawThumbnail = media?.thumbnail || media?.low || media?.url;
  const thumbnailUrl = isSafeMediaUrl(rawThumbnail, { allowBlob: isPending }) ? rawThumbnail : mediaUrl;

  const shouldAutoRender = !!thumbnailUrl && (media?.type === 'image' || media?.type === 'gif');
  const isGif = typeof media?.url === 'string' && media.url.toLowerCase().endsWith('.gif');

  const openZoom = (type) => {
    if (!mediaUrl) return;
    window.dispatchEvent(new CustomEvent('openImageZoom', {
      detail: { url: mediaUrl, media, ...(type ? { type } : {}) },
    }));
  };

  const imageBlock = (isVideoThumb = false) => (
    <div
      className={`relative flex justify-center rounded-xl max-h-[230px] md:max-h-[307px] overflow-hidden ${!mediaLoaded ? 'min-h-[180px] md:min-h-[240px] min-w-[220px] md:min-w-[280px] w-full animate-pulse' : ''}`}
      style={{
        backgroundColor: theme.isLight ? '#e5e7eb' : '#374151',
        boxShadow: theme.isLight ? 'inset 0 2px 4px rgba(0,0,0,0.06)' : 'inset 0 2px 4px rgba(0,0,0,0.3)',
      }}
    >
      {!mediaLoaded && (
        <div className="absolute inset-0 flex items-center justify-center">
          <LoaderMini className="w-6 h-6 md:w-8 md:h-8 animate-spin" style={{ color: theme.isLight ? '#9ca3af' : '#6b7280' }} />
        </div>
      )}
      {isGif && !mediaLoaded && (
        <img
          src={thumbnailUrl}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 object-contain w-full h-full filter blur-[4px] opacity-50"
        />
      )}
      <button
        type="button"
        className="w-full h-full flex items-center justify-center"
        aria-label={isVideoThumb ? 'Open video' : 'View image full size'}
        onClick={() => openZoom(isVideoThumb ? 'video' : undefined)}
      >
        <img
          src={thumbnailUrl}
          alt={isVideoThumb ? `Video thumbnail from ${msg.username || 'a user'}` : `Image shared by ${msg.username || 'a user'}`}
          className={`object-contain w-full max-h-[230px] md:max-h-[307px] hover:opacity-90 transition ${!mediaLoaded ? 'opacity-0 absolute inset-0' : 'block rounded-xl opacity-100'}`}
          loading="lazy"
          onLoad={() => setMediaLoaded(true)}
        />
      </button>
    </div>
  );

  return (
    <div className="mt-1 relative">
      {isPending && (
        <ProgressLoader progress={msg.uploadProgress || 0} onCancel={() => cancelUpload(msg.id || msg._id)} />
      )}

      {shouldAutoRender && imageBlock()}

      {media?.type === 'video' && !showMedia && thumbnailUrl && (
        <button type="button" className="relative block cursor-pointer w-full overflow-hidden rounded-xl bg-black min-w-[220px] md:min-w-[280px]" onClick={() => setShowMedia(true)}>
          <img
            src={thumbnailUrl}
            alt={`Video thumbnail from ${msg.username || 'a user'}`}
            className="max-h-[230px] md:max-h-[307px] w-full object-contain"
          />
          <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
            <div className="bg-black/60 rounded-full p-3">
              <Play className="w-8 h-8 text-white" />
            </div>
          </div>
        </button>
      )}

      {media?.type === 'video' && showMedia && mediaUrl && (
        <VideoPlayer
          src={mediaUrl}
          qualities={isPending ? null : media?.qualities}
          preferredQuality="360p"
          wrapperClassName="w-full min-w-[220px] md:min-w-[280px] rounded-xl"
          className="max-h-[230px] md:max-h-[307px] w-full"
          onDoubleClick={() => openZoom('video')}
        />
      )}

      {media?.type === 'audio' && mediaUrl && (
        <AudioPlayer src={mediaUrl} isOwn={isOwn} theme={theme} />
      )}

      {!shouldAutoRender && !showMedia && media?.type !== 'video' && media?.type !== 'audio' && mediaUrl && (
        <button
          type="button"
          onClick={() => setShowMedia(true)}
          className="flex items-center gap-2 px-3 py-1.5 md:px-4 md:py-2 rounded-lg hover:opacity-80 transition text-sm"
          style={{
            backgroundColor: theme.primary || theme.myMessageBubble,
            color: theme.onPrimary || theme.myMessageText,
          }}
        >
          Load Media
        </button>
      )}

      {!shouldAutoRender && showMedia && media?.type !== 'video' && media?.type !== 'audio' && thumbnailUrl && (
        imageBlock()
      )}

      {media?.url && !mediaUrl && (
        <p className="text-xs italic opacity-70">Media from an untrusted source was blocked.</p>
      )}
    </div>
  );
}

export default MediaContent;
