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
exports.startServer = exports.app = void 0;
const express_1 = __importDefault(require("express"));
const http_1 = __importDefault(require("http"));
require("dotenv/config");
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
const helmet_1 = __importDefault(require("helmet"));
const morgan_1 = __importDefault(require("morgan"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const express_session_1 = __importDefault(require("express-session"));
const express_mongo_sanitize_1 = require("express-mongo-sanitize");
const connect_mongodb_session_1 = __importDefault(require("connect-mongodb-session"));
const compression_1 = __importDefault(require("compression"));
const hpp_1 = __importDefault(require("hpp"));
const passport_1 = __importDefault(require("passport"));
const mainApp_1 = require("./mainApp");
const databaseConfig_1 = require("./utils/databaseConfig");
const socket_1 = require("./utils/socket");
const seedCategories_1 = require("./utils/seedCategories");
require("./utils/userPassportConfig");
dotenv_1.default.config();
const isProd = process.env.NODE_ENV === "production";
if (isProd && (!process.env.SESSION_SECRET || !process.env.JWT_SECRET)) {
    throw new Error("SESSION_SECRET and JWT_SECRET must be configured in production");
}
const mongoURL = isProd
    ? process.env.MONGO_DB_URL_ONLINE || process.env.MONGODB_URI || ""
    : process.env.MONGO_DB_URL ||
        process.env.MONGODB_URI ||
        "mongodb://127.0.0.1:27017/pixora";
const MongoDBStore = (0, connect_mongodb_session_1.default)(express_session_1.default);
const store = new MongoDBStore({
    uri: mongoURL,
    collection: "sessions",
});
store.on("error", (err) => {
    console.error("Session store error:", err);
});
const allowedOrigins = (isProd
    ? [
        process.env.FRONTEND_URL,
        process.env.APP_URL_DEPLOY,
        process.env.APP_URL_DEPLOY2,
    ]
    : [
        process.env.FRONTEND_URL || "http://localhost:5173",
        process.env.APP_URL || "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]).filter(Boolean);
exports.app = (0, express_1.default)();
const server = http_1.default.createServer(exports.app);
const port = Number(process.env.PORT) || 8080;
exports.app.set("etag", "weak");
exports.app.set("trust proxy", 1);
exports.app.use((0, compression_1.default)({
    level: 6,
    filter: (req, res) => {
        if (req.headers["x-no-compression"])
            return false;
        if (req.headers.accept === "text/event-stream" ||
            res.getHeader("Content-Type") === "text/event-stream") {
            return false;
        }
        return compression_1.default.filter(req, res);
    },
}));
exports.app.use((0, express_session_1.default)({
    secret: process.env.SESSION_SECRET || "pixora-local-session-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
        maxAge: 1000 * 60 * 60 * 24,
        httpOnly: true,
        sameSite: isProd ? "none" : "lax",
        secure: isProd,
    },
    store,
}));
exports.app.use(passport_1.default.initialize());
exports.app.use(passport_1.default.session());
exports.app.use((0, hpp_1.default)());
exports.app.use((0, cors_1.default)({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
    allowedHeaders: [
        "Content-Type",
        "Authorization",
        "x-device-name",
        "x-paystack-signature",
    ],
    methods: ["GET", "PUT", "PATCH", "POST", "DELETE", "OPTIONS"],
}));
exports.app.use((0, cookie_parser_1.default)(process.env.SESSION_SECRET || "pixora-local-session-secret"));
exports.app.use((0, helmet_1.default)());
exports.app.use((0, morgan_1.default)(isProd ? "combined" : "dev"));
exports.app.use(express_1.default.json({
    limit: "5mb",
    verify: (req, _res, buf) => {
        req.rawBody = buf.toString("utf8");
    },
}));
exports.app.use(express_1.default.urlencoded({ extended: true, limit: "5mb" }));
exports.app.use((req, _res, next) => {
    if (req.body) {
        req.body = (0, express_mongo_sanitize_1.sanitize)(req.body);
    }
    if (req.params) {
        req.params = (0, express_mongo_sanitize_1.sanitize)(req.params);
    }
    next();
});
(0, mainApp_1.mainApp)(exports.app);
(0, socket_1.initSocketServer)(server, allowedOrigins);
const startServer = () => __awaiter(void 0, void 0, void 0, function* () {
    yield (0, databaseConfig_1.databaseConfig)();
    yield (0, seedCategories_1.seedDefaultCategories)();
    return new Promise((resolve) => {
        server.listen(port, "0.0.0.0", () => {
            console.clear();
            console.log(`Pixora Backend Connected On Port ${port}`);
            resolve(server);
        });
    });
});
exports.startServer = startServer;
if (require.main === module) {
    (0, exports.startServer)().catch((err) => {
        console.error("Failed to start Pixora backend:", err);
        process.exit(1);
    });
}
process.on("uncaughtException", (error) => {
    console.error("Critical Uncaught Exception Intercepted:", error);
    process.exit(1);
});
process.on("unhandledRejection", (reason) => {
    console.error("Critical Unhandled Rejection Intercepted:", reason);
    server.close(() => {
        process.exit(1);
    });
});
