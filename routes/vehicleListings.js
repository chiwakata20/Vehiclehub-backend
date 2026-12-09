const express = require("express");
const { isObjectIdOrHexString } = require("mongoose");
const router = express.Router();

const { VehicleListing, validateVehicleListing } = require("../models/vehicleListing");
const { Vehicle, validate: validateVehicle } = require("../models/vehicle");
const { Category } = require("../models/category");
const admin = require("../middleware/admin");
const { updateVehicleListingStatus } = require("./updateVehicleListingStatus");
const auth = require("../middleware/auth");
const dealer = require("../middleware/dealer");
const { verifyPhotos } = require("../middleware/listingPhotos");
const dealerPhotoUploads = require("./dealerPhotoUploads");

router.use(dealerPhotoUploads("vehicle-listings"));

const vehicleFields = "brand model category year engine_type transmission fuel_type seats images";
const dealerFields = "name email role";

router.get("/", async (req, res) => {
  const filter = req.query.status === "approved" ? { status: "approved" } : {};
  const listings = await VehicleListing.find(filter)
    .populate("vehicle_id", vehicleFields)
    .populate("dealer_id", dealerFields)
    .sort("-created_at");
  res.send(listings);
});

router.get("/:id", async (req, res) => {
  const listing = await VehicleListing.findById(req.params.id)
    .populate("vehicle_id", vehicleFields)
    .populate("dealer_id", dealerFields);
  if (!listing) return res.status(404).send("Vehicle listing was not found.");
  res.send(listing);
});

router.post("/", auth, dealer, async (req, res) => {
  if (!req.is("application/json")) {
    return res.status(415).send("Send listing details and photo references as JSON.");
  }
  const { error, value } = validateVehicleListing(req.body);
  if (error) return res.status(400).send(error.details[0].message);
  if (value.dealer_id && value.dealer_id !== req.dealerId) {
    return res.status(403).send("You can only create listings for your own account.");
  }
  let vehicleData;
  let savedFrontPhoto;
  if (value.vehicle) {
    const { error, value: details } = validateVehicle(value.vehicle);
    if (error) return res.status(400).send(error.details[0].message);
    const { categoryId, images, ...specifications } = details;
    const category = await Category.findById(categoryId);
    if (!category) return res.status(400).send("Invalid category.");
    vehicleData = { ...specifications, category: { _id: category._id, name: category.name } };
  } else {
    const vehicle = await Vehicle.findOne({ _id: value.vehicle_id, dealer_id: req.dealerId }).select("images");
    if (!vehicle) return res.status(403).send("You can only list a vehicle you own.");
    savedFrontPhoto = vehicle.images?.[0];
  }

  if (!value.images?.length && (typeof savedFrontPhoto !== "string" || !savedFrontPhoto.startsWith("https://"))) {
    return res.status(400).send("Add a front photo to the vehicle before listing it.");
  }
  const images = value.images?.length ? await verifyPhotos(req.dealerId, value.images) : [savedFrontPhoto];
  if (!images) return res.status(400).send("Every photo must be uploaded by your dealer account.");

  const listing = new VehicleListing({
    vehicle_id: value.vehicle_id,
    dealer_id: req.dealerId,
    mileage: value.mileage,
    price: value.price,
    color: value.color,
    location: value.location,
    description: value.description,
    images,
  });

  if (vehicleData) {
    await Vehicle.db.transaction(async (session) => {
      const vehicle = new Vehicle({ ...vehicleData, images, dealer_id: req.dealerId });
      await vehicle.save({ session });
      listing.vehicle_id = vehicle._id;
      await listing.save({ session });
    });
  } else {
    await listing.save();
  }
  return res.status(201).send(listing);
});

router.put("/:id", auth, dealer, async (req, res) => {
  if (!isObjectIdOrHexString(req.params.id)) return res.status(404).send("Vehicle listing was not found.");
  const { error, value } = validateVehicleListing(req.body);
  if (error) return res.status(400).send(error.details[0].message);
  if (value.dealer_id && value.dealer_id !== req.dealerId) {
    return res.status(403).send("You can only edit your own listings.");
  }
  if (!value.vehicle_id || !await Vehicle.exists({ _id: value.vehicle_id })) {
    return res.status(400).send("Invalid vehicle ID.");
  }

  const updates = {
    vehicle_id: value.vehicle_id,
    mileage: value.mileage,
    price: value.price,
    color: value.color,
    location: value.location,
    description: value.description,
    status: value.status === "sold" ? "sold" : "pending",
  };
  if (value.images?.length) {
    updates.images = await verifyPhotos(req.dealerId, value.images);
    if (!updates.images) return res.status(400).send("Every photo must be uploaded by your dealer account.");
  }

  const listing = await VehicleListing.findOneAndUpdate(
    { _id: req.params.id, dealer_id: req.dealerId },
    updates,
    { returnDocument: "after", runValidators: true }
  );
  if (!listing) return res.status(404).send("Vehicle listing was not found.");
  res.send(listing);
});

router.patch("/:id/status", auth, admin, updateVehicleListingStatus);

router.delete("/:id", auth, dealer, async (req, res) => {
  if (!isObjectIdOrHexString(req.params.id)) return res.status(404).send("Vehicle listing was not found.");
  const listing = await VehicleListing.findOneAndDelete({ _id: req.params.id, dealer_id: req.dealerId });
  if (!listing) return res.status(404).send("Vehicle listing was not found.");
  res.send(listing);
});

module.exports = router;
