"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
// -------------------- MAIN SCHEMA --------------------
const categorySchema = new mongoose_1.Schema({
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, lowercase: true, trim: true },
    description: { type: String },
    iconUrl: { type: String },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
}, { timestamps: true });
// -------------------- INDEXES --------------------
categorySchema.index({ slug: 1 }, { name: "idx_category_slug_unique", unique: true });
categorySchema.index({ isActive: 1, sortOrder: 1 }, { name: "idx_category_active_order" });
exports.default = (0, mongoose_1.model)("Category", categorySchema);
