import { useState } from 'react';
import { Play, FileText, Download } from 'lucide-react';
import LoaderMini from '../../common/Loader';
import AudioPlayer from './AudioPlayer';
import VideoPlayer from './VideoPlayer';
import ProgressLoader from './ProgressLoader';
import { cancelUpload } from '../../../services/uploadCancel.js';
import { isSafeMediaUrl } from '../../../utils/mediaUrl.js';
import { formatFileSize, getFileExtension } from '../../../utils/media.utils.js';
import { useDownloads } from '../../../contexts/DownloadsContext';

function MediaContent({ msg, isOwn, theme }) {
  const [showMedia, setShowMedia] = useState(false);
  const [mediaLoaded, setMediaLoaded] = useState(false);
  const { startDownload } = useDownloads();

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
      className={`relative rounded-xl overflow-hidden w-[300px] h-[300px] max-w-full ${!mediaLoaded ? 'animate-pulse' : ''}`}
      style={{
        backgroundColor: theme.isLight ? '#e5e7eb' : '#374151',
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
          className="absolute inset-0 object-cover w-full h-full filter blur-[4px] opacity-50"
        />
      )}
      <button
        type="button"
        className="absolute inset-0 w-full h-full"
        aria-label={isVideoThumb ? 'Open video' : 'View image full size'}
        onClick={() => openZoom(isVideoThumb ? 'video' : undefined)}
      >
        <img
          src={thumbnailUrl}
          alt={isVideoThumb ? `Video thumbnail from ${msg.username || 'a user'}` : `Image shared by ${msg.username || 'a user'}`}
          className={`w-full h-full object-cover hover:opacity-90 transition ${!mediaLoaded ? 'opacity-0' : 'opacity-100'}`}
          loading="lazy"
          onLoad={() => setMediaLoaded(true)}
        />
      </button>
    </div>
  );

  // Uploadcare serves a file as a download (Content-Disposition: attachment) when "-/inline/no/"
  // sits between the file id and the file name:  https://<host>/<uuid>/-/inline/no/<name>
  const downloadUrl = (() => {
    if (!mediaUrl || isPending) return mediaUrl;
    try {
      const u = new URL(mediaUrl);
      const [uuid, ...rest] = u.pathname.split('/').filter(Boolean);
      if (!uuid || rest[0] === '-') return mediaUrl;
      u.pathname = `/${uuid}/-/inline/no/${rest.join('/')}`;
      return u.toString();
    } catch {
      return mediaUrl;
    }
  })();

  if (media?.type === 'file') {
    const name = media.name || 'File';
    const ext = getFileExtension(name).toUpperCase().slice(0, 5);
    const fg = isOwn ? (theme.myMessageText || theme.onPrimary) : theme.otherMessageText;
    const card = (
      <>
        <div className="relative flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center" style={{ backgroundColor: 'rgba(128,128,128,0.25)' }}>
          <FileText className="w-5 h-5" style={{ color: fg }} aria-hidden="true" />
          {ext && <span className="absolute -bottom-1 -right-1 text-[8px] font-bold px-1 rounded bg-black/70 text-white">{ext}</span>}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium truncate" style={{ color: fg }}>{name}</p>
          <p className="text-xs opacity-70" style={{ color: fg }}>{formatFileSize(media.size || 0)}</p>
        </div>
        {!isPending && mediaUrl && <Download className={`w-4 h-4 flex-shrink-0 opacity-80`} style={{ color: fg }} aria-hidden="true" />}
      </>
    );
    return (
      <div className="mt-1 relative min-w-[220px] max-w-[320px]">
        {isPending && (
          <ProgressLoader progress={msg.uploadProgress || 0} onCancel={() => cancelUpload(msg.id || msg._id)} />
        )}
        {!isPending && mediaUrl ? (
          <button
            type="button"
            onClick={() => startDownload({
              url: mediaUrl,
              fallbackUrl: downloadUrl,
              filename: name,
              mediaType: 'file',
              label: 'file',
            })}
            className="w-full text-left flex items-center gap-3 p-2 rounded-xl hover:opacity-80 transition cursor-pointer"
            style={{ backgroundColor: 'rgba(128,128,128,0.15)' }}
            aria-label={`Download ${name}`}
          >
            {card}
          </button>
        ) : (
          <div className="flex items-center gap-3 p-2 rounded-xl" style={{ backgroundColor: 'rgba(128,128,128,0.15)' }}>{card}</div>
        )}
        {media?.url && !mediaUrl && !isPending && (
          <p className="text-xs italic opacity-70">File from an untrusted source was blocked.</p>
        )}
      </div>
    );
  }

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
