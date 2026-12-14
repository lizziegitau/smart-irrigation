const mongoose = require('mongoose');

// What one sensor reading looks like, with validation rules.
// The error messages are sent back to the user as { "error": "..." }.
const readingSchema = new mongoose.Schema(
  {
    deviceId: {
      type: String,
      required: [true, 'deviceId is required'],
      trim: true,
    },
    soilMoisture: {
      type: Number,
      required: [true, 'soilMoisture is required'],
      cast: 'soilMoisture must be a number',
      min: [0, 'soilMoisture must be between 0 and 100'],
      max: [100, 'soilMoisture must be between 0 and 100'],
    },
    temperature: {
      type: Number,
      required: [true, 'temperature is required'],
      cast: 'temperature must be a number',
      min: [-10, 'temperature must be between -10 and 60'],
      max: [60, 'temperature must be between -10 and 60'],
    },
    humidity: {
      type: Number,
      required: [true, 'humidity is required'],
      cast: 'humidity must be a number',
      min: [0, 'humidity must be between 0 and 100'],
      max: [100, 'humidity must be between 0 and 100'],
    },
    waterLevel: {
      type: String,
      required: [true, 'waterLevel is required'],
      enum: {
        values: ['OK', 'LOW'],
        message: "waterLevel must be 'OK' or 'LOW'",
      },
    },
    pumpOn: {
      type: Boolean,
      required: [true, 'pumpOn is required'],
      cast: 'pumpOn must be true or false',
    },
  },
  // timestamps adds createdAt/updatedAt; versionKey: false removes __v
  { timestamps: true, versionKey: false }
);

// Makes history queries (newest/oldest by time) fast
readingSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Reading', readingSchema);
