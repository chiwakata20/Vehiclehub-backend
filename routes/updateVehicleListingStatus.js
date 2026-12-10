const { isObjectIdOrHexString } = require("mongoose");
const { VehicleListing } = require("../models/vehicleListing");

const { SparePart } = require("../models/sparePart");
const statuses = require("../models/listingStatuses");

function updateStatus(Model, notFound, invalidStatus) {
  return async (req, res) => {
    if (!isObjectIdOrHexString(req.params.id)) {
      return res.status(404).send(notFound);
    }
    const status = req.body?.status;
    if (!statuses.includes(status)) {
      return res.status(400).send(invalidStatus);
    }
    const record = await Model.findByIdAndUpdate(
      req.params.id, { status }, { returnDocument: "after", runValidators: true }
    );
    if (!record) return res.status(404).send(notFound);
    res.send(record);
  };
}

const updateVehicleListingStatus = updateStatus(VehicleListing, "Vehicle listing was not found.", "Invalid listing status.");
const updateSparePartStatus = updateStatus(SparePart, "Spare part with the given ID was not found.", "Invalid spare-part status.");

module.exports = { updateVehicleListingStatus, updateSparePartStatus };
