"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorHandler = void 0;
const mainError_1 = require("./mainError");
const enums_1 = require("../utils/enums");
const isProd = process.env.NODE_ENV === "production";
const errorBuilder = (err, res) => {
    let status = (err === null || err === void 0 ? void 0 : err.status) || enums_1.Http.Server_Error;
    let name = (err === null || err === void 0 ? void 0 : err.name) || "Server Error";
    let message = (err === null || err === void 0 ? void 0 : err.message) || "An unexpected error occurred";
    // Normalize common Mongoose / JWT / Multer errors cleanly
    if ((err === null || err === void 0 ? void 0 : err.name) === "ValidationError") {
        status = enums_1.Http.Bad_Request;
        name = "Validation Error";
        const firstError = Object.values(err.errors || {})[0];
        message = (firstError === null || firstError === void 0 ? void 0 : firstError.message) || message;
    }
    else if ((err === null || err === void 0 ? void 0 : err.name) === "CastError") {
        status = enums_1.Http.Bad_Request;
        name = "Invalid Identifier";
        message = "Invalid resource identifier provided";
    }
    else if ((err === null || err === void 0 ? void 0 : err.code) === 11000) {
        status = enums_1.Http.Conflict;
        name = "Duplicate Record";
        const dupField = Object.keys(err.keyPattern || {})[0] || "field";
        message = `A record with this ${dupField} already exists`;
    }
    else if ((err === null || err === void 0 ? void 0 : err.name) === "JsonWebTokenError") {
        status = enums_1.Http.Unauthorized;
        name = "Authentication Error";
        message = "Invalid authentication token";
    }
    else if ((err === null || err === void 0 ? void 0 : err.name) === "TokenExpiredError") {
        status = enums_1.Http.Unauthorized;
        name = "Token Expired";
        message = "Authentication token has expired";
    }
    else if ((err === null || err === void 0 ? void 0 : err.name) === "MulterError") {
        status = enums_1.Http.Bad_Request;
        name = "Upload Error";
    }
    const payload = {
        name,
        message: isProd && status >= 500
            ? "Internal server error. Please try again later."
            : message,
        success: false,
        status,
    };
    if (!isProd && !(err instanceof mainError_1.mainError)) {
        payload.error = { name: err === null || err === void 0 ? void 0 : err.name, message: err === null || err === void 0 ? void 0 : err.message };
    }
    res.status(status).json(payload);
};
const errorHandler = (err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }
    errorBuilder(err, res);
};
exports.errorHandler = errorHandler;
