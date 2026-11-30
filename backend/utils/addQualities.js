const VIDEO_EXT = /\.(mp4|mov|avi|webm|mkv)$/i;

// Video renditions sent to clients. "hd" is always the original upload.
const VIDEO_HEIGHTS = [144, 360, 480, 720];

function buildVideoQualities(url) {
  const qualities = {};
  for (const height of VIDEO_HEIGHTS) {
    // c_limit never upscales; forcing .mp4 keeps every rendition browser-playable.
    qualities[`${height}p`] = url
      .replace('/upload/', `/upload/c_limit,h_${height},q_auto/`)
      .replace(VIDEO_EXT, '.mp4');
  }
  qualities.hd = url;
  return qualities;
}

export function _addQualities(data){
  if(!data.url || data.type === 'gif' || data.type === 'file'){
    return data;
  }
  data.thumbnail=data.url.replace("/upload", "/upload/fl_lossy,q_20,w_200").replace(/\.(mp4|mov|avi|webm|mkv)$/i, '.avif');
  data.low=data.url.replace("/upload", "/upload/fl_lossy,q_40").replace(/\.(mp4|mov|avi|webm|mkv)$/i, '.avif');
  data.mid=data.url.replace("/upload", "/upload/fl_lossy,q_60").replace(/\.(mp4|mov|avi|webm|mkv)$/i, '.avif');
  data.hd=data.url.replace("/upload", "/upload/fl_lossy,q_100").replace(/\.(mp4|mov|avi|webm|mkv)$/i, '.avif');

  if (data.type === 'video') {
    data.qualities = buildVideoQualities(data.url);
  }

  return data;
}