const { isObjectIdOrHexString } = require("mongoose");
const { VehicleListing } = require("../models/vehicleListing");

const statuses = VehicleListing.schema.path("status").enumValues;

async function updateVehicleListingStatus(req, res) {
  if (!isObjectIdOrHexString(req.params.id)) {
    return res.status(404).send("Vehicle listing was not found.");
  }
  const status = req.body?.status;
  if (!statuses.includes(status)) {
    return res.status(400).send("Invalid listing status.");
  }
  const listing = await VehicleListing.findByIdAndUpdate(
    req.params.id, { status }, { returnDocument: "after", runValidators: true }
  );
  if (!listing) return res.status(404).send("Vehicle listing was not found.");
  res.send(listing);
}

module.exports = { updateVehicleListingStatus, statuses };
