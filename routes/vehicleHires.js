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

async function validateHireInput(req, res, next) {
  const { error, value } = validate(req.body);
  if (error) return res.status(400).send(error.details[0].message);
  if (value.dealer_id && value.dealer_id.toLowerCase() !== req.dealerId) {
    return res.status(403).send("You can only save hire listings for your own account.");
  }
  const vehicle = await Vehicle.findById(value.vehicle_id).select("dealer_id");
  if (!vehicle) return res.status(400).send("Invalid vehicle ID.");
  if (!vehicle.dealer_id) {
    return res.status(403).send("This vehicle has no recorded dealer. Verify its ownership before listing it for hire.");
  }
  if (vehicle.dealer_id.toString() !== req.dealerId) {
    return res.status(403).send("You can only list a vehicle you own for hire.");
  }

  res.locals.hireData = {
    vehicle_id: value.vehicle_id,
    dealer_id: req.dealerId,
    price_per_day: value.price_per_day,
    location: value.location,
    availability: value.availability,
    description: value.description,
  };
  next();
}

router.post("/", auth, dealer, validateHireInput, async (req, res) => {
  const vehicleHire = await VehicleHire.create(res.locals.hireData);
  res.status(201).send(vehicleHire);
});

router.put("/:id", auth, dealer, validateHireId, validateHireInput, async (req, res) => {
  const vehicleHire = await VehicleHire.findOneAndUpdate(
    { _id: req.params.id, dealer_id: req.dealerId },
    res.locals.hireData,
    { returnDocument: "after", runValidators: true }
  );

  if (!vehicleHire) {
    return res.status(404).send("Vehicle hire listing with the given ID was not found.");
  }

  res.send(vehicleHire);
});

function validateHireId(req, res, next) {
  if (!isObjectIdOrHexString(req.params.id)) {
    return res.status(404).send("Vehicle hire listing with the given ID was not found.");
  }
  next();
}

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
