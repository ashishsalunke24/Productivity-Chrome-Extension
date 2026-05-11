const mongoose = require("mongoose");

const preferenceSchema = new mongoose.Schema(
  {
    blockedSites: {
      type: [String],
      default: [],
    },
    productiveSites: {
      type: [String],
      default: [],
    },
    dailyGoalMinutes: {
      type: Number,
      default: 240,
      min: 0,
    },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
    },
    preferences: {
      type: preferenceSchema,
      default: () => ({}),
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
