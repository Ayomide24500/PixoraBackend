"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.mainApp = void 0;
const mainError_1 = require("./error/mainError");
const enums_1 = require("./utils/enums");
const errorHandler_1 = require("./error/errorHandler");
const authRouter_1 = __importDefault(require("./app/router/authRouter"));
const categoryRouter_1 = __importDefault(require("./app/router/categoryRouter"));
const providerRouter_1 = __importDefault(require("./app/router/providerRouter"));
const bookingRouter_1 = __importDefault(require("./app/router/bookingRouter"));
const paymentRouter_1 = __importDefault(require("./app/router/paymentRouter"));
const messagingRouter_1 = __importDefault(require("./app/router/messagingRouter"));
const notificationRouter_1 = __importDefault(require("./app/router/notificationRouter"));
const reviewRouter_1 = __importDefault(require("./app/router/reviewRouter"));
const disputeRouter_1 = __importDefault(require("./app/router/disputeRouter"));
const favoriteRouter_1 = __importDefault(require("./app/router/favoriteRouter"));
const contactRouter_1 = __importDefault(require("./app/router/contactRouter"));
const adminRouter_1 = __importDefault(require("./app/router/adminRouter"));
const mainApp = (app) => {
    app.get("/pixora/api", (req, res) => {
        res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Welcome to Pixora Marketplace API",
        });
    });
    app.get("/pixora/api/health", (req, res) => {
        res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Pixora API healthy",
            timestamp: new Date().toISOString(),
        });
    });
    app.get("/", (req, res) => {
        res.status(enums_1.Http.Ok).json({
            success: true,
            status: enums_1.Http.Ok,
            message: "Pixora Backend Service Running",
        });
    });
    // Domain API Routes
    app.use("/pixora/api/auth", authRouter_1.default);
    app.use("/pixora/api/categories", categoryRouter_1.default);
    app.use("/pixora/api/providers", providerRouter_1.default);
    app.use("/pixora/api/bookings", bookingRouter_1.default);
    app.use("/pixora/api/payments", paymentRouter_1.default);
    app.use("/pixora/api/messaging", messagingRouter_1.default);
    app.use("/pixora/api/notifications", notificationRouter_1.default);
    app.use("/pixora/api/reviews", reviewRouter_1.default);
    app.use("/pixora/api/disputes", disputeRouter_1.default);
    app.use("/pixora/api/favorites", favoriteRouter_1.default);
    app.use("/pixora/api/contact", contactRouter_1.default);
    app.use("/pixora/api/admin", adminRouter_1.default);
    app.all("*splat", (req, res, next) => {
        next(new mainError_1.mainError({
            name: "Route Error",
            message: `Route Error: ${req.originalUrl} does not exist`,
            status: enums_1.Http.Bad,
            success: false,
        }));
    });
    app.use(errorHandler_1.errorHandler);
};
exports.mainApp = mainApp;
