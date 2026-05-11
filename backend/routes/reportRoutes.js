const express = require("express");
const Tracking = require("../models/Tracking");
const User = require("../models/User");
const auth = require("../middleware/auth");

const router = express.Router();

function todayString() {
  return new Date().toISOString().slice(0, 10);
}

function classify(domain, productiveSites) {
  return productiveSites.some((site) => domain === site || domain.endsWith(`.${site}`))
    ? "productive"
    : "distracting";
}

router.get("/daily", auth, async (req, res) => {
  const date = req.query.date || todayString();
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ message: "User not found" });

  const entries = await Tracking.find({ userId: req.user.id, date }).sort({ seconds: -1 });
  const productiveSites = user.preferences.productiveSites || [];
  const sites = entries.map((entry) => ({
    domain: entry.domain,
    seconds: entry.seconds,
    category: classify(entry.domain, productiveSites),
  }));

  const totalSeconds = sites.reduce((sum, site) => sum + site.seconds, 0);
  const productiveSeconds = sites
    .filter((site) => site.category === "productive")
    .reduce((sum, site) => sum + site.seconds, 0);

  res.json({
    date,
    totalSeconds,
    productiveSeconds,
    distractingSeconds: totalSeconds - productiveSeconds,
    productivityScore: totalSeconds ? Math.round((productiveSeconds / totalSeconds) * 100) : 0,
    dailyGoalSeconds: (user.preferences.dailyGoalMinutes || 0) * 60,
    sites,
  });
});

module.exports = router;
