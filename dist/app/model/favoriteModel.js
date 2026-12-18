"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
// -------------------- MAIN SCHEMA --------------------
const favoriteSchema = new mongoose_1.Schema({
    customerId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true },
    providerId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "ProviderProfile",
        required: true,
    },
}, { timestamps: true });
// -------------------- INDEXES --------------------
favoriteSchema.index({ customerId: 1, providerId: 1 }, { name: "idx_favorite_customer_provider_unique", unique: true });
exports.default = (0, mongoose_1.model)("Favorite", favoriteSchema);
