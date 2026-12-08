const multer = require("multer");

const maxImages = 5;
const maxImageBytes = 3 * 1024 * 1024;

const imageExtensions = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
]);

const uploader = multer({
  storage: multer.memoryStorage(),
  limits: {
    // Busboy rejects a file as soon as it reaches this limit.
    fileSize: maxImageBytes + 1,
    files: maxImages,
  },
  fileFilter(req, file, callback) {
    if (!imageExtensions.has(file.mimetype)) {
      const error = new Error("Only JPEG, PNG, and WebP images are allowed.");
      error.status = 400;
      return callback(error);
    }

    callback(null, true);
  },
});

const parseImages = uploader.array("images", maxImages);

function upload(req, res, next) {
  parseImages(req, res, (error) => {
    if (error?.code === "LIMIT_FILE_SIZE") {
      return res.status(413).send("Each vehicle image must be 3 MB or smaller.");
    }
    if (error?.code === "LIMIT_FILE_COUNT") {
      return res.status(400).send("Upload at most five vehicle images.");
    }
    if (error?.code === "LIMIT_UNEXPECTED_FILE") {
      return res.status(400).send("Send up to five photos in the images field.");
    }
    if (error?.status === 400) {
      return res.status(400).send(error.message);
    }
    next(error);
  });
}

async function uploadVehiclePhoto(file) {
  const { put } = await import("@vercel/blob");

  return put(`vehicles/photo${imageExtensions.get(file.mimetype)}`, file.buffer, {
    access: "public",
    addRandomSuffix: true,
    contentType: file.mimetype,
  });
}

module.exports = { upload, uploadVehiclePhoto };
