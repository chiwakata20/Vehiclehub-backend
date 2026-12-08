const express = require("express");
const { isObjectIdOrHexString } = require("mongoose");
const router = express.Router();

const { VehicleHire, validate } = require("../models/vehicleHire");
const { Vehicle } = require("../models/vehicle");
const auth = require("../middleware/auth");
const dealer = require("../middleware/dealer");

// GET all vehicle hire listings
router.get("/", async (req, res) => {
  const vehicleHires = await VehicleHire.find()
    .populate("vehicle_id", "brand model year engine_type transmission fuel_type seats images")
    .populate("dealer_id", "name email role")
    .sort("-created_at");

  res.send(vehicleHires);
});

// GET one vehicle hire listing
router.get("/:id", async (req, res) => {
  const vehicleHire = await VehicleHire.findById(req.params.id)
    .populate("vehicle_id", "brand model year engine_type transmission fuel_type seats images")
    .populate("dealer_id", "name email role");

  if (!vehicleHire) {
    return res.status(404).send("Vehicle hire listing with the given ID was not found.");
  }

  res.send(vehicleHire);
});

async function saveHire(req, res) {
  const { error, value } = validate(req.body);
  if (error) return res.status(400).send(error.details[0].message);
  if (!value || !isObjectIdOrHexString(value.vehicle_id)) {
    return res.status(400).send("Invalid vehicle ID.");
  }
  if (value.dealer_id && value.dealer_id.toLowerCase() !== req.dealerId) {
    return res.status(403).send("You can only save hire listings for your own account.");
  }
  const vehicle = await Vehicle.findById(value.vehicle_id).select("dealer_id");
  if (!vehicle) return res.status(400).send("Invalid vehicle ID.");
  if (vehicle.dealer_id?.toString() !== req.dealerId) {
    return res.status(403).send("You can only list a vehicle you own for hire.");
  }

  const hireData = {
    vehicle_id: value.vehicle_id,
    dealer_id: req.dealerId,
    price_per_day: value.price_per_day,
    location: value.location,
    availability: value.availability,
    description: value.description,
  };
  if (req.method === "POST") {
    return res.status(201).send(await VehicleHire.create(hireData));
  }

  const vehicleHire = await VehicleHire.findOneAndUpdate(
    { _id: req.params.id, dealer_id: req.dealerId },
    hireData,
    { returnDocument: "after", runValidators: true }
  );

  if (!vehicleHire) {
    return res.status(404).send("Vehicle hire listing with the given ID was not found.");
  }

  res.send(vehicleHire);
}

function validateHireId(req, res, next) {
  if (!isObjectIdOrHexString(req.params.id)) {
    return res.status(404).send("Vehicle hire listing with the given ID was not found.");
  }
  next();
}

router.post("/", auth, dealer, saveHire);
router.put("/:id", auth, dealer, validateHireId, saveHire);

// DELETE vehicle hire listing
router.delete("/:id", auth, dealer, validateHireId, async (req, res) => {
  const vehicleHire = await VehicleHire.findOneAndDelete({
    _id: req.params.id,
    dealer_id: req.dealerId,
  });

  if (!vehicleHire) {
    return res.status(404).send("Vehicle hire listing with the given ID was not found.");
  }

  res.send(vehicleHire);
});



module.exports = router;
