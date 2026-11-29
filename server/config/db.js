const mongoose = require('mongoose');

let cachedPromise = null;

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return true;
  }

  try {
    const connStr = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/northbengal_buzz';

    if (!cachedPromise) {
      cachedPromise = mongoose.connect(connStr, {
        serverSelectionTimeoutMS: 5000
      });
    }

    await cachedPromise;
    return true;
  } catch (error) {
    cachedPromise = null;
    console.warn('⚠️ Could not connect to MongoDB instance:', error.message);
    return false;
  }
};

module.exports = connectDB;
