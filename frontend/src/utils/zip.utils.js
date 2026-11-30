import { MAX_GENERIC_FILE_MB } from './constants.js';

const pad = (n) => String(n).padStart(2, '0');

function archiveName(files) {
  if (files.length === 1) {
    const base = files[0].name.replace(/\.[^./\\]+$/, '') || 'file';
    return `${base}.zip`;
  }
  const d = new Date();
  return `files-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.zip`;
}

function uniqueEntryName(name, used) {
  const safe = name.replace(/[\\/]/g, '_') || 'file';
  if (!used.has(safe)) {
    used.add(safe);
    return safe;
  }
  const dot = safe.lastIndexOf('.');
  const stem = dot > 0 ? safe.slice(0, dot) : safe;
  const ext = dot > 0 ? safe.slice(dot) : '';
  let n = 1;
  while (used.has(`${stem} (${n})${ext}`)) n += 1;
  const next = `${stem} (${n})${ext}`;
  used.add(next);
  return next;
}

/**
 * Bundles files into a single .zip File. jszip is loaded on demand so it only costs
 * bandwidth the first time someone attaches a document.
 * Throws an Error with a user-facing message if the result is over the upload limit.
 */
export async function zipFiles(files, onProgress) {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const used = new Set();
  files.forEach((file) => zip.file(uniqueEntryName(file.name, used), file));

  const blob = await zip.generateAsync(
    { type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 }, streamFiles: true },
    (meta) => onProgress?.(Math.round(meta.percent))
  );

  const limit = MAX_GENERIC_FILE_MB * 1024 * 1024;
  if (blob.size > limit) {
    throw new Error(`The zip is ${(blob.size / 1024 / 1024).toFixed(1)}MB - the limit is ${MAX_GENERIC_FILE_MB}MB`);
  }
  return new File([blob], archiveName(files), { type: 'application/zip', lastModified: Date.now() });
}
