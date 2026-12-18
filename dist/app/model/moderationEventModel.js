"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
const enums_1 = require("../../utils/enums");
// -------------------- MAIN SCHEMA --------------------
const moderationEventSchema = new mongoose_1.Schema({
    conversationId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Conversation" },
    messageId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Message" },
    bookingId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Booking" },
    userId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true },
    flagTypes: [
        {
            type: String,
            enum: Object.values(enums_1.ModerationFlagType),
        },
    ],
    matchedSignals: { type: [String], default: [] },
    excerpt: { type: String, required: true, maxlength: 300 },
    status: {
        type: String,
        enum: ["logged", "reviewed", "dismissed"],
        default: "logged",
    },
    reviewedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
    notes: { type: String, trim: true },
}, { timestamps: true });
// -------------------- INDEXES --------------------
moderationEventSchema.index({ status: 1, createdAt: -1 }, { name: "idx_moderation_status_created" });
moderationEventSchema.index({ userId: 1 }, { name: "idx_moderation_user" });
exports.default = (0, mongoose_1.model)("ModerationEvent", moderationEventSchema);
