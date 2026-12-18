import crypto from "crypto";
import { Request, Response, NextFunction } from "express";
import axios from "axios";
import mongoose from "mongoose";
import bookingModel from "../model/bookingModel";
import paymentTransactionModel from "../model/paymentTransactionModel";
import providerProfileModel from "../model/providerProfileModel";
import { mainError } from "../../error/mainError";
import {
  BookingStatus,
  Http,
  NotificationType,
  PaymentMethod,
  PaymentStatus,
  PayoutStatus,
  TransactionStatus,
  TransactionType,
  UserRole,
} from "../../utils/enums";
import { AuthenticatedRequest } from "../../utils/interfaces";
import { toMajorUnits, toMinorUnits } from "../../utils/helperFunctions";
import {
  createAndEmitNotification,
  notifyBookingEvent,
} from "../../utils/notificationService";

const isPaystackConfigured = (): boolean =>
  Boolean(process.env.PAYSTACK_SECRET_KEY?.trim());

export const getPaymentConfigurationStatus = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Payment provider readiness retrieved",
      data: {
        directPaymentEnabled: true,
        securedPaymentProvider: "none",
        securedPaymentConfigured: false,
        currency: "NGN",
      },
    });
  } catch (error: unknown) {
    next(error);
  }
};

// -------------------- OPTION A: DIRECT PAYMENT --------------------

export const declareDirectPayment = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { bookingId } = req.params;
    const { amount, notes, idempotencyKey } = req.body;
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
          message: "Only the booking customer can declare a direct payment",
          status: Http.Forbidden,
          success: false,
        }),
      );
    }
    if (booking.paymentMethod !== PaymentMethod.DIRECT) {
      return next(
        new mainError({
          name: "Invalid Payment Method",
          message:
            "This booking uses Pixora-Secured payment, not Direct payment",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    if (
      [
        BookingStatus.PENDING,
        BookingStatus.CANCELLED,
        BookingStatus.REJECTED,
      ].includes(booking.bookingStatus)
    ) {
      return next(
        new mainError({
          name: "Invalid Booking State",
          message:
            "Direct payment can only be declared after the provider accepts the booking",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const declaredMajor =
      amount !== undefined
        ? Number(amount)
        : toMajorUnits(booking.outstandingAmountMinor);
    const declaredMinor = toMinorUnits(declaredMajor);
    if (declaredMinor <= 0) {
      return next(
        new mainError({
          name: "Validation Error",
          message: "Payment amount must be greater than zero",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const pendingDeclarations = await paymentTransactionModel.aggregate([
      {
        $match: {
          bookingId: booking._id,
          type: TransactionType.DIRECT_DECLARED,
          status: TransactionStatus.PENDING,
        },
      },
      { $group: { _id: null, amountMinor: { $sum: "$amountMinor" } } },
    ]);
    const pendingAmountMinor = pendingDeclarations[0]?.amountMinor || 0;
    if (declaredMinor + pendingAmountMinor > booking.outstandingAmountMinor) {
      return next(
        new mainError({
          name: "Payment Amount Exceeded",
          message:
            "Declared payments cannot exceed the booking's outstanding balance",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    if (idempotencyKey) {
      const existingTx = await paymentTransactionModel
        .findOne({ idempotencyKey: String(idempotencyKey) })
        .lean();
      if (existingTx) {
        if (
          String(existingTx.bookingId) !== String(booking._id) ||
          String(existingTx.customerId) !== String(booking.customerId) ||
          existingTx.type !== TransactionType.DIRECT_DECLARED
        ) {
          return next(
            new mainError({
              name: "Idempotency Key Conflict",
              message:
                "This idempotency key is already used by another transaction",
              status: Http.Conflict,
              success: false,
            }),
          );
        }
        return void res.status(Http.Ok).json({
          success: true,
          status: Http.Ok,
          message: "Direct payment declaration already recorded",
          data: { booking, transaction: existingTx },
        });
      }
    }
    const tx = await paymentTransactionModel.create({
      bookingId: booking._id,
      bookingReference: booking.bookingReference,
      customerId: booking.customerId,
      providerId: booking.providerId._id,
      paymentMethod: PaymentMethod.DIRECT,
      type: TransactionType.DIRECT_DECLARED,
      status: TransactionStatus.PENDING,
      currency: booking.currency,
      amountMinor: declaredMinor,
      serviceAmountMinor: declaredMinor,
      customerFeeMinor: 0,
      providerCommissionMinor: 0,
      idempotencyKey: idempotencyKey ? String(idempotencyKey) : undefined,
      declaredBy: new mongoose.Types.ObjectId(req.user?.userId),
      notes: notes
        ? String(notes).trim()
        : "Direct payment declared by customer",
    });
    booking.paymentStatus = PaymentStatus.AWAITING_CONFIRMATION;
    await booking.save();
    const providerUserId = String((booking.providerId as any).userId);
    await createAndEmitNotification({
      userId: providerUserId,
      role: UserRole.PROVIDER,
      type: NotificationType.PAYMENT_STATUS_CHANGED,
      title: "Direct payment declared",
      message: `Customer declared a direct payment of ₦${declaredMajor.toLocaleString()} for ${booking.bookingReference}. Please confirm receipt.`,
      reference: booking.bookingReference,
      bookingId: booking._id as mongoose.Types.ObjectId,
    });
    notifyBookingEvent(providerUserId, "booking:updated", booking);
    return void res.status(Http.Created).json({
      success: true,
      status: Http.Created,
      message:
        "Direct payment declared. Awaiting provider confirmation (funds are paid directly, not held by Pixora).",
      data: { booking, transaction: tx },
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const confirmDirectPayment = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { bookingId } = req.params;
    const { transactionId } = req.body;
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
    const providerUserId = String((booking.providerId as any)?.userId);
    if (
      providerUserId !== req.user?.userId &&
      req.user?.role !== UserRole.ADMIN
    ) {
      return next(
        new mainError({
          name: "Authorization Error",
          message:
            "Only the assigned provider can confirm direct payment receipt",
          status: Http.Forbidden,
          success: false,
        }),
      );
    }
    if (booking.paymentMethod !== PaymentMethod.DIRECT) {
      return next(
        new mainError({
          name: "Invalid Payment Method",
          message: "This booking does not use direct payment",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const txFilter: Record<string, any> = {
      bookingId: booking._id,
      type: TransactionType.DIRECT_DECLARED,
      status: TransactionStatus.PENDING,
    };
    if (transactionId && !mongoose.Types.ObjectId.isValid(transactionId)) {
      return next(
        new mainError({
          name: "Validation Error",
          message: "Invalid payment transaction ID",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    if (transactionId) {
      txFilter._id = transactionId;
    }
    const tx = await paymentTransactionModel.findOne(txFilter);
    if (!tx) {
      return next(
        new mainError({
          name: "Not Found",
          message: "No pending direct payment declaration found to confirm",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    if (tx.amountMinor > booking.outstandingAmountMinor) {
      return next(
        new mainError({
          name: "Payment Amount Exceeded",
          message: "This declaration exceeds the booking's outstanding balance",
          status: Http.Conflict,
          success: false,
        }),
      );
    }
    const confirmedTx = await paymentTransactionModel.findOneAndUpdate(
      { _id: tx._id, status: TransactionStatus.PENDING },
      {
        $set: {
          status: TransactionStatus.SUCCEEDED,
          confirmedBy: new mongoose.Types.ObjectId(req.user?.userId),
          verifiedAt: new Date(),
        },
      },
      { new: true },
    );
    if (!confirmedTx) {
      return next(
        new mainError({
          name: "Payment Already Confirmed",
          message: "This direct payment declaration has already been confirmed",
          status: Http.Conflict,
          success: false,
        }),
      );
    }
    const updatedBooking = await bookingModel.findOneAndUpdate(
      {
        _id: booking._id,
        paymentMethod: PaymentMethod.DIRECT,
        $expr: { $gte: ["$outstandingAmountMinor", tx.amountMinor] },
      },
      [
        {
          $set: {
            amountPaidMinor: { $add: ["$amountPaidMinor", tx.amountMinor] },
            outstandingAmountMinor: {
              $subtract: ["$outstandingAmountMinor", tx.amountMinor],
            },
            amountSecuredMinor: 0,
            amountHeldMinor: 0,
            paymentStatus: {
              $cond: [
                {
                  $eq: [
                    { $subtract: ["$outstandingAmountMinor", tx.amountMinor] },
                    0,
                  ],
                },
                PaymentStatus.PAID,
                PaymentStatus.PARTIALLY_PAID,
              ],
            },
          },
        },
      ],
      { new: true },
    );
    if (!updatedBooking) {
      await paymentTransactionModel.updateOne(
        { _id: confirmedTx._id, status: TransactionStatus.SUCCEEDED },
        {
          $set: { status: TransactionStatus.PENDING },
          $unset: { confirmedBy: 1, verifiedAt: 1 },
        },
      );
      return next(
        new mainError({
          name: "Payment Amount Exceeded",
          message: "The outstanding balance changed; refresh and try again",
          status: Http.Conflict,
          success: false,
        }),
      );
    }
    booking.amountPaidMinor = updatedBooking.amountPaidMinor;
    booking.outstandingAmountMinor = updatedBooking.outstandingAmountMinor;
    booking.paymentStatus = updatedBooking.paymentStatus;
    await createAndEmitNotification({
      userId: booking.customerId,
      role: UserRole.CUSTOMER,
      type: NotificationType.PAYMENT_CONFIRMED,
      title: "Direct payment confirmed",
      message: `Provider confirmed your direct payment for ${booking.bookingReference}.`,
      reference: booking.bookingReference,
      bookingId: booking._id as mongoose.Types.ObjectId,
    });
    notifyBookingEvent(booking.customerId, "booking:updated", booking);
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Direct payment receipt confirmed",
      data: { booking: updatedBooking, transaction: confirmedTx },
    });
  } catch (error: unknown) {
    next(error);
  }
};

// -------------------- OPTION B: PIXORA-SECURED PAYMENT --------------------

export const initializeSecuredPayment = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { bookingId } = req.params;
    const { amount, milestoneLabel, idempotencyKey } = req.body;
    const booking = await bookingModel.findById(bookingId);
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
          message: "Only the booking customer can initiate secured payment",
          status: Http.Forbidden,
          success: false,
        }),
      );
    }
    if (booking.paymentMethod !== PaymentMethod.PIXORA_SECURED) {
      return next(
        new mainError({
          name: "Invalid Payment Method",
          message: "This booking is configured for direct payment",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    if (booking.outstandingAmountMinor <= 0) {
      return next(
        new mainError({
          name: "Already Paid",
          message: "This booking has no outstanding secured balance",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const requestedMinor =
      amount !== undefined
        ? toMinorUnits(Number(amount))
        : booking.outstandingAmountMinor;
    if (
      requestedMinor <= 0 ||
      requestedMinor > booking.outstandingAmountMinor
    ) {
      return next(
        new mainError({
          name: "Validation Error",
          message: `Payment amount must be between ₦1 and ₦${toMajorUnits(
            booking.outstandingAmountMinor,
          ).toLocaleString()}`,
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    if (!isPaystackConfigured()) {
      return void res.status(503).json({
        success: false,
        status: 503,
        configured: false,
        message:
          "Pixora-Secured payment provider credentials (PAYSTACK_SECRET_KEY) are not configured on the server yet. Integration architecture is ready.",
        data: {
          bookingReference: booking.bookingReference,
          currency: booking.currency,
          requestedAmountMinor: requestedMinor,
          outstandingAmountMinor: booking.outstandingAmountMinor,
        },
      });
    }
    if (idempotencyKey) {
      const existing = await paymentTransactionModel
        .findOne({ idempotencyKey: String(idempotencyKey) })
        .lean();
      if (existing) {
        return void res.status(Http.Ok).json({
          success: true,
          status: Http.Ok,
          message: "Secured payment already initialized",
          data: { transaction: existing },
        });
      }
    }
    const reference = `PXSEC-${booking.bookingReference}-${Date.now()}`;
    const callbackUrl = `${
      process.env.FRONTEND_URL || process.env.APP_URL || "http://localhost:5173"
    }/dashboard?payment_ref=${reference}`;
    const paystackResp = await axios.post(
      "https://api.paystack.co/transaction/initialize",
      {
        email: req.user?.email,
        amount: requestedMinor,
        currency: booking.currency,
        reference,
        callback_url: callbackUrl,
        metadata: {
          bookingId: String(booking._id),
          bookingReference: booking.bookingReference,
          milestoneLabel: milestoneLabel || "Secured Booking Payment",
        },
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
          "Content-Type": "application/json",
        },
      },
    );
    const tx = await paymentTransactionModel.create({
      bookingId: booking._id,
      bookingReference: booking.bookingReference,
      customerId: booking.customerId,
      providerId: booking.providerId,
      paymentMethod: PaymentMethod.PIXORA_SECURED,
      type: TransactionType.SECURED_PAYMENT,
      status: TransactionStatus.INITIATED,
      currency: booking.currency,
      amountMinor: requestedMinor,
      serviceAmountMinor: Math.min(requestedMinor, booking.agreedPriceMinor),
      customerFeeMinor: Math.max(
        0,
        requestedMinor - Math.min(requestedMinor, booking.agreedPriceMinor),
      ),
      providerCommissionMinor: 0,
      milestoneLabel: milestoneLabel || "Secured Booking Payment",
      releaseConditions:
        "Released upon job completion confirmation and authorized payout review.",
      cancellationConditions:
        "Subject to Pixora cancellation policy before job start.",
      refundConditions:
        "Refundable upon verified cancellation or dispute resolution.",
      providerReference: reference,
      idempotencyKey: idempotencyKey ? String(idempotencyKey) : undefined,
    });
    return void res.status(Http.Created).json({
      success: true,
      status: Http.Created,
      message: "Secured payment initialized",
      data: {
        authorizationUrl: paystackResp.data?.data?.authorization_url,
        accessCode: paystackResp.data?.data?.access_code,
        reference,
        transaction: tx,
      },
    });
  } catch (error: unknown) {
    next(error);
  }
};

const applyVerifiedSecuredPayment = async (
  providerReference: string,
  verifiedAmountMinor: number,
  verifiedCurrency: string,
  gatewayPayload: any,
) => {
  const tx = await paymentTransactionModel.findOne({ providerReference });
  if (!tx) return null;

  // Idempotent duplicate-payment guard
  if (
    tx.status === TransactionStatus.HELD ||
    tx.status === TransactionStatus.SUCCEEDED ||
    tx.status === TransactionStatus.RELEASED
  ) {
    return tx;
  }

  if (
    verifiedAmountMinor < tx.amountMinor ||
    verifiedCurrency.toUpperCase() !== tx.currency.toUpperCase()
  ) {
    tx.status = TransactionStatus.FAILED;
    tx.notes = "Amount or currency mismatch during gateway verification";
    tx.metadata = gatewayPayload;
    await tx.save();
    return tx;
  }

  tx.status = TransactionStatus.HELD;
  tx.verifiedAt = new Date();
  tx.metadata = gatewayPayload;
  await tx.save();

  const booking = await bookingModel.findById(tx.bookingId).populate({
    path: "providerId",
    select: "userId",
  });
  if (booking) {
    booking.amountPaidMinor += tx.amountMinor;
    booking.amountSecuredMinor += tx.amountMinor;
    booking.amountHeldMinor += tx.amountMinor;
    booking.outstandingAmountMinor = Math.max(
      0,
      booking.customerTotalMinor - booking.amountPaidMinor,
    );
    booking.paymentStatus =
      booking.outstandingAmountMinor === 0
        ? PaymentStatus.HELD
        : PaymentStatus.PARTIALLY_PAID;
    await booking.save();

    const providerUserId = String((booking.providerId as any)?.userId || "");
    await createAndEmitNotification({
      userId: booking.customerId,
      role: UserRole.CUSTOMER,
      type: NotificationType.PAYMENT_CONFIRMED,
      title: "Secured payment verified",
      message: `₦${toMajorUnits(tx.amountMinor).toLocaleString()} secured for ${
        booking.bookingReference
      }.`,
      reference: booking.bookingReference,
      bookingId: booking._id as mongoose.Types.ObjectId,
    });

    if (providerUserId) {
      await createAndEmitNotification({
        userId: providerUserId,
        role: UserRole.PROVIDER,
        type: NotificationType.PAYMENT_CONFIRMED,
        title: "Booking payment secured",
        message: `Customer secured ₦${toMajorUnits(
          tx.amountMinor,
        ).toLocaleString()} for ${booking.bookingReference}.`,
        reference: booking.bookingReference,
        bookingId: booking._id as mongoose.Types.ObjectId,
      });
    }
  }

  return tx;
};

export const verifySecuredPayment = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { reference } = req.params;
    if (!isPaystackConfigured()) {
      return next(
        new mainError({
          name: "Configuration Error",
          message:
            "Payment verification requires PAYSTACK_SECRET_KEY to be configured",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const tx = await paymentTransactionModel.findOne({
      providerReference: reference,
    });
    if (!tx) {
      return next(
        new mainError({
          name: "Not Found",
          message: "Payment transaction not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    const verifyResp = await axios.get(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(
        reference,
      )}`,
      {
        headers: {
          Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
        },
      },
    );
    const gatewayData = verifyResp.data?.data;
    if (gatewayData?.status !== "success") {
      return next(
        new mainError({
          name: "Payment Verification Failed",
          message: "Payment has not succeeded on the payment gateway",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const updatedTx = await applyVerifiedSecuredPayment(
      reference,
      Number(gatewayData.amount),
      String(gatewayData.currency || "NGN"),
      gatewayData,
    );
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Secured payment verified successfully",
      data: updatedTx,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const handlePaystackWebhook = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const secret = process.env.PAYSTACK_SECRET_KEY?.trim();
    if (!secret) {
      return next(
        new mainError({
          name: "Configuration Error",
          message: "Paystack webhook secret is not configured",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    const signature = req.headers["x-paystack-signature"] as string | undefined;
    if (!signature) {
      return next(
        new mainError({
          name: "Webhook Verification Error",
          message: "Missing Paystack signature header",
          status: Http.Unauthorized,
          success: false,
        }),
      );
    }
    const rawBody = (req as any).rawBody || JSON.stringify(req.body);
    const expectedHash = crypto
      .createHmac("sha512", secret)
      .update(rawBody)
      .digest("hex");
    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expectedHash);
    if (
      sigBuf.length !== expBuf.length ||
      !crypto.timingSafeEqual(sigBuf, expBuf)
    ) {
      return next(
        new mainError({
          name: "Webhook Verification Error",
          message: "Invalid webhook signature",
          status: Http.Unauthorized,
          success: false,
        }),
      );
    }
    const event = req.body;
    if (event?.event === "charge.success" && event?.data?.reference) {
      await applyVerifiedSecuredPayment(
        String(event.data.reference),
        Number(event.data.amount),
        String(event.data.currency || "NGN"),
        event.data,
      );
    }
    return void res.status(Http.Ok).json({ received: true });
  } catch (error: unknown) {
    next(error);
  }
};

// -------------------- PAYOUT REQUESTS & TRANSACTIONS --------------------

export const requestBookingPayout = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { bookingId } = req.params;
    const profile = await providerProfileModel
      .findOne({ userId: req.user?.userId })
      .lean();
    if (!profile) {
      return next(
        new mainError({
          name: "Not Found",
          message: "Provider profile not found",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    const booking = await bookingModel.findOne({
      _id: bookingId,
      providerId: profile._id,
    });
    if (!booking) {
      return next(
        new mainError({
          name: "Not Found",
          message: "Booking not found for this provider",
          status: Http.Bad,
          success: false,
        }),
      );
    }
    if (booking.bookingStatus !== BookingStatus.COMPLETED) {
      return next(
        new mainError({
          name: "Payout Ineligible",
          message:
            "Payouts can only be requested after the booking is completed",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    if (booking.paymentMethod !== PaymentMethod.PIXORA_SECURED) {
      return next(
        new mainError({
          name: "Payout Inapplicable",
          message:
            "Direct-payment bookings are settled directly with the customer; no platform payout is held.",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    if (booking.amountHeldMinor <= 0) {
      return next(
        new mainError({
          name: "No Held Funds",
          message: "No secured funds are currently held for this booking",
          status: Http.Bad_Request,
          success: false,
        }),
      );
    }
    if (booking.payoutStatus !== PayoutStatus.NOT_REQUESTED) {
      return next(
        new mainError({
          name: "Duplicate Payout Request",
          message:
            "A payout request has already been submitted for this booking",
          status: Http.Conflict,
          success: false,
        }),
      );
    }
    booking.payoutStatus = PayoutStatus.REQUESTED;
    await booking.save();
    const tx = await paymentTransactionModel.create({
      bookingId: booking._id,
      bookingReference: booking.bookingReference,
      customerId: booking.customerId,
      providerId: booking.providerId,
      paymentMethod: PaymentMethod.PIXORA_SECURED,
      type: TransactionType.PAYOUT_REQUEST,
      status: TransactionStatus.PENDING,
      currency: booking.currency,
      amountMinor: booking.providerNetMinor,
      serviceAmountMinor: booking.agreedPriceMinor,
      customerFeeMinor: booking.customerFeeMinor,
      providerCommissionMinor: booking.providerCommissionMinor,
      idempotencyKey: `payout-req-${booking._id}`,
      notes: "Provider payout request awaiting authorized release",
    });
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Payout request submitted for admin approval",
      data: { booking, transaction: tx },
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const listTransactions = async (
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
      if (!profile) {
        return void res.status(Http.Ok).json({
          success: true,
          status: Http.Ok,
          message: "Transactions retrieved",
          data: [],
        });
      }
      filter.providerId = profile._id;
    }
    const transactions = await paymentTransactionModel
      .find(filter)
      .populate("bookingId", "bookingReference bookingStatus paymentStatus")
      .sort({ createdAt: -1 })
      .lean();
    return void res.status(Http.Ok).json({
      success: true,
      status: Http.Ok,
      message: "Transactions retrieved successfully",
      data: transactions,
    });
  } catch (error: unknown) {
    next(error);
  }
};
