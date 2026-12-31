import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { checkRateLimit, sendRateLimitExceeded } from '@/lib/rate-limit';
import { asyncHandler, requireAuth } from '@/middleware/auth';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIME_TO_EXT: Record<string, 'jpg' | 'png' | 'webp'> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

function matchesImageMagicBytes(
  buffer: Buffer,
  expectedExt: 'jpg' | 'png' | 'webp'
): boolean {
  if (buffer.length < 12) return false;

  if (expectedExt === 'jpg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (expectedExt === 'png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (expectedExt === 'webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
  },
});

const uploadMiddleware = upload.fields([
  { name: 'file', maxCount: 1 },
  { name: 'image', maxCount: 1 },
]);

export function getUploadsDir(): string {
  return path.resolve(__dirname, '..', '..', 'uploads');
}

const handleUpload = asyncHandler(async (req, res) => {
  const user = req.authUser!;
  const rl = checkRateLimit(`uploads:${user.id}`, 30, 15 * 60 * 1000);
  if (!rl.allowed) {
    sendRateLimitExceeded(res, rl.retryAfterSeconds);
    return;
  }

  const filesMap = req.files as Record<string, Express.Multer.File[]> | undefined;
  const uploadedFile = filesMap?.file?.[0] ?? filesMap?.image?.[0];

  if (!uploadedFile) {
    res.status(400).json({ error: 'No image file provided', code: 'MISSING_FILE' });
    return;
  }

  if (uploadedFile.size === 0 || uploadedFile.buffer.length === 0) {
    res.status(400).json({ error: 'Uploaded file is empty', code: 'EMPTY_FILE' });
    return;
  }

  if (uploadedFile.size > MAX_FILE_SIZE_BYTES) {
    res.status(400).json({
      error: 'Image size must not exceed 5 MB',
      code: 'FILE_TOO_LARGE',
    });
    return;
  }

  const ext = ALLOWED_MIME_TO_EXT[uploadedFile.mimetype.toLowerCase()];
  if (!ext) {
    res.status(400).json({
      error: 'Unsupported image format. Allowed formats: JPEG, PNG, WebP.',
      code: 'INVALID_MIME_TYPE',
    });
    return;
  }

  if (!matchesImageMagicBytes(uploadedFile.buffer, ext)) {
    res.status(400).json({
      error: 'File content does not match the declared image format.',
      code: 'INVALID_IMAGE_CONTENT',
    });
    return;
  }

  const safeFilename = path.basename(`${crypto.randomUUID()}.${ext}`);
  const uploadDir = getUploadsDir();
  await fs.mkdir(uploadDir, { recursive: true });
  await fs.writeFile(path.join(uploadDir, safeFilename), uploadedFile.buffer);

  res.status(201).json({ image_url: `/uploads/${safeFilename}` });
});

const router = Router();

router.post('/', requireAuth, uploadMiddleware, handleUpload);
router.post('/sighting-image', requireAuth, uploadMiddleware, handleUpload);

export default router;
