"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
const enums_1 = require("../../utils/enums");
// -------------------- MAIN SCHEMA --------------------
const notificationSchema = new mongoose_1.Schema({
    userId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true },
    role: {
        type: String,
        enum: Object.values(enums_1.UserRole),
        required: true,
    },
    type: {
        type: String,
        enum: Object.values(enums_1.NotificationType),
        required: true,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    reference: { type: String, trim: true },
    bookingId: { type: mongoose_1.Schema.Types.ObjectId, ref: "Booking" },
    isRead: { type: Boolean, default: false },
    readAt: { type: Date },
}, { timestamps: true });
// -------------------- INDEXES --------------------
notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 }, { name: "idx_notification_user_read_created" });
exports.default = (0, mongoose_1.model)("Notification", notificationSchema);
