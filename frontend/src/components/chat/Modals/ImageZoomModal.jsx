import { useEffect, useRef } from "react";
import { X, Download } from "lucide-react";
import { useDownloads } from "../../../contexts/DownloadsContext";
import { isSafeMediaUrl } from "../../../utils/mediaUrl.js";
import VideoPlayer from "../Message/VideoPlayerFull";

export const ImageZoomModal = ({
  imageUrl,
  media,
  mediaType,
  isOpen,
  onClose,
}) => {
  const { startDownload } = useDownloads();
  const closeRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    // For videos the player takes focus so its keyboard shortcuts (space, arrows, f, m) work at once.
    if (mediaType !== "video") closeRef.current?.focus();
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose, mediaType]);

  if (!isOpen) return null;

  const isVideo = mediaType === "video";

  const rawDisplayUrl = isVideo ? imageUrl : media?.mid || imageUrl;
  const displayUrl = isSafeMediaUrl(rawDisplayUrl) ? rawDisplayUrl : null;

  const handleDownload = (url, label) => {
    if (!url) return;

    const ext = isVideo ? "mp4" : "jpg";
    const filename = `chat-${isVideo ? "video" : "image"}-${label}-${Date.now()}.${ext}`;

    startDownload({
      url,
      filename,
      mediaType: isVideo ? "video" : "image",
      label,
    });
  };

  const handleBackgroundClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const qualities = isVideo
    ? [{ label: "Download", url: imageUrl }]
    : [
      { label: "Low", url: media?.low },
      { label: "Medium", url: media?.mid },
      { label: "HD", url: media?.hd || media?.url || imageUrl },
    ].filter((q) => q.url && isSafeMediaUrl(q.url));

  const hasQualities = qualities.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90"
      onClick={handleBackgroundClick}
      role="dialog"
      aria-modal="true"
      aria-label="Media preview"
    >
      <button
        ref={closeRef}
        onClick={onClose}
        aria-label="Close media preview"
        className="absolute top-3 right-3 z-10 rounded-full bg-black/50 p-1.5 text-white/90 transition-[color,background-color,border-color,opacity,transform] hover:bg-black/70 hover:text-white"
      >
        <X className="h-5 w-5" />
      </button>

      {!displayUrl ? (
        <p className="text-white text-sm">This media link is not from a trusted source.</p>
      ) : isVideo ? (
        <VideoPlayer
          src={displayUrl}
          qualities={media?.qualities}
          autoFocus
          wrapperClassName="max-h-[85vh] max-w-[90vw] shadow-lg"
          className="max-h-[85vh] max-w-[90vw]"
        />
      ) : (
        <img
          src={displayUrl}
          alt="Zoomed"
          className="max-h-[92vh] max-w-[98vw] rounded-xl object-contain shadow-lg"
        />
      )}

      <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2">
        {hasQualities ? (
          qualities.map(({ label, url }) => (
            <button
              key={label}
              onClick={() => handleDownload(url, label.toLowerCase())}
              className="flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1.5 text-xs font-medium text-white/90 transition-[color,background-color,border-color,opacity,transform] hover:bg-black/75 hover:text-white"
            >
              <Download className="h-3.5 w-3.5" />
              {label}
            </button>
          ))
        ) : (
          <button
            onClick={() => handleDownload(imageUrl, "original")}
            className="flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1.5 text-xs font-medium text-white/90 transition-[color,background-color,border-color,opacity,transform] hover:bg-black/75 hover:text-white"
          >
            <Download className="h-3.5 w-3.5" />
            Download
          </button>
        )}
      </div>
    </div>
  );
};