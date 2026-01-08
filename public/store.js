import mongoose from "mongoose";

const storeSchema = new mongoose.Schema({
  ownerName: String,
  storeName: String,
  email: String,
  contact: String,

  addressText: {
    area: String,
    road: String,
    pincode: String,
    fullAddress: String
  },

  storeLocation: {
    type: {
      type: String,
      enum: ["Point"],
      default: "Point"
    },
    coordinates: {
      type: [Number], // [lng, lat]
      index: "2dsphere"
    },
    source: {
      type: String,
      default: "gps"
    }
  },

  createdAt: {
    type: Date,
    default: Date.now
  }
});

export default mongoose.model("Store", storeSchema);
