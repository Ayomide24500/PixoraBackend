"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
// -------------------- MAIN SCHEMA --------------------
const contactInquirySchema = new mongoose_1.Schema({
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    topic: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    status: {
        type: String,
        enum: ["new", "in_progress", "resolved"],
        default: "new",
    },
}, { timestamps: true });
// -------------------- INDEXES --------------------
contactInquirySchema.index({ status: 1, createdAt: -1 }, { name: "idx_contact_status_created" });
exports.default = (0, mongoose_1.model)("ContactInquiry", contactInquirySchema);
