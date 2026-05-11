const express = require("express");
const Tracking = require("../models/Tracking");
const auth = require("../middleware/auth");
const { normalizeDomain } = require("../utils/domain");

const router = express.Router();

function todayString() {
  return new Date().toISOString().slice(0, 10);
}

router.post("/sync", auth, async (req, res) => {
  try {
    const entries = Array.isArray(req.body.entries) ? req.body.entries : [];
    const operations = entries
      .map((entry) => ({
        domain: normalizeDomain(entry.domain),
        seconds: Math.max(0, Number(entry.seconds) || 0),
        date: entry.date || todayString(),
      }))
      .filter((entry) => entry.domain && entry.seconds > 0)
      .map((entry) => ({
        updateOne: {
          filter: { userId: req.user.id, domain: entry.domain, date: entry.date },
          update: { $inc: { seconds: entry.seconds } },
          upsert: true,
        },
      }));

    if (operations.length) {
      await Tracking.bulkWrite(operations);
    }

    res.json({ synced: operations.length });
  } catch (error) {
    res.status(500).json({ message: "Tracking sync failed", error: error.message });
  }
});

router.get("/", auth, async (req, res) => {
  const { date = todayString(), days } = req.query;
  const query = { userId: req.user.id };

  if (days) {
    const start = new Date();
    start.setDate(start.getDate() - (Number(days) - 1));
    query.date = { $gte: start.toISOString().slice(0, 10), $lte: todayString() };
  } else {
    query.date = date;
  }

  const entries = await Tracking.find(query).sort({ seconds: -1, domain: 1 });
  res.json(entries);
});

module.exports = router;
