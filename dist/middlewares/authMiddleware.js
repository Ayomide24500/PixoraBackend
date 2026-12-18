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
exports.requireVerifiedEmail = exports.requireRole = exports.optionalAuth = exports.protect = exports.clearAuthCookie = exports.setAuthCookie = exports.signAuthToken = exports.TOKEN_COOKIE_NAME = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const userModel_1 = __importDefault(require("../app/model/userModel"));
const mainError_1 = require("../error/mainError");
const enums_1 = require("../utils/enums");
exports.TOKEN_COOKIE_NAME = "pixora_token";
const extractToken = (req) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
        return authHeader.slice(7).trim();
    }
    if (req.cookies && req.cookies[exports.TOKEN_COOKIE_NAME]) {
        return String(req.cookies[exports.TOKEN_COOKIE_NAME]);
    }
    return null;
};
const signAuthToken = (payload) => {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error("JWT_SECRET environment variable is not configured");
    }
    return jsonwebtoken_1.default.sign(payload, secret, { expiresIn: "7d" });
};
exports.signAuthToken = signAuthToken;
const setAuthCookie = (res, token) => {
    const isProd = process.env.NODE_ENV === "production";
    res.cookie(exports.TOKEN_COOKIE_NAME, token, {
        httpOnly: true,
        secure: isProd,
        sameSite: isProd ? "none" : "lax",
        path: "/",
        // Keep the cross-site session available in browsers that partition third-party cookies.
        partitioned: isProd,
        maxAge: 7 * 24 * 60 * 60 * 1000,
    });
};
exports.setAuthCookie = setAuthCookie;
const clearAuthCookie = (res) => {
    const isProd = process.env.NODE_ENV === "production";
    res.clearCookie(exports.TOKEN_COOKIE_NAME, {
        httpOnly: true,
        secure: isProd,
        sameSite: isProd ? "none" : "lax",
        path: "/",
        partitioned: isProd,
    });
};
exports.clearAuthCookie = clearAuthCookie;
const protect = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const token = extractToken(req);
        if (!token) {
            return next(new mainError_1.mainError({
                name: "Authentication Error",
                message: "Please sign in to access this resource",
                status: enums_1.Http.Unauthorized,
                success: false,
            }));
        }
        const secret = process.env.JWT_SECRET;
        if (!secret) {
            return next(new mainError_1.mainError({
                name: "Configuration Error",
                message: "Server authentication secret is not configured",
                status: enums_1.Http.Server_Error,
                success: false,
            }));
        }
        const decoded = jsonwebtoken_1.default.verify(token, secret);
        const user = yield userModel_1.default
            .findById(decoded.userId)
            .select("-passwordHash")
            .lean();
        if (!user || !user.isActive) {
            return next(new mainError_1.mainError({
                name: "Authentication Error",
                message: "Account not found or deactivated",
                status: enums_1.Http.Unauthorized,
                success: false,
            }));
        }
        if (user.isSuspended) {
            return next(new mainError_1.mainError({
                name: "Account Suspended",
                message: user.suspensionReason
                    ? `Your account is suspended: ${user.suspensionReason}`
                    : "Your account has been suspended. Contact support.",
                status: enums_1.Http.Forbidden,
                success: false,
            }));
        }
        if (user.passwordChangedAt &&
            decoded.iat &&
            Math.floor(new Date(user.passwordChangedAt).getTime() / 1000) >
                decoded.iat) {
            return next(new mainError_1.mainError({
                name: "Authentication Error",
                message: "Password was recently changed. Please sign in again.",
                status: enums_1.Http.Unauthorized,
                success: false,
            }));
        }
        req.user = {
            userId: String(user._id),
            role: user.role,
            email: user.email,
            fullName: user.fullName,
            isEmailVerified: user.isEmailVerified,
            isActive: user.isActive,
        };
        next();
    }
    catch (error) {
        next(error);
    }
});
exports.protect = protect;
const optionalAuth = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const token = extractToken(req);
        if (!token || !process.env.JWT_SECRET) {
            return next();
        }
        const decoded = jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET);
        const user = yield userModel_1.default
            .findById(decoded.userId)
            .select("-passwordHash")
            .lean();
        if (user && user.isActive && !user.isSuspended) {
            req.user = {
                userId: String(user._id),
                role: user.role,
                email: user.email,
                fullName: user.fullName,
                isEmailVerified: user.isEmailVerified,
                isActive: user.isActive,
            };
        }
        next();
    }
    catch (_a) {
        next();
    }
});
exports.optionalAuth = optionalAuth;
const requireRole = (...roles) => (req, res, next) => {
    if (!req.user) {
        return next(new mainError_1.mainError({
            name: "Authentication Error",
            message: "Authentication required",
            status: enums_1.Http.Unauthorized,
            success: false,
        }));
    }
    if (!roles.includes(req.user.role)) {
        return next(new mainError_1.mainError({
            name: "Authorization Error",
            message: "You do not have permission to perform this action",
            status: enums_1.Http.Forbidden,
            success: false,
        }));
    }
    next();
};
exports.requireRole = requireRole;
const requireVerifiedEmail = (req, res, next) => {
    if (!req.user) {
        return next(new mainError_1.mainError({
            name: "Authentication Error",
            message: "Authentication required",
            status: enums_1.Http.Unauthorized,
            success: false,
        }));
    }
    if (!req.user.isEmailVerified) {
        return next(new mainError_1.mainError({
            name: "Email Verification Required",
            message: "Please verify your email address before performing this action",
            status: enums_1.Http.Forbidden,
            success: false,
        }));
    }
    next();
};
exports.requireVerifiedEmail = requireVerifiedEmail;
