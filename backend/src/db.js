const mongoose = require('mongoose');

// Connects to MongoDB using MONGO_URI from the .env file.
// If the database is unreachable the API can't work, so we stop the process.
async function connectDB() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB connected');
  } catch (err) {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  }
}

module.exports = connectDB;