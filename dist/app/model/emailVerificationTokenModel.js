"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
// -------------------- MAIN SCHEMA --------------------
const emailVerificationTokenSchema = new mongoose_1.Schema({
    userId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    otpHash: { type: String, required: true },
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    attempts: { type: Number, default: 0 },
    isUsed: { type: Boolean, default: false },
    usedAt: { type: Date },
}, { timestamps: true });
// -------------------- INDEXES --------------------
emailVerificationTokenSchema.index({ tokenHash: 1 }, { name: "idx_email_verify_token_unique", unique: true });
emailVerificationTokenSchema.index({ userId: 1, isUsed: 1 }, { name: "idx_email_verify_user" });
emailVerificationTokenSchema.index({ expiresAt: 1 }, { name: "idx_email_verify_expiry", expireAfterSeconds: 0 });
exports.default = (0, mongoose_1.model)("EmailVerificationToken", emailVerificationTokenSchema);
