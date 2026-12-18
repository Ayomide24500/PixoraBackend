import { Types } from "mongoose";
import notificationModel from "../app/model/notificationModel";
import { NotificationType, UserRole } from "./enums";
import { emitToAdmins, emitToUser } from "./socket";

export interface CreateNotificationInput {
  userId: string | Types.ObjectId;
  role: UserRole;
  type: NotificationType;
  title: string;
  message: string;
  reference?: string;
  bookingId?: string | Types.ObjectId;
}

export const createAndEmitNotification = async (
  input: CreateNotificationInput,
) => {
  const doc = await notificationModel.create({
    userId: input.userId,
    role: input.role,
    type: input.type,
    title: input.title,
    message: input.message,
    reference: input.reference,
    bookingId: input.bookingId,
  });

  emitToUser(String(input.userId), "notification:new", doc);
  return doc;
};

export const notifyBookingEvent = async (
  userId: string | Types.ObjectId,
  event: string,
  payload: any,
) => {
  emitToUser(String(userId), event, payload);
  emitToAdmins(event, payload);
};
