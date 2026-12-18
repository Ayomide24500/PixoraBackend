import { Schema, Document, model, Types } from "mongoose";
import { NotificationType, UserRole } from "../../utils/enums";

export interface INotification {
  userId: Types.ObjectId; // ref -> User
  role: UserRole;
  type: NotificationType;

  title: string;
  message: string;
  reference?: string;
  bookingId?: Types.ObjectId;

  isRead: boolean;
  readAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}

interface INotificationData extends INotification, Document {}

// -------------------- MAIN SCHEMA --------------------

const notificationSchema = new Schema<INotificationData>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    role: {
      type: String,
      enum: Object.values(UserRole),
      required: true,
    },
    type: {
      type: String,
      enum: Object.values(NotificationType),
      required: true,
    },

    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    reference: { type: String, trim: true },
    bookingId: { type: Schema.Types.ObjectId, ref: "Booking" },

    isRead: { type: Boolean, default: false },
    readAt: { type: Date },
  },
  { timestamps: true },
);

// -------------------- INDEXES --------------------

notificationSchema.index(
  { userId: 1, isRead: 1, createdAt: -1 },
  { name: "idx_notification_user_read_created" },
);

export default model<INotificationData>("Notification", notificationSchema);
