const express = require("express");
const router = express.Router();

const { SparePart, validate } = require("../models/sparePart");
const { isObjectIdOrHexString } = require("mongoose");
const auth = require("../middleware/auth");
const admin = require("../middleware/admin");
const dealer = require("../middleware/dealer");
const { Category } = require("../models/category");
const { verifyPhotos } = require("../middleware/listingPhotos");
const dealerPhotoUploads = require("./dealerPhotoUploads");
const { updateSparePartStatus } = require("./updateVehicleListingStatus");

const photoDirectory = "spare-parts";
router.use(dealerPhotoUploads(photoDirectory));


// GET all spare parts
router.get("/", async (req, res) => {
  const filter = req.query.status === "approved" ? { status: "approved" } : {};
  const spareParts = await SparePart.find(filter)
    .populate("dealer_id", "name email role")
    .populate("category_id", "name")
    .sort("-created_at");

  res.send(spareParts);
});



router.get("/mine", auth, dealer, async (req, res) => {
  const parts = await SparePart.find({ dealer_id: req.dealerId })
    .populate("category_id", "name")
    .sort("-created_at");
  res.set("Cache-Control", "private, no-store").send(parts);
});


// GET single spare part by ID
router.get("/:id", async (req, res) => {
  if (!isObjectIdOrHexString(req.params.id)) return res.sendStatus(404);
  const sparePart = await SparePart.findById(req.params.id)
    .populate("dealer_id", "name email role")
    .populate("category_id", "name");

  if (!sparePart) {
    return res.status(404).send("Spare part with the given ID was not found.");
  }

  res.send(sparePart);
});



async function saveSparePart(req, res) {
  if (!req.is("application/json")) {
    return res.status(415).send("Send spare part details and photo references as JSON.");
  }
  const { error, value } = validate(req.body ?? {});
  if (error) return res.status(400).send(error.details[0].message);

  const { dealer_id, images, created_at, status, ...data } = value;
  if (dealer_id && dealer_id.toLowerCase() !== req.dealerId) {
    return res.status(403).send("You can only save spare parts for your own account.");
  }

  const isUpdate = req.method === "PUT";
  if (isUpdate && !isObjectIdOrHexString(req.params.id)) {
    return res.status(404).send("Spare part with the given ID was not found.");
  }
  if (!isUpdate && !images) {
    return res.status(400).send("Please upload at least one spare part image.");
  }
  if (!await Category.exists({ _id: data.category_id })) {
    return res.status(400).send("Invalid category ID.");
  }
  if (images) {
    data.images = await verifyPhotos(req.dealerId, images, photoDirectory);
    if (!data.images) return res.status(400).send("Every photo must be uploaded by your dealer account.");
  }

  data.status = isUpdate && status === "sold" ? "sold" : "pending";
  const sparePart = isUpdate
    ? await SparePart.findOneAndUpdate({ _id: req.params.id, dealer_id: req.dealerId }, data, {
        returnDocument: "after", runValidators: true,
      })
    : await SparePart.create({ ...data, dealer_id: req.dealerId });
  if (!sparePart) return res.status(404).send("Spare part with the given ID was not found.");
  res.status(isUpdate ? 200 : 201).send(sparePart);
}

router.post("/", auth, dealer, saveSparePart);
router.put("/:id", auth, dealer, saveSparePart);
router.patch("/:id/status", auth, admin, updateSparePartStatus);

// DELETE spare part
router.delete("/:id", async (req, res) => {
  const sparePart = await SparePart.findByIdAndDelete(req.params.id);

  if (!sparePart) {
    return res.status(404).send("Spare part with the given ID was not found.");
  }

  res.send(sparePart);
});


module.exports = router;
