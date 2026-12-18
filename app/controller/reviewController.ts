import { Request, Response, NextFunction } from "express";
import bookingModel from "../model/bookingModel";
import reviewModel from "../model/reviewModel";
import providerProfileModel from "../model/providerProfileModel";
import { mainError } from "../../error/mainError";
import {
  BookingStatus,
  Http,
  NotificationType,
  PaymentStatus,
  UserRole,
} from "../../utils/enums";
import { AuthenticatedRequest } from "../../utils/interfaces";
import { createAndEmitNotification } from "../../utils/notificationService";

const validateRatingField = (
  val: any,
  fieldName: string,
): number | undefined => {
  if (val === undefined || val === null || val === "") return undefined;
  const num = Number(val);
  if (Number.isNaN(num) || num < 1 || num > 5) {
    throw new mainError({
      name: "Validation Error",
      message: `${fieldName} must be between 1 and 5`,
      status: Http.Bad_Request,
      success: false,
    });
  }
  return num;
};

export const createReview = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const {
      bookingId,
      overallRating,
      qualityRating,
      communicationRating,
      professionalismRating,
      timelinessRating,
      valueRating,
      comment,
    } = req.body;
    if (!bookingId || overallRating === undefined) {
      return next(
        new mainError({
          name: "Validation Error",
          message: "Booking ID and overall rating are required",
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
    if (String(booking.customerId) !== req.user?.userId) {
      return next(
        new mainError({
          name: "Authorization Error",
          message: "Only the booking customer can review this job",
          status: Http.Forbidden,
          success: false,
        }),
      );
    }
    if (booking.bookingStatus !== BookingStatus.COMPLETED) {
      return next(
        new mainError({
          name: "Ineligible Review",
          message: "Reviews can only be submitted for completed bookings",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const existing = await reviewModel
      .findOne({ bookingId: booking._id })
      .lean();
    if (existing) {
      return next(
        new mainError({
          name: "Duplicate Review",
          message: "A review has already been submitted for this booking",
          status: Http.Conflict,
          success: false,
        }),
      );
    }
    const overall = validateRatingField(overallRating, "Overall rating")!;
    const isVerifiedTransaction = [
      PaymentStatus.PAID,
      PaymentStatus.HELD,
      PaymentStatus.RELEASED,
    ].includes(booking.paymentStatus);
    const review = await reviewModel.create({
      bookingId: booking._id,
      customerId: booking.customerId,
      providerId: booking.providerId._id,
      overallRating: overall,
      qualityRating: validateRatingField(qualityRating, "Quality rating"),
      communicationRating: validateRatingField(
        communicationRating,
        "Communication rating",
      ),
      professionalismRating: validateRatingField(
        professionalismRating,
        "Professionalism rating",
      ),
      timelinessRating: validateRatingField(
        timelinessRating,
        "Timeliness rating",
      ),
      valueRating: validateRatingField(valueRating, "Value rating"),
      comment: comment ? String(comment).trim() : undefined,
      isVerifiedTransaction,
    });
    const stats = await reviewModel.aggregate([
      { $match: { providerId: booking.providerId._id } },
      {
        $group: {
          _id: "$providerId",
          avgRating: { $avg: "$overallRating" },
          count: { $sum: 1 },
        },
      },
    ]);
    if (stats.length > 0) {
      await providerProfileModel.findByIdAndUpdate(booking.providerId._id, {
        $set: {
          ratingAverage: Number(stats[0].avgRating.toFixed(2)),
          ratingCount: stats[0].count,
        },
      });
    }
    const providerUserId = String((booking.providerId as any)?.userId || "");
    if (providerUserId) {
      await createAndEmitNotification({
        userId: providerUserId,
        role: UserRole.PROVIDER,
        type: NotificationType.REVIEW_RECEIVED,
        title: `New ${overall}-star review`,
        message: `You received a new review for booking ${booking.bookingReference}.`,
        reference: booking.bookingReference,
        bookingId: booking._id as any,
      });
    }
    await review.populate("customerId", "fullName avatarUrl");
    return void res.status(Http.Created).json({
      success: true,
      status: Http.Created,
      message: "Review submitted successfully",
      data: review,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const listProviderReviews = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { providerId } = req.params;
    const reviews = await reviewModel
      .find({ providerId })
      .populate("customerId", "fullName avatarUrl")
      .sort({ createdAt: -1 })
      .lean();
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Provider reviews retrieved",
      data: reviews,
    });
  } catch (error: unknown) {
    next(error);
  }
};
