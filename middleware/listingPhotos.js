const { randomUUID } = require("node:crypto");

const maxImages = 5;
const maxImageBytes = 3 * 1024 * 1024;
const extensions = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

function photoPathname(dealerId, contentType, directory) {
  return `${directory}/${dealerId}/${randomUUID()}.${extensions.get(contentType)}`;
}

async function authorizePhoto(dealerId, contentType, directory = "vehicle-listings") {
  const { generateClientTokenFromReadWriteToken } = await import("@vercel/blob/client");
  const pathname = photoPathname(dealerId, contentType, directory);
  const token = await generateClientTokenFromReadWriteToken({
    pathname,
    allowedContentTypes: [contentType],
    maximumSizeInBytes: maxImageBytes,
    validUntil: Date.now() + 5 * 60 * 1000,
    addRandomSuffix: false,
    allowOverwrite: false,
  });
  return { pathname, token };
}

async function uploadListingPhoto(dealerId, file, directory = "vehicle-listings") {
  const { put } = await import("@vercel/blob");
  return put(photoPathname(dealerId, file.mimetype, directory), file.buffer, {
    access: "public",
    addRandomSuffix: false,
    contentType: file.mimetype,
  });
}

async function verifyPhotos(dealerId, pathnames, directory = "vehicle-listings") {
  const prefix = `${directory}/${dealerId}/`;
  if (pathnames.some((pathname) =>
    !pathname.startsWith(prefix) ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.(jpg|png|webp)$/.test(pathname.slice(prefix.length))
  )) {
    return null;
  }

  const { head, BlobNotFoundError } = await import("@vercel/blob");
  try {
    const photos = await Promise.all(pathnames.map((pathname) => head(pathname)));
    const valid = photos.every((photo, index) =>
      photo.pathname === pathnames[index] &&
      photo.size > 0 && photo.size <= maxImageBytes &&
      pathnames[index].endsWith(`.${extensions.get(photo.contentType)}`)
    );
    return valid ? photos.map((photo) => photo.url) : null;
  } catch (error) {
    if (error instanceof BlobNotFoundError) return null;
    throw error;
  }
}

module.exports = { maxImages, maxImageBytes, extensions, authorizePhoto, uploadListingPhoto, verifyPhotos };
