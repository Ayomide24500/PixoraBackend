import { Response, NextFunction, Request } from "express";
import mongoose from "mongoose";
import bookingModel from "../model/bookingModel";
import providerProfileModel from "../model/providerProfileModel";
import serviceModel from "../model/serviceModel";
import categoryModel from "../model/categoryModel";
import conversationModel from "../model/conversationModel";
import paymentTransactionModel from "../model/paymentTransactionModel";
import reviewModel from "../model/reviewModel";
import { mainError } from "../../error/mainError";
import {
  BookingStatus,
  Http,
  NotificationType,
  PaymentMethod,
  PaymentStatus,
  UserRole,
} from "../../utils/enums";
import { AuthenticatedRequest } from "../../utils/interfaces";
import {
  calculatePixoraFees,
  generateBookingReference,
  toMinorUnits,
} from "../../utils/helperFunctions";
import {
  createAndEmitNotification,
  notifyBookingEvent,
} from "../../utils/notificationService";

const ALLOWED_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  [BookingStatus.PENDING]: [
    BookingStatus.ACCEPTED,
    BookingStatus.REJECTED,
    BookingStatus.CANCELLED,
  ],
  [BookingStatus.ACCEPTED]: [BookingStatus.CONFIRMED, BookingStatus.CANCELLED],
  [BookingStatus.CONFIRMED]: [
    BookingStatus.IN_PROGRESS,
    BookingStatus.AWAITING_COMPLETION,
    BookingStatus.CANCELLED,
    BookingStatus.DISPUTED,
  ],
  [BookingStatus.IN_PROGRESS]: [
    BookingStatus.AWAITING_COMPLETION,
    BookingStatus.COMPLETED,
    BookingStatus.DISPUTED,
  ],
  [BookingStatus.AWAITING_COMPLETION]: [
    BookingStatus.COMPLETED,
    BookingStatus.DISPUTED,
  ],
  [BookingStatus.COMPLETED]: [BookingStatus.DISPUTED],
  [BookingStatus.REJECTED]: [],
  [BookingStatus.CANCELLED]: [],
  [BookingStatus.DISPUTED]: [BookingStatus.COMPLETED, BookingStatus.CANCELLED],
};

const assertTransitionAllowed = (
  current: BookingStatus,
  nextStatus: BookingStatus,
) => {
  const allowed = ALLOWED_TRANSITIONS[current] || [];
  if (!allowed.includes(nextStatus)) {
    throw new mainError({
      name: "Invalid Booking Transition",
      message: `Cannot transition booking from "${current}" to "${nextStatus}"`,
      status: Http.Bad_Request,
      success: false,
    });
  }
};

const generateUniqueReference = async (): Promise<string> => {
  for (let i = 0; i < 6; i++) {
    const ref = generateBookingReference();
    const exists = await bookingModel
      .findOne({ bookingReference: ref })
      .select("_id")
      .lean();
    if (!exists) return ref;
  }
  return `PX-${Date.now().toString().slice(-6)}`;
};

const bookingAgreementText = (
  service: string,
  eventDate: Date,
  location: string,
  priceMinor: number,
  commissionMinor: number,
  creatorShareMinor: number,
  currency: string,
): string =>
  `Service: ${service}. Booking date: ${eventDate.toISOString()}. Location: ${location}. Agreed booking price: ${currency} ${(priceMinor / 100).toFixed(2)}. Pixora commission (10%): ${currency} ${(commissionMinor / 100).toFixed(2)}. Creator expected share (90%): ${currency} ${(creatorShareMinor / 100).toFixed(2)}. These are agreement and accounting figures only; Pixora payment processing, custody, and payouts are disabled. The customer is responsible for providing accurate requirements and access; the creator is responsible for delivering the agreed service. The parties must document any deposit, balance, cancellation, or rescheduling changes in the booking conversation. No automated refund is promised. Either party may use Pixora's dispute process for a booking issue. Agreement version v1.0.`;

export const createBooking = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const customerId = req.user?.userId;
    const {
      providerId,
      categoryId,
      serviceId,
      serviceDescription,
      jobDescription,
      proposedPrice,
      eventDate,
      eventTime,
      durationHours,
      locationText,
      paymentMethod,
      customerTermsAccepted,
    } = req.body;
    if (!providerId || !eventDate || !locationText || !paymentMethod) {
      return next(
        new mainError({
          name: "Validation Error",
          message:
            "Provider, event date, location, and payment method are required",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    if (!customerTermsAccepted) {
      return next(
        new mainError({
          name: "Terms Required",
          message:
            "You must read and accept the Pixora Booking & Payment Terms before submitting",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    if (!Object.values(PaymentMethod).includes(paymentMethod)) {
      return next(
        new mainError({
          name: "Validation Error",
          message: "Payment method must be 'direct' or 'pixora_secured'",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    if (paymentMethod === PaymentMethod.PIXORA_SECURED) {
      return next(
        new mainError({
          name: "Payment Method Unavailable",
          message:
            "Pixora-secured payments are unavailable. Choose direct payment to the provider.",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const provider = await providerProfileModel
      .findById(providerId)
      .populate("userId", "fullName email isActive isSuspended");
    if (!provider || !provider.isActive || !provider.isAcceptingBookings) {
      return next(
        new mainError({
          name: "Unavailable Provider",
          message: "This provider is not currently accepting bookings",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    if (String((provider.userId as any)._id) === String(customerId)) {
      return next(
        new mainError({
          name: "Validation Error",
          message: "You cannot create a booking with your own provider profile",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const parsedDate = new Date(eventDate);
    if (Number.isNaN(parsedDate.getTime())) {
      return next(
        new mainError({
          name: "Validation Error",
          message: "Invalid event date",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const dateISO = parsedDate.toISOString().slice(0, 10);
    if (provider.blockedDates.includes(dateISO)) {
      return next(
        new mainError({
          name: "Date Unavailable",
          message: "The provider has marked this date as unavailable",
          status: Http.Conflict,
          success: false,
        }),
      );
    }
    const dayStart = new Date(`${dateISO}T00:00:00.000Z`);
    const dayEnd = new Date(`${dateISO}T23:59:59.999Z`);
    const conflict = await bookingModel
      .findOne({
        providerId: provider._id,
        eventDate: { $gte: dayStart, $lte: dayEnd },
        bookingStatus: {
          $in: [
            BookingStatus.CONFIRMED,
            BookingStatus.IN_PROGRESS,
            BookingStatus.AWAITING_COMPLETION,
          ],
        },
      })
      .lean();
    if (conflict) {
      return next(
        new mainError({
          name: "Schedule Conflict",
          message:
            "This provider already has a confirmed booking on the selected date",
          status: Http.Conflict,
          success: false,
        }),
      );
    }
    let resolvedCategoryId = categoryId;
    let resolvedServiceDesc = serviceDescription
      ? String(serviceDescription).trim()
      : "";
    let authoritativePrice = 0;
    let resolvedServiceId: mongoose.Types.ObjectId | undefined;
    if (serviceId && mongoose.Types.ObjectId.isValid(serviceId)) {
      const srv = await serviceModel
        .findOne({
          _id: serviceId,
          providerId: provider._id,
          isActive: true,
        })
        .lean();
      if (!srv) {
        return next(
          new mainError({
            name: "Not Found",
            message: "Selected service not found for this provider",
            status: Http.Bad,
            success: false,
          }),
        );
      }
      resolvedServiceId = srv._id as mongoose.Types.ObjectId;
      resolvedCategoryId = resolvedCategoryId || String(srv.categoryId);
      resolvedServiceDesc = resolvedServiceDesc || srv.title;
      authoritativePrice = srv.basePrice;
    } else {
      const numericProposed = Number(proposedPrice);
      if (!Number.isNaN(numericProposed) && numericProposed > 0) {
        authoritativePrice = numericProposed;
      } else if (provider.priceRangeMin > 0) {
        authoritativePrice = provider.priceRangeMin;
      }
    }
    if (authoritativePrice <= 0) {
      return next(
        new mainError({
          name: "Validation Error",
          message:
            "A valid agreed service price or published service package is required",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    if (!resolvedCategoryId) {
      if (provider.categoryIds.length > 0) {
        resolvedCategoryId = String(provider.categoryIds[0]);
      } else {
        const fallbackCat = await categoryModel.findOne().lean();
        if (!fallbackCat) {
          return next(
            new mainError({
              name: "Validation Error",
              message: "Service category is required",
              status: Http.Bad_Request,
              success: false,
            }),
          );
        }
        resolvedCategoryId = String(fallbackCat._id);
      }
    }
    if (!resolvedServiceDesc) {
      const catDoc = await categoryModel.findById(resolvedCategoryId).lean();
      resolvedServiceDesc = catDoc?.name || "Visual Production Service";
    }
    const breakdown = calculatePixoraFees(
      authoritativePrice,
      provider.currency || "NGN",
    );
    const outstandingMinor = breakdown.serviceAmountMinor;
    const bookingReference = await generateUniqueReference();
    const booking = await bookingModel.create({
      bookingReference,
      customerId,
      providerId: provider._id,
      categoryId: resolvedCategoryId,
      serviceId: resolvedServiceId,
      serviceDescription: resolvedServiceDesc,
      jobDescription: jobDescription
        ? String(jobDescription).trim()
        : undefined,
      agreedPrice: breakdown.serviceAmount,
      currency: breakdown.currency,
      agreedPriceMinor: breakdown.serviceAmountMinor,
      customerFeeMinor: 0,
      customerTotalMinor: breakdown.serviceAmountMinor,
      providerCommissionMinor: breakdown.providerCommissionMinor,
      providerNetMinor: breakdown.providerNetMinor,
      amountPaidMinor: 0,
      amountSecuredMinor: 0,
      amountHeldMinor: 0,
      amountReleasedMinor: 0,
      amountRefundedMinor: 0,
      outstandingAmountMinor: outstandingMinor,
      eventDate: parsedDate,
      eventTime: eventTime ? String(eventTime).trim() : undefined,
      durationHours: Math.max(1, Number(durationHours) || 3),
      locationText: String(locationText).trim(),
      paymentMethod,
      paymentStatus: PaymentStatus.UNPAID,
      bookingStatus: BookingStatus.PENDING,
      customerTermsAccepted: true,
      customerTermsAcceptedAt: new Date(),
      termsVersion: "v1.0",
      agreementSnapshot: {
        version: "v1.0",
        text: bookingAgreementText(resolvedServiceDesc, parsedDate, String(locationText).trim(), breakdown.serviceAmountMinor, breakdown.providerCommissionMinor, breakdown.providerNetMinor, breakdown.currency),
        priceMinor: breakdown.serviceAmountMinor,
        commissionMinor: breakdown.providerCommissionMinor,
        creatorShareMinor: breakdown.providerNetMinor,
        customerAcceptedAt: new Date(),
        revision: 1,
      },
      providerAgreed: false,
      customerConfirmed: true,
    });
    const providerUserId = (provider.userId as any)._id;
    await conversationModel.findOneAndUpdate(
      {
        customerId,
        providerProfileId: provider._id,
        bookingId: booking._id,
      },
      {
        $setOnInsert: {
          customerId,
          providerProfileId: provider._id,
          providerUserId,
          bookingId: booking._id,
        },
      },
      { upsert: true, new: true },
    );
    await createAndEmitNotification({
      userId: providerUserId,
      role: UserRole.PROVIDER,
      type: NotificationType.BOOKING_REQUEST,
      title: "New booking request",
      message: `${req.user?.fullName} requested ${resolvedServiceDesc} on ${dateISO}.`,
      reference: bookingReference,
      bookingId: booking._id as mongoose.Types.ObjectId,
    });
    await createAndEmitNotification({
      userId: customerId!,
      role: UserRole.CUSTOMER,
      type: NotificationType.BOOKING_REQUEST,
      title: "Booking request sent",
      message: `Your request ${bookingReference} was sent to ${
        provider.businessName || (provider.userId as any).fullName
      }.`,
      reference: bookingReference,
      bookingId: booking._id as mongoose.Types.ObjectId,
    });
    notifyBookingEvent(providerUserId, "booking:updated", booking);
    await booking.populate([
      { path: "customerId", select: "fullName email phone avatarUrl" },
      {
        path: "providerId",
        select: "businessName city state area verificationStatus userId",
        populate: { path: "userId", select: "fullName email avatarUrl" },
      },
      { path: "categoryId", select: "name slug" },
    ]);
    return void res.status(Http.Created).json({
      success: true,
      status: Http.Created,
      message: "Booking request submitted successfully",
      data: booking,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const listBookings = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { status, paymentMethod } = req.query as Record<
      string,
      string | undefined
    >;
    const filter: Record<string, any> = {};
    if (req.user?.role === UserRole.CUSTOMER) {
      filter.customerId = req.user.userId;
    } else if (req.user?.role === UserRole.PROVIDER) {
      const profile = await providerProfileModel
        .findOne({ userId: req.user.userId })
        .select("_id")
        .lean();
      if (!profile) {
        return void res.status(Http.Ok).json({
          success: true,
          status: Http.Ok,
          message: "Bookings retrieved",
          data: [],
        });
      }
      filter.providerId = profile._id;
    }
    if (
      status &&
      Object.values(BookingStatus).includes(status as BookingStatus)
    ) {
      filter.bookingStatus = status;
    }
    if (
      paymentMethod &&
      Object.values(PaymentMethod).includes(paymentMethod as PaymentMethod)
    ) {
      filter.paymentMethod = paymentMethod;
    }
    const bookings = await bookingModel
      .find(filter)
      .populate("customerId", "fullName email avatarUrl")
      .populate({
        path: "providerId",
        select: "businessName city state area verificationStatus userId",
        populate: { path: "userId", select: "fullName email avatarUrl" },
      })
      .populate("categoryId", "name slug")
      .sort({ createdAt: -1 })
      .lean();
    const bookingIds = bookings.map((b) => b._id);
    const reviews = await reviewModel
      .find({ bookingId: { $in: bookingIds } })
      .select("bookingId overallRating")
      .lean();
    const reviewedMap = new Map(reviews.map((r) => [String(r.bookingId), r]));
    const enriched = bookings.map((b) => ({
      ...b,
      hasReview: reviewedMap.has(String(b._id)),
    }));
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Bookings retrieved successfully",
      data: enriched,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const getBookingById = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { id } = req.params;
    const booking = await bookingModel
      .findById(id)
      .populate("customerId", "fullName email avatarUrl")
      .populate({
        path: "providerId",
        populate: { path: "userId", select: "fullName email avatarUrl" },
      })
      .populate("categoryId", "name slug")
      .populate("serviceId", "title basePrice durationHours deliverables")
      .lean();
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
    const providerUserId = String(
      (booking.providerId as any)?.userId?._id || "",
    );
    const isOwner =
      String((booking.customerId as any)?._id || booking.customerId) ===
        req.user?.userId ||
      providerUserId === req.user?.userId ||
      req.user?.role === UserRole.ADMIN;
    if (!isOwner) {
      return next(
        new mainError({
          name: "Authorization Error",
          message: "You are not authorized to view this booking",
          status: Http.Forbidden,
          success: false,
        }),
      );
    }
    const transactions = await paymentTransactionModel
      .find({ bookingId: booking._id })
      .sort({ createdAt: -1 })
      .lean();
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Booking details retrieved",
      data: {
        booking,
        transactions,
      },
    });
  } catch (error: unknown) {
    next(error);
  }
};

const loadAuthorizedBooking = async (
  bookingId: string,
  req: AuthenticatedRequest,
) => {
  const booking = await bookingModel.findById(bookingId).populate({
    path: "providerId",
    select: "businessName userId",
    populate: { path: "userId", select: "fullName email" },
  });

  if (!booking) {
    throw new mainError({
      name: "Not Found",
      message: "Booking not found",
      status: Http.Bad,
      success: false,
    });
  }

  const providerUserId = String((booking.providerId as any)?.userId?._id || "");
  const isCustomer = String(booking.customerId) === req.user?.userId;
  const isProvider = providerUserId === req.user?.userId;
  const isAdmin = req.user?.role === UserRole.ADMIN;

  return { booking, providerUserId, isCustomer, isProvider, isAdmin };
};

export const respondToBooking = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { id } = req.params;
    const { action, agreedPrice, note, agreementAccepted } = req.body;
    const { booking, providerUserId, isProvider } = await loadAuthorizedBooking(
      id,
      req,
    );
    if (!isProvider) {
      return next(
        new mainError({
          name: "Authorization Error",
          message: "Only the assigned provider can respond to this booking",
          status: Http.Forbidden,
          success: false,
        }),
      );
    }
    if (action !== "accept" && action !== "reject") {
      return next(
        new mainError({
          name: "Validation Error",
          message: "Action must be 'accept' or 'reject'",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const nextStatus =
      action === "accept" ? BookingStatus.ACCEPTED : BookingStatus.REJECTED;
    assertTransitionAllowed(booking.bookingStatus, nextStatus);
    if (action === "accept" && agreementAccepted !== true) {
      return next(
        new mainError({
          name: "Agreement Required",
          message: "Review and accept the booking financial agreement before accepting this request",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    if (action === "accept" && agreedPrice !== undefined) {
      const numericPrice = Number(agreedPrice);
      if (!Number.isNaN(numericPrice) && numericPrice > 0) {
        const breakdown = calculatePixoraFees(numericPrice, booking.currency);
        booking.agreedPrice = breakdown.serviceAmount;
        booking.agreedPriceMinor = breakdown.serviceAmountMinor;
        booking.customerFeeMinor = 0;
        booking.customerTotalMinor = breakdown.serviceAmountMinor;
        booking.providerCommissionMinor = breakdown.providerCommissionMinor;
        booking.providerNetMinor = breakdown.providerNetMinor;
        const revision = (booking.agreementSnapshot?.revision || 1) + 1;
        booking.customerConfirmed = false;
        booking.agreementSnapshot = {
          version: `v1.${revision - 1}`,
          text: bookingAgreementText(booking.serviceDescription, booking.eventDate, booking.locationText, breakdown.serviceAmountMinor, breakdown.providerCommissionMinor, breakdown.providerNetMinor, breakdown.currency),
          priceMinor: breakdown.serviceAmountMinor,
          commissionMinor: breakdown.providerCommissionMinor,
          creatorShareMinor: breakdown.providerNetMinor,
          providerAcceptedAt: undefined,
          revision,
        };
        booking.outstandingAmountMinor =
          booking.paymentMethod === PaymentMethod.PIXORA_SECURED
            ? Math.max(
                0,
                breakdown.customerTotalMinor - booking.amountPaidMinor,
              )
            : Math.max(
                0,
                breakdown.serviceAmountMinor - booking.amountPaidMinor,
              );
      }
    }
    booking.bookingStatus = nextStatus;
    if (action === "accept") {
      booking.providerAgreed = true;
      if (booking.agreementSnapshot) {
        booking.agreementSnapshot.providerAcceptedAt = new Date();
      }
    } else if (note) {
      booking.cancellationReason = String(note).trim();
    }
    await booking.save();
    await createAndEmitNotification({
      userId: booking.customerId,
      role: UserRole.CUSTOMER,
      type:
        action === "accept"
          ? NotificationType.BOOKING_ACCEPTED
          : NotificationType.BOOKING_REJECTED,
      title:
        action === "accept" ? "Booking accepted" : "Booking request declined",
      message:
        action === "accept"
          ? `${
              (booking.providerId as any)?.businessName || "Provider"
            } accepted ${booking.bookingReference}.`
          : `${
              (booking.providerId as any)?.businessName || "Provider"
            } declined ${booking.bookingReference}.`,
      reference: booking.bookingReference,
      bookingId: booking._id as mongoose.Types.ObjectId,
    });
    notifyBookingEvent(booking.customerId, "booking:updated", booking);
    notifyBookingEvent(providerUserId, "booking:updated", booking);
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message:
        action === "accept"
          ? "Booking accepted successfully"
          : "Booking declined",
      data: booking,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const confirmBookingAgreement = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { id } = req.params;
    const { booking, providerUserId, isCustomer, isProvider } =
      await loadAuthorizedBooking(id, req);
    if (!isCustomer && !isProvider) {
      return next(
        new mainError({
          name: "Authorization Error",
          message: "Unauthorized to confirm this booking",
          status: Http.Forbidden,
          success: false,
        }),
      );
    }
    assertTransitionAllowed(booking.bookingStatus, BookingStatus.CONFIRMED);
    const { paymentMethod } = req.body;
    if (paymentMethod === PaymentMethod.PIXORA_SECURED) {
      return next(
        new mainError({
          name: "Payment Method Unavailable",
          message:
            "Pixora-secured payments are unavailable. This booking must use direct payment.",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    if (
      paymentMethod &&
      Object.values(PaymentMethod).includes(paymentMethod) &&
      booking.amountPaidMinor === 0
    ) {
      booking.paymentMethod = paymentMethod;
      booking.outstandingAmountMinor =
        paymentMethod === PaymentMethod.PIXORA_SECURED
          ? booking.customerTotalMinor
          : booking.agreedPriceMinor;
    }
    if (isCustomer) booking.customerConfirmed = true;
    if (isProvider) booking.providerAgreed = true;
    if (booking.agreementSnapshot) {
      if (isCustomer) booking.agreementSnapshot.customerAcceptedAt = new Date();
      if (isProvider) booking.agreementSnapshot.providerAcceptedAt = new Date();
      if (
        !booking.agreementSnapshot.customerAcceptedAt ||
        !booking.agreementSnapshot.providerAcceptedAt
      ) {
        await booking.save();
        return void res.status(Http.Ok).json({
          success: true,
          status: Http.Ok,
          message: "Agreement acceptance recorded; waiting for the other party",
          data: booking,
        });
      }
    }
    booking.bookingStatus = BookingStatus.CONFIRMED;
    await booking.save();
    const targetUserId = isCustomer
      ? providerUserId
      : String(booking.customerId);
    const targetRole = isCustomer ? UserRole.PROVIDER : UserRole.CUSTOMER;
    await createAndEmitNotification({
      userId: targetUserId,
      role: targetRole,
      type: NotificationType.BOOKING_CONFIRMED,
      title: "Booking confirmed",
      message: `Booking ${booking.bookingReference} is now confirmed by both parties.`,
      reference: booking.bookingReference,
      bookingId: booking._id as mongoose.Types.ObjectId,
    });
    notifyBookingEvent(booking.customerId, "booking:updated", booking);
    notifyBookingEvent(providerUserId, "booking:updated", booking);
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Booking agreement confirmed",
      data: booking,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const startBookingWork = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { id } = req.params;
    const { booking, providerUserId, isProvider } = await loadAuthorizedBooking(
      id,
      req,
    );
    if (!isProvider) {
      return next(
        new mainError({
          name: "Authorization Error",
          message: "Only the assigned provider can mark work in progress",
          status: Http.Forbidden,
          success: false,
        }),
      );
    }
    assertTransitionAllowed(booking.bookingStatus, BookingStatus.IN_PROGRESS);
    booking.bookingStatus = BookingStatus.IN_PROGRESS;
    await booking.save();
    notifyBookingEvent(booking.customerId, "booking:updated", booking);
    notifyBookingEvent(providerUserId, "booking:updated", booking);
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Booking marked as in progress",
      data: booking,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const requestBookingCompletion = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { id } = req.params;
    const { booking, providerUserId, isProvider } = await loadAuthorizedBooking(
      id,
      req,
    );
    if (!isProvider) {
      return next(
        new mainError({
          name: "Authorization Error",
          message: "Only the assigned provider can request completion",
          status: Http.Forbidden,
          success: false,
        }),
      );
    }
    assertTransitionAllowed(
      booking.bookingStatus,
      BookingStatus.AWAITING_COMPLETION,
    );
    booking.bookingStatus = BookingStatus.AWAITING_COMPLETION;
    booking.completionRequestedAt = new Date();
    await booking.save();
    await createAndEmitNotification({
      userId: booking.customerId,
      role: UserRole.CUSTOMER,
      type: NotificationType.BOOKING_COMPLETION_REQUESTED,
      title: "Completion confirmation requested",
      message: `${
        (booking.providerId as any)?.businessName || "Your provider"
      } marked ${booking.bookingReference} ready for your completion confirmation.`,
      reference: booking.bookingReference,
      bookingId: booking._id as mongoose.Types.ObjectId,
    });
    notifyBookingEvent(booking.customerId, "booking:updated", booking);
    notifyBookingEvent(providerUserId, "booking:updated", booking);
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Completion confirmation requested from customer",
      data: booking,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const confirmBookingCompletion = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { id } = req.params;
    const { booking, providerUserId, isCustomer } = await loadAuthorizedBooking(
      id,
      req,
    );
    if (!isCustomer) {
      return next(
        new mainError({
          name: "Authorization Error",
          message: "Only the customer can confirm job completion",
          status: Http.Forbidden,
          success: false,
        }),
      );
    }
    assertTransitionAllowed(booking.bookingStatus, BookingStatus.COMPLETED);
    booking.bookingStatus = BookingStatus.COMPLETED;
    booking.completedAt = new Date();
    await booking.save();
    await providerProfileModel.findByIdAndUpdate(booking.providerId, {
      $inc: { completedJobsCount: 1 },
    });
    await createAndEmitNotification({
      userId: providerUserId,
      role: UserRole.PROVIDER,
      type: NotificationType.BOOKING_COMPLETED,
      title: "Booking completed",
      message: `Customer confirmed completion for ${booking.bookingReference}.`,
      reference: booking.bookingReference,
      bookingId: booking._id as mongoose.Types.ObjectId,
    });
    notifyBookingEvent(booking.customerId, "booking:updated", booking);
    notifyBookingEvent(providerUserId, "booking:updated", booking);
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Booking completed! You can now leave a review.",
      data: booking,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const cancelBooking = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    const { booking, providerUserId, isCustomer, isProvider, isAdmin } =
      await loadAuthorizedBooking(id, req);
    if (!isCustomer && !isProvider && !isAdmin) {
      return next(
        new mainError({
          name: "Authorization Error",
          message: "Unauthorized to cancel this booking",
          status: Http.Forbidden,
          success: false,
        }),
      );
    }
    assertTransitionAllowed(booking.bookingStatus, BookingStatus.CANCELLED);
    booking.bookingStatus = BookingStatus.CANCELLED;
    booking.cancelledBy = new mongoose.Types.ObjectId(req.user?.userId);
    booking.cancellationReason = reason
      ? String(reason).trim()
      : "Cancelled by user";
    await booking.save();
    const notifyTarget = isCustomer
      ? { userId: providerUserId, role: UserRole.PROVIDER }
      : { userId: booking.customerId, role: UserRole.CUSTOMER };
    await createAndEmitNotification({
      userId: notifyTarget.userId,
      role: notifyTarget.role,
      type: NotificationType.BOOKING_CANCELLED,
      title: "Booking cancelled",
      message: `Booking ${booking.bookingReference} was cancelled.`,
      reference: booking.bookingReference,
      bookingId: booking._id as mongoose.Types.ObjectId,
    });
    notifyBookingEvent(booking.customerId, "booking:updated", booking);
    notifyBookingEvent(providerUserId, "booking:updated", booking);
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Booking cancelled successfully",
      data: booking,
    });
  } catch (error: unknown) {
    next(error);
  }
};
