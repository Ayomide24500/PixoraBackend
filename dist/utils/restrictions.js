"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.forgotPasswordLimiter = void 0;
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const enums_1 = require("./enums");
exports.forgotPasswordLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 10,
    message: {
        status: enums_1.Http.Too_Many_Requests,
        success: false,
        message: "Too many reset requests. Please try again later.",
    },
    standardHeaders: true,
    legacyHeaders: false,
});
