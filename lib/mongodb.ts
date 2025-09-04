import mongoose from "mongoose";
import { logger } from "./logger";

const MONGO_URI = process.env.MONGODB_URI;

if (!MONGO_URI) {
  throw new Error("Missing MONGODB_URI environment variable");
}

// Connection configuration for production
const mongooseOptions = {
  dbName: "interview-ai",
  // Connection pool settings
  maxPoolSize: 10, // Maximum number of connections
  minPoolSize: 2,  // Minimum number of connections
  maxIdleTimeMS: 30000, // Close connections after 30 seconds of inactivity
  serverSelectionTimeoutMS: 5000, // How long to try selecting a server
  socketTimeoutMS: 45000, // How long a send or receive on a socket can take
  // Retry configuration
  retryWrites: true,
  retryReads: true,
};

// Global connection state
let isConnected = false;

export const connectDB = async (): Promise<void> => {
  try {
    // If already connected, return immediately
    if (isConnected && mongoose.connection.readyState === 1) {
      logger.debug("MongoDB: Using existing connection");
      return;
    }

    // If connection is in progress, wait for it
    if (mongoose.connection.readyState === 2) {
      logger.debug("MongoDB: Connection in progress, waiting...");
      await new Promise((resolve) => {
        mongoose.connection.once('connected', resolve);
      });
      return;
    }

    logger.info("MongoDB: Establishing new connection");
    
    await mongoose.connect(MONGO_URI, mongooseOptions);
    
    isConnected = true;
    logger.info("MongoDB: Connected successfully");

    // Handle connection events
    mongoose.connection.on('error', (error) => {
      logger.error("MongoDB connection error", error);
      isConnected = false;
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn("MongoDB disconnected");
      isConnected = false;
    });

    mongoose.connection.on('reconnected', () => {
      logger.info("MongoDB reconnected");
      isConnected = true;
    });

  } catch (error) {
    logger.error("MongoDB connection failed", error);
    isConnected = false;
    
    // In production, don't exit the process, let the error bubble up
    if (process.env.NODE_ENV === 'production') {
      throw error;
    } else {
      process.exit(1);
    }
  }
};

// Graceful shutdown
export const disconnectDB = async (): Promise<void> => {
  try {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
      isConnected = false;
      logger.info("MongoDB: Connection closed");
    }
  } catch (error) {
    logger.error("Error closing MongoDB connection", error);
  }
};

// Health check
export const isDBConnected = (): boolean => {
  return isConnected && mongoose.connection.readyState === 1;
};

// Connection statistics
export const getDBStats = async () => {
  try {
    if (!isDBConnected()) {
      return {
        connected: false,
        error: 'Database not connected',
        readyState: mongoose.connection.readyState,
      };
    }

    const db = mongoose.connection.db;
    if (!db) {
      return {
        connected: false,
        error: 'Database instance not available',
        readyState: mongoose.connection.readyState,
      };
    }

    const [stats, serverStatus] = await Promise.all([
      db.stats(),
      db.admin().serverStatus().catch(() => null), // May fail in some environments
    ]);

    return {
      connected: true,
      readyState: mongoose.connection.readyState,
      host: mongoose.connection.host,
      port: mongoose.connection.port,
      database: mongoose.connection.name,
      collections: Object.keys(mongoose.connection.collections),
      stats: {
        collections: stats.collections,
        indexes: stats.indexes,
        dataSize: stats.dataSize,
        indexSize: stats.indexSize,
        storageSize: stats.storageSize,
        avgObjSize: stats.avgObjSize,
      },
      connections: serverStatus?.connections || null,
    };
  } catch (error: any) {
    logger.error('Failed to get database stats', error);
    return {
      connected: false,
      error: error.message,
      readyState: mongoose.connection.readyState,
    };
  }
};

// Database performance monitoring
export const getPerformanceMetrics = async () => {
  if (!isDBConnected()) {
    return null;
  }

  try {
    const db = mongoose.connection.db;
    if (!db) {
      return null;
    }
    
    const admin = db.admin();
    
    // Get current operations (may not work in all environments)
    const currentOp = await admin.command({ currentOp: 1, active: true }).catch(() => ({ inprog: [] }));
    
    return {
      activeOperations: currentOp.inprog?.length || 0,
      connectionCount: mongoose.connection.readyState,
      timestamp: new Date(),
    };
  } catch (error) {
    logger.error('Failed to get performance metrics', error);
    return null;
  }
};

// Ensure indexes are created
export const ensureIndexes = async (): Promise<void> => {
  if (!isDBConnected()) {
    throw new Error('Database not connected');
  }

  try {
    await mongoose.connection.syncIndexes();
    logger.info('Database indexes synchronized');
  } catch (error) {
    logger.error('Failed to synchronize indexes', error);
    throw error;
  }
};
