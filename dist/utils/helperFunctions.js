"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.detectOffPlatformAttempt = exports.MODERATION_CONFIG = exports.calculatePixoraFees = exports.toMajorUnits = exports.toMinorUnits = exports.PROVIDER_COMMISSION_BPS = exports.CUSTOMER_FEE_BPS = exports.generateBookingReference = exports.hashToken = exports.generateSecureToken = exports.generateOtpCode = exports.cleanText = exports.toLagosTime = exports.formatPhoneNumber = exports.checkObjectID = exports.extractPublicId = void 0;
const crypto_1 = __importDefault(require("crypto"));
const mongoose_1 = __importDefault(require("mongoose"));
const he_1 = __importDefault(require("he"));
const enums_1 = require("./enums");
// -------------------- MEDIA & ID HELPERS --------------------
const extractPublicId = (url) => {
    if (!url)
        return null;
    const parts = url.split("/");
    const filename = parts[parts.length - 1];
    return filename ? filename.split(".")[0] : null;
};
exports.extractPublicId = extractPublicId;
const checkObjectID = (ids) => {
    if (!ids)
        return false;
    if (Array.isArray(ids)) {
        if (ids.length === 0)
            return false;
        return ids.every((id) => typeof id === "string" && mongoose_1.default.Types.ObjectId.isValid(id));
    }
    return typeof ids === "string" && mongoose_1.default.Types.ObjectId.isValid(ids);
};
exports.checkObjectID = checkObjectID;
// -------------------- FORMATTING HELPERS --------------------
const formatPhoneNumber = (phone) => {
    if (!phone)
        return "";
    let cleaned = phone.replace(/\D/g, "");
    if (cleaned.startsWith("00")) {
        cleaned = cleaned.slice(2);
    }
    if (cleaned.startsWith("0")) {
        cleaned = "234" + cleaned.slice(1);
    }
    if (!cleaned.startsWith("234")) {
        cleaned = "234" + cleaned;
    }
    return cleaned;
};
exports.formatPhoneNumber = formatPhoneNumber;
const toLagosTime = (date) => {
    return new Date(new Date(date).toLocaleString("en-US", { timeZone: "Africa/Lagos" }));
};
exports.toLagosTime = toLagosTime;
const cleanText = (text) => {
    if (!text)
        return "";
    return he_1.default
        .decode(String(text))
        .replace(/\uFFFD/g, "")
        .replace(/\s{2,}/g, " ")
        .trim();
};
exports.cleanText = cleanText;
// -------------------- SECURITY & TOKEN HELPERS --------------------
const generateOtpCode = () => {
    return crypto_1.default.randomInt(100000, 1000000).toString();
};
exports.generateOtpCode = generateOtpCode;
const generateSecureToken = (bytes = 32) => {
    return crypto_1.default.randomBytes(bytes).toString("hex");
};
exports.generateSecureToken = generateSecureToken;
const hashToken = (rawToken) => {
    return crypto_1.default.createHash("sha256").update(rawToken).digest("hex");
};
exports.hashToken = hashToken;
const generateBookingReference = () => {
    const num = crypto_1.default.randomInt(10000, 999999);
    return `PX-${num}`;
};
exports.generateBookingReference = generateBookingReference;
// -------------------- FINANCIAL HELPERS (MINOR CURRENCY UNITS) --------------------
// All calculations use integer minor units (e.g., kobo = NGN * 100) to avoid floating-point drift.
exports.CUSTOMER_FEE_BPS = 1000; // 10.00%
exports.PROVIDER_COMMISSION_BPS = 1000; // 10.00%
const toMinorUnits = (majorAmount) => {
    if (!Number.isFinite(majorAmount) || majorAmount < 0)
        return 0;
    return Math.round(majorAmount * 100);
};
exports.toMinorUnits = toMinorUnits;
const toMajorUnits = (minorAmount) => {
    if (!Number.isFinite(minorAmount))
        return 0;
    return Math.round(minorAmount) / 100;
};
exports.toMajorUnits = toMajorUnits;
const calculatePixoraFees = (serviceAmountMajor, currency = "NGN") => {
    const serviceAmountMinor = (0, exports.toMinorUnits)(serviceAmountMajor);
    const customerFeeMinor = Math.round((serviceAmountMinor * exports.CUSTOMER_FEE_BPS) / 10000);
    const customerTotalMinor = serviceAmountMinor + customerFeeMinor;
    const providerCommissionMinor = Math.round((serviceAmountMinor * exports.PROVIDER_COMMISSION_BPS) / 10000);
    const providerNetMinor = serviceAmountMinor - providerCommissionMinor;
    return {
        currency,
        serviceAmountMinor,
        customerFeeMinor,
        customerTotalMinor,
        providerCommissionMinor,
        providerNetMinor,
        serviceAmount: (0, exports.toMajorUnits)(serviceAmountMinor),
        customerFee: (0, exports.toMajorUnits)(customerFeeMinor),
        customerTotal: (0, exports.toMajorUnits)(customerTotalMinor),
        providerCommission: (0, exports.toMajorUnits)(providerCommissionMinor),
        providerNet: (0, exports.toMajorUnits)(providerNetMinor),
    };
};
exports.calculatePixoraFees = calculatePixoraFees;
exports.MODERATION_CONFIG = {
    enabled: process.env.MODERATION_DETECTION_ENABLED !== "false",
};
const detectOffPlatformAttempt = (messageContent) => {
    if (!exports.MODERATION_CONFIG.enabled || !messageContent) {
        return { flagged: false, flagTypes: [], matchedSignals: [] };
    }
    const text = messageContent.toLowerCase();
    const flagTypes = new Set();
    const matchedSignals = [];
    // Phone number pattern (Nigerian or international 10-14 digits)
    const phonePattern = /(?:\+?234|0)[789]\d{9}|\b\d{10,13}\b/g;
    const phoneMatches = messageContent.match(phonePattern);
    if (phoneMatches && phoneMatches.length > 0) {
        flagTypes.add(enums_1.ModerationFlagType.OFF_PLATFORM_CONTACT);
        matchedSignals.push("phone_number_pattern");
    }
    // Email pattern
    const emailPattern = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
    if (emailPattern.test(messageContent)) {
        flagTypes.add(enums_1.ModerationFlagType.OFF_PLATFORM_CONTACT);
        matchedSignals.push("email_pattern");
    }
    // Explicit off-platform chat redirection phrases
    const contactKeywords = [
        "whatsapp me",
        "chat on whatsapp",
        "message me on whatsapp",
        "send your whatsapp",
        "dm me on ig",
        "dm on instagram",
        "telegram me",
        "call my number",
    ];
    for (const kw of contactKeywords) {
        if (text.includes(kw)) {
            flagTypes.add(enums_1.ModerationFlagType.OFF_PLATFORM_CONTACT);
            matchedSignals.push(kw);
        }
    }
    // Explicit bypass / direct bank transfer evasion phrases
    const paymentBypassKeywords = [
        "pay outside pixora",
        "skip pixora",
        "avoid pixora fee",
        "cancel on pixora",
        "book outside",
        "send to my opay",
        "send to my kuda",
        "send to my gtbank",
        "send to my access bank",
        "pay cash only",
        "account number is",
    ];
    for (const kw of paymentBypassKeywords) {
        if (text.includes(kw)) {
            flagTypes.add(enums_1.ModerationFlagType.OFF_PLATFORM_PAYMENT);
            flagTypes.add(enums_1.ModerationFlagType.BOOKING_BYPASS_ATTEMPT);
            matchedSignals.push(kw);
        }
    }
    return {
        flagged: flagTypes.size > 0,
        flagTypes: Array.from(flagTypes),
        matchedSignals: Array.from(new Set(matchedSignals)),
    };
};
exports.detectOffPlatformAttempt = detectOffPlatformAttempt;
