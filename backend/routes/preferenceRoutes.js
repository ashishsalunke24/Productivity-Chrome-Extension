const express = require("express");
const User = require("../models/User");
const auth = require("../middleware/auth");
const { normalizeList } = require("../utils/domain");

const router = express.Router();

router.get("/", auth, async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ message: "User not found" });
  res.json(user.preferences);
});

router.put("/", auth, async (req, res) => {
  const { blockedSites, productiveSites, dailyGoalMinutes } = req.body;

  const nextPreferences = {
    blockedSites: normalizeList(blockedSites),
    productiveSites: normalizeList(productiveSites),
    dailyGoalMinutes: Number(dailyGoalMinutes) || 0,
  };

  const user = await User.findByIdAndUpdate(
    req.user.id,
    { preferences: nextPreferences },
    { new: true, runValidators: true }
  );

  if (!user) return res.status(404).json({ message: "User not found" });
  res.json(user.preferences);
});

module.exports = router;
