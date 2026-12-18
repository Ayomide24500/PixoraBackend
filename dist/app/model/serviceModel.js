"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
// -------------------- MAIN SCHEMA --------------------
const serviceSchema = new mongoose_1.Schema({
    providerId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "ProviderProfile",
        required: true,
    },
    categoryId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Category",
        required: true,
    },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    basePrice: { type: Number, required: true, min: 0 },
    basePriceMinor: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, default: "NGN" },
    durationHours: { type: Number, required: true, min: 1, default: 3 },
    deliverables: { type: [String], default: [] },
    isPublished: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
}, { timestamps: true });
// -------------------- INDEXES --------------------
serviceSchema.index({ providerId: 1, isActive: 1, isPublished: 1 }, { name: "idx_service_provider_published" });
serviceSchema.index({ categoryId: 1 }, { name: "idx_service_category" });
exports.default = (0, mongoose_1.model)("Service", serviceSchema);
