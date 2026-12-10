const express = require("express");
const auth = require("../middleware/auth");
const dealer = require("../middleware/dealer");
const { SparePartVehicle, validate } = require("../models/sparePartVehicle");
const { SparePart } = require("../models/sparePart");
const { Vehicle } = require("../models/vehicle");

const router = express.Router();

router.get("/", async (req, res) => {
  const links = await SparePartVehicle.find()
    .populate({
      path: "spare_part_id",
      match: { status: "approved" },
      select: "name brand category_id price stock images status",
    })
    .populate("vehicle_id", "brand model year images")
    .sort("-created_at")
    .lean();

  res.send(links.filter(link => link.spare_part_id && link.vehicle_id));
});

router.post("/", auth, dealer, async (req, res) => {
  if (!req.is("application/json")) return res.status(415).send("Send the compatibility pair as JSON.");
  const { error, value } = validate(req.body ?? {});
  if (error) return res.status(400).send(error.details[0].message);

  const pair = { spare_part_id: value.spare_part_id, vehicle_id: value.vehicle_id };
  const [part, vehicle] = await Promise.all([
    SparePart.exists({ _id: pair.spare_part_id, dealer_id: req.dealerId }),
    Vehicle.exists({ _id: pair.vehicle_id, dealer_id: req.dealerId }),
  ]);
  if (!part || !vehicle) return res.status(403).send("Choose a spare part and vehicle owned by your dealer account.");

  try {
    const result = await SparePartVehicle.findOneAndUpdate(pair, { $setOnInsert: pair }, {
      upsert: true,
      returnDocument: "after",
      includeResultMetadata: true,
      runValidators: true,
    });
    return res.status(result.lastErrorObject?.updatedExisting ? 200 : 201).send(result.value);
  } catch (error) {
    if (error?.code !== 11000) throw error;
    const existing = await SparePartVehicle.findOne(pair);
    if (!existing) throw error;
    return res.send(existing);
  }
});

module.exports = router;
