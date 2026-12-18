import { Response, NextFunction } from "express";
import notificationModel from "../model/notificationModel";
import { mainError } from "../../error/mainError";
import { Http } from "../../utils/enums";
import { AuthenticatedRequest } from "../../utils/interfaces";

export const listMyNotifications = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const notifications = await notificationModel
      .find({ userId: req.user?.userId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    const unreadCount = await notificationModel.countDocuments({
      userId: req.user?.userId,
      isRead: false,
    });
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Notifications retrieved",
      data: {
        notifications,
        unreadCount,
      },
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const markNotificationRead = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { id } = req.params;
    const notif = await notificationModel.findOneAndUpdate(
      { _id: id, userId: req.user?.userId },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true },
    );
    if (!notif) {
      return next(
        new mainError({
          name: "Not Found",
          message: "Notification not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Notification marked as read",
      data: notif,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const markAllNotificationsRead = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    await notificationModel.updateMany(
      { userId: req.user?.userId, isRead: false },
      { $set: { isRead: true, readAt: new Date() } },
    );
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "All notifications marked as read",
    });
  } catch (error: unknown) {
    next(error);
  }
};
