import { connect } from "mongoose";
import dotenv from "dotenv";
dotenv.config();

export const databaseConfig = async () => {
  const isProd = process.env.NODE_ENV === "production";
  const mongoUrl = isProd
    ? process.env.MONGO_DB_URL_ONLINE || process.env.MONGODB_URI
    : process.env.MONGO_DB_URL ||
      process.env.MONGODB_URI ||
      "mongodb://127.0.0.1:27017/pixora";

  if (!mongoUrl) {
    throw new Error(
      "Database URI missing: set MONGO_DB_URL / MONGO_DB_URL_ONLINE / MONGODB_URI",
    );
  }

  await connect(mongoUrl);
  console.log("Pixora Database Connected ⚡");
};
