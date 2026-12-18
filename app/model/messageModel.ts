import { Schema, Document, model, Types } from "mongoose";
import { ModerationFlagType, UserRole } from "../../utils/enums";

export interface IMessage {
  conversationId: Types.ObjectId; // ref -> Conversation
  senderId: Types.ObjectId; // ref -> User
  senderRole: UserRole;

  content: string;

  isFlagged: boolean;
  flagReasons: ModerationFlagType[];

  readBy: Types.ObjectId[];

  createdAt: Date;
  updatedAt: Date;
}

interface IMessageData extends IMessage, Document {}

// -------------------- MAIN SCHEMA --------------------

const messageSchema = new Schema<IMessageData>(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
    },
    senderId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    senderRole: {
      type: String,
      enum: Object.values(UserRole),
      required: true,
    },

    content: { type: String, required: true, trim: true, maxlength: 2000 },

    isFlagged: { type: Boolean, default: false },
    flagReasons: [
      {
        type: String,
        enum: Object.values(ModerationFlagType),
      },
    ],

    readBy: [{ type: Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true },
);

// -------------------- INDEXES --------------------

messageSchema.index(
  { conversationId: 1, createdAt: 1 },
  { name: "idx_message_conversation_created" },
);

export default model<IMessageData>("Message", messageSchema);
