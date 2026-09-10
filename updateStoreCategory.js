import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config();

const storeSchema = new mongoose.Schema({
  storeCategory: { type: String, default: "all" }
}, { strict: false });

const Store = mongoose.model("Store", storeSchema);

async function run() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("✅ MongoDB connected");

    const result = await Store.updateMany(
      { storeCategory: { $exists: false } },
      { $set: { storeCategory: "all" } }
    );

    console.log("✅ Updated Stores:", result.modifiedCount);

    await mongoose.disconnect();
    console.log("✅ Done. MongoDB disconnected");
  } catch (err) {
    console.error("❌ Error:", err);
    process.exit(1);
  }
}

run();
