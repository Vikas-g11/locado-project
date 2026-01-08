const mongoose = require("mongoose");

const StoreOwnerSchema = new mongoose.Schema({
  ownerName: { type: String, required: true },
  storeName: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  phone: { type: String, required: true },
  password: { type: String, required: true },
  storeAddress: { type: String, required: true },
  storeLogoURL: { type: String, default: "" },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("StoreOwner", StoreOwnerSchema);
