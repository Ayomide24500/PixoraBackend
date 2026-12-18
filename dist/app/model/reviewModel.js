"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
// -------------------- MAIN SCHEMA --------------------
const reviewSchema = new mongoose_1.Schema({
    bookingId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Booking", required: true },
    customerId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true },
    providerId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "ProviderProfile",
        required: true,
    },
    overallRating: { type: Number, required: true, min: 1, max: 5 },
    qualityRating: { type: Number, min: 1, max: 5 },
    communicationRating: { type: Number, min: 1, max: 5 },
    professionalismRating: { type: Number, min: 1, max: 5 },
    timelinessRating: { type: Number, min: 1, max: 5 },
    valueRating: { type: Number, min: 1, max: 5 },
    comment: { type: String },
    isVerifiedTransaction: { type: Boolean, default: true },
}, { timestamps: true });
// -------------------- INDEXES --------------------
reviewSchema.index({ bookingId: 1 }, { name: "idx_review_booking_unique", unique: true });
reviewSchema.index({ providerId: 1 }, { name: "idx_review_provider" });
reviewSchema.index({ customerId: 1 }, { name: "idx_review_customer" });
exports.default = (0, mongoose_1.model)("Review", reviewSchema);
