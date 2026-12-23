const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const multer = require("multer");

const httpError = require("../utils/httpError");

const MB = 1024 * 1024;
const MAX_FILES = 5;
const MAX_SIZE = { image: 5 * MB, video: 50 * MB };

// Not inside /uploads, which anyone can open without logging in
const directory = () =>
  process.env.PRIVATE_UPLOAD_DIR ||
  path.join(__dirname, "..", "..", "private-uploads", "defects");

const filePath = (fileName) => path.join(directory(), path.basename(fileName));

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, callback) =>
      fs.mkdir(directory(), { recursive: true }, (error) => callback(error, directory())),
    filename: (req, file, callback) =>
      callback(null, crypto.randomBytes(20).toString("hex")),
  }),
  limits: { fileSize: MAX_SIZE.video, files: 1 },
}).single("file");

const receiveFile = (req, res, next) =>
  upload(req, res, (error) => {
    if (error?.code === "LIMIT_FILE_SIZE") {
      return next(httpError(400, "Videos can be up to 50 MB and images up to 5 MB"));
    }
    if (error) return next(httpError(400, error.message));
    if (!req.file) return next(httpError(400, "Choose a file"));
    return next();
  });

// Read the real type from the file contents, because names can be changed
const detectType = (bytes) => {
  const ascii = (start, end) => bytes.toString("latin1", start, end);

  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "image/png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  if (bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return "video/webm";

  if (ascii(4, 8) === "ftyp") {
    const brand = ascii(8, 12);
    if (brand === "qt  ") return "video/quicktime";
    // HEIC and AVIF photos share this container but are not videos
    if (/^(isom|iso\d|mp4\d|avc1|M4V |MSNV|dash|3gp|mmp4)/.test(brand)) return "video/mp4";
  }

  return null;
};

const inspectFile = async (file) => {
  const handle = await fs.promises.open(file.path, "r");
  const bytes = Buffer.alloc(16);

  try {
    await handle.read(bytes, 0, 16, 0);
  } finally {
    await handle.close();
  }

  const mimeType = detectType(bytes);

  if (!mimeType) {
    throw httpError(400, "Use a JPG, PNG or WebP image, or an MP4, WebM or MOV video");
  }

  const kind = mimeType.split("/")[0];

  if (file.size > MAX_SIZE[kind]) {
    throw httpError(400, "Images can be up to 5 MB");
  }

  return { mimeType, kind };
};

module.exports = { MAX_FILES, directory, filePath, receiveFile, inspectFile };
