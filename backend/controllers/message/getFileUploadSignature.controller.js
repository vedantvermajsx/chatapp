import {
  createUploadSignature, BLOCKED_FILE_EXTENSIONS, MAX_FILE_BYTES, cleanFileName, getExtension,
} from '../../utils/uploadcare.utils.js';

/** GET /api/messages/file-upload-signature?name=&size=  — signed, short-lived token for a direct Uploadcare upload. */
export async function getFileUploadSignature(req, res) {
  try {
    const { name = '', size } = req.query;
    const safeName = cleanFileName(name);
    const ext = getExtension(safeName);

    if (BLOCKED_FILE_EXTENSIONS.has(ext)) {
      return res.status(400).json({ message: `".${ext}" files are not allowed for security reasons` });
    }
    if (size !== undefined && Number(size) > MAX_FILE_BYTES) {
      return res.status(413).json({ message: `File size exceeds the ${MAX_FILE_BYTES / 1024 / 1024}MB limit` });
    }

    res.json({ ...createUploadSignature(), name: safeName, max_size: MAX_FILE_BYTES });
  } catch (err) {
    console.error('getFileUploadSignature error:', err.message);
    res.status(500).json({ message: err.message || 'Failed to generate signature' });
  }
}
