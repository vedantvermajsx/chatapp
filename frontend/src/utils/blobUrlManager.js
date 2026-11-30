const urls = new Map();

export const createBlobUrl = (id, blob) => {
  if (!id) return URL.createObjectURL(blob);
  revokeBlobUrls(id);
  const url = URL.createObjectURL(blob);
  urls.set(id, url);
  return url;
};

export const revokeBlobUrls = (id) => {
  if (!id) return;
  const url = urls.get(id);
  if (url) {
    URL.revokeObjectURL(url);
    urls.delete(id);
  }
};

export const revokeAllBlobUrls = () => {
  for (const url of urls.values()) URL.revokeObjectURL(url);
  urls.clear();
};
