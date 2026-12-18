import crypto from "crypto";
import mongoose from "mongoose";
import he from "he";
import { ModerationFlagType } from "./enums";
import { IPaymentBreakdown } from "./interfaces";

// -------------------- MEDIA & ID HELPERS --------------------

export const extractPublicId = (url: string): string | null => {
  if (!url) return null;
  const parts = url.split("/");
  const filename = parts[parts.length - 1];
  return filename ? filename.split(".")[0] : null;
};

type ObjectIdInput = string | string[];

export const checkObjectID = (ids: ObjectIdInput): boolean => {
  if (!ids) return false;

  if (Array.isArray(ids)) {
    if (ids.length === 0) return false;
    return ids.every(
      (id) => typeof id === "string" && mongoose.Types.ObjectId.isValid(id),
    );
  }

  return typeof ids === "string" && mongoose.Types.ObjectId.isValid(ids);
};

// -------------------- FORMATTING HELPERS --------------------

export const formatPhoneNumber = (phone: string): string => {
  if (!phone) return "";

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

export const toLagosTime = (date: Date | string): Date => {
  return new Date(
    new Date(date).toLocaleString("en-US", { timeZone: "Africa/Lagos" }),
  );
};

export const cleanText = (text: string): string => {
  if (!text) return "";
  return he
    .decode(String(text))
    .replace(/\uFFFD/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
};

// -------------------- SECURITY & TOKEN HELPERS --------------------

export const generateOtpCode = (): string => {
  return crypto.randomInt(100000, 1000000).toString();
};

export const generateSecureToken = (bytes = 32): string => {
  return crypto.randomBytes(bytes).toString("hex");
};

export const hashToken = (rawToken: string): string => {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
};

export const generateBookingReference = (): string => {
  const num = crypto.randomInt(10000, 999999);
  return `PX-${num}`;
};

// -------------------- FINANCIAL HELPERS (MINOR CURRENCY UNITS) --------------------
// All calculations use integer minor units (e.g., kobo = NGN * 100) to avoid floating-point drift.

export const CUSTOMER_FEE_BPS = 1000; // 10.00%
export const PROVIDER_COMMISSION_BPS = 1000; // 10.00%

export const toMinorUnits = (majorAmount: number): number => {
  if (!Number.isFinite(majorAmount) || majorAmount < 0) return 0;
  return Math.round(majorAmount * 100);
};

export const toMajorUnits = (minorAmount: number): number => {
  if (!Number.isFinite(minorAmount)) return 0;
  return Math.round(minorAmount) / 100;
};

export const calculatePixoraFees = (
  serviceAmountMajor: number,
  currency = "NGN",
): IPaymentBreakdown => {
  const serviceAmountMinor = toMinorUnits(serviceAmountMajor);
  const customerFeeMinor = Math.round(
    (serviceAmountMinor * CUSTOMER_FEE_BPS) / 10000,
  );
  const customerTotalMinor = serviceAmountMinor + customerFeeMinor;
  const providerCommissionMinor = Math.round(
    (serviceAmountMinor * PROVIDER_COMMISSION_BPS) / 10000,
  );
  const providerNetMinor = serviceAmountMinor - providerCommissionMinor;

  return {
    currency,
    serviceAmountMinor,
    customerFeeMinor,
    customerTotalMinor,
    providerCommissionMinor,
    providerNetMinor,
    serviceAmount: toMajorUnits(serviceAmountMinor),
    customerFee: toMajorUnits(customerFeeMinor),
    customerTotal: toMajorUnits(customerTotalMinor),
    providerCommission: toMajorUnits(providerCommissionMinor),
    providerNet: toMajorUnits(providerNetMinor),
  };
};

// -------------------- OFF-PLATFORM MODERATION HELPER --------------------
// Configurable keyword & pattern detector used for soft warnings and audit logging only.
// Never auto-suspends accounts.

export interface OffPlatformDetectionResult {
  flagged: boolean;
  flagTypes: ModerationFlagType[];
  matchedSignals: string[];
}

export const MODERATION_CONFIG = {
  enabled: process.env.MODERATION_DETECTION_ENABLED !== "false",
};

export const detectOffPlatformAttempt = (
  messageContent: string,
): OffPlatformDetectionResult => {
  if (!MODERATION_CONFIG.enabled || !messageContent) {
    return { flagged: false, flagTypes: [], matchedSignals: [] };
  }

  const text = messageContent.toLowerCase();
  const flagTypes = new Set<ModerationFlagType>();
  const matchedSignals: string[] = [];

  // Phone number pattern (Nigerian or international 10-14 digits)
  const phonePattern = /(?:\+?234|0)[789]\d{9}|\b\d{10,13}\b/g;
  const phoneMatches = messageContent.match(phonePattern);
  if (phoneMatches && phoneMatches.length > 0) {
    flagTypes.add(ModerationFlagType.OFF_PLATFORM_CONTACT);
    matchedSignals.push("phone_number_pattern");
  }

  // Email pattern
  const emailPattern = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
  if (emailPattern.test(messageContent)) {
    flagTypes.add(ModerationFlagType.OFF_PLATFORM_CONTACT);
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
      flagTypes.add(ModerationFlagType.OFF_PLATFORM_CONTACT);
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
      flagTypes.add(ModerationFlagType.OFF_PLATFORM_PAYMENT);
      flagTypes.add(ModerationFlagType.BOOKING_BYPASS_ATTEMPT);
      matchedSignals.push(kw);
    }
  }

  return {
    flagged: flagTypes.size > 0,
    flagTypes: Array.from(flagTypes),
    matchedSignals: Array.from(new Set(matchedSignals)),
  };
};
