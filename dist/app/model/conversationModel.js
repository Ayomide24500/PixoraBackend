"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
// -------------------- MAIN SCHEMA --------------------
const conversationSchema = new mongoose_1.Schema({
    customerId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true },
    providerProfileId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "ProviderProfile",
        required: true,
    },
    providerUserId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    bookingId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Booking" },
    lastMessageText: { type: String, trim: true },
    lastMessageAt: { type: Date },
    customerUnreadCount: { type: Number, default: 0, min: 0 },
    providerUnreadCount: { type: Number, default: 0, min: 0 },
}, { timestamps: true });
// -------------------- INDEXES --------------------
conversationSchema.index({ customerId: 1, providerProfileId: 1, bookingId: 1 }, { name: "idx_conversation_participants_booking", unique: true });
conversationSchema.index({ customerId: 1, lastMessageAt: -1 }, { name: "idx_conversation_customer_recent" });
conversationSchema.index({ providerUserId: 1, lastMessageAt: -1 }, { name: "idx_conversation_provider_recent" });
exports.default = (0, mongoose_1.model)("Conversation", conversationSchema);
