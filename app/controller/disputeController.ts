import { Response, NextFunction } from "express";
import mongoose from "mongoose";
import bookingModel from "../model/bookingModel";
import disputeModel from "../model/disputeModel";
import providerProfileModel from "../model/providerProfileModel";
import { mainError } from "../../error/mainError";
import {
  BookingStatus,
  DisputeStatus,
  Http,
  NotificationType,
  UserRole,
} from "../../utils/enums";
import { AuthenticatedRequest } from "../../utils/interfaces";
import { createAndEmitNotification } from "../../utils/notificationService";

export const raiseDispute = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { bookingId, reason, description, evidenceUrls } = req.body;
    const userId = req.user?.userId!;
    if (!bookingId || !reason || !description) {
      return next(
        new mainError({
          name: "Validation Error",
          message: "Booking ID, reason, and description are required",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const booking = await bookingModel.findById(bookingId).populate({
      path: "providerId",
      select: "userId businessName",
    });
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
    const providerUserId = String((booking.providerId as any)?.userId || "");
    const isCustomer = String(booking.customerId) === userId;
    const isProvider = providerUserId === userId;
    if (!isCustomer && !isProvider) {
      return next(
        new mainError({
          name: "Authorization Error",
          message: "You are not authorized to dispute this booking",
          status: Http.Forbidden,
          success: false,
        }),
      );
    }
    if (
      ![
        BookingStatus.CONFIRMED,
        BookingStatus.IN_PROGRESS,
        BookingStatus.AWAITING_COMPLETION,
        BookingStatus.COMPLETED,
      ].includes(booking.bookingStatus)
    ) {
      return next(
        new mainError({
          name: "Dispute Ineligible",
          message:
            "Disputes can only be opened on active or completed bookings",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const existingOpen = await disputeModel
      .findOne({
        bookingId: booking._id,
        status: { $in: [DisputeStatus.OPEN, DisputeStatus.UNDER_REVIEW] },
      })
      .lean();
    if (existingOpen) {
      return next(
        new mainError({
          name: "Duplicate Dispute",
          message: "An active dispute already exists for this booking",
          status: Http.Conflict,
          success: false,
        }),
      );
    }
    const dispute = await disputeModel.create({
      bookingId: booking._id,
      bookingReference: booking.bookingReference,
      raisedBy: userId,
      raisedByRole: req.user!.role,
      customerId: booking.customerId,
      providerId: booking.providerId._id,
      reason: String(reason).trim(),
      description: String(description).trim(),
      evidenceUrls: Array.isArray(evidenceUrls)
        ? evidenceUrls.map((u) => String(u).trim()).filter(Boolean)
        : [],
    });
    booking.bookingStatus = BookingStatus.DISPUTED;
    await booking.save();
    const otherUserId = isCustomer
      ? providerUserId
      : String(booking.customerId);
    const otherRole = isCustomer ? UserRole.PROVIDER : UserRole.CUSTOMER;
    if (otherUserId) {
      await createAndEmitNotification({
        userId: otherUserId,
        role: otherRole,
        type: NotificationType.DISPUTE_OPENED,
        title: "Dispute opened",
        message: `A dispute was opened on booking ${booking.bookingReference}: ${dispute.reason}`,
        reference: booking.bookingReference,
        bookingId: booking._id as mongoose.Types.ObjectId,
      });
    }
    return void res.status(Http.Created).json({
      success: true,
      status: Http.Created,
      message: "Dispute submitted for review",
      data: dispute,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const listMyDisputes = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const filter: Record<string, any> = {};
    if (req.user?.role === UserRole.CUSTOMER) {
      filter.customerId = req.user.userId;
    } else if (req.user?.role === UserRole.PROVIDER) {
      const profile = await providerProfileModel
        .findOne({ userId: req.user.userId })
        .select("_id")
        .lean();
      filter.providerId = profile ? profile._id : null;
    }
    const disputes = await disputeModel
      .find(filter)
      .populate("bookingId", "bookingReference serviceDescription agreedPrice")
      .populate("raisedBy", "fullName email role")
      .sort({ createdAt: -1 })
      .lean();
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Disputes retrieved",
      data: disputes,
    });
  } catch (error: unknown) {
    next(error);
  }
};
