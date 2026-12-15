const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const AppError = require('../utils/AppError');

const UPLOAD_DIR = path.join(__dirname, '../../uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const ALLOWED = {
  '.pdf': ['application/pdf'],
  '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  '.txt': ['text/plain'],
  '.md': ['text/markdown', 'text/plain', 'application/octet-stream'],
  '.csv': ['text/csv', 'application/vnd.ms-excel', 'text/plain'],
  '.png': ['image/png'],
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.webp': ['image/webp'],
};
const MAX_BYTES = (Number(process.env.MAX_FILE_MB) || 10) * 1024 * 1024;

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
});

const fileFilter = (_req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (!ALLOWED[ext] || !ALLOWED[ext].includes(file.mimetype)) {
    return cb(new AppError(`Unsupported file type. Allowed: ${Object.keys(ALLOWED).join(', ')}`, 415));
  }
  cb(null, true);
};

const upload = multer({ storage, fileFilter, limits: { fileSize: MAX_BYTES, files: 1 } });

const SIGNATURES = { '.pdf': '25504446', '.docx': '504b0304', '.png': '89504e47', '.jpg': 'ffd8ff', '.jpeg': 'ffd8ff', '.webp': '52494646' };
async function verifySignature(file) {
  const ext = path.extname(file.originalname).toLowerCase();
  const sig = SIGNATURES[ext];
  if (!sig) return;
  const fh = await fsp.open(file.path, 'r');
  const buf = Buffer.alloc(4);
  await fh.read(buf, 0, 4, 0);
  await fh.close();
  if (!buf.toString('hex').startsWith(sig)) throw new AppError('File content does not match its extension', 415);
}

const single = (req, res, next) =>
  upload.single('file')(req, res, async (err) => {
    if (err) return next(err);
    if (!req.file) return next(new AppError('No file uploaded. Attach a file in the "file" field.', 400));
    try {
      if (req.file.size === 0) throw new AppError('The file is empty', 400);
      await verifySignature(req.file);
      next();
    } catch (e) {
      await fsp.unlink(req.file.path).catch(() => {});
      next(e);
    }
  });
module.exports = { single, UPLOAD_DIR, ALLOWED, MAX_BYTES };