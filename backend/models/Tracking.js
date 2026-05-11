const mongoose = require("mongoose");

const trackingSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    domain: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    seconds: {
      type: Number,
      default: 0,
      min: 0,
    },
    date: {
      type: String,
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

trackingSchema.index({ userId: 1, domain: 1, date: 1 }, { unique: true });

module.exports = mongoose.model("Tracking", trackingSchema);
