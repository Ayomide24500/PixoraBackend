"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.databaseConfig = void 0;
const mongoose_1 = require("mongoose");
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const databaseConfig = () => __awaiter(void 0, void 0, void 0, function* () {
    const isProd = process.env.NODE_ENV === "production";
    const mongoUrl = isProd
        ? process.env.MONGO_DB_URL_ONLINE || process.env.MONGODB_URI
        : process.env.MONGO_DB_URL ||
            process.env.MONGODB_URI ||
            "mongodb://127.0.0.1:27017/pixora";
    if (!mongoUrl) {
        throw new Error("Database URI missing: set MONGO_DB_URL / MONGO_DB_URL_ONLINE / MONGODB_URI");
    }
    yield (0, mongoose_1.connect)(mongoUrl);
    console.log("Pixora Database Connected ⚡");
});
exports.databaseConfig = databaseConfig;
