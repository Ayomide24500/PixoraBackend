import { Schema, Document, model, Types } from "mongoose";

export interface IConversation {
  customerId: Types.ObjectId; // ref -> User
  providerProfileId: Types.ObjectId; // ref -> ProviderProfile
  providerUserId: Types.ObjectId; // ref -> User
  bookingId?: Types.ObjectId; // ref -> Booking (optional booking-linked thread)

  lastMessageText?: string;
  lastMessageAt?: Date;
  customerUnreadCount: number;
  providerUnreadCount: number;

  createdAt: Date;
  updatedAt: Date;
}

interface IConversationData extends IConversation, Document {}

// -------------------- MAIN SCHEMA --------------------

const conversationSchema = new Schema<IConversationData>(
  {
    customerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    providerProfileId: {
      type: Schema.Types.ObjectId,
      ref: "ProviderProfile",
      required: true,
    },
    providerUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    bookingId: { type: Schema.Types.ObjectId, ref: "Booking" },

    lastMessageText: { type: String, trim: true },
    lastMessageAt: { type: Date },
    customerUnreadCount: { type: Number, default: 0, min: 0 },
    providerUnreadCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

// -------------------- INDEXES --------------------

conversationSchema.index(
  { customerId: 1, providerProfileId: 1, bookingId: 1 },
  { name: "idx_conversation_participants_booking", unique: true },
);
conversationSchema.index(
  { customerId: 1, lastMessageAt: -1 },
  { name: "idx_conversation_customer_recent" },
);
conversationSchema.index(
  { providerUserId: 1, lastMessageAt: -1 },
  { name: "idx_conversation_provider_recent" },
);

export default model<IConversationData>("Conversation", conversationSchema);
