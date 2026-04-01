import multer from "multer";
import path from "path";
import fs from "fs";

const TMP_DIR = path.resolve(process.cwd(), "uploads", "tmp");
if (!fs.existsSync(TMP_DIR)) fs.mkdirSync(TMP_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, TMP_DIR),
  filename: (_req, file, cb) => {
    const safe = `${Date.now()}_${file.originalname}`.replaceAll(" ", "_");
    cb(null, safe);
  },
});

export const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB each
    files: 10,
  },
});