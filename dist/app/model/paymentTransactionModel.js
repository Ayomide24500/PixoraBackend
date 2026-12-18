"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
const enums_1 = require("../../utils/enums");
// -------------------- MAIN SCHEMA --------------------
const paymentTransactionSchema = new mongoose_1.Schema({
    bookingId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Booking", required: true },
    bookingReference: { type: String, required: true, trim: true },
    customerId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true },
    providerId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "ProviderProfile",
        required: true,
    },
    paymentMethod: {
        type: String,
        enum: Object.values(enums_1.PaymentMethod),
        required: true,
    },
    type: {
        type: String,
        enum: Object.values(enums_1.TransactionType),
        required: true,
    },
    status: {
        type: String,
        enum: Object.values(enums_1.TransactionStatus),
        default: enums_1.TransactionStatus.PENDING,
    },
    currency: { type: String, required: true, default: "NGN" },
    amountMinor: { type: Number, required: true, min: 0 },
    serviceAmountMinor: { type: Number, default: 0, min: 0 },
    customerFeeMinor: { type: Number, default: 0, min: 0 },
    providerCommissionMinor: { type: Number, default: 0, min: 0 },
    milestoneLabel: { type: String, trim: true },
    milestoneIndex: { type: Number, min: 1 },
    releaseConditions: { type: String, trim: true },
    cancellationConditions: { type: String, trim: true },
    refundConditions: { type: String, trim: true },
    providerReference: { type: String, trim: true },
    idempotencyKey: { type: String, trim: true },
    declaredBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
    confirmedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
    notes: { type: String, trim: true },
    verifiedAt: { type: Date },
    releasedAt: { type: Date },
    refundedAt: { type: Date },
    metadata: { type: mongoose_1.Schema.Types.Mixed },
}, { timestamps: true });
// -------------------- INDEXES --------------------
paymentTransactionSchema.index({ bookingId: 1, createdAt: -1 }, { name: "idx_tx_booking_created" });
paymentTransactionSchema.index({ customerId: 1, createdAt: -1 }, { name: "idx_tx_customer_created" });
paymentTransactionSchema.index({ providerId: 1, createdAt: -1 }, { name: "idx_tx_provider_created" });
paymentTransactionSchema.index({ providerReference: 1 }, { name: "idx_tx_provider_ref_unique", unique: true, sparse: true });
paymentTransactionSchema.index({ idempotencyKey: 1 }, { name: "idx_tx_idempotency_unique", unique: true, sparse: true });
exports.default = (0, mongoose_1.model)("PaymentTransaction", paymentTransactionSchema);
