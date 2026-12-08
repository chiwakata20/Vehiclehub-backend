const express = require("express");
const router = express.Router();

const { Vehicle, validate } = require("../models/vehicle");
const { Category } = require("../models/category");
const { isObjectIdOrHexString } = require("mongoose");
const auth = require("../middleware/auth");
const dealer = require("../middleware/dealer");
const { upload, uploadVehiclePhoto } = require("../middleware/vehicleUploads");

router.get("/", async (req, res) => {
  const vehicles = await Vehicle.find().sort("brand");
  res.send(vehicles);
});

router.get("/:id", async (req, res) => {
  const vehicle = await Vehicle.findById(req.params.id);
  if (!vehicle) {
    return res.status(404).send("Vehicle with the given ID was not found.");
  }
  res.send(vehicle);
});

async function saveVehicle(req, res) {
  const { error, value } = validate(req.body);
  if (error) {
    return res.status(400).send(error.details[0].message);
  }

  const { categoryId, images: submittedImages, ...vehicleData } = value;
  const category = await Category.findById(categoryId);
  if (!category) {
    return res.status(400).send("Invalid category.");
  }

  const isUpdate = req.method === "PUT";
  const ownedVehicle = { _id: req.params.id, dealer_id: req.dealerId };
  if (isUpdate && (!isObjectIdOrHexString(req.params.id) || !await Vehicle.exists(ownedVehicle))) {
    return res.status(404).send("Vehicle with the given ID was not found.");
  }
  const files = req.files ?? [];
  if (!isUpdate && files.length === 0) {
    return res.status(400).send("Please upload at least one vehicle image.");
  }

  const imageUrls = [];
  try {
    for (const file of files) {
      const blob = await uploadVehiclePhoto(file);
      imageUrls.push(blob.url);
    }

    vehicleData.category = { _id: category._id, name: category.name };
    if (imageUrls.length > 0) {
      vehicleData.images = imageUrls;
    }

    const vehicle = isUpdate
      ? await Vehicle.findOneAndUpdate(ownedVehicle, vehicleData, {
          returnDocument: "after",
        })
      : await Vehicle.create({ ...vehicleData, dealer_id: req.dealerId });

    if (!vehicle) {
      await cleanUpPhotos(imageUrls);
      return res.status(404).send("Vehicle with the given ID was not found.");
    }

    return res.status(isUpdate ? 200 : 201).send(vehicle);
  } catch (error) {
    await cleanUpPhotos(imageUrls);
    throw error;
  }
}

async function cleanUpPhotos(imageUrls) {
  if (imageUrls.length === 0) return;

  try {
    const { del } = await import("@vercel/blob");
    await del(imageUrls);
  } catch (error) {
    console.error("Failed to clean up vehicle photos:", error);
  }
}

router.post("/", auth, dealer, upload, saveVehicle);
router.put("/:id", auth, dealer, upload, saveVehicle);

router.delete("/:id", auth, dealer, async (req, res) => {
  if (!isObjectIdOrHexString(req.params.id)) {
    return res.status(404).send("Vehicle with the given ID was not found.");
  }
  const vehicle = await Vehicle.findOneAndDelete({ _id: req.params.id, dealer_id: req.dealerId });
  if (!vehicle) {
    return res.status(404).send("Vehicle with the given ID was not found.");
  }
  res.send(vehicle);
});

module.exports = router;
