// server.js
import express from "express";
import path from "path";
import mongoose from "mongoose";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import cors from "cors";
import { fileURLToPath } from "url";
import { v2 as cloudinary } from "cloudinary";
import multer from "multer";
import streamifier from "streamifier";
import fetch from "node-fetch";


dotenv.config();
const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  cors({
    origin: "*",
    methods: ["GET", "POST", "DELETE", "PUT", "OPTIONS"],
  })
);

// Helper: treat common static file extensions as "public assets"
function isStaticAsset(p) {
  return /\.(css|js|png|jpe?g|svg|ico|webp|woff2?|map|json)$/.test(p);
}

// LOGIN PROTECTION
// NOTE: placed BEFORE static serving so we can redirect unauthenticated HTML requests.
// We explicitly allow API calls, login/signup pages, and static asset requests.

// Serve static files
app.use(express.static(path.join(__dirname, "public")));

// MongoDB
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("✅ MongoDB Connected"))
  .catch((err) => console.error("❌ MongoDB Error:", err));
  mongoose.connection.once("open", async () => {
  try {
    await Store.createIndexes();
    console.log("✅ Store geo index ensured");
  } catch (err) {
    console.error("❌ Index creation failed", err);
  }
});


// Cloudinary config (keep - used for product images)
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

// Schemas

const userSchema = new mongoose.Schema({
  name: String,
  email: { type: String, unique: true },
  password: String,
  role: { type: String, enum: ["customer", "store_owner"], default: "customer" },
  createdAt: { type: Date, default: Date.now },

  // NEW PROFILE FIELDS
  phone: { type: String, default: "" },
  bio: { type: String, default: "" },
  avatar: { type: String, default: "" }, // cloudinary image url
  latitude: { type: Number, default: null },
  longitude: { type: Number, default: null },
});

const User = mongoose.model("User", userSchema);
const storeSchema = new mongoose.Schema({
  ownerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User"
  },

  storeName: String,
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
      type: String, // gps | address
      default: "address"
    }
  },

  views: {
    type: Number,
    default: 0
  },

  createdAt: {
    type: Date,
    default: Date.now
  }
});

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

  quantity: { type: Number, default: 0 },   // ⭐ REQUIRED FOR STOCK
  hidden: { type: Boolean, default: false }, // ⭐ REQUIRED FOR HIDE/UNHIDE

  createdAt: { type: Date, default: Date.now },
});
const Product = mongoose.model("Product", productSchema);


// Get all stores (optionally with lat/lon)
app.get("/api/stores", async (req, res) => {
  try {
    const { lat, lon } = req.query;

    if (!lat || !lon) {
      const stores = await Store.find().lean();
      return res.json({ stores });
    }

    const userLat = Number(lat);
    const userLon = Number(lon);

    const stores = await Store.aggregate([
      {
        $geoNear: {
          near: {
            type: "Point",
            coordinates: [userLon, userLat]
          },
          distanceField: "distance",
          spherical: true,
          distanceMultiplier: 0.001 // meters → km
        }
      }
    ]);

    res.json({ stores });
  } catch (err) {
    console.error("geo store fetch error", err);
    res.status(500).json({ message: "Server error" });
  }
});

// Increment store view
app.post("/api/store/:id/view", async (req, res) => {
  try {
    const id = req.params.id;
    const store = await Store.findByIdAndUpdate(id, { $inc: { views: 1 } }, { new: true });
    if (!store) return res.status(404).json({ ok: false, message: "Store not found" });
    res.json({ ok: true, views: store.views });
  } catch (err) {
    console.error("increment view error", err);
    res.status(500).json({ ok: false });
  }
});

// Store analytics
app.get("/api/store/:id/analytics", async (req, res) => {
  try {
    const id = req.params.id;
    const store = await Store.findById(id).lean();
    if (!store) return res.status(404).json({ ok: false, message: "Store not found" });
    const productCount = await Product.countDocuments({ storeId: id });
    res.json({ ok: true, views: store.views || 0, productCount });
  } catch (err) {
    console.error("store analytics error", err);
    res.status(500).json({ ok: false, message: "Server error" });
  }
});

// Signup
app.post("/api/signup", async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    const exists = await User.findOne({ email });
    if (exists) return res.json({ exists: true, message: "Email already registered" });

    const hashed = await bcrypt.hash(password, 10);
    const user = await new User({ name, email, password: hashed, role }).save();

    res.json({ ok: true, userId: user._id });
  } catch (err) {
    console.error("Signup Error:", err);
    res.status(500).json({ message: "Signup failed" });
  }
});

// Login
app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ ok: false, message: "User not found" });

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ ok: false, message: "Wrong password" });

    // Set cookie so subsequent requests are allowed by ensureLoggedIn
    // Cookie is simple: auth=true; in production consider proper sessions or JWT

    res.json({ ok: true, userId: user._id, role: user.role });
  } catch (err) {
    console.error("Login Error:", err);
    res.status(500).json({ message: "Login failed" });
  }
});
// Get User Profile
// Save customer location
app.post("/api/save-location", async (req, res) => {
  try {
    const { userId, lat, lon } = req.body;

    if (!userId) return res.status(400).json({ ok: false, message: "Missing userId" });

    await User.findByIdAndUpdate(userId, {
      latitude: parseFloat(lat),
      longitude: parseFloat(lon)
    });

    res.json({ ok: true });
  } catch (err) {
    console.error("Location save error", err);
    res.status(500).json({ ok: false });
  }
});
app.get("/api/user/:id", async (req, res) => {
  try {
    const user = await User.findById(req.params.id).lean();
    if (!user) return res.json({ ok: false });

    res.json({ ok: true, user });
  } catch (err) {
    console.error("profile error", err);
    res.json({ ok: false });
  }
});


// Open store (used by modal "Open Store" to fetch storeId)
app.post("/api/open-store", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ ok: false, message: "Missing fields" });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ ok: false, message: "Invalid credentials" });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ ok: false, message: "Invalid credentials" });
    }

    // FIX: support both ObjectId and string match
    const store = await Store.findOne({ ownerId: user._id });

    if (!store) {
      return res.status(404).json({ ok: false, message: "No store found for this account" });
    }

    return res.json({ ok: true, storeId: store._id.toString() });

  } catch (err) {
    console.error("open-store error", err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
});

// Setup store (STRICT GPS ONLY)
app.post("/api/setup-store", async (req, res) => {
  try {
    const {
      ownerName,
      storeName,
      email,
      password,
      contact,
      locArea,
      locRoad,
      locPincode,
      locFull,
      lat,
      lon
    } = req.body;

    if (!ownerName || !storeName || !email || !password) {
      return res.status(400).json({
        ok: false,
        message: "Missing fields"
      });
    }

    // 1️⃣ Find or create owner
    let owner = await User.findOne({ email });
    if (!owner) {
      const hashed = await bcrypt.hash(password, 10);
      owner = await new User({
        name: ownerName.trim(),
        email: email.trim(),
        password: hashed,
        role: "store_owner"
      }).save();
    }

    // 2️⃣ Prevent duplicate store
    const existingStore = await Store.findOne({ ownerId: owner._id });
    if (existingStore) {
      return res.json({
        ok: true,
        exists: true,
        storeId: existingStore._id.toString()
      });
    }

    // 3️⃣ STRICT LOCATION RULE (NO GUESSING)
    if (!lat || !lon) {
      return res.status(400).json({
        ok: false,
        message: "Store location required. Please allow GPS at store."
      });
    }

    const coordinates = [Number(lon), Number(lat)];

    // 4️⃣ Create store
    const store = await new Store({
      ownerId: owner._id,
      storeName: storeName.trim(),
      contact: contact || "",
      addressText: {
        area: locArea || "",
        road: locRoad || "",
        pincode: locPincode || "",
        fullAddress: locFull || ""
      },
      storeLocation: {
        type: "Point",
        coordinates,
        source: "gps"
      }
    }).save();

    return res.json({
      ok: true,
      created: true,
      storeId: store._id.toString()
    });

  } catch (err) {
    console.error("setup-store error", err);
    return res.status(500).json({
      ok: false,
      message: "Server error"
    });
  }
});

// Upload product (uploads images to Cloudinary)
const upload = multer({ storage: multer.memoryStorage() });
app.post("/api/upload-product", upload.array("images", 5), async (req, res) => {
  try {
    const { storeId, name, price, desc, category, sizes, fabric } = req.body;
    const uploadedImages = [];

    for (const file of req.files) {
      const url = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder: `locado/${storeId}` },
          (err, result) => (err ? reject(err) : resolve(result.secure_url))
        );
        streamifier.createReadStream(file.buffer).pipe(stream);
      });
      uploadedImages.push(url);
    }

    const product = await new Product({
      storeId,
      name,
      price,
      desc,
      category,
      fabric,
      sizes: JSON.parse(sizes || "[]"),
      images: uploadedImages,
    }).save();

    res.json({ ok: true, productId: product._id });
  } catch (err) {
    console.error("Product Upload Error:", err);
    res.status(500).json({ message: "Product upload failed" });
  }
});

// Fetch products
app.get("/api/products", async (req, res) => {
  const { storeId } = req.query;
  const products = await Product.find({ storeId }).sort({ createdAt: -1 });
  res.json({ products });
});
app.delete("/api/products/:id", async (req, res) => {
  try {
    await Product.findByIdAndDelete(req.params.id);
    return res.json({ ok: true });
  } catch (err) {
    console.error("Delete product error:", err);
    return res.json({ ok: false, message: "Delete failed" });
  }
});
app.patch("/api/products/:id", async (req, res) => {
  try {
    const updated = await Product.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    );
    return res.json({ ok: true, product: updated });
  } catch (err) {
    console.error("Update product error:", err);
    return res.json({ ok: false, message: "Update failed" });
  }
});
app.get("/api/products/item/:id", async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    return res.json({ ok: true, product });
  } catch (err) {
    console.error("Get product error:", err);
    return res.json({ ok: false, message: "Not found" });
  }
});

// Fetch single product
app.get("/api/product", async (req, res) => {
  try {
    const id = req.query.id;
    if (!id) return res.json({ ok: false });

    const product = await Product.findById(id);
    if (!product) return res.json({ ok: false });

    res.json({ ok: true, product });
  } catch (err) {
    console.error("product fetch error", err);
    res.json({ ok: false });
  }
});

// Frontend pages
app.get("/", (req, res) =>
  res.sendFile(path.join(__dirname, "public", "index.html"))
);

app.get("/add-product", (req, res) =>
  res.sendFile(path.join(__dirname, "public", "addproduct.html"))
);
app.get("/api/search", async (req, res) => {
  try {
    const q = req.query.q?.trim();
    if (!q) return res.json({ products: [] });

    const products = await Product.find({
      name: { $regex: q, $options: "i" }   // case insensitive search
    });

    res.json({ products });
  } catch (err) {
    console.error("SEARCH ERROR:", err);
    res.status(500).json({ message: "Search failed" });
  }
});
// SERVER START — MUST BE LAST
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));


console.log("🔥 CLOUDINARY CONFIG:");
console.log("Cloud Name:", process.env.CLOUDINARY_CLOUD_NAME);
console.log("API Key:", process.env.CLOUDINARY_API_KEY);
console.log("API Secret Exists:", !!process.env.CLOUDINARY_API_SECRET);
