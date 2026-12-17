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

// The one settings document always has this _id. MongoDB's unique index on _id makes it
// impossible to create a second one, even if two requests try at the same moment.
const SETTINGS_ID = new mongoose.Types.ObjectId('000000000000000000000001');

settingsSchema.statics.getSingleton = async function () {
  let settings = await this.findById(SETTINGS_ID);
  if (!settings) {
    try {
      settings = await this.create({ _id: SETTINGS_ID });
    } catch (err) {
      // 11000 = duplicate key: another request created it a moment ago, so read that one
      if (err.code !== 11000) throw err;
      settings = await this.findById(SETTINGS_ID);
    }
  }
  return settings;
};

module.exports = mongoose.model('Settings', settingsSchema);
