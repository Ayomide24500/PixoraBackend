"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authLimiter = exports.strictLimiter = void 0;
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const enums_1 = require("../utils/enums");
exports.strictLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        status: enums_1.Http.Too_Many_Requests,
        success: false,
        message: "Too many attempts from this IP. Please try again after 15 minutes.",
    },
});
exports.authLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        status: enums_1.Http.Too_Many_Requests,
        success: false,
        message: "Too many authentication requests. Please try again shortly.",
    },
});
