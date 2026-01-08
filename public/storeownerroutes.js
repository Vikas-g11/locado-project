const express = require("express");
const bcrypt = require("bcryptjs");
const StoreOwner = require("../models/StoreOwner");

const router = express.Router();

// Store Owner Signup
router.post("/signup", async (req, res) => {
  try {
    const { ownerName, storeName, email, phone, password, storeAddress } = req.body;

    const existing = await StoreOwner.findOne({ email });
    if (existing) return res.status(400).json({ message: "Account already exists" });

    const hashedPassword = await bcrypt.hash(password, 10);

    const newStoreOwner = new StoreOwner({
      ownerName,
      storeName,
      email,
      phone,
      password: hashedPassword,
      storeAddress
    });

    await newStoreOwner.save();
    res.status(201).json({ message: "Store Owner Registered Successfully" });
  } catch (err) {
    res.status(500).json({ message: "Server Error", err });
  }
});

module.exports = router;
