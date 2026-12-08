const { isObjectIdOrHexString } = require("mongoose");
const { User } = require("../models/user");

module.exports = async function dealer(req, res, next) {
  if (!isObjectIdOrHexString(req.user?._id)) {
    return res.status(403).send("A dealer account is required.");
  }
  const account = await User.findById(req.user._id);
  if (account?.role !== "dealer") {
    return res.status(403).send("A dealer account is required.");
  }
  req.dealerId = account._id.toString();
  next();
};
