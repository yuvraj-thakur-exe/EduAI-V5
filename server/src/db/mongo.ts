import dns from "node:dns";
import mongoose from "mongoose";
import { config } from "../config/env.js";

// Ensure DNS resolves SRV records properly on Windows networks
try {
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
  dns.setDefaultResultOrder("ipv4first");
} catch {
  // Ignore in environments where setting DNS servers is restricted
}

let isConnected = false;
let lastError: string | null = null;

export async function connectMongoDB(): Promise<boolean> {
  if (isConnected) {
    return true;
  }

  if (!config.mongodbUri) {
    lastError = "MONGODB_URI not configured; using persistent local store";
    console.log("[MongoDB] MONGODB_URI not set; running with persistent local database.");
    return false;
  }

  try {
    console.log("[MongoDB] Connecting to MongoDB cluster...");
    await mongoose.connect(config.mongodbUri, {
      serverSelectionTimeoutMS: 4000,
      socketTimeoutMS: 30000,
      autoIndex: true,
    });

    isConnected = true;
    lastError = null;
    console.log(
      `[MongoDB] Connected successfully to host: ${mongoose.connection.host}, database: ${mongoose.connection.name}`
    );

    mongoose.connection.on("error", (err) => {
      console.error("[MongoDB] Connection error:", err.message);
      isConnected = false;
      lastError = err.message;
    });

    mongoose.connection.on("disconnected", () => {
      console.warn("[MongoDB] Disconnected from MongoDB.");
      isConnected = false;
    });

    return true;
  } catch (error: any) {
    lastError = error.message;
    console.warn("[MongoDB] Connection unavailable, using persistent local store:", error.message);
    return false;
  }
}

export function getMongoStatus() {
  return {
    connected: mongoose.connection.readyState === 1,
    readyState: mongoose.connection.readyState,
    host: mongoose.connection.host || null,
    name: mongoose.connection.name || null,
    error: lastError,
  };
}
