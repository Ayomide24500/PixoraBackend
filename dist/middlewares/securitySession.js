"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.extractDeviceMetadata = void 0;
const crypto_1 = __importDefault(require("crypto"));
const geoip_lite_1 = __importDefault(require("geoip-lite"));
const extractDeviceMetadata = (req) => {
    const userAgent = req.headers["user-agent"] || "unknown";
    const headerDeviceName = req.headers["x-device-name"];
    const rawIp = req.headers["x-forwarded-for"] || req.ip || "127.0.0.1";
    const firstIp = rawIp.split(",")[0].trim();
    const deviceId = crypto_1.default
        .createHash("md5")
        .update(userAgent + firstIp)
        .digest("hex");
    const geo = geoip_lite_1.default.lookup(firstIp);
    const location = geo ? `${geo.city || ""}, ${geo.country}`.replace(/^,\s*/, "") : "Lagos, Nigeria";
    return {
        deviceId,
        deviceName: headerDeviceName && headerDeviceName !== "undefined"
            ? String(headerDeviceName)
            : userAgent.slice(0, 60),
        location,
        ipAddress: firstIp,
    };
};
exports.extractDeviceMetadata = extractDeviceMetadata;
