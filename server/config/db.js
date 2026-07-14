const mongoose = require('mongoose');

let mongoServer;
let useMemoryServer = false;

const connectDB = async () => {
  try {
    // First try regular MongoDB connection
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`✅ MongoDB connected: ${conn.connection.host}`);

    mongoose.connection.on('disconnected', () => {
      console.warn('⚠️  MongoDB disconnected. Retrying...');
    });
  } catch (error) {
    console.warn(`⚠️  MongoDB not available: ${error.message}`);
    console.warn('📦 Trying in-memory MongoDB...');

    try {
      const { MongoMemoryServer } = require('mongodb-memory-server');
      mongoServer = await MongoMemoryServer.create();
      const mongoUri = mongoServer.getUri();

      await mongoose.connect(mongoUri);
      console.log(`✅ In-memory MongoDB running: ${mongoServer.getUri()}`);
      useMemoryServer = true;
    } catch (memError) {
      console.error(`❌ In-memory MongoDB failed: ${memError.message}`);
      console.warn('⚠️  Running without database - data will not be persisted');
    }
  }
};

const stopMemoryServer = async () => {
  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = null;
  }
};

module.exports = connectDB;
module.exports.stopMemoryServer = stopMemoryServer;