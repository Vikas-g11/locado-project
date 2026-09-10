// server.js
import express from "express";
import path from "path";
import mongoose from "mongoose";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import cors from "cors";
import webpush from "web-push";
import { fileURLToPath } from "url";
import { v2 as cloudinary } from "cloudinary";
import multer from "multer";
import streamifier from "streamifier";
import compression from "compression";
import NodeCache from "node-cache";
import axios from "axios";
import FormData from "form-data";

dotenv.config();

const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// storeId or userId -> subscription object (RAM fallback)
const subscriptions = {};
const storeCache = new NodeCache({ stdTTL: 60 });

class ConcurrencyLimiter {
  constructor(maxConcurrent) {
    this.maxConcurrent = maxConcurrent;
    this.active = 0;
    this.queue = [];
  }
  async run(fn) {
    if (this.active >= this.maxConcurrent) {
      await new Promise((resolve) => this.queue.push(resolve));
    }
    this.active++;
    try {
      return await fn();
    } finally {
      this.active--;
      const next = this.queue.shift();
      if (next) next();
    }
  }
}
const pythonConcurrencyLimiter = new ConcurrencyLimiter(3);

// ======================
// VAPID SETUP (PUSH)
// ======================
if (
  process.env.VAPID_PUBLIC_KEY &&
  process.env.VAPID_PRIVATE_KEY &&
  process.env.VAPID_SUBJECT
) {
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT,
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
  );
  console.log("✅ WebPush VAPID configured");
} else {
  console.log("⚠️ VAPID keys missing (push notifications will not work yet)");
}

// ======================
// MIDDLEWARE
// ======================
app.use(compression());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  cors({
    origin: "*",
    methods: ["GET", "POST", "DELETE", "PUT", "PATCH", "OPTIONS"],
  })
);

// Serve static files
app.use(express.static(path.join(__dirname, "public")));

// ======================
// REQUEST TIME MONITOR
// ======================
app.use((req, res, next) => {
  const start = Date.now();

  res.on("finish", () => {
    const ms = Date.now() - start;

    if (ms > 800) {
      console.log(`⚠ Slow Request: ${req.method} ${req.originalUrl} - ${ms}ms`);
    }
  });

  next();
});


// ======================
// CLOUDINARY CONFIG
// ======================
try {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });

  if (
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  ) {
    console.log("✅ Cloudinary Connected");
  } else {
    console.log("⚠️ Cloudinary keys missing in .env file");
  }
} catch (err) {
  console.error("❌ Cloudinary Config Error:", err);
}

// helper: extract cloudinary publicId from URL
function getPublicIdFromCloudinaryUrl(url) {
  try {
    const parts = url.split("/");
    const fileName = parts.pop();
    const folderPath = parts.slice(parts.indexOf("upload") + 2).join("/");
    const publicId = folderPath + "/" + fileName.split(".")[0];
    return publicId;
  } catch {
    return null;
  }
}

// ======================
// MONGOOSE SCHEMAS
// ======================
const userSchema = new mongoose.Schema({
  name: String,
  email: { type: String, unique: true },
  password: String,
  role: { type: String, enum: ["customer", "store_owner"], default: "customer" },
  createdAt: { type: Date, default: Date.now },

  phone: { type: String, default: "" },
  bio: { type: String, default: "" },
  avatar: { type: String, default: "" },

  latitude: { type: Number, default: null },
longitude: { type: Number, default: null }

});

const User = mongoose.model("User", userSchema);

const storeSchema = new mongoose.Schema({
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  storeName: String,
  contact: { type: String, default: "" },
  whatsappNumber: { type: String, default: "" },
  storeCategory: { type: String, default: "all" },

    // GST verification information
  gstin: {
    type: String,
    default: "",
    trim: true,
    uppercase: true,
  },

  gstVerification: {
    status: {
      type: String,
      enum: [
        "not_started",
        "pending",
        "verified",
        "failed"
      ],
      default: "not_started",
    },

    verifiedAt: {
      type: Date,
      default: null,
    },

    provider: {
      type: String,
      default: "",
    },

    verificationRef: {
      type: String,
      default: "",
    },
  },

  addressText: {
    area: String,
    road: String,
    pincode: String,
    fullAddress: String,
  },

  storeLocation: {
    type: {
      type: String,
      enum: ["Point"],
      default: "Point",
    },
    coordinates: {
      type: [Number],
    },
    source: {
      type: String,
      default: "address",
    },
  },

  views: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
});

storeSchema.index({ storeLocation: "2dsphere" });

const Store = mongoose.model("Store", storeSchema);

const productSchema = new mongoose.Schema({
  storeId: { type: mongoose.Schema.Types.ObjectId, ref: "Store" },

  name: String,
  price: Number,
  mrp: Number,
  desc: String,
  category: String,
  sizes: [String],
  fabric: String,
  color: String,
  images: [String],

  quantity: { type: Number, default: 0 },
  hidden: { type: Boolean, default: false },

  createdAt: { type: Date, default: Date.now },
});
productSchema.index({ storeId: 1, createdAt: -1 });
productSchema.index({ category: 1 });
productSchema.index({ price: 1 });
productSchema.index({ name: "text", desc: "text" });

const Product = mongoose.model("Product", productSchema);

const productDraftSchema = new mongoose.Schema({
  storeId: { type: mongoose.Schema.Types.ObjectId, ref: "Store" },
  name: String,
  price: Number,
  desc: String,
  category: String,
  fabric: String,
  sizes: [String],
  totalSlots: Number,
  slots: [
    {
      index: Number,
      filename: String,
      status: { type: String, enum: ["pending", "accepted", "failed"], default: "pending" },
      url: String,
      publicId: String,
      reason: String,
      message: String,
      severity: String,
      suggestion: String,
    },
  ],
  createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 },
});

const ProductDraft = mongoose.model("ProductDraft", productDraftSchema);

const DRAFT_TTL_HOURS = 24;
async function cleanupAbandonedDrafts() {
  const cutoff = new Date(Date.now() - DRAFT_TTL_HOURS * 60 * 60 * 1000);
  try {
    const stale = await ProductDraft.find({ createdAt: { $lte: cutoff } });
    for (const draft of stale) {
      const accepted = draft.slots.filter((s) => s.status === "accepted" && s.publicId);
      await Promise.all(
        accepted.map((s) =>
          cloudinary.uploader.destroy(s.publicId).catch((err) =>
            console.error("Draft cleanup: failed to delete", s.publicId, err)
          )
        )
      );
      await ProductDraft.deleteOne({ _id: draft._id });
      console.log(`Cleaned up abandoned draft ${draft._id} (${accepted.length} orphaned image(s) removed)`);
    }
  } catch (err) {
    console.error("Draft cleanup job failed:", err);
  }
}
setInterval(cleanupAbandonedDrafts, 60 * 60 * 1000);

function buildFlexibleSearchRegex(rawQuery = "") {
  const q = String(rawQuery || "").trim().toLowerCase();
  if (!q) return null;

  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const tokens = escaped.split(/\s+/).filter(Boolean);
  if (!tokens.length) return null;

  // "t shirt" should match "tshirt", "t-shirt", and "t shirt"
  const pattern = tokens.join("\\s*-?\\s*");
  return new RegExp(pattern, "i");
}

function buildProductFilterFromQuery(query = {}) {
  const filter = {};
  const minPrice = Number(query.minPrice);
  const maxPrice = Number(query.maxPrice);
  const hasMinPrice = Number.isFinite(minPrice);
  const hasMaxPrice = Number.isFinite(maxPrice);

  if (typeof query.category === "string" && query.category.trim()) {
    filter.category = new RegExp(`^${query.category.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");
  }

  if (typeof query.fabric === "string" && query.fabric.trim()) {
    filter.fabric = new RegExp(`^${query.fabric.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");
  }

  if (hasMinPrice || hasMaxPrice) {
    filter.price = {};
    if (hasMinPrice) filter.price.$gte = minPrice;
    if (hasMaxPrice) filter.price.$lte = maxPrice;
  }

  return filter;
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (v) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Push Subscription Schema
const pushSchema = new mongoose.Schema({
  key: { type: String, unique: true }, // userId or storeId
  subscription: Object,
  updatedAt: { type: Date, default: Date.now },
});

const PushSub = mongoose.model("PushSub", pushSchema);

// ======================
// MONGODB CONNECT
// ======================
mongoose.connect(process.env.MONGO_URI, {
  maxPoolSize: 20,
  serverSelectionTimeoutMS: 5000,
})
  .then(() => console.log("✅ MongoDB Connected"))
  .catch((err) => console.error("❌ MongoDB Error:", err));

mongoose.connection.once("open", async () => {
  try {
    await Store.createIndexes();
    await Product.createIndexes();
    console.log("✅ Store & Product indexes ensured");
  } catch (err) {
    console.error("❌ Index creation failed", err);
  }
});

// ======================
// AUTH ROUTES
// ======================
app.post("/api/signup", async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    const exists = await User.findOne({ email });
    if (exists)
      return res.json({ exists: true, message: "Email already registered" });

    const hashed = await bcrypt.hash(password, 10);
    const user = await new User({
      name,
      email,
      password: hashed,
      role: role || "customer",
    }).save();

    return res.json({ ok: true, userId: user._id });
  } catch (err) {
    console.error("Signup Error:", err);
    return res.status(500).json({ ok: false, message: "Signup failed" });
  }
});

app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user)
      return res.status(401).json({ ok: false, message: "User not found" });

    const valid = await bcrypt.compare(password, user.password);
    if (!valid)
      return res.status(401).json({ ok: false, message: "Wrong password" });

    return res.json({ ok: true, userId: user._id, role: user.role });
  } catch (err) {
    console.error("Login Error:", err);
    return res.status(500).json({ ok: false, message: "Login failed" });
  }
});

// ======================
// USER LOCATION SAVE
// ======================
app.post("/api/save-location", async (req, res) => {
  try {
    const { userId, lat, lon } = req.body;
    if (!userId)
      return res.status(400).json({ ok: false, message: "Missing userId" });

    await User.findByIdAndUpdate(userId, {
      latitude: parseFloat(lat),
      longitude: parseFloat(lon),
    });

    return res.json({ ok: true });
  } catch (err) {
    console.error("Location save error", err);
    return res.status(500).json({ ok: false });
  }
});

app.get("/api/user/:id", async (req, res) => {
  try {
    const user = await User.findById(req.params.id).lean();
    if (!user) return res.json({ ok: false });

    return res.json({ ok: true, user });
  } catch (err) {
    console.error("profile error", err);
    return res.json({ ok: false });
  }
});

// ======================
// STORES: LIST (NEARBY + CATEGORY FILTER)
// ======================
app.get("/api/stores", async (req, res) => {
  try {
    const { lat, lon, category } = req.query;
    const cacheKey = `stores_${lat || "all"}_${lon || "all"}_${category || "all"}`;
const cached = storeCache.get(cacheKey);
if (cached) {
  return res.json({ stores: cached });
}
    const filterCategory = (category || "").trim();

    // If no lat/lon, return normal list (optionally filtered by category)
    if (!lat || !lon) {
      const q = {};
      if (filterCategory) {
        q.storeCategory = { $in: [filterCategory, "all"] };
      }
      const stores = await Store.find(q)
  .limit(20)
  .lean();
      storeCache.set(cacheKey, stores);
return res.json({ stores });
    }

    const userLat = Number(lat);
    const userLon = Number(lon);

    const pipeline = [
  {
    $geoNear: {
      near: { type: "Point", coordinates: [userLon, userLat] },
      distanceField: "distance",
      spherical: true,
      distanceMultiplier: 0.001,
      key: "storeLocation",
      maxDistance: 10000
    },
  },
  { $limit: 30 }
];


    // category filter (includes "all" stores also)
    if (filterCategory) {
      pipeline.push({
        $match: {
          storeCategory: { $in: [filterCategory, "all"] },
        },
      });
    }

    const stores = await Store.aggregate(pipeline);

storeCache.set(cacheKey, stores);
return res.json({ stores });

  } catch (err) {
    console.error("geo store fetch error", err);
    return res.status(500).json({ message: "Server error" });
  }
});

// increment store view
app.post("/api/store/:id/view", async (req, res) => {
  try {
    const id = req.params.id;
    const store = await Store.findByIdAndUpdate(
      id,
      { $inc: { views: 1 } },
      { new: true }
    );

    if (!store)
      return res.status(404).json({ ok: false, message: "Store not found" });

    return res.json({ ok: true, views: store.views });
  } catch (err) {
    console.error("increment view error", err);
    return res.status(500).json({ ok: false });
  }
});

// store analytics
app.get("/api/store/:id/analytics", async (req, res) => {
  try {
    const id = req.params.id;

    const store = await Store.findById(id).lean();
    if (!store)
      return res.status(404).json({ ok: false, message: "Store not found" });

    const productCount = await Product.countDocuments({ storeId: id });

    return res.json({
      ok: true,
      views: store.views || 0,
      productCount,
    });
  } catch (err) {
    console.error("store analytics error", err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
});

// ======================
// OPEN STORE (LOGIN STORE OWNER)
// ======================
app.post("/api/open-store", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ ok: false, message: "Missing fields" });

    const user = await User.findOne({ email });
    if (!user)
      return res.status(401).json({ ok: false, message: "Invalid credentials" });

    const valid = await bcrypt.compare(password, user.password);
    if (!valid)
      return res.status(401).json({ ok: false, message: "Invalid credentials" });

    const store = await Store.findOne({ ownerId: user._id });
    if (!store)
      return res
        .status(404)
        .json({ ok: false, message: "No store found for this account" });

    return res.json({ ok: true, storeId: store._id.toString() });
  } catch (err) {
    console.error("open-store error", err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
});

// ======================
// SETUP STORE (GPS ONLY)
// ======================
app.post("/api/setup-store", async (req, res) => {
  try {
    const {
      ownerName,
      storeName,
      email,
      password,

      // old support (optional)
      contact,

      // accept BOTH
      whatsapp,
      whatsappNumber,

      // ✅ NEW
      storeCategory,

      locArea,
      locRoad,
      locPincode,
      locFull,
      lat,
      lon,
    } = req.body;

    if (!ownerName || !storeName || !email || !password) {
      return res.status(400).json({ ok: false, message: "Missing fields" });
    }

    let owner = await User.findOne({ email });
    if (!owner) {
      const hashed = await bcrypt.hash(password, 10);
      owner = await new User({
        name: ownerName.trim(),
        email: email.trim(),
        password: hashed,
        role: "store_owner",
      }).save();
    }

    const existingStore = await Store.findOne({ ownerId: owner._id });
    if (existingStore) {
      return res.json({
        ok: true,
        exists: true,
        storeId: existingStore._id.toString(),
      });
    }

    if (!lat || !lon) {
      return res.status(400).json({
        ok: false,
        message: "Store location required. Please allow GPS at store.",
      });
    }

    const coordinates = [Number(lon), Number(lat)];

    // final whatsapp value
    const finalWhatsapp = (whatsappNumber || whatsapp || "").toString().trim();

    const store = await new Store({
      ownerId: owner._id,
      storeName: storeName.trim(),
      contact: contact || "",
      whatsappNumber: finalWhatsapp,

      // ✅ NEW category saved
      storeCategory: storeCategory || "all",

      addressText: {
        area: locArea || "",
        road: locRoad || "",
        pincode: locPincode || "",
        fullAddress: locFull || "",
      },
      storeLocation: {
        type: "Point",
        coordinates,
        source: "gps",
      },
    }).save();
    storeCache.flushAll();

    return res.json({
      ok: true,
      created: true,
      storeId: store._id.toString(),
    });
  } catch (err) {
    console.error("setup-store error", err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
});

// ======================
// PRODUCT UPLOAD (DRAFT-BASED, PARTIAL SUCCESS + RETRY)
// ======================
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 8 * 1024 * 1024, // 8MB per image
    files: 5,
  },
});
//
// Flow:
//  - First submission: no draftId. Metadata is required. A draft is
//    created with one slot per uploaded file.
//  - Retry submission: draftId provided. Metadata is ignored — only the
//    replacement files + their slotIndexes matter. Only the targeted
//    slots are touched; already-accepted slots are left alone.
//  - Once every slot in a draft is "accepted", the real Product is
//    created and the draft is deleted (Cloudinary assets already belong
//    to the product at that point — nothing to clean up).
//  - Until then, nothing incomplete ever reaches the Product collection.

async function processAndUploadSlot(file, storeId) {
  return pythonConcurrencyLimiter.run(async () => {
    let pythonResult;
    try {
      const formData = new FormData();
      formData.append("image", file.buffer, {
        filename: file.originalname,
        contentType: file.mimetype,
      });

      const pythonResponse = await axios.post(
        "http://127.0.0.1:5001/process-image",
        formData,
        {
          headers: formData.getHeaders(),
          maxContentLength: Infinity,
          maxBodyLength: Infinity,
          timeout: 20000, // Python's own resolution cap keeps worst-case well under this
        }
      );
      pythonResult = pythonResponse.data;
    } catch (err) {
      if (err.code === "ECONNABORTED") {
        return {
          ok: false,
          filename: file.originalname,
          reason: "PROCESSING_TIMEOUT",
          message: "Image processing took too long.",
          severity: "WARNING",
          suggestion: "Please try again — if this keeps happening, try a smaller image.",
        };
      }
      if (err.response && err.response.data && err.response.data.error) {
        return {
          ok: false,
          filename: file.originalname,
          reason: err.response.data.error,
          message: err.response.data.message,
          severity: err.response.data.severity || "REJECT",
          suggestion: err.response.data.suggestion,
        };
      }
      console.error("Image processing error:", file.originalname, err.message);
      return {
        ok: false,
        filename: file.originalname,
        reason: "PROCESSING_FAILED",
        message: "The image quality analyzer is temporarily offline.",
        severity: "WARNING",
        suggestion: "Please try uploading again in a few moments.",
      };
    }

    // Passed Python's quality checks — now push the corrected image to Cloudinary.
    const correctedBuffer = Buffer.from(pythonResult.corrected_image_base64, "base64");

    try {
      const uploadResultData = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder: `locado/${storeId}`,
            format: "png",
            background: "transparent",
            transformation: [
              { effect: "background_removal" },
              { crop: "limit" },
              { quality: "auto:best" },
            ],
          },
          (err, uploadResult) =>
            err ? reject(err) : resolve({ url: uploadResult.secure_url, publicId: uploadResult.public_id })
        );
        streamifier.createReadStream(correctedBuffer).pipe(stream);
      });

      return {
        ok: true,
        filename: file.originalname,
        url: uploadResultData.url,
        publicId: uploadResultData.publicId,
      };
    } catch (cloudinaryErr) {
      console.error("Cloudinary upload failed for", file.originalname, cloudinaryErr);
      return {
        ok: false,
        filename: file.originalname,
        reason: "STORAGE_FAILED",
        message: "This image passed quality checks but couldn't be saved.",
        severity: "WARNING",
        suggestion: "Please try uploading this photo again.",
      };
    }
  });
}

app.post("/api/upload-product", upload.array("images", 5), async (req, res) => {
  try {
    const { storeId, name, price, desc, category, sizes, fabric, draftId } = req.body;

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ ok: false, message: "No images uploaded" });
    }

    let slotIndexes;
    try {
      slotIndexes = JSON.parse(req.body.slotIndexes || "[]");
    } catch {
      return res.status(400).json({ ok: false, message: "Malformed slotIndexes" });
    }
    if (!Array.isArray(slotIndexes) || slotIndexes.length !== req.files.length) {
      return res.status(400).json({
        ok: false,
        message: "slotIndexes must be provided and match the number of uploaded images",
      });
    }

    let draft;

    if (draftId) {
      // RETRY — load the existing draft. Metadata is NOT re-validated;
      // only the targeted slots are updated.
      draft = await ProductDraft.findById(draftId);
      if (!draft) {
        return res.status(400).json({
          ok: false,
          message: "This upload session has expired or was already completed. Please start the upload again.",
        });
      }
      if (storeId && String(draft.storeId) !== String(storeId)) {
        return res.status(400).json({ ok: false, message: "This upload session doesn't match the given store." });
      }
    } else {
      // NEW SUBMISSION — validate metadata, create the draft.
      if (!storeId || !name || !price || !desc || !category || !fabric) {
        return res.status(400).json({ ok: false, message: "Missing required product fields" });
      }
      let parsedSizes;
      try {
        parsedSizes = JSON.parse(sizes || "[]");
      } catch {
        return res.status(400).json({ ok: false, message: "Malformed sizes" });
      }

      draft = await new ProductDraft({
        storeId,
        name,
        price,
        desc,
        category,
        fabric,
        sizes: parsedSizes,
        totalSlots: req.files.length,
        slots: req.files.map((f, i) => ({
          index: i,
          filename: f.originalname,
          status: "pending",
        })),
      }).save();
    }

    // Process this batch's files against their target slots. Bounded by
    // the shared concurrency limiter so a burst of images — this store
    // owner's own 5, or several store owners uploading at once — doesn't
    // overwhelm Python.
    const results = await Promise.all(
      req.files.map((file, i) =>
        processAndUploadSlot(file, draft.storeId).then((r) => ({ ...r, slotIndex: slotIndexes[i] }))
      )
    );

    for (const r of results) {
      const slot = draft.slots.find((s) => s.index === r.slotIndex);
      if (!slot) continue; // defensive: ignore an out-of-range slot index rather than crash
      if (r.ok) {
        slot.status = "accepted";
        slot.url = r.url;
        slot.publicId = r.publicId;
        slot.reason = undefined;
        slot.message = undefined;
        slot.suggestion = undefined;
      } else {
        slot.status = "failed";
        slot.reason = r.reason;
        slot.message = r.message;
        slot.severity = r.severity;
        slot.suggestion = r.suggestion;
      }
    }
    await draft.save();

    const allAccepted = draft.slots.every((s) => s.status === "accepted");

    if (allAccepted) {
      const product = await new Product({
        storeId: draft.storeId,
        name: draft.name,
        price: draft.price,
        desc: draft.desc,
        category: draft.category,
        fabric: draft.fabric,
        sizes: draft.sizes,
        images: [...draft.slots].sort((a, b) => a.index - b.index).map((s) => s.url),
      }).save();

      await ProductDraft.deleteOne({ _id: draft._id });

      return res.json({ ok: true, productId: product._id });
    }

    return res.status(200).json({
      ok: false,
      draftId: draft._id,
      message: "Some images did not pass quality checks. Replace only the failed ones and try again.",
      slots: draft.slots.map((s) => ({
        index: s.index,
        filename: s.filename,
        status: s.status,
        reason: s.reason,
        message: s.message,
        suggestion: s.suggestion,
      })),
    });
  } catch (err) {
    console.error("Product Upload Error:", err);
    return res.status(500).json({ ok: false, message: err.message || "Product upload failed" });
  }
});

// Multer's own errors (file too large, too many files) throw before the
// route handler runs, so they need a dedicated error-handling middleware
// (4-arg signature is what makes Express treat this as an error handler).
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ ok: false, message: "One or more images exceed the 8MB size limit." });
    }
    if (err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE") {
      return res.status(400).json({ ok: false, message: "You can upload at most 5 images per product." });
    }
    return res.status(400).json({ ok: false, message: err.message });
  }
  next(err);
});


// products list
app.get("/api/products", async (req, res) => {
  try {
    const { storeId, search } = req.query;
    const filter = buildProductFilterFromQuery(req.query);

    if (storeId) {
  if (!mongoose.Types.ObjectId.isValid(storeId)) {
    return res.status(400).json({ products: [] });
  }
  filter.storeId = new mongoose.Types.ObjectId(storeId);
}


    if (search?.trim()) {
      const rgx = buildFlexibleSearchRegex(search);
      if (rgx) {
        filter.$or = [
          { name: rgx },
          { category: rgx },
          { desc: rgx },
          { fabric: rgx },
          { color: rgx },
        ];
      }
    }

    const page = parseInt(req.query.page) || 1;
const limit = 20;
const skip = (page - 1) * limit;

const products = await Product.find(filter)
  .sort({ createdAt: -1 })
  .skip(skip)
  .limit(limit)
  .lean();

    return res.json({ products });
  } catch (err) {
    console.error("products fetch error", err);
    return res.status(500).json({ products: [] });
  }
});

// get single product by id
app.get("/api/product", async (req, res) => {
  try {
    const id = req.query.id;
    if (!id) return res.json({ ok: false });

    const product = await Product.findById(id).lean();
    if (!product) return res.json({ ok: false });

    return res.json({ ok: true, product });
  } catch (err) {
    console.error("product fetch error", err);
    return res.json({ ok: false });
  }
});

// ======================
// SEARCH
// ======================
app.get("/api/search", async (req, res) => {
  try {
    const q = String(req.query.q || "").trim();
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    const hasCoords = Number.isFinite(lat) && Number.isFinite(lon);
    const productFilter = buildProductFilterFromQuery(req.query);

    if (!q) return res.json(hasCoords ? [] : { products: [] });

    const rgx = buildFlexibleSearchRegex(q);
    if (!rgx) return res.json(hasCoords ? [] : { products: [] });

    // New grouped search route behavior (nearest stores first)
    if (hasCoords) {
      let results = [];
      try {
        results = await Store.aggregate([
          {
  $geoNear: {
    near: { type: "Point", coordinates: [lon, lat] },
    distanceField: "distance",
    spherical: true,
    distanceMultiplier: 0.001,
    key: "storeLocation",
    maxDistance: 15000
  },
},
{ $limit: 30 },

          
          {
            $lookup: {
              from: "products",
              let: { sid: "$_id" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $or: [
                        { $eq: ["$storeId", "$$sid"] },
                        {
                          $eq: [
                            {
                              $convert: {
                                input: "$storeId",
                                to: "string",
                                onError: "",
                                onNull: "",
                              },
                            },
                            {
                              $convert: {
                                input: "$$sid",
                                to: "string",
                                onError: "",
                                onNull: "",
                              },
                            },
                          ],
                        },
                      ],
                    },
                  },
                },
                {
                  $match: {
                    ...productFilter,
                    $or: [
                      { name: rgx },
                      { category: rgx },
                      { desc: rgx },
                      { fabric: rgx },
                      { color: rgx },
                    ],
                  },
                },
                { $sort: { createdAt: -1 } },
                { $limit: 3 },
                {
                  $project: {
                    _id: 1,
                    name: 1,
                    price: 1,
                    category: 1,
                    images: 1,
                    image: 1,
                    imageUrl: 1,
                    storeId: 1,
                  },
                },
              ],
              as: "products",
            },
          },
          { $match: { "products.0": { $exists: true } } },
          {
            $project: {
              _id: 0,
              storeId: "$_id",
              storeName: 1,
              distance: { $round: ["$distance", 2] },
              products: 1,
            },
          },
        ]);
      } catch (geoErr) {
        console.warn("SEARCH geo pipeline failed, using fallback:", geoErr?.message || geoErr);
      }

      if (results.length) {
        return res.json(results);
      }

      // Fallback for legacy stores that may not be returned by $geoNear.
      const allStores = await Store.find({}, { _id: 1, storeName: 1, storeLocation: 1 })
        .lean();

      const storesWithDistance = allStores
        .map((s) => {
          const coords = s?.storeLocation?.coordinates;
          if (
            !Array.isArray(coords) ||
            coords.length !== 2 ||
            !Number.isFinite(Number(coords[0])) ||
            !Number.isFinite(Number(coords[1]))
          ) {
            return null;
          }

          const storeLon = Number(coords[0]);
          const storeLat = Number(coords[1]);

          return {
            _id: s._id,
            storeName: s.storeName,
            distance: haversineKm(lat, lon, storeLat, storeLon),
          };
        })
        .filter(Boolean)
        .sort((a, b) => a.distance - b.distance);

      if (!storesWithDistance.length) {
        return res.json([]);
      }

      const storeIdStrings = storesWithDistance.map((s) => String(s._id));
      const storeIdSet = new Set(storeIdStrings);

      const matchedProducts = await Product.find({
        ...productFilter,
        $or: [
          { name: rgx },
          { category: rgx },
          { desc: rgx },
          { fabric: rgx },
          { color: rgx },
        ],
      })
        .sort({ createdAt: -1 })
        .lean();

      const productMap = new Map();
      for (const p of matchedProducts) {
        const sid = String(p.storeId || "");
        if (!sid || !storeIdSet.has(sid)) continue;
        if (!productMap.has(sid)) productMap.set(sid, []);

        const arr = productMap.get(sid);
        if (arr.length < 3) {
          arr.push({
            _id: p._id,
            name: p.name,
            price: p.price,
            category: p.category,
            images: p.images,
            image: p.image,
            imageUrl: p.imageUrl,
            storeId: p.storeId,
          });
        }
      }

      const fallbackResults = storesWithDistance
        .map((store) => ({
          storeId: store._id,
          storeName: store.storeName,
          distance: Number(store.distance.toFixed(2)),
          products: productMap.get(String(store._id)) || [],
        }))
        .filter((store) => store.products.length > 0);

      return res.json(fallbackResults);
    }

    // Backward compatibility for existing callers without location.
    const products = await Product.find({
      ...productFilter,
      $or: [
        { name: rgx },
        { category: rgx },
        { desc: rgx },
        { fabric: rgx },
        { color: rgx },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.json({ products });
  } catch (err) {
    console.error("SEARCH ERROR:", err);
    return res.status(500).json({ message: "Search failed" });
  }
});

// ======================
// DELETE FULL STORE (MONGO + CLOUDINARY)
// ======================
app.delete("/api/store/:storeId", async (req, res) => {
  try {
    const { storeId } = req.params;

    const store = await Store.findById(storeId);
    if (!store)
      return res.status(404).json({ ok: false, message: "Store not found" });

    const products = await Product.find({ storeId });

    for (const product of products) {
      for (const imgUrl of product.images || []) {
        const publicId = getPublicIdFromCloudinaryUrl(imgUrl);
        if (publicId) {
          try {
            await cloudinary.uploader.destroy(publicId);
          } catch (err) {
            console.log("Cloudinary delete failed:", publicId);
          }
        }
      }
    }

    await Product.deleteMany({ storeId });
    await Store.findByIdAndDelete(storeId);
    storeCache.flushAll();

    return res.json({ ok: true, message: "Store deleted successfully" });
  } catch (err) {
    console.error("delete store error", err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
});

// ======================
// CHANGE PASSWORD
// ======================
app.post("/api/change-password", async (req, res) => {
  try {
    const { userId, curr, newPass } = req.body;

    if (!userId || !curr || !newPass) {
      return res.status(400).json({ ok: false, message: "Missing fields" });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ ok: false, message: "User not found" });
    }

    // check current password
    const valid = await bcrypt.compare(curr, user.password);
    if (!valid) {
      return res.status(401).json({ ok: false, message: "Current password incorrect" });
    }

    // hash new password
    const hashed = await bcrypt.hash(newPass, 10);
    user.password = hashed;
    await user.save();

    return res.json({ ok: true });

  } catch (err) {
    console.error("Change password error:", err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
});

// ======================
// PUSH NOTIFICATION ROUTES
// ======================
app.post("/api/subscribe", async (req, res) => {
  try {
    const { userId, storeId, subscription } = req.body;

    if (!subscription) {
      return res
        .status(400)
        .json({ ok: false, message: "Missing subscription" });
    }

    const key = storeId || userId;
    if (!key) {
      return res
        .status(400)
        .json({ ok: false, message: "Missing userId/storeId" });
    }

    subscriptions[key] = subscription;

    await PushSub.findOneAndUpdate(
      { key },
      { subscription, updatedAt: new Date() },
      { upsert: true, new: true }
    );

    return res.json({ ok: true });
  } catch (err) {
    console.error("subscribe error", err);
    return res.status(500).json({ ok: false });
  }
});

app.post("/api/send-notification", async (req, res) => {
  try {
    const { to, title, body, url } = req.body;

    if (!to)
      return res.status(400).json({ ok: false, message: "Missing 'to'" });

    let sub = subscriptions[to];

    if (!sub) {
      const dbSub = await PushSub.findOne({ key: to }).lean();
      sub = dbSub?.subscription;
    }

    if (!sub)
      return res
        .status(404)
        .json({ ok: false, message: "No subscription found" });

    await webpush.sendNotification(sub, JSON.stringify({ title, body, url }));
    return res.json({ ok: true });
  } catch (err) {
    console.error("send notification error", err);
    return res.status(500).json({ ok: false, message: "Push failed" });
  }
});

// ======================
// Availability Request (PUSH to Store Owner)
// ======================
app.post("/api/availability-request", async (req, res) => {
  try {
    const { storeId, productId, userId, productName, price, storeName } =
      req.body;

    if (!storeId) {
      return res.status(400).json({ ok: false, message: "storeId required" });
    }

    let sub = subscriptions[storeId];

    if (!sub) {
      const dbSub = await PushSub.findOne({ key: storeId }).lean();
      sub = dbSub?.subscription;
    }

    if (!sub) {
      return res.json({
        ok: true,
        skipped: true,
        message: "No subscription for store",
      });
    }

    const payload = {
      title: "🛍️ Availability Request",
      body: `${productName || "A product"} requested${
        price ? ` (₹${price})` : ""
      }`,
      url: `/store-dashboard.html?storeId=${encodeURIComponent(storeId)}`,
      productId,
      userId,
      storeId,
      storeName,
    };

    await webpush.sendNotification(sub, JSON.stringify(payload));

    return res.json({ ok: true, sent: true });
  } catch (err) {
    console.error("availability-request error", err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
});

app.patch("/api/products/:productId", async (req, res) => {

  try {

    const { productId } = req.params;
    const { quantity, hidden } = req.body;

    // Only accept the fields store-dashboard.js actually sends.
    // Undefined fields are left untouched rather than overwritten.
    const update = {};

    if (quantity !== undefined) {
      const q = Number(quantity);
      if (!Number.isFinite(q) || q < 0) {
        return res.status(400).json({
          ok: false,
          message: "quantity must be a non-negative number"
        });
      }
      update.quantity = q;
    }

    if (hidden !== undefined) {
      if (typeof hidden !== "boolean") {
        return res.status(400).json({
          ok: false,
          message: "hidden must be a boolean"
        });
      }
      update.hidden = hidden;
    }

    if (Object.keys(update).length === 0) {
      return res.status(400).json({
        ok: false,
        message: "No valid fields to update"
      });
    }

    const updatedProduct = await Product.findByIdAndUpdate(
      productId,
      { $set: update },
      { new: true }
    );

    if (!updatedProduct) {
      return res.status(404).json({
        ok: false,
        message: "Product not found"
      });
    }

    res.json({
      ok: true,
      product: updatedProduct
    });

  }
  catch (err) {

    console.error("Update Product Error:", err);

    res.status(500).json({
      ok: false,
      message: "Failed to update product"
    });

  }

});

app.delete("/api/products/:productId", async (req, res) => {

  try {

    const { productId } = req.params;

    console.log("Delete request received:", productId);

    const deletedProduct =
      await Product.findByIdAndDelete(productId);

    if (!deletedProduct)
      return res.status(404).json({
        ok: false,
        message: "Product not found"
      });

    res.json({
      ok: true,
      message: "Deleted successfully"
    });

  }
  catch (err) {

    console.error(err);

    res.status(500).json({
      ok: false,
      message: "Delete failed"
    });

  }

});

// ======================
// FRONTEND PAGES
// ======================

app.get("/", (req, res) =>
  res.sendFile(path.join(__dirname, "public", "index.html"))
);
app.get("/add-product", (req, res) =>
  res.sendFile(path.join(__dirname, "public", "addproduct.html"))
);

// ======================
// START SERVER
// ======================
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));

console.log("🔥 CLOUDINARY CONFIG:");
console.log("Cloud Name:", process.env.CLOUDINARY_CLOUD_NAME);
console.log("API Secret Exists:", !!process.env.CLOUDINARY_API_SECRET);