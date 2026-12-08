const mongoose = require("mongoose");
const Joi = require("joi");

const availabilityOptions = ["available", "not_available", "booked", "maintenance"];


const vehicleHireSchema = new mongoose.Schema({
  vehicle_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Vehicle",
    required: true,
  },

  dealer_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },

  price_per_day: {
    type: Number,
    required: true,
    min: 1,
  },

  location: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 100,
  },

  availability: {
    type: String,
    enum: availabilityOptions,
    default: "available",
  },

  description: {
    type: String,
    required: true,
    trim: true,
    minlength: 10,
    maxlength: 1000,
  },

  created_at: {
    type: Date,
    default: Date.now,
  },
});

const VehicleHire = mongoose.model("VehicleHire", vehicleHireSchema);

const objectId = Joi.string().pattern(/^[0-9a-f]{24}$/i, "MongoDB ObjectId");
const hireRequestSchema = Joi.object({
  vehicle_id: objectId.required(),
  dealer_id: objectId,
  price_per_day: Joi.number().min(1).required(),
  location: Joi.string().trim().min(2).max(100).required(),
  availability: Joi.string().valid(...availabilityOptions),
  description: Joi.string().trim().min(10).max(1000).required(),
  created_at: Joi.date(),
}).required();

function validateVehicleHire(vehicleHire) {
  return hireRequestSchema.validate(vehicleHire);
}
exports.VehicleHire = VehicleHire;
exports.validate = validateVehicleHire;
