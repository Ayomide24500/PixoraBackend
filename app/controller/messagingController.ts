import { Response, NextFunction, Request } from "express";
import mongoose from "mongoose";
import conversationModel from "../model/conversationModel";
import messageModel from "../model/messageModel";
import providerProfileModel from "../model/providerProfileModel";
import moderationEventModel from "../model/moderationEventModel";
import bookingModel from "../model/bookingModel";
import { mainError } from "../../error/mainError";
import { Http, NotificationType, UserRole } from "../../utils/enums";
import { AuthenticatedRequest } from "../../utils/interfaces";
import { detectOffPlatformAttempt } from "../../utils/helperFunctions";
import { emitToConversation, emitToUser } from "../../utils/socket";
import { createAndEmitNotification } from "../../utils/notificationService";

export const listConversations = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = req.user?.userId;
    const filter =
      req.user?.role === UserRole.ADMIN
        ? {}
        : {
            $or: [{ customerId: userId }, { providerUserId: userId }],
          };
    const conversations = await conversationModel
      .find(filter)
      .populate("customerId", "fullName avatarUrl")
      .populate("providerUserId", "fullName avatarUrl")
      .populate(
        "providerProfileId",
        "businessName city state verificationStatus",
      )
      .populate(
        "bookingId",
        "bookingReference bookingStatus serviceDescription eventDate",
      )
      .sort({ lastMessageAt: -1, updatedAt: -1 })
      .lean();
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Conversations retrieved",
      data: conversations,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const startOrGetConversation = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { providerId, bookingId } = req.body;
    const userId = req.user?.userId;
    if (!providerId && !bookingId) {
      return next(
        new mainError({
          name: "Validation Error",
          message: "providerId or bookingId is required",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    let resolvedCustomerId = userId!;
    let resolvedProviderProfileId = providerId;
    let resolvedBookingId: string | undefined = bookingId;
    if (bookingId && mongoose.Types.ObjectId.isValid(bookingId)) {
      const booking = await bookingModel.findById(bookingId).lean();
      if (!booking) {
        return next(
          new mainError({
            name: "Not Found",
            message: "Booking not found",
            status: Http.Bad,
            success: false,
          }),
        );
      }
      resolvedCustomerId = String(booking.customerId);
      resolvedProviderProfileId = String(booking.providerId);
      resolvedBookingId = String(booking._id);
    }
    const provider = await providerProfileModel
      .findById(resolvedProviderProfileId)
      .lean();
    if (!provider) {
      return next(
        new mainError({
          name: "Not Found",
          message: "Provider not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    const providerUserId = String(provider.userId);
    if (
      userId !== resolvedCustomerId &&
      userId !== providerUserId &&
      req.user?.role !== UserRole.ADMIN
    ) {
      return next(
        new mainError({
          name: "Authorization Error",
          message: "You are not a participant in this conversation",
          status: Http.Forbidden,
          success: false,
        }),
      );
    }
    const query: Record<string, any> = {
      customerId: resolvedCustomerId,
      providerProfileId: provider._id,
      bookingId: resolvedBookingId || null,
    };
    const convo = await conversationModel
      .findOneAndUpdate(
        query,
        {
          $setOnInsert: {
            customerId: resolvedCustomerId,
            providerProfileId: provider._id,
            providerUserId,
            bookingId: resolvedBookingId || undefined,
          },
        },
        { upsert: true, new: true },
      )
      .populate("customerId", "fullName avatarUrl")
      .populate("providerUserId", "fullName avatarUrl")
      .populate(
        "providerProfileId",
        "businessName city state verificationStatus",
      )
      .populate(
        "bookingId",
        "bookingReference bookingStatus serviceDescription",
      );
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Conversation ready",
      data: convo,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const getConversationMessages = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { conversationId } = req.params;
    const userId = req.user?.userId;
    const convo = await conversationModel.findById(conversationId);
    if (!convo) {
      return next(
        new mainError({
          name: "Not Found",
          message: "Conversation not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    const isCustomer = String(convo.customerId) === userId;
    const isProvider = String(convo.providerUserId) === userId;
    const isAdmin = req.user?.role === UserRole.ADMIN;
    if (!isCustomer && !isProvider && !isAdmin) {
      return next(
        new mainError({
          name: "Authorization Error",
          message: "You are not authorized to access this conversation",
          status: Http.Forbidden,
          success: false,
        }),
      );
    }
    const messages = await messageModel
      .find({ conversationId: convo._id })
      .populate("senderId", "fullName avatarUrl role")
      .sort({ createdAt: 1 })
      .lean();
    if (isCustomer && convo.customerUnreadCount > 0) {
      convo.customerUnreadCount = 0;
      await convo.save();
    } else if (isProvider && convo.providerUnreadCount > 0) {
      convo.providerUnreadCount = 0;
      await convo.save();
    }
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Messages retrieved",
      data: messages,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const sendMessage = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { conversationId } = req.params;
    const { content } = req.body;
    const userId = req.user?.userId!;
    if (!content || !String(content).trim()) {
      return next(
        new mainError({
          name: "Validation Error",
          message: "Message content cannot be empty",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const convo = await conversationModel.findById(conversationId);
    if (!convo) {
      return next(
        new mainError({
          name: "Not Found",
          message: "Conversation not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    const isCustomer = String(convo.customerId) === userId;
    const isProvider = String(convo.providerUserId) === userId;
    if (!isCustomer && !isProvider) {
      return next(
        new mainError({
          name: "Authorization Error",
          message: "You are not authorized to send messages in this thread",
          status: Http.Forbidden,
          success: false,
        }),
      );
    }
    const text = String(content).trim();
    const detection = detectOffPlatformAttempt(text);
    const message = await messageModel.create({
      conversationId: convo._id,
      senderId: userId,
      senderRole: req.user!.role,
      content: text,
      isFlagged: detection.flagged,
      flagReasons: detection.flagTypes,
      readBy: [new mongoose.Types.ObjectId(userId)],
    });
    if (detection.flagged) {
      await moderationEventModel.create({
        conversationId: convo._id,
        messageId: message._id,
        bookingId: convo.bookingId,
        userId,
        flagTypes: detection.flagTypes,
        matchedSignals: detection.matchedSignals,
        excerpt: text.slice(0, 280),
      });
    }
    convo.lastMessageText = text.slice(0, 120);
    convo.lastMessageAt = new Date();
    if (isCustomer) {
      convo.providerUnreadCount += 1;
    } else {
      convo.customerUnreadCount += 1;
    }
    await convo.save();
    await message.populate("senderId", "fullName avatarUrl role");
    emitToConversation(String(convo._id), "message:new", message);
    const recipientUserId = isCustomer
      ? String(convo.providerUserId)
      : String(convo.customerId);
    const recipientRole = isCustomer ? UserRole.PROVIDER : UserRole.CUSTOMER;
    emitToUser(recipientUserId, "message:new", message);
    await createAndEmitNotification({
      userId: recipientUserId,
      role: recipientRole,
      type: NotificationType.NEW_MESSAGE,
      title: `New message from ${req.user?.fullName}`,
      message: text.slice(0, 100),
      bookingId: convo.bookingId,
    });
    return void res.status(Http.Created).json({
      success: true,
      status: Http.Created,
      message: "Message sent",
      data: {
        message,
        safetyNotice: detection.flagged
          ? "Reminder: Keeping communication and payments on Pixora protects both parties under Pixora booking records."
          : null,
      },
    });
  } catch (error: unknown) {
    next(error);
  }
};
