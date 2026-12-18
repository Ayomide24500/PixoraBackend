"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
// -------------------- MAIN SCHEMA --------------------
const equipmentListingSchema = new mongoose_1.Schema({
    ownerId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true },
    providerProfileId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "ProviderProfile",
    },
    title: { type: String, required: true, trim: true },
    equipmentType: {
        type: String,
        enum: [
            "camera",
            "lens",
            "lighting",
            "microphone",
            "drone",
            "gimbal",
            "other",
        ],
        required: true,
    },
    listingMode: {
        type: String,
        enum: ["rental", "sale"],
        default: "rental",
    },
    description: { type: String, trim: true },
    dailyRate: { type: Number, min: 0 },
    salePrice: { type: Number, min: 0 },
    currency: { type: String, default: "NGN" },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    images: { type: [String], default: [] },
    isAvailable: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
}, { timestamps: true });
// -------------------- INDEXES --------------------
equipmentListingSchema.index({ equipmentType: 1, listingMode: 1, isAvailable: 1, isActive: 1 }, { name: "idx_equipment_filter" });
exports.default = (0, mongoose_1.model)("EquipmentListing", equipmentListingSchema);
