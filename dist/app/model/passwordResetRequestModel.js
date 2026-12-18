"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
// -------------------- MAIN SCHEMA --------------------
const passwordResetRequestSchema = new mongoose_1.Schema({
    userId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    isUsed: { type: Boolean, default: false },
    usedAt: { type: Date },
}, { timestamps: true });
// -------------------- INDEXES --------------------
passwordResetRequestSchema.index({ tokenHash: 1 }, { name: "idx_password_reset_token_hash_unique", unique: true });
passwordResetRequestSchema.index({ userId: 1, isUsed: 1 }, { name: "idx_password_reset_user" });
passwordResetRequestSchema.index({ expiresAt: 1 }, { name: "idx_password_reset_expiry", expireAfterSeconds: 0 });
exports.default = (0, mongoose_1.model)("PasswordResetRequest", passwordResetRequestSchema);
