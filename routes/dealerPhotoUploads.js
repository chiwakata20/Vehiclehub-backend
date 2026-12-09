const express = require("express");
const auth = require("../middleware/auth");
const dealer = require("../middleware/dealer");
const { maxImages, maxImageBytes, extensions, authorizePhoto, uploadListingPhoto } = require("../middleware/listingPhotos");
const { parseSinglePhoto } = require("../middleware/vehicleUploads");

module.exports = function dealerPhotoUploads(directory) {
  const router = express.Router();

  router.post("/photos", auth, dealer, (req, res, next) => {
    parseSinglePhoto(req, res, (error) => {
      if (error?.code === "LIMIT_FILE_SIZE") {
        return res.status(413).send("Each vehicle image must be 3 MB or smaller.");
      }
      if (error?.code === "LIMIT_UNEXPECTED_FILE" || error?.code === "LIMIT_FILE_COUNT") {
        return res.status(400).send("Send one photo in the image field per request.");
      }
      if (error?.status === 400) return res.status(400).send(error.message);
      next(error);
    });
  }, async (req, res) => {
    if (!req.file?.size) {
      return res.status(400).send("Send a non-empty photo in the image field.");
    }
    const { pathname } = await uploadListingPhoto(req.dealerId, req.file, directory);
    res.status(201).set("Cache-Control", "no-store").send({ pathname });
  });

  router.post("/photo-tokens", auth, dealer, async (req, res) => {
    const photos = req.body?.photos;
    if (!Array.isArray(photos) || photos.length < 1 || photos.length > maxImages) {
      return res.status(400).send("Choose one to five vehicle photos.");
    }
    if (photos.some((photo) => !extensions.has(photo?.contentType))) {
      return res.status(400).send("Choose JPEG, PNG, or WebP photos.");
    }
    if (photos.some((photo) => !Number.isInteger(photo.size) || photo.size < 1 || photo.size > maxImageBytes)) {
      return res.status(400).send("Each photo must be 3 MB or smaller and cannot be empty.");
    }

    const uploads = await Promise.all(
      photos.map((photo) => authorizePhoto(req.dealerId, photo.contentType, directory))
    );
    res.set("Cache-Control", "no-store").send(uploads);
  });

  return router;
};
