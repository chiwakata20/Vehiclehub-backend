const { isObjectIdOrHexString } = require("mongoose");
const { User } = require("../models/user");

module.exports = async function admin(req, res, next) {
  if (!isObjectIdOrHexString(req.user?._id)) {
    return res.status(403).send("An administrator account is required.");
  }
  const account = await User.findById(req.user._id).select("_id name email role").lean();
  if (account?.role !== "admin") {
    return res.status(403).send("An administrator account is required.");
  }
  res.locals.admin = account;
  next();
};
