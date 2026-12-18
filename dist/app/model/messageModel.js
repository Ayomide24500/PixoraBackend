"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
const enums_1 = require("../../utils/enums");
// -------------------- MAIN SCHEMA --------------------
const messageSchema = new mongoose_1.Schema({
    conversationId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Conversation",
        required: true,
    },
    senderId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true },
    senderRole: {
        type: String,
        enum: Object.values(enums_1.UserRole),
        required: true,
    },
    content: { type: String, required: true, trim: true, maxlength: 2000 },
    isFlagged: { type: Boolean, default: false },
    flagReasons: [
        {
            type: String,
            enum: Object.values(enums_1.ModerationFlagType),
        },
    ],
    readBy: [{ type: mongoose_1.Schema.Types.ObjectId, ref: "User" }],
}, { timestamps: true });
// -------------------- INDEXES --------------------
messageSchema.index({ conversationId: 1, createdAt: 1 }, { name: "idx_message_conversation_created" });
exports.default = (0, mongoose_1.model)("Message", messageSchema);
