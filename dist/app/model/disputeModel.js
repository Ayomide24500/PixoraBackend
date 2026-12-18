"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
const enums_1 = require("../../utils/enums");
// -------------------- MAIN SCHEMA --------------------
const disputeSchema = new mongoose_1.Schema({
    bookingId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Booking", required: true },
    bookingReference: { type: String, required: true, trim: true },
    raisedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true },
    raisedByRole: {
        type: String,
        enum: Object.values(enums_1.UserRole),
        required: true,
    },
    customerId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true },
    providerId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "ProviderProfile",
        required: true,
    },
    reason: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    evidenceUrls: { type: [String], default: [] },
    status: {
        type: String,
        enum: Object.values(enums_1.DisputeStatus),
        default: enums_1.DisputeStatus.OPEN,
    },
    adminNotes: { type: String, trim: true },
    resolvedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
    resolvedAt: { type: Date },
}, { timestamps: true });
// -------------------- INDEXES --------------------
disputeSchema.index({ bookingId: 1 }, { name: "idx_dispute_booking" });
disputeSchema.index({ status: 1, createdAt: -1 }, { name: "idx_dispute_status_created" });
exports.default = (0, mongoose_1.model)("Dispute", disputeSchema);
