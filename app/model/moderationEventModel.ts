import { Schema, Document, model, Types } from "mongoose";
import { ModerationFlagType } from "../../utils/enums";

export interface IModerationEvent {
  conversationId?: Types.ObjectId;
  messageId?: Types.ObjectId;
  bookingId?: Types.ObjectId;
  userId: Types.ObjectId;

  flagTypes: ModerationFlagType[];
  matchedSignals: string[];
  excerpt: string;

  status: "logged" | "reviewed" | "dismissed";
  reviewedBy?: Types.ObjectId;
  notes?: string;

  createdAt: Date;
  updatedAt: Date;
}

interface IModerationEventData extends IModerationEvent, Document {}

// -------------------- MAIN SCHEMA --------------------

const moderationEventSchema = new Schema<IModerationEventData>(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: "Conversation" },
    messageId: { type: Schema.Types.ObjectId, ref: "Message" },
    bookingId: { type: Schema.Types.ObjectId, ref: "Booking" },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },

    flagTypes: [
      {
        type: String,
        enum: Object.values(ModerationFlagType),
      },
    ],
    matchedSignals: { type: [String], default: [] },
    excerpt: { type: String, required: true, maxlength: 300 },

    status: {
      type: String,
      enum: ["logged", "reviewed", "dismissed"],
      default: "logged",
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
    notes: { type: String, trim: true },
  },
  { timestamps: true },
);

// -------------------- INDEXES --------------------

moderationEventSchema.index(
  { status: 1, createdAt: -1 },
  { name: "idx_moderation_status_created" },
);
moderationEventSchema.index({ userId: 1 }, { name: "idx_moderation_user" });

export default model<IModerationEventData>(
  "ModerationEvent",
  moderationEventSchema,
);
