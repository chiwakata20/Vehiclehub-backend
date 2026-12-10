const express = require("express");
const Joi = require("joi");
const auth = require("../middleware/auth");
const admin = require("../middleware/admin");
const { VehicleListing } = require("../models/vehicleListing");
const { SparePart } = require("../models/sparePart");
const statuses = require("../models/listingStatuses");
const { updateVehicleListingStatus, updateSparePartStatus } = require("./updateVehicleListingStatus");

const router = express.Router();
const listingQuery = Joi.object({
  status: Joi.string().valid(...statuses).default("pending"),
  page: Joi.number().integer().min(1).max(1_000_000).default(1),
  limit: Joi.number().integer().min(1).max(100).default(50),
});

router.use(auth, admin);

router.get("/me", (req, res) => {
  res.set("Cache-Control", "no-store").send(res.locals.admin);
});

router.get("/vehicleListings", async (req, res) => {
  const { error, value } = listingQuery.validate(req.query);
  if (error) return res.status(400).send(error.details[0].message);

  const { status, page, limit } = value;
  const listings = await VehicleListing.find({ status })
    .sort("created_at _id")
    .skip((page - 1) * limit)
    .limit(limit)
    .populate("vehicle_id", "brand model category year engine_type transmission fuel_type seats images")
    .populate("dealer_id", "name email role");
  res.set("Cache-Control", "no-store").send(listings);
});

router.patch("/vehicleListings/:id/status", updateVehicleListingStatus);

router.get("/spareParts", async (req, res) => {
  const { error, value } = listingQuery.validate(req.query);
  if (error) return res.status(400).send(error.details[0].message);

  const { status, page, limit } = value;
  const filter = status === "pending"
    ? { $or: [{ status }, { status: { $exists: false } }] }
    : { status };
  const parts = await SparePart.find(filter)
    .sort("created_at _id")
    .skip((page - 1) * limit)
    .limit(limit)
    .populate("category_id", "name")
    .populate("dealer_id", "name email role");
  res.set("Cache-Control", "no-store").send(parts);
});

router.patch("/spareParts/:id/status", updateSparePartStatus);

module.exports = router;
