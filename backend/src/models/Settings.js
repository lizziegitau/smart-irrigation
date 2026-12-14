const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
  {
    mode: { type: String, enum: ['auto', 'manual'], default: 'auto' },
    manualPump: { type: Boolean, default: false },
    moistureMin: { type: Number, min: 0, max: 100, default: 35 },
    moistureMax: { type: Number, min: 0, max: 100, default: 60 },
  },
  { timestamps: true, versionKey: false }
);

settingsSchema.statics.getSingleton = async function () {
  let settings = await this.findOne();
  if (!settings) {
    settings = await this.create({});
  }
  return settings;
};

module.exports = mongoose.model('Settings', settingsSchema);
