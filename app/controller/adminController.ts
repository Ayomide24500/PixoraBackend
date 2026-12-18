import { Response, NextFunction, Request } from "express";
import mongoose from "mongoose";
import userModel from "../model/userModel";
import providerProfileModel from "../model/providerProfileModel";
import bookingModel from "../model/bookingModel";
import paymentTransactionModel from "../model/paymentTransactionModel";
import portfolioItemModel from "../model/portfolioItemModel";
import reviewModel from "../model/reviewModel";
import disputeModel from "../model/disputeModel";
import moderationEventModel from "../model/moderationEventModel";
import contactInquiryModel from "../model/contactInquiryModel";
import { mainError } from "../../error/mainError";
import {
  BookingStatus,
  DisputeStatus,
  Http,
  NotificationType,
  PaymentMethod,
  PaymentStatus,
  PayoutStatus,
  TransactionStatus,
  TransactionType,
  UserRole,
  VerificationStatus,
} from "../../utils/enums";
import { AuthenticatedRequest } from "../../utils/interfaces";
import { createAndEmitNotification } from "../../utils/notificationService";

export const getPlatformAnalytics = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const [
      totalUsers,
      totalCustomers,
      totalProviders,
      verifiedProviders,
      pendingVerifications,
      totalBookings,
      completedBookings,
      openDisputes,
      flaggedEvents,
      financialSummary,
    ] = await Promise.all([
      userModel.countDocuments({ isActive: true }),
      userModel.countDocuments({ role: UserRole.CUSTOMER, isActive: true }),
      userModel.countDocuments({ role: UserRole.PROVIDER, isActive: true }),
      providerProfileModel.countDocuments({
        verificationStatus: VerificationStatus.VERIFIED,
      }),
      providerProfileModel.countDocuments({
        verificationStatus: VerificationStatus.PENDING,
      }),
      bookingModel.countDocuments(),
      bookingModel.countDocuments({ bookingStatus: BookingStatus.COMPLETED }),
      disputeModel.countDocuments({
        status: { $in: [DisputeStatus.OPEN, DisputeStatus.UNDER_REVIEW] },
      }),
      moderationEventModel.countDocuments({ status: "logged" }),
      bookingModel.aggregate([
        {
          $group: {
            _id: null,
            grossServiceMinor: { $sum: "$agreedPriceMinor" },
            totalCustomerFeesMinor: { $sum: "$customerFeeMinor" },
            totalProviderCommissionMinor: { $sum: "$providerCommissionMinor" },
            totalHeldMinor: { $sum: "$amountHeldMinor" },
            totalReleasedMinor: { $sum: "$amountReleasedMinor" },
            totalRefundedMinor: { $sum: "$amountRefundedMinor" },
          },
        },
      ]),
    ]);
    const fin = financialSummary[0] || {
      grossServiceMinor: 0,
      totalCustomerFeesMinor: 0,
      totalProviderCommissionMinor: 0,
      totalHeldMinor: 0,
      totalReleasedMinor: 0,
      totalRefundedMinor: 0,
    };
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Platform analytics retrieved",
      data: {
        users: {
          total: totalUsers,
          customers: totalCustomers,
          providers: totalProviders,
        },
        providers: {
          verified: verifiedProviders,
          pendingVerification: pendingVerifications,
        },
        bookings: {
          total: totalBookings,
          completed: completedBookings,
        },
        trustAndSafety: {
          openDisputes,
          pendingModerationFlags: flaggedEvents,
        },
        financials: fin,
      },
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const listAdminUsers = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { role, q } = req.query as Record<string, string | undefined>;
    const filter: Record<string, any> = {};
    if (role && Object.values(UserRole).includes(role as UserRole)) {
      filter.role = role;
    }
    if (q?.trim()) {
      const regex = new RegExp(q.trim(), "i");
      filter.$or = [{ fullName: regex }, { email: regex }, { phone: regex }];
    }
    const users = await userModel
      .find(filter)
      .select("-passwordHash")
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Users retrieved",
      data: users,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const updateUserSuspension = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { id } = req.params;
    const { isSuspended, suspensionReason, isActive } = req.body;
    if (id === req.user?.userId) {
      return next(
        new mainError({
          name: "Validation Error",
          message: "Administrators cannot suspend their own account",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const user = await userModel.findById(id).select("-passwordHash");
    if (!user) {
      return next(
        new mainError({
          name: "Not Found",
          message: "User not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    if (typeof isSuspended === "boolean") {
      user.isSuspended = isSuspended;
      user.suspensionReason = isSuspended
        ? String(suspensionReason || "Suspended by administrator").trim()
        : undefined;
    }
    if (typeof isActive === "boolean") {
      user.isActive = isActive;
    }
    await user.save();
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: user.isSuspended
        ? "User account suspended"
        : "User account status updated",
      data: user,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const listAdminProviders = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { verificationStatus } = req.query as Record<
      string,
      string | undefined
    >;
    const filter: Record<string, any> = {};
    if (
      verificationStatus &&
      Object.values(VerificationStatus).includes(
        verificationStatus as VerificationStatus,
      )
    ) {
      filter.verificationStatus = verificationStatus;
    }
    const providers = await providerProfileModel
      .find(filter)
      .populate("userId", "fullName email phone isEmailVerified isSuspended")
      .populate("categoryIds", "name slug")
      .sort({ verificationSubmittedAt: -1, createdAt: -1 })
      .lean();
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Providers retrieved",
      data: providers,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const reviewProviderVerification = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;
    if (
      ![
        VerificationStatus.VERIFIED,
        VerificationStatus.UNVERIFIED,
        VerificationStatus.PENDING,
      ].includes(status)
    ) {
      return next(
        new mainError({
          name: "Validation Error",
          message: "Invalid verification status",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const provider = await providerProfileModel.findById(id);
    if (!provider) {
      return next(
        new mainError({
          name: "Not Found",
          message: "Provider profile not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    provider.verificationStatus = status;
    provider.verificationReviewedAt = new Date();
    if (notes !== undefined) provider.verificationNotes = String(notes).trim();
    await provider.save();
    await createAndEmitNotification({
      userId: provider.userId,
      role: UserRole.PROVIDER,
      type: NotificationType.VERIFICATION_UPDATED,
      title:
        status === VerificationStatus.VERIFIED
          ? "Provider verification approved"
          : "Provider verification status updated",
      message:
        status === VerificationStatus.VERIFIED
          ? "Congratulations! Your Pixora creator profile now displays the Verified badge."
          : `Your verification status was updated to ${status}.${
              notes ? ` Note: ${notes}` : ""
            }`,
    });
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: `Provider verification updated to ${status}`,
      data: provider,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const listAdminPortfolios = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const items = await portfolioItemModel
      .find()
      .populate("providerId", "businessName city state")
      .populate("categoryId", "name")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Portfolio items retrieved",
      data: items,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const deleteAdminPortfolioItem = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { id } = req.params;
    const item = await portfolioItemModel.findByIdAndDelete(id);
    if (!item) {
      return next(
        new mainError({
          name: "Not Found",
          message: "Portfolio item not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Portfolio item removed by administrator",
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const listAdminReviews = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const reviews = await reviewModel
      .find()
      .populate("customerId", "fullName email")
      .populate("providerId", "businessName")
      .populate("bookingId", "bookingReference")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Reviews retrieved",
      data: reviews,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const deleteAdminReview = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { id } = req.params;
    const review = await reviewModel.findByIdAndDelete(id);
    if (!review) {
      return next(
        new mainError({
          name: "Not Found",
          message: "Review not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    const stats = await reviewModel.aggregate([
      { $match: { providerId: review.providerId } },
      {
        $group: {
          _id: "$providerId",
          avgRating: { $avg: "$overallRating" },
          count: { $sum: 1 },
        },
      },
    ]);
    await providerProfileModel.findByIdAndUpdate(review.providerId, {
      $set: {
        ratingAverage: stats[0] ? Number(stats[0].avgRating.toFixed(2)) : 0,
        ratingCount: stats[0] ? stats[0].count : 0,
      },
    });
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Review deleted and provider rating recalculated",
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const listAdminDisputes = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const disputes = await disputeModel
      .find()
      .populate(
        "bookingId",
        "bookingReference bookingStatus paymentStatus agreedPrice",
      )
      .populate("raisedBy", "fullName email role")
      .populate("customerId", "fullName email")
      .populate("providerId", "businessName")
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

export const resolveDispute = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { id } = req.params;
    const { status, adminNotes } = req.body;
    if (!Object.values(DisputeStatus).includes(status)) {
      return next(
        new mainError({
          name: "Validation Error",
          message: "Invalid dispute status",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const dispute = await disputeModel.findById(id);
    if (!dispute) {
      return next(
        new mainError({
          name: "Not Found",
          message: "Dispute not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    dispute.status = status;
    if (adminNotes !== undefined)
      dispute.adminNotes = String(adminNotes).trim();
    if (
      [
        DisputeStatus.RESOLVED_REFUND,
        DisputeStatus.RESOLVED_RELEASE,
        DisputeStatus.DISMISSED,
      ].includes(status)
    ) {
      dispute.resolvedBy = new mongoose.Types.ObjectId(req.user?.userId);
      dispute.resolvedAt = new Date();
    }
    await dispute.save();
    if (status === DisputeStatus.RESOLVED_RELEASE) {
      await bookingModel.findByIdAndUpdate(dispute.bookingId, {
        $set: { bookingStatus: BookingStatus.COMPLETED },
      });
    } else if (status === DisputeStatus.RESOLVED_REFUND) {
      await bookingModel.findByIdAndUpdate(dispute.bookingId, {
        $set: { bookingStatus: BookingStatus.CANCELLED },
      });
    }
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Dispute updated successfully",
      data: dispute,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const listModerationEvents = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const events = await moderationEventModel
      .find()
      .populate("userId", "fullName email role")
      .populate("bookingId", "bookingReference")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Moderation events retrieved",
      data: events,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const updateModerationEvent = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;
    if (!["logged", "reviewed", "dismissed"].includes(status)) {
      return next(
        new mainError({
          name: "Validation Error",
          message: "Invalid moderation status",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const evt = await moderationEventModel.findByIdAndUpdate(
      id,
      {
        $set: {
          status,
          notes: notes ? String(notes).trim() : undefined,
          reviewedBy: req.user?.userId,
        },
      },
      { new: true },
    );
    if (!evt) {
      return next(
        new mainError({
          name: "Not Found",
          message: "Moderation event not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Moderation event updated",
      data: evt,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const listAdminInquiries = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const inquiries = await contactInquiryModel
      .find()
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Support inquiries retrieved",
      data: inquiries,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const authorizeSecuredRelease = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { bookingId } = req.params;
    if (!process.env.PAYSTACK_SECRET_KEY?.trim()) {
      return void res.status(503).json({
        success: false,
        status: 503,
        configured: false,
        message:
          "Cannot execute live payout release without configured payment-provider credentials and approved settlement configuration.",
      });
    }
    const booking = await bookingModel.findOne({
      _id: bookingId,
      paymentMethod: PaymentMethod.PIXORA_SECURED,
      bookingStatus: BookingStatus.COMPLETED,
      amountHeldMinor: { $gt: 0 },
      amountReleasedMinor: 0,
    });
    if (!booking) {
      return next(
        new mainError({
          name: "Release Ineligible",
          message:
            "Booking is ineligible for release or funds were already released",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const releaseAmountMinor = Math.min(
      booking.amountHeldMinor,
      booking.providerNetMinor,
    );
    const tx = await paymentTransactionModel.create({
      bookingId: booking._id,
      bookingReference: booking.bookingReference,
      customerId: booking.customerId,
      providerId: booking.providerId,
      paymentMethod: PaymentMethod.PIXORA_SECURED,
      type: TransactionType.PAYOUT_RELEASE,
      status: TransactionStatus.RELEASED,
      currency: booking.currency,
      amountMinor: releaseAmountMinor,
      serviceAmountMinor: booking.agreedPriceMinor,
      customerFeeMinor: booking.customerFeeMinor,
      providerCommissionMinor: booking.providerCommissionMinor,
      idempotencyKey: `release-${booking._id}`,
      confirmedBy: new mongoose.Types.ObjectId(req.user?.userId),
      releasedAt: new Date(),
      notes: "Authorized payout release by administrator",
    });
    booking.amountHeldMinor = 0;
    booking.amountReleasedMinor = releaseAmountMinor;
    booking.paymentStatus = PaymentStatus.RELEASED;
    booking.payoutStatus = PayoutStatus.PAID;
    await booking.save();
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Secured funds release recorded",
      data: { booking, transaction: tx },
    });
  } catch (error: unknown) {
    next(error);
  }
};
