import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');

const ALLOWED_MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    // Never trust the client-supplied filename/extension - regenerate both
    // from a random id and the validated mimetype to avoid path traversal
    // or disguised-extension attacks.
    const ext = ALLOWED_MIME_TO_EXT[file.mimetype];
    cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`);
  },
});

function fileFilter(req, file, cb) {
  if (!ALLOWED_MIME_TO_EXT[file.mimetype]) {
    cb(new Error('Only JPEG, PNG, or WEBP images are allowed'));
    return;
  }
  cb(null, true);
}

export const uploadImage = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
});

// Wraps multer's single-file upload so file-too-large / wrong-mimetype
// rejections come back as a normal 400 JSON error instead of falling
// through to the generic 500 handler.
export function handleImageUpload(req, res, next) {
  uploadImage.single('image')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Upload failed' });
    }
    return next();
  });
}

export default { uploadImage, handleImageUpload, UPLOADS_DIR };
