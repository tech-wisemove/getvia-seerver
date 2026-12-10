
import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config();

const uri = process.env.MONGODB_URI;

if (!uri) {
  console.error("MONGODB_URI is missing from .env");
  process.exit(1);
}

console.log("Starting independent MongoDB diagnostic...");

try {
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 15000,
    connectTimeoutMS: 15000,
    maxPoolSize: 5,
    minPoolSize: 0,
  });

  console.log("SUCCESS: MongoDB connected.");

  const result = await mongoose.connection.db.admin().ping();

  console.log("PING RESULT:", result);

  console.log("Database:", mongoose.connection.name);

  await mongoose.disconnect();

  console.log("Diagnostic completed successfully.");
  process.exit(0);

} catch (error) {
  console.error("DIAGNOSTIC FAILED");
  console.error("Name:", error.name);
  console.error("Message:", error.message);
  console.error("Code:", error.code);
  console.error("Cause:", error.cause);

  if (error.reason) {
    console.error("Topology:", error.reason);
  }

  process.exit(1);
}
