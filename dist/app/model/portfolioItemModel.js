"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
const enums_1 = require("../../utils/enums");
// -------------------- MAIN SCHEMA --------------------
const portfolioItemSchema = new mongoose_1.Schema({
    providerId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "ProviderProfile",
        required: true,
    },
    categoryId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Category" },
    mediaType: {
        type: String,
        enum: Object.values(enums_1.MediaType),
        required: true,
    },
    mediaUrl: { type: String, required: true },
    mediaPublicId: { type: String },
    thumbnailUrl: { type: String },
    caption: { type: String },
    sortOrder: { type: Number, default: 0 },
    isFeatured: { type: Boolean, default: false },
}, { timestamps: true });
// -------------------- INDEXES --------------------
portfolioItemSchema.index({ providerId: 1, sortOrder: 1 }, { name: "idx_portfolio_provider_order" });
portfolioItemSchema.index({ categoryId: 1 }, { name: "idx_portfolio_category" });
portfolioItemSchema.index({ providerId: 1, isFeatured: 1 }, { name: "idx_portfolio_featured" });
exports.default = (0, mongoose_1.model)("PortfolioItem", portfolioItemSchema);
